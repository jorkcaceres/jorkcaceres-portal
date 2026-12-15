// Estructura y validación del informe. El texto lo redacta la IA siguiendo la guía de respuesta
// administrada; aquí se comprueba que las citas existan y que no entren cifras inventadas.
import { CAUSES, SOLUTIONS, LEVELS, UNKNOWN } from './model.js';
export const EDITORIAL_VERSION = '2.0.0';
const obj = properties => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
const str = maxLength => ({ type: 'string', maxLength });
const list = (items, minItems, maxItems) => ({ type: 'array', minItems, maxItems, items });
const grounded = max => obj({ text: str(max), quotes: list(str(240), 0, 4) });
export function reportSchema() {
  return obj({
    process_name: str(100),
    owner: str(100),
    reading: grounded(450),
    steps: list(obj({ step: str(140), who: str(70), tool: str(70), time: str(120), quote: str(240) }), 1, 8),
    bottleneck: obj({ where: str(180), cause_type: { type: 'string', enum: CAUSES }, explanation: grounded(380) }),
    improvements: list(obj({
      title: str(80), what: str(260), solution_type: { type: 'string', enum: SOLUTIONS },
      effort: { type: 'string', enum: LEVELS }, impact: { type: 'string', enum: LEVELS }, why: grounded(240),
    }), 3, 3),
    baseline: obj({ measure: str(160), how_to_know: str(200), current: str(160), volume: str(120) }),
    quick_win: obj({ action: str(240), expected_result: str(200), review_when: str(140) }),
    missing: list(str(140), 0, 5),
    next_step: str(240),
    closing: str(240),
  });
}
const clean = (value, max) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
const digits = text => text.match(/\d+(?:[.,]\d+)*/g) || [];
// Una cita es válida si aparece en lo que escribió la persona, sin importar mayúsculas, espacios
// ni signos en los bordes (el modelo suele cambiar la mayúscula inicial al cortar una frase).
const normalize = value => String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
const trimEdges = value => normalize(value).replace(/^[\s.,;:!?¿¡"'«»()\-–—]+|[\s.,;:!?¿¡"'«»()\-–—]+$/g, '');
export function validateReport(data, messages) {
  const sources = messages.filter(m => m.role === 'user').map(m => m.content);
  const normalizedSources = sources.map(normalize);
  const everything = sources.join(' ');
  const isQuote = quote => { const core = typeof quote === 'string' ? trimEdges(quote) : ''; return core.length > 0 && normalizedSources.some(source => source.includes(core)); };
  // El motivo (solo el nombre del campo, nunca el contenido) permite diagnosticar sin registrar datos.
  // detail (la cita rechazada) viaja solo en la propiedad del error, para orientar al modelo; nunca en el mensaje que se registra.
  const fail = (reason, detail) => { const error = new Error('El informe necesita respaldo en la conversación: ' + reason); if (detail) error.detail = String(detail).slice(0, 240); throw error; };
  const text = (value, max, where) => { const t = clean(value, max); if (!t) fail('vacío en ' + where); return t; };
  const quotesOf = (block, where) => {
    if (!block || !Array.isArray(block.quotes) || !block.quotes.length) fail('sin citas en ' + where);
    for (const quote of block.quotes) if (!isQuote(quote)) fail('cita no encontrada en ' + where, quote);
    return block.quotes.map(quote => quote.trim());
  };
  // Un bloque con cifras solo es válido si cada cifra aparece en sus citas.
  const groundedText = (block, max, where) => {
    const quotes = quotesOf(block, where), value = text(block.text, max, where);
    // La cifra puede venir de otra frase de la persona (la lectura resume varios mensajes); lo que no
    // se admite es una cifra que la persona nunca escribió.
    if (digits(value).some(n => !everything.includes(n))) fail('cifra sin respaldo en ' + where);
    return { text: value, quotes };
  };
  // Las cifras de datos del proceso deben haber sido dichas por la persona.
  const fact = (value, max, where, fallback = UNKNOWN) => {
    const t = clean(value, max) || fallback;
    if (digits(t).some(n => !everything.includes(n))) fail('cifra sin respaldo en ' + where);
    return t;
  };
  if (!data || typeof data !== 'object') fail('informe vacío');
  // Un paso sin cita literal que lo respalde no se muestra (el modelo suele rellenar con «por medir»
  // los pasos que la persona no describió). Si no queda ninguno respaldado, el informe no es válido.
  const steps = (Array.isArray(data.steps) ? data.steps : []).filter(item => isQuote(item?.quote)).map(item => {
    return { step: fact(item.step, 140, 'steps.step', ''), who: fact(item.who, 70, 'steps.who'), tool: fact(item.tool, 70, 'steps.tool'), time: fact(item.time, 120, 'steps.time'), quote: item.quote.trim() };
  });
  if (!steps.length) fail('ningún paso respaldado por la conversación');
  if (steps.some(item => !item.step)) fail('pasos incompletos');
  const improvements = (Array.isArray(data.improvements) ? data.improvements : []).map(item => {
    if (!SOLUTIONS.includes(item?.solution_type) || !LEVELS.includes(item?.effort) || !LEVELS.includes(item?.impact)) fail('valores de mejora no permitidos');
    return { title: text(item.title, 80, 'improvements.title'), what: text(item.what, 260, 'improvements.what'), solution_type: item.solution_type, effort: item.effort, impact: item.impact, why: groundedText(item.why, 240, 'improvements.why') };
  });
  if (improvements.length !== 3) fail('se esperaban tres mejoras');
  if (!CAUSES.includes(data.bottleneck?.cause_type)) fail('causa no permitida');
  // La mención comercial solo puede ser una invitación breve, sin precios.
  const nextStep = clean(data.next_step, 240);
  const commercial = /\$|\bCOP\b|\busd\b|precio|tarifa|descuento|gratis|oferta|cotiz/i.test(nextStep);
  const report = {
    version: EDITORIAL_VERSION,
    process_name: text(data.process_name, 100, 'process_name'),
    owner: fact(data.owner, 100, 'owner'),
    reading: groundedText(data.reading, 450, 'reading'),
    steps,
    bottleneck: { where: text(data.bottleneck.where, 180, 'bottleneck.where'), cause_type: data.bottleneck.cause_type, explanation: groundedText(data.bottleneck.explanation, 380, 'bottleneck.explanation') },
    improvements,
    baseline: { measure: text(data.baseline?.measure, 160, 'baseline.measure'), how_to_know: text(data.baseline?.how_to_know, 200, 'baseline.how_to_know'), current: fact(data.baseline?.current, 160, 'baseline.current'), volume: fact(data.baseline?.volume, 120, 'baseline.volume') },
    quick_win: { action: text(data.quick_win?.action, 240, 'quick_win.action'), expected_result: text(data.quick_win?.expected_result, 200, 'quick_win.expected_result'), review_when: text(data.quick_win?.review_when, 140, 'quick_win.review_when') },
    missing: (Array.isArray(data.missing) ? data.missing : []).map(item => clean(item, 140)).filter(Boolean).slice(0, 5),
    next_step: commercial ? '' : nextStep,
    closing: text(data.closing, 240, 'closing'),
  };
  return report;
}

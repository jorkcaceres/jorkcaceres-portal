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
    steps: list(obj({ step: str(140), who: str(70), tool: str(70), time: str(50), quote: str(240) }), 1, 8),
    bottleneck: obj({ where: str(180), cause_type: { type: 'string', enum: CAUSES }, explanation: grounded(380) }),
    improvements: list(obj({
      title: str(80), what: str(260), solution_type: { type: 'string', enum: SOLUTIONS },
      effort: { type: 'string', enum: LEVELS }, impact: { type: 'string', enum: LEVELS }, why: grounded(240),
    }), 3, 3),
    baseline: obj({ measure: str(160), how_to_know: str(200), current: str(160) }),
    quick_win: obj({ action: str(240), expected_result: str(160), review_when: str(80) }),
    missing: list(str(140), 0, 5),
    next_step: str(240),
    closing: str(240),
  });
}
const clean = (value, max) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
const digits = text => text.match(/\d+(?:[.,]\d+)*/g) || [];
export function validateReport(data, messages) {
  const sources = messages.filter(m => m.role === 'user').map(m => m.content);
  const everything = sources.join(' ');
  const fail = () => { throw new Error('El informe necesita respaldo en la conversación.'); };
  const text = (value, max) => { const t = clean(value, max); if (!t) fail(); return t; };
  const quotesOf = block => {
    if (!block || !Array.isArray(block.quotes) || !block.quotes.length) fail();
    for (const quote of block.quotes) if (typeof quote !== 'string' || !quote.trim() || !sources.some(source => source.includes(quote))) fail();
    return block.quotes.map(quote => quote.trim());
  };
  // Un bloque con cifras solo es válido si cada cifra aparece en sus citas.
  const groundedText = (block, max) => {
    const quotes = quotesOf(block), value = text(block.text, max), evidence = quotes.join(' ');
    if (digits(value).some(n => !evidence.includes(n))) fail();
    return { text: value, quotes };
  };
  // Las cifras de datos del proceso deben haber sido dichas por la persona.
  const fact = (value, max, fallback = UNKNOWN) => {
    const t = clean(value, max) || fallback;
    if (digits(t).some(n => !everything.includes(n))) fail();
    return t;
  };
  if (!data || typeof data !== 'object') fail();
  const steps = (Array.isArray(data.steps) ? data.steps : []).map(item => {
    const quote = typeof item?.quote === 'string' ? item.quote.trim() : '';
    if (!quote || !sources.some(source => source.includes(quote))) fail();
    return { step: fact(item.step, 140, ''), who: fact(item.who, 70), tool: fact(item.tool, 70), time: fact(item.time, 50), quote };
  });
  if (!steps.length || steps.some(item => !item.step)) fail();
  const improvements = (Array.isArray(data.improvements) ? data.improvements : []).map(item => {
    if (!SOLUTIONS.includes(item?.solution_type) || !LEVELS.includes(item?.effort) || !LEVELS.includes(item?.impact)) fail();
    return { title: text(item.title, 80), what: text(item.what, 260), solution_type: item.solution_type, effort: item.effort, impact: item.impact, why: groundedText(item.why, 240) };
  });
  if (improvements.length !== 3) fail();
  if (!CAUSES.includes(data.bottleneck?.cause_type)) fail();
  // La mención comercial solo puede ser una invitación breve, sin precios.
  const nextStep = clean(data.next_step, 240);
  const commercial = /\$|\bCOP\b|\busd\b|precio|tarifa|descuento|gratis|oferta|cotiz/i.test(nextStep);
  const report = {
    version: EDITORIAL_VERSION,
    process_name: text(data.process_name, 100),
    owner: fact(data.owner, 100),
    reading: groundedText(data.reading, 450),
    steps,
    bottleneck: { where: text(data.bottleneck.where, 180), cause_type: data.bottleneck.cause_type, explanation: groundedText(data.bottleneck.explanation, 380) },
    improvements,
    baseline: { measure: text(data.baseline?.measure, 160), how_to_know: text(data.baseline?.how_to_know, 200), current: fact(data.baseline?.current, 160) },
    quick_win: { action: text(data.quick_win?.action, 240), expected_result: text(data.quick_win?.expected_result, 160), review_when: text(data.quick_win?.review_when, 80) },
    missing: (Array.isArray(data.missing) ? data.missing : []).map(item => clean(item, 140)).filter(Boolean).slice(0, 5),
    next_step: commercial ? '' : nextStep,
    closing: text(data.closing, 240),
  };
  return report;
}

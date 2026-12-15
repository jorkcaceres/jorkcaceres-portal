// Datos ficticios para pruebas. No contienen información de clientes ni de producción.
export const quote = 'Cotizo por WhatsApp y paso el precio a una hoja de cálculo.';
export const messages = [{ role: 'user', content: `Soy Ana, la responsable. ${quote} Tardo dos horas por cotización.` }];
const grounded = text => ({ text, quotes: [quote] });
export const draftReport = () => ({
  process_name: 'Cotizar un pedido',
  owner: 'Ana',
  reading: grounded('Cotizar depende de pasar datos a mano; el cuello de botella es ese traspaso.'),
  steps: [{ step: 'Recibir la solicitud', who: 'Ana', tool: 'WhatsApp', time: 'por medir', quote }, { step: 'Pasar el precio a la hoja', who: 'Ana', tool: 'Hoja de cálculo', time: 'dos horas', quote }],
  bottleneck: { where: 'Pasar el precio a la hoja', cause_type: 'trabajo manual repetitivo', explanation: grounded('El traspaso manual consume el tiempo del proceso.') },
  improvements: [
    { title: 'Plantilla de cotización', what: 'Crea una plantilla con los campos fijos.', solution_type: 'cambio de proceso', effort: 'bajo', impact: 'medio', why: grounded('Reduce el traspaso manual.') },
    { title: 'Respuesta asistida', what: 'Usa IA para redactar la respuesta con la plantilla.', solution_type: 'IA', effort: 'medio', impact: 'medio', why: grounded('Aprovecha la plantilla ya creada.') },
    { title: 'Formulario de solicitud', what: 'Recibe los datos en un formulario conectado a la hoja.', solution_type: 'automatización', effort: 'medio', impact: 'alto', why: grounded('Evita volver a escribir los datos.') },
  ],
  baseline: { measure: 'Tiempo por cotización', how_to_know: 'Compara el tiempo medio antes y después de la plantilla.', current: 'dos horas', volume: 'por medir' },
  quick_win: { action: 'Crea la plantilla con los campos que repites.', expected_result: 'Cotizaciones con datos ya ordenados.', review_when: 'en una semana' },
  missing: ['Cuántas cotizaciones haces al mes'],
  next_step: '',
  closing: 'Esta radiografía refleja lo que contaste y puede actualizarse cuando el proceso cambie.',
});
const long = (n, c = 'a') => (c + ' ').repeat(Math.ceil(n / 2)).slice(0, n).trim();
// Informe con todos los campos en su longitud máxima: sirve para comprobar el límite de páginas.
export const worstCaseReport = () => {
  const r = draftReport();
  r.process_name = long(100); r.owner = long(100);
  r.reading = { text: long(450), quotes: [quote] };
  r.steps = Array.from({ length: 8 }, () => ({ step: long(140), who: long(70), tool: long(70), time: long(50), quote }));
  r.bottleneck = { where: long(180), cause_type: 'dependencia de una persona', explanation: { text: long(380), quotes: [quote] } };
  r.improvements = r.improvements.map(m => ({ ...m, title: long(80), what: long(260), why: { text: long(240), quotes: [quote] } }));
  r.baseline = { measure: long(160), how_to_know: long(200), current: long(160), volume: long(120) };
  r.quick_win = { action: long(240), expected_result: long(200), review_when: long(140) };
  r.missing = Array.from({ length: 5 }, () => long(140));
  r.next_step = long(240); r.closing = long(240);
  return r;
};

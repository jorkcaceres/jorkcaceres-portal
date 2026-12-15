import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateReport } from '../diagnostic/editorial.js';
import { draftReport, messages, quote } from './radiography-fixture.js';

test('el informe válido conserva citas y completa con «por medir» lo que falta', () => {
  const d = draftReport(); d.steps[0].time = ''; d.steps[0].tool = '';
  const report = validateReport(d, messages);
  assert.equal(report.steps[0].time, 'por medir'); assert.equal(report.steps[0].tool, 'por medir');
  assert.deepEqual(report.reading.quotes, [quote]);
});
test('las citas inventadas no entran al informe', () => {
  for (const edit of [d => { d.reading.quotes = ['Tenemos cinco empleados.']; }, d => { d.reading.quotes = []; }, d => { d.improvements[1].why.quotes = ['Otra cita inventada.']; }]) {
    const d = draftReport(); edit(d); assert.throws(() => validateReport(d, messages));
  }
});
test('las cifras que la persona no dijo no entran al informe', () => {
  for (const edit of [d => { d.reading.text = 'Tardas 5 horas por cotización.'; }, d => { d.baseline.current = '45 minutos'; }, d => { d.steps[1].time = '3 días'; }, d => { d.owner = 'Ana 2'; }]) {
    const d = draftReport(); edit(d); assert.throws(() => validateReport(d, messages));
  }
});
test('se exigen exactamente tres mejoras con tipo, esfuerzo e impacto válidos', () => {
  let d = draftReport(); d.improvements.pop(); assert.throws(() => validateReport(d, messages));
  d = draftReport(); d.improvements[0].solution_type = 'comprar un CRM'; assert.throws(() => validateReport(d, messages));
  d = draftReport(); d.improvements[0].effort = 'enorme'; assert.throws(() => validateReport(d, messages));
  d = draftReport(); d.bottleneck.cause_type = 'mala suerte'; assert.throws(() => validateReport(d, messages));
});
test('el siguiente paso comercial no puede traer precios ni ofertas', () => {
  const d = draftReport(); d.next_step = 'Revisemos este cuello de botella en una sesión con Jorkcáceres.';
  assert.equal(validateReport(d, messages).next_step, d.next_step);
  for (const text of ['Contrata el servicio por $100.000.', 'Tenemos un precio especial.', 'Pide tu cotización ya.']) {
    const x = draftReport(); x.next_step = text; assert.equal(validateReport(x, messages).next_step, '');
  }
});
test('faltan secciones obligatorias: se rechaza el informe incompleto', () => {
  for (const key of ['reading', 'bottleneck', 'baseline', 'quick_win', 'closing', 'process_name']) { const d = draftReport(); delete d[key]; assert.throws(() => validateReport(d, messages), key); }
  const d = draftReport(); d.steps = []; assert.throws(() => validateReport(d, messages));
});

test('una cita con distinta mayúscula, espacios o signos en los bordes sigue siendo válida', () => {
  const d = draftReport();
  d.reading.quotes = ['  cotizo por whatsapp y paso el precio a una hoja de cálculo ', 'SOY ANA, LA RESPONSABLE'];
  d.steps[0].quote = '«cotizo por WhatsApp y paso el precio a una hoja de cálculo»';
  assert.doesNotThrow(() => validateReport(d, messages));
});
test('una cita parecida pero que la persona no dijo sigue rechazándose, y el motivo nombra solo el campo', () => {
  const d = draftReport(); d.improvements[2].why.quotes = ['Cotizo por correo y paso el precio a una hoja'];
  assert.throws(() => validateReport(d, messages), /improvements\.why/);
  const e = draftReport(); e.reading.quotes = [];
  assert.throws(() => validateReport(e, messages), /reading/);
});
test('el volumen es un dato más del informe y sus cifras deben ser de la persona', () => {
  const d = draftReport(); d.baseline.volume = 'unas quince por semana'; assert.equal(validateReport(d, messages).baseline.volume, 'unas quince por semana');
  d.baseline.volume = '40 por semana'; assert.throws(() => validateReport(d, messages), /baseline\.volume/);
  const e = draftReport(); e.baseline.volume = ''; assert.equal(validateReport(e, messages).baseline.volume, 'por medir');
});

test('un paso sin cita que lo respalde se omite y el resto del informe sigue válido', () => {
  const d = draftReport(); d.steps.push({ ...d.steps[0], step: 'Paso sin respaldo', quote: 'por medir' });
  const result = validateReport(d, messages);
  assert.equal(result.steps.length, draftReport().steps.length);
  assert.ok(!result.steps.some(item => item.step === 'Paso sin respaldo'));
});
test('si ningún paso tiene respaldo, el informe se rechaza nombrando solo el campo', () => {
  const d = draftReport(); d.steps = d.steps.map(item => ({ ...item, quote: 'por medir' }));
  assert.throws(() => validateReport(d, messages), /ningún paso/);
});

test('una cifra de la lectura puede venir de otra frase de la persona, pero no de la nada', () => {
  const d = draftReport(); d.reading.text = 'Tardas 2 horas por cotización.'; d.reading.quotes = [d.reading.quotes[0]];
  const said = messages.filter(m => m.role === 'user').map(m => m.content).join(' ');
  if (said.includes('2')) assert.doesNotThrow(() => validateReport(d, messages));
  d.reading.text = 'Tardas 77 horas por cotización.'; assert.throws(() => validateReport(d, messages), /reading/);
});

test('una cita rechazada lleva la cita en el error para orientar al modelo, pero no en su mensaje', () => {
  const d = draftReport(); d.reading.quotes = ['Cotizo unas 300 cosas que nadie escribió.'];
  try { validateReport(d, messages); assert.fail('debía rechazarse'); }
  catch (error) { assert.match(error.message, /reading/); assert.ok(!error.message.includes('300 cosas')); assert.equal(error.detail, 'Cotizo unas 300 cosas que nadie escribió.'); }
});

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
  for (const edit of [d => { d.reading.quotes = ['Tenemos cinco empleados.']; }, d => { d.reading.quotes = []; }, d => { d.steps[0].quote = 'Cita que nadie dijo.'; }, d => { d.improvements[1].why.quotes = ['Otra cita inventada.']; }]) {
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

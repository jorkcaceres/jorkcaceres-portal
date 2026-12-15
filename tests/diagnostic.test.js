import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VERSION, INFO_ITEMS, REQUIRED_ITEMS, isReady, knownCount, MAX_USER_TURNS, MIN_TURNS_TO_WRAP_UP } from '../diagnostic/model.js';
import { reportHTML, makePDF } from '../diagnostic/report.js';
import { draftReport, worstCaseReport, messages } from './radiography-fixture.js';
import { validateReport } from '../diagnostic/editorial.js';

const record = report => ({ id: 'fixture', contact: { company_name: 'Negocio ficticio' }, result: { version: VERSION, report } });
import { PDFDocument } from '../diagnostic/vendor/pdf-lib.js';
const pages = async bytes => (await PDFDocument.load(bytes)).getPageCount();

test('versión 2.0.0 y datos mínimos de la conversación', () => {
  assert.equal(VERSION, '2.0.0');
  assert.equal(INFO_ITEMS.length, 7);
  assert.ok(REQUIRED_ITEMS.every(id => INFO_ITEMS.some(item => item.id === id)));
  assert.equal(isReady({}), false);
  assert.equal(isReady({ process: true, steps: true }), false);
  assert.equal(isReady({ process: true, steps: true, pain: true }), true);
  assert.equal(knownCount({ process: true, volume: true, failure: false }), 2);
  assert.ok(MIN_TURNS_TO_WRAP_UP < MAX_USER_TURNS);
});
test('el informe en pantalla trae las ocho secciones de la guía de respuesta y no usa ejes ni puntajes', () => {
  const html = reportHTML(record(draftReport()));
  for (const heading of ['Lectura principal', 'Mapa del proceso', 'Dónde se atora', 'Tres mejoras', 'Línea base', 'Tu victoria rápida de esta semana', 'Lo que falta por medir']) assert.ok(html.includes(heading), heading);
  assert.ok(!html.includes('Siguiente paso'), 'el siguiente paso es opcional');
  assert.ok(!/radar|autoevaluaci|madurez|6 ejes/i.test(html));
  assert.ok(reportHTML(record({ ...draftReport(), next_step: 'Revisemos este cuello de botella en una sesión.' })).includes('Siguiente paso'));
});
test('el informe escapa contenido no confiable y tolera registros con formato anterior', () => {
  const r = draftReport(); r.process_name = '<img onerror=alert(1)>'; r.steps[0].step = '<script>bad()</script>';
  const html = reportHTML(record(r));
  assert.ok(!html.includes('<script>') && !html.includes('<img')); assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(reportHTML({ contact: {}, result: { version: '1.4.2', axes: [] } }).includes('no tiene el formato actual'));
});
test('el PDF se genera con tildes, emoji y palabras largas', async () => {
  const r = draftReport(); r.process_name = 'Cotización áéíóú ñ 🚀'; r.reading.text = 'x'.repeat(300);
  const bytes = await makePDF(record(r));
  assert.equal(new TextDecoder().decode(bytes.slice(0, 5)), '%PDF-');
});
test('el PDF de un informe normal cabe en dos páginas y el caso extremo (todos los campos al máximo) en tres', async () => {
  assert.ok(await pages(await makePDF(record(draftReport()))) <= 2);
  assert.ok(await pages(await makePDF(record(worstCaseReport()))) <= 3);
});
test('el PDF rechaza registros sin el formato actual', async () => {
  await assert.rejects(() => makePDF({ result: { version: '1.4.2' } }));
});
test('el informe de ejemplo pasa la validación de respaldo', () => {
  assert.doesNotThrow(() => validateReport(draftReport(), messages));
});

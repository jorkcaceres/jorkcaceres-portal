import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { VERSION, OPENING, MAX_USER_TURNS } from '../diagnostic/model.js';

const rows = new Map(), reports = new Map(), feedback = new Map();
let handler, user = null, calls = 0, available = true;
let settings = { guidance_version: '2.0.0', analysis_guide: 'GUIA-ANALISIS-DE-PRUEBA', response_guide: 'GUIA-RESPUESTA-DE-PRUEBA' };
const origin = 'https://portal.jorkcaceres.com';
const contact = { first_name: 'Prueba', last_name: 'Local', email: 'PRUEBA@example.invalid', phone: '+573000000000', company_name: 'Negocio ficticio' };
class Query {
  constructor(table) { this.table = table; this.filters = []; this.mode = 'select'; }
  select() { return this; }
  eq(k, v) { this.filters.push(r => r[k] === v); return this; }
  or() { this.filters.push(r => !r.busy_until || new Date(r.busy_until) < new Date()); return this; }
  insert(v) { this.mode = 'insert'; this.value = v; return this; }
  update(v) { this.mode = 'update'; this.value = v; return this; }
  upsert(v) { this.mode = 'upsert'; this.value = v; return this; }
  maybeSingle() { return this.run(); }
  single() { return this.run(); }
  then(resolve, reject) { return this.run().then(resolve, reject); }
  async run() {
    if (this.table === 'diagnostic_settings') return { data: { ...settings } };
    if (this.table === 'profiles') return { data: user ? { client_id: 'client-1' } : null };
    if (this.table === 'clients') return { data: { ...contact, portal_access: true, status: 'activo' } };
    const store = this.table === 'digital_diagnostics' ? reports : this.table === 'digital_diagnostic_feedback' ? feedback : rows;
    if (this.mode === 'insert' || this.mode === 'upsert') {
      if (!store.has(this.value.id)) store.set(this.value.id, { revision: 0, expires_at: new Date(Date.now() + 86400000).toISOString(), ...structuredClone(this.value) });
      return { data: this.value, error: null };
    }
    const r = [...store.values()].find(r => this.filters.every(fn => fn(r)));
    if (!r) return { data: null, error: null };
    if (this.mode === 'update') Object.assign(r, structuredClone(this.value));
    return { data: structuredClone(r), error: null };
  }
}
globalThis.__diagnosticTestClient = () => ({ from: table => new Query(table), rpc: async () => ({ data: true }), auth: { getUser: async () => ({ data: { user } }) } });
globalThis.Deno = { env: { get: k => ({ SUPABASE_URL: 'test', SUPABASE_SERVICE_ROLE_KEY: 'test', OPENAI_API_KEY: available ? 'fixture-only' : '', DIAGNOSTIC_MODEL: 'fixture-only', TURNSTILE_SECRET_KEY: 'fixture-only' })[k] }, serve: fn => { handler = fn; } };
const providerLog = [];
let neverDone = false, brokenReport = false, verificationFails = false;
globalThis.fetch = async (url, options) => {
  if (url.includes('siteverify')) return Response.json({ success: true, hostname: 'portal.jorkcaceres.com' });
  calls++;
  const body = JSON.parse(options.body), input = JSON.parse(body.input[0].content), name = body.text.format.name;
  providerLog.push({ name, instructions: body.instructions });
  const users = input.conversation.filter(m => m.role === 'user'), quote = users[0].content;
  let value;
  if (name === 'diagnostic_verification') {
    const failing = users.length < 5 && verificationFails;
    value = failing ? { ok: false, flags: ['200 camiones al día y 20 minutos en total'], question: '¿Cuántos camiones despachas en un día típico?' } : { ok: true, flags: [], question: '' };
  } else if (name === 'diagnostic_turn') {
    const n = users.length;
    value = { reply: '¿Puedes darme un ejemplo reciente?', done: !neverDone && n >= 3, known: { process: n >= 1, trigger: false, steps: n >= 2, volume: false, baseline: false, pain: n >= 3, failure: false } };
  } else {
    const grounded = { text: 'El proceso depende de pasos manuales.', quotes: [brokenReport ? 'Cita que nadie escribió.' : quote] };
    value = { process_name: 'Atender un pedido', owner: 'por medir', reading: grounded,
      steps: [{ step: 'Recibir el pedido', who: 'por medir', tool: 'por medir', time: 'por medir', quote }],
      bottleneck: { where: 'Registrar el pedido', cause_type: 'trabajo manual repetitivo', explanation: grounded },
      improvements: ['Plantilla de pedido', 'Respuesta asistida', 'Formulario conectado'].map((title, i) => ({ title, what: 'Una mejora concreta.', solution_type: ['cambio de proceso', 'IA', 'automatización'][i], effort: 'bajo', impact: 'medio', why: grounded })),
      baseline: { measure: 'Tiempo por pedido', how_to_know: 'Compara el tiempo antes y después.', current: 'por medir' },
      quick_win: { action: 'Anota los pedidos en una sola hoja.', expected_result: 'Pedidos sin repetir.', review_when: 'en una semana' },
      missing: ['Cuántos pedidos recibes por semana'], next_step: '', closing: 'Refleja lo que contaste.' };
  }
  return Response.json({ status: 'completed', output: [{ content: [{ type: 'output_text', text: JSON.stringify(value) }] }] });
};
let source = readFileSync(new URL('../supabase/functions/digital-diagnostic/index.ts', import.meta.url), 'utf8');
source = source.replace("import { createClient } from 'npm:@supabase/supabase-js@2.57.0';", 'const createClient = globalThis.__diagnosticTestClient;')
  .replace("'../../../diagnostic/editorial.js'", JSON.stringify(new URL('../diagnostic/editorial.js', import.meta.url).href))
  .replace("'../../../diagnostic/model.js'", JSON.stringify(new URL('../diagnostic/model.js', import.meta.url).href));
await import(`data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(source, { mode: 'transform' })).toString('base64')}`);
const request = (body, requestOrigin = origin) => handler(new Request(origin, { method: 'POST', headers: { origin: requestOrigin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
const session = () => ({ id: crypto.randomUUID(), secret: 'a'.repeat(64) });

const say = (s, message, requestId = crypto.randomUUID()) => request({ action: 'message', ...s, requestId, message });
const state = async response => (await response.json()).state;

test('la conversación empieza preguntando por UN proceso y no pide datos de toda la empresa', async () => {
  const s = session();
  const started = await state(await request({ action: 'start', ...s, contact, token: 'fixture' }));
  assert.equal(started.version, VERSION); assert.equal(started.phase, 'question');
  assert.equal(started.messages[0].content, OPENING);
  assert.equal(started.guidance.version, '2.0.0');
});
test('las guías administradas llegan al proveedor en la conversación y en el informe', async () => {
  const s = session(); providerLog.length = 0;
  await request({ action: 'start', ...s, contact, token: 'fixture' });
  for (const text of ['Atiendo pedidos por WhatsApp.', 'Los anoto a mano en una hoja.', 'Se me olvidan algunos pedidos.']) assert.equal((await say(s, text)).status, 200);
  for (const action of ['prepare', 'verify', 'finish']) assert.equal((await request({ action, ...s, requestId: crypto.randomUUID() })).status, 200);
  const turns = providerLog.filter(c => c.name === 'diagnostic_turn'), reportCalls = providerLog.filter(c => c.name === 'radiography_report');
  assert.equal(turns.length, 3); assert.equal(reportCalls.length, 2);
  assert.ok(turns.every(c => c.instructions.includes('GUIA-ANALISIS-DE-PRUEBA')));
  assert.ok(reportCalls.every(c => c.instructions.includes('GUIA-ANALISIS-DE-PRUEBA') && c.instructions.includes('GUIA-RESPUESTA-DE-PRUEBA')));
  assert.ok(!turns.some(c => c.instructions.includes('GUIA-RESPUESTA-DE-PRUEBA')), 'la guía de respuesta no orienta las preguntas');
  assert.ok(!providerLog.some(c => /6 ejes|radar/i.test(c.instructions)));
  reports.delete(s.id);
});
test('cada sesión conserva la versión de las guías con la que comenzó', async () => {
  const s = session();
  await request({ action: 'start', ...s, contact, token: 'fixture' });
  settings = { guidance_version: '2.1.0', analysis_guide: 'OTRA-GUIA', response_guide: 'OTRA-RESPUESTA' };
  providerLog.length = 0;
  await say(s, 'Atiendo pedidos por WhatsApp.');
  assert.ok(providerLog[0].instructions.includes('GUIA-ANALISIS-DE-PRUEBA') && !providerLog[0].instructions.includes('OTRA-GUIA'));
  const fresh = session();
  assert.equal((await state(await request({ action: 'start', ...fresh, contact, token: 'fixture' }))).guidance.version, '2.1.0');
  settings = { guidance_version: '2.0.0', analysis_guide: 'GUIA-ANALISIS-DE-PRUEBA', response_guide: 'GUIA-RESPUESTA-DE-PRUEBA' };
});
test('la conversación cierra sola cuando hay lo mínimo y el informe se guarda una vez', async () => {
  const s = session();
  await request({ action: 'start', ...s, contact, token: 'fixture' });
  assert.equal(rows.get(s.id).email, 'prueba@example.invalid');
  let r = await say(s, 'Atiendo pedidos por WhatsApp.'); assert.equal((await state(r)).phase, 'question');
  const id = crypto.randomUUID();
  r = await say(s, 'Los anoto a mano en una hoja.', id); assert.equal(r.status, 200);
  const count = calls;
  r = await say(s, 'Los anoto a mano en una hoja.', id); assert.equal(r.status, 200); assert.equal(calls, count, 'un reintento no vuelve a llamar al proveedor');
  r = await say(s, 'Se me olvidan algunos pedidos.');
  const review = await state(r); assert.equal(review.phase, 'review'); assert.equal(reports.size, 0);
  assert.ok(review.known.process && review.known.steps && review.known.pain);
  r = await request({ action: 'finish', ...s, requestId: crypto.randomUUID() }); assert.equal(r.status, 200);
  const completed = await state(r);
  assert.equal(completed.result.report.process_name, 'Atender un pedido'); assert.equal(completed.result.guidance_version, '2.0.0');
  assert.equal(reports.get(s.id).model_version, VERSION); assert.equal(reports.get(s.id).result.report.improvements.length, 3);
  r = await say(s, 'Ahora cambio de idea.'); assert.deepEqual(await state(r), completed);
});
test('se puede generar con lo contado solo después de tres respuestas', async () => {
  const s = session(); neverDone = true;
  await request({ action: 'start', ...s, contact, token: 'fixture' });
  await say(s, 'Atiendo pedidos por WhatsApp.');
  assert.equal((await request({ action: 'wrapup', ...s, requestId: crypto.randomUUID() })).status, 400);
  await say(s, 'Los anoto a mano.'); await say(s, 'A veces se me pasan.');
  const r = await request({ action: 'wrapup', ...s, requestId: crypto.randomUUID() });
  assert.equal(r.status, 200); assert.equal((await state(r)).phase, 'review');
  neverDone = false;
});
test('la conversación no se alarga más del límite aunque el modelo siga preguntando', async () => {
  const s = session(); neverDone = true;
  await request({ action: 'start', ...s, contact, token: 'fixture' });
  let current;
  for (let i = 0; i < MAX_USER_TURNS; i++) current = await state(await say(s, `Respuesta número ${i + 1}.`));
  assert.equal(current.phase, 'review'); assert.equal(current.turns, MAX_USER_TURNS);
  neverDone = false;
});
test('si el informe trae una cita inventada se rechaza y la conversación queda guardada', async () => {
  const s = session(); brokenReport = true;
  await request({ action: 'start', ...s, contact, token: 'fixture' });
  for (const text of ['Atiendo pedidos.', 'Los anoto a mano.', 'Se me olvidan.']) await say(s, text);
  assert.equal((await request({ action: 'prepare', ...s, requestId: crypto.randomUUID() })).status, 200);
  const r = await request({ action: 'verify', ...s, requestId: crypto.randomUUID() });
  assert.equal(r.status, 502); assert.equal((await r.json()).code, 'editorial_evidence_validation');
  assert.equal(reports.has(s.id), false);
  assert.equal((await state(await request({ action: 'resume', ...s }))).phase, 'review');
  brokenReport = false;
});
test('el endpoint rechaza el origen y el proveedor desactivado antes de guardar contactos', async () => {
  assert.equal((await request({ action: 'start' }, 'https://other.invalid')).status, 403);
  available = false;
  const before = rows.size;
  assert.equal((await request({ action: 'start', ...session(), contact })).status, 503);
  assert.equal(rows.size, before); available = true;
});
test('session needs secret, rejects forged authenticated user, expired or busy session', async () => {
  const s = session();
  assert.equal((await request({ action: 'start', ...s, contact, authenticated: true })).status, 401);
  await request({ action: 'start', ...s, contact, token: 'fixture' });
  assert.equal((await request({ action: 'resume', ...s, secret: 'b'.repeat(64) })).status, 403);
  rows.get(s.id).busy_until = new Date(Date.now() + 50000).toISOString();
  assert.equal((await request({ action: 'message', ...s, requestId: crypto.randomUUID(), message: 'Hola' })).status, 409);
  rows.get(s.id).expires_at = '2020-01-01T00:00:00Z';
  assert.equal((await request({ action: 'resume', ...s })).status, 403);
});
test('signed-in contact is loaded from the server and cannot be spoofed', async () => {
  user = { id: 'authenticated-fixture' };
  const s = session();
  assert.equal((await request({ action: 'start', ...s, authenticated: true, contact: { email: 'spoof@invalid.test' } })).status, 200);
  assert.equal(rows.get(s.id).email, 'prueba@example.invalid');
  user = { id: 'other-fixture' };
  assert.equal((await request({ action: 'resume', ...s })).status, 401);
  assert.equal((await request({ action: 'start', ...s, contact })).status, 401);
  rows.get(s.id).owner_id = null;
  assert.equal((await request({ action: 'resume', ...s })).status, 403);
  user = null;
});

test('suggestions require the session secret and retries create one message', async () => {
  const s = session();
  await request({ action: 'start', ...s, contact, token: 'fixture' });
  const body = { action: 'feedback', ...s, requestId: crypto.randomUUID(), message: 'Me gustaría una explicación más clara.' };
  assert.equal((await request({ ...body, secret: 'b'.repeat(64) })).status, 403);
  assert.equal((await request(body)).status, 200);
  assert.equal((await request(body)).status, 200);
  assert.equal(feedback.size, 1);
  assert.equal(feedback.get(body.requestId).email, 'prueba@example.invalid');
});


test('la verificación sale de la sección administrada de la guía: sin sección no se ejecuta', async () => {
  const s = session(); providerLog.length = 0;
  await request({ action: 'start', ...s, contact, token: 'fixture' });
  for (const text of ['Atiendo pedidos por WhatsApp.', 'Los anoto a mano en una hoja.', 'Se me olvidan algunos pedidos.']) await say(s, text);
  assert.equal(providerLog.filter(c => c.name === 'diagnostic_verification').length, 0);
  assert.equal(rows.get(s.id).state.phase, 'review');
});
test('la verificación pregunta una sola vez, vuelve a revisar y deja los datos por confirmar en el informe', async () => {
  const saved = settings; verificationFails = true;
  settings = { ...settings, analysis_guide: 'GUIA-ANALISIS-DE-PRUEBA\n\n## Verificación antes de cerrar\nREGLA-ADMIN-UNO: cantidad por tiempo no supera la jornada.\n\n## Precedencia\nOtra sección.' };
  const s = session(); providerLog.length = 0;
  await request({ action: 'start', ...s, contact, token: 'fixture' });
  await say(s, 'Despacho rutas por WhatsApp.'); await say(s, 'Las asigno en una hoja.');
  let r = await state(await say(s, 'Se pierde la mañana si alguien no responde.'));
  assert.equal(r.phase, 'question', 'no cierra: pide confirmar');
  assert.equal(r.messages.at(-1).content, '¿Cuántos camiones despachas en un día típico?');
  const check = providerLog.find(c => c.name === 'diagnostic_verification');
  assert.ok(check.instructions.includes('REGLA-ADMIN-UNO') && !check.instructions.includes('Otra sección'));
  assert.ok(!check.instructions.includes('segunda revisión'));
  r = await state(await say(s, 'Unos 200.'));
  assert.equal(r.phase, 'review', 'tras la respuesta ya no vuelve a preguntar');
  assert.ok(providerLog.filter(c => c.name === 'diagnostic_verification').at(-1).instructions.includes('segunda revisión'), 'la segunda revisión sabe que la persona ya respondió');
  assert.equal(r.verification.asked, true); assert.deepEqual(r.verification.flags, ['200 camiones al día y 20 minutos en total']);
  providerLog.length = 0;
  for (const action of ['prepare', 'verify']) assert.equal((await request({ action, ...s, requestId: crypto.randomUUID() })).status, 200);
  assert.ok(providerLog.filter(c => c.name === 'radiography_report').every(c => c.instructions.includes('DATOS POR CONFIRMAR') && c.instructions.includes('200 camiones al día')));
  verificationFails = false; settings = saved;
});

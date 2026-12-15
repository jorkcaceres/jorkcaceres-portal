import { UNKNOWN } from './model.js?v=2.0.0';
export const escape = (v = '') => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const levels = { bajo: 'bajo', medio: 'medio', alto: 'alto' };
const missingReport = 'Esta radiografía no tiene el formato actual. Haz una nueva para ver el informe completo.';
export function reportHTML(record) {
  const r = record.result?.report;
  if (!r) return `<section class="diagnostic-result"><h1>Radiografía de un proceso</h1><p>${escape(missingReport)}</p></section>`;
  const company = record.contact?.company_name || '';
  return `<section class="diagnostic-result"><h1>Radiografía de ${escape(r.process_name)}</h1><p class="lead">Para ${escape(r.owner)}${company ? ` · ${escape(company)}` : ''}</p>
    <h2>Lectura principal</h2><p>${escape(r.reading.text)}</p>
    <h2>Mapa del proceso</h2><ol class="diagnostic-map">${r.steps.map(s => `<li><strong>${escape(s.step)}</strong><br><small>${escape(s.who)} · ${escape(s.tool)} · ${escape(s.time)}</small></li>`).join('')}</ol>
    <h2>Dónde se atora</h2><article class="card"><h3>${escape(r.bottleneck.where)}</h3><p>${escape(r.bottleneck.explanation.text)}</p><p class="field-note">Causa principal: ${escape(r.bottleneck.cause_type)}</p></article>
    <h2>Tres mejoras</h2>${r.improvements.map((m, i) => `<article class="card"><p class="eyebrow">Mejora ${i + 1} · ${escape(m.solution_type)}</p><h3>${escape(m.title)}</h3><p>${escape(m.what)}</p><p><strong>Por qué:</strong> ${escape(m.why.text)}</p><p class="field-note">Esfuerzo ${escape(levels[m.effort] || m.effort)} · Impacto ${escape(levels[m.impact] || m.impact)}</p></article>`).join('')}
    <h2>Línea base</h2><article class="card"><p><strong>Qué medir hoy:</strong> ${escape(r.baseline.measure)}</p><p><strong>Hoy:</strong> ${escape(r.baseline.current)}</p>${r.baseline.volume ? `<p><strong>Volumen:</strong> ${escape(r.baseline.volume)}</p>` : ''}<p><strong>Cómo saber si mejoró:</strong> ${escape(r.baseline.how_to_know)}</p></article>
    <h2>Tu victoria rápida de esta semana</h2><article class="card"><p>${escape(r.quick_win.action)}</p><p><strong>Resultado esperado:</strong> ${escape(r.quick_win.expected_result)}</p><p><strong>Cuándo revisarlo:</strong> ${escape(r.quick_win.review_when)}</p></article>
    ${r.missing?.length ? `<h2>Lo que falta por medir</h2><ul>${r.missing.map(item => `<li>${escape(item)}</li>`).join('')}</ul>` : ''}
    ${r.next_step ? `<h2>Siguiente paso</h2><p>${escape(r.next_step)}</p>` : ''}
    <p>${escape(r.closing)}</p></section>`;
}
export async function makePDF(record) {
  const r = record.result?.report;
  if (!r) throw new Error('Formato de radiografía no disponible.');
  const { PDFDocument, StandardFonts, rgb } = await import('./vendor/pdf-lib.js');
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(.05, .21, .55), textColor = rgb(.16, .19, .24), muted = rgb(.34, .38, .45), pale = rgb(.84, .88, .94);
  const margin = 46, width = 503, bottom = 50, body = 9.4, lead = 1.36;
  let page, y;
  const normalizePDF = value => String(value ?? '').replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/…/g, '...').replace(/•/g, '-').replace(/→/g, 'a');
  const safe = value => Array.from(normalizePDF(value)).map(char => { try { regular.encodeText(char); return char; } catch { return '?'; } }).join('');
  const addPage = () => {
    page = pdf.addPage([595.28, 841.89]); y = 790;
    page.drawText('Jorkcáceres  |  Radiografía de un proceso', { x: margin, y: 812, size: 9.5, font: bold, color: ink });
    page.drawLine({ start: { x: margin, y: 802 }, end: { x: margin + width, y: 802 }, thickness: .6, color: pale });
  };
  const wrap = (value, size = body, strong = false, maxWidth = width) => {
    const font = strong ? bold : regular, words = safe(value).split(/\s+/).filter(Boolean), lines = []; let line = '';
    for (let word of words) {
      while (font.widthOfTextAtSize(word, size) > maxWidth) {
        if (line) { lines.push(line); line = ''; }
        let end = 1; while (end < word.length && font.widthOfTextAtSize(word.slice(0, end + 1), size) <= maxWidth) end++;
        lines.push(word.slice(0, end)); word = word.slice(end);
      }
      const next = line ? line + ' ' + word : word;
      if (font.widthOfTextAtSize(next, size) > maxWidth) { if (line) lines.push(line); line = word; } else line = next;
    }
    if (line) lines.push(line); return lines;
  };
  const rowHeight = size => size * lead;
  const ensure = height => { if (y - height < bottom) addPage(); };
  const write = (value, { size = body, strong = false, color = textColor, gap = 4, before = 0, x = margin, maxWidth = width - (x - margin) } = {}) => {
    const lines = wrap(value, size, strong, maxWidth);
    ensure(lines.length * rowHeight(size) + gap + before);
    y -= before;
    lines.forEach(line => { page.drawText(line, { x, y, size, font: strong ? bold : regular, color }); y -= rowHeight(size); });
    y -= gap;
  };
  const heading = value => { ensure(rowHeight(12.5) + 30); y -= 4; write(value, { size: 12.5, strong: true, color: ink, gap: 3 }); };
  // Texto con etiqueta en negrita y cuerpo en la misma sección.
  const entry = (label, value, gap = 3) => { if (label) write(label, { size: body, strong: true, gap: 0 }); write(value, { gap }); };
  const unit = value => value || UNKNOWN;

  addPage();
  write('RADIOGRAFÍA · MODELO ' + (record.result?.version || ''), { size: 8.5, strong: true, color: ink, gap: 3 });
  write('Radiografía de ' + r.process_name, { size: 18, strong: true, color: ink, gap: 4, before: 8 });
  write('Dirigido a: ' + r.owner + (record.contact?.company_name ? '  |  ' + record.contact.company_name : ''), { size: 10, color: muted, gap: 6 });

  heading('Lectura principal');
  write(r.reading.text);

  heading('Mapa del proceso');
  r.steps.forEach((s, i) => write((i + 1) + '. ' + s.step + '  (' + unit(s.who) + ' | ' + unit(s.tool) + ' | ' + unit(s.time) + ')', { gap: 2 }));

  heading('Dónde se atora');
  entry(r.bottleneck.where, r.bottleneck.explanation.text, 1);
  write('Causa principal: ' + r.bottleneck.cause_type, { size: 8.8, color: muted });

  heading('Tres mejoras');
  r.improvements.forEach((m, i) => {
    write((i + 1) + '. ' + m.title + '  (' + m.solution_type + ' | esfuerzo ' + (levels[m.effort] || m.effort) + ' | impacto ' + (levels[m.impact] || m.impact) + ')', { strong: true, gap: 1 });
    write(m.what, { gap: 1, x: margin + 10 });
    write('Por qué: ' + m.why.text, { gap: 3, x: margin + 10, color: muted });
  });

  heading('Línea base');
  entry('Qué medir hoy', r.baseline.measure, 1);
  entry('Hoy', unit(r.baseline.current), 1);
  if (r.baseline.volume) entry('Volumen', r.baseline.volume, 1);
  entry('Cómo saber si mejoró', r.baseline.how_to_know);

  heading('Tu victoria rápida de esta semana');
  write(r.quick_win.action, { gap: 1 });
  write('Resultado esperado: ' + r.quick_win.expected_result + '  |  Revisar: ' + r.quick_win.review_when, { color: muted });

  if (r.missing?.length) { heading('Lo que falta por medir'); r.missing.forEach(item => write('- ' + item, { gap: 1 })); }
  if (r.next_step) { heading('Siguiente paso'); write(r.next_step); }
  y -= 4; write(r.closing, { size: 9, color: muted, gap: 2 });
  write('Referencia: ' + (record.id || 'Vista de prueba'), { size: 8, color: muted, gap: 0 });
  const pages = pdf.getPages();
  pages.forEach((item, index) => item.drawText((index + 1) + ' / ' + pages.length + ' | Radiografía de un proceso', { x: margin, y: 28, size: 8.5, font: regular, color: muted }));
  return pdf.save();
}

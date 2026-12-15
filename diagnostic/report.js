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
  const ink = rgb(.051, .216, .549), sky = rgb(.42, .647, .949), textColor = rgb(.16, .19, .24), muted = rgb(.34, .38, .45);
  const pale = rgb(.84, .88, .94), soft = rgb(.949, .949, .941), tint = rgb(.91, .94, .99), white = rgb(1, 1, 1), edge = rgb(.86, .88, .92);
  const margin = 46, width = 503, bottom = 54, body = 9.4, lead = 1.36;
  let page, y;
  const normalizePDF = value => String(value ?? '').replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/…/g, '...').replace(/•/g, '-').replace(/→/g, 'a');
  const safe = value => Array.from(normalizePDF(value)).map(char => { try { regular.encodeText(char); return char; } catch { return '?'; } }).join('');
  const cap = value => { const s = String(value ?? ''); return s ? s[0].toUpperCase() + s.slice(1) : s; };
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
  const roundRect = (x, top, w, h, opts, radius = 6) => page.drawSvgPath(
    `M ${radius},0 H ${w - radius} Q ${w},0 ${w},${radius} V ${h - radius} Q ${w},${h} ${w - radius},${h} H ${radius} Q 0,${h} 0,${h - radius} V ${radius} Q 0,0 ${radius},0 Z`,
    { x, y: top, borderWidth: 0, ...opts });
  const heading = value => {
    ensure(96); y -= 8;
    page.drawRectangle({ x: margin, y: y - 3, width: 3, height: 15, color: sky });
    write(value, { size: 12.5, strong: true, color: ink, gap: 0, x: margin + 10 });
  };
  // Tarjeta con filas de texto y etiquetas; calcula su altura antes de dibujar para no partirse entre páginas.
  const card = (items, { x = margin, w = width, pad = 9, fill = white, border = edge, accent = false } = {}) => {
    const inner = w - pad * 2 - (accent ? 5 : 0), ix = x + pad + (accent ? 5 : 0);
    const rows = items.map(item => {
      if (item.chips) {
        let cx = 0, row = 0;
        const placed = item.chips.map(chip => {
          const label = safe(chip.text), tw = bold.widthOfTextAtSize(label, 7.8) + 12;
          if (cx > 0 && cx + tw > inner) { cx = 0; row++; }
          const out = { ...chip, label, cx, row, tw }; cx += tw + 5; return out;
        });
        return { ...item, placed, h: (row + 1) * 17 + (item.gap ?? 3) };
      }
      const size = item.size || body, lines = wrap(item.value, size, item.strong, inner);
      return { ...item, size, lines, h: lines.length * rowHeight(size) + (item.gap ?? 2) };
    });
    const h = pad * 2 + rows.reduce((sum, row) => sum + row.h, 0) - 2;
    ensure(h + 8);
    const top = y;
    roundRect(x, top, w, h, { color: fill, ...(border ? { borderColor: border, borderWidth: .7 } : {}) });
    if (accent) page.drawRectangle({ x, y: top - h + 5, width: 3.5, height: h - 10, color: sky });
    let cy = top - pad;
    rows.forEach(row => {
      if (row.placed) {
        row.placed.forEach(chip => {
          const chipTop = cy - chip.row * 17;
          roundRect(ix + chip.cx, chipTop, chip.tw, 14, { color: chip.solid ? ink : tint }, 7);
          page.drawText(chip.label, { x: ix + chip.cx + 6, y: chipTop - 10, size: 7.8, font: bold, color: chip.solid ? white : ink });
        });
      } else row.lines.forEach(line => { page.drawText(line, { x: ix, y: cy - row.size, size: row.size, font: row.strong ? bold : regular, color: row.color || textColor }); cy -= rowHeight(row.size); });
      if (row.placed) cy -= row.h; else cy -= row.gap ?? 2;
    });
    y = top - h - 7;
    return { top, h, page };
  };
  const unit = value => value || UNKNOWN;

  addPage();
  write('Radiografía de ' + r.process_name, { size: 20, strong: true, color: ink, gap: 4, before: 6 });
  const who = /^(t[uú]|yo|usted|mi)$/i.test(String(r.owner).trim()) ? '' : r.owner;
  write([who && 'Preparada para ' + who, record.contact?.company_name].filter(Boolean).join('  |  ') || 'Radiografía de un proceso', { size: 10, color: muted, gap: 4 });

  heading('Lectura principal');
  card([{ value: r.reading.text, size: 10 }], { fill: soft, border: null, pad: 11 });

  heading('Mapa del proceso');
  let previous = null;
  r.steps.forEach((s, i) => {
    const meta = 'Quién: ' + unit(s.who) + '   |   Herramienta: ' + unit(s.tool) + '   |   Tiempo: ' + unit(s.time);
    const { top, page: cardPage } = card([{ value: s.step, strong: true, gap: 2 }, { value: meta, size: 8.3, color: muted, gap: 0 }], { x: margin + 30, w: width - 30, pad: 8 });
    const cx = margin + 11, cy = top - 17;
    if (previous && previous.page === cardPage) cardPage.drawLine({ start: { x: cx, y: previous.y - 10 }, end: { x: cx, y: cy + 10 }, thickness: 1.4, color: sky });
    cardPage.drawCircle({ x: cx, y: cy, size: 10, color: ink });
    const label = String(i + 1);
    cardPage.drawText(label, { x: cx - bold.widthOfTextAtSize(label, 9) / 2, y: cy - 3.2, size: 9, font: bold, color: white });
    previous = { page: cardPage, y: cy };
  });

  heading('Dónde se atora');
  card([
    { value: r.bottleneck.where, strong: true, size: 10.5, color: ink, gap: 3 },
    { value: r.bottleneck.explanation.text, gap: 5 },
    { chips: [{ text: 'Causa principal: ' + r.bottleneck.cause_type }], gap: 0 }
  ], { accent: true, fill: tint, border: null, pad: 11 });

  heading('Tres mejoras');
  r.improvements.forEach((m, i) => card([
    { value: (i + 1) + '. ' + m.title, strong: true, size: 10.5, color: ink, gap: 4 },
    { chips: [{ text: cap(m.solution_type), solid: true }, { text: 'Esfuerzo: ' + (levels[m.effort] || m.effort) }, { text: 'Impacto: ' + (levels[m.impact] || m.impact) }], gap: 4 },
    { value: m.what, gap: 3 },
    { value: 'Por qué: ' + m.why.text, color: muted, gap: 0 }
  ]));

  heading('Línea base');
  const base = [{ value: 'Qué medir hoy', strong: true, size: 8.6, color: ink, gap: 0 }, { value: r.baseline.measure, gap: 4 },
    { value: 'Hoy', strong: true, size: 8.6, color: ink, gap: 0 }, { value: unit(r.baseline.current), gap: 4 }];
  if (r.baseline.volume) base.push({ value: 'Volumen', strong: true, size: 8.6, color: ink, gap: 0 }, { value: r.baseline.volume, gap: 4 });
  base.push({ value: 'Cómo saber si mejoró', strong: true, size: 8.6, color: ink, gap: 0 }, { value: r.baseline.how_to_know, gap: 0 });
  card(base, { fill: soft, border: null, pad: 11 });

  heading('Tu victoria rápida de esta semana');
  card([
    { value: r.quick_win.action, strong: true, gap: 4 },
    { value: 'Resultado esperado: ' + r.quick_win.expected_result, gap: 2 },
    { value: 'Cuándo revisarlo: ' + r.quick_win.review_when, color: muted, gap: 0 }
  ], { accent: true, fill: tint, border: null, pad: 11 });

  const closing = [];
  if (r.missing?.length) { closing.push({ value: 'Lo que falta por medir', strong: true, size: 10, color: ink, gap: 2 }); r.missing.forEach(item => closing.push({ value: '- ' + item, gap: 1 })); closing.push({ value: '', gap: 3 }); }
  if (r.next_step) closing.push({ value: 'Siguiente paso', strong: true, size: 10, color: ink, gap: 2 }, { value: r.next_step, gap: 5 });
  closing.push({ value: r.closing, size: 9, color: muted, gap: 0 });
  y -= 4; card(closing, { fill: soft, border: null, pad: 11 });
  const pages = pdf.getPages();
  pages.forEach((item, index) => item.drawText((index + 1) + ' / ' + pages.length + ' | Radiografía de un proceso', { x: margin, y: 28, size: 8.5, font: regular, color: muted }));
  return pdf.save();
}

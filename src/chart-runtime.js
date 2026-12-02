import {CHART_PRESETS, chartPreset, normalizeChartData, chartSummary} from '../lib/chart-presets.js';
const NS = 'http://www.w3.org/2000/svg';
const P = 640, PH = 300;
const PALETTE = ['var(--cm-accent)', 'var(--cm-green)', 'var(--cm-violet)', 'var(--cm-amber)', 'var(--cm-red)'];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
const easeOutQuint = t => 1 - Math.pow(1 - t, 5);
const easeOutBack = t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const el = (tag, cls, text) => { const node = document.createElement(tag); if (cls) node.className = cls; if (text !== undefined) node.textContent = text; return node; };
const svgEl = (tag, attrs = {}, cls) => { const node = document.createElementNS(NS, tag); if (cls) node.setAttribute('class', cls); for (const [key, value] of Object.entries(attrs)) if (value !== undefined) node.setAttribute(key, String(value)); return node; };
const svgText = (text, attrs = {}) => { const node = svgEl('text', attrs); node.textContent = text; return node; };
const fmt = (api, value, decimals = 0) => typeof api.formatNumber === 'function' ? api.formatNumber(value, decimals) : Number(value).toFixed(decimals);
const pct = value => `${(value * 100).toFixed(1)}%`;

function linePath(points) { return points.map((point, index) => `${index ? 'L' : 'M'}${point[0].toFixed(1)} ${point[1].toFixed(1)}`).join(' '); }
function smoothPath(points) {
  if (points.length < 2) return linePath(points);
  let path = `M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let index = 0; index < points.length - 1; index++) {
    const p0 = points[Math.max(0, index - 1)], p1 = points[index], p2 = points[index + 1], p3 = points[Math.min(points.length - 1, index + 2)];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
    path += `C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return path;
}
function areaPath(points, baseline) { return `${linePath(points)}L${points.at(-1)[0].toFixed(1)} ${baseline.toFixed(1)}L${points[0][0].toFixed(1)} ${baseline.toFixed(1)}Z`; }
function arcPath(cx, cy, radius, start, end) {
  const x1 = cx + radius * Math.cos(start * Math.PI / 180), y1 = cy + radius * Math.sin(start * Math.PI / 180);
  const x2 = cx + radius * Math.cos(end * Math.PI / 180), y2 = cy + radius * Math.sin(end * Math.PI / 180);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)}A${radius} ${radius} 0 ${Math.abs(end - start) > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}
function scaleLinear(domainMin, domainMax, rangeMin, rangeMax) {
  const span = domainMax - domainMin || 1;
  return value => rangeMin + (value - domainMin) / span * (rangeMax - rangeMin);
}
function ticks(min, max, count = 4) { const step = (max - min) / count; return Array.from({length: count + 1}, (_, index) => min + step * index); }
function marker(svg, area, low, high) {
  for (const value of ticks(low, high, 4)) {
    const y = area.y(value);
    svg.append(svgEl('line', {x1: area.left, x2: area.left + area.width, y1: y, y2: y}, 'cm-grid-line'));
    svg.append(svgText(Number(value.toPrecision(3)).toLocaleString(), {x: area.left - 8, y: y + 4, 'text-anchor': 'end'}, 'cm-axis-text'));
  }
}
function stageOf(root) { const stage = el('div', 'cm-stage'); root.append(stage); return stage; }
function tipFor(stage) {
  const tip = el('div', 'cm-tip'); tip.setAttribute('role', 'tooltip'); stage.append(tip);
  let visible = false;
  return {
    show(html, clientX, clientY) { const box = stage.getBoundingClientRect(); tip.innerHTML = html; tip.style.left = `${clientX - box.left}px`; tip.style.top = `${clientY - box.top}px`; tip.dataset.show = 'true'; visible = true; },
    showAt(html, x, y) { tip.innerHTML = html; tip.style.left = `${x}px`; tip.style.top = `${y}px`; tip.dataset.show = 'true'; visible = true; },
    hide() { if (visible) tip.dataset.show = 'false'; visible = false; }
  };
}
function bindTip(ctx, target, html, point) {
  ctx.on(target, 'pointerenter', event => ctx.tip.show(html, event.clientX, event.clientY));
  ctx.on(target, 'pointermove', event => ctx.tip.show(html, event.clientX, event.clientY));
  ctx.on(target, 'pointerleave', () => ctx.tip.hide());
  ctx.on(target, 'focus', () => { if (point[0] || point[1]) return ctx.tip.showAt(html, point[0], point[1]); const box = target.getBoundingClientRect(), stage = ctx.stage.getBoundingClientRect(); ctx.tip.showAt(html, box.left - stage.left + box.width / 2, box.top - stage.top); });
  ctx.on(target, 'blur', () => ctx.tip.hide());
}
function legend(parent, entries) { const node = el('div', 'cm-legend'); parent.append(node); return {node, add(label, color, value) { const item = el('div', 'cm-legend-item'); const dot = el('span', 'cm-legend-dot'); dot.style.background = color; const text = el('span', null, label); item.append(dot, text); if (value !== undefined) { const strong = el('strong', null, value); item.append(strong); } node.append(item); return item; }}; }
function dataDetails(root, rows) {
  if (!Array.isArray(rows) || !rows.length) return;
  const details = el('details', 'cm-data'), summary = el('summary', null, '数据');
  const table = el('table'), body = el('tbody');
  for (const row of rows.slice(0, 60)) { const tr = el('tr'); for (const cell of row) tr.append(el('td', null, String(cell))); body.append(tr); }
  table.append(body); details.append(summary, table); root.append(details);
}

export function createChartAPI(api) {
  function createChart({preset, data, speed = 1, showcase = false, rows, title}) {
    const descriptor = chartPreset(preset);
    const chart = {root: el('figure', 'cm-chart'), cleanups: [], destroyed: false, showcase};
    chart.root.dataset.preset = descriptor.id;
    const caption = el('figcaption', 'cm-caption');
    caption.append(el('strong', null, title || descriptor.name), el('span', null, descriptor.description));
    chart.root.append(caption);
    const stage = stageOf(chart.root);
    const controller = new AbortController();
    const ctx = {
      api, data, speed: clamp(Number(speed) || 1, 0.25, 2), showcase,
      root: chart.root, stage, tip: tipFor(stage), signal: controller.signal,
      on(target, type, fn, options) { target.addEventListener(type, fn, {...options, signal: controller.signal}); },
      cleanup(fn) { chart.cleanups.push(fn); },
      reduced: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    };
    let renderer;
    try { renderer = renderers[descriptor.id](ctx); }
    catch (error) { stage.append(el('p', 'cm-error', error.message)); renderer = {}; }
    dataDetails(chart.root, rows ?? []);
    chart.destroy = () => { if (chart.destroyed) return; chart.destroyed = true; controller.abort(); for (const cleanup of chart.cleanups) try { cleanup(); } catch {} renderer?.destroy?.(); };
    return chart;
  }

  function mount(target, spec = {}) {
    const host = typeof target === 'string' ? document.querySelector(target) : target;
    if (!host || !host.replaceChildren) throw Error('Motion charts: target element not found');
    if (!spec || typeof spec !== 'object') throw Error('Motion charts: options must be an object');
    if (spec.preset === 'showcase') return mountShowcase(host, spec);
    const data = normalizeChartData(spec.preset, spec.data ?? {});
    const chart = createChart({preset: spec.preset, data, speed: spec.speed, rows: spec.rows, title: spec.title});
    host.replaceChildren(chart.root);
    for (const fallback of document.querySelectorAll('[data-chart-fallback]')) fallback.hidden = true;
    return Object.freeze({root: chart.root, preset: spec.preset, destroy: chart.destroy});
  }

  function mountShowcase(target, options = {}) {
    const host = typeof target === 'string' ? document.querySelector(target) : target;
    if (!host) throw Error('Motion charts: target element not found');
    const wrap = el('section', 'cm-showcase');
    const head = el('div', 'cm-showcase-head');
    head.append(el('h2', null, options.title || '20 种图表与数据动效'), el('span', null, '统一 showcase；建议以 0.5× 速度验收舒适节奏。'));
    const grid = el('div', 'cm-showcase-grid'); wrap.append(head, grid);
    const charts = CHART_PRESETS.map(preset => {
      const card = el('div', 'cm-showcase-card');
      const data = normalizeChartData(preset.id, {});
      const chart = createChart({preset: preset.id, data, speed: options.speed, showcase: true, title: preset.name});
      card.append(chart.root); grid.append(card); return chart;
    });
    host.replaceChildren(wrap);
    for (const fallback of document.querySelectorAll('[data-chart-fallback]')) fallback.hidden = true;
    return Object.freeze({root: wrap, destroy() { for (const chart of charts) chart.destroy(); }});
  }

  return Object.freeze({mount, mountShowcase, normalize: normalizeChartData, summary: chartSummary, presets: CHART_PRESETS.map(({id, name, category, description}) => ({id, name, category, description}))});
}

function animate(ctx, {duration = 720, delay = 0, frame, done}) {
  let elapsed = 0, finished = false, immediate = false, stop = () => {};
  const total = (duration / ctx.speed) / 1000, wait = delay / 1000;
  const step = ({delta, reducedMotion}) => {
    if (reducedMotion) { if (!finished) { finished = true; frame(1); done?.(); immediate = true; } return; }
    elapsed += delta;
    const t = clamp((elapsed - wait) / total, 0, 1);
    frame(t);
    if (t >= 1 && !finished) { finished = true; done?.(); stop(); }
  };
  stop = ctx.api.animate(step);
  if (immediate) stop();
  ctx.cleanup(stop);
  return stop;
}

function renderKpi(ctx) {
  const box = el('div', 'cm-kpi'), value = el('div', 'cm-kpi-value');
  const row = el('div', 'cm-kpi-row'), delta = el('span', 'cm-kpi-delta');
  const label = el('span', 'cm-kpi-label', ctx.data.label);
  delta.dataset.negative = String(ctx.data.delta < 0);
  delta.textContent = `${ctx.data.delta >= 0 ? '+' : ''}${ctx.data.delta}% ${ctx.data.deltaLabel}`;
  row.append(value, delta);
  box.append(label, row, el('p', 'cm-kpi-caption', ctx.data.caption));
  ctx.stage.append(box);
  const render = t => { value.textContent = `${ctx.data.prefix}${fmt(ctx.api, ctx.data.value * easeOutCubic(t), ctx.data.decimals)}${ctx.data.suffix}`; };
  animate(ctx, {duration: 800, frame: render, done: () => { render(1); delta.dataset.pop = 'true'; }});
  return {};
}

function renderSplitFlap(ctx) {
  const box = el('div', 'cm-flap'), accessible = el('span', 'cm-flap-value', `${ctx.data.label} ${ctx.data.value}`);
  const digits = String(Math.round(ctx.data.value)).padStart(ctx.data.digits, '0').slice(-ctx.data.digits);
  const columns = [];
  for (const [index, character] of [...digits].entries()) {
    const column = el('div', 'cm-flap-digit'), windowNode = el('div', 'cm-flap-window'), strip = el('div', 'cm-flap-strip');
    for (let cycle = 0; cycle < 3; cycle++) for (let number = 0; number < 10; number++) strip.append(el('div', 'cm-flap-num', String(number)));
    strip.append(el('div', 'cm-flap-num', character));
    windowNode.append(strip); column.append(windowNode); box.append(column);
    columns.push({strip, target: Number(character) + 30, index});
  }
  ctx.stage.append(box, accessible, el('p', 'cm-flap-label', ctx.data.label), el('p', 'cm-kpi-caption', ctx.data.caption));
  const render = t => {
    for (const column of columns) {
      const start = column.index * 0.055;
      const local = easeOutQuint(clamp((t - start) / Math.max(0.2, 1 - start), 0, 1));
      column.strip.style.transform = `translateY(${-column.target * 68 * local}px)`;
    }
  };
  animate(ctx, {duration: 1100, frame: render, done: () => render(1)});
  return {};
}

function renderSparkline(ctx) {
  const wrap = el('div', 'cm-spark'), copy = el('div', 'cm-spark-copy');
  const value = el('div', 'cm-kpi-value'), label = el('span', 'cm-kpi-label', ctx.data.label);
  const delta = el('span', 'cm-kpi-delta'); delta.dataset.negative = String(ctx.data.delta < 0); delta.textContent = `${ctx.data.delta >= 0 ? '+' : ''}${ctx.data.delta}%`;
  copy.append(label, value, delta);
  const svg = svgEl('svg', {viewBox: '0 0 360 110', role: 'img', 'aria-label': `${ctx.data.label}趋势，${ctx.data.spark.join(' 到 ')}`});
  const spark = ctx.data.spark, low = Math.min(...spark), high = Math.max(...spark), range = high - low || 1;
  const points = spark.map((number, index) => [14 + index / Math.max(1, spark.length - 1) * 332, 92 - (number - low) / range * 72]);
  const line = svgEl('path', {d: smoothPath(points), class: 'cm-line', stroke: 'var(--cm-accent)'});
  const area = svgEl('path', {d: `${smoothPath(points)}L${points.at(-1)[0]} 98L${points[0][0]} 98Z`, fill: 'var(--cm-accent)', class: 'cm-area'});
  const dot = svgEl('circle', {cx: points.at(-1)[0], cy: points.at(-1)[1], r: 4, fill: 'var(--cm-accent)'});
  svg.append(area, line, dot); wrap.append(copy, svg); ctx.stage.append(wrap);
  const length = line.getTotalLength?.() ?? 400;
  line.style.strokeDasharray = length; line.style.strokeDashoffset = length;
  const render = t => { value.textContent = `${ctx.data.prefix}${fmt(ctx.api, ctx.data.value * easeOutCubic(t), 0)}${ctx.data.suffix}`; line.style.strokeDashoffset = String(length * (1 - easeOutCubic(clamp(t / 0.85, 0, 1)))); area.style.opacity = String(clamp((t - 0.35) / 0.5, 0, 1) * .22); dot.setAttribute('opacity', String(clamp((t - 0.65) / 0.35, 0, 1))); };
  animate(ctx, {duration: 900, frame: render, done: () => { render(1); if (ctx.showcase) return; const loop = ctx.api.animate(({time, reducedMotion}) => { if (reducedMotion) { dot.setAttribute('r', 4); dot.setAttribute('opacity', 1); return; } const pulse = 0.5 + 0.5 * Math.sin(time * 2.8); dot.setAttribute('r', String(3.5 + pulse * 2.5)); dot.setAttribute('opacity', String(.55 + pulse * .45)); }); ctx.cleanup(loop); }});
  return {};
}

function renderGauge(ctx) {
  const svg = svgEl('svg', {viewBox: `0 0 ${P} ${PH}`, role: 'img', 'aria-label': `${ctx.data.label} ${ctx.data.value} / ${ctx.data.max} ${ctx.data.unit}`});
  const cx = P / 2, cy = 238, r = 190;
  svg.append(svgEl('path', {d: `M${cx - r} ${cy}A${r} ${r} 0 0 1 ${cx + r} ${cy}`, fill: 'none', stroke: 'var(--cm-soft)', 'stroke-width': 22, 'stroke-linecap': 'round'}));
  const arc = svgEl('path', {d: `M${cx - r} ${cy}A${r} ${r} 0 0 1 ${cx + r} ${cy}`, fill: 'none', stroke: 'var(--cm-accent)', 'stroke-width': 22, 'stroke-linecap': 'round'});
  svg.append(arc);
  for (let index = 0; index <= 4; index++) {
    const angle = (-180 + index * 45) * Math.PI / 180;
    const x1 = cx + (r + 20) * Math.cos(angle), y1 = cy + (r + 20) * Math.sin(angle), x2 = cx + (r + 32) * Math.cos(angle), y2 = cy + (r + 32) * Math.sin(angle);
    svg.append(svgEl('line', {x1, x2, y1, y2, stroke: 'var(--cm-line)', 'stroke-width': 2}));
  }
  const needle = svgEl('g');
  const needleLine = svgEl('line', {x1: cx, y1: cy, x2: cx, y2: cy - r + 36, stroke: 'var(--cm-ink)', 'stroke-width': 5, 'stroke-linecap': 'round'});
  needle.append(needleLine, svgEl('circle', {cx, cy, r: 10, fill: 'var(--cm-ink)'}));
  const valueText = svgText('', {x: cx, y: cy - 56, 'text-anchor': 'middle', class: 'cm-gauge-value'});
  const labelText = svgText(`${ctx.data.label} / ${ctx.data.max} ${ctx.data.unit}`, {x: cx, y: cy + 32, 'text-anchor': 'middle', class: 'cm-gauge-label'});
  svg.append(needle, valueText, labelText); ctx.stage.append(svg);
  const length = arc.getTotalLength?.() ?? 600;
  arc.style.strokeDasharray = length; arc.style.strokeDashoffset = length;
  const ratio = (ctx.data.value - ctx.data.min) / (ctx.data.max - ctx.data.min);
  const render = t => {
    const eased = easeOutCubic(t), needleT = easeOutBack(clamp(t / .9, 0, 1));
    arc.style.strokeDashoffset = String(length * (1 - ratio * eased));
    const angle = -90 + 180 * ratio * needleT;
    needle.setAttribute('transform', `rotate(${angle} ${cx} ${cy})`);
    valueText.textContent = fmt(ctx.api, ctx.data.min + (ctx.data.value - ctx.data.min) * eased, 0);
  };
  animate(ctx, {duration: 950, frame: render, done: () => render(1)});
  return {};
}

function renderSegmented(ctx) {
  const wrap = el('div', 'cm-stack'), track = el('div', 'cm-bar-track'), legendNode = legend(wrap);
  const total = ctx.data.items.reduce((sum, item) => sum + item.value, 0), colorFor = index => PALETTE[index % PALETTE.length];
  const segments = [];
  for (const [index, item] of ctx.data.items.entries()) {
    const segment = el('span', 'cm-seg'); segment.tabIndex = 0; segment.style.background = colorFor(index);
    const value = item.value / total;
    segment.dataset.value = String(item.value); segment.dataset.label = item.label; segment.dataset.percent = pct(value);
    segment.setAttribute('role', 'img'); segment.setAttribute('aria-label', `${item.label} ${item.value} ${ctx.data.unit}，占 ${pct(value)}`);
    bindTip(ctx, segment, `<b>${item.label}</b> ${item.value} ${ctx.data.unit} · ${pct(value)}`, [0, 0]);
    track.append(segment); segments.push({segment, value});
    legendNode.add(item.label, colorFor(index), pct(value));
  }
  wrap.prepend(track); ctx.stage.append(wrap);
  const render = t => { for (const [index, entry] of segments.entries()) { const start = index * 0.07; entry.segment.style.width = `${entry.value * 100 * easeOutCubic(clamp((t - start) / Math.max(.25, 1 - start), 0, 1))}%`; } };
  animate(ctx, {duration: 900, frame: render, done: () => render(1)});
  return {};
}

function renderBars(ctx) {
  const svg = svgEl('svg', {viewBox: `0 0 ${P} ${PH}`, role: 'img', 'aria-label': ctx.data.label});
  const area = {left: 54, right: 18, top: 24, bottom: 46};
  area.width = P - area.left - area.right; area.height = PH - area.top - area.bottom;
  const items = ctx.data.items, high = Math.max(...items.map(item => item.value), 0) || 1;
  const y = scaleLinear(0, high, area.top + area.height, area.top);
  const cell = area.width / items.length, barWidth = Math.min(56, cell * .58), peak = items.reduce((best, item, index) => item.value > items[best].value ? index : best, 0);
  marker(svg, {...area, y}, 0, high);
  const bars = items.map((item, index) => {
    const x = area.left + cell * index + cell / 2, group = svgEl('g', {'class': 'cm-bar-wrap', tabindex: 0});
    const rect = svgEl('rect', {x: x - barWidth / 2, y: y(item.value), width: barWidth, height: 0, rx: 6, fill: index === peak ? 'var(--cm-green)' : 'var(--cm-accent)', opacity: index === peak ? .95 : .55, class: 'cm-bar'});
    const hit = svgEl('rect', {x: area.left + cell * index, y: area.top, width: cell, height: area.height, fill: 'transparent'});
    const label = svgText(item.label, {x, y: PH - 20, 'text-anchor': 'middle'}, 'cm-axis-text');
    group.append(rect, hit, label);
    if (index === peak) group.append(svgText(fmt(ctx.api, item.value, 0), {x, y: y(item.value) - 10, 'text-anchor': 'middle'}, 'cm-value-text'));
    bindTip(ctx, hit, `<b>${item.label}</b> ${fmt(ctx.api, item.value, 0)} ${ctx.data.unit}`, [x, y(item.value)]);
    svg.append(group); return {rect, value: item.value};
  });
  ctx.stage.append(svg);
  const render = t => { for (const [index, bar] of bars.entries()) { const start = index * .06, local = easeOutBack(clamp((t - start) / Math.max(.3, 1 - start), 0, 1)); bar.rect.setAttribute('height', String(Math.max(0, (y(0) - y(bar.value)) * local))); bar.rect.setAttribute('y', String(y(0) - (y(0) - y(bar.value)) * local)); } };
  animate(ctx, {duration: 1050, frame: render, done: () => render(1)});
  return {};
}

function renderThreshold(ctx) {
  const svg = svgEl('svg', {viewBox: `0 0 ${P} ${PH}`, role: 'img', 'aria-label': `${ctx.data.label}，目标 ${ctx.data.target}${ctx.data.unit}`});
  const area = {left: 54, right: 18, top: 24, bottom: 46}; area.width = P - area.left - area.right; area.height = PH - area.top - area.bottom;
  const items = ctx.data.items, high = Math.max(...items.map(item => item.value), ctx.data.target) * 1.12 || 1;
  const y = scaleLinear(0, high, area.top + area.height, area.top), cell = area.width / [...items].length;
  marker(svg, {...area, y}, 0, high);
  const bisect = svgEl('line', {x1: area.left, x2: area.left, y1: y(ctx.data.target), y2: y(ctx.data.target), class: 'cm-target'}); svg.append(bisect);
  const targetText = svgText(`目标 ${fmt(ctx.api, ctx.data.target, 0)}${ctx.data.unit}`, {x: area.left + 8, y: y(ctx.data.target) - 8}, 'cm-value-text'); targetText.style.fill = 'var(--cm-amber)'; svg.append(targetText);
  const bars = items.map((item, index) => {
    const x = area.left + cell * (index + .5), passed = item.value >= ctx.data.target, group = svgEl('g', {'class': 'cm-bar-wrap', tabindex: 0});
    const rect = svgEl('rect', {x: x - Math.min(34, cell * .3), y: y(item.value), width: Math.min(68, cell * .6), height: 0, rx: 5, fill: passed ? 'var(--cm-green)' : 'var(--cm-accent)', opacity: passed ? .95 : .45, class: 'cm-bar'});
    const hit = svgEl('rect', {x: area.left + cell * index, y: area.top, width: cell, height: area.height, fill: 'transparent'});
    group.append(rect, hit, svgText(item.label, {x, y: PH - 20, 'text-anchor': 'middle'}, 'cm-axis-text'));
    bindTip(ctx, hit, `<b>${item.label}</b> ${fmt(ctx.api, item.value, 0)}${ctx.data.unit} · ${passed ? '达标' : '未达标'}`, [x, y(item.value)]);
    svg.append(group); return {rect, value: item.value};
  });
  ctx.stage.append(svg);
  const render = t => {
    const lineT = easeOutCubic(clamp(t / .45, 0, 1));
    bisect.setAttribute('x2', String(area.left + area.width * lineT)); targetText.setAttribute('opacity', String(lineT));
    for (const [index, bar] of bars.entries()) { const local = easeOutCubic(clamp((t - .2 - index * .035) / .6, 0, 1)), h = (y(0) - y(bar.value)) * local; bar.rect.setAttribute('height', String(Math.max(0, h))); bar.rect.setAttribute('y', String(y(0) - h)); }
  };
  animate(ctx, {duration: 1000, frame: render, done: () => render(1)});
  return {};
}

function renderBarRace(ctx) {
  const wrap = el('div', 'cm-race'), stage = ctx.stage, data = ctx.data;
  stage.append(wrap);
  const frames = data.frames, labels = data.labels, max = Math.max(...frames.flat().map(item => item.value), 1);
  wrap.style.height = `${labels.length * 44}px`;
  const rows = new Map(labels.map(label => {
    const row = el('div', 'cm-race-row'), name = el('div', 'cm-race-label', label), track = el('div', 'cm-race-track'), fill = el('div', 'cm-race-fill'), value = el('div', 'cm-race-value');
    track.append(fill, value); row.append(name, track); wrap.append(row); return [label, {row, fill, value, label}];
  }));
  const order = frame => [...labels].sort((a, b) => (frame.find(item => item.label === b)?.value ?? 0) - (frame.find(item => item.label === a)?.value ?? 0));
  const state = {frame: 0, values: Object.fromEntries(labels.map(label => [label, 0])), ranks: Object.fromEntries(labels.map(label => [label, labels.indexOf(label)]))};
  let timer = 0, disposed = false;
  const paint = () => {
    const sorted = order(frames[Math.min(state.frame, frames.length - 1)]);
    for (const [label, entry] of rows) {
      const value = state.values[label] ?? 0, rank = state.ranks[label] ?? 0;
      entry.fill.style.width = `${(value / max) * 100}%`; entry.value.textContent = `${fmt(ctx.api, value, 0)}${data.unit}`;
      entry.row.style.transform = `translateY(${rank * 44}px)`;
      entry.row.dataset.first = String(sorted[0] === label);
    }
  };
  const transition = (nextFrame, done) => {
    if (disposed) return;
    const targetValues = Object.fromEntries(labels.map(label => [label, frames[nextFrame].find(item => item.label === label)?.value ?? 0]));
    const targetRanks = Object.fromEntries(order(frames[nextFrame]).map((label, index) => [label, index]));
    const fromValues = {...state.values}, fromRanks = {...state.ranks};
    animate(ctx, {duration: 760, frame: t => {
      for (const label of labels) { state.values[label] = fromValues[label] + (targetValues[label] - fromValues[label]) * easeOutCubic(t); state.ranks[label] = fromRanks[label] + (targetRanks[label] - fromRanks[label]) * easeOutCubic(t); }
      paint();
    }, done: () => { state.frame = nextFrame; state.values = targetValues; state.ranks = targetRanks; paint(); done?.(); }});
  };
  const advance = () => {
    if (disposed) return;
    if (state.frame >= frames.length - 1) return;
    transition(state.frame + 1, () => { if (state.frame < frames.length - 1) timer = window.setTimeout(advance, Math.round(900 / ctx.speed)); });
  };
  paint();
  if (ctx.reduced) transition(frames.length - 1);
  else timer = window.setTimeout(advance, Math.round(700 / ctx.speed));
  ctx.cleanup(() => { disposed = true; window.clearTimeout(timer); });
  return {};
}

function renderYoY(ctx) {
  const svg = svgEl('svg', {viewBox: `0 0 ${P} ${PH}`, role: 'img', 'aria-label': `${ctx.data.label}，${ctx.data.currentLabel}与${ctx.data.previousLabel}`});
  const area = {left: 54, right: 18, top: 24, bottom: 46}; area.width = P - area.left - area.right; area.height = PH - area.top - area.bottom;
  const length = Math.max(ctx.data.current.length, ctx.data.previous.length), high = Math.max(...ctx.data.current.map(item => item.value), ...ctx.data.previous.map(item => item.value), 1) * 1.1;
  const y = scaleLinear(0, high, area.top + area.height, area.top), cell = area.width / length, width = Math.min(44, cell * .5);
  marker(svg, {...area, y}, 0, high);
  const ghosts = [], solids = [];
  for (let index = 0; index < length; index++) {
    const current = ctx.data.current[index], previous = ctx.data.previous[index], x = area.left + cell * (index + .5);
    if (previous) { const rect = svgEl('rect', {x: x - width / 2, y: y(previous.value), width, height: Math.max(0, y(0) - y(previous.value)), rx: 4, fill: 'none', stroke: 'var(--cm-muted)', 'stroke-width': 1.6, 'stroke-dasharray': '5 4', opacity: .55}); svg.append(rect); ghosts.push(rect); }
    if (current) {
      const group = svgEl('g', {'class': 'cm-bar-wrap', tabindex: 0}), rect = svgEl('rect', {x: x - width / 2 + 5, y: y(current.value), width: width - 10, height: 0, rx: 4, fill: 'var(--cm-accent)', opacity: .88, class: 'cm-bar'});
      const hit = svgEl('rect', {x: area.left + cell * index, y: area.top, width: cell, height: area.height, fill: 'transparent'});
      group.append(rect, hit, svgText(current.label, {x, y: PH - 20, 'text-anchor': 'middle'}, 'cm-axis-text'));
      bindTip(ctx, hit, `<b>${current.label}</b> ${ctx.data.currentLabel} ${fmt(ctx.api, current.value, 0)}${ctx.data.unit} · ${ctx.data.previousLabel} ${fmt(ctx.api, previous?.value ?? 0, 0)}${ctx.data.unit}`, [x, y(current.value)]);
      svg.append(group); solids.push({rect, value: current.value});
    }
  }
  ctx.stage.append(svg);
  const legendNode = legend(ctx.stage);
  legendNode.add(ctx.data.currentLabel, 'var(--cm-accent)'); legendNode.add(ctx.data.previousLabel, 'var(--cm-muted)');
  const render = t => {
    for (const ghost of ghosts) ghost.setAttribute('opacity', String(.55 * easeOutCubic(clamp(t / .45, 0, 1))));
    for (const [index, solid] of solids.entries()) { const local = easeOutCubic(clamp((t - .2 - index * .05) / .7, 0, 1)), h = (y(0) - y(solid.value)) * local; solid.rect.setAttribute('height', String(Math.max(0, h))); solid.rect.setAttribute('y', String(y(0) - h)); }
  };
  animate(ctx, {duration: 1000, frame: render, done: () => render(1)});
  return {};
}

function renderStacked(ctx) {
  const svg = svgEl('svg', {viewBox: `0 0 ${P} ${PH}`, role: 'img', 'aria-label': ctx.data.label});
  const area = {left: 54, right: 18, top: 24, bottom: 46}; area.width = P - area.left - area.right; area.height = PH - area.top - area.bottom;
  const totals = ctx.data.items.map(item => item.segments.reduce((sum, value) => sum + value, 0)), high = Math.max(...totals, 1) * 1.08;
  const y = scaleLinear(0, high, area.top + area.height, area.top), cell = area.width / ctx.data.items.length, width = Math.min(64, cell * .58), layers = [];
  marker(svg, {...area, y}, 0, high);
  for (const [itemIndex, item] of ctx.data.items.entries()) {
    let cumulative = 0;
    for (const [categoryIndex, value] of item.segments.entries()) {
      const x = area.left + cell * (itemIndex + .5), bottom = y(cumulative), top = y(cumulative + value);
      const rect = svgEl('rect', {x: x - width / 2, y: bottom, width, height: 0, rx: 2, fill: PALETTE[categoryIndex % PALETTE.length], opacity: .82, 'data-category': categoryIndex, class: 'cm-bar'});
      rect.tabIndex = 0; rect.setAttribute('aria-label', `${item.label} ${ctx.data.categories[categoryIndex]} ${value}${ctx.data.unit}`);
      bindTip(ctx, rect, `<b>${item.label} · ${ctx.data.categories[categoryIndex]}</b> ${fmt(ctx.api, value, 0)}${ctx.data.unit}`, [x, top]);
      svg.append(rect); layers.push({rect, value, bottom, top, categoryIndex, itemIndex});
      cumulative += value;
    }
    svg.append(svgText(item.label, {x: area.left + cell * (itemIndex + .5), y: PH - 20, 'text-anchor': 'middle'}, 'cm-axis-text'));
  }
  ctx.stage.append(svg);
  const legendNode = legend(ctx.stage); ctx.data.categories.forEach((category, index) => legendNode.add(category, PALETTE[index % PALETTE.length]));
  const highlight = category => { for (const layer of layers) layer.rect.setAttribute('opacity', category === undefined || layer.categoryIndex === category ? .82 : .28); };
  for (const [index, item] of [...legendNode.node.children].entries()) { item.tabIndex = 0; item.addEventListener('pointerenter', () => highlight(index), {signal: ctx.signal}); item.addEventListener('pointerleave', () => highlight(), {signal: ctx.signal}); item.addEventListener('focus', () => highlight(index), {signal: ctx.signal}); item.addEventListener('blur', () => highlight(), {signal: ctx.signal}); }
  const render = t => { for (const layer of layers) { const local = easeOutCubic(clamp((t - layer.itemIndex * .06 - layer.categoryIndex * .05) / .55, 0, 1)), height = (layer.bottom - layer.top) * local; layer.rect.setAttribute('height', String(Math.max(0, height))); layer.rect.setAttribute('y', String(layer.bottom - height)); } };
  animate(ctx, {duration: 950, frame: render, done: () => render(1)});
  return {};
}

function renderPath(ctx) {
  const svg = svgEl('svg', {viewBox: `0 0 ${P} ${PH}`, role: 'img', 'aria-label': ctx.data.label});
  const area = {left: 50, right: 20, top: 24, bottom: 46}; area.width = P - area.left - area.right; area.height = PH - area.top - area.bottom;
  const values = ctx.data.items.map(item => item.value), low = Math.min(...values, 0), high = Math.max(...values, 1);
  const y = scaleLinear(low, high, area.top + area.height, area.top), x = scaleLinear(0, Math.max(1, values.length - 1), area.left, area.left + area.width);
  const points = values.map((value, index) => [x(index), y(value)]);
  const line = svgEl('path', {d: smoothPath(points), class: 'cm-line', stroke: 'var(--cm-accent)'});
  const areaNode = ctx.data.area ? svgEl('path', {d: areaPath(points, y(low)), fill: 'var(--cm-accent)', class: 'cm-area'}) : null;
  marker(svg, {...area, y}, low, high);
  if (areaNode) svg.append(areaNode);
  svg.append(line);
  for (const [index, point] of points.entries()) {
    const hit = svgEl('circle', {cx: point[0], cy: point[1], r: 12, fill: 'transparent', tabindex: 0, class: 'cm-point'});
    hit.setAttribute('aria-label', `${ctx.data.items[index].label}: ${ctx.data.items[index].value}${ctx.data.unit}`);
    bindTip(ctx, hit, `<b>${ctx.data.items[index].label}</b> ${fmt(ctx.api, ctx.data.items[index].value, 0)}${ctx.data.unit}`, point);
    svg.append(hit, svgEl('circle', {cx: point[0], cy: point[1], r: 3.4, fill: 'var(--cm-accent)', class: 'cm-dot'}));
  }
  ctx.stage.append(svg);
  const length = line.getTotalLength?.() ?? 800;
  line.style.strokeDasharray = length; line.style.strokeDashoffset = length;
  const render = t => { const draw = easeOutCubic(clamp(t / .9, 0, 1)); line.style.strokeDashoffset = String(length * (1 - draw)); if (areaNode) areaNode.style.opacity = String(clamp((t - .45) / .5, 0, 1) * .22); };
  animate(ctx, {duration: 900, frame: render, done: () => render(1)});
  return {};
}

function renderSpotlight(ctx) {
  const svg = svgEl('svg', {viewBox: `0 0 ${P} ${PH}`, role: 'img', 'aria-label': ctx.data.label});
  const area = {left: 50, right: 20, top: 24, bottom: 46}; area.width = P - area.left - area.right; area.height = PH - area.top - area.bottom;
  const all = ctx.data.series.flatMap(series => series.values), low = Math.min(...all, 0), high = Math.max(...all, 1);
  const y = scaleLinear(low, high, area.top + area.height, area.top), x = scaleLinear(0, ctx.data.x.length - 1, area.left, area.left + area.width);
  marker(svg, {...area, y}, low, high);
  const lines = [];
  for (const [index, series] of ctx.data.series.entries()) {
    const points = series.values.map((value, point) => [x(point), y(value)]);
    const line = svgEl('path', {d: smoothPath(points), class: series.spotlight ? 'cm-line' : 'cm-line-soft', stroke: series.spotlight ? 'var(--cm-accent)' : 'var(--cm-muted)'});
    svg.append(line); lines.push({line, series, index, points});
    if (series.spotlight) for (const [pointIndex, point] of points.entries()) { const hit = svgEl('circle', {cx: point[0], cy: point[1], r: 11, fill: 'transparent', tabindex: 0, class: 'cm-point'}); hit.setAttribute('aria-label', `${ctx.data.x[pointIndex]} ${series.values[pointIndex]}`); bindTip(ctx, hit, `<b>${ctx.data.x[pointIndex]}</b> ${series.label}: ${fmt(ctx.api, series.values[pointIndex], 0)}${ctx.data.unit}`, point); svg.append(hit, svgEl('circle', {cx: point[0], cy: point[1], r: 3.4, fill: 'var(--cm-accent)', class: 'cm-dot'})); }
  }
  ctx.stage.append(svg);
  const legendNode = legend(ctx.stage); for (const entry of lines) legendNode.add(entry.series.label, entry.series.spotlight ? 'var(--cm-accent)' : 'var(--cm-muted)');
  for (const [index, item] of [...legendNode.node.children].entries()) { item.tabIndex = 0; const focus = () => { for (const entry of lines) entry.line.style.opacity = String(entry.index === index ? 1 : .14); }; const clear = () => { for (const entry of lines) entry.line.style.opacity = entry.series.spotlight ? '1' : '.22'; }; item.addEventListener('pointerenter', focus, {signal: ctx.signal}); item.addEventListener('pointerleave', clear, {signal: ctx.signal}); item.addEventListener('focus', focus, {signal: ctx.signal}); item.addEventListener('blur', clear, {signal: ctx.signal}); }
  for (const entry of lines) { const length = entry.line.getTotalLength?.() ?? 800; entry.line.style.strokeDasharray = length; entry.line.style.strokeDashoffset = length; entry.line.dataset.length = String(length); }
  const render = t => { const draw = easeOutCubic(clamp(t / .8, 0, 1)); for (const entry of lines) entry.line.style.strokeDashoffset = String(Number(entry.line.dataset.length) * (1 - draw)); };
  animate(ctx, {duration: 850, frame: render, done: () => render(1)});
  return {};
}

function renderCrosshair(ctx) {
  const svg = svgEl('svg', {viewBox: `0 0 ${P} ${PH}`, role: 'img', 'aria-label': ctx.data.label});
  const area = {left: 50, right: 20, top: 24, bottom: 46}; area.width = P - area.left - area.right; area.height = PH - area.top - area.bottom;
  const all = ctx.data.series.flatMap(series => series.values), low = Math.min(...all, 0), high = Math.max(...all, 1);
  const y = scaleLinear(low, high, area.top + area.height, area.top), x = index => area.left + area.width * (index / Math.max(1, ctx.data.x.length - 1));
  marker(svg, {...area, y}, low, high);
  for (const [index, series] of ctx.data.series.entries()) { const color = PALETTE[index % PALETTE.length]; const points = series.values.map((value, point) => [x(point), y(value)]); svg.append(svgEl('path', {d: smoothPath(points), class: 'cm-line', stroke: color, opacity: .9})); }
  const cross = svgEl('line', {x1: x(0), x2: x(0), y1: area.top, y2: area.top + area.height, class: 'cm-crosshair', opacity: 0}); svg.append(cross);
  const dots = ctx.data.series.map((series, index) => { const dot = svgEl('circle', {cx: x(0), cy: y(series.values[0]), r: 4.5, fill: PALETTE[index % PALETTE.length], class: 'cm-dot', opacity: 0}); svg.append(dot); return dot; });
  const overlay = svgEl('rect', {x: area.left, y: area.top, width: area.width, height: area.height, fill: 'transparent', tabindex: 0}); svg.append(overlay);
  ctx.stage.append(svg);
  const readout = el('div', 'cm-readout'); readout.setAttribute('aria-live', 'polite'); ctx.stage.append(readout);
  let current = ctx.data.x.length - 1;
  const pick = index => {
    current = clamp(index, 0, ctx.data.x.length - 1);
    const px = x(current); cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('opacity', '.9');
    for (const [seriesIndex, dot] of dots.entries()) { dot.setAttribute('cx', px); dot.setAttribute('cy', y(ctx.data.series[seriesIndex].values[current])); dot.setAttribute('opacity', '1'); }
    const label = ctx.data.x[current], values = ctx.data.series.map(series => `${series.label} ${fmt(ctx.api, series.values[current], 0)}${ctx.data.unit}`).join(' · ');
    readout.textContent = `${label} · ${values}`;
    ctx.tip.showAt(`<b>${label}</b><br>${ctx.data.series.map(series => `${series.label}: ${fmt(ctx.api, series.values[current], 0)}${ctx.data.unit}`).join('<br>')}`, px, y(ctx.data.series[0].values[current]));
  };
  const position = event => { const box = svg.getBoundingClientRect(), px = (event.clientX - box.left) / box.width * P; pick(Math.round((clamp(px, area.left, area.left + area.width) - area.left) / area.width * (ctx.data.x.length - 1))); };
  ctx.on(overlay, 'pointermove', position); ctx.on(overlay, 'pointerdown', position); ctx.on(overlay, 'pointerleave', () => { cross.setAttribute('opacity', '0'); for (const dot of dots) dot.setAttribute('opacity', '0'); ctx.tip.hide(); });
  ctx.on(overlay, 'keydown', event => { const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : event.key === 'Home' ? -Infinity : event.key === 'End' ? Infinity : 0; if (!step) return; event.preventDefault(); pick(step === -Infinity ? 0 : step === Infinity ? ctx.data.x.length - 1 : current + step); });
  ctx.on(overlay, 'focus', () => pick(current)); ctx.on(overlay, 'blur', () => ctx.tip.hide());
  animate(ctx, {duration: 700, frame: t => { for (const dot of dots) dot.setAttribute('opacity', String(easeOutCubic(t))); }, done: () => { for (const dot of dots) dot.setAttribute('opacity', '0'); }});
  return {};
}

function renderWaterfall(ctx) {
  const svg = svgEl('svg', {viewBox: `0 0 ${P} ${PH}`, role: 'img', 'aria-label': `${ctx.data.label}，${ctx.data.totalLabel}`});
  const area = {left: 54, right: 18, top: 24, bottom: 46}; area.width = P - area.left - area.right; area.height = PH - area.top - area.bottom;
  const steps = []; let cumulative = 0;
  for (const item of ctx.data.items) { const before = cumulative; cumulative += item.value; steps.push({...item, before, after: cumulative}); }
  const values = [0, cumulative, ...steps.flatMap(step => [step.before, step.after])], low = Math.min(...values), high = Math.max(...values, 1), span = high - low || 1;
  const y = scaleLinear(low - span * .06, high + span * .06, area.top + area.height, area.top), cell = area.width / (steps.length + 1), width = Math.min(46, cell * .52);
  marker(svg, {...area, y}, low, high);
  const bars = [];
  for (const [index, step] of steps.entries()) {
    const x = area.left + cell * (index + .5), top = y(Math.max(step.before, step.after)), bottom = y(Math.min(step.before, step.after)), positive = step.value >= 0;
    const group = svgEl('g', {'class': 'cm-bar-wrap', tabindex: 0}); const rect = svgEl('rect', {x: x - width / 2, y: bottom, width, height: 0, rx: 4, fill: positive ? 'var(--cm-green)' : 'var(--cm-red)', opacity: .82, class: 'cm-bar'});
    group.append(rect, svgText(step.label, {x, y: PH - 20, 'text-anchor': 'middle'}, 'cm-axis-text'));
    group.append(svgText(`${positive ? '+' : ''}${fmt(ctx.api, step.value, 0)}`, {x, y: top - 8, 'text-anchor': 'middle'}, 'cm-value-text'));
    bindTip(ctx, group, `<b>${step.label}</b> ${positive ? '+' : ''}${fmt(ctx.api, step.value, 0)}${ctx.data.unit} → ${fmt(ctx.api, step.after, 0)}${ctx.data.unit}`, [x, top]);
    svg.append(group); bars.push({rect, top, bottom});
    if (index < steps.length - 1) { const nextX = area.left + cell * (index + 1.5), connector = svgEl('line', {x1: x + width / 2, x2: nextX - width / 2, y1: y(step.after), y2: y(step.after), stroke: 'var(--cm-muted)', 'stroke-width': 1.2, 'stroke-dasharray': '4 4', opacity: 0}); svg.append(connector); bars.push({connector}); }
  }
  const totalX = area.left + cell * (steps.length + .5), totalTop = y(Math.max(0, cumulative)), totalBottom = y(Math.min(0, cumulative));
  const totalRect = svgEl('rect', {x: totalX - width / 2, y: totalBottom, width, height: 0, rx: 4, fill: 'var(--cm-accent)', opacity: .95, class: 'cm-bar'}); svg.append(totalRect);
  svg.append(svgText(ctx.data.totalLabel, {x: totalX, y: PH - 20, 'text-anchor': 'middle'}, 'cm-axis-text'), svgText(fmt(ctx.api, cumulative, 0), {x: totalX, y: totalTop - 8, 'text-anchor': 'middle'}, 'cm-value-text'));
  ctx.stage.append(svg);
  const render = t => { for (const [index, bar] of bars.entries()) { if (bar.connector) { bar.connector.setAttribute('opacity', String(clamp((t - .55 - index * .02) / .3, 0, 1) * .8)); continue; } const local = easeOutCubic(clamp((t - index * .055) / .5, 0, 1)), height = (bar.bottom - bar.top) * local; bar.rect.setAttribute('height', String(Math.max(0, height))); bar.rect.setAttribute('y', String(bar.bottom - height)); } const local = easeOutCubic(clamp((t - .55) / .35, 0, 1)); totalRect.setAttribute('height', String(Math.max(0, (totalBottom - totalTop) * local))); totalRect.setAttribute('y', String(totalBottom - (totalBottom - totalTop) * local)); };
  animate(ctx, {duration: 1050, frame: render, done: () => render(1)});
  return {};
}

function renderLive(ctx) {
  const head = el('div', 'cm-live-head'), value = el('div', 'cm-live-value'), pause = el('button', 'cm-pause', '暂停');
  pause.type = 'button'; head.append(value, pause); ctx.stage.append(head);
  const svg = svgEl('svg', {viewBox: `0 0 ${P} 220`, role: 'img', 'aria-label': ctx.data.label});
  const area = {left: 40, right: 16, top: 18, bottom: 28}; area.width = P - area.left - area.right;
  const sample = time => {
    const seed = ctx.data.seed;
    const base = 170 + 58 * Math.sin(time * .8 + seed) + 22 * Math.sin(time * 2.1 + seed * 1.3);
    const spike = Math.sin(time * .31 + seed * .7) > .93 ? 170 : 0;
    return Math.max(24, Math.round(base + spike));
  };
  const values = Array.from({length: ctx.data.points}, (_, index) => sample(index * .08));
  const y = scaleLinear(0, Math.max(ctx.data.threshold * 1.35, ...values, 1), area.top + 220 - area.bottom, area.top), x = index => area.left + area.width * (index / Math.max(1, values.length - 1));
  const threshold = svgEl('line', {x1: area.left, x2: area.left + area.width, y1: y(ctx.data.threshold), y2: y(ctx.data.threshold), class: 'cm-target'}); svg.append(threshold, svgText(`阈值 ${ctx.data.threshold}${ctx.data.unit}`, {x: area.left + 8, y: y(ctx.data.threshold) - 7}, 'cm-value-text'));
  const line = svgEl('path', {class: 'cm-line', stroke: 'var(--cm-accent)'}), peaks = svgEl('g'); svg.append(line, peaks);
  ctx.stage.append(svg);
  let offset = 0, paused = false, last = values.at(-1);
  const paint = () => {
    const points = values.map((number, index) => [x(index), y(number)]);
    line.setAttribute('d', smoothPath(points));
    peaks.replaceChildren();
    for (const [index, number] of values.entries()) if (number > ctx.data.threshold) peaks.append(svgEl('circle', {cx: x(index), cy: y(number), r: 3.5, fill: 'var(--cm-amber)'}));
    value.textContent = `${fmt(ctx.api, last, 0)}${ctx.data.unit}`;
    svg.setAttribute('aria-label', `${ctx.data.label}，当前 ${last}${ctx.data.unit}，阈值 ${ctx.data.threshold}${ctx.data.unit}`);
  };
  paint();
  pause.addEventListener('click', () => { paused = !paused; pause.textContent = paused ? '继续' : '暂停'; }, {signal: ctx.signal});
  if (!ctx.showcase) {
    let carry = 0;
    const loop = ctx.api.animate(({delta, reducedMotion}) => {
      if (reducedMotion) { if (!paused) { paused = true; pause.textContent = '继续'; } return; }
      if (paused) return;
      carry += delta * ctx.speed;
      if (carry < .07) return;
      const shift = Math.floor(carry / .07); carry -= shift * .07;
      for (let index = 0; index < shift; index++) { const next = sample((ctx.data.points + offset++) * .08); values.shift(); values.push(next); last = next; }
      paint();
    });
    ctx.cleanup(loop);
  }
  return {};
}

function renderDonut(ctx) {
  const svg = svgEl('svg', {viewBox: '0 0 320 300', role: 'img', 'aria-label': `${ctx.data.label}，${ctx.data.centerLabel}`});
  const cx = 160, cy = 150, radius = 100, total = ctx.data.items.reduce((sum, item) => sum + item.value, 0);
  let angle = -90; const arcs = [];
  for (const [index, item] of ctx.data.items.entries()) {
    const sweep = item.value / total * 360, start = angle, end = angle + sweep; angle = end;
    const path = svgEl('path', {d: arcPath(cx, cy, radius, start, end), fill: 'none', stroke: PALETTE[index % PALETTE.length], 'stroke-width': 22, 'stroke-linecap': 'butt', opacity: .9});
    path.tabIndex = 0; path.setAttribute('aria-label', `${item.label} ${item.value}${ctx.data.unit}，${pct(item.value / total)}`);
    bindTip(ctx, path, `<b>${item.label}</b> ${fmt(ctx.api, item.value, 0)}${ctx.data.unit} · ${pct(item.value / total)}`, [cx, cy - radius]);
    const length = path.getTotalLength?.() ?? 400;
    path.style.strokeDasharray = length; path.style.strokeDashoffset = length;
    svg.append(path); arcs.push({path, length, start: index * .07});
  }
  const center = svgText('0', {x: cx, y: cy + 6, 'text-anchor': 'middle', class: 'cm-donut-center'});
  const centerLabel = svgText(ctx.data.centerLabel, {x: cx, y: cy + 28, 'text-anchor': 'middle', class: 'cm-donut-center-label'});
  svg.append(center, centerLabel); ctx.stage.append(svg);
  const legendNode = el('div', 'cm-donut-legend'); ctx.stage.append(legendNode);
  ctx.data.items.forEach((item, index) => { const button = el('button'), dot = el('span', 'cm-legend-dot'); dot.style.background = PALETTE[index % PALETTE.length]; const name = el('span', null, item.label); const val = el('b', null, pct(item.value / total)); button.append(dot, name, val); const focus = () => { for (const [arcIndex, arc] of arcs.entries()) arc.path.style.strokeWidth = arcIndex === index ? '28' : '22'; }; const clear = () => { for (const arc of arcs) arc.path.style.strokeWidth = '22'; }; button.addEventListener('pointerenter', focus, {signal: ctx.signal}); button.addEventListener('pointerleave', clear, {signal: ctx.signal}); button.addEventListener('focus', focus, {signal: ctx.signal}); button.addEventListener('blur', clear, {signal: ctx.signal}); legendNode.append(button); });
  const render = t => { for (const arc of arcs) arc.path.style.strokeDashoffset = String(arc.length * (1 - easeOutCubic(clamp((t - arc.start) / Math.max(.25, 1 - arc.start), 0, 1)))); center.textContent = fmt(ctx.api, total * easeOutCubic(t), 0); };
  animate(ctx, {duration: 1000, frame: render, done: () => render(1)});
  return {};
}

function renderHeatmap(ctx) {
  const wrap = el('div', 'cm-heat'), grid = el('div', 'cm-heat-grid'), legendNode = el('div', 'cm-heat-legend');
  const days = ['一', '二', '三', '四', '五', '六', '日'];
  const values = ctx.data.values ?? Array.from({length: 7}, (_, day) => Array.from({length: ctx.data.weeks}, (_, week) => { const wave = (Math.sin(week * .55 - day * .4) + 1) / 2; return clamp(Math.round(wave * 3.4 + ((week * 7 + day * 13) % 5) / 5 - .5), 0, 4); }));
  const cells = [];
  for (let week = 0; week < ctx.data.weeks; week++) for (let day = 0; day < 7; day++) {
    const cell = el('span', 'cm-heat-cell'), value = values[day][week];
    cell.style.background = value === 0 ? 'var(--cm-soft)' : `color-mix(in srgb,var(--cm-accent) ${12 + value * 20}%,var(--cm-bg))`;
    cell.tabIndex = 0; cell.dataset.week = String(week); cell.dataset.day = String(day); cell.dataset.value = String(value);
    cell.setAttribute('aria-label', `第 ${week + 1} 周 · 周${days[day]} · 强度 ${value}/4`);
    bindTip(ctx, cell, `<b>第 ${week + 1} 周 · 周${days[day]}</b><br>贡献强度 ${value}/4`, [0, 0]);
    grid.append(cell); cells.push({cell, week, day, value});
  }
  legendNode.append(el('span', null, '少')); for (let level = 0; level < 5; level++) { const swatch = el('i'); swatch.style.background = level === 0 ? 'var(--cm-soft)' : `color-mix(in srgb,var(--cm-accent) ${12 + level * 20}%,var(--cm-bg))`; legendNode.append(swatch); } legendNode.append(el('span', null, '多'));
  wrap.append(grid, legendNode); ctx.stage.append(wrap);
  const render = t => { for (const cell of cells) { const local = clamp((t - cell.week * .018) / .35, 0, 1); cell.cell.style.opacity = String(local); cell.cell.style.transform = `scale(${.35 + .65 * local})`; } };
  animate(ctx, {duration: 1000, frame: render, done: () => render(1)});
  return {};
}

function renderScatter(ctx) {
  const svg = svgEl('svg', {viewBox: `0 0 ${P} ${PH}`, role: 'img', 'aria-label': `${ctx.data.label}，${ctx.data.xLabel}与${ctx.data.yLabel}`});
  const area = {left: 54, right: 20, top: 24, bottom: 46}; area.width = P - area.left - area.right; area.height = PH - area.top - area.bottom;
  const xs = ctx.data.points.map(point => point.x), ys = ctx.data.points.map(point => point.y), minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const x = scaleLinear(minX, maxX, area.left, area.left + area.width), y = scaleLinear(minY, maxY, area.top + area.height, area.top);
  marker(svg, {...area, y}, minY, maxY);
  svg.append(svgText(ctx.data.xLabel, {x: area.left + area.width / 2, y: PH - 8, 'text-anchor': 'middle'}, 'cm-axis-text'), svgText(ctx.data.yLabel, {x: 14, y: area.top + area.height / 2, transform: `rotate(-90 14 ${area.top + area.height / 2})`, 'text-anchor': 'middle'}, 'cm-axis-text'));
  const count = ctx.data.points.length, sumX = xs.reduce((a, b) => a + b, 0), sumY = ys.reduce((a, b) => a + b, 0), sumXY = ctx.data.points.reduce((sum, point) => sum + point.x * point.y, 0), sumXX = xs.reduce((sum, value) => sum + value * value, 0);
  const denominator = count * sumXX - sumX * sumX, slope = denominator === 0 ? 0 : (count * sumXY - sumX * sumY) / denominator, intercept = (sumY - slope * sumX) / count;
  const trend = svgEl('line', {x1: x(minX), y1: y(intercept + slope * minX), x2: x(minX), y2: y(intercept + slope * minX), stroke: 'var(--cm-muted)', 'stroke-width': 1.8, 'stroke-dasharray': '6 5'}); svg.append(trend);
  const dots = ctx.data.points.map((point, index) => {
    const px = x(point.x), py = y(point.y), hit = svgEl('circle', {cx: px, cy: py, r: 10, fill: 'transparent', tabindex: 0, class: 'cm-point'});
    hit.setAttribute('aria-label', `${ctx.data.xLabel} ${point.x}, ${ctx.data.yLabel} ${point.y}`);
    bindTip(ctx, hit, `<b>(${point.x}, ${point.y})</b>`, [px, py]);
    const dot = svgEl('circle', {cx: px, cy: py, r: 0, fill: 'var(--cm-accent)', opacity: .86, class: 'cm-dot'}); svg.append(hit, dot); return {dot, index};
  });
  ctx.stage.append(svg);
  const render = t => { for (const {dot, index} of dots) dot.setAttribute('r', String(5.2 * easeOutBack(clamp((t - index * .04) / .45, 0, 1)))); const local = easeOutCubic(clamp((t - .55) / .4, 0, 1)); trend.setAttribute('x2', String(x(minX) + (x(maxX) - x(minX)) * local)); const y1 = y(intercept + slope * minX), y2 = y(intercept + slope * maxX); trend.setAttribute('y2', String(y1 + (y2 - y1) * local)); };
  animate(ctx, {duration: 1150, frame: render, done: () => render(1)});
  return {};
}

function renderFunnel(ctx) {
  const svg = svgEl('svg', {viewBox: `0 0 ${P} ${PH}`, role: 'img', 'aria-label': ctx.data.label});
  const items = ctx.data.items, top = 16, rowHeight = (PH - 32) / items.length, maxWidth = 400, cx = 250, first = items[0].value || 1;
  const stages = items.map((item, index) => {
    const before = items[Math.max(0, index - 1)], width = item.value / first * maxWidth, previousWidth = index === 0 ? width : before.value / first * maxWidth;
    const y = top + rowHeight * index, group = svgEl('g', {'class': 'cm-bar-wrap', tabindex: 0}), polygon = svgEl('polygon', {points: '', fill: PALETTE[index % PALETTE.length], opacity: .82});
    group.append(polygon, svgText(item.label, {x: 20, y: y + rowHeight / 2 + 4}, 'cm-axis-text'), svgText(fmt(ctx.api, item.value, 0), {x: cx + maxWidth / 2 + 80, y: y + rowHeight / 2 + 4}, 'cm-value-text'));
    const conversion = index === 0 ? '100%' : `${(item.value / first * 100).toFixed(1)}%`, stepRate = index === 0 ? '' : ` / 上步 ${(item.value / before.value * 100).toFixed(1)}%`;
    group.append(svgText(`${conversion}${stepRate}`, {x: P - 12, y: y + rowHeight / 2 + 4, 'text-anchor': 'end'}, 'cm-axis-text'));
    bindTip(ctx, group, `<b>${item.label}</b> ${fmt(ctx.api, item.value, 0)}${ctx.data.unit} · ${conversion}${stepRate}`, [cx, y + rowHeight / 2]);
    svg.append(group); return {polygon, width, previousWidth, y, rowHeight};
  });
  ctx.stage.append(svg);
  const render = t => { for (const [index, stage] of stages.entries()) { const local = easeOutCubic(clamp((t - index * .09) / .5, 0, 1)), width = stage.width * local, previous = index === 0 ? width : stages[index - 1].width * local; const points = [[cx - previous / 2, stage.y], [cx + previous / 2, stage.y], [cx + width / 2, stage.y + stage.rowHeight], [cx - width / 2, stage.y + stage.rowHeight]]; stage.polygon.setAttribute('points', points.map(point => point.join(',')).join(' ')); } };
  animate(ctx, {duration: 1000, frame: render, done: () => render(1)});
  return {};
}

function renderRadar(ctx) {
  const svg = svgEl('svg', {viewBox: `0 0 ${P} ${PH}`, role: 'img', 'aria-label': ctx.data.label});
  const cx = P / 2, cy = PH / 2 + 4, radius = 104, axes = ctx.data.axes, angle = index => (-90 + index * 360 / axes.length) * Math.PI / 180;
  for (let ring = 1; ring <= 4; ring++) {
    const r = radius * ring / 4, points = axes.map((_, index) => [cx + r * Math.cos(angle(index)), cy + r * Math.sin(angle(index))]);
    svg.append(svgEl('polygon', {points: points.map(point => point.join(',')).join(' '), fill: 'none', stroke: 'var(--cm-line)', 'stroke-dasharray': '3 5'}));
  }
  for (const [index, axis] of axes.entries()) {
    const point = [cx + radius * Math.cos(angle(index)), cy + radius * Math.sin(angle(index))];
    svg.append(svgEl('line', {x1: cx, y1: cy, x2: point[0], y2: point[1], stroke: 'var(--cm-line)'}));
    const label = svgEl('g', {tabindex: 0, class: 'cm-point'});
    label.append(svgEl('circle', {cx: point[0], cy: point[1], r: 8, fill: 'transparent'}), svgText(axis, {x: cx + (radius + 26) * Math.cos(angle(index)), y: cy + (radius + 26) * Math.sin(angle(index)), 'text-anchor': Math.abs(Math.cos(angle(index))) < .2 ? 'middle' : Math.cos(angle(index)) > 0 ? 'start' : 'end', 'dominant-baseline': 'middle'}, 'cm-axis-text'));
    label.setAttribute('aria-label', `${axis}：${ctx.data.series.map(series => `${series.label} ${series.values[index]}`).join('，')}，基准 ${ctx.data.baseline.values[index]}`);
    bindTip(ctx, label, `<b>${axis}</b><br>${ctx.data.series.map(series => `${series.label}: ${series.values[index]}`).join('<br>')}<br>基准: ${ctx.data.baseline.values[index]}`, [point[0], point[1]]);
    svg.append(label);
  }
  const polygonFor = (values, factor = 1) => values.map((value, index) => { const r = radius * (value / ctx.data.max) * factor; return [cx + r * Math.cos(angle(index)), cy + r * Math.sin(angle(index))]; });
  const base = svgEl('polygon', {points: polygonFor(ctx.data.baseline.values).map(point => point.join(',')).join(' '), fill: 'none', stroke: 'var(--cm-muted)', 'stroke-width': 1.6, 'stroke-dasharray': '6 4'});
  const polygons = ctx.data.series.map((series, index) => svgEl('polygon', {points: '', fill: PALETTE[index % PALETTE.length], 'fill-opacity': .18, stroke: PALETTE[index % PALETTE.length], 'stroke-width': 2.2}));
  svg.append(base, ...polygons); ctx.stage.append(svg);
  const legendNode = legend(ctx.stage); for (const [index, series] of ctx.data.series.entries()) legendNode.add(series.label, PALETTE[index % PALETTE.length]); legendNode.add(ctx.data.baseline.label, 'var(--cm-muted)');
  const render = t => { base.setAttribute('points', polygonFor(ctx.data.baseline.values, easeOutCubic(t)).map(point => point.join(',')).join(' ')); for (const [index, series] of ctx.data.series.entries()) polygons[index].setAttribute('points', polygonFor(series.values, easeOutBack(clamp((t - index * .08) / .8, 0, 1))).map(point => point.join(',')).join(' ')); };
  animate(ctx, {duration: 1000, frame: render, done: () => render(1)});
  return {};
}

const renderers = {
  'kpi-count-up': renderKpi,
  'split-flap': renderSplitFlap,
  'kpi-sparkline': renderSparkline,
  'arc-gauge': renderGauge,
  'segmented-ratio': renderSegmented,
  'staggered-bars': renderBars,
  'threshold-bars': renderThreshold,
  'bar-race': renderBarRace,
  'yoy-ghost': renderYoY,
  'stacked-bars': renderStacked,
  'path-draw': renderPath,
  'spotlight-multi-line': renderSpotlight,
  'crosshair-tooltip': renderCrosshair,
  'waterfall': renderWaterfall,
  'live-pulse': renderLive,
  'donut-arc': renderDonut,
  'heatmap': renderHeatmap,
  'scatter-trend': renderScatter,
  'conversion-funnel': renderFunnel,
  'radar-morph': renderRadar
};

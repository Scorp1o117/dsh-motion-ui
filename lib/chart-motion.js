import {validateDocument} from './protocol.js';
import {assertArguments} from './tool-arguments.js';
import {CHART_CSS} from './chart-css.js';
import {CHART_PRESETS, CHART_PRESET_IDS, chartPreset, normalizeChartData, chartSummary, chartRows} from './chart-presets.js';
export {CHART_PRESET_IDS};

export const CHART_KEYS = Object.freeze(['preset', 'title', 'data', 'height', 'speed']);
export const SHOWCASE_ID = 'showcase';
export const CHART_GUIDE = `render_chart({preset,title?,data?,height?:160..1000,speed?:0.25..2}) renders one tested chart/data-motion preset with real SVG/HTML interaction, a static fallback table and reduced-motion final state. Presets: ${CHART_PRESETS.map(preset => preset.id).join(', ')}. preset:"showcase" renders all 20 for acceptance. data is preset-specific and validated; defaults are labelled examples, so replace labels/values with supplied data and never claim they are measured. speed is a playback multiplier; 0.5 is the recommended comfortable tuning/acceptance rhythm, while 1 is the runtime default. Graph data has no invented sources, timers that claim task success, remote fonts or CDN assets. All motion uses DSHUI.animate, pauses offscreen and cleans up on reset/pagehide. Query ui_catalog({topic:"charts",scene:"<preset-id>"}) for that preset's supported data fields.`;

const escape = value => String(value).replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));
const previewRows = rows => rows.slice(0, 24).map(row => `<tr>${row.map(cell => `<td>${escape(cell)}</td>`).join('')}</tr>`).join('');

function staticFigure(title, summary, rows) {
  return `<figure class="cm-static" data-chart-fallback><figcaption>${escape(title)}</figcaption><p>${escape(summary.split('\n').slice(0, 3).join(' · '))}</p><table><tbody>${previewRows(rows)}</tbody></table><small>静态终态预览；整轮回答结束后启用动效与交互。</small></figure>`;
}

function showCaseFigure() {
  return `<figure class="cm-static" data-chart-fallback><figcaption>20 种图表与数据动效</figcaption><ol>${CHART_PRESETS.map(preset => `<li>${escape(preset.name)} — ${escape(preset.description)}</li>`).join('')}</ol><small>统一 showcase；整轮回答结束后启用动效与交互。</small></figure>`;
}

export function normalizeChartArgs(args = {}) {
  assertArguments('render_chart', args, CHART_KEYS, {usage: 'Use preset, optional title/data/height/speed; chart data belongs inside data.'});
  const preset = args.preset;
  if (!CHART_PRESET_IDS.includes(preset) && preset !== SHOWCASE_ID) throw Error(`DSH UI: unknown chart preset ${JSON.stringify(preset)}; choose ${CHART_PRESET_IDS.join(', ')} or showcase`);
  const title = args.title === undefined ? (preset === SHOWCASE_ID ? '20 种图表与数据动效' : chartPreset(preset).name) : args.title;
  if (typeof title !== 'string' || !title.trim() || title.length > 160) throw Error('DSH UI: chart title must be non-empty text of at most 160 characters');
  if (args.height !== undefined && (!Number.isInteger(args.height) || args.height < 160 || args.height > 1000)) throw Error('DSH UI: chart height must be an integer 160..1000');
  if (args.speed !== undefined && (typeof args.speed !== 'number' || !Number.isFinite(args.speed) || args.speed < 0.25 || args.speed > 2)) throw Error('DSH UI: chart speed must be a number 0.25..2; 0.5 is the recommended comfortable rhythm');
  if (preset === SHOWCASE_ID) return {preset, title, height: args.height ?? 620, speed: args.speed ?? 1, data: undefined};
  if (args.data !== undefined && (args.data === null || typeof args.data !== 'object' || Array.isArray(args.data))) throw Error('DSH UI: chart data must be an object of preset-specific fields');
  return {preset, title, height: args.height ?? 420, speed: args.speed ?? 1, data: normalizeChartData(preset, args.data ?? {})};
}

export function chartDocument(args = {}) {
  const normalized = normalizeChartArgs(args);
  if (normalized.preset === SHOWCASE_ID) {
    const fallback = `${normalized.title}\n20 项可复用图表/数据动效：${CHART_PRESETS.map(preset => preset.name).join('、')}。\n静态预览列出全部项目；交互、动效和逐项数据在整轮回答结束后启用。`;
    return validateDocument({version: 1, title: normalized.title, fallback, nodes: [{id: 'chart', type: 'sandbox', title: normalized.title, fallback, height: normalized.height, libraries: ['charts'], html: '<div id="chart" class="cm-mount"></div>' + showCaseFigure(), css: CHART_CSS, script: `const chart=DSHUI.charts.mountShowcase("#chart",${JSON.stringify({speed: normalized.speed, title: normalized.title})});addEventListener("pagehide",()=>chart.destroy(),{once:true});`}]});
  }
  const argsForScript = {preset: normalized.preset, data: args.data ?? {}, speed: normalized.speed, title: normalized.title, rows: chartRows(normalized.preset, normalized.data)};
  const summary = chartSummary(normalized.preset, normalized.data);
  const fallback = `${normalized.title}\n${summary}\n静态终态保留完整数据；交互与动效在整轮回答结束后启用。`;
  const html = `<div id="chart" class="cm-mount"></div>${staticFigure(normalized.title, summary, argsForScript.rows)}`;
  const script = `const chart=DSHUI.charts.mount("#chart",${JSON.stringify(argsForScript)});addEventListener("pagehide",()=>chart.destroy(),{once:true});`;
  return validateDocument({version: 1, title: normalized.title, fallback, nodes: [{id: 'chart', type: 'sandbox', title: normalized.title, fallback, height: normalized.height, libraries: ['charts'], html, css: CHART_CSS, script}]});
}

export function chartCatalog(id) {
  if (id !== undefined && id !== SHOWCASE_ID && !CHART_PRESET_IDS.includes(id)) throw Error('Unknown chart preset; choose ' + CHART_PRESET_IDS.join(', ') + ' or showcase');
  const presets = CHART_PRESETS.map(({id: presetId, name, category, description, dataKeys}) => ({id: presetId, name, category, description, dataKeys}));
  if (id === undefined) return {topic: 'charts', guide: CHART_GUIDE, presets, showcase: {preset: SHOWCASE_ID, usage: 'render_chart({preset:"showcase"}) renders all 20 for visual acceptance.'}, usage: 'Call render_chart with one preset; query this topic with scene set to a preset id for its data fields. Use 0.5 speed for comfortable acceptance, 1 for production default.'};
  if (id === SHOWCASE_ID) return {topic: 'charts', guide: CHART_GUIDE, preset: SHOWCASE_ID, example: {tool: 'render_chart', args: {preset: SHOWCASE_ID, speed: 0.5}}};
  const preset = CHART_PRESETS.find(entry => entry.id === id), defaults = normalizeChartData(id, {}), exampleData = Object.fromEntries(preset.dataKeys.filter(key => defaults[key] !== null && defaults[key] !== undefined).map(key => [key, defaults[key]])), example = chartDocument({preset: id});
  return {topic: 'charts', guide: CHART_GUIDE, preset: id, name: preset.name, category: preset.category, description: preset.description, dataKeys: preset.dataKeys, defaults, example: {tool: 'render_chart', args: {preset: id, data: exampleData}}, document: example};
}

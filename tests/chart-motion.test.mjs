import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {apply} from '../index.js';
import {CHART_PRESETS, CHART_PRESET_IDS, normalizeChartData, chartSummary, chartRows} from '../lib/chart-presets.js';
import {chartDocument, chartCatalog, normalizeChartArgs, SHOWCASE_ID} from '../lib/chart-motion.js';
import {validateDocument} from '../lib/protocol.js';
import {sandboxDocument} from '../lib/sandbox.js';

test('all 20 chart presets have stable ids, defaults, fallbacks and valid sandbox documents', () => {
  assert.equal(CHART_PRESETS.length, 20);
  assert.equal(new Set(CHART_PRESET_IDS).size, 20);
  for (const preset of CHART_PRESETS) {
    assert.ok(preset.id && preset.name && preset.category && preset.description, preset.id);
    assert.ok(preset.description.length > 12, preset.id);
    const data = normalizeChartData(preset.id, {});
    assert.ok(chartSummary(preset.id, data).length > 10, preset.id);
    assert.ok(chartRows(preset.id, data).length > 0, preset.id);
    const document = chartDocument({preset: preset.id});
    assert.doesNotThrow(() => validateDocument(document), preset.id);
    const [node] = document.nodes;
    assert.equal(node.type, 'sandbox');
    assert.deepEqual(node.libraries, ['charts']);
    assert.match(node.script, /DSHUI\.charts\.mount\("#chart"/);
    assert.ok(node.html.includes('data-chart-fallback'));
    assert.ok(node.fallback.includes('整轮回答结束后启用'));
    assert.ok(node.html.length < 49152 && node.css.length < 49152 && node.script.length < 49152);
    assert.match(sandboxDocument(node, 'channel', 'nonce'), /__MotionCharts/);
  }
});

test('chart data is preset-specific and unknown or invalid fields fail with the preset named', () => {
  assert.throws(() => normalizeChartArgs({preset: 'unknown'}), /unknown chart preset/);
  assert.throws(() => normalizeChartData('staggered-bars', {mystery: 1}), /unknown staggered-bars data field mystery/);
  assert.throws(() => normalizeChartData('donut-arc', {items: [{label: 'a', value: 0}, {label: 'b', value: 0}]}), /sum above zero/);
  assert.throws(() => normalizeChartData('arc-gauge', {min: 100, max: 10}), /greater than min/);
  assert.throws(() => normalizeChartData('radar-morph', {axes: ['a'], series: [{label: 'x', values: [1]}]}), /axes must be a direct array of 3\.\.8/);
  assert.throws(() => normalizeChartData('heatmap', {values: [[1]]}), /heatmap.values must be a direct array of 7/);
  assert.throws(() => chartDocument({preset: 'kpi-count-up', speed: 5}), /0\.25\.\.2/);
  assert.throws(() => chartDocument({preset: 'kpi-count-up', height: 100}), /height/);
  assert.throws(() => chartDocument({preset: 'kpi-count-up', fallback: 'x'}), /unknown render_chart argument fallback/);
  assert.throws(() => chartDocument({preset: 'kpi-count-up', title: ''}), /title/);
  const custom = chartDocument({preset: 'staggered-bars', title: '真实月度', data: {label: '月度', unit: '元', items: [{label: '一月', value: 12}, {label: '二月', value: 18}]}});
  assert.match(custom.fallback, /一月/);
  assert.match(custom.fallback, /18/);
  assert.equal(normalizeChartArgs({preset: 'live-pulse', speed: 0.5}).speed, 0.5);
});

test('showcase is a complete 20-item acceptance scene, not a twenty-first data preset', () => {
  assert.equal(SHOWCASE_ID, 'showcase');
  assert.ok(!CHART_PRESET_IDS.includes(SHOWCASE_ID));
  const document = chartDocument({preset: 'showcase', speed: 0.5});
  assert.doesNotThrow(() => validateDocument(document));
  assert.equal(document.nodes[0].height, 620);
  assert.match(document.nodes[0].script, /mountShowcase/);
  for (const preset of CHART_PRESETS) assert.ok(document.nodes[0].html.includes(preset.name));
  const catalog = chartCatalog();
  assert.equal(catalog.presets.length, 20);
  assert.match(catalog.guide, /0\.5/);
  assert.equal(chartCatalog('crosshair-tooltip').dataKeys.includes('series'), true);
  assert.equal(chartCatalog('showcase').example.args.speed, 0.5);
  for (const id of CHART_PRESET_IDS) assert.doesNotThrow(() => chartDocument(chartCatalog(id).example.args), id + ' catalog example');
  assert.doesNotThrow(() => validateDocument(chartCatalog('waterfall').document));
  assert.throws(() => chartCatalog('nope'), /Unknown chart preset/);
});

test('render_chart is registered with the full preset enum and writes a persisted, marker-ready document', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-ui-charts-')), previous = process.env.DSH_HOME;
  process.env.DSH_HOME = directory;
  t.after(async () => { if (previous === undefined) delete process.env.DSH_HOME; else process.env.DSH_HOME = previous; await rm(directory, {recursive: true, force: true}); });
  const tools = [];
  apply({effect: f => f(), tools: {register: tool => tools.push(tool)}, connection: {fetch: {register() {}}}, systemPrompt: {section() {}}}, {get: () => ({designMode: 'guided'})});
  const tool = tools.find(entry => entry.name === 'render_chart');
  assert.ok(tool);
  assert.deepEqual(tool.parameters.properties.preset.enum, [...CHART_PRESET_IDS, 'showcase']);
  const record = await tool.execute({preset: 'crosshair-tooltip', speed: 0.5, data: {label: '真实趋势', unit: '次', x: ['一', '二', '三'], series: [{label: '访问', values: [1, 2, 3]}]}}, {agent: {id: 'chart-test'}, signal: new AbortController().signal, callId: 'chart-call'});
  assert.equal(record.document.nodes[0].libraries[0], 'charts');
  assert.match(record.document.nodes[0].script, /"speed":0\.5/);
  assert.match(tool.output.render({}, record)[0].text, new RegExp(record.documentId));
  const catalog = tools.find(entry => entry.name === 'ui_catalog');
  assert.equal((await catalog.execute({topic: 'charts'})).presets.length, 20);
  assert.equal((await catalog.execute({topic: 'charts', scene: 'bar-race'})).preset, 'bar-race');
});

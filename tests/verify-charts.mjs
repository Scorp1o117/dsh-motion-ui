// Real browser acceptance for the chart-motion presets and the optional glass
// surface. Renders through the same UiView + sandbox path the Host uses.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {mkdir, writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {UiStore, stateRoute, documentRoute} from '../lib/store.js';
import {CHART_PRESETS} from '../lib/chart-presets.js';
import {chartDocument} from '../lib/chart-motion.js';
import {GLASS_EXAMPLE} from '../lib/glass-example.js';
const require = createRequire(import.meta.url), {chromium} = require(process.env.DSH_PLAYWRIGHT ?? 'playwright');
const directory = 'test-output/chart-verify';
await mkdir(directory, {recursive: true});
const store = new UiStore(directory + '/store');
const chartRecords = [];
for (const preset of CHART_PRESETS) chartRecords.push(await store.create(chartDocument({preset: preset.id, speed: 0.5}), {sessionId: 'chart-test', callId: preset.id}));
const showcase = await store.create(chartDocument({preset: 'showcase', speed: 0.5}), {sessionId: 'chart-test', callId: 'showcase'});
const glass = await store.create(GLASS_EXAMPLE, {sessionId: 'chart-test', callId: 'glass'});
const records = [...chartRecords, showcase, glass];
const entry = `import React,{useEffect} from 'react';import{createRoot}from'react-dom/client';import{UiView}from'./src/view.js';import{CSS}from'./src/styles.js';import{GLASS_CSS}from'./src/glass-styles.js';import{configureViewSettings}from'./src/view-settings.js';configureViewSettings({getSnapshot:()=>({value:{designMode:'guided',visualStyle:'prismframe'}}),subscribe:()=>()=>{}});const style=document.createElement('style');style.dataset.plugin='dsh-generative-ui';style.textContent=CSS+GLASS_CSS;document.head.append(style);window.sent=[];const records=${JSON.stringify(records)};const sendPrompt=async text=>{window.sent.push(text)};const root=createRoot(document.getElementById('app'));root.render(React.createElement(React.Fragment,null,...records.map((record,i)=>React.createElement('div',{'data-doc':i,key:i},React.createElement(UiView,{record,sessionId:'chart-test',sendPrompt})))));`;
const bundle = (await build({stdin: {contents: entry, resolveDir: process.cwd()}, bundle: true, write: false, format: 'iife'})).outputFiles[0].text;
const server = createServer(async (request, response) => {
  try {
    if (request.url.startsWith('/api/')) {
      const chunks = []; for await (const chunk of request) chunks.push(chunk);
      const body = Buffer.concat(chunks), url = new URL(request.url, 'http://127.0.0.1');
      const route = url.pathname.endsWith('/state') ? stateRoute(store) : documentRoute(store);
      const result = await route(new Request(url, {method: request.method, headers: request.headers, ...(body.length ? {body} : {})}));
      response.writeHead(result.status, Object.fromEntries(result.headers)); response.end(Buffer.from(await result.arrayBuffer())); return;
    }
    response.setHeader('Content-Type', request.url === '/bundle.js' ? 'text/javascript' : 'text/html');
    response.end(request.url === '/bundle.js' ? bundle : `<!doctype html><meta charset=utf-8><style>body{margin:24px;background:#f6f5f3;font:15px system-ui;color:#21202a}#app{max-width:1080px;margin:auto}body[data-ds-dark-theme]{background:#15141b;color:#eee}</style><div id=app></div><script src=/bundle.js></script>`);
  } catch (error) { response.statusCode = 500; response.end(error.message); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({channel: 'msedge', headless: true});
const errors = [], checks = [];
try {
  const page = await browser.newPage({viewport: {width: 1280, height: 900}});
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push('console: ' + message.text()); });
  await page.goto('http://127.0.0.1:' + server.address().port);
  for (const [index, preset] of CHART_PRESETS.entries()) {
    const frame = page.locator(`[data-doc="${index}"]`).frameLocator('iframe');
    const chart = frame.locator('.cm-chart');
    await chart.waitFor({timeout: 15000});
    assert.equal(await chart.getAttribute('data-preset'), preset.id);
    const text = (await chart.innerText()).replace(/\s+/g, ' ').trim();
    assert.ok(text.length > 4, preset.id + ' has visible content');
    assert.ok(await chart.locator('svg, .cm-kpi, .cm-flap, .cm-stack, .cm-heat, .cm-race').count() > 0, preset.id + ' rendered a mark');
    assert.equal(await frame.locator('[data-chart-fallback]').first().evaluate(node => node.hidden), true);
  }
  await page.waitForFunction(() => [...document.querySelectorAll('[data-doc]')].slice(0, 20).every(node => node.querySelector('[data-canvas-phase="ready"]')), null, {timeout: 20000});
  checks.push('all 20 presets mount real charts in the sandbox');

  const crosshair = page.locator('[data-doc="12"]').frameLocator('iframe');
  const overlay = crosshair.locator('.cm-chart svg rect[tabindex="0"]').last();
  await page.locator('[data-doc="12"]').evaluate(node => node.scrollIntoView({block: 'center'})); await page.waitForTimeout(200); const box = await overlay.boundingBox(); await page.mouse.move(box.x + box.width * .45, box.y + box.height * .45);
  await page.waitForTimeout(100);
  await crosshair.locator('.cm-readout').waitFor();
  assert.ok((await crosshair.locator('.cm-readout').innerText()).length > 3);
  assert.equal(await crosshair.locator('.cm-tip').getAttribute('data-show'), 'true');
  checks.push('crosshair snaps to the nearest point and refreshes its tooltip');

  const live = page.locator('[data-doc="14"]').frameLocator('iframe');
  await page.locator('[data-doc="14"]').evaluate(node => node.scrollIntoView({block: 'center'}));
  await page.waitForTimeout(300);
  await live.locator('.cm-live-value').waitFor();
  const before = await live.locator('.cm-live-value').innerText();
  await page.waitForTimeout(900);
  const after = await live.locator('.cm-live-value').innerText();
  assert.notEqual(before, after);
  await live.getByRole('button', {name: '暂停', exact: true}).click();
  const paused = await live.locator('.cm-live-value').innerText();
  await page.waitForTimeout(600);
  assert.equal(await live.locator('.cm-live-value').innerText(), paused);
  checks.push('live pulse scrolls, then pauses on request');

  const race = page.locator('[data-doc="7"]').frameLocator('iframe');
  await page.locator('[data-doc="7"]').evaluate(node => node.scrollIntoView({block: 'center'}));
  await page.waitForTimeout(300);
  await page.waitForTimeout(2600);
  assert.equal(await race.locator('.cm-race-row[data-first="true"]').count(), 1);
  assert.ok(await race.locator('.cm-race-fill').first().evaluate(node => parseFloat(node.style.width) > 0));
  checks.push('bar race advances frames and highlights the first place');

  const donut = page.locator('[data-doc="15"]').frameLocator('iframe');
  await page.locator('[data-doc="15"]').evaluate(node => node.scrollIntoView({block: 'center'}));
  await page.waitForTimeout(300);
  await donut.locator('.cm-donut-legend button').first().hover();
  assert.equal(await donut.locator('.cm-donut-legend button').count(), 4);
  checks.push('donut legend exposes real hover controls');

  const heat = page.locator('[data-doc="16"]').frameLocator('iframe');
  await page.locator('[data-doc="16"]').evaluate(node => node.scrollIntoView({block: 'center'}));
  await page.waitForTimeout(300);
  await heat.locator('.cm-heat-cell').first().hover();
  assert.equal(await heat.locator('.cm-tip').getAttribute('data-show'), 'true');
  checks.push('heatmap day cell opens its detail');

  const showcaseFrame = page.locator(`[data-doc="20"]`).frameLocator('iframe');
  await showcaseFrame.locator('.cm-showcase').waitFor({timeout: 20000});
  assert.equal(await showcaseFrame.locator('.cm-showcase-card .cm-chart').count(), 20);
  checks.push('showcase renders all 20 cards');

  const glassFrame = page.locator('[data-doc="21"]');
  await glassFrame.evaluate(node => node.scrollIntoView({block: 'center'}));
  await page.waitForTimeout(300);
  await glassFrame.locator('.dgui-glass-surface').waitFor();
  assert.equal(await glassFrame.locator('.dgui-glass-surface').count(), 1);
  assert.equal(await page.locator('#glisse-styles').count(), 1);
  assert.ok((await page.evaluate(() => {
    const glisse = document.getElementById('glisse-styles'), plugin = document.querySelector('style[data-plugin="dsh-generative-ui"]');
    return Boolean(glisse && plugin && (glisse.compareDocumentPosition(plugin) & Node.DOCUMENT_POSITION_FOLLOWING));
  })));
  const toggle = glassFrame.getByRole('switch', {name: '减少动态效果'});
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-checked'), 'true');
  const volume = glassFrame.getByRole('slider', {name: '提示音量'});
  await volume.fill('75');
  await glassFrame.getByRole('radio', {name: '深色', exact: true}).click();
  await glassFrame.getByRole('tab', {name: '紧凑', exact: true}).click();
  await glassFrame.getByRole('button', {name: '查看说明', exact: true}).click();
  await glassFrame.getByRole('dialog').waitFor();
  await glassFrame.getByRole('button', {name: '知道了', exact: true}).click();
  await glassFrame.getByRole('button', {name: '按这些设置继续', exact: true}).click();
  await page.waitForFunction(() => window.sent.length === 1);
  const sent = await page.evaluate(() => window.sent[0]);
  assert.match(sent, /提示音量|volume/);
  await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''));
  await page.waitForFunction(() => document.querySelector('[data-dgui-glass]')?.getAttribute('data-theme') === 'dark');
  checks.push('glass controls, dialog, follow-up action, composed styles, dark mode');

  await page.evaluate(() => document.body.removeAttribute('data-ds-dark-theme'));
  await page.locator('[data-doc="0"]').screenshot({path: directory + '/kpi.png'});
  await page.locator('[data-doc="20"]').screenshot({path: directory + '/showcase.png', fullPage: true});
  await page.locator('[data-doc="21"]').screenshot({path: directory + '/glass.png'});

  const reduced = await browser.newPage({viewport: {width: 1280, height: 900}});
  reduced.on('pageerror', error => errors.push(error.message));
  await reduced.emulateMedia({reducedMotion: 'reduce'});
  await reduced.goto('http://127.0.0.1:' + server.address().port);
  const reducedKpi = reduced.locator('[data-doc="0"]').frameLocator('iframe');
  await reducedKpi.locator('.cm-kpi-value').waitFor({timeout: 15000});
  assert.match(await reducedKpi.locator('.cm-kpi-value').innerText(), /128[,.]?400/);
  const reducedGauge = reduced.locator('[data-doc="3"]').frameLocator('iframe');
  assert.equal(await reducedGauge.locator('.cm-gauge-value').textContent(), '82');
  checks.push('reduced motion paints the final state instead of an empty chart');

  assert.deepEqual(errors, []);
  const result = {passed: true, checks, errors, records: records.map(record => record.documentId)};
  await writeFile(directory + '/verification.json', JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}

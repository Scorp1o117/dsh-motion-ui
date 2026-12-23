import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MODEL_CONTRACT, CANVAS_CONTRACT } from '../lib/prompt-contract.js';
import { PROTOCOL_GUIDE, bicycleExample, oscillatorExample } from '../lib/catalog.js';
import { CANVAS_DESIGN_GUIDE } from '../lib/canvas-design.js';
import { CANVAS_SYSTEM_GUIDE } from '../lib/canvas-system.js';
import { VISUAL_STYLES } from '../lib/visual-styles.js';
import { architectureExample, scatterExample } from '../lib/visual-examples.js';
import { SKILL_EXAMPLES } from '../lib/ui-skill.js';
import { QUICK_EXAMPLES } from '../lib/quick-examples.js';
import { sandboxDocument } from '../lib/sandbox.js';

function collectScripts(value, scripts = new Set()) {
  if (!value || typeof value !== 'object') return scripts;
  if (typeof value.script === 'string') scripts.add(value.script);
  if (Array.isArray(value)) for (const item of value) collectScripts(item, scripts);
  else for (const item of Object.values(value)) if (item && typeof item === 'object') collectScripts(item, scripts);
  return scripts;
}
function collectStrings(value, strings = []) {
  if (typeof value === 'string') { strings.push(value); return strings; }
  if (!value || typeof value !== 'object') return strings;
  if (Array.isArray(value)) for (const item of value) collectStrings(item, strings);
  else for (const item of Object.values(value)) collectStrings(item, strings);
  return strings;
}

test('snapshot contract, shipped examples and sandbox implementation agree on the read-only DSHUI.snapshot property', () => {
  const scripts = new Set();
  for (const example of [bicycleExample, oscillatorExample, architectureExample, scatterExample, ...SKILL_EXAMPLES, ...QUICK_EXAMPLES, ...VISUAL_STYLES]) collectScripts(example, scripts);
  const examplesDir = fileURLToPath(new URL('../examples/', import.meta.url));
  for (const name of readdirSync(examplesDir).filter(name => name.endsWith('.json'))) {
    collectScripts(JSON.parse(readFileSync(new URL('../examples/' + name, import.meta.url), 'utf8')), scripts);
  }
  const contracts = [MODEL_CONTRACT, CANVAS_CONTRACT, PROTOCOL_GUIDE, CANVAS_DESIGN_GUIDE, CANVAS_SYSTEM_GUIDE, ...VISUAL_STYLES.map(style => style.prompt)];
  for (const text of [...contracts, ...scripts]) {
    assert.doesNotMatch(text, /DSHUI\.snapshot\s*\(/, 'DSHUI.snapshot must be read as a property, never invoked as a function');
    assert.doesNotMatch(text, /DSHUI\.snapshot\s*\/\s*subscribe/, 'ambiguous snapshot/subscribe shorthand must not remain');
  }
  assert.match(CANVAS_CONTRACT, /DSHUI\.snapshot is a read-only object property \(not a function\)/);
  assert.match(CANVAS_CONTRACT, /DSHUI\.subscribe\(fn\) immediately passes the current snapshot/);
  assert.match(PROTOCOL_GUIDE, /window\.DSHUI\.snapshot is a read-only object property \(not a function\)/);
  const snapshotUsers = [...scripts].filter(script => /DSHUI\.snapshot\b/.test(script));
  assert.ok(snapshotUsers.length >= 3, 'shipped examples must exercise DSHUI.snapshot property reads');
  for (const script of snapshotUsers) {
    for (const match of script.matchAll(/DSHUI\.snapshot\b/g)) {
      assert.doesNotMatch(script.slice(match.index + match[0].length), /^\s*\(/);
    }
  }
  const doc = sandboxDocument({ id: 'canvas', html: '<p>ok</p>', css: '', script: 'void 0', stateKeys: [] }, 'channel', 'nonce');
  assert.match(doc, /get snapshot\(\)\{return structuredClone\(snapshot\)\}/);
  assert.match(doc, /fn\(api\.snapshot\)/);
  assert.doesNotMatch(doc, /DSHUI\.snapshot\s*\(/);
});

function harness(node) {
  const posts = [], errors = [], elements = new Map(), windowHandlers = new Map();
  const element = (tagName = 'div') => ({
    tagName: tagName.toUpperCase(), nodeName: tagName.toUpperCase(),
    id: '', className: '', textContent: '', innerHTML: '', disabled: false,
    style: { setProperty() {} }, dataset: {}, attributes: new Map(), children: [], handlers: new Map(),
    setAttribute(name, value) { this.attributes.set(name, String(value)); },
    getAttribute(name) { return this.attributes.get(name) ?? null; },
    addEventListener(type, fn) { if (!this.handlers.has(type)) this.handlers.set(type, []); this.handlers.get(type).push(fn); },
    append(...nodes) { this.children.push(...nodes); },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 }; },
  });
  const canvas = element('main'); canvas.id = 'canvas'; elements.set('canvas', canvas);
  const document = {
    hidden: false,
    documentElement: { style: { setProperty() {} }, dataset: {} },
    head: { append() {} },
    body: { append(node) { if (node?.tagName === 'SCRIPT') execute(node.textContent); } },
    addEventListener() {},
    getElementById(id) { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); },
    createElement(tag) { return element(tag); },
    createElementNS(_ns, tag) { return element(tag); },
    querySelectorAll() { return []; },
    createTreeWalker() { return { nextNode() { return null; } }; },
    createRange() { return { selectNode() {}, selectNodeContents() {}, getClientRects() { return []; }, getBoundingClientRect() { return { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 }; } }; },
  };
  const parent = { postMessage(message) { posts.push(message); } };
  let context;
  const execute = code => { try { vm.runInContext(code, context); } catch (error) { errors.push(String(error?.stack ?? error)); } };
  const sandbox = {
    console, document, parent, structuredClone, queueMicrotask, TextEncoder, performance: { now() { return 0; } },
    addEventListener(type, fn) { if (!windowHandlers.has(type)) windowHandlers.set(type, []); windowHandlers.get(type).push(fn); },
    removeEventListener() {},
    matchMedia() { return { matches: false, addEventListener() {}, removeEventListener() {} }; },
    ResizeObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame() { return 1; },
    cancelAnimationFrame() {},
    setTimeout() { return 1; },
    clearTimeout() {},
  };
  context = vm.createContext(sandbox);
  vm.runInContext('globalThis.window = globalThis; globalThis.self = globalThis;', context);
  const html = sandboxDocument(node, 'test-channel', 'test-nonce');
  const script = html.match(/<script nonce="test-nonce">([\s\S]*)<\/script>/)?.[1];
  assert.ok(script);
  execute(script);
  const evaluate = code => vm.runInContext(code, context);
  const sendSnapshot = state => {
    const event = { source: parent, data: { dshCanvas: 1, channel: 'test-channel', type: 'snapshot', payload: { state, data: {}, derived: {}, disabled: false, visible: true, theme: { scheme: 'light' } } } };
    for (const listener of windowHandlers.get('message') ?? []) listener(event);
  };
  return { posts, errors, elements, sendSnapshot, evaluate };
}

test('first snapshot populates DSHUI.snapshot before the canvas script runs, then property reads and setState stay interactive', () => {
  const node = oscillatorExample.nodes[0];
  const { posts, errors, elements, sendSnapshot, evaluate } = harness(node);
  assert.equal(posts[0]?.type, 'ready');
  assert.equal(evaluate('typeof DSHUI.snapshot'), 'object');
  assert.equal(evaluate('DSHUI.snapshot.disabled'), true);
  assert.equal(evaluate('window.__canvasStarted === true'), false);
  // No patch is sent while the placeholder state is disabled.
  evaluate('DSHUI.setState({amplitude:60})');
  assert.equal(posts.some(message => message.type === 'patch'), false);
  assert.equal(elements.get('equation')?.textContent ?? '', '');
  sendSnapshot({ amplitude: 90, frequency: 1 });
  assert.deepEqual(errors, []);
  assert.equal(evaluate('typeof DSHUI.snapshot'), 'object');
  assert.equal(evaluate('DSHUI.snapshot.disabled'), false);
  assert.equal(evaluate('DSHUI.snapshot.state.amplitude'), 90);
  assert.equal(elements.get('equation').textContent, 'x = 90 sin(2π × 1 × t)');
  assert.equal(elements.get('mass').getAttribute('cx'), '250');
  sendSnapshot({ amplitude: 120, frequency: 1 });
  assert.equal(elements.get('equation').textContent, 'x = 120 sin(2π × 1 × t)');
  assert.equal(evaluate('DSHUI.snapshot.state.amplitude'), 120);
  evaluate('DSHUI.setState({amplitude:60})');
  const patch = posts.find(message => message.type === 'patch');
  assert.equal(patch.payload.amplitude, 60);
  assert.equal(errors.length, 0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {apply} from '../index.js';
import {assertArguments, unknownArgumentError, ARGUMENT_POLICY} from '../lib/tool-arguments.js';
import {sceneDocument} from '../lib/scene-entry.js';
import {mechanismDocument} from '../lib/mechanism-entry.js';
import {canvasDocument} from '../lib/freeform.js';
import {calculatorExample} from '../lib/catalog.js';

function host() {
  const tools = [];
  apply({effect: f => f(), tools: {register: t => tools.push(t)}, connection: {fetch: {register() {}}}, systemPrompt: {section() {}}}, {get: () => ({designMode: 'guided'})});
  return {tools};
}

test('unknown and misplaced keys are rejected with the owning tool named', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-ui-arguments-')), previous = process.env.DSH_HOME;
  process.env.DSH_HOME = directory;
  t.after(async () => { if (previous === undefined) delete process.env.DSH_HOME; else process.env.DSH_HOME = previous; await rm(directory, {recursive: true, force: true}); });
  const tools = Object.fromEntries(host().tools.map(tool => [tool.name, tool]));
  const execution = {agent: {id: 'argument-test'}, signal: new AbortController().signal, callId: 'arguments'};

  await assert.rejects(() => tools.render_text.execute({blocks: [{type: 'text', text: '正文'}], fallback: '备用'}, execution), error => {
    assert.match(error.message, /unknown render_text argument fallback/);
    assert.match(error.message, /fallback belongs to render_ui's document \(document\.fallback\)/);
    assert.match(error.message, /render_canvas/);
    assert.match(error.message, /render_text has no fallback/);
    return true;
  });
  await assert.rejects(() => tools.render_text.execute({blocks: [{type: 'text', text: '正文'}], mystery: 1}, execution), /unknown render_text argument mystery;.*does not share argument keys/);
  await assert.rejects(() => tools.render_ui.execute({document: calculatorExample, fallback: 'x'}, execution), /unknown render_ui argument fallback; fallback belongs to render_ui's document/);
  await assert.rejects(() => tools.render_ui.execute({document: calculatorExample, nodes: []}, execution), /unknown render_ui argument nodes; nodes belong inside render_ui's document/);
  await assert.rejects(() => tools.render_canvas.execute({title: 'x', fallback: 'x', html: '<p>x</p>', document: {}}, execution), /unknown render_canvas argument document; document belongs to render_ui/);
  await assert.rejects(() => tools.render_scene.execute({scene: 'flow', items: [{title: '一'}], fallback: 'x'}, execution), /unknown render_scene argument fallback/);
  await assert.rejects(() => tools.render_mechanism.execute({scene: 'gears', blocks: []}, execution), /unknown render_mechanism argument blocks/);

  // Known-but-scene-specific keys keep a precise explanation instead of a generic rejection.
  assert.throws(() => sceneDocument({scene: 'flow', items: [{title: '一'}], values: {}}), /does not apply to flow/);
  assert.throws(() => sceneDocument({scene: 'flow', items: [{title: '一'}], total: 3}), /does not apply to flow/);
  assert.throws(() => mechanismDocument({scene: 'gears', rpm: 10, radius: 20}), /radius is not used by gears/);
});

test('valid calls are unchanged for every render tool', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-ui-arguments-valid-')), previous = process.env.DSH_HOME;
  process.env.DSH_HOME = directory;
  t.after(async () => { if (previous === undefined) delete process.env.DSH_HOME; else process.env.DSH_HOME = previous; await rm(directory, {recursive: true, force: true}); });
  const tools = Object.fromEntries(host().tools.map(tool => [tool.name, tool]));
  const execution = {agent: {id: 'argument-test'}, signal: new AbortController().signal, callId: 'arguments-valid'};
  const text = await tools.render_text.execute({title: '说明', blocks: [{type: 'text', text: '正文'}, {type: 'code', code: 'x'}]}, execution);
  assert.equal(text.document.nodes.length, 2);
  const scene = await tools.render_scene.execute({scene: 'flow', title: '步骤', items: [{title: '一', description: '先做'}]}, execution);
  assert.equal(scene.document.nodes[0].items.length, 1);
  const mechanism = await tools.render_mechanism.execute({scene: 'gears', rpm: 20, teeth: 32, running: false}, execution);
  assert.equal(mechanism.document.state.teeth.default, 32);
  const canvas = await tools.render_canvas.execute({title: '画布', fallback: '说明', html: '<p>x</p>', css: '', libraries: ['mechanism'], state: {speed: {type: 'number', default: 1, min: 1, max: 3, step: 1}}}, execution);
  assert.deepEqual(canvas.document.nodes[0].libraries, ['mechanism']);
  assert.doesNotThrow(() => canvasDocument({title: '画布', fallback: '说明', html: '<p>x</p>'}));
});

test('the shared guard and prompt policy stay one contract', () => {
  assert.match(ARGUMENT_POLICY, /Argument keys are not shared across render tools/);
  assert.throws(() => assertArguments('render_text', {mystery: 1}, ['blocks'], {usage: 'x'}), /Supported keys: blocks/);
  const error = unknownArgumentError('render_text', 'fallback', {allowed: ['blocks']});
  assert.match(error.message, /^DSH UI: unknown render_text argument fallback; fallback belongs to render_ui's document/);
});

test('padded argument names are repaired while unknown spellings keep their whitespace visible', () => {
  const args = {title: '说明', 'blocks ': [{type: 'text', text: '正文'}]};
  assert.equal(assertArguments('render_text', args, ['title', 'preset', 'accent', 'blocks']), args);
  assert.equal(Object.hasOwn(args, 'blocks '), false);
  assert.deepEqual(args.blocks, [{type: 'text', text: '正文'}]);
  // A collision keeps both spellings visible instead of silently picking one.
  assert.throws(() => assertArguments('render_text', {'blocks ': [], blocks: []}, ['blocks']), error =>
    /unknown render_text argument "blocks "/.test(error.message) && /surrounding whitespace/.test(error.message));
  // A real typo still reports the owning tool and quotes the padded key.
  assert.throws(() => assertArguments('render_text', {'fallback ': 'x'}, ['blocks']), error =>
    /unknown render_text argument "fallback "; fallback belongs to render_ui/.test(error.message));
});

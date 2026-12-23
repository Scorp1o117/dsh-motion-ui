import test from 'node:test';
import assert from 'node:assert/strict';
import { turnUiDefinition as d } from '../src/history.js';
import { turnStart, turnEnd, toolCall, ptcDispatchStart, ptcDispatch, toolResult, uiRecord } from './fixtures/dsh-0.3-ptc.mjs';

test('turn UI replays successful appended results and filters errors/replacements', () => {
  const start = { type: 'turn/start', data: { turn: 3 } };
  let state = d.start({}, { event: start });
  const event = { type: 'tool/result', surfaceOp: 'append', seq: 7, data: { turn: 3, message: { content: [{ type: 'text', text: 'fallback' }] }, meta: { dshGenerativeUi: { documentId: 'one' } } } };
  assert.equal(d.match(event).role, 'update');
  state = d.update({ state }, { event });
  assert.equal(state.records[0].fallback, 'fallback');
  assert.equal(state.records[0].displayReady,false);
  assert.equal(d.update({ state }, { event }), state);
  const location = d.buildLocationData({ state }, 'turn');
  assert.equal(location.key, 'dshGenerativeUi');
  assert.equal(location.key, d.kind, 'DSH requires definitions to publish only their owned key');
  assert.equal(d.buildLocationData({ state }, 'turn', location), location);
  assert.equal(d.match({ ...event, surfaceOp: 'replace' }), null);
  assert.equal(d.match({ ...event, data: { ...event.data, message: { isError: true } } }), null);
  assert.equal(d.buildLocationData({ state }, 'session'), null);
});

test('turn/end alone releases successful results, including interrupted/error turns and replay',()=>{
  for(const kind of ['completed','interrupted','error','max-tokens']){
    let state=d.start({},{event:{type:'turn/start',data:{turn:4}}});
    const result={type:'tool/result',surfaceOp:'append',seq:8,data:{turn:4,message:{content:[]},meta:{dshGenerativeUi:{documentId:'one'}}}};
    state=d.update({state},{event:result});assert.equal(state.records[0].displayReady,false);
    const end={type:'turn/end',seq:20,data:{turn:4,reason:{kind}}};assert.equal(d.match(end).role,'update');
    const before=d.buildLocationData({state},'turn');state=d.update({state},{event:end});
    assert.equal(state.records[0].displayReady,true);assert.notEqual(d.buildLocationData({state},'turn',before),before);
    assert.equal(d.update({state},{event:end}),state);
  }
});

test('real DSH 0.3 PTC dispatch metadata is collected via durable tool/call mapping without data.turn and settles on turn/end', () => {
  const start = turnStart(690, 21);
  let state = d.start({}, { event: start });
  assert.equal(d.match(start).role, 'start');
  // Outer run_code tool/call carries turn+callId; nested dispatch events carry only call ids.
  const outerCall = toolCall(691, { turn: 21, step: 1, callId: 'call_67acrm8t', name: 'run_code', arguments: '{"code":"const r=await tools.render_canvas({...})"}' });
  assert.equal(d.match(outerCall), null);
  const innerStart = ptcDispatchStart(692, {
    rootCallId: 'call_67acrm8t', parentCallId: 'call_67acrm8t', subCallId: 'call_67acrm8t:ptc:1',
    name: 'render_canvas', arguments: { title: '画布' }
  });
  assert.equal(d.match(innerStart), null);
  const raw = uiRecord('b9626c34-81a8-4a13-9c1a-66fbf23e14a5', 0, '画布说明');
  const dispatch = ptcDispatch(697, {
    rootCallId: 'call_67acrm8t', parentCallId: 'call_67acrm8t', subCallId: 'call_67acrm8t:ptc:1',
    name: 'render_canvas', arguments: { title: '画布' }, isError: false,
    content: [{ type: 'text', text: '画布说明\nUI documentId=b9626c34-81a8-4a13-9c1a-66fbf23e14a5; documentRevision=0.' }],
    meta: { dshGenerativeUi: raw }
  });
  // Real persisted log-only shape: top level has only type/seq/time/data, and data has no turn.
  assert.deepEqual(Object.keys(dispatch).sort(), ['data', 'seq', 'time', 'type']);
  assert.equal(Object.hasOwn(dispatch.data, 'turn'), false);
  assert.equal('turn' in dispatch, false);
  const matched = d.match(dispatch);
  assert.equal(matched.id, '21');
  assert.equal(matched.role, 'update');
  state = d.update({ state }, { event: dispatch });
  assert.equal(state.records.length, 1);
  assert.equal(state.records[0].raw.documentId, raw.documentId);
  assert.equal(state.records[0].seq, 697);
  assert.equal(state.records[0].fallback, '画布说明');
  assert.equal(state.records[0].displayReady, false);
  // Outer run_code result is a real surface event with turn/step/message and NO meta.
  const outer = toolResult(705, { turn: 21, step: 1, callId: 'call_67acrm8t', text: 'done' });
  assert.equal(outer.data.turn, 21);
  assert.equal('meta' in outer.data, false);
  assert.equal(d.match(outer), null);
  state = d.update({ state }, { event: outer });
  assert.equal(state.records.length, 1);
  // Same revision repeated is ignored.
  state = d.update({ state }, { event: dispatch });
  assert.equal(state.records.length, 1);
  const end = turnEnd(720, 21);
  assert.equal(d.match(end).role, 'update');
  state = d.update({ state }, { event: end });
  assert.equal(state.settled, true);
  assert.equal(state.records[0].displayReady, true);
  const location = d.buildLocationData({ state }, 'turn');
  assert.equal(location.turn, 21);
  assert.equal(location.value[0].displayReady, true);
});

test('PTC dispatches merge with ordinary tool/result, sort by seq and ignore failed calls', () => {
  let state = d.start({}, { event: turnStart(1, 5) });
  const call = toolCall(2, { turn: 5, step: 1, callId: 'call_merge', name: 'run_code' });
  assert.equal(d.match(call), null);
  const normal = toolResult(3, { turn: 5, step: 1, callId: 'call_native', meta: { dshGenerativeUi: uiRecord('normal-doc') } });
  const ptc = ptcDispatch(7, {
    rootCallId: 'call_merge', parentCallId: 'call_merge', subCallId: 'call_merge:ptc:1',
    name: 'render_canvas', meta: { dshGenerativeUi: uiRecord('ptc-doc') }
  });
  const failed = ptcDispatch(8, {
    rootCallId: 'call_merge', parentCallId: 'call_merge', subCallId: 'call_merge:ptc:2',
    name: 'render_canvas', isError: true, meta: { dshGenerativeUi: uiRecord('failed-doc') }
  });
  // Replay out of order: PTC event (seq 7) arrives before the normal result (seq 3).
  for (const event of [ptc, normal]) {
    const match = d.match(event);
    assert.equal(match.id, '5');
    assert.equal(match.role, 'update');
    state = d.update({ state }, { event });
  }
  assert.deepEqual(state.records.map(r => [r.seq, r.raw.documentId]), [[3, 'normal-doc'], [7, 'ptc-doc']]);
  assert.equal(d.match(failed), null);
  assert.equal(d.update({ state }, { event: failed }), state);
});

test('PTC patch metadata stays a patch, dedupes by revision and keeps newer revisions', () => {
  let state = d.start({}, { event: turnStart(1, 8) });
  assert.equal(d.match(toolCall(2, { turn: 8, step: 1, callId: 'call_patch', name: 'run_code' })), null);
  const create = ptcDispatch(10, {
    rootCallId: 'call_patch', parentCallId: 'call_patch', subCallId: 'call_patch:ptc:1',
    name: 'render_canvas', meta: { dshGenerativeUi: uiRecord('ptc-doc', 0, 'f') }
  });
  const patch = revision => ptcDispatch(11 + revision, {
    rootCallId: 'call_patch', parentCallId: 'call_patch', subCallId: `call_patch:ptc:${revision + 1}`,
    name: 'patch_ui', meta: { dshGenerativeUiPatch: uiRecord('ptc-doc', revision, 'f') }
  });
  assert.equal(d.match(create).id, '8');
  state = d.update({ state }, { event: create });
  const firstPatch = patch(1);
  assert.equal(d.match(firstPatch).role, 'update');
  state = d.update({ state }, { event: firstPatch });
  assert.equal(state.records.length, 2);
  assert.equal(state.records[1].isPatch, true);
  // Same patch repeated, and a stale revision after a newer one, are ignored.
  assert.equal(d.update({ state }, { event: firstPatch }), state);
  const secondPatch = patch(2);
  state = d.update({ state }, { event: secondPatch });
  assert.equal(state.records.length, 3);
  assert.equal(state.records[2].raw.documentRevision, 2);
  assert.equal(d.update({ state }, { event: firstPatch }), state);
  assert.equal(d.match(ptcDispatch(20, {
    rootCallId: 'call_patch', parentCallId: 'call_patch', subCallId: 'call_patch:ptc:9',
    name: 'patch_ui', isError: true, meta: { dshGenerativeUiPatch: uiRecord('ptc-doc', 3, 'f') }
  })), null);
});

test('PTC dispatch turn resolution follows rootCallId or parentCallId and the enclosing turn seq interval', () => {
  let turn30 = d.start({}, { event: turnStart(100, 30) });
  assert.equal(d.match(toolCall(101, { turn: 30, step: 1, callId: 'call_root_30', name: 'run_code' })), null);
  const rootResolved = ptcDispatch(103, {
    rootCallId: 'call_root_30', parentCallId: 'call_root_30:unknown', subCallId: 'call_root_30:unknown:ptc:1',
    name: 'render_canvas', meta: { dshGenerativeUi: uiRecord('root-doc') }
  });
  assert.deepEqual(d.match(rootResolved), { id: '30', role: 'update' });
  turn30 = d.update({ state: turn30 }, { event: rootResolved });
  assert.equal(turn30.records[0].raw.documentId, 'root-doc');
  let turn31 = d.start({}, { event: turnStart(110, 31) });
  assert.equal(d.match(toolCall(111, { turn: 31, step: 1, callId: 'call_root_31', name: 'run_code' })), null);
  const parentResolved = ptcDispatch(113, {
    rootCallId: 'call_unseen_root', parentCallId: 'call_root_31', subCallId: 'call_root_31:ptc:1',
    name: 'render_canvas', meta: { dshGenerativeUi: uiRecord('parent-doc') }
  });
  assert.deepEqual(d.match(parentResolved), { id: '31', role: 'update' });
  turn31 = d.update({ state: turn31 }, { event: parentResolved });
  assert.equal(turn31.records[0].raw.documentId, 'parent-doc');
  // No tool/call observed for this turn: fall back to the turn/start..turn/end seq interval.
  let intervalState = d.start({}, { event: turnStart(9000, 42) });
  const intervalResolved = ptcDispatch(9002, {
    rootCallId: 'call_unseen_root', parentCallId: 'call_unseen_parent', subCallId: 'call_unseen_parent:ptc:1',
    name: 'render_canvas', meta: { dshGenerativeUi: uiRecord('interval-doc') }
  });
  assert.deepEqual(d.match(intervalResolved), { id: '42', role: 'update' });
  intervalState = d.update({ state: intervalState }, { event: intervalResolved });
  assert.equal(intervalState.records[0].raw.documentId, 'interval-doc');
});

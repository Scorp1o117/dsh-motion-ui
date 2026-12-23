import test from 'node:test';
import assert from 'node:assert/strict';
import { turnUiDefinition as d } from '../src/history.js';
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

test('PTC nested dispatch metadata is collected per turn, settles on turn/end and leaves the outer run_code result neutral', () => {
  const start = { type: 'turn/start', data: { turn: 21 } };
  let state = d.start({}, { event: start });
  const apply = event => {
    const match = d.match(event);
    if (match) state = d.update({ state }, { event });
    return match;
  };
  // tool/call(run_code) -> tool/ptc-dispatch(render_canvas, meta) -> tool/result(run_code, no meta)
  assert.equal(d.match({ type: 'tool/call', seq: 1, data: { turn: 21, step: 1, callId: 'call_67acrm8t', name: 'run_code', arguments: '{}' } }), null);
  const raw = { version: 1, documentId: 'b9626c34-81a8-4a13-9c1a-66fbf23e14a5', documentRevision: 0, sessionId: 's1', callId: 'inner', document: { version: 1, title: '画布', fallback: '画布说明', nodes: [{ id: 'canvas', type: 'text', text: 'ok' }] } };
  const dispatch = { type: 'tool/ptc-dispatch', seq: 4, data: { turn: 21, step: 1, callId: 'inner', name: 'render_canvas', isError: false, meta: { dshGenerativeUi: raw } } };
  assert.equal(d.match(dispatch).role, 'update');
  apply(dispatch);
  assert.equal(state.records.length, 1);
  assert.equal(state.records[0].raw.documentId, raw.documentId);
  assert.equal(state.records[0].seq, 4);
  assert.equal(state.records[0].fallback, '画布说明');
  assert.equal(state.records[0].displayReady, false);
  // Outer run_code result has no meta: must not create a record or crash.
  const outer = { type: 'tool/result', surfaceOp: 'append', seq: 5, data: { turn: 21, step: 1, message: { content: [{ type: 'text', text: 'done' }], isError: false } } };
  assert.equal(d.match(outer), null);
  apply(outer);
  assert.equal(state.records.length, 1);
  // Duplicate nested dispatch at the same revision is ignored.
  state = d.update({ state }, { event: dispatch });
  assert.equal(state.records.length, 1);
  const end = { type: 'turn/end', seq: 9, data: { turn: 21, reason: { kind: 'completed' } } };
  state = d.update({ state }, { event: end });
  assert.equal(state.settled, true);
  assert.equal(state.records[0].displayReady, true);
  assert.equal(d.buildLocationData({ state }, 'turn').value[0].displayReady, true);
});

test('PTC dispatches merge with ordinary tool/result, sort by seq and ignore failed calls', () => {
  let state = d.start({}, { event: { type: 'turn/start', data: { turn: 5 } } });
  const doc = id => ({ version: 1, documentId: id, documentRevision: 0, sessionId: 's1', callId: id, document: { version: 1, title: id, fallback: id, nodes: [{ id: 'n', type: 'text', text: id }] } });
  const normal = { type: 'tool/result', surfaceOp: 'append', seq: 3, data: { turn: 5, message: { content: [], isError: false }, meta: { dshGenerativeUi: doc('normal-doc') } } };
  const ptc = { type: 'tool/ptc-dispatch', seq: 7, data: { turn: 5, name: 'render_canvas', isError: false, meta: { dshGenerativeUi: doc('ptc-doc') } } };
  const failed = { type: 'tool/ptc-dispatch', seq: 8, data: { turn: 5, name: 'render_canvas', isError: true, meta: { dshGenerativeUi: doc('failed-doc') } } };
  const failedResult = { type: 'tool/ptc-dispatch', seq: 8, data: { turn: 5, name: 'render_canvas', isError: false, message: { isError: true }, meta: { dshGenerativeUi: doc('failed-message-doc') } } };
  // Replay out of order: PTC event (seq 7) arrives before the normal result (seq 3).
  for (const event of [ptc, normal]) {
    assert.equal(d.match(event).role, 'update');
    state = d.update({ state }, { event });
  }
  assert.deepEqual(state.records.map(r => [r.seq, r.raw.documentId]), [[3, 'normal-doc'], [7, 'ptc-doc']]);
  assert.equal(d.match(failed), null);
  assert.equal(d.match(failedResult), null);
  assert.equal(d.update({ state }, { event: failed }), state);
  assert.equal(d.update({ state }, { event: failedResult }), state);
});

test('PTC patch metadata stays a patch, dedupes by revision and keeps newer revisions', () => {
  let state = d.start({}, { event: { type: 'turn/start', data: { turn: 8 } } });
  const create = { type: 'tool/ptc-dispatch', seq: 10, data: { turn: 8, name: 'render_canvas', isError: false, meta: { dshGenerativeUi: { version: 1, documentId: 'ptc-doc', documentRevision: 0, document: { version: 1, title: 't', fallback: 'f', nodes: [{ id: 'n', type: 'text', text: 'a' }] } } } } };
  const patch = revision => ({ type: 'tool/ptc-dispatch', seq: 11 + revision, data: { turn: 8, name: 'patch_ui', isError: false, meta: { dshGenerativeUiPatch: { documentId: 'ptc-doc', documentRevision: revision, document: { version: 1, title: 't', fallback: 'f', nodes: [{ id: 'n', type: 'text', text: 'b' }] } } } } });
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
  assert.equal(d.match({ type: 'tool/ptc-dispatch', seq: 20, data: { turn: 8, name: 'patch_ui', isError: true, meta: { dshGenerativeUiPatch: { documentId: 'ptc-doc', documentRevision: 3 } } } }), null);
});

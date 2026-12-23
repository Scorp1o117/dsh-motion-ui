// Real DSH 0.3.0-rc.4 persisted shapes from:
// - @deepseek-ai/dsh-tool-registry-ptc: tool/ptc-dispatch-start / tool/ptc-dispatch
// - @deepseek-ai/dsh-session: tool/call / tool/result / turn boundaries
const TIME = 1795258400000;
export const sessionEvent = (type, seq, data, extra = {}) => ({ type, seq, time: TIME + seq, data, ...extra });
export const turnStart = (seq, turn) => sessionEvent('turn/start', seq, { turn });
export const turnEnd = (seq, turn, reason = { kind: 'completed' }) => sessionEvent('turn/end', seq, { turn, reason });
export const toolCall = (seq, { turn, step, callId, name = 'run_code', arguments: args = '{}' }) =>
  sessionEvent('tool/call', seq, { turn, step, callId, name, arguments: args });
export const ptcDispatchStart = (seq, { rootCallId, parentCallId, subCallId, name, arguments: args = {} }) =>
  sessionEvent('tool/ptc-dispatch-start', seq, { rootCallId, parentCallId, subCallId, name, arguments: args });
export const ptcDispatch = (seq, { rootCallId, parentCallId, subCallId, name, arguments: args = {}, isError = false, content = [], meta, error }) =>
  sessionEvent('tool/ptc-dispatch', seq, {
    rootCallId,
    parentCallId,
    subCallId,
    name,
    arguments: args,
    isError,
    ...(error === undefined ? {} : { error }),
    content,
    ...(meta === undefined ? {} : { meta }),
  });
// Real outer run_code result: durable surface event with turn/step/message and no meta.
export const toolResult = (seq, { turn, step, callId, text = 'done', isError = false, meta }) =>
  sessionEvent('tool/result', seq, {
    turn,
    step,
    message: { role: 'tool', toolCallId: callId, content: [{ type: 'text', text }], isError },
    ...(meta === undefined ? {} : { meta }),
  }, { surfaceOp: 'append' });
export const uiRecord = (documentId, revision = 0, fallback = '画布说明') => ({
  version: 1,
  documentId,
  documentRevision: revision,
  sessionId: 's1',
  callId: 'call_run:ptc:1',
  createdAt: '2026-12-23T00:00:00.000Z',
  document: { version: 1, title: '画布', fallback, nodes: [{ id: 'canvas', type: 'text', text: fallback }] },
});

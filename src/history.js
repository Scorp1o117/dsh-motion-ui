// State-only conversation extension: standard durable tool results remain the source of truth.
//
// DSH 0.3.0-rc.4 PTC (programmatic tool calling) note:
// A canvas rendered inside `run_code` is persisted as a log-only
// `tool/ptc-dispatch` event instead of a top-level `tool/result` with `meta`.
// Event shape assumptions (from the issue report / DSH session contract):
// - `event.type === 'tool/ptc-dispatch'`
// - `event.seq` is the monotonic ordering key (same as every session event)
// - `event.data.turn` identifies the turn, `event.data.name` is the inner tool
// - `event.data.isError` (optional, false on success) marks failures
// - `event.data.meta.dshGenerativeUi` / `dshGenerativeUiPatch` carries the same
//   presentation payload used by top-level `tool/result.data.meta`
// The outer `run_code` `tool/result` may carry no `meta` at all, so both event
// kinds feed the same per-turn record list, sorted by `seq` and deduplicated by
// documentId/documentRevision (older revisions never replace newer ones).
const isPtcDispatch = event => event.type === 'tool/ptc-dispatch';

function uiMeta(event) {
  if (event.type === 'tool/result') {
    if (event.surfaceOp !== 'append' || event.data?.message?.isError) return null;
  } else if (isPtcDispatch(event)) {
    if (event.data?.isError === true || event.data?.message?.isError === true) return null;
  } else return null;
  const meta = event.data?.meta;
  if (!meta || typeof meta !== 'object') return null;
  const isPatch = !!meta.dshGenerativeUiPatch;
  const raw = meta.dshGenerativeUi ?? meta.dshGenerativeUiPatch;
  if (!raw) return null;
  return { raw, isPatch };
}

function fallbackText(event, raw, ptc) {
  const content = event.data?.message?.content;
  if (Array.isArray(content)) {
    return content.filter(c => c?.type === 'text').map(c => c?.text ?? '').join('\n');
  }
  if (ptc) return typeof raw?.document?.fallback === 'string' ? raw.document.fallback : '';
  return '';
}

export const turnUiDefinition = {
  kind: 'dshGenerativeUi',
  match(event) {
    if (event.type === 'turn/start') return { id: String(event.data.turn), role: 'start' };
    if (event.type === 'turn/end') return { id: String(event.data.turn), role: 'update' };
    if (event.type === 'tool/result' && uiMeta(event)) return { id: String(event.data.turn), role: 'update' };
    if (isPtcDispatch(event) && event.data?.turn !== undefined && uiMeta(event)) return { id: String(event.data.turn), role: 'update' };
    return null;
  },
  start(_context, match) { return { turn: match.event.data.turn, settled: false, records: [] }; },
  update(context, match) {
    const event = match.event;
    if (event.type === 'turn/end') {
      if (context.state.settled) return context.state;
      return { ...context.state, settled: true, records: context.state.records.map(r=>({...r,displayReady:true})) };
    }
    if (event.type !== 'tool/result' && !isPtcDispatch(event)) return context.state;
    const picked = uiMeta(event);
    if (!picked) return context.state;
    const { raw, isPatch } = picked;
    const records = context.state.records ?? [];
    if (records.some(r => r.raw.documentId === raw.documentId && (r.raw.documentRevision ?? 0) >= (raw.documentRevision ?? 0))) return context.state;
    const fallback = fallbackText(event, raw, isPtcDispatch(event));
    const record = { seq: event.seq, raw, fallback, displayReady: context.state.settled === true, ...(isPatch ? { isPatch: true } : {}) };
    // PTC dispatches and their outer run_code result can interleave; keep the
    // durable seq order even when events are replayed out of order.
    const ordered = [...records, record].sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));
    return { ...context.state, records: ordered };
  },
  buildLocationData(context, scope, previous) {
    if (scope !== 'turn' || !context.state) return null;
    if (previous?.key === 'dshGenerativeUi' && previous.value === context.state.records) return previous;
    return { kind: 'turn', turn: context.state.turn, key: 'dshGenerativeUi', value: context.state.records };
  }
};

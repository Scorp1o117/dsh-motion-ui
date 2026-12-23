// State-only conversation extension: standard durable tool results remain the source of truth.
//
// DSH 0.3.0-rc.4 PTC (programmatic tool calling) persisted shape:
// - `tool/ptc-dispatch` is a log-only event whose top level is only
//   `{ type, seq, time, data }`; `data` is
//   `{ rootCallId, parentCallId, subCallId, name, arguments, isError, content, meta? }`.
//   It carries NO `turn`/`step` fields.
// - `tool/ptc-dispatch-start` carries the same call ids without a result/meta.
// - The outer `run_code` `tool/call` has `{ turn, step, callId, name, arguments }`,
//   and its result `tool/result` has `{ turn, step, message, meta? }` with no `meta`.
// `rootCallId`/`parentCallId` point at the enclosing durable `tool/call`, so we
// remember durable call ids per turn in `match` and resolve PTC dispatches from
// that map (with a seq-interval fallback between `turn/start` and `turn/end`).
// All matching events feed the same per-turn record list, sorted by `seq` and
// deduplicated by documentId/documentRevision (older revisions never replace newer ones).
const PTC_TRACK_LIMIT = 4096;
const callTurns = new Map();
const turnRanges = new Map();
const remember = (map, key, value) => {
  if (key === undefined || key === null) return;
  if (map.size >= PTC_TRACK_LIMIT && !map.has(key)) map.delete(map.keys().next().value);
  map.set(key, value);
};
const isPtcDispatch = event => event.type === 'tool/ptc-dispatch';

function rememberToolCall(data) {
  if (!data || typeof data.callId !== 'string') return;
  if (Number.isSafeInteger(data.turn) && data.turn >= 0) remember(callTurns, data.callId, data.turn);
}

function turnOfPtcDispatch(event) {
  const data = event.data ?? {};
  for (const callId of [data.parentCallId, data.rootCallId]) {
    if (typeof callId === 'string' && callTurns.has(callId)) return callTurns.get(callId);
  }
  let best, bestStart;
  for (const [turn, range] of turnRanges) {
    if (range.start <= event.seq && (range.end === undefined || event.seq <= range.end) && (best === undefined || range.start > bestStart)) {
      best = turn;
      bestStart = range.start;
    }
  }
  return best;
}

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
    if (event.type === 'turn/start') {
      const turn = event.data.turn;
      if (Number.isSafeInteger(turn) && turn >= 0) remember(turnRanges, turn, { start: Number.isSafeInteger(event.seq) ? event.seq : Number.NEGATIVE_INFINITY, end: undefined });
      return { id: String(turn), role: 'start' };
    }
    if (event.type === 'turn/end') {
      const turn = event.data.turn;
      if (Number.isSafeInteger(turn) && Number.isSafeInteger(event.seq)) {
        const range = turnRanges.get(turn);
        if (range) range.end = event.seq;
        else remember(turnRanges, turn, { start: Number.NEGATIVE_INFINITY, end: event.seq });
      }
      return { id: String(turn), role: 'update' };
    }
    if (event.type === 'tool/call') {
      rememberToolCall(event.data);
      return null;
    }
    if (event.type === 'tool/result' && uiMeta(event)) return { id: String(event.data.turn), role: 'update' };
    if (isPtcDispatch(event) && uiMeta(event)) {
      const turn = turnOfPtcDispatch(event);
      if (turn !== undefined) return { id: String(turn), role: 'update' };
    }
    return null;
  },
  start(_context, match) {
    const turn = match.event.type === 'turn/start' ? match.event.data.turn : match.event.data?.turn;
    if (Number.isSafeInteger(turn)) remember(turnRanges, turn, { start: Number.isSafeInteger(match.event.seq) ? match.event.seq : Number.NEGATIVE_INFINITY, end: undefined });
    return { turn, settled: false, records: [] };
  },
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

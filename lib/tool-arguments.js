// One unknown-argument policy for every render tool. The render tools look
// alike but own different argument shapes; silently dropping a misplaced key
// hides real authoring mistakes, while a plain whitelist error forces a retry.
// Reject the key and name where it actually belongs.
const OWNERS = Object.freeze({
  fallback: "fallback belongs to render_ui's document (document.fallback) and is a top-level argument of render_canvas; render_text has no fallback — put readable content in blocks",
  blocks: 'blocks belongs to render_text as a direct array of strings/native nodes; use document/nodes for render_ui, items/values for render_scene, html/css/script for render_canvas',
  nodes: "nodes belong inside render_ui's document ({version:1,title,fallback,nodes}); no other render tool accepts a top-level nodes argument",
  items: 'items belongs to render_ui children/steps/rows, render_scene ({scene,items,...}) or render_mechanism scenes; render_text uses blocks and render_canvas uses html/css/script',
  document: "document belongs to render_ui; render_canvas takes html/css/script, render_scene takes flat scene fields, render_text takes blocks",
  title: "render_ui takes its title inside document.title; render_text/render_canvas/render_scene/render_mechanism/render_chart accept a top-level title",
  state: 'state belongs to render_ui at the document root or to render_canvas as a top-level argument; other render tools do not accept it',
  data: 'data belongs to render_ui at the document root or to render_canvas as a top-level argument; render_chart takes preset-specific data',
  derived: 'derived belongs to render_ui at the document root or to render_canvas as a top-level argument',
  libraries: 'libraries belongs to render_canvas; render_chart selects its runtime with preset instead',
  html: 'html/css/script belong to render_canvas only',
  css: 'html/css/script belong to render_canvas only',
  script: 'html/css/script belong to render_canvas only',
  height: 'height belongs to render_canvas and render_chart only',
  preset: 'preset belongs to render_text (text presets) and render_chart (chart preset ids); render_ui uses document.presentation.preset',
  scene: 'scene belongs to render_scene and render_mechanism; render_chart uses preset',
  values: 'values belongs to render_scene{scene:"budget"} only; render_chart takes preset-specific data',
  accent: 'accent belongs to render_text and render_ui document.presentation only',
  changes: 'changes belongs to patch_ui',
  documentId: 'documentId belongs to inspect_ui, patch_ui and update_ui; rendering tools create a new documentId',
  documentRevision: 'documentRevision belongs to patch_ui and update_ui',
  operationId: 'operationId belongs to update_ui',
  targetId: 'targetId belongs to update_ui',
  query: 'query belongs to inspect_ui and ui_catalog',
  detail: 'detail belongs to inspect_ui'
});

export const ARGUMENT_POLICY='Argument keys are not shared across render tools. Each render tool validates its own top-level keys and rejects unknown or misplaced ones with a migration hint instead of silently dropping them.';

// A trailing space in an argument name is invisible in the error stream unless
// the spelling is quoted, so quote any key that carries whitespace.
const shownKey = key => typeof key === 'string' && key !== '' && !/[\s"]/.test(key) ? key : JSON.stringify(key);

export function unknownArgumentError(tool, key, { allowed = [], usage } = {}) {
  const trimmed = typeof key === 'string' ? key.trim() : key;
  const owner = OWNERS[trimmed];
  const whitespace = trimmed !== key
    ? ` Field names cannot carry surrounding whitespace; remove the spaces around ${shownKey(key)}.`
    : '';
  const supported = allowed.length ? `Supported keys: ${allowed.join(', ')}.` : '';
  const message = owner
    ? `unknown ${tool} argument ${shownKey(key)}; ${owner}.${whitespace}`
    : `unknown ${tool} argument ${shownKey(key)}; this tool does not share argument keys with other render tools.${supported ? ' ' + supported : ''}${whitespace}`;
  return new Error(`DSH UI: ${message}${usage ? ' ' + usage : ''}`);
}

// Reject keys outside the tool's own contract. Nested payloads are validated by
// their component/document validators; this guard is only for the tool entry.
export function assertArguments(tool, args, allowed, options = {}) {
  if (args === undefined || args === null) return args;
  if (typeof args !== 'object' || Array.isArray(args)) throw new Error(`DSH UI: ${tool} arguments must be an object`);
  for (const key of Object.keys(args)) {
    if (allowed.includes(key)) continue;
    const trimmed = key.trim();
    // Surrounding whitespace is transport noise on this tool's own contract;
    // repair it instead of rejecting an argument that already says the right thing.
    if (trimmed !== key && allowed.includes(trimmed) && !Object.hasOwn(args, trimmed)) {
      args[trimmed] = args[key];
      delete args[key];
      continue;
    }
    throw unknownArgumentError(tool, key, { allowed, ...options });
  }
  return args;
}

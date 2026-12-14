import test from 'node:test';
import assert from 'node:assert/strict';
import { parameterSchemaSpecToJsonSchema, validateJsonSchemaValue } from '@deepseek-ai/dsh-tools';
import { DOCUMENT_PARAMETER } from '../lib/tool-schema.js';
import { diagnoseDelivery } from '../lib/delivery.js';

// #19: the reported calls sent version/title/fallback/presentation with no nodes.
// "Exactly one of nodes/items" cannot be a schema keyword in the Host parameter
// DSL, so this file pins what the schema does say, what the channel refuses, and
// that the runtime keeps the rule the schema cannot express.
const compile = spec => parameterSchemaSpecToJsonSchema(spec);

test('the document parameter stays a shallow closed object that names both root shapes', () => {
  assert.equal(DOCUMENT_PARAMETER.required, true);
  assert.equal(DOCUMENT_PARAMETER.type, 'object');
  assert.equal(DOCUMENT_PARAMETER.additionalProperties, false);
  assert.deepEqual(Object.keys(DOCUMENT_PARAMETER.properties).sort(), ['actions', 'data', 'derived', 'fallback', 'items', 'nodes', 'presentation', 'state', 'title', 'version']);
  // Only title is unconditionally required: version/fallback/nodes belong to the
  // native root, and the runtime fills them in for extended {title,items} documents.
  assert.equal(DOCUMENT_PARAMETER.properties.title.required, true);
  for (const key of ['nodes', 'items', 'version', 'fallback']) assert.notEqual(DOCUMENT_PARAMETER.properties[key].required, true, key + ' must stay optional in the shared root');
  assert.match(DOCUMENT_PARAMETER.description, /Complete v1 \{version:1,title,fallback,nodes/);
  assert.match(DOCUMENT_PARAMETER.description, /OR extended \{title,items:\[components\]\}/);
  assert.match(DOCUMENT_PARAMETER.description, /exactly one root shape, never both or neither/);
});

test('the Host parameter channel exposes no root-level combinator, and oneOf would hide field diagnostics', () => {
  const schema = compile({ document: DOCUMENT_PARAMETER });
  assert.deepEqual(Object.keys(schema).sort(), ['properties', 'required', 'type']);
  assert.deepEqual(schema.required, ['document']);
  assert.deepEqual(schema.properties.document.required, ['title']);
  // Evidence for the design decision: the DSL rejects anyOf instead of passing it
  // through, so adding one would break tool registration entirely.
  assert.throws(() => compile({ document: { ...DOCUMENT_PARAMETER, anyOf: [{ required: ['nodes'] }, { required: ['items'] }] } }),
    /parameters\.document\.anyOf is not supported by the value schema DSL/);
  // oneOf does compile, but it collapses every rejection into one generic sentence,
  // so the model would lose the field-level diagnostics validateDocument() returns.
  const { nodes, items, ...shared } = DOCUMENT_PARAMETER.properties;
  const branches = compile({ document: { required: true, oneOf: [
    { type: 'object', additionalProperties: false, properties: { ...shared, nodes: { ...nodes, required: true } } },
    { type: 'object', additionalProperties: false, properties: { title: { type: 'string' }, items: { ...items, required: true } } }
  ] } });
  const violations = document => validateJsonSchemaValue(branches, { document }, '');
  assert.deepEqual(violations({ version: 1, title: '原生', fallback: '说明', nodes: [{ id: 'a', type: 'text', text: '正文' }] }), []);
  assert.deepEqual(violations({ title: '扩展', items: [{ type: 'text', text: '正文' }] }), []);
  assert.deepEqual(violations({ version: 1, title: '缺根', fallback: '说明' }), ['"document" must match exactly one oneOf branch (matched 0)']);
  // A single bad component type is now indistinguishable from a missing root.
  assert.deepEqual(violations({ version: 1, title: '坏节点', fallback: '说明', nodes: [{ id: 'a', type: 'nope' }] }), ['"document" must match exactly one oneOf branch (matched 0)']);
});

test('the runtime keeps the two-root rule that the schema cannot express', () => {
  const node = { id: 'heading', type: 'heading', text: '标题' };
  assert.equal(diagnoseDelivery({ title: '扩展', items: [{ type: 'text', text: '正文' }] }).valid, true);
  assert.equal(diagnoseDelivery({ version: 1, title: '原生', fallback: '说明', nodes: [node] }).valid, true);
  const missing = diagnoseDelivery({ version: 1, title: '缺根', fallback: '说明', presentation: { preset: 'reading' } });
  assert.equal(missing.valid, false);
  assert.match(missing.diagnostics[0].message, /document has no root shape/);
  assert.match(missing.diagnostics[0].message, /Received document keys: version, title, fallback, presentation\./);
  const mixed = diagnoseDelivery({ version: 1, title: '混合', fallback: '说明', nodes: [node], items: [{ type: 'text', text: '正文' }] });
  assert.equal(mixed.valid, false);
  assert.match(mixed.diagnostics[0].message, /unknown field document\.items/);
});

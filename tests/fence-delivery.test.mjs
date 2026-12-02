import test from 'node:test';
import assert from 'node:assert/strict';
import {DELIVERY_CONTRACT, NATIVE_CONTRACT, TOOL_DIRECTORY} from '../lib/prompt-contract.js';
import {resolveSettledFence, resolveSourceFence} from '../lib/delivery.js';

test('delivery contract states the only two legal dsh-ui fence bodies and when to omit the fence', () => {
  const contract = [DELIVERY_CONTRACT, NATIVE_CONTRACT, TOOL_DIRECTORY].join('\n');
  assert.match(contract, /EXACTLY one returned bare documentId or one complete valid JSON document/);
  assert.match(contract, /Never write placeholder text, a plan, a description of intended UI, or partially written JSON/);
  assert.match(contract, /If no render tool call succeeded this turn, do not output any dsh-ui\/motion-ui fence at all/);
  assert.match(contract, /Argument keys are not shared across tools/);
  assert.match(contract, /fallback belongs to render_ui's document \(document\.fallback\)/);
  assert.match(contract, /does not exist on render_text \(content goes in blocks\)/);
});

test('placeholder and plan text can never become a settled source candidate', () => {
  const placeholder = {language: 'dsh-ui', raw: '<returned documentId>', complete: true};
  const result = resolveSettledFence(placeholder);
  assert.equal(result.valid, false);
  assert.match(result.diagnostics[0].message, /Invalid JSON/);
  const plan = {language: 'motion-ui', raw: '先调用 render_ui，然后放入 documentId', complete: true};
  assert.equal(resolveSettledFence(plan).valid, false);
});

test('unclosed dsh-ui and motion-ui fences are skipped instead of parsed, while closed ones are unchanged', () => {
  const valid = JSON.stringify({version: 1, title: '完成', fallback: '完成', nodes: [{id: 'note', type: 'text', text: '完成'}]});
  for (const language of ['dsh-ui', 'motion-ui']) {
    assert.equal(resolveSettledFence({language, raw: valid.slice(0, 40), complete: false}), null);
    assert.equal(resolveSettledFence({language, raw: valid, complete: false}), null);
    const settled = resolveSettledFence({language, raw: valid, complete: true});
    assert.equal(settled.valid, true);
    assert.equal(settled.document.title, '完成');
  }
  assert.equal(resolveSettledFence({language: 'svg', raw: '<svg><circle/></svg>', complete: false}), null);
  assert.equal(resolveSettledFence({language: 'svg', raw: '<svg><circle/></svg>', complete: true}).valid, true);
  assert.equal(resolveSettledFence({language: 'dsh-ui', raw: '00000000-0000-4000-8000-000000000000', complete: true}).marker, true);
});

test('the auto-repair path still reads unclosed text, so the model receives one correction request', () => {
  const truncated = '{"version":1,"title":"半截","fallback":"半截","nodes":[{"id":"note","type":"text","text":"半截';
  assert.equal(resolveSourceFence(truncated).valid, false); // an unfinished string is never guessed into a document
  assert.equal(resolveSourceFence('{"version":1,"title":"x","fallback":"x","nodes":[{"id":"n","type":"text","text":"x"}]}').valid, true);
});

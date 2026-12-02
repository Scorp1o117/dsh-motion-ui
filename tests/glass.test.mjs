import test from 'node:test';
import assert from 'node:assert/strict';
import {GLASS_EXAMPLE, GLASS_GUIDE, glassCatalog} from '../lib/glass-example.js';
import {validateDocument, fallbackText} from '../lib/protocol.js';
import {componentFields} from '../lib/components.js';
import {NATIVE_CONTRACT} from '../lib/prompt-contract.js';

const clone = value => structuredClone(value);

test('the Liquid Glass example is a complete native document with every advertised control', () => {
  const document = validateDocument(clone(GLASS_EXAMPLE));
  assert.equal(document.nodes.length, 1);
  const [node] = document.nodes;
  assert.equal(node.type, 'glass');
  const kinds = new Set(node.controls.map(control => control.kind));
  assert.deepEqual([...kinds].sort(), ['button', 'dialog', 'segmented', 'slider', 'switch', 'tabs']);
  assert.ok(document.actions.apply);
  assert.deepEqual(document.actions.apply.stateKeys, ['reduced', 'volume', 'appearance', 'density']);
  assert.match(fallbackText(document), /减少动态效果: switch/);
  assert.match(GLASS_GUIDE, /Glisse \(MIT\)/);
  assert.match(NATIVE_CONTRACT, /glass node/);
  assert.match(NATIVE_CONTRACT, /Glisse/);
  for (const field of ['title', 'text', 'variant', 'tint', 'controls']) assert.ok(componentFields('glass').includes(field), field);
});

test('glass validation keeps bindings, actions, dialogs and colors inside the shared contract', () => {
  const build = mutate => {
    const document = clone(GLASS_EXAMPLE);
    mutate(document.nodes[0], document);
    return document;
  };
  assert.throws(() => validateDocument(build(node => { node.controls[0].kind = 'checkbox'; })), /kind must be switch/);
  assert.throws(() => validateDocument(build(node => { node.controls[1].bind = 'state.reduced'; })), /requires numeric state/);
  assert.throws(() => validateDocument(build(node => { node.controls[2].bind = 'state.volume'; })), /requires state.options/);
  assert.throws(() => validateDocument(build(node => { node.controls[4].action = 'missing'; })), /must name a declared agent\.followup action/);
  assert.throws(() => validateDocument(build(node => { node.controls[5].title = ''; })), /title names the dialog/);
  assert.throws(() => validateDocument(build(node => { node.tint = 'red; background:url(javascript:alert(1))'; })), /tint must be a CSS color/);
  assert.throws(() => validateDocument(build(node => { node.controls = Array.from({length: 9}, () => ({kind: 'switch', label: 'x', bind: 'state.reduced'})); })), /1\.\.8 controls/);
  assert.throws(() => validateDocument(build(node => { node.controls[0].label = 'x'; node.controls[0].extra = true; })), /unknown field/);
  assert.throws(() => validateDocument(build((node, document) => { node.controls[0].bind = 'state.unknown'; document.state.reduced.default = true; })), /unknown reference/);
});

test('glass is discoverable as one targeted catalog topic without changing other catalogs', () => {
  const catalog = glassCatalog();
  assert.equal(catalog.topic, 'glass');
  assert.deepEqual(catalog.components, ['Glass', 'Button', 'Switch', 'Slider', 'SegmentedControl', 'TabBar', 'Toolbar', 'Dialog']);
  assert.equal(catalog.example.title, GLASS_EXAMPLE.title);
  assert.doesNotThrow(() => validateDocument(clone(catalog.example)));
  assert.equal(glassCatalog('showcase').example.nodes[0].id, 'glass_settings');
  assert.throws(() => glassCatalog('unknown'), /glass scene must be showcase or controls/);
});

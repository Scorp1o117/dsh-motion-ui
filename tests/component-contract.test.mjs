import test from 'node:test';
import assert from 'node:assert/strict';
import {COMPONENTS,componentFields,componentGuide} from '../lib/components.js';
import {NATIVE_CONTRACT} from '../lib/prompt-contract.js';

test('the always-on native contract generates its field table from COMPONENTS',()=>{
 const guide=componentGuide();
 assert.ok(NATIVE_CONTRACT.includes(guide),'NATIVE_CONTRACT must embed componentGuide()');
 for(const type of Object.keys(COMPONENTS)){
  const expected=`${type} {${componentFields(type).join(',')}}`;
  assert.ok(NATIVE_CONTRACT.includes(expected),`${type}: ${expected}`);
 }
 // The six components the hand-written copy used to miss now document their fields.
 for(const type of ['callout','details','badge','progress','divider','visual'])assert.match(NATIVE_CONTRACT,new RegExp(`${type} \\{[^}]+\\}`),type);
 // The issue's example: a callout has no title field, so the contract must not imply one.
 assert.match(NATIVE_CONTRACT,/callout \{[^}]*\btext\b[^}]*\btone\b[^}]*\}/);
 assert.doesNotMatch(NATIVE_CONTRACT,/callout \{[^}]*\btitle\b[^}]*\}/);
});

test('no second hand-written field list is kept next to COMPONENTS',()=>{
 const generated=new Set(componentGuide().split('; '));
 for(const [token] of NATIVE_CONTRACT.matchAll(/[a-z]+ \{[^}]*\}/g)){
  const name=token.slice(0,token.indexOf(' '));
  if(!Object.hasOwn(COMPONENTS,name))continue;
  assert.ok(generated.has(token),`hand-written field list for ${name}: ${token}`);
 }
 // A second copy of the table (hand-written or otherwise) would appear twice.
 assert.equal(NATIVE_CONTRACT.split(componentGuide()).length-1,1);
});

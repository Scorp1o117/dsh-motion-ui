import assert from 'node:assert/strict';
import test from 'node:test';
import {SETTINGS_DEFAULTS,SETTINGS_KEYS,SETTINGS_SECTIONS,isDefaultSettings,readSettings,settingsDiff} from '../src/settings-model.js';
import {DEFAULT_VISUAL_STYLE} from '../lib/visual-styles.js';

test('settings inventory keeps every editable key and documented default',()=>{
 assert.deepEqual([...SETTINGS_KEYS],['designMode','visualStyle','showDetails','autoRepair']);
 assert.deepEqual(SETTINGS_DEFAULTS,{designMode:'guided',visualStyle:DEFAULT_VISUAL_STYLE,showDetails:false,autoRepair:true});
 // defaultPreset / displayMode remain retired compatibility fields, not UI settings.
 assert.equal(SETTINGS_KEYS.includes('defaultPreset'),false);
 assert.equal(SETTINGS_KEYS.includes('displayMode'),false);
});

test('settings categories are stable and mapped to user tasks',()=>{
 assert.deepEqual(SETTINGS_SECTIONS.map(section=>section.key),['guide','style','display','examples','health']);
 assert.equal(new Set(SETTINGS_SECTIONS.map(section=>section.key)).size,SETTINGS_SECTIONS.length);
 for(const section of SETTINGS_SECTIONS){
  assert.ok(section.label.length>0);
  assert.ok(section.hint.length>0);
  assert.ok(['guide','style','display','examples','health'].includes(section.icon));
 }
});

test('readSettings mirrors the existing fallbacks without dropping unknown values',()=>{
 assert.deepEqual(readSettings(undefined),{designMode:'guided',visualStyle:DEFAULT_VISUAL_STYLE,showDetails:false,autoRepair:true});
 assert.deepEqual(readSettings({designMode:'free',visualStyle:'soft',showDetails:true,autoRepair:false}),{designMode:'free',visualStyle:'soft',showDetails:true,autoRepair:false});
 assert.equal(readSettings({designMode:'unknown'}).designMode,'guided');
 assert.equal(readSettings({visualStyle:'missing'}).visualStyle,DEFAULT_VISUAL_STYLE);
 // Only a literal true opts into details; only a literal false disables repair.
 assert.equal(readSettings({showDetails:'yes'}).showDetails,false);
 assert.equal(readSettings({autoRepair:0}).autoRepair,true);
});

test('settingsDiff emits ordered set operations for changed keys only',()=>{
 const saved={designMode:'guided',visualStyle:'prismframe',showDetails:false,autoRepair:true};
 assert.deepEqual(settingsDiff({...saved,showDetails:true,autoRepair:false},saved),[
  {op:'set',path:['showDetails'],value:true},
  {op:'set',path:['autoRepair'],value:false}
 ]);
 assert.deepEqual(settingsDiff(saved,saved),[]);
 assert.deepEqual(settingsDiff({...saved,designMode:'free'},saved),[{op:'set',path:['designMode'],value:'free'}]);
});

test('isDefaultSettings detects the complete default draft',()=>{
 assert.equal(isDefaultSettings(SETTINGS_DEFAULTS),true);
 assert.equal(isDefaultSettings({...SETTINGS_DEFAULTS,showDetails:true}),false);
 assert.equal(isDefaultSettings({...SETTINGS_DEFAULTS,visualStyle:'aurora'}),false);
});

import {DEFAULT_VISUAL_STYLE,VISUAL_STYLE_IDS} from '../lib/visual-styles.js';

// The settings page only edits keys that the Host Config schema already owns.
// defaultPreset / displayMode stay readable for older profiles but are not
// surfaced here: they are documented as retired compatibility fields.
export const SETTINGS_KEYS=Object.freeze(['designMode','visualStyle','showDetails','autoRepair']);

export const SETTINGS_DEFAULTS=Object.freeze({
 designMode:'guided',
 visualStyle:DEFAULT_VISUAL_STYLE,
 showDetails:false,
 autoRepair:true
});

// Categories follow user tasks, not source modules. `icon` names map to the
// duotone artwork in settings-icons.js.
export const SETTINGS_SECTIONS=Object.freeze([
 Object.freeze({key:'guide',label:'引导方式',hint:'设计与自动修复',icon:'guide'}),
 Object.freeze({key:'style',label:'视觉风格',hint:'外观与排版预览',icon:'style'}),
 Object.freeze({key:'display',label:'界面显示',hint:'正文详情与入口',icon:'display'}),
 Object.freeze({key:'examples',label:'案例与预览',hint:'本地演示，不调用模型',icon:'examples'}),
 Object.freeze({key:'health',label:'环境与诊断',hint:'视频、构建与宿主',icon:'health'})
]);

export const SETTINGS_SECTION_KEYS=Object.freeze(SETTINGS_SECTIONS.map(section=>section.key));

export function readSettings(value){
 const source=value&&typeof value==='object'?value:{};
 return {
  designMode:source.designMode==='free'?'free':'guided',
  visualStyle:VISUAL_STYLE_IDS.includes(source.visualStyle)?source.visualStyle:DEFAULT_VISUAL_STYLE,
  showDetails:source.showDetails===true,
  autoRepair:source.autoRepair!==false
 };
}

export function settingsDiff(draft,saved){
 const next=readSettings(draft),current=readSettings(saved);
 return SETTINGS_KEYS.filter(key=>next[key]!==current[key]).map(key=>({op:'set',path:[key],value:next[key]}));
}

export function isDefaultSettings(value){
 const current=readSettings(value);
 return SETTINGS_KEYS.every(key=>current[key]===SETTINGS_DEFAULTS[key]);
}

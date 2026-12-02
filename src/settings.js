import {MotionLibrary} from './motion-library.js';
import {VideoCapabilities} from './video-capabilities.js';
import React,{useEffect,useId,useRef,useState} from 'react';
import {StyleOptions} from './style-previews.js';
import {RuntimeDiagnostics} from './runtime-diagnostics.js';
import {SceneLibrary} from './scene-library.js';
import {SETTINGS_DEFAULTS,SETTINGS_SECTIONS,isDefaultSettings,readSettings,settingsDiff} from './settings-model.js';
import {CategoryIcon} from './settings-icons.js';
import {Icon} from './icons.js';
const h=React.createElement;

function SettingRow({id,label,hint,control,toggle}){
 const copy=h('span',{className:'dgui-setting-copy'},h('span',{className:'dgui-setting-label'},label),hint?h('span',{className:'dgui-setting-hint'},hint):null);
 if(toggle)return h('label',{className:'dgui-setting-row is-switch'},copy,h('span',{className:'dgui-setting-control'},control));
 return h('div',{className:'dgui-setting-row'},h('label',{className:'dgui-setting-copy',htmlFor:id},h('span',{className:'dgui-setting-label'},label),hint?h('span',{className:'dgui-setting-hint'},hint):null),h('span',{className:'dgui-setting-control'},control));
}

function SettingGroup({id,title,hint,children}){
 return h('section',{className:'dgui-setting-group','aria-labelledby':id},
  h('h2',{id},title),hint?h('p',{className:'dgui-setting-group-hint'},hint):null,children);
}

function Switch({id,checked,disabled,onChange}){
 return h('input',{id,type:'checkbox',role:'switch',className:'dgui-switch',checked,disabled,onChange:e=>onChange(e.target.checked)});
}

function saveStateText(status){
 if(status.text)return status.text;
 return {idle:'',dirty:'有未保存的改动',saving:'正在保存…',saved:'已保存。设置已写入当前 profile。',conflict:'设置未保存，可能发生配置冲突，请重试。草稿已保留。',failed:'保存失败，草稿已保留，请重试。'}[status.kind]??'';
}

export function ModeSettings({scope}){
 const [snapshot,setSnapshot]=useState(()=>scope.getSnapshot());
 const [draft,setDraft]=useState(null);
 const [busy,setBusy]=useState(false);
 const [status,setStatus]=useState({kind:'idle'});
 const [section,setSection]=useState('guide');
 const [confirmReset,setConfirmReset]=useState(false);
 const [focusTarget,setFocusTarget]=useState(null);
 const pending=useRef(false),statusRef=useRef(null),saveRef=useRef(null),uid=useId();
 useEffect(()=>scope.subscribe(()=>setSnapshot(scope.getSnapshot())),[scope]);
 useEffect(()=>{
  if(focusTarget==='save')saveRef.current?.focus({preventScroll:true});
  else if(focusTarget==='status')statusRef.current?.focus({preventScroll:true});
  if(focusTarget)setFocusTarget(null);
 },[focusTarget]);
 const ready=snapshot.status==='ready'&&snapshot.value!==undefined;
 const saved=readSettings(snapshot.value),values=draft??saved,changes=settingsDiff(values,saved),dirty=changes.length>0;
 const atDefaults=isDefaultSettings(values);
 const ids={designMode:uid+'-design-mode',showDetails:uid+'-show-details',autoRepair:uid+'-auto-repair'};

 function change(key,value){
  if(pending.current||!ready)return;
  const next={...readSettings(draft??snapshot.value),[key]:value};
  setConfirmReset(false);
  setDraft(next);
  setStatus(settingsDiff(next,saved).length?{kind:'dirty'}:{kind:'idle'});
 }
 function discard(){
  if(pending.current)return;
  setDraft(null);setConfirmReset(false);setStatus({kind:'idle',text:'已撤销未保存的改动。'});setFocusTarget('status');
 }
 function restoreDefaults(){
  if(pending.current)return;
  const next={...SETTINGS_DEFAULTS},stillDirty=settingsDiff(next,saved).length>0;
  setDraft(next);setConfirmReset(false);
  setStatus(stillDirty?{kind:'dirty'}:{kind:'idle',text:'当前已是默认设置。'});
  setFocusTarget(stillDirty?'save':'status');
 }
 async function save(){
  if(pending.current||!ready)return;
  const ops=changes;
  if(!ops.length){setDraft(null);setStatus({kind:'idle'});return;}
  pending.current=true;setBusy(true);setStatus({kind:'saving'});
  const revision=scope.getSnapshot().revision;
  try{
   await scope.mutate(ops,revision);
   const actual=scope.getSnapshot(),applied=readSettings(actual.value);
   setSnapshot(actual);
   if(actual.status!=='ready'||ops.some(op=>applied[op.path[0]]!==op.value))throw Object.assign(new Error('设置未保存，可能发生配置冲突，请重试。'),{conflict:true});
   setDraft(null);setStatus({kind:'saved'});setFocusTarget('status');
  }catch(error){
   const actual=scope.getSnapshot();setSnapshot(actual);
   const conflict=error?.conflict===true||actual.revision!==revision||actual.status!=='ready';
   setStatus(conflict?{kind:'conflict'}:{kind:'failed',detail:error?.message});
  }finally{pending.current=false;setBusy(false)}
 }

 const state=ready?status.kind:'idle',statusText=ready?saveStateText(status):snapshot.status==='unavailable'?'插件设置不可用，请确认宿主已加载新版插件。':'正在读取设置…';
 const showActions=ready&&(dirty||busy);
 const footerActive=!ready||dirty||busy||confirmReset||status.kind==='saved'||status.kind==='failed'||status.kind==='conflict'||Boolean(status.text);
 const controlDisabled=!ready||busy;
 const styleDisabled=controlDisabled||values.designMode==='free';
 const modeNote=values.designMode==='free'?'当前为自由设计模式：风格卡仅作比较，不注入生成指导。恢复引导模式后可保存新的风格。':'选择一张风格卡后再保存；已保存的风格从下一次请求开始生效。';
 const stateMark=status.kind==='saving'?h('span',{className:'dgui-save-spin','aria-hidden':true})
  :status.kind==='saved'?h(Icon,{name:'check'})
  :status.kind==='failed'||status.kind==='conflict'?h(Icon,{name:'warning'})
  :status.kind==='dirty'?h('span',{className:'dgui-save-dot','aria-hidden':true}):null;

 const guide=h(React.Fragment,null,
  h(SettingGroup,{id:uid+'-guide',title:'引导方式',hint:'引导模式提供设计技能、组件协议与示例。自由设计模式只提供画布接口与交互约束，布局、图形、配色和动画由模型决定；两种模式的运行权限相同。'},
   h(SettingRow,{id:ids.designMode,label:'设计模式',hint:'两种模式都会指导模型判断何时主动使用 UI，并优先交付小而完整的界面。',
    control:h('select',{id:ids.designMode,'aria-label':'设计模式',value:values.designMode,disabled:controlDisabled,onChange:e=>change('designMode',e.target.value)},h('option',{value:'guided'},'引导模式'),h('option',{value:'free'},'自由设计模式'))})),
  h(SettingGroup,{id:uid+'-repair',title:'生成反馈',hint:'模型交付失败时，插件可以回传一次简短的修复提示。'},
   h(SettingRow,{id:ids.autoRepair,label:'自动反馈界面生成问题',hint:'最多两次去重提醒，不限制模型思考时长；取消生成时不再触发修复。',toggle:true,
    control:h(Switch,{id:ids.autoRepair,checked:values.autoRepair,disabled:controlDisabled,onChange:value=>change('autoRepair',value)})})),
  h('p',{className:'dgui-setting-group-note'},'设置影响当前 profile 后续请求。已有上下文可能保留旧指导，对比模式时请新建会话。'));

 const style=h(SettingGroup,{id:uid+'-style',title:'视觉风格',hint:'仅引导模式生效。选择风格并保存后，从下一次请求开始生效；自由模式不注入风格指导与案例，由模型自主设计。下方标签只切换预览排版，仅供比较，不限制生成排版。'},
  h(StyleOptions,{value:values.visualStyle,disabled:styleDisabled,onChange:value=>change('visualStyle',value)}),
  h('p',{className:'dgui-setting-group-note','data-mode':values.designMode},modeNote),
  h('p',{className:'dgui-setting-group-note'},'文字、对比、列表、摘要与流程的排版交给模型按内容自选。同一回复可组合多块不同排版的界面。'));

 const display=h(React.Fragment,null,
  h(SettingGroup,{id:uid+'-display',title:'界面显示',hint:'界面统一通过正文标记定位。DSH 侧栏的“智能 UI”入口可查看当前会话的界面，正文和侧栏共享已保存参数。'},
   h(SettingRow,{id:ids.showDetails,label:'显示界面详情',hint:'默认隐藏底部的参数状态、原始说明、显示检查和版本历史。导出与重置可通过画布右上角操作菜单使用；错误提示始终保留。',toggle:true,
    control:h(Switch,{id:ids.showDetails,checked:values.showDetails,disabled:controlDisabled,onChange:value=>change('showDetails',value)})})));

 const examples=h(SettingGroup,{id:uid+'-examples',title:'本地演示',hint:'以下演示在本地运行，不调用模型，也不会改动设置。'},
  h(SceneLibrary),h(MotionLibrary));

 const health=h(SettingGroup,{id:uid+'-health',title:'环境与诊断',hint:'检查只读取本地状态与构建信息，不会改动设置。'},
  h(VideoCapabilities),h(RuntimeDiagnostics));

 const sections={guide,style,display,examples,health};

 return h('section',{className:'dgui-root dgui-settings','aria-label':'DSH Motion UI 设置'},
  h('div',{className:'dgui-settings-inner'},
   h('header',{className:'dgui-settings-head dgui-main-column'},
    h('p',{className:'dgui-settings-eyebrow'},'DSH Motion UI'),
    h('h1',{className:'dgui-page-title'},'设置'),
    h('p',{className:'dgui-settings-lede'},'调整模型如何设计界面，以及当前界面如何显示。设置保存在当前 profile；生成相关改动从下一次请求开始生效。')),
   h('label',{className:'dgui-settings-picker dgui-main-column'},
    h('span',null,'设置分类'),
    h('select',{value:section,'aria-label':'设置分类','aria-controls':uid+'-panel-'+section,onChange:e=>{setSection(e.target.value);setConfirmReset(false)}},SETTINGS_SECTIONS.map(item=>h('option',{key:item.key,value:item.key},item.label)))),
   h('fieldset',{id:uid+'-panel',className:'dgui-settings-fields dgui-main-column',disabled:!ready,'aria-label':'设置项'},
    SETTINGS_SECTIONS.map(item=>h('div',{key:item.key,id:uid+'-panel-'+item.key,role:'region',className:'dgui-settings-content',hidden:section!==item.key,'data-active':section===item.key?'true':undefined,'aria-labelledby':uid+'-'+item.key},sections[item.key])),
    h('footer',{className:'dgui-settings-footer','data-active':footerActive?'true':undefined,'aria-label':'保存设置'},
     confirmReset?h('div',{className:'dgui-reset-confirm',role:'group','aria-label':'恢复默认确认'},
      h('p',{role:'alert'},'将草稿恢复为默认值？只有点击“保存”后才会写入当前 profile。'),
      h('button',{type:'button',className:'dgui-action is-danger',onClick:restoreDefaults},'恢复默认值'),
      h('button',{type:'button',className:'dgui-action is-quiet',onClick:()=>{setConfirmReset(false);setFocusTarget('status')}},'取消')):null,
     h('div',{className:'dgui-settings-actions'},
      showActions?h('button',{ref:saveRef,type:'button',className:'dgui-action is-primary','aria-busy':busy||undefined,onClick:save},'保存'):null,
      showActions&&!busy?h('button',{type:'button',className:'dgui-action is-quiet',onClick:discard},'撤销修改'):null,
      showActions&&!busy&&!atDefaults?h('button',{type:'button',className:'dgui-action is-danger','aria-expanded':confirmReset||undefined,onClick:()=>setConfirmReset(true)},'恢复默认'):null),
     h('p',{ref:statusRef,tabIndex:-1,className:'dgui-save-state','data-state':state,role:state==='failed'||state==='conflict'?'alert':'status'},stateMark,h('span',null,statusText),status.detail?h('span',{className:'dgui-save-detail'},'（'+status.detail+'）'):null))),
   h('aside',{className:'dgui-settings-rail','aria-label':'设置分类'},
    h('nav',{className:'dgui-settings-nav','aria-label':'设置分类'},
     h('h2',null,'设置分类'),
     h('ul',null,SETTINGS_SECTIONS.map(item=>
      h('li',{key:item.key},
       h('button',{type:'button',className:'dgui-category','data-category':item.key,'aria-current':section===item.key?'true':undefined,'aria-controls':uid+'-panel-'+item.key,onClick:()=>{setSection(item.key);setConfirmReset(false)}},
        h(CategoryIcon,{name:item.icon,size:32}),
        h('span',null,
         h('span',{className:'dgui-category-name'},item.label),
         h('span',{className:'dgui-category-hint'},item.hint))))))))));
}

// A complete, opt-in Liquid Glass surface. Existing native cards, styles and
// themes are untouched; a glass node is only rendered where a model asks for it.
export const GLASS_GUIDE = `Optional Liquid Glass surface: render_ui node {id,type:"glass",title?,text?,variant?:"regular"|"clear",tint?:CSS color,controls:[...]} renders Glisse (MIT) Button, Switch, Slider, SegmentedControl, TabBar, Toolbar and Dialog on a real glass material.
Controls (1..8), each bound to declared document state except actions:
- {kind:"switch",label,bind:"state.key"} for boolean state.
- {kind:"slider",label,bind:"state.key"} for numeric state; the slider inherits its min/max/step.
- {kind:"segmented",label,bind:"state.key"} and {kind:"tabs",label,bind:"state.key"} require string/number state.options with 2..8 choices.
- {kind:"button",text,variant?:"glass"|"filled",action:"declared action key"} requests a new turn via actions[key].
- {kind:"dialog",text,title,description?,body?,confirm?} opens an accessible Glisse Dialog; title names it.
Use this surface only when a glass visual layer helps the answer. It does not replace cards, metrics, charts or existing themes. Glisse supplies its own --lg-* tokens, data-glisse-backdrop refraction, reduced-motion and reduced-transparency behavior; do not override those rules. The wrapper mirrors DSH dark mode through [data-theme], passes real aria labels, and keeps every value in the shared native state (no private timers or fabricated actions). Keep one glass surface per section and at most 8 controls.
Query ui_catalog({topic:"glass"}) for one complete document, or examples/glass-controls.json for the same source.`;
export const GLASS_EXAMPLE = Object.freeze({
  version: 1,
  title: '外观与反馈 · Liquid Glass 示例',
  fallback: '示例设置使用本地参数：减少动态、音量、外观、密度。点击“按这些设置继续”会把当前参数发送给 Agent，不会执行系统设置。',
  state: {
    reduced: {type: 'boolean', default: false},
    volume: {type: 'number', default: 60, min: 0, max: 100, step: 1},
    appearance: {type: 'string', default: '自动', options: ['浅色', '深色', '自动']},
    density: {type: 'string', default: '舒适', options: ['舒适', '紧凑']}
  },
  actions: {
    apply: {type: 'agent.followup', intent: '按下面的外观与反馈参数继续处理当前请求。', stateKeys: ['reduced', 'volume', 'appearance', 'density']}
  },
  nodes: [{
    id: 'glass_settings',
    type: 'glass',
    title: '外观与反馈',
    text: '可选的 Liquid Glass 控件层；参数保存在当前界面状态中，不会修改系统设置。',
    variant: 'regular',
    controls: [
      {kind: 'switch', label: '减少动态效果', bind: 'state.reduced'},
      {kind: 'slider', label: '提示音量', bind: 'state.volume'},
      {kind: 'segmented', label: '外观', bind: 'state.appearance'},
      {kind: 'tabs', label: '界面密度', bind: 'state.density'},
      {kind: 'button', text: '按这些设置继续', variant: 'filled', action: 'apply'},
      {kind: 'dialog', text: '查看说明', title: '关于这一层', description: '玻璃材质与控件来自 Glisse（MIT）。', body: '数值仍由 Motion UI 的原生状态保存；对话框、分段控件和开关都使用真实的可访问控件。', confirm: '知道了'}
    ]
  }]
});

export function glassCatalog(scene) {
  if (scene !== undefined && scene !== 'showcase' && scene !== 'controls') throw Error('Motion UI: glass scene must be showcase or controls');
  return {
    topic: 'glass',
    guide: GLASS_GUIDE,
    components: ['Glass', 'Button', 'Switch', 'Slider', 'SegmentedControl', 'TabBar', 'Toolbar', 'Dialog'],
    example: GLASS_EXAMPLE,
    usage: 'Pass the complete example document to render_ui, or build one glass node with controls bound to your own declared state. Existing native/canvas output is unchanged when a document has no glass node.'
  };
}

import React, {useEffect, useState} from 'react';
import {Glass, Button, Switch, Slider, SegmentedControl, TabBar, Toolbar, Dialog} from 'glisse';
const h = React.createElement;

// Glisse reads its palette from [data-theme]. DSH signals dark mode on <body>,
// so mirror that on this optional surface without touching global selectors.
function useGlassTheme() {
  const read = () => typeof document !== 'undefined' && document.body.hasAttribute('data-ds-dark-theme') ? 'dark' : 'light';
  const [theme, setTheme] = useState(read);
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return;
    const observer = new MutationObserver(() => setTheme(read()));
    observer.observe(document.body, {attributes: true, attributeFilter: ['data-ds-dark-theme']});
    return () => observer.disconnect();
  }, []);
  return theme;
}

function valueForOption(options, raw) {
  return options.find(option => String(option) === raw) ?? raw;
}

function GlassControl({control, state, specs, update, disabled, onAction}) {
  const [open, setOpen] = useState(false);
  const key = control.bind?.startsWith('state.') ? control.bind.slice(6) : undefined;
  const options = control.options ?? specs?.[key]?.options ?? [];
  const spec = specs?.[key];
  switch (control.kind) {
    case 'switch':
      return h(Switch, {checked: Boolean(state[key]), disabled, 'aria-label': control.label, onCheckedChange: checked => update(key, checked)});
    case 'slider':
      return h(Slider, {value: Number(state[key]), min: spec?.min, max: spec?.max, step: spec?.step, disabled, 'aria-label': control.label, onValueChange: value => update(key, value)});
    case 'segmented':
      return h(SegmentedControl, {
        items: options.map(option => ({value: String(option), label: String(option)})),
        value: state[key] === undefined ? null : String(state[key]),
        disabled,
        'aria-label': control.label,
        onValueChange: value => update(key, valueForOption(options, value))
      });
    case 'tabs':
      return h(TabBar, {
        items: options.map(option => ({value: String(option), label: String(option)})),
        value: state[key] === undefined ? null : String(state[key]),
        disabled,
        'aria-label': control.label,
        onValueChange: value => update(key, valueForOption(options, value))
      });
    case 'button':
      return h(Button, {variant: control.variant === 'filled' ? 'filled' : 'glass', disabled: disabled || typeof onAction !== 'function', onClick: () => onAction?.(control.action)}, control.text);
    case 'dialog':
      return h(React.Fragment, null,
        h(Button, {variant: 'glass', disabled, onClick: () => setOpen(true)}, control.text),
        h(Dialog, {
          open,
          onOpenChange: setOpen,
          title: control.title,
          description: control.description,
          actions: h(Button, {variant: 'filled', onClick: () => setOpen(false)}, control.confirm ?? '完成')
        }, control.body ? h('p', null, control.body) : null));
    default:
      return null;
  }
}

export function GlassPanel({node, state, specs, update, disabled, preview, onAction}) {
  const theme = useGlassTheme();
  const controls = node.controls ?? [];
  const inline = controls.filter(control => control.kind !== 'button' && control.kind !== 'dialog');
  const actions = controls.filter(control => control.kind === 'button' || control.kind === 'dialog');
  const controlDisabled = disabled || preview;
  return h('section', {'data-ui-node': node.id, 'data-dgui-glass': true, 'data-theme': theme, className: 'dgui-glass'},
    h('div', {'data-glisse-backdrop': true, 'aria-hidden': true, className: 'dgui-glass-backdrop'}),
    h(Glass, {className: 'dgui-glass-surface', role: 'group', variant: node.variant === 'clear' ? 'clear' : 'regular', tint: node.tint, 'aria-label': node.title ?? 'Liquid Glass 控件'},
      node.title && h('h4', {className: 'dgui-glass-title'}, node.title),
      node.text && h('p', {className: 'dgui-glass-copy'}, node.text),
      inline.length > 0 && h('div', {className: 'dgui-glass-controls'},
        inline.map((control, index) => h('div', {key: index, className: 'dgui-glass-control'},
          h('span', {className: 'dgui-glass-label'}, control.label),
          h(GlassControl, {control, state, specs, update, disabled: controlDisabled, onAction})))),
      actions.length > 0 && h(Toolbar, {className: 'dgui-glass-toolbar', 'aria-label': node.title ? `${node.title}操作` : '操作', items: actions.map((control, index) => h(React.Fragment, {key: index}, h(GlassControl, {control, state, update, disabled: controlDisabled, onAction})))})));
}

// Settings page. Quiet MaiWork-style reading rhythm: a centered reading
// column, a real category rail on wide plugin panes, and a native picker when
// the pane is narrow. Colors stay on DSH host aliases; no glass or gradients.
export const SETTINGS_CSS = `
.dgui-root.dgui-settings{
 --dgui-paper:var(--dsw-alias-bg-base,#fcfcfd);
 --dgui-surface:var(--dsw-alias-bg-layer-3,#fdfdfe);
 --dgui-ink:var(--dsw-alias-label-primary,#17171b);
 --dgui-muted:var(--dsw-alias-label-secondary,#686871);
 --dgui-line:var(--dsw-alias-border-l2,#e5e5e9);
 --dgui-fill:color-mix(in srgb,var(--dgui-ink) 5%,var(--dgui-paper));
 --dgui-hover:color-mix(in srgb,var(--dgui-fill) 92%,var(--dgui-ink));
 --dgui-focus:var(--dsw-alias-brand-primary,#435ac3);
 --dgui-primary:var(--dsw-alias-button-primary-fill,#17171b);
 --dgui-on-primary:var(--dsw-alias-label-primary-inverted,#fcfcfd);
 --dgui-danger:var(--dsw-alias-state-error-primary,#a92e48);
 --dgui-success:var(--dsw-alias-state-success-primary,#276544);
 padding:0;margin:0;border:0;border-radius:0;box-shadow:none;background:transparent;max-width:none;
 font-size:15px;line-height:1.55;color:var(--dgui-ink);container:dgui-settings/inline-size;isolation:isolate;
}
body[data-ds-dark-theme] .dgui-root.dgui-settings,.dgui-root.dgui-settings[data-theme=dark]{
 --dgui-paper:var(--dsw-alias-bg-base,#18181c);--dgui-surface:var(--dsw-alias-bg-layer-3,#202025);
 --dgui-ink:var(--dsw-alias-label-primary,#f1f1f4);--dgui-muted:var(--dsw-alias-label-secondary,#aaaab4);
 --dgui-line:var(--dsw-alias-border-l2,#343439);
 --dgui-focus:var(--dsw-alias-brand-primary,#a6b6ff);
 --dgui-primary:var(--dsw-alias-button-primary-fill,#f1f1f4);
 --dgui-on-primary:var(--dsw-alias-label-primary-inverted,#18181c);
 --dgui-danger:var(--dsw-alias-state-error-primary,#ffa0ac);
 --dgui-success:var(--dsw-alias-state-success-primary,#8cdbac);
}
.dgui-settings,.dgui-settings *{box-sizing:border-box}
.dgui-settings [hidden]{display:none!important}
.dgui-settings :is(button,input,select,textarea){font:inherit}
.dgui-settings :is(button,input,select,textarea):focus-visible,.dgui-settings [tabindex]:focus-visible{outline:2px solid var(--dgui-focus);outline-offset:3px}
.dgui-settings button{cursor:pointer}
.dgui-settings :is(button,input,select,textarea):disabled{cursor:default;opacity:.55}
.dgui-settings :is(h1,h2,h3,p,ul){margin:0}

.dgui-settings-inner{position:relative;display:grid;grid-template-columns:minmax(0,1fr);align-content:start;min-height:100%;max-width:1280px;margin-inline:auto}
.dgui-main-column{width:100%;max-width:825px;margin-inline:auto;padding-inline:clamp(18px,5.5cqi,84px);min-width:0}
.dgui-settings-head{padding-block:clamp(22px,4.1cqi,54px) 10px}
.dgui-settings-eyebrow{display:flex;align-items:center;gap:7px;color:var(--dgui-muted);font-size:12px;font-weight:650;letter-spacing:.02em}
.dgui-settings-eyebrow:before{content:"";width:16px;height:2px;border-radius:999px;background:var(--dgui-line)}
.dgui-page-title{font-size:clamp(34px,5.2cqi,56px);font-weight:800;letter-spacing:-.045em;line-height:1.08;margin-block-start:10px!important;overflow-wrap:anywhere;text-wrap:pretty}
.dgui-settings-lede{margin-block-start:12px!important;max-width:56ch;color:var(--dgui-muted);font-size:14px;line-height:1.6;overflow-wrap:anywhere}
.dgui-settings-picker{display:flex;flex-wrap:wrap;align-items:center;gap:7px 12px;color:var(--dgui-muted);font-size:13px;margin-block:2px 22px;padding-block-start:4px}
.dgui-settings-picker select{width:auto;max-width:100%;min-width:min(100%,170px);min-height:41px;padding:8px 10px;background:var(--dgui-surface);color:var(--dgui-ink);border:1px solid var(--dgui-line);border-radius:8px;font-weight:650}

.dgui-settings-fields{border:0;margin-block:0;min-inline-size:0;width:100%;max-width:825px;margin-inline:auto;padding:3px 0 40px;padding-inline:clamp(18px,5.5cqi,84px)}
.dgui-settings-content{margin-block-end:20px}
.dgui-settings-content[data-active=true]{animation:dgui-settings-enter .2s ease-out}
.dgui-settings-content:focus{outline:none}
.dgui-setting-group + .dgui-setting-group{margin-block-start:34px}
.dgui-setting-group>h2{font-size:22px;font-weight:750;line-height:1.25;letter-spacing:-.02em;margin-block-end:12px;overflow-wrap:anywhere}
.dgui-setting-group-hint{margin-block-end:13px!important;max-width:66ch;color:var(--dgui-muted);font-size:13px;line-height:1.55;overflow-wrap:anywhere}
.dgui-setting-group-note{margin-block-start:12px!important;max-width:66ch;color:var(--dgui-muted);font-size:12px;line-height:1.55;overflow-wrap:anywhere}
.dgui-setting-row{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:9px 22px;min-width:0;padding:16px 0;border-bottom:1px solid var(--dgui-line)}
.dgui-setting-group>.dgui-setting-row:first-of-type{border-top:1px solid var(--dgui-line)}
.dgui-setting-row.is-switch{flex-wrap:nowrap;cursor:pointer;min-height:61px}
.dgui-setting-copy{display:grid;gap:4px;flex:1 1 185px;min-width:0;overflow-wrap:anywhere}
.dgui-setting-label{font-size:14px;font-weight:700;line-height:1.4}
.dgui-setting-hint{font-size:13px;color:var(--dgui-muted);line-height:1.55;overflow-wrap:anywhere}
.dgui-setting-control{display:flex;align-items:center;gap:8px;flex:none;min-width:0}
.dgui-setting-control select{width:min(100%,205px);min-height:41px;padding:9px 12px;background:var(--dgui-surface);color:var(--dgui-ink);border:1px solid var(--dgui-line);border-radius:8px;font-size:14px;font-weight:400;cursor:pointer;color-scheme:light}
.dgui-root.dgui-settings[data-theme=dark] .dgui-setting-control select,body[data-ds-dark-theme] .dgui-settings .dgui-setting-control select{color-scheme:dark}
.dgui-setting-control select:focus-visible{outline-offset:2px}

.dgui-switch{appearance:none;-webkit-appearance:none;width:38px;height:22px;margin:0;border:1px solid var(--dgui-line);border-radius:999px;background:var(--dgui-fill);position:relative;cursor:pointer;flex:none;transition:background-color .15s,border-color .15s}
.dgui-switch::before{content:"";position:absolute;top:3px;left:3px;width:14px;height:14px;border-radius:50%;background:var(--dgui-muted);transition:transform .15s,background-color .15s}
.dgui-switch:checked{background:var(--dgui-ink);border-color:var(--dgui-ink)}
.dgui-switch:checked::before{transform:translateX(16px);background:var(--dgui-paper)}
.dgui-setting-row.is-switch:focus-within .dgui-switch{outline:2px solid var(--dgui-focus);outline-offset:3px}
.dgui-setting-row.is-switch:has(.dgui-switch:disabled){cursor:default;opacity:.65}

.dgui-settings-rail{display:none}
.dgui-settings-nav{position:sticky;top:24px}
.dgui-settings-nav h2{font-size:21px;line-height:1.25;font-weight:750;letter-spacing:-.02em;overflow-wrap:anywhere}
.dgui-settings-nav ul{list-style:none;padding:0;display:grid;gap:4px;margin-block-start:16px}
.dgui-category{display:grid;grid-template-columns:34px minmax(0,1fr);align-items:center;gap:12px;width:100%;min-height:61px;padding:10px 12px;text-align:start;border:0;border-radius:14px;background:none;color:var(--dgui-ink)}
.dgui-category:hover{background:var(--dgui-fill)}
.dgui-category[aria-current=true]{background:var(--dgui-fill);box-shadow:inset 0 0 0 1px var(--dgui-line)}
.dgui-category>svg{color:var(--dgui-icon-ink,var(--dgui-ink))}
.dgui-category>svg .dgui-icon-layer{color:var(--dgui-icon-layer,currentColor)}
.dgui-category>svg .dgui-icon-ink{color:var(--dgui-icon-ink,currentColor)}
.dgui-category>span{display:grid;gap:3px;min-width:0;overflow-wrap:anywhere}
.dgui-category-name{font-size:15px;font-weight:750;line-height:1.25}
.dgui-category-hint{font-size:12px;line-height:1.45;color:var(--dgui-muted);overflow-wrap:anywhere}
.dgui-category[data-category=guide]{--dgui-icon-ink:#5b4a8f;--dgui-icon-layer:#b9a9d9}
.dgui-category[data-category=style]{--dgui-icon-ink:#9d4765;--dgui-icon-layer:#d990a0}
.dgui-category[data-category=display]{--dgui-icon-ink:#315e99;--dgui-icon-layer:#81add9}
.dgui-category[data-category=examples]{--dgui-icon-ink:#306d6a;--dgui-icon-layer:#78b5ac}
.dgui-category[data-category=health]{--dgui-icon-ink:#8f5b2b;--dgui-icon-layer:#d4a45f}
body[data-ds-dark-theme] .dgui-category[data-category=guide],.dgui-root.dgui-settings[data-theme=dark] .dgui-category[data-category=guide]{--dgui-icon-ink:#dab3f4;--dgui-icon-layer:#8f6bab}
body[data-ds-dark-theme] .dgui-category[data-category=style],.dgui-root.dgui-settings[data-theme=dark] .dgui-category[data-category=style]{--dgui-icon-ink:#f8b3c3;--dgui-icon-layer:#ae687f}
body[data-ds-dark-theme] .dgui-category[data-category=display],.dgui-root.dgui-settings[data-theme=dark] .dgui-category[data-category=display]{--dgui-icon-ink:#adcbf7;--dgui-icon-layer:#587fab}
body[data-ds-dark-theme] .dgui-category[data-category=examples],.dgui-root.dgui-settings[data-theme=dark] .dgui-category[data-category=examples]{--dgui-icon-ink:#99e0d6;--dgui-icon-layer:#4f8a83}
body[data-ds-dark-theme] .dgui-category[data-category=health],.dgui-root.dgui-settings[data-theme=dark] .dgui-category[data-category=health]{--dgui-icon-ink:#f5ce8e;--dgui-icon-layer:#ae7d43}

.dgui-settings-footer{position:sticky;z-index:2;bottom:0;background:transparent;padding-block:0;margin-block-start:0;display:grid;gap:0;border-top:1px solid transparent}
.dgui-settings-footer[data-active=true]{background:var(--dgui-paper);padding-block:12px;margin-block-start:22px;border-top-color:var(--dgui-line)}
.dgui-settings-footer:not([data-active=true]) .dgui-save-state{min-height:0;height:0;overflow:hidden}
.dgui-settings-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;min-height:44px}
.dgui-settings-actions:empty{display:none;min-height:0}
.dgui-action{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:44px;padding:7px 18px;border:1px solid transparent;border-radius:999px;background:var(--dgui-fill);color:var(--dgui-ink);font-size:13px;font-weight:650;line-height:1.2;text-align:center;transition:background-color .15s,color .15s,border-color .15s}
.dgui-action:hover:not(:disabled){background:var(--dgui-hover)}
.dgui-action.is-primary{min-width:120px;background:var(--dgui-primary);color:var(--dgui-on-primary)}
.dgui-action.is-primary:hover:not(:disabled){background:color-mix(in srgb,var(--dgui-primary) 92%,var(--dgui-paper))}
.dgui-action.is-quiet{background:transparent;border-color:var(--dgui-line)}
.dgui-action.is-quiet:hover:not(:disabled){background:var(--dgui-fill)}
.dgui-action.is-danger{background:transparent;border-color:color-mix(in srgb,var(--dgui-danger) 42%,var(--dgui-line));color:var(--dgui-danger)}
.dgui-action.is-danger:hover:not(:disabled){background:color-mix(in srgb,var(--dgui-danger) 8%,var(--dgui-paper))}
.dgui-action[aria-busy=true]{cursor:progress}
.dgui-save-state{display:flex;align-items:center;gap:6px;min-height:20px;line-height:20px;font-size:12px;color:var(--dgui-muted);overflow-wrap:anywhere}
.dgui-save-state[data-state=saved]{color:var(--dgui-success)}
.dgui-save-state:is([data-state=failed],[data-state=conflict]){color:var(--dgui-danger)}
.dgui-save-state:focus-visible{outline-offset:2px}
.dgui-save-state svg{flex:none;width:14px;height:14px}
.dgui-save-detail{color:inherit;opacity:.85}
.dgui-save-spin{width:12px;height:12px;border:2px solid var(--dgui-line);border-top-color:currentColor;border-radius:50%;animation:dgui-settings-spin .65s linear infinite;flex:none}
.dgui-save-dot{width:7px;height:7px;border-radius:50%;background:currentColor;flex:none}
.dgui-reset-confirm{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:10px 12px;border:1px solid color-mix(in srgb,var(--dgui-danger) 34%,var(--dgui-line));border-radius:10px;background:color-mix(in srgb,var(--dgui-danger) 5%,var(--dgui-paper));font-size:13px;line-height:1.5}
.dgui-reset-confirm p{flex:1 1 210px;min-width:0;overflow-wrap:anywhere}
.dgui-reset-confirm .dgui-action{min-height:36px;padding:5px 12px}

.dgui-setting-group .dgui-embedded-section{display:grid;gap:10px;min-width:0;padding-block:16px;border-bottom:1px solid var(--dgui-line)}
.dgui-setting-group .dgui-embedded-section:first-of-type{border-top:1px solid var(--dgui-line)}
.dgui-setting-group .dgui-embedded-section h3{font-size:16px;font-weight:750;line-height:1.3;letter-spacing:-.01em}
.dgui-setting-group .dgui-embedded-section>p{color:var(--dgui-muted);font-size:13px;line-height:1.55;max-width:66ch;overflow-wrap:anywhere}
.dgui-setting-group .dgui-embedded-section .dgui-secondary{justify-self:start;min-height:40px;padding:7px 13px;border:1px solid var(--dgui-line);border-radius:999px;background:transparent;color:var(--dgui-ink);font-size:13px;font-weight:650}
.dgui-setting-group .dgui-embedded-section .dgui-secondary:hover:not(:disabled){background:var(--dgui-fill)}
.dgui-setting-group .dgui-embedded-section .dgui-root{margin-block:6px 0;max-width:100%}

@keyframes dgui-settings-enter{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:translateY(0)}}
@keyframes dgui-settings-spin{to{transform:rotate(1turn)}}

@container dgui-settings (min-width:820px){
 .dgui-settings-inner{--dgui-rail-width:clamp(240px,27cqi,340px);grid-template-columns:minmax(0,1fr) var(--dgui-rail-width)}
 .dgui-settings-inner:before{content:"";position:absolute;inset-block:0;inset-inline-end:var(--dgui-rail-width);border-inline-start:1px solid var(--dgui-line);pointer-events:none}
 .dgui-settings-head,.dgui-settings-fields{grid-column:1}
 .dgui-settings-rail{display:block;grid-column:2;grid-row:1/span 3;min-width:0;padding:clamp(27px,4.5cqi,60px) clamp(22px,2.6cqi,38px) 32px}
 .dgui-settings-nav{display:block}
 .dgui-settings-picker{display:none}
}
@container dgui-settings (width < 820px){
 .dgui-settings-head .dgui-settings-lede{max-width:55ch}
}
@container dgui-settings (width < 560px){
 .dgui-page-title{font-size:clamp(32px,7.4cqi,42px)}
 .dgui-setting-group>h2{font-size:20px}
}
@container dgui-settings (width < 430px){
 .dgui-settings-head{padding-block-end:6px}
 .dgui-settings-picker{margin-block-end:18px}
 .dgui-settings-picker select{width:100%}
 .dgui-setting-row{gap:10px}
 .dgui-setting-control{width:100%}
 .dgui-setting-control select{width:100%;max-width:none}
 .dgui-setting-row.is-switch .dgui-setting-control{width:auto;flex:none}
 .dgui-settings-actions .dgui-action{flex:1 1 auto}
 .dgui-settings-actions .dgui-action.is-primary{flex:1 1 100%}
 .dgui-reset-confirm .dgui-action{flex:1}
}
@media(prefers-contrast:more){
 .dgui-root.dgui-settings{--dgui-line:color-mix(in srgb,var(--dgui-ink) 48%,transparent);--dgui-muted:color-mix(in srgb,var(--dgui-ink) 78%,var(--dgui-paper))}
 .dgui-settings :focus-visible{outline-width:3px}
}
@media(prefers-reduced-motion:reduce){
 .dgui-settings *{transition:none!important;animation:none!important}
 .dgui-settings .dgui-switch::before{transition:none}
}
@media(forced-colors:active){
 .dgui-settings .dgui-switch{appearance:auto;-webkit-appearance:auto}
 .dgui-settings .dgui-switch::before{display:none}
 .dgui-category[aria-current=true]{outline:1px solid Highlight}
 .dgui-action{border:1px solid ButtonText}
}
`;

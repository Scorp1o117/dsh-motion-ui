// Layout-only CSS around Glisse's own material. Glisse injects its stylesheet
// when the module initializes (prepended to <head>), so these rules come later
// and never replace --lg-* tokens or Glisse's reduced-motion/transparency rules.
export const GLASS_CSS = `
.dgui-glass{position:relative;isolation:isolate;margin:8px 0;padding:4px;border-radius:26px;min-width:0}
.dgui-glass-backdrop{position:absolute;inset:0;z-index:-1;border-radius:26px;overflow:hidden;background:linear-gradient(135deg,color-mix(in srgb,var(--du-accent) 22%,transparent),color-mix(in srgb,var(--du-violet) 16%,transparent) 52%,color-mix(in srgb,var(--du-green) 18%,transparent));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--du-bg) 45%,transparent)}
.dgui-glass-surface{position:relative;display:flex;flex-direction:column;gap:14px;padding:20px 22px;min-width:0;border-radius:22px}
.dgui-glass-title{margin:0;font-size:17px;line-height:1.4;font-weight:650;color:var(--lg-foreground,var(--du-ink))}
.dgui-glass-copy{margin:0;font-size:13px;line-height:1.75;color:var(--lg-muted,var(--du-muted))}
.dgui-glass-controls{display:grid;gap:12px;min-width:0}
.dgui-glass-control{display:grid;grid-template-columns:minmax(110px,1fr) minmax(170px,1.5fr);align-items:center;gap:12px;min-width:0}
.dgui-glass-label{font-size:13px;line-height:1.6;color:var(--lg-foreground,var(--du-ink))}
.dgui-glass-toolbar{display:flex;justify-content:flex-end;align-items:center;flex-wrap:wrap;gap:8px;padding-top:2px}
@media(max-width:520px){.dgui-glass-control{grid-template-columns:1fr}.dgui-glass-surface{padding:16px}.dgui-glass-toolbar{justify-content:flex-start}}
@media(forced-colors:active){.dgui-glass-backdrop{display:none}.dgui-glass-surface{border:1px solid CanvasText}}
`;

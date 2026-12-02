# Liquid Glass component layer (Glisse)

The plugin bundles [Glisse](https://github.com/0kzh/glisse) `1.0.2` (MIT) into `client.js` as an **optional** Liquid Glass surface and control layer. Documents without a `glass` node are unchanged: existing cards, metrics, charts, themes and style rules keep working.

## Usage

Add one `glass` node to a `render_ui` native document:

```json
{
  "id": "glass_settings",
  "type": "glass",
  "title": "Appearance and feedback",
  "text": "Values stay in this interface's state.",
  "variant": "regular",
  "controls": [
    {"kind": "switch", "label": "Reduce motion", "bind": "state.reduced"},
    {"kind": "slider", "label": "Cue volume", "bind": "state.volume"},
    {"kind": "segmented", "label": "Appearance", "bind": "state.appearance"},
    {"kind": "tabs", "label": "Density", "bind": "state.density"},
    {"kind": "button", "text": "Continue", "variant": "filled", "action": "apply"},
    {"kind": "dialog", "text": "About", "title": "About this layer", "body": "..."}
  ]
}
```

- `switch` / `slider` / `segmented` / `tabs` must bind a declared `state.key` of type boolean, number, or string/number with 2..8 `options`. Controls inherit the state min/max/step and options; they never invent parameters.
- A `button` action must name a declared `agent.followup` action. Clicking requests a new turn; it does not execute host tools.
- `dialog` opens a Glisse Dialog. `title` is required and names it for assistive technology; `description` / `body` / `confirm` are optional.
- `variant` is `regular` (default, frosted) or `clear`; `tint` accepts a CSS colour or `var(--name)`.
- Complete example: [examples/glass-controls.json](../examples/glass-controls.json); catalogue: `ui_catalog({topic:"glass"})`.

## Build, styles and theme

- esbuild bundles `glisse` into the client at build time. There is no CDN, remote stylesheet or extra network dependency.
- Glisse inserts its stylesheet at the start of `<head>` on module initialization; the plugin stylesheet is appended afterwards, so existing plugin and Host rules win ties instead of being silently overridden.
- Glisse's `--lg-*` variables, `data-glisse-backdrop` refraction, `prefers-reduced-motion` and `prefers-reduced-transparency` behavior are preserved; this plugin does not override them.
- DSH's `data-ds-dark-theme` is mirrored to `data-theme="dark"` on the wrapper, so Glisse switches tokens without changing the global theme.
- Controls carry real `aria-label` and roles. Previews and not-ready states disable interaction, matching existing native controls.
- `lib/third-party/glisse-LICENSE.txt` and `glisse-NOTICE.md` preserve the MIT copyright and provenance.

## Verification

- `tests/glass.test.mjs`: document, bindings, actions, dialog, colour and field boundaries.
- `tests/verify-charts.mjs`: browser checks for the Glass surface, Switch/Slider/SegmentedControl/TabBar/Dialog, follow-up request, stylesheet order and dark-mode mirroring.

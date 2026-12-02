# Glisse (Liquid Glass components)

Source: https://github.com/0kzh/glisse, npm `glisse@1.0.2`.
License: MIT (see adjacent `glisse-LICENSE.txt`; upstream copyright and
permission notice are preserved verbatim).

Motion UI bundles the published client build into `client.js` at build time.
No CDN, runtime import or remote stylesheet is used. Only the components used
by the optional native `glass` node are imported: `Glass`, `Button`, `Switch`,
`Slider`, `SegmentedControl`, `TabBar`, `Toolbar` and `Dialog`. Glisse injects
its own stylesheet once, prepended to `<head>`, so Motion UI's stylesheet (and
the Host application's styles) come later and keep precedence. Its `--lg-*`
theme variables, `data-glisse-backdrop` refraction, reduced-motion and
reduced-transparency behavior are left untouched. Motion UI mirrors the Host
dark theme onto the wrapper with `data-theme` and supplies real aria labels.

The component layer is opt-in: documents without a `glass` node render exactly
as before. There is no replacement of existing cards, controls or visual styles.

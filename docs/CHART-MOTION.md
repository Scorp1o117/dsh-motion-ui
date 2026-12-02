# Chart and data motion presets (20)

`render_chart` exposes a stable catalogue of 20 reusable chart/data-motion presets. Every preset has a fixed id, preset-specific data validation, labelled defaults, a static fallback table, real hover / tooltip / crosshair / ranking interaction, and a `prefers-reduced-motion` final state.

## Usage

```js
render_chart({
  preset: "kpi-count-up",        // one of the 20 ids below
  title: "Monthly revenue",
  data: { label: "Monthly revenue", value: 128400, prefix: "$", decimals: 0, delta: 12.4 },
  height: 420,                   // 160..1000
  speed: 0.5                     // 0.25..2; 0.5 is the recommended comfortable acceptance rhythm, 1 is default
})
```

- Without `data`, the runtime uses labelled example values. Replace them with supplied or explicitly assumed data and never present them as measurements.
- Available fields belong to the preset: `ui_catalog({topic:"charts",scene:"<id>"})` returns fields, defaults and a complete example.
- `preset:"showcase"` renders all 20 at once for acceptance; it is not a twenty-first data preset.
- Every chart runs in the isolated iframe with an in-repo SVG/HTML runtime. There are no CDN assets, remote fonts or network requests.

## Catalogue

| # | id | name | category | data fields |
| --- | --- | --- | --- | --- |
| 01 | `kpi-count-up` | KPI 滚动计数 | 核心指标 | `label` `value` `prefix` `suffix` `decimals` `delta` `deltaLabel` `caption` |
| 02 | `split-flap` | 机械翻牌计分 | 核心指标 | `label` `value` `digits` `caption` |
| 03 | `kpi-sparkline` | 微缩趋势指标卡 | 核心指标 | `label` `value` `prefix` `suffix` `delta` `spark` `caption` |
| 04 | `arc-gauge` | 仪表盘指针扫掠 | 核心指标 | `label` `value` `min` `max` `unit` `caption` |
| 05 | `segmented-ratio` | 多段占比条 | 核心指标 | `label` `unit` `items` `caption` |
| 06 | `staggered-bars` | 交错生长柱状图 | 柱状对比 | `label` `unit` `items` `caption` |
| 07 | `threshold-bars` | 目标虚线达标变色 | 柱状对比 | `label` `unit` `target` `items` `caption` |
| 08 | `bar-race` | 动态排名竞赛条 | 柱状对比 | `label` `unit` `frames` `caption` |
| 09 | `yoy-ghost` | 同比虚线叠影对比 | 柱状对比 | `label` `unit` `current` `previous` `currentLabel` `previousLabel` `caption` |
| 10 | `stacked-bars` | 分组堆叠柱状图 | 柱状对比 | `label` `unit` `categories` `items` `caption` |
| 11 | `path-draw` | 单线描边渐现 | 折线趋势 | `label` `unit` `items` `area` `caption` |
| 12 | `spotlight-multi-line` | 焦点曲线突出 | 折线趋势 | `label` `unit` `x` `series` `caption` |
| 13 | `crosshair-tooltip` | 联动十字浮标 | 折线趋势 | `label` `unit` `x` `series` `caption` |
| 14 | `waterfall` | 瀑布增减拆解 | 折线趋势 | `label` `unit` `items` `totalLabel` `caption` |
| 15 | `live-pulse` | 实时心跳波形 | 折线趋势 | `label` `unit` `threshold` `points` `seed` `caption` |
| 16 | `donut-arc` | 环形图扇区展开 | 分布关系 | `label` `unit` `items` `centerLabel` `caption` |
| 17 | `heatmap` | 贡献度热力矩阵 | 分布关系 | `label` `weeks` `values` `caption` |
| 18 | `scatter-trend` | 散点与趋势回归线 | 分布关系 | `label` `xLabel` `yLabel` `points` `caption` |
| 19 | `conversion-funnel` | 转化漏斗逐层收口 | 分布关系 | `label` `unit` `items` `caption` |
| 20 | `radar-morph` | 多维能力雷达图 | 分布关系 | `label` `axes` `series` `baseline` `max` `caption` |

## Rhythm, motion and degradation

- Entrance motion is driven by `DSHUI.animate` and pauses offscreen, in a hidden page, or before interaction is enabled.
- `speed:0.5` halves playback speed and is the comfortable design/acceptance baseline; the runtime default remains `1`.
- `prefers-reduced-motion: reduce` paints the complete final state immediately (never a blank chart), including values and hover/keyboard reads.
- Resetting a canvas, replacing a document or `pagehide` cancels `requestAnimationFrame`, timers and listeners so frames cannot leak into another state.
- Crosshair supports arrow keys, heatmap/donut expose hover and focus details, and the live waveform has pause/resume.

## Demo and verification

- Unified demo: [examples/chart-showcase.json](../examples/chart-showcase.json)
- Catalogue/data validation: `tests/chart-motion.test.mjs`
- Real browser smoke: `node tests/verify-charts.mjs` (local Edge/Playwright; `DSH_PLAYWRIGHT=playwright-core` works)
- Accept at `speed:0.5` and check both normal and reduced-motion media.

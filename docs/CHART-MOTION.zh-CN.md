# 图表与数据动效（20 种）

`render_chart` 把 20 种可复用图表动效实现为一个稳定的 preset 目录。每项都有固定 id、按 preset 校验的数据、合理默认值、静态回退表、真实 hover / tooltip / crosshair / ranking 交互，并遵守 `prefers-reduced-motion`。

## 调用

```js
render_chart({
  preset: "kpi-count-up",        // 下面是 20 个 id 之一
  title: "本月营收",
  data: { label: "本月营收", value: 128400, prefix: "¥", decimals: 0, delta: 12.4 },
  height: 420,                   // 160..1000
  speed: 0.5                     // 0.25..2；0.5 是推荐的舒适验收节奏，默认 1
})
```

- 未提供 `data` 时使用带“示例”字样的默认数据；替换为真实/明确假设的数据，不要把它们说成实测结果。
- `data` 的可用字段由 preset 决定：`ui_catalog({topic:"charts",scene:"<id>"})` 返回该项字段、默认值和完整示例。
- `preset:"showcase"` 一次渲染全部 20 项，用于验收；它不是第 21 种数据 preset。
- 每项都在隔离 iframe 中运行，使用同体系 SVG/HTML 与本地 runtime，无 CDN、远程字体或网络请求。

## 完整目录

| # | id | 名称 | 分类 | 数据字段 |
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

## 节奏、动效与降级

- 所有入场动画通过 `DSHUI.animate` 驱动；离开视口、页面隐藏、交互未启用时会暂停。
- `speed:0.5` 把播放节奏放慢到一半，是设计和验收时的舒适基准；运行时默认仍为 `1`。
- `prefers-reduced-motion: reduce` 时直接绘制最终状态（不会出现空图），柱状/折线/环形等仍保留完整数值和悬停/键盘读取。
- 重置画布、切换文档或 `pagehide` 时会取消 `requestAnimationFrame`、定时器和事件监听，避免重复计时与状态串扰。
- 清单/字幕式交互：十字浮标支持左右方向键，热力图和扇区支持 hover/focus 明细，实时波形提供暂停/继续。

## 演示与验证

- 统一演示文档：[examples/chart-showcase.json](../examples/chart-showcase.json)
- 目录与数据校验测试：`tests/chart-motion.test.mjs`
- 真实浏览器 smoke：`node tests/verify-charts.mjs`（需要本机 Edge / Playwright；可用 `DSH_PLAYWRIGHT=playwright-core`）
- 建议验收节奏：`speed:0.5`，同时检查普通与 reduced-motion 两种媒体条件。

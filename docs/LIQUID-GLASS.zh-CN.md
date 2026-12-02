# Liquid Glass 组件层（Glisse）

插件把 [Glisse](https://github.com/0kzh/glisse) `1.0.2`（MIT）打包进 `client.js`，作为**可选**的 Liquid Glass 表面与常用控件层。没有 `glass` 节点的文档完全不受影响：现有卡片、指标、图表、主题与样式规则不变。

## 使用方式

在 `render_ui` 的原生文档里增加一个 `glass` 节点：

```json
{
  "id": "glass_settings",
  "type": "glass",
  "title": "外观与反馈",
  "text": "参数保存在当前界面状态中。",
  "variant": "regular",
  "controls": [
    {"kind": "switch", "label": "减少动态效果", "bind": "state.reduced"},
    {"kind": "slider", "label": "提示音量", "bind": "state.volume"},
    {"kind": "segmented", "label": "外观", "bind": "state.appearance"},
    {"kind": "tabs", "label": "界面密度", "bind": "state.density"},
    {"kind": "button", "text": "继续", "variant": "filled", "action": "apply"},
    {"kind": "dialog", "text": "查看说明", "title": "关于这一层", "body": "..."}
  ]
}
```

- `switch` / `slider` / `segmented` / `tabs` 必须绑定已声明的 `state.key`；类型分别为 boolean、number、带 2..8 个 `options` 的字符串/数字状态。控件自动继承 state 的 min/max/step 与 options，不另造参数。
- `button` 的 `action` 必须指向 `actions` 中的 `agent.followup`；点击只请求新一轮，不执行宿主工具。
- `dialog` 打开 Glisse Dialog；`title` 必填并作为可访问名称，`description` / `body` / `confirm` 可选。
- `variant` 取 `regular`（默认，磨砂）或 `clear`；`tint` 只接受 CSS 颜色或 `var(--name)`。
- 统一示例：[examples/glass-controls.json](../examples/glass-controls.json)；目录入口：`ui_catalog({topic:"glass"})`。

## 构建、样式与主题

- 构建期由 esbuild 把 `glisse` 打进客户端产物；无 CDN、无运行时远程样式、无额外网络依赖。
- Glisse 在模块初始化时把自己的样式插入 `<head>` 最前面；插件样式随后追加，因此插件与宿主既有规则仍可覆盖同名细节，不会被 Glisse 意外压住。
- Glisse 的 `--lg-*` 变量、`data-glisse-backdrop` 折射、`prefers-reduced-motion`、`prefers-reduced-transparency` 行为均保留，本插件不覆盖。
- DSH 的 `data-ds-dark-theme` 会同步为 wrapper 的 `data-theme="dark"`，让 Glisse 使用深色 token；不修改全局主题。
- 控件都带真实 `aria-label` / 角色；预览和未就绪状态会禁用交互，与现有原生控件一致。
- `lib/third-party/glisse-LICENSE.txt` 与 `glisse-NOTICE.md` 保留 MIT 版权与来源。

## 验证

- `tests/glass.test.mjs`：文档、绑定、actions、dialog、颜色与字段边界。
- `tests/verify-charts.mjs`：真实浏览器中检查 Glass 表面、Switch/Slider/SegmentedControl/TabBar/Dialog、后续请求、样式顺序与深色同步。

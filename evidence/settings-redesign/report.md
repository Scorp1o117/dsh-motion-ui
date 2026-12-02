# DSH Motion UI 设置页改版

## 结果

设置页从单列长表单改为“中央阅读区 + 右侧设置分类”的 MaiWork 式层级：大标题、按用户任务分组的设置行、双层双色分类图标、吸底保存区和窄屏原生分类选择器。没有加入页面级分段控件，因为当前插件只有设置一个平级视图；视觉风格内部的 6 个排版预览仍是局部标签，不是页面级 segmented control。

改版只调整呈现、分组与保存交互，设置键、默认值、存储 scope 与 `scope.mutate` 的 revision 语义保持不变，没有存储迁移。

## 改版前后对应关系

| 改版前 | 改版后 |
| --- | --- |
| `DSH Motion UI` 小标题 | 页眉 `DSH Motion UI` + 大标题“设置”+ 一段生效范围说明 |
| “设计模式”下拉与两段解释 | **引导方式** → “设计模式”行 + 分组说明 + profile/会话提示 |
| “视觉风格（仅限引导模式）”标题、6 个预览标签、6 张风格卡、多段解释 | **视觉风格** → 同一组预览标签与风格卡，说明合并为分组说明、自由模式提示和排版提示 |
| “正文定位 / 智能 UI 侧栏”说明 | **界面显示** 分组说明 |
| “显示界面详情”复选框 | **界面显示** → “显示界面详情”开关行 |
| “自动反馈界面生成问题”复选框 | **生成反馈** → 同设置开关行 |
| 场景案例库（标题、说明、浏览按钮） | **案例与预览** → 本地演示 → 场景案例库 |
| 动态交互案例（标题、说明、体验按钮） | **案例与预览** → 本地演示 → 动态交互案例 |
| 视频制作（标题、说明、检查按钮、报告） | **环境与诊断** → 视频制作 |
| 运行状态（标题、说明、检查按钮、报告） | **环境与诊断** → 运行状态 |
| 保存/冲突提示段落 | 吸底保存区固定状态位（有改动 / 保存中 / 已保存 / 失败 / 冲突） |

## 保留的设置项

| 键 | 默认值 | 存储 | 控件 | 说明 |
| --- | --- | --- | --- | --- |
| `designMode` | `guided` | 当前 profile 的 `motion-ui` 配置 | 原生 select | `guided` / `free`，两种模式运行权限相同 |
| `visualStyle` | `prismframe`（明亮扁平） | 同上 | 6 张单选风格卡 | 仅引导模式生效；自由模式下禁用但保留已选值 |
| `showDetails` | `false` | 同上 | 原生 checkbox + `role=switch` | 控制参数状态、原始说明、诊断与版本历史 |
| `autoRepair` | `true` | 同上 | 原生 checkbox + `role=switch` | 失败交付最多两次去重提醒 |

`defaultPreset` 与 `displayMode` 仍是 Host `Config` 中可读的兼容字段，未删除、未改名、未迁移；设置页不展示它们，与改版前一致。页面内不持久化的本地状态仍只在内存中：排版预览标签、场景选择、动态演示勾选/月数/人数、诊断报告。

## 保存与重置

- 改版前：每次修改立即 `mutate`，逐字段提示；失败时保留实际选择并提示冲突。
- 改版后：修改先进入本地草稿，底部出现“保存”；一次保存只提交实际变化的键，并带上当前 `revision`。
- 保存成功：写入后清空草稿，状态位显示“已保存”，焦点移到状态文本，不落回 `body`。
- 保存失败：状态位显示失败与宿主返回信息，草稿保留，保存按钮仍在原位。
- 冲突：宿主 revision 变化或写入未生效时显示“可能发生配置冲突”，草稿保留；再次保存会用最新 revision 提交同一草稿。
- “撤销修改”回到已保存值。
- “恢复默认”先展开确认区，明确说明“只有点击保存后才会写入”，再点“恢复默认值”；不会直接写存储。

## 响应式与主题

- 插件内容区 ≥ 820px：中央阅读列（最大 825px）+ 右侧 240–340px 分类目录，细分隔线，目录 sticky。
- < 820px：隐藏右栏，显示原生“设置分类”选择器；400–750px 内容区均无横向溢出。
- < 430px：非开关控件占满整行，保存按钮整行，撤销/恢复默认并排。
- 亮色/深色都使用 DSH 宿主别名与本地语义 token（paper/surface/ink/muted/line/fill/focus/primary/danger/success），控件 41px 最小高度、8px 圆角；没有毛玻璃、渐变或硬编码纯黑/纯白背景。
- `prefers-contrast: more` 加强分隔线和弱化文字；`forced-colors: active` 让开关回退为原生外观。
- `prefers-reduced-motion: reduce` 关闭分类淡入/上移、开关和按钮过渡，保存、焦点与选中状态照常工作。

## 无障碍

- 标题层级：页面 h1 → 设置分组 h2 → 内嵌演示/诊断 h3。
- 设置容器是带名称的 `fieldset`；每个分类内容是带 `aria-labelledby` 的 region。
- 下拉有明确名称，开关保留原生 checkbox 语义并声明 `role=switch`，开关整行可点。
- 分类按钮使用 `aria-current` 与 `aria-controls`；分类目录是 `aside` + `nav`。
- 保存状态使用 `role=status`，失败/冲突使用 `role=alert`，同时有图标与文字，不只靠颜色。
- 所有交互元素有可见 `:focus-visible` 焦点环；按钮最小 44px，分类行 61px；键盘可完成分类切换、修改、保存、撤销和恢复默认。

## 验证证据

- `npm test`：169 项通过（含新增 `tests/settings.test.mjs` 的设置清单、默认值、差异与分类测试）。
- `npm run build`、`npm run check` 通过。
- `tests/verify-style-settings.mjs`：结构、6 风格、6 预览、草稿保存、重载、冲突、失败、恢复默认、键盘、reduced motion、sticky、对比度、forced-colors、8 场景、动态演示、视频/运行诊断、1440 亮/暗、390 窄屏、750 内容区。
- `tests/verify-freeform.mjs`：模式设置改为草稿保存后仍验证拒绝写入与重试成功。
- `tests/verify-motion.mjs`：动态交互案例在设置外独立渲染仍通过。
- 真实 DSH Web 0.2.2-rc.5，隔离 `DSH_HOME` 与 `dsh-motion-ui@0.8.13` 打包产物：
  - 1440×900 亮色、宿主深色
  - 390×844 窄屏
  - 分类切换、修改、保存、焦点、重载回读、自由模式、恢复默认
  - 证据：`host-verification.json`、`host-light-1440.png`、`host-light-settings.png`、`host-style-settings.png`、`host-dark-1440.png`、`host-dark-settings.png`、`host-narrow-390.png`、`host-narrow-settings.png`
- 独立验证渲染（项目现有验证方式）：`verification.json`、`after-settings.png`、`after-style.png`、`after-display.png`、`after-examples.png`、`after-health.png`、`after-dark-settings.png`、`after-narrow-settings.png`。

## 未验证平台

- DSH Desktop 原生窗口（Electron）未做真实窗口交互；Web 与同一 React 客户端已验证。
- Firefox / Safari 未验证；当前项目验证浏览器为 Edge/Chromium。
- 真实 Windows 高对比度模式未手动检查，只做了 Playwright `forced-colors: active` 与 `prefers-contrast: more` 媒体模拟。
- NVDA / VoiceOver 等读屏软件未做真实朗读会话；已完成可访问名称、角色、焦点顺序和 live region 的结构与浏览器检查。

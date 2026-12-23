## 0.8.20 — 2026-12-23

### fix: repair second-round #21 regressions — PTC dispatch turn resolution and DSHUI.snapshot property API

Two 0.8.19 retest failures are fixed. First, real DSH 0.3.0-rc.4 persists `tool/ptc-dispatch` as a log-only event with only `type/seq/time/data` and no `turn` field (its `data` holds `rootCallId/parentCallId/subCallId/name/arguments/isError/content/meta`), while the outer `run_code` `tool/result` has no `meta`. The 0.8.19 PTC branch required `event.data.turn !== undefined`, so it never matched; PTC now resolves the turn from durable `tool/call` `callId <-> turn` mappings via `rootCallId`/`parentCallId`, with an enclosing `turn/start`..`turn/end` seq-interval fallback, keeping seq ordering, `documentId + documentRevision` dedupe, `turn/end` release and the ordinary `tool/result` path unchanged. Second, the sandbox API exposes `DSHUI.snapshot` as a read-only property getter, while some contract/example text used function-call notation and the placeholder snapshot was `disabled:true` before the first snapshot arrived; the contract/catalog/design wording and examples are now consistently aligned on the property getter, and canvas scripts are injected only after the first snapshot payload is installed so `DSHUI.snapshot` and the immediate `subscribe` callback hold real state. Not verified against a real DSH Desktop 0.3.0-rc.4 session end-to-end. 细节：

- PTC 归集（`src/history.js`）：`match` 记录 `tool/call` 的 `callId -> turn` 映射（有界 4096 条），`tool/ptc-dispatch` 依次通过 `parentCallId`、`rootCallId` 解析所属 turn；若映射缺失则回退到 `turn/start`..`turn/end` 的 `seq` 区间，不再读取 `event.data.turn`。失败事件（`data.isError === true` 或 `data.message.isError === true`）仍被过滤；普通 `tool/result` 的既有行为不变。
- 真实形状回归：新增 `tests/fixtures/dsh-0.3-ptc.mjs`，按真实 DSH 0.3 落盘形状生成事件（`tool/ptc-dispatch` 顶层仅 `type/seq/time/data`、`data` 无 `turn`，外层 `run_code` `tool/result` 无 `meta`）；`tests/history.test.mjs` 的 PTC 用例全部改用该夹具，删除了手写 `data.turn` 的假夹具，并补充 rootCallId/parentCallId 与 seq 区间兜底的用例。
- 标准模式沙箱（`lib/sandbox.js`）：`DSHUI.snapshot` 统一为只读属性 getter（`DSHUI.snapshot.state`，不是函数调用）；占位快照补 `visible:true`；用户脚本只在收到首个宿主 `snapshot` 消息、注入真实 `disabled:false` 状态之后才执行，避免首次 snapshot 到达前出现空状态卡死。
- 契约/示例同步：`lib/prompt-contract.js`、`lib/catalog.js`、`lib/canvas-design.js` 明确 `DSHUI.snapshot` 为只读对象属性（非函数），`DSHUI.subscribe(fn)` 立即传入当前快照对象；现有示例本就是属性读法，无需改写。
- 新增测试 `tests/snapshot-api.test.mjs`：断言契约/示例/实现三者一致（无 `DSHUI.snapshot()` 调用、所有内置 canvas 脚本按属性读取、沙箱模板含 `get snapshot()`），并用 `node:vm` 驱动真实 `sandboxDocument` 模板验证首次 snapshot 前不执行用户脚本、`DSHUI.snapshot` 为对象、`subscribe` 与 `setState` 在首次 snapshot 后可用。

### 验证

- `npm test` 189 项通过；`npm run check`、`npm run build` 通过（`client.js`、`lib/build-info.js`、`lib/export-runtime-bundle.js` 已重建，版本 0.8.20）。
- 仍未经真实 DSH Desktop 0.3.0-rc.4 会话端到端复测（本仓库无对应宿主）；PTC 路径按真实事件形状夹具与 DSH 0.3 契约回归，沙箱在本地 Chromium iframe 做过冒烟验证。

## 0.8.19 — 2026-12-23

### fix: collect PTC nested `tool/ptc-dispatch` UI metadata in the turn projection (Issue #21)

In DSH 0.3.0-rc.4 PTC mode, `render_canvas` runs nested inside `run_code`: the presentation payload (`meta.dshGenerativeUi` / `dshGenerativeUiPatch`) is persisted on the nested `tool/ptc-dispatch` event while the outer `tool/result` has no `meta`. `turnUiDefinition` only matched top-level `tool/result`, so the turn never produced a `dshGenerativeUi` record, the turn-tail never registered the document, and the `dsh-ui` UUID marker stayed a plain code block. 细节：

- `src/history.js` 的 `turnUiDefinition.match/update` 现在同时接受成功的 `tool/ptc-dispatch`（`data.isError !== true` 且 `data.message.isError !== true`），从同一处 `event.data.meta` 读取 `dshGenerativeUi` / `dshGenerativeUiPatch`，并沿用原有 isPatch、documentRevision 去重与 `turn/end` 后 `displayReady:true` 的语义；普通 `tool/result` 行为不变。
- 记录按 `seq` 排序合并，兼容 PTC dispatch 与外层 `tool/result` 乱序/重放；PTC 事件没有 `message.content` 时 fallback 取 `raw.document.fallback`。事件形状假设已写在源码注释里（`tool/ptc-dispatch`、`data.turn`、`data.meta`、`data.isError`）。
- 回归用例：`tests/history.test.mjs` 覆盖 PTC dispatch 收集与 `turn/end` 后 `displayReady=true`、普通 tool/result 不回归、乱序按 seq 排序、失败/消息错误过滤、重复事件与旧 revision 去重、PTC patch 场景。

### 验证

- `npm test` 186 项通过；`npm run check`、`npm run build` 通过。
- 未在真实 DSH 0.3.0-rc.4 会话中端到端验证（本仓库无 DSH 0.3.0-rc.4 宿主代码）。

## 0.8.18 — 2026-12-14

### fix: name both document root shapes in the schema prose and the runtime fault (Issue #19)

The document root shape cannot be a schema keyword on this parameter channel, so the schema states the invariant in prose and `validateDocument()` rejects a call with neither root before the version check, naming both shapes and echoing the received keys. 细节：

- 参数通道结论：Host 用 `@deepseek-ai/dsh-tools` 的 `parameterSchemaSpecToJsonSchema()` 编译 `lib/tool-schema.js` 这份 DSL，根节点被固定重建为 `{type,properties,required}`。顶层 `anyOf` 没有承载位置；写进 `document` 节点会被 `JsonSchemaError: parameters.document.anyOf is not supported by the value schema DSL` 直接拒绝，等于工具注册失败。
- 为什么不用 `oneOf` 做等价表达：`oneOf` 能编译（实测只 +129 字节），但它把**所有**参数错误压成同一句 `"document" must match exactly one oneOf branch (matched 0)`——实测缺根、混合根、组件 `type` 非法全变成这一句，`validateDocument()` 那套逐字段诊断在工具调用路径上再也走不到；无条件 `required:['nodes']` 又会让 extended `{title,items}` 永久非法。所以根形态规则留在运行时（`lib/protocol.js`），schema 只加一句散文。
- 报错分流：两种根形态都缺时新文案 `document has no root shape: send exactly one, native v1 {version:1,title,fallback,nodes:[...]} or extended {title,items:[...]}. Received document keys: …`，保留「每次都要发完整 document / 不要只发 state、data、derived」的提示与 `; declared state keys: …` 尾巴；`nodes` 键存在但类型错（`null`/字符串）仍是原来的 `document.nodes must be an array (received …)`。issue 里的 `{version,title,fallback,presentation}` 现在在 `version` 检查之前就被点名。
- `version`/`fallback` 不加 `required:true`：运行时只对原生形态要求它们，extended `{title,items}` 由 `visualDocument()` 补 `version:1` 与 fallback，加了会把合法 extended 文档判死；`title` 保持 `required:true` 不动（两种形态都带标题，extended 的兜底标题只是占位）。
- 回归用例：新增 `tests/tool-schema.test.mjs`（schema 仍是闭合浅对象、两个根形态写进 description、参数通道根键只有 `type/properties/required`、`anyOf` 被拒、`oneOf` 诊断退化、运行时两形态合法而混合根/缺根被拒）；`tests/protocol.test.mjs` 的 #15 那组按新文案改写并补 `{}`；`tests/travel-budget.test.mjs` 同步。

### 验证

- `npm test` 183 项通过；`npm run check`、`npm run build` 通过。

## 0.8.17 — 2026-12-13

### 常驻契约字段表回到同源（Issue #17 / T1）

- `NATIVE_CONTRACT` 末尾改成注入 `componentGuide()`（与 `ui_catalog` 的 native 通道同一来源），字段表由 `lib/components.js` 的 `COMPONENTS` 生成；`callout`、`details`、`badge`、`progress`、`divider`、`visual` 六个组件的字段盲区一次性消失，以后新增组件自动覆盖。
- 删掉契约里手写的逐组件字段清单（`metric:{label,value,…}`、`table:{…}` 这类），只保留类型/取值/行为约束的散文（decimals 0..6、steps 1..12 直接项、row.columns 1..4 等），字段名唯一来源是生成表。
- 体积：free 提示词 10163 → 11513 字符（+1350，其中生成表 1146）。`tests/freeform.test.mjs` 预算从 10500 调到 11800，断言的失败信息里带实际长度与上调原因；guided 提示词最大 15513 字符，仍在既有的 16000 断言内。
- 回归用例：`tests/component-contract.test.mjs` 断言常驻契约整体包含 `componentGuide()`、逐个组件（含原先缺失的六个）字段表与生成结果一致；另有一道 lint 式断言——契约里任何「组件名 {字段列表}」都必须是生成结果，防止再写回手抄副本。

### 坏 fence 的用户文案不再直出内部诊断（Issue #17 / T2）

- 围栏校验失败时用户侧只显示 `界面未生成，请检查交付内容。`，与 render 工具失败路径（`界面未生成，请检查工具参数。`）口径一致；不再出现 `Invalid JSON`、`Unexpected token` 和被截断的输入片段。
- 原始 diagnostic 仍在 `candidate.error` 上，继续经 motion-repair / fence-feedback 提供模型，不丢失。展示文案统一走新增的 `lib/fence-display.js`。
- 回归用例：`tests/fence-presentation.test.mjs` 用真实坏 JSON 断言模型侧仍有解析器消息、用户侧那句不含任何解析器措辞；并断言 `src/fence-view.js` 不再出现 `界面未完成：` 拼接。

### marker 未命中给用户一行提示（Issue #17 / T3）

- `candidates()` 不再对 UUID marker 静默 `continue`：同轮引用的 id 在本次会话已保存文档里查不到时，补一行 `引用的界面未找到，正在修复。`；同轮多个未命中只提示一次，命中（含同轮既有命中又有未命中）不提示。服务端 #10 的 `has()` 记账与催修逻辑不动。
- fence 渲染另订阅界面注册表，文档一落库提示即消失，避免真 marker 短暂误判成未命中。
- 回归用例：`tests/fence-presentation.test.mjs` 覆盖「命中不提示」「未命中提示一次」「多个未命中仍只有一条」。

### 验证

- `npm test` 179 项通过；`npm run check`、`npm run build` 通过。

## 0.8.16 — 2026-12-07

### fix: render_ui 缺字段报错回显实际传入的顶层键（Issue #15）

- `document.nodes` 缺失/类型错误时改报具体形态并回显**模型原始入参**的顶层键：`document.nodes is missing. Received document keys: version, title, fallback, presentation.`、`document.nodes must be an array (received string). Received document keys: …`。取的是入参 `input`，不是补齐 `state/data/derived/actions` 之后的 `doc`，所以不会列出模型没传的键。
- 同一条报错里点明纪律：每次调用都要发完整 document，只发改动字段会掉 nodes；保留 `nodes:[{id:"heading",…}]` 示例与「不要只发 state/data/derived」提示。
- 没传 state 时不再拼空的 `Declared state keys: ` 尾巴；传了才追加 `; declared state keys: …`。
- `document.version` 缺失时同样带 `Received document keys: …`；`NATIVE_CONTRACT` 补一句「Always send the COMPLETE document in one call …」，指引改动已有文档走 `patch_ui`/`update_ui`。
- 回归用例：`tests/protocol.test.mjs` 新增一组，覆盖缺 nodes（无空尾巴）、带 state、`nodes:"oops"` 类型错误、缺 version 与完整文档照常通过。

### 验证

- `npm test` 175 项通过；`npm run check`、`npm run build` 通过。

## 0.8.15 — 2026-12-07

### 校验报错指向真正的出错点（Issue #13 / #12）

- 嵌套规则先于逐类型取值校验：`row` / `column` / `card` / `details` 之外的组件再带 `children` 时，直接报「不接受 children，只有 row/column/card/details 可以嵌套子节点」，并说明该改写成什么；不再退化成 `invalid value at text`（#13）。
- 所有取值诊断都带节点路径：缺值报 `node.c1.text is missing; supply a string, boolean or finite number`，取值不合法报 `node.c1.value ...`，不再只有字段名（#13）。
- 字段名先 trim 再匹配：`'size '`、`' color'` 这类带前后空格的键按合法字段处理，并照常走该字段自己的取值检查；真的不认识时把原样拼写用引号显示（`"blocks "`），不再让不可见空格把人引到别的字段（#12）。
- 工具参数同一套口径：`assertArguments` 先 trim 再匹配，未知参数报错里带可见空白提示，双拼写冲突报错而不是静默挑一个。
- 回归用例：`tests/protocol.test.mjs`、`tests/tool-arguments.test.mjs` 各新增一组，覆盖嵌套拦截、节点路径、trim 修复、可见空白与真 typo。

### 验证

- `npm test` 174 项通过；`npm run check`、`npm run build` 通过。

## 0.8.14 已包含 — 设置页改版（原「未发布」标记，实际随 v0.8.14 发出）

### 设置页

- 参考 Soul MD 0.14.0 的设置页层级：大标题、按用户任务分组的设置行、右侧“设置分类”双层双色图标目录、吸底保存区与窄屏原生分类选择器。
- 保留 `designMode` / `visualStyle` / `showDetails` / `autoRepair` 四个设置键与默认值；`defaultPreset` / `displayMode` 继续作为兼容字段保留，不做迁移。
- 修改改为本地草稿 + 显式保存；冲突与失败保留草稿；新增撤销修改和两步恢复默认；保存后焦点留在状态行。
- 820px 以下隐藏右栏改用原生选择器，430px 以下控件整行；支持 reduced motion、`prefers-contrast`、forced-colors 与宿主深色。
- 新增 `src/settings-model.js`、`src/settings-icons.js`、`src/settings-styles.js` 和 `tests/settings.test.mjs`；更新设置页与 freeform 验证。

### 验证

- `npm test` 169 项通过；`npm run build`、`npm run check` 通过。
- `tests/verify-style-settings.mjs`、`tests/verify-freeform.mjs`、`tests/verify-motion.mjs` 通过。
- 隔离 DSH Web 0.2.2-rc.5 实测 1440×900 亮/暗、390×844、分类切换、保存、重载回读与恢复默认；证据见 `evidence/settings-redesign/`。

## 0.8.14 — 2026-12-05

### 自造 documentId 的围栏触发自动催修（Issue #10）

- turn-stopping 的 marker 分支不再无条件 `continue`：marker 只有在存储里确实存在该文档时才算有效交付；自造的 id 记为失败围栏，沿用每轮最多两次的催修额度，提示模型调用渲染工具并原样复制返回的 documentId。此前这类围栏被静默放行，客户端按 id 取文档得到 404 后退回成代码块。
- `lib/store.js` 新增同步 `UiStore.has(id)`；`index.js` 把 store 传给 `registerFenceFeedback`；未传 store 时行为与之前一致。
- `lib/delivery.js` 的 `resolveSourceFence()` 保持不改：客户端用它跳过 marker 交给 PresentationView，浏览器端没有存储访问能力。
- 回归测试：编造 id → 记为失败并催修；引用真实已保存文档 → 仍算有效交付。

### 验证

- `npm test` 171 项通过；`npm run build`、`npm run check` 通过。
- `npm run verify:release`：单元、构建、语法与其余浏览器回归步骤通过；`mechanism` 与 `card-layout` 两步在发布机环境不稳定，未完整跑通。

## 0.8.13 — 2026-12-02

### dsh-ui 围栏交付加固（Issue #7）

- `DELIVERY_CONTRACT` 明确：`dsh-ui` / `motion-ui` 围栏正文只能是工具返回的 bare `documentId` 或完整合法 JSON document；禁止占位符、计划、说明文字和半截 JSON；本轮没有成功 render 时完全不输出围栏。
- 客户端 settled 分支对未闭合的 `dsh-ui` / `motion-ui` / svg 围栏统一跳过解析，与 svg 分支行为一致，不再产生不可操作的 `Invalid JSON` 红条。
- 新增 `resolveSettledFence` 纯函数与回归测试，覆盖占位符、说明文字、未闭合围栏和完整合法围栏。

### 统一未知参数策略（Issue #8）

- 五个 render 工具共用 `assertArguments`：全部拒绝未知/错位参数，并为 `fallback`、`nodes`、`blocks`、`document`、`items`、`values` 等易混键给出归属提示。
- `NATIVE_CONTRACT` 补充“参数键不跨工具复用”和 `fallback` 的三处归属；`render_text` 的 `fallback` 错误直接指向 `render_ui.document` 与 `render_canvas` 顶层。
- 回归测试覆盖 `render_text` / `render_ui` / `render_canvas` / `render_scene` / `render_mechanism` 的拒绝提示、真正未知键以及合法调用不受影响。

### Liquid Glass（Glisse 1.0.2，MIT）

- 构建期把 Glisse 打入 `client.js`，不引入 CDN 或运行时远程依赖；保留 MIT LICENSE 与 NOTICE。
- 新增可选原生 `glass` 节点：Glass 表面与 Button / Switch / Slider / SegmentedControl / TabBar / Toolbar / Dialog 组合，绑定已声明 state/actions，不替换现有组件与主题。
- 保留 Glisse `--lg-*` 变量、`data-glisse-backdrop`、reduced-motion / transparency 行为；wrapper 同步 DSH 深色主题并提供真实 aria 标签。
- 新增 `ui_catalog` topic `glass`、`examples/glass-controls.json`、校验与浏览器回归。

### 20 种图表/数据动效

- 新增 `render_chart` 与 20 个稳定 preset：KPI 滚动计数、机械翻牌、迷你趋势、仪表指针、占比条、交错柱、目标线、排名竞赛、同比叠影、堆叠柱、折线描绘、焦点曲线、十字浮标、瀑布、实时波形、环形扇区、热力矩阵、散点回归、转化漏斗、能力雷达。
- 每项都有按 preset 校验的数据、示例默认值、静态回退表、真实交互、reduced-motion 终态与完整清理；`preset:"showcase"` 可一次验收全部 20 项。
- 新增本地 chart runtime（隔离 iframe，无 CDN）、`ui_catalog` topic `charts`、`examples/chart-showcase.json`、单元测试与真实浏览器 smoke。
- 主人反馈以 `speed:0.5` 作为舒适调参与验收节奏；默认仍为 `1`，未强制改变运行时默认速度。

### 验证

- `npm test`、`npm run build`、`npm run check` 通过。
- 新增 `tests/verify-charts.mjs` 真实渲染检查 20 项动效、十字浮标、实时波形暂停、排名竞赛、热力矩阵、showcase、Glass 控件与 reduced motion。
- 既有 motion / visual / release 验证按环境执行；记录见 `VERIFICATION.md`。

## 0.8.9 — 2026-10-31

### DSH 兼容性

- 支持 DSH Web / Desktop 0.2.1-rc.4 和 0.2.1-rc.5，保留此前声明的宿主版本。
- 将开发 SDK 更新到 rc.5 并重新构建客户端；本插件未使用宿主本次调整的推理内容展示接口。
- 149 项单元与集成测试及 29 项发布验证通过；rc.4、rc.5 隔离 Web 宿主的安装和插件页面检查通过。本次未实测原生 Desktop。

## 0.8.7 — 2026-10-18

### 补齐原生组件的皮肤兼容

- 修复步骤卡片和提示块遗漏圆角防护的问题（Issue #4）：明亮扁平的步骤卡片恢复 18px，提示块保留左侧直角、右侧圆角。
- 扩展防护至步骤编号、按钮、徽标、标签、进度、分段选择、步进控件、操作菜单与开关滑块等原生元素，避免相同皮肤补丁继续清除局部形状。
- 为文本／代码复制块的独立样式记录原始圆角，保留各风格和自由模式下的桌面／窄屏设计。
- 保留非对称圆角、有意使用的直角、设置预览及模型画布内部样式。

### 验证

- 扩展原有 2,304 个组合检查，逐个核对步骤、提示块及更多原生元素的四角几何，并检查开关伪元素。
- 执行完整回归及正式包安装验证。

## 0.8.6 — 2026-10-18

### 内部组件与皮肤兼容

- 修复皮肤补丁对聊天区域使用 border-radius: 0 !important 时，原生卡片、指标、控件、图表、表格外框与画布边框变成直角的问题（Issue #3）。
- 为内部组件增加独立的样式边界，保留各风格原有的圆角、非对称形状、响应式排版和有意使用的直角。
- 防止外部圆角变量重置影响组件；自由模式、设置预览及模型生成的 HTML/SVG 内容保持原有设计。
- 保留已修复的阅读／极简无外壳排版，以及视频定位、播放器状态和交互参数。

### 验证

- 根据报告者提供的 skin-center patches 原始覆盖规则复现并验证修复。
- 2,304 个内部组件组合检查，覆盖六种风格、八种排版、三种宽度、明暗主题与两种加载顺序。
- 执行完整回归及正式包安装验证。

## 0.8.5 — 2026-10-18

### 文档外壳与皮肤兼容

- 加固原生文档外壳的圆角边界，避免通用宿主或皮肤的 section 圆角重置将文档变成直角（Issue #3）。
- 沿用各视觉风格的外壳尺寸，明亮扁平、柔和笔记、技术图解等保留不同圆角；阅读／极简保持无外壳，设置预览保持原有样式。
- 标记插入位置只负责承载界面，清除其额外边框、背景、阴影和内边距，避免皮肤把它再次装饰成卡片。
- 不重写模型生成的 HTML/SVG 或画布内部样式，保留独立文档、交互状态与内容布局。

### 验证

- 新增 576 个风格、排版、主题、宽度与样式加载顺序组合检查，覆盖皮肤先加载／后加载和设备缩放 1.5。
- 验证通用重置规则下的直角复现、各风格外壳恢复、内部卡片、画布内容、自由模式与预览样式。
- 保留 0.8.4 的阅读阴影与跨轮视频修复，并执行完整回归及正式包安装验证。


## 0.8.4 — 2026-10-17

### 阅读排版与视觉风格

- 修复阅读、极简排版被后续风格规则重新加上根节点阴影的问题，解决明亮扁平和柔光渐彩中文字周围露出偏移底块的现象（Issue #2）。
- 调整样式覆盖顺序，保持这两种排版的根节点透明、无边框和无额外内边距；深色主题及深色预览遵循相同规则。
- 保留内部卡片和其他排版应有的阴影、配色与组件样式。

### 视频位置、成片与页面响应

- 历史视频固定在所属回复内，新一轮回复开始后不会继续堆在聊天列表末尾。
- 修复多轮视频的定位监听器互相触发、持续搬动播放器并可能卡住页面的问题；正常重排保留播放器实例及播放位置。
- 拼接成片生成成功后，用成片替代其使用的分镜播放器；独立视频继续保留，源文档和工程文件不删除。

### 验证

- 149 项单元/集成测试，以及构建、浏览器和播放器回归。
- 新增 432 个风格、排版、主题和宽度组合检查，覆盖阅读外壳、深色预览、内部卡片及正常排版的阴影保留。
- 覆盖跨轮视频定位、折叠历史、播放与拖动定位、切换页面，以及多播放器定位循环的复现与防回归。


## 0.8.3 — 2026-10-17

### 动画预览控件

- 修正时间轴舞台外的按钮、时间和章节文字在主题切换后对比度不足的问题。仅处理可可靠判断背景色的低对比度控件，保留舞台画面及已有可读样式。
- 修正画布高度未计入页面内边距导致的内部滚动，正式画布与生成中的静态预览均使用完整内容高度。

### 阴影卡片与布局诊断

- 普通 HTML 文字卡片可随换行自动撑高，并补足底部圆角空间；阴影保留，内容缩短后可恢复到原最小高度。
- 正式画布、静态预览和独立 HTML 导出共用排版修正。刻意滚动、文字截断、绝对定位、受保护布局及动画舞台不参与自动重排。
- 新增卡片文字越界诊断，可定位 SVG / tspan 与定位布局中的问题文字，提示模型调整背景尺寸、内边距或排版。
- 补充设计指导：保留阴影解决布局问题，避免通过裁切、缩小文字或删除阴影掩盖溢出。

### 验证与范围

148 项单元/集成测试、26 组构建与浏览器回归、18 项播放器检查通过。覆盖阴影保留、响应式换行、圆角边界、内容收缩、SVG 诊断，以及主题切换与播放器操作。

针对 Issue #2 的同类故障增加了复现和防护；报告未提供原始文档，因此仍需原作者确认原案例，暂不将该 Issue 标记为已解决。

## 0.8.2 — 2026-10-17

本版为兼容性更新，支持 DSH Web / Desktop 0.2.1-rc.2，保留 0.2.0-rc.2 与 0.2.1-rc.1 支持。

- 更新 DSH 开发 SDK 与锁文件，兼容声明及依赖范围明确包含 0.2.1-rc.2。
- 保留现有工具、风格、文档与交互状态，使用方式不变。
- 延续 0.8.1 的视频定位、重复界面及源画布排版修复；rc.2 Desktop 继续使用经过验证的原生媒体播放处理。

验证覆盖 148 项单元/集成测试、24 组构建与浏览器回归、18 项播放器检查；在 rc.2 Web 和原生 Desktop 中检查设置恢复与历史视频，Desktop 通过真实鼠标拖动、解码帧时间、画面像素变化及导航资源释放确认定位有效。

## 0.8.1 — 2026-10-17

修复视频交付时的重复界面、源画布排版，以及 Desktop 原生播放器无法拖动定位的问题。

### Desktop 进度条定位

- 修复 Desktop 的 `dsh-app://` 媒体通道将 MP4 可定位范围识别为 0 秒，导致拖动后回到开头的问题。
- Desktop 通过原有认证路由载入本地成片，再使用有完整长度的 Blob 播放；载入完成前显示状态并禁用定位，失败可重试。离开会话时取消未完成读取、停止播放并释放 Blob。
- 拖动时预览目标时间，松手后定位一次，保留原来的播放或暂停状态，避免连续定位请求和时间更新争抢滑块。Web 继续使用原有 HTTP 媒体播放。

### 避免重复的视频界面

- 成功导出后，聊天正文只显示播放器，收起相同文档、节点和版本的源画布；源画布仍可从“智能 UI”侧栏访问。
- 其他界面、不同影片和后续编辑的新版本继续保留；导出失败不收起源画布。

### 源画布排版

- 兼容 HTML 标签之间、CSS 规则边界被写成字面量 `\n` / `\r` 的排版分隔符，修复可见转义字符、样式失效和画面溢出。
- 保留代码示例、属性值、CSS 字符串及注释和 JavaScript 源码，不重写已保存文档。

### 验证

148 项单元/集成测试、24 组构建与浏览器回归，以及 18 项播放器检查。Desktop 原生通道额外验证了真实鼠标拖动、解码帧时间、画面像素变化、播放状态和离开页面后的资源释放，未仅以进度数字变化判定成功。


## 0.8.0 — 2026-10-17

Motion UI 新增从可定位动画到视频成片的制作流程，保留原有日常排版、可视化、交互组件、状态保存与风格设置。

### 动效时间轴与设计指导

- 新增 `DSHUI.timeline`：播放、暂停、定位、重播、章节和绝对时间绘制，支持分步解释与可重复的视频采集；现有动画接口继续可用。
- 新增时间轴、分步讲解、路径传播和文字动效四个原创案例，适用于各视觉风格。
- 完整内置 OpenDesign `motion-design` 技能，保留原文、固定来源、校验值与 Apache-2.0 许可，通过独立 DSH 适配说明按需读取。宣传片指导区分口播讲解、产品片与音乐视觉蒙太奇，不增加日常常驻提示词。

### 视频预览、导出与素材处理

- `preview_video`：从时间轴生成关键帧和联系表，先检查画面再编码；有效画面保留，脚本与资源问题返回时间点、元素位置或源码行列。
- `render_video`：交付真实 MP4、可编辑 HTML、文档/参数快照和工程 ZIP，支持本地音轨、字幕、嵌套舞台与透明起始帧。
- `inspect_video` / `process_video`：检查本地素材、按时间抽帧、截取拼接、画面适配，以及字幕和配乐合成，保留原文件。
- 逐帧直接送入编码器，减少中间 PNG；修复冷启动首帧、舞台重排、末尾取帧与色彩范围问题。成片检查实际元数据、音轨和完整解码，失败保留源码及诊断。

### 配音、字幕与音轨

- `synthesize_voice` 通过用户配置的 MiniMax 认证生成真实配音和句级/词级时间戳。
- 支持配音、音乐、音效多轨混音、偏移与淡入淡出；拒绝截断或循环旁白。
- 独立源码同步播放、暂停和定位音轨与字幕，字幕空档不保留上一句；修复数字发音片段导致的重复字幕。

### 聊天视频播放器

- 固定控制条提供播放/暂停、进度、时间、音量/静音、倍速、全屏与下载。
- 兼容历史视频结果，后续正文更新保持播放位置；切换会话、离开页面或隐藏标签页时停止声音，多视频互斥播放。
- 避免视频被折叠的工具分析区域隐藏，同一画布的重复导出只展示最新成片。

### 易用性与兼容性

- 插件设置增加视频环境检查；缺少浏览器或编码器时给出明确提示，不自动下载大型运行时。
- 改善节点编辑的多余空父级字段、单项传输包装、可选 JSON 空字符串与媒体回执兼容性，未知字段直接指出名称。
- 兼容 DeepSeek Harness Web / Desktop `0.2.1-rc.1`，保留 `0.2.0-rc.2` 兼容范围。

视频功能需要本机 Chrome/Edge 或 Playwright Chromium、FFmpeg、FFprobe；MiniMax 配音会调用相应 API。视频需显式请求，普通对话 UI 不自动转为视频。设计效果与制作成功率仍取决于模型及实际素材，预览和技术检查不等同于美术质量验收。

## 0.7.1 — 2026-10-14

Motion UI 现在可以用更短的调用交付完整界面，并更准确地定位和修改已有内容。这次更新保持现有文档协议与参数保存兼容。

### 常见需求直接交付

新增 `render_scene`，支持步骤流程、方案对比、比例分配和旅行预算。模型提供任务数据，插件生成完整节点、控件和公式，复用所选风格、只读流式预览与参数保存；其他需求继续使用原生组件或自由 HTML/SVG。

### 减少接口摩擦

兼容代码块冗余的复制标记、字面数字公式，以及与 state 一致的控件范围。缺少图表数据、嵌套公式错误会指向具体字段；不补猜金额，不改写源码或任意数据，冲突值仍会拒绝。

### 检查与修改更准确

视觉观察新增透明背景对比度、文字裁切和明显尾部空白，并返回局部定位；未覆盖和截断内容明确标记。`inspect_ui` 支持按文字、标签和组件类型查找节点，提供位置与可编辑字段，方便修改原界面并保留当前参数。

### 提示词与回归整理

收拢重复指导，完整手册按需读取；引导模式保留设计、风格和短案例，自由模式不注入风格案例。增加纯文字、主动 UI、多块 UI和保参修改的固定模型回归，不新增模型思考或输出限制。

验证：129 项单元/集成测试及24组回归通过。MiniMax M3.1 Flash 最终轮4个固定场景全部完成，无工具错误；这是单轮样本，不代表所有模型均能首次成功。视觉观察属于启发式检查，不代替完整设计或无障碍验收。

## 0.7.0 — 2026-10-13

这次更新让 Motion UI 从统一配色的组件集合，进一步扩展为有不同排版语言、真实交互反馈和机制图解能力的对话界面插件。日常说明仍可轻量交付；内部结构、工作原理和机械运动可以直接生成可调整的图解。

### 六种风格拥有各自的排版语言

- 重做清爽阅读、柔和彩色、技术图解、活力展示、明亮扁平的构图、文字层级、分组、表面和控件外观，新增柔光渐彩。默认继续使用明亮扁平，已有风格配置保持兼容。
- 风格同时覆盖原生文字、卡片、指标、表单、流程、表格、复制块和相关画布示例。
- 设置中提供文字说明、双列对比、分隔列表、数据摘要、控件表单、流程图解六类预览，方便比较。预览采用实际组件样式，保持只读。
- 视觉风格仅作用于引导模式；自由模式继续由模型自主设计。

### 全局交互与动效

- 分段选择支持方向键、Home/End；滑块按实际数值填充，并改善步进、开关、复制与按钮反馈。
- 动效覆盖各风格和自由模式的相关原生控件，反馈节奏适配风格。精确读数即时更新，图形与装饰可以平滑过渡。
- 增加按需动态案例和设置页本地交互演示。尊重减少动态效果、只读状态与实际操作结果，不模拟下载进度或工具成功。
- 切换风格保留参数和输入焦点；原生标题与文档标题相同时避免重复展示。

### 结构拆解、工作原理与机械动画

- 新增 `render_mechanism` 快捷工具：以少量参数直接交付分层装配、齿轮传动或曲柄连杆，插件生成图形、控件与共享状态绑定，减少模型复制长源码带来的失败。
- 支持部件/分组选择、拆解进度、隐藏外壳，以及转速、齿数、曲柄半径、手动角度、播放和暂停。
- 齿轮转速与中心距、连杆位置与行程由同源运动学计算，图形和实时读数保持一致。
- 自定义画布可显式启用 `libraries:["mechanism"]`，组合 box、cylinder、gear、rod、spring，并使用局部姿态更新与运动计算函数。
- 提供精简模型指引和按需目录；静态轮廓可先预览，整轮回复完成、参数恢复后启用交互。支持状态保存、减少动态效果、离屏挂起和独立 HTML 导出。

### 计算与易用性修复

- 支持 `ceil` / `floor`，改善奇数人数订房等常见计算；图表和表格支持行内响应式公式单元格。
- 二维表格行可按明确列定义无损适配，改善复杂表达式的重复预算计算与错误定位。
- 明确提示缺失版本、节点和控件等问题，保留普通文字回退及原有源码大小、权限和隔离边界。

### 验证与适用范围

- 117 项单元/集成测试、23 组构建及浏览器回归；覆盖 PC 深浅主题、窄宽度、键盘、状态恢复、只读渐进预览、隔离与离线导出。
- MiniMax M3.1 Flash Preview 在测试工作区完成自然齿轮提问和曲柄连杆两组实测，均零工具报错；单组小样本不代表所有模型的成功率。
- 机制库使用 Anatomy 的 MIT 投影与轮廓数学，保留固定版本、来源和许可证；场景、状态桥接、渲染与交互为 Motion UI 的集成实现。相关交互参考同样保留 MIT 声明。
- 机制图解提供教学几何与运动学；简化齿形、按层/深度排序和隐藏外壳不构成制造精度、碰撞/受力验证或任意实体剖切。动画瞬时相位可在刷新后重置，声明的用户参数仍保存。

安装/更新：DSH 首页 → 插件，添加 `dsh-motion-ui`。现有安装请卸载后重新安装新版；DSH 当前插件安装流程尚不提供自动更新。


## 0.6.0 — 2026-10-12

这次更新让 Motion UI 更适合日常对话：简短说明可以快速排版，复杂内容可以组合图表、表单和图解；所选风格也会覆盖原生组件，让 HTML 画布内外更统一。

## 日常文字与可复制内容

- 新增轻量 `render_text` 入口，普通文字无需编写 HTML，自动补齐节点 ID。
- 提供自然阅读、简洁面板、并排对比、分隔列表、重点提示、评分摘要、纵向流程、极简文字八种排版预设，由模型按内容选择。
- 支持文字大小、字重、颜色、对齐、行距与段内重点标注。
- 新增原生代码块和可复制文本块，右上角小按钮复制正文或代码，保留缩进与换行，提供成功/失败反馈。
- 新增网页与本地文件链接按钮，点击后才打开目标。
- 一次回复可以交付多个独立 UI，各自保留布局、参数与正文标记。

## 五种视觉风格，设置里直接预览

- 首页 → 插件中可选择清爽阅读、柔和彩色、技术图解、活力展示、明亮扁平。
- 每种风格提供文字说明、双列对比、列表、数据摘要和流程图解五种布局预览，点击选择即保存。
- 新配置默认使用明亮扁平；保留用户已经保存的风格选择。
- 引导模式同步原生卡片、指标、控件、按钮与复制块的外观，并注入对应设计提示词和案例。
- 明亮扁平采用浅彩底、白色大圆角卡片、彩色细边与轻偏移阴影，改善混合 HTML 界面外部过素的问题。
- 自由模式关闭风格提示及原生风格覆盖，让模型自主设计。切换设置不会改写已生成 HTML 源码或重置输入值。

## 扩展可视化组件

- 支持扩展 `title/items` 组件描述，与原有 v1 组件、HTML/SVG 画布组合使用。
- 新增表格排序/筛选/CSV 导出、选项卡、时间线、代码与 JSON、媒体、数学公式等组件。
- 支持 ECharts（含词云等）、Mermaid、安全表达式函数绘图与基础可旋转 3D 场景；引擎从本地认证路由按需加载。
- 支持单题即时判分、多题统一检查答案与解析、表单收集后一次提交后续请求；简单交互在本地完成。
- 复用 MIT 项目 [dsh-genui](https://github.com/omdsh-dev/dsh-genui) 0.11.4 的组件与校验核心，保留许可证和来源声明；Motion UI 自行管理宿主工具、状态、侧栏和风格引导。

## 渐进预览与正文展示

- 接入工具参数流与显式 `dsh-ui` / `motion-ui` 源码围栏，完整组件可以逐步预览，HTML/SVG 先显示静态内容。
- 预览独立于工具卡片生命周期，避免模型继续思考、输出时界面闪现后消失。
- 预览阶段保持只读；整轮回复结束后保存并启用交互及模型生成的画布脚本。
- 统一使用正文标记定位，删除回答尾部/侧栏展示模式选项。DSH 原生“智能 UI”侧栏随时可用，正文不再显示额外侧栏按钮。
- 同一界面只保留一次正文展示，重复标记不会重复挂载；正文和侧栏共享保存的参数。

## 连续编辑、恢复与交付可靠性

- 新增 `update_ui` 追加/替换操作、修订校验、幂等重放与历史归档，保留兼容的用户参数。
- 保存扩展组件的测验答案、表单字段、函数图参数/视区、排序、选项卡、折叠状态等；内部状态不会混入提交给模型的表单字段。
- 新增只读 `validate_ui`、更易用的 `inspect_ui`、八场景案例库和前后端构建/本地资源运行诊断。
- 简化 `render_text` 工具传输 Schema；对明确无歧义的字段别名、数组包装、数字/布尔字符串做归一化，保留严格运行时校验，不随意改写源码或数据。
- 可选的同轮自动反馈覆盖无法渲染的源码围栏、工具失败后的空交付、仅思考无正文，以及简短“要做 UI”后直接结束的情况；提醒去重，不限制模型思考时间或输出长度。
- 已成功交付、正常文字回答、明确要求不回复、取消操作和子 Agent 不会被强行补 UI。模型是否选对展示方式、生成代码是否正确仍需结合实际内容判断。

## 导出与兼容

- 扩展组件支持 HTML / JSON 导出，HTML 内嵌所需组件、图形引擎与公式字体，保留本地交互；外部媒体仍使用原地址。
- 独立 HTML 不执行宿主 Agent 请求，也不能打开宿主本地文件。
- 面向 DSH 0.2.0-rc.2 的 Web 界面，已验证对应 Web 与 Desktop 宿主中的插件加载和前后端构建一致性。
- 旧文档和存储标识继续兼容；旧展示模式与默认文字排版配置保留读取兼容，但不再限制新界面。


## 0.5.6 — 2026-10-10

- Disable tool-time UI preview and defer committed UI presentation until durable turn/end. Reasoning/text still stream normally. Completed, interrupted and failed turns reveal successfully generated UI; partial/failed tools do not produce a flashing canvas.
- Identify missing/invalid/duplicate node IDs separately with exact nested locations and first duplicate provenance. Mixed canvas/controls accept arbitrary JSON field order. Omitted canvas title/fallback inherit document values; guidance clarifies that state declarations do not create controls.
- Use durable turn completion rather than live tail anchor values for presentation. Regression checks cover pending tool/result stages, late markers, single presentation, saved input and iframe identity after display.
- Normalize plain numeric/boolean transport strings only in declared typed fields, and exact item-array wrappers across controls, nested containers, formulas, tables and action scopes. Preserve ordinary text, data and canvas source.
- Decode a single state-specification JSON object or exact singular object wrapper, with unsafe-key/depth checks reapplied.
- Name missing numeric fields, invalid ranges, options and formula argument paths in repair guidance. Inject a complete numeric-state example and recommend formula shorthand instead of deep argument trees or probe UIs.
- Clarify round semantics, shared-state controls and direct UI-tool usage in injected guidance; use ui_catalog for protocol questions instead of searching DSH installation sources.

## 0.5.5 — 2026-10-10

- Describe all registered component fields in the native tool schema, including the nested steps item shape, and inject a minimal static process example.
- Accept the exact lossless `items: {item: [...]}` adapter wrapper before native tool checks; static steps no longer require a task status. Normalize literal boolean strings on details.open.
- Identify invalid steps by node, item index, actual type/count and correction example. Render tool failures as compact readable messages instead of full UI cards, preserving the actual error.

## 0.5.4 — 2026-10-10

- Publish a native object schema for render_ui, including the document skeleton and component vocabulary. Legacy JSON strings are decoded internally; models are no longer offered a string branch that encourages double escaping.
- Accept JSON fences/trailing commas outside strings without guessing malformed quotes or executing source. Errors identify the failed field and JSON location where available.
- Support string/boolean metrics, optional table captions, inline table/chart rows, scoped row shorthand, and Unicode identifiers consistently across formulas, maps and references.
- Add bounded structured JSON state for canvas checklists/objects, preserving arrays and objects through persistence and standalone export. A string state with a structured default and no options is canonicalized to json; native inputs still require scalar state.
- Default to a clean view: hide footer diagnostics, history, parameter status and original-description disclosures. Home → Plugins offers optional details. Canvas actions use a compact menu; charts expose data through a title-row button.
- Use rounder surfaces and soft theme-aware gradient fills. Committed, preview and exported canvases fit content height rather than keeping a 160px minimum; filtering can shrink them again.

## 0.5.3 — 2026-10-10

- Prefer lightweight static diagrams, concise comparisons, short processes and compact dashboards; controls and animation are added when useful.
- Inject static flow/comparison examples before the calculator, and add `ui_catalog({topic:"quick"})` with four short layouts.
- Add reusable theme-aware flow/node/arrow/callout styles; static views omit parameter-save status and use the broader “可视化” label.
- Elect one answer-area owner per document when multiple tail seats mount, and retire stale tool previews once the committed UI is available. Missing, late or removed inline markers retain a single fallback view. Explicitly opened sidebars remain separate views.

## 0.5.2 — 2026-10-10

First public release for DeepSeek Harness Web 0.2.0-rc.2.

- Native interactive components, six scene layouts, theme-aware colors and icons.
- Freeform HTML/SVG/CSS/JavaScript canvases in an isolated iframe, with local controls and animation.
- Guided and free design modes; guided mode injects design skills, protocol and worked examples into model context.
- Static streaming previews, persisted parameters, shared derived calculations and contextual follow-ups.
- Answer-tail, inline marker and PC sidebar presentation; revision history, inspection and targeted refinement.
- Single-canvas standalone HTML export carrying current parameters and local calculations.

Validation: 54 automated tests, 11 release checks, and natural-completion DeepSeek V4.1 Flash Fast trials. Model-authored typography and contrast still vary; diagram precision and generated program correctness require review. Standalone export excludes surrounding native UI controls. External libraries/resources and direct host access are unavailable in canvases. Desktop compatibility is not claimed.

Development migration: uninstall `dsh-generative-ui` before installing `dsh-motion-ui`. Legacy storage, tool result metadata and route identifiers remain compatible; configure design/display modes again in the new plugin entry.

### 未发布：依据本地案例校正（2026-10-13）
- 柔光渐彩改为暖白实色表面，重点渐变留给控件；移除不必要的磁吸禁止指导。
- 主按钮渐变从图标圆点扩散，文字上下滚动、轻磁吸；数字输入提供增减按钮、指标滚动强调；开关可拖拽并拉伸回弹。
- 增加三个原生按需案例和动态画布示例，保留真实行为与 MIT 来源声明。


### 本地开发修正：动效与风格解耦

原生按钮的磁吸/填充/文字换位、开关拖拽回弹、数字步进和指标更新反馈适用于所有风格；自由模式保留原生交互反馈且不注入视觉风格。柔光渐彩统一文字层级、卡片、指标、表单、表格、流程与复制块外观。五类风格预览移除额外演示按钮，直接展示布局材质。默认仍为明亮扁平，本次不发布或增加版本号。


### 本地开发：计算器首次交付修复

针对会话 d696983a 的七次失败：明确缺失 document.nodes/version 和嵌套 children 的路径，图表错误给出行号、缺失字段及已有列；新增安全原生 ceil/floor；chart/table 支持内联 ref/expr 公式单元格，避免短构成图使用复杂 map。更新工具 Schema、Skill 与协议参考，静态 data 仍为字面数据，不猜测或补造金额。默认 4620 元、1..12 人奇偶房间数、动态图表和刷新恢复加入回归。不增加版本号、不发布。

进一步实测修正：重复表达式按不同结构计入静态复杂度，运行步数/深度限制保留；已声明且唯一的字符串列键支持等宽二维表格，按列顺序无损转换。真实模型第一份失败文档加入回归，可一次通过并保留项目名、规则和动态金额。


### 本地开发：视觉风格系统重构

六种稳定风格 ID 和明亮扁平默认值保留。新增构图、文字层级、表面、控件、反例的统一风格语法；原生文字/卡片/指标/表单/流程/表格/复制块与扩展卡片/指标有独立形态。所有风格保留共享交互动效，反馈幅度/节奏适配语言，减少动态效果仍优先。设置提供六种布局预览（含控件表单），直接复用生产组件 CSS，预览不包含可操作控件。相同内容的深浅主题、黑白对照、显式文字样式优先、输入焦点及数值保留加入回归。自由模式不注入这些风格。当前保持 0.6.0，本轮不发布。

模型实测补充：六种风格均实际交付；部分调用发生格式错误后由模型修正，记录不计为一次成功。进一步提示模型沿用风格默认字号/颜色，并在首个 heading 与文档标题完全相同时仅显示一个标题，保留显式文字样式和源文档。

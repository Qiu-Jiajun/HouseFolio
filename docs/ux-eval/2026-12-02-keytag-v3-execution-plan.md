# HouseFolio「钥匙牌」改版 · v3 执行方案（唯一权威版本）

日期：2026-12-02
状态：**2026-12-02 前置门禁 G1–G4 正式通过**（评审人独立复跑 tsc / test / eslint）。§2 的 Q1–Q10 已经全部拍板，见 §2。执行顺序：RC1 锁版小 PR → 打 tag → 从 tag 切出 `feat/keytag-ui` → 把 [M1 任务包](2026-12-03-m1-codex-task-package.md) 交给 Codex。
版本定位：**RC3（视觉升级）**，独立里程碑（C1）。
取代：以下文档的实施部分全部**以本文为准**；它们只作为背景和证据保留。
- [v1 审查与重设计](2026-12-02-ui-ux-audit-and-redesign.md)
- [v2 钥匙牌方向](2026-12-02-ui-ux-v2-keytag-direction.md)
- [K0–K9 执行方案](2026-12-02-keytag-execution-plan.md)
- [评审回复](2026-12-02-review-response.md)

本文依据的门禁产物：

| 门禁 | 文档 | 状态 |
|---|---|---|
| G1 RC1 逐组件差异清单 | [g1-rc1-component-diff](2026-12-02-g1-rc1-component-diff.md) | ✅ 有条件通过，定论已并入（§12） |
| G2 样张与线框 | [g2-specimens](2026-12-02-g2-specimens.md)、[g2-wireframes](2026-12-02-g2-wireframes.md)、[specimen-v3/](specimen-v3/)、[shots-v3/](shots-v3/) | ✅ 通过；Q1–Q10 已拍板 |
| G3 RC1 内验证代码 | [g3-verification](2026-12-02-g3-verification.md)、[补丁](g3-verify/g3-rc1-verify.patch) | ✅ 已并入评审人的 3 个 M1 补丁；tsc 0 错误；**112/112** 测试通过 |
| G4 `tagNo` 持久化 | [g4-tagno-review](2026-12-02-g4-tagno-review.md) | ✅ 5 问通过；4 个补丁已实现并测试（§11） |

---

## 0. 一页摘要

- **做什么**：把 HouseFolio 的视觉和交互升级为「钥匙牌」体系。每套房有一块随处可认的房签（编号 + 8 色之一），配合暖灰纸面、苔绿品牌色和夜色浮层。看房日有现在卡和路线，比较有托盘。
- **不做什么**：不改产品目标和调性；不删除 RC1 的任何能力（G1 R1–R12，0 漏项）；`/viewing-log` 的 Phase 11 规则全部不变；不新增存储键。
- **数据改动只有一项**：`housefolio:listings` 的每条记录上新增可选字段 `tagNo`，计数器 `tagCounter` 放在用户偏好里（G4）。`schemaVersion` 保持 1。
- **节奏**：RC1 锁版（含 B1–B5、N16 小 PR）→ 打 tag → **M1 金丝雀（只改 `/portfolio`）** → 试用 → **M2 核心体验** → **M3 按需**。
- **工期**：M1 约 5–6 人日，M2 约 9–10 人日，M3 约 8–10 人日，总计约 22–26 人日（门禁已经完成，不再计入）。

---

## 1. 已定决策（汇总）

| # | 决策 | 来源 |
|---|---|---|
| D1 | 采用「钥匙牌」方向；**方向已采纳（有条件），编码执行待本文复核通过后授权** | 负责人；评审 B4 |
| D2 / C1 | RC3 独立里程碑；先给 RC1 打 tag，再从 tag 切 `feat/keytag-ui` | C1 |
| D3 | `tagNo` **直接持久化**，不做推导版 | A24、G4 |
| D5 / C6 | 工作页面的空状态和无照片封面用户型线稿；新用户首页改为**示例看板**，可以一键载入和一键清空（复用 RC1 的 `isDemo`） | C6 |
| D6 | 「总体评分」改名「**看后评分**」，字段 `overallRating` 不变 | D6 |
| D7 | 「候选房源」改名「**房源**」 | D7 |
| C2 | 房源页分段：**进行中 N · 优先 M · 已排除 K**，没有「全部」，默认「进行中」；副标题「N 套在考虑（其中 M 套优先）」 | C2 |
| C3 | 卡片告警：1 条最高优先级 + **静态**「另有 N 项」；优先级 超预算 > 商水商电 / 隔断转租 > 通勤超限 > 无电梯 | C3；G3 `veto-order.ts` |
| C4 | 8 色循环，编号唯一，永不复用 | C4、G4 |
| C5 | 主观分改为可空：放到 M3；不迁移数据，只放宽类型、导入校验，并调整 `listing-lookup.ts` 的均值分母 | C5 |
| B2 | 得意黑**只用于**数字、房签、品牌字和受控词表（A20）；中文标题默认用系统黑体 700（A 方案），**负责人看真机后定**；字体子集 ≤20KB | B2；G2 §4.3 |
| 卡片 | 第 8 项换乘不上卡；第 9 项不加图标；第 5 项真实月均只在与名义月租不同时显示；**第 6 项签约首笔留在卡片上**（G2 实测 15/15 张卡都在一行内）；第 14、15 项不嵌展开层，条件标签最多 3 个 | G1 §12；G2 §4.1 |
| 坑 1 | 手机托盘在 Dock 原位替换 Dock，并且有可见的「✕ 清空」 | G2 已画 |
| 坑 2 | 手机顶栏：搜索 · 「**合同**」（两字） · 设置 | G2 已画 |
| 坑 3 | 全站跳链目标统一为 `#main-content`：`layout.tsx` 的链接、首页、`(app)/layout.tsx` 的 `<main id>`、`globals.css:332` 的减少动效规则 | G1 §2.2；B9 |
| 坑 4 | `useSyncExternalStore` 的快照按变更版本号缓存，保持引用稳定；封面 objectURL 使用内存缓存 | G3 `versioned-snapshot.ts`、`cover-url-cache.ts` |

---

## 2. 拍板结果（2026-12-02，评审人）

| # | 问题 | 定论 |
|---|---|---|
| Q1 | 中文标题 | **A：系统黑体 700**；得意黑子集只含数字、符号、受控词，≤20KB |
| Q2 | 390 下的默认视图 | **默认卡片视图，并记住用户上次的选择**：用 URL `?view=list` 或 `sessionStorage`，**不新增持久化字段**。390 下的切换按钮要容易看见：放在页头右侧，或者补上 A17 工具栏右侧的渐隐提示 |
| Q3 | 卡片上的删除入口 | 卡片不放「⋯」，列表行尾也不放操作；删除只在详情页。M1 顺手把 `listing-detail-view.tsx` 的手写删除对话框换成共享 `ConfirmDialog`，并删掉 `listing-delete-confirmation-dialog.tsx` |
| Q4 | 看房页「全部进度」 | 保留；「已看」「已排除」两组默认折叠 |
| Q5 | 详情页 390 标签超出 | 精简标签上的计数（改为小圆点或短计数），5 个标签在 390 下完整显示 |
| Q6–Q10 | 线框 5 问 | 全部同意：地图页手机隐藏 Dock；只有手柄能拖动换档；`map-view.ts` 新增 `setInteractive` 和带边距的 `setFitView`；风险等级改名「高风险 / 需追问 / 留意」，分色并配图标；AI 发送前确认改用共享 `Modal` |
| G3 §3 | 4 处有意的行为变化 | 全部知悉并接受 |

**评审人补的 6 个小补丁**：

| # | 补丁 | 批次 | 状态 |
|---|---|---|---|
| P1 | `cover-url-cache.ts` 的 `generation` 是全局的，`invalidate(A)` 会丢弃同时在加载的 B → 按 `listingId` 维护版本号，`clear()` 另用 `clearGen` | M1 | ✅ 已并入 G3 补丁，新用例对旧实现失败、对新实现通过 |
| P2 | `saveLocalListing` 写计数器失败时会让调用方误以为保存失败 → `try/catch`（房源已经写入；计数器可以由最大编号重建） | M1 | ✅ 已并入，新用例 |
| P3 | `keytag-pure.test.mjs` 用了非法枚举 `"monthly"` → 改为 `"deposit1_pay3"`，并断言 `firstPayment === 20000` | M1 | ✅ 已并入 |
| P4 | `viewing-390`：日程行左侧日期被房签压住，徽标折成两行 → 390 下顶部一行排「时间 + 房签 + 不换行徽标」 | M2 | 记入 M2 验收 |
| P5 | `inspect-390`：未选中的「正常 / 有隐患」底色太亮，看起来像已选中 → 未选中统一用深灰底 + 语义色描边和图标，只有 `[aria-pressed=true]` 才点亮实色 | M2 | 记入 M2 验收 |
| P6 | `viewing-1440`：站间通勤和出发建议 → **没有实际调用接口算过的，就不显示估算时间** | M2 | 记入 M2 验收（硬规则） |

## 3. 前置：RC1 锁版小 PR（在 RC1 分支上，不属于 RC3）

| # | 内容 | 位置 |
|---|---|---|
| B1 | `.hf-input` 改为 `.hf-field` | `settings-local-data-panel.tsx:167`、`contract-checklist-builder.tsx:62` |
| B2 | 照片 `accept` 去掉 `.heic,.heif` | `listing-photo-panel.tsx:222` |
| B3 | 签前待办「清空本套」改用 `ConfirmDialog` | `listing-contract-checklist.tsx:29` |
| B4 | 编辑成功分支补上 `setIsSaving(false)` | `add-listing-form.tsx:375-379` |
| B5 | `deleteLocalListing` 调用 `notifyListingChange()`（连带修好 `deleteListingCompletely` 的通知时序） | `listings.ts:77-87`；测试用 G3 中的 B5 用例（已经验证过，去掉修复时会失败） |
| N16 | 签前清单的 key 从 `contractText` 改为防抖后的修订号 | `contract-review-panel.tsx:483` |

验收：`npm test`、`npm run typecheck`、`npm run lint`、`npm run build`；然后给 RC1 打 tag，例如 `rc1-20261203`。

**进度（2026-12-03）：已完成。**
- 提交 `d8a9108`（分支 `fix/rc1-lock-b1-b5`），已快进合入 `feat/china-renter-p0-p1`，并打附注 tag **`rc1-20261203`**。
- 改动 9 个文件：上表 6 项，加上 `zh-cn.ts` 中 B3 确认框的 4 条文案，以及 `tests/rc1.test.mjs` 中 B5 的回归用例。
- `tsc` 0 错误；`npm test` **65/65** 通过（RC1 原有 64 个 + B5 的 1 个；去掉 B5 修复时该用例失败）；`eslint` 0 错误，55 个警告与 RC1 基线**完全相同**（没有新增）；`next build` 通过。
- N16 的实现方式：直接去掉 `key={contractText}`。勾选状态按条目文字保存，合同文字修改后不再存在的条目会自动被过滤掉，所以不需要防抖或修订号。
- 仓库的 `origin` 是本地路径，不是 GitHub，所以「PR」就是这个分支。

**M1 分支已就绪**：`feat/keytag-ui`（工作区 `.worktrees/keytag-ui`）从 `rc1-20261203` 切出；M1 第 1 步（G3 数据层，已变基到 tag 上，112/112 测试通过、构建通过）已提交为 `90e4bac`。Codex 从第 2 步开始。

---

## 4. 批次

### M1 · 金丝雀：只改 `/portfolio`（约 5–6 人日）

目标：用最小的面积验证房签体系、新外壳和 `tagNo` 数据层，试用一周后再决定 M2。

| # | 内容 | 文件（相对 RC1） | G1 / G3 依据 |
|---|---|---|---|
| 1 | **数据层**：直接应用 G3 补丁中 `tagNo`、`veto-order`、`listing-axes`、`rent-display`、`layout-word`、`versioned-snapshot`、`cover-url-cache` 这几部分（不含 B5，B5 已经在 RC1 修好） | `src/lib/keytag/*`、`src/lib/local-store/{listings,listing-tags,user-preferences,listing-lookup}.ts`、`src/lib/privacy/{backup-values,local-data-import}.ts`、`src/types/listing.ts`、`tests/*` | G4 §11；G3 |
| 2 | **基底**：v3 设计变量（旧 `--hf-*` 改为别名）、得意黑子集 ≤20KB（数字、符号和受控词）、统一图标、SVG 标志 | `globals.css`、`layout.tsx`、`public/fonts/`、`components/ui/icon.tsx` | v2 §6.1、§6.3（照用）；B2 |
| 3 | **外壳**：`(app)` 路由分组；新顶栏（房源 · 看房 · 比较 · 地图；签约检查；设置；命令面板入口；添加房源）；手机 Dock；跳链统一为 `#main-content`；页脚移到 `<main>` 外面并改用 `<footer>`；外壳启动 hook 中调用 `ensureListingTags()` | `src/app/(app)/layout.tsx`、`components/shell/*` | G1 §2；坑 2、3；G4 补丁 1 |
| 4 | **房源页**：房签卡片（20 项保全矩阵）、C2 分段、托盘（坑 1）、列表视图、选择写入 URL `?pick=`、筛选收进弹层、底线摘要加「编辑」跳到 `/settings#search` | `portfolio-list.tsx`、新 `listing-card-v3.tsx`、`compare-tray.tsx`、`ui/key-tag.tsx`、`listing-cover.tsx` | G1 §3；G2 样张 |
| 5 | **删除**：入口只在详情页「更多」里（Q3）；`listing-detail-view.tsx` 的手写对话框换成共享 `ConfirmDialog`，删除 `listing-delete-confirmation-dialog.tsx` | `listing-detail-view.tsx`、`portfolio-list.tsx`（去掉卡片内的「管理」折叠） | G1 §3.9；Q3 |
| 6 | **设置页**：底线区块加 `id="search"` 并默认展开；概览增加「房签编号 · 已分配 N 个 · 下一个 #M」 | `settings-local-data-panel.tsx`、`decision-preferences-editor.tsx` | G1 §12 定论 3；G4 §6 |
| 7 | **新建反馈**：保存成功后显示 Toast「已收藏 · 07 号」（用 `saveLocalListing` 的返回值） | `add-listing-form.tsx`、`ui/toast.tsx` | G4 补丁 2 |
| 8 | **文案**：D7、D6 的改名；导航用语；全部写进 `zh-cn.ts` | `content/zh-cn.ts` | AGENTS.md |

**M1 不碰**：`/viewing-log`、`/compare`、`/rent-map`、`/contract-review` 的页面主体。外壳变化会让它们换上新顶栏，但页面内部保持 RC1 原样。

### M2 · 核心体验（约 9–10 人日）

| # | 内容 | 依据 |
|---|---|---|
| 1 | 看房工作台**先做纯拆分**（行为不变，单独一个提交）：`viewing-log/grouping.ts`、`rating-control.tsx`、`time-control.tsx`、`status-picker.tsx`、`memo-control.tsx`、`viewing-row.tsx`、`viewing-drawer.tsx` | G1 §5.2 |
| 2 | 看房「今天」：现在卡、路线、日程分组（共用 `VIEWING_ONSITE_WINDOW_MIN`）；去掉粉、绿、褐三种底色 | G3 `viewing-now.ts`、`viewing-agenda.ts`；G2 viewing 样张 |
| 3 | 单手全屏验房（一屏一项；隐患照片归为 `category: "defect"`，不关联到具体验房项） | A8；G2 inspect 样张 |
| 4 | 状态两轴：详情页的看房进度只读徽标 + 去留分段控件（`statusForDecision`，Toast 撤销）；**拆开**看房页「记录看房」和「排除」两个写入动作 | G3 `listing-axes.ts`；Phase 11 |
| 5 | 设置页按锚点重排：`#search` `#anchors` `#backup` `#photos` `#danger` | G1 §8 |
| 6 | 迁移 `.hf-warm-scope` 覆盖规则（与 1–5 穿插，按文件进行） | G1 §2.6 |
| 7 | 随组件迁移修 B6（`aria-controls`）、B7（地图选点的焦点陷阱） | G1 §1.4 |
| 8 | **验收补充**：评审人补丁 P4（390 日程行排版）、P5（验房按钮未选中态）、P6（没有接口结果就不显示估算时间） | §2 |

### M3 · 按需（约 8–10 人日；顺序在 M2 试用后再定）

详情页重构 + 同步读取数据 + `<ViewTransition>`（B1）；比较页在现有表格上增量升级（第一组做视觉强调；N5、N6 统一受「显示参考分」开关控制；修 B8）；地图（房签标注 + 手机三档弹层，G2 线框 A）；签约检查去掉嵌套卡片（G2 线框 B）；快速筛一遍（只在未处理的新收藏 ≥5 套时出现，用 G3 的 `triage-machine.ts`）；命令面板（G3 `palette-query.ts`）；主观分可空（C5）；K9 精简版（「已定下」、盖章、价格历史）**单独评审**。

---

## 5. 每批都要过的验收

| 维度 | 标准 | 手段（全部在仓库内可复现，A26） |
|---|---|---|
| 构建 | `typecheck`、`lint`、`test`、`build` 全部通过 | npm 脚本 |
| 0 漏项 | 对照 G1 的保全矩阵逐项打勾（卡片 20 项、看房卡片、比较表 13 行、状态保全清单） | G1 |
| 视口 | 1440 / 1024 / 768 / 390 下 `scrollWidth === clientWidth` | ego-browser 脚本（G2 已有） |
| 触控 | 可交互元素 ≥44px | 同上 |
| 键盘 | 跳链能到 `#main-content`；托盘、对话框、命令面板有焦点陷阱和焦点还原 | 手动 + 脚本 |
| 色彩无关 | 色弱模拟下靠编号仍能区分房源；告警和风险等级都有图标 + 文字 | DevTools |
| Phase 11 | 看房页没有系统分；期待值 / 看后评分互相独立；排除不意味着已看；抽屉中的字段在详情页都能看到 | RC1 回归用例 + G3 两轴用例 |
| 数据 | 除 `tagNo` / `tagCounter` 外，不改动任何存储结构；导入兼容用例全部通过 | G3 `tag-numbers.test.mjs` |
| 性能 | 字体子集 ≤20KB；LCP 不劣于 RC1；CLS ≤0.05 | Lighthouse |

---

## 6. 风险

| 风险 | 缓解 |
|---|---|
| M1 只改房源页，其他页面换上新顶栏后风格不统一 | 这是金丝雀有意承担的代价；新顶栏使用别名变量，旧页面的颜色只会整体轻微变化 |
| C3 改变了详情页、比较页的告警顺序 | G3 §3 已列出；`evaluateListingVeto` 本身不变 |
| 旧备份导入后多出 `tagNo` | G4 设计目标；RC1 旧版本会原样保留这个字段（`backup-values.ts` 对未知字段放行） |
| 降级往返时 `tagCounter` 丢失，导致一个编号被复用 | 已接受，写进发布说明（G4 §4.4） |
| 看房工作台拆分引入回归 | 先纯拆分、单独一个提交、跑回归；再改视觉 |

---

## 7. 交给 Codex 的方式（复核通过后）

1. 一个 M1 任务包：[2026-12-03-m1-codex-task-package.md](2026-12-03-m1-codex-task-package.md)（本文 §4 M1 + G1 §2–§3 + G3 补丁 + G2 `portfolio.html` 样张）。
2. 按 AGENTS.md：页面不直接读写存储；文案写进 `zh-cn.ts`；diff 超出 §4 M1 文件清单时触发 `PAUSE_FOR_REVIEW`。
3. Codex 交付后，我按 §5 逐项验收，并用 G1 的保全矩阵核对 0 漏项。

# HouseFolio「钥匙牌」改版 · 执行方案（定稿草案）

> ⛔ **已由 v3 取代（2026-12-02）**：本文的实施部分（批次、代码、文件清单）已经由 [v3 执行方案](2026-12-02-keytag-v3-execution-plan.md) 取代，只作为背景和证据保留。需要动手时，以 v3 为准。

日期：2026-12-02
状态：**方向已采纳（有条件），编码执行暂未授权**；现阶段只推进前置门禁（G1–G4，仅文档、样张与验证）。负责人于 2026-12-02 选择采用「钥匙牌」方向，附带条件见 [评审回复](2026-12-02-review-response.md)。本文只是方案，不包含任何代码改动。

> ⚠️ **本文正在被修订**：K0–K9 的批次划分、§1.2 的 RC1 核对结论（存在漏项）与 D3 的推导方案，已被 [评审回复](2026-12-02-review-response.md) 和评审人的拍板结论推翻或修订。门禁完成后，本文将由唯一的 v3 执行方案取代。在那之前，以 [G1 差异清单](2026-12-02-g1-rc1-component-diff.md) 与 [G4 tagNo 评审](2026-12-02-g4-tagno-review.md) 为准。
依据：
- [v1 审查与重设计](2026-12-02-ui-ux-audit-and-redesign.md)（下称 v1）
- [v2 钥匙牌方向](2026-12-02-ui-ux-v2-keytag-direction.md)（下称 v2）
- [RC1/RC2 执行方案](../architecture/2026-12-01-housefolio-rc1-rc2-execution-plan.md)
- AGENTS.md 中 Phase 11 的硬约束

> **本文比 v1、v2 多做了三件事**
> 1. 把实施基线从 `codex/home-ui-polish` 更正为 **RC1 候选工作区**，并逐条核对 v1/v2 的问题在 RC1 中是否仍然存在（§1）。
> 2. 把 v1 的 B0–B8 和 v2 的 V1–V6 合并、重排为一条批次线 **K0–K9**。每一批都写明 RC1 中的实际文件、前置条件、数据影响、验收标准和回退方式（§4–§5）。
> 3. 起草动手前必须先定稿的两份上游材料：PRODUCT.md 草稿和方向契约（§3）。

---

## 0. 决定记录

| # | 决定 | 状态 | 依据 |
|---|---|---|---|
| D1 | 采用「钥匙牌」视觉与交互方向 | ✅ 方向已采纳（有条件）；编码执行暂未授权 | v2 §0、评审回复 |
| D2 | 在 RC1 候选的基础上实施，不在 `codex/home-ui-polish` 上实施 | ⏳ 建议，待确认 | §1、§2 |
| D3 | 房签编号先按创建时间推导，`tagNo` 持久化另行评审 | ⏳ 建议，待确认 | v2 §6.2 |
| D4 | 「已定下」终点状态与归档 | ⏳ 待评审（PAUSE_FOR_REVIEW） | v1 B8 |
| D5 | 首页 AI 插画（客厅、猫）的去留 | ⏳ 待定 | v2 §3.5 |
| D6 | 「总体评分」是否改叫「看后评分」 | ⏳ 待定（Phase 11 用语） | v1 §3.7 |
| D7 | 「候选房源」是否改名为「房源」 | ⏳ 建议改，待确认 | v1 附录问题 1 |
| D8 | 手机端使用底部 Dock | ✅ 随 D1（有条件）；须保留签约检查入口，托盘在原位替换 Dock | v2 §4.1、评审回复 A16/A18 |

---

## 1. 基线更正：RC1 候选已经解决了什么

### 1.1 RC1 在哪里

| 项 | 值 |
|---|---|
| 路径 | `E:/Projects/housefolio/.worktrees/rc1-20261201`（`.worktrees/` 已被 git 忽略，所以 `git worktree list` 显示不出来） |
| 分支 | `feat/china-renter-p0-p1`，HEAD 为 `f949187`，工作区干净 |
| 来源 | Codex 会话 `01a23137…`（2026-12-01）。之前 `localhost:3000` 的预览就是用它构建的 |
| 与本分支的关系 | 比 `codex/home-ui-polish` 多 12 个主题提交：中国租房字段与真实月成本、多城市、粘贴录入、筛选、验房清单、合同规则扩充、个人底线等 |

v1 和 v2 的源码证据都取自 `codex/home-ui-polish` 工作区，渲染证据则来自 RC1 构建。下表把两份文档的关键结论逐条核对到 RC1 的源码。

### 1.2 v1/v2 问题在 RC1 中的状态

| v1/v2 编号 | 问题 | RC1 状态 | RC1 证据 |
|---|---|---|---|
| UX-M-01 P0 | 基础信息不能编辑 | ✅ **已解决** | `listings.ts:54` 有 `updateLocalListing`；`add-listing-form.tsx:377` 有编辑模式 |
| UX-M-02 P0 | 城市写死北京 | ✅ **已解决** | `use-selected-city.ts`、`user-preferences.ts:64` 中的 `getSelectedCityCode`；`lib/lbs/city-config` |
| UX-C-02 | 参考分解释是英文 | ✅ 已解决 | `src` 下搜不到 `Relative strength` |
| UX-M-06 | 缺少押付、费用、入住日期、楼层、电梯、朝向等字段 | ✅ 基本解决 | `types/listing.ts:53-65` 中的 `ListingRentalFields`（含 `moveInDate`） |
| — | 筛选与搜索、个人底线、验房清单、合同规则扩充 | ✅ 已有 | `decision-preferences-editor.tsx`、`listing-inspection-checklist.tsx`、`contract-checklist-builder.tsx` |
| UX-M-03 P1 | 一个状态字段承担两件事 | ❌ 仍存在 | `ListingStatus` 仍是 5 个值 |
| UX-M-04 P1 | 没有「已定下」终点 | ❌ 仍存在 | 同上 |
| UX-IA-01/02 P1 | 导航 7 项；1280px 以下就收成汉堡菜单 | ❌ 仍存在 | `globals.css:308` 的 `@media (max-width:1279px)` |
| UX-IA-04 | 各页容器宽度不一 | ❌ 仍存在（推断） | 页面结构未变 |
| UX-A-01 P1 | 删除房源用手写对话框 | ❌ 仍存在 | `listing-delete-confirmation-dialog.tsx` 中仍是 `role="dialog"` 的 div |
| UX-C-01 P1 | L1/L2 等内部术语外露 | ❌ 仍存在 | `zh-cn.ts:439`、`:498`、`:548`、`:754` |
| §3.6 设计债 | 旧类与覆盖规则 | ❌ **基本不变** | `.hf-warm-scope` 88 条；`slate-`/`neutral-` 共 360 处；不同十六进制颜色 120 种 |
| UX-IA-05 / 看房工作台 | 单文件过大 | ❌ 更大了 | `viewing-log-workbench.tsx` 1,350 行，硬编码颜色 95 处 |
| v2 §2 | 「不够时髦」的根因：奶油衬线、颜色没有任务、平均分量、房源难以区分 | ❌ 全部仍在 | 视觉层没有改动 |

**结论**：RC1 解决的是**内容和功能层**的问题。视觉、外壳、状态模型和一致性层的问题都还在，而这些正好是钥匙牌改版的范围，所以两者没有重叠。

---

## 2. 在哪里实施、怎么分支

| 方案 | 做法 | 评价 |
|---|---|---|
| **A（推荐）** | RC1 先按原计划完成验收和发布决定，然后从 `feat/china-renter-p0-p1@f949187`（或发布时的 tag）切出 `feat/keytag-ui`，在独立的工作区中实施 | 不和 RC1 收尾混在一起；与 RC2 第 6 条「界面维护」顺接；每一批可以单独回退 |
| B | 直接在 RC1 分支上继续叠加 | RC1 的验收范围会扩大，违反「diff 不超出已批准的文件」 |
| C | 在 `codex/home-ui-polish` 上实施 | ❌ 该分支落后 RC1 12 个主题提交，而且工作区有大量未提交的改动（含 OCR 相关），冲突风险最高 |

**分支纪律（沿用 AGENTS.md 与 RC1 方案）**：
- 不碰 Phase 10 OCR 的工作区、runner、scratch 目录和证据。
- 不碰 `codex/home-ui-polish` 中未提交的改动。
- 每一批（K1–K9）一个主题提交；需要评审的批次（K9）单独开 PR。
- 每一批都跑 `npm run lint`、类型检查、`npm run build`。构建不了时记为「未验证」。

> **RC2 范围说明**：RC2 第 6 条原本只写了「逐步采用语义色、看房工作台抽业务逻辑、压缩导航图标」。钥匙牌改版的范围明显更大，所以 **D2 需要负责人明确授权**：作为 RC2 的扩展实施，或者作为独立的 RC3。

---

## 3. 动手前的上游材料

Impeccable 的流程要求：替换视觉体系之前，先写 PRODUCT.md（产品事实）和方向契约（surface brief），完成后再从成品反推 DESIGN.md。本节先起草前两份。**本次只写在这里，不创建文件**，待负责人确认后，在 K0 中落盘。

### 3.1 PRODUCT.md 草稿

```markdown
# HouseFolio

## What it is
A private, local-first decision notebook for people renting in Chinese cities.
Users collect listings they found elsewhere, plan and record viewings, compare
real costs and commutes, and check a lease before signing.

## Who uses it
Young renters (roughly 22–35) in tier-1/2 cities, often alone or with a partner,
searching for 2–6 weeks. Evenings: organising on a laptop at home. Viewing days:
one-handed on a phone, outdoors, between subway stops.

## Product truths (never change without review)
- Data stays in the browser (localStorage + IndexedDB). No accounts, no scraping,
  no public listing database, no brokerage.
- AI only explains confirmed, redacted input; results live for the session only.
- The product never recommends or decides; the system reference score is an aid.
- /viewing-log is a projection over canonical listings keyed by listingId; it
  never shows the system score. Expected rating (unviewed) and overall rating
  (viewed) are independent. Rejected never implies viewed.
- Any new local data is covered by Settings view, JSON export/import and clear.

## Tone
Calm, trustworthy, personal — a notebook, not a marketplace. Never salesy,
never urgent. One celebratory moment at most (the final decision).

## Brand commitments
Direction: 「钥匙牌」 key-tag identity (adopted 2026-12-02). Olive/moss brand
green retained as the brand colour. Simplified Chinese UI; copy in src/content/zh-cn.ts.

## Platform
Responsive web (Next.js 16, React 19, Tailwind 4). Desktop ≥1024 and phone 390 are
the primary viewports.
```

### 3.2 方向契约（写入房源页的 surface brief，按六块格式）

| 块 | 内容 |
|---|---|
| THESIS | 每套房有一块随处可认的钥匙牌（编号 + 颜色）；拒绝「同一款米色圆角卡片铺满全站、颜色只做装饰」的品类默认样子 |
| OWN-WORLD | 暖灰纸面 `#f3f2ee`、卡片 `#fffefb`、墨 `#1c1d18`、苔绿 `#4e5b2a`；夜色浮层配新芽 `#c5d86d`；8 种房签色只用于标识房源；印泥 `#c8372d` 只用于「定」。展示字体用得意黑，正文用系统黑体；20px 圆角卡片，内部用虚线分隔，按钮为胶囊形 |
| STORY | 收藏 → 筛一遍 → 约看 → 现场 → 比较 → 定下；用户靠房签认房，靠现在卡知道下一步该做什么 |
| FIRST VIEWPORT | 房源页（1440）：顶栏（标志、4 个导航、命令面板入口、添加房源）；48px 标题加一行数字概括；分段筛选；三列卡片；房签挂在封面下边缘；选中后底部出现夜色托盘 |
| FORM | 钥匙牌是标志元素；地铁线只用于一天的看房路线；户型线稿只用于空状态和无照片封面。`seed: none (unavailable)`：impeccable 的 concept-seed 因缺少 PRODUCT.md 未运行；方向由负责人直接选定 |
| FINISH | unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance |

**收尾产物**：K8 完成后，由 `impeccable-documenter` 从成品生成 `DESIGN.md` 和 `.impeccable/design.json`；最终评审由 `impeccable-finish-reviewer` 独立完成。

---

## 4. 批次总览（K0–K9）

依赖关系：

```
K0 ─► K1 ─► K2 ─► K3 ─► K4 ─► K5 ─► K6
              │           └──► K7
              └──────────────────────► K8（与 K3–K7 穿插，逐个面板迁移）
K9（需评审）：在 D3 / D4 获批后，接在 K3 / K4 之后
```

| 批次 | 名称 | 来源 | 改数据？ | 估时 | 可单独回退 |
|---|---|---|---|---|---|
| K0 | 准备与基线 | 新增 | 否 | 0.5 天 | — |
| K1 | 基底：变量 v3、字体、图标、Logo | v2 V1 + v1 B1 | 否 | 1–1.5 天 | ✅ |
| K2 | 外壳：路由分组、顶栏、Dock、命令面板、页脚 | v1 B2 + v2 V3 | 否 | 1.5 天 | ✅ |
| K3 | 房签：推导编号、KeyTag、卡片 v3、托盘、列表视图 | v2 V2 | 否 | 2 天 | ✅ |
| K4 | 状态两轴与详情头部；共享元素过渡；删除弹窗；改价数字 | v1 B3 + B0 部分 + v2 V5 部分 | 否（只改 UI 推导与写入路径） | 2–2.5 天 | ✅ |
| K5 | 看房：现在卡、路线、日程分组、验房全屏分步；拆分工作台 | v1 B4 + v2 V4 | 否 | 3 天 | ✅ |
| K6 | 快速筛一遍 | v2 V5 | 否 | 1 天 | ✅ |
| K7 | 比较：房签列头、我的看房结论、差额条、同一房间照片对比；地图房签标注 | v1 B5 + v2 | 否 | 2 天 | ✅ |
| K8 | 迁移清零：88 条覆盖规则、旧类、十六进制颜色；文案去术语；收尾评审与 DESIGN.md | v1 B7 + B0 文案 | 否 | 4–5 天（与 K3–K7 穿插） | ✅（按文件） |
| K9 ⚠️ | `tagNo` 持久化；「已定下」与盖章；签约检查关联房源 | v1 B8 + v2 V6 | **是** | 1.5–2 天 | 需迁移回退 |

**合计**：K0–K8 约 18–20 人日，K9 另计。

---

## 5. 每批详细方案

> 文件路径都相对于 RC1 工作区。「新建」的代码来自 v1 §5 和 v2 §6（v2 的代码已经通过类型检查）。

### K0 准备与基线（0.5 天）

| 项 | 内容 |
|---|---|
| 做什么 | ① 从 RC1 切出 `feat/keytag-ui`；② 落盘 PRODUCT.md（§3.1，经负责人确认后）和方向契约（§3.2）；③ 记录基线 |
| 基线 | 在 1440 和 390 两种宽度下截图所有路由；运行 `impeccable detect` 页面扫描，记录各规则的问题数；`grep` 统计 `hf-warm-scope`（88）、`slate-|neutral-`（360）、不同十六进制颜色数（120）；导出 Lighthouse 的 LCP、CLS 和首屏字体体积 |
| 产物 | `docs/ux-eval/keytag-baseline/`（截图、检测 JSON、统计表） |
| 验收 | 基线可复现；RC1 构建通过 |

### K1 基底（1–1.5 天）

| 项 | 内容 |
|---|---|
| 新建 | `src/lib/format.ts`（v1 §5.2）；`src/components/ui/icon.tsx`（v2 §6.3）；`public/fonts/smiley-sans-subset.woff2`；SVG 标志 `public/brand/housefolio-mark.svg` |
| 修改 | `src/app/globals.css`：追加 v3 变量（v2 §6.1），旧 `--hf-*` 改为别名；删除没有使用的深色 `:root`。`src/app/layout.tsx`：用 `next/font/local` 加载得意黑子集，并放一次户型线稿的 `<symbol id="hf-plan">`。`next.config.ts`：开启 `experimental.viewTransition`（K4 才用，这里先开） |
| 字体子集 | 用 `pyftsubset` 保留数字、`¥,./#㎡+-−`，以及固定文案中的汉字（导航、页面标题、户型字、现在卡标题模板等，提取脚本放在 `scripts/fonts/`）。目标小于 80KB；超出时改用 `cn-font-split` 分片 |
| 不改 | 任何组件的外观（K1 只铺地基；因为旧变量变成了别名，页面会整体略微变色，属于预期） |
| 验收 | 构建通过；所有页面能渲染，无横向溢出；把 1440 截图与 K0 基线对比，只有色调变化；字体文件 ≤80KB；`Segoe Script` 被移除 |
| 风险 | 别名导致个别页面对比度下降：K1 验收时抽查 `muted` 文字 ≥4.5:1 |

### K2 外壳（1.5 天）

| 项 | 内容 |
|---|---|
| 新建 | `src/app/(app)/layout.tsx`；`src/components/shell/app-top-nav.tsx`（v1 §5.5，视觉按 v2 §4.1）；`src/components/shell/dock.tsx`（v2 §6.10）；`src/components/command-palette.tsx`（v2 §6.12）；`src/components/ui/page-header.tsx`（v1 §5.7） |
| 移动 | `portfolio/`、`viewing-log/`、`compare/`、`rent-map/`、`contract-review/`、`settings/` 移入 `src/app/(app)/`；URL 不变 |
| 修改 | 上述页面的 `page.tsx`：删除 `<AppNav />`、`<ComplianceFooter />` 和外层容器，改用 `PageHeader`。`compliance-footer.tsx` 压缩为一行。`globals.css` 删除 1279px 的导航规则。`zh-cn.ts` 的 `nav` 更新为：房源 / 看房 / 比较 / 地图 / 签约检查 / 设置 |
| 保留 | `app-nav.tsx` 和 `home-mobile-nav.tsx` 暂时只给首页使用，K8 时一并删除 |
| 命令面板的数据 | 通过 `getAllClientListings()` 读取房源，房签用 K3 的推导函数（K2 先只做动作命令，K3 再接入房源搜索） |
| 验收 | ≥1024px 时完整显示导航，<1024px 时显示 Dock；Ctrl/⌘ K 打开面板，Esc 关闭后焦点回到原处；iPhone Safari 上 Dock 不遮挡最后一行内容；所有路由的 URL 和深链接不变 |

### K3 房签（2 天）

| 项 | 内容 |
|---|---|
| 新建 | `src/lib/listing-tag.ts`（v2 §6.2，推导方案）；`src/components/ui/key-tag.tsx`（v2 §6.4）；`src/components/listing-card-v3.tsx`（v2 §6.5）；`src/components/compare-tray.tsx`（v2 §6.9）；`src/lib/listing-axes.ts`（v1 §5.3，卡片要用） |
| 修改 | `portfolio-list.tsx`（438 行）：改用卡片 v3；选中状态写进 URL（`?pick=`）；用托盘替代原来的比较面板；新增列表视图；RC1 的筛选（搜索、成本上限、区域、出租方式、底线）收进「筛选」弹层，手机上从底部弹出。`listing-card.tsx`：被 v3 取代后删除 |
| 房签传递方式 | 由一个 `useListingTags()` hook 统一计算（输入 `getAllClientListings()`）并传给各页面，避免每个组件各算一遍、算出不同结果 |
| 验收 | 房源页与 v2 截图结构一致；房签在卡片、托盘、命令面板中编号和颜色一致；色弱模拟（Deuteranopia）下仍能靠编号区分；键盘可以完成「选择 → 托盘 → 比较」；`impeccable detect` 在房源页的问题数不高于基线 |
| 已知代价 | 推导方案下删除房源会导致后面的编号前移。在 K9 之前，于删除确认文案中补一句「编号会重新排列」 |

### K4 状态两轴与详情（2–2.5 天）

| 项 | 内容 |
|---|---|
| 修改 | `listing-detail-view.tsx`（572 行）：<br>• 头部改为大号房签 + 封面（`<ViewTransition>` 与卡片同名）+ `RentFigure`；<br>• 看房进度只读徽标 + 去留分段控件（写入路径为 `statusForDecision`，并显示 Toast 撤销）；<br>• 吸顶标签：概览 · 看房 · 照片 · 通勤 · 笔记；<br>• 「⋯」菜单收纳删除。<br>`listing-status-panel.tsx`：由分段控件取代后删除。`listing-delete-confirmation-dialog.tsx`：删除，改用 `ConfirmDialog`（v1 §5.12）。`viewing-log-workbench.tsx` 的 `handleViewingGroupChange`：拆为「记录看房（只写 `viewedAt`）」和「排除（只写 `status`）」 |
| 新建 | `src/components/rent-figure.tsx`（v2 §6.13）；`src/components/ui/toast.tsx`（v1 §5.14，样式改为夜色胶囊）；`src/components/ui/segmented-filter.tsx`（v1 §5.8） |
| 改价 | RC1 已经支持编辑，但没有保存「原价」。在 K9 之前，`RentFigure` 只在本次会话内显示删除线；是否持久化价格历史并入 D3/D4 一起评审 |
| Phase 11 回归 | 详情页标记已看后，看房页同步显示看后评分；排除一套没看过的房源后，`viewedAt` 仍为空；期待值与看后评分互不覆盖；看房页没有出现系统分 |
| 验收 | 卡片 → 详情的房签和封面过渡在 Chrome、Edge、Firefox 中可见，在 Safari 中可以直接跳转；开启减少动态效果时无过渡；删除对话框有焦点陷阱，并能把焦点还回原处 |

### K5 看房（3 天）

| 项 | 内容 |
|---|---|
| 拆分 | `viewing-log-workbench.tsx`（1,350 行）拆为：<br>• `viewing-log/use-viewing-log-data.ts`（数据与写入）；<br>• `viewing-log/agenda.tsx`（日程分组）；<br>• `viewing-log/viewing-row.tsx`（单行）；<br>• `viewing-log/viewing-drawer.tsx`（保留现有的焦点、Esc 和未保存守卫）；<br>• `viewing-log/today.tsx`。<br>拆分本身单独一个提交，**行为不变**，用 RC1 已有的浏览器回归脚本验证 |
| 新建 | `src/lib/viewing-agenda.ts`（v1 §5.15）；`src/lib/viewing-now.ts`（v2 §6.6）；`src/components/now-card.tsx`（v2 §6.7）；`src/components/route-line.tsx`（v2 §6.8） |
| 验房 | 复用 RC1 的 `listing-inspection-checklist.tsx` 的数据层，把界面改为全屏、一屏一项：三个大按钮 + 进度 + 「有隐患就拍照」。抽屉中只保留入口和摘要 |
| 导航链接 | 「导航过去」使用 `https://uri.amap.com/marker?position=…`。只有已确认坐标（`locationRef`）时才显示；否则显示「先确认位置」 |
| 颜色 | 删除看房页粉、绿、褐三种分组底色（95 处硬编码颜色中的大部分），改用 v3 变量和状态徽标 |
| 验收 | 用固定 `now` 跑日程分组与现在卡状态的单测（v1 §5.15 与 v2 §6.6 的用例）；390 首屏能看到现在卡和第一站；验房能单手完成；Phase 11 回归同 K4 |

### K6 快速筛一遍（1 天）

| 项 | 内容 |
|---|---|
| 新建 | `src/components/triage-deck.tsx`（v2 §6.11）；入口放在房源页标题区、今天页「等你处理」和首页 |
| 范围 | `status ∈ {draft, watching}`，没有约看时间，也没有看房时间 |
| 写入 | `statusForDecision`；「先放着」不写入任何数据；每一步撤销都写回原 `status` |
| 验收 | 按钮、键盘、滑动三种方式结果一致；桌面鼠标不触发滑动；Ctrl/⌘ Z 能撤销；全部筛完后返回房源页，计数正确 |

### K7 比较与地图（2 天）

| 项 | 内容 |
|---|---|
| 修改 | `compare-selected-listings-panel.tsx`（575 行，旧类 66 处，**全站最多**）：页头加入「调整比较房源」；不带参数打开时默认载入优先考虑的房源。`compare-table.tsx`（504 行）：<br>• 列头改为房签加标题加状态；<br>• 第一组为「我的看房结论」；<br>• 月租、面积加房签色条形和差额；<br>• 用「最低 / 最大 / 最短」小标签标出每行最优；<br>• 列头可以设为优先、排除或移出。<br>`rent-map-workbench.tsx` 与 `rent-map-canvas.tsx`：自己的房源用 xs 号房签标注，导入样本用价格标签 |
| 新增 | 「同一房间照片对比」：依据 RC1 照片的空间分类，在比较页选择房间后横向浏览；只读，不新增数据 |
| 验收 | 比较页 1440 与 v2 parts 截图结构一致；390 下「聚焦两套」仍可用；地图标注与列表的房签编号一致 |

### K8 迁移清零与收尾（4–5 天，与 K3–K7 穿插）

**迁移顺序**：按 RC1 实际的旧类和十六进制颜色数量从多到少排，每个文件一个提交，同时删除它所依赖的 `.hf-warm-scope` 覆盖规则。

| # | 文件 | slate/neutral | 十六进制 | 归属批次 |
|---|---|---|---|---|
| 1 | `compare-selected-listings-panel.tsx` | 66 | 0 | K7 |
| 2 | `listing-commute-panel.tsx` | 56 | 2 | K8（含「先去设置」死路改为 Notice 加链接） |
| 3 | `listing-detail-view.tsx` | 44 | 21 | K4 |
| 4 | `add-listing-form.tsx` | 37 | 1 | K8（含快速录入的实时识别片段） |
| 5 | `work-location-settings-panel.tsx` | 26 | 0 | K8 |
| 6 | `listing-viewing-record-panel.tsx` | 23 | 1 | K5 |
| 7 | `listing-notes-panel.tsx` | 21 | 1 | K8（主观分默认值改为空） |
| 8 | `settings-local-data-panel.tsx` | 18 | 5 | K8 |
| 9 | `listing-photo-panel.tsx` | 17 | 0 | K7 |
| 10 | `settings-photo-data-panel.tsx` | 15 | 1 | K8 |
| 11 | `compare-explanation-panel.tsx` / `listing-status-panel.tsx` / `location-suggestion-input.tsx` | 10 / 10 / 9 | — | K7 / K4（删除） / K8 |
| 12 | `viewing-log-workbench.tsx` | 0 | 95 | K5 |
| 13 | `contract-review-panel.tsx` / `-ai-explanation-panel.tsx` / `-ai-confirmation-panel.tsx` | 0 | 48 / 50 / 37 | K8（去掉嵌套卡片，风险等级用「图标 + 文字」） |
| 14 | `location-map-picker.tsx` | 2 | 35 | K8 |
| 15 | `app/page.tsx`（首页） | 0 | 21 | K8（按 D5 处理插画；有数据时显示今日概览） |

**其他事项**：
- **文案**：清理 `zh-cn.ts:439/498/548/754` 的 L1/L2 术语，按 v1 §3.7 的词汇表统一用词；边界声明每页只说一次。
- **收尾**：
  - 删除旧的 `app-nav.tsx`、`home-mobile-nav.tsx`、`listing-card.tsx`。
  - 确认 `grep -c hf-warm-scope globals.css` 为 0，`slate-|neutral-` 为 0，不同十六进制颜色 ≤ 25（只允许出现在变量文件中）。
  - 用 `impeccable detect` 做页面扫描，问题数应低于 K0 基线。
  - 运行 `impeccable-finish-reviewer` 独立评审，再由 `impeccable-documenter` 生成 `DESIGN.md`。

### K9 需评审的数据改动（PAUSE_FOR_REVIEW）

| 项 | 改动 | 兼容性设计 |
|---|---|---|
| `tagNo` 持久化（D3） | 在 Listing 上新增可选字段 `tagNo`；新建时取最大值加 1；老数据首次加载时按 `createdAt` 补齐，并写回一次 | 导入旧备份时缺少 `tagNo` 就补齐；导出时带上 schema 版本；清除时随房源一并清除；补导入兼容测试（旧版 phase-1、封装格式、裸键值三种格式） |
| 「已定下」（D4） | 新增 `status: "decided"`（或一个独立的 `decision` 字段，待评审）；其余房源归档（新增 `archivedAt`），可以恢复 | 导入时未知状态在写入前拦截；Phase 11 中「已定下」不意味着已看；看房页对已定下的房源保持只读 |
| 盖章与小结 | `SealedTag`、`DecisionSummary`（v2 §6.13）；小结只使用已有的 `createdAt` 和 `viewedAt` | 无新增数据 |
| 签约检查关联 | 只保存 `{ listingId, checkedAt, findingCount }`，不保存合同原文 | 接入设置页的导出、导入和清除 |
| 价格历史（可选） | `priceHistory: { rent, at }[]` | 同上；如果不批准，`RentFigure` 维持仅在会话内显示 |

---

## 6. 横向验收矩阵（每批都要过）

| 维度 | 标准 | 工具 |
|---|---|---|
| 构建 | lint 0 error、类型检查、build 全部通过 | npm 脚本 |
| 视口 | 1440 / 1024 / 768 / 390 无横向溢出 | ego-browser 测量 `scrollWidth` |
| 触控 | 交互元素 ≥44px，或有扩展点击区 | 页面测量脚本（沿用 v1 证据采集脚本） |
| 对比度 | 正文和占位符 ≥4.5:1；房签上的墨字 ≥4.5:1 | `impeccable detect` 加抽样计算 |
| 色彩无关 | 色弱模拟下靠编号仍能区分房源；状态都配有图标和文字 | DevTools 的 Rendering 面板 |
| 动效 | 每页最多一个精心设计的动效时刻；减少动态效果下保留状态变化、去掉位移 | 手动加录屏；收尾时由 `impeccable-motion-reviewer` 评审 |
| 性能 | 得意黑 ≤80KB；Logo ≤20KB；LCP 不劣于 K0 基线；CLS ≤0.05 | Lighthouse |
| Phase 11 | 看房页没有系统分；两种评分各自独立；排除不意味着已看；详情页与看房页一致 | RC1 浏览器回归脚本加新增用例 |
| 数据 | K0–K8 不改动任何存储键的结构；K9 走评审和导入兼容测试 | `local-data-import` 契约检查 |

---

## 7. 风险登记

| 风险 | 概率 | 影响 | 缓解 |
|---|---|---|---|
| 和 RC1 收尾并行，产生冲突 | 中 | 高 | 方案 A：等 RC1 定稿后再切分支 |
| `(app)` 路由分组移动目录，影响 RC1 的浏览器回归脚本路径 | 中 | 中 | URL 不变；回归脚本只依赖 URL；移动目录单独一个提交 |
| 看房工作台拆分引入回归 | 中 | 高 | 先做纯拆分，行为不变，用回归脚本验证，再改视觉 |
| 推导编号在删除后变化，用户困惑 | 中 | 低 | 删除确认文案提示；K9 持久化 |
| 字体子集遗漏汉字，回退成系统字体 | 中 | 低 | 子集脚本从 `zh-cn.ts` 的固定键中自动提取；构建时检查字形覆盖 |
| `ViewTransition` 在 Next 16 中仍是实验特性 | 低 | 低 | 只作渐进增强；关闭开关即可完全回退 |
| 房签色和品牌色争夺注意力 | 低 | 中 | 颜色只用在房签和封面上（v2 §8）；K3 验收时对比截图 |

---

## 8. 待负责人确认的事项（按阻塞顺序）

1. **D2**：同意在 RC1 定稿之后，从 `feat/china-renter-p0-p1` 切出 `feat/keytag-ui` 吗？这次改版算作 RC2 的扩展，还是单独作为 RC3？
2. **PRODUCT.md 草稿（§3.1）**：内容是否准确？确认后在 K0 落盘。
3. **D3**：K3 先用推导编号，可以接受吗？
4. **D5、D6、D7**：首页插画去留；「总体评分 → 看后评分」；「候选房源 → 房源」。这三项会影响 K2 和 K8 的文案，最迟在 K2 开始前确认。
5. **D4 与 K9**：需要单独评审，不阻塞 K0–K8。

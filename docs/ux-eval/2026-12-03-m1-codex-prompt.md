# 转交 Codex 的提示词（M1 金丝雀）

> 用法：把下面「---」之间的全部内容原样发给 Codex。

---

你在 HouseFolio 项目中实施「钥匙牌」改版的 **M1 金丝雀**：只改 `/portfolio`，验证房签体系、新外壳和房签编号数据层。方案和门禁已经全部评审通过，负责人已授权开工。

## 工作位置（严格遵守）

- 工作区：`E:/Projects/housefolio/.worktrees/keytag-ui`
- 分支：`feat/keytag-ui`（从附注 tag `rc1-20261203` 切出）。只在这个分支上提交；**不要**切换分支、rebase、修改 tag，也不要改动其他工作区。
- `node_modules` 是指向 `.worktrees/rc1-20261201/node_modules` 的目录联接，**不要**重新安装或删除它；需要新依赖时先 `PAUSE_FOR_REVIEW`。
- **不要**碰主仓库 `E:/Projects/housefolio` 的 `codex/home-ui-polish` 工作区，也不要碰任何 Phase 10 OCR 的工作区、runner、scratch 目录或证据。

## 开工前必读（按顺序）

1. `AGENTS.md` 和 `docs/architecture/2026-06-06-phase-11-viewing-log-harness-v1.0.md`（Phase 11 硬规则）
2. **任务包（你的工作说明书）**：`docs/ux-eval/2026-12-03-m1-codex-task-package.md`
3. 权威方案：`docs/ux-eval/2026-12-02-keytag-v3-execution-plan.md` 的 §1（已定决策）、§2（拍板结果）、§4 M1、§5（验收）
4. 保全清单：`docs/ux-eval/2026-12-02-g1-rc1-component-diff.md` 的 §2（外壳）、§3（房源页）、§12（评审定论）
5. 视觉目标：`docs/ux-eval/specimen-v3/portfolio.html`（`styles.css`、`shell.js`、`data.js`），以及截图 `docs/ux-eval/shots-v3/portfolio-1440-A.png`、`portfolio-390-A.png`、`portfolio-390-viewport-tray.png`、`portfolio-390-nopick-dock.png`。样张是**静态参考**，不要把它的 HTML 或 JS 直接复制进产品代码。

## 已经完成的部分（不要重做）

提交 `90e4bac`（任务包第 1 步）已经提供了数据层，你只**调用**它：
- `src/lib/keytag/tag-numbers.ts`、`src/lib/local-store/listing-tags.ts`：`ensureListingTags()`、`getListingTagMap()`、`getTagSummary()`
- `saveLocalListing()` 现在返回带 `tagNo` 的记录
- `listing.vetoReasons` 已经按 C3 优先级排好序
- `listing-axes.ts`：`deriveListingAxes`、`statusForDecision`、`portfolioSegmentCounts`
- `rent-display.ts`、`layout-word.ts`、`versioned-snapshot.ts`、`cover-url-cache.ts`

需要改变这些模块的行为时，先 `PAUSE_FOR_REVIEW`。

## 要做的事

按任务包 §2 的**第 2–8 步**依次实施，每步一个主题提交，提交信息用任务包给出的标题。

几条最容易做错的规则：
- 房签编号和颜色**一律**取自 `getListingTagMap()`，绝不用数组下标。外壳启动时先 `runLegacyMockListingCleanupOnce()`，再 `ensureListingTags()`。
- 得意黑**只用于**数字、符号、房签、品牌字和受控户型词（`layoutWord()` 的输出）。中文标题用系统黑体 700。字体子集 ≤20KB。
- 全站跳链目标统一为 `#main-content`：根 `layout.tsx` 的链接、首页、`(app)/layout.tsx` 的 `<main id>`、`globals.css` 的减少动效规则。
- 卡片：整卡可点；比较勾选框独立且 ≥44px；**没有**「⋯」，也没有删除入口；告警只显示 1 条，加静态「另有 N 项」；条件标签最多 3 个；卡片内不嵌 `<details>` 或弹层；真实月均只在与名义月租不同时显示；签约首笔留在卡片上。
- 手机端：顶栏为 搜索 · 「合同」 · 设置；选中房源后托盘**在 Dock 原位替换 Dock**，并且有可见的「✕ 清空」。
- 视图：默认卡片，记住用户上次的选择（`?view=list` 或 `sessionStorage`，**不新增持久化字段**）；390 下切换按钮容易看到。
- 删除只在详情页「更多」→ 共享 `ConfirmDialog`；删除 `listing-delete-confirmation-dialog.tsx`。
- 页面和组件**不得直接读写** localStorage 或 IndexedDB；所有新增的中文文案写进 `src/content/zh-cn.ts`。
- `/viewing-log`、`/compare`、`/rent-map`、`/contract-review` 的**页面主体保持 RC1 原样**（它们只会换上新外壳）。

## 停下来的条件

遇到以下任一情况，输出 `PAUSE_FOR_REVIEW`，说明原因，然后停下：
- 需要改动任务包 §3 白名单以外的文件；
- 需要改变数据层的行为、新增存储键或字段；
- 数据权威不清楚，或旧 JSON 导入的兼容性不确定；
- 涉及 OCR 或脆弱的共享状态；
- 样张和 G1 保全清单冲突（**以 G1 为准**，并报告冲突）。

## 每个提交都要通过

```bash
npm run typecheck
npm run lint      # 0 个错误；警告数不得超过基线 55
npm test          # 全部通过（起点为 112）
npm run build
```

这几项检查失败时，诊断并修复由本任务引起的问题，然后重跑。环境导致无法构建时，如实标记「未验证」，不得声称通过。

## 交付

1. `feat/keytag-ui` 上第 2–8 步的 7 个提交（不要 squash，也不要合并到其他分支）。
2. `docs/ux-eval/m1-delivery/`：
   - 1440 / 1024 / 768 / 390 四个视口下 `/portfolio` 的截图，包括 390 下托盘替换 Dock 的状态；
   - 任务包 §4 的打勾清单，每一项附截图名或测试用例名；
   - 4 个视口下的 `scrollWidth` 和 `clientWidth` 实测值；
   - lint 警告数与基线 55 的对比；
   - 偏差和未完成项（如实写，不要省略）。
3. 最后用一段话汇报：完成了什么、四项检查的结果、偏差、需要评审人决定的事。

---

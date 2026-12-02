# M1 任务包 · 「钥匙牌」金丝雀（只改 `/portfolio`）

交付对象：Codex
权威依据：[v3 执行方案](2026-12-02-keytag-v3-execution-plan.md) §1、§2、§4 M1、§5
**起点（已就绪）**：
- RC1 已锁版：附注 tag `rc1-20261203`（`d8a9108`，含 B1–B5、N16）。
- 分支 `feat/keytag-ui`，工作区 `E:/Projects/housefolio/.worktrees/keytag-ui`，从这个 tag 切出。
- **第 1 步已完成**：`90e4bac feat(keytag): persist tag numbers and keytag helpers`（G3 数据层，已变基到 tag 上；B5 冲突已经解决，只保留一处通知；`npm test` 112/112）。
- 负责人已授权开工。

> 按 AGENTS.md：页面和组件**不直接读写** localStorage / IndexedDB；用户可见的中文写进 `src/content/zh-cn.ts`；不碰 Phase 10 OCR 的任何东西。遇到以下情况输出 `PAUSE_FOR_REVIEW` 并停下：diff 超出 §3 的文件清单；数据权威不清楚；旧 JSON 导入兼容不确定。

---

## 1. 目标

在不丢失 RC1 任何房源页能力的前提下，把 `/portfolio` 换成钥匙牌体系，验证房签数据层和新外壳。其他页面只会换上新顶栏，**页面主体保持 RC1 原样**。

视觉目标：[specimen-v3/portfolio.html](specimen-v3/portfolio.html)，以及截图 `shots-v3/portfolio-1440-A.png`、`portfolio-390-A.png`、`portfolio-390-viewport-tray.png`、`portfolio-390-nopick-dock.png`。**中文标题用 A 方案（系统黑体 700）**。

---

## 2. 步骤（每步一个提交，按顺序）

| # | 提交 | 内容 | 依据 |
|---|---|---|---|
| 1 | `feat(keytag): persist tag numbers and keytag helpers` | ✅ **已完成**（`90e4bac`）。不要重做，也不要再应用补丁 | G3、G4 §11 |
| 2 | `feat(ui): v3 tokens, digit font subset, icons, logo` | v3 设计变量（旧 `--hf-*` 改为别名）；得意黑子集（只含数字、`¥,./#㎡+-−` 和受控词「一居…五居、开间、LOFT」），**≤20KB**，用 `next/font/local` 加载；统一 `Icon`；SVG 标志 | v2 §6.1、§6.3；B2；Q1 |
| 3 | `feat(shell): app route group, top bar, dock, skip link` | 新建 `src/app/(app)/layout.tsx`，把各路由目录移进去（URL 不变）；新顶栏、手机 Dock（手机顶栏：搜索 · 「合同」 · 设置）；**跳链统一为 `#main-content`**（`layout.tsx` 的链接、首页、`(app)/layout.tsx` 的 `<main id>`、`globals.css:332`）；页脚移到 `<main>` 外面，改用 `<footer>`；外壳的一次性启动 hook：先 `runLegacyMockListingCleanupOnce()`，再 `ensureListingTags()` | G1 §2；坑 2、3；B9；G4 补丁 1 |
| 4 | `feat(portfolio): key-tag cards, segments, tray, list view` | 见 §4 验收；卡片和房签的显示编号**一律**取自 `getListingTagMap()`；读取数据用 `createVersionedSnapshotStore` + `useSyncExternalStore`；封面用 `createCoverUrlCache` | G1 §3；G2 样张 |
| 5 | `feat(portfolio): delete only from detail via ConfirmDialog` | 详情页「更多」→ 共享 `ConfirmDialog`；删除 `listing-delete-confirmation-dialog.tsx`；房源卡片和列表行**不放**删除或「⋯」 | Q3；G1 §3.9 |
| 6 | `feat(settings): #search anchor and tag summary` | 底线区块加 `id="search"` 并默认展开；概览增加「房签编号 · 已分配 N 个 · 下一个 #M」（`getTagSummary()`）；清除确认的说明文字增加「清除后编号从 01 开始」 | G1 §12；G4 §6 |
| 7 | `feat(intake): toast with assigned tag number` | 用 `saveLocalListing` 的返回值显示「已收藏 · 07 号」 | G4 补丁 2 |
| 8 | `chore(copy): rename 候选房源→房源, 总体评分→看后评分` | 全部写在 `zh-cn.ts`；字段 `overallRating` 不变 | D6、D7 |

---

## 3. 允许改动的文件（超出即 `PAUSE_FOR_REVIEW`）

- 第 1 步已提交。后续步骤只能**调用**这些模块，不能修改其行为；如果确实需要修改，先 `PAUSE_FOR_REVIEW`：（`src/lib/keytag/*`、`src/lib/format.ts`、`src/lib/local-store/{listings,listing-tags,user-preferences,listing-lookup}.ts`、`src/lib/privacy/{backup-values,local-data-import}.ts`、`src/types/listing.ts`、`tests/{tag-numbers,keytag-pure,cost-and-fields}.test.mjs`）
- `src/app/globals.css`、`src/app/layout.tsx`、`src/app/page.tsx`（只改跳链和外壳接线）、`src/app/(app)/layout.tsx`（新）、各路由目录的**移动**（不改内容，只删除页面里重复的 `<AppNav />` / `<ComplianceFooter />` / 外层容器）
- `src/components/shell/*`（新）、`src/components/ui/{icon,key-tag,toast,segmented-filter}.tsx`（新）、`src/components/{listing-card-v3,listing-cover,compare-tray}.tsx`（新）
- `src/components/portfolio-list.tsx`、`src/components/listing-card.tsx`（M1 完成后删除）、`src/components/listing-card-cover-photo.tsx`（只有当另外 2 个调用方也改用 `ListingCover` 时才删除，否则保留）
- `src/components/listing-detail-view.tsx`（**只改**删除入口和对话框）、`src/components/listing-delete-confirmation-dialog.tsx`（删除）
- `src/components/settings-local-data-panel.tsx`、`src/components/decision-preferences-editor.tsx`（只加锚点、展开状态和概览一行）
- `src/components/add-listing-form.tsx`（只改保存成功的反馈）
- `src/components/app-nav.tsx`、`src/components/home-mobile-nav.tsx`、`src/components/compliance-footer.tsx`
- `src/content/zh-cn.ts`、`next.config.ts`（不需要就不改）、`public/fonts/*`、`public/brand/*`、`scripts/fonts/*`（字体子集脚本）
- 新测试文件

---

## 4. 房源页验收（逐项打勾）

**保全（G1 §3.4 的 20 项，按 §12 定论）**：
- [ ] 1 状态拆成两轴：看房进度角标 + 「优先」/「已排除」徽标；草稿显示「待补全」
- [ ] 2 整卡可点，进入详情（标题链接的 `::after` 覆盖整卡）
- [ ] 3 区域 · 地址，缺失时显示「位置待补充」
- [ ] 4 名义月租大号数字（得意黑只用于数字）；缺失时显示「租金待补充」（`rentDisplay`）
- [ ] 5 真实月均**只在与名义月租不同时**显示
- [ ] 6 签约首笔留在卡片上，与第 5 项同一行，允许折行（`flex-wrap`）
- [ ] 7 通勤分钟或「待补充」
- [ ] 8 换乘细节**不上卡片**
- [ ] 9 通勤来源只作为通勤数字的 `title` 提示，**不加图标**
- [ ] 10、11 面积、户型（户型用系统字体；封面受控词用 `layoutWord()`）
- [ ] 12 参考分弱化显示在末行（房源页允许；看房页不显示）
- [ ] 13 多地点通勤摘要
- [ ] 14 **1 条**最高优先级告警（`listing.vetoReasons[0]`，已经按 C3 排好序）+ 静态「另有 N 项」；不嵌展开层
- [ ] 15 条件标签最多 3 个，静态
- [ ] 16 参考分说明移到详情页；卡片上的参考分有 `title` 提示
- [ ] 17 `ListingCover`：先显示户型字封面，照片加载后淡入，没有布局跳动；内存缓存
- [ ] 18 比较勾选框：独立的 `label > input[type=checkbox]`，≥44px，`z-index` 高于整卡覆盖层；满 4 套时禁用
- [ ] 19 不单独放「查看详情」按钮
- [ ] 20 卡片上**没有**删除或「⋯」

**页面**：
- [ ] 分段：进行中 N · 优先 M · 已排除 K（`portfolioSegmentCounts`），默认「进行中」，没有「全部」；副标题「N 套在考虑（其中 M 套优先）」
- [ ] 5 种排序保留；筛选（搜索、成本上限、区域、出租方式、底线）收进「筛选」弹层，手机上从底部弹出
- [ ] 底线摘要 +「编辑」→ `/settings#search`（落点存在，而且区块默认展开）
- [ ] 卡片网格：≥1280px 三列，768–1279px 两列，<768px 一列；**列表视图**（每行 56–64px，列见 G1 §3.4；行尾不放操作）
- [ ] 视图切换：默认卡片；记住上次的选择（`?view=list` 或 `sessionStorage`，**不新增持久化字段**）；390 下切换按钮放在页头右侧，或者工具栏右侧有渐隐提示（A17）
- [ ] 选择写入 URL `?pick=`；最少 2 套、最多 4 套；删除房源后从选择中剪除
- [ ] 托盘：桌面浮在底部；手机**在 Dock 原位替换 Dock**；可见「✕ 清空」；单个移除；n/4 计数；4 种提示状态
- [ ] 状态保全：加载中、加载失败、空、筛选后为空、删除中、删除失败、比较提示 4 种状态
- [ ] 房签：两位数 44px，三位数 54px（按 `tag.label.length` 选宽度类）；色弱模拟下靠编号仍能区分

**数据与 Phase 11**：
- [ ] 从书签直接打开 `/viewing-log`、`/compare`、`/portfolio/[id]`、`/`，编号与房源页一致（外壳启动 hook）
- [ ] 导入旧备份（phase-1、封装、裸键值、RC1）后编号自动补齐；只导入房源时，本机旧计数器不会污染编号
- [ ] 看房页仍然不显示系统分；期待值 / 看后评分互相独立；排除不意味着已看（M1 没有改动看房页，回归用例必须仍然通过）

---

## 5. 硬门禁（每个提交都要过）

```bash
npm run typecheck
npm run lint      # 0 错误；警告数不超过锁版基线（55）
npm test          # 全部通过
npm run build
```

还有 ego-browser 实测：1440 / 1024 / 768 / 390 下 `scrollWidth === clientWidth`；可交互元素 ≥44px；跳链能到 `#main-content`；托盘、对话框有焦点陷阱和焦点还原。构建跑不了时，标记为「未验证」，不得声称通过。

---

## 6. 交付物

1. 分支 `feat/keytag-ui` 上 8 个主题提交。
2. `docs/ux-eval/m1-delivery/`：4 个视口的截图，§4 的打勾清单（每项附截图或用例名），lint 警告数对比。
3. 评审人做电脑 + 手机真机试用，通过后才放行 M2。

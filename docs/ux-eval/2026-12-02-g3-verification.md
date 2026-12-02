# G3 · 在 RC1 内验证修订后的代码

日期：2026-12-02
基线：RC1 `feat/china-renter-p0-p1@f949187`
验证工作区：`.worktrees/g3-verify-20261202`（已于评审通过后删除；完整改动保存在下方补丁中，可按 §4 复现）
完整改动：[`g3-verify/g3-rc1-verify.patch`](g3-verify/g3-rc1-verify.patch)（现为基于 `rc1-20261203` 的版本，`git apply` 到该 tag 即可复现；已作为 `feat/keytag-ui` 的提交 `90e4bac`）
性质：**验证代码，不是交付代码**。没有提交，也没有分支。M1 开工时，Codex 可以按这份补丁实现，也可以直接应用它。

---

## 1. 结果

| 检查 | 命令 | 结果 |
|---|---|---|
| 类型检查 | `npx tsc --noEmit` | ✅ 0 个错误 |
| 全部单测 | `npm test`（`node --test tests/*.test.mjs`） | ✅ **110 / 110 通过**（RC1 原有 64 个；新增 46 个：`tag-numbers` 33 个，`keytag-pure` 13 个） |
| Lint（改动和新增文件） | `npx eslint src/lib/keytag src/lib/local-store … tests/…` | ✅ 0 个问题 |
| 生产构建 | `npx next build` | ✅ 通过，11 个路由全部生成 |

**变异检查**：B5 的回归用例我先写过一版，结果去掉修复它照样通过（因为 `deleteListingCompletely` 前面的几个 helper 碰巧也会发通知）。改写后，用例直接测 `deleteLocalListing` 本身：去掉修复时用例**失败**，恢复后通过。其他用例都是固定输入、固定 `now`。

**时间**：所有时间相关的测试都使用固定的 `now = 2026-12-02 15:50`（周三，本地时间），代码里没有任何隐式的 `Date.now()`。

---

## 2. 修订清单（评审意见 → 代码 → 测试）

### 2.1 G4 `tagNo` 持久化（含评审人补的 4 个漏洞）

详细规格见 [G4 §11](2026-12-02-g4-tagno-review.md#11-评审定论与补丁2026-12-02)。G4 的 T1–T30 加上 T21b、T21c、T22b、T30b、P1、P2，全部有对应的用例并且通过。

### 2.2 纯函数（`src/lib/keytag/`）

| 评审意见 | 文件 | 修了什么 | 测试 |
|---|---|---|---|
| A6 漏了 `viewedWithoutTime` | `listing-axes.ts`、`viewing-now.ts` | 「已看」**只**由 RC1 的 `isListingViewed()` 判断；现在卡接收 `viewed: boolean`，不再自己读 `viewedAt` | 两轴用例、A6 用例 |
| A9 CSS 单位错误 | `triage-machine.ts` | `--dx` 传无单位数字；CSS 中用 `calc(var(--dx) * 1px)` | `dragStyleValue` |
| A10 跳卡与撤销竞态 | `triage-machine.ts` | 改为纯 reducer：打开时对队列做**快照**；动画进行中忽略一切输入；动画中不能撤销；撤销正好回到上一张 | A10 用例 |
| A13 `rent` 可选 | `rent-display.ts` | 缺失时返回 `missing`；真实月均**只在与名义月租不同时**返回（评审人对卡片第 5 项的定论）；签约首笔取 RC1 的 `initialCashflow` | A13 用例 |
| A14 输入法回车、编号查询 | `palette-query.ts` | `isComposing` 或 `keyCode === 229`（Safari）时不跳转；支持 `#7`、`07`、`7号`、全角 `＃7`；编号精确命中排在最前 | A14 用例 |
| A15 时间窗不一致 | `viewing-window.ts`、`viewing-agenda.ts`、`viewing-now.ts` | 共享常量 `VIEWING_ONSITE_WINDOW_MIN = 90`；边界前后 ±1 分钟，现在卡和日程的结论一致 | A15 用例 |
| A20 得意黑用于用户输入 | `layout-word.ts` | 只输出封闭词表（一居…五居、开间、LOFT），解析不出返回 `null`；与 G2 样张的 `data.js` 口径一致 | A20 用例 |
| C2 分段口径 | `listing-axes.ts` `portfolioSegmentCounts` | 进行中 = 未排除；优先 ⊂ 进行中 | 两轴用例 |
| C3 告警排序 | `veto-order.ts`；`listing-lookup.ts` | 在映射成文案**之前**稳定排序；新增派生字段 `vetoCodes`（不持久化）；卡片摘要 = 1 条 + 「另有 N 项」 | C3 用例（同时断言 RC1 原 push 顺序没变） |
| 坑 4 快照引用稳定 | `versioned-snapshot.ts` | 给 `useSyncExternalStore` 用：两次变更之间 `getSnapshot()` 返回**同一个引用**；变更版本号递增后才重新读取；最后一个订阅者离开时退订数据源 | 坑 4 用例 |
| 坑 4 / A11 封面内存缓存 | `cover-url-cache.ts` | 按 `listingId` 缓存 objectURL；并发请求共用一个 Promise；LRU 上限，淘汰时 `revokeObjectURL`；加载过程中失效时不写回旧图；`peek()` 支持重新挂载时首帧直接出图 | 封面缓存用例 |

### 2.3 没有在 G3 里写成代码的评审意见

| 意见 | 原因 | 去向 |
|---|---|---|
| A11 `ListingCover` 组件、A12 跳链、A16/A18 托盘替换 Dock、A19 印章位置 | 都是组件和样式层面的改动，正确性要靠渲染来检验；G2 样张已经画出来并实测过（跳链 `#main-content` 存在；勾选框 78×44；托盘清空按钮 44px） | M1 实现；验收脚本见 v3 §5 |
| `useSyncExternalStore` 的 React 接线 | 存储层已经验证；组件只有一行 `useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot)` | M1 |
| `ensureListingTags()` 的外壳接线 | 函数已经验证；接线位置是 `(app)/layout.tsx`，这个文件在 M1 才创建 | M1 |

---

## 3. 有意的行为变化（需要评审人知悉）

| # | 变化 | 影响 |
|---|---|---|
| 1 | `tests/cost-and-fields.test.mjs:125`：旧格式（phase-1）导入后，房源多了 `tagNo: 1` | 这是 G4 的设计目标（导入后补号）。原用例断言导入结果与原始数据完全相等，所以改了这 1 行期望值，**没有放宽任何断言** |
| 2 | `vetoReasons` 的顺序从 RC1 的 push 顺序（预算、通勤、水电、电梯、转租）变成 C3 优先级（预算、水电、转租、通勤、电梯） | 详情页、比较页的告警列表顺序随之改变。RC1 的 `evaluateListingVeto` 本身不变（已有测试仍然断言它的原顺序） |
| 3 | `deleteLocalListing` 现在会发出通知（B5） | 多一次 `housefolio-updated` 事件；订阅方重读时已经看不到被删除的房源 |
| 4 | `saveLocalListing` 返回值从 `void` 变成 `Listing \| undefined` | 现有两个调用方（新增表单、租金地图）都忽略返回值，不受影响 |

---

## 4. 复现

```bash
git -C E:/Projects/housefolio/.worktrees/rc1-20261201 worktree add --detach E:/Projects/housefolio/.worktrees/g3-check rc1-20261203
cd E:/Projects/housefolio/.worktrees/g3-check && git apply ../../docs/ux-eval/g3-verify/g3-rc1-verify.patch
npm ci && npx tsc --noEmit && npm test && npx next build
```

**补充（评审通过后）**：已并入评审人的 3 个 M1 补丁（P1–P3），测试 112/112；验证工作区已删除。补丁随后变基到 `rc1-20261203`（去掉了与锁版重复的 B5 改动和重复用例），作为 `feat/keytag-ui` 的第一个提交 `90e4bac`。`g3-verify/g3-rc1-verify.patch` 现在对应的是**基于 tag 的版本**。

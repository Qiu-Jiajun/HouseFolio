# G4 · 房签编号 `tagNo` 持久化评审

日期：2026-12-02　基线：RC1 `feat/china-renter-p0-p1@f949187`（`.worktrees/rc1-20261201`）
性质：评审方案。**不包含代码改动**。本文所有行号都来自 RC1 工作区。
评审状态：**2026-12-02 有条件通过**，5 问全部同意。评审人补的 4 个漏洞已经写进 §11，并且在 G3 中实现和测试（[G3 报告](2026-12-02-g3-verification.md)）。正文中凡与 §11 冲突的地方，以 §11 为准。
上游决定：评审人否决 D3 的推导方案（按创建时间推导编号），要求「一步到位持久化」，放在第一期的 `/portfolio` 金丝雀切片中完成。

> **按 AGENTS.md 触发 PAUSE_FOR_REVIEW 的原因**：本项改动会在本机数据中新增字段，并涉及旧备份导入的兼容。本文是供评审人复核的材料，评审通过后才允许实施。

---

## 0. 结论摘要

| 项 | 方案 |
|---|---|
| 存储位置 | `housefolio:listings` 每条记录上新增**可选**字段 `tagNo?: number`（正整数）。**不新增存储键** |
| 唯一性 | 在全部房源中唯一；**编号永不复用**，删除后留下空号，不回收 |
| 分配 | 新建时取 `max(已有 tagNo, 计数器) + 1`；计数器保存在用户偏好中（`housefolio:user-preferences` 的 `tagCounter`），这样删除最大号以后也不会把这个号再分出去 |
| 补齐 | 第一次加载、导入完成后：给没有 `tagNo` 的房源按 `createdAt` 升序（相同时比较 `id`）补号，然后**一次性写回** |
| 颜色 | `color = ((tagNo - 1) % 8) + 1`，**只在运行时推导，不存储** |
| 导入 | 带 `tagNo` 的备份按原样保留；缺少的补号；重号或非法值先在写入前修正，修正过程有确定的规则（§4） |
| 导出 | 记录里带上 `tagNo` 即可，`schemaVersion` **保持 1**（理由见 §5） |
| 清除 | 随 `housefolio:listings` 一起清除；计数器随用户偏好一起清除。**不需要新增清除路径** |
| 设置页查看 | `housefolio:listings` 的快照里本来就会显示 `tagNo`；另外在「本机数据概览」中加一行「房签编号：已分配 N 个 · 下一个 #M」 |
| 改动文件 | 6 个源文件和 2 个测试文件（§7） |
| 工作量 | 约 0.5–1 天，含测试 |

---

## 1. RC1 现状（与本方案相关的事实）

| 事实 | 位置 |
|---|---|
| 房源存放在 localStorage 的 `housefolio:listings` 中，是一个 JSON 数组 | `src/lib/local-store/listings.ts:5` |
| 读取时只检查是不是数组，**不逐项校验** | `listings.ts:7-24` |
| 新建房源写在数组**开头**（`[new, ...current]`），并写入 `updatedAt` | `listings.ts:26-39` |
| 编辑只接受白名单字段 `EditableListing`，其中**不包含** `tagNo`，所以编辑不会改动编号 | `listings.ts:49-71` |
| 删除只是从数组里过滤掉 | `listings.ts:77-87`；完整删除见 `listing-deletion.ts:11-24` |
| 新建房源有两个入口：新增表单、租金地图的「收藏」 | `add-listing-form.tsx:382-383`；`rent-map/data.ts:67-71` |
| 导出时把各个键原样快照下来，带 `schemaVersion: 1`、`version: "rc1"` | `privacy/local-data.ts:11-18, 83-116` |
| 清除时逐键 `removeItem`，然后发出通知 | `local-data.ts:138-147` |
| 导入识别 `schemaVersion` 只能是 1，`version` 只能是 `phase-1-local-demo` 或 `rc1`；兼容三种格式：`items` 快照、`data` 或 `localStorage` 封装、裸键值 | `local-data-import.ts:81-97, 114-119` |
| 导入时逐键调用 `normalizeBackupValue`，任何一行不合法就**整个导入取消** | `local-data-import.ts:133-139` |
| 导入**整键覆盖**；写入过程中出错会回滚已写的键 | `local-data-import.ts:162-194` |
| 房源导入校验字段白名单，未知字段**原样保留**（`{ ...row }`）；补默认值时 `createdAt: ""` | `backup-values.ts:48-65` |
| 多标签页同步：`storage` 事件加自定义 `housefolio-updated` 事件 | `change-events.ts:1-15` |
| 现有导入测试已经覆盖 `phase-1-local-demo`、`items` 快照、`schemaVersion: 99` 拒绝等情况 | `tests/rc1.test.mjs:84-97`、`tests/cost-and-fields.test.mjs:121`、`tests/contract-upgrade.test.mjs:181`、`tests/city-and-commute-details.test.mjs:60` |

**可以借力的地方**：`backup-values.ts` 对未知字段原样保留。所以 **RC1 现有版本**导入一份带 `tagNo` 的新备份时，不会报错，也不会丢掉编号。前向兼容是天然成立的。

---

## 2. 数据定义

```ts
// src/types/listing.ts —— Listing 上新增
/** 房签编号：正整数，在本机全部房源中唯一，分配后不变、不复用。运行时颜色 = ((tagNo-1)%8)+1 */
tagNo?: number;
```

```ts
// src/lib/local-store/user-preferences.ts —— UserDecisionPreferences 上新增
/** 已分配过的最大房签编号（只增不减），用于保证删除后不复用编号 */
tagCounter?: number;
```

**为什么字段是可选的**：
- 旧数据、旧备份、租金地图入口里都没有这个字段，所以它必须可选。
- 补号逻辑（§3.2）保证**界面层读到的房源一定带着 `tagNo`**。界面层通过下面的 `getListingTag(listing)` 取号，在类型上返回非空值；万一在补号之前就渲染，回退为按数组位置临时显示，不写回。

**为什么计数器放在用户偏好里，而不是新开一个键**：
- 不用新增存储键，可以直接复用用户偏好已有的设置页查看、导出、导入、清除链路（`local-data.ts:23`、`local-data-import.ts:6`）。
- `normalizeUserPreferences` 需要增加对 `tagCounter` 的校验（正整数，否则丢弃）。

---

## 3. 行为规则

### 3.1 分配（新建）

```ts
// src/lib/local-store/listing-tags.ts（新文件，业务层）
export function nextTagNo(listings: Listing[], counter = 0): number {
  const maxExisting = listings.reduce((m, l) => (isTagNo(l.tagNo) ? Math.max(m, l.tagNo) : m), 0);
  return Math.max(maxExisting, counter) + 1;
}
```

- **调用位置**：`saveLocalListing` 内部。在 `listings.ts:26` 写入之前，如果 `listing.tagNo` 不合法，就补上 `nextTagNo(...)`，同时把 `tagCounter` 更新为这个值。
- **两个新建入口都不用改**：新增表单（`add-listing-form.tsx:382`）和租金地图收藏（`rent-map/data.ts:67`）都经过 `saveLocalListing`，会自动获得编号。
- **编辑不能改编号**：`EditableListing` 白名单里本来就没有 `tagNo`（`listings.ts:49-52`），维持不变。

### 3.2 补号（迁移老数据）

```ts
export function backfillTagNumbers(listings: Listing[], counter = 0): { listings: Listing[]; counter: number; changed: boolean }
```

1. 收集所有合法且**不重复**的 `tagNo`。重复时，`createdAt` 较早的保留编号，较晚的视为没有编号。
2. 没有编号的房源按 `createdAt` 升序排序；`createdAt` 为空字符串（旧导入）时排在最前；仍然相同时按 `id` 排序。
3. 依次分配 `nextTagNo`。
4. 只有 `changed === true` 时才写回，并且**一次性写入整个数组**（复用 `listings.ts` 的写入加 `notifyListingChange`）。

**触发时机**：
- ~~房源页首次加载时~~ → **统一外壳**（`(app)/layout.tsx` 和首页客户端入口）每次页面加载调用一次，放在 `runLegacyMockListingCleanupOnce` 之后（§11 补丁 1）。
- 导入完成以后（§4）。
- `getAllClientListings()` **不触发写入**：读取函数不能有写入副作用。

**它是幂等的**：编号已经齐全的数据，第二次调用时 `changed === false`，不写入。

### 3.3 删除

- `tagNo` 随着房源一起被删除。`tagCounter` 保持不变，所以**编号不会被复用**。例如删除 07 号之后，下一套新房源是 08 号，而不是 07 号。
- 删除确认文案**不需要**再加「编号会重新排列」的免责说明（原 D3 推导方案需要，本方案不需要）。

### 3.4 显示

```ts
export type ListingTag = { no: number; label: string; color: 1|2|3|4|5|6|7|8 };
export function getListingTag(listing: Pick<Listing, "tagNo">, fallbackIndex: number): ListingTag
// label: no < 100 时补零到两位（"07"），≥100 时原样显示（"128"）
```

- 颜色**只在运行时推导**，不写入数据。以后如果调整色板，只需要改映射，不需要迁移数据。
- 编号一旦超过 99，房签宽度应该能容纳三位数。这在 G2 卡片样张中验证（评审人已经确认活跃房源通常不超过 20 套，所以这是边界情况）。

---

## 4. 导入兼容

### 4.1 三种旧格式与新格式

| 备份来源 | 结构 | `tagNo` | 处理 |
|---|---|---|---|
| ① `version: "phase-1-local-demo"`，`items` 快照 | `{version, items:[{key,exists,value}]}` | 没有 | `normalizeBackupValue` 放行（字段可选）→ 写入后补号 |
| ② 封装格式 | `{data:{…}}` 或 `{localStorage:{…}}` | 没有 | 同上 |
| ③ 裸键值 | `{"housefolio:listings":[…]}` | 没有 | 同上 |
| ④ RC1 快照（`schemaVersion: 1`、`version: "rc1"`） | `items` 快照 | 没有 | 同上 |
| ⑤ 本方案之后的新备份 | 与 ④ 相同 | **有** | 校验后保留原编号；有冲突时按 §4.3 处理 |

### 4.2 校验规则（加在 `backup-values.ts:48-56` 的房源分支）

- `tagNo` 可以缺失；如果存在，必须是 `Number.isInteger(n) && n >= 1 && n <= 9999`。`tagCounter` 使用**同一个**合法范围（§11 补丁 3）。
- **不合法的 `tagNo` 不会让导入失败**：删除这个字段，按「没有编号」处理，导入后补号。
  - 理由：编号是界面上的身份标识，不是用户输入的事实；为它取消整个导入的代价太大。
  - 与现有的 `sourceUrl` 兼容处理思路一致（`backup-values.ts:58-63`）。

`normalizeUserPreferences` 对 `tagCounter` 的处理：不在 `1..9999` 范围内的正整数就丢弃。

> 注意：这是**有意的差异**。现有的 `normalizeUserPreferences` 遇到非法值会直接抛错，导致整个导入失败（`user-preferences.ts:18-51`，例如城市代码非法）。`tagCounter` 是派生出来的保护值，丢弃后可以用「最大编号」重建，所以不值得因为它让导入失败。

### 4.3 导入后的整理（关键）

导入是**整键覆盖**（`local-data-import.ts:173-180`），所以导入后的房源集合就是备份里的集合，不会和本机原有的房源合并。整理步骤如下：

1. `applyHouseFolioLocalDataImportPayload` 写入成功后，调用 `ensureListingTags()`。
2. 计数器取 `max(备份中的 tagCounter, 导入房源中的最大 tagNo)`。**如果导入载荷包含 `listings` 但不包含 `user-preferences`**，先清掉本机旧计数器，再按导入房源自身的最大 `tagNo` 重建（§11 补丁 3，T21b）。
3. 有重号时，按 §3.2 第 1 步处理；缺号时补号。
4. 补号写回如果失败（例如存储空间已满），**不回滚整个导入**：界面用临时编号显示，下次加载再补。在设置页显示一条提示。

**补号放在导入之后，而不是之前**：导入函数的回滚只覆盖它自己写入的键（`local-data-import.ts:181-187`）。补号是一个独立、幂等、可以重试的步骤，放在导入之后，失败时不会影响已经导入的数据。

**多标签页**：补号写回会触发 `storage` 事件，另一个标签页会重新读取，读到的已经是带编号的数据。两个标签页同时第一次加载、同时补号的极端情况下，两边的结果是一样的（规则是确定性的，并且只依赖数据本身）。后写的一方覆盖相同的内容，不会出现冲突。

### 4.4 旧版程序读取新备份（向后兼容）

- **`tagNo`**：RC1 的 `backup-values.ts` 会原样保留房源上的未知字段（`backup-values.ts:57`），所以导入带 `tagNo` 的备份不会报错，编号也会保留在数据中（旧版只是不显示）。以后再升级到新版本时，编号仍然有效，不会重新排号。
- **`tagCounter`（已知的小缺口）**：RC1 的 `normalizeUserPreferences` 只保留它认识的字段（`user-preferences.ts:23`），所以**旧版本导入新备份时会丢掉 `tagCounter`**。
  - 后果：如果用户曾经删除过编号最大的那套房源（比如删了 12 号，计数器是 12，现存最大是 11），之后再回到新版本，计数器会从「最大编号 11」重建，下一套新房源会拿到 12 号，也就是**这一个号被复用了一次**。
  - 只有「新版导出 → 旧版导入 → 再回到新版」这条降级路径会触发，概率很低，影响也只是一个编号被复用。
  - **处理**：接受这个缺口，写进发布说明；不为它新开存储键。

---

## 5. `schemaVersion` 是否需要升级

**结论：保持 `schemaVersion: 1`，不升级。**

| 选项 | 后果 |
|---|---|
| 升级到 2 | RC1 的导入逻辑会把 `schemaVersion !== 1` 直接拒绝（`local-data-import.ts:114-116`）。这样用新版导出的备份，**在 RC1 上就无法导入**，平白制造一次不兼容 |
| 保持 1（推荐） | 新增的是**可选**字段，新旧版本可以互相读取；这正是 schema 版本号要保护的「可互读」状态 |

**什么时候才需要升级**：将来出现**必填字段**或者语义发生变化的字段（例如 K9 的 `decided` 状态，旧版本会把它当作非法状态拒绝），再整体升级，并且同时更新旧版的拒绝规则。这一点记入 K9 的评审材料。

---

## 6. 设置页查看

| 位置 | 内容 |
|---|---|
| 技术详情（现有的快照列表） | 自动包含在 `housefolio:listings` 中，不需要改动 |
| 本机数据概览（v1 §3.4 的易读概览区） | 新增一行：`房签编号 · 已分配 {N} 个 · 下一个 #{M}`；如果存在补号失败的情况，显示「有 {K} 套房源的编号待补，刷新页面后会自动补齐」 |
| 清除确认 | 不需要改动。清除房源时编号一并清除；清除后再新建，从 01 号重新开始，因为计数器也一起清掉了 |

**清除之后从 01 开始**是有意的设计：清除本机数据意味着「重新开始找房」，编号也应该重新开始。这一点写进清除确认的说明文字里。

---

## 7. 改动范围（实施时的白名单）

| 文件 | 改动 |
|---|---|
| `src/types/listing.ts` | `Listing` 新增可选字段 `tagNo` |
| `src/lib/local-store/user-preferences.ts` | `tagCounter` 字段与 `normalizeUserPreferences` 校验 |
| `src/lib/local-store/listing-tags.ts`（新文件） | `isTagNo`、`nextTagNo`、`backfillTagNumbers`、`ensureListingTags`、`getListingTag` |
| `src/lib/local-store/listings.ts` | `saveLocalListing` 内部自动分配编号；新增内部写回函数，供补号使用 |
| `src/lib/privacy/backup-values.ts` | 房源分支加 `tagNo` 校验，不合法时删除字段 |
| `src/lib/privacy/local-data-import.ts` | `apply...` 写入成功后调用 `ensureListingTags()` |
| `tests/tag-numbers.test.mjs`（新文件） | §8 的全部用例 |
| `tests/rc1.test.mjs` | 补充：导出快照中带 `tagNo` |

**不改的部分**：页面和组件不直接读写存储（遵守 AGENTS.md）；房源页只调用 `ensureListingTags()` 和 `getListingTag()`。

---

## 8. 测试用例清单

运行方式：现有的 `npm test`（`node --test tests/*.test.mjs`），与现有测试一样：用 `jiti` 加载 TS 源码，在 `beforeEach` 里用 `Map` 模拟 `window.localStorage`（参照 `tests/rc1.test.mjs:1-25`）。

### 分配与删除

| # | 场景 | 期望 |
|---|---|---|
| T1 | 空库中新建 3 套 | 编号依次为 1、2、3；`tagCounter = 3` |
| T2 | 删除 3 号后再新建 | 新房源是 4 号（不复用 3） |
| T3 | 删除 1 号后再看剩下的房源 | 2、3 号的编号**保持不变**（核心：编号不漂移） |
| T4 | 编辑房源（改标题、租金、地址） | `tagNo` 不变 |
| T5 | 从租金地图收藏一个房源 | 自动获得下一个编号 |
| T6 | 颜色映射 | 1 → 1、8 → 8、9 → 1、16 → 8 |
| T7 | 编号显示 | 7 → "07"、99 → "99"、128 → "128" |

### 补号与幂等

| # | 场景 | 期望 |
|---|---|---|
| T8 | 5 套没有编号的旧房源，`createdAt` 各不相同 | 按 `createdAt` 升序得到 1–5 号 |
| T9 | `createdAt` 为空字符串，与有日期的房源混在一起 | 空日期的排在最前，再按 `id` 排 |
| T10 | 一部分有编号（2 号、5 号），一部分没有 | 已有编号保持不变；缺号的从 6 号开始补，**不去填 1、3、4 这些空号** |
| T11 | 两套房源都是 3 号 | 较早创建的保留 3 号，较晚的改为下一个编号 |
| T12 | 编号已齐全时再次调用 `ensureListingTags` | `changed === false`，不写入 |
| T13 | `getAllClientListings()` 调用前后 | 存储内容不变（读取函数没有副作用） |

### 导入兼容

| # | 场景 | 期望 |
|---|---|---|
| T14 | 导入 ① `phase-1-local-demo` 的 `items` 快照（不带编号） | 导入成功；房源按 `createdAt` 补号 |
| T15 | 导入 ② `{data:{…}}` 封装 | 同上 |
| T16 | 导入 ③ 裸键值 | 同上 |
| T17 | 导入 ④ RC1 快照（不带编号） | 同上 |
| T18 | 导入 ⑤ 带编号的备份（3、7、12 号） | 编号**原样保留**；计数器至少为 12；下一套新建为 13 号 |
| T19 | 导入时某一行 `tagNo` 为 0、-1、1.5 或 `"3"` | 导入**不失败**；该行按没有编号处理并补号 |
| T20 | 导入的备份中有重复编号 | 按 T11 的规则修正 |
| T21 | 导入的备份中带 `tagCounter: 50`，但最大编号只有 12 | 下一套新建为 51 号（计数器只增不减） |
| T22 | `schemaVersion` 为 99 | 仍然被拒绝（现有行为不变） |
| T22b | 用户偏好中 `tagCounter` 为 -3 或 `"x"`，其他字段合法 | 导入**不失败**；`tagCounter` 被丢弃，按最大编号重建 |
| T23 | 导入时模拟补号写回失败 | 导入的数据保留；读取时显示临时编号；下次加载时补齐 |

### 导出、清除与设置页

| # | 场景 | 期望 |
|---|---|---|
| T24 | 导出 | 快照中的房源带有 `tagNo`；`schemaVersion` 仍为 1 |
| T25 | 先导出再导入（往返） | 编号完全一致 |
| T26 | 清除本机数据后新建房源 | 从 1 号开始 |
| T27 | 设置页的概览 | 「已分配 N 个 · 下一个 #M」中的数字正确 |
| T28 | 清空示例房源后，本机没有真实房源 | 计数器归零，下一套为 1 号（取决于第 5 问的答复） |
| T29 | 清空示例房源后，仍有真实房源 | 计数器不变 |
| T21b | 本机计数器 50；导入只含 `listings`（无编号、无偏好键）的 3 套房源 | 补号为 1、2、3，计数器为 3；其他偏好不变 |
| T21c | 备份 `tagCounter: 99999` | 丢弃；不产出非法编号 |
| T30 | 手动删光全部真实房源（不是「清空示例」）后刷新 | `ensureListingTags()` 面对空数组**不归零**计数器；下一套继续递增 |
| T30b | 「清空示例」归零时，偏好中没有其他字段 | 删除 `housefolio:user-preferences` 键，不留下 `{}` |
| P1 | 未补号前，以任意顺序读取房源 | 显示的编号和颜色一致，且与随后写回的编号相同 |
| P2 | `saveLocalListing` | 返回写入后的记录（带 `tagNo`）；新建一套只发出 **1 次**变更通知 |

---

## 9. 风险与回退

| 风险 | 缓解 |
|---|---|
| 补号写回时存储已满 | 不回滚导入，用临时编号显示，下次再补；设置页提示（T23） |
| 旧备份里的 `createdAt` 全为空，导致补号顺序看起来是随机的 | 按 `id` 作为次级排序，结果是确定的；用户可以接受，因为补号只发生一次，之后不再变化 |
| 用户希望自己调整编号 | **不支持**。编号是身份，不是排序。如果有需要，以后单独评审「重新编号」功能 |
| 回退 | 字段是可选的，计数器在用户偏好中可以忽略。回退代码后，旧版本仍能正常读取数据（多出的字段会被忽略） |

---

## 10. 请评审人确认

1. 编号**永不复用**，并且由计数器保护（§3.3），是否同意？
2. 不合法的 `tagNo` **不导致导入失败**，而是删除后补号（§4.2），是否同意？
3. `schemaVersion` **保持 1**（§5），是否同意？
4. 清除本机数据后，编号**从 01 重新开始**（§6），是否同意？
5. **示例看板与编号**（来自 G1 §9.1）：示例房源（`isDemo: true`）也会分配房签编号。用户点「清空示例」后，如果本机已经**没有任何真实房源**，是否把 `tagCounter` 归零，让用户的第一套真实房源从 01 开始？
   - 我的建议是**归零**：示例只是演示，不应该占用用户的编号。
   - 只要还有任何一套真实房源，就不归零，以免编号被复用。
   - 需要补测试：T28 清空示例后没有真实房源，下一套为 1 号；T29 清空示例后还有真实房源，计数器不变。

---

## 11. 评审定论与补丁（2026-12-02）

§10 的 5 问全部同意。评审人从源码中又查出 4 个漏洞，规格修订如下。G3 已经在 RC1 副本中实现，并通过测试（见 [G3 报告](2026-12-02-g3-verification.md)）。

| # | 漏洞 | 修订后的规格 | 实现位置（G3 验证代码） | 测试 |
|---|---|---|---|---|
| 1 | `ensureListingTags()` 只在房源页触发。用户从书签直接进 `/viewing-log`、`/compare`、`/portfolio/[id]` 或首页时，各页按自己的排序算临时编号，结果互相冲突 | 由统一外壳（`(app)/layout.tsx` 和首页客户端入口）的一次性启动 hook 调用，放在 `runLegacyMockListingCleanupOnce` 之后。**另外**，显示统一走 `getListingTagMap()`：它和写回用的是**同一条规则**（`buildListingTagMap` → `backfillTagNumbers`），所以就算还没写回、或者写回失败，每个页面显示的编号也相同，并且和最终写回的编号一致。原来的 `fallbackIndex`（按数组位置）**作废** | `lib/local-store/listing-tags.ts`、`lib/keytag/tag-numbers.ts` | P1、T13、T23 |
| 2 | `saveLocalListing` 返回 `void`，表单拿不到新编号来提示「已收藏 · 07 号」；写房源和写计数器各通知一次 | 返回写入后的 `Listing`；房源和计数器都静默写入，最后**只调用一次** `notifyListingChange()` | `lib/local-store/listings.ts`；`user-preferences.ts` 的 `writeUserPreferencesSilently` | P2 |
| 3 | 局部备份（只有 `listings`、没有 `user-preferences`）会继承本机旧计数器，导入的 3 套变成 51/52/53 号；`tagCounter` 没有上限 | 导入载荷有 `listings` 但没有 `user-preferences` 时，清掉本机计数器，再按导入房源重建；`tagCounter` 与 `tagNo` 共用 `1..9999` 范围（`isTagNo`） | `listing-tags.ts` 的 `reconcileTagsAfterImport`；`backup-values.ts`；`user-preferences.ts` | T21b、T21c、T22b |
| 4 | 缺少「手动删光」的回归用例；归零后可能留下空对象 `{}` | `ensureListingTags()` 对空数组不归零；只有「清空示例」调用的 `resetTagCounterIfNoListings()` 才会归零；偏好为空时删除键 | `listing-tags.ts`；`writeUserPreferencesSilently` | T30、T30b |

**改动文件白名单更新**（替换 §7）：

| 文件 | 改动 |
|---|---|
| `src/types/listing.ts` | `tagNo?`；派生字段 `vetoCodes?`（C3，不持久化） |
| `src/lib/keytag/tag-numbers.ts`（新） | 纯函数：`isTagNo`、`tagColor`、`tagLabel`、`nextTagNo`、`backfillTagNumbers`、`buildListingTagMap` |
| `src/lib/local-store/listing-tags.ts`（新） | `ensureListingTags`、`getListingTagMap`、`getTagSummary`、`resetTagCounterIfNoListings`、`reconcileTagsAfterImport` |
| `src/lib/local-store/listings.ts` | `saveLocalListing` 分配编号并返回记录；`writeLocalListingsSilently`；**B5**：`deleteLocalListing` 发出通知 |
| `src/lib/local-store/user-preferences.ts` | `tagCounter` 字段与校验；`writeUserPreferencesSilently` |
| `src/lib/privacy/backup-values.ts` | 非法 `tagNo` 删除字段 |
| `src/lib/privacy/local-data-import.ts` | 写入成功后调用 `reconcileTagsAfterImport` |
| `tests/tag-numbers.test.mjs`（新） | 33 个用例 |
| `tests/cost-and-fields.test.mjs` | 1 行：旧格式导入后的期望值加上 `tagNo: 1`（这是有意的行为变化，见 G3 §3） |

**B5 的连带说明**：B5 修复（`deleteLocalListing` 发出通知）在 RC1 锁版前的小 PR 中完成。上表把它列出来，是因为 G3 的测试依赖它。

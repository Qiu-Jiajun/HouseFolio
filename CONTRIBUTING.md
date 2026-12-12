# 参与 HouseFolio 共建

你可以从一个问题开始。当地租房提取要核对什么？合同里哪句话容易被误读？一个人看房时最想先检查哪几项？请把答案整理成可以复用的规则，真实的租房经历留在本机。

**一个主题，一份 JSON，一个 PR。** 更新现有条目只改对应的 JSON。添加新条目时，请在同目录的 `index.ts` 补上静态导入和注册。这个小改动让浏览器和本地工具都能找到文件。使用 UTF-8 无 BOM，无需添加依赖。

## 提交红线

- 禁止自动提取外部网页内容的脚本、页面选择器、站点引导和商业平台名称。
- 禁止提交真实房源、地址、链接、原始合同、实拍照片或含照片的截图。示例条款请自己编写。
- 禁止按小区、房源、房东、中介或品牌点名评价和列名单。请描述所有人都可以核对的事项。
- 禁止提交姓名、证件号、账号、联系方式、精确门牌、个人财务、工作地点和任何凭证。不要上传本机备份。
- 禁止断言法律责任、合同效力或诉讼结果。写明核对日期、需要追问的问题和适用范围。合同提示不替代执业律师的专业意见。

自动检查只覆盖常见形式。提交前请逐行查看改动和示例，有疑问就删去可识别的细节。

## 选一类内容开始

### 城市租房政策参考

从[城市目录](src/data/packs/cities/)选一个相近的文件，如[北京](src/data/packs/cities/010-beijing.json)。文件名采用 `<code>-<slug>.json`，城市编号按字符串保留前导零。

1. 使用 `packVersion: 1`，核对 `code`、`name`、`center`（经度在前）和 `districts`。保留现有城市顺序，新城市追加到 [RAW_CITY_PACKS](src/data/packs/cities/index.ts)。
2. 在 `policy` 中分别说明无房租房提取、全额提取需要核对的条件、供暖方式与费用、网签备案和居住证办理。给出 2 至 4 条当地通勤或居住核对建议。
3. 按 `YYYY-MM-DD` 更新 `lastVerifiedAt`。在 `sourceNote` 说明以当地住建部门和住房公积金管理中心最新公告为准。请在提单说明中提供公开核对依据，避免把易变的额度写成固定承诺。

### 合同共建规则

参考[续租与涨租示例](src/data/packs/contract-rules/community_auto_renewal_trap.json)。每份 `community_<slug>.json` 只处理一件事。

1. 文件名去掉扩展名就是 `id`。填写版本、类别、优先级和[已有依据编号](src/lib/contract/legal-basis.ts)。用一句话说明风险原因，再给出签约前可以直接问的问题。
2. 写一段简短的 `pattern`。优先使用有上限的匹配范围，最长 400 字符，`flags` 留空或填写 `i`。避免反向引用、后行断言、嵌套重复匹配。
3. 自带至少两条应命中的 `positiveExamples` 和两条不应命中的 `negativeExamples`。反例可只改变责任方、时间或前置同意条件。比如改变“自动延长”与“双方确认后延长”，检验规则能否区分。
4. 填写核对日期。在[规则注册表](src/data/packs/contract-rules/index.ts)同时登记文件和编号。测试会把正反例送入实际分段和匹配流程。遇到误报，请保留该反例并收窄匹配条件。

### 选房与验房配方

可从设置页导出纯规则配方，也可以复制[独居安全示例](src/data/packs/recipes/solo-safety-first.json)。使用 `<slug>.json`，将同名 `id` 注册到[配方目录](src/data/packs/recipes/index.ts)。保留 `format`、`recipeVersion`，填写名称、摘要、标签和核对日期。

| 内容 | 可填写范围 |
| --- | --- |
| 每月支出和通勤上限 | `maxMonthlyCost`、`maxCommuteMinutes` |
| 筛选条件 | `requireCivilUtilities`、`requireElevator`、`excludeSublease` |
| 通勤计算 | `commuteAggregationMode` 可选 `single_primary`、`dual_max`、`dual_sum` |
| 估算口径 | `housingFundFullForPublicRental`、`iitDeductionTier` |
| 验房与安全 | `focusInspectionIds` 使用[验房项](src/lib/viewing/inspection-checklist.ts)，`focusSafetyIds` 使用[安全项](src/lib/viewing/china-safety.ts) |
| 现场提醒 | `customChecklistReminders` 最多 8 条，每条不超过 100 字 |

前四行是 `preferencesPreset` 的完整许可范围。只写有意调整的条件。用虚构数据在设置页导入，检查差异预览、取消和确认，再对照详情与看房抽屉。清除重点只移除配方标记和提醒，已经确认的找房条件会保留。

## 本机验证

在项目根目录执行。首次安装先使用锁定的依赖。第一条测试命令只检查三类数据包，之后依次跑完整的四项工程门禁。

**Windows · PowerShell 7**

```powershell
npm.cmd ci
node.exe --test tests/wave8-city-packs.test.mjs tests/wave8-contract-rules-hub.test.mjs tests/wave8-recipes-and-governance.test.mjs
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

**macOS / Linux**

```sh
npm ci
node --test tests/wave8-city-packs.test.mjs tests/wave8-contract-rules-hub.test.mjs tests/wave8-recipes-and-governance.test.mjs
npm run typecheck
npm run lint
npm test
npm run build
```

请在 PR 中说明解决的问题、核对日期和验证结果。类型检查与静态检查应无错误，警告不超过 55 个，全量测试无失败或跳过，生产构建通过。验收示例见[双视口验证记录](docs/ux-eval/wave8-delivery/README.md)。

[返回首页](README.md) · [文档索引](docs/INDEX.md) · [公益承诺](PUBLIC_INTEREST_PLEDGE.md)

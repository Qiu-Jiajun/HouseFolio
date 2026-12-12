# Wave 2 任务回执

2026-12-09，分支 `feat/wave2-decision-and-contract`，起点 `41bb87e`。本轮包含 6 个本地提交。备份格式保持 `schemaVersion: 1`，沿用项目既有依赖。

## 提交清单与门禁矩阵

| Step | 提交 | 标题 | 文件数 | typecheck | lint 错误 / 警告 | test 通过 / 总数 | build |
|---|---|---|---:|---|---:|---:|---|
| 1 | 067d854 | `feat(decision): surface transit walking/fare costs, clarify dual_sum veto and retire 0-10 score focus` | 15 | 通过 | 0 / 55 | 147 / 147 | 通过 |
| 2 | 6aaac01 | `feat(compare): upgrade compare workbench into dimensional baseline-delta decision table` | 7 | 通过 | 0 / 55 | 149 / 149 | 通过 |
| 3 | 4351da4 | `feat(contract): strengthen China trap rules (2-month penalty, lantern inspection, fee splitting) and promise reconciliation` | 6 | 通过 | 0 / 55 | 152 / 152 | 通过 |
| 4 | 780dc6f | `feat(contract): persist structured contract review archives per listing with full backup and deletion coverage` | 8 | 通过 | 0 / 55 | 155 / 155 | 通过 |
| 5 | 015933a | `feat(contract): flatten contract review UI (Wireframe B), Modal AI confirm, reconciliation & one-page printable sheet` | 9 | 通过 | 0 / 55 | 155 / 155 | 通过 |
| 6 | 本回执所在提交 | `docs(wave2): update README and add wave2 delivery receipt` | 37 | 通过 | 0 / 55 | 155 / 155 | 通过 |

可用 `git log -1 --diff-filter=A --format=%h -- docs/ux-eval/wave2-delivery/README.md` 定位最后一条提交。四项门禁均通过 PowerShell 7 的 `npm.cmd` 执行；生产构建使用默认 20 个 worker。Step 3 和 Step 5 另行通过 `runContractReviewApiRouteChecks()`（mock）。

## 新增与修改测试

| 测试文件 | 变更 | 已通过的覆盖点 |
|---|---|---|
| [wave2-decision-metrics.test.mjs](../../../tests/wave2-decision-metrics.test.mjs) | 新增 4 项 | 零票价与缺值、22 日往返、800/801 米边界、双人合计与最长一方、预算以外的综合支出、AI 字段隔离、缺租排序、切换基准和有符号差额 |
| [compare-share-export.test.mjs](../../../tests/compare-share-export.test.mjs) | 新增 1 项 | 已知车费、超阈值步行与缺票价；既有 2–4 套房源隐私断言继续通过 |
| [contract-upgrade.test.mjs](../../../tests/contract-upgrade.test.mjs) | 更新 1 项、新增 1 项 | 19 条规则与 AI 路由输入守卫；2 个月及 200% 违约金、服务费不退、指定机构除螨、原价赔偿和拆费；规范合同反例零命中 |
| [contract-reconciliation.test.mjs](../../../tests/contract-reconciliation.test.mjs) | 新增 2 项 | 租金差额、押付、水电和免收费用；宠物禁令、免租期未提、转租与包宽带；清单追问脱敏 |
| [contract-review-archive.test.mjs](../../../tests/contract-review-archive.test.mjs) | 新增 3 项 | 按房源保存、更新、删房级联；剥离原文和额外字段、脱敏手机号与证件号、拦截非法记录；JSON/ZIP、缺键旧快照与 Wave 1 全空 ZIP |

## 集中浏览器实测

使用 `ego-browser` 访问当前工作树的本机生产构建。验收数据为三套合成房源与两处通勤锚点。下表按文档根元素的 `scrollWidth / clientWidth` 记录，单位为 CSS px；桌面普通页面的纵向滚动条占 15px。应用错误统计包含页面主环境的异常、未处理 Promise 拒绝及 `console.error`。逐页复核未发现同源资源 HTTP 错误。

| 页面和状态 | 1440 × 960 | 390 × 844 | 应用错误（桌面 / 手机） |
|---|---|---|---|
| 房源卡片 | [1425 / 1425](portfolio-1440.png) | [390 / 390](portfolio-390.png) | 0 / 0 |
| 房源详情 | [1425 / 1425](detail-1440.png) | [390 / 390](detail-390.png) | 0 / 0 |
| 基准差额对比 | [1425 / 1425](compare-1440.png) | [390 / 390](compare-390.png) | 0 / 0 |
| 签约检查 | [1425 / 1425](contract-1440.png) | [390 / 390](contract-390.png) | 0 / 0 |
| 设置与备份 | [1425 / 1425](settings-1440.png) | [390 / 390](settings-390.png) | 0 / 0 |
| 看房记录，抽屉关闭 | 1425 / 1425 | 390 / 390 | 0 / 0 |
| 看房记录，抽屉打开并撤销 | [1440 / 1440](drawer-toast-1440.png) | [390 / 390](drawer-toast-390.png) | 0 / 0 |

1. **决策表与分享**。从 #01 切至 #02 基准后，#01 的真实月均差额为 −¥830/月，含车费支出差额为 −¥786/月，首笔现金差额为 −¥15,320，通勤多 12 分钟。两端均测试只看不同项、双房聚焦与临时月预算。#01 的公交步行 960m 标出预警，月车费 ¥264；实际复制的微信摘要和下载的 840 × 2574 PNG 均含这些指标。[桌面基准](baseline-1440.png) · [手机基准](baseline-390.png) · [实际导出长图](wechat-export.png)
2. **双人合计与细节**。切到两人合计后即时显示上限口径，房源显示“甲工作点 35 分钟 + 乙工作点 40 分钟 = 合计 75 分钟”，命中 70 分钟上限。设置页可选择 JSON / ZIP，清除照片前提示先保存全量备份。抽屉 Toast 两端距视口底部均为 20px，未遮标题，撤销热区为 44px。[桌面通勤](dual-sum-1440.png) · [手机通勤](dual-sum-390.png) · [桌面照片弹窗](photo-confirm-1440.png) · [手机照片弹窗](photo-confirm-390.png)
3. **合同规则、承诺与 AI**。同一份五段测试合同命中 1 项高风险与 4 项需追问，覆盖指定机构除螨、拆分管理费及提前退租罚金。筛选后可展开依据。养宠、水电冲突，免租 7 天显示合同未写明。共享 Modal 中焦点在三个确认按钮之间循环，Esc 归还焦点。另一次显式确认走本机 mock，实际请求只有版本、语言、审读模式、脱敏条款及规则信号，未含房源 ID、实测手机号或前期口头承诺。[桌面风险](risk-1440.png) · [手机风险](risk-390.png) · [桌面对账](reconciliation-1440.png) · [手机对账](reconciliation-390.png) · [桌面预览](ai-preview-1440.png) · [手机预览](ai-preview-390.png) · [桌面确认](ai-modal-1440.png) · [手机确认](ai-modal-390.png) · [桌面模拟结果](ai-result-1440.png) · [手机模拟结果](ai-result-390.png)
4. **归档、详情与迁移**。强制刷新后合同输入框为空，绑定房源仍显示审读时间、计数、命中标题和冲突。详情页“前往合同检查”带入同一房源。两个视口分别走完 JSON 和 ZIP 的“导出 → 本机清空 → 导入”，共四次，恢复后的归档与导出前逐字段相同，文件中均未检出测试合同原文标记和手机号。[桌面归档](archive-1440.png) · [手机归档](archive-390.png) · [桌面详情](detail-archive-1440.png) · [手机详情](detail-archive-390.png)
5. **门店核对单**。勾选缺失项、规则追问、承诺冲突各一条，复制 Markdown、下载 .md、保存至房源均通过。验证打印按钮调用 `window.print()`，再用 Chromium 打印媒体生成 A4 PDF。所选 3 条及全选 18 条时两个视口均为 1 页，打印内容有房签、风险数、冲突和复选框，导航与输入区隐藏。[桌面打印样式](print-1440.png) · [手机打印样式](print-390.png)
6. **视口与热区**。上表各页均无根元素横向溢出，对比表在自身容器内横向滚动。对比基准、聚焦下拉框、预算输入、分享按钮和折叠开关均为 44px；合同筛选与 AI 确认按钮为 44px，风险行 47px，待办行 44–48px，备份导入按钮 45px。

## 偏差与风险说明

- 独立合同 API 检查首次遗漏 mock 环境变量，路由按配置返回 503。按既有契约设置 `CONTRACT_REVIEW_AI_PROVIDER=mock` 后复测通过。地图与 AI 使用本机模拟数据；未请求真实外部服务。
- 打印验证覆盖浏览器生成的 A4 页面，未调用操作系统打印对话框或实体打印机。样例中“留意”为 0，汇总条保留该等级。
- 设置页现有通勤锚点的“删除”按钮实测高度为 37px。这是既有控件，本轮新增和改造控件达到 44px 要求。

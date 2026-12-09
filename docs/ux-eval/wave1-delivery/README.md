# Wave 1 任务回执

基于 `6bc99a0`，交付分支为 `feat/wave1-field-and-backup`。照片保存在本机 IndexedDB。全量 ZIP 同时包含房源、联系人、口头承诺和原图，请将它作为私人备份保管。微信分享使用独立的字段清单。

## 提交与命令行门禁

每步运行 `npm.cmd run typecheck`、`npm.cmd run lint`、`npm.cmd test`、`npm.cmd run build`。生产构建使用默认 worker 配置。下表的 HEAD 指本回执首次提交时的文档提交，可用 `git log -1 --diff-filter=A --format=%h -- docs/ux-eval/wave1-delivery/README.md` 查询。

| 步骤 | 提交 | 标题 | 文件数 | typecheck | lint 错误 / 警告 | 测试通过 / 总数 | build |
|---|---|---|---:|---|---:|---:|---|
| 1 | `680e9ab` | `refactor(viewing): split viewing-log-workbench into modular subcomponents` | 8 | 通过 | 0 / 55 | 128 / 128 | 通过 |
| 2 | `668a7a2` | `feat(viewing): wire agenda, now card, two-axis status and site-wide key tags` | 16 | 通过 | 0 / 55 | 131 / 131 | 通过 |
| 3 | `c1bc87b` | `feat(inspection): add fullscreen one-handed inspection mode with defect photo capture` | 7 | 通过 | 0 / 55 | 131 / 131 | 通过 |
| 4 | `9b84b3f` | `feat(detail): staged detail layout, local-only contact/promises, and demo board onboarding` | 20 | 通过 | 0 / 55 | 136 / 136 | 通过 |
| 5 | `404a77d` | `feat(backup): add zero-dependency .housefolio.zip full archive with IndexedDB photos` | 13 | 通过 | 0 / 55 | 141 / 141 | 通过 |
| 6 | `6b9b4e8` | `feat(compare): add WeChat comparison share card image and text summary export` | 4 | 通过 | 0 / 55 | 144 / 144 | 通过 |
| 7 | `HEAD` | `docs(wave1): update README and add wave1 delivery receipt` | 32 | 通过 | 0 / 55 | 144 / 144 | 通过 |

## 自动化回归

| 新增测试文件 | 新增用例 | 实测覆盖 |
|---|---:|---|
| `tests/viewing-wave1.test.mjs` | 3 | 日程排序、分组、历史时间状态，已看与排除独立，翻牌持久化与撤销 |
| `tests/wave1-contacts-and-demo.test.mjs` | 5 | 联系字段的长度与空值、电话与微信、历史 JSON、比较模型和 AI 载荷脱敏、示例编号与工作点、普通和批量通知次数 |
| `tests/full-archive-zip.test.mjs` | 5 | STORE、DEFLATE、中文名、CRC、路径校验、两张照片与缩略图往返、MIME 与体积预检、恢复失败后的回滚和通知计数 |
| `tests/compare-share-export.test.mjs` | 3 | 2、3、4 套房的房签、小区、费用、缺项、底线与验房摘要，排除私人笔记、姓名、电话、微信和承诺 |

既有 128 项与新增 16 项全部通过。结构化备份沿用 `schemaVersion: 1`。

## 集中浏览器实测

2026-12-09，使用 ego-browser 访问本工作树的本地生产构建。五页均测量了文档根元素。桌面窗口为 1440 × 960，浏览器纵向滚动条占用 15 CSS px。手机窗口为 390 × 844。表内按 `scrollWidth / clientWidth` 记录。

| 页面 | 1440 × 960 | 390 × 844 | mock 配置下应用错误数（桌面 / 手机） |
|---|---|---|---:|
| /portfolio | [1425 / 1425](portfolio-1440.png) | [390 / 390](portfolio-390.png) | 0 / 0 |
| /viewing-log | [1425 / 1425](viewing-1440.png) | [390 / 390](viewing-390.png) | 0 / 0 |
| /portfolio/demo-sample-01 | [1425 / 1425](detail-1440.png) | [390 / 390](detail-390.png) | 0 / 0 |
| /compare（选择 01、02） | [1425 / 1425](compare-1440.png) | [390 / 390](compare-390.png) | 0 / 0 |
| /settings#backup | [1425 / 1425](settings-1440.png) | [390 / 390](settings-390.png) | 0 / 0 |

1. **示例与翻牌。** 从首页空库载入 4 套示例，编号 01–04。用历史 JSON 导入两套验收候选后，出现 5 套待筛队列。排除后撤销回到同一套，方向键跳过和优先、Ctrl+Z 均可用。翻牌操作按钮实测 44 px。清空示例后保留两套非示例房源及计数器 6；仅有示例时清空，再次载入从 01 开始。[4 套示例](portfolio-demo-1440.png) · [桌面翻牌](triage-1440.png) · [手机翻牌](triage-390.png) · [清空示例后](demo-cleared-390.png)
2. **今天、现在卡和两轴。** 到场房源出现在现在卡，日程显示今天及未安排分桶，已看分组默认折叠。390 下时间、01 房签与进度徽标同排。排除 01 后仍保留原计划，未产生已看时间，Toast 撤销可恢复。页面未显示系统评分或推算站间耗时。补充授权后，Step 7 将 Toast 放入活动模态抽屉。双视口分别点击抽屉内“已排除”再撤销，44 px 按钮可命中，抽屉保持打开，状态恢复为 `watching`，看房记录与操作前完全一致。卡片入口也再次通过。[手机日程行](agenda-row-390.png) · [手机抽屉撤销](drawer-undo-390.png) · [桌面抽屉撤销](drawer-undo-1440.png)
3. **全屏验房与隐患直拍。** 移动端三枚结果按钮各高 52 px。初始三枚为一致的中性底，选择隐患后只有该项改为实色。通过真实文件上传控件选择两张项目内 PNG，均经图片处理和真实 IndexedDB 写入，自动归类为 `defect`。清单共 10 项，总览可跳到第 10 项，详情和抽屉显示同一项隐患。[初始态](inspect-neutral-390.png) · [已选隐患](inspect-issue-390.png) · [桌面验房](inspect-1440.png)
4. **详情与联系人。** 390 下五个标签顶边相同、高度均为 44 px。四个通勤方式与计算按钮在两个视口均为 44 px。未看房源的签前核对、参考分默认折叠；已看优先房源的签前核对展开。详情保存三项联系人资料，抽屉读到同一姓名和承诺；抽屉修改承诺后在详情读回新值。拨打链接归一为 `tel:13800138000`。[桌面标签](detail-tabs-1440.png) · [手机标签](detail-tabs-390.png) · [通勤热区](detail-commute-390.png) · [本机联系人](detail-contacts-390.png) · [看房抽屉](viewing-drawer-390.png)
5. **全量 ZIP 往返。** 设置页五个锚点均存在，滚动偏移均为 80 px。下载实际 ZIP 大小 3,510,059 字节，导入确认显示 10 个结构化键、2 张照片、3,504,419 字节。分别通过设置页清除房源和照片后导入，同页照片统计从 0 自动刷新至 2。复核 6 套房源、预算和编号偏好、看房记录及照片分类与导出前相同。再次导出逐字节比较两张图片，1,518,087 和 1,986,332 字节均一致，原 ID、封面和分类保留。[导入确认](backup-preview-390.png) · [同页恢复结果](backup-restored-390.png)
6. **微信分享。** 两套房的对比表列头和展开摘要卡均显示 01、02 房签。摘要开关和两个分享按钮各高 44 px。复制后经系统粘贴回读 320 个字符，包含房签与小区，未出现测试姓名、电话或承诺。下载的 PNG 为 840 × 1636、241,996 字节。[摘要房签](compare-summary-1440.png) · [实际导出的 PNG](comparison-share.png)
7. **宽度与控制台。** 十组页面及视口组合均无横向溢出。用 `LBS_PROVIDER=mock` 复测，应用主上下文未捕获异常、被拒绝的 Promise 或 `console.error`，同源网络错误为 0。首次使用默认未配置的 LBS 时，详情页在两个视口各有一次通勤请求返回 503。浏览器扩展另有消息连接与 unload 策略日志。真实高德服务未验证。

## 偏差与验收边界

- 负责人另行批准在 Step 7 中一并修复原生 dialog 外部 Toast 无法点击的问题，仍为七个主题提交。

- 按批准的白名单增补，在 Step 4 引入通知批量合并，Step 5 复用。照片失败回滚同时恢复导入前的原图与结构化数据。Step 4 的两处照片写入通知用于实时更新详情标签计数。
- 现场拍摄使用项目内图片文件模拟文件选择；手机相机硬件、微信客户端内成品显示和真实高德路线未验证。测试使用独立本地站点的数据。
- 设置页的文件框与确认对话框支持 ZIP，启动导入的按钮仍沿用“导入 HouseFolio JSON”。单独清除照片的确认文案仍有“当前阶段无法恢复”，已有全量 ZIP 的恢复路径已实测通过。

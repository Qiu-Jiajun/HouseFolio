# HouseFolio

HouseFolio 是一个面向中国大陆年轻租客的本地优先私人找房决策管理工具。

它帮助用户把自己主动收集的候选房源、看房笔记、本机照片、通勤锚点和签约前合同文本组织成一个私有工作台，并通过通勤参考、基准差额比较、AI 辅助解释和合同风险提示，辅助完成“收集候选房源 → 看房比较 → 准备签约 → 检查合同风险”的租房决策链路。

HouseFolio 不是房源平台、中介平台、房源聚合平台、真房源认证平台，也不是 AI 法律服务平台。

- GitHub Repository: https://github.com/Qiu-Jiajun/HouseFolio
- Live Demo: https://house-folio.vercel.app/

<img width="1672" height="941" alt="温馨安静的猫咪午睡时光" src="https://github.com/user-attachments/assets/b7c15537-3478-4253-bb20-7f96303c0730" />

---

## Wave 4 跨端加密闪传与入住交割

**换设备时**，在发送端打开 `/settings#sync`，生成二维码。接收端可在同一站点扫码，或手动输入 6 位提取码和 8 位口令。先核对解密预览中的数据项数、照片数与体积，再确认替换。还原会覆盖接收端的全部记录和照片，先备份接收端新录入的内容。两端需要 HTTPS 或本机安全上下文，手机无法通过电脑的 `127.0.0.1` 地址访问电脑。

- 浏览器在本机将完整 ZIP（含 IndexedDB 照片）封装为 `HFENC1`。Web Crypto 使用 PBKDF2-SHA256 150,000 轮、随机 16 字节盐、12 字节 IV 和 AES-256-GCM。无需注册账号。提取码用于查找密文，解密口令只在配对链接的 `#k=` 片段中，接收页读取后立即清除片段。
- 获得完整链接或二维码的人可以解密。只在可信设备间展示，复制后注意清理剪贴板。中继每份限 25 MiB，10 分钟或 3 次拉取后失效，输错口令也会消耗拉取次数。发送端可以提前销毁中继副本，已下载的副本不受影响。
- 中继仅驻留单个服务进程。重启、跨实例或平台请求体限制都可能导致提取失败。此时可直接传输 `.housefolio.enc` 文件，在接收端选择该文件并输入**本次离线包口令**。每次下载都会生成独立口令，请分开保管，丢失后无法找回。离线文件没有中继的过期和下载次数限制。

**拿钥匙时**，打开房源详情的「概览」，填写租期、押金、交租日和提前通知天数，记录水电燃气表底、钥匙门禁和既有破损。上传的照片立即归入本机相册，勾选最多 20 张随存证打印。保存后，卡片和详情会显示「✓ 已定下」，原有找房状态保持不变。

- 保存后可打印《房屋入住交割现状存证单》或选择另存为 PDF。照片标注入库时间。导出的 `.ics` 包含入住、提前通知、到期与退押金核对，填写交租日后还会生成月度交租提醒。请在自己的日历应用中导入并核对提醒设置。
- 撤销「已定下」会保留相册原图。彻底删除房源会一并删除对应交割记录和照片。JSON 仅含结构化记录和照片引用，迁移照片请使用完整 ZIP 或加密包。

[Wave 4 交付回执与验证范围](docs/ux-eval/wave4-delivery/README.md)

## Wave 3B 租房净支出与现场核验

两套房挂牌租金相同，签约当天要付的钱和每月从工资账户支出的钱可能相差很大。在房源详情页填写面积、水电类型、供暖方式、租期、免租天数和杂项押金后，可以分别查看月均费用和签约首笔现金。商水商电按面积估算，壁挂炉燃气按供暖月折算，中介费按实际租期摊销。

在「设置 → 找房偏好」填写公积金可提额度、保租房全额提取选项、住房租金专项附加扣除档位和边际税率，对比表会显示政策抵扣后的月净支出与基准差额。公积金提取动用本人账户余额，税额与水电供暖支出均为估算。详情页「砍价沙盘」可组合降租、免租、费用减免和押付方式，分别计算月省、整租期节省和首笔少付的金额，复制谈判摘要后仍可查看原始挂牌条件。

看房抽屉和房源详情的看房页共用串串房 / 甲醛四问及合租核验记录。可记录通风和气味、是否能提供检测报告，以及卫浴、电表、费用分摊、保洁与签约主体。室友自由备注仅存本机。看房台、详情及全屏验房均可打开防逼单定金急救卡，复制可退意向金收据话术。设置页可查看填写套数，并用 JSON 或全量 ZIP 备份还原这些记录。

[Wave 3B 交付回执](docs/ux-eval/wave3b-delivery/README.md)

## Wave 3A 房源收集与图片识别

手机系统分享的标题、正文和链接可在 `/share-target` 本机解析。核对小区、月租、面积和户型后，可以一键创建草稿，也可以转入完整表单。详情页可复用同小区的公共条件，看房台可同时创建临时房签和今日约看。

新增房源和签约检查支持 JPG、PNG、WebP 图片。选择图片后，在本机拖动矩形遮住姓名、门牌、二维码等信息。确认时仅发送经 Canvas 缩放、烧录遮盖并重新编码的 JPEG。房源字段回填后需手动保存。合同文本可逐条对照原件，同时运行本机 19 条规则。

视觉服务使用独立的服务端环境变量。用 `VISION_AI_PROVIDER=mock` 可运行离线验收。连接兼容服务时设置 `VISION_AI_PROVIDER=openai-compatible` 与 `VISION_AI_API_KEY`，可选 `VISION_AI_BASE_URL`（默认 `https://api.openai.com/v1`）与 `VISION_AI_MODEL`（默认 `gpt-4o-mini`）。每 IP 每分钟最多 12 次。未配置时仍可手动录入。[Wave 3A 验收回执与截图](docs/ux-eval/wave3a-delivery/README.md)

## Wave 2 决策与签约

对比表可切换基准房源，按元/月、元、分钟和平方米展示差额。公交步行超过 800 米会提示；月车费按 22 个工作日往返估算，缺少票价时综合月支出显示待补充。双人合计展示两段单程时长和加法算式。微信摘要与长图同步显示已知车费及步行距离。

合同检查在本机核对房源条件与口头承诺，可展开每项风险的命中短语、规则依据和签前追问。刷新后可重看已归档的脱敏结论。设置中的 JSON 和全量 ZIP 均覆盖归档；删除房源时一并清除。合同正文与 AI 原始回复仅保留在页面会话中。[Wave 2 验收回执与双视口截图](docs/ux-eval/wave2-delivery/README.md)

## 1. Why HouseFolio

租客找房时，真正困难的往往不是“哪里有房”，而是：

> 我已经从多个渠道收集了一批候选房源，应该如何比较、记录、复盘，并在签约前尽量识别合同里的常见风险点？

现实中的找房资料通常散落在多个地方：

- 贝壳、58、小红书、豆瓣等平台链接；
- 微信聊天记录；
- 实地看房照片；
- 自己的备忘录；
- 地图里的反复通勤查询；
- 对房源优缺点的主观印象；
- 签约前拿到的租赁合同文本或合同照片。

HouseFolio 不试图再造一个新的房源平台，而是把用户已经主动收集到的候选房源整理成一个私人决策工作台。

它关注的问题是：

- 哪套房通勤压力更小？
- 哪套房资料更完整？
- 哪套房更值得继续看？
- 多套候选房源之间应该如何横向比较？
- AI 如何在不替用户决定的前提下，把结构化比较结果解释成人话？
- 签约前，合同中有哪些押金、违约金、维修责任、入室权、提前解约等常见风险点值得追问或确认？

---

## 2. Product Positioning

HouseFolio 的定位是：

> 本地优先的私人找房决策管理工具。

它面向的是已经在多个渠道看过房源、需要把候选房源组织起来进行比较的租客，而不是房东、中介或平台运营方。

### HouseFolio 做什么

- 管理用户自行收集的候选房源；
- 记录看房笔记、主观评分、状态和本机照片；
- 保存工作 / 学习地点，即通勤锚点；
- 在 `/rent-map` 选择工作地点 A 和可选 B，分别设定交通方式、出发时间与通勤上限。结果按交集达标、仅一方达标、超限和未测算分组，可从几何中点或房签扫描周边兴趣点。
- 选择一套房源作基准，比较每月住房成本、通勤车费、首笔现金和通勤时长；
- 支持 2–4 套候选房源横向比较；
- 用 L3 AI 对结构化比较结果做辅助解释；
- 在 Settings 中提供本地数据查看、导出、导入和清除能力；
- 使用签前合同助手检查条款，记录待追问事项，可按房源保存签前核对清单。

### HouseFolio 不做什么

- 不抓取第三方房源页面；
- 不搬运贝壳、58、小红书、豆瓣等平台内容；
- 不公开用户房源库；
- 不做房东端、预约看房、联系房东、中介撮合、佣金或保证金；
- 不认证真房源；
- 不宣传“避坑保真”；
- 不输出“最佳房源”“最优选择”“系统推荐”“推荐分”或“替你决定”；
- 不让 LLM 做评分、排序、筛选或房源真假判断；
- 不把合同助手包装成 AI 律师、法律审查系统或违法判定器；
- 不承诺合同审查无遗漏，不提供正式法律意见。

---

## 3. 从收集房源到签约

1. 在 `/settings#search` 选择找房城市，填写真实月成本、通勤时间等个人底线。双人通勤可按主要地点、两人最长或两人合计查看。
2. 在 `/portfolio/new` 录入候选房源。详情页按已知费用折算真实月均成本、单位面积成本和签约首笔支出。候选清单支持按房签编号搜索。
3. 在 `/viewing-log` 查看今日行程和现在卡，按房签核对房源。看房进度与去留决定分别保存，记录期待值或看后评分。详情页的采光、安静、装修可以分别留空，平均分只计算已填维度。清空三项再保存会删除该房源的三维评分记录。
4. 在 `/compare` 选择 2–4 套房源。本地表格和摘要显示小区线索。“只看不同项”可比较同一区内的不同小区。真实月成本严格超过已设预算上限时，才标记“超出预算上限”。确认调用 AI 后，地址字段仅传递是否已填写，房源标题使用匿名代号。
5. 在详情页用概览、看房、照片、通勤、笔记五个标签切换阶段。现场可开启全屏单手验房，逐项记录结果并直拍瑕疵照片。带看联系人与口头承诺仅存本机，详情和看房抽屉同步编辑。
6. 首页和房源空状态可载入四套示例房源。至少有五套尚待初筛的新收藏时，在房源页可用快速翻牌排除、跳过或优先，并可撤销上一步。
7. 对比页可在本机生成微信对比长图或复制摘要，分享内容限于选定房源的房签、位置、费用、通勤和看房概况。
8. 在 `/contract-review` 核对合同并整理签前追问。在 `/settings#backup` 下载含照片的全量 ZIP，或单独导出结构化 JSON。

---

## 4. Three-layer Architecture

HouseFolio 的核心架构是 L1 / L2 / L3 三层决策引擎。

### L1: LBS Layer

L1 负责空间关系和通勤相关能力。

当前已完成：

- 工作 / 学习地点，也就是通勤锚点，本地保存；
- `/portfolio/new` 与 Settings 的位置输入支持服务端高德 POI 候选；
- 录入预览、详情和租金地图共用默认公交出发时间。按上海日历取下一个周一至周五，缺省为 08:00。公交按工作日正常运营线路估算（不含站外排队限流），驾车按当前实时路况估算。更改偏好后可在详情页重算已保存结果。
- 详情页还支持手动计算步行、骑行参考通勤。
- `/api/lbs/commute/transit` 兼容型多方式服务端 route；
- `/api/lbs/poi/tips` 服务端 POI 输入提示 route；
- LBS provider 封装；
- commute-results 本地保存；
- Settings 可查看、导出和清除通勤相关本地数据。
- 地图展示本机候选房源的房签、双工作地点与几何中点。无前端地图 Key 或加载失败时使用可点击的本机坐标示意图。手机结果面板支持收起、半屏和全屏，地图页顶栏可以返回房源。
- 在地图或房源详情的通勤标签页主动扫描 500m／1000m 配套与噪音源。雷达展示本次检索的去重数量、最近距离与名称，模拟服务会标明来源。查询结果只在当前会话内缓存。
- 历史地图样本仍随本机备份往返。地图工作台已下线手传 JSON、示例下载与租金热力网格。
- 当前 Key 在北京公开地点实测可加载公交 30／60 分钟参考轮廓。轮廓方向为工作地点向外出发；上班筛选另按房源→工作地点逐点核算。

边界：

- 页面不直接调用高德 REST API；
- Web 服务 key 永不前端化；JS API key（`NEXT_PUBLIC_AMAP_JS_API_KEY`）为高德公开型凭据，以域名白名单 + securityJsCode 保护；
- 不把真实高德 Web 服务 key 暴露到前端；
- 原有文本位置输入仍可使用；租金地图在用户确认位置后保存必要坐标，并纳入 Settings 查看、JSON 备份／导入／清除；
- 通勤 route 只返回通勤摘要和不含坐标的地址识别摘要；
- POI 输入提示 route 只返回名称、区域、地址和 POI ID，不返回坐标；
- 原有通勤摘要与 POI 输入提示保持原行为；地图选点可使用坐标，Web 服务 key、原始响应与请求 URL 仍不返回客户端。
- 租金图只代表当前候选房源和导入样本；未接入北京全城实时挂牌库。公交 90／120 分钟及驾车连续区域轮廓的服务权限与精度仍待验证。

通勤选址地图的实现与实测记录见 [Wave 3C 交付回执](docs/ux-eval/wave3c-delivery/README.md)。

### L2: Algorithm Layer

L2 负责结构化比较、参考评分和规则计算。

当前已完成：

- Reference Score 参考评分；
- L1 commute-results 接入 L2；
- Comparison model layer；
- `buildComparisonInputs()`；
- Portfolio 选择 2–4 套房源；
- `/compare` route；
- `CompareTable` 横向对比表；
- 缺失字段与风险信号 tag；
- Compare product polish；
- Compare browser regression。

边界：

- Reference Score 只是参考评分；
- 只用于辅助比较；
- 不代表最终推荐；
- 用户仍可根据硬性条件一票否决；
- 不把 L2 写成推荐系统；
- 不用 LLM 做评分、排序或筛选。

### L3: AI Layer

L3 负责解释、总结和 checklist，不负责计算和决策。

当前已完成：

- 静态 L3-facing explanation panel；
- AI compare explanation types；
- redacted input builder；
- mock AI provider；
- DeepSeek provider layer；
- provider selection；
- AI confirmation UI；
- session-only AI output；
- AI output clear control；
- 真实 provider 的安全边界和 missing-config path；
- 真实 DeepSeek 演示链路的阶段性验证。

边界：

- L3 只能解释 L2 comparison 结果；
- 不做评分；
- 不做排序；
- 不做筛选；
- 不替用户决定；
- 不判断房源真假；
- 不输出“最佳房源”“最优选择”“系统推荐”“推荐分”或“替你决定”。

---

## 5. 签前合同检查

粘贴合同，或在本机读取 TXT、MD、DOCX 和带文字层的 PDF。校对文本后，19 条本地规则提示提前退租违约金、指定机构保洁、原价赔偿与拆分管理费等签前问题。绑定房源后可核对月租、押付、水电、杂费和看房时记录的口头承诺。结构化结论与签前待办可按房源保存，核对单支持打印和 Markdown 导出。用户可在查看外发范围后请求 AI 辅助解释，最终签约决定由租客作出。

## 6. 房签与导航

Keytag M1 为候选房源分配本机房签编号，可从搜索面板按 `#编号` 定位房源。桌面支持卡片和列表，手机提供底部导航和筛选弹层。看房记录与详情按 `listingId` 共用同一房源档案。[M1 验收记录](docs/ux-eval/m1-delivery/README.md)

---

## 7. Routes

当前主要 routes：

| Route | Status | Purpose |
|---|---|---|
| `/` | Done | 首页与项目入口，已完成 Phase 8A 视觉改版 |
| `/demo` | 兼容 | 跳转首页 |
| `/viewing-log` | Done | 看房计划与记录 |
| `/rent-map` | Done | 双人通勤交集、房签地图与兴趣点雷达 |
| `/portfolio` | Done | 候选房源管理 |
| `/portfolio/new` | Done | 添加候选房源 |
| `/portfolio/[id]` | Done | 房源详情 |
| `/compare` | Done | 多房源横向比较 |
| `/settings` | Done | 本地数据权利与设置 |
| `/api/lbs/commute/transit` | Done | 服务端 LBS 多方式通勤计算兼容 route |
| `/api/lbs/poi/resolve` | Done | 查找候选位置 |
| `/api/lbs/rent-map` | Done | 候选房源位置及路线查询 |
| `/api/lbs/poi/radar` | Done | 500m／1000m 配套与噪音源查询，每 IP 每分钟 30 次 |
| `/api/ai/listing-intake-parse` | Done | 解析脱敏房源文本 |
| `/api/ai/contract-review-explanation` | Done | 解释合同关注事项 |
| `/api/lbs/poi/tips` | Done | 服务端高德 POI 输入提示 route |
| `/api/ai/compare-explanation` | Done | AI 辅助解释 route，支持 provider selection |
| `/contract-review` | Done | 合同风险提示助手 |
| `/api/ai/vision-extract` | Done | 房源截图与纸质合同打码识别、人工校对 |
| `/manifest.webmanifest`、`/share-target` | Done | 系统分享入口、本地草稿 |

---

## 8. Privacy and Data Boundary

HouseFolio 采用本地优先设计。

当前本地数据包括：

- `housefolio:listings`
- `housefolio:listing-notes`
- `housefolio:listing-ratings`
- `housefolio:listing-status-overrides`
- `housefolio:work-locations`
- `housefolio:commute-results`
- `housefolio:lease-handovers`（按房源 ID 保存入住交割记录）
- IndexedDB 中的本机照片数据

当前 AI 输出：

- 不进入 localStorage；
- 不进入 Settings export；
- 不进入 AI history；
- 不持久化；
- 刷新后消失；
- 用户可清除当前 session 内的 AI 输出。

照片边界：

- 本机保存；
- 不默认上传云端；
- 不默认进入 AI；
- 对比页可读取本机封面和照片数量；
- 不公开展示；
- 不作为 Demo 素材对外搬运。

视频边界：

- 看房视频是合理的长期资料类型；
- 当前不实现视频存储；
- 当前不实现视频播放器；
- 当前不做 AI 视频分析；
- 当前不进入 Compare。

合同文本边界：

- 合同文本属于高敏资料；
- 第一版应默认本地优先；
- AI 调用前必须提示用户确认；
- OCR 后必须让用户校对文本；
- 不默认上传身份证、房产证、签字页等敏感材料；
- 不长期保存 AI prompt 原文。

---

## 9. Technical Highlights

当前技术栈与工程亮点：

- Next.js 16；
- TypeScript；
- Turbopack build；
- localStorage 本地结构化数据；
- IndexedDB 本机照片存储；
- `lib/local-store` 数据封装；
- `lib/storage` provider 封装；
- `lib/lbs` provider 封装；
- `lib/algorithm` comparison model；
- `lib/ai` provider boundary；
- mock AI provider；
- DeepSeek provider layer；
- API route contract check；
- browser manual regression；
- Windows + PowerShell 稳定开发流程。

架构原则：

- 页面和 UI 组件不得直接绑定平台 SDK；
- L1 通过 `lib/lbs`；
- L2 通过 `lib/algorithm`；
- L3 通过 `lib/ai`；
- 本机照片通过 `lib/storage`；
- 本地结构化数据通过 `lib/local-store` / `lib/privacy`；
- 后续迁移到国内云、国内 PostgreSQL、国内对象存储或国内模型 API 时，应尽量只替换 provider 层。

---

## 10. 当前版本与验收

RC1 已支持 12 城找房、费用折算、个人底线、双人通勤和 18 条合同规则。Wave 0 在 Keytag M1 上修复本地对比、公交出发基准和可空主观评分，沿用现有 JSON 备份版本。本分支交付与公网部署分别验收。[Wave 0 回执及截图](docs/ux-eval/wave0-delivery/README.md) · [RC1/RC2 方案](docs/architecture/2026-12-01-housefolio-rc1-rc2-execution-plan.md)

全部 8 个 POST 入口均按路由和 IP 在进程内执行一分钟固定窗口限流。比较解释和合同解释各 15 次，房源文本解析 20 次，图片识别 12 次，通勤及位置解析各 30 次，位置建议 60 次，租金地图 40 次。入口超限返回 HTTP 429、`Retry-After` 和 `Cache-Control: no-store`。租金地图每批最多算 30 个地点，遇到 429 即中止当批。多实例部署的配额按实例分别计数。

## 11. 本地开发

在目标工作树的 PowerShell 7 中启动开发服务：

```powershell
npm.cmd run dev
```

验证命令使用仓库已有依赖：

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

服务配置见 [.env.example](.env.example)。结构化备份覆盖房源、偏好、看房记录等本地数据。照片文件保存在 IndexedDB，迁移设备时可在设置中导出 `.housefolio.zip`，归档包含原图、已有缩略图、封面标记、照片分类和结构化记录。历史 JSON 继续使用原导入流程。[Wave 1 回执与截图](docs/ux-eval/wave1-delivery/README.md)

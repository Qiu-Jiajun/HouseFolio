# Wave 3A 交付回执

2026-12-09，在 `feat/wave3a-intake-and-vision` 上从 `9e9e9a1` 开始实施。所有提交保留在本地。图片只在用户确认时上传，识别出的房源进入待核对表单，纸质合同进入当前页面的正文编辑框。

## 提交与命令行门禁

| Step | 本地提交 | 主题 | 文件数 | typecheck | lint 错误 / 警告 | test 通过 / 总数 | build |
|---|---|---|---:|---|---:|---:|---|
| 1 | `7f72d8d` | `feat(intake): strengthen multi-platform parser, add 10-corpus benchmark, share-target and clone helpers` | 5 | 通过 | 0 / 55 | 158/158 | 通过 |
| 2 | `3a9543e` | `feat(vision): add rate-limited multimodal vision extraction API and client-side EXIF-stripping redaction helper` | 8 | 通过 | 0 / 55 | 163/163 | 通过 |
| 3 | `20fad0d` | `feat(vision): add interactive privacy-masking modal and wire screenshot & paper-contract vision extraction` | 5 | 通过 | 0 / 55 | 163/163 | 通过 |
| 4 | `031a238` | `feat(pwa): add web app manifest, /share-target quick draft landing, 10s same-community clone & settings polish` | 12 | 通过 | 0 / 55 | 165/165 | 通过 |
| 5 | 本回执所在提交 | `docs(wave3a): update README and add wave3a delivery receipt` | 36 | 通过 | 0 / 55 | 165/165 | 通过 |

每步使用 PowerShell 7 运行 `npm.cmd run typecheck`、`npm.cmd run lint`、`npm.cmd test`、`npm.cmd run build`。使用构建默认 worker 数。完整历史可由 `git log --reverse --oneline 9e9e9a1..HEAD` 复核。

## 回归测试

| 文件 | 通过的核心用例 |
|---|---|
| `tests/intake-corpus-benchmark.test.mjs`（新增） | 10 条平台风格语料的小区、月租、面积和户型同时命中 **10/10**。校验标题与脱敏预览、分享 URL 协议与去重、字符上限、克隆字段白名单。 |
| `tests/vision-extract-route.test.mjs`（新增） | 400/413/415/502/503、单图 2 MiB 与总包 6 MiB、模式/城市/图数/键、两种 mock、安全清洗模拟上游恶意或含隐私字段的结果、24,000 字截断、图片尺寸与反向打码、HEIC 拒绝。 |
| `tests/rate-limit.test.mjs`（更新） | 视觉路由同一 IP 第 13 次响应 429，校验精确响应体、重试时间、剩余配额、no-store 与其他 IP 判定。 |
| `tests/wave3a-share-and-clone.test.mjs`（新增） | manifest 的 GET 分享目标与图标、房签递增、源房源与承诺隔离、两项写入恰好一次通知。 |

语料参考贝壳、链家、自如、小红书、豆瓣、闲鱼、微信群、安居客、泊寓和我爱我家的分享格式构造，所有联系方式均为测试数据。命中率仅描述这十条样本。

## 集中浏览器实测

使用 `ego-browser` 操作本机生产构建，视觉服务与 LBS 均配置为 mock。双视口分别为 1440 × 960 和 390 × 844。表内数值为文档根元素的 `scrollWidth / clientWidth`，桌面出现原生滚动条时可用宽度为 1425px。

| 页面 | 1440 | 390 | 操作与截图（按桌面、手机排列） |
|---|---:|---:|---|
| `/portfolio/new` | 1425/1425 | 390/390 | 鼠标与触摸分别拖拽、撤销、重涂。确认时显示压缩大小，返回 6200 元、54㎡、1室1厅。在点击保存前房源数保持不变，手动保存分别获得 #01、#02。打码 [1440](listing-mask-1440.png) · [390](listing-mask-390.png)，确认 [1440](confirm-1440.png) · [390](confirm-390.png)，回填 [1440](new-filled-1440.png) · [390](new-filled-390.png)。 |
| `/contract-review` | 1425/1425 | 390/390 | 在既有条款后以空行追加三条识别文本，立即运行 19 条本地规则，两个视口均命中 1 条且显示原件校对提示。打码 [1440](contract-mask-1440.png) · [390](contract-mask-390.png)，结果 [1440](contract-result-1440.png) · [390](contract-result-390.png)。 |
| `/manifest.webmanifest`、`/share-target` | 分享页 1440/1440 | 分享页 390/390 | manifest 返回 HTTP 200，GET 的 title/text/url 配置正确。带贝壳与小红书参数的分享均可进入完整预填表单，或直接保存草稿 #03、#05。无参显示手机分享引导。manifest [1440](manifest-1440.png) · [390](manifest-390.png)，无参 [1440](share-empty-1440.png) · [390](share-empty-390.png)，草稿 [1440](share-draft-1440.png) · [390](share-draft-390.png)，完整表单 [1440](share-full-1440.png) · [390](share-full-390.png)。 |
| `/portfolio/[id]` | 1425/1425 | 390/390 | 给源房写入口头承诺后，复用清河家园的公共条件，新填 5100 元与 6 楼，生成 #04、#06。原面积、链接及看房记录未复制。克隆 [1440](clone-1440.png) · [390](clone-390.png)，完整表单 [1440](clone-full-1440.png) · [390](clone-full-390.png)，新房源 [1440](clone-detail-1440.png) · [390](clone-detail-390.png)。 |
| `/viewing-log` | 1425/1425 | 390/390 | 手输小区，勾选今日约看创建 #07、#08。每次只收到 1 次更新，列表即时出现，均可打开抽屉和单手验房。临时录入 [1440](temp-1440.png) · [390](temp-390.png)，日程 [1440](viewing-today-1440.png) · [390](viewing-today-390.png)，抽屉 [1440](temp-drawer-1440.png) · [390](temp-drawer-390.png)，验房 [1440](temp-inspect-1440.png) · [390](temp-inspect-390.png)。 |
| `/settings#anchors` | 1425/1425 | 390/390 | 对实际工作点的删除按钮测得 44px。[1440](settings-anchors-1440.png) · [390](settings-anchors-390.png)。 |

### 上传边界与热区

将项目已有的房源及合同测试截图转为 924 × 2000 JPEG 并写入可检出的 EXIF 标记。实测检查浏览器发给本地视觉 API 的请求，四次均返回 200 和 `X-HouseFolio-AI: mock`。发送图均为 739 × 1600，不含 EXIF 标记。已遮盖中心像素的 RGB 为 (24, 27, 20)，与遮盖色 (24, 26, 20) 的差异来自 JPEG 编码。

| 实际 JPEG 字节数 | 1440 | 390 |
|---|---:|---:|
| 房源 | 81,157 | 81,010 |
| 合同 | 129,088 | 128,857 |

打码弹窗的文件选择、图片切换、撤销、清空、删除、确认和取消，以及分享操作、克隆和加看入口及其表单控件均实测达到 44px。今日约看复选框以整行标签为可点击区域。两种视口的应用控制台错误、脚本异常与未处理 Promise 拒绝均为 0。

## 偏差与未验证项

- 34 张原始截图中，全部应用页面截图均为目标尺寸。移动端另附的 `manifest-390.png` 来自 390 × 844 仿真下的 Chromium 原生 JSON 查看器，导出像素为 980 × 2121。该资源按 HTTP 200 和实际 JSON 字段验收。
- 真实视觉供应商的识别质量和延迟、真机安装后由微信或房源平台唤起系统分享面板未验证。验收覆盖 mock 链路、真实 HTTP manifest 和分享参数落页。
- Step 4 新增测试首次运行时，Windows 下 Jiti 使用两种路径加载了同一个通知模块。回归改为统一相对路径并保留一次通知的断言，生产浏览器也实测为一次。
- 保持本机存储键与 schemaVersion 1，沿用已安装依赖。Phase 10 OCR 资产未参与本轮实现与验收。

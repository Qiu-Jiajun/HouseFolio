# HouseFolio 钥匙牌 M1 验收记录

本次在 `feat/keytag-ui` 完成第 2–8 步。房源页采用钥匙牌卡片与列表视图，新外壳沿用原有路由。编号、颜色、租金折算、告警排序和旧备份兼容均调用第 1 步的数据层。以下截图取自本地生产构建，使用 18 条合成房源，其中 3 条通过详情页录入样例照片。

## 四个视口

数值单位为 CSS px。浏览器保留 15 px 垂直滚动条。每一行的根元素 `scrollWidth` 都等于 `clientWidth`。[原始测量](portfolio-metrics.json)

| 浏览器视口 | scrollWidth | clientWidth | 卡片列数 | 截图 |
| --- | ---: | ---: | ---: | --- |
| 1440 × 1000 | 1425 | 1425 | 3 | [默认卡片](portfolio-1440.png) · [比较托盘](portfolio-1440-tray.png) · [列表](portfolio-list-1440.png) |
| 1024 × 900 | 1009 | 1009 | 2 | [默认卡片](portfolio-1024.png) |
| 768 × 960 | 753 | 753 | 2 | [默认卡片](portfolio-768.png) |
| 390 × 844 | 375 | 375 | 1 | [默认 Dock](portfolio-390.png) · [实拍卡片末行](portfolio-390-card-facts.png) · [选两套](portfolio-390-tray-two.png) · [选四套](portfolio-390-tray-four.png) · [列表](portfolio-list-390.png) |

390px 时，满选托盘内宽和滚动宽均为 351 px。128、16、15、14 号的按钮初始可见宽度依次为 44、44、0、0 px。按 Tab 可将第 3 枚完整滚入视野并单独移除。清空按钮为 77.33 × 44 px，主按钮为 105.78 × 44 px，与 `4/4` 同行。手机列表的表格内容宽 913 px，在 341 px 的表格容器中单独滚动。[托盘边界用例](04-portfolio.mjs) · [手机列表实测](mobile-checks.json)

## 任务包 §4 清单

### 卡片保全

| 完成 | G1 项 | 验收结果与证据 |
| --- | --- | --- |
| ☑ | 1　看房进度与去留 | 默认卡片显示进度，优先与已排除使用独立徽标，草稿显示「待补全」。[分段用例](06-card-checks.mjs) · [已排除](portfolio-rejected.png) · [草稿](portfolio-missing.png) |
| ☑ | 2　整卡进入详情 | 点击区域覆盖照片中央，命中 16 号标题链接，进入对应的详情路由。[命中结果](card-checks.json) · [导航用例](04-portfolio.mjs) |
| ☑ | 3　区域与地址 | 实拍卡展示区域和地址，缺失时显示「位置待补充」。[实拍卡](portfolio-390-card-facts.png) · [缺字段卡](portfolio-missing.png) |
| ☑ | 4　名义月租 | 主价格使用数字字体，月单位使用系统字体。缺值显示「租金待补充」。[实拍卡](portfolio-390-card-facts.png) · [缺字段用例](06-card-checks.mjs) |
| ☑ | 5　真实月均 | 16 号名义月租 ¥7,200、真实月均 ¥7,320，两项均可见。15 号金额相等，费用行仅显示签约首笔。单测为「A13 / B5 第 2 层」。[实拍卡](portfolio-390-card-facts.png) · [15 号实测](card-checks.json) |
| ☑ | 6　签约首笔 | 16 号的 ¥28,800 与真实月均并列，费用行可折行。15 号单独显示 ¥27,200。[手机费用行](portfolio-390-card-facts.png) · [金额实测](card-checks.json) |
| ☑ | 7　通勤分钟 | 16 号显示 41 分钟，缺值显示「通勤待补充」。[实拍卡](portfolio-390-card-facts.png) · [缺字段用例](06-card-checks.mjs) |
| ☑ | 8　换乘细节 | 卡片保留总时长及多地点摘要，换乘步骤留在通勤详情。[实拍卡](portfolio-390-card-facts.png) |
| ☑ | 9　通勤来源 | 通勤行的 title 为「本地通勤结果」，实测该行 SVG 数为 0。[通勤行检查](card-checks.json) |
| ☑ | 10　面积 | 有照片的卡片在 390px 仍显示 48㎡，缺值显示「面积待补充」。[实拍卡末行](portfolio-390-card-facts.png) · [缺字段卡](portfolio-missing.png) |
| ☑ | 11　户型 | 末行原始户型使用系统字体，封面调用 layoutWord 生成受控户型词。单测为「A20：户型字只出受控词，解析不出返回 null」。[390px 户型](portfolio-390-card-facts.png) · [用例](../../../tests/keytag-pure.test.mjs) |
| ☑ | 12　参考分 | 参考分以弱化文字与面积、户型同排，位于评分及比较框上方。看房页实测仅展示用户评分。[手机卡片](portfolio-390-card-facts.png) · [看房页检查](card-checks.json) |
| ☑ | 13　多地点通勤 | 16 号保留「最长一方通勤」和公司 22 分钟、学校 41 分钟的摘要。[多地点用例](06-card-checks.mjs) |
| ☑ | 14　底线告警 | 卡片最多呈现一条最高优先级告警，剩余数量以「另有 N 项」静态显示。单测 C3 验证排序。[卡片用例](06-card-checks.mjs) · [C3](../../../tests/keytag-pure.test.mjs) |
| ☑ | 15　条件标签 | 15 张进行中卡片的标签数最大为 3，标签为静态列表项。[卡片用例](06-card-checks.mjs) |
| ☑ | 16　参考分说明 | 卡片参考分有 title，详情页保留参考评分、解释和分项。[提示检查](card-checks.json) · [详情评分](detail-score.png) |
| ☑ | 17　照片封面 | 户型封面先占位，照片加载后淡入。390px 下前后尺寸均为 341.33 × 213.33 px。内存缓存由「坑 4 / A11」覆盖并发、释放与失效场景。[浏览器测量](mobile-checks.json) · [缓存用例](../../../tests/keytag-pure.test.mjs) |
| ☑ | 18　比较框 | 独立 label 与 checkbox 热区实测为 60 × 44 px。选满 4 套后，其余 11 个比较框禁用，勾选过程中可以继续 Tab 到其他卡片。[勾选用例](04-portfolio.mjs) · [实测](portfolio-metrics.json) |
| ☑ | 19　详情入口 | 每张卡只有标题的整卡链接，底部保留评分和比较。[手机卡片](portfolio-390-card-facts.png) · [整卡命中检查](06-card-checks.mjs) |
| ☑ | 20　删除入口 | 卡片和列表行均无「⋯」或删除按钮。详情页「更多」打开共享确认框。[卡片用例](06-card-checks.mjs) · [列表](portfolio-list-1440.png) · [详情删除用例](05b-deletion.mjs) |

### 页面

- [x] 默认「进行中」，分段计数为 15 / 3 / 3。副标题显示「15 套在考虑（其中 3 套优先）」。租金摘要按当前可见且已填写的名义月租取算术平均，样例为「平均月租 ¥6,460」。[默认页](portfolio-1440.png) · [浏览器读数](portfolio-metrics.json)
- [x] 保留 5 种排序。手机筛选底部弹层包含搜索、月均成本上限、区域、出租方式、民水民电、电梯、仅看符合底线及清空操作。[筛选截图](filter-390.png) · [排序选项数](08-mobile-card.mjs)
- [x] 房源页可查看底线摘要并点「编辑」前往 `/settings#search`。390px 入口在筛选弹层，落点区块默认展开。[筛选](filter-390.png) · [设置落点](settings-search.png) · [锚点用例](05-flows.mjs)
- [x] 卡片网格实测列数为 3 / 2 / 2 / 1。列表行高 60 px，含勾选、房签、标题、区域、月租、真实月均、通勤、进度、我的评分和告警列，可按表头排序。[桌面列表](portfolio-list-1440.png) · [手机排序用例](07-comparison.mjs)
- [x] 无视图参数时显示卡片，切换列表后 URL 带 `?view=list`，刷新可还原。390px 的视图按钮位于页头右侧。[切换与刷新](04-portfolio.mjs) · [手机页头](portfolio-390.png)
- [x] 选择写入 URL 的 `pick` 参数。1 套时比较按钮禁用，2–4 套可进入比较并返回。删除后 URL 剪除该房源、保留其余勾选和列表视图。[比较往返](07-comparison.mjs) · [删除后 URL](05b-deletion.mjs)
- [x] 桌面托盘浮在底部。手机从第一套起原位替换 Dock，清空后恢复。单移、计数、清空、四种比较提示均保留。托盘为非模态，选中 2 套后仍可继续 Tab。[桌面托盘](portfolio-1440-tray.png) · [满选四套](portfolio-390-tray-four.png) · [键盘用例](04-portfolio.mjs)
- [x] 覆盖生产 HTML 的加载骨架、读取失败与重试、无房源、筛选后为空、删除中、删除失败与重试，以及未选 / 1 套 / 2–3 套 / 满 4 套。[骨架检查](06-card-checks.mjs) · [读取失败](portfolio-load-error.png) · [空库](portfolio-empty.png) · [筛选为空](filter-empty.png) · [删除中](delete-pending.png) · [删除失败](delete-error.png) · [比较状态](07-comparison.mjs)
- [x] 卡片两位数房签宽 44 px，三位数宽 54 px。编号及颜色取自 getListingTagMap，绿色盲模拟下仍可按编号辨认。单测 T6/T7 验证显示与颜色。[几何实测](portfolio-metrics.json) · [绿色盲模拟](portfolio-color-vision.png) · [编号用例](../../../tests/tag-numbers.test.mjs)

### 数据与 Phase 11

- [x] 首次打开书签时，外壳先清理历史模拟记录再补号。在看房页、比较页、详情、首页等 9 个入口分别注入缺号记录并冷启动，均写回预期编号。读映射顺序与颜色的一致性另由「patch 1：未补号前，任何读取顺序得到同一编号与颜色」覆盖。[各入口实测](bookmarks.json) · [数据层用例](../../../tests/tag-numbers.test.mjs)
- [x] T14–T17 覆盖 phase-1、data 封装、裸键值和 RC1 导入补号。T21b 验证仅导入房源时本机旧计数器 50 不干扰 1、2、3 号。[备份用例](../../../tests/tag-numbers.test.mjs)
- [x] 看房页生产页面检查通过，仅显示期待值和看后评分。两端编辑共享同一 listingId 的记录，两种评分各自保留。「状态两轴」覆盖排除与已看独立，兼容旧 visited。[看房页读数](card-checks.json) · [两端编辑用例](../../../tests/inspection-checklist.test.mjs) · [状态两轴用例](../../../tests/keytag-pure.test.mjs)

## 删除、外壳与编号

在专用验收源中新增房源，页面显示「已收藏 · 129 号」。选中它和 16 号，从列表进入新房源详情，打开「更多」内的删除确认框，初始焦点在「取消」。Tab 在对话框内循环，Esc 后焦点回到「更多」区域的触发按钮。[新增反馈](intake-toast.png) · [设置概览中的下一个编号](settings-summary.png) · [对话框用例](05b-deletion.mjs)

在照片级联清理首次打开 IndexedDB 时注入一次失败。首次确认后按钮进入忙碌态，失败提示显示在对话框内，房源仍可读且允许重试。第二次确认走真实删除，房源已从存储中移除，页面返回 `/portfolio?view=list&pick=m1-l16`。[删除中](delete-pending.png) · [失败后可重试](delete-error.png) · [流程记录](flows.json)

9 个入口首个 Tab 都命中跳链，Enter 聚焦唯一的 `#main-content`。手机顶栏提供搜索、合同和设置。搜索面板支持 `#128` 跳转，命令面板和筛选弹层均已验证焦点循环及关闭后归还焦点。[跳链记录](bookmarks.json) · [筛选与编号搜索](04-portfolio.mjs) · [命令面板焦点](09-cover-and-focus.mjs)

## 每步四项门禁

| 步骤 | 提交 | typecheck | lint，错误 / 警告 | test | build |
| --- | --- | --- | --- | --- | --- |
| 2　设计变量、字体与图标 | `ae0e235` | 通过 | 0 / 55 | 112 / 112 | 通过 |
| 3　外壳、Dock 与跳链 | `d3005fd` | 通过 | 0 / 55 | 112 / 112 | 通过 |
| 4　房源卡片、列表与比较托盘 | `bb0d747` | 通过 | 0 / 55 | 112 / 112 | 通过 |
| 5　详情删除 | `c236f19` | 通过 | 0 / 55 | 112 / 112 | 通过 |
| 6　设置锚点与编号概览 | `2c1be4d` | 通过 | 0 / 55 | 112 / 112 | 通过 |
| 7　录入反馈 | `37b1d2f` | 通过 | 0 / 55 | 112 / 112 | 通过 |
| 8　统一文案与验收收尾 | 本提交 | 通过 | 0 / 55 | 112 / 112 | 通过，2 个 worker 生成 16/16 页 |

Lint 警告与 RC1 基线 55 相同，增量为 0。第 8 步生产构建曾在 20 个 worker 收集页面数据时内存不足。仅在构建进程设置 `CIRCLE_NODE_TOTAL=3` 后，Next.js 实际使用 2 个 worker 完成构建。构建仍提示多个 lockfile 和工作区根目录推断。项目配置与依赖版本均沿用原设置。

## 偏差与待验事项

- 地图空状态仍显示「添加候选房源」。负责人批准留到 M3 地图批次，位置为 `src/components/rent-map-workbench.tsx:224`。第 8 步已统一中文内容表中的「房源」和「看后评分」，存储字段仍为 `overallRating`。
- 第 8 步包含已批准的一行共享对话框修复，在取消按钮上标明初始焦点。窄屏托盘、列表滚动容器与加载骨架也在本步微调，以修复第三枚房签裁切、手机列表撑宽和首次加载位移。三项均已在生产构建复测。[托盘](portfolio-390-tray-four.png) · [手机列表宽度](mobile-checks.json) · [布局偏移记录](card-checks.json)
- 字体子集为 5,544 字节。1440px 本地生产页单次 PerformanceObserver 读数为 LCP 96 ms、CLS 0，已低于 CLS 0.05 的目标。该环境缺少 Lighthouse 和同条件 RC1 基线，方案 §5 的 Lighthouse 同口径性能比较仍为**未验证**。[浏览器观测](card-checks.json)
- 浏览器视口模拟已完成。电脑及手机真机一周试用和 M2 放行由评审人决定。

## 复现浏览器证据

在本工作区用生产构建启动 `127.0.0.1:46174`，使用名为「HouseFolio M1 金丝雀验收」的专用 ego-browser 任务空间与 `p1` 页签。从新的空白浏览器存储开始，按 01、02、03、04、05、05b、06、07、08、09 顺序在 ego-browser 的 Node 环境运行本目录模块。02 只向指定空源写入合成数据，03 通过真实照片输入框添加样例图。05 新增的测试房源由 05b 删除。截图、原始测量与异常注入均来自这套独立样例。

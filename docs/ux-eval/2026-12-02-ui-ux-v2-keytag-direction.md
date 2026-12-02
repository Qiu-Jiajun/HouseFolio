# HouseFolio 视觉与交互 v2：「钥匙牌」方向

> ⛔ **已由 v3 取代（2026-12-02）**：本文的实施部分（批次、代码、文件清单）已经由 [v3 执行方案](2026-12-02-keytag-v3-execution-plan.md) 取代，只作为背景和证据保留。需要动手时，以 v3 为准。

日期：2026-12-02　分支：`codex/home-ui-polish`
前序文档：[2026-12-02-ui-ux-audit-and-redesign.md](2026-12-02-ui-ux-audit-and-redesign.md)（下称「v1 文档」）
可打开的样张：[specimen-v2/](specimen-v2/)（静态 HTML，示例数据）　截图：[shots-v2/](shots-v2/)

> **状态（2026-12-02）**：方向已采纳（有条件），编码执行暂未授权。本文 §6 的代码存在已确认的缺陷（见 [评审回复](2026-12-02-review-response.md) A6、A9–A15、A20），**不可直接使用**。实施基线、批次（K0–K9）、文件清单和待定事项，以 [钥匙牌执行方案](2026-12-02-keytag-execution-plan.md) 为准。本文 §7 的 V1–V6 已经并入其中。
>
> **这份文档回答什么**：在不改变产品目标、调性和既有功能的前提下，怎样让 HouseFolio 更时髦、更抓眼、更有意思，同时让人一眼就会用、不觉得疏离。
>
> **和 v1 文档的关系**：v1 文档解决「对不对」，包括流程、状态模型、一致性和可访问性，那些结论全部保留。本文解决「好不好看、好不好玩」，并**替换** v1 文档中的视觉部分。具体对照见 [§1.3](#13-与-v1-文档的取舍)。

---

## 0. 一页摘要

**一句话方向**：每套房源都有一块属于自己的**钥匙牌**（房签）：一个编号加一种颜色。

这块牌子跟着房源出现在所有地方：房源卡片、看房路线、比较列头、地图标注、命令面板、照片墙。用户不用再读「朝阳区双井 精装两居 南北通透」这样的长标题，看到「**橙色 04**」就知道说的是哪一套。

为什么选钥匙牌：中介带看时手里攥着一串带编号的彩色钥匙牌。这是每个在中国城市租过房的人都见过的实物。它让「颜色」这件事有了用途：**颜色只回答「是哪一套」**。

**围绕它的 6 个关键时刻**：

| 时刻 | 设计 | 灵感来源 |
|---|---|---|
| 收藏房源 | 自动分配房签；没有照片时，用「户型字 + 户型线稿」作封面，不留空白 | 东京R不動産 的个性化物件标签 |
| 整理清单 | **快速筛一遍**：一次只看一套，排除 / 先放着 / 优先，三种操作方式等价，且可撤销 | HouseCrush、SwipeHouse 的单卡决策 |
| 看房当天 | **现在卡**会随时间变化：出发前显示「导航」，到现场变成「验房 / 拍照」，看完变成「补记录」；**看房路线**像地铁线一样串起当天几套房 | Flighty 的智能状态、Airbnb 2025 的 Trips 行程 |
| 挑选比较 | **手里的钥匙**：选中的房签收进一个深色浮动托盘；比较表的列头就是房签，差额用条形图表示 | Linear 的克制与密度 |
| 随时查找 | **Ctrl/⌘ K 命令面板**：输入「#4」直达 04 号房源 | Linear、Notion Calendar |
| 决定 | **盖章「定」**：全流程唯一一次庆祝，朱红印章落在选中的房签上，其余房源自动归档 | 中国人对「盖章即定」的共同认知 |

**视觉变化**：
- 奶油米色加衬线字体，是 AI 生成界面最常见的默认样子，改为更干净的暖灰纸面。
- 橄榄绿加深为「苔绿」。
- 深色「夜色」只用于三处：浮动 Dock、托盘和现在卡。
- 「新芽绿」只出现在深色表面上，作为高光。
- 8 种房签色只用于标识房源。
- 标题和数字使用开源中文字体**得意黑（Smiley Sans）**；界面正文仍用系统字体。
- 图标全部换成同一套手绘 SVG，不再用 ♥ ★ ○ 这类字符充当图标。

**不变的部分**：
- 本机保存，不做推荐，也不替用户做决定。
- 看房页不显示系统分；期待值和看后评分各自独立。
- 「已排除」不代表「已看房」。
- 所有控件都是标准控件，导航结构就是常见的顶栏加底栏。

**风格只体现在四件事上**：字体、色彩、密度，以及一个标志性元素（房签）。布局和控件保持常规写法，这是「时髦但不疏离」的边界。

<table>
<tr>
<td width="62%"><img src="shots-v2/portfolio-1440-full.jpg" alt="房源页桌面样张"></td>
<td><img src="shots-v2/today-390-full.jpg" alt="看房今天页手机样张"></td>
</tr>
<tr><td>房源 · 1440 宽（样张，示例数据）</td><td>看房 · 今天 · 390 宽</td></tr>
</table>

---

## 1. 边界：什么不变，什么改变

### 1.1 不变（产品与调性）

| 维度 | 保持 |
|---|---|
| 产品定位 | 私人找房决策工具：本机保存，不抓取、不发布、不撮合交易 |
| 调性 | 安静、可信、温和、个人化，像一本找房备忘录；不营销，不催促 |
| AI 边界 | 先确认、再发送；结果只保留在当前会话 |
| Phase 11 约束 | `/viewing-log` 只按 listingId 做投影；不显示系统分；期待值和看后评分各自独立；排除不意味着已看 |
| 功能集 | 房源、新增、详情、看房、比较、租金地图、签约检查、设置，全部保留 |
| 交互习惯 | 顶栏导航、标准按钮、输入框、下拉框、表格、对话框；不发明新控件 |

### 1.2 改变（表达方式）

| 维度 | 现在 | v2 |
|---|---|---|
| 底色 | 奶油米色 `#f8f4ec`、`#fffaf2` 等 6 种 | 暖灰纸面 `#f3f2ee`，卡片 `#fffefb`，更干净、对比更清楚 |
| 品牌色 | 灰橄榄 `#667139`（9 种近似色） | 苔绿 `#4e5b2a`（白字对比度 7.4:1），只用于主按钮和当前导航项 |
| 颜色的用途 | 只做装饰：看房页的粉 / 绿 / 褐分组 | 每种颜色都有用途：房签色标识房源，语义色表示状态，夜色承载浮层，印泥色只用于「定」 |
| 标题字体 | 宋体 `font-black` 加 Windows 专属手写体 `Segoe Script` 作品牌字 | 得意黑（开源，跨平台一致） |
| 插画 | AI 生成的暖色客厅、午睡猫 | 「户型字 + 户型线稿」作封面和空状态；真实照片只来自用户自己 |
| 图标 | Unicode 字符和零散 SVG | 一套 24px、1.8 线宽的统一图标 |
| 动效 | 几乎没有 | 有三条规则（§3.6）：只在触摸对象上用弹簧，数据变化用平缓曲线，页面切换用共享元素过渡 |
| 手机导航 | 右上角汉堡菜单 | 底部浮动 Dock，中间是「＋」 |

### 1.3 与 v1 文档的取舍

| v1 文档章节 | 处理 |
|---|---|
| §3 问题诊断、§4.1 设计原则、§4.3 两条状态轴、§4.5 交互规范 | **全部保留** |
| §4.2 信息架构 | 保留入口与顺序；手机端从「4 个标签 + 更多」改为「4 个标签 + 中间 ＋」，签约检查和设置移到顶栏图标 |
| §4.4 线框 | 由本文 §4 的页面方案取代（结构基本一致，视觉换代） |
| §4.6 视觉系统 v2、§5.1 设计变量 | **被本文 §3 和 §6.1（v3 变量）取代** |
| §5.2 格式化、§5.3 状态轴、§5.6 表单字段、§5.7 页面头部、§5.12 删除弹窗、§5.13 参考分中文化、§5.14 Toast、§5.15 日程分组、§5.16 区块提示、§5.17 文案 | **保留**；Toast 改为深色胶囊（样式见 §6.1 的 `.hf-btn` 与夜色变量） |
| §5.4 按钮、§5.5 外壳、§5.8 分段筛选 | 结构保留；视觉按 v3 变量调整，手机端改用 `Dock`（§6.10） |
| §5.9 评分输入、§5.10 状态徽标、§5.11 卡片 v2 | **被取代**。原因是 v1 中用了 ♥ ★ ○ ◷ 等字符当图标，不符合「图标必须是统一绘制的图形」的要求。新的写法见 §6.3 `Icon` 与 §6.5 卡片 v3 |
| §6 路线图 B0–B8 | 保留；本文 §7 在其后插入视觉批次 V1–V6 |

---

## 2. 为什么现在「不够时髦」

1. **它长得像 AI 的默认答案。** 奶油底色、宋体大标题、橄榄绿强调色、暖色插画，是 AI 生成界面最常见的组合。用户说不出哪里不好，但会觉得「见过很多次」。
2. **颜色没有任务。** 看房页的粉、绿、褐三种分组背景只是装饰。它们不传达新信息（分组标题本身已经写明），反而增加了色彩噪声。
3. **每一块的视觉分量都一样。** 列表、统计卡片、筛选面板、比较说明、页脚免责声明，都是同样的米色圆角大卡片。眼睛找不到落点，看起来「很满但很平」。
4. **房源之间难以区分。** 卡片上最显眼的是长标题和「参考评分 5.0」。在比较页、看房页和地图之间切换时，用户只能靠阅读长标题来确认是哪一套。
5. **缺少「一个瞬间」。** 整个产品没有一个值得截图分享的时刻。找房最重要的那一刻（「就它了」）在产品里根本不存在。
6. **品牌字体平台不一致。** `Segoe Script` 只在 Windows 上有；Mac 和 iPhone 上会回退成别的字体，品牌在两个平台上长得不一样。

---

## 3. 视觉系统 v3

### 3.1 「钥匙牌」的世界观

**规则：每个视觉元素只对应一种数据。** 视觉元素只在它负责的数据出现时使用，不用来装饰。

| 视觉元素 | 只表达 | 出现位置 |
|---|---|---|
| 房签（编号 + 颜色 + 孔） | 是哪一套房源 | 卡片、路线站点、比较列头、托盘、地图标注、命令面板、照片角标 |
| 地铁线 | 一天里按时间排列的看房 | 看房页「今天的路线」 |
| 户型线稿 | 这套房还没有照片 / 还没有内容 | 无照片的封面、空状态 |
| 虚线引导线（类似收据） | 金额拆分 | 签约首笔、真实月均的明细 |
| 朱红印章「定」 | 最终决定 | 只在「定下」时出现一次 |

**评估过但没有采用的方向**：

| 方向 | 结论 | 保留了它的哪一点 |
|---|---|---|
| 地铁线路图作为全局主题 | 不采用。整站做成线路图会变成「装扮」，表格和表单会被迫模仿站牌 | 只保留给「一天的看房路线」 |
| 手帐 / 小红书奶油风 | 不采用。可爱但信息密度低，并且仍然落在奶油色的默认审美里 | 内容优先、底部弹层、胶囊按钮 |
| 户型蓝图 / 工程感 | 不采用。偏冷、偏技术，与「备忘录」的温度不合 | 户型线稿作为空状态和封面 |
| 深色玻璃 | 不采用。看房当天在户外强光下使用，深色底不利于阅读 | 深色只留给浮层（Dock、托盘、现在卡） |
| **保守方案**：沿用 v1 统一后的暖白橄榄 | 一直可选 | 如果负责人更看重稳妥，可以只执行 v1 文档，跳过本文 |

### 3.2 色彩

使用场景：晚上在家用笔记本整理房源，白天在户外用手机看房。因此采用**浅色界面**，深色只用于浮层。

| 角色 | 变量 | 值 | 用途 | 对比度 |
|---|---|---|---|---|
| 纸面 | `--hf3-canvas` | `#f3f2ee` | 页面底色 | — |
| 卡片 | `--hf3-surface` | `#fffefb` | 卡片、输入框 | — |
| 凹陷 | `--hf3-sunken` | `#ebeae4` | 分段控件底、悬停 | — |
| 墨 | `--hf3-ink` | `#1c1d18` | 正文、房签上的文字 | 在纸面上约 15:1 |
| 次墨 | `--hf3-ink-2` | `#3c3e35` | 标签 | 约 10:1 |
| 说明 | `--hf3-muted` | `#66675c` | 说明文字、占位符 | 在纸面上约 4.8:1 |
| 苔绿（品牌） | `--hf3-brand` | `#4e5b2a` | 主按钮、当前导航下划线 | 白字约 7.4:1 |
| 夜色 | `--hf3-night` | `#1c1d18` | Dock、托盘、现在卡、Toast | — |
| 新芽 | `--hf3-sprout` | `#c5d86d` | **只用在夜色上**：激活图标、主操作 | 墨字约 11:1 |
| 印泥 | `--hf3-seal` | `#c8372d` | **只用于「定」** | — |
| 语义色 | info / success / warning / danger | 见 §6.1 | 状态徽标、提示 | 浅底上 ≥4.5:1 |

**房签 8 色**：橙 `#f08a3e`、黄 `#f2c14e`、绿 `#5bae7a`、蓝 `#4a86d8`、紫 `#9b7be0`、粉 `#ee7fa6`、青 `#3fb8b0`、砖 `#d9654b`。

- 所有房签色上的文字统一用墨色。按亮度公式估算，对比度都在 4.6:1 以上，蓝色最低，约 4.6。
- **编号永远和颜色一起出现**，所以色弱用户也能区分房源。
- 第 9 套开始循环使用颜色，但编号不重复。

### 3.3 字体

| 层级 | 字体 | 规则 |
|---|---|---|
| 展示：页面标题、房签编号、大号租金、户型字封面 | **得意黑 Smiley Sans**（SIL OFL 1.1，开源可商用，略带斜体的窄体黑体） | 只用于**固定文案和数字**；用户输入的标题、地址不用它 |
| 界面正文 | 系统字体栈：`PingFang SC` → `HarmonyOS Sans SC` → `MiSans` → `Microsoft YaHei UI` | 字重只用 400、500、600、700 |
| 数据 | 同正文，开启 `tabular-nums` | 金额、分钟、面积对齐 |

**字号阶梯**：12 / 13 / 14 / 15 / 16 / 18 | 展示：34（卡片租金）/ 40（手机标题）/ 48（桌面标题）/ 56（详情页租金、现在卡倒计时）。正文和展示之间的大跳差是有意设计的（参考 Notion Calendar 的标题与正文对比）。

**字体体积**：得意黑完整 woff2 约 1.15MB，因为只用于固定文案和数字，可以按需裁剪成子集：

- **方案 A（推荐）**：用 `pyftsubset` 或中文网字计划的 `cn-font-split`，只保留数字、`¥/,.㎡#` 和固定文案中用到的汉字（导航、标题、户型字「室厅卫开间合租主卧次卧」等），预计 30–60KB。
- **方案 B**：用 `cn-font-split` 按 `unicode-range` 拆分，按需加载。
- 用 `next/font/local` 自托管，不依赖第三方 CDN，与「本机优先」的定位一致。

### 3.4 形状与层次

| 元素 | 规格 |
|---|---|
| 圆角 | 输入框 12；卡片 20；弹层和现在卡 24–28；按钮、分段控件、筛选项为胶囊形 |
| 房签 | 44×56，上 9 下 12 圆角，顶部 4px 打孔（CSS `mask`）。另有 sm 30×38、xs 22×28、lg 64×82 三种尺寸 |
| 阴影 | 3 级：`shadow-1`（静止卡片）、`shadow-2`（悬停和选中）、`shadow-float`（Dock、托盘、Toast） |
| 分隔 | 卡片内部用 1px 虚线（呼应收据和标签纸）；表格用实线 |
| 嵌套 | **不做卡片套卡片**。v1 页面检测发现签约页和设置页有 4–5 处嵌套卡片，改为分组标题加分隔线 |

### 3.5 图标与图像

- **图标**：一套统一图标（§6.3 `Icon`），24px 网格、1.8 线宽、圆角端点，共 25 个，覆盖全站。不引入依赖；以后需要更多图标时，可以改用风格一致的 `lucide-react`（ISC 协议）。
- **封面**：
  - 有照片时显示用户自己拍的照片。
  - 没有照片时显示「户型字 + 户型线稿」，底色是房签色的 24% 浅色。无照片是常态（大多数房源在看房前都没有照片），这样的封面也能保持好看。
- **首页插画**：现有的 AI 绘制客厅和猫可以保留在首页首屏（它们是品牌资产，删不删由负责人决定），但**不再进入任何工作页面**。空状态统一使用户型线稿。
- **Logo 文件**：`housefolio-logo-icon-large.png` 有 1.9MB，却只显示成 44px。应改成 SVG 房签形状的标志（样张左上角），或者导出 2 倍尺寸的 PNG（约 10KB）。

### 3.6 动效规则

| 规则 | 用在哪里 | 参数 |
|---|---|---|
| **弹簧只用于可以触摸的物件** | 房签扶正、托盘里的房签晃动、印章落下 | `linear()` 弹簧，420–520ms |
| **数据变化用平缓曲线** | Toast、筛选结果、分段切换、改价 | `cubic-bezier(.16,1,.3,1)`，150–220ms |
| **页面切换用共享元素** | 卡片封面和房签 → 详情页头部 | React `<ViewTransition>`，320ms |
| **一页最多一个精心设计的动效时刻** | 房源页：房签扶正；今天页：现在卡；定下：印章 | — |
| **开启减少动态效果时** | 状态变化保留，位移和弹跳动画去掉 | 不用 `0.01ms` 一刀切关闭全部动画 |

以上规则依据 Material 3 Expressive 的研究结论：「表现力」能显著提升关键元素的识别速度，但相当一部分用户偏好更平静的界面，因此**弹簧只给可以触摸的物件，数据和危险操作使用平缓曲线**。

---

## 4. 页面方案

> 页面结构沿用 v1 文档 §4.4，这里只说明视觉和交互上的变化。样张见 [specimen-v2/](specimen-v2/) 与截图。

### 4.1 外壳

- **桌面（≥1024px）**：
  - 半透明暖灰顶栏（`backdrop-filter`，仅用于这一处，作用是滚动时保持可读）。
  - 左侧：房签形状的标志 + 得意黑品牌字。
  - 导航：房源 · 看房 · 比较 · 地图，当前项用 3px 苔绿短下划线标出。
  - 中部：命令面板入口「搜索房源、#编号或命令 Ctrl K」。
  - 右侧：签约检查、设置图标、主按钮「＋ 添加房源」。
- **手机（<1024px）**：
  - 顶栏只保留标志、搜索、设置。
  - 底部是浮动深色 Dock：房源 · 看房 · **＋** · 比较 · 地图。
  - 当前项显示为新芽色图标加深灰底。
  - Dock 离屏幕底边 14px，适配安全区。
- **页脚**：合规声明缩为一行文字，放在页面最底部，不再是一张大卡片。

### 4.2 首页

- **新用户**：首屏不再是营销式大图，而是一张**示例看板**：3 张房签卡片（标注「示例」），配一句标题「把找到的房子，挂上自己的钥匙牌」。主按钮「添加第一套」，次按钮「先看看示例」，后者加载一组可一键清除的示例数据。这样首屏直接展示产品怎么用，而不是空讲价值。
- **老用户**：首页是今日概览（版式见 v1 §4.4.1，视觉见 §4.5 的现在卡和路线）。

### 4.3 房源

见截图 [portfolio-1440-full.jpg](shots-v2/portfolio-1440-full.jpg)。

- **标题区**：「房源」用 48px 得意黑；下面一行用数字概括：「6 套在考虑 · 平均月租 ¥6,700 · 今天约看 2 套」。右侧是「快速筛一遍 [3]」，数字表示未处理的新收藏。
- **工具栏**：
  - 分段筛选：全部、考虑中、优先、已排除，每项带计数。
  - 「筛选 · 预算内」：点开是弹层（手机上从底部弹出），里面放 RC 构建已有的搜索、成本上限、区域、出租方式和底线条件。
  - 排序、卡片 / 列表视图切换。
- **卡片**：
  - 顶部是封面（照片或户型字）。
  - 房签挂在封面下边缘，略微倾斜 −5°；鼠标悬停时用弹簧扶正。这是房源页唯一的动效。
  - 封面右上角是看房进度标签：「今天 16:30」、「已看 11月28日」、「待补全」、「已排除」。
  - 正文：标题、区域、34px 得意黑租金、通勤和面积。底部虚线以下是「我的评分」，以及「＋ 比较」按钮。
  - 选中后卡片显示墨色描边。已排除的卡片降低透明度，并显示排除理由和「恢复」按钮。
- **托盘**：选中的房源以房签的形式收进底部深色胶囊；新加入的房签会轻轻晃一下。托盘里显示「已选 2 套 · 比较这 2 套 →」（新芽色按钮）。
- **列表视图**（房源超过 10 套时更实用）：每行高 56px，依次为房签 xs、标题、区域、租金、通勤、进度、我的评分。每列都可以排序，行内不放操作按钮。

### 4.4 快速筛一遍（新增）

见截图 [parts-1440-full.jpg](shots-v2/parts-1440-full.jpg)（左中）。

- **入口**：房源页标题区的按钮、今天页「等你处理」、首页。范围是「新收藏」，即未约看、未做决定、仍是考虑中的房源。
- **形式**：一次只显示一张大卡片，后面露出两张作为纵深。下方三个按钮：✕ 排除、— 先放着、♥ 优先。
- **三种操作方式完全等价**：按钮；键盘 ← ↓ →；触屏上的左右滑动（超过 96px 才算数）。**滑动只是快捷方式，不是唯一入口**，桌面鼠标用户只会看到按钮。
- 每一步都可以撤销（Ctrl/⌘ Z，或「撤销上一个」按钮）。全部筛完后显示「筛完了，共 N 套」，并提供返回入口。
- **写入路径**：通过 v1 §5.3 的 `statusForDecision` 写入；「先放着」不写入任何数据。**不需要新增数据。**

### 4.5 看房 · 今天

见截图 [today-390-full.jpg](shots-v2/today-390-full.jpg)。

- **标题**：「今天去看 3 套」（40px 得意黑），上方一行小字「12月2日 周三 · 15:50」。
- **现在卡**（深色，右上角带一层当前房源颜色的光晕）。按钮随状态变化（§6.6 `viewingNowState`）：

  | 状态 | 标题文案 | 三个按钮 |
  |---|---|---|
  | 2 天以后 / 明天 / 今天稍晚 | 「明天」 / 「今天 · 还有 3 小时」 | 导航过去、改时间 |
  | ≤90 分钟 | 「40 分钟后」 | **导航过去**、开始验房、拍照 |
  | 现场（开始前 15 分钟到开始后 90 分钟） | 「就是现在」 | **开始验房**、拍照、记录看房 |
  | 已过时间但还没记录 | 「3 小时前看过」 | **记录看房**、拍照、改时间 |
  | 已记录 | — | 不再显示现在卡，滚动到下一套 |

  「导航过去」用高德地图的 URI 打开外部导航：`https://uri.amap.com/marker?position=lng,lat&name=…`。这只是一个链接，不额外向服务器发送数据。

- **今天的路线**：一条竖向「地铁线」。每一站是一枚房签和计划时间：已看的站点用虚线框，下一站用墨色描边。两站之间的线段从上一站的颜色渐变到下一站的颜色。站间交通时间**只有在实际算过时才显示**，没算过就不显示，不估算。
- **等你处理**：例如「双井这套还没写感受（趁记忆还新鲜，30 秒写完）」、「3 套新收藏还没筛」。最多显示 3 条。
- 下方保留 v1 文档的日程分组：逾期 / 明天 / 本周 / 之后 / 未安排 / 已看 / 已排除。
- **验房（RC 构建已有）**：改为**全屏、一屏一项**。每项给出三个大按钮：正常、有隐患、未检查；顶部显示进度「3/10」；有隐患时可以直接拍照并附到这一项。适合单手户外使用。

### 4.6 房源详情

- **头部**：大号房签（lg）和封面通过共享元素过渡从卡片「飞」过来。下面依次是标题、56px 租金（`RentFigure`），改过价时显示原价删除线和差额，例如「¥7,000 −¥500」。
- **两条状态轴**：
  - 看房进度：只读徽标。
  - 去留决定：分段控件，切换后显示 Toast，并可撤销。
- **吸顶标签**：概览 · 看房 · 照片 · 通勤 · 笔记。
- **照片**：
  - 大图墙，每张照片左上角带房间标签（客厅、卫生间……），RC 构建已有按空间分类。
  - **新增「同一房间对比」**：在比较页选择「卫生间」，就能横向看到这几套房的卫生间照片。纯本地浏览，不需要新增数据。
- **费用**：签约首笔和真实月均使用带虚线引导的明细，参见 [parts 截图](shots-v2/parts-1440-full.jpg)。
- **更多（⋯）**：复制链接、导出这一套、删除。

### 4.7 比较

- 列头就是房签加标题，标题下面一行写明决定和看房进度。
- **第一组「我的看房结论」**：看后评分或期待值（两者分开标注），以及一句话感受。
- **数值行**：月租、签约首笔、面积、通勤。每行用新芽浅色小标签标出「最低 / 最大 / 最短」；月租和面积加一条**房源色条形**，长度按本行的最大值归一，旁边写出与最低值的差额「+1,300」。
- 列头有快捷操作：设为优先、排除、移出比较。
- 手机端只并排显示两列（「聚焦两套」）；左右滑动切换第二列，滑动时房签会跟着切换。

### 4.8 租金地图

- **地图标注**：
  - 自己的房源显示为小号房签（xs），带编号和颜色，与列表一致。
  - 导入的样本只显示价格数字小标签。
  - 两类标注一眼就能分开。
- 选中某个标注时，列表中对应的那一行会高亮并滚动到可见位置。
- 手机端：地图在上方，结果放在底部弹层，弹层有三档高度，分别显示标题、半屏和全屏。
- 图例标出价格区间，例如 `<4k · 4–5k · …`（v1 已提出）。

### 4.9 签约检查

- 结构不变：粘贴合同 → 本地分段与脱敏 → 确认发送 → 查看解读。
- 视觉调整：
  - 去掉嵌套的大圆角卡片。
  - 风险等级用「图标 + 文字 + 语义色」表示：高、中、提示。
- 如果从「定下」进入，页面顶部会显示那套房的房签，表示「正在检查 02 号的合同」（只做关联，不保存合同原文）。

### 4.10 设置

- 按「通勤地点 / 备份与恢复 / 照片 / 清除」分区，每个分区带锚点。
- 危险区放在最后。两个清除按钮统一为「描边按钮 + 二次确认」。
- 「技术详情」默认折叠。

### 4.11 定下（v1 B8 引入「已定下」状态后）

见截图中「定下这一套」的样例。

- 在详情页或比较页选择「就是它了」，弹出确认对话框。确认后：
  - 朱红「定」字印章旋转着落在房签上，全程 520ms。
  - 下方是一段小结：「这次找房收藏 6 套，看了 3 套，用了 19 天」，全部由已有的 `createdAt` 和 `viewedAt` 计算得出。
  - 其余房源自动归档，可以恢复。
  - 下一步给出两个按钮：「签约前检查合同」（主）、「导出备份」。
- 这是**全流程唯一的庆祝时刻**，不放彩带，不做全屏动画。

### 4.12 新增房源

- **快速录入**：RC 构建已有「快速粘贴录入」。在此基础上，输入时实时识别出若干片段，例如「望京 · 2室1厅 · ¥6,500 · 72㎡」，用户确认后填入表单。识别完全在本地用正则完成，不发送到任何服务器。
- 保存成功后，新房源的房签从右上角落到房源列表，动画约 400ms。顶部显示 Toast「已收藏 · 07 号」，并提供「继续添加」。

---

## 5. 研究与灵感

| 来源 | 观察 | 在 HouseFolio 中的用法 |
|---|---|---|
| Airbnb 2025 改版 | 重新加入立体感和触感，强调「有趣、鲜活、简单」；Trips 页从静态列表变成「活的行程」；图标带着细节和玩味 | 今天页的现在卡和路线；房签的轻微立体感（内阴影加投影） |
| Bloomberg《Big Tech Is Dealing Flat Design a Death Blow》 | 扁平设计退潮，立体感回归，但成熟产品只在少数元素上使用 | 只有房签和印章有物件感，其余保持扁平 |
| Flighty（Apple 设计访谈） | 「做得好到几乎显得理所当然」；同一张卡片有约 15 种按时间变化的智能状态；借用机场指示牌 50 年来形成的惯例 | `viewingNowState`：现在卡按时间切换按钮；路线借用地铁线的惯例 |
| Linear | 以 Cmd+K 为核心；动效 120–180ms，只表达状态变化；一个强调色；数字用等宽数字 | 命令面板、动效时长、等宽数字、苔绿只用于少数位置 |
| Notion Calendar | 标题与标签字号差 5 倍以上的对比；暖灰底；1px 低透明度网格线 | 48px 得意黑标题配 13px 说明；暖灰纸面 |
| 東京R不動産 | 不用「离车站几分钟、几平米」筛房，而用「复古味道、眺望好」这类主观标签；图标本身就是价值观的表达 | 房签让每套房有「个性」；后续可以加入用户自定义的心动标签（⚠️ 新数据） |
| PadPipe / AptBook / HouseCrush / SwipeHouse / Home Hunter | 真实月成本与入住现金分开计算；60 秒现场录入；单卡左右滑动决策并可撤销；全部本地保存、不登录 | 快速筛一遍；费用明细；验房一屏一项；本地优先的定位得到同类产品印证 |
| 小红书设计系统 | 内容优先，界面让位给用户照片；手机次要操作用底部弹层而不是对话框；按钮为胶囊形；PingFang 只用 400/500/600 | 有照片时照片优先；筛选和地图结果用底部弹层；字重限制 |
| Material 3 Expressive | 弹簧动效让关键元素的识别速度最多快 4 倍，但相当一部分用户偏好更平静的界面 | 弹簧只用于可触摸的物件 |
| View Transitions（Firefox 144 起主流浏览器全部支持）与 Next 16 `<ViewTransition>` | 共享元素过渡已是浏览器原生能力；不支持的浏览器直接无动画跳转，不影响使用 | 卡片 → 详情的房签和封面过渡 |

**来源**：
- [Airbnb 2025 Summer Release](https://news.airbnb.com/airbnb-2025-summer-release)
- [It's Nice That：Airbnb app redesign](https://www.itsnicethat.com/articles/airbnb-app-redesign-140525)
- [Bloomberg：Big Tech Is Dealing Flat Design a Death Blow](https://www.bloomberg.com/news/articles/2025-06-13/apple-airbnb-ditch-flat-app-icons-for-new-3d-ui-design)
- [Apple Developer：Behind the Design: Flighty](https://developer.apple.com/news/?id=970ncww4)
- [Flighty: Data Visualization Done Right](https://blakecrosley.com/guides/design/flighty)
- [How we redesigned the Linear UI](https://linear.app/now/how-we-redesigned-the-linear-ui)
- [Notion Calendar 设计分析](https://blakecrosley.com/guides/design/notion-calendar)
- [『東京R不動産』はこうして生まれた](https://note.com/tokyo_r/n/n53c530566c05)
- [PadPipe](https://padpipe.com/apartment-hunting-tracker)
- [AptBook](https://allthingsn.com/apps/aptbook/)
- [HouseCrush](https://housecrush.app/)
- [SwipeHouse](https://github.com/Soulemane12/home-swipe-map/blob/main/README.md)
- [小红书设计系统（opendesigner）](https://opendesigner.io/zh/design-systems/xiaohongshu)
- [Motion Design Trends 2026](https://www.aicssanimations.com/guides/motion-design-trends-2026)
- [Chrome：What's new in web UI（I/O 2026）](https://developer.chrome.com/blog/new-in-web-ui-io26)
- [Figma：Web design trends 2026](https://www.figma.com/resource-library/web-design-trends/)
- 本地 Next 16 文档：`node_modules/next/dist/docs/01-app/02-guides/view-transitions.md`

---

## 6. 可直接替换的代码

> **验证情况**：
> - §6.2–§6.12 的 TS/TSX 文件全部放在仓库内的临时目录中，用项目自己的 `tsconfig`（`strict`）加 `react/canary` 类型做过类型检查：15 个文件，**0 错误**。检查完成后临时目录已删除。
> - `listing-tag.ts` 与 `viewing-now.ts` 用固定时间跑过样例，输出符合预期（§6.2、§6.6 末尾）。
> - §6.1 的 CSS 是从截图所用的样张样式移植过来的，**还没有经过项目的 Tailwind 构建**；落地时以 `npm run build` 为准。
> - 代码依赖 v1 文档 §5.2 的 `src/lib/format.ts` 和 §5.3 的 `src/lib/listing-axes.ts`，需要先落地这两个文件。
> - 中文文案直接写在组件里，是为了方便阅读；落地时按 AGENTS.md 要求移入 `src/content/zh-cn.ts`。

### 6.1 设计变量与组件样式：追加到 `src/app/globals.css`（取代 v1 §5.1）

```css
/* ================= HouseFolio v3 · 「钥匙牌」 =================
   Replaces v1 §5.1 tokens. Legacy --hf-* names alias to these so
   untouched panels keep working during migration. */

@font-face {
  font-family: "Smiley Sans";
  /* subset: digits, ¥ , / ㎡ and the fixed UI strings — see §5.2 */
  src: url("/fonts/smiley-sans-subset.woff2") format("woff2");
  font-display: swap;
}

:root {
  --hf3-canvas: #f3f2ee;
  --hf3-surface: #fffefb;
  --hf3-sunken: #ebeae4;
  --hf3-ink: #1c1d18;
  --hf3-ink-2: #3c3e35;
  --hf3-muted: #66675c;          /* 4.8:1 on canvas */
  --hf3-line: #e2e0d8;
  --hf3-line-strong: #cbc8bc;
  --hf3-brand: #4e5b2a;          /* white text 7.4:1 */
  --hf3-brand-hover: #3f4a21;
  --hf3-brand-soft: #e7ebd7;
  --hf3-night: #1c1d18;
  --hf3-night-2: #2c2e26;
  --hf3-sprout: #c5d86d;         /* only on --night */
  --hf3-seal: #c8372d;           /* only the 定 seal */
  --hf3-danger: #a3332a;  --hf3-danger-soft: #f8e6e1;
  --hf3-warning: #7a5410; --hf3-warning-soft: #f6ecd2;
  --hf3-info: #2f5f9e;    --hf3-info-soft: #e5edf7;
  --hf3-success: #2f6b45; --hf3-success-soft: #e2f0e5;
  --tag-1: #f08a3e; --tag-2: #f2c14e; --tag-3: #5bae7a; --tag-4: #4a86d8;
  --tag-5: #9b7be0; --tag-6: #ee7fa6; --tag-7: #3fb8b0; --tag-8: #d9654b;

  --hf3-font-ui: "PingFang SC", "HarmonyOS Sans SC", "MiSans", "Microsoft YaHei UI", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif;
  --hf3-font-display: "Smiley Sans", var(--hf3-font-ui);
  --hf3-r-field: 12px; --hf3-r-card: 20px; --hf3-r-sheet: 28px;
  --hf3-shadow-1: 0 1px 2px #1c1d180d, 0 2px 8px #1c1d1808;
  --hf3-shadow-2: 0 2px 4px #1c1d1810, 0 12px 32px #1c1d1814;
  --hf3-shadow-float: 0 10px 40px #1c1d1840;
  --hf3-ease: cubic-bezier(.16, 1, .3, 1);
  --hf3-spring: linear(0, .006, .025 2.8%, .101 6.1%, .539 18.9%, .721 25.3%, .849 31.5%, .937 38.1%, .968 41.8%, .991 45.7%, 1.006 50.1%, 1.015 55%, 1.017 63.9%, 1.001 85.9%, 1);

  /* legacy aliases */
  --hf-canvas: var(--hf3-canvas); --hf-surface: var(--hf3-surface); --hf-ink: var(--hf3-ink);
  --hf-muted: var(--hf3-muted); --hf-border: var(--hf3-line); --hf-accent: var(--hf3-brand);
  --hf-accent-hover: var(--hf3-brand-hover); --hf-soft: var(--hf3-brand-soft); --hf-danger: var(--hf3-danger);
  accent-color: var(--hf3-brand);
}

@theme inline {
  --color-canvas: var(--hf3-canvas); --color-surface: var(--hf3-surface); --color-sunken: var(--hf3-sunken);
  --color-ink: var(--hf3-ink); --color-ink-soft: var(--hf3-ink-2); --color-muted: var(--hf3-muted);
  --color-line: var(--hf3-line); --color-line-strong: var(--hf3-line-strong);
  --color-brand: var(--hf3-brand); --color-brand-soft: var(--hf3-brand-soft);
  --color-night: var(--hf3-night); --color-sprout: var(--hf3-sprout);
  --color-danger: var(--hf3-danger); --color-danger-soft: var(--hf3-danger-soft);
  --color-warning: var(--hf3-warning); --color-warning-soft: var(--hf3-warning-soft);
  --color-info: var(--hf3-info); --color-info-soft: var(--hf3-info-soft);
  --color-success: var(--hf3-success); --color-success-soft: var(--hf3-success-soft);
  --font-display: var(--hf3-font-display);
  --radius-field: var(--hf3-r-field); --radius-card: var(--hf3-r-card); --radius-sheet: var(--hf3-r-sheet);
  --shadow-raised: var(--hf3-shadow-2); --shadow-float: var(--hf3-shadow-float);
}

body { background: var(--hf3-canvas); color: var(--hf3-ink); font-family: var(--hf3-font-ui); }
::selection { background: var(--hf3-sprout); color: var(--hf3-ink); }
.hf-num { font-variant-numeric: tabular-nums; }
.hf-display { font-family: var(--hf3-font-display); font-weight: 400; letter-spacing: -.01em; }
.hf-muted { color: var(--hf3-muted); }

/* ---- 房签 ---- */
.hf-tag {
  --c: var(--tag-1); --hole: 10px; --hole-r: 4px;
  position: relative; display: inline-grid; place-items: end center; flex: none;
  width: 44px; height: 56px; padding-bottom: 7px; border-radius: 9px 9px 12px 12px;
  background: var(--c); color: var(--hf3-ink); font: 23px/1 var(--hf3-font-display);
  box-shadow: inset 0 -2px 0 #0000001f, 0 3px 8px #1c1d1826;
  -webkit-mask: radial-gradient(circle at 50% var(--hole), transparent var(--hole-r), #000 calc(var(--hole-r) + .6px));
          mask: radial-gradient(circle at 50% var(--hole), transparent var(--hole-r), #000 calc(var(--hole-r) + .6px));
}
.hf-tag[data-size=sm] { --hole: 7px; --hole-r: 2.8px; width: 30px; height: 38px; font-size: 16px; padding-bottom: 5px; border-radius: 7px 7px 9px 9px; }
.hf-tag[data-size=xs] { --hole: 5px; --hole-r: 2px; width: 22px; height: 28px; font-size: 12px; padding-bottom: 4px; border-radius: 5px 5px 7px 7px; box-shadow: none; }
.hf-tag[data-size=lg] { --hole: 14px; --hole-r: 5.5px; width: 64px; height: 82px; font-size: 34px; padding-bottom: 10px; }
.hf-tag[data-tilt] { transform: rotate(-5deg); transform-origin: 50% var(--hole); transition: transform 420ms var(--hf3-spring); }

/* ---- card ---- */
.hf-card { --c: var(--tag-1); position: relative; display: flex; flex-direction: column; background: var(--hf3-surface); border: 1px solid var(--hf3-line); border-radius: var(--hf3-r-card); box-shadow: var(--hf3-shadow-1); transition: box-shadow 220ms var(--hf3-ease), transform 220ms var(--hf3-ease); }
.hf-card:hover { box-shadow: var(--hf3-shadow-2); transform: translateY(-2px); }
.hf-card:hover .hf-tag[data-tilt], .hf-card:focus-within .hf-tag[data-tilt] { transform: rotate(0); }
.hf-card[data-selected] { border-color: var(--hf3-ink); box-shadow: 0 0 0 1px var(--hf3-ink), var(--hf3-shadow-2); }
.hf-card[data-dim] { opacity: .62; }
.hf-cover { position: relative; aspect-ratio: 16 / 10; overflow: hidden; border-radius: calc(var(--hf3-r-card) - 1px) calc(var(--hf3-r-card) - 1px) 0 0; background: color-mix(in oklab, var(--c) 24%, var(--hf3-surface)); }
.hf-cover-type { position: absolute; left: 20px; top: 20px; font: 44px/1 var(--hf3-font-display); color: color-mix(in oklab, var(--c) 30%, var(--hf3-ink)); }
.hf-cover-type small { display: block; margin-top: 6px; font: 600 13px/1 var(--hf3-font-ui); opacity: .8; }
.hf-cover-plan { position: absolute; right: -6px; top: 14px; width: 58%; height: 86%; color: color-mix(in oklab, var(--c) 55%, var(--hf3-ink)); opacity: .32; }
.hf-cover-chip { position: absolute; top: 12px; right: 12px; }
.hf-card-body { position: relative; display: grid; gap: 4px; padding: 18px 20px 16px; }
.hf-card-tag { position: absolute; left: 18px; top: -42px; }
.hf-card-title, .hf-card-sub { margin-left: 56px; }
.hf-card-title { font-size: 16px; font-weight: 600; line-height: 1.4; }
.hf-card-sub { font-size: 13px; color: var(--hf3-muted); display: flex; gap: 6px; align-items: center; }
.hf-stretched::after { content: ""; position: absolute; inset: 0; border-radius: var(--hf3-r-card); }
.hf-stretched:focus-visible { outline: none; }
.hf-stretched:focus-visible::after { outline: 2px solid var(--hf3-brand); outline-offset: 3px; }
.hf-card-rent { margin-top: 12px; display: flex; align-items: baseline; gap: 6px; }
.hf-card-rent strong { font: 34px/1 var(--hf3-font-display); }
.hf-card-rent span, .hf-rent-unit { color: var(--hf3-muted); font-size: 13px; }
.hf-card-facts { display: flex; gap: 14px; flex-wrap: wrap; font-size: 14px; color: var(--hf3-ink-2); font-variant-numeric: tabular-nums; }
.hf-card-facts span { display: inline-flex; align-items: center; gap: 5px; }
.hf-card-foot { margin-top: 12px; padding-top: 12px; min-height: 44px; border-top: 1px dashed var(--hf3-line-strong); display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 13px; }
.hf-pick { position: relative; z-index: 2; display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--hf3-line-strong); background: var(--hf3-surface); font-size: 13px; font-weight: 600; }
.hf-pick::before { content: ""; position: absolute; inset: -4px; } /* 44px hit area */
.hf-pick[aria-pressed=true] { background: var(--hf3-ink); border-color: var(--hf3-ink); color: #fff; }
.hf-rating { display: inline-flex; align-items: center; gap: 5px; color: var(--hf3-ink-2); }
.hf-rating[data-kind=overall] svg { color: #b9800f; fill: #f0b43a; }
.hf-rating[data-kind=expected] svg { color: #b0416a; fill: #f19bb8; }

/* ---- chips ---- */
.hf-chip { display: inline-flex; align-items: center; gap: 5px; min-height: 26px; padding: 0 10px; border-radius: 999px; font-size: 12px; font-weight: 600; white-space: nowrap; }
.hf-chip[data-tone=info] { background: var(--hf3-info-soft); color: var(--hf3-info); }
.hf-chip[data-tone=success] { background: var(--hf3-success-soft); color: var(--hf3-success); }
.hf-chip[data-tone=warning] { background: var(--hf3-warning-soft); color: var(--hf3-warning); }
.hf-chip[data-tone=quiet] { background: var(--hf3-sunken); color: var(--hf3-muted); }
.hf-chip[data-tone=ink] { min-height: 20px; background: var(--hf3-ink); color: #fff; }
.hf-cover .hf-chip { box-shadow: var(--hf3-shadow-1); }

/* ---- buttons (extends v1 Button with night/sprout variants) ---- */
.hf-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 0 18px; border-radius: 999px; border: 1px solid var(--hf3-line-strong); background: var(--hf3-surface); color: var(--hf3-ink); font-size: 14px; font-weight: 600; white-space: nowrap; text-decoration: none; transition: transform 160ms var(--hf3-ease), background-color 160ms; }
.hf-btn:active { transform: scale(.97); }
.hf-btn[data-size=sm] { min-height: 36px; padding: 0 14px; font-size: 13px; }
.hf-btn[data-variant=primary] { background: var(--hf3-brand); border-color: var(--hf3-brand); color: #fff; }
.hf-btn[data-variant=ghost] { border-color: transparent; background: transparent; color: var(--hf3-ink-2); }
.hf-btn[data-variant=sprout] { background: var(--hf3-sprout); border-color: var(--hf3-sprout); color: var(--hf3-ink); }
.hf-btn[data-variant=ghost-night] { border-color: transparent; background: transparent; color: #d8d7cf; }

/* ---- tray ---- */
.hf-tray { position: fixed; left: 50%; bottom: 24px; z-index: 40; translate: -50% 0; display: flex; align-items: center; gap: 14px; padding: 8px 8px 8px 18px; border-radius: 999px; background: var(--hf3-night); color: #f4f3ee; box-shadow: var(--hf3-shadow-float); }
.hf-tray-tags { display: flex; }
.hf-tray-tags > * + * { margin-left: -6px; }
.hf-tray-tags .hf-tag:nth-child(odd) { rotate: -6deg; } .hf-tray-tags .hf-tag:nth-child(even) { rotate: 5deg; }
.hf-tray-tags .hf-tag { animation: hf-jingle 520ms var(--hf3-spring); }
@keyframes hf-jingle { from { translate: 0 -10px; scale: 1.15; } }
.hf-tray-slot { width: 30px; height: 38px; border-radius: 7px 7px 9px 9px; border: 1.5px dashed #ffffff40; }
.hf-tray-text { font-size: 14px; color: #d8d7cf; white-space: nowrap; }
.hf-tray-text b { color: #fff; }

/* ---- now card ---- */
.hf-now { --c: var(--tag-6); position: relative; isolation: isolate; padding: 18px; border-radius: 24px; background: var(--hf3-night); color: #f4f3ee; overflow: hidden; }
.hf-now::before { content: ""; position: absolute; inset: 0; z-index: -1; background: radial-gradient(120% 80% at 100% 0%, color-mix(in oklab, var(--c) 38%, transparent), transparent 60%); }
.hf-now-head { display: flex; gap: 14px; align-items: flex-start; }
.hf-now-when { font-size: 13px; color: #c9c8bf; } .hf-now-when b { color: var(--hf3-sprout); }
.hf-now-title { margin-top: 2px; font-size: 18px; font-weight: 600; line-height: 1.35; color: #fff; }
.hf-now-sub { font-size: 13px; color: #a9a89e; }
.hf-now-actions { margin-top: 16px; display: grid; grid-template-columns: repeat(var(--n, 3), 1fr); gap: 8px; }
.hf-now-actions[data-count="2"] { --n: 2; } .hf-now-actions[data-count="1"] { --n: 1; }
.hf-now-actions button { min-height: 64px; display: grid; justify-items: center; align-content: center; gap: 4px; border: 0; border-radius: 16px; background: #ffffff12; color: #fff; font-size: 13px; font-weight: 600; }
.hf-now-actions button[data-primary] { background: var(--hf3-sprout); color: var(--hf3-ink); }

/* ---- route ---- */
.hf-route { list-style: none; padding: 0; margin: 0; }
.hf-stop { --c: var(--tag-1); display: grid; grid-template-columns: 52px 34px 1fr; gap: 10px; padding-bottom: 18px; }
.hf-stop:last-child { padding-bottom: 0; }
.hf-stop-time { padding-top: 8px; text-align: right; font-weight: 700; }
.hf-stop-time small { display: block; font-size: 11px; font-weight: 500; color: var(--hf3-muted); }
.hf-stop-rail { position: relative; display: grid; justify-items: center; align-content: start; align-self: stretch; }
.hf-stop-rail::after { content: ""; position: absolute; top: 40px; bottom: -18px; width: 4px; border-radius: 4px; background: linear-gradient(var(--c), var(--next)); }
.hf-stop:last-child .hf-stop-rail::after { display: none; }
.hf-stop[data-state=done] .hf-stop-rail::after { background: var(--hf3-line-strong); }
.hf-stop-card { display: grid; gap: 2px; padding: 10px 14px 12px; border-radius: 16px; background: var(--hf3-surface); border: 1px solid var(--hf3-line); color: inherit; text-decoration: none; }
.hf-stop[data-state=next] .hf-stop-card { border-color: var(--hf3-ink); box-shadow: 0 0 0 1px var(--hf3-ink); }
.hf-stop[data-state=done] .hf-stop-card { background: transparent; border-style: dashed; }
.hf-stop-title { font-size: 15px; font-weight: 600; } .hf-stop-meta, .hf-stop-leg { font-size: 13px; color: var(--hf3-muted); }

/* ---- triage ---- */
.hf-triage { display: grid; justify-items: center; gap: 14px; }
.hf-triage-stack { position: relative; width: min(340px, 100%); height: 380px; }
.hf-triage-card { position: absolute; inset: 0 0 auto; touch-action: pan-y; user-select: none; transition: transform 220ms var(--hf3-ease), opacity 220ms; }
.hf-triage-card[data-depth="1"] { transform: translateY(14px) scale(.94); opacity: .7; }
.hf-triage-card[data-depth="2"] { transform: translateY(26px) scale(.88); opacity: .4; }
.hf-triage-card[data-depth="0"] { transform: translateX(var(--dx, 0)) rotate(calc(var(--dx, 0px) / 24)); transition-duration: 0ms; }
.hf-triage-card[data-leaving=rejected] { transform: translateX(-120%) rotate(-12deg); opacity: 0; transition-duration: 220ms; }
.hf-triage-card[data-leaving=prioritized] { transform: translateX(120%) rotate(12deg); opacity: 0; transition-duration: 220ms; }
.hf-triage-card[data-leaving=skip] { transform: translateY(40px) scale(.9); opacity: 0; transition-duration: 220ms; }
.hf-triage-card[data-hint=rejected] { outline: 3px solid var(--hf3-danger); outline-offset: 4px; border-radius: 24px; }
.hf-triage-card[data-hint=prioritized] { outline: 3px solid var(--hf3-brand); outline-offset: 4px; border-radius: 24px; }
.hf-triage-actions { display: flex; gap: 18px; }
.hf-round { display: grid; justify-items: center; gap: 4px; min-width: 64px; border: 0; background: none; font-size: 12px; color: var(--hf3-muted); }
.hf-round svg { box-sizing: content-box; padding: 16px; border-radius: 999px; border: 1px solid var(--hf3-line-strong); background: var(--hf3-surface); color: var(--hf3-ink); }
.hf-round[data-primary] svg { background: var(--hf3-ink); border-color: var(--hf3-ink); color: #fff; }

/* ---- seal ---- */
.hf-sealed { position: relative; display: inline-block; margin: 0 28px 14px 0; }
.hf-seal { position: absolute; right: -28px; bottom: -14px; width: 54px; height: 54px; display: grid; place-items: center; border-radius: 9px; background: var(--hf3-seal); color: #fff6ef; font: 900 34px/1 "Songti SC", "STSong", "SimSun", serif; box-shadow: inset 0 0 0 3px #fff6ef, inset 0 0 0 4px var(--hf3-seal); rotate: -10deg; animation: hf-stamp 520ms var(--hf3-spring) 200ms both; }
@keyframes hf-stamp { from { scale: 1.9; rotate: -24deg; opacity: 0; } 40% { opacity: 1; } }

/* ---- rent figure ---- */
.hf-rent { display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; }
.hf-rent strong { font-size: 34px; line-height: 1; } .hf-rent[data-size=lg] strong { font-size: 56px; }
.hf-rent-was { display: inline-flex; gap: 6px; font-size: 13px; color: var(--hf3-muted); }
.hf-rent-was [data-down] { color: var(--hf3-success); font-weight: 700; }

/* ---- dock (mobile) ---- */
.hf-dock { position: fixed; left: 50%; bottom: max(14px, env(safe-area-inset-bottom)); translate: -50% 0; z-index: 40; width: min(398px, calc(100% - 24px)); display: grid; grid-template-columns: repeat(5, 1fr); align-items: center; padding: 6px; border-radius: 28px; background: var(--hf3-night); box-shadow: var(--hf3-shadow-float); }
.hf-dock-tab { display: grid; justify-items: center; gap: 2px; min-height: 52px; padding-top: 7px; border-radius: 22px; color: #a9a89e; font-size: 11px; font-weight: 600; text-decoration: none; }
.hf-dock-tab[aria-current=page] { color: #fff; background: var(--hf3-night-2); }
.hf-dock-tab[aria-current=page] svg { color: var(--hf3-sprout); }
.hf-dock-add { justify-self: center; width: 52px; height: 52px; display: grid; place-items: center; border-radius: 999px; background: var(--hf3-sprout); color: var(--hf3-ink); }
@media (min-width: 1024px) { .hf-dock { display: none; } }
@media (max-width: 1023px) { .hf-tray { bottom: calc(86px + env(safe-area-inset-bottom)); } .hf-tray-hint, .hf-tray [data-variant=ghost-night] { display: none; } }

/* ---- command palette ---- */
.hf-palette { width: min(640px, calc(100% - 24px)); margin: 12vh auto auto; padding: 0; border: 0; background: transparent; }
.hf-palette::backdrop { background: #1c1d1866; backdrop-filter: blur(2px); }
.hf-palette-panel { overflow: hidden; border-radius: var(--hf3-r-sheet); background: var(--hf3-surface); box-shadow: var(--hf3-shadow-float); }
.hf-palette-input { display: flex; align-items: center; gap: 10px; padding: 0 18px; border-bottom: 1px solid var(--hf3-line); }
.hf-palette-input input { flex: 1; height: 56px; border: 0; background: transparent; font-size: 16px; outline: none; }
.hf-palette-list { max-height: 50vh; overflow: auto; padding: 8px; margin: 0; list-style: none; }
.hf-palette-item { display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 0 12px; border-radius: 12px; cursor: pointer; }
.hf-palette-item[aria-selected=true] { background: var(--hf3-sunken); }
.hf-palette-label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hf-palette-foot { padding: 10px 18px; border-top: 1px solid var(--hf3-line); font-size: 12px; color: var(--hf3-muted); }

/* ---- shared-element morph (React <ViewTransition share="hf-morph">) ---- */
::view-transition-group(.hf-morph) { animation-duration: 320ms; animation-timing-function: var(--hf3-ease); }

@media (prefers-reduced-motion: reduce) {
  .hf-tag[data-tilt], .hf-card, .hf-triage-card, .hf-btn { transition-duration: 1ms !important; }
  .hf-tray-tags .hf-tag, .hf-seal { animation: none; }
  .hf-card:hover { transform: none; }
  ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation-duration: 1ms !important; }
}
```

### 6.2 房签身份：`src/lib/listing-tag.ts`

```ts
/**
 * 房签 (key tag) identity: a stable number + one of 8 colours per listing.
 * The colour only answers "which one is this"; the number is always shown with it.
 */
export const TAG_COLOR_COUNT = 8;

export type ListingTag = {
  /** 1-based, shown zero-padded: 1 → "01" */
  no: number;
  label: string;
  /** 1..8, maps to CSS var(--tag-N) */
  color: number;
};

export function tagFromNumber(no: number): ListingTag {
  const safe = Math.max(1, Math.floor(no));
  return {
    no: safe,
    label: safe < 100 ? String(safe).padStart(2, "0") : String(safe),
    color: ((safe - 1) % TAG_COLOR_COUNT) + 1,
  };
}

type TagSource = { id: string; createdAt: string; tagNo?: number };

/**
 * Interim derivation (no new stored data): number = rank by createdAt, oldest = 01.
 * Deleting a listing renumbers later ones, which is why persisting `tagNo`
 * (⚠️ needs review: export / import / clear coverage) is the target.
 */
export function deriveListingTags(listings: TagSource[]): Map<string, ListingTag> {
  const ordered = [...listings].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );
  const used = new Set(ordered.map((l) => l.tagNo).filter((n): n is number => typeof n === "number"));
  let next = 1;
  const result = new Map<string, ListingTag>();
  for (const listing of ordered) {
    if (typeof listing.tagNo === "number") {
      result.set(listing.id, tagFromNumber(listing.tagNo));
      continue;
    }
    while (used.has(next)) next += 1;
    used.add(next);
    result.set(listing.id, tagFromNumber(next));
  }
  return result;
}

/** Next number for a newly created listing when `tagNo` is persisted. */
export function nextTagNumber(listings: Array<{ tagNo?: number }>): number {
  return listings.reduce((max, l) => Math.max(max, l.tagNo ?? 0), 0) + 1;
}
```

样例输出：
- 三套房源 `a(11-01)`、`b(11-02)`、`c(11-03, tagNo=1)` 依次得到 a → 02、b → 03、c → 01：已保存的编号不变，新编号跳过已占用的值。
- `tagFromNumber(9)` 得到 `{ no: 9, label: "09", color: 1 }`：颜色循环，编号不重复。

> ⚠️ **数据决策（需要暂停评审）**
> - **过渡方案**：按 `createdAt` 推导编号，不新增数据。代价是删除一套房源后，后面房源的编号会整体前移。
> - **目标方案**：在 Listing 上保存 `tagNo`，新建时取当前最大值加 1；老数据在首次加载时，按 `createdAt` 顺序一次性补齐。
>   - 涉及设置页查看、JSON 导出、导入（旧备份没有 `tagNo` 时自动补齐）和清除。
>   - 需要补一条导入兼容测试。

### 6.3 统一图标：`src/components/ui/icon.tsx`

```tsx
import type { SVGProps } from "react";

/**
 * One authored icon set: 24px grid, 1.8 stroke, round caps.
 * Replaces the Unicode glyphs (♥ ★ ○ ◷ ✓ ✕) used as icons today.
 */
const PATHS = {
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.6-3.6" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5.5 9v11h13V9" /><path d="M10 20v-5h4v5" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  compare: <><rect x="3" y="4" width="7.5" height="16" rx="2" /><rect x="13.5" y="4" width="7.5" height="16" rx="2" /><path d="M6 9h2M16.5 9h2M6 13h2M16.5 13h2" /></>,
  map: <><path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z" /><path d="M9 4v14M15 6v14" /></>,
  shield: <><path d="M12 21s7.5-3.6 7.5-9.5V5.6L12 3 4.5 5.6v5.9C4.5 17.4 12 21 12 21Z" /><path d="m9 12 2.2 2.2L15.5 10" /></>,
  settings: <><path d="M14 17H4M20 7H10" /><circle cx="17" cy="17" r="3" /><circle cx="7" cy="7" r="3" /></>,
  filter: <><path d="M4 6h10M4 12h4M12 12h8M4 18h12" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></>,
  camera: <><path d="M4.5 7.5h3l1.8-2.5h5.4l1.8 2.5h3A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5V9a1.5 1.5 0 0 1 1.5-1.5Z" /><circle cx="12" cy="13.2" r="3.6" /></>,
  navigate: <path d="m3.5 10.8 17-7.3-7.3 17-1.9-7.8-7.8-1.9Z" />,
  checklist: <><rect x="5" y="4" width="14" height="17" rx="2.5" /><path d="M9 3v2.5h6V3M8.5 12l1.6 1.6 2.9-3M8.5 17h7" /></>,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  train: <><rect x="5.5" y="3.5" width="13" height="14" rx="3.5" /><path d="M5.5 11h13M8.5 21l1.5-3.5M15.5 21 14 17.5" /></>,
  ruler: <><path d="M3.5 16.5 16.5 3.5l4 4-13 13-4-4Z" /><path d="m7.5 12.5 2 2M10.5 9.5l2 2M13.5 6.5l2 2" /></>,
  star: <path d="m12 3.2 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8L12 3.2Z" />,
  heart: <path d="M12 20s-7.5-4.4-7.5-10A4.4 4.4 0 0 1 12 7.3 4.4 4.4 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10Z" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  undo: <><path d="M9 14 4.5 9.5 9 5" /><path d="M4.5 9.5H15a5 5 0 0 1 0 10h-3" /></>,
  minus: <path d="M5 12h14" />,
  more: <><circle cx="5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="19" cy="12" r="1.2" /></>,
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  size = 20,
  filled = false,
  className = "",
  ...rest
}: { name: IconName; size?: number; filled?: boolean } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={"shrink-0 " + className}
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}
```

### 6.4 房签组件：`src/components/ui/key-tag.tsx`

```tsx
import type { ListingTag } from "@/lib/listing-tag";

type KeyTagProps = {
  tag: ListingTag;
  size?: "xs" | "sm" | "md" | "lg";
  /** playful resting tilt; straightens on card hover via CSS */
  tilt?: boolean;
  className?: string;
};

/**
 * 房签：a coloured key tag with a punched hole and the listing number.
 * Decorative for assistive tech — the accessible name lives on the surrounding link,
 * so screen readers hear "02 号 五道口 · 华清嘉园一居" once (see ListingCard).
 */
export function KeyTag({ tag, size = "md", tilt = false, className = "" }: KeyTagProps) {
  return (
    <span
      aria-hidden="true"
      data-size={size}
      data-tilt={tilt || undefined}
      className={`hf-tag ${className}`}
      style={{ "--c": `var(--tag-${tag.color})` } as React.CSSProperties}
    >
      {tag.label}
    </span>
  );
}

/** Visually hidden prefix to pair with titles: <TagLabel tag={t} /> → "02 号 " */
export function TagLabel({ tag }: { tag: ListingTag }) {
  return <span className="sr-only">{tag.label} 号 </span>;
}
```

### 6.5 房源卡片 v3：`src/components/listing-card-v3.tsx`（取代 v1 §5.11）

使用前提：
- `next.config.ts` 中开启 `experimental: { viewTransition: true }`（依据本地文档 `node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/viewTransition.md`）。
- 在 `src/types` 下的任意 `.d.ts` 中加入 `/// <reference types="react/canary" />`，让 `import { ViewTransition } from "react"` 获得类型。
- 详情页头部用同名的 `<ViewTransition name={\`listing-cover-${id}\`} share="hf-morph">` 包住封面，用 `listing-tag-${id}` 包住房签，即可形成跨页过渡。
- 不支持的浏览器会直接跳转，不影响使用。
- 户型线稿 `<use href="#hf-plan" />` 需要在根布局中放一次 SVG `<symbol id="hf-plan">`。路径与样张中的 `specimen-v2/icons.svg#plan` 相同。

```tsx
import Link from "next/link";
import { ViewTransition } from "react";
import { ListingCardCoverPhoto } from "@/components/listing-card-cover-photo";
import { Icon } from "@/components/ui/icon";
import { KeyTag, TagLabel } from "@/components/ui/key-tag";
import { deriveListingAxes } from "@/lib/listing-axes";
import type { ListingTag } from "@/lib/listing-tag";
import { formatArea, formatMinutes, formatRent, formatViewingTime } from "@/lib/format";
import type { Listing } from "@/types/listing";
import type { ListingViewingRecord } from "@/types/listing-viewing-record";

type Props = {
  listing: Listing;
  tag: ListingTag;
  viewingRecord?: ListingViewingRecord | null;
  hasPhoto?: boolean;
  selected?: boolean;
  selectionDisabled?: boolean;
  onToggleSelect?: (listingId: string) => void;
};

export function ListingCardV3({
  listing, tag, viewingRecord = null, hasPhoto = false, selected = false, selectionDisabled = false, onToggleSelect,
}: Props) {
  const href = "/portfolio/" + encodeURIComponent(listing.id);
  const axes = deriveListingAxes(listing, viewingRecord);
  const layoutWord = listing.rentalType === "shared" ? "合租" : listing.layout || "户型待补";

  return (
    <article
      className="hf-card group"
      data-selected={selected || undefined}
      data-dim={axes.decision === "rejected" || undefined}
      style={{ "--c": `var(--tag-${tag.color})` } as React.CSSProperties}
    >
      {/* cover + tag morph into the detail header (shared element) */}
      <ViewTransition name={`listing-cover-${listing.id}`} share="hf-morph">
        <div className="hf-cover">
          {hasPhoto ? (
            <ListingCardCoverPhoto listingId={listing.id} title={listing.title} />
          ) : (
            <>
              <svg className="hf-cover-plan" viewBox="0 0 240 160" aria-hidden="true"><use href="#hf-plan" /></svg>
              <p className="hf-cover-type" aria-hidden="true">
                {layoutWord}
                <small>{formatArea(listing.area)}</small>
              </p>
            </>
          )}
          <span className="hf-cover-chip">
            {axes.progress === "scheduled" ? (
              <span className="hf-chip" data-tone="info"><Icon name="clock" size={13} />{formatViewingTime(viewingRecord?.plannedViewingAt)}</span>
            ) : axes.progress === "viewed" ? (
              <span className="hf-chip" data-tone="success"><Icon name="check" size={13} />{axes.viewedWithoutTime ? "已看" : "已看 " + formatViewingTime(viewingRecord?.viewedAt)}</span>
            ) : axes.decision === "rejected" ? (
              <span className="hf-chip" data-tone="quiet"><Icon name="x" size={13} />已排除</span>
            ) : axes.incomplete ? (
              <span className="hf-chip" data-tone="warning">待补全</span>
            ) : null}
          </span>
        </div>
      </ViewTransition>

      <div className="hf-card-body">
        <ViewTransition name={`listing-tag-${listing.id}`}>
          <span className="hf-card-tag"><KeyTag tag={tag} tilt /></span>
        </ViewTransition>

        <h2 className="hf-card-title">
          <Link href={href} className="hf-stretched">
            <TagLabel tag={tag} />
            {listing.title}
          </Link>
        </h2>
        <p className="hf-card-sub">
          {listing.district}{listing.addressHint ? " · " + listing.addressHint : ""}
          {axes.decision === "prioritized" ? <span className="hf-chip" data-tone="ink">优先</span> : null}
        </p>

        <p className="hf-card-rent">
          <strong>{formatRent(listing.rent)}</strong><span>/月</span>
        </p>
        <p className="hf-card-facts">
          <span><Icon name="train" size={16} />{formatMinutes(listing.commuteMinutes)}</span>
          <span><Icon name="ruler" size={16} />{formatArea(listing.area)}</span>
        </p>

        <div className="hf-card-foot">
          {axes.progress === "viewed" ? (
            viewingRecord?.overallRating ? (
              <span className="hf-rating" data-kind="overall"><Icon name="star" size={15} filled />看后 {viewingRecord.overallRating}/5</span>
            ) : <span className="hf-muted">已看，还没打分</span>
          ) : viewingRecord?.expectedRating ? (
            <span className="hf-rating" data-kind="expected"><Icon name="heart" size={15} filled />期待值 {viewingRecord.expectedRating}/5</span>
          ) : (
            <span className="hf-muted">{axes.progress === "scheduled" ? "等去看" : "还没约看"}</span>
          )}

          {onToggleSelect ? (
            <button
              type="button"
              className="hf-pick"
              aria-pressed={selected}
              disabled={selectionDisabled && !selected}
              onClick={() => onToggleSelect(listing.id)}
            >
              <Icon name={selected ? "check" : "plus"} size={16} />
              {selected ? "已选" : "比较"}
              <span className="sr-only">{tag.label} 号</span>
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
```

### 6.6 现在卡状态：`src/lib/viewing-now.ts`

```ts
import { dayOffset, parseLocalDateTime } from "@/lib/format";

/**
 * Flighty-style smart states for one viewing. Pure, so the 今天 page and the
 * home "Now" card render the same answer and it can be unit-tested with a fixed `now`.
 */
export type NowState =
  | { kind: "unscheduled" }
  | { kind: "later"; days: number }          // 2+ days away
  | { kind: "tomorrow" }
  | { kind: "today"; minutesUntil: number }  // > 90 min away, today
  | { kind: "soon"; minutesUntil: number }   // ≤ 90 min: show 导航过去 first
  | { kind: "onsite"; minutesSince: number } // -15 … +90 min: 验房 / 拍照 first
  | { kind: "needsRecord"; hoursSince: number } // passed, no viewedAt: 补记录
  | { kind: "recorded" };

const MIN = 60_000;

export function viewingNowState(
  record: { plannedViewingAt?: string; viewedAt?: string } | null,
  now: Date = new Date(),
): NowState {
  if (record?.viewedAt) return { kind: "recorded" };
  const planned = parseLocalDateTime(record?.plannedViewingAt);
  if (!planned) return { kind: "unscheduled" };

  const diffMin = Math.round((planned.getTime() - now.getTime()) / MIN);
  if (diffMin <= -90) return { kind: "needsRecord", hoursSince: Math.floor(-diffMin / 60) };
  if (diffMin <= 15) return { kind: "onsite", minutesSince: Math.max(0, -diffMin) };
  if (diffMin <= 90) return { kind: "soon", minutesUntil: diffMin };

  const days = dayOffset(planned, now);
  if (days === 0) return { kind: "today", minutesUntil: diffMin };
  if (days === 1) return { kind: "tomorrow" };
  return { kind: "later", days };
}

/** Which three big buttons the Now card shows, in order. */
export function nowActions(state: NowState): Array<"navigate" | "checklist" | "photo" | "record" | "reschedule" | "schedule"> {
  switch (state.kind) {
    case "soon":
      return ["navigate", "checklist", "photo"];
    case "onsite":
      return ["checklist", "photo", "record"];
    case "needsRecord":
      return ["record", "photo", "reschedule"];
    case "unscheduled":
      return ["schedule"];
    case "recorded":
      return [];
    default:
      return ["navigate", "reschedule"];
  }
}
```

样例输出（以 15:50 为当前时间）：

| 计划时间 | 状态 | 按钮 |
|---|---|---|
| 16:30 | `soon` 40 分钟 | 导航、验房、拍照 |
| 15:45 | `onsite` 5 分钟 | 验房、拍照、记录 |
| 12:00 | `needsRecord` 3 小时 | 记录、拍照、改时间 |
| 19:00 | `today` | 导航、改时间 |
| 明天 | `tomorrow` | 导航、改时间 |
| 7 天后 | `later` | 导航、改时间 |
| 无计划时间 | `unscheduled` | 约时间 |

### 6.7 现在卡：`src/components/now-card.tsx`

```tsx
import { Icon, type IconName } from "@/components/ui/icon";
import { KeyTag } from "@/components/ui/key-tag";
import { formatRent } from "@/lib/format";
import type { ListingTag } from "@/lib/listing-tag";
import { nowActions, type NowState } from "@/lib/viewing-now";

const ACTION: Record<ReturnType<typeof nowActions>[number], { icon: IconName; label: string }> = {
  navigate: { icon: "navigate", label: "导航过去" },
  checklist: { icon: "checklist", label: "开始验房" },
  photo: { icon: "camera", label: "拍照" },
  record: { icon: "check", label: "记录看房" },
  reschedule: { icon: "clock", label: "改时间" },
  schedule: { icon: "calendar", label: "约时间" },
};

function headline(state: NowState): string {
  switch (state.kind) {
    case "soon": return `${state.minutesUntil} 分钟后`;
    case "onsite": return state.minutesSince > 0 ? `已开始 ${state.minutesSince} 分钟` : "就是现在";
    case "needsRecord": return state.hoursSince > 0 ? `${state.hoursSince} 小时前看过` : "刚看完";
    case "today": return `今天 · 还有 ${Math.round(state.minutesUntil / 60)} 小时`;
    case "tomorrow": return "明天";
    case "later": return `${state.days} 天后`;
    case "unscheduled": return "还没约时间";
    case "recorded": return "已记录";
  }
}

/**
 * The one dark "now" surface on 今天 / home. Its buttons change with the state
 * (Flighty's smart states): before → 导航, on site → 验房/拍照, after → 补记录.
 */
export function NowCard({
  state, tag, title, rent, area, time, note, onAction,
}: {
  state: NowState;
  tag: ListingTag;
  title: string;
  rent: number;
  area?: number;
  time: string;              // "16:30"
  note?: string;             // "约了管家" / 看前提醒
  onAction: (action: ReturnType<typeof nowActions>[number]) => void;
}) {
  const actions = nowActions(state);
  return (
    <section className="hf-now" aria-label="下一场看房" style={{ "--c": `var(--tag-${tag.color})` } as React.CSSProperties}>
      <div className="hf-now-head">
        <KeyTag tag={tag} />
        <div className="min-w-0">
          <p className="hf-now-when"><b>{headline(state)}</b> · {time}{note ? " " + note : ""}</p>
          <h2 className="hf-now-title">{title}</h2>
          <p className="hf-now-sub hf-num">
            {formatRent(rent)}/月{typeof area === "number" ? ` · ${area}㎡` : ""}
          </p>
        </div>
      </div>
      {actions.length > 0 ? (
        <div className="hf-now-actions" data-count={actions.length}>
          {actions.map((a, i) => (
            <button key={a} type="button" data-primary={i === 0 || undefined} onClick={() => onAction(a)}>
              <Icon name={ACTION[a].icon} size={22} />
              {ACTION[a].label}
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
```

### 6.8 看房路线：`src/components/route-line.tsx`

```tsx
import Link from "next/link";
import { KeyTag } from "@/components/ui/key-tag";
import type { ListingTag } from "@/lib/listing-tag";

export type RouteStop = {
  listingId: string;
  tag: ListingTag;
  time: string;         // "16:30"
  title: string;
  meta: string;         // "¥8,900 · 看前提醒：问能否养猫"
  state: "done" | "next" | "later";
};

/**
 * 看房路线：the day's viewings as stations on one line, each segment in the
 * colour of the stop it leads to. Only shows times the user entered; travel time
 * between stops appears only when it has actually been computed.
 */
export function RouteLine({ stops, legs = {} }: { stops: RouteStop[]; legs?: Record<string, string> }) {
  return (
    <ol className="hf-route" aria-label="今天的看房路线">
      {stops.map((stop, index) => {
        const next = stops[index + 1];
        return (
          <li
            key={stop.listingId}
            className="hf-stop"
            data-state={stop.state}
            style={{
              "--c": `var(--tag-${stop.tag.color})`,
              "--next": next ? `var(--tag-${next.tag.color})` : "transparent",
            } as React.CSSProperties}
          >
            <p className="hf-stop-time hf-num">
              {stop.time}
              <small>{stop.state === "done" ? "已看" : stop.state === "next" ? "下一站" : ""}</small>
            </p>
            <span className="hf-stop-rail"><KeyTag tag={stop.tag} size="sm" /></span>
            <Link href={`/portfolio/${encodeURIComponent(stop.listingId)}`} className="hf-stop-card">
              <span className="hf-stop-title">{stop.title}</span>
              <span className="hf-stop-meta">{stop.meta}</span>
              {next && legs[stop.listingId] ? <span className="hf-stop-leg">到下一站 {legs[stop.listingId]}</span> : null}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
```

### 6.9 比较托盘：`src/components/compare-tray.tsx`

```tsx
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { KeyTag } from "@/components/ui/key-tag";
import type { ListingTag } from "@/lib/listing-tag";

const MAX = 4;

/**
 * 手里的钥匙：floating dark tray holding the tags you picked for comparison.
 * Replaces the light "已选择 0/4 套" panel. Selection lives in the URL (?pick=1,4)
 * so returning from /compare keeps it (see v1 UX-IA-03).
 */
export function CompareTray({
  picked,
  onClear,
}: {
  picked: Array<{ id: string; tag: ListingTag }>;
  onClear: () => void;
}) {
  if (picked.length === 0) return null;
  const ready = picked.length >= 2;
  const href = "/compare?ids=" + picked.map((p) => encodeURIComponent(p.id)).join(",");
  return (
    <div className="hf-tray" role="region" aria-label="已选比较">
      <div className="hf-tray-tags" aria-hidden="true">
        {picked.map((p) => <KeyTag key={p.id} tag={p.tag} size="sm" />)}
        {Array.from({ length: Math.max(0, 2 - picked.length) }, (_, i) => <span key={i} className="hf-tray-slot" />)}
      </div>
      <p className="hf-tray-text" aria-live="polite">
        已选 <b>{picked.length}</b> 套<span className="hf-tray-hint"> · 最多 {MAX} 套</span>
      </p>
      <button type="button" className="hf-btn" data-variant="ghost-night" data-size="sm" onClick={onClear}>清空</button>
      {ready ? (
        <Link href={href} className="hf-btn" data-variant="sprout" data-size="sm">
          比较这 {picked.length} 套<Icon name="arrow" size={16} />
        </Link>
      ) : (
        <span className="hf-tray-text">再选 1 套</span>
      )}
    </div>
  );
}
```

### 6.10 手机 Dock：`src/components/shell/dock.tsx`（取代 v1 §5.5 的底部标签栏）

```tsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/icon";

const TABS: Array<{ href: string; label: string; icon: IconName }> = [
  { href: "/portfolio", label: "房源", icon: "home" },
  { href: "/viewing-log", label: "看房", icon: "calendar" },
  { href: "/compare", label: "比较", icon: "compare" },
  { href: "/rent-map", label: "地图", icon: "map" },
];

const active = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + "/");

/**
 * Mobile dock (<1024px): a floating dark pill with the four journey tabs and a
 * centred 添加房源 button. 签约检查 / 设置 move to the top bar's icons.
 */
export function Dock() {
  const pathname = usePathname();
  const tab = (t: (typeof TABS)[number]) => (
    <Link key={t.href} href={t.href} aria-current={active(pathname, t.href) ? "page" : undefined} className="hf-dock-tab">
      <Icon name={t.icon} size={22} />
      {t.label}
    </Link>
  );
  return (
    <nav aria-label="主导航" className="hf-dock">
      {TABS.slice(0, 2).map(tab)}
      <Link href="/portfolio/new" className="hf-dock-add" aria-label="添加房源"><Icon name="plus" size={24} /></Link>
      {TABS.slice(2).map(tab)}
    </nav>
  );
}
```

### 6.11 快速筛一遍：`src/components/triage-deck.tsx`

> Next 的类型插件会对 `"use client"` 入口组件的函数型参数给出提示（例如 `renderCard`）。这不是错误：只要由客户端父组件（例如房源页的客户端组件）调用它，就没有问题。

```tsx
"use client";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

export type TriageDecision = "rejected" | "skip" | "prioritized";

type Props<T extends { id: string }> = {
  items: T[];
  renderCard: (item: T) => ReactNode;
  /** write through the business layer; return an undo function */
  onDecideAction: (item: T, decision: TriageDecision) => (() => void) | void;
  onDoneAction: () => void;
};

const THRESHOLD = 96; // px of horizontal drag that commits a decision

/**
 * 快速筛一遍：one listing at a time. Three equal paths to the same decision —
 * buttons, keyboard (← ↓ →) and, on touch, a horizontal swipe. Swipe is an
 * accelerator, never the only way. Undo is always one tap away.
 */
export function TriageDeck<T extends { id: string }>({ items, renderCard, onDecideAction, onDoneAction }: Props<T>) {
  const [index, setIndex] = useState(0);
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState<TriageDecision | null>(null);
  const undoStack = useRef<Array<() => void>>([]);
  const start = useRef<{ x: number; id: number } | null>(null);
  const current = items[index];

  const decide = useCallback((decision: TriageDecision) => {
    if (!current || leaving) return;
    const undo = onDecideAction(current, decision);
    undoStack.current.push(undo ?? (() => {}));
    setLeaving(decision);
    window.setTimeout(() => {
      setLeaving(null);
      setDx(0);
      setIndex((i) => i + 1);
    }, 220);
  }, [current, leaving, onDecideAction]);

  const undo = useCallback(() => {
    const fn = undoStack.current.pop();
    if (!fn) return;
    fn();
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select")) return;
      if (event.key === "ArrowLeft") decide("rejected");
      else if (event.key === "ArrowRight") decide("prioritized");
      else if (event.key === "ArrowDown") decide("skip");
      else if ((event.key === "z" || event.key === "Z") && (event.ctrlKey || event.metaKey)) undo();
      else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [decide, undo]);

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse") return; // mouse users get buttons + keys
    start.current = { x: event.clientX, id: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (start.current?.id === event.pointerId) setDx(event.clientX - start.current.x);
  }
  function endDrag() {
    if (!start.current) return;
    start.current = null;
    if (dx <= -THRESHOLD) decide("rejected");
    else if (dx >= THRESHOLD) decide("prioritized");
    else setDx(0);
  }

  if (!current) {
    return (
      <div className="hf-triage-done">
        <p className="hf-display">筛完了</p>
        <p className="hf-muted">共 {items.length} 套。改主意可以在房源页随时调整。</p>
        <button type="button" className="hf-btn" data-variant="primary" onClick={onDoneAction}>回到房源</button>
      </div>
    );
  }

  const hint = dx <= -40 ? "rejected" : dx >= 40 ? "prioritized" : null;
  return (
    <div className="hf-triage">
      <p className="hf-triage-progress hf-num" aria-live="polite">第 {index + 1} / {items.length} 套</p>
      <div className="hf-triage-stack">
        {items.slice(index + 1, index + 3).reverse().map((item, i) => (
          <div key={item.id} className="hf-triage-card" data-depth={2 - i} aria-hidden="true">{renderCard(item)}</div>
        ))}
        <div
          className="hf-triage-card"
          data-depth={0}
          data-leaving={leaving ?? undefined}
          data-hint={hint ?? undefined}
          style={{ "--dx": `${dx}px` } as React.CSSProperties}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={() => { start.current = null; setDx(0); }}
          onLostPointerCapture={endDrag}
        >
          {renderCard(current)}
        </div>
      </div>
      <div className="hf-triage-actions">
        <button type="button" className="hf-round" onClick={() => decide("rejected")}><Icon name="x" size={24} /><span>排除</span></button>
        <button type="button" className="hf-round" onClick={() => decide("skip")}><Icon name="minus" size={24} /><span>先放着</span></button>
        <button type="button" className="hf-round" data-primary onClick={() => decide("prioritized")}><Icon name="heart" size={24} /><span>优先</span></button>
      </div>
      <button type="button" className="hf-btn" data-variant="ghost" data-size="sm" onClick={undo} disabled={index === 0}>
        <Icon name="undo" size={16} />撤销上一个
      </button>
    </div>
  );
}
```

调用示例（在房源页的客户端组件中使用）：

```tsx
<TriageDeck
  items={freshListings}
  renderCard={(l) => <ListingCardV3 listing={l} tag={tags.get(l.id)!} viewingRecord={records.get(l.id)} />}
  onDecideAction={(l, d) => {
    if (d === "skip") return;
    const prev = l.status;
    saveListingStatus(l.id, statusForDecision(prev, d));
    return () => saveListingStatus(l.id, prev);
  }}
  onDoneAction={() => router.push("/portfolio")}
/>
```

### 6.12 命令面板：`src/components/command-palette.tsx`

```tsx
"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { KeyTag } from "@/components/ui/key-tag";
import type { ListingTag } from "@/lib/listing-tag";

export type PaletteListing = { id: string; title: string; district: string; tag: ListingTag };
type Command = { id: string; label: string; hint?: string; icon?: IconName; tag?: ListingTag; href: string };

const STATIC: Command[] = [
  { id: "new", label: "添加房源", icon: "plus", href: "/portfolio/new" },
  { id: "today", label: "今天的看房", icon: "calendar", href: "/viewing-log" },
  { id: "compare", label: "比较优先考虑的房源", icon: "compare", href: "/compare" },
  { id: "map", label: "打开租金地图", icon: "map", href: "/rent-map" },
  { id: "backup", label: "导出备份", icon: "shield", href: "/settings#backup" },
];

/** "#7" / "07" / "7号" → 7 */
function parseTagQuery(q: string): number | null {
  const m = q.trim().match(/^#?0*(\d{1,3})号?$/);
  return m ? Number(m[1]) : null;
}

/**
 * Ctrl/⌘ K：search listings by title, district or tag number, and jump to common
 * actions. Native <dialog> + combobox/listbox semantics; no extra dependency.
 */
export function CommandPalette({ listings }: { listings: PaletteListing[] }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.key === "k" || event.key === "K") && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setQuery("");
        setActive(0);
        dialog.current?.showModal();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const results = useMemo<Command[]>(() => {
    const q = query.trim().toLowerCase();
    const tagNo = parseTagQuery(q);
    const listingCommands = listings
      .filter((l) => !q || l.tag.no === tagNo || l.title.toLowerCase().includes(q) || l.district.includes(q))
      .slice(0, 6)
      .map<Command>((l) => ({ id: l.id, label: l.title, hint: l.district, tag: l.tag, href: `/portfolio/${encodeURIComponent(l.id)}` }));
    const actions = STATIC.filter((c) => !q || c.label.includes(q));
    return [...listingCommands, ...actions];
  }, [listings, query]);

  function go(command: Command | undefined) {
    if (!command) return;
    dialog.current?.close();
    router.push(command.href);
  }

  return (
    <dialog ref={dialog} className="hf-palette" aria-label="搜索与命令" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <div className="hf-palette-panel">
        <label className="hf-palette-input">
          <Icon name="search" />
          <input
            autoFocus
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(results.length - 1, i + 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
              if (e.key === "Enter") { e.preventDefault(); go(results[active]); }
            }}
            placeholder="搜索房源、#编号或命令"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={results[active] ? `${listId}-${results[active].id}` : undefined}
          />
        </label>
        <ul id={listId} role="listbox" className="hf-palette-list">
          {results.length === 0 ? <li className="hf-palette-empty">没有找到“{query}”</li> : null}
          {results.map((c, i) => (
            <li
              key={c.id}
              id={`${listId}-${c.id}`}
              role="option"
              aria-selected={i === active}
              className="hf-palette-item"
              onMouseMove={() => setActive(i)}
              onClick={() => go(c)}
            >
              {c.tag ? <KeyTag tag={c.tag} size="xs" /> : c.icon ? <Icon name={c.icon} /> : null}
              <span className="hf-palette-label">{c.label}</span>
              {c.hint ? <span className="hf-muted">{c.hint}</span> : null}
            </li>
          ))}
        </ul>
        <p className="hf-palette-foot">↑↓ 选择 · Enter 打开 · Esc 关闭</p>
      </div>
    </dialog>
  );
}
```

### 6.13 租金数字与定下印章

```tsx
import { formatRent, formatRentDelta } from "@/lib/format";

/**
 * Big rent number in the display face. After a price change (RC1 改价) the old
 * price stays visible, struck through, with the delta — the negotiation is part
 * of the story, so it is shown rather than silently overwritten.
 */
export function RentFigure({ rent, previous, size = "md" }: { rent: number; previous?: number; size?: "md" | "lg" }) {
  const changed = typeof previous === "number" && previous !== rent;
  return (
    <p className="hf-rent" data-size={size}>
      <strong className="hf-display">{formatRent(rent)}</strong>
      <span className="hf-rent-unit">/月</span>
      {changed ? (
        <span className="hf-rent-was">
          <s>{formatRent(previous)}</s>
          <span data-down={rent < previous || undefined}>{formatRentDelta(rent - previous)}</span>
        </span>
      ) : null}
    </p>
  );
}
```

```tsx
import { KeyTag } from "@/components/ui/key-tag";
import type { ListingTag } from "@/lib/listing-tag";

/**
 * 定下：the single celebratory moment in the product (peak-end).
 * A vermilion 白文印 "定" lands on the chosen tag once. ⚠️ Depends on the
 * terminal "已定下" status (v1 B8, needs review).
 */
export function SealedTag({ tag }: { tag: ListingTag }) {
  return (
    <span className="hf-sealed">
      <KeyTag tag={tag} size="lg" />
      <span className="hf-seal" aria-hidden="true">定</span>
    </span>
  );
}

export function DecisionSummary({
  title, saved, viewed, days,
}: { title: string; saved: number; viewed: number; days: number }) {
  return (
    <div className="hf-decided">
      <p className="hf-display hf-decided-title">就是它了：{title}</p>
      <p className="hf-muted">
        这次找房收藏 <b className="hf-num">{saved}</b> 套，看了 <b className="hf-num">{viewed}</b> 套，用了{" "}
        <b className="hf-num">{days}</b> 天。其余房源已归档，随时可以找回。
      </p>
    </div>
  );
}
```

---

## 7. 实施路线（接在 v1 B0–B8 之后）

v1 的 B0（显性问题）、B1（基础组件）、B2（外壳）、B3（两条状态轴）是前提。视觉批次 V1–V6 可以和 v1 的 B4–B7 交替进行：

| 批次 | 内容 | 前置 | 改数据？ | 估时 |
|---|---|---|---|---|
| **V1 基底** | v3 变量（§6.1，取代 v1 §5.1）；得意黑子集与 `next/font/local`；统一图标（§6.3）；把 Unicode 图标换成 `Icon`；Logo 改为 SVG 房签 | B1 | 否 | 1 天 |
| **V2 房签** | `listing-tag.ts`（先用推导方案）；`KeyTag`；卡片 v3；托盘；比较列头和地图标注改用房签 | V1、B3 | 否（推导方案） | 1.5–2 天 |
| **V3 手机与命令面板** | Dock；顶栏；命令面板；页脚压缩为一行 | V1、B2 | 否 | 1 天 |
| **V4 今天** | `viewing-now.ts`；现在卡；看房路线；「等你处理」；验房改为全屏分步 | V2、B4 | 否 | 2 天 |
| **V5 筛与动效** | 快速筛一遍；共享元素过渡；改价的 `RentFigure`；同一房间照片对比 | V2 | 否 | 1.5–2 天 |
| **V6 定下** ⚠️ | 印章与小结；归档；签约检查关联房源 | v1 B8 评审通过 | **是** | 1 天 |
| **V2b 房签持久化** ⚠️ | `tagNo` 写入与导入导出兼容 | 评审通过 | **是** | 0.5–1 天 |

**每批验收**（在 v1 文档 §7 的基础上补充）：
- 每个视觉元素只出现在它负责的数据旁边：房签只表示房源，印章只表示定下，地铁线只表示一天的路线。
- 抽查色弱模拟（Chrome DevTools → Rendering → Emulate vision deficiencies → Deuteranopia）：仍然能靠编号区分房源。
- 开启「减少动态效果」后，房签不倾斜，印章没有动画，页面切换直接跳转，状态变化仍然可见。
- 得意黑子集小于 80KB；首屏不因字体加载而跳动（使用 `font-display: swap`，并检查回退字体的度量）。
- 在 iPhone Safari 上，Dock 不遮挡页面最后一行内容（底部留白至少为 Dock 高度加安全区）。

---

## 8. 风险与护栏

| 风险 | 护栏 |
|---|---|
| 房签色太多，显得花哨 | 颜色**只出现在房签和以房签色为底的封面上**；界面其余部分只用一个品牌色和语义色。截图中的房源页整体仍然是安静的暖灰色调 |
| 得意黑的斜体风格太活泼，显得不够稳重 | 只用于标题、数字和户型字；正文、表单、表格一律使用系统字体 |
| 滑动筛选被看作「交友软件式」的轻率 | 文案用「排除 / 先放着 / 优先」，不用「喜欢 / 不喜欢」；桌面端没有滑动；每一步都可以撤销 |
| 「定」的印章被看作噱头 | 全流程只出现一次，而且是用户确认后才出现；之后的页面只保留小印章作为标记 |
| 共享元素过渡在 Safari 上表现不一致 | 只是渐进增强；不支持时直接跳转。React 文档也提示 Safari 的部分动画可能有差异 |
| 字体体积 | 只用子集；不加载完整的 1.15MB 文件 |
| 与 Phase 11 冲突 | 房签只是身份标识，不是分数；看房页仍然不显示系统分；现在卡和路线只使用看房记录中的时间 |

---

## 9. 需要负责人拍板的问题

1. **方向**：采用「钥匙牌」方向（本文），还是只执行 v1 文档的统一化方案（保守路线）？
2. **房签编号**：先用推导方案，接受删除后重新编号；还是直接评审 `tagNo` 持久化？
3. **首页插画**：现有的 AI 客厅和猫是保留在首页首屏，还是换成示例看板？

---

## 附：样张文件

- [specimen-v2/portfolio.html](specimen-v2/portfolio.html)：房源页，支持桌面和手机宽度。
- [specimen-v2/today.html](specimen-v2/today.html)：看房 · 今天，手机。
- [specimen-v2/parts.html](specimen-v2/parts.html)：比较表、快速筛、定下、费用、空状态、色板。

使用说明：
- 样张需要通过本地静态服务器打开，因为图标使用了 `<use href="icons.svg#…">`。在 `docs/ux-eval/specimen-v2` 目录下运行下面的命令，然后在浏览器打开 `http://127.0.0.1:8765/portfolio.html`：

  ```bash
  python -m http.server 8765
  ```

- 得意黑字体文件**没有放进仓库**（1.15MB）。截图是在临时目录里放了字体之后拍的。如果想在本地看到同样的效果，把 [得意黑 v2.0.1](https://github.com/atelier-anchor/smiley-sans/releases/tag/v2.0.1) 中的 `SmileySans-Oblique.ttf.woff2` 重命名为 `assets/smiley.woff2` 放进样张目录即可；不放的话会回退到系统黑体。
- 示例照片 `assets/room.jpg` 裁切自项目现有的 `public/images/phase-8a/home-hero-living-room.png`。

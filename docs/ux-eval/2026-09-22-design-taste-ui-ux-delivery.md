# HouseFolio UI/UX 改进交付记录

日期：2026-09-22  
位置：E:/Projects/housefolio  
分支：codex/home-ui-polish；修改前 HEAD：9baf528  
依据：已批准的 [A–C 方案](./2026-09-22-design-taste-ui-ux-proposal.md)。用户已明确允许使用独立 Playwright 浏览器验收。

## 已完成

- 统一首页与内页导航、当前页标记、手机菜单、键盘焦点和主次按钮，保留品牌、暖白与橄榄绿配色、原有图片。
- 候选房源页压缩重复介绍，突出标题、租金与通勤；分开真正空态和筛选无结果，增加选中房源的底部比较操作条。
- 看房记录保留三组视图，减少大色块；手机首屏能看到首套房源标题。评分触摸区域扩大，快速编辑明确反馈成功或失败，再次输入时清除旧成功提示。
- 编辑抽屉采用共用模态组件，加入焦点循环、Esc 退出、焦点返回、底部固定操作和未保存确认。保存失败时保留输入；保存并进入详情后能看到相同记录。
- 详情增加用途分区导航；录入增加字段旁错误、必填/选填、金额与面积单位、首个错误焦点；主标题移除 L1/L2 等内部术语。
- 比较页提供“只看不同项”和“聚焦两套”，固定顶部房源与左侧维度；参考分拆解和重复的逐套摘要按需展开。
- 设置页提供易读的数据数量概览，将原始存储项放入技术详情，将清除操作单独分区，并在备份动作附近说明 JSON 不含照片。

## 验证结果

| 检查 | 结果 |
| --- | --- |
| 本次修改的 TS/TSX 文件 ESLint | 通过，0 错误、0 警告 |
| TypeScript | 通过；独立 tsc 检查及最后生产构建类型检查均成功 |
| npm run build | 通过，退出码 0，12 个静态页面完成生成 |
| git diff --check | 通过 |
| Playwright 布局与可访问性 | 20 个页面/视口组合，0 页面横向溢出，0 axe 自动规则违规，0 页面运行时异常 |
| 核心交互 | 9 组通过，见下面的具体覆盖范围 |

桌面宽度 1440px 检查：首页、候选房源、看房记录、比较、详情、新增、设置、合同页外壳。390px 与 768px 检查：首页、候选房源、看房记录、比较、新增、设置。比较表内部横向滚动是有意设计。自动规则通过不等于完整人工无障碍认证。

交互覆盖：

1. 候选房源筛选无结果、清除筛选、选择一套时比较禁用、两套时进入比较。
2. 比较差异筛选、聚焦两套、切换房源、恢复全部与固定表头。
3. 快速评分写入和重新载入；期待值与总体评分独立；已排除不会自动写入已看房时间。
4. 快速文本成功提示、再次输入清除成功提示、模拟本机写入失败时保留输入并允许重试。
5. 抽屉初始焦点、Tab 循环、Esc 未保存确认、继续编辑、放弃修改和焦点返回。
6. 抽屉写入失败时不退出、保存后再次编辑、保存并进入详情后记录一致；抽屉自动可访问性检查通过。
7. 新增房源六个字段的错误提示、首个错误焦点、保存并重新载入详情。
8. 设置技术详情默认折叠、导出 JSON、选择导入文件并进入确认、取消导入与取消清除，资料保留。
9. 手机菜单当前页、Esc 关闭与焦点返回，以及手机抽屉无横向溢出。

所有浏览器操作均在独立临时上下文使用标注为“验收示例”的数据，未覆盖用户浏览器资料。未执行覆盖导入或清空用户数据。

## 截图与机器记录

截图使用临时验收数据，Next.js 开发指示器属于本地开发环境。

- [候选房源 · 桌面](C:/Users/renzh/.codex/visualizations/2026/09/22/01a0c84d-bd08-7ff0-8aa0-556589dbf753/housefolio-check/final/portfolio-desktop.png)
- [候选房源 · 手机](C:/Users/renzh/.codex/visualizations/2026/09/22/01a0c84d-bd08-7ff0-8aa0-556589dbf753/housefolio-check/final/portfolio-390-viewport.png)
- [看房记录 · 手机首屏](C:/Users/renzh/.codex/visualizations/2026/09/22/01a0c84d-bd08-7ff0-8aa0-556589dbf753/housefolio-check/final/viewing-390-viewport.png)
- [编辑抽屉 · 手机](C:/Users/renzh/.codex/visualizations/2026/09/22/01a0c84d-bd08-7ff0-8aa0-556589dbf753/housefolio-check/drawer-mobile.png)
- [比较 · 桌面](C:/Users/renzh/.codex/visualizations/2026/09/22/01a0c84d-bd08-7ff0-8aa0-556589dbf753/housefolio-check/final/compare-desktop.png)
- [设置 · 桌面](C:/Users/renzh/.codex/visualizations/2026/09/22/01a0c84d-bd08-7ff0-8aa0-556589dbf753/housefolio-check/final/settings-desktop.png)
- [页面检查 JSON](C:/Users/renzh/.codex/visualizations/2026/09/22/01a0c84d-bd08-7ff0-8aa0-556589dbf753/housefolio-check/final/visual-check.json)
- [交互检查 JSON](C:/Users/renzh/.codex/visualizations/2026/09/22/01a0c84d-bd08-7ff0-8aa0-556589dbf753/housefolio-check/interaction-check.json)

本地预览：[http://127.0.0.1:3105](http://127.0.0.1:3105)。该地址的浏览器资料按 origin 隔离，不会自动显示其他域名或端口下的既有房源。

## 范围与限制

- 本次没有改动 canonical 业务存储、JSON 格式、导入契约、评分算法、AI 请求内容或法律/同意声明；没有新增持久化数据。
- 原有 AGENTS.md、package 文件、Next 配置修改及 OCR 文件保持原状；未进行提交、推送或部署。验收工具仅安装在上面的独立工具目录。
- 环境策略禁止读取 .env.local。Next.js 自动加载该文件时报告 EPERM，但最后生产构建成功退出。未绕过权限，也未取得密钥。
- 浏览器验收拦截 /api 请求，未调用真实 AI 或高德服务。依赖真实配置的地图、通勤和 AI 接口未在本轮验收。
- 合同页只做共享导航和页面外壳回归；未验收 OCR、合同处理逻辑和真实照片导入/清除。
- 本轮完成后停止增加新功能；完整深色主题、草稿持久化和高级搜索仍按方案留待独立需求。

# HouseFolio 历史产品设计思路与战略文档归档总录

> **归档日期**：2026-12-12  
> **归档性质**：本目录及下列历史文档仅作项目演进脉络留档与追溯证据使用，**自 2026-12-12 起不再对 HouseFolio 后续产品设计与架构决策起指导作用**。  
> **当前唯一权威总纲**：
> - 产品设计思路与设计哲学：[PRODUCT_DESIGN_AND_PHILOSOPHY.md](../product/PRODUCT_DESIGN_AND_PHILOSOPHY.md)
> - 顶层战略与架构演进白皮书：[2026-12-12-housefolio-v2-whitepaper.md](../product/2026-12-12-housefolio-v2-whitepaper.md)
> - 全仓文档导航：[INDEX.md](../INDEX.md)

---

## 已归档并被 V2.0 取代的历史指导文档清单

| 演进代际 | 历史文档 | 原定位与历史贡献 | 归档原因与取代去向 |
| :---: | :--- | :--- | :--- |
| **v1.0–v1.3** | [2026-05-01.md](../dev-log/2026-05-01.md) | 项目初始化日建立“L1 LBS / L2 算法评分 / L3 AI 解释”单向三层决策模型与“不抓取、非中介”原始底线 | 历史开发日志原样保留。原单向三层与线性评分观已被 V2.0 的“五层人机双面协作架构”取代。 |
| **v2.0（早期）** | [phase-3d-v2-roadmap-realignment.md](../architecture/phase-3d-v2-roadmap-realignment.md) | 将“本地优先、默认私有、数据权利前置”确立为产品形态；明确了早期单机与求职作品集 Demo 边界 | 原文顶部已标注归档。求职作品集 Demo 导向、单设备隔离假设及“禁止 AI 参与深度排查/禁止照片参与跨端流”已被 V2.0 彻底升级取代。 |
| **v1–v3 门面** | [README-v1-legacy.md](README-v1-legacy.md) | 2026-05 至 2026-10 期间主仓库 `README.md` 完整快照（含 Phase 4/8A 作品集演示脚本与早期 `/rent-map` 规划） | 已被全新 V2.0 `README.md` 覆盖；原快照完整保留于此目录以便追溯。 |
| **V1 战略总评** | [2026-12-08-housefolio-master-product-and-strategy-report.md](../ux-eval/2026-12-08-housefolio-master-product-and-strategy-report.md) | 首次完成工程代码实证审计与中国真实租房博弈场景双视角融合，提出 14 项 P0–P3 改进蓝图 | 原文顶部已标注归档。其提出的 Wave 0–4 绝大部分核心能力已于 2026-12-09 至 12-12 落地；其战略框架已升级并完整融合进 [2026-12-12-housefolio-v2-whitepaper.md](../product/2026-12-12-housefolio-v2-whitepaper.md)。 |
| **V4 执行路线** | [2026-12-09-v4-unified-execution-roadmap.md](../ux-eval/2026-12-09-v4-unified-execution-roadmap.md) | 裁决 Keytag M2/M3 与 12-08 报告的 4 项冲突，规划并驱动完成 Wave 0 至 Wave 4 全部交付 | 原文顶部已标注归档。Wave 0–4 已收官，后续 Wave 5–8 演进路线由 V2.0 白皮书统一接管。 |

---

## 仍继续生效的工程级专项约束（非顶层产品哲学，不归档）

以下文档属于具体的代码架构与数据一致性硬约束，在 V2.0 下继续作为工程底座沿用：
- [AGENTS.md](../../AGENTS.md) 与 [2026-06-06-phase-11-viewing-log-harness-v1.0.md](../architecture/2026-06-06-phase-11-viewing-log-harness-v1.0.md)（单一数据源 `listingId` 约束、禁止组件直操作存储与平台 SDK、Phase 10 OCR 隔离红线）
- [2026-12-02-ui-ux-v2-keytag-direction.md](../ux-eval/2026-12-02-ui-ux-v2-keytag-direction.md)（仅限「钥匙牌」视觉识别与色彩语义规范部分）

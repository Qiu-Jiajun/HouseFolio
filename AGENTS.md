<!-- BEGIN:nextjs-agent-rules -->
# Next.js version guidance

When changing Next.js APIs or conventions, check the installed version and read the relevant guide in `node_modules/next/dist/docs/`. If those local docs are absent, use official documentation matching the installed version. Read only what the task needs and heed deprecations.
<!-- END:nextjs-agent-rules -->

<!-- BEGIN:housefolio-phase-11 -->
# HouseFolio Phase 11 Codex Instructions

Before planning, reviewing, or modifying Phase 11 code, read:

```
docs/architecture/2026-06-06-phase-11-viewing-log-harness-v1.0.md
```

Phase 11 adds:

```
/viewing-log
看房计划与记录助手
```

Hard rules:

* `/viewing-log` is a convenience projection over the same canonical listing data used by `/portfolio` and `/portfolio/[id]`.
* It is not a second database.
* Use `listingId` as the only relationship key.
* Do not duplicate title, rent, address, photos, commute, notes, status, or ratings.
* Any field shown or edited in the `/viewing-log` drawer must also surface in `/portfolio/[id]`.
* Pages and components must not directly manipulate localStorage, IndexedDB, or platform SDKs. Use shared business-layer functions.
* `/viewing-log` must not display system reference score, recommendation score, or system stars.
* Unviewed listings show user-entered `期待值`.
* Viewed listings show user-entered `总体评分`.
* Preserve the two ratings independently.
* `已排除` does not imply `已看房`.
* Any new local data must be covered by Settings view, JSON export, JSON import, and local clear.
* User-facing Chinese copy belongs in `src/content/zh-cn.ts` where practical.
* Use adaptive Codex batching: prefer one cohesive module task when scope is clear and risk is low.
* Do not touch the Phase 10 OCR worktree, runner, scratch workspace, or evidence.

For build or local-check failures, diagnose and fix problems caused by this task, then rerun the affected checks. If the environment prevents a build, report it as unverified; other checks do not establish a passing build.

Pause with:

```
PAUSE_FOR_REVIEW
```

when:

* canonical authority is unclear;
* old JSON import compatibility is uncertain;
* diff expands beyond approved files;
* task crosses into OCR or fragile shared state.
<!-- END:housefolio-phase-11 -->

<!-- BEGIN:housefolio-v2-rules -->
# HouseFolio V2.0 工程与合规红线

权威入口见[产品设计与哲学](docs/product/PRODUCT_DESIGN_AND_PHILOSOPHY.md)、[V2.0 白皮书](docs/product/2026-12-12-housefolio-v2-whitepaper.md)、[文档索引](docs/INDEX.md)与[非商业纯公益独立性承诺](PUBLIC_INTEREST_PLEDGE.md)。

1. **零爬虫、零云端房源库**。代码、插件、文档及示例禁止提供第三方平台抓取脚本、定向选择器或反爬绕过方法。服务端不得代抓 URL，不得集中汇总或跨用户共享房源。社区只共享中立规则与配方。
2. **四项明确不做**。不建公共避雷黑名单社区库，不做重型桌面客户端或常驻本地数据库后端，不做无人值守巡房或自动发微信代砍价，不扩展为买车、买房或求职等通用决策平台。
3. **单一事实源与兼容性**。房源与派生记录只用 `listingId` 关联，不建第二套房源库。UI 经共享业务层读写。新增本地数据须覆盖设置概览、JSON / ZIP / E2EE 往返和彻底清除，兼容 `schemaVersion: 1` 历史备份。
4. **双层隐私与安全回写**。本机对用户完整可见，对外部 AI 和 MCP 默认屏蔽联系方式、精确门牌、身份证及合同高敏原件。AI 回写须标记 `external-ai` 和时间戳，只增不覆盖用户事实、评价或确定性账本。BYOK 密钥隔离存储，禁止进入备份和外发上下文。
5. **双轨界面**。租客主流程使用日常用语，不出现 JSON Schema、MCP、API 等技术术语。AI 协作保留结构化接口，进阶连接统一放在设置页。
6. **工程验收**。优先零新增 npm 依赖。Windows 使用 PowerShell 7（`pwsh.exe`）和 `npm.cmd`。代码交付须通过 `npm.cmd run typecheck`、`npm.cmd run lint`、`npm.cmd test`、`npm.cmd run build`，并实测 1440/390 双视口。
7. **隔离封存资产**。不得触碰 Phase 10 OCR 工作树、运行器、临时区或证据。不得读取、输出或改动 `.env.local`。
8. **异常叫停**。权威来源或旧数据兼容性不明、变更越界、出现冲突、断言失败或门禁失败、受阻时，立即停止并输出 `PAUSE_FOR_REVIEW`。未验证的项目如实标明。

<!-- END:housefolio-v2-rules -->

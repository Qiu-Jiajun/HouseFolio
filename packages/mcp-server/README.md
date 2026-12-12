# @housefolio/mcp-server

在已准备好依赖的 HouseFolio 源码目录运行。需要 Node.js 20 或更高版本，复用根目录现有的 `jiti` 和共享计算内核。本包无需单独安装依赖。只通过本地标准输入输出按需通信，无网络监听。

1. 在设置页展开「AI 进阶连接」，选择一个自己控制的专用文件夹，点击「同步脱敏资料」。
2. 在本机工具客户端填写启动命令 `node`，把下面的示意路径换为脚本与同一工作区的绝对路径。请仅授权信任的客户端，确认其数据使用方式。
3. 在设置页刷新待审列表，逐份预览，选择确认或忽略。确认或忽略的提案会移到 `processed/`。刷新页面后需重新连接。

```json
{
  "mcpServers": {
    "housefolio": {
      "command": "node",
      "args": ["/项目目录/packages/mcp-server/bin/housefolio-mcp.mjs", "--vault", "/工作区目录"]
    }
  }
}
```

## 工具与参数

| 工具 | 用途 |
| --- | --- |
| `housefolio_get_import_schema` | 无参数。返回离线整理格式、字段、枚举、最小示例。 |
| `housefolio_validate_and_import_bundle` | 传入 `bundle`，可附 `preferences` 和 `dryRun`。逐套试算成本和底线，无目录或仅试算时不写入。 |
| `housefolio_get_workspace_context` | 读取最近一次同步的快照。可用 `tagNos`（如 `["#01"]`）、`status`、`onlyWithP0Gaps` 组合筛选。 |
| `housefolio_evaluate_true_cost_and_veto` | 传入含月租的 `listing`，可附 `preferences`，如 `maxMonthlyCost`。返回带单位的账本、净支出和超限原因。 |
| `housefolio_audit_contract_clauses` | 传入 `contractText`，可附 `listing` 与 `verbalPromises`。仅本机计算，返回风险、缺项、脱敏摘录与承诺差异。 |
| `housefolio_append_ai_research_note` | 传入 `patch`，只生成按编号追加的外部排查卡，不能修改报价、评分和笔记。 |

仅整理用户主动提供、有权使用的资料。避免在自由文本中包含个人信息。以房源编号为准，不使用本机记录标识。示例参数如下。

```json
{
  "patch": {
    "format": "housefolio-ai-review-patch",
    "patchVersion": 1,
    "items": [{ "tagNo": "#01", "kind": "question", "title": "核对水费", "suggestedQuestion": "可否查看最近一期账单？" }]
  }
}
```

省略 `--vault` 仍可查询格式、试算与核对合同。文件读写只认启动时授权的目录。读取前核对清单与快照，写入仅限 `inbox/` 内新建的 `bundle-*.json` 与 `patch-*.json`（每份至多 5 MiB）。工具不接受自定义路径，也不会操作浏览器数据或清理文件。工作区中的脱敏资料仍含预算和看房偏好，请自行保管。

import { zhCN } from "@/content/zh-cn";

export function ComplianceFooter() {
  const copy = zhCN.complianceFooter;
  return <footer className="kt-footer">
    <details><summary>{copy.title}</summary><p>{copy.body}</p></details>
    <a href={copy.icpUrl} target="_blank" rel="noreferrer">{copy.icpText}</a>
  </footer>;
}

import { Suspense } from "react";
import { ContractReviewPanel } from "@/components/contract-review-panel";
import { contractDeskCopy as desk, contractReviewCopy as copy } from "@/content/zh-cn";

export default function ContractReviewPage() {
  return <div className="contract-page">
    <header className="contract-header"><h1>{copy.badge}</h1>
      <details><summary>{desk.boundary}</summary><p>{copy.localSessionNote}</p><p>{copy.disclaimer}</p></details>
    </header>
    <Suspense fallback={<p role="status">{desk.loading}</p>}><ContractReviewPanel /></Suspense>
  </div>;
}

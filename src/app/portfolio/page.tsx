import { AppNav } from "@/components/app-nav";
import { ComplianceFooter } from "@/components/compliance-footer";
import { PortfolioList } from "@/components/portfolio-list";

export default function PortfolioPage() {
  return (
    <main id="main-content" tabIndex={-1} className="hf-warm-scope hf-page">
      <div className="hf-container">
        <AppNav />
        <PortfolioList />
        <ComplianceFooter />
      </div>
    </main>
  );
}

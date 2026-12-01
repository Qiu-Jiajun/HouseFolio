import { AppNav } from "@/components/app-nav";
import { ComplianceFooter } from "@/components/compliance-footer";
import { RentMapWorkbench } from "@/components/rent-map-workbench";

export default function RentMapPage() {
  return <main id="main-content" tabIndex={-1} className="hf-warm-scope hf-page">
    <div className="hf-container"><AppNav /><RentMapWorkbench /><ComplianceFooter /></div>
  </main>;
}

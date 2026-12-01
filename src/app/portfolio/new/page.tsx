import Link from "next/link";
import { AddListingForm } from "@/components/add-listing-form";
import { AppNav } from "@/components/app-nav";
import { ComplianceFooter } from "@/components/compliance-footer";
import { zhCN } from "@/content/zh-cn";

export default function NewListingPage() {
  return (
    <main className="hf-warm-scope hf-page">
      <section className="mx-auto max-w-4xl">
        <AppNav />

        <Link
          href="/portfolio"
          className="text-sm text-[#6f675c] hover:text-[#282417]"
        >
          ← {zhCN.addListingPage.actions.backToPortfolio}
        </Link>

        <div className="mt-8 ">
          <p className="text-sm font-medium hf-muted">
            {zhCN.addListingPage.eyebrow}
          </p>

          <h1 className="mt-3 hf-title">{zhCN.addListingPage.title}</h1>

          <p className="mt-4 max-w-3xl text-base leading-7 text-[#6f675c]">
            {zhCN.addListingPage.description}
          </p>
        </div>

        <div className="mt-8">
          <AddListingForm />
        </div>

        <ComplianceFooter />
      </section>
    </main>
  );
}

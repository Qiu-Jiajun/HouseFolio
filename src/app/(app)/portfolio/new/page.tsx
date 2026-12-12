import Link from "next/link";
import { AddListingForm } from "@/components/add-listing-form";
import { zhCN } from "@/content/zh-cn";

type Params = { sharedText?: string | string[]; cloneFrom?: string | string[] };

export default async function NewListingPage({ searchParams }: { searchParams?: Promise<Params> }) {
  const params = await searchParams;
  const first = (value?: string | string[]) => (Array.isArray(value) ? value[0] : value)?.trim();
  return (
    <div className="hf-warm-scope">
      <section className="mx-auto max-w-4xl">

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
          <AddListingForm initialSharedText={first(params?.sharedText)?.slice(0, 4000)} cloneFromId={first(params?.cloneFrom)} />
        </div>
      </section>
    </div>
  );
}

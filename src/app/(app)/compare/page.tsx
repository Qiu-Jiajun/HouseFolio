import { CompareSelectedListingsPanel } from "@/components/compare-selected-listings-panel";
import { compareRouteCopy } from "@/content/zh-cn";

type ComparePageSearchParams = {
  ids?: string | string[];
};

type ComparePageProps = {
  searchParams?: Promise<ComparePageSearchParams>;
};

function parseListingIds(rawIds: string | string[] | undefined): string[] {
  const joined = Array.isArray(rawIds) ? rawIds.join(",") : (rawIds ?? "");

  return Array.from(
    new Set(
      joined
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  );
}

export default async function ComparePage({ searchParams }: ComparePageProps) {
  const params = await searchParams;
  const selectedIds = parseListingIds(params?.ids);

  return (
    <div className="hf-warm-scope">
      <section className="mx-auto w-full max-w-6xl">

        <div className="">
          <p className="text-sm font-medium hf-muted">
            {compareRouteCopy.badge}
          </p>

          <div className="mt-4 flex flex-col gap-3">
            <h1 className="hf-title">{compareRouteCopy.title}</h1>
            <p className="max-w-3xl text-base leading-7 text-[#6f675c]">
              {compareRouteCopy.subtitle}
            </p>
          </div>
        </div>

        <div className="mt-8">
          <CompareSelectedListingsPanel selectedIds={selectedIds} />
        </div>
      </section>
    </div>
  );
}

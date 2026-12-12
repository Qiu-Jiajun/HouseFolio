import { AddListingForm } from "@/components/add-listing-form";
import { BatchImportWorkbench } from "@/components/batch-import-workbench";

type Params = { sharedText?: string | string[]; cloneFrom?: string | string[]; mode?: string | string[] };

export default async function NewListingPage({ searchParams }: { searchParams?: Promise<Params> }) {
  const params = await searchParams;
  const first = (value?: string | string[]) => (Array.isArray(value) ? value[0] : value)?.trim();
  const shared = first(params?.sharedText)?.slice(0, 4000);
  const clone = first(params?.cloneFrom);
  return (
    <div className="hf-warm-scope">
      <section className="mx-auto max-w-5xl">
        <BatchImportWorkbench startBatch={first(params?.mode) === "batch" && !shared && !clone}>
          <AddListingForm initialSharedText={shared} cloneFromId={clone} />
        </BatchImportWorkbench>
      </section>
    </div>
  );
}

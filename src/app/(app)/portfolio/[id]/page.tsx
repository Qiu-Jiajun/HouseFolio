import Link from "next/link";
import { ListingDetailView } from "@/components/listing-detail-view";
import { zhCN } from "@/content/zh-cn";

type ListingDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function ListingDetailPage({
  params,
}: ListingDetailPageProps) {
  const { id } = await params;

  return (
    <div className="hf-warm-scope">
      <section className="mx-auto max-w-6xl">

        <div className="mb-6">
          <Link
            href="/portfolio"
            className="text-sm text-[#6f675c] hover:text-[#282417]"
          >
            {zhCN.listingDetail.actions.backToPortfolio}
          </Link>
        </div>

        <ListingDetailView listingId={id} />
      </section>
    </div>
  );
}

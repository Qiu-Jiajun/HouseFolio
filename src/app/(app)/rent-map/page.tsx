import { RentMapWorkbench } from "@/components/rent-map-workbench";

export default async function RentMapPage({ searchParams }: { searchParams?: Promise<{ listingId?: string | string[] }> }) {
  const id = (await searchParams)?.listingId;
  return <RentMapWorkbench initialListingId={Array.isArray(id) ? id[0] : id}/>;
}

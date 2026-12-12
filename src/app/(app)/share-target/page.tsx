import { ShareTargetWorkbench } from "@/components/share-target-workbench";
import { MAX_SHARED_TEXT_CHARS } from "@/lib/intake/share-target";

type Params = Partial<Record<"title" | "text" | "url", string | string[]>>;

export default async function ShareTargetPage({ searchParams }: { searchParams?: Promise<Params> }) {
  const params = await searchParams;
  const first = (value?: string | string[]) => (Array.isArray(value) ? value[0] : value)?.slice(0, MAX_SHARED_TEXT_CHARS);
  return <ShareTargetWorkbench title={first(params?.title)} text={first(params?.text)} url={first(params?.url)} />;
}

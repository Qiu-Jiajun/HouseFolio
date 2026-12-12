import { localEditCopy } from "@/content/zh-cn";

export function LocalEditConflict({ reload, overwrite }: { reload: () => void; overwrite: () => void }) {
  return <div role="alert" className="hf-panel space-y-2">
    <p>{localEditCopy.conflict}</p>
    <div className="flex gap-4">
      <button type="button" className="underline" onClick={reload}>{localEditCopy.reload}</button>
      <button type="button" className="underline" onClick={overwrite}>{localEditCopy.overwrite}</button>
    </div>
  </div>;
}

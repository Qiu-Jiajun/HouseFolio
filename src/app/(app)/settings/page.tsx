import { SettingsRecipesPanel } from "@/components/settings-packs-panel";
import { packCopy } from "@/content/zh-cn";
import { SettingsByokPanel } from "@/components/settings-byok-panel";
import { SettingsAiConnectionsPanel } from "@/components/settings-ai-connections-panel";
import { SettingsE2eeSyncPanel } from "@/components/settings-e2ee-sync-panel";
import { SettingsLocalDataPanel } from "@/components/settings-local-data-panel";
import { SettingsPhotoDataPanel } from "@/components/settings-photo-data-panel";
import { WorkLocationSettingsPanel } from "@/components/work-location-settings-panel";
import { byokCopy, archiveCopy, syncCopy, vaultCopy, zhCN } from "@/content/zh-cn";

export default async function SettingsPage({ searchParams }: {
  searchParams?: Promise<{ syncCode?: string | string[] }>;
}) {
  const code = (await searchParams)?.syncCode;
  const initialSyncCode = typeof code === "string" && /^[1-9]\d{5}$/.test(code) ? code : "";
  return (
    <div className="hf-warm-scope">
      <div className="mx-auto max-w-5xl">

        <div className="mb-8 ">
          <p className="mb-3 text-sm font-medium hf-muted">
            {zhCN.settings.eyebrow}
          </p>
          <h1 className="hf-title">{zhCN.settings.title}</h1>
          <p className="mt-4 max-w-3xl text-sm leading-6 text-[#6f675c]">
            {zhCN.settings.description}
          </p>
        </div>

        <nav className="mb-5 flex flex-wrap gap-2" aria-label={zhCN.settings.title}>
          <a className="hf-button min-h-11" href="#recipes">{packCopy.jump}</a>
          {(["search", "anchors", "backup", "photos", "danger"] as const).map(key => <a key={key} className="hf-button min-h-11" href={"#" + key}>{archiveCopy[key]}</a>)}
          <a className="hf-button min-h-11" href="#sync">{syncCopy.title}</a>
          <a className="hf-button min-h-11" href="#ai-connect">{vaultCopy.title}</a>
          <a className="hf-button min-h-11" href="#byok">{byokCopy.short}</a>
        </nav>
        <div className="space-y-6">
          <WorkLocationSettingsPanel />
          <SettingsRecipesPanel />
          <SettingsLocalDataPanel />
          <SettingsPhotoDataPanel />
          <SettingsE2eeSyncPanel key={initialSyncCode} initialSyncCode={initialSyncCode} />
          <SettingsAiConnectionsPanel />
          <SettingsByokPanel />
        </div>
      </div>
    </div>
  );
}

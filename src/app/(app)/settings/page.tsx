import { SettingsRecipesPanel } from "@/components/settings-packs-panel";
import { SettingsHubLayout } from "@/components/settings-hub-layout";
import { SettingsByokPanel } from "@/components/settings-byok-panel";
import { SettingsAiConnectionsPanel } from "@/components/settings-ai-connections-panel";
import { SettingsE2eeSyncPanel } from "@/components/settings-e2ee-sync-panel";
import { SettingsLocalDataPanel } from "@/components/settings-local-data-panel";
import { SettingsPhotoDataPanel } from "@/components/settings-photo-data-panel";
import { WorkLocationSettingsPanel } from "@/components/work-location-settings-panel";
import { zhCN } from "@/content/zh-cn";

export default async function SettingsPage({ searchParams }: {
  searchParams?: Promise<{ syncCode?: string | string[] }>;
}) {
  const code = (await searchParams)?.syncCode;
  const initialSyncCode = typeof code === "string" && /^[1-9]\d{5}$/.test(code) ? code : "";
  return (
    <div className="hf-warm-scope">
      <div className="mx-auto max-w-5xl">

        <div className="mb-6">
          <h1 className="hf-title">{zhCN.settings.title}</h1>
          <p className="mt-4 max-w-3xl text-sm leading-6 text-[#6f675c]">
            {zhCN.settings.description}
          </p>
        </div>

        <SettingsHubLayout initialSyncCode={initialSyncCode} sections={{
          criteria: <>
            <SettingsLocalDataPanel section="criteria" />
            <WorkLocationSettingsPanel />
            <SettingsRecipesPanel />
          </>,
          backup: <>
            <SettingsLocalDataPanel section="backup" />
            <SettingsPhotoDataPanel />
            <SettingsE2eeSyncPanel key={initialSyncCode} initialSyncCode={initialSyncCode} />
          </>,
          tools: <><SettingsAiConnectionsPanel /><SettingsByokPanel /></>,
          danger: <SettingsLocalDataPanel section="danger" />,
        }} />
      </div>
    </div>
  );
}

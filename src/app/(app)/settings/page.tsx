import { SettingsLocalDataPanel } from "@/components/settings-local-data-panel";
import { SettingsPhotoDataPanel } from "@/components/settings-photo-data-panel";
import { WorkLocationSettingsPanel } from "@/components/work-location-settings-panel";
import { zhCN } from "@/content/zh-cn";

export default function SettingsPage() {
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

        <div className="space-y-6">
          <WorkLocationSettingsPanel />
          <SettingsLocalDataPanel />
          <SettingsPhotoDataPanel />
        </div>
      </div>
    </div>
  );
}

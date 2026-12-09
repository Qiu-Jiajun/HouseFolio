import { SettingsLocalDataPanel } from "@/components/settings-local-data-panel";
import { SettingsPhotoDataPanel } from "@/components/settings-photo-data-panel";
import { WorkLocationSettingsPanel } from "@/components/work-location-settings-panel";
import { archiveCopy, zhCN } from "@/content/zh-cn";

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

        <nav className="mb-5 flex flex-wrap gap-2" aria-label={zhCN.settings.title}>
          {(["search", "anchors", "backup", "photos", "danger"] as const).map(key => <a key={key} className="hf-button min-h-11" href={"#" + key}>{archiveCopy[key]}</a>)}
        </nav>
        <div className="space-y-6">
          <WorkLocationSettingsPanel />
          <SettingsLocalDataPanel />
          <SettingsPhotoDataPanel />
        </div>
      </div>
    </div>
  );
}

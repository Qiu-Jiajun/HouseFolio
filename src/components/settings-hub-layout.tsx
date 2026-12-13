"use client";

import { useLayoutEffect, useState, type ReactNode } from "react";
import { settingsHubCopy as copy, zhCN } from "@/content/zh-cn";
import { SETTINGS_GROUPS, resolveSettingsGroupFromUrl, type SettingsGroupId } from "@/lib/settings/settings-groups";

export function SettingsHubLayout({ initialSyncCode, sections }: {
  initialSyncCode: string;
  sections: Record<SettingsGroupId, ReactNode>;
}) {
  const [active, setActive] = useState<SettingsGroupId>(initialSyncCode ? "backup" : "criteria");

  useLayoutEffect(() => {
    let frame: number;
    function followLink() {
      const hash = window.location.hash;
      const code = window.location.search.includes("syncCode=") ? initialSyncCode : "";
      const group = resolveSettingsGroupFromUrl(hash, code);
      setActive(group);
      const target = code || hash.startsWith("#k=") ? "sync" : hash.slice(1);
      cancelAnimationFrame(frame);
      if (!target) return;
      frame = requestAnimationFrame(() => {
        const element = document.getElementById(target);
        if (element instanceof HTMLDetailsElement) element.open = true;
        element?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
    followLink();
    window.addEventListener("hashchange", followLink, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", followLink, true);
    };
  }, [initialSyncCode]);

  function choose(id: SettingsGroupId, anchor: string) {
    setActive(id);
    const url = new URL(window.location.href);
    url.searchParams.delete("syncCode");
    url.hash = anchor;
    window.history.replaceState(window.history.state, "", url);
  }

  return <div className="hf-settings-hub">
    <nav aria-label={zhCN.settings.title}>
      {SETTINGS_GROUPS.map(({ id, anchors }) => <button type="button" key={id} aria-pressed={active === id}
        aria-controls={"settings-" + id} onClick={() => choose(id, anchors[0])}>
        <strong>{copy.groups[id][0]}</strong><span>{copy.groups[id][1]}</span>
      </button>)}
    </nav>
    {SETTINGS_GROUPS.map(({ id }) => <div className="space-y-6 min-w-0" key={id} id={"settings-" + id} hidden={id !== active}>
      {sections[id]}
    </div>)}
  </div>;
}

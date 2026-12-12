"use client";

import { useState } from "react";
import { byokCopy as c } from "@/content/zh-cn";
import { InvalidByok } from "@/lib/byok/byok-headers";
import { clearByokCredentials, getByokCredentials, saveByokCredentials } from "@/lib/local-store/byok-credentials";
import { BYOK_PRESETS, type ByokCredentials, type ModelCredentials } from "@/types/byok";

const empty = { model: "", baseUrl: "", apiKey: "" };
const filled = (value?: ModelCredentials) => value && (value.apiKey || value.model || value.baseUrl) ? value : undefined;

export function SettingsByokPanel() {
  const [draft, setDraft] = useState<ByokCredentials>({});
  const [message, setMessage] = useState("");

  function update(patch: ByokCredentials) {
    setMessage("");
    setDraft(current => ({ ...current, ...patch }));
  }

  function save(clear: boolean) {
    try {
      if (clear) clearByokCredentials();
      else saveByokCredentials({ textModel: filled(draft.textModel), visionModel: filled(draft.visionModel),
        amapWebKey: draft.amapWebKey });
      setDraft(getByokCredentials());
      setMessage(clear ? c.cleared : c.saved);
    } catch (error) {
      setMessage(error instanceof InvalidByok ? c.invalid : c.storageError);
    }
  }

  return <details id="byok" className="hf-panel scroll-mt-24" onToggle={event => {
    setDraft(event.currentTarget.open ? getByokCredentials() : {});
    setMessage("");
  }}>
    <summary className="min-h-11 cursor-pointer py-3 text-lg font-semibold">{c.title}</summary>
    <div className="grid gap-4 text-sm leading-6">
      <p className="rounded-2xl bg-[#edf2e8] p-4"><strong className="block">{c.privacy}</strong>{c.note}</p>
      <p className="hf-muted">{c.hint}</p>
      {(["textModel", "visionModel"] as const).map(scope => {
        const value = draft[scope] ?? empty;
        const label = scope === "textModel" ? c.text : c.vision;
        return <fieldset className="min-w-0 border-t border-[#dedbd3] pt-3" key={scope}>
          <legend className="pr-3 font-semibold">{label}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {scope === "textModel" && <label className="grid gap-1">{c.preset}
              <select className="hf-field min-h-11" value={draft.textModel?.preset ?? "custom"}
                onChange={event => {
                  const preset = event.target.value as keyof typeof BYOK_PRESETS;
                  update({ textModel: { ...BYOK_PRESETS[preset], preset, apiKey: "" } });
                }}>
                {Object.entries(c.presets).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>}
            {(["baseUrl", "model", "apiKey"] as const).map(key =>
              <label key={key} className="grid min-w-0 gap-1">{c[key]}
                <input aria-label={label + c[key]} className="hf-field min-h-11 min-w-0 w-full" spellCheck={false}
                  autoComplete="off" type={key === "apiKey" ? "password" : "text"}
                  placeholder={key === "apiKey" && value.baseUrl.startsWith("http:") ? c.local : undefined}
                  value={value[key]} onChange={event => update({ [scope]: { ...value, [key]: event.target.value,
                    ...(key === "baseUrl" && { apiKey: "", preset: "custom" }) } })} />
              </label>)}
          </div>
        </fieldset>;
      })}
      <label className="grid gap-1 font-semibold">{c.map}
        <input autoComplete="off" className="hf-field min-h-11 w-full" type="password" value={draft.amapWebKey ?? ""}
          onChange={event => update({ amapWebKey: event.target.value })} />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="hf-button hf-button-primary min-h-11" onClick={() => save(false)}>{c.save}</button>
        <button type="button" className="hf-button min-h-11" onClick={() => save(true)}>{c.clear}</button>
      </div>
      <p role="status">{message}</p>
    </div>
  </details>;
}

"use client";

import { useEffect, useState, type FormEvent } from "react";
import { decisionPreferencesCopy as copy, uiCopy } from "@/content/zh-cn";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { DEFAULT_COMMUTE_DEPARTURE_TIME } from "@/lib/lbs/commute-schedule";
import { getUserPreferences, saveUserPreferences, type UserDecisionPreferences } from "@/lib/local-store/user-preferences";
import { loadWorkLocations } from "@/lib/local-store/work-locations";
import type { WorkLocation } from "@/types/work-location";

type CommuteMode = NonNullable<UserDecisionPreferences["commuteAggregationMode"]>;
const modes: CommuteMode[] = ["single_primary", "dual_max", "dual_sum"];
const requirements = ["requireCivilUtilities", "requireElevator", "excludeSublease"] as const;

export function DecisionPreferencesEditor() {
  const [preferences, setPreferences] = useState<UserDecisionPreferences>({});
  const [locations, setLocations] = useState<WorkLocation[]>([]);
  const [mode, setMode] = useState<CommuteMode>("single_primary");
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    const refresh = () => {
      const saved = getUserPreferences();
      setPreferences(saved);
      setMode(saved.commuteAggregationMode ?? "single_primary");
      setLocations(loadWorkLocations());
      setLoaded(true);
    };
    const initial = window.setTimeout(refresh, 0);
    const unsubscribe = subscribeToListingChanges(refresh);
    return () => { window.clearTimeout(initial); unsubscribe(); };
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    function number(name: string) {
      const value = String(data.get(name) ?? "").trim();
      return value ? Number(value) : undefined;
    }
    try {
      saveUserPreferences({
        defaultCommuteDepartureTime: String(data.get("defaultCommuteDepartureTime") || DEFAULT_COMMUTE_DEPARTURE_TIME),
        maxMonthlyCost: number("maxMonthlyCost"),
        maxCommuteMinutes: number("maxCommuteMinutes"),
        requireCivilUtilities: data.has("requireCivilUtilities"),
        requireElevator: data.has("requireElevator"),
        excludeSublease: data.has("excludeSublease"),
        commuteAggregationMode: data.get("commuteAggregationMode") as CommuteMode,
        primaryAnchorId: String(data.get("primaryAnchorId") ?? "") || undefined,
      });
      setStatus(copy.saved);
    } catch {
      setStatus(uiCopy.saveError);
    }
  }

  const revision = JSON.stringify([
    preferences.defaultCommuteDepartureTime, preferences.maxMonthlyCost, preferences.maxCommuteMinutes,
    ...requirements.map(key => preferences[key]), preferences.commuteAggregationMode, preferences.primaryAnchorId,
  ]);
  return (
    <section className="hf-panel min-w-0" aria-label={copy.title}>
      <h2 className="text-xl font-semibold">{copy.title}</h2>
      <p className="hf-muted mt-1 text-sm">{copy.description}</p>
      {loaded && <form key={revision} onSubmit={submit} onChange={() => setStatus("")} className="mt-4 grid gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label>{copy.maxMonthlyCost}
            <input className="hf-field mt-1" name="maxMonthlyCost" type="number" min="0" step="any"
              defaultValue={preferences.maxMonthlyCost ?? ""} placeholder={copy.unlimited} />
          </label>
          <label>{copy.maxCommuteMinutes}
            <input className="hf-field mt-1" name="maxCommuteMinutes" type="number" min="0" step="1"
              defaultValue={preferences.maxCommuteMinutes ?? ""} placeholder={copy.unlimited} />
            {mode === "dual_sum" && <strong className="block mt-1 text-sm">{copy.dualSumHint}</strong>}
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          {requirements.map(key => <label key={key} className="hf-button gap-2">
            <input name={key} type="checkbox" defaultChecked={preferences[key] ?? false} />{copy[key]}
          </label>)}
        </div>
        <label>{copy.departureTime}
          <input className="hf-field mt-1" name="defaultCommuteDepartureTime" type="time" required
            defaultValue={preferences.defaultCommuteDepartureTime ?? DEFAULT_COMMUTE_DEPARTURE_TIME} />
          <span className="hf-muted text-sm">{copy.transitTimeNote(preferences.defaultCommuteDepartureTime ?? DEFAULT_COMMUTE_DEPARTURE_TIME)}。{copy.departureHelp}</span>
        </label>
        <label>{copy.mode}
          <select className="hf-field mt-1" name="commuteAggregationMode" value={mode} onChange={e => setMode(e.target.value as CommuteMode)}>
            {modes.map(mode => <option key={mode} value={mode}>{copy.modes[mode]}</option>)}
          </select>
        </label>
        {locations.length >= 2 && <p className="hf-muted text-sm">{copy.multipleAnchors}</p>}
        <label>{copy.primary}
          <select className="hf-field mt-1" name="primaryAnchorId" defaultValue={preferences.primaryAnchorId ?? ""}>
            <option value="">{copy.shortest}</option>
            {locations.map(anchor => <option key={anchor.id} value={anchor.id}>{anchor.name}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button className="hf-button hf-button-primary" type="submit">{copy.save}</button>
          <span role="status" className="text-sm">{status}</span>
        </div>
      </form>}
    </section>
  );
}

"use client";

import { aidCopy, discreetCopy } from "@/content/zh-cn";
import { useEffect, useState, type FormEvent } from "react";
import { decisionPreferencesCopy as copy, chinaPolicyCopy as policy, uiCopy } from "@/content/zh-cn";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { DEFAULT_COMMUTE_DEPARTURE_TIME } from "@/lib/lbs/commute-schedule";
import { getUserPreferences, iitMarginalRates, saveUserPreferences, type UserDecisionPreferences } from "@/lib/local-store/user-preferences";
import { getListingViewingRecords } from "@/lib/local-store/listing-viewing-records";
import { loadWorkLocations } from "@/lib/local-store/work-locations";
import type { WorkLocation } from "@/types/work-location";

type CommuteMode = NonNullable<UserDecisionPreferences["commuteAggregationMode"]>;
const modes: CommuteMode[] = ["single_primary", "dual_max", "dual_sum"];
const requirements = ["requireCivilUtilities", "requireElevator", "excludeSublease"] as const;

export function DecisionPreferencesEditor() {
  const [preferences, setPreferences] = useState<UserDecisionPreferences>({});
  const [locations, setLocations] = useState<WorkLocation[]>([]);
  const [mode, setMode] = useState<CommuteMode>("single_primary");
  const [coverage, setCoverage] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    const refresh = () => {
      const saved = getUserPreferences();
      const records = getListingViewingRecords();
      setCoverage(aidCopy.coverage(records.filter(record => record.soloSafetyChecks).length, records.length));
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
        housingFundMonthlyCap: number("housingFundMonthlyCap"),
        housingFundFullForPublicRental: data.has("housingFundFullForPublicRental"),
        iitDeductionTier: (data.get("iitDeductionTier") || undefined) as UserDecisionPreferences["iitDeductionTier"],
        iitMarginalTaxRate: number("iitMarginalTaxRate"),
        availableCash: number("availableCash"),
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
    preferences.defaultCommuteDepartureTime, preferences.maxMonthlyCost, preferences.availableCash, preferences.maxCommuteMinutes,
    preferences.housingFundMonthlyCap, preferences.housingFundFullForPublicRental, preferences.iitDeductionTier, preferences.iitMarginalTaxRate,
    ...requirements.map(key => preferences[key]), preferences.commuteAggregationMode, preferences.primaryAnchorId,
  ]);
  return (
    <section className="hf-panel min-w-0" aria-label={copy.title}>
      <h2 className="text-xl font-semibold">{copy.title}</h2>
      <p className="hf-muted mt-1 text-sm">{copy.description}</p>
      {loaded && <p data-private="" className="hf-muted mt-2 text-sm" data-safety-coverage="">{coverage}</p>}
      {loaded && <form key={revision} onSubmit={submit} onChange={() => setStatus("")} className="mt-4 grid gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <span className="hf-covered">{discreetCopy.funds}</span>
          <label data-private="">{copy.maxMonthlyCost}
            <input className="hf-field mt-1" name="maxMonthlyCost" type="number" min="0" step="any"
              defaultValue={preferences.maxMonthlyCost ?? ""} placeholder={copy.unlimited} />
          </label>
          <label data-private="">{aidCopy.reserve}
            <input className="hf-field mt-1 min-h-11" name="availableCash" type="number" min="0" max="10000000" step="any"
              defaultValue={preferences.availableCash ?? ""} />
            <span className="hf-muted mt-1 block text-sm">{aidCopy.cashHint}</span>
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
        <details data-private="" className="rounded-xl border p-3">
          <summary className="min-h-11 cursor-pointer content-center font-semibold">{policy.title}</summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <p className="hf-muted text-sm sm:col-span-2">{policy.note}</p>
            <label>{policy.cap}<input className="hf-field min-h-11" type="number" name="housingFundMonthlyCap" min="0" max="20000" step="any" defaultValue={preferences.housingFundMonthlyCap ?? ""}/></label>
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="housingFundFullForPublicRental" defaultChecked={preferences.housingFundFullForPublicRental}/>{policy.full}</label>
            <label>{policy.tier}<select className="hf-field min-h-11" name="iitDeductionTier" defaultValue={preferences.iitDeductionTier ?? "none"}>
              <option value="none">{policy.off}</option>{["1500","1100","800"].map(tier=><option key={tier}>{tier}</option>)}</select></label>
            <label>{policy.rate}<select className="hf-field min-h-11" name="iitMarginalTaxRate" defaultValue={preferences.iitMarginalTaxRate ?? ""}>
              <option value="">{policy.unset}</option>{iitMarginalRates.map(rate=><option key={rate} value={rate}>{rate}%</option>)}</select></label>
          </div>
        </details>
        <div className="flex flex-wrap items-center gap-3">
          <button className="hf-button hf-button-primary" type="submit">{copy.save}</button>
          <span role="status" className="text-sm">{status}</span>
        </div>
      </form>}
    </section>
  );
}

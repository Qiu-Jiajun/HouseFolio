"use client";

import { discreetCopy } from "@/content/zh-cn";
import { useState, type CSSProperties } from "react";
import { chinaFinanceCopy as copy, zhCN } from "@/content/zh-cn";
import { simulateBargaining, type BargainingScenario } from "@/lib/algorithm/china-finance";
import type { UserDecisionPreferences } from "@/lib/local-store/user-preferences";
import type { Listing } from "@/types/listing";
import { useToast } from "./ui/toast";

export function BargainingSandbox({ listing, preferences }: { listing:Listing; preferences:UserDecisionPreferences }) {
  const [scenario,setScenario] = useState<BargainingScenario>({});
  const [manual,setManual] = useState(false);
  const toast = useToast();
  const result = simulateBargaining(listing,preferences,scenario);
  if (!result) return null;
  const {before,after,monthlySavings,totalLeaseSavings,upfrontSavings,summaryText} = result;
  const maxCut = Math.max(0,Math.ceil(before.rent)-1);
  const update = (patch:BargainingScenario) => {setScenario({...scenario,...patch});setManual(false);};
  async function copySummary() {
    try { await navigator.clipboard.writeText(summaryText); toast(copy.copied); }
    catch { setManual(true); }
  }
  const freeDays = Array.from(new Set([0,5,7,10,15,before.freeRentDays])).sort((a,b)=>a-b);
  return <>
    <span className="hf-covered">{discreetCopy.funds}</span>
    <details data-private="" className="mt-4 rounded-xl border p-4" data-bargaining>
    <summary className="min-h-11 cursor-pointer content-center font-semibold">{copy.sandbox}</summary>
    <div className="mt-3 grid gap-4">
      <label>{copy.cut} <strong>¥{scenario.rentCutYuan ?? 0}</strong><input className="hf-range" type="range" min={0} max={maxCut}
        style={{ "--amount": ((scenario.rentCutYuan ?? 0) * 100 / Math.max(1, maxCut)) + "%" } as CSSProperties}
        value={scenario.rentCutYuan ?? 0} onChange={e=>update({rentCutYuan:Number(e.target.value)})}/></label>
      <div className="flex flex-wrap gap-2">{[200,300,500].map(cut=><button type="button" className="hf-button min-h-11" key={cut} disabled={cut>maxCut}
        aria-pressed={scenario.rentCutYuan===cut} onClick={()=>update({rentCutYuan:cut})}>−¥{cut}</button>)}
        <button type="button" className="hf-button min-h-11" onClick={()=>{setScenario({});setManual(false);}}>{copy.reset}</button></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>{copy.free}<select className="hf-field min-h-11" name="bargain-free" value={after.freeRentDays} onChange={e=>update({freeRentDays:Number(e.target.value)})}>
          {freeDays.map(days=><option key={days} value={days}>{copy.days(days)}</option>)}</select></label>
        <label>{copy.agencyScale}<select className="hf-field min-h-11" name="bargain-agency" value={scenario.agencyFeeScale ?? 1}
          onChange={e=>update({agencyFeeScale:Number(e.target.value) as BargainingScenario["agencyFeeScale"]})}>
          <option value={1}>{copy.original}</option><option value={0.5}>{copy.half}</option><option value={0}>{copy.waive}</option></select></label>
      </div>
      <div className="flex flex-wrap gap-2">
        {(["waivePropertyFee","waiveServiceFee"] as const).map(key=><label className="hf-button min-h-11 gap-2" key={key}><input type="checkbox"
          checked={!!scenario[key]} onChange={e=>update({[key]:e.target.checked})}/>{key === "waivePropertyFee" ? copy.waiveProperty : copy.waiveService}</label>)}
        <label className="hf-button min-h-11 gap-2"><input type="checkbox" checked={!!scenario.paymentCycleOverride} onChange={e=>update({paymentCycleOverride:e.target.checked?"deposit1_pay1":undefined})}/>{copy.changeCycle}</label>
      </div>
      <p role="status" className="rounded-xl bg-[#eef1e4] p-3 font-semibold tabular-nums">{copy.savings} ¥{monthlySavings} · {copy.leaseSavings} ¥{totalLeaseSavings} · {copy.upfrontSavings} {upfrontSavings===undefined?zhCN.common.pending:"¥"+upfrontSavings}</p>
      <button type="button" className="hf-button min-h-11 justify-self-start" onClick={copySummary}>{copy.copy}</button>
      {manual && <label>{copy.manual}<textarea className="hf-field" readOnly value={summaryText} onFocus={e=>e.currentTarget.select()}/></label>}
    </div>
    </details>
  </>;
}

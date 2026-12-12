"use client";

import { discreetCopy } from "@/content/zh-cn";
import { useState } from "react";
import { chinaSafetyCopy as copy } from "@/content/zh-cn";
import { evaluateFormaldehydeRisk, evaluateSharedHousingRisks, formaldehydeChoices, sharedHousingChoices,
  ROOMMATE_PROFILE_MAX_CHARS, type FormaldehydeChecks, type SharedHousingChecks } from "@/lib/viewing/china-safety";
import { useToast } from "./ui/toast";

type Question = keyof typeof copy.questions;
type Answer = keyof typeof copy.options;
type CardProps<T> = { value:T; onChange:(next:T)=>void };

function QuestionGroup({field,choices,value,onChange}:{
  field:Question; choices:readonly Answer[]; value?:Answer; onChange:(value:Answer | undefined)=>void
}) {
  return <fieldset className="min-w-0"><legend className="mb-1 font-medium">{copy.questions[field]}</legend>
    <div className="flex flex-wrap gap-2">{choices.map(choice=><button type="button" key={choice}
      data-field={field} data-choice={choice} aria-pressed={value===choice} className="hf-button min-h-11"
      onClick={()=>onChange(value===choice ? undefined : choice)}>{copy.options[choice]}</button>)}</div>
  </fieldset>;
}

export function FormaldehydeCheckCard({value,onChange}:CardProps<FormaldehydeChecks>) {
  const {level, reasons}=evaluateFormaldehydeRisk(value);
  return <section className="china-safety-card" data-safety="air"><h3>{copy.formal}</h3>
    {Object.entries(formaldehydeChoices).map(([key,choices])=>{
      const field=key as keyof FormaldehydeChecks;
      return <QuestionGroup key={field} field={field} choices={choices} value={value[field]} onChange={choice=>onChange({...value,[field]:choice})}/>;
    })}
    <span className="hf-covered">{discreetCopy.notes}</span>
    <div data-private="" className="china-safety-result" data-level={level} role="status"><strong>{copy.levels[level]}</strong>
      {reasons.length>0 && <p>{reasons.join(" · ")}</p>}
      {(level==="high" || level==="watch") && <p>{copy.highAdvice}</p>}</div>
    <p data-private="" className="hf-muted text-sm">{copy.note}</p>
  </section>;
}

export function SharedHousingCard({value,onChange,defaultOpen}:CardProps<SharedHousingChecks> & {defaultOpen:boolean}) {
  const risks=evaluateSharedHousingRisks(value);
  return <details className="china-safety-card" data-safety="shared" open={defaultOpen}>
    <summary className="min-h-11 cursor-pointer content-center font-semibold">{copy.shared}</summary>
    <div className="grid gap-4">{Object.entries(sharedHousingChoices).map(([key,choices])=>{
      const field=key as keyof typeof sharedHousingChoices;
      return <QuestionGroup key={field} field={field} choices={choices} value={value[field]} onChange={choice=>onChange({...value,[field]:choice})}/>;
    })}
    <label data-private="" className="grid gap-1 font-medium">{copy.profile}<textarea className="hf-field min-h-11" name="roommateProfile" rows={2}
      maxLength={ROOMMATE_PROFILE_MAX_CHARS} value={value.roommateProfile ?? ""} onChange={e=>onChange({...value,roommateProfile:e.target.value})}/></label>
    {!!risks.length && <ul data-private="" className="list-disc pl-5 text-amber-900">{risks.map(reason=><li key={reason}>{reason}</li>)}</ul>}
    </div>
  </details>;
}

export function AntiDepositPressureCard({compact=false, expanded=false}:{compact?:boolean;expanded?:boolean}) {
  const guard=copy.depositGuard;
  const toast=useToast();
  const [manual,setManual]=useState(false);
  async function copyReceipt() {
    try { await navigator.clipboard.writeText(guard.text); toast(guard.copied); }
    catch { setManual(true); }
  }
  const body=<div className="grid gap-3">
    <ol className="list-decimal space-y-2 pl-5">{guard.lines.map(line=><li key={line}>{line}</li>)}</ol>
    <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">{guard.text}</p>
    <button type="button" className="hf-button min-h-11 justify-self-start" onClick={copyReceipt}>{guard.copy}</button>
    {manual && <label>{guard.manual}<textarea readOnly rows={3} className="hf-field w-full" value={guard.text} onFocus={e=>e.currentTarget.select()}/></label>}
  </div>;
  if(expanded) return <section data-private="" className="china-safety-card">{body}</section>;
  return <details data-private="" className={compact?"china-safety-card china-guard-compact":"china-safety-card"} data-safety="deposit">
    <summary className="min-h-11 cursor-pointer content-center font-semibold">{guard.title}</summary>{body}
  </details>;
}

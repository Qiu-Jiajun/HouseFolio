"use client";
import { packCopy } from "@/content/zh-cn";

import Link from "next/link";
import { useState } from "react";
import { aidCopy as c, discreetCopy } from "@/content/zh-cn";
import { evaluateCashCushion } from "@/lib/algorithm/cash-cushion";
import { calculateListingRealCost } from "@/lib/algorithm/cost";
import { calculateSubleaseVsBreakLease } from "@/lib/algorithm/sublease-stoploss";
import { generateWechatConfirmation } from "@/lib/humanitarian/wechat-confirmation";
import { evaluateSoloSafetyRisks, soloSafetyChoices, type SoloSafetyChecks } from "@/lib/viewing/china-safety";
import type { Listing } from "@/types/listing";

const decimal = (value: number) => value.toLocaleString("zh-CN", { maximumFractionDigits: 2 });
const money = (value: number) => "¥" + decimal(value);

export function CashCushion({ initialCashflow, monthlyNetCost, availableCash, compact = false }: {
  initialCashflow?: number; monthlyNetCost?: number; availableCash?: number; compact?: boolean;
}) {
  const result = availableCash !== undefined && initialCashflow !== undefined && monthlyNetCost !== undefined
    ? evaluateCashCushion({ initialCashflow, monthlyNetCost, availableCash }) : null;
  return <div data-private="" className={"hf-reserve" + (compact ? " compact" : "")} data-level={result?.level}>
    {!compact && <h3>{c.cushion}</h3>}
    {availableCash === undefined ? <Link className="hf-button min-h-11" href="/settings#search">{c.cashSetup}</Link>
      : !result ? <p>{c.missing}</p> : <>
        <p>{c.left} <strong>{money(result.remainingCash)}</strong></p>
        <p>{result.remainingCash < 0 ? c.neg : result.monthsOfRunway === null ? c.zero :
          c.runway(decimal(result.monthsOfRunway))} · {c.levels[result.level]}</p>
        {result.rentLoanWarning && <p>{result.rentLoanWarning}</p>}
      </>}
  </div>;
}

export function SoloSafetyChecklist({ value, onChange, focusIds }: {
  focusIds?: readonly (keyof SoloSafetyChecks)[];
  value: SoloSafetyChecks; onChange: (checks: SoloSafetyChecks) => void;
}) {
  const pending = evaluateSoloSafetyRisks(value);
  return <section className="china-safety-card hf-solo" data-safety="solo">
    <h3>{c.checks}</h3>
    <p className="hf-muted text-sm">{c.checkHelp}</p>
    {(Object.keys(soloSafetyChoices) as (keyof SoloSafetyChecks)[]).map(field =>
      <fieldset key={field}>
        <legend>{c.safety[field]}{focusIds?.includes(field) && <span className="hf-recipe-focus">{packCopy.focus}</span>}</legend>
        <div>{soloSafetyChoices[field].map(answer => <button type="button" key={answer}
          aria-pressed={(value[field] ?? "unknown") === answer}
          onClick={() => onChange({ ...value, [field]: answer })}>{c.answers[answer]}</button>)}</div>
      </fieldset>)}
    <p role="status" data-private="">{c.pending(pending.length)}</p>
    <span className="hf-covered">{discreetCopy.notes}</span>
  </section>;
}

export function ConfirmationLetter({ listing, verbalPromises }: { listing: Listing; verbalPromises?: string }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const text = generateWechatConfirmation(listing, { verbalPromises });
  async function copy() {
    try { await navigator.clipboard.writeText(text); setMessage(c.copied); }
    catch { setMessage(c.manual); }
  }

  return <section className="hf-aid" data-private="">
    <button className="hf-button min-h-11" type="button" aria-expanded={open}
      onClick={() => { setOpen(!open); setMessage(""); }}>{open ? c.close : c.generate}</button>
    {open && <div className="mt-3 grid gap-3">
      <h3>{c.wechat}</h3>
      <p>{c.preview}</p>
      <textarea className="hf-field w-full" readOnly rows={12} aria-label={c.wechat}
        onFocus={e => e.currentTarget.select()} value={text} />
      <p>{c.disclaimer}</p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="hf-button hf-button-primary min-h-11" onClick={copy}>{c.copy}</button>
        <span role="status">{message}</span>
      </div>
    </div>}
  </section>;
}

export function MoveOutTools({ listing, depositYuan }: { listing: Listing; depositYuan?: number }) {
  const [draft, setDraft] = useState(() => {
    const rent = listing.rent ?? 0;
    const months = calculateListingRealCost(listing)?.depositMonths;
    return {
      monthlyRent: String(listing.rent ?? ""),
      depositYuan: String(depositYuan ?? (months === undefined ? "" : rent * months)),
      remainingMonths: "", breakPenaltyMonths: "1", expectedVacancyDays: "15", transferFeeYuan: "0",
      monthlyCarryCost: String((listing.serviceFeeMonthly ?? 0) + (listing.propertyFeeMonthly ?? 0)),
    };
  });
  const valid = Object.values(draft).every(value => value !== "" && Number.isFinite(+value) && +value >= 0);
  const result = valid ? calculateSubleaseVsBreakLease({
    monthlyRent: +draft.monthlyRent, depositYuan: +draft.depositYuan, remainingMonths: +draft.remainingMonths,
    breakPenaltyMonths: +draft.breakPenaltyMonths, expectedVacancyDays: +draft.expectedVacancyDays,
    transferFeeYuan: +draft.transferFeeYuan, monthlyCarryCost: +draft.monthlyCarryCost,
  }) : null;
  return <div className="hf-aid" data-private="">
    <details data-stoploss="">
      <summary>{c.exit}</summary>
      <p className="hf-muted">{c.assumptions}</p>
      <div className="my-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(Object.keys(c.fields) as (keyof typeof c.fields)[]).map(key =>
          <label className="grid min-w-0 gap-1" key={key}>{c.fields[key]}
            <input className="hf-field min-h-11 w-full" type="number" name={key}
              inputMode="decimal" min="0" step="any" value={draft[key]}
              onChange={event => setDraft({ ...draft, [key]: event.target.value })} />
          </label>)}
      </div>
      <div role="status" className="hf-reserve">
        {result ? <>
          <div className="flex flex-wrap gap-x-6">
            <p>{c.sub} <strong>{money(result.subleaseLoss)}</strong></p>
            <p>{c.quit} <strong>{money(result.breakLeaseLoss)}</strong></p>
          </div>
          <p>{c.result[result.betterOption]} {result.betterOption !== "tie" && money(result.savingsYuan)}</p>
          <p>{+draft.transferFeeYuan > result.breakLeaseLoss ? c.before : result.breakEvenVacancyDays === null
            ? c.never : c.cross(decimal(result.breakEvenVacancyDays))}</p>
        </> : c.invalid}
      </div>
    </details>
    <details data-guide="">
      <summary>{c.guide}</summary>
      <ol className="list-decimal space-y-2 pl-5">{c.steps.map(step => <li key={step}>{step}</li>)}</ol>
      <p className="hf-muted mt-3">{c.disclaimer}</p>
    </details>
  </div>;
}

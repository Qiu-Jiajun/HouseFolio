"use client";

import { resolveFocusPairOnEnable, resolveFocusPairSwap } from "@/lib/compare/compare-picks";
import { calculateChinaNetCost } from "@/lib/algorithm/china-finance";
import { getAllClientListings } from "@/lib/local-store/listing-lookup";
import { CashCushion } from "./humanitarian-aid-panels";
import { getUserPreferences } from "@/lib/local-store/user-preferences";
import { useDiscreetMode } from "@/lib/local-store/discreet-mode";
import { aidCopy, discreetCopy } from "@/content/zh-cn";
import { ListingCardCoverPhoto } from "./listing-card-cover-photo";
import { CompareGlance, deltaTone } from "./compare-glance";
import { comparisonGlanceCopy as glance } from "@/content/zh-cn";
import { KeyTag } from "@/components/ui/key-tag";
import type { ListingTag } from "@/lib/keytag/tag-numbers";
import Link from "next/link";
import { Fragment, useState, type ReactNode } from "react";

import type { ComparisonInput } from "@/lib/algorithm/comparison";
import { computeBaselineComparison, formatSignedDelta } from "@/lib/compare/decision-deltas";
import { isLongCommuteWalk } from "@/lib/algorithm/cost";
import type { comparisonResearch } from "./listing-research-panel";
import { aiPatchCopy, aiSurfaceCopy, evidenceCopy, researchCopy, chinaFinanceCopy as finance, chinaSafetyCopy as safety, dimensionalCopy as d, inspectionCopy, decisionLabels, rc2Copy, transitDetailText, compareTableCopy, uiCopy, zhCN } from "@/content/zh-cn";

type CompareTableProps = {
  models: ComparisonInput[];
  tags: ReadonlyMap<string, ListingTag>;
  research: ReturnType<typeof comparisonResearch>;
};

type CompareTableRow = {
  label: string;
  value: (model: ComparisonInput) => unknown;
  render: (model: ComparisonInput) => ReactNode;
};

type CompareTableGroup = {
  title: string;
  rows: CompareTableRow[];
};

const missingFieldLabels: Record<
  ComparisonInput["missingFields"][number],
  string
> = {
  rentMonthly: "月租",
  areaSqm: "面积",
  layout: "户型",
  district: "区域",
  areaLabel: "位置线索",
  commuteMinutes: "通勤时间",
  referenceScore: "参考评分",
  subjectiveSummary: "主观评分",
};

const riskFlagLabels: Record<ComparisonInput["riskFlags"][number], string> = {
  missingLocation: "缺少位置线索",
  missingCommute: "缺少通勤结果",
  missingSubjectiveRating: "缺少主观评分",
  highRent: rc2Copy.overBudget,
  lowArea: "面积偏小",
  longCommute: "通勤偏长",
  commercialUtilities: rc2Copy.commercial,
};

function formatNumber(value: number | undefined, suffix = "") {
  return typeof value === "number" ? `${value}${suffix}` : zhCN.common.pending;
}

function formatCurrency(value: number | undefined) {
  return typeof value === "number"
    ? `¥${value.toLocaleString("zh-CN")}`
    : zhCN.common.pending;
}

function formatScore(value: number | undefined) {
  return typeof value === "number" ? value.toFixed(1) : zhCN.common.pending;
}

function formatBoolean(value: boolean | undefined) {
  if (typeof value !== "boolean") {
    return zhCN.common.pending;
  }

  return value ? compareTableCopy.values.yes : compareTableCopy.values.no;
}

function formatCommuteSource(source: ComparisonInput["commuteSource"]) {
  return source ? zhCN.listingCard.commuteSource[source] : zhCN.common.pending;
}

function formatSubjectiveSummary(
  summary: ComparisonInput["subjectiveSummary"],
) {
  if (!summary) {
    return zhCN.common.pending;
  }

  return [
    `${compareTableCopy.subjective.light}: ${formatScore(summary.light)}`,
    `${compareTableCopy.subjective.quiet}: ${formatScore(summary.quiet)}`,
    `${compareTableCopy.subjective.decoration}: ${formatScore(
      summary.decoration,
    )}`,
  ].join(" / ");
}

function renderText(value: string | number | undefined) {
  if (value === undefined || value === "") {
    return <span className="text-neutral-400">{zhCN.common.pending}</span>;
  }

  return value;
}

function renderStringTags(items: string[], emptyText: string) {
  if (items.length === 0) {
    return <span className="text-neutral-400">{emptyText}</span>;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <span
          key={item}
          className="rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-xs text-neutral-600"
        >
          {item}
        </span>
      ))}
    </div>
  );
}

const tableGroups: CompareTableGroup[] = [
  {
    title: compareTableCopy.groups.basic,
    rows: [
      {
        label: compareTableCopy.fields.rent,
        value: (model) => model.rentMonthly,
        render: (model) => formatCurrency(model.rentMonthly),
      },
      {
        label: compareTableCopy.fields.area,
        value: (model) => model.areaSqm,
        render: (model) => formatNumber(model.areaSqm, zhCN.common.sqm),
      },
      {
        label: compareTableCopy.fields.layout,
        value: (model) => model.layout,
        render: (model) => renderText(model.layout),
      },
      {
        label: compareTableCopy.fields.district,
        value: (model) => model.district,
        render: (model) => renderText(model.district),
      },
      {
        label: compareTableCopy.fields.areaLabel,
        value: (model) => model.localAddressHint ?? model.areaLabel,
        render: (model) => renderText(model.localAddressHint ?? model.areaLabel),
      },
      {
        label: compareTableCopy.fields.sourcePlatform,
        value: (model) => model.sourcePlatform,
        render: (model) => renderText(zhCN.addListingForm.sourcePlatformOptions[model.sourcePlatform as keyof typeof zhCN.addListingForm.sourcePlatformOptions]),
      },
    ],
  },
  {
    title: compareTableCopy.groups.spatial,
    rows: [
      {
        label: compareTableCopy.fields.commuteSource,
        value: (model) => model.commuteSource,
        render: (model) => formatCommuteSource(model.commuteSource),
      },
      {
        label: compareTableCopy.fields.commuteSummaryCount,
        value: (model) => model.commuteSummaries.length,
        render: (model) => `${model.commuteSummaries.length}`,
      },
    ],
  },
  {
    title: compareTableCopy.groups.userData,
    rows: [
      {
        label: compareTableCopy.fields.subjectiveSummary,
        value: (model) => model.subjectiveSummary,
        render: (model) => formatSubjectiveSummary(model.subjectiveSummary),
      },
      {
        label: compareTableCopy.fields.hasNotes,
        value: (model) => model.hasNotes,
        render: (model) => formatBoolean(model.hasNotes),
      },
      {
        label: compareTableCopy.fields.hasPhotos,
        value: (model) => model.hasPhotos,
        render: (model) => formatBoolean(model.hasPhotos),
      },
      {
        label: compareTableCopy.fields.photoCount,
        value: (model) => model.photoCount,
        render: (model) => formatNumber(model.photoCount),
      },
    ],
  },
  {
    title: compareTableCopy.groups.risk,
    rows: [
      {
        label: compareTableCopy.fields.missingFields,
        value: (model) => model.missingFields.filter(f => f !== "referenceScore"),
        render: (model) =>
          renderStringTags(
            model.missingFields.filter(f => f !== "referenceScore").map((field) => missingFieldLabels[field]),
            compareTableCopy.values.noMissingFields,
          ),
      },
      {
        label: compareTableCopy.fields.riskFlags,
        value: (model) => model.riskFlags,
        render: (model) =>
          renderStringTags(
            model.riskFlags.map((flag) => riskFlagLabels[flag]),
            compareTableCopy.values.noRiskFlags,
          ),
      },
    ],
  },
];

function formatTravelModeForCompare(mode: string) {
  return rc2Copy.modes[mode as keyof typeof rc2Copy.modes];
}

export function CompareTable({ models, tags, research }: CompareTableProps) {
  const discreet = useDiscreetMode();
  const preferences = getUserPreferences();
  const { availableCash } = preferences;
  const [budget, setBudget] = useState("");
  const [differencesOnly, setDifferencesOnly] = useState(false);
  const [baselineId, setBaselineId] = useState("");
  const [focusPair, setFocusPair] = useState(false);
  const [pair, setPair] = useState<[number, number]>([0, 1]);
  const visibleModels =
    focusPair && models.length > 2
      ? pair.map((index) => models[index])
      : models;
  const baseline = visibleModels.find(m => m.listingId === baselineId) ?? visibleModels[0];
  if (!baseline) return null;
  const deltas = computeBaselineComparison(visibleModels, baseline.listingId);
  const baselineLabel = tags.has(baseline.listingId) ? "#" + tags.get(baseline.listingId)!.label : baseline.title;
  const costRows: CompareTableRow[] = [];
  function addRow(label: string, value: (model: ComparisonInput) => string | number | undefined) {
    costRows.push({label, value, render: model => renderText(value(model))});
  }
  function metric(label: string, key: "netOutOfPocketMonthly" | "effectiveMonthlyCost" | "allInMonthlyCost" | "initialCashflow" | "commuteMinutes" | "areaSqm",
    deltaKey: "netOutOfPocketDelta" | "effectiveMonthlyDelta" | "allInMonthlyDelta" | "initialCashflowDelta" | "commuteMinutesDelta" | "areaSqmDelta",
    unit: string, currency = false, note?: (m: ComparisonInput) => string | undefined): CompareTableRow {
    return { label, value: m => [m[key], note?.(m)], render: m => {
      const delta = deltas.get(m.listingId)?.[deltaKey];
      const extra = note?.(m);
      return <><strong>{currency ? formatCurrency(m[key]) : formatNumber(m[key], unit)}</strong>
        {m.listingId !== baseline.listingId && delta !== undefined && <small className="hf-delta" data-tone={deltaTone(delta, key !== "areaSqm")}>{d.relative(baselineLabel, formatSignedDelta(delta, unit, currency))}</small>}
        {extra && <small className="block text-neutral-600">{extra}</small>}</>;
    }};
  }
  costRows.push(
    metric(zhCN.rentalTerms.costLabels.effectiveMonthlyCost, "effectiveMonthlyCost", "effectiveMonthlyDelta", d.perMonth, true),
    metric(d.allIn, "allInMonthlyCost", "allInMonthlyDelta", d.perMonth, true, m => m.monthlyTransitFare === undefined ? undefined : d.fare(m.monthlyTransitFare)),
    metric(zhCN.rentalTerms.costLabels.initialCashflow, "initialCashflow", "initialCashflowDelta", "", true),
    metric(compareTableCopy.fields.commute, "commuteMinutes", "commuteMinutesDelta", " " + zhCN.common.minute, false, m => m.anchorSummary),
    { label: d.walk, value: m => m.commuteWalkingMeters, render: m => <>
      {formatNumber(m.commuteWalkingMeters, d.meters)}
      {isLongCommuteWalk(m.commuteWalkingMeters) && <strong className="block text-amber-800">⚠ {decisionLabels.longWalk}</strong>}</> },
    { label: decisionLabels.rules, value: m => m.vetoReasons, render: m =>
      <span className="font-medium text-red-800">{m.vetoReasons?.join(" · ") || "—"}</span> },
  );
  if (availableCash !== undefined) {
    // The comparison model omits net cost when no policy offsets apply.
    // Use the same full calculation as the detail panel in that case too.
    const listings = getAllClientListings();
    const netCosts = new Map(visibleModels.map(model => {
      const listing = listings.find(item => item.id === model.listingId);
      return [model.listingId, model.netOutOfPocketMonthly ??
        (listing && calculateChinaNetCost(listing, preferences)?.netOutOfPocketMonthly)];
    }));
    costRows.splice(3, 0, {
      label: aidCopy.cushion,
      value: m => [m.fullInitialCashflow ?? m.initialCashflow, netCosts.get(m.listingId)],
      render: m => <CashCushion compact availableCash={availableCash}
        initialCashflow={m.fullInitialCashflow ?? m.initialCashflow} monthlyNetCost={netCosts.get(m.listingId)} />,
    });
  }
  addRow(evidenceCopy.title, m => research.get(m.listingId)?.progress);
  addRow(aiSurfaceCopy.priority.P0, m => aiSurfaceCopy.items(research.get(m.listingId)?.highCount ?? 0));
  if (visibleModels.some(m => research.get(m.listingId)?.aiCount)) {
    costRows.push({
      label: aiPatchCopy.external, value: m => [research.get(m.listingId)?.aiCount, research.get(m.listingId)?.latest],
      render: m => {
        const study = research.get(m.listingId);
        return study?.aiCount ? <Link className="inline-flex min-h-11 min-w-11 items-center underline [overflow-wrap:anywhere]"
          href={"/portfolio/" + encodeURIComponent(m.listingId) + "#detail-ai"}>
          {aiSurfaceCopy.items(study.aiCount)} · {study.latest}
        </Link> : aiSurfaceCopy.empty;
      },
    });
  }
  if (visibleModels.some(m => research.get(m.listingId)?.change)) {
    addRow(researchCopy.history, m => research.get(m.listingId)?.change);
  }
  if (visibleModels.some(m => research.get(m.listingId)?.spread)) {
    addRow(researchCopy.channels, m => research.get(m.listingId)?.spread);
  }
  if (visibleModels.some(m=>m.netOutOfPocketMonthly !== undefined)) {
    costRows.splice(1,0,metric(finance.net,"netOutOfPocketMonthly","netOutOfPocketDelta",d.perMonth,true));
  }
  if (visibleModels.some(m=>m.fullInitialCashflow !== undefined)) {
    const upfront = (model: ComparisonInput) => model.fullInitialCashflow ?? model.initialCashflow;
    const basic = costRows.findIndex(row => row.label === zhCN.rentalTerms.costLabels.initialCashflow);
    const reference = upfront(baseline);
    costRows.splice(basic + 1, 0, { label: finance.upfront, value: upfront, render: m => {
      const value = upfront(m);
      const delta = value !== undefined && reference !== undefined ? value - reference : undefined;
      return <>{formatCurrency(value)}
        {m !== baseline && delta !== undefined && <small className="hf-delta" data-tone={deltaTone(delta)}>
          {d.relative(baselineLabel, formatSignedDelta(delta, "", true))}
        </small>}
      </>;
    }});
  }
  if (visibleModels.some(m=>m.formaldehydeRisk || m.registrationSupport)) {
    addRow(finance.verification,m=>[m.formaldehydeRisk && safety.levels[m.formaldehydeRisk],
      m.registrationSupport && zhCN.rentalTerms.options.registrationSupport[m.registrationSupport]].filter(Boolean).join(" · "));
  }
  addRow(inspectionCopy.title, m => {
    const summary = m.inspectionSummary;
    if (!summary?.checked) return inspectionCopy.pending;
    return summary.issueIds.length ? summary.issueIds.map(id => inspectionCopy.items[id].title).join(" · ") : inspectionCopy.passed(summary.passed);
  });
  addRow(rc2Copy.visit, m => [m.overallRating && rc2Copy.rating(m.overallRating), m.postVisitImpression].filter(Boolean).join(" · "));
  addRow(rc2Copy.unitPrice, m => formatNumber(m.rentPerSqm, d.perSqm));
  addRow(rc2Copy.conditions, m => m.conditions?.join(" · "));
  if (Number(budget) > 0) addRow(rc2Copy.budgetDiff, m => m.effectiveMonthlyCost === undefined ? undefined
    : formatSignedDelta(m.effectiveMonthlyCost - Number(budget), d.perMonth, true));
  const groups = [{title: d.core, rows: costRows}, ...tableGroups.map(group => {
    if (group.title === compareTableCopy.groups.basic) return {...group, rows: group.rows.map(row => row.label === compareTableCopy.fields.area
      ? metric(row.label, "areaSqm", "areaSqmDelta", zhCN.common.sqm) : row)};
    if (group.title !== compareTableCopy.groups.spatial) return group;
    const details = (m: ComparisonInput) => m.commuteSummaries.map(r =>
      [r.anchorName, formatTravelModeForCompare(r.mode), r.durationMinutes + zhCN.common.minute, transitDetailText(r)].filter(Boolean).join(" · ")).join(" / ");
    return {...group, rows: [...group.rows, {label: rc2Copy.transit, value: details, render: (m: ComparisonInput) => renderText(details(m))}]};
  })];
  const privateRows = new Set<string>([aidCopy.cushion, decisionLabels.rules, aiSurfaceCopy.priority.P0,
    aiPatchCopy.external, finance.verification, rc2Copy.budgetDiff, inspectionCopy.title, rc2Copy.visit]);
  function isDifferent(row: CompareTableRow) {
    const values = visibleModels.map((model) =>
      JSON.stringify(row.value(model)),
    );
    return values.some((value) => value !== values[0]);
  }

  return (
    <section className="hf-compare-data">
      <CompareGlance models={visibleModels} tags={tags} deltas={deltas} research={research} onSelect={setBaselineId} />
      <div className="hf-compare-controls">
        <label className="hf-compare-baseline">{d.select}
          <select className="hf-field" value={baseline.listingId} onChange={e => setBaselineId(e.target.value)}>
            {visibleModels.map(m => <option key={m.listingId} value={m.listingId}>{tags.has(m.listingId) && "#" + tags.get(m.listingId)!.label + " "}{m.title}</option>)}
          </select>
        </label>
        <span className="hf-covered">{discreetCopy.funds}</span>
        <label data-private="" className="hf-compare-budget">{glance.budget}
          <input className="hf-field" type="number" min="0" inputMode="decimal" aria-label={rc2Copy.budget}
            value={budget} onChange={e => setBudget(e.target.value)} />
        </label>
        <button type="button" className={differencesOnly ? "hf-button hf-button-primary" : "hf-button"}
          aria-pressed={differencesOnly} onClick={() => setDifferencesOnly(!differencesOnly)}>
          {uiCopy.compareDifferences}
        </button>
        {models.length > 2 ? (
          <button
            type="button"
            aria-pressed={focusPair}
            className="hf-button min-h-11"
            onClick={() => {
              if (!focusPair) setPair(resolveFocusPairOnEnable(models, pair, baseline.listingId));
              setFocusPair(!focusPair);
            }}
          >
            {focusPair ? glance.all : uiCopy.compareFocus}
          </button>
        ) : null}
      </div>
      {focusPair && models.length > 2 ? (
        <div className="hf-compare-pair">
          {([0, 1] as const).map((position) => (
            <label key={position} className="hf-muted text-sm">
              {position === 0 ? uiCopy.compareFirst : uiCopy.compareSecond}
              <select
                value={pair[position]}
                className="hf-field mt-2 min-h-11"
                onChange={(event) => {
                  const next = resolveFocusPairSwap(models, pair, position, Number(event.target.value), baseline.listingId);
                  setPair(next.pair);
                  setBaselineId(next.nextBaselineId);
                }}
              >
                {models.map((model, index) => (
                  <option
                    key={model.listingId}
                    value={index}
                    disabled={pair[1 - position] === index}
                  >
                    {tags.has(model.listingId) && "#" + tags.get(model.listingId)!.label + " "}{model.title}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <p role="status" className="hf-muted text-sm">{uiCopy.currentBaseline(baselineLabel)}</p>
        </div>
      ) : null}
      {differencesOnly && <p className="hf-muted mb-2 text-sm">{uiCopy.differenceHint}</p>}
      <p className="hf-muted mb-3 text-xs lg:hidden">{uiCopy.compareSwipe}</p>
      <div
        className="hf-compare-scroll"
        tabIndex={0}
        role="region"
        aria-label={compareTableCopy.title}
      >
        <table
          className="hf-compare-table"
          style={{ minWidth: 110 + visibleModels.length * 200 }}
        >
          <caption className="sr-only">{compareTableCopy.title}</caption>
          <thead>
            <tr>
              <th scope="col" className="hf-compare-dimension">
                {compareTableCopy.dimensionColumn}
              </th>
              {visibleModels.map((model) => (
                <th key={model.listingId} scope="col">
                  {tags.has(model.listingId) && <KeyTag small tag={tags.get(model.listingId)!} />}
                  {model === baseline && <span className="hf-button-primary rounded px-2 py-1 text-xs">{d.baseline}</span>}
                  {focusPair && <p className="hf-compare-progress">{research.get(model.listingId)?.progress}</p>}
                  <ListingCardCoverPhoto listingId={model.listingId} title={model.title} />
                  <Link
                    href={"/portfolio/" + encodeURIComponent(model.listingId)}
                    className="inline-flex min-h-11 items-center text-base font-semibold leading-6 hover:underline"
                  >
                    {model.title}
                  </Link>
                  <p className="hf-muted mt-2 text-xs font-normal">
                    {zhCN.common.listingStatus[model.status]}
                  </p>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.filter(group => !discreet || group.title !== compareTableCopy.groups.risk).map((group) => {
              const rows = group.rows.filter(
                (row) => !(discreet && privateRows.has(row.label)) && (!differencesOnly || isDifferent(row)),
              );
              return (
                <Fragment key={group.title}>
                  <tr className="hf-compare-group">
                    <th colSpan={visibleModels.length + 1} scope="colgroup">
                      {group.title}
                    </th>
                  </tr>
                  {rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={visibleModels.length + 1}
                        className="hf-muted text-sm"
                      >
                        {uiCopy.compareSame}
                      </td>
                    </tr>
                  ) : (
                    rows.map((row) => (
                      <tr key={row.label}>
                        <th scope="row" className="hf-compare-dimension">
                          {row.label}
                        </th>
                        {visibleModels.map((model) => (
                          <td key={model.listingId}>{row.render(model)}</td>
                        ))}
                      </tr>
                    ))
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="hf-muted mt-3 text-sm leading-6">
        {compareTableCopy.boundaryNote}
      </p>
    </section>
  );
}

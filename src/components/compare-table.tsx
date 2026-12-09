"use client";

import { ListingCardCoverPhoto } from "./listing-card-cover-photo";
import { KeyTag } from "@/components/ui/key-tag";
import type { ListingTag } from "@/lib/keytag/tag-numbers";
import Link from "next/link";
import { Fragment, useState, type ReactNode } from "react";

import type { ComparisonInput } from "@/lib/algorithm/comparison";
import { inspectionCopy, decisionLabels, rc2Copy, transitDetailText, compareTableCopy, uiCopy, zhCN } from "@/content/zh-cn";

type CompareTableProps = {
  models: ComparisonInput[];
  tags: ReadonlyMap<string, ListingTag>;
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
    ? `${zhCN.common.currencyCny}${value}`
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
  if (source === "cachedTransit") {
    return zhCN.listingCard.commuteSource.cachedTransit;
  }

  if (source === "listing") {
    return zhCN.listingCard.commuteSource.listing;
  }

  return zhCN.common.pending;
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

function renderSignalTags(
  signals: ComparisonInput["strengths"],
  emptyText: string,
) {
  return renderStringTags(
    signals.map((signal) => signal.label),
    emptyText,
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
        label: compareTableCopy.fields.commute,
        value: (model) => model.commuteMinutes,
        render: (model) =>
          formatNumber(model.commuteMinutes, zhCN.common.minute),
      },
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
    title: compareTableCopy.groups.algorithm,
    rows: [
      {
        label: compareTableCopy.fields.referenceScore,
        value: (model) => model.referenceScore,
        render: (model) => formatScore(model.referenceScore),
      },
      {
        label: compareTableCopy.fields.scoreBreakdown,
        value: (model) => model.scoreBreakdown,
        render: (model) =>
          model.scoreBreakdown && Object.keys(model.scoreBreakdown).length > 0
            ? String(model.scoreBreakdown.explanation ?? compareTableCopy.values.hasScoreBreakdown)
            : compareTableCopy.values.noScoreBreakdown,
      },
      {
        label: compareTableCopy.fields.strengths,
        value: (model) => model.strengths,
        render: (model) =>
          renderSignalTags(model.strengths, compareTableCopy.values.noSignals),
      },
      {
        label: compareTableCopy.fields.weaknesses,
        value: (model) => model.weaknesses,
        render: (model) =>
          renderSignalTags(model.weaknesses, compareTableCopy.values.noSignals),
      },
      {
        label: compareTableCopy.fields.neutralFacts,
        value: (model) => model.neutralFacts,
        render: (model) =>
          renderSignalTags(
            model.neutralFacts,
            compareTableCopy.values.noSignals,
          ),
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
        value: (model) => model.missingFields,
        render: (model) =>
          renderStringTags(
            model.missingFields.map((field) => missingFieldLabels[field]),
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

export function CompareTable({ models, tags }: CompareTableProps) {
  const [budget, setBudget] = useState("");
  const [differencesOnly, setDifferencesOnly] = useState(false);
  const [showScores, setShowScores] = useState(false);
  const [focusPair, setFocusPair] = useState(false);
  const [pair, setPair] = useState([0, 1]);
  const visibleModels =
    focusPair && models.length > 2
      ? pair.map((index) => models[index])
      : models;
  const baseline = visibleModels[0];
  const costRows: CompareTableRow[] = [];
  function addRow(label: string, value: (model: ComparisonInput) => string | number | undefined) {
    costRows.push({label, value, render: model => renderText(value(model))});
  }
  addRow(zhCN.rentalTerms.costLabels.effectiveMonthlyCost, m => formatCurrency(m.effectiveMonthlyCost));
  addRow(zhCN.rentalTerms.costLabels.initialCashflow, m => formatCurrency(m.initialCashflow));
  addRow(rc2Copy.unitPrice, m => m.rentPerSqm);
  const signed = (n: number, unit: string) => (n > 0 ? "+" : "") + Number(n.toFixed(2)) + unit;
  if (Number(budget) > 0) addRow(rc2Copy.budgetDiff, m => m.effectiveMonthlyCost === undefined ? undefined : signed(m.effectiveMonthlyCost - Number(budget), rc2Copy.units[0]));
  (["effectiveMonthlyCost", "areaSqm", "commuteMinutes"] as const).forEach((key,index) =>
    addRow(rc2Copy.gaps[index] + " · " + rc2Copy.first, m => {
      const v = m[key], ref = baseline[key];
      return ref === undefined || v === undefined ? undefined : signed(v - ref, rc2Copy.units[index]);
    }));
  costRows.push({label: decisionLabels.rules, value: m => m.vetoReasons, render: m =>
    <span className="font-medium text-red-800">{m.vetoReasons?.join(" · ") || "—"}</span>});
  addRow(decisionLabels.anchors, m => [m.commuteBasis, m.anchorSummary].filter(Boolean).join(" · "));
  addRow(rc2Copy.conditions, m => m.conditions?.join(" · "));
  addRow(inspectionCopy.title, m => {
    const summary = m.inspectionSummary;
    if (!summary?.checked) return inspectionCopy.pending;
    return summary.issueIds.length ? summary.issueIds.map(id => inspectionCopy.items[id].title).join(" · ") : inspectionCopy.passed(summary.passed);
  });
  addRow(rc2Copy.visit, m => [m.overallRating && rc2Copy.rating(m.overallRating), m.postVisitImpression].filter(Boolean).join(" · "));
  addRow(rc2Copy.transit, m => m.commuteSummaries.map(r =>
    [r.anchorName, formatTravelModeForCompare(r.mode), r.durationMinutes + zhCN.common.minute, transitDetailText(r)].filter(Boolean).join(" · ")).join(" / "));
  const groups = [
    { title: rc2Copy.costs, rows: costRows },
    ...tableGroups.filter(
      (group) => group.title !== compareTableCopy.groups.algorithm,
    ),
    ...tableGroups.filter(
      (group) =>
        showScores && group.title === compareTableCopy.groups.algorithm,
    ),
  ];
  function isDifferent(row: CompareTableRow) {
    const values = visibleModels.map((model) =>
      JSON.stringify(row.value(model)),
    );
    return values.some((value) => value !== values[0]);
  }

  return (
    <section className="mt-5">
      <label className="mb-4 block max-w-xs text-sm">{rc2Copy.budget}
        <input className="hf-field mt-1" type="number" min="0" inputMode="decimal" value={budget} onChange={e => setBudget(e.target.value)} />
      </label>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label={compareTableCopy.title}
        >
          <button
            type="button"
            aria-pressed={!differencesOnly}
            className={
              !differencesOnly ? "hf-button hf-button-primary" : "hf-button"
            }
            onClick={() => setDifferencesOnly(false)}
          >
            {uiCopy.compareAll}
          </button>
          <button
            type="button"
            aria-pressed={differencesOnly}
            className={
              differencesOnly ? "hf-button hf-button-primary" : "hf-button"
            }
            onClick={() => setDifferencesOnly(true)}
          >
            {uiCopy.compareDifferences}
          </button>
        </div>
        {models.length > 2 ? (
          <button
            type="button"
            aria-pressed={focusPair}
            className="hf-button"
            onClick={() => setFocusPair(!focusPair)}
          >
            {focusPair ? uiCopy.compareShowAll : uiCopy.compareFocus}
          </button>
        ) : null}
      </div>
      {focusPair && models.length > 2 ? (
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          {[0, 1].map((position) => (
            <label key={position} className="hf-muted text-sm">
              {position === 0 ? uiCopy.compareFirst : uiCopy.compareSecond}
              <select
                value={pair[position]}
                className="hf-field mt-2"
                onChange={(event) =>
                  setPair(
                    pair.map((value, index) =>
                      index === position ? Number(event.target.value) : value,
                    ),
                  )
                }
              >
                {models.map((model, index) => (
                  <option
                    key={model.listingId}
                    value={index}
                    disabled={pair[1 - position] === index}
                  >
                    {model.title}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      ) : null}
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
                  <ListingCardCoverPhoto listingId={model.listingId} title={model.title} />
                  <Link
                    href={"/portfolio/" + encodeURIComponent(model.listingId)}
                    className="text-base font-semibold leading-6 hover:underline"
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
            {groups.map((group) => {
              const rows = group.rows.filter(
                (row) => !differencesOnly || isDifferent(row),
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
      <label className="mt-4 flex min-h-11 w-fit cursor-pointer items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={showScores}
          onChange={(event) => setShowScores(event.target.checked)}
          className="h-5 w-5 accent-[#667139]"
        />
        {uiCopy.compareScores}
      </label>
      <p className="hf-muted mt-3 text-sm leading-6">
        {compareTableCopy.boundaryNote}
      </p>
    </section>
  );
}

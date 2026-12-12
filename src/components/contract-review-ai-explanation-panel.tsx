import { contractDeskCopy as desk, contractReviewCopy } from "@/content/zh-cn";
import type { ContractReviewFullRedactedExplanationOutput } from "@/types/ai-contract-review-explanation";

type ContractReviewAiExplanationPanelProps = {
  readonly output: ContractReviewFullRedactedExplanationOutput;
  readonly onClear: () => void;
  readonly onRegenerate: () => void;
};

function TextList({
  title,
  items,
}: {
  readonly title: string;
  readonly items: readonly string[];
}) {
  if (items.length === 0) {
    return null;
  }

  return (
    <div>
      <h4 className="text-sm font-semibold text-[#3b3829]">{title}</h4>
      <ul className="mt-2 space-y-2">
        {items.map((item, index) => (
          <li
            key={`${title}-${index}`}
            className="py-1 text-sm"
          >
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function formatRelatedClauseIds(clauseIds: readonly string[]) {
  return clauseIds
    .map((clauseId) =>
      clauseId.startsWith("clause-")
        ? clauseId.slice("clause-".length)
        : clauseId,
    )
    .join(" / ");
}

export function ContractReviewAiExplanationPanel({
  output,
  onClear,
  onRegenerate,
}: ContractReviewAiExplanationPanelProps) {
  const copy = contractReviewCopy.aiOutput;
  const riskLevelLabels = contractReviewCopy.localRisk.riskLevelLabels;

  return (
    <section className="contract-stage">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#5b6435]">{copy.title}</p>
          <h3 className="mt-3 text-xl font-semibold text-[#242114]">
            {copy.summaryTitle}
          </h3>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-[#4f493f]">
            {output.summaryZh}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onRegenerate}
            className="hf-button"
          >
            {copy.regenerateAction}
          </button>
          <button
            type="button"
            onClick={onClear}
            className="hf-button"
          >
            {copy.clearAction}
          </button>
        </div>
      </div>

      <section className="contract-stage">
        <h3 className="text-base font-semibold text-[#2f2b1d]">
          {copy.ruleSignals.title}
        </h3>
        <p className="mt-2 text-sm leading-6 text-[#675f54]">
          {copy.ruleSignals.description}
        </p>

        {output.ruleSignalExplanations.length > 0 ? (
          <div className="mt-4 space-y-4">
            {output.ruleSignalExplanations.map((finding) => (
              <details
                key={`${finding.riskId}-${finding.clauseId}`}
                className="contract-risk" data-risk={finding.riskLevel}
              >
                <summary><span className="contract-badge" data-risk={finding.riskLevel}>{desk.icons[finding.riskLevel]} {riskLevelLabels[finding.riskLevel]}</span>
                  <strong>{finding.titleZh}</strong></summary>
                <p>{finding.needsFurtherConfirmation ? copy.needsFurtherConfirmation.yes : copy.needsFurtherConfirmation.no}</p>
                <p className="mt-3 text-sm leading-7 text-[#4f493f]">
                  {finding.explanationZh}
                </p>

                <div className="mt-4 space-y-4">
                  <TextList
                    title={copy.sections.legalBasisNotes}
                    items={finding.legalBasisNotesZh}
                  />
                  <TextList
                    title={copy.sections.preSigningQuestions}
                    items={finding.preSigningQuestionsZh}
                  />
                  <TextList
                    title={copy.sections.suggestedClauseDirections}
                    items={finding.suggestedClauseDirectionsZh}
                  />

                  <div>
                    <h4 className="text-sm font-semibold text-[#3b3829]">
                      {copy.sections.negotiationScript}
                    </h4>
                    <p className="py-1 text-sm">
                      {finding.negotiationScriptZh}
                    </p>
                  </div>
                </div>
              </details>
            ))}
          </div>
        ) : (
          <p className="py-1 text-sm">
            {copy.ruleSignals.empty}
          </p>
        )}
      </section>

      <section className="contract-stage">
        <h3 className="text-base font-semibold text-[#2f2b1d]">
          {copy.supplementalAttention.title}
        </h3>
        <p className="mt-2 text-sm leading-6 text-[#675f54]">
          {copy.supplementalAttention.description}
        </p>

        {output.supplementalAttentionItems.length > 0 ? (
          <div className="mt-4 space-y-4">
            {output.supplementalAttentionItems.map((attention, index) => (
              <article
                key={`${attention.attentionType}-${attention.titleZh}-${index}`}
                className="border-t py-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#eef1d9] px-3 py-1 text-xs font-semibold text-[#4f5b2f]">
                    {attention.attentionType}
                  </span>
                  <span className="rounded-full bg-[#f0eadc] px-3 py-1 text-xs font-semibold text-[#5f593f]">
                    {copy.needsFurtherConfirmation.yes}
                  </span>
                </div>

                <h4 className="mt-3 text-base font-semibold text-[#2f2b1d]">{attention.titleZh}</h4>

                {attention.relatedClauseIds.length > 0 ? (
                  <p className="mt-2 text-xs font-semibold text-[#73744b]">
                    {copy.supplementalAttention.relatedClauses}:{" "}
                    {formatRelatedClauseIds(attention.relatedClauseIds)}
                  </p>
                ) : null}

                <p className="mt-3 text-sm leading-7 text-[#4f493f]">
                  {attention.explanationZh}
                </p>

                <div className="mt-4 space-y-4">
                  <TextList
                    title={copy.sections.preSigningQuestions}
                    items={attention.preSigningQuestionsZh}
                  />
                  <TextList
                    title={copy.sections.suggestedClauseDirections}
                    items={attention.suggestedClauseDirectionsZh}
                  />

                  <div>
                    <h4 className="text-sm font-semibold text-[#3b3829]">
                      {copy.sections.negotiationScript}
                    </h4>
                    <p className="py-1 text-sm">
                      {attention.negotiationScriptZh}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="py-1 text-sm">
            {copy.supplementalAttention.empty}
          </p>
        )}
      </section>

      <div className="py-1 text-sm">
        <h3 className="text-sm font-semibold text-[#3b3829]">
          {copy.disclaimerTitle}
        </h3>
        <p className="mt-2 text-sm leading-6 text-[#675f54]">
          {output.disclaimerZh}
        </p>
      </div>
    </section>
  );
}

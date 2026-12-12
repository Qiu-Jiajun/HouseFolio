import { Modal } from "./ui/modal";
import { contractDeskCopy as desk, contractReviewCopy } from "@/content/zh-cn";
import type { ContractReviewFullRedactedAiInput } from "@/lib/contract/ai-safe-input";

type ContractReviewAiConfirmationPanelProps = {
  readonly input: ContractReviewFullRedactedAiInput;
  readonly error: string | null;
  readonly isSubmitting: boolean;
  readonly onBackToEdit: () => void;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
};

export function ContractReviewAiConfirmationPanel({
  input,
  error,
  isSubmitting,
  onBackToEdit,
  onCancel,
  onConfirm,
}: ContractReviewAiConfirmationPanelProps) {
  const copy = contractReviewCopy.aiConfirmation;
  const riskLevelLabels = contractReviewCopy.localRisk.riskLevelLabels;
  const clauseOrderById = new Map(
    input.redactedClauses.map((clause) => [
      clause.clauseId,
      clause.clauseOrder,
    ]),
  );

  return (
    <Modal open titleId="contract-ai-confirm-title" onClose={() => {if (!isSubmitting) onCancel();}}>
    <section className="contract-confirm contract-desk">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="contract-ai-confirm-title">{copy.title}</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5d574c]">
            {copy.description}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="rounded-full bg-[#eef1d9] px-4 py-2 text-sm font-semibold text-[#4f5b2f]">
            {copy.clauseCountLabel}: {input.redactedClauses.length}
          </div>
          <div className="rounded-full bg-[#f0eadc] px-4 py-2 text-sm font-semibold text-[#5f593f]">
            {copy.ruleSignalCountLabel}: {input.ruleSignals.length}
          </div>
        </div>
      </div>

      <ul className="mt-5 grid gap-2 text-sm leading-6 text-[#5d574c] sm:grid-cols-2">
        {copy.notices.map((notice) => (
          <li key={notice} className="border-b py-2">
            {notice}
          </li>
        ))}
      </ul>

      <section className="contract-stage">
        <h3 className="text-base font-semibold text-[#2f2b1d]">
          {copy.previewTitle}
        </h3>
        <p className="mt-2 text-sm leading-6 text-[#675f54]">
          {copy.previewDescription}
        </p>

        <div className="mt-4 max-h-[28rem] space-y-3 overflow-y-auto pr-1">
          {input.redactedClauses.map((clause) => (
            <article
              key={clause.clauseId}
              className="border-b py-2"
            >
              <p className="text-xs font-semibold text-[#73744b]">
                {copy.fields.clauseOrder}: {clause.clauseOrder}
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-[#4f493f]">
                {clause.redactedClauseText}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="contract-stage">
        <h3 className="text-base font-semibold text-[#2f2b1d]">
          {copy.ruleSignalsTitle}
        </h3>

        {input.ruleSignals.length > 0 ? (
          <div className="mt-3 space-y-3">
            {input.ruleSignals.map((signal) => (
              <article
                key={`${signal.riskId}-${signal.clauseId}`}
                className="border-b py-2"
              >
                <div className="flex flex-wrap gap-2">
                  <span className="contract-badge" data-risk={signal.riskLevel}>
                    {desk.icons[signal.riskLevel]}{" "}
                    {riskLevelLabels[signal.riskLevel]}
                  </span>
                  <span className="rounded-full bg-[#edf1dc] px-3 py-1 text-xs font-semibold text-[#4f5b2f]">
                    {copy.fields.clauseOrder}:{" "}
                    {clauseOrderById.get(signal.clauseId) ??
                      copy.fields.unknownClauseOrder}
                  </span>
                </div>
                <p className="mt-3 text-sm font-semibold leading-6 text-[#2f2b1d]">
                  {signal.ruleTitleZh}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-2xl bg-white/82 px-4 py-3 text-sm leading-6 text-[#675f54]">
            {copy.noRuleSignals}
          </p>
        )}
      </section>

      {error ? (
        <p
          role="alert"
          className="mt-5 rounded-2xl border border-[#e2b9a5] bg-[#fff4ed] px-4 py-3 text-sm leading-6 text-[#8a4324]"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          data-modal-autofocus onClick={onBackToEdit}
          disabled={isSubmitting}
          className="hf-button"
        >
          {copy.actions.backToEdit}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="hf-button"
        >
          {copy.actions.cancel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isSubmitting}
          className="hf-button hf-button-primary"
        >
          {isSubmitting ? copy.actions.submitting : copy.actions.confirm}
        </button>
      </div>
    </section></Modal>
  );
}

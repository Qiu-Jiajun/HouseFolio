"use client";
import { useId, type ReactNode } from "react";
import { Modal } from "@/components/ui/modal";

type ConfirmDialogProps = {
  isOpen: boolean;
  isPending?: boolean;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  pendingLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
};
export function ConfirmDialog({
  isOpen,
  isPending = false,
  title,
  description,
  confirmLabel,
  cancelLabel,
  pendingLabel,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  return (
    <Modal
      open={isOpen}
      titleId={titleId}
      descriptionId={descriptionId}
      onClose={() => {
        if (!isPending) onCancel();
      }}
    >
      <h2 id={titleId} className="text-2xl font-semibold leading-8">
        {title}
      </h2>
      <div id={descriptionId} className="hf-muted mt-4 text-sm leading-7">
        {description}
      </div>
      <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          autoFocus
          data-modal-autofocus
          onClick={onCancel}
          disabled={isPending}
          className="hf-button"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isPending}
          className="hf-button hf-button-danger"
          aria-busy={isPending}
        >
          {isPending && pendingLabel ? pendingLabel : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

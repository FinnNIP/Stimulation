import React from 'react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  danger = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-[#d6ddd5] bg-[#fbfaf6] p-5 text-[#17231d] shadow-xl dark:border-[#2a3d33] dark:bg-[#121c17] dark:text-[#e6efe9]">
        <h3 id="confirm-modal-title" className="font-display text-lg font-semibold">
          {title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[#4b5e53] dark:text-[#a6bab0]">
          {description}
        </p>
        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-[#cfd8ce] bg-transparent px-4 py-2 text-xs font-medium text-[#2c3e34] transition-colors hover:bg-[#eef2ed] dark:border-[#2e4338] dark:text-[#cfe0d6] dark:hover:bg-[#1b2922]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors ${
              danger
                ? 'bg-[#c2413a] hover:bg-[#a9342e]'
                : 'bg-[#26734d] hover:bg-[#1e5c3d]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

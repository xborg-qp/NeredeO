// Sade: Cihaz detayındaki “Arıza Ekle →” tetikleyicisi ortalanmış küçük paneli açar; klavyeyle de kullanılır.
// Teknik: "use client" istemci bileşeni yapar; useState aç/kapat, useRef odak yönetimi, useEffect Escape/Tab tuzağını kurar ve kapanma commit edildikten sonra tetikleyiciye odak döndürür; saf issueTriggerLabel ve issueDialogKeyAction test edilebilir mantığı taşır; form action sunucu action'ına bağlanır, sayfa içi anchor kullanılmaz.
"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

export function issueTriggerLabel(submitLabel: string): string {
  return `${submitLabel} →`;
}

export function issueDialogKeyAction(
  key: string,
  shiftKey: boolean,
  active: unknown,
  first: unknown,
  last: unknown
): "close" | "first" | "last" | null {
  if (key === "Escape") return "close";
  if (key !== "Tab") return null;
  if (shiftKey && active === first) return "last";
  if (!shiftKey && active === last) return "first";
  return null;
}

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

type IssueStatusOption = { value: string; label: string };

type PanelProps = {
  action: (formData: FormData) => void | Promise<void>;
  submitLabel: string;
  statusOptions: readonly IssueStatusOption[];
};

export function DeviceIssuePanelDialog({
  action,
  submitLabel,
  statusOptions,
  onClose,
  dialogRef,
}: PanelProps & {
  onClose: () => void;
  dialogRef?: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={submitLabel}
        tabIndex={-1}
        className="w-full max-w-sm rounded-lg border border-gray-200 bg-white p-4 shadow-lg outline-none"
      >
        <div className="font-semibold text-gray-900">{submitLabel}</div>
        <form action={action} className="mt-3 space-y-3">
          <label className="block text-sm text-gray-700">
            Başlık
            <input
              name="title"
              type="text"
              required
              className="mt-1 w-full rounded border border-gray-300 px-2 py-1.5 text-sm"
            />
          </label>
          <label className="block text-sm text-gray-700">
            Açıklama
            <textarea
              name="description"
              placeholder="Açıklama (opsiyonel)"
              rows={3}
              className="mt-1 w-full rounded border border-gray-300 px-2 py-1.5 text-sm"
            />
          </label>
          <label className="block text-sm text-gray-700">
            Durum
            <select
              name="status"
              required
              className="mt-1 w-full rounded border border-gray-300 px-2 py-1.5 text-sm"
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="rounded bg-blue-700 px-3 py-2 text-sm text-white hover:bg-blue-800"
            >
              {submitLabel}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-xs text-gray-600 hover:underline"
            >
              Kapat
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function DeviceIssuePanel({ action, submitLabel, statusOptions }: PanelProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef(false);

  const close = useCallback(() => {
    restoreFocusRef.current = true;
    setOpen(false);
  }, []);

  useEffect(() => {
    if (open || !restoreFocusRef.current) return;
    restoreFocusRef.current = false;
    triggerRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    dialogRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      const dialog = dialogRef.current;
      const nodes = dialog ? Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)) : [];
      const result = issueDialogKeyAction(
        event.key,
        event.shiftKey,
        document.activeElement,
        nodes[0] ?? null,
        nodes[nodes.length - 1] ?? null
      );
      if (result === "close") {
        event.preventDefault();
        close();
      } else if (result === "first") {
        event.preventDefault();
        nodes[0]?.focus();
      } else if (result === "last") {
        event.preventDefault();
        nodes[nodes.length - 1]?.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, close]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        className={open ? "hidden" : "text-sm text-blue-700 hover:underline"}
      >
        {issueTriggerLabel(submitLabel)}
      </button>
      {open && (
        <DeviceIssuePanelDialog
          action={action}
          submitLabel={submitLabel}
          statusOptions={statusOptions}
          onClose={close}
          dialogRef={dialogRef}
        />
      )}
    </>
  );
}

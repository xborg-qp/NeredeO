// Sade: Eşya detayındaki “Stok güncelle →” bağlantısı ortalanmış küçük paneli açar; klavyeyle de kullanılır.
// Teknik: "use client" istemci bileşeni yapar; useState aç/kapat ve delta durumunu tutar; useEffect odak/Escape/Tab tuzağını yönetir; saf dialogKeyAction ve stockDeltaFromValue test edilebilir mantığı taşır; form action sunucu action'ına bağlanır, kaydırma/anchor kullanılmaz.
"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

export function nextStockDelta(current: number, step: number): number {
  return current + step;
}

export function stockDeltaFromValue(value: string): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function dialogKeyAction(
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

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

type PanelProps = {
  action: (formData: FormData) => void | Promise<void>;
  quantityAvailable: number;
  quantityTotal: number;
  submitLabel: string;
};

export function StockUpdatePanelDialog({
  action,
  quantityAvailable,
  quantityTotal,
  submitLabel,
  delta,
  onDeltaChange,
  onClose,
  dialogRef,
}: PanelProps & {
  delta: number;
  onDeltaChange: (next: number) => void;
  onClose: () => void;
  dialogRef?: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Stok güncelle"
        tabIndex={-1}
        className="w-full max-w-xs rounded-lg border border-gray-200 bg-white p-4 shadow-lg outline-none"
      >
        <div className="font-semibold text-gray-900">Stok güncelle</div>
        <p className="mt-1 text-xs text-gray-600">
          Mevcut adet: {quantityAvailable} / {quantityTotal}
        </p>
        <form action={action} className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onDeltaChange(nextStockDelta(delta, -1))}
            className="h-9 w-9 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
            aria-label="Azalt"
          >
            −
          </button>
          <input
            name="delta"
            type="number"
            step={1}
            required
            value={delta}
            onChange={(event) => onDeltaChange(stockDeltaFromValue(event.target.value))}
            className="w-16 rounded border border-gray-300 px-2 py-1.5 text-center text-sm"
            aria-label="Adet farkı"
          />
          <button
            type="button"
            onClick={() => onDeltaChange(nextStockDelta(delta, 1))}
            className="h-9 w-9 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
            aria-label="Artır"
          >
            +
          </button>
          <button
            type="submit"
            disabled={delta === 0}
            className="rounded bg-blue-700 px-3 py-2 text-sm text-white hover:bg-blue-800 disabled:opacity-50"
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
        </form>
      </div>
    </div>
  );
}

export default function StockUpdatePanel({ action, quantityAvailable, quantityTotal, submitLabel }: PanelProps) {
  const [open, setOpen] = useState(false);
  const [delta, setDelta] = useState(1);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    dialogRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      const dialog = dialogRef.current;
      const nodes = dialog ? Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)) : [];
      const result = dialogKeyAction(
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
        Stok güncelle →
      </button>
      {open && (
        <StockUpdatePanelDialog
          action={action}
          quantityAvailable={quantityAvailable}
          quantityTotal={quantityTotal}
          submitLabel={submitLabel}
          delta={delta}
          onDeltaChange={setDelta}
          onClose={close}
          dialogRef={dialogRef}
        />
      )}
    </>
  );
}

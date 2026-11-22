// Sade: Eşya detayındaki “Stok güncelle →” bağlantısı ortalanmış küçük paneli açar; adet farkı artı/eksi ile değişir.
// Teknik: "use client" istemci bileşeni yapar; useState aç/kapat ve delta durumunu tutar; nextStockDelta saf fark hesaplar; form action sunucu action'ına bağlanır, kaydırma/anchor kullanılmaz.
"use client";

import { useState } from "react";

export function nextStockDelta(current: number, step: number): number {
  return current + step;
}

export default function StockUpdatePanel({
  action,
  quantityAvailable,
  quantityTotal,
  submitLabel,
}: {
  action: (formData: FormData) => void | Promise<void>;
  quantityAvailable: number;
  quantityTotal: number;
  submitLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const [delta, setDelta] = useState(1);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-sm text-blue-700 hover:underline"
      >
        Stok güncelle →
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Stok güncelle"
        className="w-full max-w-xs rounded-lg border border-gray-200 bg-white p-4 shadow-lg"
      >
        <div className="font-semibold text-gray-900">Stok güncelle</div>
        <p className="mt-1 text-xs text-gray-600">
          Mevcut adet: {quantityAvailable} / {quantityTotal}
        </p>
        <form action={action} className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDelta((current) => nextStockDelta(current, -1))}
            className="h-9 w-9 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
            aria-label="Azalt"
          >
            −
          </button>
          <input
            name="delta"
            type="number"
            value={delta}
            onChange={(event) => {
              const parsed = Number(event.target.value);
              setDelta(Number.isFinite(parsed) ? parsed : 0);
            }}
            className="w-16 rounded border border-gray-300 px-2 py-1.5 text-center text-sm"
            aria-label="Adet farkı"
          />
          <button
            type="button"
            onClick={() => setDelta((current) => nextStockDelta(current, 1))}
            className="h-9 w-9 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
            aria-label="Artır"
          >
            +
          </button>
          <button type="submit" className="rounded bg-blue-700 px-3 py-2 text-sm text-white hover:bg-blue-800">
            {submitLabel}
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-xs text-gray-600 hover:underline"
          >
            Kapat
          </button>
        </form>
      </div>
    </div>
  );
}

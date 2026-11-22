// Sade: Durum yazılarını (Onaylandı, Bekliyor gibi) renkli küçük etiket olarak gösterir.
// Teknik: StatusTone → Tailwind sınıf eşlemesi; red tonu nabız animasyonu taşır; text ReactNode olduğu için metin veya bileşen verilebilir; ekstra className birleştirilir.
import type { ReactNode } from "react";

export type StatusTone = "red" | "yellow" | "gray" | "green" | "blue";

const toneClasses: Record<StatusTone, string> = {
  red: "bg-red-100 text-red-700 border-red-200 animate-pulse",
  yellow: "bg-yellow-100 text-yellow-800 border-yellow-200",
  gray: "bg-gray-100 text-gray-600 border-gray-200",
  green: "bg-green-100 text-green-700 border-green-200",
  blue: "bg-blue-100 text-blue-700 border-blue-200",
};

export function StatusBadge({
  text,
  tone,
  className = "",
}: {
  text: ReactNode;
  tone: StatusTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${toneClasses[tone]} ${className}`.trim()}
    >
      {text}
    </span>
  );
}

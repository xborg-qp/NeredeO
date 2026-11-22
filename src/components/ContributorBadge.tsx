// Sade: Bir kaydı kimin eklediğini/adını baş harfi ve renkli daireyle gösteren kompakt rozet.
// Teknik: contributor.ts yardımcılarıyla baş harf/renk üretir; DB'de renk varsa onu kullanır, yoksa addan türetir; adsızsa "Bilinmiyor"; title ipucu ve aria-hidden erişilebilirlik detayı korunur.
import type { ReactNode } from "react";
import { avatarColor, initialsOf } from "@/lib/contributor";

/** Kart köşeleri ve detay başlıkları için kompakt katkı sahibi rozeti. */
export default function ContributorBadge({
  name,
  avatarColor: preferredColor,
  label,
  className = "",
}: {
  name?: string | null;
  avatarColor?: string | null;
  label?: ReactNode;
  className?: string;
}) {
  const displayName = name?.trim() || "Bilinmiyor";
  const initials = initialsOf(name);
  const color = preferredColor?.trim() || avatarColor(name);

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white/90 px-1.5 py-0.5 shadow-sm ${className}`.trim()}
      title={`${label ? `${String(label)}: ` : ""}${displayName}`}
    >
      {label && <span className="text-[10px] font-medium uppercase tracking-wide text-gray-500">{label}</span>}
      <span
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      >
        {initials}
      </span>
      <span className="max-w-32 truncate text-xs font-medium text-gray-700">{displayName}</span>
    </span>
  );
}

// Sade: Bir kişinin adından baş harflerini ve ona ait sabit bir avatar rengini üretir.
// Teknik: CONTRIBUTOR_SELECT Prisma select parçası; initialsOf ilk iki kelimenin ilk harfini tr-TR ile büyütür; avatarColor ada göre 32 bit hash (31 çarpanı) ile 8 renkten birini seçer; boş ad gri dönüş rengi alır.
/** Katkı sahipliğini rozetle göstermek için saf yardımcılar. */

export type ContributorRef = {
  displayName: string;
  avatarColor: string;
};

/** Prisma include/select için ortak katkı sahibi alanları. */
export const CONTRIBUTOR_SELECT = { displayName: true, avatarColor: true } as const;

export const AVATAR_COLORS = [
  "#3B82F6",
  "#8B5CF6",
  "#0EA5E9",
  "#10B981",
  "#F59E0B",
  "#EF4444",
  "#EC4899",
  "#14B8A6",
] as const;

export const FALLBACK_AVATAR_COLOR = "#64748B";

export function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return parts
    .slice(0, 2)
    .map((part) => part[0].toLocaleUpperCase("tr-TR"))
    .join("");
}

export function avatarColor(name: string | null | undefined): string {
  const value = (name ?? "").trim();
  if (!value) return FALLBACK_AVATAR_COLOR;
  let hash = 0;
  for (const char of value) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

// Sade: Liste sayfalarında 50 kayıtlık dilimleme, sayfa numarası ve filtre koruyan bağlantı üretir.
// Teknik: readPage dizi gelirse son geçerli değeri alır; paginate boş listede tek sayfa döndürür; pageHref mevcut sorguyu URLSearchParams ile korur.

export const PAGE_SIZE = 50;

export type PageResult<T> = {
  items: T[];
  page: number;
  pageCount: number;
  total: number;
  start: number;
  end: number;
  hasPrev: boolean;
  hasNext: boolean;
};

export function readPage(value: string | string[] | undefined, pageCount: number): number {
  const max = Math.max(1, pageCount);
  const raw = Array.isArray(value) ? value[value.length - 1] : value;
  if (typeof raw !== "string") return 1;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) return 1;
  return Math.min(parsed, max);
}

export function paginate<T>(rows: readonly T[], page: number): PageResult<T> {
  const total = rows.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(Math.max(1, Number.isInteger(page) ? page : 1), pageCount);
  const start = total === 0 ? 0 : (current - 1) * PAGE_SIZE + 1;
  const end = total === 0 ? 0 : Math.min(total, current * PAGE_SIZE);
  return {
    items: [...rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)],
    page: current,
    pageCount,
    total,
    start,
    end,
    hasPrev: current > 1,
    hasNext: current < pageCount,
  };
}

export function pageHref(base: string, page: number): string {
  const index = base.indexOf("?");
  const path = index === -1 ? base : base.slice(0, index);
  const params = new URLSearchParams(index === -1 ? "" : base.slice(index + 1));
  params.delete("page");
  params.set("page", String(page));
  return `${path}?${params.toString()}`;
}

// Sade: Liste altında sayfa numarası, kayıt aralığı ve Önceki/Sonraki kontrollerini gösterir.
// Teknik: Sunucu bileşenidir; pageHref filtre parametrelerini korur; tek sayfa ve boş listede null döner.
import Link from "next/link";
import { pageHref } from "@/lib/pagination";

type Props = {
  base: string;
  result: {
    page: number;
    pageCount: number;
    total: number;
    start: number;
    end: number;
    hasPrev: boolean;
    hasNext: boolean;
  };
};

export default function PaginationControls({ base, result }: Props) {
  if (result.total === 0 || result.pageCount <= 1) return null;
  const linkClass = "rounded border px-3 py-1 text-sm hover:bg-gray-50";
  const disabledClass = "rounded border px-3 py-1 text-sm text-gray-400";

  return (
    <nav aria-label="Sayfalama" className="mt-4 flex flex-wrap items-center justify-center gap-3">
      {result.hasPrev ? (
        <Link href={pageHref(base, result.page - 1)} className={linkClass}>Önceki</Link>
      ) : (
        <span aria-disabled className={disabledClass}>Önceki</span>
      )}
      <span className="text-sm font-medium text-gray-700">{`Sayfa ${result.page} / ${result.pageCount}`}</span>
      {result.hasNext ? (
        <Link href={pageHref(base, result.page + 1)} className={linkClass}>Sonraki</Link>
      ) : (
        <span aria-disabled className={disabledClass}>Sonraki</span>
      )}
      <span className="w-full text-center text-xs text-gray-500">
        {`${result.total} kayıttan ${result.start}-${result.end} arası gösteriliyor`}
      </span>
    </nav>
  );
}

// Sade: Öğrencinin onay taleplerini takip ettiği tek sayfa; üç öneri kartı ve kendi talebi özeti.
// Teknik: getActor + isProposalActor ile /login ve /admin kapılarını kurar; listMyRequests kendi taleplerini listeler; statusPresentation durum tonunu üretir; kartlar mevcut /admin formlarına link eder; CANCELLED özetinde yer almaz.
import Link from "next/link";
import { redirect } from "next/navigation";
import { StatusBadge } from "@/components/StatusBadge";
import { statusPresentation } from "@/lib/requestSummary";
import { isProposalActor } from "@/lib/adminAccess";
import { getActor } from "@/services/authorization";
import { listMyRequests } from "@/services/change-request.service";

const PROPOSAL_CARDS = [
  { href: "/admin/items/new", tag: "EŞYA", title: "Yeni Eşya Önerisi" },
  { href: "/admin/devices/new", tag: "CİHAZ", title: "Yeni Cihaz Önerisi" },
  { href: "/admin/consumables/new", tag: "SARF", title: "Yeni Sarf Önerisi" },
];

const SUMMARY_STATUSES: Array<{ status: string; label: string }> = [
  { status: "PENDING", label: "Bekleyen" },
  { status: "APPROVED", label: "Onaylandı" },
  { status: "REJECTED", label: "Reddedildi" },
];

export default async function OnayPaneliPage() {
  const actor = await getActor();
  if (!actor) redirect("/login");
  if (!isProposalActor(actor)) redirect("/admin");

  const requests = await listMyRequests(actor.id);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Onay Paneli</h1>
        <p className="mt-1 text-gray-600">Yeni öneri gönderin, taleplerinizi takip edin.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {PROPOSAL_CARDS.map((card) => (
          <div key={card.href} className="rounded-lg border bg-white p-4">
            <p className="text-xs uppercase tracking-wide text-gray-500">{card.tag}</p>
            <h2 className="mt-1 text-lg font-semibold">{card.title}</h2>
            <Link href={card.href} className="mt-3 inline-block rounded bg-blue-700 px-4 py-2 text-sm text-white hover:bg-blue-800">
              Onaya Gönder →
            </Link>
          </div>
        ))}
      </div>

      {requests.length > 0 ? (
        <section className="rounded-lg border bg-white p-4">
          <h2 className="text-lg font-semibold">Talep Özeti</h2>
          <div className="mt-3 space-y-3">
            {SUMMARY_STATUSES.map(({ status, label }) => {
              const presentation = statusPresentation(status);
              const count = requests.filter((request) => request.status === status).length;
              return (
                <div key={status} className="flex items-center justify-between gap-3">
                  <StatusBadge text={label} tone={presentation.tone} />
                  <span className="text-xl font-semibold">{count}</span>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="rounded-lg border bg-white p-6 text-center">
          <h2 className="text-lg font-semibold">Henüz talebiniz yok.</h2>
          <p className="mt-2 text-sm text-gray-600">Envanter sayfalarındaki öneri formlarını kullanarak talep gönderebilirsiniz.</p>
        </div>
      )}

      <div>
        <Link href="/requests" className="text-sm font-medium text-blue-600 hover:underline">Taleplerim →</Link>
      </div>
    </div>
  );
}

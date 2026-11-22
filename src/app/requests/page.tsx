// Sade: Sade: Öğrencinin kendi taleplerini listeler ve iptal etmesini sağlar.
// Teknik: Teknik: getActor + listMyRequests; cancelRequestAction; requestSummary/statusPresentation/decisionMessage ile okunur özet; giriş yoksa login sayfasına.
import Link from "next/link";
import { redirect } from "next/navigation";
import { cancelRequestAction } from "@/app/actions";
import { StatusBadge } from "@/components/StatusBadge";
import { decisionMessage, requestSummary, statusPresentation } from "@/lib/requestSummary";
import { getActor } from "@/services/authorization";
import { listMyRequests } from "@/services/change-request.service";

type Search = { success?: string; error?: string };

export default async function RequestsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { success, error } = await searchParams;
  const actor = await getActor();
  if (!actor) redirect("/login");

  const requests = await listMyRequests(actor.id);
  const message = decisionMessage(success) ?? decisionMessage(error);
  const isError = !decisionMessage(success) && Boolean(decisionMessage(error));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Taleplerim</h1>
          <p className="mt-1 text-sm text-gray-600">Gönderdiğiniz envanter önerilerinin durumunu ve yönetici notlarını buradan takip edin.</p>
        </div>
        <Link href="/admin/items/new" className="rounded bg-blue-700 px-4 py-2 text-sm text-white hover:bg-blue-800">
          Yeni Öneri Gönder
        </Link>
      </div>

      {message && (
        <p className={`rounded border p-3 text-sm ${isError ? "border-red-200 bg-red-50 text-red-700" : "border-green-200 bg-green-50 text-green-700"}`}>
          {message}
        </p>
      )}

      {requests.length === 0 ? (
        <div className="rounded-lg border bg-white p-6 text-sm text-gray-600">
          Henüz talebiniz yok. Envanter sayfalarındaki &quot;Onaya Gönder&quot; formlarını kullanarak öneri gönderebilirsiniz.
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((request) => {
            const status = statusPresentation(request.status);
            const accept = request.approvedBy?.displayName;
            return (
              <article key={request.id} className="rounded-lg border bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-medium">{requestSummary(request)}</div>
                  <StatusBadge text={status.label} tone={status.tone} />
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                  <span>Talep #{request.id}</span>
                  <span>{new Date(request.createdAt).toLocaleString("tr-TR")}</span>
                  {request.targetId && <span>Hedef #{request.targetId}</span>}
                  {accept && <span>Karar: {accept}</span>}
                </div>
                {request.note && (
                  <p className="mt-3 rounded bg-gray-50 p-2 text-sm text-gray-700">
                    <span className="font-medium">Karar notu:</span> {request.note}
                  </p>
                )}
                {request.status === "PENDING" && (
                  <form action={cancelRequestAction.bind(null, request.id)} className="mt-3">
                    <button type="submit" className="rounded border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50">
                      İptal Et
                    </button>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

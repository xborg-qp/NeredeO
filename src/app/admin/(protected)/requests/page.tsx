// Sade: Sade: Bekleyen talepleri onaylama/reddetme için listeler.
// Teknik: Teknik: assertAdminAccess; listPendingRequests; approveRequestAction/rejectRequestAction formları; requestSummary + uploadUrl ile görsel önizleme; StatusBadge.
import Link from "next/link";
import { approveRequestAction, rejectRequestAction } from "@/app/actions";
import { StatusBadge } from "@/components/StatusBadge";
import { assertAdminAccess } from "@/lib/adminAccess";
import { uploadUrl } from "@/lib/paths";
import { decisionMessage, requestSummary, statusPresentation } from "@/lib/requestSummary";
import { getActor } from "@/services/authorization";
import { listPendingRequests } from "@/services/change-request.service";

type Search = { success?: string; error?: string };

export default async function AdminRequestsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const query = await searchParams;
  const actor = await getActor();
  assertAdminAccess(actor);

  const requests = await listPendingRequests();
  const message = decisionMessage(query.success) ?? decisionMessage(query.error);
  const isError = !decisionMessage(query.success) && Boolean(decisionMessage(query.error));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Onay Kuyruğu</h1>
        <p className="mt-1 text-sm text-gray-600">Bekleyen talepleri inceleyin, gerekirse not ekleyerek onaylayın veya reddedin.</p>
      </div>

      {message && (
        <p className={`rounded border p-3 text-sm ${isError ? "border-red-200 bg-red-50 text-red-700" : "border-green-200 bg-green-50 text-green-700"}`}>
          {message}
        </p>
      )}

      <Link href="/admin/audit" className="text-sm text-blue-700 hover:underline">Onay geçmişini görüntüle →</Link>

      {requests.length === 0 ? (
        <div className="rounded-lg border bg-white p-6 text-sm text-gray-600">Bekleyen talep bulunmuyor.</div>
      ) : (
        <div className="space-y-4">
          {requests.map((request) => {
            const status = statusPresentation(request.status);
            const payload: Record<string, unknown> = (() => {
              try {
                const parsed: unknown = JSON.parse(request.payload);
                return parsed && typeof parsed === "object" && !Array.isArray(parsed)
                  ? (parsed as Record<string, unknown>)
                  : {};
              } catch {
                return {};
              }
            })();
            return (
              <article key={request.id} className="grid gap-4 rounded-lg border bg-white p-5 md:grid-cols-[1fr_180px]">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-lg font-semibold">{requestSummary(request)}</span>
                    <StatusBadge text={status.label} tone={status.tone} />
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                    <span>Talep #{request.id}</span>
                    <span>Öneren: {request.createdBy.displayName}</span>
                    <span>{new Date(request.createdAt).toLocaleString("tr-TR")}</span>
                    {request.targetId && <span>Hedef #{request.targetId}</span>}
                  </div>
                  <pre className="max-h-40 overflow-auto rounded bg-gray-50 p-2 text-xs text-gray-700">
                    {JSON.stringify(payload, null, 2)}
                  </pre>
                  {request.note && (
                    <p className="rounded bg-amber-50 p-2 text-sm text-amber-800">
                      <span className="font-medium">Öneren notu:</span> {request.note}
                    </p>
                  )}
                  <div className="flex flex-wrap items-start gap-2">
                    <form action={approveRequestAction.bind(null, request.id)}>
                      <button type="submit" className="rounded bg-green-700 px-4 py-2 text-sm text-white hover:bg-green-800">Onayla</button>
                    </form>
                    <form action={rejectRequestAction.bind(null, request.id)} className="flex flex-1 flex-wrap items-start gap-2">
                      <textarea
                        name="note"
                        rows={2}
                        placeholder="Red gerekçesi (isteğe bağlı)"
                        aria-label="Red gerekçesi"
                        className="min-w-48 flex-1 rounded border px-3 py-2 text-sm"
                      />
                      <button type="submit" className="rounded bg-red-700 px-4 py-2 text-sm text-white hover:bg-red-800">Reddet</button>
                    </form>
                  </div>
                </div>
                {request.imagePath && (
                  <div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={uploadUrl(request.imagePath) ?? ""}
                      alt={`Talep #${request.id} görseli`}
                      className="h-40 w-full rounded border object-cover"
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Sade: Sade: Onay geçmişini ve kişi bazlı katkıları denetim ekranında gösterir.
// Teknik: Teknik: listAuditRequests + listPersonContributions + listUsers; reviewerId/requesterId/entity/status filtreleri; requestSummary ve statusPresentation ile okunur özet; ContributorBadge.
import Link from "next/link";
import { redirect } from "next/navigation";
import ContributorBadge from "@/components/ContributorBadge";
import { StatusBadge } from "@/components/StatusBadge";
import { assertAdminAccess } from "@/lib/adminAccess";
import { getRoleLabel } from "@/lib/domain";
import { requestSummary, statusPresentation } from "@/lib/requestSummary";
import { getActor } from "@/services/authorization";
import { listAuditRequests, type AuditFilters } from "@/services/change-request.service";
import { listPersonContributions, type ContributionKind } from "@/services/contribution.service";
import { listUsers } from "@/services/user.service";

type Search = {
  reviewerId?: string;
  requesterId?: string;
  adminId?: string; // eski URL parametresi
  submitterId?: string; // eski URL parametresi
  entity?: string;
  status?: string;
};

const ENTITIES = ["ITEM", "DEVICE", "CONSUMABLE", "DEVICE_ISSUE"];
const STATUSES = ["APPROVED", "REJECTED", "CANCELLED"] as const;

const KIND_LABELS: Record<ContributionKind, string> = {
  ITEM: "Eşya",
  DEVICE: "Cihaz",
  CONSUMABLE: "Sarf",
};

function optionalId(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : undefined;
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<Search> }) {
  const query = await searchParams;
  const actor = await getActor();
  assertAdminAccess(actor);
  if (!actor) redirect("/requests");

  const reviewerId = optionalId(query.reviewerId) ?? optionalId(query.adminId);
  const requesterId = optionalId(query.requesterId) ?? optionalId(query.submitterId);
  const filters: AuditFilters = {
    ...(reviewerId !== undefined ? { reviewerId } : {}),
    ...(requesterId !== undefined ? { requesterId } : {}),
    ...(query.entity && ENTITIES.includes(query.entity) ? { entity: query.entity as AuditFilters["entity"] } : {}),
    ...(query.status && STATUSES.includes(query.status as (typeof STATUSES)[number])
      ? { status: query.status as AuditFilters["status"] }
      : {}),
  };

  const [requests, contributions, users] = await Promise.all([
    listAuditRequests(filters),
    listPersonContributions({ ...(requesterId !== undefined ? { requesterId } : {}), ...(reviewerId !== undefined ? { reviewerId } : {}) }),
    listUsers(actor),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Onay Geçmişi / Denetim</h1>
        <p className="mt-1 text-sm text-gray-600">
          Kararları ve kişilerin envanter katkılarını izleyin; kişi seçerek detay kayıtlarına gidin.
        </p>
      </div>

      <form className="flex flex-wrap items-end gap-3 rounded-lg border bg-white p-4 text-sm">
        <label className="space-y-1">
          <span className="block font-medium">Onaylayan / Reddeden</span>
          <select name="reviewerId" defaultValue={query.reviewerId ?? query.adminId ?? ""} className="min-w-44 rounded border px-3 py-2">
            <option value="">Tüm yöneticiler</option>
            {users.map((user) => <option key={user.id} value={user.id}>{user.displayName} ({getRoleLabel(user.role)})</option>)}
          </select>
        </label>
        <label className="space-y-1">
          <span className="block font-medium">Öneren / Ekleyen Kişi</span>
          <select name="requesterId" defaultValue={query.requesterId ?? query.submitterId ?? ""} className="min-w-44 rounded border px-3 py-2">
            <option value="">Tüm kişiler</option>
            {users.map((user) => <option key={user.id} value={user.id}>{user.displayName} ({getRoleLabel(user.role)})</option>)}
          </select>
        </label>
        <label className="space-y-1">
          <span className="block font-medium">Varlık</span>
          <select name="entity" defaultValue={query.entity ?? ""} className="rounded border px-3 py-2">
            <option value="">Tümü</option>
            {ENTITIES.map((entity) => <option key={entity} value={entity}>{entity}</option>)}
          </select>
        </label>
        <label className="space-y-1">
          <span className="block font-medium">Durum</span>
          <select name="status" defaultValue={query.status ?? ""} className="rounded border px-3 py-2">
            <option value="">Onaylanan, reddedilen ve iptal edilen</option>
            {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
        </label>
        <button type="submit" className="rounded bg-blue-700 px-4 py-2 text-white hover:bg-blue-800">Filtrele</button>
        <Link href="/admin/audit" className="rounded border px-4 py-2 hover:bg-gray-50">Temizle</Link>
      </form>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">Onay / Red Talepleri Geçmişi</h2>
          <p className="text-sm text-gray-600">Hangi yönetici, kimin talebini ne zaman onayladı veya reddetti.</p>
        </div>
        {requests.length === 0 ? (
          <div className="rounded-lg border bg-white p-6 text-sm text-gray-600">Filtrelere uyan denetim kaydı bulunmuyor.</div>
        ) : (
          <div className="overflow-x-auto rounded-lg border bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-gray-50 text-xs uppercase text-gray-600">
                <tr>
                  <th className="p-3">Talep</th>
                  <th className="p-3">Öneren</th>
                  <th className="p-3">Kararı veren</th>
                  <th className="p-3">Durum</th>
                  <th className="p-3">Not</th>
                  <th className="p-3">Tarih</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => {
                  const status = statusPresentation(request.status);
                  return (
                    <tr key={request.id} className="border-b last:border-0">
                      <td className="p-3">
                        <div className="font-medium">{requestSummary(request)}</div>
                        <div className="text-xs text-gray-500">#{request.id} · {request.entityType} · {request.operation}</div>
                      </td>
                      <td className="p-3">
                        <ContributorBadge name={request.createdBy.displayName} avatarColor={request.createdBy.avatarColor} />
                      </td>
                      <td className="p-3">
                        {request.approvedBy ? (
                          <ContributorBadge name={request.approvedBy.displayName} avatarColor={request.approvedBy.avatarColor} />
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="p-3"><StatusBadge text={status.label} tone={status.tone} /></td>
                      <td className="p-3 text-gray-600">{request.note ?? "—"}</td>
                      <td className="p-3 text-xs text-gray-500">{new Date(request.updatedAt).toLocaleString("tr-TR")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">Kişiye Göre Envanter Katkıları</h2>
          <p className="text-sm text-gray-600">
            Eşya, cihaz ve sarfların createdById / approvedById sahipliği; ADMIN eklemeleri ve onaylanan USER katkıları dahil.
          </p>
        </div>
        {contributions.length === 0 ? (
          <div className="rounded-lg border bg-white p-6 text-sm text-gray-600">Bu kişiye ait envanter katkısı bulunmuyor.</div>
        ) : (
          <div className="overflow-x-auto rounded-lg border bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-gray-50 text-xs uppercase text-gray-600">
                <tr>
                  <th className="p-3">Tür</th>
                  <th className="p-3">Kayıt</th>
                  <th className="p-3">Ekleyen</th>
                  <th className="p-3">Onaylayan</th>
                  <th className="p-3">Eklenme</th>
                </tr>
              </thead>
              <tbody>
                {contributions.map((contribution) => (
                  <tr key={`${contribution.kind}-${contribution.id}`} className="border-b last:border-0">
                    <td className="p-3 text-gray-600">{KIND_LABELS[contribution.kind]}</td>
                    <td className="p-3">
                      <Link href={contribution.href} className="font-medium text-blue-700 hover:underline">
                        {contribution.name}
                      </Link>
                    </td>
                    <td className="p-3">
                      <ContributorBadge name={contribution.createdBy?.displayName} avatarColor={contribution.createdBy?.avatarColor} />
                    </td>
                    <td className="p-3">
                      {contribution.approvedBy ? (
                        <ContributorBadge name={contribution.approvedBy.displayName} avatarColor={contribution.approvedBy.avatarColor} />
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="p-3 text-xs text-gray-500">{contribution.createdAt.toLocaleDateString("tr-TR")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

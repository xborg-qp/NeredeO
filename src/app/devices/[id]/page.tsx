// Sade: Tek cihazın detayını ana envanterle uyumlu yol, başlık, arıza kartı ve sarf kartıyla gösterir; boş durumlar kesikli kutudur.
// Teknik: getDevice + getActor paralel; operationalTone/issueTone/stockTone ve stockLabel durum rozetlerini besler; DeviceIssuePanel action, submitLabel ve statusOptions alır; görsel uploadUrl ile basePath'e uyarlanır.
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  createDeviceIssueAction,
  deleteDeviceIssueAction,
  proposeIssueAction,
  updateDeviceIssueStatusAction,
} from "@/app/actions";
import ContributorBadge from "@/components/ContributorBadge";
import DeviceIssuePanel from "@/components/DeviceIssuePanel";
import { StatusBadge } from "@/components/StatusBadge";
import { isProposalActor } from "@/lib/adminAccess";
import {
  CONSUMABLE_TYPE_LABELS_FULL,
  CONSUMABLE_UNIT_LABELS,
  DEVICE_ISSUE_STATUSES,
  DEVICE_TYPE_LABELS_FULL,
  ISSUE_STATUS_LABELS,
  MATERIAL_TAG_LABELS,
  PRINTER_OPERATIONAL_LABELS,
  getLabel,
} from "@/lib/domain";
import { uploadUrl } from "@/lib/paths";
import { decisionMessage } from "@/lib/requestSummary";
import { can, getActor } from "@/services/authorization";
import { getDevice } from "@/services/device.service";

type Search = { success?: string; error?: string };

function operationalTone(status: string): "green" | "gray" {
  return status === "ACTIVE" ? "green" : "gray";
}

function issueTone(status: string): "red" | "yellow" | "green" | "gray" {
  if (status === "OPEN") return "red";
  if (status === "IN_PROGRESS") return "yellow";
  if (status === "RESOLVED") return "green";
  return "gray";
}

function stockTone(quantity: number): "green" | "red" {
  return quantity >= 5 ? "green" : "red";
}

function stockLabel(quantity: number): string {
  if (quantity <= 0) return "Stok yok";
  if (quantity < 5) return `Stok ${quantity} · az`;
  return `Stok ${quantity}`;
}

function InfoField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

export default async function DeviceDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  const { id } = await params;
  const { success, error } = await searchParams;
  const deviceId = Number(id);
  if (!Number.isInteger(deviceId) || deviceId <= 0) notFound();

  const [device, actor] = await Promise.all([getDevice(deviceId), getActor()]);
  if (!device) notFound();
  const admin = actor !== null && can(actor, "admin:access");
  const proposal = isProposalActor(actor);
  const message = decisionMessage(success) ?? decisionMessage(error);

  const typeLabel = getLabel(DEVICE_TYPE_LABELS_FULL, device.deviceType, device.deviceType);
  const operationalLabel = getLabel(PRINTER_OPERATIONAL_LABELS, device.operationalStatus, device.operationalStatus);
  const addIssue = proposal
    ? proposeIssueAction.bind(null, device.id)
    : createDeviceIssueAction.bind(null, device.id);
  const submitLabel = proposal ? "Arıza Bildir" : "Arıza Ekle";
  const statusOptions = [...DEVICE_ISSUE_STATUSES].map((key) => ({
    value: key,
    label: getLabel(ISSUE_STATUS_LABELS, key, key),
  }));
  const openIssueCount = device.issues.filter((issue) => issue.status === "OPEN").length;

  return (
    <div className="space-y-4">
      <Link href="/" className="text-sm text-blue-700 hover:underline">← Envanter</Link>
      <div className="text-xs text-gray-500">
        <Link href="/" className="text-blue-700 hover:underline">Envanter</Link>
        <span className="mx-1.5 text-gray-400">›</span>
        <Link href="/devices" className="text-blue-700 hover:underline">Cihazlar</Link>
        <span className="mx-1.5 text-gray-400">›</span>
        <span>{device.name}</span>
      </div>

      {message && <p className="rounded border border-green-200 bg-green-50 p-3 text-sm text-green-700">{message}</p>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold">{device.name}</h1>
              <StatusBadge text={operationalLabel} tone={operationalTone(device.operationalStatus)} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ContributorBadge name={device.createdBy?.displayName} avatarColor={device.createdBy?.avatarColor} label="Ekleyen" />
              {device.approvedBy && (
                <ContributorBadge name={device.approvedBy.displayName} avatarColor={device.approvedBy.avatarColor} label="Onaylayan" />
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border bg-white">
            {device.imagePath ? (
              <img
                src={uploadUrl(device.imagePath) ?? ""}
                alt={`${device.name} görseli`}
                className="max-h-[420px] w-full object-contain bg-gray-50"
                loading="lazy"
              />
            ) : (
              <div className="flex h-64 w-full items-center justify-center rounded-lg border border-dashed border-gray-300 bg-gray-50 p-4 text-sm text-gray-500">
                Görsel eklenmemiş
              </div>
            )}
          </div>

          <section className="space-y-4 rounded-lg border bg-white p-5">
            <h2 className="text-lg font-semibold">Cihaz Bilgileri</h2>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <InfoField label="Tür">{typeLabel}</InfoField>
              <InfoField label="Marka / Model">{[device.brand, device.model].filter(Boolean).join(" ") || "-"}</InfoField>
              <InfoField label="Alan">{device.area?.name || "-"}</InfoField>
              <InfoField label="Konum Notu">{device.locationNote || "-"}</InfoField>
              <InfoField label="Özellikler"><span className="whitespace-pre-wrap">{device.specifications || "-"}</span></InfoField>
              {device.capabilities && (
                <InfoField label="Yetenekler"><span className="whitespace-pre-wrap">{device.capabilities}</span></InfoField>
              )}
            </dl>
            {device.supportedMaterials.length > 0 && (
              <div>
                <h3 className="mb-1 font-medium text-gray-700">Desteklenen Malzemeler</h3>
                <div className="flex flex-wrap gap-2">
                  {device.supportedMaterials.map((row) => (
                    <span key={row.materialTag} className="rounded-full bg-blue-50 px-3 py-1 text-sm text-blue-700">
                      {getLabel(MATERIAL_TAG_LABELS, row.materialTag, row.materialTag)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="space-y-4 rounded-lg border bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold">Arıza Takibi</h2>
                {openIssueCount > 0 && <StatusBadge text={`Açık arıza: ${openIssueCount}`} tone="red" />}
              </div>
              {actor && <DeviceIssuePanel action={addIssue} submitLabel={submitLabel} statusOptions={statusOptions} />}
            </div>
            {device.issues.length === 0 ? (
              <div className="flex items-center justify-center rounded-lg border border-dashed border-gray-300 bg-gray-50 p-4 text-sm text-gray-500">
                Kayıtlı arıza yok.
              </div>
            ) : (
              <ul className="space-y-3">
                {device.issues.map((issue) => (
                  <li key={issue.id} className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">{issue.title}</span>
                      <span className="flex flex-wrap items-center gap-2 text-xs text-gray-600">
                        <StatusBadge text={getLabel(ISSUE_STATUS_LABELS, issue.status, issue.status)} tone={issueTone(issue.status)} />
                        <span>{issue.createdAt.toLocaleDateString("tr-TR")}</span>
                      </span>
                    </div>
                    {issue.description && <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">{issue.description}</p>}
                    {admin && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <form action={updateDeviceIssueStatusAction.bind(null, issue.id, device.id)} className="flex items-center gap-2">
                          <select name="status" defaultValue={issue.status} className="rounded border px-2 py-1 text-sm">
                            {statusOptions.map((option) => (
                              <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                          </select>
                          <button className="rounded bg-blue-600 px-3 py-1 text-sm text-white hover:bg-blue-700">Güncelle</button>
                        </form>
                        <form action={deleteDeviceIssueAction.bind(null, issue.id, device.id)}>
                          <button className="rounded border px-3 py-1 text-sm text-red-600 hover:bg-red-50">Sil</button>
                        </form>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-4 rounded-lg border bg-white p-5">
          <h2 className="text-lg font-semibold">Uyumlu Sarf Malzemeleri</h2>
          <p className="text-sm text-gray-600">
            Doğrudan tanımlı sarflar ile desteklenen malzeme etiketleri eşleşen stoklar gösterilir.
          </p>
          {device.compatibleConsumables.length === 0 ? (
            <div className="flex items-center justify-center rounded-lg border border-dashed border-gray-300 bg-gray-50 p-4 text-sm text-gray-500">
              Uyumlu sarf yok.
            </div>
          ) : (
            <ul className="space-y-3">
              {device.compatibleConsumables.map((consumable) => (
                <li key={consumable.id} className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                  <Link href={`/consumables/${consumable.id}`} className="font-medium text-blue-700 hover:underline">
                    {consumable.name}
                  </Link>
                  <p className="text-sm text-gray-700">
                    {getLabel(CONSUMABLE_TYPE_LABELS_FULL, consumable.consumableType, consumable.consumableType)} ·{" "}
                    {getLabel(CONSUMABLE_UNIT_LABELS, consumable.unit, consumable.unit)}
                    {consumable.materialTag ? ` · ${getLabel(MATERIAL_TAG_LABELS, consumable.materialTag, consumable.materialTag)}` : ""}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <StatusBadge text={stockLabel(consumable.stockQty)} tone={stockTone(consumable.stockQty)} />
                    {consumable.color && (
                      <span className="inline-block h-4 w-4 rounded border border-gray-300 align-middle" style={{ backgroundColor: consumable.color }} title={consumable.color} />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}

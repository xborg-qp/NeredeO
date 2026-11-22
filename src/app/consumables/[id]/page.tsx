// Sade: Sade: Tek sarfın detayını ve bağlı cihazları gösterir; hızlı stok formu sunar.
// Teknik: Teknik: getConsumable + getActor; adjustStockAction("CONSUMABLE", id) forma bağlanır; submitLabel öğrenciye "Onaya Gönder" verir; uploadUrl görseli uyarlar.
import Link from "next/link";
import { notFound } from "next/navigation";
import { adjustStockAction } from "@/app/actions";
import ContributorBadge from "@/components/ContributorBadge";
import { StatusBadge } from "@/components/StatusBadge";
import { submitLabel } from "@/lib/adminAccess";
import {
  CONSUMABLE_TYPE_LABELS_FULL,
  CONSUMABLE_UNIT_LABELS,
  DEVICE_TYPE_LABELS_FULL,
  MATERIAL_TAG_LABELS,
  getLabel,
} from "@/lib/domain";
import { uploadUrl } from "@/lib/paths";
import { decisionMessage } from "@/lib/requestSummary";
import { getActor } from "@/services/authorization";
import { getConsumable } from "@/services/consumable.service";

type Search = { success?: string; error?: string };

export default async function ConsumableDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  const { id } = await params;
  const { success, error } = await searchParams;
  const consumableId = Number(id);
  if (!Number.isInteger(consumableId) || consumableId <= 0) notFound();

  const [consumable, actor] = await Promise.all([getConsumable(consumableId), getActor()]);
  if (!consumable) notFound();
  const message = decisionMessage(success) ?? decisionMessage(error);

  const out = consumable.stockQty <= 0;
  const typeLabel = getLabel(CONSUMABLE_TYPE_LABELS_FULL, consumable.consumableType, consumable.consumableType);
  const unitLabel = getLabel(CONSUMABLE_UNIT_LABELS, consumable.unit, consumable.unit);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Link href="/devices" className="text-sm text-blue-700 hover:underline">← Cihazlara dön</Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">{consumable.name}</h1>
          <StatusBadge text={out ? "Stok yok" : `Stok: ${consumable.stockQty} ${unitLabel}`} tone={out ? "gray" : "blue"} />
        </div>
        <p className="text-gray-600">{typeLabel}</p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <ContributorBadge name={consumable.createdBy?.displayName} avatarColor={consumable.createdBy?.avatarColor} label="Ekleyen" />
          {consumable.approvedBy && (
            <ContributorBadge name={consumable.approvedBy.displayName} avatarColor={consumable.approvedBy.avatarColor} label="Onaylayan" />
          )}
        </div>
      </div>

      {message && <p className="rounded border border-green-200 bg-green-50 p-3 text-sm text-green-700">{message}</p>}
      <section className="rounded-lg border bg-white p-5">
        <h2 className="text-lg font-semibold">Hızlı Stok Güncelleme</h2>
        <p className="mt-1 text-sm text-gray-600">Mevcut stok: {consumable.stockQty} {unitLabel}. Pozitif veya negatif fark girin.</p>
        <form action={adjustStockAction.bind(null, "CONSUMABLE", consumable.id)} className="mt-3 flex flex-wrap items-center gap-2">
          <input name="delta" type="number" required defaultValue={1} className="w-28 rounded border px-3 py-2" aria-label="Stok farkı" />
          <button type="submit" className="rounded bg-blue-700 px-4 py-2 text-white hover:bg-blue-800">{submitLabel(actor, true)}</button>
        </form>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="overflow-hidden rounded-lg border bg-white">
            {consumable.imagePath ? (
              <img
                src={uploadUrl(consumable.imagePath) ?? ""}
                alt={`${consumable.name} görseli`}
                className="max-h-[420px] w-full object-contain bg-gray-50"
                loading="lazy"
              />
            ) : (
              <div className="flex h-64 w-full items-center justify-center bg-gray-100 text-gray-500">Görsel eklenmemiş</div>
            )}
          </div>
          <div className="space-y-4 rounded-lg border bg-white p-5">
            <h2 className="text-lg font-semibold">Sarf Malzeme Bilgileri</h2>
            <dl className="space-y-2 text-sm">
              <div className="grid grid-cols-[160px_1fr] gap-2"><dt className="font-medium text-gray-700">Ad</dt><dd>{consumable.name}</dd></div>
              <div className="grid grid-cols-[160px_1fr] gap-2"><dt className="font-medium text-gray-700">Tür</dt><dd>{typeLabel}</dd></div>
              <div className="grid grid-cols-[160px_1fr] gap-2"><dt className="font-medium text-gray-700">Birim</dt><dd>{unitLabel}</dd></div>
              <div className="grid grid-cols-[160px_1fr] gap-2"><dt className="font-medium text-gray-700">Malzeme Etiketi</dt><dd>{consumable.materialTag ? getLabel(MATERIAL_TAG_LABELS, consumable.materialTag, consumable.materialTag) : "-"}</dd></div>
              <div className="grid grid-cols-[160px_1fr] gap-2"><dt className="font-medium text-gray-700">Stok Miktarı</dt><dd>{consumable.stockQty} {unitLabel}</dd></div>
              <div className="grid grid-cols-[160px_1fr] gap-2"><dt className="font-medium text-gray-700">Marka</dt><dd>{consumable.brand || "-"}</dd></div>
              <div className="grid grid-cols-[160px_1fr] gap-2"><dt className="font-medium text-gray-700">Model</dt><dd>{consumable.model || "-"}</dd></div>
              <div className="grid grid-cols-[160px_1fr] gap-2 items-center">
                <dt className="font-medium text-gray-700">Renk</dt>
                <dd className="flex items-center gap-2">
                  {consumable.color ? (
                    <>
                      <span className="inline-block h-5 w-5 rounded border border-gray-300" style={{ backgroundColor: consumable.color }} title={consumable.color} />
                      <span>{consumable.color}</span>
                    </>
                  ) : "-"}
                </dd>
              </div>
            </dl>
            {consumable.notes && (
              <div>
                <h3 className="mb-1 font-medium text-gray-700">Notlar</h3>
                <p className="whitespace-pre-wrap text-sm">{consumable.notes}</p>
              </div>
            )}
          </div>
        </div>

        <section className="space-y-3 rounded-lg border bg-white p-5">
          <h2 className="text-lg font-semibold">Doğrudan Uyumlu Cihazlar</h2>
          <p className="text-sm text-gray-600">Bu sarf malzemesi cihazlara doğrudan tanımlanmıştır.</p>
          {consumable.devices.length === 0 ? (
            <p className="text-sm text-gray-600">Doğrudan bağlı cihaz yok; malzeme etiketi ile eşleşen cihazlar cihaz sayfasında listelenir.</p>
          ) : (
            <ul className="space-y-2">
              {consumable.devices.map((device) => (
                <li key={device.id}>
                  <Link href={`/devices/${device.id}`} className="text-blue-700 hover:underline">{device.name}</Link>
                  <span className="ml-2 text-sm text-gray-600">
                    {getLabel(DEVICE_TYPE_LABELS_FULL, device.deviceType, device.deviceType)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

// Sade: Sarf malzemesi ekleme/düzenleme formunu çizer; uyumlu cihazları çoklu seçimle bağlar.
// Teknik: action prop'u sayfadan gelir (öğrenci propose, öğretmen doğrudan); ERRORS hata kodlarını Türkçe yazıya çevirir; domain sabitleri tip/birim/malzeme etiketi seçeneklerini besler; ImageCropUpload görseli kırpar, mevcut yol uploadUrl ile gösterilir; deviceIds çoklu select'i String(id) varsayılanlarıyla doldurur.
import Link from "next/link";
import type { Device } from "@prisma/client";
import ImageCropUpload from "@/components/ImageCropUpload";
import { CONSUMABLE_TYPES, CONSUMABLE_TYPE_LABELS_FULL, CONSUMABLE_UNITS, CONSUMABLE_UNIT_LABELS, MATERIAL_TAGS, MATERIAL_TAG_LABELS, getLabel } from "@/lib/domain";
import { uploadUrl } from "@/lib/paths";
import type { ConsumableDetail } from "@/services/consumable.service";

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  devices: Device[];
  consumable?: ConsumableDetail;
  cancelHref: string;
  error?: string;
  submitText?: string;
};

const ERRORS: Record<string, string> = {
  invalid: "Lütfen gerekli alanları geçerli şekilde doldurun.",
  name_required: "Sarf malzeme adı zorunludur.",
  notfound: "Sarf malzeme bulunamadı.",
  upload: "Görsel yüklenemedi. Dosya türü/boyutu geçersiz (en fazla 5MB; jpg, png, webp, gif).",
};

export default function ConsumableForm({ action, devices, consumable, cancelHref, error, submitText }: Props) {
  const selectedDevices = consumable?.devices.map((device) => String(device.id));
  return (
    <form action={action} className="grid gap-4 md:grid-cols-2">
      {error && <p className="rounded bg-red-50 p-2 text-sm text-red-700 md:col-span-2">{ERRORS[error] || "Bir hata oluştu."}</p>}
      <div className="md:col-span-2"><label className="mb-1 block text-sm font-medium">Ad *</label><input name="name" required defaultValue={consumable?.name} className="w-full rounded border px-3 py-2" /></div>
      <div>
        <label className="mb-1 block text-sm font-medium">Tür</label>
        <select name="consumableType" defaultValue={consumable?.consumableType ?? "GENERAL"} className="w-full rounded border px-3 py-2">
          {[...CONSUMABLE_TYPES].map((key) => (<option key={key} value={key}>{getLabel(CONSUMABLE_TYPE_LABELS_FULL, key, key)}</option>))}
        </select>
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Birim</label>
        <select name="unit" defaultValue={consumable?.unit ?? "ADET"} className="w-full rounded border px-3 py-2">
          {[...CONSUMABLE_UNITS].map((key) => (<option key={key} value={key}>{getLabel(CONSUMABLE_UNIT_LABELS, key, key)}</option>))}
        </select>
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Malzeme Etiketi</label>
        <select name="materialTag" defaultValue={consumable?.materialTag ?? ""} className="w-full rounded border px-3 py-2">
          <option value="">Etiket yok</option>
          {[...MATERIAL_TAGS].map((tag) => (<option key={tag} value={tag}>{getLabel(MATERIAL_TAG_LABELS, tag, tag)}</option>))}
        </select>
      </div>
      <div><label className="mb-1 block text-sm font-medium">Stok Miktarı</label><input name="stockQty" type="number" min="0" defaultValue={consumable?.stockQty ?? 0} className="w-full rounded border px-3 py-2" /></div>
      <div><label className="mb-1 block text-sm font-medium">Marka</label><input name="brand" defaultValue={consumable?.brand ?? ""} className="w-full rounded border px-3 py-2" /></div>
      <div><label className="mb-1 block text-sm font-medium">Model</label><input name="model" defaultValue={consumable?.model ?? ""} className="w-full rounded border px-3 py-2" /></div>
      <div><label className="mb-1 block text-sm font-medium">Renk</label><input name="color" defaultValue={consumable?.color ?? ""} className="w-full rounded border px-3 py-2" /></div>
      <div className="md:col-span-2"><label className="mb-1 block text-sm font-medium">Notlar</label><textarea name="notes" rows={2} defaultValue={consumable?.notes ?? ""} className="w-full rounded border px-3 py-2" /></div>
      <div className="md:col-span-2">
        <label className="mb-1 block text-sm font-medium">Doğrudan Uyumlu Cihazlar (çoklu seçim)</label>
        <select name="deviceIds" multiple size={6} defaultValue={selectedDevices} className="w-full rounded border px-3 py-2">
          {devices.map((device) => (<option key={device.id} value={device.id}>{device.name}</option>))}
        </select>
        <p className="mt-1 text-xs text-gray-500">Malzeme etiketi eşleşmesi olmayan cihazlar için doğrudan bağlantı tanımlayın.</p>
      </div>
      <div className="md:col-span-2"><ImageCropUpload initialImagePath={uploadUrl(consumable?.imagePath)} showRemoveOption={Boolean(consumable?.imagePath)} /></div>
      <div className="md:col-span-2 flex gap-2">
        <button className="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700">{submitText ?? (consumable ? "Güncelle" : "Kaydet")}</button>
        <Link href={cancelHref} className="rounded border px-4 py-2 hover:bg-gray-50">İptal</Link>
      </div>
    </form>
  );
}

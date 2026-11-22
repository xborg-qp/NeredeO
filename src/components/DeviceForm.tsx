// Sade: Cihaz ekleme/düzenleme formunu çizer; tip, alan ve uyumlu sarf seçimlerini sunar.
// Teknik: action prop'u sayfadan gelir (öğrenci propose, öğretmen doğrudan); ERRORS hata kodlarını Türkçeye çevirir; domain sabitleri cihaz tipi/çalışma durumu/malzeme etiketi seçeneklerini besler; supportedMaterials ve consumableIds çoklu select'leri mevcut kaydın etiket/id dizileriyle doldurulur; ImageCropUpload görseli kırpar.
import Link from "next/link";
import type { Area, Consumable } from "@prisma/client";
import ImageCropUpload from "@/components/ImageCropUpload";
import { DEVICE_TYPES, DEVICE_TYPE_LABELS_FULL, MATERIAL_TAGS, MATERIAL_TAG_LABELS, OPERATIONAL_STATUSES, PRINTER_OPERATIONAL_LABELS, getLabel } from "@/lib/domain";
import { uploadUrl } from "@/lib/paths";
import type { DeviceDetail } from "@/services/device.service";

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  areas: Area[];
  consumables: Consumable[];
  device?: DeviceDetail;
  cancelHref: string;
  error?: string;
  submitText?: string;
};

const ERRORS: Record<string, string> = {
  invalid: "Lütfen gerekli alanları geçerli şekilde doldurun.",
  name_required: "Cihaz adı zorunludur.",
  notfound: "Cihaz bulunamadı.",
  upload: "Görsel yüklenemedi. Dosya türü/boyutu geçersiz (en fazla 5MB; jpg, png, webp, gif).",
};

export default function DeviceForm({ action, areas, consumables, device, cancelHref, error, submitText }: Props) {
  return (
    <form action={action} className="grid gap-4 md:grid-cols-2">
      {error && <p className="rounded bg-red-50 p-2 text-sm text-red-700 md:col-span-2">{ERRORS[error] || "Bir hata oluştu."}</p>}
      <div className="md:col-span-2"><label className="mb-1 block text-sm font-medium">Cihaz Adı *</label><input name="name" required defaultValue={device?.name} className="w-full rounded border px-3 py-2" /></div>
      <div>
        <label className="mb-1 block text-sm font-medium">Cihaz Türü *</label>
        <select name="deviceType" defaultValue={device?.deviceType ?? "COMPUTER"} className="w-full rounded border px-3 py-2">
          {[...DEVICE_TYPES].map((key) => (<option key={key} value={key}>{getLabel(DEVICE_TYPE_LABELS_FULL, key, key)}</option>))}
        </select>
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Çalışma Durumu</label>
        <select name="operationalStatus" defaultValue={device?.operationalStatus ?? "ACTIVE"} className="w-full rounded border px-3 py-2">
          {[...OPERATIONAL_STATUSES].map((key) => (<option key={key} value={key}>{getLabel(PRINTER_OPERATIONAL_LABELS, key, key)}</option>))}
        </select>
      </div>
      <div><label className="mb-1 block text-sm font-medium">Marka</label><input name="brand" defaultValue={device?.brand ?? ""} className="w-full rounded border px-3 py-2" /></div>
      <div><label className="mb-1 block text-sm font-medium">Model</label><input name="model" defaultValue={device?.model ?? ""} className="w-full rounded border px-3 py-2" /></div>
      <div>
        <label className="mb-1 block text-sm font-medium">Alan</label>
        <select name="areaId" defaultValue={device?.areaId ?? ""} className="w-full rounded border px-3 py-2">
          <option value="">Alan seçilmedi</option>
          {areas.map((a) => (<option key={a.id} value={a.id}>{a.name}</option>))}
        </select>
      </div>
      <div><label className="mb-1 block text-sm font-medium">Konum Notu</label><input name="locationNote" defaultValue={device?.locationNote ?? ""} className="w-full rounded border px-3 py-2" /></div>
      <div className="md:col-span-2"><label className="mb-1 block text-sm font-medium">Özellikler</label><textarea name="specifications" rows={2} defaultValue={device?.specifications ?? ""} className="w-full rounded border px-3 py-2" /></div>
      <div className="md:col-span-2"><label className="mb-1 block text-sm font-medium">Yetenekler</label><textarea name="capabilities" rows={2} defaultValue={device?.capabilities ?? ""} className="w-full rounded border px-3 py-2" /></div>
      <div>
        <label className="mb-1 block text-sm font-medium">Desteklenen Malzemeler (çoklu seçim)</label>
        <select name="supportedMaterials" multiple size={5} defaultValue={device?.supportedMaterials.map((row) => row.materialTag)} className="w-full rounded border px-3 py-2">
          {[...MATERIAL_TAGS].map((tag) => (<option key={tag} value={tag}>{getLabel(MATERIAL_TAG_LABELS, tag, tag)}</option>))}
        </select>
        <p className="mt-1 text-xs text-gray-500">Seçilen etiketlerle eşleşen sarf malzemeleri cihazda uyumlu görünür.</p>
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Doğrudan Uyumlu Sarflar (çoklu seçim)</label>
        <select name="consumableIds" multiple size={5} defaultValue={device?.directConsumableIds.map(String)} className="w-full rounded border px-3 py-2">
          {consumables.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
        </select>
        <p className="mt-1 text-xs text-gray-500">Etiket eşleşmesi olmayan sarflar buradan tanımlanır (örn. toner).</p>
      </div>
      <div className="md:col-span-2"><ImageCropUpload initialImagePath={uploadUrl(device?.imagePath)} showRemoveOption={Boolean(device?.imagePath)} /></div>
      <div className="md:col-span-2 flex gap-2">
        <button className="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700">{submitText ?? (device ? "Güncelle" : "Kaydet")}</button>
        <Link href={cancelHref} className="rounded border px-4 py-2 hover:bg-gray-50">İptal</Link>
      </div>
    </form>
  );
}

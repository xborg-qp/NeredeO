// Sade: Sade: Yeni eşya ekleme formunu açar.
// Teknik: Teknik: listAreas/listStatuses seçenekleri; ImageCropUpload ile kırpılmış görsel yüklenir; role göre createItemAction/proposeItemAction bağlanır.
import Link from "next/link";
import { createItemAction, proposeItemAction } from "@/app/actions";
import ImageCropUpload from "@/components/ImageCropUpload";
import { isProposalActor, submitLabel } from "@/lib/adminAccess";
import { listAreas, listStatuses } from "@/services/admin.service";
import { getActor } from "@/services/authorization";

const ERRORS: Record<string, string> = {
  invalid: "Lütfen gerekli alanları geçerli şekilde doldurun.",
  quantity: "Mevcut adet, toplam adetten büyük olamaz.",
  area: "Seçilen alan geçersiz.",
  exists: "Kayıt oluşturulamadı (çakışma).",
  upload: "Görsel yüklenemedi. Dosya türü/boyutu geçersiz (en fazla 5MB; jpg, png, webp, gif).",
};

export default async function NewItemPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const [actor, areas, statuses] = await Promise.all([getActor(), listAreas(), listStatuses()]);
  const proposal = isProposalActor(actor);
  const action = proposal ? proposeItemAction : createItemAction;
  const cancelHref = proposal ? "/requests" : "/admin";

  return (
    <div className="mx-auto max-w-2xl rounded-lg border bg-white p-6">
      <h1 className="mb-4 text-2xl font-bold">{proposal ? "Eşya Önerisi — Onaya Gönder" : "Yeni Eşya Ekle"}</h1>
      {error && <p className="mb-4 rounded bg-red-50 p-2 text-sm text-red-700">{ERRORS[error] || "Bir hata oluştu."}</p>}

      {areas.length === 0 ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-5">
          <h2 className="font-semibold text-amber-900">Önce bir alan tanımlayın</h2>
          <p className="mt-1 text-sm text-amber-800">
            Eşya eklemek için veritabanında en az bir alan (örneğin &quot;Robotik Atölyesi&quot;) olmalıdır.
          </p>
          {!proposal && (
            <Link href="/admin/areas" className="mt-3 inline-block rounded bg-amber-700 px-4 py-2 text-white hover:bg-amber-800">
              Alan Yönetimine Git
            </Link>
          )}
        </div>
      ) : (
        <form action={action} className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2"><label className="mb-1 block text-sm font-medium">Ad *</label><input name="name" required className="w-full rounded border px-3 py-2" /></div>
          <div><label className="mb-1 block text-sm font-medium">Kategori</label><input name="category" className="w-full rounded border px-3 py-2" /></div>
          <div><label className="mb-1 block text-sm font-medium">Alan *</label><select name="areaId" required className="w-full rounded border px-3 py-2">{areas.map((a) => (<option key={a.id} value={a.id}>{a.name}</option>))}</select></div>
          <div><label className="mb-1 block text-sm font-medium">Toplam Adet</label><input name="quantityTotal" type="number" min="0" defaultValue="1" className="w-full rounded border px-3 py-2" /></div>
          <div><label className="mb-1 block text-sm font-medium">Mevcut Adet</label><input name="quantityAvailable" type="number" min="0" defaultValue="1" className="w-full rounded border px-3 py-2" /></div>
          <div className="md:col-span-2"><label className="mb-1 block text-sm font-medium">Durum</label><select name="status" className="w-full rounded border px-3 py-2">{statuses.map((s) => (<option key={s.id} value={s.key}>{s.label}</option>))}</select></div>
          <div className="md:col-span-2"><label className="mb-1 block text-sm font-medium">Konum Notu</label><input name="locationNote" className="w-full rounded border px-3 py-2" /></div>
          <div className="md:col-span-2"><label className="mb-1 block text-sm font-medium">Açıklama</label><textarea name="description" rows={3} className="w-full rounded border px-3 py-2" /></div>
          <div className="md:col-span-2"><ImageCropUpload /></div>
          <div className="md:col-span-2 flex gap-2">
            <button className="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700">{submitLabel(actor, false)}</button>
            <Link href={cancelHref} className="rounded border px-4 py-2 hover:bg-gray-50">İptal</Link>
          </div>
        </form>
      )}
    </div>
  );
}

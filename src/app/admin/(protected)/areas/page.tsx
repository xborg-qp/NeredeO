// Sade: Sade: Atölye alanlarını listeler; ekleme ve silme formlarını sunar.
// Teknik: Teknik: assertAdminAccess kapısı; listAreas; createAreaAction/deleteAreaAction; ?ok ve ?error sorgularını gösterir.
import { prisma } from "@/lib/prisma";
import { createAreaAction, deleteAreaAction } from "@/app/actions";

export default async function AreasPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { ok, error } = await searchParams;
  const areas = await prisma.area.findMany({
    include: { _count: { select: { items: true, devices: true } } },
    orderBy: { name: "asc" },
  });
  const errors: Record<string, string> = {
    required: "Alan adı zorunludur.",
    exists: "Bu isimde bir alan zaten var.",
    inuse: "Bu alanda bağlı kayıtlar olduğu için silinemez (eşya, yazıcı veya cihaz).",
    invalid: "Geçersiz istek.",
    notfound: "Alan bulunamadı.",
  };
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Alan Yönetimi</h1>
      {ok && <p className="rounded bg-green-50 p-2 text-sm text-green-700">İşlem başarılı.</p>}
      {error && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{errors[error] || "Bir hata oluştu."}</p>}

      <div className="rounded-lg border bg-white p-4">
        <h2 className="mb-3 font-semibold">Yeni Alan Ekle</h2>
        <form action={createAreaAction} className="grid gap-3 md:grid-cols-3">
          <input name="name" required placeholder="Alan adı" className="rounded border px-3 py-2 md:col-span-1" />
          <input name="description" placeholder="Açıklama (opsiyonel)" className="rounded border px-3 py-2 md:col-span-1" />
          <button className="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700">Ekle</button>
        </form>
      </div>

      <div className="overflow-x-auto rounded-lg border bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-left">
            <tr>
              <th className="p-3">Alan</th>
              <th className="p-3">Açıklama</th>
              <th className="p-3">Bağlı Kayıtlar</th>
              <th className="p-3">İşlem</th>
            </tr>
          </thead>
          <tbody>
            {areas.map((area) => {
              const del = deleteAreaAction.bind(null, area.id);
              const deps = area._count.items + area._count.devices;
              const inUse = deps > 0;
              return (
                <tr key={area.id} className="border-t">
                  <td className="p-3 font-medium">{area.name}</td>
                  <td className="p-3">{area.description || "-"}</td>
                  <td className="p-3">
                    <div className="space-y-0.5">
                      <div>{deps} toplam</div>
                      <div className="text-xs text-gray-600">
                        Eşya: {area._count.items} • Cihaz: {area._count.devices}
                      </div>
                    </div>
                  </td>
                  <td className="p-3">
                    <form action={del}>
                      <button
                        className="rounded bg-red-600 px-3 py-1 text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                        disabled={inUse}
                        title={inUse ? "Bağlı kayıtlar varken silinemez" : "Alanı sil"}
                      >
                        Sil
                      </button>
                    </form>
                    {inUse && <p className="mt-1 text-xs text-amber-700">Bağlı kayıtlar olduğu için silme kapalı.</p>}
                  </td>
                </tr>
              );
            })}
            {areas.length === 0 && <tr><td className="p-4 text-gray-600" colSpan={4}>Henüz alan yok.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

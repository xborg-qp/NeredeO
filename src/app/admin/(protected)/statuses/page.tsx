// Sade: Sade: Eşya durumlarını listeler; ekleme ve silme formlarını sunar.
// Teknik: Teknik: assertAdminAccess; listStatuses; createStatusAction/deleteStatusAction; durum anahtarı sunucuda slugifyKey ile üretilir.
import { prisma } from "@/lib/prisma";
import { createStatusAction, deleteStatusAction } from "@/app/actions";

export default async function StatusesPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { ok, error } = await searchParams;
  const statuses = await prisma.status.findMany({ orderBy: { label: "asc" } });
  const counts = await Promise.all(statuses.map(async (s) => ({ key: s.key, count: await prisma.item.count({ where: { status: s.key } }) })));
  const countMap = new Map(counts.map((c) => [c.key, c.count]));
  const errors: Record<string, string> = {
    required: "Durum adı zorunludur.",
    exists: "Bu durumda bir kayıt zaten var.",
    inuse: "Bu durum eşyalar tarafından kullanıldığı için silinemez.",
    invalid: "Geçersiz istek.",
    notfound: "Durum bulunamadı.",
  };
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Durum Yönetimi</h1>
      {ok && <p className="rounded bg-green-50 p-2 text-sm text-green-700">İşlem başarılı.</p>}
      {error && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{errors[error] || "Bir hata oluştu."}</p>}

      <div className="rounded-lg border bg-white p-4">
        <h2 className="mb-3 font-semibold">Yeni Durum Ekle</h2>
        <form action={createStatusAction} className="flex flex-wrap gap-3">
          <input name="label" required placeholder="Durum adı (örn. Onarımda)" className="flex-1 rounded border px-3 py-2" />
          <button className="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700">Ekle</button>
        </form>
      </div>

      <div className="overflow-x-auto rounded-lg border bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-left"><tr><th className="p-3">Durum</th><th className="p-3">Anahtar</th><th className="p-3">Kullanım</th><th className="p-3">İşlem</th></tr></thead>
          <tbody>
            {statuses.map((s) => {
              const del = deleteStatusAction.bind(null, s.id);
              const count = countMap.get(s.key) ?? 0;
              const inUse = count > 0;
              return (
                <tr key={s.id} className="border-t">
                  <td className="p-3 font-medium">{s.label}</td>
                  <td className="p-3 text-gray-600">{s.key}</td>
                  <td className="p-3">
                    <div>{count} eşya</div>
                    {inUse && <div className="text-xs text-amber-700">Kullanımda, silinemez.</div>}
                  </td>
                  <td className="p-3">
                    <form action={del}>
                      <button
                        className="rounded bg-red-600 px-3 py-1 text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                        disabled={inUse}
                        title={inUse ? "Bu durum kullanımdayken silinemez" : "Durumu sil"}
                      >
                        Sil
                      </button>
                    </form>
                  </td>
                </tr>
              );
            })}
            {statuses.length === 0 && <tr><td className="p-4 text-gray-600" colSpan={4}>Henüz durum yok.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

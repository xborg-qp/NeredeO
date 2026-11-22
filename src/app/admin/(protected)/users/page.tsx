// Sade: Sade: Görevli hesaplarını listeler; ekleme/düzenleme/silme/kod yenileme işlemlerini sunar.
// Teknik: Teknik: listUsers(actor) + listStudentUsage(); createUserAction/updateUserAction/deleteUserAction/rotateAccessCodeAction; rol kodları ADMIN/USER üstü değişmez, ekranda getRoleLabel/ROLE_LABELS ile Türkçe basılır; öğrenci kullanım listesi sayfanın altında, yalnızca user:manage izni olan görevliye açılır.
import Link from "next/link";
import { redirect } from "next/navigation";
import { createUserAction, deleteUserAction, rotateAccessCodeAction, updateUserAction } from "@/app/actions";
import { getRoleLabel, ROLE_LABELS } from "@/lib/domain";
import { can, getActor } from "@/services/authorization";
import { listStudentUsage } from "@/services/student-profile.service";
import { listUsers } from "@/services/user.service";

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; code?: string; error?: string }>;
}) {
  const actor = await getActor();
  if (!actor || !can(actor, "user:manage")) redirect("/admin");
  const { ok, code, error } = await searchParams;
  const [users, studentUsage] = await Promise.all([listUsers(actor), listStudentUsage()]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Kullanıcılar</h1>
      <p className="text-sm text-gray-600">Erişim kodları okunabilir saklanır; dilediğinizde yenileyebilirsiniz.</p>

      {ok && <p className="rounded bg-green-50 p-2 text-sm text-green-700">İşlem tamamlandı.</p>}
      {code && (
        <p className="rounded bg-blue-50 p-2 text-sm text-blue-800">
          Erişim kodu: <code className="font-mono font-semibold">{code}</code> — kopyalayıp kullanıcıya verin.
        </p>
      )}
      {error && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}

      <form action={createUserAction} className="flex flex-wrap items-end gap-3 rounded-lg border bg-white p-4">
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="displayName">Ad</label>
          <input id="displayName" name="displayName" required className="rounded border px-3 py-2" />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="role">Rol</label>
          <select id="role" name="role" defaultValue="USER" className="rounded border px-3 py-2">
            <option value="USER">{ROLE_LABELS.USER}</option>
            {actor.role === "SUPER_ADMIN" && <option value="ADMIN">{ROLE_LABELS.ADMIN}</option>}
          </select>
        </div>
        <button className="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700">Yeni Kullanıcı</button>
      </form>

      <div className="overflow-x-auto rounded-lg border bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-left">
            <tr>
              <th className="p-3">Ad</th>
              <th className="p-3">Rol</th>
              <th className="p-3">Erişim Kodu</th>
              <th className="p-3">Durum</th>
              <th className="p-3">İşlemler</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-t">
                <td className="p-3 font-medium">{user.displayName}</td>
                <td className="p-3">{getRoleLabel(user.role)}</td>
                <td className="p-3"><code className="rounded bg-gray-100 px-2 py-1 font-mono">{user.accessCode ?? "—"}</code></td>
                <td className="p-3">{user.isActive ? "Aktif" : "Pasif"}</td>
                <td className="p-3">
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/admin/audit?requesterId=${user.id}`} className="rounded border px-3 py-1 hover:bg-gray-50">Katkıları</Link>
                    <form action={rotateAccessCodeAction.bind(null, user.id)}>
                      <button className="rounded bg-blue-600 px-3 py-1 text-white hover:bg-blue-700">Yeni Kod Üret</button>
                    </form>
                    <form action={updateUserAction.bind(null, user.id)}>
                      <input type="hidden" name="isActive" value={user.isActive ? "off" : "on"} />
                      <button className="rounded border px-3 py-1 hover:bg-gray-50">
                        {user.isActive ? "Pasife Al" : "Aktifleştir"}
                      </button>
                    </form>
                    <form action={deleteUserAction.bind(null, user.id)}>
                      <button className="rounded bg-red-600 px-3 py-1 text-white hover:bg-red-700">Sil</button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {users.length === 0 && <tr><td className="p-4 text-gray-600" colSpan={5}>Henüz kullanıcı yok.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="space-y-3">
        <h2 className="text-xl font-bold">Öğrenci Kullanımı</h2>
        <p className="text-sm text-gray-600">Öğrencilerin sistemi en son kullandığı zaman; yalnızca görevliler görür.</p>
        <div className="overflow-x-auto rounded-lg border bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-left">
              <tr>
                <th className="p-3">Ad</th>
                <th className="p-3">Okul No</th>
                <th className="p-3">Sınıf</th>
                <th className="p-3">Son Kullanım</th>
              </tr>
            </thead>
            <tbody>
              {studentUsage.map((row) => (
                <tr key={row.id} className="border-t">
                  <td className="p-3 font-medium">{row.displayName}</td>
                  <td className="p-3">{row.okulNo ?? "—"}</td>
                  <td className="p-3">{row.sinif ?? "—"}</td>
                  <td className="p-3 text-xs text-gray-500">
                    {row.lastUsedAt ? row.lastUsedAt.toLocaleString("tr-TR") : "—"}
                  </td>
                </tr>
              ))}
              {studentUsage.length === 0 && (
                <tr><td className="p-4 text-gray-600" colSpan={4}>Henüz öğrenci kullanımı yok.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

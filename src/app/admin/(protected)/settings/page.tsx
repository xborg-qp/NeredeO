// Sade: Sade: Ana yönetici şifresini değiştirme formunu sunar.
// Teknik: Teknik: changePasswordAction; currentPassword/newPassword/confirmPassword alanları; ?pwdError ve ?pwdOk sorgu mesajları.
import { changePasswordAction } from "@/app/actions";
import { redirect } from "next/navigation";
import { can, getActor } from "@/services/authorization";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ pwdOk?: string; pwdError?: string }>;
}) {
  const actor = await getActor();
  if (!can(actor, "super:manage")) redirect("/admin");
  const { pwdOk, pwdError } = await searchParams;
  const errors: Record<string, string> = {
    current: "Mevcut şifre hatalı.",
    short: "Yeni şifre en az 8 karakter olmalıdır.",
    match: "Yeni şifre ve tekrarı eşleşmiyor.",
    save: "Şifre güncellenirken bir hata oluştu.",
  };
  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-2xl font-bold">Ayarlar</h1>
      <div className="rounded-lg border bg-white p-6">
        <h2 className="mb-4 text-lg font-semibold">Görevli Şifresini Değiştir</h2>
        {pwdOk && <p className="mb-4 rounded bg-green-50 p-2 text-sm text-green-700">Şifre başarıyla güncellendi.</p>}
        {pwdError && <p className="mb-4 rounded bg-red-50 p-2 text-sm text-red-700">{errors[pwdError] || "Bir hata oluştu."}</p>}
        <form action={changePasswordAction} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Mevcut Şifre</label>
            <input type="password" name="currentPassword" required className="w-full rounded border px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Yeni Şifre</label>
            <input type="password" name="newPassword" required minLength={8} className="w-full rounded border px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Yeni Şifre (Tekrar)</label>
            <input type="password" name="confirmPassword" required minLength={8} className="w-full rounded border px-3 py-2" />
          </div>
          <button className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">Şifreyi Güncelle</button>
        </form>
      </div>
    </div>
  );
}

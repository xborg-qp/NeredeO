// Sade: Tüm sayfaların ortak iskeletini kurar; üst menüyü giriş durumuna ve Rolle göre şekillendirir.
// Teknik: getActor + can(\"admin:access\") yönetim kapısını belirler; admin bekleyen talep sayısını listPendingRequests ile alır; isProposalActor öğrenciye \"Onaya Gönder\" bağlantılarını gösterir; logoutAction formu çıkış yapar; metadata tarayıcı başlığını ayarlar.
import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { isProposalActor } from "@/lib/adminAccess";
import { can, getActor } from "@/services/authorization";
import { listPendingRequests } from "@/services/change-request.service";
import { logoutAction } from "./actions";

export const metadata: Metadata = {
  title: "neredeO - Atölye Yönetim Sistemi",
  description: "Okul atölyeleri için envanter ve donanım yönetim sistemi",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const actor = await getActor();
  const admin = can(actor, "admin:access");
  const pendingCount = admin ? (await listPendingRequests()).length : 0;
  const proposing = isProposalActor(actor);

  return (
    <html lang="tr" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <header className="border-b bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
            <Link href="/" className="text-xl font-bold text-blue-700">
              neredeO
            </Link>
            <nav className="flex flex-wrap items-center gap-4 text-sm">
              <Link href="/" className="hover:underline">Envanter</Link>
              <Link href="/devices" className="hover:underline">Cihazlar</Link>
              <Link href="/items" className="hover:underline">Eşyalar</Link>
              {actor && <Link href="/requests" className="hover:underline">Taleplerim</Link>}
              {proposing && <Link href="/student-profile" className="hover:underline">Öğrenci Bilgilerim</Link>}
              {proposing && (
                <>
                  <Link href="/admin/items/new" className="hover:underline">Onaya Gönder · Eşya</Link>
                  <Link href="/admin/devices/new" className="hover:underline">Onaya Gönder · Cihaz</Link>
                  <Link href="/admin/consumables/new" className="hover:underline">Onaya Gönder · Sarf</Link>
                </>
              )}
              {admin && (
                <Link href="/admin" className="hover:underline">Yönetim Paneli</Link>
              )}
              {admin && pendingCount > 0 && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                  Bekleyen talep: {pendingCount}
                </span>
              )}
              {actor ? (
                <form action={logoutAction}>
                  <button type="submit" className="text-blue-700 hover:underline">
                    {actor.displayName} · Çıkış Yap
                  </button>
                </form>
              ) : (
                <Link href="/login" className="hover:underline">Görevli Girişi</Link>
              )}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">{children}</main>
      </body>
    </html>
  );
}

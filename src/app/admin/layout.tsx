// Sade: Yönetim bölümünün sekmeli menüsünü kurar; giriş yoksa login sayfasına yönlendirir.
// Teknik: getActor + can("admin:access") menü gruplarını belirler; grup boşsa menü gösterilmez; /admin alt sayfalarını sarar.
import AdminNavTabs from "@/components/AdminNavTabs";
import { redirect } from "next/navigation";
import { can, getActor } from "@/services/authorization";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const actor = await getActor();
  if (!actor) redirect("/login");

  const admin = can(actor, "admin:access");
  const groups = [
    ...(admin
      ? [
          {
            title: "Ürün Yönetimi",
            links: [
              { href: "/admin", label: "Eşyalar" },
              { href: "/admin/devices", label: "Cihazlar" },
              { href: "/admin/consumables", label: "Sarf Malzemeler" },
            ],
          },
          {
            title: "Onay Akışı",
            links: [
              { href: "/admin/requests", label: "Onay Kuyruğu" },
              { href: "/admin/audit", label: "Onay Geçmişi" },
            ],
          },
          {
            title: "Ana Ayarlar",
            links: [
              { href: "/admin/users", label: "Kullanıcılar" },
              { href: "/admin/areas", label: "Alanlar" },
              { href: "/admin/statuses", label: "Durumlar" },
              ...(can(actor, "super:manage") ? [{ href: "/admin/settings", label: "Şifre / Ayarlar" }] : []),
            ],
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      {groups.length > 0 && <AdminNavTabs groups={groups} />}
      {children}
    </div>
  );
}

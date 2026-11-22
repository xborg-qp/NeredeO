// Sade: Sade: Yönetim bölümünün sol menüsünü kurar; giriş yoksa login sayfasına yönlendirir.
// Teknik: Teknik: getActor + can("admin:access") menü gruplarını belirler; isProposalActor öğrenciye sadece "Onaya Gönder" bağlantılarını gösterir; /admin alt sayfalarını sarar.
import Link from "next/link";
import { redirect } from "next/navigation";
import { isProposalActor } from "@/lib/adminAccess";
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
    ...(isProposalActor(actor)
      ? [
          {
            title: "Onaya Gönder",
            links: [
              { href: "/admin/items/new", label: "Yeni Eşya Önerisi" },
              { href: "/admin/devices/new", label: "Yeni Cihaz Önerisi" },
              { href: "/admin/consumables/new", label: "Yeni Sarf Önerisi" },
            ],
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      <div className="space-y-3 border-b pb-3">
        {groups.map((group) => (
          <div key={group.title} className="flex flex-wrap items-center gap-2 text-sm">
            <span className="mr-1 font-semibold text-gray-700">{group.title}:</span>
            {group.links.map((link) => (
              <Link key={link.href} href={link.href} className="rounded bg-gray-100 px-3 py-1.5 hover:bg-gray-200">
                {link.label}
              </Link>
            ))}
          </div>
        ))}
      </div>
      {children}
    </div>
  );
}

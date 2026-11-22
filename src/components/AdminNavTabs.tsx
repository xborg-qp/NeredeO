'use client';

// Sade: Yönetim sekmelerini ve seçili sekmenin bağlantı şeridini gösterir.
// Teknik: usePathname + resolveActiveKey rota değişiminde seçimi sıfırlar; sekme tıklaması yönlendirmez.
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { resolveActiveKey, type AdminNavGroup } from "@/lib/adminNav";

export default function AdminNavTabs({ groups }: { groups: AdminNavGroup[] }) {
  const pathname = usePathname();
  const activeKey = resolveActiveKey(groups, pathname);
  const [selected, setSelected] = useState(activeKey);

  useEffect(() => {
    // Rota değişince yerel sekme seçimi gerçek yola göre sıfırlanır.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelected(activeKey);
  }, [activeKey]);

  const links = groups.find((group) => group.title === selected)?.links ?? [];

  return (
    <div className="space-y-3 border-b pb-3">
      <div className="flex flex-wrap gap-2 border-b">
        {groups.map((group) => (
          <button
            key={group.title}
            type="button"
            onClick={() => setSelected(group.title)}
            className={`border-b px-3 py-2 text-sm ${
              selected === group.title ? "border-blue-600 text-blue-700" : "border-transparent text-gray-600"
            }`}
          >
            {group.title}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-white p-2 text-sm">
        {links.map((link) => (
          <span
            key={link.href}
            className={`rounded px-3 py-1.5 ${
              link.href === pathname ? "bg-blue-50 text-blue-700" : "hover:bg-gray-100"
            }`}
          >
            <Link href={link.href}>{link.label}</Link>
          </span>
        ))}
      </div>
    </div>
  );
}

// Sade: Süper adminin Excel dışa aktarma kapsamını seçtiği sayfayı çizer.
// Teknik: getActor + can("super:manage") kapası; dört hazır bağlantı doğrudan indirme rotasına gider, metin girişi yoktur.
import Link from "next/link";
import { redirect } from "next/navigation";
import { can, getActor } from "@/services/authorization";

export const dynamic = "force-dynamic";

const OPTIONS = [
  { kind: "all", title: "Tüm Envanter", detail: "Eşya, cihaz ve sarf malzemeleri; her alan ayrı sayfa." },
  { kind: "items", title: "Eşyalar", detail: "Yalnızca eşya kayıtları, alan adlarına göre sayfalanır." },
  { kind: "devices", title: "Cihazlar", detail: "Yalnızca cihaz kayıtları, alan adlarına göre sayfalanır." },
  { kind: "consumables", title: "Sarf Malzemeler", detail: "Yalnızca sarf kayıtları, alan adlarına göre sayfalanır." },
] as const;

export default async function ExportPage() {
  const actor = await getActor();
  if (!can(actor, "super:manage")) redirect("/admin");

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Excel&apos;e Aktar</h1>
        <p className="text-gray-600">İndirmek istediğiniz kapsamı seçin. Görseller dosyanın içine gömülür.</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {OPTIONS.map((option) => (
          <Link
            key={option.kind}
            href={`/admin/export/download?kind=${option.kind}`}
            className="rounded-lg border bg-white p-5 hover:border-blue-400 hover:shadow-sm"
          >
            <span className="block text-lg font-semibold text-blue-800">{option.title}</span>
            <span className="mt-1 block text-sm text-gray-600">{option.detail}</span>
            <span className="mt-3 inline-block rounded bg-blue-600 px-3 py-1.5 text-sm text-white">Excel&apos;i İndir</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

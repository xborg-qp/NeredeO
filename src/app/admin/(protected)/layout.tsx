// Sade: Sade: Yönetim alt sayfalarını öğrenciye kapatır.
// Teknik: Teknik: getActor + assertAdminAccess(actor); yetki yoksa /requests yönlendirmesi fırlatır; sadece children döner.
import { assertAdminAccess } from "@/lib/adminAccess";
import { getActor } from "@/services/authorization";

/** USER yalnızca altı öneri formunu kullanabilir; tüm yönetim ekranları burada kapanır. */
export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  const actor = await getActor();
  assertAdminAccess(actor);
  return <>{children}</>;
}

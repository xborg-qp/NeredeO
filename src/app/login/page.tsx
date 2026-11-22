// Sade: /login adresinde giriş panelini gösteren ince sayfa; hata kodunu alıp panele iletir.
// Teknik: Next 15+ searchParams Promise olarak okunur; error sorgusu LoginPanel prop'una geçer; sunucu bileşenidir, veritabanına bakmaz.
import LoginPanel from "@/components/LoginPanel";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <div className="mx-auto max-w-md py-6">
      <LoginPanel error={error} />
    </div>
  );
}

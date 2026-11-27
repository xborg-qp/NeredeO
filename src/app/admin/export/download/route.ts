// Sade: Süper adminin seçtiği kapsamı XLSX olarak indirir; yetkisiz istekleri yönlendirir.
// Teknik: GET ?kind=all|items|devices|consumables doğrulanır, getActor/can kapısı çalışır, buildup Buffer MIME + Content-Disposition ile döner.
import { buildInventoryXlsx, isExportKind, type ExportKind } from "@/services/export.service";
import { can, getActor } from "@/services/authorization";

export const dynamic = "force-dynamic";

const FILE_NAMES: Record<ExportKind, string> = {
  all: "neredeo-envanter",
  items: "neredeo-envanter-esyalar",
  devices: "neredeo-envanter-cihazlar",
  consumables: "neredeo-envanter-sarf",
};

export async function GET(request: Request): Promise<Response> {
  const actor = await getActor();
  if (!can(actor, "super:manage")) {
    return Response.redirect(new URL(actor ? "/admin" : "/login", request.url), 307);
  }

  const kind = new URL(request.url).searchParams.get("kind");
  if (!isExportKind(kind)) return new Response("Geçersiz dışa aktarma kapsamı", { status: 400 });

  const buffer = await buildInventoryXlsx(kind);
  const date = new Date().toISOString().slice(0, 10);
  const fileName = `${FILE_NAMES[kind]}-${date}.xlsx`;

  return new Response(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}

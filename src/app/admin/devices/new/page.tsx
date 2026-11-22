// Sade: Sade: Yeni cihaz ekleme formunu açar.
// Teknik: Teknik: listAreas ve listConsumables seçenekleri besler; role göre proposeDeviceAction/createDeviceAction bağlanır; submitLabel butonu etiketler.
import { createDeviceAction, proposeDeviceAction } from "@/app/actions";
import DeviceForm from "@/components/DeviceForm";
import { isProposalActor, submitLabel } from "@/lib/adminAccess";
import { listAreas } from "@/services/admin.service";
import { getActor } from "@/services/authorization";
import { listConsumables } from "@/services/consumable.service";

export default async function NewDevicePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const [actor, areas, consumables] = await Promise.all([getActor(), listAreas(), listConsumables()]);
  const proposal = isProposalActor(actor);
  return (
    <div className="mx-auto max-w-3xl rounded-lg border bg-white p-6">
      <h1 className="mb-4 text-2xl font-bold">{proposal ? "Cihaz Önerisi — Onaya Gönder" : "Yeni Cihaz Ekle"}</h1>
      <DeviceForm
        action={proposal ? proposeDeviceAction : createDeviceAction}
        areas={areas}
        consumables={consumables}
        cancelHref={proposal ? "/requests" : "/admin/devices"}
        error={error}
        submitText={submitLabel(actor, false)}
      />
    </div>
  );
}

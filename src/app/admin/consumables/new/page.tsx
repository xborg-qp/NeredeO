// Sade: Sade: Yeni sarf ekleme formunu açar.
// Teknik: Teknik: listDevices cihaz seçimini besler; öğrenciyse proposeConsumableAction, öğretmense createConsumableAction bağlanır; submitLabel "Onaya Gönder"/"Kaydet" seçer.
import { createConsumableAction, proposeConsumableAction } from "@/app/actions";
import ConsumableForm from "@/components/ConsumableForm";
import { isProposalActor, submitLabel } from "@/lib/adminAccess";
import { getActor } from "@/services/authorization";
import { listDevices } from "@/services/device.service";

export default async function NewConsumablePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const [actor, devices] = await Promise.all([getActor(), listDevices()]);
  const proposal = isProposalActor(actor);
  return (
    <div className="mx-auto max-w-3xl rounded-lg border bg-white p-6">
      <h1 className="mb-4 text-2xl font-bold">{proposal ? "Sarf Önerisi — Onaya Gönder" : "Yeni Sarf Malzeme"}</h1>
      <ConsumableForm
        action={proposal ? proposeConsumableAction : createConsumableAction}
        devices={devices}
        cancelHref={proposal ? "/requests" : "/admin/consumables"}
        error={error}
        submitText={submitLabel(actor, false)}
      />
    </div>
  );
}

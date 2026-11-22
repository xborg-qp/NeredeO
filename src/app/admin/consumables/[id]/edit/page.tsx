// Sade: Sade: Mevcut sarf kaydını düzenleme formunda açar.
// Teknik: Teknik: params idsinden getConsumable ve listDevices okunur; isProposalActor güncelle/önere action seçimini belirler; submitLabel buton yazısını ayarlar.
import { notFound } from "next/navigation";
import { proposeConsumableUpdateAction, updateConsumableAction } from "@/app/actions";
import ConsumableForm from "@/components/ConsumableForm";
import { isProposalActor, submitLabel } from "@/lib/adminAccess";
import { getActor } from "@/services/authorization";
import { getConsumable } from "@/services/consumable.service";
import { listDevices } from "@/services/device.service";

export default async function EditConsumablePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const consumableId = Number(id);
  if (!Number.isInteger(consumableId) || consumableId <= 0) notFound();

  const [actor, consumable, devices] = await Promise.all([getActor(), getConsumable(consumableId), listDevices()]);
  if (!consumable) notFound();
  const proposal = isProposalActor(actor);
  const action = proposal ? proposeConsumableUpdateAction.bind(null, consumable.id) : updateConsumableAction.bind(null, consumable.id);

  return (
    <div className="mx-auto max-w-3xl rounded-lg border bg-white p-6">
      <h1 className="mb-4 text-2xl font-bold">{proposal ? "Sarf Önerisi — Onaya Gönder" : "Sarf Malzemeyi Düzenle"}</h1>
      <ConsumableForm
        action={action}
        devices={devices}
        consumable={consumable}
        cancelHref={proposal ? "/requests" : "/admin/consumables"}
        error={error}
        submitText={submitLabel(actor, true)}
      />
    </div>
  );
}

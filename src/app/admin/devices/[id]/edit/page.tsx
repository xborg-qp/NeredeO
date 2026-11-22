// Sade: Sade: Mevcut cihazı düzenleme formunda açar.
// Teknik: Teknik: getDevice + listAreas + listConsumables paralel okunur; uyumlu sarf ve malzeme etiketi seçimleri hazırlanır; isProposalActor action seçer.
import Link from "next/link";
import { notFound } from "next/navigation";
import { proposeDeviceUpdateAction, updateDeviceAction } from "@/app/actions";
import DeviceForm from "@/components/DeviceForm";
import { isProposalActor, submitLabel } from "@/lib/adminAccess";
import { listAreas } from "@/services/admin.service";
import { getActor } from "@/services/authorization";
import { listConsumables } from "@/services/consumable.service";
import { getDevice } from "@/services/device.service";

export default async function EditDevicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const deviceId = Number(id);
  if (!Number.isInteger(deviceId) || deviceId <= 0) notFound();

  const [actor, device, areas, consumables] = await Promise.all([getActor(), getDevice(deviceId), listAreas(), listConsumables()]);
  if (!device) notFound();
  const proposal = isProposalActor(actor);
  const action = proposal ? proposeDeviceUpdateAction.bind(null, device.id) : updateDeviceAction.bind(null, device.id);

  return (
    <div className="mx-auto max-w-3xl space-y-4 rounded-lg border bg-white p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{proposal ? "Cihaz Önerisi — Onaya Gönder" : "Cihazı Düzenle"}</h1>
        <Link href={`/devices/${device.id}`} className="text-sm text-blue-700 hover:underline">Cihaz sayfasını görüntüle</Link>
      </div>
      <DeviceForm
        action={action}
        areas={areas}
        consumables={consumables}
        device={device}
        cancelHref={proposal ? "/requests" : "/admin/devices"}
        error={error}
        submitText={submitLabel(actor, true)}
      />
    </div>
  );
}

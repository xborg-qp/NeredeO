// Sade: Kullanıcının resim seçip kırpmasını sağlar; kırpılanı formdaki gizli dosya alanına koyar.
// Teknik: istemci bileşeni; react-easy-crop ile 1:1 kırpma + zoom; getCroppedImg Blob'u File'a çevrilip DataTransfer ile hidden input'a yazılır; kaynak MIME izinliyse korunur yoksa image/jpeg; mevcut görsel uploadUrl ile gösterilir, removeImage kutusu eski dosyanın kaldırılmasını ister; önizleme URL'leri revoke edilerek bellek sızıntısı önlenir.
"use client";

import { useCallback, useRef, useState } from "react";
import Cropper, { Area } from "react-easy-crop";
import { getCroppedImg } from "@/lib/cropImage";
import { ALLOWED_IMAGE_MIME_TYPES } from "@/lib/imageFormats";
import { uploadUrl } from "@/lib/paths";

type Props = {
  initialImagePath?: string | null;
  showRemoveOption?: boolean;
};

export default function ImageCropUpload({ initialImagePath, showRemoveOption }: Props) {
  const [imageSrc, setImageSrc] = useState<string | null>(null); // selected for cropping
  const [croppedPreview, setCroppedPreview] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [cropping, setCropping] = useState(false);
  const [sourceMimeType, setSourceMimeType] = useState("image/jpeg");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hiddenInputRef = useRef<HTMLInputElement>(null);

  const onCropComplete = useCallback((_croppedArea: Area, croppedPixels: Area) => {
    setCroppedAreaPixels(croppedPixels);
  }, []);

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const mimeType = ALLOWED_IMAGE_MIME_TYPES.has(file.type) ? file.type : "image/jpeg";
    setSourceMimeType(mimeType);
    const reader = new FileReader();
    reader.onload = () => {
      setImageSrc(reader.result as string);
      setCropping(true);
      setZoom(1);
      setCrop({ x: 0, y: 0 });
    };
    reader.readAsDataURL(file);
  }

  async function applyCrop() {
    if (!imageSrc || !croppedAreaPixels) return;
    const blob = await getCroppedImg(imageSrc, croppedAreaPixels, sourceMimeType);
    const ext =
      sourceMimeType === "image/png"
        ? "png"
        : sourceMimeType === "image/webp"
          ? "webp"
          : sourceMimeType === "image/gif"
            ? "gif"
            : "jpg";
    const file = new File([blob], `cropped.${ext}`, { type: blob.type || sourceMimeType });
    const dt = new DataTransfer();
    dt.items.add(file);
    if (hiddenInputRef.current) hiddenInputRef.current.files = dt.files;
    const url = URL.createObjectURL(blob);
    setCroppedPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    setCropping(false);
  }

  function clearCropped() {
    if (croppedPreview) URL.revokeObjectURL(croppedPreview);
    setCroppedPreview(null);
    setImageSrc(null);
    if (hiddenInputRef.current) hiddenInputRef.current.value = "";
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  return (
    <div className="space-y-3">
      <input ref={hiddenInputRef} type="file" name="image" accept="image/*" className="hidden" />

      {initialImagePath && !croppedPreview && (
        <div>
          <p className="mb-1 text-sm text-gray-600">Mevcut görsel:</p>
          <img src={uploadUrl(initialImagePath) ?? ""} alt="Mevcut görsel" className="h-32 w-32 rounded object-cover border" />
          {showRemoveOption && (
            <label className="mt-2 flex items-center gap-2 text-sm">
              <input type="checkbox" name="removeImage" /> Mevcut fotoğrafı kaldır
            </label>
          )}
        </div>
      )}

      {croppedPreview && (
        <div>
          <p className="mb-1 text-sm text-gray-600">Yeni görsel önizlemesi (kırpılmış):</p>
          <img src={croppedPreview} alt="Önizleme" className="h-32 w-32 rounded object-cover border" />
          <button type="button" onClick={clearCropped} className="mt-2 text-sm text-red-600 hover:underline">
            Seçimi temizle
          </button>
        </div>
      )}

      <div>
        <label className="mb-1 block text-sm font-medium">Görsel seç {initialImagePath ? "(değiştirmek için)" : ""}</label>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={onFileChange}
          className="w-full rounded border px-3 py-2"
        />
        <p className="mt-1 text-xs text-gray-500">Görsel seçtikten sonra kırpma alanını belirleyip kaydedebilirsiniz.</p>
      </div>

      {cropping && imageSrc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-2xl rounded-lg bg-white p-4 space-y-4">
            <h3 className="text-lg font-semibold">Görseli Kırp</h3>
            <div className="relative h-80 w-full bg-gray-900">
              <Cropper
                image={imageSrc}
                crop={crop}
                zoom={zoom}
                aspect={1}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={onCropComplete}
              />
            </div>
            <div className="flex items-center gap-3">
              <label className="text-sm">Yakınlaştır</label>
              <input
                type="range"
                min={1}
                max={3}
                step={0.1}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-full"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => { setCropping(false); if (!croppedPreview) { if (fileInputRef.current) fileInputRef.current.value = ""; setImageSrc(null);} }} className="rounded border px-4 py-2 hover:bg-gray-50">İptal</button>
              <button type="button" onClick={applyCrop} className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">Kırp ve Kullan</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

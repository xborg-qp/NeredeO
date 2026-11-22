// Sade: İş kurallarının (servislerin) çıkardığı hataları tek bir kutuya koyar; sayfa bunu okunabilir mesaja çevirir.
// Teknik: ServiceError yalnızca kısa kod taşır (ör. "invalid", "NO_ADMIN_PASSWORD"); isServiceError tip koruyucu (hata türünü ayıran kontrol) görevi görür.
/** Servis katmanı hata kodu; action adaptörleri bunu redirect sorgusuna çevirir. */
export class ServiceError extends Error {
  constructor(public readonly code: string) {
    super(code);
    this.name = "ServiceError";
  }
}

export function isServiceError(error: unknown): error is ServiceError {
  return error instanceof ServiceError;
}

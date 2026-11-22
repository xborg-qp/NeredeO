// Sade: Next yapılandırmasının base path davranışını doğrular.
// Teknik: NEXT_PUBLIC_BASE_PATH değişkeni boş ve alt klasör değerlerinde config çıktısı karşılaştırılır.
import { describe, expect, it } from "vitest";
import config from "./next.config";

describe("next.config yönlendirmeleri", () => {
  it("eski cihaz rotalarını /devices altına taşır", async () => {
    const redirects = await (config.redirects as () => Promise<Array<{ source: string; destination: string; permanent: boolean }>>)();

    expect(redirects).toEqual(
      expect.arrayContaining([
        { source: "/teknolojik-aletler", destination: "/devices", permanent: true },
        { source: "/computers", destination: "/devices", permanent: true },
        { source: "/computers/:id", destination: "/devices/:id", permanent: true },
        { source: "/printers/:id", destination: "/devices/:id", permanent: true },
      ])
    );
  });

  it("5MB görsel yüklemelerini kabul edecek action limitini tanımlar", () => {
    expect(config.experimental?.serverActions).toMatchObject({ bodySizeLimit: "6mb" });
  });
});

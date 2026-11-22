// Sade: Next.js'in (sayfaları üreten çatının) ayar dosyası; sitenin hangi adresten açılacağını ve eski adreslerin nereye yönlendirileceğini belirler.
// Teknik: output:"standalone" tek başına çalışan çıktı üretir; basePath derleme anında NEXT_PUBLIC_BASE_PATH'ten okunur (LAN için boş kalmalı); turbopack CSS kuralı, 6 MB Server Action (form gönderince sunucuda çalışan işlem) sınırı ve 4 yönlendirme tanımlıdır.
import type { NextConfig } from "next";
import { normalizeBasePath } from "./src/lib/paths";

const nextConfig: NextConfig = {
  output: "standalone",
  basePath: normalizeBasePath(process.env.NEXT_PUBLIC_BASE_PATH ?? ""),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    // 5MB görsel yükleme limitini karşılayacak server action body sınırı.
    serverActions: {
      bodySizeLimit: "6mb",
    },
  },
  async redirects() {
    return [
      { source: "/teknolojik-aletler", destination: "/devices", permanent: true },
      { source: "/computers", destination: "/devices", permanent: true },
      { source: "/computers/:id", destination: "/devices/:id", permanent: true },
      { source: "/printers/:id", destination: "/devices/:id", permanent: true },
    ];
  },
};

export default nextConfig;

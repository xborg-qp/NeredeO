// Sade: Boş durumlarda gösterilen sessiz Lottie animasyonunu tarayıcıda oynatır.
// Teknik: istemci bileşeni; useEffect içinde appPath ile JSON'u fetch eder, lottie-web'i yalnızca tarayıcıda dynamic import ile yükler (Node 22'de navigator var olduğu için statik import SSR'da document hatası verir), svg renderer ile 1× hız ve döngü açık yükler, sökülürken destroy çağırır; hata durumunda sessizce boş kalır, sunucu çıktısı boş div'dir.
"use client";

import { useEffect, useRef } from "react";
import type { AnimationItem } from "lottie-web";
import { appPath } from "@/lib/paths";

const ANIMATION_PATH = "/animations/bos-durum-animasyonu.json";

export default function EmptyStateLottie({ className = "h-[170px] w-[170px]" }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let animation: AnimationItem | undefined;
    let alive = true;

    fetch(appPath(ANIMATION_PATH))
      .then((response) => {
        if (!response.ok) throw new Error("animasyon yüklenemedi");
        return response.json();
      })
      .then(async (data: unknown) => {
        const { default: lottie } = await import("lottie-web");
        if (!alive) return;
        animation = lottie.loadAnimation({
          container,
          renderer: "svg",
          loop: true,
          autoplay: true,
          animationData: data,
        });
        animation.setSpeed(1);
      })
      .catch(() => undefined);

    return () => {
      alive = false;
      animation?.destroy();
    };
  }, []);

  return <div ref={containerRef} className={className} aria-hidden="true" />;
}

// Sade: Boş durumda animasyon yüklenene kadar görünen yer tutucuyu ve sessiz Lottie oynatıcısını gösterir.
// Teknik: istemci bileşeni; JSON statik import edilir, lottie_light modül yüklenirken window korumasıyla paralel başlatılır, DOMLoaded gelene kadar SSR'da da görünen SVG yer tutucu kalır, sökülürken destroy çağırılır.
"use client";

import { useEffect, useRef, useState } from "react";
import type { AnimationItem } from "lottie-web";
import animationData from "../../public/animations/bos-durum-animasyonu.json";

const lottiePromise =
  typeof window === "undefined"
    ? null
    : import("lottie-web/build/player/lottie_light").catch(() => undefined);

export function EmptyStatePlaceholder({ className = "" }: { className?: string }) {
  return (
    <div className={`animate-pulse ${className}`}>
      <svg viewBox="0 0 100 100" className="h-full w-full" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="20" y="44" width="60" height="40" rx="7" fill="#E2E8F0" />
        <rect x="25" y="51" width="50" height="26" rx="4" fill="#F8FAFC" />
        <circle cx="50" cy="31" r="13" fill="#BFDBFE" />
        <circle cx="45" cy="30" r="1.5" fill="#3B82F6" />
        <circle cx="55" cy="30" r="1.5" fill="#3B82F6" />
        <path d="M45 36c3 2 7 2 10 0" stroke="#60A5FA" strokeWidth="2" strokeLinecap="round" />
        <path d="M28 87h44" stroke="#CBD5E1" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export default function EmptyStateLottie({ className = "h-[170px] w-[170px]" }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let animation: AnimationItem | undefined;
    let alive = true;

    lottiePromise
      ?.then((mod) => {
        if (!alive || !mod) return;
        const lottie = mod.default;
        animation = lottie.loadAnimation({
          container,
          renderer: "svg",
          loop: true,
          autoplay: true,
          animationData: animationData,
        });
        animation.setSpeed(1);
        animation.addEventListener("DOMLoaded", () => {
          if (alive) setReady(true);
        });
      })
      .catch(() => undefined);

    return () => {
      alive = false;
      animation?.destroy();
    };
  }, []);

  return (
    <div className={`relative ${className}`} aria-hidden="true">
      <div ref={containerRef} className="h-full w-full" />
      {!ready && <EmptyStatePlaceholder className="absolute inset-0" />}
    </div>
  );
}

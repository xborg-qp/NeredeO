// Sade: Görevli giriş ekranını çizer; erişim kodu ile ana yönetici şifresi arasında sekmeyle geçiş sağlar.
// Teknik: istemci bileşeni ("use client"); useState ile sekme durumu, error=1 ise şifre sekmesi açılır; form action doğrudan auth.actions fonksiyonlarına bağlı; hata mesajı adres sorgusundan gelir.
"use client";

import { useState } from "react";
import { accessCodeLoginAction, superAdminLoginAction } from "@/app/actions/auth.actions";

type Tab = "code" | "password";

export default function LoginPanel({ error }: { error?: string }) {
  const [tab, setTab] = useState<Tab>(error === "1" ? "password" : "code");

  return (
    <div className="rounded-lg border bg-white p-6 shadow-sm">
      <h1 className="mb-4 text-2xl font-semibold">Görevli Girişi</h1>
      <div className="mb-5 flex gap-2 border-b">
        <button
          type="button"
          onClick={() => setTab("code")}
          className={`px-4 py-2 text-sm font-medium ${tab === "code" ? "border-b-2 border-blue-600 text-blue-700" : "text-gray-600"}`}
        >
          Erişim Kodu
        </button>
        <button
          type="button"
          onClick={() => setTab("password")}
          className={`px-4 py-2 text-sm font-medium ${tab === "password" ? "border-b-2 border-blue-600 text-blue-700" : "text-gray-600"}`}
        >
          Ana Yönetici
        </button>
      </div>

      {error && (
        <p className="mb-4 rounded bg-red-50 p-2 text-sm text-red-700">
          {error === "1" ? "Ana yönetici şifresi hatalı." : "Erişim kodu geçersiz veya hesap pasif."}
        </p>
      )}

      {tab === "code" ? (
        <form action={accessCodeLoginAction} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="accessCode">Erişim Kodu</label>
            <input
              id="accessCode"
              type="text"
              name="accessCode"
              required
              autoComplete="off"
              className="w-full rounded border px-3 py-2 uppercase"
              placeholder="NRD-XXXX-XXXX"
            />
          </div>
          <button className="w-full rounded bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700">
            Kod ile Giriş
          </button>
        </form>
      ) : (
        <form action={superAdminLoginAction} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="password">Ana Yönetici Şifresi</label>
            <input
              id="password"
              type="password"
              name="password"
              required
              autoComplete="current-password"
              className="w-full rounded border px-3 py-2"
              placeholder="Ana yönetici şifresi"
            />
          </div>
          <button className="w-full rounded bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700">
            Giriş Yap
          </button>
        </form>
      )}

      <p className="mt-4 text-sm text-gray-600">
        Erişim kodunu yöneticinizden alın. Görüntüleme için giriş gerekmez.
      </p>
    </div>
  );
}

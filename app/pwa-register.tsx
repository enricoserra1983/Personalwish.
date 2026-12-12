"use client";

import { useEffect, useState } from "react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export default function PwaRegister() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((error) => {
        console.error("MyPersonalWish: registrazione service worker non riuscita", error);
      });
    }

    const standalone = window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    if (standalone) return;

    const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    if (isIos) {
      setVisible(true);
    }

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
      setVisible(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  async function installApp() {
    if (!installEvent) {
      setShowIosHelp(true);
      return;
    }
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === "accepted") setVisible(false);
    setInstallEvent(null);
  }

  if (!visible) return null;

  return (
    <>
      <button
        type="button"
        onClick={installApp}
        aria-label="Installa MyPersonalWish"
        style={{
          position: "fixed", right: 16, bottom: "calc(18px + env(safe-area-inset-bottom))",
          zIndex: 1000, border: 0, borderRadius: 999, padding: "11px 16px",
          background: "#245fbd", color: "#fff", fontSize: 14, fontWeight: 700,
          boxShadow: "0 4px 18px rgba(20,40,80,.22)", cursor: "pointer",
        }}
      >
        ＋ Installa app
      </button>
      {showIosHelp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          onClick={() => setShowIosHelp(false)}
          style={{
            position: "fixed", inset: 0, zIndex: 1100, background: "rgba(12,20,36,.48)",
            display: "grid", placeItems: "center", padding: 20,
          }}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            style={{
              width: "min(100%, 360px)", background: "#fff", color: "#1d2738",
              borderRadius: 20, padding: 22, boxShadow: "0 12px 40px rgba(0,0,0,.2)",
            }}
          >
            <h2 id="pwa-install-title" style={{ margin: "0 0 12px", fontSize: 20 }}>Installa MyPersonalWish</h2>
            <p style={{ margin: "0 0 10px", lineHeight: 1.5 }}>Su iPhone o iPad:</p>
            <ol style={{ margin: "0 0 18px", paddingLeft: 22, lineHeight: 1.65 }}>
              <li>Apri questa pagina con Safari.</li>
              <li>Tocca il pulsante <strong>Condividi</strong>.</li>
              <li>Scegli <strong>Aggiungi alla schermata Home</strong>.</li>
              <li>Conferma con <strong>Aggiungi</strong>.</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosHelp(false)}
              style={{
                width: "100%", border: 0, borderRadius: 12, padding: 12,
                background: "#245fbd", color: "#fff", fontWeight: 700, fontSize: 15,
              }}
            >Ho capito</button>
          </div>
        </div>
      )}
    </>
  );
}

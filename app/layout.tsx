import type { Metadata, Viewport } from "next";
import "./globals.css";
import PwaRegister from "./pwa-register";

export const metadata: Metadata = {
  title: "MyPersonalWish — Crea, condividi e realizza i tuoi desideri",
  description: "Crea, condividi e realizza le tue liste dei desideri con amici e familiari.",
  manifest: "/manifest.webmanifest",
  applicationName: "MyPersonalWish",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "MyPersonalWish",
  },
  icons: {
    icon: [{ url: "/mypersonalwish-logo.svg", type: "image/svg+xml" }],
    shortcut: [{ url: "/mypersonalwish-logo.svg", type: "image/svg+xml" }],
    apple: [{ url: "/mypersonalwish-logo.svg", type: "image/svg+xml" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f5f7fa",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="it"><body>{children}<PwaRegister /></body></html>;
}

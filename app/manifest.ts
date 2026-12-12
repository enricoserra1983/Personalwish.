import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "MyPersonalWish",
    short_name: "MyPersonalWish",
    description: "Crea, condividi e realizza le tue liste dei desideri.",
    lang: "it",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait-primary",
    background_color: "#f5f7fa",
    theme_color: "#f5f7fa",
    categories: ["shopping", "lifestyle", "social"],
    icons: [
      {
        src: "/mypersonalwish-logo.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}

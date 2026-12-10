import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Klip. — Personal link organizer",
    short_name: "Klip.",
    description: "Save and organize links you want to find again.",
    lang: "en",
    scope: "/",
    start_url: "/",
    display: "standalone",
    background_color: "#f9f7f0",
    theme_color: "#f9f7f0",
    icons: [
      { src: "/icons/klip-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/klip-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/klip-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    share_target: { action: "/", method: "GET", enctype: "application/x-www-form-urlencoded", params: { title: "shared-title", text: "shared-text", url: "shared-url" } },
  };
}

import type { MetadataRoute } from "next";
import { APP_NAME, APP_TAGLINE } from "@/lib/env";

/** Makes Rooted installable on phones and desktops (served at /manifest.webmanifest). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: APP_NAME,
    short_name: APP_NAME.length > 12 ? APP_NAME.slice(0, 12) : APP_NAME,
    description: APP_TAGLINE,
    start_url: "/home",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F8F6F0",
    theme_color: "#F8F6F0",
    categories: ["books", "education", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Today", url: "/home" },
      { name: "Bible", url: "/bible" },
      { name: "Prayer", url: "/prayer" },
      { name: "Journal", url: "/journal" },
    ],
  };
}

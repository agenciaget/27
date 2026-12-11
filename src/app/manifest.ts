import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Life OS",
    short_name: "Life OS",
    description: "Planejar, executar e acompanhar a vida em um só lugar.",
    start_url: "/hoje",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f7f7f5",
    theme_color: "#1d6b45",
    lang: "pt-BR",
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/512m", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Registrar água", url: "/saude/alimentacao?agua=1", icons: [{ src: "/icons/192", sizes: "192x192" }] },
      { name: "Treinos", url: "/treinos", icons: [{ src: "/icons/192", sizes: "192x192" }] },
      { name: "Nova despesa", url: "/financas/lancamentos?novo=expense", icons: [{ src: "/icons/192", sizes: "192x192" }] },
    ],
  };
}

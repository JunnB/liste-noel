import type { MetadataRoute } from "next";

// App installable : une fois sur l'écran d'accueil, elle apparaît dans le
// menu « Partager » du téléphone (Android) et reçoit le lien de la page.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sous le sapin",
    short_name: "Sous le sapin",
    description: "Les listes de Noël de la famille, sans doublons ni surprises gâchées.",
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f4eee2",
    theme_color: "#0f2a20",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    share_target: {
      action: "/partager",
      method: "GET",
      params: { title: "title", text: "text", url: "url" },
    },
  };
}

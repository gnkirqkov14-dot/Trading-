import type { MetadataRoute } from "next";

// Сайтът като приложение за телефон (PWA). С този файл браузърът
// предлага „Инсталирай“ / „Добави към началния екран“: появява се
// икона, а сайтът се отваря на цял екран, без адресната лента.
// Долното меню в този режим е в `components/app-rezhim.tsx`.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "imotpoint — имоти без посредници",
    short_name: "imotpoint",
    description:
      "Обяви за имоти директно от собственик, без агенция и без комисиона.",
    lang: "bg",
    start_url: "/?ot=prilozhenie",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F7F9FC",
    theme_color: "#FFFFFF",
    categories: ["business", "lifestyle"],
    icons: [
      { src: "/app/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/app/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/app/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      { name: "Обяви", url: "/listings" },
      { name: "Публикувай обява", url: "/dashboard/listings/new" },
      { name: "Карта", url: "/karta" },
    ],
  };
}

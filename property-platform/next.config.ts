import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Сайтът не ползва камера, микрофон и местоположение, затова ги
          // забраняваме и за вградени чужди скриптове.
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
          },
          // Тясна политика, която не пипа скриптовете (Pixel, карти,
          // „не съм робот“ продължават да работят): никой не може да ни
          // вгради в рамка, да подмени базовия адрес или да пусне плъгин.
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
          },
        ],
      },
    ];
  },
  images: {
    // Снимките се смаляват от Vercel по големината на екрана (планът е Pro).
    // Малко на брой размери и дълъг кеш, за да се преработва всяка снимка
    // възможно най-рядко: сметката е на преработка, не на показване.
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [128, 256, 384],
    minimumCacheTTL: 2678400, // 31 дни; сменена снимка идва с нов адрес
    remotePatterns: [
      {
        // Снимките на обявите. Минават през `next/image`, за да стигат до
        // посетителя нарязани по големината на екрана и във WebP: иначе
        // картичка 300px тегли цял кадър от телефон.
        protocol: "https",
        hostname: "uyjxsjcyzmafvmyffoxx.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        // Корици на видеата в /polezno: безплатни снимки от Unsplash
        // (виж SNIMKI в `lib/polezno.ts`).
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/photo-*",
      },
      {
        // Кадрите на началната сцена (`components/home/story-scroll.tsx`)
        // засега се четат направо от CDN-а на Higgsfield, защото сесията,
        // която ги генерира, няма достъп до него, за да ги свали и сложи
        // в repo-то (изходът натам връща 403 от мрежовата политика).
        //
        // ⚠️ Временно и по изрично решение на собственика. Чужд CDN
        // държи най-важната снимка на сайта: изтече ли акаунтът или се
        // сменят адресите, началната страница остава без фон. Vercel
        // кешира оптимизираните копия на ръба, така че посетителите не
        // удрят Higgsfield на всяко отваряне, но първоизточникът е чужд.
        //
        // Да се замени с файлове в `public/hero/`, щом бъдат качени —
        // виж docs/РЪЧНИ-СТЪПКИ.md, раздел A2. Тогава този блок отпада.
        protocol: "https",
        hostname: "d8j0ntlcm91z4.cloudfront.net",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;

import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { AiAssistant } from "@/components/assistant/ai-assistant";
import { BiskvitkiLenta } from "@/components/biskvitki-lenta";
import { MetaPixel } from "@/components/meta-pixel";
import { Broyach } from "@/components/broyach";
import { Funiya } from "@/components/funiya";
import { AppRezhim } from "@/components/app-rezhim";
import { Pomoshtnik } from "@/components/pomoshtnik";
import { OtzivPokana } from "@/components/otzivi/otziv-pokana";
import "./globals.css";

const POMOSHTNIK_VKLYUCHEN = false;

// Geist няма кирилица — досега целият български текст падаше на
// системния шрифт на браузъра и се разминаваше между Windows и Mac.
//
// ⚠️ Първо опитахме Manrope, но неговата кирилица е с българските
// ръкописни форми (`д` като `g`, `и` като `u`, `т` като `m`). Те са
// исторически коректни, но в дълъг текст на екран са необичайни за
// повечето читатели. Inter изписва обичайните изправени форми.
const inter = Inter({
  variable: "--font-sans-brand",
  subsets: ["latin", "cyrillic"],
});

// Само за едрите заглавия (`font-display` в Tailwind) — серифът дава
// характера, който отличава сайта от стандартните шаблони.
const playfair = Playfair_Display({
  variable: "--font-display-brand",
  subsets: ["latin", "cyrillic"],
  style: ["normal", "italic"],
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://imotpoint.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  // Марката (IMOT POINT) стои в заглавието, за да може човек, чул за
  // сайта, да го намери в Google по име. Описанието носи думите, които
  // хората реално търсят: „обяви“, „имоти“, „без посредник“, „собственик“.
  title: {
    default: "Имоти без посредници — обяви директно от собственик | IMOT POINT",
    template: "%s | IMOT POINT",
  },
  description:
    "Обяви за апартаменти, къщи и парцели директно от собственик и строител — без агенция и без комисиона. Публикуването е безплатно.",
  alternates: { canonical: "/" },
  // Верификация на домейна пред Meta (Business Settings → Brand Safety →
  // Domains). Нужна е, преди да тръгнат реклами — иначе Meta не
  // позволява да се настройват събитията на пиксела за този домейн.
  // Стои в кода, а не като DNS запис, за да се вижда и да не се загуби
  // при смяна на домейн. Излиза като
  // `<meta name="facebook-domain-verification" content="...">`.
  verification: {
    other: {
      "facebook-domain-verification": "h8hgvqzzlhh3l44bzhj578384fer6r",
    },
  },
  // Сайтът като приложение (PWA): манифестът е в app/manifest.ts.
  // На iPhone „Добави към началния екран“ чете тези полета.
  appleWebApp: {
    capable: true,
    title: "imotpoint",
    statusBarStyle: "default",
  },
  openGraph: {
    title: "Имоти без посредници",
    description: "Обяви за имоти директно от собственик — без агенции.",
    type: "website",
    locale: "bg_BG",
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="bg"
      className={`${inter.variable} ${playfair.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <SiteHeader />
        <main className="flex flex-1 flex-col">{children}</main>
        <SiteFooter />
        {/* Плаващият 3D помощник върви с посетителя по всяка страница.
            Ключът за AI-я стои само на сървъра — тук пращаме единствено
            дали изобщо е настроен, за да не показваме поле за въпроси,
            което няма как да отговори. */}
        {/* Скрит временно: ключът за Claude API е невалиден и помощникът
            отговаряше само с грешка. Връща се, като ПОМОЩНИК_ВКЛЮЧЕН стане
            true след смяна на ANTHROPIC_API_KEY във Vercel. */}
        {POMOSHTNIK_VKLYUCHEN && (
          <AiAssistant aiEnabled={Boolean(process.env.ANTHROPIC_API_KEY)} />
        )}
        {/* Vercel Web Analytics — брои реални посетители (кои страници,
            откъде идват), за разлика от Observability таблото, което
            брои технически заявки. Без бисквитки и без лични данни, за
            да не се налага cookie банер по GDPR. Скриптът се зарежда
            само в production; в dev компонентът не прави нищо. */}
        <Analytics />
        {/* Нашият брояч за /admin/statistika: колко са на сайта сега,
            колко стоят и какво гледат. Анонимен, без бисквитки. */}
        <Broyach />
        {/* Пътят към абонамента (кутия → /abonament → Stripe), виж
            lib/funiya.ts. */}
        <Funiya />
        {/* Приложението: долно меню, когато сайтът е инсталиран на
            телефона, и лента „Инсталирай“ в браузъра. */}
        <AppRezhim />
        {/* Помощникът: балонче долу вдясно с готови отговори (безплатни) и
            евтин AI само за влезли, с лимити (app/api/pomoshtnik). */}
        <Pomoshtnik />
        <OtzivPokana />
        {/* Meta (Facebook) Pixel — за рекламите във Facebook/Instagram.
            ⚠️ За разлика от Vercel Analytics отгоре, ТОЙ слага
            бисквитка и праща данни на Meta, затова тръгва чак след
            „Приемам“ в лентата отдолу. Виж CLAUDE.md, раздел „Meta Pixel". Зарежда се само
            ако `NEXT_PUBLIC_FB_PIXEL_ID` е зададен. */}
        <MetaPixel />
        <BiskvitkiLenta />
      </body>
    </html>
  );
}

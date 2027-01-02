/**
 * Помощникът (балончето долу вдясно): готови отговори, БЕЗ изкуствен
 * интелект и без разход на въпрос. Целият текст е тук, на едно място.
 *
 * Всяка тема = кратък отговор + бутони, които водят до страницата или
 * пускат обиколката на екрана (`?tur=1`, виж components/tur.tsx).
 * Когато човек напише въпрос, търсим по думите в `dumi` (и в заглавието,
 * и в отговора) със същото търсене като търсачката в менюто
 * (lib/tarsachka-tarsene.ts).
 *
 * Нова функция на сайта? Добави тема тук (и я сложи в `NACHALNI`, ако
 * трябва да излиза веднага като бутон).
 */

import type { Zapis } from "@/lib/tarsachka-tarsene";
import { SUPPORT_EMAIL } from "@/lib/listing-labels";

export type Deystvie = {
  tekst: string;
  href: string;
  /** Пуска обиколката на екрана (адресът съдържа ?tur=1). */
  tur?: boolean;
  /** Главният бутон (зелен). */
  glaven?: boolean;
};

export type Tema = {
  id: string;
  /** Текстът на бутона в началото. */
  etiket: string;
  /** Думи, с които хората питат за това. */
  dumi: string;
  /** Отговорът. Кратко: 1–3 изречения. Всеки елемент е нов ред. */
  otgovor: string[];
  deystviya: Deystvie[];
  /** Други теми, които да предложим след отговора. */
  oshte?: string[];
  /** На коя страница сме „при тази тема“ (за предложението в началото). */
  strani?: string[];
};

export const TEMI_POMOSHT: Tema[] = [
  {
    id: "publikuvai",
    etiket: "Как да публикувам обява",
    dumi: "публикувам публикуване пусна пускам обява качи качвам продавам продам отдавам отдам нова обява снимки апартамент къща",
    otgovor: [
      "Безплатно е и отнема няколко минути.",
      "Регистрирай се, натисни „Публикувай обява“, напиши къде е имотът, цената и площта и качи снимки от телефона. Обявата излиза веднага.",
    ],
    deystviya: [
      { tekst: "Публикувай обява", href: "/dashboard/listings/new", glaven: true },
      { tekst: "Покажи ми на екрана", href: "/dashboard/listings/new?tur=1", tur: true },
    ],
    oshte: ["snimki", "prodadoh", "kolko-struva"],
    strani: ["/dashboard/listings/new"],
  },
  {
    id: "snimki",
    etiket: "Съвети за снимките",
    dumi: "снимки снимка снимам качество светли телефон видео",
    otgovor: [
      "Качи поне 5 светли снимки: всяка стая, банята, кухнята и изгледа. Снимай денем, с отворени пердета.",
      "Не пиши телефона си в описанието, той се показва отделно само на регистрирани.",
    ],
    deystviya: [{ tekst: "Публикувай обява", href: "/dashboard/listings/new", glaven: true }],
    oshte: ["publikuvai"],
  },
  {
    id: "tarsi",
    etiket: "Как да търся",
    dumi: "търся търсене намеря намирам филтри филтър купя купувам наем наема квартира апартамент къща парцел земя гараж град квартал обяви",
    otgovor: [
      "Отвори „Обяви“ и избери продажба или наем, града и квартала. После стесни по цена, квадратура и брой стаи.",
      "С безплатна регистрация виждаш всички снимки, описанието и телефона на собственика.",
    ],
    deystviya: [
      { tekst: "Към обявите", href: "/listings", glaven: true },
      { tekst: "Покажи ми на екрана", href: "/listings?tur=1", tur: true },
      { tekst: "Продажби", href: "/listings?type=sale" },
      { tekst: "Наеми", href: "/listings?type=rent" },
    ],
    oshte: ["pisha", "tarsya-imot", "karta", "predlozhi-cena"],
    strani: ["/listings", "/imoti"],
  },
  {
    id: "karta",
    etiket: "Карта",
    dumi: "карта картата парцел парцели кадастър идентификатор ток стълб трафопост област нива",
    otgovor: [
      "На картата виждаш обявите по области, градове и квартали. Приближи силно и цъкни парцел, за да видиш номера му от кадастъра и колко далеч е токът.",
      "Картата е за регистрирани потребители (безплатно).",
    ],
    deystviya: [
      { tekst: "Отвори картата", href: "/karta", glaven: true },
      { tekst: "Покажи ми на екрана", href: "/karta?tur=1", tur: true },
    ],
    oshte: ["tarsi", "proverka"],
    strani: ["/karta"],
  },
  {
    id: "pisha",
    etiket: "Как да се свържа със собственика",
    dumi: "пиша свържа свързвам собственика собственик телефон звънна обадя съобщение съобщения контакт",
    otgovor: [
      "Отвори обявата и натисни „Покажи телефона“ или „Пиши на собственика“. Трябва ти безплатна регистрация.",
      "Отговорите идват в „Моят профил“ → „Съобщения“, а за всяко ново получаваш и имейл.",
    ],
    deystviya: [
      { tekst: "Към обявите", href: "/listings", glaven: true },
      { tekst: "Моите съобщения", href: "/dashboard/messages" },
    ],
    oshte: ["predlozhi-cena", "proverka"],
    strani: ["/dashboard/messages"],
  },
  {
    id: "predlozhi-cena",
    etiket: "Предложи цена",
    dumi: "предложи предложение предложа оферта пазаря пазарлък отстъпка по-ниска цена дам",
    otgovor: [
      "Отвори обява, която ти харесва, и натисни „Предложи цена“. Напиши колко би дал.",
      "Собственикът получава предложението ти и отговаря дали приема. Трябва ти само безплатен вход.",
    ],
    deystviya: [{ tekst: "Към обявите", href: "/listings", glaven: true }],
    oshte: ["ceni", "proverka"],
  },
  {
    id: "tarsya-imot",
    etiket: "Търся имот",
    dumi: "търся имот купувач търсене обява за купувач бюджет не намирам",
    otgovor: [
      "Не намираш подходящ имот? Напиши какво търсиш: място, вид имот и колко можеш да дадеш.",
      "Собственици с подходящ имот виждат търсенето ти и ти пишат сами.",
    ],
    deystviya: [
      { tekst: "Напиши какво търсиш", href: "/tarsya-imot", glaven: true },
      { tekst: "Покажи ми на екрана", href: "/tarsya-imot?tur=1", tur: true },
    ],
    oshte: ["tarsi", "karta"],
    strani: ["/tarsya-imot"],
  },
  {
    id: "ceni",
    etiket: "Цени",
    dumi: "цени цена квадратен метър кв квадрат средна пазар пазарна скъпо евтино квартали",
    otgovor: [
      "Виж средната цена на квадратен метър в твоя град и квартал, по истинските обяви в сайта.",
      "Това са цените, които собствениците искат. При сделка крайната цена често е малко по-ниска.",
    ],
    deystviya: [
      { tekst: "Цени в Пловдив", href: "/ceni/plovdiv", glaven: true },
      { tekst: "Цени в София", href: "/ceni/sofia" },
      { tekst: "Покажи ми на екрана", href: "/ceni/plovdiv?tur=1", tur: true },
    ],
    oshte: ["kolko-struva"],
    strani: ["/ceni"],
  },
  {
    id: "kolko-struva",
    etiket: "Колко струва имотът ми",
    dumi: "колко струва оценка оценя оцени стойност имотът ми моят имот продам за колко",
    otgovor: [
      "Кажи къде е имотът ти, колко е голям и какво е строителството. Сравняваме го с подобни обяви наблизо.",
      "Това е ориентир, не официална оценка.",
    ],
    deystviya: [
      { tekst: "Колко струва моят имот?", href: "/ocenka-na-imot", glaven: true },
      { tekst: "Покажи ми на екрана", href: "/ocenka-na-imot?tur=1", tur: true },
    ],
    oshte: ["ceni", "publikuvai"],
    strani: ["/ocenka-na-imot"],
  },
  {
    id: "polezno",
    etiket: "Полезно",
    dumi: "полезно видео видеа съвети ръководство капаро задатък нотариус данък данъци наследство наследници ремонт договор наем калкулатор разходи такси",
    otgovor: [
      "Кратки видеа и ръководства с прости думи: капаро, нотариус, данъци, наем, ремонт, наследство.",
      "Има и калкулатори: колко излиза покупката с таксите и кой колко наследява.",
    ],
    deystviya: [
      { tekst: "Към „Полезно“", href: "/polezno", glaven: true },
      { tekst: "Калкулатор за покупка", href: "/polezno/kalkulator" },
      { tekst: "Калкулатор за наследство", href: "/polezno/kalkulator-nasledstvo" },
    ],
    oshte: ["proverka"],
    strani: ["/polezno"],
  },
  {
    id: "proverka",
    etiket: "Проверка на имот",
    dumi: "проверка проверя тежести ипотека възбрана документи нотариален акт скица измама сигурно юрист адвокат",
    otgovor: [
      "Преди да дадеш капаро: виж кои документи да поискаш, къде сам да провериш за тежести и как да намериш юрист близо до теб.",
      "Преди подпис покажи документите на адвокат или нотариус.",
    ],
    deystviya: [
      { tekst: "Проверка на имот", href: "/proverka-na-imot", glaven: true },
      { tekst: "Покажи ми на екрана", href: "/proverka-na-imot?tur=1", tur: true },
    ],
    oshte: ["polezno"],
    strani: ["/proverka-na-imot"],
  },
  {
    id: "bezplatno",
    etiket: "Безплатно ли е?",
    dumi: "безплатно плащане плащам такса абонамент пари цена комисиона регистрация регистрирам вход влизам парола телефон вижда",
    otgovor: [
      "Да. Публикуването, разглеждането и контактите със собствениците са безплатни. Няма комисиона.",
      "Регистрацията е нужна, за да пазим собствениците от брокери. Затова телефонът и точният адрес се виждат само от регистрирани.",
    ],
    deystviya: [
      { tekst: "Регистрирай се", href: "/register", glaven: true },
      { tekst: "Вход", href: "/login" },
    ],
    oshte: ["brokeri", "tarsi"],
  },
  {
    id: "brokeri",
    etiket: "Има ли брокери?",
    dumi: "брокер брокери агенция агенции посредник посредници докладвай сигнал",
    otgovor: [
      "Сайтът е за собственици и строители, без посредници.",
      "Ако попаднеш на обява от агенция, натисни „Докладвай“ в самата обява и ние ще я проверим.",
    ],
    deystviya: [{ tekst: "Към обявите", href: "/listings", glaven: true }],
    oshte: ["bezplatno"],
  },
  {
    id: "prodadoh",
    etiket: "Продадох имота",
    dumi: "продадох продаден отдаден отдадох махна махни изтрия изтрий сваля свали обявата промени редактирам профил моите обяви",
    otgovor: [
      "Влез в „Моят профил“ и при обявата натисни, че е продадена или отдадена. Тя спира да се показва.",
      "Оттам можеш и да я промениш.",
    ],
    deystviya: [
      { tekst: "Моят профил", href: "/dashboard", glaven: true },
      { tekst: "Покажи ми на екрана", href: "/dashboard?tur=1", tur: true },
    ],
    oshte: ["publikuvai"],
    strani: ["/dashboard"],
  },
  {
    id: "kontakt",
    etiket: "Контакт",
    dumi: "контакт контакти имейл email вас екипа помощ проблем грешка не работи оплакване отзив",
    otgovor: [
      `Пиши ни на ${SUPPORT_EMAIL}. Отговаряме лично.`,
      "Искаш да махнем телефона ти от обява? За това има отделна форма.",
    ],
    deystviya: [
      { tekst: "Пиши ни", href: `mailto:${SUPPORT_EMAIL}`, glaven: true },
      { tekst: "Махнете контакта ми", href: "/mahnete-kontakta-mi" },
      { tekst: "Остави отзив", href: "/otzivi" },
    ],
  },
];

/** Бутоните, които излизат веднага при отваряне. */
export const NACHALNI: string[] = [
  "publikuvai",
  "tarsi",
  "pisha",
  "karta",
  "predlozhi-cena",
  "tarsya-imot",
  "ceni",
  "kolko-struva",
  "polezno",
  "proverka",
  "bezplatno",
  "kontakt",
];

export function nameriTema(id: string): Tema | undefined {
  return TEMI_POMOSHT.find((t) => t.id === id);
}

/** Темата за страницата, на която е човекът (за „Да ти покажа тук?“). */
export function temaZaStranica(pathname: string): Tema | undefined {
  // Най-дългото съвпадение печели (/dashboard/listings/new пред /dashboard).
  let naiDobra: { tema: Tema; dalzhina: number } | undefined;
  for (const tema of TEMI_POMOSHT) {
    for (const s of tema.strani ?? []) {
      if ((pathname === s || pathname.startsWith(s + "/")) && (!naiDobra || s.length > naiDobra.dalzhina)) {
        naiDobra = { tema, dalzhina: s.length };
      }
    }
  }
  return naiDobra?.tema;
}

/** Темите като записи за търсенето (`tarsi`). href = `#<id>`. */
export function temiKatoZapisi(): Zapis[] {
  return TEMI_POMOSHT.map((t) => ({
    vid: "Инструмент",
    zaglavie: t.etiket,
    opisanie: t.otgovor[0],
    href: `#${t.id}`,
    dumi: t.dumi,
    tekst: t.otgovor.join(" "),
  }));
}

/**
 * Колко точки трябват за готов отговор, когато има и AI. Под това (напр.
 * една дума, намерена само в `dumi`) по-добре отговаря AI. Без AI всеки
 * запис, в който са всички думи, е готов отговор.
 */
export const PRAG_GOTOV_S_AI = 7.5;

export const POZDRAV = "Здравей! Аз съм помощникът на imotpoint. С какво да помогна?";
export const NE_RAZBRAH =
  "Не намерих готов отговор на това. Избери тема отдолу или ни пиши на имейла, отговаряме лично.";

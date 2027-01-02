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

import type { Kartinka } from "@/lib/pomoshtnik-tarsene";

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
  /** Картинка „къде да натиснеш“ (components/pomoshtnik-ekrani.tsx). */
  kartinka?: Kartinka;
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
    oshte: ["cena-obyava", "opisanie", "snimki", "kolko-struva"],
    strani: ["/dashboard/listings/new"],
    kartinka: "publikuvai",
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
    kartinka: "snimki",
  },
  {
    id: "cena-obyava",
    etiket: "Къде пиша цената",
    dumi: "цена цената къде пиша сложа слагам напиша евро цена обява промени цената",
    otgovor: [
      "Във формата за обява, под адреса, има поле „Цена (€)“. Пиши само числото, в евро.",
      "Не знаеш колко да поискаш? Виж средните цени в квартала или сметни оценка.",
    ],
    deystviya: [
      { tekst: "Нова обява", href: "/dashboard/listings/new", glaven: true },
      { tekst: "Колко струва", href: "/ocenka-na-imot" },
    ],
    oshte: ["kolko-struva", "ceni", "opisanie"],
    kartinka: "cena",
  },
  {
    id: "opisanie",
    etiket: "Как да напиша описание",
    dumi: "описание описанието напиша пиша текст заглавие какво да пиша",
    otgovor: [
      "Полето „Описание“ е в долната част на формата. Напиши: етаж, изложение, в какво състояние е, какво има наблизо (училище, магазини, спирка) и кога може да се огледа.",
      "Не пиши телефона в описанието, той се показва отделно. Ако ти е трудно, натисни „Помогни ми с въпроси“ над формата и описанието се пише само.",
    ],
    deystviya: [{ tekst: "Нова обява", href: "/dashboard/listings/new", glaven: true }],
    oshte: ["snimki", "cena-obyava"],
    kartinka: "opisanie",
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
    kartinka: "filtri",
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
    kartinka: "predlozhi-cena",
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
    dumi: "полезно видео видеа съвети ръководство капаро задатък данък данъци ремонт договор наем наематели",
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
    dumi: "безплатно плащане плащам такса абонамент пари комисиона защо регистрация телефон вижда",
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
    dumi: "продадох продаден отдаден отдадох махна махни изтрия изтрий сваля свали спра обявата моите обяви",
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
    id: "vhod",
    etiket: "Регистрация и вход",
    dumi: "регистрация регистрирам вход влизам влизане парола забравена забравих профил акаунт google гугъл имейл",
    otgovor: [
      "Регистрацията е безплатна: с имейл и парола или с Google. Отнема минута.",
      "Забрави паролата си? Натисни „Забравена парола“ и ще ти пратим линк на имейла.",
    ],
    deystviya: [
      { tekst: "Регистрирай се", href: "/register", glaven: true },
      { tekst: "Вход", href: "/login" },
      { tekst: "Забравена парола", href: "/zabravena-parola" },
    ],
    oshte: ["bezplatno", "publikuvai"],
    strani: ["/login", "/register"],
    kartinka: "vhod",
  },
  {
    id: "promeni",
    etiket: "Промени обявата си",
    dumi: "промени промяна редактирам редактиране коригирам цена снимки описание смени обявата",
    otgovor: [
      "Влез в „Моят профил“, намери обявата и натисни „Редактирай“. Там сменяш цената, описанието и снимките.",
      "Промяната се вижда веднага.",
    ],
    deystviya: [{ tekst: "Моят профил", href: "/dashboard", glaven: true }],
    oshte: ["snimki", "aktualna", "prodadoh"],
  },
  {
    id: "aktualna",
    etiket: "Обявата ми изтече",
    dumi: "изтече изтекла неактуална актуална потвърди потвърждавам напомняне архив архивирана червена лента изчезна",
    otgovor: [
      "На няколко седмици сайтът пита дали имотът още се продава. Ако видиш червена лента в профила, натисни я и потвърди с едно натискане.",
      "Изтекла или архивирана обява пускаш пак от „Моят профил“ с бутона „Активирай“.",
    ],
    deystviya: [{ tekst: "Моят профил", href: "/dashboard", glaven: true }],
    oshte: ["promeni", "prodadoh"],
  },
  {
    id: "moi-predlozheniya",
    etiket: "Получени предложения",
    dumi: "получих получени предложения оферти приема приемам отказвам отговоря купувач предложил",
    otgovor: [
      "Предложенията за цена от купувачи са в „Моят профил“ → „Предложения“. Там натискаш „Приемам“ или „Отказвам“.",
      "За всяко ново предложение получаваш и имейл.",
    ],
    deystviya: [{ tekst: "Предложенията ми", href: "/dashboard/predlozheniya", glaven: true }],
    oshte: ["pisha", "predlozhi-cena"],
    strani: ["/dashboard/predlozheniya"],
  },
  {
    id: "kalkulator",
    etiket: "Колко излиза покупката",
    dumi: "разходи такси нотариус нотариална такса вписване местен данък покупка калкулатор сметка излиза струва сделката",
    otgovor: [
      "Калкулаторът смята местния данък, нотариуса и вписването за твоята цена и град.",
      "Така знаеш колко пари ти трябват освен цената на имота.",
    ],
    deystviya: [{ tekst: "Калкулатор за покупка", href: "/polezno/kalkulator", glaven: true }],
    oshte: ["proverka", "polezno"],
    strani: ["/polezno/kalkulator"],
  },
  {
    id: "nasledstvo",
    etiket: "Наследство: кой колко взима",
    dumi: "наследство наследник наследници наследя наследих дял дялове починал съпруг деца братя сестри родители",
    otgovor: [
      "Калкулаторът показва каква част от имота се пада на съпруга, децата, родителите и братята.",
      "За самата сделка с наследен имот виж и темите в „Полезно“, а за конкретния случай питай нотариус.",
    ],
    deystviya: [
      { tekst: "Калкулатор за наследство", href: "/polezno/kalkulator-nasledstvo", glaven: true },
      { tekst: "Полезно", href: "/polezno" },
    ],
    oshte: ["polezno", "proverka"],
  },
  {
    id: "novo-stroitelstvo",
    etiket: "Ново строителство",
    dumi: "ново строителство нова сграда строител строители инвеститор инвеститори акт 14 акт 15 акт 16 зелено",
    otgovor: [
      "Обявите на строители и инвеститори са събрани на едно място. Филтрирай по град и етап на строежа.",
      "Преди капаро провери разрешението за строеж и договора, виж „Проверка на имот“.",
    ],
    deystviya: [
      { tekst: "Ново строителство", href: "/listings?builder=1", glaven: true },
      { tekst: "Проверка на имот", href: "/proverka-na-imot" },
    ],
    oshte: ["proverka", "ceni"],
  },
  {
    id: "prilozhenie",
    etiket: "Приложение за телефона",
    dumi: "приложение приложението сваля изтегля апликация app телефон айфон iphone андроид android инсталирам инсталирай начален екран икона",
    otgovor: [
      "Можеш да сложиш сайта като приложение на телефона.",
      "На iPhone: отвори сайта в Safari, натисни „Сподели“ и после „Добави към началния екран“. На Android: меню ⋮ и „Инсталирай приложението“.",
    ],
    deystviya: [{ tekst: "Как работи сайтът", href: "/kak-raboti", glaven: true }],
    oshte: ["publikuvai", "tarsi"],
  },
  {
    id: "otziv",
    etiket: "Остави отзив",
    dumi: "отзив отзиви мнение оценка звезди препоръка доволен недоволен предложение идея подобрение",
    otgovor: [
      "Ще се радваме на мнението ти, с няколко думи и звезди. Така подобряваме сайта.",
    ],
    deystviya: [{ tekst: "Остави отзив", href: "/otzivi", glaven: true }],
    oshte: ["kontakt"],
    strani: ["/otzivi"],
  },
  {
    id: "kontakt",
    etiket: "Контакт",
    dumi: "контакт контакти имейл email вас екипа помощ проблем грешка не работи оплакване",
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
  "kalkulator",
  "bezplatno",
  "vhod",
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

export const POZDRAV = "Здравей! Аз съм консултантът на imotpoint. С какво да помогна?";
export const NE_RAZBRAH =
  "Не намерих готов отговор на това. Избери тема отдолу или ни пиши на имейла, отговаряме лично.";

/** Адресите, към които AI може да сложи бутон (само страници на сайта). */
export function pozvoleniAdresi(): string[] {
  const vsichki = new Set<string>();
  for (const t of TEMI_POMOSHT) {
    for (const d of t.deystviya) if (d.href.startsWith("/") && !d.tur) vsichki.add(d.href);
  }
  return [...vsichki];
}

/**
 * Бутоните от AI отговора: редове `[[Текст|/адрес]]`. Пускаме само
 * адреси, чийто път (без `?`) е сред позволените, и най-много 3.
 */
export function izvadiButoni(tekst: string, pozvoleni: string[]): { tekst: string; butoni: Deystvie[] } {
  const patishta = new Set(pozvoleni.map((a) => a.split("?")[0]));
  const butoni: Deystvie[] = [];
  const chist = tekst.replace(/\[\[([^|\]\n]{1,40})\|([^\]\s]{1,120})\]\]/g, (_, ime: string, adres: string) => {
    if (butoni.length < 3 && adres.startsWith("/") && patishta.has(adres.split("?")[0]) && !butoni.some((b) => b.href === adres)) {
      butoni.push({ tekst: ime.trim(), href: adres, glaven: butoni.length === 0 });
    }
    return "";
  });
  return { tekst: chist.replace(/[ \t]+\n/g, "\n").replace(/\n{2,}/g, "\n").trim(), butoni };
}

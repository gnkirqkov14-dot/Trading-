// Плоски HTTP заявки към Resend вместо да добавяме техния SDK като
// зависимост — API-то е тривиално (един POST). Без RESEND_API_KEY
// функцията тихо не прави нищо (напомнянето остава само в сайта, виж
// components/my-listings.tsx) — това позволява cron job-а да работи
// безпроблемно преди собственикът на проекта да си направи Resend акаунт.

import { SUPPORT_EMAIL } from "@/lib/listing-labels";

export type ListingReminderRow = {
  listing_id: string;
  owner_email: string | null;
  owner_name: string | null;
  listing_title: string;
  stage: number;
};

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://imotpoint.com";

const FROM_EMAIL =
  process.env.RESEND_FROM_EMAIL ?? "Имоти без посредници <onboarding@resend.dev>";

// Заглавия и имена ги пишат хората. В писмо влизат само като текст,
// за да не може някой да вкара свой линк или бутон от наше име.
function escapeHtml(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

function subjectFor(row: ListingReminderRow) {
  if (row.stage === 1) return `Все още ли е активна обявата "${row.listing_title}"?`;
  if (row.stage === 2) return `Последно напомняне за обявата "${row.listing_title}"`;
  return `Обявата "${row.listing_title}" беше архивирана`;
}

function bodyFor(row: ListingReminderRow) {
  const dashboardUrl = `${SITE_URL}/dashboard`;
  const greeting = row.owner_name
    ? `Здравей, ${escapeHtml(row.owner_name)}`
    : "Здравей";
  const zaglavie = escapeHtml(row.listing_title);

  if (row.stage === 1) {
    return `<p>${greeting},</p>
<p>Обявата "<strong>${zaglavie}</strong>" не е потвърждавана от 3 седмици. Ако не я потвърдиш до 7 дни, ще се скрие от сайта. Ако вече си продал/дал под наем имота, свали обявата от <a href="${dashboardUrl}">твоя профил</a>. Ако е все още активна, просто натисни „Обявата е още активна“ оттам.</p>`;
  }
  if (row.stage === 2) {
    return `<p>${greeting},</p>
<p>Все още не си потвърдил/а обявата "<strong>${zaglavie}</strong>" — вече е отбелязана като неактуална в резултатите от търсене. Ако не потвърдиш до 14 дни, тя ще бъде архивирана автоматично. Провери от <a href="${dashboardUrl}">твоя профил</a>.</p>`;
  }
  return `<p>${greeting},</p>
<p>Обявата "<strong>${zaglavie}</strong>" беше архивирана автоматично, защото не беше потвърдена повече от 6 седмици. Тя вече не се вижда публично. Можеш да я активираш отново по всяко време от <a href="${dashboardUrl}">твоя профил</a>.</p>`;
}

export async function sendListingReminderEmail(row: ListingReminderRow) {
  if (!process.env.RESEND_API_KEY || !row.owner_email) return;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: FROM_EMAIL,
      to: row.owner_email,
      subject: subjectFor(row),
      html: bodyFor(row),
    }),
  });

  if (!res.ok) {
    throw new Error(`Resend error ${res.status}: ${await res.text()}`);
  }
}

export type NewSignupRow = {
  profile_id: string;
  profile_name: string | null;
  profile_email: string | null;
  profile_phone: string | null;
  registered_at: string;
};

/**
 * Адресът, на който собственикът следи регистрациите. Държи се в
 * настройките, а не в кода, защото repo-то е публично и това е личен
 * имейл — в кода би станал храна за спам ботове.
 */
const ADMIN_EMAIL = process.env.ADMIN_NOTIFY_EMAIL ?? "imotpoint@gmail.com";

export async function sendNewSignupEmail(row: NewSignupRow) {
  if (!process.env.RESEND_API_KEY) return;
  // Спряно: при ~100 регистрации на ден тези писма изяждат безплатната
  // квота на Resend (100/ден) и не остава за писмата до самите хора.
  // Новите регистрации се виждат в /admin/users. Пуска се обратно с
  // PISMA_NOVA_REGISTRACIYA=1 във Vercel.
  if (process.env.PISMA_NOVA_REGISTRACIYA !== "1") return;

  const name = row.profile_name?.trim() || "(без име)";
  const when = new Date(row.registered_at).toLocaleString("bg-BG", {
    timeZone: "Europe/Sofia",
  });

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: FROM_EMAIL,
      to: ADMIN_EMAIL,
      subject: `Нова регистрация: ${name}`,
      html: `<p>Нов потребител в imotpoint.com.</p>
<table cellpadding="4">
<tr><td><strong>Име</strong></td><td>${escapeHtml(name)}</td></tr>
<tr><td><strong>Имейл</strong></td><td>${escapeHtml(row.profile_email ?? "(няма)")}</td></tr>
<tr><td><strong>Телефон</strong></td><td>${escapeHtml(row.profile_phone ?? "(няма)")}</td></tr>
<tr><td><strong>Регистриран</strong></td><td>${when}</td></tr>
</table>
<p><a href="${SITE_URL}/admin/users">Виж всички регистрации</a></p>`,
    }),
  });

  if (!res.ok) {
    throw new Error(`Resend error ${res.status}: ${await res.text()}`);
  }
}

export type BotReport = {
  zayavki: number;
  iztochnici: number;
  programi: { agent: string; broi: number }[];
  stranici: { pat: string; broi: number }[];
};

// Сутрешният отчет за спрените копирачи (app/api/cron/bot-report).
// Праща се само когато е имало поне един опит.
export async function sendBotReportEmail(report: BotReport) {
  if (!process.env.RESEND_API_KEY) return;

  const programi = report.programi
    .map((p) => `<tr><td>${escapeHtml(p.agent)}</td><td align="right">${p.broi}</td></tr>`)
    .join("");
  const stranici = report.stranici
    .map((s) => `<tr><td>${escapeHtml(s.pat)}</td><td align="right">${s.broi}</td></tr>`)
    .join("");

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: FROM_EMAIL,
      to: ADMIN_EMAIL,
      subject: `Спрени копирачи: ${report.zayavki} опита за последните 24 часа`,
      html: `<p>През последните 24 часа сайтът е спрял <strong>${report.zayavki}</strong> опита за копиране от <strong>${report.iztochnici}</strong> различни източника. Нищо не е изтеглено — всички са получили „Достъпът е отказан“.</p>
<p><strong>Програми</strong></p>
<table cellpadding="4" border="1" style="border-collapse:collapse">${programi}</table>
<p><strong>Кои страници са опитали</strong></p>
<table cellpadding="4" border="1" style="border-collapse:collapse">${stranici}</table>`,
    }),
  });

  if (!res.ok) {
    throw new Error(`Resend error ${res.status}: ${await res.text()}`);
  }
}

// Същият адрес като другите писма, но с името на сайта пред него.
const OT_IMOT_POINT = FROM_EMAIL.replace(/^.*</, "IMOT POINT <");

export type PismoZaDostap = { email: string; name: string | null };

/**
 * „Профилът ти е активен“ за хората, чийто имейл потвърдихме на ръка,
 * защото писмото за потвърждение не е стигнало до тях. Всички отиват с
 * една заявка (Resend приема до 100 наведнъж), за да не опрем в лимита
 * от 2 заявки в секунда.
 */
export async function sendPismaZaDostap(hora: PismoZaDostap[]) {
  if (!process.env.RESEND_API_KEY) {
    throw new Error("Липсва RESEND_API_KEY.");
  }
  if (!hora.length) return;

  const res = await fetch("https://api.resend.com/emails/batch", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(
      hora.map((h) => {
        const ime = h.name?.trim();
        return {
          from: OT_IMOT_POINT,
          to: h.email,
          subject: "Профилът ти в IMOT POINT е активен",
          html: `<p>${ime ? `Здравей, ${escapeHtml(ime)}` : "Здравей"},</p>
<p>Регистрацията ти в imotpoint.com е потвърдена. Писмото за потвърждение се е забавило по наша вина, затова активирахме профила ти вместо теб.</p>
<p>Можеш да влезеш с имейла и паролата, които избра при регистрацията:</p>
<p><a href="${SITE_URL}/login">Вход в IMOT POINT</a></p>
<p>Ако не помниш паролата, натисни „Забравена парола?“ на страницата за вход и ще ти пратим линк за нова.</p>
<p>Извиняваме се за неудобството.<br>Екипът на IMOT POINT</p>`,
        };
      }),
    ),
  });

  if (!res.ok) {
    throw new Error(`Resend error ${res.status}: ${await res.text()}`);
  }
}

/**
 * Съобщение от админа до един потребител (виж `adminPishiNaPotrebitel`).
 * Отговорът на писмото отива в пощата на сайта, не в празното.
 */
export async function sendSaobshtenieOtAdmina(p: {
  email: string;
  name: string | null;
  content: string;
}) {
  if (!process.env.RESEND_API_KEY) {
    throw new Error("Липсва RESEND_API_KEY.");
  }
  const ime = p.name?.trim();
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: OT_IMOT_POINT,
      to: p.email,
      reply_to: SUPPORT_EMAIL,
      subject: "Съобщение от IMOT POINT",
      html: `<p>${ime ? `Здравей, ${escapeHtml(ime)}` : "Здравей"},</p>
<p>${escapeHtml(p.content).replace(/\n/g, "<br>")}</p>
<p>Съобщението стои и в профила ти: <a href="${SITE_URL}/dashboard">Моят профил</a>. Ако искаш да отговориш, просто отговори на това писмо.</p>
<p>Екипът на IMOT POINT</p>`,
    }),
  });
  if (!res.ok) {
    throw new Error(`Resend error ${res.status}: ${await res.text()}`);
  }
}

export type MolbaMahniKontakt = {
  ime: string;
  telefon: string;
  email: string;
  obyava: string;
  belezhka: string;
};

/** „Махнете контакта ми“: писмо до админа. Без RESEND_API_KEY не праща нищо. */
export async function sendMahniKontaktEmail(m: MolbaMahniKontakt) {
  if (!process.env.RESEND_API_KEY) return false;
  const red = (k: string, v: string) =>
    `<tr><td><strong>${k}</strong></td><td>${escapeHtml(v || "—")}</td></tr>`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: FROM_EMAIL,
      to: ADMIN_EMAIL,
      ...(m.email ? { reply_to: m.email } : {}),
      subject: `Молба: махнете контакта ми (${m.telefon})`,
      html: `<p>Собственик иска контактът му да не се показва в imotpoint.com. Срок: 3 работни дни.</p>
<table cellpadding="4">
${red("Име", m.ime)}
${red("Телефон", m.telefon)}
${red("Имейл", m.email)}
${red("Обява", m.obyava)}
${red("Бележка", m.belezhka)}
</table>
<p>Молбата е записана и в базата, таблица mahni_kontakt_molbi.</p>`,
    }),
  });
  if (!res.ok) {
    console.error("mahni kontakt email", res.status, await res.text());
    return false;
  }
  return true;
}

/**
 * Някой писа по търсене „Търся имот“ за първи път (собственик предлага
 * имот на купувача или купувачът отговаря). Самото съобщение не влиза в
 * писмото — човекът го чете в сайта, където е и разговорът.
 */
export async function sendNovoPoTarsene(p: {
  email: string;
  name: string | null;
  zaglavie: string;
  link: string;
  otKupuvacha: boolean;
}) {
  if (!process.env.RESEND_API_KEY) return;
  const ime = p.name?.trim();
  const tekst = p.otKupuvacha
    ? "Купувачът ти отговори по търсенето"
    : "Собственик ти предлага имот по търсенето ти";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: OT_IMOT_POINT,
      to: p.email,
      reply_to: SUPPORT_EMAIL,
      subject: p.otKupuvacha
        ? "Купувачът ти отговори в IMOT POINT"
        : "Някой ти предлага имот в IMOT POINT",
      html: `<p>${ime ? `Здравей, ${escapeHtml(ime)}` : "Здравей"},</p>
<p>${tekst} „<strong>${escapeHtml(p.zaglavie)}</strong>“.</p>
<p><a href="${SITE_URL}${p.link}">Прочети съобщението и отговори</a></p>
<p>Екипът на IMOT POINT</p>`,
    }),
  });
  if (!res.ok) {
    throw new Error(`Resend error ${res.status}: ${await res.text()}`);
  }
}

const evro = (n: number) => `${n.toLocaleString("bg-BG")} €`;

/**
 * „Предложи цена“: писмо до собственика на обявата. По внесените обяви
 * (водят се на админа) писмото отива при админа с име и телефон на
 * купувача, за да предаде офертата на истинския собственик.
 */
export async function sendNovoPredlozhenie(p: {
  doEmail: string | null;
  doIme: string | null;
  naAdmin: boolean;
  zaglavie: string;
  listingId: string;
  cena: number;
  iskanaCena: number | null;
  zabelezhka: string | null;
  kupuvachIme: string | null;
  kupuvachTelefon: string | null;
}) {
  if (!process.env.RESEND_API_KEY) return;
  const to = p.naAdmin ? ADMIN_EMAIL : p.doEmail;
  if (!to) return;
  const ime = p.doIme?.trim();
  const sravnenie =
    p.iskanaCena && p.iskanaCena > 0
      ? ` (обявата е за ${evro(p.iskanaCena)})`
      : "";
  const belezhka = p.zabelezhka
    ? `<p>Бележка от купувача: „${escapeHtml(p.zabelezhka)}“</p>`
    : "";
  const zaAdmina = p.naAdmin
    ? `<p>Обявата е внесена. Купувач: <strong>${escapeHtml(p.kupuvachIme || "—")}</strong>, тел. <strong>${escapeHtml(p.kupuvachTelefon || "—")}</strong>. Предай предложението на собственика или му изпрати <a href="${SITE_URL}/admin/pokana?listing=${p.listingId}">покана да поеме обявата</a>.</p>`
    : "";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: OT_IMOT_POINT,
      to,
      reply_to: SUPPORT_EMAIL,
      subject: `Ново предложение: ${evro(p.cena)} за „${p.zaglavie.slice(0, 60)}“`,
      html: `<p>${!p.naAdmin && ime ? `Здравей, ${escapeHtml(ime)}` : "Здравей"},</p>
<p>Купувач предлага <strong>${evro(p.cena)}</strong>${sravnenie} за обявата „<a href="${SITE_URL}/listings/${p.listingId}">${escapeHtml(p.zaglavie)}</a>“.</p>
${belezhka}${zaAdmina}
<p><a href="${SITE_URL}/dashboard/predlozheniya">Виж предложението и отговори</a></p>
<p>Екипът на IMOT POINT</p>`,
    }),
  });
  if (!res.ok) {
    throw new Error(`Resend error ${res.status}: ${await res.text()}`);
  }
}

/**
 * Известие до админа за всяко ново предложение за цена: кой на кого, за
 * коя обява и колко. По внесените обяви писмото и без това отива до
 * админа (`sendNovoPredlozhenie`), затова там това не се праща.
 * Спира се с PISMA_ADMIN_PREDLOZHENIE=0 във Vercel.
 */
export async function sendAdminNovoPredlozhenie(p: {
  zaglavie: string;
  listingId: string;
  cena: number;
  iskanaCena: number | null;
  zabelezhka: string | null;
  kupuvachIme: string | null;
  kupuvachTelefon: string | null;
  sobstvenikIme: string | null;
  sobstvenikTelefon: string | null;
}) {
  if (!process.env.RESEND_API_KEY) return;
  if (process.env.PISMA_ADMIN_PREDLOZHENIE === "0") return;
  const iskana =
    p.iskanaCena && p.iskanaCena > 0 ? evro(p.iskanaCena) : "(без цена)";
  const red = (ime: string, stoynost: string) =>
    `<tr><td><strong>${ime}</strong></td><td>${stoynost}</td></tr>`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: OT_IMOT_POINT,
      to: ADMIN_EMAIL,
      subject: `Предложение: ${p.kupuvachIme?.trim() || "купувач"} → ${p.sobstvenikIme?.trim() || "собственик"}, ${evro(p.cena)}`,
      html: `<p>Ново предложение за цена в imotpoint.com.</p>
<table cellpadding="4">
${red("Купувач", `${escapeHtml(p.kupuvachIme || "—")}, тел. ${escapeHtml(p.kupuvachTelefon || "—")}`)}
${red("Собственик", `${escapeHtml(p.sobstvenikIme || "—")}, тел. ${escapeHtml(p.sobstvenikTelefon || "—")}`)}
${red("Обява", `<a href="${SITE_URL}/listings/${p.listingId}">${escapeHtml(p.zaglavie)}</a>`)}
${red("Предлага", evro(p.cena))}
${red("Иска", iskana)}
${p.zabelezhka ? red("Бележка", escapeHtml(p.zabelezhka)) : ""}
</table>
<p><a href="${SITE_URL}/admin/novosti">Всички известия и ползването на новите функции</a></p>`,
    }),
  });
  if (!res.ok) {
    throw new Error(`Resend error ${res.status}: ${await res.text()}`);
  }
}

/** Писмо до купувача, когато собственикът приеме или откаже. */
export async function sendOtgovorNaPredlozhenie(p: {
  email: string;
  name: string | null;
  prieto: boolean;
  zaglavie: string;
  listingId: string;
  cena: number;
}) {
  if (!process.env.RESEND_API_KEY) return;
  const ime = p.name?.trim();
  const link = `${SITE_URL}/listings/${p.listingId}`;
  const tekst = p.prieto
    ? `Собственикът <strong>прие</strong> предложението ти от ${evro(p.cena)} за „${escapeHtml(p.zaglavie)}“. Свържи се с него от <a href="${link}">обявата</a>, за да се уговорите.`
    : `Собственикът не прие предложението ти от ${evro(p.cena)} за „${escapeHtml(p.zaglavie)}“. Можеш да предложиш друга цена от <a href="${link}">обявата</a>.`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: OT_IMOT_POINT,
      to: p.email,
      reply_to: SUPPORT_EMAIL,
      subject: p.prieto
        ? "Предложението ти е прието в IMOT POINT"
        : "Отговор на предложението ти в IMOT POINT",
      html: `<p>${ime ? `Здравей, ${escapeHtml(ime)}` : "Здравей"},</p>
<p>${tekst}</p>
<p>Екипът на IMOT POINT</p>`,
    }),
  });
  if (!res.ok) {
    throw new Error(`Resend error ${res.status}: ${await res.text()}`);
  }
}

/**
 * Лична покана до собственика на внесена обява да я поеме. Праща я само
 * админът от /admin/pokana, с еднократен линк към /poemi/<token>.
 */
export type PokanaDanni = {
  obyavi: { id: string; title: string }[];
  link: string;
  predlozhenie: number | null;
};

export function pokanaTema(p: PokanaDanni) {
  return p.predlozhenie
    ? `Предложение ${evro(p.predlozhenie)} за вашия имот в IMOT POINT`
    : "Интерес към вашия имот в IMOT POINT";
}

export function pokanaHtml(p: PokanaDanni) {
  const spisak = p.obyavi
    .map(
      (o) =>
        `<li><a href="${SITE_URL}/listings/${o.id}">${escapeHtml(o.title)}</a></li>`,
    )
    .join("");
  const mnogo = p.obyavi.length > 1;
  const interes = p.predlozhenie
    ? `<p>Вече има интерес: купувач е изпратил <strong>предложение за цена ${evro(p.predlozhenie)}</strong>.</p>`
    : `<p>Вече има интерес към ${mnogo ? "имотите ви" : "имота ви"}.</p>`;
  return `<p>Здравейте,</p>
<p>IMOT POINT (imotpoint.com) е платформа за имоти без брокери и посредници. Целта ни е да свързваме директно собственици и инвеститори с купувачи, без комисионни. Публикуването при нас е напълно безплатно.</p>
<p>${mnogo ? "Ваши обяви са публикувани" : "Ваша обява е публикувана"} при нас:</p>
<ul>${spisak}</ul>
${interes}
<p>Ако желаете да видите предложенията, да отговаряте на купувачите и да следите запитванията и гледанията, регистрирайте се напълно безплатно от този личен линк. ${mnogo ? "Обявите стават ваши" : "Обявата става ваша"} с един клик:</p>
<p><a href="${p.link}" style="display:inline-block;background:#0f766e;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">Поемете ${mnogo ? "обявите си" : "обявата си"}</a></p>
<p style="color:#64748b;font-size:13px">Линкът е само за вас, работи веднъж и е валиден 14 дни.</p>
<p>Ако не желаете ${mnogo ? "обявите да бъдат" : "обявата да бъде"} при нас, просто отговорете на този имейл и ще ${mnogo ? "ги" : "я"} премахнем.</p>
<p>Поздрави,<br>Екипът на IMOT POINT<br>imotpoint.com</p>`;
}

export async function sendPokanaPoemane(to: string, p: PokanaDanni) {
  if (!process.env.RESEND_API_KEY) {
    throw new Error("Няма настроен Resend: писмото не е изпратено.");
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: OT_IMOT_POINT,
      to,
      reply_to: SUPPORT_EMAIL,
      subject: pokanaTema(p),
      html: pokanaHtml(p),
    }),
  });
  if (!res.ok) {
    throw new Error(`Resend error ${res.status}: ${await res.text()}`);
  }
}

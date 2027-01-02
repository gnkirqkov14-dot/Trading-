"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  PROPERTY_TYPE_LABELS,
  cenaNaKvm,
  formatPrice,
} from "@/lib/listing-labels";
import type { ListingDealType, PropertyType } from "@/lib/types/database";
import "./tikimot.css";

/**
 * „ТикИмот“ — лентата като в TikTok (ПРОТОТИП).
 *
 * - Вертикален scroll-snap: всеки имот е цял екран, нагоре идва следващият.
 * - Вътре хоризонтален scroll-snap: снимките на имота се сменят настрани;
 *   докосване вляво/вдясно също сменя снимката (като в историите).
 * - След всеки 4 имота идва кратък обучителен клип (пуска се без звук,
 *   когато се покаже; докосване пуска звука).
 * - Сърце, бележка и „видяно“ се пазят само на това устройство
 *   (localStorage) — в прототипа няма запис в базата.
 */

export type KartaImot = {
  id: string;
  sdelka: ListingDealType;
  vid: PropertyType;
  cena: number | null;
  kvm: number | null;
  stai: number | null;
  etazh: number | null;
  godina: number | null;
  obzaveden: boolean | null;
  etap: string | null;
  zaglavie: string;
  grad: string | null;
  kvartal: string | null;
  snimki: string[];
  video: string | null;
};

type Urok = {
  id: string;
  zaglavie: string;
  podzaglavie: string;
  src: string;
  poster?: string;
  href: string;
  buton: string;
  shirok?: boolean;
};

const CDN = "https://d2ol7oe51mr4n9.cloudfront.net/user_38r1DGY7jt6737224oBVvCPWGp0";

// Нашите клипове между имотите. Кратките вертикални са най-подходящи;
// дългите 16:9 от /polezno се показват с черни ленти (като в TikTok).
const UROCI: Urok[] = [
  {
    id: "snimai",
    zaglavie: "Как да снимаш имота си",
    podzaglavie: "4 трика с телефона, за да отварят обявата ти",
    src: "/tikimot/kak-da-snimash.mp4",
    poster: "/tikimot/kak-da-snimash.jpg",
    href: "/dashboard/listings/new",
    buton: "Публикувай обява",
  },
  {
    id: "dokumenti",
    zaglavie: "Как да провериш документите",
    podzaglavie: "Сам, стъпка по стъпка, и кога ти трябва адвокат",
    src: `${CDN}/4da8a32d-6d25-47e3-98e5-df718df133b3.mp4`,
    href: "/polezno/proverka-na-dokumenti",
    buton: "Цялото ръководство",
    shirok: true,
  },
  {
    id: "ogled",
    zaglavie: "Отиваш на оглед?",
    podzaglavie: "Провери тези 3 неща, дори да не разбираш от ремонти",
    src: `${CDN}/d173b00a-ea84-4861-ab88-34d2cf4016c4.mp4`,
    href: "/polezno/ogled-na-imot",
    buton: "Чеклист за огледа",
  },
  {
    id: "kaparo",
    zaglavie: "Капарото",
    podzaglavie: "Кога го губиш и кога ти връщат двойно",
    src: `${CDN}/b1f49e6c-fbe2-4af3-91d5-a94fbeb7cbca.mp4`,
    href: "/polezno/kaparo",
    buton: "Прочети повече",
  },
];

const UROK_SLED = 4; // клип след всеки 4 имота

type Filtar = "vsichki" | "sale" | "rent";

type Element =
  | { vid: "imot"; imot: KartaImot }
  | { vid: "urok"; urok: Urok };

function chetiLS<T>(k: string, def: T): T {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : def;
  } catch {
    return def;
  }
}
function pishiLS(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
}

const LS_SARCA = "ip_tikimot_sarca";
const LS_BELEZHKI = "ip_tikimot_belezhki";
const LS_PODSKAZKA = "ip_tikimot_podskazka";

export function TikImotLenta({ imoti }: { imoti: KartaImot[] }) {
  const [filtar, setFiltar] = useState<Filtar>("vsichki");
  const [sarca, setSarca] = useState<string[]>([]);
  const [belezhki, setBelezhki] = useState<Record<string, string>>({});
  const [belezhkaZa, setBelezhkaZa] = useState<KartaImot | null>(null);
  const [ogledZa, setOgledZa] = useState<KartaImot | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [podskazka, setPodskazka] = useState(false);
  const lenta = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Четем запазеното едва в браузъра (на сървъра няма localStorage).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSarca(chetiLS<string[]>(LS_SARCA, []));
    setBelezhki(chetiLS<Record<string, string>>(LS_BELEZHKI, {}));
    setPodskazka(!chetiLS<boolean>(LS_PODSKAZKA, false));
    // Лентата е на цял екран: страницата отдолу да не се превърта.
    document.documentElement.classList.add("tk-otvorena");
    return () => document.documentElement.classList.remove("tk-otvorena");
  }, []);

  const elementi = useMemo<Element[]>(() => {
    const izbrani = imoti.filter((i) => filtar === "vsichki" || i.sdelka === filtar);
    const out: Element[] = [];
    let u = 0;
    izbrani.forEach((imot, n) => {
      out.push({ vid: "imot", imot });
      if ((n + 1) % UROK_SLED === 0 && n < izbrani.length - 1) {
        out.push({ vid: "urok", urok: UROCI[u % UROCI.length] });
        u++;
      }
    });
    return out;
  }, [imoti, filtar]);

  useEffect(() => {
    lenta.current?.scrollTo({ top: 0 });
  }, [filtar]);

  function pokazhi(t: string) {
    setToast(t);
    window.setTimeout(() => setToast(null), 1800);
  }

  function sarce(id: string) {
    setSarca((s) => {
      const novo = s.includes(id) ? s.filter((x) => x !== id) : [...s, id];
      pishiLS(LS_SARCA, novo);
      if (!s.includes(id)) pokazhi("Добавен в любими");
      return novo;
    });
  }

  async function spodeli(imot: KartaImot) {
    const url = `${window.location.origin}/listings/${imot.id}`;
    const tekst = `${imot.zaglavie} · ${formatPrice(imot.cena)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: tekst, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      pokazhi("Линкът е копиран");
    } catch {
      /* отказано споделяне — нищо */
    }
  }

  function zapaziBelezhka(id: string, tekst: string) {
    setBelezhki((b) => {
      const novo = { ...b };
      if (tekst.trim()) novo[id] = tekst.trim();
      else delete novo[id];
      pishiLS(LS_BELEZHKI, novo);
      return novo;
    });
    setBelezhkaZa(null);
    pokazhi(tekst.trim() ? "Бележката е запазена" : "Бележката е изтрита");
  }

  function skriyPodskazka() {
    setPodskazka(false);
    pishiLS(LS_PODSKAZKA, true);
  }

  return (
    <div className="tk">
      <header className="tk-gore">
        <Link href="/" className="tk-nazad" aria-label="Обратно към сайта">
          ‹
        </Link>
        <nav className="tk-filtri" aria-label="Вид обяви">
          {(
            [
              ["vsichki", "За теб"],
              ["sale", "Продажби"],
              ["rent", "Наеми"],
            ] as [Filtar, string][]
          ).map(([k, t]) => (
            <button
              key={k}
              type="button"
              className={filtar === k ? "tk-filtar tk-aktiven" : "tk-filtar"}
              onClick={() => setFiltar(k)}
            >
              {t}
            </button>
          ))}
        </nav>
        <span className="tk-proto">Прототип</span>
      </header>

      <div className="tk-lenta" ref={lenta}>
        {elementi.map((e, n) =>
          e.vid === "imot" ? (
            <ImotEkran
              key={e.imot.id}
              imot={e.imot}
              parvi={n === 0}
              haresan={sarca.includes(e.imot.id)}
              imaBelezhka={Boolean(belezhki[e.imot.id])}
              onSarce={() => sarce(e.imot.id)}
              onSpodeli={() => spodeli(e.imot)}
              onBelezhka={() => setBelezhkaZa(e.imot)}
              onOgled={() => setOgledZa(e.imot)}
            />
          ) : (
            <UrokEkran key={`${e.urok.id}-${n}`} urok={e.urok} />
          ),
        )}
        <section className="tk-ekran tk-krai">
          <p className="tk-krai-zagl">Видя всички нови имоти</p>
          <p>Ела пак утре или разгледай всички обяви.</p>
          <Link href="/listings" className="tk-cta">
            Всички обяви
          </Link>
        </section>
      </div>

      {podskazka && (
        <button type="button" className="tk-podskazka" onClick={skriyPodskazka}>
          <span className="tk-ruka tk-ruka-gore" aria-hidden="true">☝</span>
          <strong>Плъзни нагоре</strong> за следващия имот
          <span className="tk-ruka tk-ruka-strana" aria-hidden="true">☝</span>
          <strong>Плъзни настрани</strong> за още снимки
          <span className="tk-podskazka-ok">Разбрах</span>
        </button>
      )}

      {belezhkaZa && (
        <BelezhkaList
          imot={belezhkaZa}
          tekst={belezhki[belezhkaZa.id] ?? ""}
          onZapazi={(t) => zapaziBelezhka(belezhkaZa.id, t)}
          onZatvori={() => setBelezhkaZa(null)}
        />
      )}

      {ogledZa && (
        <OgledList
          imot={ogledZa}
          onZatvori={() => setOgledZa(null)}
          onIzbran={(t) => {
            setOgledZa(null);
            pokazhi(`Заявка за оглед: ${t}`);
          }}
        />
      )}

      {toast && <div className="tk-toast">{toast}</div>}
    </div>
  );
}

function fakti(i: KartaImot) {
  const f: string[] = [];
  if (i.stai && i.vid === "apartment") f.push(i.stai === 1 ? "Едностаен" : `${i.stai}-стаен`);
  else f.push(PROPERTY_TYPE_LABELS[i.vid]);
  if (i.kvm) f.push(`${Math.round(i.kvm).toLocaleString("bg-BG")} кв.м`);
  if (i.etazh !== null && i.vid !== "plot") f.push(i.etazh === 0 ? "Партер" : `${i.etazh} етаж`);
  if (i.etap) f.push(i.etap);
  else if (i.godina) f.push(`Строен ${i.godina}`);
  if (i.obzaveden) f.push("Обзаведен");
  return f;
}

function ImotEkran({
  imot,
  parvi,
  haresan,
  imaBelezhka,
  onSarce,
  onSpodeli,
  onBelezhka,
  onOgled,
}: {
  imot: KartaImot;
  parvi: boolean;
  haresan: boolean;
  imaBelezhka: boolean;
  onSarce: () => void;
  onSpodeli: () => void;
  onBelezhka: () => void;
  onOgled: () => void;
}) {
  const slaydove = useMemo(
    () => [
      ...(imot.video ? [{ tip: "video" as const, src: imot.video }] : []),
      ...imot.snimki.map((src) => ({ tip: "snimka" as const, src })),
    ],
    [imot],
  );
  const [index, setIndex] = useState(0);
  const [blizo, setBlizo] = useState(parvi);
  const rama = useRef<HTMLElement>(null);
  const red = useRef<HTMLDivElement>(null);
  const posledenTap = useRef(0);
  const [sarceAnim, setSarceAnim] = useState(false);

  // Снимките се теглят чак когато имотът наближи екрана.
  useEffect(() => {
    const el = rama.current;
    if (!el || blizo) return;
    const io = new IntersectionObserver(
      (z) => {
        if (z.some((x) => x.isIntersecting)) {
          setBlizo(true);
          io.disconnect();
        }
      },
      { rootMargin: "150% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [blizo]);

  function naSkrol() {
    const el = red.current;
    if (!el) return;
    setIndex(Math.round(el.scrollLeft / el.clientWidth));
  }

  function kam(i: number) {
    const el = red.current;
    if (!el) return;
    const n = Math.max(0, Math.min(slaydove.length - 1, i));
    el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
  }

  function tap(e: React.MouseEvent<HTMLDivElement>) {
    const sega = Date.now();
    // Двойно докосване = сърце, като в TikTok.
    if (sega - posledenTap.current < 300) {
      posledenTap.current = 0;
      if (!haresan) onSarce();
      setSarceAnim(true);
      window.setTimeout(() => setSarceAnim(false), 700);
      return;
    }
    posledenTap.current = sega;
    const x = e.clientX / window.innerWidth;
    window.setTimeout(() => {
      if (posledenTap.current !== sega) return;
      if (x < 0.3) kam(index - 1);
      else if (x > 0.7) kam(index + 1);
    }, 260);
  }

  const mesto = [imot.kvartal, imot.grad].filter(Boolean).join(", ");
  const naKvm = imot.sdelka === "sale" ? cenaNaKvm(imot.cena, imot.kvm) : null;

  return (
    <section className="tk-ekran" ref={rama}>
      <div className="tk-snimki" ref={red} onScroll={naSkrol} onClick={tap}>
        {slaydove.map((s, n) => (
          <div className="tk-slayd" key={s.src}>
            {!blizo ? null : s.tip === "video" ? (
              <video src={s.src} muted playsInline loop autoPlay className="tk-media" />
            ) : (
              <>
                <Image
                  src={s.src}
                  alt=""
                  fill
                  sizes="100vw"
                  className="tk-fon"
                  aria-hidden="true"
                  priority={parvi && n === 0}
                />
                <Image
                  src={s.src}
                  alt={`${imot.zaglavie}, снимка ${n + 1}`}
                  fill
                  sizes="100vw"
                  className="tk-media"
                  priority={parvi && n === 0}
                  loading={parvi && n === 0 ? undefined : n < 2 ? "eager" : "lazy"}
                />
              </>
            )}
          </div>
        ))}
      </div>

      {sarceAnim && <div className="tk-golyamo-sarce" aria-hidden="true">♥</div>}

      <div className="tk-chertichki" aria-hidden="true">
        {slaydove.map((s, n) => (
          <span key={s.src} className={n === index ? "tk-aktiven" : ""} />
        ))}
      </div>
      <span className="tk-broi">
        {index + 1}/{slaydove.length}
      </span>

      <aside className="tk-strana">
        <button type="button" onClick={onSarce} aria-pressed={haresan} className="tk-ikona">
          <span className={haresan ? "tk-i tk-sarce-da" : "tk-i"}>{haresan ? "♥" : "♡"}</span>
          <small>Любими</small>
        </button>
        <button type="button" onClick={onSpodeli} className="tk-ikona">
          <span className="tk-i">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" />
              <path d="M16 6l-4-4-4 4" />
              <path d="M12 2v13" />
            </svg>
          </span>
          <small>Сподели</small>
        </button>
        <button type="button" onClick={onBelezhka} className="tk-ikona">
          <span className={imaBelezhka ? "tk-i tk-belezhka-da" : "tk-i"}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z" />
            </svg>
          </span>
          <small>{imaBelezhka ? "Бележка ✓" : "Бележка"}</small>
        </button>
      </aside>

      <div className="tk-dolu">
        <span className={imot.sdelka === "rent" ? "tk-etiket tk-naem" : "tk-etiket"}>
          {imot.sdelka === "rent" ? "Под наем" : "Продажба"} · от собственик
        </span>
        <p className="tk-cena">
          {formatPrice(imot.cena)}
          {imot.sdelka === "rent" && imot.cena ? <small> /месец</small> : null}
          {naKvm ? <small className="tk-kvm"> · {naKvm}</small> : null}
        </p>
        {mesto && <p className="tk-mesto">{mesto}</p>}
        <ul className="tk-fakti">
          {fakti(imot).map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <p className="tk-zaglavie">{imot.zaglavie}</p>
        <div className="tk-butoni">
          <Link href={`/listings/${imot.id}`} className="tk-cta">
            Виж обявата
          </Link>
          <button type="button" className="tk-cta tk-cta-2" onClick={onOgled}>
            Запиши оглед
          </button>
        </div>
      </div>
    </section>
  );
}

function UrokEkran({ urok }: { urok: Urok }) {
  const rama = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [zvuk, setZvuk] = useState(false);
  const [blizo, setBlizo] = useState(false);

  // Пуска се само когато клипът е на екрана, спира, щом се плъзне нататък.
  useEffect(() => {
    const el = rama.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (z) => {
        const v = video.current;
        for (const x of z) {
          if (x.isIntersecting) setBlizo(true);
          if (!v) continue;
          if (x.intersectionRatio > 0.6) v.play().catch(() => {});
          else v.pause();
        }
      },
      { threshold: [0, 0.6], rootMargin: "100% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  function prevkluchi() {
    const v = video.current;
    if (!v) return;
    v.muted = !v.muted;
    setZvuk(!v.muted);
    if (v.paused) v.play().catch(() => {});
  }

  return (
    <section className="tk-ekran tk-urok" ref={rama}>
      <video
        ref={video}
        src={blizo ? urok.src : undefined}
        poster={urok.poster}
        muted
        playsInline
        loop
        preload="none"
        className={urok.shirok ? "tk-media tk-shirok" : "tk-media tk-pokriva"}
        onClick={prevkluchi}
      />
      <button type="button" className="tk-zvuk" onClick={prevkluchi}>
        {zvuk ? "🔊 Със звук" : "🔇 Докосни за звук"}
      </button>
      <div className="tk-dolu">
        <span className="tk-etiket tk-polezno">Полезно от imotpoint</span>
        <p className="tk-cena tk-urok-zagl">{urok.zaglavie}</p>
        <p className="tk-mesto">{urok.podzaglavie}</p>
        <div className="tk-butoni">
          <Link href={urok.href} className="tk-cta">
            {urok.buton}
          </Link>
        </div>
      </div>
    </section>
  );
}

function BelezhkaList({
  imot,
  tekst,
  onZapazi,
  onZatvori,
}: {
  imot: KartaImot;
  tekst: string;
  onZapazi: (t: string) => void;
  onZatvori: () => void;
}) {
  const [t, setT] = useState(tekst);
  return (
    <div className="tk-fon-list" onClick={onZatvori}>
      <div className="tk-list" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Лична бележка">
        <p className="tk-list-zagl">Лична бележка</p>
        <p className="tk-list-pod">
          {imot.zaglavie} · {formatPrice(imot.cena)}. Вижда я само ти.
        </p>
        <textarea
          id={`belezhka-${imot.id}`}
          value={t}
          onChange={(e) => setT(e.target.value)}
          placeholder="Напр. да питам за парното, харесва ми терасата…"
          rows={4}
          autoFocus
        />
        <div className="tk-butoni">
          <button type="button" className="tk-cta" onClick={() => onZapazi(t)}>
            Запази
          </button>
          <button type="button" className="tk-cta tk-cta-svetal" onClick={onZatvori}>
            Откажи
          </button>
        </div>
      </div>
    </div>
  );
}

function OgledList({
  imot,
  onZatvori,
  onIzbran,
}: {
  imot: KartaImot;
  onZatvori: () => void;
  onIzbran: (t: string) => void;
}) {
  const dni = useMemo(() => {
    const out: string[] = [];
    const d = new Date();
    for (let i = 1; i <= 4; i++) {
      const x = new Date(d);
      x.setDate(d.getDate() + i);
      out.push(x.toLocaleDateString("bg-BG", { weekday: "short", day: "numeric", month: "short" }));
    }
    return out;
  }, []);
  const [den, setDen] = useState(dni[0]);
  const chasove = ["10:00", "12:30", "17:00", "18:30"];
  return (
    <div className="tk-fon-list" onClick={onZatvori}>
      <div className="tk-list" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Запиши оглед">
        <p className="tk-list-zagl">Запиши оглед</p>
        <p className="tk-list-pod">
          {[imot.kvartal, imot.grad].filter(Boolean).join(", ")} · {formatPrice(imot.cena)}
        </p>
        <div className="tk-hapcheta">
          {dni.map((d) => (
            <button key={d} type="button" className={d === den ? "tk-hapche tk-aktiven" : "tk-hapche"} onClick={() => setDen(d)}>
              {d}
            </button>
          ))}
        </div>
        <div className="tk-hapcheta">
          {chasove.map((c) => (
            <button key={c} type="button" className="tk-hapche" onClick={() => onIzbran(`${den}, ${c}`)}>
              {c}
            </button>
          ))}
        </div>
        <p className="tk-list-belezhka">
          В прототипа заявката не се праща. В истинската версия собственикът получава известие и потвърждава часа.
        </p>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import {
  chast,
  drobTekst,
  procentTekst,
  smetniNasledstvo,
  type BratSestra,
  type Dete,
} from "@/lib/nasledstvo-smetki";
import { evro } from "@/lib/razhodi-pokupka";

const MAX_DECA = 10;
const MAX_BRATYA = 10;

function DaNe({
  value,
  onChange,
  da = "Да",
  ne = "Не",
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  da?: string;
  ne?: string;
}) {
  const btn = (aktiven: boolean) =>
    `flex-1 rounded-xl border px-4 py-2.5 font-semibold transition ${
      aktiven
        ? "border-brand-600 bg-brand-600 text-white"
        : "border-slate-300 bg-white text-slate-700 hover:border-brand-400"
    }`;
  return (
    <div className="mt-2 flex gap-2">
      <button type="button" className={btn(value)} onClick={() => onChange(true)}>
        {da}
      </button>
      <button type="button" className={btn(!value)} onClick={() => onChange(false)}>
        {ne}
      </button>
    </div>
  );
}

function Broyach({
  value,
  onChange,
  max,
  ime,
}: {
  value: number;
  onChange: (v: number) => void;
  max: number;
  ime: string;
}) {
  const btn =
    "h-11 w-11 rounded-xl border border-slate-300 bg-white text-xl font-bold text-slate-700 hover:border-brand-400 disabled:opacity-40";
  return (
    <div className="mt-2 flex items-center gap-3">
      <button
        type="button"
        className={btn}
        aria-label={`По-малко ${ime}`}
        disabled={value <= 0}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <span className="w-8 text-center text-2xl font-bold text-slate-900" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className={btn}
        aria-label={`Повече ${ime}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}

function Vapros({ zaglavie, children, belezhka }: { zaglavie: string; children: React.ReactNode; belezhka?: string }) {
  return (
    <div className="border-b border-slate-100 pb-5 last:border-0 last:pb-0">
      <p className="font-semibold text-slate-800">{zaglavie}</p>
      {children}
      {belezhka && <p className="mt-2 text-sm text-slate-500">{belezhka}</p>}
    </div>
  );
}

function preorazmeri<T>(spisak: T[], broi: number, nov: () => T): T[] {
  if (broi <= spisak.length) return spisak.slice(0, broi);
  return [...spisak, ...Array.from({ length: broi - spisak.length }, nov)];
}

export function KalkulatorNasledstvo() {
  const [saprug, setSaprug] = useState(true);
  const [brakNad10, setBrakNad10] = useState(true);
  const [sio, setSio] = useState(true);
  const [deca, setDeca] = useState<Dete[]>([
    { jivo: true, vnuci: 0 },
    { jivo: true, vnuci: 0 },
  ]);
  const [roditeli, setRoditeli] = useState(0);
  const [babiDyadovci, setBabiDyadovci] = useState(0);
  const [bratya, setBratya] = useState<BratSestra[]>([]);
  const [stoinost, setStoinost] = useState("");

  const r = smetniNasledstvo({ saprug, brakNad10, sio, deca, roditeli, babiDyadovci, bratya });
  const imaNizhodyashti = deca.some((d) => d.jivo || d.vnuci > 0);
  const pitaiRoditeli = !imaNizhodyashti;
  const pitaiBratya = !imaNizhodyashti && roditeli === 0;
  const pitaiBrak10 = saprug && !imaNizhodyashti;
  const cena = Number(stoinost.replace(/\s/g, "").replace(",", "."));
  const imaCena = Number.isFinite(cena) && cena > 0;

  const pole =
    "mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-lg text-slate-900 focus:border-brand-500 focus:outline-none";
  const malakBtn = (aktiven: boolean) =>
    `rounded-lg border px-3 py-1.5 text-sm font-semibold ${
      aktiven ? "border-brand-600 bg-brand-50 text-brand-800" : "border-slate-300 bg-white text-slate-600"
    }`;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <Vapros
          zaglavie="Починалият беше ли женен / омъжена?"
          belezhka="Разведеният съпруг и партньорът без брак не наследяват."
        >
          <DaNe value={saprug} onChange={setSaprug} />
        </Vapros>

        {saprug && (
          <Vapros
            zaglavie="Имотът купен ли е по време на брака?"
            belezhka="Ако е купен по време на брака, половината вече е на преживелия съпруг и само другата половина се наследява. Ако е наследен, получен като подарък или купен преди брака, отговори „Не“."
          >
            <DaNe value={sio} onChange={setSio} />
          </Vapros>
        )}

        <Vapros
          zaglavie="Колко деца имаше? (и осиновени)"
          belezhka="Броят се всички деца, и от друг брак или извън брак."
        >
          <Broyach
            value={deca.length}
            max={MAX_DECA}
            ime="деца"
            onChange={(n) => setDeca(preorazmeri(deca, n, () => ({ jivo: true, vnuci: 0 })))}
          />
          {deca.length > 0 && (
            <ul className="mt-3 space-y-3">
              {deca.map((d, i) => (
                <li key={i} className="rounded-xl bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mr-1 font-medium text-slate-700">Дете {i + 1}:</span>
                    <button
                      type="button"
                      className={malakBtn(d.jivo)}
                      onClick={() => setDeca(deca.map((x, j) => (j === i ? { ...x, jivo: true } : x)))}
                    >
                      живо
                    </button>
                    <button
                      type="button"
                      className={malakBtn(!d.jivo)}
                      onClick={() => setDeca(deca.map((x, j) => (j === i ? { ...x, jivo: false } : x)))}
                    >
                      почина преди него
                    </button>
                  </div>
                  {!d.jivo && (
                    <div className="mt-2 text-sm text-slate-600">
                      Колко живи деца остави (внуци)?
                      <Broyach
                        value={d.vnuci}
                        max={MAX_DECA}
                        ime="внуци"
                        onChange={(n) => setDeca(deca.map((x, j) => (j === i ? { ...x, vnuci: n } : x)))}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Vapros>

        {pitaiBrak10 && (
          <Vapros
            zaglavie="Бракът продължи ли повече от 10 години?"
            belezhka="Без деца законът дава на съпруга по-голяма част при брак над 10 години."
          >
            <DaNe value={brakNad10} onChange={setBrakNad10} />
          </Vapros>
        )}

        {pitaiRoditeli ? (
          <Vapros zaglavie="Колко от родителите му са живи?">
            <Broyach value={roditeli} max={2} ime="родители" onChange={setRoditeli} />
          </Vapros>
        ) : (
          <p className="text-sm text-slate-500">
            Понеже има деца (или внуци), родителите, братята и сестрите не наследяват.
          </p>
        )}

        {pitaiRoditeli && !pitaiBratya && (
          <p className="text-sm text-slate-500">
            Понеже има жив родител, братята, сестрите, бабите и дядовците не наследяват.
          </p>
        )}

        {pitaiBratya && (
          <>
            <Vapros
              zaglavie="Колко братя и сестри имаше?"
              belezhka="„По един родител“ е брат или сестра само по баща или само по майка. Те получават половината от частта на другите."
            >
              <Broyach
                value={bratya.length}
                max={MAX_BRATYA}
                ime="братя и сестри"
                onChange={(n) =>
                  setBratya(preorazmeri(bratya, n, () => ({ palnoroden: true, jiv: true, deca: 0 })))
                }
              />
              {bratya.length > 0 && (
                <ul className="mt-3 space-y-3">
                  {bratya.map((b, i) => {
                    const smeni = (p: Partial<BratSestra>) =>
                      setBratya(bratya.map((x, j) => (j === i ? { ...x, ...p } : x)));
                    return (
                      <li key={i} className="space-y-2 rounded-xl bg-slate-50 p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="mr-1 font-medium text-slate-700">Брат/сестра {i + 1}:</span>
                          <button type="button" className={malakBtn(b.palnoroden)} onClick={() => smeni({ palnoroden: true })}>
                            от двамата родители
                          </button>
                          <button type="button" className={malakBtn(!b.palnoroden)} onClick={() => smeni({ palnoroden: false })}>
                            по един родител
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button type="button" className={malakBtn(b.jiv)} onClick={() => smeni({ jiv: true })}>
                            жив/а
                          </button>
                          <button type="button" className={malakBtn(!b.jiv)} onClick={() => smeni({ jiv: false })}>
                            почина преди него
                          </button>
                        </div>
                        {!b.jiv && (
                          <div className="text-sm text-slate-600">
                            Колко живи деца остави?
                            <Broyach value={b.deca} max={MAX_DECA} ime="деца" onChange={(n) => smeni({ deca: n })} />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Vapros>
            <Vapros zaglavie="Колко баби и дядовци са живи?">
              <Broyach value={babiDyadovci} max={4} ime="баби и дядовци" onChange={setBabiDyadovci} />
            </Vapros>
          </>
        )}

        <Vapros zaglavie="Колко струва имотът? (€, по желание)">
          <input
            inputMode="decimal"
            className={pole}
            placeholder="Напр. 120000"
            value={stoinost}
            onChange={(e) => setStoinost(e.target.value)}
          />
        </Vapros>
      </div>

      <div className="h-fit rounded-2xl bg-brand-900 p-6 text-white shadow-lg lg:sticky lg:top-24">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand-200">
          Кой каква част от имота получава
        </p>

        {r.drugiRodnini ? (
          <p className="mt-4 text-lg">
            Няма наследници от изброените. Тогава наследяват по-далечни роднини
            (братовчеди, чичовци, лели и др. до 6-та степен), а ако няма и
            такива, имотът отива при държавата. За такъв случай питай адвокат.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {r.nasledniciList.map((n) => (
              <li key={n.ime} className="border-b border-white/15 pb-3">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="font-semibold">{n.ime}</span>
                  <span className="whitespace-nowrap text-2xl font-bold">
                    {drobTekst(n.otImota) === "целия" ? "целия имот" : drobTekst(n.otImota)}
                  </span>
                </div>
                <div className="mt-0.5 flex justify-between gap-4 text-sm text-brand-200">
                  <span>{n.osnovanie}</span>
                  <span>
                    {procentTekst(n.otImota)}
                    {imaCena && ` · ${evro(Math.round(cena * chast(n.otImota)))}`}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}

        {r.sioPolovina && (
          <p className="mt-4 rounded-xl bg-white/10 p-3 text-sm">
            Съпругът/ата получава половината от имота като своя (купен е по
            време на брака) и още своя дял от другата половина като наследник.
            Затова частта му е по-голяма.
          </p>
        )}
        {r.redakSluchai && (
          <p className="mt-4 rounded-xl bg-amber-400/20 p-3 text-sm text-amber-100">
            Съпруг, братя/сестри и баби/дядовци заедно е рядък случай и
            законът не казва точно как се дели остатъкът. Сметнали сме го като
            при братя и баби без съпруг (2 към 1). Потвърди с адвокат.
          </p>
        )}

        <div className="mt-6 rounded-xl bg-white p-4 text-sm text-slate-700">
          <p className="font-semibold text-slate-900">Това не е правен съвет</p>
          <p className="mt-1">
            Сметката е ориентировъчна, по Закона за наследството, когато няма
            завещание. Не важи, ако има завещание или дарение, ако някой се е
            отказал от наследството, ако човекът е починал преди 1993 г. или
            ако между съпрузите има брачен договор. Точните дялове показва
            удостоверението за наследници от общината. Преди сделка се посъветвай
            с адвокат или нотариус.
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Наследяване по закон (без завещание): кой каква част получава.
 * Единственото място в кода с правилата. Калкулаторът в
 * /polezno/kalkulator-nasledstvo само вика `smetniNasledstvo`.
 *
 * Проверено на 31.12.2026 по Закона за наследството (ЗН) в сила след
 * изм. ДВ бр. 60/1992 (последно изм. на тези членове ДВ бр. 47/2009):
 * - чл. 5: децата наследяват по равно; осиновените са като деца.
 * - чл. 10: на починало преди наследодателя дете наследяват неговите
 *   деца (заместване, по колена); на брат/сестра – неговите деца.
 * - чл. 6: без низходящи – родителите по равно (или живият от тях).
 * - чл. 7: без низходящи и родители – най-близките възходящи по равно.
 * - чл. 8: без низходящи и родители – братята и сестрите по равно
 *   (ал. 1); с възходящи от 2-ра степен нагоре – братята/сестрите 2/3,
 *   възходящите 1/3 (ал. 2); по един родител – половината от частта на
 *   пълнородния (ал. 3); иначе роднини до 6-та степен (ал. 4).
 * - чл. 9: съпругът – колкото всяко дете (ал. 1); с възходящи ИЛИ
 *   братя/сестри – 1/2 при брак до 10 г., иначе 2/3; с възходящи И
 *   братя/сестри – 1/3, съответно 1/2 (ал. 2); сам – всичко (ал. 3).
 *   Остатъкът между възходящи и братя/сестри се дели 1:2 като в чл. 8,
 *   ал. 2 (преобладаващо тълкуване; рядък случай).
 * - Семеен кодекс чл. 21: имот, купен по време на брака, е общ (СИО) –
 *   половината вече е на преживелия съпруг и само другата половина се
 *   наследява.
 * Източници: e-justice.europa.eu (наследяване, България), ЗН чл. 9 по
 * 290caselaw.com, econ.bg (текст на ЗН).
 */

export type Drob = { n: number; d: number };

function nod(a: number, b: number): number {
  return b === 0 ? Math.abs(a) : nod(b, a % b);
}
export function drob(n: number, d = 1): Drob {
  const g = nod(n, d) || 1;
  return { n: n / g, d: d / g };
}
const pati = (a: Drob, b: Drob) => drob(a.n * b.n, a.d * b.d);
const plyus = (a: Drob, b: Drob) => drob(a.n * b.d + b.n * a.d, a.d * b.d);
const minus = (a: Drob, b: Drob) => drob(a.n * b.d - b.n * a.d, a.d * b.d);
export const chast = (a: Drob) => a.n / a.d;

export type Dete = { jivo: boolean; vnuci: number };
export type BratSestra = { palnoroden: boolean; jiv: boolean; deca: number };

export type NasledstvoVhod = {
  saprug: boolean;
  /** Бракът е сключен преди повече от 10 години към смъртта. */
  brakNad10: boolean;
  /** Имотът е купен по време на брака (общ на съпрузите). */
  sio: boolean;
  deca: Dete[];
  /** Колко родители са живи: 0, 1 или 2. */
  roditeli: number;
  /** Колко баби и дядовци са живи: 0–4. */
  babiDyadovci: number;
  bratya: BratSestra[];
};

export type Naslednik = {
  ime: string;
  /** Част от наследството. */
  otNasledstvoto: Drob;
  /** Част от целия имот (със СИО половината на съпруга вече е негова). */
  otImota: Drob;
  osnovanie: string;
};

export type NasledstvoRezultat = {
  nasledniciList: Naslednik[];
  /** Няма никой от изброените: наследяват по-далечни роднини или държавата. */
  drugiRodnini: boolean;
  /** Половината, която съпругът притежава по СИО (не е наследство). */
  sioPolovina: boolean;
  /** Случаят съпруг + баби/дядовци + братя/сестри: да се потвърди. */
  redakSluchai: boolean;
};

const EDNO = drob(1);

export function smetniNasledstvo(v: NasledstvoVhod): NasledstvoRezultat {
  const out: { ime: string; d: Drob; osnovanie: string; saprug?: boolean }[] = [];
  let redakSluchai = false;

  const kloneDeca = v.deca
    .map((d, i) => ({ ...d, nomer: i + 1 }))
    .filter((d) => d.jivo || d.vnuci > 0);

  if (kloneDeca.length > 0) {
    // Първи ред: деца (и внуци на мястото на починало дете) + съпруг.
    const chasti = kloneDeca.length + (v.saprug ? 1 : 0);
    const edinDyal = drob(1, chasti);
    if (v.saprug) {
      out.push({ ime: "Съпруг/а", d: edinDyal, osnovanie: "ЗН, чл. 9, ал. 1", saprug: true });
    }
    for (const d of kloneDeca) {
      if (d.jivo) {
        out.push({ ime: `Дете ${d.nomer}`, d: edinDyal, osnovanie: "ЗН, чл. 5" });
      } else {
        for (let k = 1; k <= d.vnuci; k++) {
          out.push({
            ime: `Внук/внучка ${k} (от дете ${d.nomer})`,
            d: pati(edinDyal, drob(1, d.vnuci)),
            osnovanie: "ЗН, чл. 5 и чл. 10",
          });
        }
      }
    }
  } else if (v.roditeli > 0) {
    // Втори ред: родители. Братята и сестрите не наследяват.
    let ostatak = EDNO;
    if (v.saprug) {
      const s = v.brakNad10 ? drob(2, 3) : drob(1, 2);
      out.push({ ime: "Съпруг/а", d: s, osnovanie: "ЗН, чл. 9, ал. 2", saprug: true });
      ostatak = minus(EDNO, s);
    }
    for (let k = 1; k <= v.roditeli; k++) {
      out.push({
        ime: v.roditeli === 1 ? "Родител" : `Родител ${k}`,
        d: pati(ostatak, drob(1, v.roditeli)),
        osnovanie: "ЗН, чл. 6",
      });
    }
  } else {
    // Трети ред: братя и сестри (и техните деца), баби и дядовци.
    const kloneBratya = v.bratya
      .map((b, i) => ({ ...b, nomer: i + 1 }))
      .filter((b) => b.jiv || b.deca > 0);
    const imaBratya = kloneBratya.length > 0;
    const imaBabi = v.babiDyadovci > 0;

    let ostatak = EDNO;
    if (v.saprug) {
      let s: Drob;
      if (imaBratya && imaBabi) {
        s = v.brakNad10 ? drob(1, 2) : drob(1, 3);
        redakSluchai = true;
      } else if (imaBratya || imaBabi) {
        s = v.brakNad10 ? drob(2, 3) : drob(1, 2);
      } else {
        s = EDNO;
      }
      out.push({
        ime: "Съпруг/а",
        d: s,
        osnovanie: s.n === s.d ? "ЗН, чл. 9, ал. 3" : "ЗН, чл. 9, ал. 2",
        saprug: true,
      });
      ostatak = minus(EDNO, s);
    }

    const zaBratya = imaBratya && imaBabi ? pati(ostatak, drob(2, 3)) : imaBratya ? ostatak : drob(0);
    const zaBabi = imaBratya && imaBabi ? pati(ostatak, drob(1, 3)) : imaBabi ? ostatak : drob(0);

    if (imaBratya) {
      // Пълнороден = 2 части, по един родител = 1 част (чл. 8, ал. 3).
      const sborChasti = kloneBratya.reduce((s, b) => s + (b.palnoroden ? 2 : 1), 0);
      for (const b of kloneBratya) {
        const klon = pati(zaBratya, drob(b.palnoroden ? 2 : 1, sborChasti));
        const vid = b.palnoroden ? "" : " (по един родител)";
        const osn = imaBabi ? "ЗН, чл. 8, ал. 2" : "ЗН, чл. 8, ал. 1";
        const osnovanie = b.palnoroden ? osn : `${osn} и ал. 3`;
        if (b.jiv) {
          out.push({ ime: `Брат/сестра ${b.nomer}${vid}`, d: klon, osnovanie });
        } else {
          for (let k = 1; k <= b.deca; k++) {
            out.push({
              ime: `Дете ${k} на брат/сестра ${b.nomer}${vid}`,
              d: pati(klon, drob(1, b.deca)),
              osnovanie: `${osnovanie}, чл. 10`,
            });
          }
        }
      }
    }
    if (imaBabi) {
      for (let k = 1; k <= v.babiDyadovci; k++) {
        out.push({
          ime: v.babiDyadovci === 1 ? "Баба/дядо" : `Баба/дядо ${k}`,
          d: pati(zaBabi, drob(1, v.babiDyadovci)),
          osnovanie: imaBratya ? "ЗН, чл. 8, ал. 2" : "ЗН, чл. 7",
        });
      }
    }
  }

  const sioPolovina = v.saprug && v.sio;
  const nasledniciList: Naslednik[] = out.map((o) => ({
    ime: o.ime,
    otNasledstvoto: o.d,
    otImota: sioPolovina
      ? o.saprug
        ? plyus(drob(1, 2), pati(drob(1, 2), o.d))
        : pati(drob(1, 2), o.d)
      : o.d,
    osnovanie: o.osnovanie,
  }));
  // Ако съпругът е единственият наследник, СИО не променя нищо.
  return {
    nasledniciList,
    drugiRodnini: out.length === 0,
    sioPolovina: sioPolovina && nasledniciList.length > 1,
    redakSluchai,
  };
}

/** „1/3“ */
export function drobTekst(d: Drob): string {
  return d.n === d.d ? "целия" : `${d.n}/${d.d}`;
}

/** „33,3%“ */
export function procentTekst(d: Drob): string {
  const p = Math.round(chast(d) * 1000) / 10;
  return `${String(p).replace(".", ",")}%`;
}

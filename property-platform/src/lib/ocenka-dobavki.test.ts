import { test } from "node:test";
import assert from "node:assert/strict";
import { krainaCena, spravochniCeni, sumaOtOpisanie } from "./ocenka-dobavki";

const imot = { cena: 150000, ot: 120000, do: 180000, naKvm: 1500 };

test("без добавки няма крайна цена", () => {
  const c = spravochniCeni("sale", 1500, { garazh: null, parkomyasto: null });
  assert.equal(krainaCena(imot, "sale", {}, c), null);
});

test("тераса, паркомясто и гараж се събират в крайната цена", () => {
  const c = spravochniCeni("sale", 1500, { garazh: 26000, parkomyasto: 13750 });
  const k = krainaCena(imot, "sale", { terasaKvm: 20, parkomyasto: true, garazh: true }, c);
  assert.ok(k);
  // 20 кв.м × 1500 × 35% = 10 500
  assert.deepEqual(
    k.redove.map((r) => r.cena),
    [10500, 14000, 26000],
  );
  assert.equal(k.cena, 150000 + 10500 + 14000 + 26000);
  assert.ok(k.ot < k.cena && k.do > k.cena);
  assert.match(k.redove[1].kak, /обявите/);
});

test("без суми от обявите — правило спрямо кв.м", () => {
  const c = spravochniCeni("sale", 2000, { garazh: null, parkomyasto: 12000 });
  assert.equal(c.garazh.ot, "pravilo");
  assert.equal(c.garazh.cena, 30000);
  assert.equal(c.parkomyasto.ot, "obyavi");
});

test("наем: гараж по обявите, закръглен на 5 €", () => {
  const c = spravochniCeni("rent", 8, { garazh: 152, parkomyasto: null });
  const k = krainaCena({ cena: 600, ot: 500, do: 700, naKvm: 8 }, "rent", { garazh: true }, c);
  assert.equal(k?.redove[0].cena, 150);
  assert.equal(k?.cena, 750);
});

test("суми за гараж/паркомясто от описание", () => {
  assert.deepEqual(sumaOtOpisanie("Има гараж срещу доплащане 25 000 €."), {
    garazh: 25000,
    parkomyasto: null,
  });
  assert.deepEqual(sumaOtOpisanie("Паркомясто 12000 евро. Цена 150 000 €"), {
    garazh: null,
    parkomyasto: 12000,
  });
  assert.deepEqual(sumaOtOpisanie("гараж 150 000 €"), { garazh: null, parkomyasto: null });
  assert.deepEqual(sumaOtOpisanie(null), { garazh: null, parkomyasto: null });
});

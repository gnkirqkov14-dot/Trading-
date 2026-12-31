import { test } from "node:test";
import assert from "node:assert/strict";
import { ocenka, zakragli, type OcenkaRed } from "./ocenka";

const red = (
  price: number,
  area_sqm: number,
  neighborhood_id: string | null = "kv1",
  type: OcenkaRed["type"] = "sale",
): OcenkaRed => ({
  type,
  property_type: "apartment",
  price,
  area_sqm,
  rooms: null,
  neighborhood_id,
  neighborhoods: neighborhood_id ? { id: neighborhood_id, name: neighborhood_id } : null,
});

test("кварталът с близка площ печели пред града", () => {
  const redove = [
    ...Array.from({ length: 6 }, (_, i) => red(2000 * (70 + i), 70 + i)),
    ...Array.from({ length: 20 }, (_, i) => red(1000 * (70 + i), 70 + i, "kv2")),
  ];
  const r = ocenka(redove, { sdelka: "sale", vid: "apartment", plosht: 70, kvartalId: "kv1" });
  assert.ok(r);
  assert.equal(r.nivo, "kvartal-plosht");
  assert.equal(r.naKvm, 2000);
  assert.equal(r.cena, 140000);
  assert.equal(r.ot, 112000);
  assert.equal(r.do, 168000);
});

test("без квартал пада към града и диапазонът е по-широк", () => {
  const redove = Array.from({ length: 10 }, (_, i) => red(1500 * (60 + i), 60 + i, "kv2"));
  const r = ocenka(redove, { sdelka: "sale", vid: "apartment", plosht: 65, kvartalId: null });
  assert.ok(r);
  assert.equal(r.nivo, "grad-plosht");
  assert.ok(r.do - r.ot > 0.45 * r.cena);
});

test("малко обяви: без оценка", () => {
  const redove = [red(100000, 60), red(120000, 70)];
  assert.equal(ocenka(redove, { sdelka: "sale", vid: "apartment", plosht: 65, kvartalId: "kv1" }), null);
});

test("сгрешени цени и друга сделка не влизат", () => {
  const redove = [
    ...Array.from({ length: 6 }, () => red(600, 60, "kv1", "rent")),
    red(500, 60), // наем, въведен като продажба
  ];
  const r = ocenka(redove, { sdelka: "rent", vid: "apartment", plosht: 60, kvartalId: "kv1" });
  assert.ok(r);
  assert.equal(r.cena, 600);
  assert.equal(r.broy, 6);
});

test("закръгляне", () => {
  assert.equal(zakragli(123456, "sale"), 123500);
  assert.equal(zakragli(612, "rent"), 610);
  assert.equal(zakragli(147, "rent"), 145);
});

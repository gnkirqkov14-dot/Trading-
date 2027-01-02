import { test } from "node:test";
import assert from "node:assert/strict";
import { napraviIndeks, podgotvi, tarsi } from "./tarsachka";

const p = podgotvi(napraviIndeks());
const parvi = (z: string) => tarsi(p, z)[0]?.href;

test("наследници намира калкулатора за наследство", () => {
  assert.equal(parvi("калкулатор за наследници"), "/polezno/kalkulator-nasledstvo");
  assert.equal(parvi("наследство"), "/polezno/kalkulator-nasledstvo");
  assert.equal(parvi("Наследник"), "/polezno/kalkulator-nasledstvo");
});

test("латиница работи", () => {
  assert.equal(parvi("naslednici"), "/polezno/kalkulator-nasledstvo");
});

test("инструменти и градове", () => {
  assert.equal(parvi("колко струва моят имот"), "/ocenka-na-imot");
  assert.equal(parvi("карта"), "/karta");
  assert.equal(parvi("тежести"), "/proverka-na-imot");
  const plovdiv = tarsi(p, "пловдив").map((z) => z.href);
  assert.ok(plovdiv.includes("/imoti/plovdiv"));
  assert.ok(plovdiv.includes("/ceni/plovdiv"));
});

test("теми от Полезно", () => {
  const kaparo = tarsi(p, "капаро").map((z) => z.href);
  assert.ok(kaparo.some((h) => h.startsWith("/polezno/")));
});

test("празна заявка и само спиращи думи", () => {
  assert.deepEqual(tarsi(p, ""), []);
  assert.deepEqual(tarsi(p, "как да"), []);
});

test("глупости не дават нищо", () => {
  assert.deepEqual(tarsi(p, "ъъъъъъзз"), []);
});

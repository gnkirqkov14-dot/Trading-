import { test } from "node:test";
import assert from "node:assert/strict";
import { smetniNasledstvo, drobTekst, type NasledstvoVhod } from "./nasledstvo-smetki";

const prazno: NasledstvoVhod = {
  saprug: false,
  brakNad10: false,
  sio: false,
  deca: [],
  roditeli: 0,
  babiDyadovci: 0,
  bratya: [],
};

function dyalove(v: Partial<NasledstvoVhod>, pole: "otNasledstvoto" | "otImota" = "otNasledstvoto") {
  return smetniNasledstvo({ ...prazno, ...v }).nasledniciList.map(
    (n) => `${n.ime}: ${drobTekst(n[pole])}`,
  );
}

const jivo = { jivo: true, vnuci: 0 };

test("съпруг и 2 деца: по 1/3", () => {
  assert.deepEqual(dyalove({ saprug: true, deca: [jivo, jivo] }), [
    "Съпруг/а: 1/3",
    "Дете 1: 1/3",
    "Дете 2: 1/3",
  ]);
});

test("СИО: съпругът с 2 деца има 2/3 от имота", () => {
  assert.deepEqual(dyalove({ saprug: true, sio: true, deca: [jivo, jivo] }, "otImota"), [
    "Съпруг/а: 2/3",
    "Дете 1: 1/6",
    "Дете 2: 1/6",
  ]);
});

test("починало дете с 2 деца: внуците делят неговия дял", () => {
  assert.deepEqual(dyalove({ deca: [jivo, { jivo: false, vnuci: 2 }] }), [
    "Дете 1: 1/2",
    "Внук/внучка 1 (от дете 2): 1/4",
    "Внук/внучка 2 (от дете 2): 1/4",
  ]);
});

test("починало дете без деца отпада", () => {
  assert.deepEqual(dyalove({ deca: [jivo, { jivo: false, vnuci: 0 }] }), ["Дете 1: целия"]);
});

test("съпруг и родители, брак до 10 г.: 1/2 и по 1/4", () => {
  assert.deepEqual(dyalove({ saprug: true, roditeli: 2 }), [
    "Съпруг/а: 1/2",
    "Родител 1: 1/4",
    "Родител 2: 1/4",
  ]);
});

test("съпруг и 1 родител, брак над 10 г.: 2/3 и 1/3", () => {
  assert.deepEqual(dyalove({ saprug: true, brakNad10: true, roditeli: 1 }), [
    "Съпруг/а: 2/3",
    "Родител: 1/3",
  ]);
});

test("родителите изключват братята и сестрите", () => {
  const b = { palnoroden: true, jiv: true, deca: 0 };
  assert.deepEqual(dyalove({ roditeli: 1, bratya: [b, b] }), ["Родител: целия"]);
});

test("брат и полубрат: 2/3 и 1/3", () => {
  assert.deepEqual(
    dyalove({
      bratya: [
        { palnoroden: true, jiv: true, deca: 0 },
        { palnoroden: false, jiv: true, deca: 0 },
      ],
    }),
    ["Брат/сестра 1: 2/3", "Брат/сестра 2 (по един родител): 1/3"],
  );
});

test("братя и баба: 2/3 и 1/3", () => {
  const b = { palnoroden: true, jiv: true, deca: 0 };
  assert.deepEqual(dyalove({ babiDyadovci: 1, bratya: [b, b] }), [
    "Брат/сестра 1: 1/3",
    "Брат/сестра 2: 1/3",
    "Баба/дядо: 1/3",
  ]);
});

test("съпруг + брат, брак над 10 г.: 2/3 и 1/3", () => {
  assert.deepEqual(
    dyalove({ saprug: true, brakNad10: true, bratya: [{ palnoroden: true, jiv: true, deca: 0 }] }),
    ["Съпруг/а: 2/3", "Брат/сестра 1: 1/3"],
  );
});

test("съпруг + брат + баба, брак до 10 г.: 1/3, 4/9, 2/9", () => {
  const r = smetniNasledstvo({
    ...prazno,
    saprug: true,
    babiDyadovci: 1,
    bratya: [{ palnoroden: true, jiv: true, deca: 0 }],
  });
  assert.equal(r.redakSluchai, true);
  assert.deepEqual(
    r.nasledniciList.map((n) => drobTekst(n.otNasledstvoto)),
    ["1/3", "4/9", "2/9"],
  );
});

test("починал брат с 3 деца", () => {
  assert.deepEqual(dyalove({ bratya: [{ palnoroden: true, jiv: false, deca: 3 }] }), [
    "Дете 1 на брат/сестра 1: 1/3",
    "Дете 2 на брат/сестра 1: 1/3",
    "Дете 3 на брат/сестра 1: 1/3",
  ]);
});

test("само съпруг: всичко, СИО не се показва", () => {
  const r = smetniNasledstvo({ ...prazno, saprug: true, sio: true });
  assert.equal(drobTekst(r.nasledniciList[0].otImota), "целия");
  assert.equal(r.sioPolovina, false);
});

test("никой: други роднини", () => {
  assert.equal(smetniNasledstvo(prazno).drugiRodnini, true);
});

test("сборът винаги е 1", () => {
  const b = { palnoroden: false, jiv: false, deca: 2 };
  for (const v of [
    { saprug: true, deca: [jivo, { jivo: false, vnuci: 3 }, jivo] },
    { saprug: true, brakNad10: true, babiDyadovci: 3, bratya: [b, { palnoroden: true, jiv: true, deca: 0 }] },
    { saprug: true, sio: true, roditeli: 2 },
  ]) {
    for (const pole of ["otNasledstvoto", "otImota"] as const) {
      const s = smetniNasledstvo({ ...prazno, ...v }).nasledniciList.reduce(
        (a, n) => a + n[pole].n / n[pole].d,
        0,
      );
      assert.ok(Math.abs(s - 1) < 1e-9, `${pole} ${s}`);
    }
  }
});

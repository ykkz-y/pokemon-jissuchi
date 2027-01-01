// 実行: node --test
const test = require("node:test");
const assert = require("node:assert");
const { NATURES, natureTenths, actualStat, applyRank } = require("../calc.js");
const { toList } = require("../data.js");

function all(base, iv, ev, level, nature) {
  const tenths = natureTenths(nature);
  return base.map((b, i) => actualStat(i, b, iv[i], ev[i], level, tenths[i]));
}

test("性格と努力値を反映した実数値", () => {
  const actual = all(
    [91, 134, 95, 100, 100, 80],
    [18, 24, 30, 30, 23, 5],
    [176, 0, 0, 252, 0, 80],
    100,
    "おっとり"
  );
  assert.deepStrictEqual(actual, [354, 297, 202, 327, 228, 190]);
});

test("レベル50", () => {
  const actual = all([108, 130, 95, 80, 85, 102], Array(6).fill(31), [0, 252, 0, 0, 4, 252], 50, "ようき");
  assert.deepStrictEqual(actual, [183, 182, 115, 90, 106, 169]);
});

test("HP の種族値が 1 なら HP は 1", () => {
  assert.strictEqual(actualStat(0, 1, 31, 252, 100, 10), 1);
});

test("ランク補正", () => {
  assert.strictEqual(applyRank(297, 6), 1188);
  assert.strictEqual(applyRank(297, 1), 445);
  assert.strictEqual(applyRank(297, 0), 297);
  assert.strictEqual(applyRank(297, -1), 198);
  assert.strictEqual(applyRank(297, -6), 74);
});

test("性格は25種類", () => {
  assert.strictEqual(new Set(NATURES.map((n) => n[0])).size, 25);
});

test("API の応答から表示名を作る", () => {
  const ja = (name) => [{ name, language: { name: "ja" } }];
  const entry = (name, isDefault, species, formName) => ({
    name,
    is_default: isDefault,
    pokemonstats: [1, 2, 3, 4, 5, 6].map((id) => ({ stat_id: id, base_stat: id * 10 })),
    pokemonforms: [{ is_default: true, pokemonformnames: formName ? ja(formName) : [] }],
    pokemonspecy: { id: species.length, pokemonspeciesnames: ja(species) },
  });
  const list = toList([
    entry("charizard", true, "リザードン", ""),
    entry("charizard-mega-x", false, "リザードン", "メガリザードンX"),
    entry("charizard-gmax", false, "リザードン", "キョダイマックスのすがた"),
    entry("vulpix", true, "ロコン", ""),
    entry("vulpix-alola", false, "ロコン", "アローラのすがた"),
  ]);
  assert.deepStrictEqual(
    list.map((p) => p.name),
    ["リザードン", "メガリザードンX", "ロコン", "ロコン（アローラのすがた）"]
  );
  assert.deepStrictEqual(list[0].stats, [10, 20, 30, 40, 50, 60]);
});

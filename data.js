// PokeAPI(GraphQL)から名前と種族値を取得して、ブラウザに保存する。
(function (root) {
  "use strict";

  const ENDPOINT = "https://graphql.pokeapi.co/v1beta2";
  const CACHE_KEY = "pokemon-jissuchi:pokemon:v1";
  const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

  const QUERY = `{
    pokemon(limit: 5000, order_by: [{pokemon_species_id: asc}, {id: asc}]) {
      name
      is_default
      pokemonstats { base_stat stat_id }
      pokemonforms(order_by: {form_order: asc}) {
        is_default
        pokemonformnames(where: {language: {name: {_in: ["ja", "ja-hrkt"]}}}) {
          name language { name }
        }
      }
      pokemonspecy {
        id
        pokemonspeciesnames(where: {language: {name: {_in: ["ja", "ja-hrkt"]}}}) {
          name language { name }
        }
      }
    }
  }`;

  // 種族値が元の姿と同じで、選ぶ意味がない姿
  const SKIP = /-gmax$|-totem|-starter$|^pikachu-/;

  // 日本語のフォルム名だけでは別の姿と区別できないもの
  const NAMES = { "darmanitan-galar-zen": "ヒヒダルマ（ガラル・ダルマモード）" };

  function japanese(names) {
    const hit = names.find((n) => n.language.name === "ja") || names[0];
    return hit ? hit.name : "";
  }

  // API の応答を {no, name, stats[6]} の配列にする
  function toList(pokemon) {
    const variants = {};
    for (const p of pokemon) {
      if (!SKIP.test(p.name)) variants[p.pokemonspecy.id] = (variants[p.pokemonspecy.id] || 0) + 1;
    }
    const list = [];
    const used = new Map(); // 表示名 → 種族値
    for (const p of pokemon) {
      if (SKIP.test(p.name) || p.pokemonstats.length < 6) continue;
      const no = p.pokemonspecy.id;
      const species = japanese(p.pokemonspecy.pokemonspeciesnames) || p.name;
      const form = p.pokemonforms.find((f) => f.is_default) || p.pokemonforms[0];
      const formName = form ? japanese(form.pokemonformnames) : "";
      const stats = [1, 2, 3, 4, 5, 6].map(
        (id) => p.pokemonstats.find((s) => s.stat_id === id).base_stat
      );
      const key = stats.join();
      let name = species;
      if (NAMES[p.name]) {
        name = NAMES[p.name];
      } else if (formName && variants[no] > 1) {
        // 「メガリザードンX」「ヒートロトム」のように種の名前を含むものは、そのまま使う
        name = formName.includes(species) ? formName : `${species}（${formName}）`;
      } else if (!p.is_default) {
        // 日本語のフォルム名が無く、種族値も同じ姿は出さない
        if (list.some((q) => q.no === no && q.stats.join() === key)) continue;
        name = `${species}（${p.name}）`;
      }
      // 名前も種族値も同じ姿(色違いなど)は1つにまとめる
      if (used.get(name) === key) continue;
      if (used.has(name)) name = `${name}（${p.name}）`;
      used.set(name, key);
      list.push({ no, name, stats });
    }
    return list;
  }

  function readCache() {
    try {
      const cache = JSON.parse(localStorage.getItem(CACHE_KEY));
      return cache && Array.isArray(cache.list) && cache.list.length ? cache : null;
    } catch {
      return null;
    }
  }

  async function fetchList() {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: QUERY }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (json.errors) throw new Error(json.errors[0].message);
    const list = toList(json.data.pokemon);
    if (!list.length) throw new Error("データが空です");
    return list;
  }

  // 保存済みで新しければそれを使う。取り直しに失敗したときは古い保存分を使う
  async function load(force) {
    const cache = readCache();
    if (!force && cache && Date.now() - cache.time < MAX_AGE_MS) {
      return { list: cache.list, time: cache.time };
    }
    try {
      const list = await fetchList();
      const time = Date.now();
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ time, list }));
      } catch {
        // 保存できなくても、今回の表示は続ける
      }
      return { list, time };
    } catch (error) {
      if (cache) return { list: cache.list, time: cache.time, error };
      throw error;
    }
  }

  const api = { QUERY, toList, load };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PokeData = api;
})(this);

// 画面の組み立てと入力の処理
(function () {
  "use strict";

  const { STAT_NAMES, NATURES, natureTenths, actualStat, applyRank } = window.Calc;
  const STATE_KEY = "pokemon-jissuchi:input:v1";
  const EV_BUDGET = 508; // 4 刻みで振り切ったときの合計
  const EV_MAX = 510;
  const EV_MAX_EACH = 252;

  const $ = (id) => document.getElementById(id);
  const state = {
    name: "カイリュー",
    level: 50,
    nature: "まじめ",
    iv: [31, 31, 31, 31, 31, 31],
    ev: [0, 0, 0, 0, 0, 0],
  };
  let list = [];
  let current = null;

  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(STATE_KEY));
      if (saved && saved.iv?.length === 6 && saved.ev?.length === 6) Object.assign(state, saved);
    } catch {
      // 壊れていたら初期値のまま
    }
  }

  function save() {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch {
      // 保存できなくても計算はできる
    }
  }

  // ひらがな・全角英数・空白や括弧の違いを無視して名前を比べる
  function normalize(text) {
    return text
      .normalize("NFKC")
      .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))
      .replace(/[\s()・]/g, "")
      .toUpperCase();
  }

  function findPokemon(text) {
    const key = normalize(text);
    return list.find((p) => normalize(p.name) === key) || null;
  }

  function clamp(value, min, max) {
    const n = Math.floor(Number(value));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
  }

  function cell(tag, text, className) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
  }

  function numberInput(key, index, max, step) {
    const input = document.createElement("input");
    input.type = "number";
    input.inputMode = "numeric";
    input.min = 0;
    input.max = max;
    input.step = step;
    input.value = state[key][index];
    input.setAttribute("aria-label", `${STAT_NAMES[index]}の${key === "iv" ? "個体値" : "努力値"}`);
    input.addEventListener("input", () => {
      state[key][index] = clamp(input.value, 0, max);
      update();
    });
    input.addEventListener("change", () => {
      input.value = state[key][index];
    });
    return input;
  }

  // 努力値を一度で 0 か最大にするボタン
  function evButton(index, value, input) {
    const button = cell("button", String(value));
    button.type = "button";
    button.setAttribute("aria-label", `${STAT_NAMES[index]}の努力値を${value}にする`);
    button.addEventListener("click", () => {
      state.ev[index] = value;
      input.value = value;
      update();
    });
    return button;
  }

  function buildTables() {
    const body = $("stat-rows");
    STAT_NAMES.forEach((label, i) => {
      const row = document.createElement("tr");
      row.append(cell("th", label));
      row.append(Object.assign(cell("td", "-"), { id: `base-${i}` }));
      const iv = cell("td");
      iv.append(numberInput("iv", i, 31, 1));
      const ev = cell("td");
      const evInput = numberInput("ev", i, EV_MAX_EACH, 4);
      const evBox = cell("div", undefined, "ev");
      evBox.append(evButton(i, 0, evInput), evInput, evButton(i, EV_MAX_EACH, evInput));
      ev.append(evBox);
      row.append(iv, ev, Object.assign(cell("td", "-", "actual"), { id: `actual-${i}` }));
      body.append(row);
    });

    for (const label of ["ランク", ...STAT_NAMES.slice(1)]) $("rank-head").append(cell("th", label));
    for (let rank = 6; rank >= -6; rank--) {
      const row = document.createElement("tr");
      if (rank === 0) row.className = "zero";
      row.append(cell("th", rank > 0 ? `+${rank}` : String(rank)));
      for (let i = 1; i < 6; i++) {
        row.append(Object.assign(cell("td", "-"), { id: `rank-${rank}-${i}` }));
      }
      $("rank-rows").append(row);
    }

    for (const [name, up, down] of NATURES) {
      const option = document.createElement("option");
      option.value = name;
      option.textContent =
        up === down ? `${name}（補正なし）` : `${name}（${STAT_NAMES[up]}↑ ${STAT_NAMES[down]}↓）`;
      $("nature").append(option);
    }
  }

  function update() {
    const tenths = natureTenths(state.nature);
    const sum = (values) => values.reduce((a, b) => a + b, 0);

    STAT_NAMES.forEach((_, i) => {
      const actual = current
        ? actualStat(i, current.stats[i], state.iv[i], state.ev[i], state.level, tenths[i])
        : null;
      $(`base-${i}`).textContent = current ? current.stats[i] : "-";
      $(`actual-${i}`).textContent = actual ?? "-";
      $(`actual-${i}`).className = `actual${tenths[i] > 10 ? " up" : tenths[i] < 10 ? " down" : ""}`;
      if (i > 0) {
        for (let rank = 6; rank >= -6; rank--) {
          $(`rank-${rank}-${i}`).textContent = actual === null ? "-" : applyRank(actual, rank);
        }
      }
    });

    const evTotal = sum(state.ev);
    $("base-total").textContent = current ? sum(current.stats) : "-";
    $("iv-total").textContent = sum(state.iv);
    $("ev-total").textContent = evTotal;
    $("ev-rest").textContent = `残り ${EV_BUDGET - evTotal}`;
    $("ev-rest").className = evTotal > EV_MAX ? "over" : "";
    save();
  }

  function selectByInput() {
    const found = findPokemon($("name").value);
    current = found;
    if (found) state.name = found.name;
    $("name").title = $("name").value; // 入りきらない長い名前を確かめられるように
    $("name-error").textContent =
      found || !$("name").value ? "" : "見つかりません。候補から選んでください。";
    update();
  }

  async function loadData(force) {
    $("status").textContent = "ポケモンのデータを読み込んでいます…";
    $("reload").disabled = true;
    try {
      const result = await window.PokeData.load(force);
      list = result.list;
      $("names").replaceChildren(
        ...list.map((p) => Object.assign(document.createElement("option"), { value: p.name }))
      );
      const date = new Date(result.time).toLocaleDateString("ja-JP");
      $("status").textContent = result.error
        ? `取り直しに失敗したため、${date} に取得したデータを使っています。`
        : `${date} に取得したデータ（${list.length} 件）`;
      selectByInput();
    } catch (error) {
      $("status").textContent = `データを取得できませんでした（${error.message}）。時間をおいて再取得してください。`;
    } finally {
      $("reload").disabled = false;
    }
  }

  restore();
  buildTables();
  $("name").value = state.name;
  $("level").value = state.level;
  $("nature").value = state.nature;

  $("name").addEventListener("input", selectByInput);
  // 候補から選び直しやすいように、フォーカスしたら全選択する
  $("name").addEventListener("focus", () => $("name").select());
  $("level").addEventListener("input", () => {
    state.level = clamp($("level").value, 1, 100);
    update();
  });
  $("level").addEventListener("change", () => {
    $("level").value = state.level;
  });
  $("nature").addEventListener("change", () => {
    state.nature = $("nature").value;
    update();
  });
  $("reload").addEventListener("click", () => loadData(true));

  update();
  loadData(false);
})();

// 実数値の計算式。画面と Node のテストの両方から読み込む。
(function (root) {
  "use strict";

  const STAT_NAMES = ["HP", "攻撃", "防御", "特攻", "特防", "素早さ"];

  // 性格: [名前, 上がる能力, 下がる能力](STAT_NAMES の添字。無補正は 0, 0)
  const NATURES = [
    ["さみしがり", 1, 2], ["いじっぱり", 1, 3], ["やんちゃ", 1, 4], ["ゆうかん", 1, 5],
    ["ずぶとい", 2, 1], ["わんぱく", 2, 3], ["のうてんき", 2, 4], ["のんき", 2, 5],
    ["ひかえめ", 3, 1], ["おっとり", 3, 2], ["うっかりや", 3, 4], ["れいせい", 3, 5],
    ["おだやか", 4, 1], ["おとなしい", 4, 2], ["しんちょう", 4, 3], ["なまいき", 4, 5],
    ["おくびょう", 5, 1], ["せっかち", 5, 2], ["ようき", 5, 3], ["むじゃき", 5, 4],
    ["がんばりや", 0, 0], ["すなお", 0, 0], ["てれや", 0, 0], ["きまぐれ", 0, 0], ["まじめ", 0, 0],
  ];

  // 能力ごとの性格補正を 10 倍の整数で返す(9 / 10 / 11)
  function natureTenths(natureName) {
    const nature = NATURES.find((n) => n[0] === natureName);
    const tenths = [10, 10, 10, 10, 10, 10];
    if (nature && nature[1] !== nature[2]) {
      tenths[nature[1]] = 11;
      tenths[nature[2]] = 9;
    }
    return tenths;
  }

  // index は STAT_NAMES の添字、tenths は性格補正の 10 倍値
  function actualStat(index, base, iv, ev, level, tenths) {
    const core = Math.floor(((base * 2 + iv + Math.floor(ev / 4)) * level) / 100);
    if (index === 0) {
      // 種族値の HP が 1 のポケモン(ヌケニン)は、常に HP 1
      return base === 1 ? 1 : core + level + 10;
    }
    // 小数の誤差を避けるため、整数で掛けてから 10 で割る
    return Math.floor(((core + 5) * tenths) / 10);
  }

  // ランク補正(-6〜+6)を掛けた値
  function applyRank(value, rank) {
    return rank >= 0
      ? Math.floor((value * (2 + rank)) / 2)
      : Math.floor((value * 2) / (2 - rank));
  }

  const api = { STAT_NAMES, NATURES, natureTenths, actualStat, applyRank };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Calc = api;
})(this);

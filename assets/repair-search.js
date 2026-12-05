/* HOMS TECH repair search: turns "iphone13 scherm kapot" into a model and repairs.
 * Rule-based and offline: it only knows the models and keywords in the catalog
 * from /api/repair/catalog. Works in the browser (window.HomsRepairSearch) and
 * in Node (module.exports) so the rules are covered by tests. */
(function (root) {
  "use strict";

  var BRAND_WORDS = {
    Apple: ["apple", "iphone", "ipad"],
    Samsung: ["samsung", "galaxy"],
    Google: ["google", "pixel"]
  };

  /* Lowercase, no accents, "+" as "plus", and a space between letters and digits,
   * so "iPhone13", "iphone 13" and "S24+" compare equal to the catalog names. */
  function norm(value) {
    return String(value || "")
      .normalize("NFD").replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/\+/g, " plus ")
      .replace(/([a-z])(\d)/g, "$1 $2")
      .replace(/(\d)([a-z])/g, "$1 $2")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function hasPhrase(haystack, phrase) {
    if (!phrase) return false;
    return (" " + haystack + " ").indexOf(" " + phrase + " ") !== -1;
  }

  /* Names a model can be typed as: full name, aliases, and the name without
   * the series word ("Galaxy S23" -> "s 23"). */
  function modelNames(model) {
    var list = [model.name].concat(model.aliases || []);
    var out = [];
    list.forEach(function (n) {
      var v = norm(n);
      if (v) out.push(v);
      var short = v.replace(/^(galaxy|pixel)\s+/, "");
      if (short !== v && /\d/.test(short) && short.length >= 3) out.push(short);
    });
    return out;
  }

  function findModel(q, models) {
    var best = null, bestLen = 0;
    (models || []).forEach(function (m) {
      modelNames(m).forEach(function (n) {
        if (n.length > bestLen && hasPhrase(q, n)) { best = m; bestLen = n.length; }
      });
    });
    return best;
  }

  function findRepairs(q, repairs) {
    var found = [];
    (repairs || []).forEach(function (r) {
      var words = [r.name].concat(r.keywords || []);
      for (var i = 0; i < words.length; i++) {
        if (hasPhrase(q, norm(words[i]))) { found.push(r.id); break; }
      }
    });
    return found;
  }

  function findBrand(q) {
    for (var b in BRAND_WORDS) {
      if (BRAND_WORDS[b].some(function (w) { return hasPhrase(q, w); })) return b;
    }
    return "";
  }

  function parse(query, catalog) {
    var q = norm(query);
    catalog = catalog || {};
    var model = q ? findModel(q, catalog.models) : null;
    return {
      query: q,
      model: model,
      brand: model ? model.brand : findBrand(q),
      repairs: q ? findRepairs(q, catalog.repairs) : []
    };
  }

  /* Models whose name contains every typed word (prefix match per word),
   * ignoring words that only describe the problem. */
  function suggest(query, catalog, limit) {
    var q = norm(query);
    if (!q) return [];
    var repairWords = {};
    (catalog.repairs || []).forEach(function (r) {
      [r.name].concat(r.keywords || []).forEach(function (k) {
        norm(k).split(" ").forEach(function (w) { if (w.length > 2) repairWords[w] = true; });
      });
    });
    var words = q.split(" ").filter(function (w) { return w && !repairWords[w] && w !== "kapot" && w !== "defect"; });
    if (!words.length) return [];
    var scored = [];
    (catalog.models || []).forEach(function (m) {
      var tokens = (norm(m.brand) + " " + modelNames(m).join(" ")).split(" ");
      var ok = words.every(function (w) {
        return tokens.some(function (t) { return t.indexOf(w) === 0; });
      });
      if (ok) scored.push({ m: m, len: norm(m.name).length });
    });
    scored.sort(function (a, b) { return a.len - b.len; });
    return scored.slice(0, limit || 6).map(function (s) { return s.m; });
  }

  var api = { norm: norm, parse: parse, suggest: suggest };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.HomsRepairSearch = api;
})(typeof window !== "undefined" ? window : this);

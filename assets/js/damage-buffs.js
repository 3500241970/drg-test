/* 伤害和buff交互：左栏三组（伤害类型 / 伤害机制 / 状态效果）+ 右栏详情。
   数据来自 #damage-data（build.py 注入）；条目由本脚本按数据渲染。
   深链：#dmg-<id> / #mech-<id> / #st-<id>。 */
(function () {
  var root = document.querySelector("[data-db]");
  var dataEl = document.getElementById("damage-data");
  if (!root || !dataEl) return;
  var DATA;
  try { DATA = JSON.parse(dataEl.textContent); } catch (e) { return; }

  var byKey = {};
  (DATA.types || []).forEach(function (e) { byKey["dmg:" + e.id] = { group: "types", item: e }; });
  (DATA.mechanics || []).forEach(function (e) { byKey["mech:" + e.id] = { group: "mechanics", item: e }; });
  (DATA.status || []).forEach(function (e) { byKey["st:" + e.id] = { group: "status", item: e }; });

  var SUB_LABEL = {};
  Object.keys(DATA.subgroups || {}).forEach(function (g) {
    var m = {};
    (DATA.subgroups[g] || []).forEach(function (s) { m[s.key] = s.label; });
    SUB_LABEL[g] = m;
  });

  var main = root.querySelector("[data-db-main]");
  var items = Array.prototype.slice.call(root.querySelectorAll(".rsitem"));

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function fmt(n) {
    var v = Number(n);
    return isFinite(v) ? v.toFixed(2) : "—";
  }

  function tagFor(group, item) {
    if (group === "types") return (SUB_LABEL.types[item.sub] || "伤害类型") + " · 伤害类型";
    if (group === "mechanics") return "伤害机制";
    return SUB_LABEL.status[item.sub] || "状态效果";
  }
  function tagClass(group) {
    return group === "types" ? "is-type" : group === "mechanics" ? "is-mech" : "is-status";
  }
  function glyph(zh) {
    return esc(String(zh || "?").charAt(0));
  }
  function stageHtml(item) {
    var ico = item.icon
      ? '<img src="assets/' + esc(item.icon) + '" alt="" width="72" height="72">'
      : '<span class="db-stage-glyph" aria-hidden="true">' + glyph(item.zh) + "</span>";
    return '<div class="rm-stage">' + ico +
      '<div class="rm-sum"><p>' + esc(item.summary) + "</p></div></div>";
  }
  function srcHtml(source) {
    return '<p class="rm-src">数据来源：<a href="https://deeprockgalactic.wiki.gg/wiki/' +
      esc(String(source || "Damage").replace(/^wiki\.gg\//, "")) +
      '" target="_blank" rel="noopener">官方维基 ↗</a></p>';
  }

  function weaponsHtml(item) {
    var ws = item.weapons || [];
    if (!ws.length) return "";
    var chips = ws.map(function (w) {
      return '<a class="db-chip db-chip--src" href="weapon-bench.html">' + esc(w) + "</a>";
    }).join(" ");
    return '<section class="db-rel"><p class="db-rel__cap">常见来源 <span>点名称到武器加点台</span></p>' +
      '<div class="db-rel__body"><div class="db-rel__line">' + chips + "</div></div></section>";
  }

  function refsHtml(item) {
    var refs = (DATA.creatureRefs || {})[item.id];
    if (!refs) return "";
    var res = refs.res || [], weak = refs.weak || [], st = refs.stateful || [];
    if (!res.length && !weak.length && !st.length) return "";
    function line(lab, list, cls) {
      if (!list.length) return "";
      var chips = list.map(function (c) {
        return '<a class="db-chip ' + cls + '" href="creature-bestiary.html#cre-' + esc(c.id) + '">' +
          esc(c.name) + "</a>";
      }).join(" ");
      return '<div class="db-rel__line"><span class="db-rel__lab">' + esc(lab) + "</span>" + chips + "</div>";
    }
    return '<section class="db-rel"><p class="db-rel__cap">相关生物 <span>抗性 / 弱点取自生物图鉴 · 点名称直达条目</span></p>' +
      '<div class="db-rel__body">' +
      line("抗性", res, "db-chip--res") +
      line("弱点", weak, "db-chip--weak") +
      line("随形态变化", st, "db-chip--stateful") +
      "</div></section>";
  }

  // —— 风险等级 × 人数缩放面板（D-DB7 / D-DB14） ——
  function scaleOutHtml(sc, h, p) {
    var vals = [
      ["敌人伤害", h.enemyDamage[p - 1], "db-val--dmg"],
      ["友军伤害", h.friendlyFire, "db-val--dmg"],
      ["环境伤害", h.environmentalDamage, "db-val--dmg"],
      ["普通敌人抗性", h.normal[p - 1], "db-val--res"],
      ["大型敌人抗性", h.large[p - 1], "db-val--res"],
      ["超大型敌人抗性", h.extraLarge[p - 1], "db-val--res"],
      ["超大型敌人 2 抗性", h.extraLarge2[p - 1], "db-val--res"]
    ];
    var tiles = vals.map(function (v) {
      return '<div class="db-val ' + v[2] + '"><span class="db-val__lab">' + esc(v[0]) +
        '</span><b class="db-val__num">×' + fmt(v[1]) + "</b></div>";
    }).join("");
    return tiles + '<p class="db-scale__hint">当前：风险 ' + esc(h.level) + " · " + p +
      " 人。友军伤害与环境伤害只随风险等级变化，不随人数变化；抗性列是敌人有效生命的倍率（受到的伤害除以该值）。</p>";
  }
  function scalePanelHtml(sc) {
    var hz = sc.hazards || [];
    if (!hz.length) return "";
    var groups = { haz: [], dd: [] };
    hz.forEach(function (h) { (groups[h.group] || groups.haz).push(h); });
    function hbtns(list) {
      return list.map(function (h) {
        return '<button type="button" data-h="' + esc(h.key) + '">' + esc(h.label) + "</button>";
      }).join("");
    }
    var pbtns = (sc.players || [1, 2, 3, 4]).map(function (p) {
      return '<button type="button" data-p="' + p + '">' + p + " 人</button>";
    }).join("");
    var mut = sc.mutators || {};
    var mutHtml = "";
    if (mut.groups && mut.groups.length) {
      var tbls = mut.groups.map(function (g) {
        var head = "<tr><th>等级</th>" + (g.cols || []).map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") + "</tr>";
        var rows = (g.rows || []).map(function (r) {
          return "<tr><td>" + esc(r.lv) + "</td>" + (r.vals || []).map(function (v) { return "<td>" + esc(v) + "</td>"; }).join("") + "</tr>";
        }).join("");
        return '<div class="db-mut__tbl"><p>' + esc(g.zh) + '<span lang="en">' + esc(g.en) + "</span></p>" +
          "<table><thead>" + head + "</thead><tbody>" + rows + "</tbody></table></div>";
      }).join("");
      mutHtml = '<div class="db-mut"><h4>' + esc(mut.title || "5+ 突变器") +
        '<span lang="en">Hazard 5+ modifiers</span></h4><p>' + esc(mut.note || "") +
        '</p><div class="db-mut__grid">' + tbls + "</div></div>";
    }
    return '<section class="db-scale" data-scale>' +
      '<p class="db-cap">' + esc(sc.title || "风险等级 × 人数缩放") +
      ' <span>选风险 + 人数 · 实时显示七项倍率</span></p>' +
      '<div class="db-pick">' +
      '<div class="db-pick__row" data-pick="hazard"><span class="db-pick__lab">风险</span>' +
      hbtns(groups.haz) + '<span class="db-pick__sep" aria-hidden="true"></span>' + hbtns(groups.dd) + "</div>" +
      '<div class="db-pick__row" data-pick="players"><span class="db-pick__lab">人数</span>' + pbtns + "</div>" +
      "</div>" +
      '<div class="db-scale__out" data-scale-out></div>' + mutHtml + "</section>";
  }
  function bindScale(scope) {
    var box = scope.querySelector("[data-scale]");
    if (!box) return;
    var sc = DATA.scaling || {};
    var hz = sc.hazards || [];
    if (!hz.length) return;
    var h0 = hz.filter(function (h) { return h.key === "h3"; })[0] || hz[0];
    var st = { h: h0.key, p: 1 };
    var out = box.querySelector("[data-scale-out]");
    function findH(key) {
      for (var i = 0; i < hz.length; i++) if (hz[i].key === key) return hz[i];
      return hz[0];
    }
    function paint() {
      Array.prototype.forEach.call(box.querySelectorAll("button[data-h]"), function (b) {
        var on = b.getAttribute("data-h") === st.h;
        b.classList.toggle("is-on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      Array.prototype.forEach.call(box.querySelectorAll("button[data-p]"), function (b) {
        var on = parseInt(b.getAttribute("data-p"), 10) === st.p;
        b.classList.toggle("is-on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      out.innerHTML = scaleOutHtml(sc, findH(st.h), st.p);
    }
    box.addEventListener("click", function (ev) {
      var b = ev.target.closest ? ev.target.closest("button") : null;
      if (!b || !box.contains(b)) return;
      if (b.hasAttribute("data-h")) st.h = b.getAttribute("data-h");
      if (b.hasAttribute("data-p")) st.p = parseInt(b.getAttribute("data-p"), 10);
      paint();
    });
    paint();
  }

  function renderEntry(group, item) {
    var body = '<section class="rm-info"><p class="rm-info__cap">机制讲解 <span>逐条对官方维基核证</span></p>' +
      '<div class="db-long">' + item.body + "</div></section>";
    var scale = (group === "mechanics" && item.id === "scaling") ? scalePanelHtml(DATA.scaling || {}) : "";
    return '<article class="rsmain__inner">' +
      '<header class="rm-title"><h2><span>' + esc(item.en) + "</span>" + esc(item.zh) + "</h2>" +
      '<span class="rm-type ' + tagClass(group) + '">' + esc(tagFor(group, item)) + "</span></header>" +
      stageHtml(item) + body + scale + weaponsHtml(item) +
      (group === "types" ? refsHtml(item) : "") + srcHtml(item.source) +
      "</article>";
  }

  function reveal(b) {
    var list = root.querySelector(".rslist");
    if (!list) return;
    var lr = list.getBoundingClientRect(), br = b.getBoundingClientRect();
    if (window.matchMedia && window.matchMedia("(max-width: 900px)").matches) {
      if (br.left < lr.left || br.right > lr.right) list.scrollLeft += br.left - lr.left - 8;
    } else if (br.top < lr.top || br.bottom > lr.bottom) {
      list.scrollTop += br.top - lr.top - 8;
    }
  }
  if (window.addEventListener) {
    window.addEventListener("drg:rail:expanded", function (e) {
      if (!e.detail || e.detail.grid !== root.querySelector(".rs-grid")) return;
      var on = root.querySelector(".rsitem.is-on");
      if (on) requestAnimationFrame(function () { reveal(on); });
    });
  }

  function hashId(key) { return key.replace(":", "-"); }

  function select(key, push) {
    var entry = byKey[key];
    if (!entry) return;
    main.innerHTML = renderEntry(entry.group, entry.item);
    if (entry.group === "mechanics" && entry.item.id === "scaling") bindScale(main);
    items.forEach(function (b) {
      var on = b.getAttribute("data-db") === key;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      if (on) reveal(b);
    });
    if (push && window.history && history.replaceState) {
      try { history.replaceState(null, "", "#" + hashId(key)); } catch (e) { /* file:// 下忽略 */ }
    }
  }

  items.forEach(function (b) {
    b.addEventListener("click", function () { select(b.getAttribute("data-db"), true); });
  });

  function deepLink(key) {
    var go = function () {
      select(key, false);
      setTimeout(function () { window.scrollTo(0, 0); }, 0);
    };
    if (window.DRGRail && window.DRGRail.ensureExpanded) window.DRGRail.ensureExpanded(root.querySelector(".rs-grid"), go);
    else go();
  }
  var PREFIX = ["dmg-", "mech-", "st-"];
  var GROUPS = { "dmg-": "dmg", "mech-": "mech", "st-": "st" };
  function fromHash() {
    var h = "";
    try { h = decodeURIComponent(location.hash || ""); } catch (e) { h = location.hash || ""; }
    if (!h || h.charAt(0) !== "#") return;
    var body = h.slice(1);
    for (var i = 0; i < PREFIX.length; i++) {
      var p = PREFIX[i];
      if (body.indexOf(p) === 0) {
        var key = GROUPS[p] + ":" + body.slice(p.length);
        if (byKey[key]) deepLink(key);
        return;
      }
    }
  }
  window.addEventListener("hashchange", fromHash);
  fromHash();
})();

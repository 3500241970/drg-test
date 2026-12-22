/* 生物图鉴交互：左侧列表切换生物 + 右侧详情（生物数据可选风险档 / 人数）。
   数据来自 #creature-data（build.py 注入），默认展示服务端渲染的首只生物。 */
(function () {
  var root = document.querySelector("[data-bs]");
  var dataEl = document.getElementById("creature-data");
  if (!root || !dataEl) return;
  var DATA;
  try { DATA = JSON.parse(dataEl.textContent); } catch (e) { return; }
  var byId = {};
  (DATA.creatures || []).forEach(function (c) { byId[c.id] = c; });

  var main = root.querySelector("[data-bs-main]");
  var items = Array.prototype.slice.call(root.querySelectorAll(".bsitem"));

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function num(v) {
    if (v == null || isNaN(v)) return "—";
    return Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : String(Math.round(v * 100) / 100);
  }

  // —— 难度档 / 人数（D-C15/D-C19）：与服务端 build.py _data_html 同构 ——
  var DIFFS = DATA.difficulties || [];
  var DIFF_KEY = "drg-bs-diff";
  var RES_FIELD = {
    LargeEnemy: "largeResistance", ExtraLargeEnemy: "extraLargeResistance",
    ExtraLargeEnemyB: "extraLargeResistanceB", ExtraLargeEnemyC: "extraLargeResistanceC",
    ExtraLargeEnemyD: "extraLargeResistanceD"
  };
  function diffByKey(key) {
    for (var i = 0; i < DIFFS.length; i++) if (DIFFS[i].key === key) return DIFFS[i];
    return DIFFS[0] || null;
  }
  function diffFind(x) {
    for (var i = 0; i < DIFFS.length; i++) {
      if (DIFFS[i].key === x || String(DIFFS[i].level) === String(x)) return DIFFS[i];
    }
    return null;
  }
  var diffHaz = (DIFFS[0] && DIFFS[0].key) || "haz1";
  var diffPlayers = 1;
  (function initDiff() {
    var urlHaz = null, urlPlayers = null;
    try {
      var q = new URLSearchParams(location.search);
      var qh = q.get("haz");
      var qp = parseInt(q.get("players"), 10);
      if (qh) { var d = diffFind(qh); if (d) urlHaz = d.key; }
      if (qp >= 1 && qp <= 4) urlPlayers = qp;
    } catch (e) {}
    var saved = null;
    try { saved = localStorage.getItem(DIFF_KEY); } catch (e) {}
    if (saved) {
      var parts = String(saved).split(":");
      var sd = diffFind(parts[0]);
      if (sd && !urlHaz) urlHaz = sd.key;
      var sp = parseInt(parts[1], 10);
      if (sp >= 1 && sp <= 4 && !urlPlayers) urlPlayers = sp;
    }
    if (urlHaz) diffHaz = urlHaz;
    if (urlPlayers) diffPlayers = urlPlayers;
  })();
  function saveDiff() {
    try { localStorage.setItem(DIFF_KEY, diffHaz + ":" + diffPlayers); } catch (e) {}
  }
  function fixed(v, n) { return Number(v).toFixed(n); }
  function hpFmt(v) {
    if (v >= 10) return String(Math.round(v));
    return String(Math.round(v * 100) / 100);
  }
  function effHp(c, d, players) {
    var e = c.engine || {};
    if (e.hp == null || !d) return null;
    var sc = e.scaling || "NormalEnemy";
    if (sc === "NoScaling") return { base: e.hp, value: e.hp, mult: null };
    var arr = d[RES_FIELD[sc] || "normalResistance"] || [1, 1, 1, 1];
    var mult = arr[Math.min(arr.length - 1, players - 1)];
    return { base: e.hp, value: e.hp * mult, mult: mult };
  }
  function diffControls(d, players) {
    // 单行难度挡位（D-C19/D-C20）：按维基风险维度分三组——常规 1–5 + 突变 5+1/5+2、深潜 3.5、精英深潜 4.5/5.5
    // （维基 DD/EDD 组内的 3/5 与常规同值，不重复出按钮），与 build.py 同构（M1/M2）
    if (!d || !DIFFS.length) return "";
    var LAB = { haz5p1: "5+", haz5p2: "5++", dd55: "5.5" };
    function dbtn(x, ariaPre) {
      var on = x.key === d.key;
      var lab = LAB[x.key] || String(x.level);
      var aria = ariaPre + " " + lab;
      return '<button class="bm-dbtn' + (on ? " is-on" : "") + '" type="button" data-diff-haz="' + esc(x.key) +
        '" aria-pressed="' + (on ? "true" : "false") + '" aria-label="' + esc(aria) +
        '" title="' + esc(x.name) + '">' + esc(lab) + "</button>";
    }
    var GROUPS = [
      ["常规", "常规难度", "风险", function (x) { return x.group === "haz"; }],
      ["深潜", "深潜难度", "深潜", function (x) { return x.key === "dd35"; }],
      ["精英", "精英深潜难度", "精英深潜", function (x) { return x.key === "dd45" || x.key === "dd55"; }]
    ];
    var grpHtml = "";
    GROUPS.forEach(function (g) {
      var btns = "";
      DIFFS.forEach(function (x) { if (g[3](x)) btns += dbtn(x, g[2]); });
      if (btns) grpHtml += '<div class="bm-diff__grp" role="group" aria-label="' + esc(g[1]) +
        '"><span class="bm-diff__lab">' + esc(g[0]) + '</span><span class="bm-diff__btns">' + btns + "</span></div>";
    });
    var pbtns = "";
    [1, 2, 3, 4].forEach(function (i) {
      var on = players === i;
      pbtns += '<button class="bm-dbtn' + (on ? " is-on" : "") + '" type="button" data-diff-players="' + i +
        '" aria-pressed="' + (on ? "true" : "false") + '" aria-label="' + i + ' 人" title="' + i + ' 人">' + i + "</button>";
    });
    return '<div class="bm-diff" data-bs-diff>' + grpHtml +
      '<div class="bm-diff__grp" role="group" aria-label="玩家人数"><span class="bm-diff__lab">人数</span>' +
      '<span class="bm-diff__btns">' + pbtns + "</span></div></div>";
  }
  // —— 生物数据面板（D-C19）：生命 / 伤害 / 弱点三行 + 伤害抗性子块，与 build.py _data_html 同构 ——
  var DMG_TYPE_ZH = {
    Melee: "近战", Explosive: "爆炸", Fire: "火焰", Cold: "冰霜",
    Poison: "毒性", Electric: "电击", Radiation: "辐射", Corrosive: "腐蚀",
    Piercing: "穿透", Radial: "范围伤害", Internal: "内部伤害", Blunt: "钝击"
  };
  function dmgFmt(v) {
    if (v >= 10) return String(Math.round(v));
    return String(Math.round(v * 100) / 100);
  }
  function dmgVal(a, d, players) {
    // 实时伤害 = 基础伤害 × enemyDamage[人数-1]；Cold 恒基准值（与 build.py _atks_html 同口径）
    var base = a.damage;
    if (a.damageType === "Cold") return base;
    var arr = (d && d.enemyDamage) || [];
    var mult = arr.length ? arr[Math.min(arr.length - 1, players - 1)] : 1;
    return base * mult;
  }
  function atksHtml(w, d, players) {
    var atks = w.attacks || [];
    if (!atks.length) return '<dd class="is-none" title="维基未记录攻击数值，即不会攻击">无</dd>';
    var out = "";
    atks.forEach(function (a) {
      if (typeof a.damage !== "number" || !isFinite(a.damage)) return;
      var cold = a.damageType === "Cold";
      var small = cold ? "<small>基准</small>" : "";
      out += '<span class="bm-data__atk"><span class="bm-data__atk-name">' +
        esc(a.nameZh || a.name || "—") + "</span><b>" + esc(dmgFmt(dmgVal(a, d, players))) + "</b>" + small +
        '<span class="bm-data__atk-type">' +
        esc(a.damageTypeZh || DMG_TYPE_ZH[a.damageType] || a.damageType || "—") + "</span></span>";
    });
    if (!out) return '<dd class="is-none" title="维基未记录攻击数值，即不会攻击">无</dd>';
    return '<dd class="bm-data__atks">' + out + "</dd>";
  }
  // —— 护甲行（D-C24，维基信息框 Armor 行口径）：与 build.py _armor_html 同构 ——
  function armorHtml(w) {
    var parts = w.armorParts || [];
    if (!parts.length) return '<dd><span class="is-none">维基暂无</span></dd>';
    var out = "";
    parts.forEach(function (p) {
      var loc = String(p.locZh || p.loc || "—").split("^").join(" · ");
      var items = '<span class="bm-data__loc">' + esc(loc) + "</span>";
      [["strength", "护甲强度"], ["hp", "护甲基础生命"]].forEach(function (kv) {
        var v = p[kv[0]];
        if (typeof v === "number" && isFinite(v)) {
          items += '<span class="bm-data__armor-attr"><small>' + kv[1] + "</small><b>" + esc(num(v)) + "</b></span>";
        }
      });
      var dm = p.dmgMult;
      if (typeof dm === "number" && isFinite(dm)) {
        var cls = dm === 0 ? ' class="is-zero"' : (dm < 1 ? ' class="is-down"' : "");
        items += '<span class="bm-data__armor-attr"><small>未破甲承伤</small><b' + cls + ">×" + esc(num(dm)) + "</b></span>";
      }
      out += '<span class="bm-data__armor">' + items + "</span>";
    });
    return '<dd class="bm-data__armors">' + out + "</dd>";
  }
  function dataHtml(c) {
    var d = diffByKey(diffHaz);
    var players = diffPlayers;
    var w = c.wiki || {};
    var cap = d
      ? '<p class="bm-data__cap">生物数据 <span data-diff-sum>' + esc(d.name) + " · " + players + " 人</span></p>"
      : '<p class="bm-data__cap">生物数据 <span>基础值 · 未计难度缩放</span></p>';
    var rows = [];
    var eff = effHp(c, d, players);
    if (eff) {
      var dd;
      if (eff.mult == null) dd = "<b>" + esc(hpFmt(eff.value)) + "</b><small>基础 " + esc(num(eff.base)) + " · 不缩放</small>";
      else dd = "<b>" + esc(hpFmt(eff.value)) + "</b><small>基础 " + esc(num(eff.base)) + " · ×" + fixed(eff.mult, 2) + "</small>";
      rows.push('<div class="is-wide" data-diff-hp><dt>生命</dt><dd>' + dd + "</dd></div>");
    } else {
      rows.push('<div class="is-wide" data-diff-hp><dt>生命</dt><dd class="is-none">—</dd></div>');
    }
    rows.push('<div class="is-wide" data-diff-dmg><dt>伤害</dt>' + atksHtml(w, d, players) + "</div>");
    var weakLoc = String(w.weakLocationZh || "").trim();
    var wm = w.weakMult;
    var ddW;
    if (weakLoc && typeof wm === "number" && isFinite(wm)) {
      ddW = '<span class="bm-data__loc">' + esc(weakLoc.split("^").join(" · ")) + '</span> <b class="bm-data__mult">×' + esc(num(wm)) + "</b>";
    } else if (weakLoc) {
      ddW = '<span class="bm-data__loc">' + esc(weakLoc.split("^").join(" · ")) + "</span>";
    } else {
      ddW = '<span class="is-none">维基暂无</span>';
    }
    rows.push('<div class="is-wide"><dt>弱点</dt><dd>' + ddW + "</dd></div>");
    rows.push('<div class="is-wide"><dt>护甲</dt>' + armorHtml(w) + "</div>");
    return '<section class="bm-data" data-bs-engine aria-label="生物数据">' + cap + diffControls(d, players) +
      '<dl class="bm-data__list">' + rows.join("") + "</dl>" + resHtml(c) + "</section>";
  }

  // —— 伤害抗性（官方维基 CreatureStats，D-C16）：与 build.py _res_html 同构 ——
  var RES_TYPES = [
    ["fire", "火焰"], ["frost", "冰霜"], ["explosive", "爆炸"], ["electricity", "电击"],
    ["melee", "近战"], ["radiation", "辐射"], ["poison", "毒性"], ["corrosive", "腐蚀"],
    ["piercing", "穿透"], ["radial", "范围伤害"]
  ];
  function resPct(v) {
    var n = Number(v);
    if (isNaN(n)) return String(v);
    if (Math.abs(n - Math.round(n)) < 1e-9) n = Math.round(n);
    return (n > 0 ? "+" : "") + n + "%";
  }
  function resHtml(c) {
    var w = c.wiki;
    if (!w) return "";
    var segs = [];
    (w.res || []).forEach(function (g) {
      var vals = g.values || {}, items = "";
      RES_TYPES.forEach(function (t) {
        if (!(t[0] in vals)) return;
        var v = vals[t[0]];
        var cls = v > 0 ? "is-res" : (v < 0 ? "is-weak" : "is-zero");
        items += '<li class="bm-res__item ' + cls + '"><span>' + esc(t[1]) + "</span><b>" + esc(resPct(v)) + "</b></li>";
      });
      if (!items) return;
      var lab = String(g.labelZh || g.label || "").trim();
      segs.push([lab, items]);
    });
    var body;
    if (segs.length) {
      body = segs.map(function (s) {
        return '<div class="bm-res__grp">' + (s[0] ? '<p class="bm-res__lab">' + esc(s[0]) + "</p>" : "") +
          '<ul class="bm-res__list">' + s[1] + "</ul></div>";
      }).join("");
    } else if (w.wiki === false) {
      body = '<p class="bm-res__none">官方维基暂未收录该生物，暂无伤害抗性数据。</p>';
    } else {
      body = '<p class="bm-res__none">无伤害抗性或易伤。</p>';
    }
    if (w.invuln) body += '<p class="bm-res__none">对未列出的伤害类型免疫。</p>';
    var src = w.page ? '（<a href="' + esc(w.page) + '" target="_blank" rel="noopener">词条 ↗</a>）' : "";
    var cap = '<p class="bm-res__cap">伤害抗性 <span>官方维基' + src + " · 正值为抗性（减伤），负值为易伤（增伤）</span></p>";
    return '<section class="bm-res" aria-label="伤害抗性">' + cap + body + "</section>";
  }

  function stage(c) {
    var w = c.wiki || {};
    var img = w.image || ("assets/img/cre-" + c.id + ".png");
    var iw = w.w || 1024, ih = w.h || 256;
    var local = w.wiki === false;
    var cap = local ? "官方维基暂未收录 · 本地离线渲染图（无动画绑定姿态）"
      : "游戏模型图 · 来源：Deep Rock Galactic Wiki";
    return '<figure class="bm-stage"><div class="bm-stage__pic"><img' + (local ? ' class="is-plate"' : "") +
      ' src="' + esc(img) + '" alt="' + esc(c.name) + (local ? " 离线渲染图" : " 模型图") +
      '" width="' + iw + '" height="' + ih + '"></div>' +
      '<figcaption class="bm-stage__cap">' + esc(cap) + "</figcaption></figure>";
  }

  // —— 被动生物标注（D-C25）：维基 Creatures 页 Passive Creatures 两类，与 build.py creature_main_html 同构 ——
  var PASSIVE_SPECIES_ZH = {
    "Beneficial Critter": "有益生物（击伤或击杀时掉落资源）",
    "Neutral Critter": "中立生物（无害，不主动攻击）"
  };
  function passiveTag(c) {
    if (!c.passive) return "";
    var sp = String(((c.wiki || {}).species) || "");
    var tip = "被动生物 · " + (PASSIVE_SPECIES_ZH[sp] || "不主动攻击");
    return '<em class="bm-tag" title="' + esc(tip) + '">被动</em>';
  }
  // —— 简介卡「特殊机制」块（D-C26）：与 build.py _mech_html 同构 ——
  function mechHtml(w) {
    var txt = String((w || {}).specialZh || "").trim();
    if (!txt) return "";
    return '<section class="bm-mech" aria-label="特殊机制">' +
      '<p class="bm-mech__cap"><span class="bm-mech__ico" aria-hidden="true"></span>特殊机制</p>' +
      '<p class="bm-mech__text">' + esc(txt) + "</p></section>";
  }
  function render(c) {
    var desc = c.desc || "官方简体中文语言包尚未收录该条目的图鉴文案。";
    return '<article class="bsmain__inner">' +
      '<header class="bm-title"><h2><span>' + esc(c.familyZh) + "</span>" + esc(c.name) + passiveTag(c) + "</h2></header>" +
      stage(c) +
      '<div class="bm-lower"><div class="bm-col">' +
      dataHtml(c) +
      "</div>" +
      '<div class="bm-desc"><p class="bm-desc__cap">图鉴描述</p>' +
      '<p class="bm-desc__text">' + esc(desc) + "</p>" + mechHtml(c.wiki) + "</div>" +
      "</div></article>";
  }

  // —— 难度档 / 人数切换：只重绘「生物数据」面板（data-bs-engine 即整个 .bm-data），不动主视觉 ——
  var currentId = null;
  function wireDiff() {
    var box = main.querySelector("[data-bs-diff]");
    if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll("[data-diff-haz]"), function (b) {
      b.addEventListener("click", function () {
        diffHaz = b.getAttribute("data-diff-haz");
        saveDiff();
        refreshEngine();
      });
    });
    Array.prototype.forEach.call(box.querySelectorAll("[data-diff-players]"), function (b) {
      b.addEventListener("click", function () {
        diffPlayers = parseInt(b.getAttribute("data-diff-players"), 10) || 1;
        saveDiff();
        refreshEngine();
      });
    });
  }
  function refreshEngine() {
    var c = byId[currentId];
    var eng = main.querySelector("[data-bs-engine]");
    if (!c || !eng) return;
    eng.outerHTML = dataHtml(c);
    wireDiff();
  }

  function reveal(b) {
    var list = root.querySelector(".bslist");
    if (!list) return;
    var lr = list.getBoundingClientRect(), br = b.getBoundingClientRect();
    if (window.matchMedia && window.matchMedia("(max-width: 900px)").matches) {
      if (br.left < lr.left || br.right > lr.right) list.scrollLeft += br.left - lr.left - 8;
    } else if (br.top < lr.top || br.bottom > lr.bottom) {
      list.scrollTop += br.top - lr.top - 8;
    }
  }
  // 窄轨展开后把选中项滚回视野；不重建 DOM、不调用 select()
  if (window.addEventListener) {
    window.addEventListener("drg:rail:expanded", function (e) {
      if (!e.detail || e.detail.grid !== root.querySelector(".bs-grid")) return;
      var on = root.querySelector(".bsitem.is-on");
      if (on) requestAnimationFrame(function () { reveal(on); });
    });
  }

  function select(id, push) {
    var c = byId[id];
    if (!c) return;
    currentId = id;
    items.forEach(function (b) {
      var on = b.getAttribute("data-cre") === id;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      if (on) reveal(b);
    });
    main.innerHTML = render(c);
    wireDiff();
    if (push && window.history && history.replaceState) {
      try { history.replaceState(null, "", "#cre-" + id); } catch (e) { /* file:// 下忽略 */ }
    }
  }

  items.forEach(function (b) {
    b.addEventListener("click", function () {
      select(b.getAttribute("data-cre"), true);
    });
  });

  // 初始定位：支持从搜索/外链直达某只生物
  var initItem = root.querySelector(".bsitem.is-on");
  if (initItem && byId[initItem.getAttribute("data-cre")]) {
    // 服务端按默认档（风险 1 · 1 人）渲染；套用 URL / 本地保存的风险档与人数
    currentId = initItem.getAttribute("data-cre");
    main.innerHTML = render(byId[currentId]);
    wireDiff();
  }
  function fromHash() {
    var h = "";
    try { h = decodeURIComponent(location.hash || ""); } catch (e) { h = location.hash || ""; }
    if (h.indexOf("#cre-") === 0) {
      var id = h.slice(5);
      if (byId[id]) {
        var go = function () {
          select(id, false);
          setTimeout(function () { window.scrollTo(0, 0); }, 0);
        };
        // 深链命中有效条目：若左栏收起则先展开（不写回 drg-rail 偏好），
        // 等 grid 210ms 过渡结束、布局稳定后再 reveal()，否则取到过渡中的错位置
        if (window.DRGRail && window.DRGRail.ensureExpanded) window.DRGRail.ensureExpanded(root.querySelector(".bs-grid"), go);
        else go();
      }
    }
  }
  window.addEventListener("hashchange", fromHash);
  fromHash();
})();

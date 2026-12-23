/* 伤害和buff交互：左栏风险置顶（1）+ 三组扁平（伤害与机制 9 / 状态效果 11 / 环境与自身 7），共 28 篇合页。
   数据来自 #damage-data（build.py 注入）；条目由本脚本按数据渲染，与 build.py damage_entry_html 同构。
   深链：canonical 用条目 hash（如 #st-onfire、#mech-scaling）；旧 #dmg-/#mech-/#st- 锚点映射到合页内同名 h3。 */
(function () {
  var root = document.querySelector("[data-db]");
  var dataEl = document.getElementById("damage-data");
  if (!root || !dataEl) return;
  var DATA;
  try { DATA = JSON.parse(dataEl.textContent); } catch (e) { return; }

  var entries = DATA.entries || [];
  var byHash = {};
  var aliasToKey = {};
  entries.forEach(function (e) {
    byHash[e.hash] = e;
    (e.aliases || []).forEach(function (a) { aliasToKey[a] = e.hash; });
  });
  var groupLabels = {};
  (DATA.groups || []).forEach(function (g) { groupLabels[g.key] = g.label; });

  var main = root.querySelector("[data-db-main]");
  var items = Array.prototype.slice.call(root.querySelectorAll(".rsitem"));
  var currentKey = entries.length ? entries[0].hash : "";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function fmt(n) {
    var v = Number(n);
    return isFinite(v) ? v.toFixed(2) : "—";
  }

  function tagClass(group) {
    return group === "status" ? "is-status" : group === "env" ? "is-type" : group === "risk" ? "is-risk" : "is-mech";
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
  function srcUrl(s) {
    return "https://deeprockgalactic.wiki.gg/wiki/" + String(s || "Damage").replace(/^wiki\.gg\//, "");
  }
  function srcLabel(s) {
    var t = String(s || "Damage").replace(/^wiki\.gg\//, "");
    return t.indexOf("#") >= 0 ? t.split("#")[1].replace(/_/g, " ") : t;
  }
  function srcHtml(item) {
    var ss = (item.sources && item.sources.length) ? item.sources : ["Damage"];
    if (ss.length === 1) {
      return '<p class="rm-src">数据来源：<a href="' + esc(srcUrl(ss[0])) +
        '" target="_blank" rel="noopener">官方维基 ↗</a></p>';
    }
    var links = ss.map(function (s) {
      return '<a href="' + esc(srcUrl(s)) + '" target="_blank" rel="noopener">' + esc(srcLabel(s)) + " ↗</a>";
    }).join(" / ");
    return '<p class="rm-src">数据来源：官方维基 ' + links + "</p>";
  }

  function weaponsHtml(item) {
    var ws = item.weapons || [];
    if (!ws.length) return "";
    var chips = ws.map(function (w) {
      return '<a class="db-chip db-chip--src" href="weapon-bench.html">' + esc(w) + "</a>";
    }).join(" ");
    return '<section class="db-rel"><p class="db-rel__cap">常见来源</p>' +
      '<div class="db-rel__body"><div class="db-rel__line">' + chips + "</div></div></section>";
  }

  function refsHtml(item) {
    var allRefs = DATA.creatureRefs || {};
    var blocks = [];
    (item.refTypes || []).forEach(function (rt) {
      var refs = allRefs[rt.id];
      if (!refs) return;
      var res = refs.res || [], weak = refs.weak || [], st = refs.stateful || [];
      if (!res.length && !weak.length && !st.length) return;
      function line(lab, list, cls) {
        if (!list.length) return "";
        var chips = list.map(function (c) {
          return '<a class="db-chip ' + cls + '" href="creature-bestiary.html#cre-' + esc(c.id) + '">' +
            esc(c.name) + "</a>";
        }).join(" ");
        return '<div class="db-rel__line"><span class="db-rel__lab">' + esc(lab) + "</span>" + chips + "</div>";
      }
      blocks.push('<section class="db-rel"><p class="db-rel__cap">抗性 / 弱点生物 <span>' +
        esc(rt.label || "") + " · 取自生物图鉴</span></p>" +
        '<div class="db-rel__body">' +
        line("抗性", res, "db-chip--res") +
        line("弱点", weak, "db-chip--weak") +
        line("随形态变化", st, "db-chip--stateful") +
        "</div></section>");
    });
    return blocks.join("");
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
      " 人。友军伤害与环境伤害只随风险等级变化，不随人数变化；抗性列是敌人有效生命的倍率（受到的伤害除以该值）。";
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
    if (!box || box._bound) return;
    box._bound = true;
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

  function renderEntry(item) {
    var group = item.group || "";
    var body = '<section class="rm-info">' +
      '<div class="db-long">' + item.body + "</div></section>";
    var scale = item.id === "scaling" ? scalePanelHtml(DATA.scaling || {}) : "";
    var src = srcHtml(item);
    var side = weaponsHtml(item) + refsHtml(item);
    var inner;
    if (scale) {
      inner = '<div class="rsb rsb--wide">' + body + scale + src + "</div>";
    } else if (side) {
      inner = '<div class="rmdual"><div class="rmdual__main">' + body + src + '</div>' +
        '<aside class="rmdual__side">' + side +
        '<nav class="rmtoc" data-rmtoc aria-label="本篇目录" hidden></nav></aside></div>';
    } else {
      inner = '<div class="rsb">' + body + src + "</div>";
    }
    return '<article class="rsmain__inner">' +
      '<header class="rm-title"><h2>' + esc(item.zh) + "<span>" + esc(item.en) + "</span></h2>" +
      '<span class="rm-type ' + tagClass(group) + '">' + esc(groupLabels[group] || "") + "</span></header>" +
      stageHtml(item) + inner +
      "</article>";
  }

  function reveal(b) {
    var list = root.querySelector(".rslist");
    if (!list || !b) return;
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

  function select(hashKey, push) {
    var item = byHash[hashKey];
    if (!item) return;
    main.innerHTML = renderEntry(item);
    currentKey = hashKey;
    if (item.id === "scaling") bindScale(main);
    items.forEach(function (b) {
      var on = b.getAttribute("data-db") === hashKey;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      if (on) reveal(b);
    });
    if (push && window.history && history.replaceState) {
      try { history.replaceState(null, "", "#" + hashKey); } catch (e) { /* file:// 下忽略 */ }
    }
  }

  items.forEach(function (b) {
    b.addEventListener("click", function () {
      var k = b.getAttribute("data-db");
      select(k, true);
      setTimeout(function () { window.scrollTo({ top: 0, left: 0, behavior: "instant" }); }, 0);
    });
  });

  function scrollFor(anchorId) {
    // 全局 html{scroll-behavior:smooth} 会让 behavior:"auto" 变成动画；锚点直达须瞬移，避免被中途位置误导
    var y = 0;
    if (anchorId) {
      var el = document.getElementById(anchorId);
      if (el) y = Math.max(0, window.pageYOffset + el.getBoundingClientRect().top - 72);
    }
    window.scrollTo({ top: y, left: 0, behavior: "instant" });
  }

  function deepLink(hashKey, anchorId) {
    var go = function () {
      select(hashKey, false);
      scrollFor(anchorId);
      setTimeout(function () { scrollFor(anchorId); }, 80);
    };
    if (window.DRGRail && window.DRGRail.ensureExpanded) window.DRGRail.ensureExpanded(root.querySelector(".rs-grid"), go);
    else go();
  }

  function fromHash() {
    var h = "";
    try { h = decodeURIComponent(location.hash || ""); } catch (e) { h = location.hash || ""; }
    if (!h || h.charAt(0) !== "#") return;
    var body = h.slice(1);
    var key = byHash[body] ? body : (aliasToKey[body] || "");
    if (!key) return;
    var anchorId = aliasToKey[body] ? body : null;
    if (key === currentKey && main.querySelector(".rsmain__inner")) {
      // 已经在目标合页内（如页内术语链接跳到「火焰伤害」小节），只滚到锚点，不重绘 DOM
      scrollFor(anchorId);
      return;
    }
    deepLink(key, anchorId);
  }
  window.addEventListener("hashchange", fromHash);
  fromHash();
})();

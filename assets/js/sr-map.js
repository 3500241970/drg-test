/* 太空钻台分区图（D-SRM）：矿工手册原图 + 五色分区热区 + 16 个设施点位。
   数据来自 #spacerig-data 的 map 字段（build.py 注入 gameimage/sr-map.json）；
   点击设施通过 window.Spacerig.open(id) 切到下方图鉴条目，点击分区在侧栏列出该区全部条目。 */
(function () {
  "use strict";
  var root = document.querySelector("[data-srmap]");
  var dataEl = document.getElementById("spacerig-data");
  if (!root || !dataEl) return;
  var DATA;
  try { DATA = JSON.parse(dataEl.textContent); } catch (e) { return; }
  var MAP = DATA.map || {};
  if (!MAP.zones || !MAP.zones.length) return;
  var entries = DATA.entries || [];
  var groups = DATA.groups || [];
  var W = MAP.width || 1290, H = MAP.height || 1000;

  var byId = {}, groupMeta = {}, byGroup = {};
  groups.forEach(function (g) { groupMeta[g.key] = g; byGroup[g.key] = []; });
  entries.forEach(function (e) {
    byId[e.id] = e;
    if (!byGroup[e.group]) byGroup[e.group] = [];
    byGroup[e.group].push(e);
  });

  // 分区强调色：图上五色来自 sr-map.json；公共区与「其他」不填色，用米白 / 灰
  var ZONE_STYLE = {
    communal: { color: "#e6d6b3", stroke: "#e6d6b3" },
    misc: { color: "#9a8f7c", stroke: "#9a8f7c" }
  };
  MAP.zones.forEach(function (z) { ZONE_STYLE[z.key] = { color: z.color, stroke: z.stroke || z.color }; });
  // 面板里的分区顺序（与左栏分组一致，其他与彩蛋垫底）
  var ZONE_ORDER = ["communal", "equipment", "mission", "trade", "leisure", "deepdive", "misc"];

  var stage = root.querySelector("[data-srmap-stage]");
  var panel = root.querySelector("[data-srmap-panel]");
  if (!stage || !panel) return;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function iconHtml(e) {
    if (e.icon) return '<img src="assets/' + esc(e.icon) + '" alt="" width="30" height="30" draggable="false">';
    return '<span class="srm-glyph" aria-hidden="true">' + esc(e.glyph || String(e.zh || "?").charAt(0)) + "</span>";
  }

  // —— 地图舞台 ——
  var zonesSvg = MAP.zones.map(function (z) {
    return '<path class="srm-zone" data-srm-zone="' + esc(z.key) + '" style="--zc:' +
      esc(z.stroke || z.color) + '" d="' + esc(z.path) + '"></path>';
  }).join("");
  var pinsHtml = (MAP.pins || []).map(function (p) {
    var e = byId[p.id];
    if (!e) return "";
    return '<button class="srm-pin" type="button" data-srm-pin="' + esc(p.id) + '"' +
      ' style="left:' + (p.x / W * 100).toFixed(3) + "%;top:" + (p.y / H * 100).toFixed(3) + '%"' +
      ' aria-label="' + esc(e.zh) + '" title="' + esc(e.zh) + '">' + iconHtml(e) + "</button>";
  }).join("");

  stage.innerHTML =
    '<img class="srm-bg" src="' + esc(MAP.bg) + '" alt="太空钻台矿工手册平面图" width="' + W + '" height="' + H + '" draggable="false">' +
    '<svg class="srm-svg" viewBox="0 0 ' + W + " " + H + '" aria-hidden="true" focusable="false">' + zonesSvg + "</svg>" +
    '<div class="srm-pins">' + pinsHtml + "</div>";

  // —— 侧栏面板 ——
  function legendPanel() {
    var rows = ZONE_ORDER.filter(function (k) { return (byGroup[k] || []).length; }).map(function (key) {
      var g = groupMeta[key] || {};
      var z = ZONE_STYLE[key] || { color: "#d8c8a8", stroke: "#d8c8a8" };
      return '<li><button class="srm-leg" type="button" data-srm-zone-btn="' + esc(key) +
        '" style="--zc:' + esc(z.stroke) + '"><i aria-hidden="true"></i><b>' + esc(g.label || key) +
        "</b><small>" + (byGroup[key] || []).length + " 条</small></button></li>";
    }).join("");
    return '<h3 class="srm-panel__title">站内分区<span>' + (MAP.pins || []).length + " 个设施点位</span></h3>" +
      '<p class="srm-panel__sum">公共区在图上以米白描边表示，其余五区各有一种颜色。点分区名或图上色块，列出该区全部条目。</p>' +
      '<ul class="srm-legend">' + rows + "</ul>" +
      '<button class="srm-reset srm-reset--lead" type="button" data-srm-go="overview">钻台分区导览 →</button>';
  }

  function zonePanel(key) {
    var g = groupMeta[key] || {};
    var z = ZONE_STYLE[key] || { color: "#d8c8a8", stroke: "#d8c8a8" };
    var list = (byGroup[key] || []).map(function (e) {
      return '<li><button class="srm-item" type="button" data-srm-go="' + esc(e.id) + '">' +
        iconHtml(e) + "<span><b>" + esc(e.zh) + "</b><small>" + esc(e.summary) + "</small></span></button></li>";
    }).join("");
    return '<h3 class="srm-panel__title" style="--zc:' + esc(z.stroke) + '"><i class="srm-dot" aria-hidden="true"></i>' +
      esc(g.label || key) + (g.en ? "<span>" + esc(g.en) + "</span>" : "") + "</h3>" +
      (g.desc ? '<p class="srm-panel__sum">' + esc(g.desc) + "</p>" : "") +
      '<ul class="srm-list">' + list + "</ul>" +
      '<button class="srm-reset" type="button" data-srm-reset>← 返回全部分区</button>';
  }

  function pinPanel(id) {
    var e = byId[id];
    if (!e) return legendPanel();
    var facts = (e.facts || []).slice(0, 2).map(function (r) {
      return '<div><dt>' + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd></div>";
    }).join("");
    return '<h3 class="srm-panel__title">' + esc(e.zh) + "<span>" + esc(e.en) + "</span></h3>" +
      '<p class="srm-panel__sum">' + esc(e.summary) + "</p>" +
      (facts ? '<dl class="srm-facts">' + facts + "</dl>" : "");
  }

  // —— 状态 ——
  var stickyZone = null;   // 点击分区后的固定态
  var hoverPin = null;     // 悬停 / 聚焦的点位预览
  var hoverZone = null;    // 悬停分区（只高亮，不改面板）
  var hoverCap = !!(window.matchMedia && window.matchMedia("(hover: hover)").matches);

  function pins() { return Array.prototype.slice.call(stage.querySelectorAll("[data-srm-pin]")); }
  function zonePaths() { return Array.prototype.slice.call(stage.querySelectorAll("[data-srm-zone]")); }

  function mark() {
    zonePaths().forEach(function (p) {
      var k = p.getAttribute("data-srm-zone");
      p.classList.toggle("is-on", stickyZone === k);
      p.classList.toggle("is-hover", hoverZone === k);
    });
    pins().forEach(function (b) {
      var id = b.getAttribute("data-srm-pin");
      var e = byId[id] || {};
      b.classList.toggle("is-active", hoverPin === id || (stickyZone != null && e.group === stickyZone));
      b.classList.toggle("is-lit", (hoverZone != null && e.group === hoverZone) || (stickyZone != null && e.group === stickyZone));
    });
  }

  function renderPanel() {
    if (hoverPin) panel.innerHTML = pinPanel(hoverPin);
    else if (stickyZone) panel.innerHTML = zonePanel(stickyZone);
    else panel.innerHTML = legendPanel();
    root.setAttribute("data-srm-state", hoverPin ? "pin:" + hoverPin : stickyZone ? "zone:" + stickyZone : "legend");
  }

  function sync() {
    mark();
    renderPanel();
  }

  function go(id) {
    if (window.Spacerig && window.Spacerig.open) window.Spacerig.open(id);
    else location.hash = "#fac-" + id;
  }

  function selectZone(key) {
    if (!groupMeta[key]) return;
    stickyZone = stickyZone === key ? null : key;
    hoverPin = null;
    sync();
  }

  // —— 事件 ——
  stage.addEventListener("pointerover", function (e) {
    if (!hoverCap) return;
    var pin = e.target.closest ? e.target.closest("[data-srm-pin]") : null;
    if (pin) {
      var id = pin.getAttribute("data-srm-pin");
      if (hoverPin !== id) { hoverPin = id; hoverZone = null; sync(); }
      return;
    }
    var zone = e.target.closest ? e.target.closest("[data-srm-zone]") : null;
    if (zone) {
      var k = zone.getAttribute("data-srm-zone");
      if (hoverPin !== null || hoverZone !== k) { hoverPin = null; hoverZone = k; sync(); }
      return;
    }
    if (hoverPin !== null || hoverZone !== null) {
      hoverPin = null; hoverZone = null; sync();
    }
  });
  stage.addEventListener("pointerleave", function () {
    if (!hoverCap) return;
    if (hoverPin !== null || hoverZone !== null) { hoverPin = null; hoverZone = null; sync(); }
  });
  stage.addEventListener("focusin", function (e) {
    var pin = e.target.closest ? e.target.closest("[data-srm-pin]") : null;
    if (pin) { hoverPin = pin.getAttribute("data-srm-pin"); hoverZone = null; sync(); }
  });
  stage.addEventListener("focusout", function () {
    if (hoverPin !== null) { hoverPin = null; hoverZone = null; sync(); }
  });
  stage.addEventListener("click", function (e) {
    var pin = e.target.closest ? e.target.closest("[data-srm-pin]") : null;
    if (pin) { go(pin.getAttribute("data-srm-pin")); return; }
    var zone = e.target.closest ? e.target.closest("[data-srm-zone]") : null;
    if (zone) {
      hoverPin = null; hoverZone = null;
      selectZone(zone.getAttribute("data-srm-zone"));
    }
  });
  panel.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target.closest("button") : null;
    if (!t) return;
    var zbtn = t.getAttribute("data-srm-zone-btn");
    var goId = t.getAttribute("data-srm-go");
    if (zbtn) { hoverPin = null; stickyZone = null; selectZone(zbtn); return; }
    if (goId) { go(goId); return; }
    if (t.hasAttribute("data-srm-reset")) { stickyZone = null; hoverPin = null; sync(); }
  });

  sync();
})();
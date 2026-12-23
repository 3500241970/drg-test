/* 霍克斯星交互地图共享组件（D-HM3～D-HM7）。
   数据由 build.py 内联注入；本文件只负责 SVG 渲染、速览面板与两级点按。
   地形页：桌面悬停/聚焦预览，单击区块直接进 #bio-<id>；触屏首次点按选中，再次进入。
   首页：纯分流，区块直接跳 terrain-and-resources.html#bio-<id>。 */
(function () {
  "use strict";

  var SVG_NS = "http://www.w3.org/2000/svg";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function depthText(d) {
    if (d == null || isNaN(Number(d))) return "待核";
    return Number(d) + " m";
  }

  function sortedByDepth(biomes) {
    return biomes.slice().sort(function (a, b) { return Number(b.depth || 0) - Number(a.depth || 0); });
  }

  function defaultPanel(data) {
    var sorted = sortedByDepth(data.biomes || []);
    var shallow = sorted[0];
    var deep = sorted[sorted.length - 1];
    return '<p class="hxm-panel__kicker">HOXXES SCAN MAP</p>' +
      "<h3>霍克斯星星图</h3>" +
      '<p class="hxm-panel__sum">11 个生态区始终全亮。桌面将指针移到区块上查看速览，点击进入完整地形词条；' +
      "手机第一次点按选中，再次点按或使用下方按钮进入。</p>" +
      '<dl class="hxm-facts">' +
      '<div class="hxm-fact"><dt>最浅着陆</dt><dd>' + esc(shallow ? shallow.zh : "—") +
      "<small>" + depthText(shallow && shallow.depth) + "</small></dd></div>" +
      '<div class="hxm-fact"><dt>最深着陆</dt><dd class="hxm-depth--deep">' + esc(deep ? deep.zh : "—") +
      "<small>" + depthText(deep && deep.depth) + "</small></dd></div>" +
      "</dl>" +
      '<p class="hxm-panel__note">深度为平均着陆深度；游戏内灰显来自半小时轮换与扫描范围，本图不模拟实时服务器状态。' +
      '机制核证自 <a href="https://deeprockgalactic.wiki.gg/wiki/Hoxxes" target="_blank" rel="noopener">官方维基 Hoxxes</a>。</p>';
  }

  function biomePanel(b, href) {
    var tags = (b.hazards || []).map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("");
    var ore = "";
    if (b.oreRich || b.orePoor) {
      ore = '<div class="hxm-fact"><dt>熔炼矿</dt><dd>' +
        (b.oreRich ? "富集：" + esc(b.oreRich) : "") +
        (b.orePoor ? "<small>稀少：" + esc(b.orePoor) + "</small>" : "") +
        "</dd></div>";
    }
    return '<p class="hxm-panel__kicker">BIOME / ' + esc(b.en || "") + "</p>" +
      "<h3>" + esc(b.zh) + "</h3>" +
      (b.summary ? '<p class="hxm-panel__sum">' + esc(b.summary) + "</p>" : "") +
      (tags ? '<div class="hxm-tags">' + tags + "</div>" : "") +
      '<dl class="hxm-facts">' +
      '<div class="hxm-fact"><dt>着陆深度</dt><dd class="' + (Number(b.depth) <= -2000 ? "hxm-depth--deep" : "") + '">' +
      depthText(b.depth) + "</dd></div>" +
      ore +
      "</dl>" +
      '<a class="hxm-cta btn btn--primary" href="' + esc(href) + '">进入完整词条 →</a>' +
      '<p class="hxm-panel__note">再次点击当前区块也可进入；生态区长文含生物、地形特征、矿石与冷知识。</p>';
  }

  function zoneHref(mode, base, id) {
    var hash = "#bio-" + id;
    return mode === "home" ? base + hash : hash;
  }

  function mount(container, data, options) {
    if (!container || !data || !Array.isArray(data.biomes) || !data.biomes.length) return null;
    options = options || {};
    var mode = container.getAttribute("data-hxm-mode") || options.mode || "guide";
    var base = container.getAttribute("data-hxm-base") || options.base || "";
    var byId = {};
    data.biomes.forEach(function (b) { byId[b.id] = b; });

    container.classList.add("hxm", "hxm--" + mode);
    var svgW = data.width || 2048;
    var svgH = data.height || 1024;
    var bg = data.bg ? "assets/" + data.bg.replace(/^assets\//, "") : "";

    var regions = (data.regions || []).map(function (r) {
      return '<path class="hxm-region" d="' + esc(r.path) + '"></path>';
    }).join("");
    var zones = data.biomes.map(function (b) {
      var href = zoneHref(mode, base, b.id);
      return '<a class="hxm-zone" data-hxm-zone="' + esc(b.id) + '" href="' + esc(href) +
        '" style="--hxc:' + esc(b.color || "#d9a84e") + '" aria-label="' + esc(b.zh) + '">' +
        '<path class="hxm-shape" d="' + esc(b.path) + '"><title>' + esc(b.zh) + "</title></path>" +
        '<text class="hxm-label" x="' + b.cx + '" y="' + b.cy + '">' + esc(b.zh) + "</text></a>";
    }).join("");
    var chips = data.biomes.map(function (b) {
      var href = zoneHref(mode, base, b.id);
      return '<a class="hxm-chip" data-hxm-zone="' + esc(b.id) + '" href="' + esc(href) +
        '" style="--hxc:' + esc(b.color || "#d9a84e") + '">' + esc(b.zh) + "</a>";
    }).join("");

    container.innerHTML =
      '<div class="hxm__stage">' +
      '<svg class="hxm__svg" viewBox="0 0 ' + svgW + " " + svgH +
      '" role="img" aria-label="霍克斯星 11 个生态区交互地图">' +
      (bg ? '<image class="hxm__bg" href="' + esc(bg) + '" x="0" y="0" width="' + svgW + '" height="' + svgH + '"></image>' : "") +
      (data.outlinePath ? '<path class="hxm-outline" d="' + esc(data.outlinePath) + '"></path>' : "") +
      regions + zones +
      "</svg>" +
      '<nav class="hxm-chips" aria-label="生态区名称选择">' + chips + "</nav>" +
      "</div>" +
      (mode === "guide" ? '<aside class="hxm-panel" data-hxm-panel aria-live="polite"></aside>' : "");

    var panel = container.querySelector("[data-hxm-panel]");
    var stickyId = null;
    var hoverSupported = window.matchMedia && window.matchMedia("(hover: hover)").matches;

    function hrefFor(id) { return zoneHref(mode, base, id); }
    function renderPanel(id) {
      if (!panel) return;
      var b = id ? byId[id] : null;
      panel.innerHTML = b ? biomePanel(b, hrefFor(id)) : defaultPanel(data);
      // 默认态标记：D-SRM 起地形页把星图置顶，外层已有「霍克斯星地图 HOXXES」标题，侧栏默认态不再重复大标题
      if (b) panel.removeAttribute("data-hxm-default");
      else panel.setAttribute("data-hxm-default", "1");
    }
    function mark(id) {
      container.querySelectorAll("[data-hxm-zone]").forEach(function (node) {
        var on = node.getAttribute("data-hxm-zone") === id;
        node.classList.toggle("is-active", on);
        if (on) node.setAttribute("aria-current", "true");
        else node.removeAttribute("aria-current");
      });
    }
    function preview(id) {
      if (!panel) return;
      mark(id);
      renderPanel(id);
    }
    function resetPreview() {
      if (!panel) return;
      mark(stickyId);
      renderPanel(stickyId);
    }

    renderPanel(null);

    container.addEventListener("pointerover", function (e) {
      if (!hoverSupported || mode !== "guide") return;
      var z = e.target.closest("[data-hxm-zone]");
      if (z) preview(z.getAttribute("data-hxm-zone"));
    });
    container.addEventListener("pointerleave", function () {
      if (hoverSupported && mode === "guide") resetPreview();
    });
    container.addEventListener("focusin", function (e) {
      if (mode !== "guide") return;
      var z = e.target.closest("[data-hxm-zone]");
      if (z) preview(z.getAttribute("data-hxm-zone"));
    });
    container.addEventListener("focusout", function () {
      if (mode === "guide") resetPreview();
    });

    // 触屏无 hover：第一次点按只选中并出面板，第二次点同一区块才按链接跳转。
    // 首页是跨页分流，不做两级拦截。
    if (mode === "guide") {
      container.addEventListener("click", function (e) {
        var z = e.target.closest("[data-hxm-zone]");
        if (!z) return;
        var id = z.getAttribute("data-hxm-zone");
        var coarse = window.matchMedia && window.matchMedia("(hover: none)").matches;
        if (coarse && stickyId !== id) {
          e.preventDefault();
          stickyId = id;
          mark(id);
          renderPanel(id);
        }
      });
    }

    var api = {
      select: function (id, sticky) {
        if (!byId[id]) return;
        if (sticky !== false) stickyId = id;
        mark(id);
        renderPanel(id);
      },
      reset: function () {
        stickyId = null;
        mark(null);
        renderPanel(null);
      }
    };
    container._hoxxesMap = api;
    return api;
  }

  function bootAuto() {
    document.querySelectorAll("[data-hxm-auto]").forEach(function (el) {
      if (el._hoxxesMap) return;
      var scriptId = el.getAttribute("data-hxm-src") || "hoxxes-data";
      var script = document.getElementById(scriptId);
      if (!script) return;
      try {
        mount(el, JSON.parse(script.textContent));
      } catch (err) { /* 数据异常时保留静态标题与入口，不阻塞页面 */ }
    });
  }

  window.HoxxesMap = { mount: mount };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootAuto);
  } else {
    bootAuto();
  }
})();

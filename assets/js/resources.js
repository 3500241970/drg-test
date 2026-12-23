/* 地形和资源图鉴交互：左栏（地形机制 + 生态区 11 条 + 四组资源 14 条）+ 右栏 Wiki 式长文。
   数据来自 #resource-data（build.py 注入）；正文 body 为受信任 HTML，与 build.py 服务端渲染同构。
   深链：#mech / #bio-<id> / #res-<id>（D-TR9）。 */
(function () {
  var root = document.querySelector("[data-rs]");
  var dataEl = document.getElementById("resource-data");
  if (!root || !dataEl) return;
  var DATA;
  try { DATA = JSON.parse(dataEl.textContent); } catch (e) { return; }
  var byId = {};
  (DATA.entries || []).forEach(function (e) { byId[e.id] = e; });
  var byBio = {};
  (DATA.biomes || []).forEach(function (b) { byBio[b.id] = b; });
  var MECH = DATA.mech || {};
  var MAP = DATA.map || null;

  var main = root.querySelector("[data-rs-main]");
  var items = Array.prototype.slice.call(root.querySelectorAll(".rsitem"));

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  var GROUP_LABEL = {};
  (DATA.groups || []).forEach(function (g) { GROUP_LABEL[g.key] = g.label; });
  var GROUP_TYPE_CLASS = { basic: "is-basic", smelting: "is-smelting", hops: "is-hops", special: "is-special" };

  function chips(list, cls) {
    if (!list || !list.length) return "<em>—</em>";
    return list.map(function (n) { return '<span class="chip ' + (cls || "") + '">' + esc(n) + "</span>"; }).join(" ");
  }
  function srcHtml(source, fallback) {
    return '<p class="rm-src">数据来源：<a href="https://deeprockgalactic.wiki.gg/wiki/' +
      esc(String(source || fallback).replace(/^wiki\.gg\//, "")) +
      '" target="_blank" rel="noopener">官方维基 ↗</a></p>';
  }
  function titleHtml(en, zh, tag, cls) {
    return '<header class="rm-title"><h2>' + esc(zh) + "<span>" + esc(en) + "</span></h2>" +
      '<span class="rm-type ' + (cls || "") + '">' + esc(tag) + "</span></header>";
  }
  function stageHtml(icon, summary) {
    return '<div class="rm-stage"><img src="assets/' + esc(icon) + '" alt="" width="72" height="72">' +
      '<div class="rm-sum"><p>' + esc(summary) + "</p></div></div>";
  }
  // 生态区没有独立图标文件：用该区强调色的六边形徽记（与左栏一致）
  var HEX_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">' +
    '<path d="M12 2.8l7.6 4.4v9.6L12 21.2l-7.6-4.4V7.2z"/>' +
    '<path d="M12 7.4l3.8 2.2v4.8L12 16.6l-3.8-2.2V9.6z" fill="currentColor" stroke="none"/></svg>';
  function biomeStage(b) {
    return '<div class="rm-stage"><span class="rm-stage__ico" style="color:' + esc(b.color || "#8a7654") +
      '" aria-hidden="true">' + HEX_SVG + "</span>" +
      '<div class="rm-sum"><p>' + esc(b.summary || b.blurb || "") + "</p></div></div>";
  }
  function bodyHtml(item) {
    return item && item.body ? '<div class="wl">' + item.body + "</div>" : "";
  }

  function dualHtml(mainHtml, sideHtml) {
    return '<div class="rmdual"><div class="rmdual__main">' + mainHtml + '</div>' +
      '<aside class="rmdual__side">' + sideHtml +
      '<nav class="rmtoc" data-rmtoc aria-label="本篇目录" hidden></nav></aside></div>';
  }

  // 资源条目（D-TR11：速查条 = 图标 + 一句话 + 关键数字铭牌 + 富集生态区 chips；下方长文 + 实景图）
  function render(e) {
    var nums = (e.numbers || []).map(function (n) {
      return "<div><dt>" + esc(n.label) + "</dt><dd>" + esc(n.value) +
        (n.note ? "<small>" + esc(n.note) + "</small>" : "") + "</dd></div>";
    }).join("");
    var biomes = "";
    var b = e.biomes;
    if (b && ((b.abundant || []).length || (b.scarce || []).length)) {
      biomes = '<section class="rm-biomes"><p class="rm-biomes__cap">生态区分布 <span>全星球天然富集倾向 · 结算随风险奖励加成</span></p>' +
        '<div class="rm-biomes__body">' +
        ((b.abundant || []).length ? '<div class="rm-biomes__line"><span class="rm-biomes__lab">富集</span>' + chips(b.abundant, "chip--rich") + "</div>" : "") +
        ((b.scarce || []).length ? '<div class="rm-biomes__line"><span class="rm-biomes__lab">稀少</span>' + chips(b.scarce, "chip--poor") + "</div>" : "") +
        "</div></section>";
    }
    var mainHtml = bodyHtml(e) + srcHtml(e.source, "Resources");
    var sideHtml = (nums ? '<section class="rm-num"><p class="rm-num__cap">关键数字 <span>只收影响决策的</span></p><dl class="rm-numlist">' + nums + "</dl></section>" : "") + biomes;
    var inner = sideHtml ? dualHtml(mainHtml, sideHtml) : '<div class="rsb">' + mainHtml + "</div>";
    return '<article class="rsmain__inner">' +
      titleHtml(e.en, e.zh, GROUP_LABEL[e.group] || "", GROUP_TYPE_CLASS[e.group] || "") +
      stageHtml(e.icon, e.summary) +
      inner +
      "</article>";
  }

  // 生态区条目（D-TR9：预览图 + Wiki 式长文）
  function renderBiome(b) {
    var hero = b.preview ? '<figure class="wl-hero"><img src="assets/' + esc(b.preview) + '" alt="" loading="lazy">' +
      (b.previewCap ? "<figcaption>" + esc(b.previewCap) + "</figcaption>" : "") + "</figure>" : "";
    var back = '<a class="hxm-back" href="#biome-map" data-hxm-locate="' + esc(b.id) +
      '">← 在霍克斯星地图上查看</a>';
    return '<article class="rsmain__inner">' +
      titleHtml(b.en, b.zh, "生态区", "is-special") +
      biomeStage(b) +
      back +
      hero +
      '<div class="rsb">' + bodyHtml(b) + srcHtml(b.source, "Hoxxes") + "</div>" +
      "</article>";
  }

  // 顶部霍克斯星交互星图（D-HM3～D-HM7；D-SRM 起从右栏条目摘为页面顶部通栏）
  // SVG 与速览面板由 hoxxes-map.js 挂载；此处只负责挂载与「在星图上查看」回链高亮
  var mapEl = document.querySelector(".hxm-hero [data-hxm]");
  var mapApi = null;
  if (mapEl && MAP && window.HoxxesMap) {
    try { mapApi = window.HoxxesMap.mount(mapEl, MAP, { mode: "guide" }); } catch (e) { mapApi = null; }
  }
  function focusMap(id) {
    // 星图就在页面标题正下方：回到页顶，标题与星图一起进入视口
    if (window.scrollTo) { try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { window.scrollTo(0, 0); } }
    if (mapApi) {
      if (id) mapApi.select(id, true);
      else mapApi.reset();
    }
  }
  // 地形机制长文
  function renderMech() {
    return '<article class="rsmain__inner">' +
      titleHtml(MECH.en || "Terrain", MECH.zh || "地形机制", "导读", "") +
      '<div class="rsb rsb--wide">' + bodyHtml(MECH) + srcHtml(MECH.source, "Terrain") + "</div>" +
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
  // 窄轨展开后把选中项滚回视野；不重建 DOM、不调用 select()
  if (window.addEventListener) {
    window.addEventListener("drg:rail:expanded", function (e) {
      if (!e.detail || e.detail.grid !== root.querySelector(".rs-grid")) return;
      var on = root.querySelector(".rsitem.is-on");
      if (on) requestAnimationFrame(function () { reveal(on); });
    });
  }

  var currentKey = null;
  var pendingMapFocus = null;
  function select(key, push) {
    var hash = null;
    if (key === "doc:mech") {
      main.innerHTML = renderMech();
      hash = "mech";
    } else if (key.indexOf("bio:") === 0 && byBio[key.slice(4)]) {
      main.innerHTML = renderBiome(byBio[key.slice(4)]);
      hash = "bio-" + key.slice(4);
    } else if (byId[key]) {
      main.innerHTML = render(byId[key]);
      hash = "res-" + key;
    } else {
      return;
    }
    currentKey = key;
    items.forEach(function (b) {
      var on = b.getAttribute("data-res") === key;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      if (on) reveal(b);
    });
    if (push && window.history && history.replaceState) {
      try { history.replaceState(null, "", "#" + hash); } catch (e) { /* file:// 下忽略 */ }
    }
  }

  items.forEach(function (b) {
    b.addEventListener("click", function () {
      select(b.getAttribute("data-res"), true);
    });
  });

  // 生态区正文里的「在星图上查看」：先记下要高亮的生态区，再由 #biome-map 消费
  main.addEventListener("click", function (e) {
    var locate = e.target.closest ? e.target.closest("[data-hxm-locate]") : null;
    if (locate) pendingMapFocus = locate.getAttribute("data-hxm-locate");
  });

  // 初始定位：服务端渲染了默认详情（地形机制），套用 hash 深链
  // 深链命中有效条目：若左栏收起先展开（不写回 drg-rail 偏好），布局稳定后再 select/reveal
  function scrollToRail() {
    var grid = root.querySelector(".rs-grid");
    if (!grid) return;
    var y = grid.getBoundingClientRect().top + (window.pageYOffset || 0) - 76;
    if (window.scrollTo) { try { window.scrollTo({ top: y, behavior: "smooth" }); } catch (e) { window.scrollTo(0, y); } }
  }
  function deepLink(key) {
    var go = function () {
      select(key, false);
      setTimeout(scrollToRail, 0);
      // 布局稳定后再对齐一次左栏（窄轨展开有过渡，首次测量可能偏一行）
      setTimeout(function () {
        var on = root.querySelector(".rsitem.is-on");
        if (on) reveal(on);
      }, 120);
    };
    if (window.DRGRail && window.DRGRail.ensureExpanded) window.DRGRail.ensureExpanded(root.querySelector(".rs-grid"), go);
    else go();
  }
  function fromHash() {
    var h = "";
    try { h = decodeURIComponent(location.hash || ""); } catch (e) { h = location.hash || ""; }
    if (h === "#mech") {
      deepLink("doc:mech");
    } else if (h === "#biome-map") {
      var focus = pendingMapFocus;
      pendingMapFocus = null;
      focusMap(focus);
    } else if (h.indexOf("#bio-") === 0) {
      var bid = h.slice(5);
      if (byBio[bid]) deepLink("bio:" + bid);
    } else if (h.indexOf("#res-") === 0) {
      var id = h.slice(5);
      if (byId[id]) deepLink(id);
    }
  }
  window.addEventListener("hashchange", fromHash);
  fromHash();
})();

/* 太空钻台交互图鉴（D-HN12 起删除左侧目录）：顶部钻台分区图承担切换，下方为单栏 Wiki 式长文与设施速览。
   数据来自 #spacerig-data（build.py 注入）；条目由本脚本按数据渲染。
   深链：#fac-<id>。 */
(function () {
  var root = document.querySelector("[data-sr]");
  var dataEl = document.getElementById("spacerig-data");
  if (!root || !dataEl) return;
  var DATA;
  try { DATA = JSON.parse(dataEl.textContent); } catch (e) { return; }

  var byId = {};
  (DATA.entries || []).forEach(function (e) { byId[e.id] = e; });

  var TAG_CLASS = {
    overview: "is-overview",
    communal: "is-communal",
    equipment: "is-equipment",
    mission: "is-mission",
    trade: "is-trade",
    leisure: "is-leisure",
    deepdive: "is-deepdive",
    misc: "is-misc"
  };

  var main = root.querySelector("[data-sr-main]");
  var items = Array.prototype.slice.call(root.querySelectorAll(".rsitem"));

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function srcHtml(source) {
    return '<p class="rm-src">数据来源：<a href="https://deeprockgalactic.wiki.gg/wiki/' +
      esc(String(source || "Space_Rig").replace(/^wiki\.gg\//, "")) +
      '" target="_blank" rel="noopener">官方维基 ↗</a></p>';
  }
  function stageHtml(item) {
    var ico = item.icon
      ? '<img src="assets/' + esc(item.icon) + '" alt="" width="72" height="72">'
      : '<span class="sr-stage-glyph" aria-hidden="true">' + esc(item.glyph || String(item.zh || "?").charAt(0)) + "</span>";
    return '<div class="rm-stage">' + ico +
      '<div class="rm-sum"><p>' + esc(item.summary) + "</p></div></div>";
  }
  function factsHtml(item) {
    var rows = item.facts || [];
    if (!rows.length) return "";
    var html = rows.map(function (r) {
      return '<div class="rm-row"><dt>' + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd></div>";
    }).join("");
    return '<section class="rm-info sr-facts"><p class="rm-info__cap">设施速览 ' +
      '<span>位置 / 解锁 / 关键数字</span></p><dl class="rm-rows">' + html + "</dl></section>";
  }
  function innerHtml(item) {
    var facts = factsHtml(item);
    var main = (item.body ? '<div class="wl">' + item.body + "</div>" : "") + srcHtml(item.source);
    if (!facts) return '<div class="rsb">' + main + "</div>";
    return '<div class="rmdual"><div class="rmdual__main">' + main + '</div>' +
      '<aside class="rmdual__side">' + facts +
      '<nav class="rmtoc" data-rmtoc aria-label="本篇目录" hidden></nav></aside></div>';
  }
  function renderEntry(item) {
    var tagHtml = item.group === "overview"
      ? ""
      : '<span class="rm-type ' + (TAG_CLASS[item.group] || "") + '">' + esc(item.tag) + "</span>";
    return '<article class="rsmain__inner">' +
      '<header class="rm-title"><h2>' + esc(item.zh) + "<span>" + esc(item.en) + "</span></h2>" +
      tagHtml + "</header>" +
      stageHtml(item) + innerHtml(item) +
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

  function select(id, push) {
    var item = byId[id];
    if (!item) return;
    main.innerHTML = renderEntry(item);
    main.setAttribute("data-sr-entry", id);
    items.forEach(function (b) {
      var on = b.getAttribute("data-sr") === id;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      if (on) reveal(b);
    });
    if (push && window.history && history.replaceState) {
      try { history.replaceState(null, "", "#fac-" + id); } catch (e) { /* file:// 下忽略 */ }
    }
  }

  items.forEach(function (b) {
    b.addEventListener("click", function () { select(b.getAttribute("data-sr"), true); });
  });

  function scrollToRail() {
    var grid = root.querySelector(".rs-grid");
    if (!grid) return;
    var y = grid.getBoundingClientRect().top + (window.pageYOffset || 0) - 76;
    if (window.scrollTo) { try { window.scrollTo({ top: y, behavior: "smooth" }); } catch (e) { window.scrollTo(0, y); } }
  }
  function deepLink(id) {
    var go = function () {
      select(id, false);
      setTimeout(scrollToRail, 0);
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
    if (h === "#fac-map") {
      // 地图区就在页面标题正下方：直接回到页顶，避免把标题滚出视口
      if (window.scrollTo) { try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { window.scrollTo(0, 0); } }
      return;
    }
    if (!h || h.indexOf("#fac-") !== 0) return;
    var id = h.slice(5);
    if (byId[id]) deepLink(id);
  }
  // 顶部钻台分区图（sr-map.js）点击设施后调用：切到该条目并滚到下方图鉴区
  window.Spacerig = {
    open: function (id) {
      if (!byId[id]) return;
      select(id, true);
      var grid = root.querySelector(".rs-grid");
      if (grid) {
        var y = grid.getBoundingClientRect().top + (window.pageYOffset || 0) - 76;
        if (window.scrollTo) { try { window.scrollTo({ top: y, behavior: "smooth" }); } catch (e) { window.scrollTo(0, y); } }
      }
    }
  };
  window.addEventListener("hashchange", fromHash);
  fromHash();
})();

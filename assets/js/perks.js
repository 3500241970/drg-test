/* 特长页锚点定位 + HUD 导航 scrollspy：
   首载带 #perk-x hash 时瞬时定位；hashchange 交给原生平滑滚动，只更新焦点与导航高亮；
   IntersectionObserver 维护可见区块集，取文档序最靠前项设 aria-current。
   02 条目区默认收起：仅当 hash 指向某张 #perk-x 卡时显示该卡，其余卡与占位板用
   hidden 属性显隐（HTML 默认不带 hidden，noscript 退化为全部展开）。 */
(function () {
  var IDS = ["perk-grid", "perk-cards"];
  var visible = {};
  var current = "";

  function hashRaw() {
    var h = "";
    try { h = decodeURIComponent(location.hash || ""); } catch (e) { h = location.hash || ""; }
    return h.slice(1);
  }

  var cards = document.querySelectorAll("#perk-cards .pcard");
  var hint = document.getElementById("pcards-hint");

  /* 按当前 hash 显隐卡片与占位板；返回命中的卡元素（无则 null）。
     必须在任何定位/聚焦之前调用，避免目标卡尚为 hidden 时跳错位置。 */
  function applyCards() {
    var h = hashRaw();
    var target = (h.indexOf("perk-") === 0 && IDS.indexOf(h) === -1) ? document.getElementById(h) : null;
    if (target && target.classList && target.classList.contains("pcard")) {
      for (var i = 0; i < cards.length; i++) {
        if (cards[i] === target) cards[i].removeAttribute("hidden");
        else cards[i].setAttribute("hidden", "");
      }
      if (hint) hint.setAttribute("hidden", "");
      return target;
    }
    for (var j = 0; j < cards.length; j++) cards[j].setAttribute("hidden", "");
    if (hint) hint.removeAttribute("hidden");
    return null;
  }

  function setCurrent(id) {
    if (!id || id === current) return;
    current = id;
    var links = document.querySelectorAll(".pnav a");
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      if (a.getAttribute("href") === "#" + id) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    }
  }

  function hashToNav() {
    var h = hashRaw();
    if (IDS.indexOf(h) !== -1) { setCurrent(h); return; }
    if (h.indexOf("perk-") === 0) setCurrent("perk-cards");
  }

  function focusIfCard(el) {
    if (el && el.classList && el.classList.contains("pcard") && el.focus) {
      try { el.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  function jump() {
    var h = hashRaw();
    if (!h || h.indexOf("perk-") !== 0) return;
    var el = document.getElementById(h);
    if (!el) return;
    if (el.scrollIntoView) {
      try { el.scrollIntoView({ behavior: "instant", block: "start" }); }
      catch (e) { el.scrollIntoView(); }
    }
    focusIfCard(el);
  }

  var io = null;
  if ("IntersectionObserver" in window) {
    io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        visible[entries[i].target.id] = entries[i].isIntersecting;
      }
      for (var j = 0; j < IDS.length; j++) {
        if (visible[IDS[j]]) { setCurrent(IDS[j]); break; }
      }
    }, { rootMargin: "-112px 0px -55% 0px", threshold: 0 });
    for (var k = 0; k < IDS.length; k++) {
      var sec = document.getElementById(IDS[k]);
      if (sec) io.observe(sec);
    }
  }

  /* 页尾兜底：滚到底强制高亮最后区块 */
  window.addEventListener("scroll", function () {
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
      setCurrent("perk-cards");
    }
  }, { passive: true });

  function init() {
    applyCards(); /* 先定显隐，再定位，避免目标卡仍隐藏时跳错位置 */
    jump();
    hashToNav();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
  window.addEventListener("hashchange", function () {
    var target = applyCards();
    var h = hashRaw();
    focusIfCard(document.getElementById(h));
    hashToNav();
    /* 原生平滑滚动发生在本监听器之前，当时目标卡还是 hidden（滚动 no-op）；
       reveal 之后补一次定位。behavior:"auto" 沿用 CSS scroll-behavior：
       正常环境平滑滚动，reduced-motion 下瞬时。 */
    if (target && target.scrollIntoView) {
      try { target.scrollIntoView({ behavior: "auto", block: "start" }); }
      catch (e) { target.scrollIntoView(); }
    }
  });
})();

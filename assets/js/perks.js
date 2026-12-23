/* 特长页锚点定位（D-SL2：无占位板，未选中卡片时「详细说明」整节隐藏）：
   首载或 hash 指向 #perk-x 卡时先展开对应卡再定位；回到「特长阵列」（#perk-grid）时收起「详细说明」。
   noscript 下整节与全部卡片可见。2026-12-24：页面顶部锚点导航（.pnav）已删除，不再维护 scrollspy。 */
(function () {
  var IDS = ["perk-grid", "perk-cards"];

  function hashRaw() {
    var h = "";
    try { h = decodeURIComponent(location.hash || ""); } catch (e) { h = location.hash || ""; }
    return h.slice(1);
  }

  var cards = document.querySelectorAll("#perk-cards .pcard");
  var section = document.getElementById("perk-cards");

  function applyCards() {
    var h = hashRaw();
    var target = (h.indexOf("perk-") === 0 && IDS.indexOf(h) === -1) ? document.getElementById(h) : null;
    if (target && target.classList && target.classList.contains("pcard")) {
      for (var i = 0; i < cards.length; i++) {
        if (cards[i] === target) cards[i].removeAttribute("hidden");
        else cards[i].setAttribute("hidden", "");
      }
      if (section) section.removeAttribute("hidden");
      return target;
    }
    for (var j = 0; j < cards.length; j++) cards[j].setAttribute("hidden", "");
    if (section) section.setAttribute("hidden", "");
    return null;
  }

  function focusIfCard(el) {
    if (el && el.classList && el.classList.contains("pcard") && el.focus) {
      try { el.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  function scrollToEl(el, behavior) {
    if (!el || !el.scrollIntoView) return;
    try { el.scrollIntoView({ behavior: behavior, block: "start" }); }
    catch (e) { el.scrollIntoView(); }
  }

  function jump() {
    var h = hashRaw();
    if (!h || h.indexOf("perk-") !== 0) return;
    var el = document.getElementById(h);
    if (!el) return;
    scrollToEl(el, "instant");
    focusIfCard(el);
  }

  function init() {
    applyCards();
    jump();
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
    if (target) scrollToEl(target, "auto");
  });
})();
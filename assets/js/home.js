/* 首页即时搜索：内嵌精简索引（含加点台武器与超频名），键盘上下选择，未选中回车走原生 search.html?q=。
   由 build.py 的 layout(..., extra_scripts=...) 注入；移动菜单抽屉由 nav.js 统一负责。 */
(function () {
  "use strict";

  var holder = document.getElementById("home-search-index");
  if (!holder) return;
  var DATA = JSON.parse(holder.textContent);
  var ENTRIES = DATA.entries || [];
  ENTRIES.forEach(function (e) {
    e._t = e.t.toLowerCase();
    e._h = (e.h || "").toLowerCase();
    e._s = (e.s || "").toLowerCase();
    e._x = (e.x || "").toLowerCase();
  });

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function hi(text, tokens) {
    var h = esc(text);
    if (!tokens.length) return h;
    var pat = tokens.filter(Boolean).map(escRe).join("|");
    if (!pat) return h;
    try { return h.replace(new RegExp("(" + pat + ")", "gi"), "<mark>$1</mark>"); } catch (_e) { return h; }
  }
  function occ(hay, n) {
    var c = 0, p = 0;
    while ((p = hay.indexOf(n, p)) !== -1) { c++; p += n.length; if (c >= 3) break; }
    return c;
  }
  function score(e, toks) {
    var total = 0;
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i], s = 0;
      if (e._t.indexOf(t) !== -1) s += 40;
      if (e._h.indexOf(t) !== -1) s += 12;
      if (e._s.indexOf(t) !== -1) s += 8;
      s += Math.min(occ(e._x, t), 3) * 2;
      if (!s) return 0;
      total += s;
    }
    return total;
  }
  function shortIcon(e) {
    if (e.i) return '<img src="' + esc(e.i) + '" alt="" loading="lazy">';
    return "<span>" + esc(e.k.slice(0, 2)) + "</span>";
  }

  document.querySelectorAll("[data-ls]").forEach(function (root) {
    var input = root.querySelector("[data-ls-input]");
    var pop = root.querySelector("[data-ls-pop]");
    if (!input || !pop) return;
    var items = [], active = -1, openState = false;

    function render() {
      var rawQ = input.value.trim();
      var q = rawQ.toLowerCase();
      var toks = q.split(/\s+/).filter(Boolean).slice(0, 8);
      // 空输入不做热门推荐：清空并收起下拉，只有真正输入关键词才出结果（用户要求）。
      if (!toks.length) {
        items = [];
        active = -1;
        pop.innerHTML = "";
        return false;
      }
      var html = "";
      var scored = [];
      for (var i = 0; i < ENTRIES.length; i++) {
        var base = score(ENTRIES[i], toks);
        if (base > 0) {
          var s = base + (ENTRIES[i]._t === q ? 80 : (ENTRIES[i]._t.indexOf(q) === 0 ? 15 : 0));
          scored.push({ e: ENTRIES[i], s: s });
        }
      }
      scored.sort(function (a, b) { return b.s - a.s; });
      var total = scored.length;
      items = scored.slice(0, 8).map(function (x) { return x.e; });
      html += '<div class="ls-pop__head"><span>即时匹配 ' + total + ' 条</span><span>Enter 打开选中项</span></div>';
      if (!items.length) {
        html += '<div class="ls-empty">没有找到匹配的词条，换个更短的关键词试试。</div>';
      } else {
        for (var j = 0; j < items.length; j++) {
          var e = items[j];
          html += '<a class="ls-hit' + (j === active ? " is-active" : "") + '" role="option" aria-selected="' +
            (j === active ? "true" : "false") + '" data-i="' + j + '" href="' + esc(e.u) + '">' +
            '<span class="ls-hit__ic">' + shortIcon(e) + '</span><span class="ls-hit__main"><b class="ls-hit__t">' +
            hi(e.t, toks) + '</b><span class="ls-hit__s">' + hi(e.s, toks) + '</span></span><span class="ls-hit__k">' +
            esc(e.k) + "</span></a>";
        }
      }
      html += '<a class="ls-more" href="search.html?q=' + encodeURIComponent(rawQ) + '">查看全部搜索结果 →</a>';
      pop.innerHTML = html;
      active = Math.min(active, items.length - 1);
      return true;
    }
    function open() {
      var has = render();
      openState = has;
      pop.hidden = !has;
      input.setAttribute("aria-expanded", has ? "true" : "false");
      if (has) paint();
    }
    function close() { pop.hidden = true; openState = false; input.setAttribute("aria-expanded", "false"); active = -1; }
    function paint() {
      var nodes = pop.querySelectorAll(".ls-hit");
      nodes.forEach(function (n, idx) {
        n.classList.toggle("is-active", idx === active);
        n.setAttribute("aria-selected", idx === active ? "true" : "false");
      });
      if (active >= 0 && nodes[active]) nodes[active].scrollIntoView({ block: "nearest" });
    }
    input.addEventListener("focus", open);
    input.addEventListener("input", function () { active = -1; open(); });
    input.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowDown") {
        ev.preventDefault();
        if (!openState) open();
        if (items.length) { active = (active + 1) % items.length; paint(); }
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        if (!openState) open();
        if (items.length) { active = (active - 1 + items.length) % items.length; paint(); }
      } else if (ev.key === "Enter" && openState && active >= 0 && items[active]) {
        ev.preventDefault();
        window.location.href = items[active].u;
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        close();
      }
    });
    document.addEventListener("click", function (ev) { if (!root.contains(ev.target)) close(); });
    window.addEventListener("keydown", function (ev) {
      var tag = (ev.target && ev.target.tagName || "").toLowerCase();
      var typing = tag === "input" || tag === "textarea" || tag === "select";
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "k") {
        ev.preventDefault(); input.focus(); input.select(); open();
      } else if (ev.key === "/" && !typing) {
        ev.preventDefault(); input.focus(); open();
      }
    });
  });
})();

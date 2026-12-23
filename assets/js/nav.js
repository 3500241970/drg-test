(function () {
  "use strict";
  var btn = document.querySelector("[data-drawer]");
  var menu = document.getElementById("gtabs");
  if (!btn || !menu) return;

  function setOpen(open) {
    document.body.classList.toggle("is-drawer-open", open);
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  }

  btn.addEventListener("click", function () {
    setOpen(!document.body.classList.contains("is-drawer-open"));
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") setOpen(false);
  });

  menu.addEventListener("click", function (event) {
    if (event.target.closest("a")) setOpen(false);
  });
})();

/* HUD 目录高亮：取顶栏下方阈值（76px）以上最后一个越过阈值的标题；滚到底高亮最后一节。
   与 perks.js spy 同一判定口径，避免多个标题同时落在 IntersectionObserver 带内时高亮乱跳。 */
(function () {
  "use strict";
  var links = document.querySelectorAll("[data-toc] a[href^='#']");
  if (!links.length) return;

  var pairs = [];
  Array.prototype.forEach.call(links, function (link) {
    var target = document.getElementById(link.getAttribute("href").slice(1));
    if (target) pairs.push({ link: link, target: target });
  });
  if (!pairs.length) return;

  function paint(cur) {
    for (var i = 0; i < pairs.length; i++) {
      pairs[i].link.classList.toggle("is-current", pairs[i] === cur);
    }
  }
  function spy() {
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
      paint(pairs[pairs.length - 1]);
      return;
    }
    var off = 76;
    var cur = pairs[0];
    for (var i = 0; i < pairs.length; i++) {
      if (pairs[i].target.getBoundingClientRect().top <= off) cur = pairs[i];
    }
    paint(cur);
  }
  var tick = false;
  function onScroll() {
    if (tick) return;
    tick = true;
    window.requestAnimationFrame(function () { tick = false; spy(); });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  window.addEventListener("hashchange", function () { setTimeout(spy, 60); });
  spy();
})();

/* 左栏折叠窄轨（生物图鉴 / 地形和资源共用 · drg-rail 全局偏好）
   服务端恒输出展开态；本脚本按持久化偏好应用收起。深链命中条目时由各页 JS
   调 DRGRail.ensureExpanded 一次性展开，保留用户原偏好。 */
(function () {
  "use strict";
  var KEY = "drg-rail";
  var rails = [];

  function readPref() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function writePref(v) {
    try { localStorage.setItem(KEY, v); } catch (e) {}
  }
  function isMobile() {
    return !!(window.matchMedia && window.matchMedia("(max-width: 900px)").matches);
  }
  function isReduced() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  // 收起时先把焦点从将隐藏的 body 救回按钮，再加 inert/aria-hidden（顺序不能反）
  function paint(rail, collapsed) {
    var grid = rail.grid, btn = rail.btn, body = rail.body;
    if (grid) grid.classList.toggle("is-collapsed", collapsed);
    if (btn) {
      btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
      btn.setAttribute("aria-label", (collapsed ? "展开" : "收起") + rail.name + "目录");
    }
    if (body) {
      if (collapsed) {
        if (body.contains && body.contains(document.activeElement) && document.activeElement !== body && btn) btn.focus();
        body.setAttribute("inert", "");
        body.setAttribute("aria-hidden", "true");
      } else {
        body.removeAttribute("inert");
        body.removeAttribute("aria-hidden");
      }
    }
  }

  // grid 列宽 210ms 过渡结束后再回调；reduced-motion 直接下一帧；timeout 兜底 transitionend 丢失
  function afterLayout(grid, cb) {
    if (!cb) return;
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      grid.removeEventListener("transitionend", onEnd);
      requestAnimationFrame(cb);
    }
    function onEnd(e) {
      if (e.target === grid && e.propertyName === "grid-template-columns") finish();
    }
    if (isReduced() || !grid.addEventListener) { requestAnimationFrame(cb); return; }
    grid.addEventListener("transitionend", onEnd);
    setTimeout(finish, 260);
  }

  function setCollapsed(rail, collapsed, persist, cb) {
    var was = rail.grid.classList.contains("is-collapsed");
    paint(rail, collapsed);
    if (persist) writePref(collapsed ? "1" : "0");
    if (!collapsed && was) {
      afterLayout(rail.grid, function () {
        // 展开后让页面把选中项滚回视野（bestiary.js / resources.js 监听）
        if (window.dispatchEvent && window.CustomEvent) {
          try {
            window.dispatchEvent(new CustomEvent("drg:rail:expanded", { detail: { grid: rail.grid } }));
          } catch (e) {}
        }
        if (cb) cb();
      });
    } else if (cb) {
      requestAnimationFrame(cb);
    }
  }

  function findRail(grid) {
    for (var i = 0; i < rails.length; i++) if (rails[i].grid === grid) return rails[i];
    return null;
  }

  window.DRGRail = {
    isCollapsed: function (grid) { return !!(grid && grid.classList.contains("is-collapsed")); },
    // 深链/外部强制展开：不写回偏好，cb 在布局稳定后执行
    expand: function (grid, cb) {
      var rail = findRail(grid);
      if (!rail) { if (cb) requestAnimationFrame(cb); return; }
      setCollapsed(rail, false, false, cb);
    },
    // 仅收起态才展开；已展开也保证 cb 在下一帧执行
    ensureExpanded: function (grid, cb) {
      var rail = findRail(grid);
      if (!rail || !grid.classList.contains("is-collapsed")) { if (cb) requestAnimationFrame(cb); return; }
      setCollapsed(rail, false, false, cb);
    }
  };

  Array.prototype.forEach.call(document.querySelectorAll("[data-rail]"), function (grid) {
    var btn = grid.querySelector(".railtoggle");
    var body = grid.querySelector(".railtoggle + [id]");
    if (!btn || !body) return; // 控件或 body 缺失不接管
    var labelEl = btn.querySelector(".railtoggle__label");
    var name = labelEl ? String(labelEl.textContent).split("/")[0].trim() : "目录";
    var rail = { grid: grid, btn: btn, body: body, name: name };
    rails.push(rail);

    btn.addEventListener("click", function () {
      if (isMobile()) return; // 窄屏控件隐藏，与抽屉按钮无竞态
      setCollapsed(rail, !grid.classList.contains("is-collapsed"), true);
    });

    paint(rail, !isMobile() && readPref() === "1");
  });

  var mq = window.matchMedia ? window.matchMedia("(max-width: 900px)") : null;
  if (mq) {
    var onMq = function () {
      rails.forEach(function (rail) {
        setCollapsed(rail, mq.matches ? false : (readPref() === "1"), false);
      });
    };
    if (mq.addEventListener) mq.addEventListener("change", onMq);
    else if (mq.addListener) mq.addListener(onMq);
  }
})();

/* 左栏分组折叠（所有交互图鉴 · 2026-12-22）
   分组标题 .bsgroup__head / .rsgroup__head 与组内小节 .rsgroup__sub 是按钮，
   正文包在 __body 里；折叠态由分组 .is-collapsed + 正文 hidden 表达。
   偏好按「页面 + data-grp」存 localStorage（drg-rail-groups）；深链命中的
   条目所在分组自动展开（不写回偏好）；≤900px 左栏变为限高纵向滚动列表，强制全部展开。 */
(function () {
  "use strict";
  var KEY = "drg-rail-groups";
  var groups = [];

  function readState() {
    try {
      var raw = localStorage.getItem(KEY);
      var obj = raw ? JSON.parse(raw) : null;
      return obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {};
    } catch (e) { return {}; }
  }
  var state = readState();
  var page = (String(document.body.className || "").match(/page-[a-z0-9-]+/) || [location.pathname])[0];

  function isMobile() {
    return !!(window.matchMedia && window.matchMedia("(max-width: 900px)").matches);
  }
  function saveState() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }
  function paint(grp, collapsed) {
    grp.el.classList.toggle("is-collapsed", collapsed);
    grp.btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
    if (collapsed) {
      if (grp.body.contains(document.activeElement) && document.activeElement !== grp.btn) grp.btn.focus();
      grp.body.hidden = true;
    } else {
      grp.body.hidden = false;
    }
  }
  function findGroup(el) {
    for (var i = 0; i < groups.length; i++) if (groups[i].el === el) return groups[i];
    return null;
  }

  Array.prototype.forEach.call(document.querySelectorAll("[data-rail] [data-grp]"), function (el) {
    var btn = null, body = null;
    for (var i = 0; i < el.children.length; i++) {
      var child = el.children[i];
      if (child.tagName === "BUTTON" && child.hasAttribute("aria-expanded") && child.getAttribute("aria-controls")) {
        btn = child;
        body = document.getElementById(btn.getAttribute("aria-controls"));
        break;
      }
    }
    if (!btn || !body) return; // 控件或正文缺失不接管
    var grp = { el: el, btn: btn, body: body, key: page + ":" + (el.getAttribute("data-grp") || "") };
    groups.push(grp);

    btn.addEventListener("click", function () {
      if (isMobile()) return; // 窄屏左栏是横条，分组始终展开
      var next = !el.classList.contains("is-collapsed");
      paint(grp, next);
      if (next) state[grp.key] = 1; else delete state[grp.key];
      saveState();
    });

    paint(grp, !isMobile() && state[grp.key] === 1);
  });

  // 深链条目所在分组（含嵌套小节）全部展开；不改写偏好
  function expandForEntry(el) {
    var cur = el;
    while (cur && cur !== document.body) {
      var holder = cur.closest ? cur.closest("[data-grp]") : null;
      if (!holder || !holder.closest("[data-rail]")) break;
      var grp = findGroup(holder);
      if (grp && holder.classList.contains("is-collapsed")) paint(grp, false);
      cur = holder.parentElement;
    }
  }
  function expandHash() {
    var raw = (location.hash || "").slice(1);
    if (!raw) return;
    var id = raw;
    try { id = decodeURIComponent(raw); } catch (e) {}
    var target = document.getElementById(id);
    if (target) expandForEntry(target);
  }
  expandHash();
  window.addEventListener("hashchange", expandHash);

  var mq = window.matchMedia ? window.matchMedia("(max-width: 900px)") : null;
  if (mq) {
    var onMq = function () {
      groups.forEach(function (grp) {
        paint(grp, mq.matches ? false : state[grp.key] === 1);
      });
    };
    if (mq.addEventListener) mq.addEventListener("change", onMq);
    else if (mq.addListener) mq.addListener(onMq);
  }
})();

/* 右内栏「本篇目录」：由 A 类内双栏中的 [data-rmtoc] 容器承载。
   不修改 hash（避免触发各页深链切换），不挂 data-toc（避免与词条页目录高亮冲突）。
   观察 .rsmain 的直接子节点（各页 SPA 通过 main.innerHTML 整体替换条目），目录内部变动不会触发循环。 */
(function () {
  "use strict";
  var mains = document.querySelectorAll("[data-rs-main],[data-ms-main],[data-db-main],[data-rl-main],[data-sr-main]");
  if (!mains.length) return;
  var seq = 0;

  function buildOne(nav) {
    var dual = nav.closest(".rmdual");
    var main = dual && dual.querySelector(".rmdual__main");
    if (!main) { nav.hidden = true; nav.innerHTML = ""; return; }
    var all = Array.prototype.slice.call(main.querySelectorAll("h2, h3, h4"));
    var hs = all.filter(function (h) {
      if (h.closest(".wl-quote, table, blockquote")) return false;
      return h.tagName !== "H4";
    });
    if (hs.length < 2) hs = all.filter(function (h) { return !h.closest(".wl-quote, table, blockquote"); });
    if (hs.length < 2) {
      nav.hidden = true;
      nav.innerHTML = "";
      return;
    }
    var lis = hs.map(function (h, i) {
      if (!h.id || document.querySelectorAll("#" + CSS.escape(h.id)).length !== 1) {
        seq += 1;
        h.id = "rmt-" + seq + "-" + i;
      }
      h.classList.add("rmt-anchor");
      var text = (h.textContent || "").replace(/\s+/g, " ").trim();
      return '<li><button type="button" data-rmt-go="' + h.id.replace(/"/g, "") + '" title="' +
        text.replace(/"/g, "&quot;") + '">' + text.replace(/</g, "&lt;") + "</button></li>";
    });
    nav.innerHTML = '<p class="rmtoc__cap">本篇目录 <span>' + hs.length + ' 节</span></p>' +
      '<ul class="rmtoc__list">' + lis.join("") + "</ul>";
    nav.hidden = false;
    nav._rmtHeads = hs;
  }

  function buildAll() {
    var navs = document.querySelectorAll("[data-rmtoc]");
    for (var i = 0; i < navs.length; i++) buildOne(navs[i]);
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-rmt-go]");
    if (!b) return;
    var target = document.getElementById(b.getAttribute("data-rmt-go"));
    if (!target) return;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    var nav = b.closest(".rmtoc");
    if (nav) {
      var cur = nav.querySelectorAll(".is-cur");
      for (var i = 0; i < cur.length; i++) cur[i].classList.remove("is-cur");
      b.classList.add("is-cur");
    }
  });

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      ticking = false;
      var navs = document.querySelectorAll("[data-rmtoc]:not([hidden])");
      for (var i = 0; i < navs.length; i++) {
        var nav = navs[i];
        var rect = nav.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > window.innerHeight || !nav._rmtHeads) continue;
        var activeIdx = -1;
        for (var j = 0; j < nav._rmtHeads.length; j++) {
          if (nav._rmtHeads[j].getBoundingClientRect().top <= 110) activeIdx = j;
          else break;
        }
        var btns = nav.querySelectorAll("[data-rmt-go]");
        for (var k = 0; k < btns.length; k++) btns[k].classList.toggle("is-cur", k === activeIdx);
      }
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });

  for (var i = 0; i < mains.length; i++) {
    if (window.MutationObserver) {
      new MutationObserver(function () { buildAll(); }).observe(mains[i], { childList: true });
    }
  }
  buildAll();
})();

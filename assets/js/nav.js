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

/* HUD 目录高亮：滚动时当前小节亮起 */
(function () {
  "use strict";
  var links = document.querySelectorAll("[data-toc] a[href^='#']");
  if (!links.length || !("IntersectionObserver" in window)) return;

  var byId = {};
  var targets = [];
  Array.prototype.forEach.call(links, function (link) {
    var target = document.getElementById(link.getAttribute("href").slice(1));
    if (target) {
      byId[target.id] = link;
      targets.push(target);
    }
  });
  if (!targets.length) return;

  var spy = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      Array.prototype.forEach.call(links, function (link) {
        link.classList.remove("is-current");
      });
      var link = byId[entry.target.id];
      if (link) link.classList.add("is-current");
    });
  }, { rootMargin: "-70px 0px -62% 0px" });

  targets.forEach(function (target) {
    spy.observe(target);
  });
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

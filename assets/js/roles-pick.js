/* 职业页顶部「四职业选人屏」（D-SRM6 / D-SRM8）：四名矮人全身立绘并排站成同一视觉高度，脚下只有中英文职业名。
   桌面悬停 / 聚焦预览该职业的专属装备与主副武器（武器名直链加点台），点击立绘调用 window.Roles.open(id)
   切到下方词条；点击后该职业被钉住（侧栏与选中框保持，鼠标移走不复位），悬停其他职业只临时预览。
   触屏第一次点按选中预览，再点进入。数据来自 #roles-data。 */
(function () {
  "use strict";
  var root = document.querySelector("[data-rlpick]");
  var dataEl = document.getElementById("roles-data");
  if (!root || !dataEl) return;
  var DATA;
  try { DATA = JSON.parse(dataEl.textContent); } catch (e) { return; }

  var byId = {};
  (DATA.entries || []).forEach(function (e) { byId[e.id] = e; });

  var stage = root.querySelector(".rlpick__stage");
  var panel = root.querySelector("[data-rlpick-panel]");
  if (!stage || !panel) return;

  var slots = Array.prototype.slice.call(stage.querySelectorAll("[data-rlpick]"));
  var classIds = slots.map(function (b) { return b.getAttribute("data-rlpick"); });
  var hoverCap = !!(window.matchMedia && window.matchMedia("(hover: hover)").matches);

  var hoverPick = null;   // 桌面悬停 / 键盘聚焦的临时预览职业
  var touchPick = null;   // 触屏第一次点按选中的职业
  var pinned = null;      // 点击选人屏后钉住的职业（总览清空）

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function activeId() { return hoverPick || touchPick || pinned || null; }

  function legendPanel() {
    var rows = classIds.map(function (id) {
      var e = byId[id];
      if (!e) return "";
      var slot = stage.querySelector('[data-rlpick="' + id + '"]');
      var emblemImg = slot ? slot.querySelector(".rlpick__emblem") : null;
      var src = emblemImg ? emblemImg.getAttribute("src") : "";
      var cc = slot ? slot.style.getPropertyValue("--cc") : "";
      return '<button class="rlp-row" type="button" data-rlpick-go="' + esc(id) + '"' +
        (cc ? ' style="--cc:' + esc(cc) + '"' : "") + '>' +
        (src ? '<img class="rlp-row__ico" src="' + esc(src) + '" alt="" width="26" height="26">' : "") +
        "<b>" + esc(e.zh) + "</b><em>" + esc(e.en) + '</em><span class="rlp-row__go" aria-hidden="true">→</span></button>';
    }).join("");
    return '<h3 class="rlp-title">四个席位<span>4 CLASSES</span></h3>' +
      '<p class="rlp-sum">把指针移到矮人身上预览他的专属装备；点矮人或名字进入下方词条。</p>' +
      '<div class="rlp-rows rlp-rows--lead">' + rows + "</div>";
  }

  function gearItem(text, href) {
    var inner = href
      ? '<a class="rlp-gear__link" href="' + esc(href) + '">' + esc(text) + "</a>"
      : esc(text);
    return '<span class="rlp-gear__item">' + inner + "</span>";
  }

  function gearRows(e) {
    var rows = [];
    var wid = {};
    (e.wlinks || []).forEach(function (l) { wid[l.name] = l.id; });
    (e.facts || []).forEach(function (r) {
      if (r[0] !== "主武器" && r[0] !== "副武器") return;
      var list = String(r[1] || "").split(" / ").filter(Boolean);
      rows.push('<div class="rlp-gear__row"><dt>' + esc(r[0]) + '</dt><dd class="rlp-gear__list">' +
        list.map(function (w) {
          return gearItem(w, wid[w] ? "weapon-bench.html#" + wid[w] : "");
        }).join("") + "</dd></div>");
    });
    (e.chips || []).forEach(function (c) {
      if (c[0] === "投掷物" && e.throwables && e.throwables.length) {
        rows.push('<div class="rlp-gear__row"><dt>' + esc(c[0]) + '</dt><dd class="rlp-gear__list rlp-gear__tags">' +
          e.throwables.map(function (t) { return gearItem(t, ""); }).join("") + "</dd></div>");
        return;
      }
      rows.push('<div class="rlp-gear__row"><dt>' + esc(c[0]) + '</dt><dd class="rlp-gear__list">' +
        gearItem(c[1], "") + "</dd></div>");
    });
    return rows.join("");
  }

  function pickPanel(id) {
    var e = byId[id];
    if (!e) return legendPanel();
    var slot = stage.querySelector('[data-rlpick="' + id + '"]');
    var cc = slot ? slot.style.getPropertyValue("--cc") : "";
    return '<h3 class="rlp-title rlp-title--pick"' + (cc ? ' style="--cc:' + esc(cc) + '"' : "") + '>' +
      '<i class="rlp-dot" aria-hidden="true"></i>' + esc(e.zh) + "<span>" + esc(e.en) + "</span></h3>" +
      '<dl class="rlp-gear">' + gearRows(e) + "</dl>" +
      '<button class="rlp-back" type="button" data-rlpick-overview>职业总览</button>';
  }

  function mark() {
    var cur = activeId();
    slots.forEach(function (b) {
      var id = b.getAttribute("data-rlpick");
      var on = cur === id;
      b.classList.toggle("is-active", on);
      b.classList.toggle("is-picked", pinned === id);
      b.setAttribute("aria-pressed", pinned === id ? "true" : "false");
    });
  }

  function render() {
    var cur = activeId();
    panel.innerHTML = cur ? pickPanel(cur) : legendPanel();
    root.setAttribute("data-rlpick-state", cur ? "pick:" + cur : "idle");
    mark();
  }

  function go(id) {
    if (!byId[id]) return;
    if (id === "overview") {
      pinned = null;
      hoverPick = null;
      touchPick = null;
      if (window.Roles && window.Roles.open) window.Roles.open(id);
      else location.hash = "#role-" + id;
      render();
      return;
    }
    pinned = id;
    if (hoverCap) hoverPick = id;
    else touchPick = id;
    if (window.Roles && window.Roles.open) window.Roles.open(id);
    else location.hash = "#role-" + id;
    render();
  }

  function slotOf(target) {
    return target && target.closest ? target.closest("[data-rlpick]") : null;
  }

  stage.addEventListener("pointerover", function (e) {
    if (!hoverCap) return;
    var b = slotOf(e.target);
    if (b) {
      var id = b.getAttribute("data-rlpick");
      if (hoverPick !== id) { hoverPick = id; render(); }
      return;
    }
    if (hoverPick !== null) { hoverPick = null; render(); }
  });
  stage.addEventListener("pointerleave", function (e) {
    if (!hoverCap) return;
    // 指针从立绘滑进右侧面板（去点「进入词条 ↓」或武器链接）时保留预览，离开整个选人屏才收起
    if (e.relatedTarget && panel.contains(e.relatedTarget)) return;
    if (hoverPick !== null) { hoverPick = null; render(); }
  });
  root.addEventListener("pointerleave", function () {
    if (!hoverCap) return;
    if (hoverPick !== null) { hoverPick = null; render(); }
  });
  stage.addEventListener("focusin", function (e) {
    var b = slotOf(e.target);
    if (b) {
      var id = b.getAttribute("data-rlpick");
      if (hoverPick !== id) { hoverPick = id; render(); }
    }
  });
  stage.addEventListener("focusout", function (e) {
    if (e.relatedTarget && root.contains(e.relatedTarget)) return;
    if (hoverPick !== null) { hoverPick = null; render(); }
  });
  stage.addEventListener("click", function (e) {
    var b = slotOf(e.target);
    if (!b) return;
    var id = b.getAttribute("data-rlpick");
    if (hoverCap) { go(id); return; }
    if (touchPick === id) { go(id); return; }
    touchPick = id;
    render();
  });
  panel.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("[data-rlpick-overview]")) {
      go("overview");
      return;
    }
    var t = e.target.closest ? e.target.closest("[data-rlpick-go]") : null;
    if (!t) return;
    go(t.getAttribute("data-rlpick-go"));
  });

  // roles.js 切条目时调用：选中某个职业 = 钉住并高亮；回到总览则清空钉住
  window.RolesPick = {
    sync: function (id) {
      pinned = classIds.indexOf(id) >= 0 ? id : null;
      hoverPick = null;
      touchPick = null;
      render();
    }
  };

  // 首次载入：读正文区当前条目（深链可能已经切到某个职业）
  var mainEl = document.querySelector("[data-rl-main]");
  var cur = mainEl ? mainEl.getAttribute("data-role") : "";
  if (cur && classIds.indexOf(cur) >= 0) pinned = cur;
  render();
})();
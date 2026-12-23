/* 任务图鉴交互：左栏六组（任务类型 / 深潜 / 危险加成 / 突变器 / 随机事件 / 季节事件）+ 右栏详情。
   数据来自 #mission-data（build.py 注入）；危险加成面板由服务端渲染成 HTML 字符串注入，
   其余条目由本脚本按数据渲染。深链：#mt-<id> / #dd-<id> / #hazard / #mut-<id> / #evt-<id> / #sea-<id>。 */
(function () {
  var root = document.querySelector("[data-ms]");
  var dataEl = document.getElementById("mission-data");
  if (!root || !dataEl) return;
  var DATA;
  try { DATA = JSON.parse(dataEl.textContent); } catch (e) { return; }
  var DOCS = DATA.docs || {};
  var byKey = {};
  (DATA.types || []).forEach(function (e) { byKey["mt:" + e.id] = { kind: "type", item: e }; });
  (DATA.dives || []).forEach(function (e) { byKey["dd:" + e.id] = { kind: "dive", item: e }; });
  (DATA.mutators || []).forEach(function (e) { byKey["mut:" + e.id] = { kind: "mutator", item: e }; });
  (DATA.events || []).forEach(function (e) { byKey["evt:" + e.id] = { kind: "event", item: e }; });
  (DATA.seasonal || []).forEach(function (e) { byKey["sea:" + e.id] = { kind: "seasonal", item: e }; });
  if (DOCS.hazard) byKey["hazard"] = { kind: "doc" };

  var main = root.querySelector("[data-ms-main]");
  var items = Array.prototype.slice.call(root.querySelectorAll(".rsitem"));

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function iconUrl(icon) { return "assets/" + icon; }
  function srcHtml(source) {
    return '<p class="rm-src">数据来源：<a href="https://deeprockgalactic.wiki.gg/wiki/' +
      esc(String(source || "Missions").replace(/^wiki\.gg\//, "")) +
      '" target="_blank" rel="noopener">官方维基 ↗</a></p>';
  }
  function stageHtml(item) {
    return '<div class="rm-stage"><img src="' + esc(iconUrl(item.icon)) + '" alt="" width="72" height="72">' +
      '<div class="rm-sum"><p>' + esc(item.summary) + "</p></div></div>";
  }
  function titleHtml(en, zh, tag, cls) {
    return '<header class="rm-title"><h2>' + esc(zh) + "<span>" + esc(en) + "</span></h2>" +
      '<span class="rm-type ' + (cls || "") + '">' + esc(tag) + "</span></header>";
  }
  // —— 任务类型：配额面板（选长度 + 复杂度 → 对应配额与收益，D-MS3） ——
  function quotaRow(t, l, c) {
    var q = t.quota || [];
    for (var i = 0; i < q.length; i++) if (q[i].length === l && q[i].complexity === c) return q[i];
    return null;
  }
  function hasLength(t, l) {
    return (t.quota || []).some(function (r) { return r.length === l; });
  }
  function firstComplexity(t, l) {
    var q = t.quota || [];
    for (var i = 0; i < q.length; i++) if (q[i].length === l) return q[i].complexity;
    return 1;
  }
  function quotaPanel(t) {
    var q = t.quota || [];
    if (!q.length) return "";
    var hasSlash = q.some(function (r) { return String(r.secondary || "").indexOf("/") >= 0; });
    function rowBtns(kind) {
      var out = "";
      for (var v = 1; v <= 3; v++) {
        out += '<button type="button" data-k="' + kind + '" data-v="' + v + '">' + v + "</button>";
      }
      return out;
    }
    return '<section class="mm-quota" data-quota>' +
      '<p class="mm-cap">配额与收益 <span>选长度 + 复杂度 · 收益随风险奖励放大</span></p>' +
      '<div class="mm-pick">' +
      '<div class="mm-pick__row" data-pick="length"><span class="mm-pick__lab">长度</span>' + rowBtns("length") + "</div>" +
      '<div class="mm-pick__row" data-pick="complexity"><span class="mm-pick__lab">复杂度</span>' + rowBtns("complexity") + "</div>" +
      "</div>" +
      '<div class="mm-quota__out" data-quota-out></div>' +
      (t.quota_note ? '<p class="mm-note">' + esc(t.quota_note) + "</p>" : "") +
      (hasSlash ? '<p class="mm-note">次要目标奖励「/」前后分别是常规与容和石（Hollomite）次目标。</p>' : "") +
      "</section>";
  }
  function quotaOutHtml(t, l, c) {
    var r = quotaRow(t, l, c);
    if (!r) {
      return '<p class="mm-quota__none">维基表未列出长度 ' + l + " / 复杂度 " + c + " 的组合。</p>";
    }
    var chips = '<span class="chip chip--rich">主收益 ' + esc(r.payout) + "</span>";
    if (r.secondary) chips += '<span class="chip">次要 ' + esc(r.secondary) + "</span>";
    if (r.extra) chips += '<span class="chip">' + esc(r.extra) + "</span>";
    return '<p class="mm-quota__obj">' + esc(r.objective) + '</p><div class="mm-quota__chips">' + chips + "</div>";
  }
  function bindQuota(scope, t) {
    var box = scope.querySelector("[data-quota]");
    if (!box || !(t.quota || []).length) return;
    var st = { l: t.quota[0].length, c: t.quota[0].complexity };
    var out = box.querySelector("[data-quota-out]");
    function paint() {
      Array.prototype.forEach.call(box.querySelectorAll("button[data-k]"), function (b) {
        var k = b.getAttribute("data-k"), v = parseInt(b.getAttribute("data-v"), 10);
        var on = (k === "length") ? v === st.l : v === st.c;
        var dis = (k === "length") ? !hasLength(t, v) : !quotaRow(t, st.l, v);
        b.classList.toggle("is-on", on);
        b.disabled = dis;
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      out.innerHTML = quotaOutHtml(t, st.l, st.c);
    }
    box.addEventListener("click", function (ev) {
      var b = ev.target.closest ? ev.target.closest("button[data-k]") : null;
      if (!b || b.disabled) return;
      var k = b.getAttribute("data-k"), v = parseInt(b.getAttribute("data-v"), 10);
      if (k === "length") {
        st.l = v;
        if (!quotaRow(t, st.l, st.c)) st.c = firstComplexity(t, st.l);
      } else if (quotaRow(t, st.l, v)) {
        st.c = v;
      }
      paint();
    });
    paint();
  }

  // —— 各类条目详情（右栏 Wiki 式长文 + 图片，D-MS11 / D-MS12） ——
  function bodyHtml(item) {
    return item && item.body ? '<div class="wl">' + item.body + "</div>" : "";
  }
  function dualHtml(mainHtml, sideHtml) {
    return '<div class="rmdual"><div class="rmdual__main">' + mainHtml + '</div>' +
      '<aside class="rmdual__side">' + sideHtml +
      '<nav class="rmtoc" data-rmtoc aria-label="本篇目录" hidden></nav></aside></div>';
  }
  function renderType(t) {
    var secs = (t.secondaries || []).map(function (s) { return '<span class="chip">' + esc(s) + "</span>"; }).join("");
    var mainHtml = bodyHtml(t) + srcHtml(t.source);
    var sideHtml = quotaPanel(t) +
      '<section class="rm-info mm-sec"><p class="rm-info__cap">可用次要目标 <span>' + (t.secondaries || []).length + " 种 · 每局随机抽 1 种</span></p>" +
      '<div class="mm-chips">' + secs + "</div></section>";
    return '<article class="rsmain__inner">' +
      titleHtml(t.en, t.zh, "任务类型", "is-basic") +
      stageHtml(t) +
      dualHtml(mainHtml, sideHtml) +
      "</article>";
  }
  function renderDive(d) {
    return '<article class="rsmain__inner">' +
      titleHtml(d.en, d.zh, "深潜", "is-smelting") +
      stageHtml(d) +
      '<div class="rsb">' + bodyHtml(d) + srcHtml(d.source) + "</div>" +
      "</article>";
  }
  function renderMutator(m) {
    var isWarn = m.kind === "warning";
    var tag = isWarn
      ? ("警告 · 风险奖励 " + (m.bonus != null ? "+" + m.bonus + "%" : (m.bonus_text || "—")))
      : "异常 · 不改风险奖励";
    return '<article class="rsmain__inner">' +
      titleHtml(m.en, m.zh, tag, isWarn ? "is-warn" : "is-anom") +
      stageHtml(m) +
      '<div class="rsb">' + bodyHtml(m) + srcHtml(m.source) + "</div>" +
      "</article>";
  }
  function renderEvent(e) {
    return '<article class="rsmain__inner">' +
      titleHtml(e.en, e.zh, "随机事件", "is-special") +
      stageHtml(e) +
      '<div class="rsb">' + bodyHtml(e) + srcHtml(e.source) + "</div>" +
      "</article>";
  }
  function renderSeasonal(s) {
    return '<article class="rsmain__inner">' +
      titleHtml(s.en, s.zh, "季节事件", "is-hops") +
      stageHtml(s) +
      '<div class="rsb">' + bodyHtml(s) +
      (DATA.seasonal_note ? '<p class="mm-note mm-note--wide">' + esc(DATA.seasonal_note) + "</p>" : "") +
      srcHtml(s.source) + "</div>" +
      "</article>";
  }
  function renderDoc(key) {
    var h = DATA.hazard || {};
    var aux = DOCS[key] || "";
    return '<article class="rsmain__inner">' +
      titleHtml(h.en || "Hazard Bonus", h.zh || "危险加成", "机制", "") +
      (h.summary ? '<div class="rm-stage"><div class="rm-sum"><p>' + esc(h.summary) + "</p></div></div>" : "") +
      '<div class="rsb rsb--wide">' + bodyHtml(h) +
      '<div class="mm-doc">' + aux + "</div></div></article>";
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

  function hashId(key) { return key === "hazard" ? "hazard" : key.replace(":", "-"); }

  function select(key, push) {
    var entry = byKey[key];
    if (!entry) return;
    if (entry.kind === "type") {
      main.innerHTML = renderType(entry.item);
      bindQuota(main, entry.item);
    } else if (entry.kind === "dive") {
      main.innerHTML = renderDive(entry.item);
    } else if (entry.kind === "mutator") {
      main.innerHTML = renderMutator(entry.item);
    } else if (entry.kind === "event") {
      main.innerHTML = renderEvent(entry.item);
    } else if (entry.kind === "seasonal") {
      main.innerHTML = renderSeasonal(entry.item);
    } else {
      main.innerHTML = renderDoc("hazard");
    }
    items.forEach(function (b) {
      var on = b.getAttribute("data-ms") === key;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      if (on) reveal(b);
    });
    if (push && window.history && history.replaceState) {
      try { history.replaceState(null, "", "#" + hashId(key)); } catch (e) { /* file:// 下忽略 */ }
    }
  }

  items.forEach(function (b) {
    b.addEventListener("click", function () { select(b.getAttribute("data-ms"), true); });
  });

  // 首屏服务端渲染的默认条目同样要绑定配额面板，否则首次进入点长度 / 复杂度没反应
  (function bindInitialQuota() {
    var on = root.querySelector(".rsitem.is-on");
    if (!on) return;
    var entry = byKey[on.getAttribute("data-ms")];
    if (entry && entry.kind === "type") bindQuota(main, entry.item);
  })();

  function deepLink(key) {
    var go = function () {
      select(key, false);
      setTimeout(function () { window.scrollTo(0, 0); }, 0);
      // 布局稳定后再对齐一次左栏（窄轨展开有过渡，首次测量可能偏一行）
      setTimeout(function () {
        var on = root.querySelector(".rsitem.is-on");
        if (on) reveal(on);
      }, 120);
    };
    if (window.DRGRail && window.DRGRail.ensureExpanded) window.DRGRail.ensureExpanded(root.querySelector(".rs-grid"), go);
    else go();
  }
  var PREFIX = ["mt-", "dd-", "mut-", "evt-", "sea-"];
  function fromHash() {
    var h = "";
    try { h = decodeURIComponent(location.hash || ""); } catch (e) { h = location.hash || ""; }
    if (!h || h.charAt(0) !== "#") return;
    if (h === "#hazard") { deepLink("hazard"); return; }
    var body = h.slice(1);
    for (var i = 0; i < PREFIX.length; i++) {
      var p = PREFIX[i];
      if (body.indexOf(p) === 0) {
        var key = p.slice(0, -1) + ":" + body.slice(p.length);
        if (byKey[key]) deepLink(key);
        return;
      }
    }
  }
  window.addEventListener("hashchange", fromHash);
  fromHash();
})();

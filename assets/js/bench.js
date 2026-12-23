/* 武器加点台（2026-12-23 版式：顶=职业竖栏与武器瓷砖，左=武器图+数值，右=游戏式改装树——
   每层一行六边形格，层间连线，效果详情收进下方详情框）。
   数据来自页面内嵌 JSON（#bench-data），由 build.py 生成。
   结算顺序遵循 wiki：先模组（逐层 3 选 1），后超频。 */
(function () {
  "use strict";
  var root = document.querySelector("[data-bench]");
  if (!root) return;
  var dataEl = document.getElementById("bench-data");
  var DATA = dataEl ? JSON.parse(dataEl.textContent) : null;
  if (!DATA) return;

  var state = {
    weapon: "gk2",
    mods: {},
    oc: null,
    openCls: DATA.weapons.length ? DATA.weapons[0].cls : null
  };
  var lastSel = null; // {type:"mod",tier,mid} | {type:"oc",id} —— 详情框展示最近一次选择
  var hoverSel = null; // 指针悬停的模组/超频：左栏临时显示「当前 → 选用后」对比，移开即还原
  var hoverDetail = null; // 悬停中的模组/超频：右下详情框同步显示它的说明，移开回到最近点选/默认提示
  var lastShownKeys = null; // 上一次数值栏实际显示的行，用于给新出现的行做入场动效

  var tabsEl = root.querySelector("[data-weapon-list]");
  var mainEl = root.querySelector("[data-bench-main]");
  var artEl = root.querySelector("[data-bench-art]");
  var nameEl = root.querySelector("[data-bench-name]");
  var subEl = root.querySelector("[data-bench-sub]");
  var statsSec = root.querySelector("[data-bench-stats]");
  var statEl = root.querySelector("[data-stat-list]");
  var dpsEl = root.querySelector("[data-bench-dps]");
  var resetEl = root.querySelector("[data-bench-reset]");

  /* —— 顶部选择区：左侧职业竖栏，右侧当前职业的武器/道具面板 —— */
  var SLOT_ORDER = ["primary", "secondary", "equip", "throw"];
  var SLOT_LABEL = { primary: "主武器", secondary: "副武器", equip: "特殊道具", throw: "投掷物" };
  var CLASS_COLOR = {
    scout: "#5EAAF2",
    gunner: "#A8C85C",
    engineer: "#F05A47",
    driller: "#FFC94D"
  };

  function classGroups() {
    var out = [];
    DATA.weapons.forEach(function (w) {
      var g = out[out.length - 1];
      if (!g || g.id !== w.cls) {
        g = { id: w.cls, name: w.clsName, items: [] };
        out.push(g);
      }
      g.items.push(w);
    });
    return out;
  }

  function activateClass(cls, moveFocus) {
    state.openCls = cls;
    weaponList();
    if (moveFocus) {
      var tab = tabsEl.querySelector('.bclstab[data-cls="' + cls + '"]');
      if (tab) tab.focus();
    }
  }

  function weaponList() {
    var groups = classGroups();
    if (!groups.some(function (g) { return g.id === state.openCls; })) {
      state.openCls = groups.length ? groups[0].id : null;
    }

    var tabsHtml = "";
    var panelsHtml = "";

    groups.forEach(function (g) {
      var active = state.openCls === g.id;
      var color = CLASS_COLOR[g.id] || "#ff9a2a";
      tabsHtml +=
        '<button type="button" class="bclstab' + (active ? " is-active" : "") + '"' +
        ' id="btab-' + g.id + '" role="tab" data-cls="' + g.id + '"' +
        ' aria-selected="' + (active ? "true" : "false") + '"' +
        ' aria-controls="bcls-' + g.id + '" tabindex="' + (active ? "0" : "-1") + '"' +
        ' style="--cls:' + color + '">' +
        '<img class="bclstab__portrait" src="assets/img/wiki/roles/' + g.id + '.webp" alt="">' +
        '<span class="bclstab__name">' + g.name + "</span>" +
        "</button>";

      panelsHtml +=
        '<section class="bcls__panel" id="bcls-' + g.id + '" role="tabpanel"' +
        ' aria-labelledby="btab-' + g.id + '"' + (active ? "" : " hidden") + ">";

      SLOT_ORDER.forEach(function (key) {
        var items = g.items.filter(function (w) { return w.group === key; });
        if (!items.length) return;
        panelsHtml += '<div class="bcls__sec"><p class="bcls__slot">' + SLOT_LABEL[key] +
          '</p><div class="bgrid' + (key === "throw" ? " bgrid--4" : "") + '">';
        items.forEach(function (w) {
          var locked = isWeaponGroup(w.group) && w.status !== "ok";
          panelsHtml +=
            '<button type="button" class="btile' +
            (w.id === state.weapon ? " is-on" : "") +
            (locked ? " btile--locked" : "") +
            '" data-wid="' + w.id + '"' + (locked ? " disabled" : "") +
            ' title="' + (locked ? "数据未就绪" : w.name) + '">' +
            '<span class="btile__art"><img src="' + w.icon + '" alt=""></span>' +
            '<span class="btile__name">' + w.name + "</span>" +
            '<span class="btile__type">' + w.type + "</span>" +
            "</button>";
        });
        panelsHtml += "</div></div>";
      });

      panelsHtml += "</section>";
    });

    tabsEl.innerHTML =
      '<div class="bpick">' +
      '<div class="bpick__rail" role="tablist" aria-label="按职业筛选武器">' + tabsHtml + "</div>" +
      '<div class="bpick__panels">' + panelsHtml + "</div>" +
      "</div>";

    var tabs = Array.prototype.slice.call(tabsEl.querySelectorAll(".bclstab"));
    tabs.forEach(function (btn, i) {
      btn.addEventListener("click", function () {
        activateClass(btn.getAttribute("data-cls"), false);
      });
      btn.addEventListener("keydown", function (e) {
        var next = null;
        if (e.key === "ArrowDown" || e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
        if (e.key === "ArrowUp" || e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
        if (e.key === "Home") next = tabs[0];
        if (e.key === "End") next = tabs[tabs.length - 1];
        if (next) {
          e.preventDefault();
          activateClass(next.getAttribute("data-cls"), true);
        }
      });
    });

    Array.prototype.forEach.call(tabsEl.querySelectorAll(".btile"), function (btn) {
      btn.addEventListener("click", function () {
        selectItem(btn.getAttribute("data-wid"));
      });
    });
  }

  function itemById(id) {
    for (var i = 0; i < DATA.weapons.length; i++) {
      if (DATA.weapons[i].id === id) return DATA.weapons[i];
    }
    return null;
  }

  function isWeaponGroup(g) {
    return g === "primary" || g === "secondary";
  }

  // 深链：weapon-bench.html#w-<武器 id>（职业页武器名链接用）
  function applyHash() {
    var m = /^#w-([a-z0-9-]+)$/.exec(location.hash || "");
    if (!m) return;
    var w = itemById(m[1]);
    if (!w) return;
    if (isWeaponGroup(w.group) && w.status !== "ok") return;
    state.weapon = w.id;
    state.openCls = w.cls;
    state.mods = {};
    state.oc = null;
    lastSel = null;
    hoverSel = null;
    hoverDetail = null;
    lastShownKeys = null;
  }

  function selectItem(id) {
    var w = itemById(id);
    if (!w) return;
    if (isWeaponGroup(w.group) && w.status !== "ok") return;
    state.weapon = id;
    state.mods = {};
    state.oc = null;
    lastSel = null;
    hoverSel = null;
    hoverDetail = null;
    lastShownKeys = null;
    if (history.replaceState) history.replaceState(null, "", "#w-" + id);
    weaponList();
    renderMain();
    renderStats();
  }

  /* —— 左侧：武器图与数值 —— */
  function renderShowcase(w) {
    artEl.src = w.icon;
    artEl.alt = w.name + " 图标";
    nameEl.textContent = w.name;
    subEl.textContent = w.clsName + " · " + (isWeaponGroup(w.group) ? w.slot : w.type);
    var hasData = !!DATA.data[w.id];
    statsSec.hidden = !hasData;
    statsSec.classList.toggle("bstats--off", !hasData);
  }

  /* —— 右栏：游戏式改装树 —— */
  function chipsHtml(chips) {
    if (!chips || !chips.length) return "";
    var out = '<span class="chips-row">';
    chips.forEach(function (c) {
      out += '<span class="chip-delta chip-delta--' + (c.k || "info") + '">' + c.t + "</span>";
    });
    return out + "</span>";
  }

  function kindName(kind) {
    return kind === "clean" ? "无瑕" : kind === "balanced" ? "均衡" : "不稳定";
  }

  /* —— 投掷物：无数值加点，右栏展示官方描述 + 数值描述 —— */
  function throwHtml(th) {
    var rows = "";
    (th.stats || []).forEach(function (s) {
      rows += '<div class="bthrow__row"><dt>' + s.label + "</dt><dd>" + s.value + "</dd></div>";
    });
    return '<section class="bthrow" aria-label="投掷物数值描述">' +
      '<p class="bthrow__cap">投掷物 · 数值描述</p>' +
      (th.desc ? '<p class="bthrow__desc">' + th.desc + "</p>" : "") +
      '<dl class="bthrow__list">' + rows + "</dl>" +
      '<p class="bthrow__hint">投掷物没有模组栏，数值取自游戏本体数据与官方维基。</p>' +
      "</section>";
  }

  function renderMain() {
    var w = itemById(state.weapon);
    var d = DATA.data[state.weapon];
    if (!w) return;
    renderShowcase(w);
    if (!d) {
      statEl.innerHTML = "";
      dpsEl.textContent = "";
      var th = DATA.throwables && DATA.throwables[state.weapon];
      if (th) {
        mainEl.innerHTML = throwHtml(th);
      } else if (w.group === "equip" || w.group === "throw") {
        mainEl.innerHTML = '<p class="bnote">该条目的数据将在接入后开放。</p>';
      } else {
        mainEl.innerHTML = '<p class="bnote">模组与超频加点将在数据接入后开放。</p>';
      }
      return;
    }
    var tree = "";
    d.tiers.forEach(function (tier, ti) {
      var cells = "";
      tier.mods.forEach(function (m) {
        var on = state.mods[ti] === m.id ? " is-on" : "";
        cells +=
          '<button type="button" class="bcell' + on + '" data-tier="' + ti + '" data-mid="' + m.id + '"' +
          ' title="' + (m.en || m.name) + '"><span>' + m.name + "</span></button>";
      });
      var parts = tier.label.split(" · ");
      tree +=
        '<div class="btier"><p class="btier__tag">' + parts[0] +
        (parts[1] ? "<em>" + parts[1] + "</em>" : "") +
        '</p><div class="btier__cells">' + cells + "</div></div>";
    });
    var ocps = "";
    (d.ocs || []).forEach(function (oc) {
      var on = state.oc === oc.id ? " is-on" : "";
      ocps +=
        '<button type="button" class="bocp bocp--' + oc.kind + on + '" data-oc="' + oc.id + '" title="' + (oc.en || oc.name) + '">' +
        '<span class="boc__frame" aria-hidden="true"></span>' +
        '<span class="bocp__name">' + oc.name + "</span>" +
        '<span class="bocp__kind">' + kindName(oc.kind) + "</span></button>";
    });
    var ocBlock = ocps
      ? '<div class="bocs2"><p class="bocs2__cap">超频模组 · 最多 1 个</p><div class="bocgrid">' + ocps + "</div></div>"
      : "";
    mainEl.innerHTML =
      '<div class="btree">' + tree + "</div>" + ocBlock +
      '<div class="bdetail" data-bench-detail aria-live="polite"></div>';

    Array.prototype.forEach.call(mainEl.querySelectorAll(".bcell"), function (btn) {
      bindHover(btn, function () {
        return { type: "mod", tier: parseInt(btn.getAttribute("data-tier"), 10), mid: btn.getAttribute("data-mid") };
      });
      btn.addEventListener("click", function () {
        var ti = parseInt(btn.getAttribute("data-tier"), 10);
        var mid = btn.getAttribute("data-mid");
        state.mods[ti] = state.mods[ti] === mid ? null : mid;
        lastSel = state.mods[ti] ? { type: "mod", tier: ti, mid: mid } : null;
        hoverSel = null;
        hoverDetail = null;
        renderMain();
        renderStats();
      });
    });
    Array.prototype.forEach.call(mainEl.querySelectorAll(".bocp"), function (btn) {
      bindHover(btn, function () {
        return { type: "oc", id: btn.getAttribute("data-oc") };
      });
      btn.addEventListener("click", function () {
        var oc = btn.getAttribute("data-oc");
        state.oc = state.oc === oc ? null : oc;
        lastSel = state.oc ? { type: "oc", id: oc } : null;
        hoverSel = null;
        hoverDetail = null;
        renderMain();
        renderStats();
      });
    });
    renderDetail();
  }

  /* —— 悬停预览：指到模组/超频格时左栏对比「当前 → 选用后」，移开恢复 —— */
  function bindHover(btn, makeSel) {
    function enter() {
      hoverSel = makeSel();
      hoverDetail = hoverSel;
      renderStats();
      renderDetail();
    }
    function leave() {
      hoverSel = null;
      hoverDetail = null;
      renderStats();
      renderDetail();
    }
    btn.addEventListener("mouseenter", enter);
    btn.addEventListener("mouseleave", leave);
    btn.addEventListener("focus", enter);
    btn.addEventListener("blur", leave);
  }

  /* —— 详情框：鼠标悬停的模组/超频优先，移开后显示最近点选的效果说明 —— */
  function renderDetail() {
    var el = mainEl.querySelector("[data-bench-detail]");
    if (!el) return;
    var d = DATA.data[state.weapon];
    var sel = hoverDetail || lastSel;
    var html = "";
    if (d && sel) {
      if (sel.type === "mod" && d.tiers[sel.tier]) {
        var m = null;
        d.tiers[sel.tier].mods.forEach(function (x) {
          if (x.id === sel.mid) m = x;
        });
        if (m) {
          // 有特殊属性 chip 时只显示精简条目，官方长描述不再重复展示（无 chip 时兜底）
          var mFx = (!m.chips || !m.chips.length) && m.fx ? '<p class="bdetail__fx">' + m.fx + "</p>" : "";
          html = '<p class="bdetail__name">' + m.name +
                 (m.en ? '<em class="bdetail__en">' + m.en + "</em>" : "") + "</p>" + mFx + chipsHtml(m.chips);
        }
      } else if (sel.type === "oc") {
        d.ocs.forEach(function (x) {
          if (x.id === sel.id) {
            var oFx = (!x.chips || !x.chips.length) && x.fx ? '<p class="bdetail__fx">' + x.fx + "</p>" : "";
            html = '<p class="bdetail__name">' + x.name +
                   '<em class="bdetail__kind">超频 · ' + kindName(x.kind) + "</em>" +
                   (x.en ? '<em class="bdetail__en">' + x.en + "</em>" : "") + "</p>" + oFx + chipsHtml(x.chips);
          }
        });
      }
    }
    var hasOcs = !!(d && d.ocs && d.ocs.length);
    el.innerHTML = html ||
      '<p class="bdetail__hint">' +
      (hasOcs
        ? "点选模组或超频查看效果，再次点击取消。"
        : "点选模组查看效果，再次点击取消。") +
      "</p>";
  }

  /* —— 结算 —— */
  function applyOps(stats, ops, magMulExtra) {
    if (!ops) return;
    Object.keys(ops.add || {}).forEach(function (k) {
      if (k in stats) stats[k] += ops.add[k];
    });
    Object.keys(ops.mul || {}).forEach(function (k) {
      if (k in stats) stats[k] *= ops.mul[k];
    });
    if (magMulExtra) {
      Object.keys(magMulExtra).forEach(function (k) {
        if (k in stats) stats[k] *= magMulExtra[k];
      });
    }
  }

  /* pending 可选：{type:"mod",tier,mid} 或 {type:"oc",id}；返回应用预览后的加点状态（不写入 state） */
  function stateWith(pending) {
    var mods = state.mods;
    var ocId = state.oc;
    if (pending) {
      if (pending.type === "mod") {
        mods = {};
        Object.keys(state.mods).forEach(function (k) { mods[k] = state.mods[k]; });
        mods[pending.tier] = pending.mid;
      } else if (pending.type === "oc") {
        ocId = pending.id;
      }
    }
    return { mods: mods, oc: ocId };
  }

  /* 纯机制型模组/超频（没有可结算数值，如「电击尾迹」）：按名称作为特殊效果列出 */
  function isSpecial(x) {
    var ops = x.ops || {};
    return !Object.keys(ops.add || {}).length &&
      !Object.keys(ops.mul || {}).length &&
      !Object.keys(ops.mul_mag || {}).length;
  }

  /* 数值 chip（如「伤害 +3」「最大散布 ×0.5」）已由数值行实时结算，
     特殊效果汇总里跳过；条件增伤 / 异常状态 / 机制句 / 面板没有的特殊数值保留。
     判定：chip 以当前武器某条数值行的 label 开头，且整句是「标签 + 数值」格式。 */
  function statLabels(d) {
    var defs = (d && d.stats) || DATA.stats || [];
    return defs.map(function (x) { return x.label; }).filter(Boolean);
  }

  function isPanelNumericChip(text, labels) {
    if (!text || !/\d/.test(text)) return false;
    var h = text.split(/[0-9+\-×]/, 1)[0].replace(/\s+$/, "");
    if (!h || h.length < 2) return false;
    for (var i = 0; i < labels.length; i++) {
      var lb = labels[i];
      if (h === lb) return true;
      if (Math.abs(h.length - lb.length) <= 3 &&
          (h.indexOf(lb) >= 0 || lb.indexOf(h) >= 0)) return true;
    }
    return false;
  }

  /* 单个已选模组 / 超频要在面板底部常驻的特殊效果文本 */
  function effectTextsOf(x, labels) {
    var out = [];
    (x.chips || []).forEach(function (c) {
      if (c && c.t && !isPanelNumericChip(c.t, labels) && out.indexOf(c.t) < 0) {
        out.push(c.t);
      }
    });
    // 无 chip 的纯机制项才用名称兜底；纯数值项过滤后为空属正常（数值行已表达）
    if (!out.length && isSpecial(x) && x.name) out.push(x.name);
    return out;
  }

  function specialsOf(st) {
    var d = DATA.data[state.weapon];
    if (!d) return [];
    var labels = statLabels(d);
    var out = [];
    function add(x) {
      effectTextsOf(x, labels).forEach(function (t) {
        if (out.indexOf(t) < 0) out.push(t);
      });
    }
    d.tiers.forEach(function (tier, ti) {
      var mid = st.mods[ti];
      if (!mid) return;
      tier.mods.forEach(function (m) {
        if (m.id === mid) add(m);
      });
    });
    if (st.oc) {
      d.ocs.forEach(function (oc) {
        if (oc.id === st.oc) add(oc);
      });
    }
    return out;
  }

  function statText(def, val) {
    var unit = def.unit || "";
    return (def.signed && val > 0 ? "+" : "") + val + unit;
  }

  /* 当前选中的模组 / 超频触碰了哪些数值 key（用于让原本隐藏的行实时加入面板） */
  function touchedKeys(st) {
    var out = {};
    var d = DATA.data[state.weapon];
    if (!d) return out;
    function mark(ops) {
      if (!ops) return;
      ["add", "mul", "mul_mag"].forEach(function (sec) {
        Object.keys(ops[sec] || {}).forEach(function (k) { out[k] = 1; });
      });
    }
    d.tiers.forEach(function (tier, ti) {
      var mid = st.mods[ti];
      if (!mid) return;
      tier.mods.forEach(function (m) {
        if (m.id === mid) mark(m.ops);
      });
    });
    if (st.oc) {
      d.ocs.forEach(function (oc) {
        if (oc.id === st.oc) mark(oc.ops);
      });
    }
    return out;
  }

  /* pending 可选：{type:"mod",tier,mid} 或 {type:"oc",id}，用于悬停预览（不写入 state） */
  function compute(pending) {
    var d = DATA.data[state.weapon];
    if (!d) return null;
    var st = stateWith(pending);
    var mods = st.mods;
    var ocId = st.oc;
    var s = {};
    Object.keys(d.base).forEach(function (k) { s[k] = d.base[k]; });
    d.tiers.forEach(function (tier, ti) {
      var mid = mods[ti];
      if (!mid) return;
      tier.mods.forEach(function (m) {
        if (m.id === mid) applyOps(s, m.ops);
      });
    });
    if (ocId) {
      d.ocs.forEach(function (oc) {
        if (oc.id === ocId) {
          var ops = oc.ops || {};
          var magMul = ops.mul_mag ? { mag: ops.mul_mag } : null;
          applyOps(s, ops, magMul);
        }
      });
    }
    // M1000 蓄力伤害 = 伤害 × (1 + 蓄力加成%)；基础加成为 100（+100%）
    if (s.focus_bonus !== undefined && s.damage !== undefined) {
      s.focus = Math.round(s.damage * (1 + s.focus_bonus / 100) * 10) / 10;
    }
    // 武器与特殊道具 / 护甲：按各自 stats 定义的小数位与下限结算
    if (d.stats) {
      d.stats.forEach(function (def) {
        if (s[def.key] === undefined) return;
        var nd = def.digits === undefined ? 2 : def.digits;
        var f = Math.pow(10, nd);
        s[def.key] = Math.round(s[def.key] * f) / f;
        if (def.min !== undefined && s[def.key] < def.min) s[def.key] = def.min;
      });
      return s;
    }
    s.rof = Math.max(0, Math.round(s.rof * 10) / 10);
    s.damage = Math.round(s.damage * 10) / 10;
    s.reload = Math.round(s.reload * 100) / 100;
    s.spread = Math.max(0, Math.round(s.spread * 100) / 100);
    s.max_spread = Math.max(0, Math.round(s.max_spread * 100) / 100);
    s.recoil = Math.round(s.recoil * 100) / 100;
    if (s.mag !== undefined) s.mag = Math.round(s.mag * 100) / 100;
    if (s.ammo !== undefined) s.ammo = Math.round(s.ammo * 100) / 100;
    s.weak = Math.round(s.weak);
    s.stun = Math.round(s.stun);
    if (s.area !== undefined) s.area = Math.round(s.area * 100) / 100;
    return s;
  }

  /* 数值栏：条目与单位 = 游戏内改装面板（无进度条，纯数值）。
     primary 行始终显示；optional 行只在被选中的模组 / 超频触碰后实时加入。
     指针悬停某模组/超频时临时对比「当前 → 选用后」，并预览即将加入的新行。 */
  function renderStats() {
    var d = DATA.data[state.weapon];
    var w = itemById(state.weapon);
    if (!d) return;
    var defs = d.stats || DATA.stats;
    var now = compute();
    var preview = hoverSel ? compute(hoverSel) : null;
    var stNow = { mods: state.mods, oc: state.oc };
    var touchedNow = touchedKeys(stNow);
    var touchedNext = hoverSel ? touchedKeys(stateWith(hoverSel)) : null;
    var prevShown = lastShownKeys;
    var curSet = {};
    var html = "";
    defs.forEach(function (def) {
      var base = d.base[def.key];
      if (base === undefined) return;
      var cur = now[def.key];
      var v = preview ? preview[def.key] : cur;
      var curTouched = !!touchedNow[def.key];
      var nextTouched = !!(touchedNext && touchedNext[def.key]);
      var showCur = !def.optional || curTouched;
      var showNext = !!preview && (!def.optional || nextTouched);
      // 击晕时长为 0 或没有击晕几率时不单独显示时长（被模组直接改时长时除外）
      if (def.key === "stun_dur" && !now.stun && !curTouched) showCur = false;
      if (def.key === "stun_dur" && preview && !preview.stun && !nextTouched) showNext = false;
      if (!showCur && !showNext) return;
      if (showCur) curSet[def.key] = 1;
      var isNew = prevShown !== null && !prevShown[def.key];
      var unit = def.unit || "";
      var curText = statText(def, cur);
      var vText = statText(def, v);
      var diff = Math.round((v - cur) * 100) / 100;
      var changed = !!preview && diff !== 0;
      var better = def.better === "down" ? diff < 0 : diff > 0;
      var valCls = changed ? (better ? " is-up" : " is-down") : "";
      var tip = changed
        ? "当前 " + curText + " → 选用后 " + vText + "（" + (diff > 0 ? "+" : "") + diff + unit + "）"
        : "当前 " + curText;
      html +=
        '<div class="bstat' + (def.optional ? " bstat--opt" : "") + (isNew ? " is-new" : "") + '" title="' + tip + '">' +
        '<span class="bstat__label">' + def.label + "</span>" +
        '<span class="bstat__nums">' +
        (changed
          ? '<span class="bstat__base">' + curText + "</span>" +
            '<span class="bstat__arrow" aria-hidden="true">→</span>'
          : "") +
        '<span class="bstat__val' + valCls + '">' + vText + "</span>" +
        "</span></div>";
    });
    lastShownKeys = curSet;
    // 特殊效果（无独立数值行的机制词条）：选中后逐条以「+ 效果」追加在面板底部
    var curS = specialsOf(stNow);
    var nextS = hoverSel ? specialsOf(stateWith(hoverSel)) : null;
    var list = nextS || curS;
    if (list.length) {
      var curMap = {};
      curS.forEach(function (t) { curMap[t] = 1; });
      list.forEach(function (t) {
        var isNew = !!hoverSel && !curMap[t];
        html +=
          '<div class="bstat bstat--fx' + (isNew ? " is-new" : "") + '" title="' +
          (isNew ? "选用后新增特殊效果：" : "当前特殊效果：") + t + '">' +
          '<span class="bstat__fx">+ ' + t + "</span></div>";
      });
    }
    statEl.innerHTML = html;
    if (dpsEl) {
      dpsEl.hidden = !(w && isWeaponGroup(w.group));
      if (preview) {
        if (preview.damage !== undefined && preview.rof) {
          dpsEl.textContent = "DPS " + Math.round(preview.damage * preview.rof * 10) / 10;
        }
      } else if (now.damage !== undefined && now.rof) {
        dpsEl.textContent = "DPS " + Math.round(now.damage * now.rof * 10) / 10;
      }
    }
  }

  if (resetEl) {
    resetEl.addEventListener("click", function () {
      state.mods = {};
      state.oc = null;
      lastSel = null;
      hoverSel = null;
      hoverDetail = null;
      renderMain();
      renderStats();
    });
  }

  applyHash();
  weaponList();
  renderMain();
  renderStats();
  window.addEventListener("hashchange", function () {
    applyHash();
    weaponList();
    renderMain();
    renderStats();
  });
})();

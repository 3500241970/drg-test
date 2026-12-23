/* 词条自动链接（D-TL）
 * 词典由 build.py 内联到 #term-links-data：[[名称, 站点根相对 URL], ...]，按名称长度降序。
 * 只处理正文阅读区；每篇每个区块内同一词条仅首次出现加链接；
 * 跳过已有链接、标题、代码、按钮、台词引用与数据面板。SPA 重渲染由 MutationObserver 补处理。
 */
(function () {
  "use strict";

  var dataEl = document.getElementById("term-links-data");
  if (!dataEl) return;

  var pairs;
  try {
    pairs = JSON.parse(dataEl.textContent || "[]");
  } catch (e) {
    return;
  }
  if (!Array.isArray(pairs) || !pairs.length) return;

  var ROOT = document.documentElement.getAttribute("data-root") || "";

  // 阅读区：Wiki 长文 / 静态词条正文 / 伤害长文 / 生物描述与机制 / 特长机制 / 各页摘要。
  var ZONE_SEL = [
    ".wl",
    ".doc",
    ".db-long",
    ".bm-desc__text",
    ".bm-mech__text",
    ".pm-base",
    ".rm-sum"
  ].join(",");

  // 区块内不处理的元素（已有交互、标题、代码、台词、纯数据面板）。
  // 注意：.rm-info 同时被伤害页用作长文外层（内含 .db-long），不能整体跳过；
  // 速览 / facts 面板本身不在 ZONE_SEL 里，不会被扫描到。
  var SKIP_SEL = [
    "a", "button", "h1", "h2", "h3", "h4", "h5", "h6",
    "code", "pre", "kbd", "samp", "cite",
    "input", "textarea", "select", "option", "script", "style",
    ".wl-quote", ".rl-quote",
    ".pm-lv", ".pm-fixed",
    ".bm-data", ".bm-res", ".bm-diff",
    ".rm-numlist", ".rm-biomes",
    ".rl-chips", ".rl-facts"
  ].join(",");

  var map = Object.create(null);
  var asciiTerms = Object.create(null);
  var escaped = [];

  function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  pairs.forEach(function (p) {
    var term = p && p[0];
    var url = p && p[1];
    if (!term || !url || map[term]) return;
    map[term] = url;
    escaped.push(escapeRe(term));
    if (/[A-Za-z0-9]/.test(term)) asciiTerms[term] = true;
  });

  if (!escaped.length) return;

  // 词典已按长度降序；同一位置正则取最长候选。
  var termRe = new RegExp(escaped.join("|"), "g");
  var asciiBoundary = /[A-Za-z0-9-]/;

  var processed = new WeakSet();

  function absoluteUrl(href) {
    try {
      return new URL(ROOT + href, location.href);
    } catch (e) {
      return null;
    }
  }

  // 与当前页 / 当前选中条目相同的目标不包链接（点了也不会变）。
  function isSelf(href) {
    var u = absoluteUrl(href);
    if (!u) return false;
    if (u.pathname !== location.pathname) return false;
    var targetHash = decodeURIComponent(u.hash || "");
    var currentHash = decodeURIComponent(location.hash || "");
    if (!targetHash) return true; // 同页无锚点（如加点台首页）
    return targetHash === currentHash;
  }

  function linkZone(zone) {
    if (processed.has(zone)) return;
    processed.add(zone);

    var seen = Object.create(null);
    var textNodes = [];
    var walker = document.createTreeWalker(zone, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        var value = node.nodeValue;
        if (!value || !value.trim()) return NodeFilter.FILTER_REJECT;
        var parent = node.parentElement;
        if (!parent || parent.closest(SKIP_SEL)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    while (walker.nextNode()) textNodes.push(walker.currentNode);

    textNodes.forEach(function (textNode) {
      var str = textNode.nodeValue;
      if (!str || str.length < 2) return;

      termRe.lastIndex = 0;
      var match;
      var frag = null;
      var last = 0;

      while ((match = termRe.exec(str)) !== null) {
        var term = match[0];
        var idx = match.index;
        var end = idx + term.length;

        // 含字母数字的词条（型号代码等）要求两侧不是标识符字符，避免 GK2 匹配进 GK25。
        if (asciiTerms[term]) {
          var before = idx > 0 ? str.charAt(idx - 1) : "";
          var after = end < str.length ? str.charAt(end) : "";
          if (asciiBoundary.test(before) || asciiBoundary.test(after)) continue;
        }

        var url = map[term];
        if (!url || seen[term] || isSelf(url)) continue;

        if (!frag) frag = document.createDocumentFragment();
        if (idx > last) frag.appendChild(document.createTextNode(str.slice(last, idx)));

        var a = document.createElement("a");
        a.className = "term-link";
        a.href = ROOT + url;
        a.textContent = term;
        frag.appendChild(a);

        last = end;
        seen[term] = true;
      }

      if (frag) {
        if (last < str.length) frag.appendChild(document.createTextNode(str.slice(last)));
        if (textNode.parentNode) textNode.parentNode.replaceChild(frag, textNode);
      }
    });
  }

  function scan(root) {
    if (!root || root.nodeType !== 1 && root.nodeType !== 9) return;
    var zones = [];
    if (root.nodeType === 1 && root.matches && root.matches(ZONE_SEL)) zones.push(root);
    if (root.querySelectorAll) {
      root.querySelectorAll(ZONE_SEL).forEach(function (z) { zones.push(z); });
    }
    zones.forEach(function (z) {
      if (!processed.has(z)) linkZone(z);
    });
  }

  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    // 用 setTimeout 而非 requestIdleCallback：深链展开动画后的延迟渲染也要稳定补上。
    setTimeout(function () {
      scheduled = false;
      scan(document);
    }, 80);
  }

  // 各交互页切换条目时整体重建右栏，新增节点里会出现新的阅读区。
  var observer = new MutationObserver(function (mutations) {
    for (var i = 0; i < mutations.length; i++) {
      var added = mutations[i].addedNodes;
      for (var j = 0; j < added.length; j++) {
        var n = added[j];
        if (n.nodeType === 1 && (n.matches && n.matches(ZONE_SEL) || n.querySelector && n.querySelector(ZONE_SEL))) {
          schedule();
          return;
        }
      }
    }
  });

  scan(document);
  observer.observe(document.documentElement, { childList: true, subtree: true });

  // 同页 hash 切换若复用容器，hashchange 后补扫一次（已处理区块由 WeakSet 跳过）。
  window.addEventListener("hashchange", function () { setTimeout(scan, 300); });
})();

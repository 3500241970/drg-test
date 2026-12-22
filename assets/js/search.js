/* 全站搜索：读取构建时嵌入的词条索引，纯前端打分检索。
 * 索引来源：search.html 内 <script id="drg-search">（build.py search_block() 生成）。 */
(function () {
  "use strict";

  var holder = document.getElementById("drg-search");
  var form = document.querySelector("[data-search-form]");
  var input = document.querySelector("[data-search-input]");
  var resultsEl = document.querySelector("[data-search-results]");
  var countEl = document.querySelector("[data-search-count]");
  if (!holder || !form || !input || !resultsEl || !countEl) return;

  var index;
  try {
    index = JSON.parse(holder.textContent).entries || [];
  } catch (event) {
    countEl.textContent = "索引加载失败，请重新构建站点。";
    return;
  }

  function getParam(name) {
    var query = window.location.search.replace(/^\?/, "");
    var parts = query.split("&");
    for (var i = 0; i < parts.length; i += 1) {
      var kv = parts[i].split("=");
      if (decodeURIComponent(kv[0] || "") === name) {
        try {
          return decodeURIComponent((kv[1] || "").replace(/\+/g, " "));
        } catch (event) {
          return kv[1] || "";
        }
      }
    }
    return "";
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function tokenize(query) {
    return query.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
  }

  function countOccurrences(haystack, needle) {
    var n = 0;
    var pos = 0;
    var hay = haystack.toLowerCase();
    while ((pos = hay.indexOf(needle, pos)) !== -1) {
      n += 1;
      pos += needle.length;
    }
    return n;
  }

  /* AND 语义：每个关键词都得分命中，条目才计入结果。 */
  function scoreEntry(entry, tokens) {
    var title = String(entry.title || "").toLowerCase();
    var summary = String(entry.summary || "").toLowerCase();
    var headings = (entry.headings || []).join(" ").toLowerCase();
    var text = String(entry.text || "").toLowerCase();
    var total = 0;
    for (var i = 0; i < tokens.length; i += 1) {
      var token = tokens[i];
      var score = 0;
      if (title.indexOf(token) !== -1) score += 40;
      if (headings.indexOf(token) !== -1) score += 12;
      if (summary.indexOf(token) !== -1) score += 8;
      score += Math.min(countOccurrences(text, token), 3) * 2;
      if (score === 0) return 0;
      total += score;
    }
    return total;
  }

  function snippet(entry, tokens) {
    var text = String(entry.text || "");
    var lower = text.toLowerCase();
    var pos = -1;
    for (var i = 0; i < tokens.length && pos === -1; i += 1) {
      pos = lower.indexOf(tokens[i]);
    }
    if (pos === -1) {
      return escapeHtml(text.slice(0, 140)) + (text.length > 140 ? "…" : "");
    }
    var start = Math.max(0, pos - 60);
    var end = Math.min(text.length, pos + 80);
    var piece = text.slice(start, end);
    var pattern = new RegExp("(" + tokens.map(escapeRegExp).join("|") + ")", "gi");
    var html = escapeHtml(piece).replace(pattern, "<mark>$1</mark>");
    return (start > 0 ? "…" : "") + html + (end < text.length ? "…" : "");
  }

  function renderResults(query) {
    var tokens = tokenize(query);
    resultsEl.innerHTML = "";
    if (!tokens.length) {
      countEl.textContent = "输入关键词开始检索；也可以直接点下方热门词条。";
      return;
    }
    var scored = [];
    for (var i = 0; i < index.length; i += 1) {
      var score = scoreEntry(index[i], tokens);
      if (score > 0) scored.push({ score: score, entry: index[i] });
    }
    scored.sort(function (a, b) { return b.score - a.score; });
    if (!scored.length) {
      countEl.textContent = "没有找到与「" + query + "」相关的词条。换个更短的关键词，或从下方热门词条进入。";
      return;
    }
    countEl.textContent = "找到 " + scored.length + " 条与「" + query + "」相关的词条（按相关度排序）。";
    var html = '<ol class="search-hitlist">';
    for (var j = 0; j < scored.length; j += 1) {
      var entry = scored[j].entry;
      html += '<li class="search-hit"><a class="search-hit__link" href="' + encodeURI(entry.url) + '">'
        + '<span class="search-hit__type">' + escapeHtml(entry.type) + '</span>'
        + '<strong class="search-hit__title">' + escapeHtml(entry.title) + '</strong>'
        + '<span class="search-hit__sum">' + escapeHtml(entry.summary) + '</span>'
        + '<p class="search-hit__snip">' + snippet(entry, tokens) + '</p>'
        + '</a></li>';
    }
    html += "</ol>";
    resultsEl.innerHTML = html;
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var query = input.value.trim();
    if (window.history && window.history.replaceState) {
      var url = window.location.pathname + (query ? "?q=" + encodeURIComponent(query) : "");
      window.history.replaceState(null, "", url);
    }
    renderResults(query);
  });

  var initial = getParam("q");
  if (initial) input.value = initial;
  renderResults(initial);
})();

/* 中药柜位置查询 —— 查询逻辑
 * 数据（HERB_DATA）随页面打开即已加载到浏览器内存，
 * 输入时实时过滤，全程本地计算，无任何网络等待。
 */
(function () {
    "use strict";

    // ---------- 打开页面即完成数据加载与索引预建 ----------
    // 预建小写索引，避免每次查询都重复做 toLowerCase
    const indexed = HERB_DATA.map(function (item, i) {
        return {
            name: item.name,
            location: item.location,
            pinyin: item.pinyin.toLowerCase(),
            letterComb: item.letterComb.toLowerCase(),
            nameLower: item.name.toLowerCase(),
            idx: i
        };
    });

    // 精确名称 -> 快速定位（如需）
    const byName = new Map();
    indexed.forEach(function (item) {
        if (!byName.has(item.nameLower)) byName.set(item.nameLower, []);
        byName.get(item.nameLower).push(item);
    });

    const inputEl = document.getElementById("herbInput");
    const resultEl = document.getElementById("result");
    const countEl = document.getElementById("loadedCount");
    const statusEl = document.getElementById("statusLine");

    if (countEl) {
        countEl.textContent = String(indexed.length);
    }
    if (statusEl) {
        statusEl.textContent = "数据已加载完毕，输入即可实时查询";
    }

    // ---------- 工具函数 ----------
    function esc(s) {
        return String(s).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
    }

    // 在 name 中高亮命中的片段（只对数据里的字符串做包裹，用户输入仅用于定位，不直接注入）
    function highlightName(name, query, from, to) {
        const escaped = esc(name);
        const lower = name.toLowerCase();
        const q = query.toLowerCase();
        // 找所有出现位置（限前 5 处，避免恶意长串导致高亮过多）
        const hits = [];
        let pos = 0;
        while (pos < lower.length && hits.length < 5) {
            const p = lower.indexOf(q, pos);
            if (p === -1) break;
            hits.push(p);
            pos = p + q.length;
        }
        if (hits.length === 0) return escaped;
        let out = "";
        let last = 0;
        hits.forEach(function (p) {
            out += escaped.slice(last, p) + "<mark>" + escaped.slice(p, p + q.length) + "</mark>";
            last = p + q.length;
        });
        out += escaped.slice(last);
        return out;
    }

    // ---------- 匹配与排序 ----------
    // 返回匹配项数组，附带匹配类型与优先级（用于排序）
    function matchItems(query) {
        const q = query.toLowerCase();
        const exactByName = byName.get(q);
        const results = [];

        indexed.forEach(function (item) {
            const nameIdx = item.nameLower.indexOf(q);
            const pyIdx = item.pinyin.indexOf(q);
            const lcIdx = item.letterComb.indexOf(q);

            let type = null;
            let prio = 99;

            if (nameIdx === 0 && item.nameLower === q) {
                type = "中文";
                prio = 0;
            } else if (nameIdx === 0) {
                type = "中文";
                prio = 1;
            } else if (nameIdx > 0) {
                type = "中文";
                prio = 2;
            } else if (pyIdx === 0 && item.pinyin === q) {
                type = "拼音";
                prio = 3;
            } else if (pyIdx === 0) {
                type = "拼音";
                prio = 4;
            } else if (pyIdx > 0) {
                type = "拼音";
                prio = 5;
            } else if (lcIdx === 0 && item.letterComb === q) {
                type = "首字母";
                prio = 6;
            } else if (lcIdx === 0) {
                type = "首字母";
                prio = 7;
            } else if (lcIdx > 0) {
                type = "首字母";
                prio = 8;
            }

            if (type) {
                results.push({ item: item, type: type, prio: prio, nameIdx: nameIdx });
            }
        });

        // 按优先级排序，再按位置号排序，结果更稳定
        results.sort(function (a, b) {
            if (a.prio !== b.prio) return a.prio - b.prio;
            return a.item.location.localeCompare(b.item.location, "zh-Hans-CN", { numeric: true });
        });
        return results;
    }

    // ---------- 渲染 ----------
    function render(input) {
        const q = input.trim();
        resultEl.innerHTML = "";
        if (q === "") {
            const hint = document.createElement("div");
            hint.className = "result-item";
            hint.textContent = "请输入中药名、拼音或每个字首字母组合";
            resultEl.appendChild(hint);
            return;
        }

        const matches = matchItems(q);
        if (matches.length === 0) {
            const div = document.createElement("div");
            div.className = "result-item";
            div.innerHTML = '未查询到包含“' + esc(q) + '”的中药';
            resultEl.appendChild(div);
            return;
        }

        const head = document.createElement("div");
        head.className = "result-item result-head";
        head.textContent = "找到 " + matches.length + " 个结果：";
        resultEl.appendChild(head);

        // 一次性生成 HTML，减少 DOM 操作
        let html = "";
        matches.forEach(function (m) {
            const nameHtml = highlightName(m.item.name, q);
            html += '<div class="result-item"><span class="herb-name">' + nameHtml +
                '</span><span class="location-text">' + esc(m.item.location) +
                '</span><span class="match-type">' + m.type + "</span></div>";
        });
        resultEl.insertAdjacentHTML("beforeend", html);
    }

    // ---------- 实时输入：防抖 120ms，保证流畅 ----------
    let timer = null;
    function onInput() {
        clearTimeout(timer);
        timer = setTimeout(function () {
            render(inputEl.value);
        }, 120);
    }

    // 立即查询（回车 / 按钮）
    function searchNow() {
        clearTimeout(timer);
        render(inputEl.value);
    }

    inputEl.addEventListener("input", onInput);
    inputEl.addEventListener("keydown", function (e) {
        if (e.key === "Enter") searchNow();
    });
    document.getElementById("searchBtn").addEventListener("click", searchNow);

    // 打开页面即把焦点放到输入框，可直接开始输入
    inputEl.focus();
})();

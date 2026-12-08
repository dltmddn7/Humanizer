/*
 * 휴머나이저 엔진
 * humanize(text, { mode, strength }) : 문장 변환
 * score(text)                        : AI 문체 지수 (0~100, 참고용)
 * diffHtml(before, after)            : 바뀐 부분을 <mark>로 감싼 HTML
 */
(function (global) {
  "use strict";

  const R = global.HumanRules;

  /* ---------- 공통 도구 ---------- */
  const lastPick = new Map();

  function pick(alts, key) {
    if (alts.length === 1) return alts[0];
    const prev = lastPick.get(key);
    let choice;
    let guard = 0;
    do {
      choice = alts[Math.floor(Math.random() * alts.length)];
      guard++;
    } while (choice === prev && guard < 5);
    lastPick.set(key, choice);
    return choice;
  }

  function fireChance(strength) {
    return [0, 0.55, 0.8, 1][strength] || 0.8;
  }

  function allowed(rule, opts) {
    if (rule.level > opts.strength) return false;
    if (rule.modes && rule.modes.indexOf(opts.mode) === -1) return false;
    return true;
  }

  function capitalize(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function isUpper(ch) {
    return ch && ch !== ch.toLowerCase() && ch === ch.toUpperCase();
  }

  /* 한 규칙을 적용 (확률적으로) */
  function applyRule(str, rule, opts, key) {
    const chance = fireChance(opts.strength);
    return str.replace(rule.re, function () {
      const args = Array.prototype.slice.call(arguments);
      const match = args[0];
      if (Math.random() > chance) return match;
      const alt = pick(rule.alts, key);
      let out;
      if (typeof alt === "function") {
        out = alt.apply(null, args);
      } else {
        out = alt.replace(/\$(\d)/g, (_, n) => args[Number(n)] || "");
      }
      if (out && isUpper(match.charAt(0)) && !isUpper(out.charAt(0))) out = capitalize(out);
      return out;
    });
  }

  /* 끝맺음 변환: 처음 맞는 규칙 하나만 적용 */
  function applyEnding(core, table) {
    for (let i = 0; i < table.length; i++) {
      const re = table[i][0];
      if (re.test(core)) return core.replace(re, table[i][1]);
    }
    return core;
  }

  function detectLang(s) {
    const ko = (s.match(/[가-힣]/g) || []).length;
    const en = (s.match(/[A-Za-z]/g) || []).length;
    return ko >= en ? "ko" : "en";
  }

  /* ---------- 문장 나누기 ---------- */
  function splitSentences(paragraph) {
    const parts = paragraph.match(/[^.!?。…]*(?:[.!?。…]+["'”’)\]]*|$)\s*/g) || [];
    return parts.filter((p) => p.length > 0);
  }

  function dissect(sentence) {
    const m = sentence.match(/^(\s*)([\s\S]*?)([.!?。…]*["'”’)\]]*)(\s*)$/);
    return { lead: m[1], core: m[2], punct: m[3], trail: m[4] };
  }

  /* ---------- 한국어 처리 ---------- */
  function humanizeKo(core, opts) {
    let out = core;

    for (let i = 0; i < R.KO_START.length; i++) {
      const rule = R.KO_START[i];
      if (!allowed(rule, opts) || !rule.re.test(out)) continue;
      out = applyRule(out, rule, opts, "ks" + i);
      break;
    }

    R.KO_INLINE.forEach((rule, i) => {
      if (allowed(rule, opts)) out = applyRule(out, rule, opts, "ki" + i);
    });

    if (opts.mode === "casual") out = applyEnding(out, R.KO_TO_CASUAL);
    if (opts.mode === "formal") out = applyEnding(out, R.KO_TO_FORMAL);

    return out.replace(/\s{2,}/g, " ");
  }

  /* ---------- 영어 처리 ---------- */
  function humanizeEn(core, opts) {
    let out = core;

    for (let i = 0; i < R.EN_START.length; i++) {
      const rule = R.EN_START[i];
      if (!allowed(rule, opts) || !rule.re.test(out)) continue;
      out = applyRule(out, rule, opts, "es" + i);
      break;
    }

    R.EN_INLINE.forEach((rule, i) => {
      if (allowed(rule, opts)) out = applyRule(out, rule, opts, "ei" + i);
    });

    const contract =
      opts.mode === "casual" || (opts.mode === "natural" && opts.strength >= 2 && Math.random() < 0.5);
    if (contract) {
      R.EN_CONTRACTIONS.forEach(([re, rep]) => {
        out = out.replace(re, (m) => (isUpper(m.charAt(0)) ? capitalize(rep) : rep));
      });
    }

    // 너무 긴 문장은 둘로 나눔
    if (opts.strength >= 2 && out.split(/\s+/).length > 28) {
      const mid = out.length / 2;
      let best = -1;
      let bestWord = "";
      out.replace(/, (and|but|so) /g, (m, w, idx) => {
        if (best === -1 || Math.abs(idx - mid) < Math.abs(best - mid)) {
          best = idx;
          bestWord = w;
        }
        return m;
      });
      if (best > 0) {
        out = out.slice(0, best) + ". " + capitalize(bestWord) + " " + out.slice(best + bestWord.length + 3);
      }
    }

    out = out.replace(/\s{2,}/g, " ");
    return out.charAt(0) ? capitalize(out) : out;
  }

  /* ---------- 공개 함수: 변환 ---------- */
  function humanize(text, options) {
    const opts = {
      mode: (options && options.mode) || "natural",
      strength: Number((options && options.strength) || 2)
    };
    lastPick.clear();

    return text
      .split(/(\n+)/)
      .map((chunk) => {
        if (/^\n+$/.test(chunk) || !chunk.trim()) return chunk;
        return splitSentences(chunk)
          .map((sentence) => {
            const d = dissect(sentence);
            if (!d.core.trim()) return sentence;
            const lang = detectLang(d.core);
            const core = lang === "ko" ? humanizeKo(d.core, opts) : humanizeEn(d.core, opts);
            return d.lead + core + d.punct + d.trail;
          })
          .join("");
      })
      .join("");
  }

  /* ---------- 공개 함수: AI 문체 지수 ---------- */
  function countMarkers(core) {
    let count = 0;
    const lang = detectLang(core);
    const starts = lang === "ko" ? R.KO_START : R.EN_START;
    const inline = lang === "ko" ? R.KO_INLINE : R.EN_INLINE;

    if (starts.some((r) => r.level === 1 && r.re.test(core))) count++;
    inline.forEach((r) => {
      if (r.level !== 1) return;
      const m = core.match(r.re);
      if (m) count += m.length;
    });
    R.EXTRA_MARKERS.forEach((re) => {
      const m = core.match(re);
      if (m) count += m.length;
    });
    return count;
  }

  function score(text) {
    if (!text || text.replace(/\s/g, "").length < 20) return null;

    const cores = [];
    text.split(/\n+/).forEach((p) => {
      splitSentences(p).forEach((s) => {
        const c = dissect(s).core.trim();
        if (c) cores.push(c);
      });
    });
    const n = cores.length;
    if (!n) return null;

    // 1) 상투적 표현 빈도
    const markers = cores.reduce((sum, c) => sum + countMarkers(c), 0);
    const markerScore = Math.min(markers / n / 0.8, 1) * 50;

    // 2) 문장 길이의 단조로움
    const lens = cores.map((c) => c.length);
    const mean = lens.reduce((a, b) => a + b, 0) / n;
    const sd = Math.sqrt(lens.reduce((a, b) => a + (b - mean) * (b - mean), 0) / n);
    const cv = mean ? sd / mean : 0;
    const burstScore = n >= 3 ? (1 - Math.min(cv / 0.55, 1)) * 30 : 15;

    // 3) 같은 어미 반복
    const ends = {};
    cores.forEach((c) => {
      const e = c.slice(-2);
      ends[e] = (ends[e] || 0) + 1;
    });
    const top = Math.max.apply(null, Object.values(ends)) / n;
    const monoScore = n >= 3 ? Math.max(0, (top - 0.4) / 0.6) * 20 : 10;

    return Math.round(Math.min(100, markerScore + burstScore + monoScore));
  }

  /* ---------- 공개 함수: 바뀐 부분 표시 ---------- */
  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  function diffHtml(before, after) {
    const a = before.match(/\s+|[^\s]+/g) || [];
    const b = after.match(/\s+|[^\s]+/g) || [];

    if (a.length * b.length > 4000000) {
      return { html: escapeHtml(after), changes: 0 };
    }

    // LCS 표 (뒤에서부터)
    const rows = a.length + 1;
    const cols = b.length + 1;
    const dp = new Uint16Array(rows * cols);
    for (let i = a.length - 1; i >= 0; i--) {
      for (let j = b.length - 1; j >= 0; j--) {
        dp[i * cols + j] =
          a[i] === b[j]
            ? dp[(i + 1) * cols + j + 1] + 1
            : Math.max(dp[(i + 1) * cols + j], dp[i * cols + j + 1]);
      }
    }

    // b의 각 토큰이 원문에 있던 것인지 표시
    const kept = new Array(b.length).fill(false);
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) {
        kept[j] = true;
        i++;
        j++;
      } else if (dp[(i + 1) * cols + j] >= dp[i * cols + j + 1]) {
        i++;
      } else {
        j++;
      }
    }

    // 공백은 앞뒤가 모두 바뀐 경우에만 바뀐 것으로 묶음
    for (let k = 0; k < b.length; k++) {
      if (/^\s+$/.test(b[k])) {
        const prevChanged = k > 0 && !kept[k - 1];
        const nextChanged = k < b.length - 1 && !kept[k + 1];
        kept[k] = !(prevChanged && nextChanged);
      }
    }

    let html = "";
    let changes = 0;
    let open = false;
    for (let k = 0; k < b.length; k++) {
      if (!kept[k] && !open) {
        html += "<mark>";
        open = true;
        changes++;
      } else if (kept[k] && open) {
        html += "</mark>";
        open = false;
      }
      html += escapeHtml(b[k]);
    }
    if (open) html += "</mark>";

    return { html, changes };
  }

  global.Humanizer = { humanize, score, diffHtml };
})(window);

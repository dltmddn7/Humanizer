/*
 * 원문 유사도 점검 (패러프레이징 품질 확인용)
 * Similarity.analyze(original, rewritten)
 *   → { overall: 0~100, flagged: n, sentences: [{ text, overlap, run, flagged }] }
 * Similarity.renderHtml(result) → 원문과 너무 비슷한 문장을 <mark class="similar">로 감싼 HTML
 *
 * 기준: 문장 안의 두 단어 묶음 중 원문에도 있는 비율(overlap),
 *       원문과 똑같이 이어지는 가장 긴 단어 수(run)
 */
(function (global) {
  "use strict";

  const PARTICLES = /(에서는|에서|으로|에게|까지|부터|처럼|보다|이나|은|는|이|가|을|를|의|에|로|와|과|도|만)$/;
  const FLAG_OVERLAP = 0.5;
  const FLAG_RUN = 5;

  function words(s) {
    return (s.toLowerCase().match(/[가-힣a-z0-9]+/g) || []).map((w) =>
      /[가-힣]/.test(w) && w.length > 2 ? w.replace(PARTICLES, "") : w
    );
  }

  function bigrams(ws) {
    const out = [];
    for (let i = 0; i < ws.length - 1; i++) out.push(ws[i] + " " + ws[i + 1]);
    return out;
  }

  function longestRun(a, b) {
    // a(문장)와 b(원문 전체)에서 연속으로 같은 단어가 이어지는 최대 길이
    let best = 0;
    let prev = new Uint16Array(b.length + 1);
    for (let i = 1; i <= a.length; i++) {
      const cur = new Uint16Array(b.length + 1);
      for (let j = 1; j <= b.length; j++) {
        if (a[i - 1] === b[j - 1]) {
          cur[j] = prev[j - 1] + 1;
          if (cur[j] > best) best = cur[j];
        }
      }
      prev = cur;
    }
    return best;
  }

  function splitSentences(text) {
    const parts = text.match(/[^.!?。\n]*(?:[.!?。]+["'”’)\]]*|\n+|$)[ \t]*/g) || [];
    return parts.filter((p) => p.length > 0);
  }

  function analyze(original, rewritten) {
    const origWords = words(original);
    const origSet = new Set(bigrams(origWords));
    let shared = 0;
    let total = 0;

    const sentences = splitSentences(rewritten).map((text) => {
      const ws = words(text);
      const bg = bigrams(ws);
      if (bg.length < 2) return { text, overlap: 0, run: 0, flagged: false };
      const hit = bg.filter((g) => origSet.has(g)).length;
      shared += hit;
      total += bg.length;
      const overlap = hit / bg.length;
      const run = longestRun(ws, origWords);
      return { text, overlap, run, flagged: overlap >= FLAG_OVERLAP || run >= FLAG_RUN };
    });

    return {
      overall: total ? Math.round((shared / total) * 100) : 0,
      flagged: sentences.filter((s) => s.flagged).length,
      sentences
    };
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  function renderHtml(result) {
    return result.sentences
      .map((s) => {
        if (!s.flagged) return escapeHtml(s.text);
        const m = s.text.match(/^([\s\S]*?)(\s*)$/);
        const tip = "원문과 " + Math.round(s.overlap * 100) + "% 겹침 · 최대 " + s.run + "단어 연속 일치";
        return '<mark class="similar" title="' + tip + '">' + escapeHtml(m[1]) + "</mark>" + escapeHtml(m[2]);
      })
      .join("");
  }

  global.Similarity = { analyze, renderHtml };
})(window);

/*
 * 원문과 결과물의 3어절(3-gram) 일치율 계산
 * trigramOverlap(original, result)
 *   → { ratio: 0~1, matched, total, phrases: ["원문과 겹친 어구", ...] }
 */

function normalize(word) {
  return word.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
}

/** 결과 글을 [원래 어절, 비교용 어절] 쌍으로 */
function tokens(text) {
  return text
    .split(/\s+/)
    .map((raw) => ({ raw, norm: normalize(raw) }))
    .filter((t) => t.norm);
}

function trigramKey(list, i) {
  return list[i].norm + " " + list[i + 1].norm + " " + list[i + 2].norm;
}

export function trigramOverlap(original, result) {
  const orig = tokens(original);
  const out = tokens(result);

  const origSet = new Set();
  for (let i = 0; i + 3 <= orig.length; i++) origSet.add(trigramKey(orig, i));

  const total = Math.max(out.length - 2, 0);
  if (!total) return { ratio: 0, matched: 0, total: 0, phrases: [] };

  // 원문에도 있는 3어절 묶음에 속한 결과 어절 표시
  const covered = new Array(out.length).fill(false);
  let matched = 0;
  for (let i = 0; i + 3 <= out.length; i++) {
    if (origSet.has(trigramKey(out, i))) {
      matched++;
      covered[i] = covered[i + 1] = covered[i + 2] = true;
    }
  }

  // 이어진 구간을 어구로 묶음
  const phrases = [];
  let start = -1;
  for (let i = 0; i <= out.length; i++) {
    if (i < out.length && covered[i]) {
      if (start === -1) start = i;
    } else if (start !== -1) {
      phrases.push(out.slice(start, i).map((t) => t.raw).join(" "));
      start = -1;
    }
  }

  return { ratio: matched / total, matched, total, phrases };
}

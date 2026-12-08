/*
 * 출처 표기 (APA 7 / MLA 9 / Chicago 저자-연도)
 * Citation.inText(src, style)            : 본문 인용 표시  예) (홍길동, 2023, p. 12)
 * Citation.reference(src, style)         : 참고문헌 항목 { html, text }
 * Citation.apply(text, cite, placement)  : 글에 본문 인용 표시를 끼워 넣음
 *
 * src = { type: "article"|"book"|"web", authors, year, title, container,
 *         volume, issue, pages, citePage, url }
 * authors 는 ; 로 구분. 영어 이름은 "Smith, John" 또는 "John Smith"
 */
(function (global) {
  "use strict";

  const IT_OPEN = "\u0001";
  const IT_CLOSE = "\u0002";
  const it = (s) => (s ? IT_OPEN + s + IT_CLOSE : "");
  const isKo = (s) => /[가-힣]/.test(s || "");

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  function finish(raw) {
    const clean = raw
      .replace(/\s+/g, " ")
      .replace(/\s+([.,:])/g, "$1")
      .replace(/\.{2,}/g, ".")
      .trim();
    return {
      text: clean.replace(/[\u0001\u0002]/g, ""),
      html: escapeHtml(clean).replace(/\u0001/g, "<i>").replace(/\u0002/g, "</i>")
    };
  }

  /* ---------- 저자 ---------- */
  function parseAuthors(raw) {
    return (raw || "")
      .split(/[;\n]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name) => {
        if (isKo(name)) return { ko: true, last: name.replace(/\s+/g, ""), first: "" };
        if (name.includes(",")) {
          const [last, ...rest] = name.split(",");
          return { ko: false, last: last.trim(), first: rest.join(" ").trim() };
        }
        const parts = name.split(/\s+/);
        const last = parts.pop();
        return { ko: false, last, first: parts.join(" ") };
      });
  }

  function initials(first) {
    return first
      .split(/[\s]+/)
      .filter(Boolean)
      .map((p) => p.split("-").map((q) => q.charAt(0).toUpperCase() + ".").join("-"))
      .join(" ");
  }

  // 참고문헌용 저자 목록
  function refAuthors(list, style) {
    if (!list.length) return "";
    if (list[0].ko) {
      if (style !== "apa" && list.length >= 3) return list[0].last + " 외";
      return list.map((a) => a.last).join(", ");
    }
    if (style === "apa") {
      const names = list.map((a) => a.last + (a.first ? ", " + initials(a.first) : ""));
      if (names.length === 1) return names[0];
      return names.slice(0, -1).join(", ") + ", & " + names[names.length - 1];
    }
    // MLA, Chicago: 첫 저자만 "성, 이름", 나머지는 "이름 성"
    const firstName = list[0].last + (list[0].first ? ", " + list[0].first : "");
    if (list.length === 1) return firstName;
    if (style === "mla" && list.length >= 3) return firstName + ", et al";
    const rest = list.slice(1).map((a) => (a.first ? a.first + " " : "") + a.last);
    if (rest.length === 1) return firstName + ", and " + rest[0];
    return firstName + ", " + rest.slice(0, -1).join(", ") + ", and " + rest[rest.length - 1];
  }

  // 본문 인용용 저자 표기
  function citeAuthors(list, style, title) {
    if (!list.length) {
      const short = (title || "").split(/\s+/).slice(0, 4).join(" ");
      return isKo(short) ? "「" + short + "」" : "“" + short + "”";
    }
    const names = list.map((a) => a.last);
    if (list[0].ko) {
      if (names.length === 1) return names[0];
      if (names.length === 2) return names[0] + "·" + names[1];
      return names[0] + " 외";
    }
    const and = style === "apa" ? " & " : " and ";
    if (names.length === 1) return names[0];
    if (names.length === 2) return names[0] + and + names[1];
    return names[0] + " et al.";
  }

  function pageLabel(p) {
    if (!p) return "";
    return (/[-–~]/.test(p) ? "pp. " : "p. ") + p.replace(/\s*[-~]\s*/, "–");
  }

  function noYear(src) {
    return isKo(src.title) || isKo(src.authors) ? "연도 미상" : "n.d.";
  }

  /* ---------- 본문 인용 표시 ---------- */
  function inText(src, style) {
    const list = parseAuthors(src.authors);
    const who = citeAuthors(list, style, src.title);
    const year = src.year || noYear(src);
    const page = (src.citePage || "").trim();

    if (style === "mla") return "(" + who + (page ? " " + page.replace(/\s*[-~]\s*/, "–") : "") + ")";
    if (style === "chicago") return "(" + who + " " + year + (page ? ", " + page.replace(/\s*[-~]\s*/, "–") : "") + ")";
    return "(" + who + ", " + year + (page ? ", " + pageLabel(page) : "") + ")";
  }

  /* ---------- 참고문헌 ---------- */
  function reference(src, style) {
    const list = parseAuthors(src.authors);
    const A = refAuthors(list, style);
    const year = src.year || noYear(src);
    const title = (src.title || "").trim();
    const box = (src.container || "").trim();
    const vol = (src.volume || "").trim();
    const iss = (src.issue || "").trim();
    const pages = (src.pages || "").trim().replace(/\s*[-~]\s*/, "–");
    const url = (src.url || "").trim();
    const type = src.type || "article";
    let s = "";

    if (style === "apa") {
      const head = (A ? A + " " : "") + "(" + year + ").";
      if (type === "book") s = head + " " + it(title) + ". " + box + ".";
      else if (type === "web") s = head + " " + it(title) + ". " + box + ". " + url;
      else
        s =
          head + " " + title + ". " + it(box) + (vol ? ", " + it(vol) : "") + (iss ? "(" + iss + ")" : "") +
          (pages ? ", " + pages : "") + ". " + url;
      if (!A) s = s.replace(/^\((.+?)\)\.\s*(.+?)\.\s/, "$2. ($1). ");
    } else if (style === "mla") {
      const head = A ? A + ". " : "";
      if (type === "book") s = head + it(title) + ". " + (box ? box + ", " : "") + year + ".";
      else if (type === "web") s = head + "“" + title + ".” " + it(box) + ", " + year + (url ? ", " + url : "") + ".";
      else
        s =
          head + "“" + title + ".” " + it(box) + (vol ? ", vol. " + vol : "") + (iss ? ", no. " + iss : "") +
          ", " + year + (pages ? ", pp. " + pages : "") + (url ? ", " + url : "") + ".";
    } else {
      const head = (A ? A + ". " : "") + year + ". ";
      if (type === "book") s = head + it(title) + ". " + box + ".";
      else if (type === "web") s = head + "“" + title + ".” " + box + ". " + url + ".";
      else
        s =
          head + "“" + title + ".” " + it(box) + (vol ? " " + vol : "") + (iss ? " (" + iss + ")" : "") +
          (pages ? ": " + pages : "") + ". " + url + ".";
    }
    return finish(s);
  }

  /* ---------- 글에 끼워 넣기 ---------- */
  function insertInto(paragraph, cite) {
    const m = paragraph.match(/^([\s\S]*?)([.!?。]["'”’)]*)?(\s*)$/);
    if (!m[1].trim()) return paragraph;
    return m[1] + " " + cite + (m[2] || "") + m[3];
  }

  function apply(text, cite, placement) {
    const parts = text.split(/(\n+)/);
    const idx = [];
    parts.forEach((p, i) => {
      if (p.trim() && !/^\n+$/.test(p)) idx.push(i);
    });
    if (!idx.length) return text;
    const targets = placement === "end" ? [idx[idx.length - 1]] : idx;
    targets.forEach((i) => {
      parts[i] = insertInto(parts[i], cite);
    });
    return parts.join("");
  }

  function isFilled(src) {
    return Boolean((src.authors || "").trim() || (src.title || "").trim());
  }

  global.Citation = { inText, reference, apply, isFilled };
})(window);

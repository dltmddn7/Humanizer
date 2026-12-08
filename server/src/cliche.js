/*
 * AI 상투어 블랙리스트
 * - CLICHE_PROMPT : 작성 단계 프롬프트에 넣는 금지 표현 안내
 * - applyBlacklist(text) : 결과에 남은 상투어를 정규식으로 치환 → { text, replaced }
 */

export const CLICHE_LIST = [
  "또한,",
  "결론적으로,",
  "종합하자면, / 종합하면,",
  "요약하자면,",
  "따라서, / 그러므로, (문장 첫머리 반복)",
  "중요한 역할을 한다 / 합니다",
  "~에 있어서",
  "~라고 할 수 있다",
  "다양한 측면에서",
  "~하는 것이 중요하다"
];

export const CLICHE_PROMPT = `다음과 같은 기계적인 표현은 쓰지 마세요. 꼭 필요하면 문맥에 맞는 자연스러운 학술 표현으로 바꾸세요:
${CLICHE_LIST.map((s) => "- " + s).join("\n")}`;

// 문장 첫머리(글 시작, 문장부호 뒤, 줄바꿈 뒤)
const START = "(^|[.!?]\\s+|\\n\\s*)";

const RULES = [
  { re: new RegExp(START + "또한(?:\\s*,\\s*|\\s+)", "g"), alts: ["이와 함께 ", "나아가 ", ""], keepPrefix: true },
  { re: new RegExp(START + "결론적으로(?:\\s*말하면)?\\s*,?\\s*", "g"), alts: ["결국 ", "정리하면 "], keepPrefix: true },
  { re: new RegExp(START + "(?:종합하자면|종합하면|종합적으로 볼 때)\\s*,?\\s*", "g"), alts: ["전체적으로 보면 ", "이를 한데 모아 보면 "], keepPrefix: true },
  { re: new RegExp(START + "(?:요약하자면|요약하면)\\s*,?\\s*", "g"), alts: ["간추리면 ", "짧게 말해 "], keepPrefix: true },
  { re: new RegExp(START + "(?:따라서|그러므로)\\s*,\\s*", "g"), alts: ["그렇기에 ", "이런 까닭에 "], keepPrefix: true },
  { re: /중요한 역할을 (한다|합니다|하고|하며|해요|했다|했습니다)/g, alts: ["핵심적인 기능을 ", "큰 몫을 "], tail: true },
  { re: /다양한 측면에서/g, alts: ["여러 방면에서", "여러 각도에서"] },
  { re: /에 있어서/g, alts: ["에서"] },
  { re: /(이?)라고 할 수 (있다|있습니다|있어요)/g, alts: ["라고 볼 수 "], fn: (alt, m, a, b) => a + alt + b }
];

export function applyBlacklist(text) {
  let replaced = 0;
  let out = text;

  RULES.forEach((rule) => {
    let n = 0;
    out = out.replace(rule.re, (...args) => {
      const match = args[0];
      const alt = rule.alts[n++ % rule.alts.length];
      replaced++;
      if (rule.fn) return rule.fn(alt, ...args);
      if (rule.keepPrefix) return args[1] + alt;
      if (rule.tail) return alt + args[1];
      return alt;
    });
  });

  return { text: out, replaced };
}

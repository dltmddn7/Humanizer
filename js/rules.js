/*
 * 변환 규칙 사전
 * - re    : 찾을 패턴
 * - alts  : 바꿀 후보 (문자열 또는 함수). 빈 문자열은 삭제
 * - level : 이 강도(1~3) 이상일 때만 적용
 * - modes : 적용할 문체 (생략하면 모든 문체)
 */
(function (global) {
  "use strict";

  const ALL = ["natural", "casual", "formal"];
  const SOFT = ["natural", "casual"];

  /* 한글 받침 확인 */
  function jongIndex(ch) {
    if (!ch) return -1;
    const code = ch.charCodeAt(0) - 0xac00;
    if (code < 0 || code > 11171) return -1;
    return code % 28;
  }
  function hasBatchim(ch) {
    return jongIndex(ch) > 0;
  }

  /* ---------------- 한국어: 문장 시작 접속어 ---------------- */
  const KO_START = [
    { re: /^또한\s*,?\s*/, alts: ["그리고 ", "게다가 ", "여기에 더해 ", ""], level: 1 },
    { re: /^더불어\s*,?\s*/, alts: ["그리고 ", "아울러 ", "함께 "], level: 1 },
    { re: /^아울러\s*,?\s*/, alts: ["그리고 ", "또 "], level: 2 },
    { re: /^결론적으로\s*,?\s*/, alts: ["결국 ", "정리하면 ", "그래서 "], level: 1 },
    { re: /^(요약하자면|요약하면|요컨대)\s*,?\s*/, alts: ["정리하면 ", "한마디로 ", "간단히 말해 "], level: 1 },
    { re: /^따라서\s*,?\s*/, alts: ["그래서 ", "그렇기에 ", "그러니 "], level: 1 },
    { re: /^그러므로\s*,?\s*/, alts: ["그래서 ", "그러니 "], level: 1 },
    { re: /^그럼에도\s*불구하고\s*,?\s*/, alts: ["그래도 ", "그런데도 ", "그렇지만 "], level: 1 },
    { re: /^이처럼\s*,?\s*/, alts: ["이렇게 ", "보다시피 ", "이렇듯 "], level: 1 },
    { re: /^이와\s*같이\s*,?\s*/, alts: ["이렇게 ", "이처럼 "], level: 1 },
    { re: /^즉\s*,\s*/, alts: ["다시 말해 ", "그러니까 ", "말하자면 "], level: 2 },
    { re: /^한편\s*,?\s*/, alts: ["반면 ", "그런가 하면 ", "한편 "], level: 2 },
    { re: /^예를\s*들어\s*,?\s*/, alts: ["가령 ", "예를 들면 ", "이를테면 "], level: 2 },
    { re: /^이를\s*통해\s*,?\s*/, alts: ["덕분에 ", "이렇게 해서 ", "그 결과 "], level: 1 },
    { re: /^특히\s*,\s*/, alts: ["특히 ", "무엇보다 "], level: 2 },
    { re: /^궁극적으로\s*,?\s*/, alts: ["결국 ", "끝내 "], level: 1 },
    { re: /^무엇보다도\s*,?\s*/, alts: ["무엇보다 ", "가장 중요한 건 "], level: 3, modes: SOFT }
  ];

  /* ---------------- 한국어: 문장 안 표현 ---------------- */
  const KO_INLINE = [
    { re: /이러한 /g, alts: ["이런 "], level: 1 },
    { re: /그러한 /g, alts: ["그런 "], level: 1 },
    { re: /매우 /g, alts: ["아주 ", "정말 ", "꽤 ", "무척 "], level: 1 },
    { re: /상당히 /g, alts: ["꽤 ", "제법 "], level: 1 },
    { re: /에 있어서/g, alts: ["에서"], level: 1 },
    { re: /에 있어/g, alts: ["에서"], level: 2 },
    { re: /하였/g, alts: ["했"], level: 1 },
    { re: /(위|대|통|인|의)하여/g, alts: [(m, a) => a + "해"], level: 1 },
    { re: /되었/g, alts: ["됐"], level: 2, modes: SOFT },
    { re: /되어(?=[\s,])/g, alts: ["돼"], level: 2, modes: SOFT },
    { re: /([가-힣])을 통해/g, alts: [(m, a) => a + (jongIndex(a) === 8 ? "로" : "으로"), (m, a) => m], level: 2 },
    { re: /([가-힣])를 통해/g, alts: [(m, a) => a + "로", (m, a) => m], level: 2 },
    { re: /다양한 /g, alts: ["여러 ", "여러 가지 ", "갖가지 "], level: 2 },
    { re: /해당 /g, alts: ["이 ", "그 "], level: 2 },
    { re: /을 기반으로/g, alts: ["을 바탕으로"], level: 1 },
    { re: /를 기반으로/g, alts: ["를 바탕으로"], level: 1 },
    { re: /지속적으로/g, alts: ["꾸준히", "계속"], level: 1 },
    { re: /궁극적으로/g, alts: ["결국", "끝내"], level: 1 },
    { re: /효과적으로/g, alts: ["효과적으로", "잘", "제대로"], level: 3 },
    { re: /필수적입니다/g, alts: ["꼭 필요합니다", "빼놓을 수 없습니다"], level: 1 },
    { re: /필수적인/g, alts: ["꼭 필요한", "빠질 수 없는"], level: 1 },
    { re: /중요한 역할을/g, alts: ["큰 역할을", "중요한 몫을"], level: 2 },
    { re: /주목할 만한/g, alts: ["눈에 띄는", "눈여겨볼 만한"], level: 1 },
    { re: /고려해야 합니다/g, alts: ["생각해 봐야 합니다", "따져 봐야 합니다"], level: 2 },
    { re: /활용하여/g, alts: ["써서", "이용해"], level: 2 },
    { re: /활용할 수/g, alts: ["쓸 수", "이용할 수"], level: 2 },
    { re: /활용하면/g, alts: ["쓰면", "이용하면"], level: 2 },
    { re: /라고 할 수 있습니다/g, alts: ["라고 봅니다", "라고 볼 수 있습니다"], level: 2 },
    { re: /다음과 같습니다/g, alts: ["이렇습니다", "아래와 같습니다"], level: 2 },
    { re: /살펴보겠습니다/g, alts: ["알아보겠습니다", "보겠습니다"], level: 2 },
    { re: /하는 것이 중요합니다/g, alts: ["하는 게 중요합니다", "해야 합니다", "하는 게 핵심입니다"], level: 2, modes: SOFT },
    { re: / 것이 /g, alts: [" 게 "], level: 2, modes: SOFT },
    { re: / 것은 /g, alts: [" 건 "], level: 3, modes: ["casual"] },
    { re: / 것을 /g, alts: [" 걸 "], level: 3, modes: ["casual"] },
    { re: /수 있을 것입니다/g, alts: ["수 있을 겁니다", "수 있습니다"], level: 2, modes: SOFT }
  ];

  /* ---------------- 한국어: 문장 끝 (해요체로) ---------------- */
  function ieyo(m, prev) {
    return prev + (hasBatchim(prev) ? "이에요" : "예요");
  }
  const KO_TO_CASUAL = [
    [/것입니다$/, "거예요"],
    [/겁니다$/, "거예요"],
    [/아닙니다$/, "아니에요"],
    [/([가-힣])입니다$/, ieyo],
    [/입니까$/, "인가요"],
    [/있습니까$/, "있나요"],
    [/없습니까$/, "없나요"],
    [/합니까$/, "하나요"],
    [/하겠습니다$/, "할게요"],
    [/보겠습니다$/, "볼게요"],
    [/겠습니다$/, "겠어요"],
    [/있습니다$/, "있어요"],
    [/없습니다$/, "없어요"],
    [/되었습니다$/, "됐어요"],
    [/(했|었|았|였|됐|웠|졌|왔|봤|줬|갔|났|섰|켰|렸|셨)습니다$/, "$1어요"],
    [/같습니다$/, "같아요"],
    [/많습니다$/, "많아요"],
    [/좋습니다$/, "좋아요"],
    [/높습니다$/, "높아요"],
    [/낮습니다$/, "낮아요"],
    [/작습니다$/, "작아요"],
    [/적습니다$/, "적어요"],
    [/넓습니다$/, "넓어요"],
    [/깊습니다$/, "깊어요"],
    [/쉽습니다$/, "쉬워요"],
    [/어렵습니다$/, "어려워요"],
    [/(만|힘)듭니다$/, "$1들어요"],
    [/됩니다$/, "돼요"],
    [/합니다$/, "해요"],
    [/봅니다$/, "봐요"],
    [/줍니다$/, "줘요"],
    [/옵니다$/, "와요"],
    [/갑니다$/, "가요"],
    [/집니다$/, "져요"],
    [/납니다$/, "나요"],
    [/섭니다$/, "서요"],
    [/립니다$/, "려요"],
    [/킵니다$/, "켜요"],
    [/칩니다$/, "쳐요"],
    [/십시오$/, "세요"],
    [/바랍니다$/, "바라요"]
  ];

  /* ---------------- 한국어: 문장 끝 (합니다체로) ---------------- */
  const KO_TO_FORMAL = [
    [/거예요$/, "것입니다"],
    [/아니에요$/, "아닙니다"],
    [/(이에요|예요)$/, "입니다"],
    [/인가요$/, "입니까"],
    [/할게요$/, "하겠습니다"],
    [/볼게요$/, "보겠습니다"],
    [/겠어요$/, "겠습니다"],
    [/있어요$/, "있습니다"],
    [/없어요$/, "없습니다"],
    [/(했|었|았|였|됐|웠|졌|왔|봤|줬|갔|났|섰|켰|렸|셨)어요$/, "$1습니다"],
    [/같아요$/, "같습니다"],
    [/많아요$/, "많습니다"],
    [/좋아요$/, "좋습니다"],
    [/돼요$/, "됩니다"],
    [/해요$/, "합니다"],
    [/봐요$/, "봅니다"],
    [/줘요$/, "줍니다"],
    [/세요$/, "십시오"]
  ];

  /* ---------------- 영어 ---------------- */
  const EN_START = [
    { re: /^(Furthermore|Moreover|Additionally|In addition),\s*/i, alts: ["Also, ", "Plus, ", "On top of that, ", ""], level: 1 },
    { re: /^(In conclusion|To summarize|In summary|To sum up),\s*/i, alts: ["So, ", "All in all, ", "Overall, "], level: 1 },
    { re: /^Ultimately,\s*/i, alts: ["In the end, ", "At the end of the day, "], level: 1 },
    { re: /^(Therefore|Thus|Hence),\s*/i, alts: ["So ", "That's why ", "Because of this, "], level: 1, modes: SOFT },
    { re: /^Consequently,\s*/i, alts: ["As a result, ", "So "], level: 1 },
    { re: /^Notably,\s*/i, alts: ["", "Interestingly, "], level: 2 },
    { re: /^However,\s*/i, alts: ["But ", "Still, ", "However, "], level: 2, modes: SOFT },
    { re: /^It is (important|worth noting|crucial|essential) to (note|remember|understand) that\s+/i, alts: [""], level: 1 },
    { re: /^It is worth noting that\s+/i, alts: [""], level: 1 },
    { re: /^In today's (fast-paced|digital|modern) world,\s*/i, alts: ["These days, ", "Today, ", ""], level: 1 }
  ];

  const EN_INLINE = [
    { re: /\butiliz(e|es|ed|ing)\b/gi, alts: [(m, s) => ({ e: "use", es: "uses", ed: "used", ing: "using" })[s.toLowerCase()]], level: 1 },
    { re: /\bleverag(e|es|ed|ing)\b/gi, alts: [(m, s) => ({ e: "use", es: "uses", ed: "used", ing: "using" })[s.toLowerCase()]], level: 2 },
    { re: /\bdelve into\b/gi, alts: ["dig into", "look at", "explore"], level: 1 },
    { re: /\bdelves into\b/gi, alts: ["digs into", "looks at", "explores"], level: 1 },
    { re: /\ba myriad of\b/gi, alts: ["lots of", "many", "plenty of"], level: 1 },
    { re: /\ba plethora of\b/gi, alts: ["a lot of", "plenty of"], level: 1 },
    { re: /\bin order to\b/gi, alts: ["to"], level: 1 },
    { re: /\bdue to the fact that\b/gi, alts: ["because", "since"], level: 1 },
    { re: /\bcrucial\b/gi, alts: ["key", "important", "vital"], level: 2 },
    { re: /\bpivotal\b/gi, alts: ["key", "central"], level: 1 },
    { re: /\bseamless(ly)?\b/gi, alts: [(m, s) => (s ? "smoothly" : "smooth")], level: 2 },
    { re: /\brobust\b/gi, alts: ["solid", "strong"], level: 2 },
    { re: /\bcomprehensive\b/gi, alts: ["thorough", "complete", "full"], level: 2 },
    { re: /\bfacilitat(e|es|ed|ing)\b/gi, alts: [(m, s) => ({ e: "help", es: "helps", ed: "helped", ing: "helping" })[s.toLowerCase()]], level: 2 },
    { re: /\benhanc(e|es|ed|ing)\b/gi, alts: [(m, s) => ({ e: "improve", es: "improves", ed: "improved", ing: "improving" })[s.toLowerCase()]], level: 2 },
    { re: /\bnumerous\b/gi, alts: ["many", "lots of"], level: 2 },
    { re: /\bcommenc(e|es|ed|ing)\b/gi, alts: [(m, s) => ({ e: "start", es: "starts", ed: "started", ing: "starting" })[s.toLowerCase()]], level: 1 },
    { re: /\bnavigate the complexities of\b/gi, alts: ["deal with", "handle", "work through"], level: 1 },
    { re: /\bplays? a (crucial|vital|pivotal|key) role in\b/gi, alts: [(m) => (/plays/i.test(m) ? "matters a lot for" : "matter a lot for"), (m) => m], level: 3 },
    { re: /\bit is important to note that\s+/gi, alts: [""], level: 1 },
    { re: /\bit is worth noting that\s+/gi, alts: [""], level: 1 }
  ];

  const EN_CONTRACTIONS = [
    [/\bit is\b/gi, "it's"],
    [/\bthat is\b/gi, "that's"],
    [/\bdo not\b/gi, "don't"],
    [/\bdoes not\b/gi, "doesn't"],
    [/\bdid not\b/gi, "didn't"],
    [/\bcannot\b/gi, "can't"],
    [/\bwill not\b/gi, "won't"],
    [/\bis not\b/gi, "isn't"],
    [/\bare not\b/gi, "aren't"],
    [/\byou are\b/gi, "you're"],
    [/\bwe are\b/gi, "we're"],
    [/\bthey are\b/gi, "they're"],
    [/\bI am\b/g, "I'm"],
    [/\blet us\b/gi, "let's"]
  ];

  /* AI 문체 지수 계산에만 쓰는 추가 패턴 */
  const EXTRA_MARKERS = [
    /결론적으로|요약하자면|종합적으로|다양한 측면|중요한 역할|살펴보았습니다|알아보았습니다|도움이 되기를 바랍니다/g,
    /\b(tapestry|testament to|ever-evolving|in the realm of|landscape of|game[- ]changer|unlock the potential)\b/gi
  ];

  global.HumanRules = {
    ALL,
    SOFT,
    hasBatchim,
    KO_START,
    KO_INLINE,
    KO_TO_CASUAL,
    KO_TO_FORMAL,
    EN_START,
    EN_INLINE,
    EN_CONTRACTIONS,
    EXTRA_MARKERS
  };
})(window);

(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const $$ = (sel) => Array.prototype.slice.call(document.querySelectorAll(sel));

  const inputText = $("inputText");
  const outputText = $("outputText");
  const inputCount = $("inputCount");
  const outputCount = $("outputCount");
  const inputScore = $("inputScore");
  const outputScore = $("outputScore");
  const strength = $("strength");
  const strengthValue = $("strengthValue");
  const convertBtn = $("convertBtn");
  const retryBtn = $("retryBtn");
  const copyBtn = $("copyBtn");
  const clearBtn = $("clearBtn");
  const sampleBtn = $("sampleBtn");
  const highlightToggle = $("highlightToggle");
  const highlightLabel = $("highlightLabel");
  const toast = $("toast");

  const citeEnabled = $("citeEnabled");
  const citeStyle = $("citeStyle");
  const citePlacement = $("citePlacement");
  const sourceStatus = $("sourceStatus");
  const previewInText = $("previewInText");
  const previewRef = $("previewRef");
  const referenceBox = $("referenceBox");
  const referenceText = $("referenceText");

  const CONFIG = window.HUMANTONE_CONFIG || {};
  const STORE_KEY = "humantone.source.v1";
  const STRENGTH_LABELS = { 1: "약하게", 2: "보통", 3: "강하게" };
  const ERROR_MESSAGES = {
    rate_limited: "요청이 많아 잠시 후 다시 시도해 주세요.",
    too_long: "글이 너무 길어요. " + (CONFIG.MAX_CHARS || 5000) + "자 이하로 줄여 주세요.",
    refusal: "이 글은 AI가 다시 쓸 수 없어요.",
    auth_error: "서버의 API 키를 확인해 주세요.",
    server_not_configured: "서버에 API 키가 설정되지 않았어요."
  };

  const SAMPLE =
    "인공지능 기술은 현대 사회에서 매우 중요한 역할을 하고 있습니다. 또한, 다양한 산업 분야에서 이러한 기술을 활용하여 업무 효율성을 높이고 있습니다. " +
    "따라서 기업들은 지속적으로 AI 도입을 고려해야 합니다. 그러나 기술 도입에 있어서 윤리적인 문제를 함께 살펴보는 것이 중요합니다. " +
    "결론적으로, 인공지능은 우리의 삶을 변화시키는 핵심 기술이라고 할 수 있습니다.";

  let task = "humanize";
  let mode = "natural";
  let engine = CONFIG.API_URL ? "ai" : "rules";
  let busy = false;
  let controller = null;

  // 마지막 변환 결과 (출처 설정을 바꾸면 AI를 다시 부르지 않고 다시 그림)
  const last = { source: "", raw: "", task: "humanize" };
  let finalText = "";
  let referencePlain = "";

  /* ---------- 표시 도구 ---------- */
  function charCount(s) {
    return s.replace(/\s/g, "").length.toLocaleString() + "자";
  }

  function setScore(el, value) {
    el.classList.remove("low", "mid", "high");
    const b = el.querySelector("b");
    if (value === null) {
      b.textContent = "-";
      return;
    }
    b.textContent = value + "%";
    el.classList.add(value < 35 ? "low" : value < 65 ? "mid" : "high");
  }

  let toastTimer;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), msg.length > 40 ? 4000 : 2400);
  }

  function selectSeg(groupId, attr, value) {
    $$("#" + groupId + " .seg").forEach((b) => b.classList.toggle("active", b.dataset[attr] === value));
  }

  /* ---------- 출처 ---------- */
  function readSource() {
    const src = {};
    $$("[data-src]").forEach((el) => {
      src[el.dataset.src] = el.value.trim();
    });
    return src;
  }

  function saveSource() {
    try {
      localStorage.setItem(
        STORE_KEY,
        JSON.stringify({
          src: readSource(),
          style: citeStyle.value,
          placement: citePlacement.value,
          enabled: citeEnabled.checked
        })
      );
    } catch (e) {}
  }

  function loadSource() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (!saved) return;
      $$("[data-src]").forEach((el) => {
        if (saved.src && saved.src[el.dataset.src] != null) el.value = saved.src[el.dataset.src];
      });
      if (saved.style) citeStyle.value = saved.style;
      if (saved.placement) citePlacement.value = saved.placement;
      citeEnabled.checked = Boolean(saved.enabled);
    } catch (e) {}
  }

  function updateCitePreview() {
    const src = readSource();
    const filled = Citation.isFilled(src);
    sourceStatus.classList.remove("ok", "warn");

    if (!filled) {
      sourceStatus.textContent = task === "paraphrase" ? "출처를 입력해 주세요" : "입력 안 됨";
      if (task === "paraphrase") sourceStatus.classList.add("warn");
      previewInText.textContent = "-";
      previewRef.textContent = "-";
      return;
    }

    const missing = [];
    if (!src.authors) missing.push("저자");
    if (!src.year) missing.push("연도");
    if (!src.title) missing.push("제목");
    if (missing.length) {
      sourceStatus.textContent = missing.join("·") + " 비어 있음";
      sourceStatus.classList.add("warn");
    } else {
      sourceStatus.textContent = citeEnabled.checked ? "결과에 붙는 중" : "입력됨 (꺼짐)";
      sourceStatus.classList.add("ok");
    }

    previewInText.textContent = Citation.inText(src, citeStyle.value);
    previewRef.innerHTML = Citation.reference(src, citeStyle.value).html;
  }

  /* ---------- 결과 그리기 ---------- */
  function render() {
    if (!last.raw) return;
    const src = readSource();
    const cite = citeEnabled.checked && Citation.isFilled(src);
    const citeStr = cite ? Citation.inText(src, citeStyle.value) : "";

    finalText = cite ? Citation.apply(last.raw, citeStr, citePlacement.value) : last.raw;

    if (cite) {
      const ref = Citation.reference(src, citeStyle.value);
      referenceText.innerHTML = ref.html;
      referencePlain = ref.text;
      referenceBox.hidden = false;
    } else {
      referencePlain = "";
      referenceBox.hidden = true;
    }

    if (last.task === "paraphrase") {
      // 출처 표시("p. 12" 등의 마침표)가 문장 나누기를 흐트러뜨리지 않게 잠시 기호로 바꿔 계산
      const HOLD = "\u0003";
      const forCheck = citeStr ? finalText.split(citeStr).join(HOLD) : finalText;
      const sim = Similarity.analyze(last.source, forCheck);
      let html = Similarity.renderHtml(sim);
      if (citeStr) html = html.split(HOLD).join(citeStr.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"));
      outputText.innerHTML = html;
      outputCount.textContent =
        charCount(finalText) + " · 원문 유사도 " + sim.overall + "%" + (sim.flagged ? " · 비슷한 문장 " + sim.flagged + "개" : "");
      highlightLabel.textContent = "비슷한 문장 표시";
    } else {
      const diff = Humanizer.diffHtml(last.source, finalText);
      outputText.innerHTML = diff.html;
      outputCount.textContent = charCount(finalText) + " · 수정 " + diff.changes + "곳";
      highlightLabel.textContent = "수정 부분 표시";
    }
    setScore(outputScore, Humanizer.score(last.raw));
  }

  function setResult(source, raw, forTask) {
    last.source = source;
    last.raw = raw;
    last.task = forTask;
    render();
  }

  function resetOutput() {
    last.raw = "";
    finalText = "";
    referencePlain = "";
    referenceBox.hidden = true;
    outputText.innerHTML = '<p class="placeholder">변환된 문장이 여기에 표시됩니다.</p>';
    outputCount.textContent = "0자 · 수정 0곳";
    setScore(outputScore, null);
    retryBtn.disabled = true;
    copyBtn.disabled = true;
  }

  /* ---------- 변환 ---------- */
  function setBusy(on) {
    busy = on;
    convertBtn.classList.toggle("loading", on);
    convertBtn.querySelector("span").textContent = on ? "변환 중…" : "변환하기";
    retryBtn.disabled = on || !last.raw;
    copyBtn.disabled = on || !last.raw;
  }

  function convertWithRules(source) {
    const text = Humanizer.humanize(source, { mode, strength: Number(strength.value) });
    setResult(source, text, "humanize");
    if (text === source) showToast("바꿀 만한 표현을 찾지 못했어요. 강도를 올려 보세요.");
  }

  /* AI 서버에 보내고, 오는 글자를 바로바로 화면에 표시 */
  async function convertWithAI(source, forTask) {
    controller = new AbortController();
    const res = await fetch(CONFIG.API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: source, task: forTask, mode, strength: Number(strength.value) }),
      signal: controller.signal
    });

    if (!res.ok) {
      let code = "http_" + res.status;
      try {
        code = (await res.json()).error || code;
      } catch (e) {}
      throw new Error(code);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let raw = "";
    let parsed = parseStream("");
    outputText.textContent = "";
    referenceBox.hidden = true;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      raw += decoder.decode(value, { stream: true });
      parsed = parseStream(raw);
      if (parsed.body) {
        outputText.textContent = parsed.body;
        outputCount.textContent = charCount(parsed.body) + " · 작성 중…";
      } else if (parsed.stage) {
        showStage(parsed.stage);
      }
    }
    raw += decoder.decode();
    parsed = parseStream(raw);

    if (parsed.fail) {
      if (parsed.fail.startsWith("[[REFUSAL]]")) throw new Error("refusal");
      if (parsed.fail.startsWith("[[ERROR]]")) throw new Error(parsed.fail.slice(9) || "upstream_error");
    }

    const text = parsed.body.trim();
    if (!text) throw new Error("empty_result");
    setResult(source, text, forTask);
    if (parsed.meta) showMeta(parsed.meta);
  }

  /* 응답 스트림에서 진행 단계(\u0001), 결과 정보(\u0002), 실패 표시(\u0000)를 분리 */
  function parseStream(raw) {
    let stage = null;
    let meta = null;
    let rest = raw.replace(/\u0001([^\u0001]*)\u0001/g, (m, s) => {
      try {
        stage = JSON.parse(s);
      } catch (e) {}
      return "";
    });
    rest = rest.replace(/\u0002([^\u0002]*)\u0002/g, (m, s) => {
      try {
        meta = JSON.parse(s);
      } catch (e) {}
      return "";
    });
    // 아직 덜 도착한 제어 표시는 잘라 냄
    const cut = rest.search(/[\u0001\u0002]/);
    if (cut !== -1) rest = rest.slice(0, cut);
    const failAt = rest.indexOf("\u0000");
    const fail = failAt !== -1 ? rest.slice(failAt + 1) : null;
    const body = failAt !== -1 ? rest.slice(0, failAt) : rest;
    return { stage, meta, fail, body };
  }

  const STAGE_TEXT = {
    extract: "1단계 · 원문에서 핵심 주장과 근거를 정리하는 중…",
    write: "2단계 · 정리한 내용만 보고 새 문장으로 쓰는 중…",
    retry: "3단계 · 원문과 겹친 어구를 고쳐 쓰는 중…"
  };

  function showStage(info) {
    let msg = STAGE_TEXT[info.stage] || "작업 중…";
    if (info.stage === "retry") {
      msg += " (" + info.attempt + "/2회, 현재 일치율 " + Math.round(info.ratio * 1000) / 10 + "%)";
    }
    outputText.innerHTML = '<p class="placeholder stage"></p>';
    outputText.firstChild.textContent = msg;
    outputCount.textContent = "작업 중…";
  }

  function showMeta(meta) {
    const parts = ["3어절 일치율 " + meta.overlap + "%"];
    if (meta.attempts) parts.push("재작성 " + meta.attempts + "회");
    if (meta.cliches) parts.push("상투어 " + meta.cliches + "곳 교체");
    showToast(parts.join(" · ") + (meta.passed ? "" : " — 기준(10%)을 넘었어요. 빨간 밑줄 문장을 직접 고쳐 주세요."));
  }

  async function convert() {
    if (busy) return;
    const source = inputText.value;
    if (!source.trim()) {
      showToast("변환할 문장을 입력해 주세요.");
      inputText.focus();
      return;
    }

    if (task === "paraphrase" && !CONFIG.API_URL) {
      showToast("패러프레이징은 AI 변환에서만 할 수 있어요. js/config.js에 서버 주소를 넣어 주세요.");
      return;
    }

    setBusy(true);
    try {
      if (engine === "ai" && CONFIG.API_URL) {
        try {
          await convertWithAI(source, task);
        } catch (err) {
          if (err.name === "AbortError") return;
          console.warn("AI 변환 실패:", err.message);
          const msg = ERROR_MESSAGES[err.message] || "AI 서버에 연결하지 못했어요.";
          // 패러프레이징은 규칙 변환으로 대신할 수 없으니 실패를 그대로 알림
          if (task === "paraphrase" || err.message === "too_long" || err.message === "refusal") {
            if (last.raw) render();
            else resetOutput();
            showToast(msg);
            return;
          }
          convertWithRules(source);
          showToast(msg + " 기본 변환으로 대신했어요.");
        }
      } else {
        // 버튼 상태가 먼저 그려지도록 한 박자 쉬고 실행
        await new Promise((r) => setTimeout(r, 60));
        convertWithRules(source);
      }

      if (task === "paraphrase" && last.raw) {
        if (!citeEnabled.checked || !Citation.isFilled(readSource())) {
          // 결과 정보 알림을 먼저 보여 준 뒤에 안내
          setTimeout(() => showToast("다른 사람의 글을 바꿔 쓴 경우 출처를 꼭 붙여 주세요."), 4200);
        }
      }
    } finally {
      controller = null;
      setBusy(false);
    }
  }

  /* ---------- 작업·엔진 전환 ---------- */
  function setTask(next) {
    task = next;
    selectSeg("taskGroup", "task", task);

    const rulesBtn = document.querySelector('#engineGroup [data-engine="rules"]');
    if (task === "paraphrase") {
      rulesBtn.disabled = true;
      rulesBtn.title = "패러프레이징은 AI 변환에서만 할 수 있어요";
      if (CONFIG.API_URL) {
        engine = "ai";
        selectSeg("engineGroup", "engine", engine);
      }
      $("sourceBox").open = true;
      if (Citation.isFilled(readSource())) citeEnabled.checked = true;
    } else {
      rulesBtn.disabled = false;
      rulesBtn.title = "";
    }
    updateCitePreview();
  }

  /* ---------- 이벤트 ---------- */
  inputText.addEventListener("input", () => {
    inputCount.textContent = charCount(inputText.value);
    setScore(inputScore, Humanizer.score(inputText.value));
  });

  $$("#taskGroup .seg").forEach((btn) => {
    btn.addEventListener("click", () => setTask(btn.dataset.task));
  });

  $$("#modeGroup .seg").forEach((btn) => {
    btn.addEventListener("click", () => {
      mode = btn.dataset.mode;
      selectSeg("modeGroup", "mode", mode);
      // AI 변환은 비용이 드니 설정을 바꿀 때 자동으로 다시 돌리지 않음
      if (last.raw && engine === "rules" && task === "humanize") convert();
    });
  });

  $$("#engineGroup .seg").forEach((btn) => {
    if (btn.dataset.engine === "ai" && !CONFIG.API_URL) {
      btn.disabled = true;
      btn.title = "js/config.js에 API_URL을 설정하면 사용할 수 있어요";
    }
    btn.addEventListener("click", () => {
      if (btn.disabled) return;
      engine = btn.dataset.engine;
      selectSeg("engineGroup", "engine", engine);
    });
  });
  selectSeg("engineGroup", "engine", engine);

  strength.addEventListener("input", () => {
    strengthValue.textContent = STRENGTH_LABELS[strength.value];
  });
  strength.addEventListener("change", () => {
    if (last.raw && engine === "rules" && task === "humanize") convert();
  });

  // 출처 입력이 바뀌면 미리보기와 결과를 즉시 갱신 (AI는 다시 부르지 않음)
  let citeTimer;
  function onSourceChange() {
    clearTimeout(citeTimer);
    citeTimer = setTimeout(() => {
      saveSource();
      updateCitePreview();
      if (!busy) render();
    }, 150);
  }
  $$("[data-src]").forEach((el) => el.addEventListener("input", onSourceChange));
  [citeStyle, citePlacement, citeEnabled].forEach((el) => el.addEventListener("change", onSourceChange));

  convertBtn.addEventListener("click", convert);
  retryBtn.addEventListener("click", convert);

  inputText.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") convert();
  });

  copyBtn.addEventListener("click", async () => {
    const heading = citeStyle.value === "apa" ? "참고문헌" : citeStyle.value === "mla" ? "Works Cited" : "References";
    const text = finalText + (referencePlain ? "\n\n" + heading + "\n" + referencePlain : "");
    try {
      await navigator.clipboard.writeText(text);
    } catch (err) {
      const tmp = document.createElement("textarea");
      tmp.value = text;
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand("copy");
      tmp.remove();
    }
    showToast(referencePlain ? "본문과 참고문헌을 복사했어요!" : "복사했어요!");
  });

  clearBtn.addEventListener("click", () => {
    if (controller) controller.abort();
    inputText.value = "";
    inputText.dispatchEvent(new Event("input"));
    resetOutput();
    inputText.focus();
  });

  sampleBtn.addEventListener("click", () => {
    inputText.value = SAMPLE;
    inputText.dispatchEvent(new Event("input"));
  });

  highlightToggle.addEventListener("change", () => {
    outputText.classList.toggle("no-highlight", !highlightToggle.checked);
  });

  /* ---------- 시작 ---------- */
  loadSource();
  setTask(task);
})();

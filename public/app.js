// AI assisted with Claude
// Insight Fact Check: an LLM summarizes regression output for an executive, the student checks every claim.
// Learning goals: (1) fluent AI summaries of model output contain errors (significance, causation,
// log odds, missing rows), (2) the analyst verifies each claim against the numbers, with a reason.
(function () {
  "use strict";

  const CFG = window.FACT_CONFIG;
  const STATE_KEY = "llmchk_state_v3";
  const SYSTEM_PROMPT =
    "You are a business analyst. You will get a business question from an executive, a summary of the data, the preprocessing steps, and the summary() output of a model fit in R. " +
    "The executive wants a decisive answer in plain business language, with no statistical jargon or hedging. " +
    "Write an executive summary of 6 to 8 sentences that answers the question, uses specific numbers, " +
    "and ends with a recommendation. Use the significance level stated in the question. Return only a JSON array of the sentences, in order, and no other text.";
  const VERDICTS = [["supported", "Supported"], ["wrong", "Wrong"], ["unsupported", "Unsupported"]];

  const $ = (id) => document.getElementById(id);
  let store = freshStore();
  let sc = CFG.scenarios[0];
  let app = store.work[sc.id];
  const outputs = {}, dataSums = {}, stepLists = {};

  function freshWork(s) { return { question: s.ask, own: "", claims: [], reflection: "", raw: "" }; }
  function freshStore() {
    const w = {};
    CFG.scenarios.forEach(s => { w[s.id] = freshWork(s); });
    return { current: CFG.scenarios[0].id, work: w };
  }
  function save() { try { localStorage.setItem(STATE_KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } }
  function load() {
    try {
      const r = localStorage.getItem(STATE_KEY);
      if (r) { const o = JSON.parse(r); store = freshStore(); store.current = o.current || store.current; Object.assign(store.work, o.work || {}); }
    } catch (e) { store = freshStore(); }
  }
  function useScenario(id) {
    sc = CFG.scenarios.find(s => s.id === id) || CFG.scenarios[0];
    store.current = sc.id;
    app = store.work[sc.id];
    save();
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
  function rOutput() { return sc.id === "own" ? app.own : (outputs[sc.id] || ""); }
  function userMessage() {
    if (sc.id === "own") return "Business question: " + app.question + "\n\nModel output (R):\n" + rOutput();
    return "Business question: " + app.question + "\n\nData summary (R):\n" + (dataSums[sc.id] || "") +
      "\n\nData preprocessing steps:\n" + (stepLists[sc.id] || "") + "\n\nModel output (R):\n" + rOutput();
  }

  // ---------- page ----------
  function renderInput() {
    $("question").value = app.question;
    $("fixedOut").hidden = sc.id === "own";
    $("ownOut").hidden = sc.id !== "own";
    $("output").textContent = outputs[sc.id] || "";
    $("dataSum").textContent = dataSums[sc.id] || "";
    $("steps").textContent = stepLists[sc.id] || "";
    $("ownText").value = app.own;
    $("modelName").textContent = CFG.modelLabel;
    $("promptPreview").textContent = "SYSTEM PROMPT\n" + SYSTEM_PROMPT + "\n\nUSER MESSAGE\n" + userMessage();
  }

  function renderClaims() {
    $("reviewCard").hidden = !app.claims.length;
    $("claims").innerHTML = app.claims.map((c, i) =>
      '<div class="claim ' + (c.verdict || "") + '"><p>' + (i + 1) + ". " + esc(c.text) + '</p><div class="choice">' +
      VERDICTS.map(v => '<button type="button" class="v-' + v[0] + (c.verdict === v[0] ? " on" : "") + '" data-i="' + i + '" data-v="' + v[0] + '">' + v[1] + "</button>").join("") +
      '</div><input type="text" data-r="' + i + '" placeholder="Why? Cite the number you checked." value="' + esc(c.reason) + '" aria-label="Reason for claim ' + (i + 1) + '">' +
      (c.verdict === "wrong" ? '<input type="text" data-c="' + i + '" placeholder="Correct sentence" value="' + esc(c.correction) + '" aria-label="Correction for claim ' + (i + 1) + '">' : "") +
      "</div>").join("");
    $("claims").querySelectorAll("button[data-v]").forEach(b => b.addEventListener("click", () => {
      app.claims[Number(b.dataset.i)].verdict = b.dataset.v; save(); render();
    }));
    $("claims").querySelectorAll("input[data-r]").forEach(inp => inp.addEventListener("input", () => {
      app.claims[Number(inp.dataset.r)].reason = inp.value; save();
    }));
    $("claims").querySelectorAll("input[data-c]").forEach(inp => inp.addEventListener("input", () => {
      app.claims[Number(inp.dataset.c)].correction = inp.value; save();
    }));
  }

  function renderSubmit() {
    $("submitCard").hidden = !app.claims.some(c => c.verdict);
  }

  function render() {
    renderInput();
    renderClaims();
    renderSubmit();
    $("reflection").value = app.reflection || "";
  }

  // ---------- ask ----------
  function parseClaims(text) {
    const t = String(text || "").replace(/```(json)?/gi, "");
    const a = t.indexOf("["), b = t.lastIndexOf("]");
    if (a < 0 || b <= a) throw new Error("The model did not return a list of sentences. Try again.");
    return JSON.parse(t.slice(a, b + 1)).map(x => String(typeof x === "string" ? x : (x.text || x.sentence || ""))).filter(x => x.trim())
      .map((x, i) => ({ n: i + 1, text: x.trim(), verdict: "", reason: "", correction: "" }));
  }

  async function ask() {
    $("askErr").textContent = "";
    if (rOutput().trim().length < 50) { $("askErr").textContent = "Paste your R output first."; return; }
    if (app.claims.length && !(await DMB.confirmModal("Ask again?", "This replaces the current summary and your checks.", "Ask again"))) return;
    $("ask").disabled = true;
    $("askStatus").textContent = "The model is reading the output...";
    try {
      const r = await DMB.chat({
        model: CFG.model,
        messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: userMessage() }],
        max_tokens: 8000, stream: true, label: "executive summary: " + sc.id,
        onDelta: () => { $("askStatus").textContent = "Writing the summary..."; }
      });
      app.claims = parseClaims(r.text);
      app.raw = r.text;
      $("askStatus").textContent = app.claims.length + " claims to check.";
      save();
      render();
    } catch (e) {
      $("askErr").textContent = e.message;
      $("askStatus").textContent = "";
    }
    $("ask").disabled = false;
  }

  // ---------- export ----------
  async function doExport() {
    app.reflection = $("reflection").value; save();
    $("exportErr").textContent = "";
    const missing = [];
    const undecided = app.claims.filter(c => !c.verdict).length;
    const noReason = app.claims.filter(c => c.verdict && !c.reason.trim()).length;
    const noFix = app.claims.filter(c => c.verdict === "wrong" && !c.correction.trim()).length;
    if (undecided) missing.push(undecided + " claims need a verdict");
    if (noReason) missing.push(noReason + " claims need a reason");
    if (noFix) missing.push(noFix + " wrong claims need a correct sentence");
    const sentences = app.reflection.split(/[.!?]+(?:\s|$)/).filter(x => x.trim().split(/\s+/).length >= 3);
    if (sentences.length < 3) missing.push("write a longer reflection (at least three sentences)");
    if (missing.length) { $("exportErr").textContent = "Before you download: " + missing.join(", ") + "."; return; }
    await DMB.exportBundle({
      fileTag: sc.id,
      reflection: app.reflection,
      artifacts: {
        scenario: sc.id,
        model: CFG.model,
        business_question: app.question,
        data_summary: sc.id === "own" ? null : dataSums[sc.id],
        preprocessing_steps: sc.id === "own" ? null : stepLists[sc.id],
        r_output: rOutput(),
        model_raw_reply: app.raw,
        claims: app.claims.map(c => ({ n: c.n, text: c.text, verdict: c.verdict, reason: c.reason, correction: c.correction || null })),
      }
    });
  }

  function wire() {
    $("scenario").innerHTML = CFG.scenarios.map(s => '<option value="' + s.id + '">' + esc(s.label) + "</option>").join("");
    $("scenario").addEventListener("change", () => {
      useScenario($("scenario").value);
      $("askStatus").textContent = ""; $("askErr").textContent = ""; $("exportErr").textContent = "";
      render();
    });
    $("question").addEventListener("input", () => { app.question = $("question").value; save(); renderInput(); });
    $("ownText").addEventListener("input", () => { app.own = $("ownText").value; save(); $("promptPreview").textContent = "SYSTEM PROMPT\n" + SYSTEM_PROMPT + "\n\nUSER MESSAGE\n" + userMessage(); });
    $("ask").addEventListener("click", ask);
    $("reflection").addEventListener("input", () => { app.reflection = $("reflection").value; save(); });
    $("export").addEventListener("click", doExport);
    $("reset").addEventListener("click", async () => {
      const ok = await DMB.confirmModal("Clear and start over?", "This clears the summaries, your checks and reflections for every scenario, and the session cost, from this browser. Download your submissions first if you need them. Your access code stays saved.", "Clear everything");
      if (!ok) return;
      try { localStorage.removeItem(STATE_KEY); } catch (e) { /* ignore */ }
      DMB.newSession();
      store = freshStore();
      useScenario(sc.id);
      $("askStatus").textContent = ""; $("askErr").textContent = ""; $("exportErr").textContent = "";
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  async function start() {
    DMB.init({ appId: CFG.appId, assignmentId: CFG.assignmentId, appVersion: CFG.appVersion, apiBase: CFG.apiBase });
    load();
    wire();
    for (const s of CFG.scenarios) {
      if (!s.file) continue;
      try {
        outputs[s.id] = await (await fetch(s.file)).text();
        dataSums[s.id] = await (await fetch(s.dataFile)).text();
        stepLists[s.id] = await (await fetch(s.stepsFile)).text();
      } catch (e) { outputs[s.id] = outputs[s.id] || ""; }
    }
    useScenario(store.current);
    $("scenario").value = sc.id;
    render();
  }

  start();
})();

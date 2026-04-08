/* Vanilla REST frontend for the FastAPI quiz API. */

const DEFAULT_BASE_URL = "http://127.0.0.1:8001";
const LS_BASE_URL = "pq.baseUrl";
const LS_CLIENT_ID = "pq.clientId";

const el = {
  baseUrl: document.getElementById("baseUrl"),
  clientId: document.getElementById("clientId"),
  btnHealth: document.getElementById("btnHealth"),
  healthPill: document.getElementById("healthPill"),

  btnRandom: document.getElementById("btnRandom"),
  btnAllQuestions: document.getElementById("btnAllQuestions"),
  btnReloadQuestions: document.getElementById("btnReloadQuestions"),

  question: document.getElementById("question"),
  choices: document.getElementById("choices"),
  answerForm: document.getElementById("answerForm"),
  btnSubmit: document.getElementById("btnSubmit"),
  btnSkip: document.getElementById("btnSkip"),
  result: document.getElementById("result"),

  btnRefreshStats: document.getElementById("btnRefreshStats"),
  btnResetStats: document.getElementById("btnResetStats"),
  statClient: document.getElementById("statClient"),
  statAsked: document.getElementById("statAsked"),
  statCorrect: document.getElementById("statCorrect"),
  statAccuracy: document.getElementById("statAccuracy"),

  questionsList: document.getElementById("questionsList"),
  questionsCount: document.getElementById("questionsCount"),
  questionFilter: document.getElementById("questionFilter"),

  toast: document.getElementById("toast"),
};

/** @type {{id:string,prompt:string,choices:string[]} | null} */
let currentQuestion = null;
/** @type {{id:string,prompt:string,choices:string[]}[]} */
let allQuestions = [];

function normalizeBaseUrl(input) {
  const s = String(input ?? "").trim();
  if (!s) return "";
  return s.replace(/\/+$/, "");
}

function getBaseUrl() {
  const raw = normalizeBaseUrl(el.baseUrl.value);
  return raw || DEFAULT_BASE_URL;
}

function getClientId() {
  return String(el.clientId.value ?? "").trim();
}

function headersForRequest() {
  const h = { "Content-Type": "application/json" };
  const cid = getClientId();
  if (cid) h["X-Client-Id"] = cid;
  return h;
}

function setPill(pillEl, { text, state }) {
  pillEl.textContent = text;
  pillEl.classList.remove("ok", "bad", "warn");
  if (state) pillEl.classList.add(state);
}

let toastTimer = null;
function toast(message, { kind = "info", ms = 2600 } = {}) {
  const prefix =
    kind === "ok" ? "OK: " : kind === "error" ? "Error: " : kind === "warn" ? "Note: " : "";
  el.toast.textContent = `${prefix}${message}`;
  el.toast.classList.add("show");
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.toast.classList.remove("show"), ms);
}

async function apiFetch(path, { method = "GET", body } = {}) {
  const url = `${getBaseUrl()}${path}`;
  const res = await fetch(url, {
    method,
    headers: headersForRequest(),
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const text = await res.text();
  /** @type {any} */
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    const detail =
      (data && typeof data === "object" && "detail" in data && String(data.detail)) ||
      (typeof data === "string" ? data : "") ||
      `${res.status} ${res.statusText}`;
    const err = new Error(detail);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

function clearResult() {
  el.result.classList.remove("ok", "bad");
  el.result.textContent = "";
}

function renderQuestion(q) {
  currentQuestion = q;
  clearResult();

  el.question.innerHTML = `
    <div class="qMeta">
      <div class="qId">${escapeHtml(q.id)}</div>
      <div class="pill">Choose one</div>
    </div>
    <div class="qPrompt">${escapeHtml(q.prompt)}</div>
  `;

  el.choices.innerHTML = "";
  el.choices.disabled = false;

  const letters = ["A", "B", "C", "D"];
  q.choices.forEach((choiceText, idx) => {
    const letter = letters[idx] || String(idx + 1);
    const id = `choice_${idx}`;
    const row = document.createElement("label");
    row.className = "choice";
    row.setAttribute("for", id);
    row.innerHTML = `
      <input id="${id}" name="choice" type="radio" value="${letter}" />
      <div class="letter" aria-hidden="true">${letter}</div>
      <div class="text">${escapeHtml(choiceText)}</div>
    `;
    el.choices.appendChild(row);
  });

  el.btnSubmit.disabled = true;
  el.btnSkip.disabled = false;
}

function selectedAnswer() {
  const checked = el.answerForm.querySelector("input[name='choice']:checked");
  return checked ? checked.value : "";
}

function setBusy(isBusy) {
  el.btnRandom.disabled = isBusy;
  el.btnAllQuestions.disabled = isBusy;
  el.btnReloadQuestions.disabled = isBusy;
  el.btnHealth.disabled = isBusy;
  el.btnRefreshStats.disabled = isBusy;
  el.btnResetStats.disabled = isBusy;
  el.btnSkip.disabled = isBusy || !currentQuestion;
  el.btnSubmit.disabled = isBusy || !currentQuestion || !selectedAnswer();
  el.choices.disabled = isBusy || !currentQuestion;
}

function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function checkHealth() {
  setPill(el.healthPill, { text: "Checking…", state: "warn" });
  try {
    const data = await apiFetch("/health");
    const ok = data && data.status === "ok";
    setPill(el.healthPill, { text: ok ? "Healthy" : "Unexpected", state: ok ? "ok" : "warn" });
    if (ok) toast("API responded to /health.", { kind: "ok" });
    else toast("API responded but status was unexpected.", { kind: "warn" });
  } catch (e) {
    setPill(el.healthPill, { text: "Unreachable", state: "bad" });
    toast(e.message || "Could not reach API.", { kind: "error" });
  }
}

async function loadRandomQuestion() {
  setBusy(true);
  try {
    const q = await apiFetch("/questions/random");
    renderQuestion(q);
    toast("Loaded a random question.", { kind: "ok" });
  } catch (e) {
    toast(e.message || "Failed to load question.", { kind: "error" });
  } finally {
    setBusy(false);
  }
}

async function loadAllQuestions() {
  setBusy(true);
  try {
    const qs = await apiFetch("/questions");
    allQuestions = Array.isArray(qs) ? qs : [];
    renderQuestionsList();
    toast(`Loaded ${allQuestions.length} question(s).`, { kind: "ok" });
  } catch (e) {
    toast(e.message || "Failed to load questions.", { kind: "error" });
  } finally {
    setBusy(false);
  }
}

function renderQuestionsList() {
  const filter = String(el.questionFilter.value ?? "").trim().toLowerCase();
  const list = filter
    ? allQuestions.filter(
        (q) =>
          q.id.toLowerCase().includes(filter) || q.prompt.toLowerCase().includes(filter),
      )
    : allQuestions;

  el.questionsCount.textContent = String(list.length);
  el.questionsList.innerHTML = "";

  if (!list.length) {
    const div = document.createElement("div");
    div.className = "muted tiny";
    div.textContent = filter ? "No matches." : "No questions loaded yet.";
    el.questionsList.appendChild(div);
    return;
  }

  for (const q of list) {
    const item = document.createElement("div");
    item.className = "qItem";
    item.setAttribute("role", "listitem");
    item.tabIndex = 0;
    item.innerHTML = `
      <div class="id">${escapeHtml(q.id)}</div>
      <div class="prompt">${escapeHtml(q.prompt)}</div>
    `;
    item.addEventListener("click", () => renderQuestion(q));
    item.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        renderQuestion(q);
      }
    });
    el.questionsList.appendChild(item);
  }
}

async function submitAnswer() {
  if (!currentQuestion) return;
  const ans = selectedAnswer();
  if (!ans) return;

  setBusy(true);
  clearResult();
  try {
    const result = await apiFetch("/answers", {
      method: "POST",
      body: { question_id: currentQuestion.id, answer: ans },
    });

    const isCorrect = !!(result && result.is_correct);
    const correctChoice = result && result.correct_choice ? String(result.correct_choice) : "";
    const explanation = result && result.explanation ? String(result.explanation) : "";

    el.result.classList.toggle("ok", isCorrect);
    el.result.classList.toggle("bad", !isCorrect);
    el.result.innerHTML = `
      <div class="headline">${isCorrect ? "Correct" : "Not quite"}</div>
      <div class="explain">${escapeHtml(explanation || "—")}</div>
      <div class="small">Correct choice: <code>${escapeHtml(correctChoice || "?")}</code></div>
    `;

    await refreshStats({ quiet: true });
  } catch (e) {
    el.result.classList.add("bad");
    el.result.textContent = e.message || "Failed to submit answer.";
  } finally {
    setBusy(false);
  }
}

async function refreshStats({ quiet = false } = {}) {
  setBusy(true);
  try {
    const st = await apiFetch("/stats");
    const asked = Number(st?.asked ?? 0);
    const correct = Number(st?.correct ?? 0);
    const acc = asked > 0 ? Math.round((correct / asked) * 1000) / 10 : 0;
    el.statClient.textContent = String(st?.client_id ?? "—");
    el.statAsked.textContent = String(asked);
    el.statCorrect.textContent = String(correct);
    el.statAccuracy.textContent = asked > 0 ? `${acc}%` : "—";
    if (!quiet) toast("Stats refreshed.", { kind: "ok" });
  } catch (e) {
    if (!quiet) toast(e.message || "Failed to load stats.", { kind: "error" });
  } finally {
    setBusy(false);
  }
}

async function resetStats() {
  setBusy(true);
  try {
    await apiFetch("/stats/reset", { method: "POST", body: {} });
    toast("Stats reset.", { kind: "ok" });
    await refreshStats({ quiet: true });
  } catch (e) {
    toast(e.message || "Failed to reset stats.", { kind: "error" });
  } finally {
    setBusy(false);
  }
}

function persistSettings() {
  localStorage.setItem(LS_BASE_URL, normalizeBaseUrl(el.baseUrl.value));
  localStorage.setItem(LS_CLIENT_ID, getClientId());
}

function restoreSettings() {
  el.baseUrl.value = normalizeBaseUrl(localStorage.getItem(LS_BASE_URL)) || DEFAULT_BASE_URL;
  el.clientId.value = String(localStorage.getItem(LS_CLIENT_ID) || "");
}

async function autoSelectWorkingBaseUrl() {
  const candidates = [
    normalizeBaseUrl(localStorage.getItem(LS_BASE_URL)),
    normalizeBaseUrl(el.baseUrl.value),
    "http://127.0.0.1:8001",
    "http://127.0.0.1:8080",
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      const res = await fetch(`${candidate}/health`);
      const data = await res.json().catch(() => null);
      if (res.ok && data && data.status === "ok") {
        el.baseUrl.value = candidate;
        localStorage.setItem(LS_BASE_URL, candidate);
        setPill(el.healthPill, { text: "Healthy", state: "ok" });
        toast(`Using API at ${candidate}`, { kind: "ok" });
        return;
      }
    } catch {
      // try next candidate
    }
  }
}

function wireEvents() {
  el.baseUrl.addEventListener("change", () => {
    persistSettings();
    setPill(el.healthPill, { text: "Not checked", state: "" });
  });
  el.baseUrl.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      el.baseUrl.blur();
      checkHealth();
    }
  });

  el.clientId.addEventListener("change", () => {
    persistSettings();
    refreshStats({ quiet: true });
  });

  el.btnHealth.addEventListener("click", checkHealth);
  el.btnRandom.addEventListener("click", loadRandomQuestion);
  el.btnAllQuestions.addEventListener("click", loadAllQuestions);
  el.btnReloadQuestions.addEventListener("click", loadAllQuestions);

  el.questionFilter.addEventListener("input", renderQuestionsList);

  el.answerForm.addEventListener("change", () => {
    el.btnSubmit.disabled = !currentQuestion || !selectedAnswer();
  });
  el.answerForm.addEventListener("submit", (ev) => {
    ev.preventDefault();
    submitAnswer();
  });

  el.btnSkip.addEventListener("click", () => {
    loadRandomQuestion();
  });

  el.btnRefreshStats.addEventListener("click", () => refreshStats());
  el.btnResetStats.addEventListener("click", resetStats);
}

function init() {
  restoreSettings();
  wireEvents();
  autoSelectWorkingBaseUrl();
  refreshStats({ quiet: true });
}

init();


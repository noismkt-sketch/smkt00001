const homeLoader = document.querySelector("#home-loader");
if (homeLoader && !location.hash) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const startedAt = performance.now();
  const listeners = new AbortController();
  let finishTimer;
  let closing = false;

  function closeLoader(immediate = false) {
    if (closing) return;
    closing = true;
    clearTimeout(maximumWait);
    clearTimeout(finishTimer);
    listeners.abort();
    if (immediate || reducedMotion) {
      homeLoader.hidden = true;
    } else {
      homeLoader.classList.add("is-leaving");
      window.setTimeout(() => { homeLoader.hidden = true; }, 240);
    }
  }

  function finishWhenReady() {
    if (closing) return;
    const minimum = reducedMotion ? 0 : 640;
    finishTimer = window.setTimeout(closeLoader, Math.max(0, minimum - (performance.now() - startedAt)));
  }

  homeLoader.hidden = false;
  const maximumWait = window.setTimeout(closeLoader, 1550);
  const heroImage = document.querySelector(".hero-home img");
  Promise.resolve(heroImage?.decode()).then(finishWhenReady, finishWhenReady);
  document.addEventListener("focusin", () => closeLoader(true), { signal: listeners.signal });
  document.addEventListener("pointerdown", () => closeLoader(true), { signal: listeners.signal });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) closeLoader(true);
  }, { signal: listeners.signal });
}

const menu = document.querySelector(".menu-toggle");
const nav = document.querySelector("#site-nav");
const mobile = window.matchMedia("(max-width: 940px)");
const learningMenu = document.querySelector(".learning-menu");

function closeMenu() {
  menu.setAttribute("aria-expanded", "false");
  nav.classList.toggle("is-collapsed", mobile.matches);
  learningMenu.open = false;
}

function updateMenu() {
  menu.hidden = !mobile.matches;
  closeMenu();
}

menu.addEventListener("click", () => {
  const willOpen = menu.getAttribute("aria-expanded") === "false";
  menu.setAttribute("aria-expanded", String(willOpen));
  nav.classList.toggle("is-collapsed", !willOpen);
  if (!willOpen) learningMenu.open = false;
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (learningMenu.open) {
    learningMenu.open = false;
    learningMenu.querySelector("summary").focus();
  } else if (menu.getAttribute("aria-expanded") === "true") {
    closeMenu();
    menu.focus();
  }
});

document.addEventListener("click", (event) => {
  if (!learningMenu.contains(event.target)) learningMenu.open = false;
});

nav.addEventListener("click", (event) => {
  if (mobile.matches && event.target.closest("a")) closeMenu();
});

mobile.addEventListener("change", updateMenu);
updateMenu();

const welcomeToggle = document.querySelector(".welcome-toggle");
if (welcomeToggle) {
  const strip = welcomeToggle.closest(".welcome-strip");
  const label = welcomeToggle.querySelector("span");
  welcomeToggle.hidden = false;
  welcomeToggle.addEventListener("click", () => {
    const paused = strip.classList.toggle("is-paused");
    label.textContent = paused ? "เล่นต่อ" : "พัก";
    welcomeToggle.setAttribute("aria-label", paused ? "เล่นข้อความวิ่งต่อ" : "พักข้อความวิ่ง");
  });
}

const statistics = document.querySelector("#statistics");
if (statistics) {
  const key = "safe-web-home-statistics";
  const unavailable = statistics.querySelector("#stats-unavailable");
  const grid = statistics.querySelector(".statistics-grid");
  const bars = statistics.querySelector(".stats-bars");
  const barTemplate = statistics.querySelector("#stats-bar-template");
  const formatNumber = new Intl.NumberFormat("th-TH");
  const formatDate = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short" });
  const localDateKey = (date) => [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
  const isCount = (count) => Number.isSafeInteger(count) && count >= 0;

  try {
    const raw = localStorage.getItem(key);
    let saved;
    try {
      saved = JSON.parse(raw);
    } catch {
      saved = null;
    }
    const legacy = Number(localStorage.getItem("safe-web-home-visits"));
    const previousTotal = isCount(saved?.total) ? saved.total : (isCount(legacy) ? legacy : 0);
    const total = Math.min(previousTotal + 1, Number.MAX_SAFE_INTEGER);
    const now = new Date();
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - index));
      const dateKey = localDateKey(date);
      const oldCount = saved?.days?.[dateKey];
      const count = (isCount(oldCount) ? oldCount : 0) + Number(index === 6);
      return { date, dateKey, count: Math.min(count, Number.MAX_SAFE_INTEGER) };
    });
    localStorage.setItem(key, JSON.stringify({
      total,
      days: Object.fromEntries(days.map(({ dateKey, count }) => [dateKey, count]))
    }));

    statistics.querySelector("#visits").textContent = formatNumber.format(total);
    statistics.querySelector("#visits-today").textContent = formatNumber.format(days[6].count);

    const max = Math.max(1, ...days.map(({ count }) => count));
    days.forEach(({ date, dateKey, count }, index) => {
      const item = barTemplate.content.firstElementChild.cloneNode(true);
      const label = item.querySelector("time");
      item.style.setProperty("--bar-height", `${count / max * 100}%`);
      item.toggleAttribute("data-today", index === 6);
      item.querySelector(".stats-value").textContent = formatNumber.format(count);
      label.dateTime = dateKey;
      label.textContent = formatDate.format(date);
      bars.append(item);
    });
    unavailable.hidden = true;
    grid.hidden = false;
  } catch {
    unavailable.textContent = "แสดงสถิติไม่ได้ในขณะนี้ เนื่องจากไม่สามารถบันทึกข้อมูลในเบราว์เซอร์นี้ได้";
  }
}

const checklist = document.querySelector("#safety-checklist");
if (checklist) {
  const storageKey = "safe-web-checklist";
  const choices = Array.from(checklist.querySelectorAll('input[type="checkbox"]'));
  const meter = checklist.querySelector(".checklist-meter");
  const progress = checklist.querySelector("#checklist-progress");
  const status = checklist.querySelector("#checklist-status");
  const actions = checklist.querySelector(".checklist-actions");
  const reset = checklist.querySelector(".checklist-reset");

  function renderChecklist() {
    const selected = choices.filter((choice) => choice.checked).map((choice) => choice.value);
    progress.max = choices.length;
    progress.value = selected.length;
    status.textContent = selected.length === choices.length
      ? `เช็กครบทั้ง ${choices.length} ข้อแล้ว`
      : `เช็กแล้ว ${selected.length} จาก ${choices.length} ข้อ`;
    checklist.classList.toggle("is-complete", selected.length === choices.length);
    return selected;
  }

  function saveChecklist() {
    const selected = renderChecklist();
    try {
      localStorage.setItem(storageKey, JSON.stringify(selected));
    } catch {
      // Keep the checklist usable for this visit when storage is unavailable.
    }
  }

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved)) {
      choices.forEach((choice) => { choice.checked = saved.includes(choice.value); });
    }
  } catch {
    // Missing or invalid saved choices do not prevent using the checklist.
  }

  renderChecklist();
  meter.hidden = false;
  actions.hidden = false;
  checklist.addEventListener("change", saveChecklist);
  reset.addEventListener("click", () => {
    choices.forEach((choice) => { choice.checked = false; });
    saveChecklist();
  });
}

const lessonVideo = document.querySelector(".lesson-video");
if (lessonVideo && (location.protocol === "https:" || location.protocol === "http:")) {
  const original = lessonVideo.querySelector(".video-original");
  const play = lessonVideo.querySelector(".video-load");
  const player = lessonVideo.querySelector(".video-frame");
  const videoId = new URL(original.href).searchParams.get("v");

  if (/^[\w-]{11}$/.test(videoId ?? "")) {
    play.hidden = false;
    play.addEventListener("click", () => {
      const frame = document.createElement("iframe");
      frame.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`;
      frame.title = lessonVideo.querySelector("h2").textContent;
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      frame.allowFullscreen = true;
      player.append(frame);
      player.hidden = false;
      play.hidden = true;
      frame.focus();
    }, { once: true });
  }
}

const quiz = document.querySelector("#quiz");
if (quiz) {
  const questions = Array.from(quiz.querySelectorAll(".question"));
  const score = quiz.querySelector("#score");
  const reset = quiz.querySelector('[type="reset"]');

  function clearResults() {
    questions.forEach((question) => {
      delete question.dataset.result;
      question.querySelector(".feedback").hidden = true;
    });
    score.textContent = "";
    reset.hidden = true;
  }

  quiz.addEventListener("submit", (event) => {
    event.preventDefault();
    let total = 0;
    questions.forEach((question) => {
      const selected = question.querySelector("input:checked");
      const correct = selected?.value === question.dataset.answer;
      const feedback = question.querySelector(".feedback");
      feedback.dataset.explanation ??= feedback.textContent;
      feedback.textContent = (correct ? "ถูกต้อง · " : "ทบทวนคำตอบ · ") + feedback.dataset.explanation;
      question.dataset.result = correct ? "correct" : "incorrect";
      feedback.hidden = false;
      total += Number(correct);
    });
    score.textContent = `คุณได้ ${total} จาก ${questions.length} คะแนน`;
    reset.hidden = false;
    score.focus();
  });

  quiz.addEventListener("change", () => {
    if (score.textContent) clearResults();
  });
  quiz.addEventListener("reset", () => {
    clearResults();
    questions[0].querySelector("input").focus();
  });
}

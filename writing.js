// Admin-only, browser-local writing practice. Only aggregate counts are stored.
export function countWords(text) {
  return (text.trim().match(/\S+/gu) || []).length;
}
export function durationSeconds(minutes, seconds) {
  if (!Number.isInteger(minutes) || !Number.isInteger(seconds) || minutes < 0 || seconds < 0 || seconds > 59 || minutes > 9999) return 0;
  return minutes * 60 + seconds;
}
export function createSession() {
  let deadline = 0, baseline = 0, measured = 0, state = "ready", duration = 120;
  return {
    reset(seconds) { duration = seconds; deadline = 0; baseline = measured = 0; state = "ready"; },
    start(seconds, words, now) { duration = seconds; deadline = now + seconds * 1000; baseline = words; measured = 0; state = "running"; },
    tick(now) { if (state === "running" && now >= deadline) state = "finished"; },
    input(words, now) { this.tick(now); if (state === "running") measured = Math.max(0, words - baseline); },
    read(now) {
      this.tick(now);
      const elapsedMs = state === "ready" ? 0 : state === "finished" ? duration * 1000 : Math.max(0, Math.min(duration * 1000, now - (deadline - duration * 1000)));
      const wpm = elapsedMs > 0 ? measured * 60000 / elapsedMs : 0;
      return {state, measured, wpm, elapsed: Math.floor(elapsedMs / 1000), remaining: state === "ready" ? duration : state === "finished" ? 0 : Math.ceil((deadline - now) / 1000)}; }
  };
}
// Both sessions use the exact same start time and duration, but distinct baselines.
export function createSharedSession() {
  const sessions = [createSession(), createSession()];
  return {
    reset(seconds) { sessions.forEach(s => s.reset(seconds)); },
    start(seconds, wordCounts, now) { sessions.forEach((s, i) => s.start(seconds, wordCounts[i], now)); },
    input(index, words, now) { sessions[index].input(words, now); },
    read(index, now) { return sessions[index].read(now); },
    running(now) { return sessions[0].read(now).state === "running"; }
  };
}
// Keep only counters, never the writing or prompts.
const memoryTotals = new Map();
export function localDay(now) {
  const d = new Date(now);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}
export function createTotals(number, storage) {
  const key = "classroom.writing.totals.v1." + number;
  const natural = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
  function load() {
    try {
      const raw = storage?.getItem(key);
      if (raw) {
        const value = JSON.parse(raw);
        const stored = {day: typeof value.day === "string" ? value.day : "", today: natural(value.today), allTime: natural(value.allTime)};
        const local = memoryTotals.get(key);
        if (!local || stored.allTime >= local.allTime) return stored;
      }
    } catch {}
    return memoryTotals.get(key) || {day: "", today: 0, allTime: 0};
  }
  return {
    read(now) {
      const value = load();
      return {today: value.day === localDay(now) ? value.today : 0, allTime: value.allTime};
    },
    add(amount, now) {
      if (!Number.isSafeInteger(amount) || amount <= 0) return;
      const previous = this.read(now);
      const value = {day: localDay(now), today: previous.today + amount, allTime: previous.allTime + amount};
      memoryTotals.set(key, value);
      try { storage?.setItem(key, JSON.stringify(value)); } catch {}
    }
  };
}
function getStorage() { try { return window.localStorage; } catch { return null; } }
export function formatElapsed(seconds) {
  const hours = Math.floor(seconds / 3600), minutes = Math.floor(seconds / 60) % 60;
  return [hours, minutes, seconds % 60].map(value => String(value).padStart(2, "0")).join(":");
}
function formatTime(seconds) {
  return String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
}
function grow(el) {
  el.style.height = "auto";
  el.style.height = (el.scrollHeight + el.offsetHeight - el.clientHeight) + "px";
}
// The same optional Task 1 image is shown in both prompt locations.
export function isPromptImage(file) {
  if (!file || !Number.isFinite(file.size) || file.size <= 0 || file.size > 20 * 1024 * 1024) return false;
  return /^(image\/(jpeg|png|gif|webp|bmp|avif|x-ms-bmp|x-icon|vnd.microsoft.icon))$/i.test(file.type)
    || (!file.type && /\.(jpe?g|png|gif|webp|bmp|avif|ico)$/i.test(file.name || ""));
}
function createPromptImage() {
  let image = null, request = 0, disposed = false, pendingUrl = "";
  const views = [];
  function render(message = "") {
    views.forEach(view => {
      view.preview.classList.toggle("hidden", !image);
      if (image) {
        if (view.img.getAttribute("src") !== image.url) view.img.src = image.url;
        view.caption.textContent = image.name;
      } else {
        view.img.removeAttribute("src");
        view.caption.textContent = "";
      }
      view.status.textContent = message;
    });
  }
  function releasePending() { if (pendingUrl) URL.revokeObjectURL(pendingUrl); pendingUrl = ""; }
  function clear() {
    request++;
    releasePending();
    if (image) URL.revokeObjectURL(image.url);
    image = null;
    render();
  }
  async function choose(file) {
    if (disposed || !file) return;
    if (!isPromptImage(file)) { render("Choose a JPG, PNG, GIF, WebP, BMP, AVIF or ICO image up to 20 MB."); return; }
    const version = ++request;
    releasePending();
    let url;
    try {
      url = URL.createObjectURL(file);
      pendingUrl = url;
      const probe = new Image();
      probe.src = url;
      await probe.decode();
      if (disposed || version !== request) return;
      pendingUrl = "";
      if (image) URL.revokeObjectURL(image.url);
      image = {url, name: file.name || "Pasted image"};
      render();
    } catch {
      if (disposed || version !== request) return;
      releasePending();
      render("This image could not be opened. Try another supported image.");
    }
  }
  function mount(container, prompt) {
    container.innerHTML = `
      <label>Task 1 image (optional)
        <input type="file" data-image-file accept="image/jpeg,image/png,image/gif,image/webp,image/bmp,image/avif,image/x-icon,image/vnd.microsoft.icon,.jpg,.jpeg,.png,.gif,.webp,.bmp,.avif,.ico">
      </label>
      <p class="muted image-hint">Choose an image or paste one into the prompt above (up to 20 MB).</p>
      <figure data-image-preview class="prompt-image-preview hidden">
        <img data-image-view alt="Task 1 prompt attachment">
        <figcaption><span data-image-name></span><button type="button" class="ghost" data-image-remove>Remove image</button></figcaption>
      </figure>
      <p data-image-status class="muted image-hint" role="status"></p>`;
    const get = name => container.querySelector("[data-image-" + name + "]");
    const input = get("file"), preview = get("preview"), img = get("view"), caption = get("name"), status = get("status");
    views.push({preview, img, caption, status});
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      input.value = "";
      if (file) void choose(file);
    });
    get("remove").addEventListener("click", clear);
    prompt.addEventListener("paste", event => {
      const clipboard = event.clipboardData;
      const item = Array.from(clipboard?.items || []).find(i => i.kind === "file" && i.type.startsWith("image/"));
      const file = item?.getAsFile() || Array.from(clipboard?.files || []).find(f => f.type.startsWith("image/"));
      if (!file) return;
      if (!clipboard?.getData("text/plain")) event.preventDefault();
      void choose(file);
    });
    render();
  }
  return {mount, dispose() { disposed = true; clear(); views.length = 0; }};
}
// An adjustable divider gives more space to either the prompt or answer.
export function clampPromptShare(value) { return Math.min(70, Math.max(30, value)); }
function bindWorkspaceSplitter(workspace, splitter, resize) {
  let share = 48, activePointer = null;
  function apply(value) {
    share = clampPromptShare(value);
    workspace.style.setProperty("--prompt-share", share + "%");
    splitter.setAttribute("aria-valuenow", String(Math.round(share)));
    resize();
  }
  function move(event) {
    const rect = workspace.getBoundingClientRect();
    if (rect.width > 0) apply((event.clientX - rect.left) / rect.width * 100);
  }
  splitter.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    activePointer = event.pointerId;
    splitter.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  splitter.addEventListener("pointermove", event => { if (activePointer === event.pointerId) move(event); });
  function finish(event) {
    if (activePointer !== event.pointerId) return;
    activePointer = null;
    if (splitter.hasPointerCapture(event.pointerId)) splitter.releasePointerCapture(event.pointerId);
  }
  splitter.addEventListener("pointerup", finish);
  splitter.addEventListener("pointercancel", finish);
  splitter.addEventListener("lostpointercapture", () => { activePointer = null; });
  splitter.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    apply(event.key === "Home" ? 30 : event.key === "End" ? 70 : share + (event.key === "ArrowLeft" ? -3 : 3));
  });
}
function editor(number, shared, notifyShared, notifyPrompt, promptImage) {
  const card = document.createElement("article");
  card.className = "writing-card";
  card.innerHTML = `
    <h3>Task ${number} Writing</h3>
    <div class="writing-controls">
      <label>Duration
        <select data-duration><option value="120">2 minutes</option><option value="300">5 minutes</option><option value="1200">20 minutes</option><option value="2400">40 minutes</option><option value="custom">Custom</option></select>
      </label>
      <div data-custom class="writing-custom">
        <label>Custom minutes<input data-minutes type="number" min="0" max="9999" step="1" value="2"></label>
        <label>Custom seconds<input data-seconds type="number" min="0" max="59" step="1" value="0"></label>
      </div>
    </div>
    <div class="writing-stats">
      <div><span>Time remaining</span><strong data-clock role="timer">02:00</strong></div>
      <div><span>Words added in timer</span><strong data-measured>0</strong></div>
      <div><span>Words per minute (WPM)</span><strong data-wpm>0.0</strong></div>
      <div><span>Total words today / all time</span><strong data-total>0 / 0</strong></div>
    </div>
    <div class="actions writing-actions"><button type="button" class="primary" data-start>Start timer</button><button type="button" class="ghost" data-reset>Reset timer</button></div>
    <p class="muted writing-status" data-status role="status">Ready to start.</p>
    <div class="elapsed-clock" aria-label="Elapsed writing time"><span class="elapsed-clock-icon" aria-hidden="true"></span><span class="elapsed-clock-label">Elapsed time</span><strong data-elapsed role="timer">00:00:00</strong></div>
    <div class="task-workspace" data-workspace>
      <div class="task-prompt-pane">
        <label>Task ${number} prompt / question (optional)
          <textarea data-prompt rows="12" placeholder="Type or paste the task question here…"></textarea>
        </label>
        ${number === 1 ? '<div data-task-image class="prompt-image-attachment"></div>' : ""}
      </div>
      <div class="task-splitter" data-splitter role="separator" aria-label="Adjust prompt and answer width" aria-orientation="vertical" aria-valuemin="30" aria-valuemax="70" aria-valuenow="48" tabindex="0"><span aria-hidden="true">↔</span></div>
      <div class="task-answer-pane">
        <label>Task ${number} answer
          <textarea data-answer rows="12" placeholder="Start writing your Task ${number} answer here…"></textarea>
        </label>
        <p class="draft-count">Current answer word count: <strong data-draft-count>0</strong></p>
      </div>
    </div>`;
  const get = name => card.querySelector("[data-" + name + "]");
  const prompt = get("prompt"), answer = get("answer"), preset = get("duration"), minutes = get("minutes"), seconds = get("seconds");
  const start = get("start"), reset = get("reset"), clock = get("clock"), total = get("total"), measured = get("measured"), wpm = get("wpm"), status = get("status");
  if (number === 1) promptImage.mount(get("task-image"), prompt);
  const draftCount = get("draft-count"), elapsed = get("elapsed");
  const session = createSession();
  const totals = createTotals(number, getStorage());
  let previousWords = 0;
  let showShared = false;
  let interval = null;
  function refreshTotals() {
    const counts = totals.read(Date.now());
    total.textContent = counts.today.toLocaleString() + " / " + counts.allTime.toLocaleString();
  }
  const dailyRefresh = setInterval(refreshTotals, 15000);
  window.addEventListener("storage", refreshTotals);
  const chosen = () => preset.value === "custom" ? durationSeconds(Number(minutes.value), Number(seconds.value)) : Number(preset.value);
  function stop() { if (interval !== null) clearInterval(interval); interval = null; }
  function render() {
    const now = Date.now(), sharedRunning = shared.running(now);
    const current = showShared ? shared.read(number - 1, now) : session.read(now), running = current.state === "running";
    clock.textContent = formatTime(current.remaining);
    const elapsedText = formatElapsed(current.elapsed);
    if (elapsed.textContent !== elapsedText) elapsed.textContent = elapsedText;
    refreshTotals();
    measured.textContent = current.measured;
    wpm.textContent = current.wpm.toFixed(1);
    draftCount.textContent = countWords(answer.value).toLocaleString();
    start.disabled = sharedRunning || (running && !showShared) || !chosen();
    reset.disabled = sharedRunning;
    preset.disabled = minutes.disabled = seconds.disabled = sharedRunning || (running && !showShared);
    const next = showShared && running ? "Shared timer running." : showShared && current.state === "finished" ? "Shared timer finished. Timed word count is final." : !chosen() ? "Enter a duration greater than zero (seconds: 0–59)." : running ? "Timer running." : current.state === "finished" ? "Time is up. Timed word count is final." : "Ready to start.";
    if (status.textContent !== next) status.textContent = next;
    if (!running || showShared) stop();
    notifyShared();
  }
  function resetTimer() { if (shared.running(Date.now())) return; showShared = false; stop(); session.reset(chosen()); render(); }
  function presetChanged() {
    if (preset.value !== "custom") {
      const duration = Number(preset.value);
      minutes.value = String(Math.floor(duration / 60));
      seconds.value = String(duration % 60);
    }
    resetTimer();
  }
  function customChanged() { preset.value = "custom"; resetTimer(); }
  preset.addEventListener("change", presetChanged);
  minutes.addEventListener("input", customChanged);
  seconds.addEventListener("input", customChanged);
  start.addEventListener("click", () => {
    if (shared.running(Date.now()) || !chosen() || session.read(Date.now()).state === "running") return;
    showShared = false;
    session.start(chosen(), countWords(answer.value), Date.now());
    stop(); interval = setInterval(render, 100);
    render(); answer.focus();
  });
  reset.addEventListener("click", resetTimer);
  prompt.addEventListener("input", () => { grow(prompt); notifyPrompt(number - 1, prompt.value); });
  answer.addEventListener("input", () => {
    const words = countWords(answer.value), now = Date.now();
    totals.add(Math.max(0, words - previousWords), now);
    previousWords = words;
    if (shared.running(now)) shared.input(number - 1, words, now);
    else session.input(words, now);
    grow(answer); render();
  });
  refreshTotals();
  const resize = () => { grow(prompt); grow(answer); };
  bindWorkspaceSplitter(get("workspace"), get("splitter"), resize);
  return {
    card, resize, render,
    wordCount: () => countWords(answer.value),
    setPrompt(value) { if (prompt.value !== value) prompt.value = value; grow(prompt); },
    independentRunning: now => session.read(now).state === "running",
    showShared: enabled => { showShared = enabled; render(); },
    dispose() { stop(); clearInterval(dailyRefresh); window.removeEventListener("storage", refreshTotals); }
  };
}
function sharedTimer(shared, getEditors, promptImage) {
  const card = document.createElement("article");
  card.className = "writing-card shared-timer";
  card.innerHTML = `
    <h3>Shared timer — both writing boxes</h3>
    <label>Task 1 prompt / question (optional)
      <textarea data-task-one rows="2" placeholder="Type or paste the Task 1 prompt"></textarea>
    </label>
    <div data-task-image class="prompt-image-attachment"></div>
    <label>Task 2 prompt / question (optional)
      <textarea data-task-two rows="2" placeholder="Type or paste the Task 2 prompt"></textarea>
    </label>
    <div class="writing-controls">
      <label>Shared duration
        <select data-duration><option value="120">2 minutes</option><option value="300">5 minutes</option><option value="1200">20 minutes</option><option value="2400">40 minutes</option><option value="custom">Custom</option></select>
      </label>
      <div data-custom class="writing-custom">
        <label>Custom minutes<input data-minutes type="number" min="0" max="9999" step="1" value="2"></label>
        <label>Custom seconds<input data-seconds type="number" min="0" max="59" step="1" value="0"></label>
      </div>
    </div>
    <div class="writing-stats shared-stats">
      <div><span>Shared time remaining</span><strong data-clock role="timer">02:00</strong></div>
      <div><span>Writing box 1 — words</span><strong data-first>0</strong></div>
      <div><span>Writing box 2 — words</span><strong data-second>0</strong></div>
    </div>
    <div class="actions writing-actions"><button type="button" class="primary" data-start>Start both timers</button><button type="button" class="ghost" data-reset>Reset shared timer</button></div>
    <p class="muted writing-status" data-status role="status">Ready to start both boxes.</p>`;
  const get = name => card.querySelector("[data-" + name + "]");
  const preset = get("duration"), minutes = get("minutes"), seconds = get("seconds");
  const start = get("start"), reset = get("reset"), clock = get("clock"), first = get("first"), second = get("second"), status = get("status");
  const taskPrompts = [get("task-one"), get("task-two")];
  promptImage.mount(get("task-image"), taskPrompts[0]);
  taskPrompts.forEach((prompt, i) => prompt.addEventListener("input", () => { grow(prompt); getEditors()[i]?.setPrompt(prompt.value); }));
  const chosen = () => preset.value === "custom" ? durationSeconds(Number(minutes.value), Number(seconds.value)) : Number(preset.value);
  let interval = null;
  function stop() { if (interval !== null) clearInterval(interval); interval = null; }
  function render() {
    const now = Date.now(), a = shared.read(0, now), b = shared.read(1, now), running = a.state === "running";
    const independent = getEditors().some(e => e.independentRunning(now));
    clock.textContent = formatTime(a.remaining);
    first.textContent = a.measured;
    second.textContent = b.measured;
    start.disabled = running || independent || !chosen();
    preset.disabled = minutes.disabled = seconds.disabled = running;
    const next = running ? "Shared timer running. Switch between writing boxes freely." : independent ? "Reset or finish the individual timer before starting both." : !chosen() ? "Enter a duration greater than zero (seconds: 0–59)." : a.state === "finished" ? "Time is up. Both timed counts are final." : "Ready to start both boxes.";
    if (status.textContent !== next) status.textContent = next;
  }
  function resetTimer() {
    stop(); shared.reset(chosen());
    getEditors().forEach(e => e.showShared(false));
    render();
  }
  function presetChanged() {
    if (preset.value !== "custom") {
      const duration = Number(preset.value);
      minutes.value = String(Math.floor(duration / 60));
      seconds.value = String(duration % 60);
    }
    resetTimer();
  }
  function customChanged() { preset.value = "custom"; resetTimer(); }
  preset.addEventListener("change", presetChanged);
  minutes.addEventListener("input", customChanged);
  seconds.addEventListener("input", customChanged);
  reset.addEventListener("click", resetTimer);
  start.addEventListener("click", () => {
    const now = Date.now(), editors = getEditors();
    if (!chosen() || shared.running(now) || editors.some(e => e.independentRunning(now))) return;
    shared.start(chosen(), editors.map(e => e.wordCount()), now);
    editors.forEach(e => e.showShared(true));
    stop();
    interval = setInterval(() => {
      editors.forEach(e => e.render());
      render();
      if (!shared.running(Date.now())) stop();
    }, 100);
    render();
  });
  return {
    card, render, dispose: stop,
    resize: () => taskPrompts.forEach(grow),
    setPrompt(index, value) { const prompt = taskPrompts[index]; if (prompt.value !== value) prompt.value = value; grow(prompt); }
  };
}
let editors = [], sharedControl = null, promptImageControl = null, writingAllowed = false;
export function isWritingRoute(allowed, hash) { return allowed && hash === "#writingPractice"; }
function applyWritingRoute() {
  const active = isWritingRoute(writingAllowed, window.location.hash);
  const changed = document.body.classList.contains("writing-mode") !== active;
  document.body.classList.toggle("writing-mode", active);
  if (active) {
    requestAnimationFrame(() => {
      resizeWriting();
      if (changed) window.scrollTo(0, 0);
    });
  }
}
window.addEventListener("hashchange", applyWritingRoute);
export function setWritingAccess(allowed) {
  const host = document.getElementById("writingPractice");
  const link = document.getElementById("writingNav");
  writingAllowed = allowed;
  link.classList.toggle("hidden", !allowed);
  document.getElementById("writingMobileNav").classList.toggle("hidden", !allowed);
  host.classList.toggle("hidden", !allowed);
  if (!allowed) {
    sharedControl?.dispose();
    sharedControl = null;
    promptImageControl?.dispose();
    promptImageControl = null;
    editors.forEach(e => e.dispose());
    editors = [];
    host.replaceChildren();
    applyWritingRoute();
    return;
  }
  if (editors.length) { applyWritingRoute(); return; }
  const heading = document.createElement("h2");
  heading.textContent = "Timed writing practice";
  const header = document.createElement("div");
  header.className = "writing-workspace-header";
  const back = document.createElement("a");
  back.href = "#content";
  back.className = "ghost writing-back";
  back.textContent = "← Back to dashboard";
  header.append(heading, back);
  const help = document.createElement("p");
  help.className = "muted";
  help.textContent = "Use the shared timer for both boxes, or use either box independently. Start a timer to count new words added and average words per minute during that period. Reset keeps your writing; prompts are never counted. Daily and all-time counts include added words even outside timers and are saved in this browser; drafts stay on this page only.";
  const grid = document.createElement("div");
  grid.className = "writing-grid";
  const shared = createSharedSession();
  const notifyShared = () => sharedControl?.render();
  const notifyPrompt = (index, value) => sharedControl?.setPrompt(index, value);
  promptImageControl = createPromptImage();
  editors = [editor(1, shared, notifyShared, notifyPrompt, promptImageControl), editor(2, shared, notifyShared, notifyPrompt, promptImageControl)];
  sharedControl = sharedTimer(shared, () => editors, promptImageControl);
  grid.append(...editors.map(e => e.card));
  host.append(header, help, sharedControl.card, grid);
  sharedControl.render();
  applyWritingRoute();
}
function resizeWriting() { if (!document.body.classList.contains("writing-mode")) return; sharedControl?.resize(); editors.forEach(e => e.resize()); }
window.addEventListener("resize", resizeWriting);

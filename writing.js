// Admin-only, browser-local writing practice. No database or storage access.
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
      return {state, measured, wpm, remaining: state === "ready" ? duration : state === "finished" ? 0 : Math.ceil((deadline - now) / 1000)}; }
  };
}
function formatTime(seconds) {
  return String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
}
function grow(el) {
  el.style.height = "auto";
  el.style.height = (el.scrollHeight + el.offsetHeight - el.clientHeight) + "px";
}
function editor(number) {
  const card = document.createElement("article");
  card.className = "writing-card";
  card.innerHTML = `
    <h3>Writing box ${number}</h3>
    <div class="writing-controls">
      <label>Duration
        <select data-duration><option value="120">2 minutes</option><option value="300">5 minutes</option><option value="1200">20 minutes</option><option value="2400">40 minutes</option><option value="custom">Custom</option></select>
      </label>
      <div data-custom class="writing-custom hidden">
        <label>Minutes<input data-minutes type="number" min="0" max="9999" step="1" value="1"></label>
        <label>Seconds<input data-seconds type="number" min="0" max="59" step="1" value="0"></label>
      </div>
    </div>
    <div class="writing-stats">
      <div><span>Time remaining</span><strong data-clock role="timer">02:00</strong></div>
      <div><span>Total words</span><strong data-total>0</strong></div>
      <div><span>Words added in timer</span><strong data-measured>0</strong></div>
      <div><span>Words per minute (WPM)</span><strong data-wpm>0.0</strong></div>
    </div>
    <div class="actions writing-actions"><button type="button" class="primary" data-start>Start timer</button><button type="button" class="ghost" data-reset>Reset timer</button></div>
    <p class="muted writing-status" data-status role="status">Ready to start.</p>
    <label>Prompt / question (optional)
      <textarea data-prompt rows="2" placeholder="Type or paste a question here"></textarea>
    </label>
    <label>Your writing
      <textarea data-answer rows="6" placeholder="Start writing here…"></textarea>
    </label>`;
  const get = name => card.querySelector("[data-" + name + "]");
  const prompt = get("prompt"), answer = get("answer"), preset = get("duration"), minutes = get("minutes"), seconds = get("seconds"), custom = get("custom");
  const start = get("start"), reset = get("reset"), clock = get("clock"), total = get("total"), measured = get("measured"), wpm = get("wpm"), status = get("status");
  const session = createSession();
  let interval = null;
  const chosen = () => preset.value === "custom" ? durationSeconds(Number(minutes.value), Number(seconds.value)) : Number(preset.value);
  function stop() { if (interval !== null) clearInterval(interval); interval = null; }
  function render() {
    const current = session.read(Date.now()), running = current.state === "running";
    clock.textContent = formatTime(current.remaining);
    total.textContent = countWords(answer.value);
    measured.textContent = current.measured;
    wpm.textContent = current.wpm.toFixed(1);
    start.disabled = running || !chosen();
    preset.disabled = minutes.disabled = seconds.disabled = running;
    const next = !chosen() ? "Enter a duration greater than zero (seconds: 0–59)." : running ? "Timer running." : current.state === "finished" ? "Time is up. Timed word count is final." : "Ready to start.";
    if (status.textContent !== next) status.textContent = next;
    if (!running) stop();
  }
  function resetTimer() { stop(); session.reset(chosen()); render(); }
  function durationChanged() { custom.classList.toggle("hidden", preset.value !== "custom"); resetTimer(); }
  preset.addEventListener("change", durationChanged);
  minutes.addEventListener("input", durationChanged);
  seconds.addEventListener("input", durationChanged);
  start.addEventListener("click", () => {
    if (!chosen() || session.read(Date.now()).state === "running") return;
    session.start(chosen(), countWords(answer.value), Date.now());
    stop(); interval = setInterval(render, 100);
    render(); answer.focus();
  });
  reset.addEventListener("click", resetTimer);
  prompt.addEventListener("input", () => grow(prompt));
  answer.addEventListener("input", () => { session.input(countWords(answer.value), Date.now()); grow(answer); render(); });
  const resize = () => { grow(prompt); grow(answer); };
  return {card, resize, dispose: stop};
}
let editors = [];
export function setWritingAccess(allowed) {
  const host = document.getElementById("writingPractice");
  const link = document.getElementById("writingNav");
  link.classList.toggle("hidden", !allowed);
  host.classList.toggle("hidden", !allowed);
  if (!allowed) {
    editors.forEach(e => e.dispose());
    editors = [];
    host.replaceChildren();
    return;
  }
  if (editors.length) { requestAnimationFrame(() => editors.forEach(e => e.resize())); return; }
  const heading = document.createElement("h2");
  heading.textContent = "Timed writing practice";
  const help = document.createElement("p");
  help.className = "muted";
  help.textContent = "Use either box independently. Start a timer to count new words added and average words per minute during that period. Reset keeps your writing; prompts are never counted. Drafts stay on this page only.";
  const grid = document.createElement("div");
  grid.className = "writing-grid";
  editors = [editor(1), editor(2)];
  grid.append(...editors.map(e => e.card));
  host.append(heading, help, grid);
  requestAnimationFrame(() => editors.forEach(e => e.resize()));
}
window.addEventListener("resize", () => editors.forEach(e => e.resize()));

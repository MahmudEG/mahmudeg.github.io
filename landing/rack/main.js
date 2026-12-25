import { SERVERS, email, esc } from "./content.js";
import { createSound } from "./sound.js";

const $ = (id) => document.getElementById(id);
const lcd = $("lcd"), view = $("view"), promptEl = $("prompt"), action = $("action"), tag = $("tag"), status = $("status");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const touch = matchMedia("(pointer: coarse)").matches;
const sound = createSound();
const byId = Object.fromEntries(SERVERS.map((s, i) => [s.id, { ...s, port: i + 1 }]));
const pad = (n) => String(n).padStart(2, "0");
const BG = { osd: "#101113", win: "#012456", forti: "#0b0c0d", ubuntu: "#300a24", serial: "#0d0a04", off: "#020304", blank: "#0a0a0c" };

let scene = null, state = "loading", current = null, turn = 0, skipping = false, lastRow = 0;

/* ------------------------------------------------------------------- chrome */
function setState(s) {
  state = s; document.body.dataset.state = s;
  const label = { closed: "Skip intro", opening: "Skip intro", rack: "Back to console" }[s] || "Step back";
  action.textContent = label;
  action.hidden = !scene;
  const words = {
    closed: touch ? "Tap to open the rack" : "Press any key to open the rack",
    rack: touch ? "Tap a server to connect" : "Pick a server, or press Enter for the console"
  }[s];
  promptEl.hidden = !words;
  if (words) promptEl.textContent = words;
}
const say = (s) => { status.textContent = s; };
const pause = (ms) => (skipping || reduced ? Promise.resolve() : new Promise((r) => setTimeout(r, ms)));

function screen(os, html) {
  lcd.dataset.os = os; view.innerHTML = html; view.scrollTop = 0;
  scene?.lcd(BG[os], os === "off" ? 0 : 0.35);
}

/* --------------------------------------------------------------- power on */
async function boot(mine) {
  lcd.hidden = false;
  screen("blank", `<div class="selftest"><p class="selftest__head">Console switch, ${SERVERS.length} of 16 ports in use</p><ol id="selftest"></ol></div>`);
  const list = $("selftest");
  await pause(350);
  for (const s of SERVERS) {
    if (mine !== turn) return;
    list.insertAdjacentHTML("beforeend", `<li><span>Port ${pad(byId[s.id].port)}</span><span>${s.host}</span><span class="ok">online</span></li>`);
    await pause(95);
  }
  await pause(450);
}

/* --------------------------------------------------------------- port list */
function showPorts() {
  current = null;
  screen("osd", `
    <section class="osd">
      <header class="osd__title"><h2>Select a server</h2><span>Mahmud Elgoueri</span></header>
      <ol class="ports">${SERVERS.map((s, i) => `
        <li><button type="button" class="port" data-id="${s.id}">
          <span class="port__n">${pad(i + 1)}</span><span class="port__host">${s.host}</span><span class="port__about">${esc(s.about)}</span>
        </button></li>`).join("")}</ol>
      <footer class="osd__keys">${touch ? "Tap a server to connect" : "<kbd>\u2191</kbd><kbd>\u2193</kbd> choose <kbd>Enter</kbd> connect" + (scene ? " <kbd>Esc</kbd> step back" : "")}</footer>
    </section>`);
  setState("ports"); say("Port list. Choose a server.");
  history.replaceState(null, "", location.pathname + location.search);
  const rows = view.querySelectorAll(".port");
  rows[lastRow]?.focus({ preventScroll: true });
}

/* ------------------------------------------------------------ one machine */
async function connect(id) {
  const s = byId[id]; if (!s) return;
  const mine = ++turn; current = id; lastRow = s.port - 1;
  setState("switching"); sound.play("beep"); hideTag();
  screen("blank", `<div class="switching"><p>Port ${pad(s.port)}</p><p>${s.host}</p></div>`);
  if (scene) { await scene.reveal(id); if (mine !== turn) return; scene.toConsole(); }

  const prev = SERVERS[(s.port - 2 + SERVERS.length) % SERVERS.length], next = SERVERS[s.port % SERVERS.length];
  screen(s.os, `
    <nav class="kvm" aria-label="Console">
      <button type="button" data-go="ports" class="kvm__back">${touch ? "" : "<kbd>Esc</kbd>"} All servers</button>
      <span class="kvm__here">${pad(s.port)} ${s.host}</span>
      <span class="kvm__step"><button type="button" data-id="${prev.id}" aria-label="Previous server, ${prev.host}">\u2190 ${prev.host}</button><button type="button" data-id="${next.id}" aria-label="Next server, ${next.host}">${next.host} \u2192</button></span>
    </nav>
    <article class="term">
      <h2 class="sr-only">${esc(s.about)}</h2>
      <p class="cmd"><span class="cmd__ps">${esc(s.prompt)}</span> <span id="typed"></span><i class="caret"></i></p>
      <div class="out" id="out"></div>
    </article>`);
  view.focus({ preventScroll: true });
  history.replaceState(null, "", "#" + id);
  setState("server"); say(`Connected to ${s.host}. ${s.about}.`);

  const body = Promise.resolve(s.body());
  await pause(500);
  for (let i = 1; i <= s.cmd.length; i += 2) {
    if (mine !== turn) return;
    $("typed").textContent = s.cmd.slice(0, i + 1);
    if (i % 6 === 1) sound.play("key");
    await pause(16);
  }
  if (mine !== turn) return;
  $("typed").textContent = s.cmd;
  const html = await body;
  if (mine !== turn) return;
  const out = $("out");
  out.innerHTML = html + `<p class="cmd cmd--idle"><span class="cmd__ps">${esc(s.prompt)}</span> <i class="caret"></i></p>`;
  [...out.querySelectorAll(".entry, .props > div, p, tr, pre, h2")].forEach((el, i) => el.style.setProperty("--i", i));
}

function backToPorts() { turn++; scene?.release(); scene?.toConsole(0.5); sound.play("beep"); showPorts(); }

/* --------------------------------------------------------------- the rack */
async function open(target) {
  if (state !== "closed") return;
  const mine = ++turn;
  setState("opening"); say("Opening the rack.");
  await scene.open((c) => sound.play(c));
  await boot(mine);
  if (mine !== turn) return;
  await scene.settle(); skipping = false;
  target ? connect(target) : showPorts();
}
function skip() { skipping = true; scene.skip(); if (state === "closed") open(); }
function stepBack() { turn++; if (current) { scene.release(); showPorts(); } setState("rack"); view.blur?.(); document.activeElement?.blur(); scene.toRack(); say("Looking at the whole rack."); }
function toConsole() { hideTag(); scene.toConsole(1.1); showPorts(); }

const hideTag = () => tag.classList.remove("is-on");
function onHover(id) {
  if (!id) return hideTag();
  tag.innerHTML = `<b>${byId[id].host}</b> ${esc(byId[id].about)}`; tag.classList.add("is-on");
}

/* ------------------------------------------------------------------- input */
const focusables = () => [...view.querySelectorAll(state === "ports" ? ".port" : ".out a, .out button")];
function move(d) {
  const f = focusables(); if (!f.length) return;
  const i = f.indexOf(document.activeElement);
  const n = f[i < 0 ? (d > 0 ? 0 : f.length - 1) : (i + d + f.length) % f.length];
  n.focus({ preventScroll: true }); n.scrollIntoView({ block: "nearest" });
}
/* returns true when the key did something */
function handle(key) {
  if (state === "closed") { open(); return true; }
  if (state === "opening") { skip(); return true; }
  if (state === "rack") {
    if (["Enter", "Escape", " "].includes(key)) { toConsole(); return true; }
    if (/^[0-9]$/.test(key)) { connect(SERVERS[(+key + 9) % 10].id); return true; }
    return false;
  }
  if (key === "ArrowDown") { move(1); return true; }
  if (key === "ArrowUp") { move(-1); return true; }
  if (state === "ports") {
    if (key === "Escape") { scene ? stepBack() : 0; return true; }
    if (/^[0-9]$/.test(key)) { connect(SERVERS[(+key + 9) % 10].id); return true; }
  } else {
    if (key === "Escape") { backToPorts(); return true; }
    if (key === "ArrowLeft" || key === "ArrowRight") {
      const i = byId[current].port - 1, n = SERVERS.length;
      connect(SERVERS[(i + (key === "ArrowRight" ? 1 : n - 1)) % n].id); return true;
    }
  }
  return false;
}
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  scene?.press(e.code); if (state !== "closed" && !e.repeat) sound.play("key");
  const onControl = document.activeElement?.closest?.("button, a");
  if (e.key === "Tab" || e.key === "Shift") return;
  if ((e.key === "Enter" || e.key === " ") && onControl) return;     // let buttons and links work normally
  if (e.repeat && !e.key.startsWith("Arrow")) return;
  if (handle(e.key)) e.preventDefault();
});
/* clicks on the 3D keyboard */
function onKey(code) {
  sound.play("key");
  const key = code.replace(/^Digit/, "").replace("Space", " ");
  if (key === "Enter" && document.activeElement?.closest?.("#view button, #view a")) return document.activeElement.click();
  if (key === "Enter" && state === "ports") return view.querySelectorAll(".port")[lastRow]?.click();
  handle(key);
}

view.addEventListener("click", (e) => {
  if (state === "rack") return toConsole();
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.id) connect(b.dataset.id);
  else if (b.dataset.go) backToPorts();
  else if ("email" in b.dataset) {
    const a = email(); b.outerHTML = `<a href="mailto:${a}" data-shown>${a}</a>`;
    view.querySelector("[data-shown]").focus({ preventScroll: true });
  }
});
view.addEventListener("focusin", (e) => { const r = e.target.closest(".port"); if (r) lastRow = [...view.querySelectorAll(".port")].indexOf(r); });
view.addEventListener("pointerover", (e) => { if (state === "ports" && e.pointerType === "mouse") e.target.closest(".port")?.focus({ preventScroll: true }); });
action.addEventListener("click", () => {
  action.blur();
  if (state === "closed" || state === "opening") skip(); else if (state === "rack") toConsole(); else stepBack();
});
$("stage").addEventListener("click", () => { if (state === "closed") open(); });
promptEl.addEventListener("click", () => { if (state === "closed") open(); else if (state === "rack") toConsole(); });
$("sound").addEventListener("click", (e) => {
  const on = sound.toggle(), b = e.currentTarget;
  b.setAttribute("aria-pressed", on); b.setAttribute("aria-label", on ? "Turn sound off" : "Turn sound on");
});
const wanted = () => { const id = location.hash.slice(1); return byId[id] ? id : null; };
addEventListener("hashchange", () => { const id = wanted(); if (id && id !== current && !["closed", "opening", "loading"].includes(state)) connect(id); });

/* ------------------------------------------------------------------- start */
(async () => {
  try {
    const font = Promise.all([document.fonts.load('600 20px "Barlow Condensed"'), document.fonts.load('400 16px "JetBrains Mono"')]);
    const [{ createScene }] = await Promise.all([import("./scene.js"), Promise.race([font, new Promise((r) => setTimeout(r, 2500))])]);
    scene = createScene($("stage"), lcd, {
      reduced, onHover, onKey,
      onServer: (id) => { if (["ports", "rack", "server"].includes(state)) connect(id); },
      onScreenTap: () => { if (state === "rack") toConsole(); }
    });
    scene.labelAt = (x, y) => { tag.style.transform = `translate(${Math.min(x + 14, innerWidth - tag.offsetWidth - 12)}px, ${y}px) translateY(-50%)`; };
    setState("closed");
    const id = wanted(); if (id) { skipping = true; scene.skip(); open(id); }
  } catch (err) {
    // no WebGL or no CDN: same console, without the room around it
    console.warn("3D scene unavailable, showing the console on its own.", err);
    scene = null; document.body.classList.add("flat"); lcd.hidden = false;
    wanted() ? connect(wanted()) : showPorts();
  }
})();

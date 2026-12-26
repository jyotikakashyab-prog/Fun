import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, addDoc, updateDoc, collection, getDocs, query, where, orderBy, limit,
  onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const auth = getAuth(getApp()), db = getFirestore(getApp());
const $ = id => document.getElementById(id);
const make = (tag, cls = "", text = "") =>
  Object.assign(document.createElement(tag), { className: cls, textContent: text });
const button = (text, fn, cls = "") => {
  const b = make("button", cls, text);
  b.type = "button";
  b.onclick = fn;
  return b;
};
const chat = $("chatWindow"), area = $("chatMessages"), input = $("dmText");
let room = null, messages = new Map(), stop = null, turn = 0;
let replying = null, editing = null, picked = null;

const bar = make("div", "reply-bar"), status = button("", null, "send-status");
const down = button("⬇", () => area.scrollTo({ top: area.scrollHeight, behavior: "smooth" }), "jump-down");
chat.querySelector(".chat-composer").before(down, bar, status);
bar.hidden = status.hidden = down.hidden = true;
area.addEventListener("scroll", () =>
  down.hidden = area.scrollHeight - area.scrollTop - area.clientHeight < 200);

function reset() { replying = editing = null; bar.hidden = true; }
function banner(text) {
  bar.replaceChildren(make("span", "", text),
    button("✕", () => { if (editing) input.value = ""; reset(); }));
  bar.hidden = false;
  input.focus();
}
const plain = text => !text.startsWith("[") && !text.startsWith("https://res.cloudinary.com");
const short = text => plain(text) ? text.slice(0, 60) : "✨ Attachment";

function replyTo(id) {
  const d = messages.get(id);
  if (!d) return;
  editing = null;
  const { senderName, text } = d.data();
  replying = { id, name: senderName || "Friend", text: short(text) };
  banner(`↩️ ${replying.name}: ${replying.text}`);
}

// ---------- SEND ----------
async function deliver(job) {
  status.hidden = false;
  status.textContent = "🕓 Sending…";
  status.onclick = null;
  try { await job(); status.hidden = true; }
  catch {
    status.textContent = "⚠️ Failed. Tap to retry";
    status.onclick = () => deliver(job);
  }
}
function send() {
  const text = input.value.trim(), me = auth.currentUser;
  if (!text) return;
  if (!room) return alert("Chat is still loading. Try again.");
  const target = room, edit = editing;
  const data = { uid: me.uid, senderName: me.displayName || "FUN User",
    senderPhoto: me.photoURL || "", text, createdAt: serverTimestamp() };
  if (replying) data.replyTo = replying;
  input.value = "";
  reset();
  deliver(() => edit ? updateDoc(edit, { text, edited: true })
    : addDoc(collection(target, "messages"), data));
}
document.addEventListener("click", e => {
  if (!e.target.closest("#sendDmBtn")) return;
  e.stopPropagation();
  send();
}, true);
document.addEventListener("keydown", e => {
  if (e.target !== input || e.key !== "Enter") return;
  e.stopPropagation();
  send();
}, true);

// ---------- HOLD MENU ----------
area.addEventListener("pointerdown", e =>
  picked = e.target.closest(".chat-message[data-id]")?.dataset.id);
const menu = document.querySelector(".react-bar");
new MutationObserver(() => {
  const d = messages.get(picked);
  if (!d || menu.querySelector(".plus")) return;
  const option = (icon, fn) => menu.append(button(icon, () => { menu.hidden = true; fn(); }, "plus"));
  const { uid, text } = d.data();
  option("↩️", () => replyTo(d.id));
  if (!plain(text)) return;
  option("📋", () => navigator.clipboard.writeText(text));
  if (uid === auth.currentUser.uid) option("✏️", () => {
    replying = null;
    editing = d.ref;
    input.value = text;
    banner("✏️ Editing message");
  });
}).observe(menu, { childList: true });

// ---------- SWIPE EITHER WAY TO REPLY ----------
let swipe = null, swiped = false;
area.addEventListener("touchstart", e => {
  const m = e.target.closest(".chat-message[data-id]");
  swiped = false;
  swipe = m && !e.target.closest("audio,video")
    ? { m, x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0 } : null;
}, { passive: true });
area.addEventListener("touchmove", e => {
  if (!swipe) return;
  const dx = e.touches[0].clientX - swipe.x, dy = e.touches[0].clientY - swipe.y;
  if (Math.abs(dy) > Math.abs(dx) && !swiped) return swipe = null;
  if (Math.abs(dx) < 10) return;
  swiped = true;
  area.dispatchEvent(new Event("pointercancel"));
  swipe.dx = Math.max(-90, Math.min(dx, 90));
  swipe.m.style.transform = `translateX(${swipe.dx}px)`;
}, { passive: true });
function endSwipe() {
  if (!swipe) return;
  const { m, dx } = swipe;
  swipe = null;
  m.style.transform = "";
  if (Math.abs(dx) < 60) return;
  navigator.vibrate?.(30);
  replyTo(m.dataset.id);
}
area.addEventListener("touchend", endSwipe);
area.addEventListener("touchcancel", endSwipe);
area.addEventListener("click", e => {
  if (!swiped) return;
  swiped = false;
  e.stopPropagation();
}, true);

// ---------- SHOW QUOTES, EDITS, SEARCH ----------
function paint() {
  area.querySelectorAll(".chat-message[data-id]").forEach(m => {
    const data = messages.get(m.dataset.id)?.data();
    if (!data) return;
    if (data.replyTo && !m.querySelector(".quote")) {
      const quote = make("div", "quote", `${data.replyTo.name}: ${data.replyTo.text}`);
      quote.onclick = e => {
        e.stopPropagation();
        const original = area.querySelector(`[data-id="${data.replyTo.id}"]`);
        original?.scrollIntoView({ block: "center", behavior: "smooth" });
        original?.animate([{ transform: "scale(1.12)" }, { transform: "scale(1)" }], 700);
      };
      m.querySelector(".chat-bubble").before(quote);
    }
    if (data.edited && !m.querySelector(".edited")) m.append(make("small", "edited", "edited"));
  });
  filter();
}
const search = make("input");
search.placeholder = "🔍 Search this chat";
chat.querySelector(".chat-tools").append(search);
function filter() {
  const term = search.value.trim().toLowerCase();
  area.querySelectorAll(".chat-message").forEach(m =>
    m.style.display = !term || m.querySelector(".chat-bubble").textContent.toLowerCase().includes(term)
      ? "" : "none");
}
search.oninput = filter;
new MutationObserver(paint).observe(area, { childList: true });

async function watch() {
  const now = ++turn;
  stop?.();
  stop = room = null;
  messages = new Map();
  search.value = "";
  reset();
  status.hidden = down.hidden = true;
  const other = chat.dataset.uid;
  if (chat.hidden || !other || !auth.currentUser) return;
  const chats = await getDocs(query(collection(db, "chats"),
    where("members", "array-contains", auth.currentUser.uid)));
  const found = chats.docs.find(d => d.data().members.includes(other));
  if (!found || now !== turn) return;
  room = found.ref;
  stop = onSnapshot(query(collection(room, "messages"), orderBy("createdAt", "desc"), limit(100)), s => {
    messages = new Map(s.docs.map(d => [d.id, d]));
    paint();
  });
}
new MutationObserver(() => watch().catch(console.error))
  .observe(chat, { attributes: true, attributeFilter: ["hidden", "data-uid"] });

// ---------- ILLUSTRATED SCENE THEMES ----------
const scene = (top, bottom, art) => `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 800' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='g' x2='0' y2='1'><stop stop-color='${top}'/><stop offset='1' stop-color='${bottom}'/></linearGradient></defs><rect width='400' height='800' fill='url(#g)'/>${art}</svg>`)}") center/cover`;
const circle = (x, y, r, fill) => `<circle cx='${x}' cy='${y}' r='${r}' fill='${fill}'/>`;
const hill = (y, fill) => `<path d='M0 ${y}Q100 ${y - 110} 210 ${y}T400 ${y - 30}V800H0Z' fill='${fill}'/>`;
const stars = Array.from({ length: 45 }, (_, i) =>
  circle((i * 97) % 400, (i * 61) % 520, 1 + i % 3 / 2, "#fff")).join("");
const city = Array.from({ length: 9 }, (_, i) => {
  const h = 140 + (i * 83) % 190, x = i * 45;
  return `<rect x='${x}' y='${800 - h}' width='42' height='${h}' fill='#130b2b'/>` +
    [1, 2, 3].map(r => `<rect x='${x + 10}' y='${800 - h + r * 28}' width='8' height='10' fill='#ffd966'/>`).join("");
}).join("");
const waves = [560, 620, 690].map((y, i) =>
  `<path d='M0 ${y}q50-30 100 0t100 0t100 0t100 0V800H0Z' fill='${["#2f7fb8", "#1d5f96", "#0f3f6e"][i]}'/>`).join("");
const balloon = (x, y, c) => circle(x, y, 38, c) +
  `<path d='M${x - 24} ${y + 29}L${x - 8} ${y + 62}h16l16-33' fill='${c}'/><rect x='${x - 9}' y='${y + 66}' width='18' height='14' fill='#6b3f23'/>`;

const scenes = {
  "🌙 Moon Valley": [scene("#0b1030", "#43306b", stars + circle(300, 150, 55, "#fff3c4") + hill(640, "#2a2056") + hill(720, "#171138")), "#7b6cff,#b36bff"],
  "🌊 Sunset Shore": [scene("#ff8fa3", "#ffd59e", circle(200, 520, 90, "#fff1a8") + waves), "#e4572e,#d6336c"],
  "✨ Neon City": [scene("#1b0b3a", "#a0316f", stars + circle(90, 170, 42, "#ff9de2") + city), "#ff2d95,#7b2dff"],
  "🪐 Outer Orbit": [scene("#04020f", "#1c1147", stars + circle(300, 200, 70, "#e8894a") + `<ellipse cx='300' cy='200' rx='125' ry='24' fill='none' stroke='#ffd9a0' stroke-width='7' transform='rotate(-18 300 200)'/>` + circle(80, 560, 40, "#5ec8e5")), "#5f3dc4,#1c7ed6"],
  "🌸 Blossom Hills": [scene("#cfe8ff", "#ffe3ee", circle(80, 130, 45, "#fff6b0") + hill(600, "#ffb3cb") + hill(680, "#f48fb1") + hill(750, "#e0719a")), "#c2255c,#ae3ec9"],
  "🎈 Balloon Sky": [scene("#8fd3ff", "#fff4d6", balloon(90, 160, "#ff6b6b") + balloon(300, 300, "#ffa94d") + balloon(150, 500, "#9775fa")), "#1c7ed6,#7048e8"],
  "🐠 Coral Sea": [scene("#0a6e9e", "#032844", circle(80, 200, 9, "#bff") + circle(105, 165, 5, "#bff") + `<path d='M260 300q40-30 75 0q-35 30-75 0l-22 18v-36Z' fill='#ffa62b'/><path d='M60 800q-10-90 30-140q10 60 40 30q0 70-20 110M280 800q10-120 50-150q-10 70 40 50l-20 100Z' fill='#ff6f91'/>`), "#ff6b6b,#f08c00"],
  "🍃 Aurora Peak": [scene("#021526", "#0d3b3e", stars + `<path d='M-20 260Q120 90 220 230T420 150' fill='none' stroke='#5cffc9' stroke-width='50' opacity='.35'/><path d='M0 800L130 500L220 640L310 460L400 620V800Z' fill='#0b1d2a'/>`), "#0ca678,#1098ad"]
};
addEventListener("load", () => {
  const picker = chat.querySelector(".chat-tools select");
  [...picker.options].filter(o => o.value.startsWith("✦ ")).forEach(o => o.remove());
  Object.entries(scenes).forEach(([name, [wall, mine]]) => {
    window.chatThemes[name] = [wall, `linear-gradient(135deg,${mine})`, "#fff", "#ffffffe8", "#271f3a"];
    picker.insertBefore(new Option(name, name), picker.options[1]);
  });
});

const style = make("style");
style.textContent = `
  .reply-bar{display:flex;justify-content:space-between;gap:8px;padding:8px 14px;border-radius:16px;background:var(--t,var(--card));color:var(--tt,var(--text));position:relative;z-index:1}
  .reply-bar[hidden],.send-status[hidden],.jump-down[hidden]{display:none}
  .reply-bar button{background:transparent;color:inherit}
  .send-status{align-self:flex-end;background:#0007;color:#fff;border-radius:14px;padding:3px 12px;font-size:12px;position:relative;z-index:1}
  .jump-down{align-self:center;width:38px;height:38px;flex-shrink:0;border-radius:50%;background:#000a;color:#fff;margin-top:-44px;position:relative;z-index:2}
  .quote{font-size:12px;padding:5px 10px;border-left:3px solid var(--accent);border-radius:10px;background:#0007;color:#fff;max-width:100%}
  .edited{font-size:10px;background:#0007;color:#fff!important;border-radius:8px;padding:0 6px}
  .chat-message{transition:transform .15s}
`;
document.head.append(style);
area.style.touchAction = "pan-y";
area.style.overflowX = "hidden";

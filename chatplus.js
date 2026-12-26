import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, addDoc, updateDoc, collection, getDocs, query, where, orderBy, limit,
  onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const auth = getAuth(getApp()), db = getFirestore(getApp());
const $ = id => document.getElementById(id);
const make = (tag, cls = "", text = "") =>
  Object.assign(document.createElement(tag), { className: cls, textContent: text });
const chat = $("chatWindow"), area = $("chatMessages"), input = $("dmText");
let room = null, messages = new Map(), stop = null, turn = 0;
let replying = null, editing = null, picked = null;

const bar = make("div", "reply-bar"), status = make("button", "send-status");
status.type = "button";
chat.querySelector(".chat-composer").before(bar, status);
bar.hidden = status.hidden = true;

function reset() {
  replying = editing = null;
  bar.hidden = true;
}
function banner(text) {
  const close = make("button", "", "✕");
  close.type = "button";
  close.onclick = () => { if (editing) input.value = ""; reset(); };
  bar.replaceChildren(make("span", "", text), close);
  bar.hidden = false;
  input.focus();
}
const plain = text => !text.startsWith("[") && !text.startsWith("https://res.cloudinary.com");
const short = text => plain(text) ? text.slice(0, 60) : "✨ Attachment";

async function send() {
  const text = input.value.trim(), me = auth.currentUser;
  if (!text) return;
  if (!room) return alert("Chat is still loading. Try again.");
  const target = room, edit = editing;
  const data = { uid: me.uid, senderName: me.displayName || "FUN User",
    senderPhoto: me.photoURL || "", text, createdAt: serverTimestamp() };
  if (replying) data.replyTo = replying;
  input.value = "";
  reset();
  await deliver(() => edit ? updateDoc(edit, { text, edited: true })
    : addDoc(collection(target, "messages"), data));
}

async function deliver(job) {
  status.hidden = false;
  status.textContent = "🕓 Sending…";
  status.onclick = null;
  try {
    await job();
    status.hidden = true;
  } catch {
    status.textContent = "⚠️ Failed. Tap to retry";
    status.onclick = () => deliver(job);
  }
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

// Reply and Edit appear when you hold a message
area.addEventListener("pointerdown", e => {
  picked = e.target.closest(".chat-message[data-id]")?.dataset.id;
});
const menu = document.querySelector(".react-bar");
new MutationObserver(() => {
  const d = messages.get(picked);
  if (!d || menu.querySelector(".plus")) return;
  const option = (icon, fn) => {
    const b = make("button", "plus", icon);
    b.type = "button";
    b.onclick = () => { menu.hidden = true; fn(); };
    menu.append(b);
  };
  const { uid, senderName, text } = d.data();
  option("↩️", () => {
    editing = null;
    replying = { id: d.id, name: senderName || "Friend", text: short(text) };
    banner(`↩️ ${replying.name}: ${replying.text}`);
  });
  if (uid === auth.currentUser.uid && plain(text)) option("✏️", () => {
    replying = null;
    editing = d.ref;
    input.value = text;
    banner("✏️ Editing message");
  });
}).observe(menu, { childList: true });

function paint() {
  area.querySelectorAll(".chat-message[data-id]").forEach(m => {
    const data = messages.get(m.dataset.id)?.data();
    if (!data) return;
    if (data.replyTo && !m.querySelector(".quote")) {
      const quote = make("div", "quote", `${data.replyTo.name}: ${data.replyTo.text}`);
      quote.onclick = e => {
        e.stopPropagation();
        area.querySelector(`[data-id="${data.replyTo.id}"]`)?.scrollIntoView({ block: "center" });
      };
      m.querySelector(".chat-bubble").before(quote);
    }
    if (data.edited && !m.querySelector(".edited")) m.append(make("small", "edited", "edited"));
  });
  filter();
}

// Search inside the chat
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
  status.hidden = true;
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

const style = make("style");
style.textContent = `
  .reply-bar{display:flex;justify-content:space-between;gap:8px;padding:8px 14px;border-radius:16px;background:var(--t,var(--card));color:var(--tt,var(--text));position:relative;z-index:1}
  .reply-bar[hidden],.send-status[hidden]{display:none}
  .reply-bar button{background:transparent;color:inherit}
  .send-status{align-self:flex-end;background:#0007;color:#fff;border-radius:14px;padding:3px 12px;font-size:12px;position:relative;z-index:1}
  .quote{font-size:12px;padding:5px 10px;border-left:3px solid var(--accent);border-radius:10px;background:#0006;color:#fff;max-width:100%}
  .edited{font-size:10px;background:#0007;color:#fff!important;border-radius:8px;padding:0 6px}
`;
document.head.append(style);
// ---------- SWIPE LEFT TO REPLY ----------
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
  if (dx > -10) return;
  swiped = true;
  area.dispatchEvent(new Event("pointercancel")); // stops the hold menu
  swipe.dx = Math.max(dx, -90);
  swipe.m.style.transform = `translateX(${swipe.dx}px)`;
}, { passive: true });

function endSwipe() {
  if (!swipe) return;
  const { m, dx } = swipe;
  swipe = null;
  m.style.transition = "transform .2s";
  m.style.transform = "";
  setTimeout(() => m.style.transition = "", 200);
  const d = messages.get(m.dataset.id);
  if (dx > -60 || !d) return;
  editing = null;
  const { senderName, text } = d.data();
  replying = { id: d.id, name: senderName || "Friend", text: short(text) };
  navigator.vibrate?.(30);
  banner(`↩️ ${replying.name}: ${replying.text}`);
}
area.addEventListener("touchend", endSwipe);
area.addEventListener("touchcancel", endSwipe);

// Don't let a swipe count as a tap
area.addEventListener("click", e => {
  if (!swiped) return;
  swiped = false;
  e.stopPropagation();
}, true);

area.style.touchAction = "pan-y";
area.style.overflowX = "hidden";

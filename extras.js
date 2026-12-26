import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, addDoc, onSnapshot, query, where, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const auth = getAuth(getApp()), db = getFirestore(getApp());
const $ = id => document.getElementById(id);
const chat = $("chatWindow"), area = $("chatMessages"), header = $("chatHeader");
const picker = document.querySelector(".chat-tools select");
const make = (tag, cls = "", text = "") =>
  Object.assign(document.createElement(tag), { className: cls, textContent: text });

// ---------- MORE THEMES ----------
[
  ["🫧", "Bubble Dream", "#c9f0ff,#f3d9ff", "#7c6cf2,#e56bc4", "#fff", "#ffffffd9", "#35285c"],
  ["🍒", "Cherry Cola", "#21060c,#5c0f23", "#ff3d68,#ff8a5c", "#fff", "#ffffff24", "#ffe9ee"],
  ["🐚", "Mermaid", "#0e4d5c,#5b3b8c", "#2ee6c5,#8f7bff", "#08202a", "#ffffff26", "#f0fffd"],
  ["🍁", "Autumn", "#3b1e0f,#8a4a1d", "#ffb347,#ff6b35", "#2b1000", "#fff3e6e6", "#4a2410"],
  ["🎀", "Coquette", "#fff0f5,#ffd6e7", "#f06595,#f783ac", "#fff", "#ffffffee", "#80264a"],
  ["⭐", "Starry Wish", "#0a0e27,#23305f", "#ffd43b,#ff922b", "#241500", "#ffffff1f", "#fff9e0"],
  ["🌼", "Daisy Field", "#e9f8c9,#fff3b0", "#5c940d,#94b800", "#fff", "#ffffffee", "#33420c"],
  ["👾", "Pixel World", "#10002b,#3c096c", "#c77dff,#5a189a", "#fff", "#ffffff1f", "#f3e8ff"]
].forEach(([emoji, name, wall, mine, mineText, their, theirText]) => {
  const label = `${emoji} ${name}`;
  window.chatThemes[label] = [window.chatTile(emoji, wall),
    `linear-gradient(135deg,${mine})`, mineText, their, theirText];
  picker.insertBefore(new Option(label, label), picker.querySelector('[value="photo"]'));
});

// ---------- FLOATING THEME ANIMATION ----------
const sky = make("div", "chat-sky");
chat.prepend(sky);
let current = "";
function float() {
  const emoji = window.chatThemes[picker.value] ? picker.value.split(" ")[0] : "";
  if (emoji === current) return;
  current = emoji;
  sky.replaceChildren(...Array.from({ length: emoji ? 12 : 0 }, (_, i) => {
    const s = make("span", "", emoji);
    s.style.cssText = `left:${(i * 37) % 95}%;font-size:${12 + (i % 4) * 5}px;` +
      `animation-duration:${9 + (i % 5) * 2}s;animation-delay:-${i * 1.7}s`;
    return s;
  }));
}
new MutationObserver(float).observe(area, { attributes: true, attributeFilter: ["style"] });

// ---------- STICKERS ----------
const stickers = {
  love: ["🥰", "love you", "beat"], miss: ["🥺", "miss you", "float"],
  lol: ["🤣", "LOL", "shake"], hi: ["👋", "hiii", "wave"],
  angry: ["😤", "hmph!", "shake"], sleepy: ["😴", "good night", "float"],
  party: ["🥳", "yayyy", "bounce"], hug: ["🤗", "big hug", "beat"],
  sorry: ["🥹", "sorry", ""], ok: ["😎", "okayy", ""],
  cat: ["🐱", "meow", "bounce"], star: ["🌟", "you're a star", "spin"]
};
const art = id => {
  const [emoji, text, motion] = stickers[id];
  const box = make("div", "sticker");
  box.append(make("span", motion, emoji), make("b", "", text));
  return box;
};

const rooms = new Map();
const panel = make("div", "sticker-panel");
panel.hidden = true;
const open = make("button", "icon-btn", "✨");
open.type = "button";
open.setAttribute("aria-label", "Stickers");
open.onclick = () => panel.hidden = !panel.hidden;
$("dmText").before(open);
chat.querySelector(".chat-composer").before(panel);

Object.keys(stickers).forEach(id => {
  const b = make("button");
  b.type = "button";
  b.append(art(id));
  b.onclick = async () => {
    const room = rooms.get(chat.dataset.uid), me = auth.currentUser;
    if (!room) return alert("Open the chat again and retry.");
    panel.hidden = true;
    try {
      await addDoc(collection(db, "chats", room.id, "messages"), {
        uid: me.uid, senderName: me.displayName || "FUN User",
        senderPhoto: me.photoURL || "", text: `[sticker:${id}]`,
        createdAt: serverTimestamp()
      });
    } catch (e) { alert(e.message); }
  };
  panel.append(b);
});

// ---------- NICKNAMES ONLY ----------
function names() {
  const nicks = rooms.get(chat.dataset.uid)?.data.nicks || {};
  const title = header.querySelector("strong");
  if (title) {
    title.dataset.name ||= title.textContent;
    const wanted = nicks[chat.dataset.uid] || title.dataset.name;
    if (title.textContent !== wanted) title.textContent = wanted;
  }
  area.querySelectorAll(".chat-message").forEach(m => {
    const uid = m.classList.contains("mine") ? auth.currentUser?.uid : chat.dataset.uid;
    let tag = m.querySelector(".nick");
    if (!nicks[uid]) return tag?.remove();
    if (!tag) { tag = make("small", "nick"); m.prepend(tag); }
    if (tag.textContent !== nicks[uid]) tag.textContent = nicks[uid];
  });
}

function decorate() {
  area.querySelectorAll(".chat-message").forEach(m => {
    const bubble = m.querySelector(".chat-bubble");
    const id = bubble.textContent.match(/^\[sticker:(\w+)\]$/)?.[1];
    if (stickers[id]) {
      m.classList.add("is-sticker");
      bubble.replaceChildren(art(id));
    }
  });
  names();
}
new MutationObserver(decorate).observe(area, { childList: true });
new MutationObserver(names).observe(header, { childList: true, subtree: true, characterData: true });

let stop = null;
onAuthStateChanged(auth, user => {
  stop?.();
  rooms.clear();
  if (!user) return;
  stop = onSnapshot(query(collection(db, "chats"), where("members", "array-contains", user.uid)), s => {
    rooms.clear();
    s.docs.forEach(d => {
      const other = d.data().members.find(m => m !== user.uid);
      if (!rooms.has(other)) rooms.set(other, { id: d.id, data: d.data() });
    });
    names();
  });
});

// ---------- BETTER CHAT BOX ----------
const style = make("style");
style.textContent = `
  .chat-sky{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0}
  .chat-sky span{position:absolute;top:-40px;opacity:.55;animation:fall linear infinite}
  @keyframes fall{to{transform:translate(30px,110vh) rotate(360deg)}}
  #chatWindow>#chatMessages,#chatWindow>.chat-composer,#chatWindow>.quick,
  #chatWindow>small,#chatWindow>.sticker-panel{position:relative;z-index:1}
  #chatWindow .chat-message{animation:msg .25s ease both;margin:0}
  @keyframes msg{from{opacity:0;transform:translateY(10px) scale(.95)}}
  #chatWindow .chat-bubble{padding:12px 17px;border-radius:24px;box-shadow:0 5px 16px #0003;line-height:1.45}
  #chatWindow .mine .chat-bubble{border-bottom-right-radius:6px}
  #chatWindow .theirs .chat-bubble{border-bottom-left-radius:6px}
  #chatWindow#chatWindow small.nick{color:#fff!important;background:#0008;border-radius:10px;padding:1px 9px;font-size:11px}
  #chatWindow .chat-composer{align-items:center;gap:5px;box-shadow:0 8px 24px #0004}
  #chatWindow#chatWindow .chat-composer .icon-btn{width:38px;height:38px;font-size:18px}
  #chatWindow#chatWindow .is-sticker .chat-bubble{background:transparent!important;border:0;box-shadow:none;backdrop-filter:none;padding:0}
  .sticker{display:flex;flex-direction:column;align-items:center;gap:2px}
  .sticker span{font-size:64px;line-height:1.2;filter:drop-shadow(0 0 3px #fff) drop-shadow(0 4px 6px #0006)}
  .sticker b{font-size:12px;background:#fff;color:#c2255c;border-radius:12px;padding:2px 10px;transform:rotate(-4deg)}
  .sticker-panel{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;max-height:220px;overflow-y:auto;padding:8px;border-radius:24px;background:var(--t);backdrop-filter:blur(16px)}
  .sticker-panel button{background:transparent;padding:2px}
  .sticker-panel .sticker span{font-size:38px}
  .sticker .beat{animation:beat .9s infinite}
  .sticker .float{animation:drift 2s ease-in-out infinite}
  .sticker .shake{animation:shake .5s infinite}
  .sticker .wave{animation:wave 1s infinite;transform-origin:70% 80%}
  .sticker .bounce{animation:drift .6s ease-in-out infinite}
  .sticker .spin{animation:spin 3s linear infinite}
  @keyframes beat{50%{transform:scale(1.2)}}
  @keyframes drift{50%{transform:translateY(-10px)}}
  @keyframes shake{25%{transform:rotate(-10deg)}75%{transform:rotate(10deg)}}
  @keyframes wave{50%{transform:rotate(25deg)}}
  @keyframes spin{to{transform:rotate(360deg)}}
`;
document.head.append(style);
float();

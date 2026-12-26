import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, addDoc, updateDoc, deleteField, collection, getDocs, query,
  where, orderBy, limit, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const auth = getAuth(getApp()), db = getFirestore(getApp());
const $ = id => document.getElementById(id);
const make = (tag, cls = "", text = "") =>
  Object.assign(document.createElement(tag), { className: cls, textContent: text });
const button = (text, fn, cls = "secondary-btn") => {
  const b = make("button", cls, text);
  b.type = "button";
  b.onclick = () => Promise.resolve(fn(b)).catch(e => alert(e.message));
  return b;
};
const myChats = async () => (await getDocs(query(collection(db, "chats"),
  where("members", "array-contains", auth.currentUser.uid)))).docs;

// ---------- SHARE REEL TO DM ----------
const modal = make("div", "modal"), box = make("div", "modal-content");
modal.hidden = true;
modal.style.zIndex = 300;
modal.append(box);
document.body.append(modal);

async function shareSheet(url) {
  box.replaceChildren(make("h3", "", "Send reel to"));
  modal.hidden = false;
  for (const chat of await myChats()) {
    const other = chat.data().members.find(m => m !== auth.currentUser.uid);
    const user = (await getDoc(doc(db, "users", other))).data();
    if (!user) continue;
    box.append(button(`➤ ${chat.data().nicks?.[other] || user.name}`, async b => {
      b.disabled = true;
      const me = auth.currentUser;
      await addDoc(collection(chat.ref, "messages"), {
        uid: me.uid, senderName: me.displayName || "FUN User", senderPhoto: me.photoURL || "",
        text: `[reel:${encodeURIComponent(url)}]`, createdAt: serverTimestamp()
      });
      b.textContent = "Sent ✓";
    }));
  }
  box.append(
    button("Other apps", () => navigator.share
      ? navigator.share({ url }).catch(() => {})
      : navigator.clipboard.writeText(url)),
    button("Close", () => modal.hidden = true, "primary-btn"));
}

document.addEventListener("click", e => {
  const share = e.target.closest('#instaReels button[aria-label="Share"]');
  if (!share) return;
  e.stopPropagation();
  const media = share.closest(".reel-slide").querySelector("video,iframe");
  shareSheet(media.src).catch(x => alert(x.message));
}, true);

// ---------- REACTIONS ----------
let messages = new Map(), stop = null, turn = 0, held = false, timer;
const bar = make("div", "react-bar");
bar.hidden = true;
document.body.append(bar);

function paint() {
  $("chatMessages").querySelectorAll(".chat-message[data-id]").forEach(m => {
    const list = Object.values(messages.get(m.dataset.id)?.data().reactions || {});
    let tag = m.querySelector(".reacted");
    if (!list.length) return tag?.remove();
    if (!tag) { tag = make("span", "reacted"); m.append(tag); }
    if (tag.textContent !== list.join("")) tag.textContent = list.join("");
  });
}

new MutationObserver(() => {
  $("chatMessages").querySelectorAll(".chat-bubble").forEach(bubble => {
    const code = bubble.textContent.match(/^\[reel:([^\]]+)\]$/)?.[1];
    if (!code) return;
    const url = decodeURIComponent(code);
    if (!url.startsWith("https://")) return;
    const isVideo = url.startsWith("https://res.cloudinary.com/");
    const media = make(isVideo ? "video" : "a", "", isVideo ? "" : "▶ Watch shared reel");
    if (isVideo) {
      media.src = url;
      media.controls = media.playsInline = true;
      media.style.cssText = "width:190px;max-width:100%;border-radius:16px";
    } else {
      media.href = url;
      media.target = "_blank";
      media.rel = "noopener";
    }
    media.onclick = e => e.stopPropagation();
    bubble.replaceChildren(make("small", "", "🎬 Reel"), make("br"), media);
  });
  paint();
}).observe($("chatMessages"), { childList: true });

async function watch() {
  const now = ++turn;
  stop?.();
  stop = null;
  bar.hidden = true;
  messages = new Map();
  const other = $("chatWindow").dataset.uid;
  if ($("chatWindow").hidden || !other || !auth.currentUser) return;
  const chat = (await myChats()).find(d => d.data().members.includes(other));
  if (!chat || now !== turn) return;
  stop = onSnapshot(query(collection(chat.ref, "messages"), orderBy("createdAt", "desc"), limit(100)), s => {
    messages = new Map(s.docs.map(d => [d.id, d]));
    paint();
  });
}
new MutationObserver(() => watch().catch(console.error))
  .observe($("chatWindow"), { attributes: true, attributeFilter: ["hidden", "data-uid"] });

function choose(id) {
  bar.replaceChildren(...["❤️", "😂", "😮", "😢", "🔥", "👍"].map(emoji => button(emoji, async () => {
    bar.hidden = true;
    const d = messages.get(id), me = auth.currentUser.uid;
    if (!d) return;
    const same = d.data().reactions?.[me] === emoji;
    await updateDoc(d.ref, { [`reactions.${me}`]: same ? deleteField() : emoji });
  }, "")));
  bar.hidden = false;
}

const area = $("chatMessages");
area.addEventListener("pointerdown", e => {
  const m = e.target.closest(".chat-message[data-id]");
  held = false;
  bar.hidden = true;
  if (m) timer = setTimeout(() => { held = true; choose(m.dataset.id); }, 450);
});
for (const type of ["pointerup", "pointercancel", "scroll"])
  area.addEventListener(type, () => clearTimeout(timer));
area.addEventListener("click", e => {
  if (held) { e.stopPropagation(); e.preventDefault(); held = false; }
}, true);
area.addEventListener("contextmenu", e => e.preventDefault());

const list = $("chatList");
new MutationObserver(() => list.querySelectorAll(".chat-inbox-details small").forEach(s => {
  if (s.textContent.includes("[reel:"))
    s.textContent = s.textContent.replace(/\[reel:.*\]/, "🎬 Shared a reel");
})).observe(list, { childList: true });

const style = make("style");
style.textContent = `
  .chat-message{user-select:none}
  .reacted{background:#fff;border-radius:20px;padding:1px 8px;margin-top:-10px;position:relative;box-shadow:0 2px 8px #0004}
  .react-bar{position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:400;display:flex;
    background:#fff;border-radius:40px;padding:6px 10px;box-shadow:0 8px 30px #0006}
  .react-bar button{background:transparent;font-size:28px;padding:4px 6px}
`;
document.head.append(style);

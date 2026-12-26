import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, setDoc, addDoc, collection, onSnapshot, query, where,
  serverTimestamp, arrayUnion, arrayRemove } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const KEY = "184868ea6dacd1afbc4d5ef441068b71";
const auth = getAuth(getApp()), db = getFirestore(getApp());
const $ = id => document.getElementById(id);
const make = (tag, cls = "", text = "") =>
  Object.assign(document.createElement(tag), { className: cls, textContent: text });
const button = (text, fn, cls = "secondary-btn") => {
  const b = make("button", cls, text);
  b.type = "button";
  b.onclick = e => { e.stopPropagation(); Promise.resolve(fn(b)).catch(x => alert(x.message)); };
  return b;
};
const rooms = new Map();
let stops = [], mine = [];

// ---------- NICKNAMES IN MESSAGE LIST ----------
function inbox() {
  $("chatList").querySelectorAll(".chat-inbox-item[data-chat]").forEach(item => {
    const room = rooms.get(item.dataset.chat);
    if (!room) return;
    const other = room.members.find(m => m !== auth.currentUser.uid);
    const name = item.querySelector("strong"), preview = item.querySelector(".chat-inbox-details small");
    name.dataset.real ||= name.textContent;
    const wanted = room.nicks?.[other] || name.dataset.real;
    if (name.textContent !== wanted) name.textContent = wanted;
    const text = preview.textContent;
    const clean = text
      .replace(/\[(sticker|pic):.*\]/, "✨ Sticker")
      .replace(/https:\/\/res\.cloudinary\.com\/\S+/, "🎬 Video");
    if (clean !== text) preview.textContent = clean;
  });
}
new MutationObserver(inbox).observe($("chatList"), { childList: true });

// ---------- MY STICKERS ----------
const art = (url, motion) => {
  const box = make("div", "sticker"), img = make("img", motion);
  img.src = url;
  img.style.cssText = "width:130px;max-width:100%";
  box.append(img);
  return box;
};

async function send(url, motion) {
  const other = $("chatWindow").dataset.uid, me = auth.currentUser;
  const found = [...rooms].find(([, r]) => r.members.includes(other));
  if (!found) throw new Error("Open the chat again and retry.");
  await addDoc(collection(db, "chats", found[0], "messages"), {
    uid: me.uid, senderName: me.displayName || "FUN User", senderPhoto: me.photoURL || "",
    text: `[pic:${motion}:${url}]`, createdAt: serverTimestamp()
  });
  panel.hidden = true;
}

const saveMine = value =>
  setDoc(doc(db, "users", auth.currentUser.uid), { stickers: value }, { merge: true });

const panel = document.querySelector(".sticker-panel");
const holder = make("div");
holder.style.cssText = "display:contents";

function drawMine() {
  holder.replaceChildren(button("➕ Create", () => { modal.hidden = false; }, "primary-btn"),
    ...mine.map(s => {
      const cell = make("div");
      cell.style.cssText = "position:relative;text-align:center";
      const use = button("", () => send(s.url, s.motion), "");
      const small = art(s.url, s.motion);
      small.firstChild.style.width = "64px";
      use.append(small);
      const del = button("✕", () => confirm("Delete this sticker?") && saveMine(arrayRemove(s)), "");
      del.style.cssText = "position:absolute;top:0;right:0;font-size:11px";
      cell.append(use, del);
      return cell;
    }));
}
panel.prepend(holder);

// ---------- STICKER CREATOR ----------
const modal = make("div", "modal"), box = make("div", "modal-content");
modal.hidden = true;
modal.style.zIndex = 270;
modal.append(box);
document.body.append(modal);

const file = make("input"), words = make("input");
file.type = "file";
file.accept = "image/*";
words.placeholder = "Text on sticker (optional)";
words.maxLength = 18;
const choose = list => {
  const s = make("select");
  list.forEach(([value, label]) => s.add(new Option(label, value)));
  return s;
};
const shape = choose([["round", "⭕ Circle"], ["soft", "⬜ Rounded"], ["heart", "💗 Heart"]]);
const motion = choose([["", "Still"], ["beat", "Beat"], ["float", "Float"], ["shake", "Shake"],
  ["wave", "Wave"], ["bounce", "Bounce"], ["spin", "Spin"]]);
const canvas = make("canvas");
canvas.width = canvas.height = 320;
canvas.style.cssText = "width:200px;display:block;margin:10px auto";
const ctx = canvas.getContext("2d");
let photo = null;

function outline() {
  ctx.beginPath();
  if (shape.value === "round") ctx.arc(160, 160, 148, 0, Math.PI * 2);
  else if (shape.value === "soft") ctx.roundRect(12, 12, 296, 296, 60);
  else {
    ctx.moveTo(160, 300);
    ctx.bezierCurveTo(-60, 160, 40, -20, 160, 80);
    ctx.bezierCurveTo(280, -20, 380, 160, 160, 300);
  }
}

function draw() {
  ctx.clearRect(0, 0, 320, 320);
  if (!photo) return;
  ctx.save();
  outline();
  ctx.clip();
  const scale = Math.max(320 / photo.width, 320 / photo.height);
  const w = photo.width * scale, h = photo.height * scale;
  ctx.drawImage(photo, (320 - w) / 2, (320 - h) / 2, w, h);
  ctx.restore();
  outline();
  ctx.lineWidth = 12;
  ctx.strokeStyle = "#fff";
  ctx.stroke();
  ctx.font = "bold 36px sans-serif";
  ctx.textAlign = "center";
  ctx.lineWidth = 9;
  ctx.strokeStyle = "#d6336c";
  ctx.fillStyle = "#fff";
  ctx.strokeText(words.value, 160, 280, 290);
  ctx.fillText(words.value, 160, 280, 290);
}

file.onchange = async () => {
  if (!file.files[0]) return;
  try { photo = await createImageBitmap(file.files[0]); draw(); }
  catch { alert("Couldn't open that photo."); }
};
words.oninput = shape.onchange = draw;

box.append(make("h3", "", "Create a sticker"), file, words, shape, motion, canvas,
  button("Save sticker", async b => {
    if (!photo) return alert("Choose a photo first.");
    b.disabled = true;
    try {
      const blob = await new Promise(done => canvas.toBlob(done, "image/png"));
      const form = new FormData();
      form.append("image", blob, "sticker.png");
      const result = await (await fetch(`https://api.imgbb.com/1/upload?key=${KEY}`,
        { method: "POST", body: form })).json();
      if (!result.success) throw new Error("Upload failed.");
      await saveMine(arrayUnion({ url: result.data.display_url, motion: motion.value }));
      modal.hidden = true;
    } finally { b.disabled = false; }
  }, "primary-btn"),
  button("Close", () => { modal.hidden = true; }));

// ---------- SHOW PHOTO STICKERS IN CHAT ----------
new MutationObserver(() => {
  $("chatMessages").querySelectorAll(".chat-message").forEach(m => {
    const bubble = m.querySelector(".chat-bubble");
    const found = bubble.textContent.match(/^\[pic:(\w*):(https:\/\/i\.ibb\.co\/[\w\/.-]+)\]$/);
    if (!found) return;
    m.classList.add("is-sticker");
    bubble.replaceChildren(art(found[2], found[1]));
  });
}).observe($("chatMessages"), { childList: true });

onAuthStateChanged(auth, user => {
  stops.forEach(s => s());
  stops = [];
  rooms.clear();
  mine = [];
  if (!user) return;
  stops = [
    onSnapshot(query(collection(db, "chats"), where("members", "array-contains", user.uid)), s => {
      rooms.clear();
      s.docs.forEach(d => rooms.set(d.id, d.data()));
      inbox();
    }),
    onSnapshot(doc(db, "users", user.uid), d => {
      mine = d.data()?.stickers || [];
      drawMine();
    })
  ];
});

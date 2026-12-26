import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, addDoc, deleteDoc, collection, getDocs,
  query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const auth = getAuth(getApp()), db = getFirestore(getApp());
const $ = id => document.getElementById(id);
const me = () => auth.currentUser.uid;
const make = (tag, cls = "", text = "") =>
  Object.assign(document.createElement(tag), { className: cls, textContent: text });
const button = (text, fn, cls = "secondary-btn") => {
  const b = make("button", cls, text);
  b.type = "button";
  b.onclick = e => { e.stopPropagation(); Promise.resolve(fn(b)).catch(x => alert(x.message)); };
  return b;
};
const userData = async uid => (await getDoc(doc(db, "users", uid))).data();

async function view(uid) {
  modal.hidden = true;
  if (uid === me()) return document.querySelector('[data-page="profilePage"]').click();
  const user = await userData(uid);
  if (user) window.openProfile({ ...user, uid });
}

// Like button for stories and notes
function likeButton(type, id) {
  const likes = () => getDocs(collection(db, type, id, "likes"));
  const show = async b => {
    const snap = await likes();
    const liked = snap.docs.some(d => d.id === me());
    b.textContent = `${liked ? "❤️" : "🤍"} ${snap.size || ""}`;
  };
  const b = button("🤍", async () => {
    const ref = doc(db, type, id, "likes", me());
    if ((await getDoc(ref)).exists()) await deleteDoc(ref);
    else await setDoc(ref, { uid: me(), createdAt: serverTimestamp() });
    await show(b);
  });
  show(b).catch(console.error);
  return b;
}

// Replies window (used by notes and comments)
const modal = make("div", "modal"), box = make("div", "modal-content");
modal.hidden = true;
modal.style.zIndex = 260;
modal.append(box);
modal.onclick = e => { if (e.target === modal) modal.hidden = true; };
document.body.append(modal);

async function thread(path, title) {
  const list = make("div"), input = make("input");
  input.placeholder = "Write a reply…";
  input.maxLength = 300;
  const load = async () => {
    const snap = await getDocs(collection(db, ...path));
    const rows = [];
    const sorted = snap.docs.sort((a, b) =>
      (a.data().createdAt?.seconds || 0) - (b.data().createdAt?.seconds || 0));
    for (const d of sorted) {
      const { uid, text } = d.data();
      const user = await userData(uid);
      if (!user) continue;
      const row = make("div", "user-item");
      const body = make("span");
      body.append(make("strong", "", user.name || "FUN User"), " " + text);
      body.onclick = () => view(uid);
      row.append(body);
      if (uid === me()) row.append(button("✕", async () => { await deleteDoc(d.ref); await load(); }));
      rows.push(row);
    }
    list.replaceChildren(...rows);
    if (!rows.length) list.textContent = "No replies yet.";
  };
  const send = button("Send", async () => {
    const text = input.value.trim();
    if (!text) return;
    send.disabled = true;
    try {
      await addDoc(collection(db, ...path), { uid: me(), text, createdAt: serverTimestamp() });
      input.value = "";
      await load();
    } finally { send.disabled = false; }
  }, "primary-btn");
  box.replaceChildren(make("h3", "", title), list, input, send,
    button("Close", () => modal.hidden = true));
  modal.hidden = false;
  await load();
}

// ---------- STORIES ----------
let lastStory = "";
new MutationObserver(async () => {
  const image = document.querySelector('.modal img[alt="Story"]');
  if (!image || image.dataset.done) return;
  image.dataset.done = 1;
  const viewer = image.closest(".modal");
  const found = await getDocs(query(collection(db, "stories"), where("mediaUrl", "==", image.src)));
  const story = found.docs[0];
  if (!story || !image.isConnected) return;
  lastStory = story.id;
  const { uid } = story.data();
  const name = viewer.querySelector("strong");
  name.style.cursor = "pointer";
  name.onclick = () => { viewer.querySelector(".close").click(); view(uid); };
  const row = make("div", "profile-actions");
  row.append(likeButton("stories", story.id));
  image.after(row);
  if (uid === me()) {
    const likes = await getDocs(collection(db, "stories", story.id, "likes"));
    const names = [];
    for (const d of likes.docs) names.push((await userData(d.id))?.name);
    if (names.length && lastStory === story.id)
      row.after(make("p", "", "Liked by " + names.filter(Boolean).join(", ")));
  }
}).observe(document.body, { childList: true, subtree: true });

// ---------- NOTES ----------
new MutationObserver(async () => {
  const cards = [...$("notesList").querySelectorAll(".note-card:not([data-done])")];
  if (!cards.length) return;
  cards.forEach(c => c.dataset.done = 1);
  const notes = (await getDocs(collection(db, "notes"))).docs;
  cards.forEach(card => {
    const author = card.querySelector(".note-author"), text = card.querySelector("p");
    const note = notes.find(n => n.data().text === text.textContent &&
      (n.data().name || "FUN User") === author.textContent);
    if (!note) return;
    author.style.cursor = "pointer";
    author.onclick = () => view(note.data().uid);
    const row = make("div");
    row.style.cssText = "display:flex;gap:6px;margin-top:8px";
    row.append(likeButton("notes", note.id),
      button("💬", () => thread(["notes", note.id, "replies"], "Note replies")));
    card.append(row);
  });
}).observe($("notesList"), { childList: true });

// ---------- COMMENT REPLIES ----------
new MutationObserver(() => {
  $("feed").querySelectorAll("p[data-path]:not([data-done])").forEach(p => {
    p.dataset.done = 1;
    const path = [...p.dataset.path.split("/"), "replies"];
    const reply = button("↩ Reply", () => thread(path, "Replies"), "text-btn");
    p.append(reply);
    getDocs(collection(db, ...path))
      .then(s => { if (s.size) reply.textContent = `↩ Replies (${s.size})`; })
      .catch(console.error);
  });
}).observe($("feed"), { childList: true, subtree: true });
// ---------- DOUBLE TAP A NOTE TO LIKE ----------
let tappedNote = null, tappedAt = 0;
$("notesList").addEventListener("click", e => {
  const card = e.target.closest(".note-card");
  if (!card || e.target.closest("button,.note-author")) return;
  const twice = card === tappedNote && Date.now() - tappedAt < 350;
  tappedNote = twice ? null : card;
  tappedAt = Date.now();
  if (!twice) return;

  const like = [...card.querySelectorAll("button")].find(b => /🤍|❤️/.test(b.textContent));
  if (!like) return;
  if (!like.textContent.includes("❤️")) like.click();

  const heart = make("div", "pop", "❤️");
  heart.style.left = e.clientX - 40 + "px";
  heart.style.top = e.clientY - 55 + "px";
  document.body.append(heart);
  setTimeout(() => heart.remove(), 800);
});

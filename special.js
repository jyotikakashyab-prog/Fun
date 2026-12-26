import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, collection, getDocs, query, where, writeBatch,
  serverTimestamp, Timestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const auth = getAuth(getApp()), db = getFirestore(getApp());
const $ = id => document.getElementById(id);
const me = () => auth.currentUser.uid;
const make = (tag, cls = "", text = "") =>
  Object.assign(document.createElement(tag), { className: cls, textContent: text });
const button = (text, fn, cls = "secondary-btn") => {
  const b = make("button", cls, text);
  b.type = "button";
  b.onclick = () => Promise.resolve(fn(b)).catch(e => alert(e.message));
  return b;
};
const nameOf = async uid => (await getDoc(doc(db, "users", uid))).data()?.name;

const modal = make("div", "modal"), box = make("div", "modal-content");
modal.hidden = true;
modal.append(box);
document.body.append(modal);
function show(title, ...items) {
  box.replaceChildren(make("h2", "", title), ...items,
    button("Close", () => modal.hidden = true));
  modal.hidden = false;
}

async function friends() {
  const snap = await getDocs(query(collection(db, "chats"), where("members", "array-contains", me())));
  const list = [];
  for (const chat of snap.docs) {
    const uid = chat.data().members.find(m => m !== me());
    const name = await nameOf(uid);
    if (name && !list.some(f => f.uid === uid)) list.push({ uid, name, chat: chat.id });
  }
  return list;
}

// ---------- FRIENDSHIP GARDEN ----------
const stages = [[30, "🌳"], [14, "🌸"], [7, "🌷"], [3, "🪴"], [1, "🌱"], [0, "🟤"]];
async function garden() {
  const rows = [];
  for (const f of await friends()) {
    const snap = await getDocs(collection(db, "chats", f.chat, "messages"));
    const days = new Map();
    snap.docs.forEach(d => {
      const { uid, createdAt } = d.data();
      if (!createdAt) return;
      const day = createdAt.toDate().toDateString();
      days.set(day, (days.get(day) || new Set()).add(uid));
    });
    const count = [...days.values()].filter(who => who.size > 1).length;
    const plant = stages.find(s => count >= s[0])[1];
    const row = make("div", "user-item");
    const icon = make("span", "", plant);
    icon.style.fontSize = "44px";
    row.append(icon, make("span", "", `${f.name} · ${count} shared day${count === 1 ? "" : "s"}`));
    rows.push(row);
  }
  show("🌱 Friendship Garden", make("p", "", "Grows on days you both send a message."),
    ...(rows.length ? rows : [make("p", "", "Start a chat to plant a seed.")]));
}

// ---------- TIME CAPSULES ----------
async function uploadPhoto(file) {
  const form = new FormData();
  form.append("image", file);
  const result = await (await fetch("https://api.imgbb.com/1/upload?key=184868ea6dacd1afbc4d5ef441068b71",
    { method: "POST", body: form })).json();
  if (!result.success) throw new Error("Photo upload failed.");
  return result.data.display_url;
}

async function capsules() {
  const list = await friends();
  const to = make("select"), when = make("input"), text = make("textarea"), photo = make("input");
  list.forEach(f => to.add(new Option(f.name, f.uid)));
  when.type = "datetime-local";
  text.placeholder = "Write something for the future…";
  text.maxLength = 1000;
  photo.type = "file";
  photo.accept = "image/*";

  const send = button("Seal capsule 💌", async () => {
    const openAt = new Date(when.value);
    if (!to.value) return alert("Chat with a friend first.");
    if (!(openAt > new Date())) return alert("Pick a future date.");
    if (!text.value.trim() && !photo.files[0]) return alert("Add a message or photo.");
    send.disabled = true;
    try {
      const url = photo.files[0] ? await uploadPhoto(photo.files[0]) : "";
      const ref = doc(collection(db, "capsules")), batch = writeBatch(db);
      batch.set(ref, { from: me(), fromName: auth.currentUser.displayName || "FUN User",
        to: to.value, openAt: Timestamp.fromDate(openAt), createdAt: serverTimestamp() });
      batch.set(doc(ref, "secret", "content"), { text: text.value.trim(), photo: url });
      await batch.commit();
      alert("Sealed!");
      await capsules();
    } finally { send.disabled = false; }
  }, "primary-btn");

  const get = field => getDocs(query(collection(db, "capsules"), where(field, "==", me())));
  const [received, sent] = await Promise.all([get("to"), get("from")]);
  const row = async (d, mine) => {
    const c = d.data(), date = c.openAt.toDate();
    const who = mine ? "To " + (await nameOf(c.to) || "friend") : "From " + c.fromName;
    const open = !mine && date <= new Date();
    const item = make("div", "user-item", `${open ? "💌" : "🔒"} ${who} · ${date.toLocaleString()}`);
    if (open) item.onclick = async () => {
      try {
        const content = (await getDoc(doc(d.ref, "secret", "content"))).data();
        const picture = make("img");
        if (content.photo) picture.src = content.photo;
        picture.style.maxWidth = "100%";
        show(who, make("p", "", content.text), ...(content.photo ? [picture] : []));
      } catch (e) { alert("Couldn't open it yet."); }
    };
    return item;
  };
  show("💌 Time Capsules", to, when, text, photo, send,
    make("h3", "", "For you"), ...await Promise.all(received.docs.map(d => row(d, false))),
    make("h3", "", "Sent by you"), ...await Promise.all(sent.docs.map(d => row(d, true))));
}

// ---------- JOURNAL (saved only on this phone) ----------
function journal() {
  const key = "funJournal:" + me();
  const entries = JSON.parse(localStorage.getItem(key) || "[]");
  const save = () => localStorage.setItem(key, JSON.stringify(entries));
  const mood = make("select"), text = make("textarea");
  ["😊 Happy", "😌 Calm", "🥰 Loved", "😔 Low", "😤 Angry", "😴 Tired"]
    .forEach(m => mood.add(new Option(m, m)));
  text.placeholder = "Dear diary…";
  text.style.minHeight = "140px";

  const rows = entries.map((e, i) => {
    const item = make("div", "appearance-card");
    const body = make("p", "", e.text);
    body.style.whiteSpace = "pre-wrap";
    item.append(make("strong", "", `${e.mood} · ${e.date}`), body, button("Delete", () => {
      if (!confirm("Delete this entry?")) return;
      entries.splice(i, 1);
      save();
      journal();
    }));
    return item;
  });

  show("📔 My Journal", mood, text,
    button("Save entry", () => {
      if (!text.value.trim()) return;
      entries.unshift({ mood: mood.value, text: text.value.trim(), date: new Date().toLocaleString() });
      save();
      journal();
    }, "primary-btn"),
    button("⬇ Back up journal", () => {
      const link = make("a");
      link.href = URL.createObjectURL(new Blob(
        [entries.map(e => `${e.date} ${e.mood}\n${e.text}`).join("\n\n")], { type: "text/plain" }));
      link.download = "my-journal.txt";
      link.click();
    }),
    ...rows);
}

const menu = make("div", "profile-actions");
menu.append(button("🌱 Garden", garden), button("💌 Capsules", capsules), button("📔 Journal", journal));
$("editProfileBtn").parentElement.after(menu);

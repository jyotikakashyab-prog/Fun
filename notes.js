import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, addDoc, deleteDoc, onSnapshot, serverTimestamp, Timestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const auth = getAuth(getApp()), db = getFirestore(getApp());
const $ = id => document.getElementById(id);
const make = (tag, cls = "", text = "") =>
  Object.assign(document.createElement(tag), { className: cls, textContent: text });

const moods = {
  "😊 Happy": "#ffd43b", "🥰 In love": "#ff6b9d", "😌 Peaceful": "#69db7c",
  "🤩 Excited": "#ff922b", "😔 Low": "#4dabf7", "🥺 Missing you": "#da77f2",
  "😤 Annoyed": "#ff6b6b", "😴 Sleepy": "#9775fa", "📚 Busy": "#868e96",
  "🤒 Unwell": "#38d9a9", "🫂 Need a hug": "#f783ac", "🎉 Celebrating": "#fcc419"
};
const colours = {
  "💜 Lavender": "#eee5ff,#d9c5ff,#49316d", "🌸 Sakura": "#ffe4ef,#ffc5dd,#783b57",
  "🍑 Peach": "#ffeadb,#ffd0b3,#77452e", "🌊 Ocean": "#d0f4ff,#a5d8ff,#1c4966",
  "🍃 Mint": "#dcf8ed,#b8ead6,#285c49", "🌅 Sunset": "#ffd8a8,#faa2c1,#5c2340",
  "🌌 Galaxy": "#2b1a55,#0f0c29,#ffffff", "🌙 Midnight": "#343044,#171522,#ffffff,
      "🍓 Berry": "#ffc9c9,#f783ac,#5c0f2e", "🍋 Lemon": "#fff9db,#ffe066,#5c4a00",
  "🫧 Bubble": "#e5dbff,#c5f6fa,#2b2a6b", "🍫 Cocoa": "#8a5a3b,#4a2c1d,#ffffff",
  "🌿 Forest": "#2b5d3a,#132a1a,#ffffff", "❤️ Ruby": "#c92a2a,#5c0a0a,#ffffff"
};

const menu = (label, list) => {
  const s = make("select");
  s.setAttribute("aria-label", label);
  list.forEach(([text, value]) => s.add(new Option(text, value)));
  return s;
};
const mood = menu("Mood", [["How are you feeling?", ""], ...Object.keys(moods).map(m => [m, m])]);
const colour = menu("Colour", Object.keys(colours).map(c => [c, c]));
const lasts = menu("Lasts", [["Lasts 24 hours", 24], ["Lasts 6 hours", 6],
  ["Lasts 12 hours", 12], ["Lasts 48 hours", 48]]);
const song = make("input");
song.placeholder = "🎵 Song on your mind (optional)";
song.maxLength = 40;

$("funNoteDecoration")?.remove();
$("noteText").after(mood, colour, song, lasts);
document.querySelector(".notes-section .section-heading span").textContent = "Share how you feel";

const ring = make("div");
ring.style.cssText = "display:flex;gap:10px;overflow-x:auto;padding:8px 0";
$("notesList").before(ring);
let notes = [], stop = null;

document.addEventListener("click", async e => {
  const button = e.target.closest("#publishNoteBtn");
  if (!button) return;
  e.stopPropagation();
  const text = $("noteText").value.trim() || mood.value;
  const message = $("noteMessage");
  if (!text) return message.textContent = "Write something or pick a mood.";
  button.disabled = true;
  try {
    await addDoc(collection(db, "notes"), {
      uid: auth.currentUser.uid, name: auth.currentUser.displayName || "FUN User",
      text, mood: mood.value, colour: colour.value, song: song.value.trim(),
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromMillis(Date.now() + lasts.value * 3600000)
    });
    $("noteText").value = song.value = mood.value = "";
    message.textContent = "Note shared!";
  } catch (error) { message.textContent = error.message; }
  button.disabled = false;
}, true);

function draw() {
  const list = $("notesList");
  const live = notes.filter(n => n.expiresAt?.toMillis() > Date.now())
    .sort((a, b) => (b.createdAt?.toMillis() || Date.now()) - (a.createdAt?.toMillis() || Date.now()));

  const latest = new Map();
  live.forEach(n => { if (n.mood && !latest.has(n.uid)) latest.set(n.uid, n); });
  ring.replaceChildren(...[...latest.values()].map(n => {
    const item = make("div");
    item.style.cssText = "text-align:center;min-width:62px;font-size:11px";
    const face = make("div", "", n.mood.split(" ")[0]);
    face.style.cssText = `width:52px;height:52px;margin:auto;border-radius:50%;display:grid;` +
      `place-items:center;font-size:28px;border:3px solid ${moods[n.mood] || "#aaa"}`;
    item.append(face, make("small", "", n.name));
    return item;
  }));

  list.replaceChildren(...live.map(n => {
    const [from, to, ink] = (colours[n.colour] || colours["💜 Lavender"]).split(",");
    const card = make("div", "note-card mood-note");
    card.style.cssText = `background:linear-gradient(135deg,${from},${to});color:${ink};` +
      `border:2px solid ${moods[n.mood] || "transparent"}`;
    const text = make("p", "", n.text);
    text.style.color = ink;
    card.append(make("span", "note-author", n.name || "FUN User"), text);
    if (n.mood && n.mood !== n.text) card.append(make("small", "", n.mood));
    if (n.song) card.append(make("small", "", "🎵 " + n.song));
    if (n.uid === auth.currentUser.uid) {
      const remove = make("button", "", "🗑");
      remove.type = "button";
      remove.style.cssText = "background:transparent;align-self:flex-end";
      remove.onclick = () => confirm("Delete this note?") &&
        deleteDoc(n.ref).catch(x => alert(x.message));
      card.append(remove);
    }
    return card;
  }));
  if (!live.length) list.textContent = "No Notes yet.";
}

new MutationObserver(() => {
  if ($("notesList").querySelector(".note-card:not(.mood-note)")) draw();
}).observe($("notesList"), { childList: true });
setInterval(draw, 5 * 60 * 1000);

onAuthStateChanged(auth, user => {
  stop?.();
  notes = [];
  if (!user) return;
  stop = onSnapshot(collection(db, "notes"), s => {
    notes = s.docs.map(d => ({ ...d.data(), ref: d.ref }));
    draw();
  });
});

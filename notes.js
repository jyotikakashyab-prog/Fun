import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, addDoc, deleteDoc, onSnapshot, serverTimestamp, Timestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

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

const moods = { "😊": "Happy", "🥰": "In love", "😌": "Peaceful", "🤩": "Excited", "😔": "Low",
  "🥺": "Missing you", "😤": "Annoyed", "😴": "Sleepy", "🤯": "Stressed", "🫂": "Need a hug",
  "🥳": "Celebrating", "🎶": "Vibing" };
const papers = [["#eee5ff", "#d9c5ff", "#3d2463"], ["#ffe4ef", "#ffc5dd", "#6e2c4a"],
  ["#fff3c4", "#ffd8a8", "#5c3a00"], ["#d0f4ff", "#a5d8ff", "#123c5a"], ["#dcf8ed", "#b2f2bb", "#1d4d33"],
  ["#ffc9c9", "#f783ac", "#4f0a25"], ["#3b2a7a", "#120f33", "#ffffff"], ["#8a5a3b", "#4a2c1d", "#ffffff"]];
let mood = "😊", paper = 0, hours = 24, notes = [], stop = null;

function card(n) {
  const [a, b, ink] = papers[n.paper] || papers[0];
  const c = make("div", "note-card mood-note");
  c.style.cssText = `--a:${a};--b:${b};--ink:${ink}`;
  c.append(make("i", "mood-badge", (n.mood || "💭").split(" ")[0]),
    make("span", "note-author", n.name || "FUN User"), make("p", "", n.text));
  return c;
}

// ---------- CREATE SHEET ----------
const sheet = make("div", "modal"), box = make("div", "modal-content");
sheet.hidden = true;
sheet.append(box);
document.body.append(sheet);
const preview = make("div", "note-preview"), text = make("textarea");
text.maxLength = 100;
text.placeholder = "Say it softly…";
const update = () => preview.replaceChildren(card({ mood, paper, text: text.value || moods[mood],
  name: auth.currentUser?.displayName || "You" }));
text.oninput = update;

function chips(values, label, pick, current) {
  const row = make("div", "chips");
  values.forEach((v, i) => {
    const chip = button(label(v), () => {
      row.querySelectorAll("button").forEach(x => x.classList.remove("on"));
      chip.classList.add("on");
      pick(v, i);
      update();
    }, v === current ? "on" : "");
    row.append(chip);
  });
  return row;
}
const paperRow = chips(papers, () => "", (_, i) => paper = i, papers[0]);
[...paperRow.children].forEach((chip, i) =>
  chip.style.background = `linear-gradient(135deg,${papers[i][0]},${papers[i][1]})`);
paperRow.classList.add("dots");
const emojiRow = chips("🌷 🦋 🌙 ☕ 🍓 🎧 💌 🔥 🌈 🐻 🤍 🌻".split(" "), e => e,
  e => { text.value = (text.value + e).slice(0, 100); });

const share = button("Pin my note 📌", async () => {
  share.disabled = true;
  try {
    await addDoc(collection(db, "notes"), {
      uid: auth.currentUser.uid, name: auth.currentUser.displayName || "FUN User",
      text: text.value.trim() || moods[mood], mood, paper,
      createdAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + hours * 3600000)
    });
    text.value = "";
    sheet.hidden = true;
  } catch (e) { alert(e.message); }
  share.disabled = false;
}, "primary-btn");

box.append(button("← Back", () => sheet.hidden = true, "secondary-btn"), preview,
  make("h4", "", "How are you feeling?"),
  chips(Object.keys(moods), m => m, m => mood = m, mood), text, emojiRow,
  make("h4", "", "Paper"), paperRow,
  make("h4", "", "Stays for"), chips([6, 12, 24, 48], h => h + "h", h => hours = h, 24), share);

const add = button("＋ Leave a note", () => { sheet.hidden = false; update(); }, "primary-btn");
add.id = "noteAdd";
$("notesList").before(add);
document.querySelector(".notes-section .section-heading span").textContent = "A little wall of feelings";

// ---------- NOTE WALL ----------
function draw() {
  const list = $("notesList"), now = Date.now();
  const live = notes.filter(n => n.expiresAt?.toMillis() > now)
    .sort((a, b) => (b.createdAt?.toMillis() || now) - (a.createdAt?.toMillis() || now));
  list.replaceChildren(...live.map(n => {
    const c = card(n), left = n.expiresAt.toMillis() - now;
    const total = n.expiresAt.toMillis() - (n.createdAt?.toMillis() || now);
    c.style.opacity = 0.65 + 0.35 * Math.min(1, left / total);
    c.append(make("small", "", `⏳ ${left > 3600000 ? Math.ceil(left / 3600000) + "h" : Math.ceil(left / 60000) + "m"} left`));
    if (n.uid === auth.currentUser.uid) c.append(button("🗑", () =>
      confirm("Delete this note?") && deleteDoc(n.ref).catch(e => alert(e.message)), "note-bin"));
    return c;
  }));
  if (!live.length) list.textContent = "The wall is empty. Pin the first note.";
}
new MutationObserver(() => {
  if ($("notesList").querySelector(".note-card:not(.mood-note)")) draw();
}).observe($("notesList"), { childList: true });
setInterval(draw, 60000);

onAuthStateChanged(auth, user => {
  stop?.();
  notes = [];
  if (!user) return;
  stop = onSnapshot(collection(db, "notes"), s => {
    notes = s.docs.map(d => ({ ...d.data(), ref: d.ref }));
    draw();
  });
});

const style = make("style");
style.textContent = `
  .note-composer,.notes-section>button:not(#noteAdd){display:none!important}
  .modal:has(>.modal-content>.note-preview){background:#0d0818f2}
  .note-preview{display:flex;justify-content:center;padding:14px 0}
  #notesList#notesList{display:grid;grid-template-columns:1fr 1fr;gap:22px 14px;padding:18px 4px;overflow:visible}
  .mood-note.mood-note.mood-note{position:relative;display:flex;flex-direction:column;gap:5px;width:auto;max-width:none;min-width:0;
    padding:40px 14px 12px;border:0;border-radius:6px 6px 26px 6px;transform:rotate(-2deg);
    background:linear-gradient(160deg,var(--a),var(--b))!important;color:var(--ink);box-shadow:0 10px 22px #0005}
  .note-preview .mood-note{width:190px!important}
  .mood-note:nth-child(even){transform:rotate(2deg)}
  .mood-note::before{content:"";position:absolute;top:-10px;left:32%;width:36%;height:20px;background:#ffffff80;transform:rotate(-4deg)}
  .mood-note .mood-badge{position:absolute;top:-6px;right:-6px;font-size:30px;font-style:normal;filter:drop-shadow(0 3px 4px #0005)}
  .mood-note .note-author,.mood-note p,.mood-note small{color:var(--ink)!important}
  .mood-note p{margin:0;font-size:16px!important;overflow-wrap:anywhere}
  .note-bin{background:transparent;align-self:flex-end;padding:0}
  .chips{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0}
  .chips button{min-width:44px;height:44px;border-radius:22px;background:#8883;font-size:21px;padding:0 10px;color:inherit}
  .chips button.on{outline:3px solid var(--accent);transform:scale(1.08)}
  .chips.dots button{width:40px;min-width:40px;height:40px}
`;
document.head.append(style);

import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const auth = getAuth(getApp());
const make = (tag, cls = "", text = "") =>
  Object.assign(document.createElement(tag), { className: cls, textContent: text });
const button = (text, fn, cls = "secondary-btn") => {
  const b = make("button", cls, text);
  b.type = "button";
  b.onclick = fn;
  return b;
};
const menu = list => {
  const s = make("select");
  list.forEach(v => s.add(new Option(v, v)));
  return s;
};

const moods = { "😊 Happy": "#ffd43b", "😌 Calm": "#8ce99a", "🥰 Loved": "#faa2c1",
  "😔 Low": "#74c0fc", "😤 Angry": "#ff8787", "😴 Tired": "#b197fc" };
const papers = {
  "📜 Vintage": "#f3e3bd", "🌸 Blossom": "#ffe3ec", "🌿 Mint": "#e3fbe3",
  "☁️ Sky": "#e0f0ff", "💜 Lavender": "#eee5ff", "🤍 Plain": "#fffdf8"
};
const prompts = [
  "What made you smile today?", "Who were you grateful for?", "What would you tell yesterday's you?",
  "Describe today as a weather report.", "What small thing do you want to remember?",
  "What are you looking forward to?", "What felt heavy today, and what felt light?",
  "If today were a song, what would it sound like?", "What did you learn about yourself?",
  "Write a note to someone you miss."
];
const paperStyle = name =>
  `background:repeating-linear-gradient(${papers[name] || "#fffdf8"} 0 31px,#0000001f 31px 32px);` +
  "color:#3b2f3f;line-height:32px";

const modal = make("div", "modal"), box = make("div", "modal-content");
modal.hidden = true;
modal.append(box);
document.body.append(modal);

let key, entries;
const save = () => {
  try { localStorage.setItem(key, JSON.stringify(entries)); return true; }
  catch { alert("Journal storage is full. Back it up and delete some photos."); return false; }
};

function page(e) {
  const card = make("div");
  card.style.cssText = paperStyle(e.paper) + ";border-radius:18px;padding:16px;margin:12px 0;box-shadow:0 6px 18px #0003";
  const head = make("div", "", `${e.sticker || ""} ${e.title || ""}`);
  head.style.cssText = "font-weight:800;font-size:20px";
  const text = make("div", "", e.text);
  text.style.whiteSpace = "pre-wrap";
  card.append(make("small", "", `${e.mood} · ${e.date}`), head, text);
  if (e.photo) {
    const img = make("img");
    img.src = e.photo;
    img.style.cssText = "width:80%;display:block;margin:10px auto;border:8px solid #fff;border-bottom-width:28px;transform:rotate(-2deg)";
    card.append(img);
  }
  card.append(button("Delete", () => {
    if (!confirm("Delete this page?")) return;
    entries.splice(entries.indexOf(e), 1);
    save();
    home();
  }, "text-btn"));
  return card;
}

function calendar() {
  const now = new Date(), grid = make("div");
  grid.style.cssText = "display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center;margin:8px 0";
  const year = now.getFullYear(), month = now.getMonth();
  for (let i = 0; i < new Date(year, month, 1).getDay(); i++) grid.append(make("span"));
  for (let day = 1; day <= new Date(year, month + 1, 0).getDate(); day++) {
    const found = entries.find(e => e.at &&
      new Date(e.at).toDateString() === new Date(year, month, day).toDateString());
    const cell = make("span", "", found ? found.mood.split(" ")[0] : String(day));
    cell.style.cssText = `padding:7px 0;border-radius:12px;background:${found ? moods[found.mood] || "#ddd" : "#8882"}`;
    grid.append(cell);
  }
  return grid;
}

function home() {
  const search = make("input"), list = make("div");
  search.placeholder = "🔍 Search your pages…";
  const draw = () => list.replaceChildren(...entries
    .filter(e => `${e.title} ${e.text} ${e.mood} ${e.date}`.toLowerCase().includes(search.value.toLowerCase()))
    .map(page));
  search.oninput = draw;
  draw();
  box.replaceChildren(
    make("h2", "", "📔 My Journal"),
    make("p", "", `${entries.length} page${entries.length === 1 ? "" : "s"} of your story`),
    calendar(),
    button("✍️ Write a new page", write, "primary-btn"),
    button("🎲 Surprise memory", () => {
      if (!entries.length) return alert("Write your first page.");
      box.replaceChildren(page(entries[Math.floor(Math.random() * entries.length)]),
        button("← Back", home));
    }),
    button("⬇ Back up", () => {
      const link = make("a");
      link.href = URL.createObjectURL(new Blob([JSON.stringify(entries)], { type: "application/json" }));
      link.download = "my-journal.json";
      link.click();
    }),
    search, list,
    button("Close", () => modal.hidden = true));
}

function write() {
  const title = make("input"), text = make("textarea"), photo = make("input");
  const mood = menu(Object.keys(moods)), paper = menu(Object.keys(papers));
  const sticker = menu(["🌷", "⭐", "🦋", "🍓", "🌙", "☕", "🎀", "🌈", "🐱", "💌"]);
  title.placeholder = "Title of this page";
  let question = Math.floor(Date.now() / 86400000) % prompts.length;
  const prompt = make("p", "", "💭 " + prompts[question]);
  const restyle = () => text.style.cssText = paperStyle(paper.value).replace(/;/g, "!important;") +
    "!important;min-height:256px;padding:0 14px";
  paper.onchange = restyle;
  restyle();
  text.placeholder = "Dear diary…";
  photo.type = "file";
  photo.accept = "image/*";

  box.replaceChildren(
    make("h2", "", "New page"), prompt,
    button("🔄 Another question", () =>
      prompt.textContent = "💭 " + prompts[++question % prompts.length], "text-btn"),
    title, mood, sticker, paper, text, photo,
    button("Save page", async () => {
      if (!text.value.trim() && !photo.files[0]) return alert("Write something first.");
      let picture = "";
      try {
        if (photo.files[0]) {
          const image = await createImageBitmap(photo.files[0]);
          const scale = Math.min(1, 600 / Math.max(image.width, image.height));
          const canvas = make("canvas");
          canvas.width = image.width * scale;
          canvas.height = image.height * scale;
          canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
          picture = canvas.toDataURL("image/jpeg", 0.7);
        }
      } catch { return alert("Couldn't open that photo."); }
      entries.unshift({ title: title.value.trim(), text: text.value.trim(), mood: mood.value,
        sticker: sticker.value, paper: paper.value, photo: picture,
        date: new Date().toLocaleString(), at: Date.now() });
      if (save()) home();
      else entries.shift();
    }, "primary-btn"),
    button("Cancel", home));
}

// Replace the old journal button
document.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (b?.textContent !== "📔 Journal") return;
  e.stopPropagation();
  key = "funJournal:" + auth.currentUser.uid;
  entries = JSON.parse(localStorage.getItem(key) || "[]");
  home();
  modal.hidden = false;
}, true);
// ---------- ADVANCED JOURNAL ----------
import { reauthenticateWithCredential, EmailAuthProvider }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const basePage = page, baseHome = home, baseWrite = write;
let unlocked = false;
new MutationObserver(() => { if (modal.hidden) unlocked = false; })
  .observe(modal, { attributes: true, attributeFilter: ["hidden"] });
const pinKey = () => key + ":pin";
const draftKey = () => key + ":draft";

page = function (e) {
  const card = basePage(e);
  card.append(
    button(e.fav ? "⭐ Favourite" : "☆ Favourite", () => { e.fav = !e.fav; save(); home(); }, "text-btn"),
    button("✏️ Edit", () => {
      const title = make("input"), text = make("textarea"), mood = menu(Object.keys(moods));
      title.value = e.title || "";
      text.value = e.text;
      text.style.minHeight = "220px";
      mood.value = e.mood;
      box.replaceChildren(make("h2", "", "Edit page"), title, mood, text,
        button("Save changes", () => {
          Object.assign(e, { title: title.value.trim(), text: text.value.trim(), mood: mood.value });
          if (save()) home();
        }, "primary-btn"),
        button("Cancel", home));
    }, "text-btn"));
  return card;
};

function lockScreen() {
  const pin = make("input");
  pin.type = "password";
  pin.inputMode = "numeric";
  pin.placeholder = "Enter PIN";
  box.replaceChildren(make("h2", "", "🔒 Journal locked"), pin,
    button("Open", () => {
      if (pin.value !== localStorage.getItem(pinKey())) return alert("Wrong PIN.");
      unlocked = true;
      home();
    }, "primary-btn"),
    button("Forgot PIN", async () => {
      const password = prompt("Enter your FUN account password to remove the PIN:");
      if (!password) return;
      try {
        await reauthenticateWithCredential(auth.currentUser,
          EmailAuthProvider.credential(auth.currentUser.email, password));
        localStorage.removeItem(pinKey());
        home();
      } catch { alert("Wrong password."); }
    }, "text-btn"),
    button("Close", () => modal.hidden = true));
}

home = function () {
  if (localStorage.getItem(pinKey()) && !unlocked) return lockScreen();
  const draft = JSON.parse(localStorage.getItem(draftKey()) || "null");
  if (draft && entries[0]?.text === draft.text.trim()) localStorage.removeItem(draftKey());
  baseHome();
  const search = box.querySelector('input[placeholder^="🔍"]');
  const find = value => { search.value = value; search.dispatchEvent(new Event("input")); };
  const panel = make("div", "appearance-card");

  const words = entries.reduce((n, e) => n + e.text.split(/\s+/).filter(Boolean).length, 0);
  panel.append(make("h3", "", "📊 Insights"), make("p", "", `${words} words written`));
  for (const [mood, color] of Object.entries(moods)) {
    const count = entries.filter(e => e.mood === mood).length;
    if (!count) continue;
    const bar = make("div", "", `${mood} · ${count}`);
    bar.style.cssText = `background:${color};color:#222;border-radius:12px;padding:3px 10px;margin:4px 0;` +
      `width:${Math.max(35, count / entries.length * 100)}%`;
    bar.onclick = () => find(mood);
    panel.append(bar);
  }
  const tags = [...new Set(entries.flatMap(e => e.text.match(/#[\p{L}\p{N}_]+/gu) || []))];
  tags.slice(0, 12).forEach(tag => panel.append(button(tag, () => find(tag), "text-btn")));

  const today = new Date();
  const memories = entries.filter(e => {
    if (!e.at) return false;
    const d = new Date(e.at);
    return d.getDate() === today.getDate() && d.getFullYear() < today.getFullYear()
      && d.getMonth() === today.getMonth();
  });

  const restore = make("input");
  restore.type = "file";
  restore.accept = ".json,application/json";
  restore.hidden = true;
  restore.onchange = async () => {
    try {
      const list = JSON.parse(await restore.files[0].text());
      const known = new Set(entries.map(e => e.date + e.text));
      const added = list.filter(e => typeof e.text === "string" && typeof e.mood === "string"
        && !known.has(e.date + e.text));
      entries.push(...added);
      if (save()) { alert(`Restored ${added.length} page(s).`); home(); }
    } catch { alert("That isn't a journal backup file."); }
  };

  panel.append(
    button("⭐ Favourites only", () => {
      find("");
      search.nextSibling.replaceChildren(...entries.filter(e => e.fav).map(page));
    }),
    button("🔒 Set or remove PIN", () => {
      const pin = prompt("New PIN (leave empty to remove):");
      if (pin === null) return;
      if (pin) localStorage.setItem(pinKey(), pin);
      else localStorage.removeItem(pinKey());
      unlocked = true;
    }),
    button("⬆ Restore backup", () => restore.click()), restore);
  search.before(...(memories.length ? [make("h3", "", "🕰 On this day"), ...memories.map(page)] : []), panel);
};

write = function () {
  baseWrite();
  const text = box.querySelector("textarea");
  const title = box.querySelector('input[placeholder="Title of this page"]');
  const draft = JSON.parse(localStorage.getItem(draftKey()) || "null");
  if (draft) { text.value = draft.text; title.value = draft.title; }
  const keep = () => localStorage.setItem(draftKey(),
    JSON.stringify({ text: text.value, title: title.value }));
  text.addEventListener("input", keep);
  title.addEventListener("input", keep);

  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (Speech) text.after(button("🎙 Speak to write", () => {
    const listener = new Speech();
    listener.lang = navigator.language;
    listener.onresult = e => {
      text.value += (text.value ? " " : "") + e.results[0][0].transcript;
      keep();
    };
    listener.onerror = () => alert("Couldn't hear you. Allow the microphone and try again.");
    listener.start();
  }));
};
// ---------- BACK ARROW ON EVERY JOURNAL SCREEN ----------
function addBack() {
  if (box.querySelector(".journal-back")) return;
  const back = button("← Back", () => {
    const title = box.querySelector("h2")?.textContent || "";
    if (title.includes("My Journal") || title.includes("locked")) modal.hidden = true;
    else home();
  }, "secondary-btn journal-back");
  back.style.cssText = "position:sticky;top:0;z-index:5;margin-bottom:8px";
  box.prepend(back);
}
new MutationObserver(addBack).observe(box, { childList: true });

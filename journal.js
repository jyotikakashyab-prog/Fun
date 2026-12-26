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

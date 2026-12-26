import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, query, where, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const auth = getAuth(getApp()), db = getFirestore(getApp());
const $ = id => document.getElementById(id);
const make = (tag, cls = "", text = "") =>
  Object.assign(document.createElement(tag), { className: cls, textContent: text });
const button = (text, fn, cls = "secondary-btn") => {
  const b = make("button", cls, text);
  b.type = "button";
  b.onclick = fn;
  return b;
};

// ---------- NOTES: + BUTTON ----------
const composer = document.querySelector(".note-composer");
document.querySelector('input[placeholder^="🎵"]')?.remove();
const modal = make("div", "modal"), box = make("div", "modal-content");
modal.hidden = true;
box.append(button("← Back", () => modal.hidden = true), composer);
modal.append(box);
document.body.append(modal);
$("notesList").before(button("＋ Add note", () => modal.hidden = false, "primary-btn"));
new MutationObserver(() => {
  if ($("noteMessage").textContent !== "Note shared!") return;
  modal.hidden = true;
  $("noteMessage").textContent = "";
}).observe($("noteMessage"), { childList: true });

const emojis = make("div");
emojis.style.cssText = "display:flex;gap:4px;overflow-x:auto";
"🥹 🫶 ✨ 🌷 🦋 🌙 ☕ 🍓 🎧 💌 🔥 🌈 🐻 🍜 📖 💤 🥀 🤍 🌻 🫠".split(" ").forEach(e => {
  const b = button(e, () => $("noteText").value = ($("noteText").value + e).slice(0, 100), "");
  b.style.cssText = "background:transparent;font-size:26px";
  emojis.append(b);
});
$("noteText").after(emojis);
const moodMenu = composer.querySelector('select[aria-label="Mood"]');
["😂 Can't stop laughing", "🥱 Bored", "😎 Confident", "🤔 Overthinking", "🙏 Grateful",
  "🥳 Weekend mode", "😭 Crying", "🤯 Stressed", "🍕 Hungry", "🎶 Vibing"]
  .forEach(m => moodMenu?.add(new Option(m, m)));

// ---------- PATTERNED CHAT THEMES ----------
const dots = (c, a, b) => `radial-gradient(${c} 18%,transparent 20%) 0 0/28px 28px,linear-gradient(160deg,${a},${b})`;
const stripes = (a, b) => `repeating-linear-gradient(45deg,${a} 0 22px,${b} 22px 44px)`;
const check = (c, a) => `repeating-linear-gradient(0deg,${c} 0 20px,transparent 20px 40px),repeating-linear-gradient(90deg,${c} 0 20px,transparent 20px 40px),linear-gradient(${a},${a})`;
const grid = (c, a) => `linear-gradient(${c} 1px,transparent 1px) 0 0/32px 32px,linear-gradient(90deg,${c} 1px,transparent 1px) 0 0/32px 32px,linear-gradient(${a},${a})`;
const mesh = (a, b, c, d) => `radial-gradient(at 0 0,${a},transparent 60%),radial-gradient(at 100% 30%,${b},transparent 60%),radial-gradient(at 20% 100%,${c},transparent 60%),linear-gradient(${d},${d})`;
[
  ["Pink Gingham", check("#ff8fab55", "#fff0f3"), "#e64980,#f783ac"],
  ["Blue Gingham", check("#74c0fc55", "#f1f8ff"), "#1c7ed6,#4dabf7"],
  ["Polka Cream", dots("#e599a0", "#fff9ec", "#ffeedd"), "#c2255c,#e8590c"],
  ["Polka Night", dots("#ffffff33", "#1a1035", "#3b1d5a"), "#7048e8,#be4bdb"],
  ["Candy Stripes", stripes("#ffe3ec", "#fff5f8"), "#d6336c,#ae3ec9"],
  ["Mint Stripes", stripes("#d3f9d8", "#ebfbee"), "#2b8a3e,#0ca678"],
  ["Midnight Grid", grid("#8a7dff44", "#0b0a1f"), "#5f3dc4,#1c7ed6"],
  ["Notebook", grid("#74a9d844", "#fffdf5"), "#343a40,#495057"],
  ["Holographic", mesh("#a0e9ff", "#ffc6ff", "#caffbf", "#f8f0ff"), "#7950f2,#e64980"],
  ["Sunset Mesh", mesh("#ff9a76", "#ff6fa3", "#8a5cf6", "#ffd6a5"), "#862e9c,#c2255c"],
  ["Nebula Mesh", mesh("#5b2a86", "#0b7285", "#a61e4d", "#0d0b1e"), "#7048e8,#1098ad"],
  ["Peach Cloud", mesh("#ffc9c9", "#ffe8cc", "#eebefa", "#fff9f5"), "#e8590c,#e64980"]
].forEach(([name, wall, mine]) => {
  const label = `✦ ${name}`;
  window.chatThemes[label] = [wall, `linear-gradient(135deg,${mine})`, "#fff", "#ffffffee", "#2b2438"];
  const picker = document.querySelector(".chat-tools select");
  picker.insertBefore(new Option(label, label), picker.querySelector('[value="photo"]'));
});

// ---------- MORE APP THEMES AND FONTS ----------
const g = c => `linear-gradient(160deg,${c})`;
const themes = [
  ["Cloud Milk", "#f7f9ff", "#ffffff", "#2f3552", "#5b6ee1", "#fff"],
  ["Terracotta", "#fbeee6", "#fffaf6", "#4a2a1d", "#b4532a", "#fff"],
  ["Olive Linen", "#f2f0e4", "#fdfcf6", "#383a25", "#6b7030", "#fff"],
  ["Berry Ink", "#160a1e", "#2a1536", "#fbeaff", "#ff6fd8", "#22062b"],
  ["Teal Velvet", "#04191c", "#0d3036", "#e3fffd", "#4fe0d0", "#042023"],
  ["Rose Gold", g("#fde2e4,#f5cac3,#e8c2a0"), "#ffffffaa", "#4d2b33", "#a54360", "#fff"],
  ["Iris Sky", g("#dbe4ff,#eebefa,#ffdeeb"), "#ffffffaa", "#302455", "#6741d9", "#fff"],
  ["Deep Space", g("#020111,#191654,#43155c"), "#ffffff1c", "#f4f1ff", "#ffd166", "#201000"],
  ["Mango Tango", g("#ffec99,#ffa94d,#ff8787"), "#ffffffb3", "#4a1d0f", "#c92a2a", "#fff"],
  ["Jade Mist", g("#c3fae8,#d0ebff"), "#ffffffb3", "#0b3b3c", "#087f5b", "#fff"]
];
const fonts = ["Gochi Hand", "Delius", "Itim", "Sriracha", "Marck Script", "Kaushan Script",
  "Yellowtail", "Architects Daughter", "Bubblegum Sans", "Chewy", "Special Elite",
  "Mali", "Gaegu", "Handlee", "Bad Script"];
const link = make("link");
link.rel = "stylesheet";
link.href = "https://fonts.googleapis.com/css2?" +
  fonts.map(f => "family=" + encodeURIComponent(f)).join("&") + "&display=swap";
document.head.append(link);
window.funThemes.push(...themes);

const controls = $("funAppearanceControls");
const section = (title, items) => {
  const d = make("details"), wrap = make("div", "swatches");
  wrap.append(...items);
  d.append(make("summary", "", title), wrap);
  controls.append(d);
};
section("🎨 New themes", themes.map(t => {
  const b = button(t[0], () => localStorage.setItem("funExtraLook", t[0]), "");
  b.dataset.theme = t[0];
  b.style.cssText = `background:${t[1]};color:${t[3]};border-bottom:7px solid ${t[4]}`;
  return b;
}));
const setFont = f => {
  document.documentElement.style.setProperty("--look-font", `"${f}"`);
  localStorage.setItem("funExtraFont", f);
};
section("🖋 New fonts", fonts.map(f => {
  const b = button(f, e => { e.stopPropagation(); setFont(f); }, "");
  b.style.cssText = `font-family:'${f}'!important`;
  return b;
}));
const savedLook = localStorage.getItem("funExtraLook");
if (savedLook) controls.querySelector(`[data-theme="${savedLook}"]`)?.click();
const savedFont = localStorage.getItem("funExtraFont");
if (savedFont) setFont(savedFont);
controls.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (b?.dataset.theme && !themes.some(t => t[0] === b.dataset.theme)) localStorage.removeItem("funExtraLook");
  if (b?.dataset.font) localStorage.removeItem("funExtraFont");
});

// ---------- DESIGNER STICKERS ----------
const stickers = {
  p1: ["polaroid", "🌷", "for you"], p2: ["polaroid", "🌙", "goodnight"], p3: ["polaroid", "🐻", "bear hug"],
  n1: ["neon", "💗", "MISS U"], n2: ["neon", "⚡", "OMG"], n3: ["neon", "🎧", "VIBING"],
  s1: ["stamp", "✈️", "wish you were here"], s2: ["stamp", "🍓", "sweet one"], s3: ["stamp", "💌", "sealed with love"],
  c1: ["cloud", "🥺", "don't be sad"], c2: ["cloud", "☕", "chai?"], c3: ["cloud", "🫶", "proud of you"],
  h1: ["holo", "🦋", "main character"], h2: ["holo", "👑", "iconic"], h3: ["holo", "✨", "you glow"],
  t1: ["ticket", "🎬", "movie date"], t2: ["ticket", "🍕", "food date"], t3: ["ticket", "🌅", "sunset walk"]
};
const art = id => {
  const [kind, emoji, words] = stickers[id];
  const d = make("div", "aes " + kind);
  d.append(make("span", "", emoji), make("b", "", words));
  return d;
};
const panel = document.querySelector(".sticker-panel");
Object.keys(stickers).forEach(id => {
  const b = button("", async () => {
    try {
      const me = auth.currentUser, other = $("chatWindow").dataset.uid;
      const chats = await getDocs(query(collection(db, "chats"), where("members", "array-contains", me.uid)));
      const chat = chats.docs.find(d => d.data().members.includes(other));
      await addDoc(collection(chat.ref, "messages"), {
        uid: me.uid, senderName: me.displayName || "FUN User", senderPhoto: me.photoURL || "",
        text: `[aes:${id}]`, createdAt: serverTimestamp()
      });
      panel.hidden = true;
    } catch (e) { alert("Couldn't send: " + e.message); }
  }, "");
  b.append(art(id));
  panel.append(b);
});
new MutationObserver(() => $("chatMessages").querySelectorAll(".chat-message").forEach(m => {
  const bubble = m.querySelector(".chat-bubble");
  const id = bubble.textContent.match(/^\[aes:(\w+)\]$/)?.[1];
  if (!stickers[id]) return;
  m.classList.add("is-sticker");
  bubble.replaceChildren(art(id));
})).observe($("chatMessages"), { childList: true });
new MutationObserver(() => $("chatList").querySelectorAll(".chat-inbox-details small").forEach(s => {
  if (s.textContent.includes("[aes:")) s.textContent = s.textContent.replace(/\[aes:\w+\]/, "✨ Sticker");
})).observe($("chatList"), { childList: true });

const style = make("style");
style.textContent = `
  #notesList .note-card button:not(:first-child){padding:2px 8px;font-size:14px;width:auto}
  .aes{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;width:130px;min-height:120px;padding:10px;line-height:1.3}
  .aes span{font-size:54px}.aes b{font-size:13px;text-align:center}
  .polaroid{background:#fff;color:#333;border-radius:4px;transform:rotate(-4deg);box-shadow:0 6px 14px #0005}
  .neon{background:#12081f;color:#ff7ad9;border:3px solid #ff7ad9;border-radius:24px;box-shadow:0 0 16px #ff4fd0;text-shadow:0 0 8px #ff4fd0}
  .stamp{background:#fff3dc;color:#8a3b12;border:6px dotted #d98e54;border-radius:8px}
  .cloud{background:#e7f5ff;color:#1c4b73;border-radius:50% 50% 45% 45%;box-shadow:0 6px 14px #74c0fc88}
  .holo{background:linear-gradient(135deg,#a0e9ff,#ffc6ff,#fdffb6,#caffbf);color:#3b2064;border:3px solid #fff;border-radius:50%;width:130px;height:130px}
  .ticket{background:#ffd43b;color:#4a2c00;border-radius:14px;border-left:8px dashed #fff;border-right:8px dashed #fff}
  .sticker-panel .aes{zoom:.55}
`;
document.head.append(style);

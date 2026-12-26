const $ = id => document.getElementById(id);
const chat = $("chatWindow"), area = $("chatMessages"), input = $("dmText");
const bar = chat.querySelector(".chat-topbar");
const tools = chat.querySelector(".chat-tools");
const picker = tools.querySelector("select");

// More themes: [emoji, name, wallpaper, my bubble, my text, their bubble, their text]
[
  ["🌷", "Tulip Night", "#07130f,#2a1430", "#ff6fa5,#b4498f", "#fff", "#ffffff24", "#fff"],
  ["🌊", "Deep Ocean", "#031c30,#0b5a6e", "#22d3c5,#2b7fff", "#fff", "#ffffff22", "#eaffff"],
  ["🪐", "Galaxy", "#08061a,#31135e", "#8b5cf6,#ec4899", "#fff", "#ffffff1f", "#f4efff"],
  ["🌅", "Golden Sunset", "#ffcf8a,#ff8fa3", "#e4572e,#a8327a", "#fff", "#fff8f0ee", "#542a1c"],
  ["🧸", "Teddy Cocoa", "#f3e0cc,#d9b99b", "#8a5a3b,#b07d56", "#fff", "#fffaf4", "#4a2e1d"],
  ["💗", "Love Letter", "#ffd1dc,#fff0f3", "#d6336c,#ff6b81", "#fff", "#ffffffee", "#6d1f3a"],
  ["🍋", "Lemon Soda", "#fff7b0,#d4f7c5", "#2f9e44,#94a800", "#fff", "#ffffffee", "#2e3d12"],
  ["❄️", "Snowfall", "#dbefff,#f7fbff", "#3b82c4,#6c7fd8", "#fff", "#ffffffee", "#1f3552"],
  ["🔥", "Ember", "#140707,#4d160c", "#ff5f1f,#ffb000", "#2a0d00", "#ffffff1f", "#fff1e6"],
  ["🎮", "Retro Arcade", "#0b0f2b,#12343b", "#39ff88,#00d4ff", "#04121a", "#ffffff1f", "#e6fffa"]
].forEach(([emoji, name, wall, mine, mineText, their, theirText]) => {
  const label = `${emoji} ${name}`;
  if (window.chatThemes[label]) return;
  window.chatThemes[label] = [window.chatTile(emoji, wall),
    `linear-gradient(135deg,${mine})`, mineText, their, theirText];
  picker.insertBefore(new Option(label, label), picker.querySelector('[value="photo"]'));
});

// Three dots menu
const dots = document.createElement("button");
dots.type = "button";
dots.className = "icon-btn chat-dots";
dots.textContent = "⋮";
bar.append(dots);
chat.append(tools);
dots.onclick = () => tools.classList.toggle("open");
document.addEventListener("click", e => {
  if (e.target === dots || e.target === picker) return;
  if (!tools.contains(e.target) || e.target.closest("button")) tools.classList.remove("open");
});
picker.addEventListener("change", () => tools.classList.remove("open"));

// Call icons
const svg = path => `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
bar.querySelectorAll(".icon-btn:not(.chat-dots)").forEach(b => {
  const video = b.textContent.includes("📹");
  b.classList.add("call-btn");
  b.setAttribute("aria-label", video ? "Video call" : "Audio call");
  b.innerHTML = svg(video
    ? '<rect x="2" y="6" width="14" height="12" rx="4"/><path d="M16 10.5 22 7v10l-6-3.5"/>'
    : '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>');
});

const style = document.createElement("style");
style.textContent = `
  #chatWindow{position:fixed;inset:0;z-index:150;display:flex;flex-direction:column;
    min-height:0;padding:8px 10px calc(8px + env(safe-area-inset-bottom));background:var(--bg);
    --m:linear-gradient(var(--accent),var(--accent));--mt:var(--on);--t:var(--card);--tt:var(--text)}
  #chatWindow.styled{--m:var(--mine);--mt:var(--mineText);--t:var(--their);--tt:var(--theirText)}
  #chatWindow.photo{--t:#000000a6;--tt:#fff}
  #chatWindow .chat-topbar{gap:8px;padding:6px 8px;border:0;border-radius:26px;
    background:var(--t);color:var(--tt);backdrop-filter:blur(14px)}
  #chatWindow #chatHeader{flex:1;min-width:0;padding:0}
  #chatWindow#chatWindow strong,#chatWindow #backToInbox{color:var(--tt)!important}
  #chatWindow#chatWindow .icon-btn{display:grid;place-items:center;flex-shrink:0;width:42px;height:42px;
    padding:0;border:0!important;border-radius:50%;background:var(--m)!important;
    color:var(--mt)!important;box-shadow:0 4px 14px #0005}
  #chatWindow#chatWindow .chat-dots{background:transparent!important;color:var(--tt)!important;box-shadow:none;width:30px}
  #chatWindow .chat-tools{display:none;position:absolute;top:66px;right:10px;width:240px;z-index:5;
    flex-direction:column;padding:10px;border-radius:20px;background:var(--t);
    backdrop-filter:blur(20px);box-shadow:0 10px 30px #0006}
  #chatWindow .chat-tools.open{display:flex}
  #chatWindow#chatWindow .chat-tools select,#chatWindow#chatWindow .chat-tools button{
    flex:none;width:100%;margin:0;background:transparent!important;color:var(--tt)!important;text-align:left}
  #chatWindow #chatMessages{flex:1;min-height:0;max-height:none;margin:6px 0;border:0;
    background:transparent!important}
  #chatWindow#chatWindow .chat-message-time{color:#fff;background:#0007;border-radius:8px;
    padding:1px 7px;opacity:1}
  #chatWindow#chatWindow small:not(.chat-message-time){color:var(--tt);opacity:1}
  #chatWindow .quick{justify-content:space-around;padding:2px 0}
  #chatWindow .chat-composer{padding:6px;border-radius:32px;background:var(--t);backdrop-filter:blur(14px)}
  #chatWindow#chatWindow #dmText{margin:0;border:2px solid transparent!important;border-radius:26px!important;
    color:var(--tt)!important;
    background:linear-gradient(var(--t),var(--t)) padding-box,var(--m) border-box!important}
  #chatWindow#chatWindow #dmText::placeholder{color:var(--tt);opacity:.7}
  #chatWindow#chatWindow #sendDmBtn{background:var(--m)!important;color:var(--mt)!important;
    border-radius:26px;box-shadow:0 4px 14px #0005}
`;
document.head.append(style);

// Put the theme on the whole chat screen
function sync() {
  chat.style.background = area.style.background;
  const value = picker.value;
  chat.classList.toggle("photo", value === "photo");
  const emoji = window.chatThemes[value] ? value.split(" ")[0] : "💬";
  input.placeholder = `${emoji} Write a message…`;
}
new MutationObserver(sync).observe(area, { attributes: true, attributeFilter: ["style"] });
new MutationObserver(() => setTimeout(sync)).observe(chat, { attributes: true, attributeFilter: ["data-uid", "hidden", "class"] });

// Keep the message box above the keyboard
const viewport = document.querySelector('meta[name="viewport"]');
viewport.content += ", interactive-widget=resizes-content";

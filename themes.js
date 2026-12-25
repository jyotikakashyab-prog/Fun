// name, background, box, text, accent, text on accent
const themes = [
  ["Sakura", "#fff0f5", "#ffffff", "#4a2b3a", "#c93672", "#fff"],
  ["Lavender", "#f4efff", "#ffffff", "#392d55", "#7450c7", "#fff"],
  ["Peach", "#fff1e8", "#fffaf6", "#543426", "#b9522c", "#fff"],
  ["Mint", "#eafaf3", "#ffffff", "#1f473a", "#17785a", "#fff"],
  ["Baby Blue", "#ebf5ff", "#ffffff", "#23405f", "#2b6cb0", "#fff"],
  ["Butter", "#fff8dc", "#fffdf4", "#4d4020", "#8a6500", "#fff"],
  ["Midnight Plum", "#1b1226", "#2b1e3b", "#f6edff", "#d7a6ff", "#1b1226"],
  ["Galaxy", "#0c1230", "#1a2350", "#eaf0ff", "#8fb4ff", "#0c1230"],
  ["Forest", "#102019", "#1c3328", "#e9f7ee", "#9be0b3", "#102019"],
  ["Cherry Wine", "#2a0d17", "#431827", "#ffeaf0", "#ff9bb5", "#2a0d17"],
  ["Mocha", "#241a15", "#382a22", "#f8ece2", "#e0b08a", "#241a15"],
  ["Pure Black", "#000000", "#161616", "#ffffff", "#ff7eb6", "#000"],
  ["Sunset", "linear-gradient(160deg,#ffd6c2,#ffc2dd,#dcc8ff)", "#ffffffb3", "#432641", "#a8327a", "#fff"],
  ["Aurora", "linear-gradient(160deg,#0f2030,#1d4a4a,#35245c)", "#ffffff1f", "#f0fffb", "#8ff0cf", "#0f2030"],
  ["Cotton Candy", "linear-gradient(160deg,#ffd9ec,#d6ecff)", "#ffffffb3", "#3d3158", "#8a46a8", "#fff"],
  ["Ocean", "linear-gradient(160deg,#07243d,#0d5368)", "#ffffff1f", "#effbff", "#7fe3f5", "#07243d"],
  ["Matcha", "#eef3df", "#fbfdf4", "#34401f", "#586f22", "#fff"],
  ["Grape Night", "linear-gradient(160deg,#160d2b,#47175a)", "#ffffff1c", "#fbf0ff", "#ff9de2", "#160d2b"]
];

const fonts = ["DM Sans", "Poppins", "Nunito", "Outfit", "Quicksand",
  "Comfortaa", "Fredoka", "Baloo 2", "Playfair Display",
  "Cormorant Garamond", "Lora", "Caveat", "Dancing Script",
  "Pacifico", "Indie Flower"];

const link = document.createElement("link");
link.rel = "stylesheet";
link.href = "https://fonts.googleapis.com/css2?" +
  fonts.map(f => "family=" + f.replaceAll(" ", "+")).join("&") + "&display=swap";
document.head.append(link);

const style = document.createElement("style");
style.textContent = `
body{background:var(--bg) fixed!important;color:var(--text)!important}
body *{font-family:var(--look-font),sans-serif!important}
main,.page,.auth-screen,.feed{background:transparent!important}
.topbar,.bottom-nav{background:var(--bg)!important}
.stories-area,.notes-section,.note-composer,.post-card,.appearance-card,
.auth-card,.modal-content,.user-item,.reel-upload,.snap-studio{
  background:var(--card)!important;border:1px solid #8883!important;
  border-radius:22px!important;box-shadow:0 8px 24px #0000001a}
h1,h2,h3,h4,p,strong,label,.brand,.post-content,.post-author{color:var(--text)!important}
small,.section-heading span{color:var(--text)!important;opacity:.7}
input,textarea,select{background:var(--card)!important;color:var(--text)!important;
  border:1px solid #8885!important;border-radius:14px!important}
.primary-btn{background:var(--accent)!important;color:var(--on)!important}
.secondary-btn,.icon-btn{background:var(--card)!important;color:var(--text)!important;
  border:1px solid #8885!important}
.story-item{background:transparent!important;border:0!important;color:var(--text)!important}
.text-btn,.nav-btn.active,.brand span{color:var(--accent)!important}
.nav-btn{color:var(--text)!important}
.swatches{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.swatches button{padding:12px 4px;border-radius:14px;border:2px solid #8885;cursor:pointer}
.swatches button.picked{outline:3px solid var(--accent)}
`;
document.head.append(style);

const root = document.documentElement.style;

function setTheme(name) {
  const t = themes.find(x => x[0] === name) || themes[0];
  ["--bg", "--card", "--text", "--accent", "--on"]
    .forEach((key, i) => root.setProperty(key, t[i + 1]));
  localStorage.setItem("funLook", t[0]);
  mark("theme", t[0]);
}

function setFont(name) {
  const font = fonts.includes(name) ? name : "DM Sans";
  root.setProperty("--look-font", `"${font}"`);
  localStorage.setItem("funLookFont", font);
  mark("font", font);
}

function mark(type, value) {
  document.querySelectorAll(`[data-${type}]`).forEach(b =>
    b.classList.toggle("picked", b.dataset[type] === value));
}

document.querySelector("#profilePage .appearance-card")?.remove();
const card = document.querySelector("#settingsPage .appearance-card");

if (card) {
  card.innerHTML = `
    <h3>Color themes</h3>
    <div class="swatches">${themes.map(t => `
      <button type="button" data-theme="${t[0]}"
        style="background:${t[1]};color:${t[3]}">${t[0]}</button>`).join("")}
    </div>
    <h3>Font styles</h3>
    <div class="swatches">${fonts.map(f => `
      <button type="button" data-font="${f}" class="secondary-btn">${f}</button>`).join("")}
    </div>`;

  card.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (b?.dataset.theme) setTheme(b.dataset.theme);
    if (b?.dataset.font) setFont(b.dataset.font);
  });

  // show each font name in its own font
  const preview = document.createElement("style");
  preview.textContent = fonts.map(f =>
    `body [data-font="${f}"]{font-family:"${f}"!important}`).join("");
  document.head.append(preview);
}

setTheme(localStorage.getItem("funLook") || "Lavender");
setFont(localStorage.getItem("funLookFont"));
// Make style.css follow the chosen theme
const fix = document.createElement("style");
fix.textContent = `
:root{
  --surface:var(--card)!important;
  --surface2:var(--card)!important;
  --muted:var(--text)!important;
  --border:#8884!important;
  --pink:var(--accent)!important;
  --purple:var(--accent)!important;
  --app-bg:var(--bg)!important;
  --app-card:var(--card)!important;
  --app-text:var(--text)!important;
  --app-muted:var(--text)!important;
  --app-primary:var(--accent)!important;
  --app-border:#8884!important;
}
.avatar,.filter-chip.active{color:var(--on)!important}
.chat-message{background:transparent!important}
.chat-bubble{background:var(--card)!important;color:var(--text)!important;
  border:1px solid #8884}
.chat-message.mine .chat-bubble{background:var(--accent)!important;
  color:var(--on)!important}
.toast{background:var(--accent)!important;color:var(--on)!important}
`;
document.head.append(fix);

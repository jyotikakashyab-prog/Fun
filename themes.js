// FUN — themes and fonts
// name, background, card, text, accent, text on accent
const g = colors => `linear-gradient(160deg,${colors})`;

const groups = {
  "☀️ Light": [
    ["Sakura", "#fff0f5", "#ffffff", "#4a2b3a", "#c93672", "#fff"],
    ["Lavender", "#f4efff", "#ffffff", "#392d55", "#7450c7", "#fff"],
    ["Peach", "#fff1e8", "#fffaf6", "#543426", "#b9522c", "#fff"],
    ["Mint", "#eafaf3", "#ffffff", "#1f473a", "#17785a", "#fff"],
    ["Baby Blue", "#ebf5ff", "#ffffff", "#23405f", "#2b6cb0", "#fff"],
    ["Butter", "#fff8dc", "#fffdf4", "#4d4020", "#8a6500", "#fff"],
    ["Matcha", "#eef3df", "#fbfdf4", "#34401f", "#586f22", "#fff"],
    ["Rose Quartz", "#fff0f4", "#fffafd", "#583b49", "#b8487a", "#fff"],
    ["Silver Moon", "#eef0f8", "#ffffff", "#34394d", "#565d8c", "#fff"],
    ["Dreamy Lilac", "#f3edff", "#fcfaff", "#48365d", "#7d54bd", "#fff"],
    ["Vanilla Sky", "#fff9ec", "#fffefa", "#574a35", "#8f6a1f", "#fff"],
    ["Coral Bloom", "#fff0ec", "#fffaf8", "#603c38", "#bd4a3c", "#fff"],
    ["Arctic", "#eaf8ff", "#faffff", "#29475b", "#24789a", "#fff"]
  ],
  "🌙 Dark": [
    ["Midnight Plum", "#1b1226", "#2b1e3b", "#f6edff", "#d7a6ff", "#1b1226"],
    ["Galaxy", "#0c1230", "#1a2350", "#eaf0ff", "#8fb4ff", "#0c1230"],
    ["Forest", "#102019", "#1c3328", "#e9f7ee", "#9be0b3", "#102019"],
    ["Cherry Wine", "#2a0d17", "#431827", "#ffeaf0", "#ff9bb5", "#2a0d17"],
    ["Mocha", "#241a15", "#382a22", "#f8ece2", "#e0b08a", "#241a15"],
    ["Pure Black", "#000000", "#161616", "#ffffff", "#ff7eb6", "#000"],
    ["Emerald", "#102b25", "#1b4036", "#e8fff5", "#58c69b", "#102b25"],
    ["Blueberry", "#171b38", "#252b50", "#f1f2ff", "#a3a8ff", "#171b38"],
    ["Neon Night", "#0a0a12", "#181826", "#f4f4ff", "#39f5c8", "#0a0a12"],
    ["Ruby", "#1c090c", "#321116", "#fff0f1", "#ff6b7a", "#1c090c"],
    ["Slate", "#161b22", "#232a35", "#eef2f7", "#7cc4ff", "#161b22"],
    ["Gold Noir", "#11100c", "#211e15", "#fff7df", "#e8c15a", "#11100c"]
  ],
  "🌈 Gradient": [
    ["Sunset", g("#ffd6c2,#ffc2dd,#dcc8ff"), "#ffffffb3", "#432641", "#a8327a", "#fff"],
    ["Cotton Candy", g("#ffd9ec,#d6ecff"), "#ffffffb3", "#3d3158", "#8a46a8", "#fff"],
    ["Aurora", g("#0f2030,#1d4a4a,#35245c"), "#ffffff1f", "#f0fffb", "#8ff0cf", "#0f2030"],
    ["Ocean", g("#07243d,#0d5368"), "#ffffff1f", "#effbff", "#7fe3f5", "#07243d"],
    ["Grape Night", g("#160d2b,#47175a"), "#ffffff1c", "#fbf0ff", "#ff9de2", "#160d2b"],
    ["Peach Sky", g("#ffe0c7,#ffd1dc,#cfe8ff"), "#ffffffb3", "#46303a", "#b0456a", "#fff"],
    ["Unicorn", g("#ffdcf0,#e5dcff,#d4f7ee"), "#ffffffb3", "#372d52", "#7a47b8", "#fff"],
    ["Lemonade", g("#fff6bf,#ffd9cc"), "#ffffffb3", "#4a3520", "#a84f16", "#fff"],
    ["Lagoon", g("#d5fbf0,#cce7ff"), "#ffffffb3", "#173f49", "#0f6e7d", "#fff"],
    ["Twilight", g("#141a3d,#4b2a63,#7a3558"), "#ffffff1f", "#fff4fb", "#ffc2a1", "#2a1636"],
    ["Northern Sky", g("#06131f,#0b3b46,#14532d"), "#ffffff1c", "#effff7", "#a7f3a0", "#06131f"],
    ["Cosmos", g("#05050f,#1b1248,#3b0f46"), "#ffffff1c", "#f5f2ff", "#b7a6ff", "#0b0820"],
    ["Ember", g("#1a0b0b,#4a1a10,#6b2d12"), "#ffffff1c", "#fff2e8", "#ffb066", "#2a1008"]
  ]
};
const themes = Object.values(groups).flat();
window.funThemes = themes;

const fonts = [
  "DM Sans", "Poppins", "Nunito", "Outfit", "Quicksand", "Comfortaa", "Fredoka",
  "Baloo 2", "Playfair Display", "Cormorant Garamond", "Lora", "Caveat",
  "Dancing Script", "Pacifico", "Indie Flower", "Josefin Sans", "Raleway",
  "Manrope", "Montserrat", "Merriweather", "Roboto", "Ubuntu", "Space Grotesk",
  "Kalam", "Figtree", "Satisfy", "Great Vibes", "Sacramento", "Shadows Into Light",
  "Amatic SC", "Lobster", "Righteous", "Cinzel", "Patrick Hand", "Courgette"
];

const fontLink = document.createElement("link");
fontLink.rel = "stylesheet";
fontLink.href = "https://fonts.googleapis.com/css2?" +
  fonts.map(f => "family=" + encodeURIComponent(f)).join("&") + "&display=swap";
document.head.appendChild(fontLink);

const style = document.createElement("style");
style.textContent = `
  body{background:var(--bg) fixed!important;color:var(--text)!important;
    font-family:var(--look-font,"DM Sans"),sans-serif!important}
  button,input,textarea,select{font-family:var(--look-font,"DM Sans"),sans-serif!important}
  main,.page,.auth-screen,.feed{background:transparent!important}
  .topbar,.bottom-nav{background:var(--card)!important;backdrop-filter:blur(16px)}
  .stories-area,.notes-section,.note-composer,.post-card,.appearance-card,.auth-card,
  .modal-content,.user-item,.reel-upload,.snap-studio{background:var(--card)!important;
    color:var(--text)!important;border:1px solid #8883!important;
    border-radius:22px!important;box-shadow:0 8px 24px #0000001a}
  h1,h2,h3,h4,p,strong,label,.brand,.post-content,.post-author{color:var(--text)}
  small,.section-heading span{color:var(--text);opacity:.7}
  input,textarea,select{background:var(--card)!important;color:var(--text)!important;
    border:1px solid #8885!important;border-radius:14px!important}
  select option{background:#fff;color:#222}
  input::placeholder,textarea::placeholder{color:var(--text);opacity:.55}
  .primary-btn{background:var(--accent)!important;color:var(--on)!important}
  .secondary-btn,.icon-btn{background:var(--card)!important;color:var(--text)!important;
    border:1px solid #8885!important}
  .story-item{background:transparent!important;border:0!important;color:var(--text)!important}
  .text-btn,.nav-btn.active,.brand span{color:var(--accent)!important}
  .nav-btn{color:var(--text)!important}
  #funAppearanceControls summary{margin:18px 0 10px;font-weight:700;cursor:pointer}
  .swatches{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  .swatches button{min-width:0;min-height:56px;padding:10px 5px;border-radius:16px;
    border:2px solid #8885;overflow-wrap:anywhere}
  .swatches button.picked{outline:3px solid var(--accent);outline-offset:2px}
  .font-swatches button{background:var(--card);color:var(--text)}
  .chat-message{background:transparent!important}
  .chat-bubble{background:var(--card)!important;color:var(--text)!important;border:1px solid #8884}
  .chat-message.mine .chat-bubble{background:var(--accent)!important;color:var(--on)!important}
  .toast{background:var(--accent)!important;color:var(--on)!important}
  .avatar,.filter-chip.active{color:var(--on)!important}
  :root{--surface:var(--card);--surface2:var(--card);--muted:var(--text);--border:#8884;
    --pink:var(--accent);--purple:var(--accent);--app-bg:var(--bg);--app-card:var(--card);
    --app-text:var(--text);--app-muted:var(--text);--app-primary:var(--accent);--app-border:#8884}
  ${fonts.map(f => `#funFontSwatches [data-font="${f}"]{font-family:"${f}",sans-serif!important}`).join("")}
`;
document.head.appendChild(style);

const root = document.documentElement.style;

function mark(type, value) {
  document.querySelectorAll(`[data-${type}]`).forEach(b =>
    b.classList.toggle("picked", b.dataset[type] === value));
}

function save(key, value) {
  try { localStorage.setItem(key, value); } catch (e) { console.warn(e); }
}

function setTheme(name) {
  const theme = themes.find(t => t[0] === name) || themes[1];
  ["--bg", "--card", "--text", "--accent", "--on"].forEach((v, i) =>
    root.setProperty(v, theme[i + 1]));
  save("funLook", theme[0]);
  mark("theme", theme[0]);
}

function setFont(name) {
  const font = fonts.includes(name) ? name : "DM Sans";
  root.setProperty("--look-font", `"${font}"`);
  save("funLookFont", font);
  mark("font", font);
}

const card = document.querySelector("#settingsPage .appearance-card");
if (card) {
  const controls = document.createElement("div");
  controls.id = "funAppearanceControls";
  controls.innerHTML = Object.entries(groups).map(([title, list], i) => `
    <details ${i === 0 ? "open" : ""}>
      <summary>${title} themes (${list.length})</summary>
      <div class="swatches">
        ${list.map(t => `<button type="button" data-theme="${t[0]}"
          style="background:${t[1]};color:${t[3]};border-bottom:7px solid ${t[4]}">${t[0]}</button>`).join("")}
      </div>
    </details>`).join("") + `
    <details>
      <summary>✦ Font styles (${fonts.length})</summary>
      <div class="swatches font-swatches" id="funFontSwatches">
        ${fonts.map(f => `<button type="button" data-font="${f}">${f}</button>`).join("")}
      </div>
    </details>`;
  card.appendChild(controls);
  controls.addEventListener("click", event => {
    const b = event.target.closest("button");
    if (!b) return;
    if (b.dataset.theme) setTheme(b.dataset.theme);
    if (b.dataset.font) setFont(b.dataset.font);
  });
}

let savedTheme = "Lavender", savedFont = "DM Sans";
try {
  savedTheme = localStorage.getItem("funLook") || savedTheme;
  savedFont = localStorage.getItem("funLookFont") || savedFont;
} catch (e) { console.warn(e); }
setTheme(savedTheme);
setFont(savedFont);

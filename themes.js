
// =====================================
// FUN — THEMES & FONT CUSTOMIZATION
// Existing themes and fonts are preserved.
// =====================================

// name, background, card, text, accent, text on accent
const themes = [
  // ORIGINAL THEMES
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
  ["Grape Night", "linear-gradient(160deg,#160d2b,#47175a)", "#ffffff1c", "#fbf0ff", "#ff9de2", "#160d2b"],

  // NEW THEMES
  ["Rose Quartz", "#fff0f4", "#fffafd", "#583b49", "#db82a5", "#fff"],
  ["Silver Moon", "#eef0f8", "#ffffff", "#34394d", "#737da8", "#fff"],
  ["Dreamy Lilac", "#f3edff", "#fcfaff", "#48365d", "#a17bd9", "#fff"],
  ["Vanilla Sky", "#fff9ec", "#fffefa", "#574a35", "#c69d54", "#fff"],
  ["Coral Bloom", "#fff0ec", "#fffaf8", "#603c38", "#e77f70", "#fff"],
  ["Arctic", "#eaf8ff", "#faffff", "#29475b", "#5caacb", "#fff"],
  ["Emerald", "#102b25", "#1b4036", "#e8fff5", "#58c69b", "#102b25"],
  ["Blueberry", "#171b38", "#252b50", "#f1f2ff", "#a3a8ff", "#171b38"]
];

// =====================================
// FONTS — 25 OPTIONS
// =====================================

const fonts = [
  // ORIGINAL FONTS
  "DM Sans",
  "Poppins",
  "Nunito",
  "Outfit",
  "Quicksand",
  "Comfortaa",
  "Fredoka",
  "Baloo 2",
  "Playfair Display",
  "Cormorant Garamond",
  "Lora",
  "Caveat",
  "Dancing Script",
  "Pacifico",
  "Indie Flower",

  // ADDITIONAL FONTS
  "Josefin Sans",
  "Raleway",
  "Manrope",
  "Montserrat",
  "Merriweather",
  "Roboto",
  "Ubuntu",
  "Space Grotesk",
  "Kalam",
  "Figtree"
];

// =====================================
// LOAD GOOGLE FONTS
// =====================================

const fontLink = document.createElement("link");
fontLink.rel = "stylesheet";

fontLink.href =
  "https://fonts.googleapis.com/css2?" +
  fonts.map(font => "family=" + encodeURIComponent(font)).join("&") +
  "&display=swap";

document.head.appendChild(fontLink);

// =====================================
// THEME AND FONT STYLES
// =====================================

const themeStyle = document.createElement("style");

themeStyle.textContent = `
  body {
    background: var(--bg) fixed !important;
    color: var(--text) !important;
    font-family: var(--look-font, "DM Sans"), sans-serif !important;
    transition: background .25s, color .25s;
  }

  button, input, textarea, select {
    font-family: var(--look-font, "DM Sans"), sans-serif !important;
  }

  main, .page, .auth-screen, .feed {
    background: transparent !important;
  }

  .topbar, .bottom-nav {
    background: var(--card) !important;
  }

  .stories-area,
  .notes-section,
  .note-composer,
  .post-card,
  .appearance-card,
  .auth-card,
  .modal-content,
  .user-item,
  .reel-upload,
  .snap-studio {
    background: var(--card) !important;
    color: var(--text) !important;
    border: 1px solid #8883 !important;
    border-radius: 22px !important;
    box-shadow: 0 8px 24px #0000001a;
  }

  h1, h2, h3, h4, p, strong, label,
  .brand, .post-content, .post-author {
    color: var(--text);
  }

  small, .section-heading span {
    color: var(--text);
    opacity: .7;
  }

  input, textarea, select {
    background: var(--card) !important;
    color: var(--text) !important;
    border: 1px solid #8885 !important;
    border-radius: 14px !important;
  }

  input::placeholder,
  textarea::placeholder {
    color: var(--text);
    opacity: .55;
  }

  .primary-btn {
    background: var(--accent) !important;
    color: var(--on) !important;
  }

  .secondary-btn, .icon-btn {
    background: var(--card) !important;
    color: var(--text) !important;
    border: 1px solid #8885 !important;
  }

  .story-item {
    background: transparent !important;
    border: 0 !important;
    color: var(--text) !important;
  }

  .text-btn,
  .nav-btn.active,
  .brand span {
    color: var(--accent) !important;
  }

  .nav-btn {
    color: var(--text) !important;
  }

  .swatches {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }

  .swatches button {
    min-width: 0;
    padding: 12px 5px;
    border-radius: 14px;
    border: 2px solid #8885;
    cursor: pointer;
    overflow-wrap: anywhere;
    transition: transform .2s, outline .2s;
  }

  .swatches button:active {
    transform: scale(.96);
  }

  .swatches button.picked {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }

  .font-swatches button {
    background: var(--card);
    color: var(--text);
    border: 1px solid #8885;
  }

  .theme-section-title {
    margin: 22px 0 12px;
    color: var(--text);
  }

  .chat-message {
    background: transparent !important;
  }

  .chat-bubble {
    background: var(--card) !important;
    color: var(--text) !important;
    border: 1px solid #8884;
  }

  .chat-message.mine .chat-bubble {
    background: var(--accent) !important;
    color: var(--on) !important;
  }

  .toast {
    background: var(--accent) !important;
    color: var(--on) !important;
  }

  .avatar,
  .filter-chip.active {
    color: var(--on) !important;
  }
`;

document.head.appendChild(themeStyle);

// =====================================
// ROOT THEME VARIABLES
// =====================================

const root = document.documentElement.style;

function setTheme(name) {
  const theme = themes.find(item => item[0] === name) || themes[0];

  root.setProperty("--bg", theme[1]);
  root.setProperty("--card", theme[2]);
  root.setProperty("--text", theme[3]);
  root.setProperty("--accent", theme[4]);
  root.setProperty("--on", theme[5]);

  try {
    localStorage.setItem("funLook", theme[0]);
  } catch (error) {
    console.warn("Could not save theme:", error);
  }

  mark("theme", theme[0]);
}

function setFont(name) {
  const font = fonts.includes(name) ? name : "DM Sans";

  root.setProperty("--look-font", `"${font}"`);

  try {
    localStorage.setItem("funLookFont", font);
  } catch (error) {
    console.warn("Could not save font:", error);
  }

  mark("font", font);
}

// =====================================
// SELECTED BUTTON INDICATOR
// =====================================

function mark(type, value) {
  document.querySelectorAll(`[data-${type}]`).forEach(button => {
    button.classList.toggle(
      "picked",
      button.dataset[type] === value
    );
  });
}

// =====================================
// CREATE APPEARANCE CONTROLS
// Does not overwrite Settings HTML.
// =====================================

document.querySelector("#profilePage .appearance-card")?.remove();

const settingsPage = document.querySelector("#settingsPage");
const card = settingsPage?.querySelector(".appearance-card");

if (card && !card.querySelector("#funAppearanceControls")) {
  const controls = document.createElement("div");
  controls.id = "funAppearanceControls";

  controls.innerHTML = `
    <h3 class="theme-section-title">🎨 Color themes</h3>
    <div class="swatches" id="funThemeSwatches">
      ${themes.map(theme => `
        <button
          type="button"
          data-theme="${theme[0]}"
          style="
            background:${theme[1]};
            color:${theme[3]};
          "
        >${theme[0]}</button>
      `).join("")}
    </div>

    <h3 class="theme-section-title">✦ Font styles</h3>
    <div class="swatches font-swatches" id="funFontSwatches">
      ${fonts.map(font => `
        <button
          type="button"
          data-font="${font}"
          style="font-family:'${font}',sans-serif"
        >${font}</button>
      `).join("")}
    </div>
  `;

  card.appendChild(controls);

  controls.addEventListener("click", event => {
    const button = event.target.closest("button");

    if (!button) return;

    if (button.dataset.theme) {
      setTheme(button.dataset.theme);
    }

    if (button.dataset.font) {
      setFont(button.dataset.font);
    }
  });
}

// =====================================
// FONT PREVIEW
// =====================================

const fontPreviewStyle = document.createElement("style");

fontPreviewStyle.textContent = fonts.map(font => `
  #funFontSwatches [data-font="${font}"] {
    font-family: "${font}", sans-serif !important;
  }
`).join("");

document.head.appendChild(fontPreviewStyle);

// =====================================
// RESTORE SAVED SETTINGS
// =====================================

let savedTheme = "Lavender";
let savedFont = "DM Sans";

try {
  savedTheme = localStorage.getItem("funLook") || "Lavender";
  savedFont = localStorage.getItem("funLookFont") || "DM Sans";
} catch (error) {
  console.warn("Could not load appearance settings:", error);
}

setTheme(savedTheme);
setFont(savedFont);

// =====================================
// CONNECT OLD CSS VARIABLES TO NEW THEMES
// =====================================

const compatibilityStyle = document.createElement("style");

compatibilityStyle.textContent = `
  :root {
    --surface: var(--card) !important;
    --surface2: var(--card) !important;
    --muted: var(--text) !important;
    --border: #8884 !important;

    --pink: var(--accent) !important;
    --purple: var(--accent) !important;

    --app-bg: var(--bg) !important;
    --app-card: var(--card) !important;
    --app-text: var(--text) !important;
    --app-muted: var(--text) !important;
    --app-primary: var(--accent) !important;
    --app-border: #8884 !important;
  }
`;

document.head.appendChild(compatibilityStyle);

console.log("FUN themes and fonts loaded ✨");

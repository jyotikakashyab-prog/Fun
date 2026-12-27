const $ = id => document.getElementById(id);
const make = (tag, cls = "", text = "") =>
  Object.assign(document.createElement(tag), { className: cls, textContent: text });
const button = (text, fn, cls = "") => {
  const b = make("button", cls, text);
  b.type = "button";
  b.onclick = fn;
  return b;
};

// name: [colours, accent, dark?, particle, movement]
const themes = {
  "Aurora Waves": ["#03121f,#0f5e56,#3a1f6b,#03121f", "#5cffc9", 1, "✦", "twinkle"],
  "Firefly Forest": ["#06140d,#14361f,#2b4a22,#06140d", "#ffe066", 1, "●", "wander"],
  "Meteor Night": ["#03030d,#14143a,#2a1450,#03030d", "#a78bfa", 1, "☄️", "meteor"],
  "Sakura Storm": ["#ffe0ec,#fff5f8,#ffcfe0,#ffe0ec", "#c2255c", 0, "🌸", "fall"],
  "Deep Sea": ["#021a33,#064e6e,#0a7d86,#021a33", "#66d9e8", 1, "🫧", "rise"],
  "Rainy Window": ["#111c2b,#34495e,#526d82,#111c2b", "#91c8ff", 1, "|", "rain"],
  "Love Fever": ["#3b0a2a,#a61e4d,#e64980,#3b0a2a", "#ffc9de", 1, "💗", "rise"],
  "Sunset Drive": ["#2b1055,#d53369,#ff9a44,#2b1055", "#ffe29a", 1, "✨", "twinkle"],
  "Cotton Dream": ["#d0ebff,#ffdeeb,#e5dbff,#d0ebff", "#7048e8", 0, "☁️", "drift"],
  "Lantern Festival": ["#160b1f,#4a1942,#893168,#160b1f", "#ffb347", 1, "🏮", "rise"],
  "Winter Hush": ["#dbefff,#f8fbff,#c5defa,#dbefff", "#1c6dbd", 0, "❄️", "fall"],
  "Butterfly Meadow": ["#e9fac8,#c3fae8,#fff3bf,#e9fac8", "#2b8a3e", 0, "🦋", "wander"],
  "Ember Glow": ["#120503,#4a1304,#8a2b06,#120503", "#ff922b", 1, "●", "rise"],
  "Party Pop": ["#240046,#5a189a,#ff006e,#240046", "#ffd60a", 1, "🎊", "fall"]
};
const fonts = ["DM Sans", "Press Start 2P", "VT323", "UnifrakturCook", "MedievalSharp",
  "Special Elite", "Orbitron", "Audiowide", "Creepster", "Rubik Glitch", "Rubik Bubbles",
  "Bungee Shade", "Monoton", "Permanent Marker", "Rock Salt", "Cinzel Decorative", "Italiana",
  "Bangers", "Luckiest Guy", "Shadows Into Light", "Great Vibes", "Pacifico",
  "Playfair Display", "Silkscreen"];

const link = make("link");
link.rel = "stylesheet";
link.href = "https://fonts.googleapis.com/css2?" +
  fonts.map(f => "family=" + encodeURIComponent(f)).join("&") + "&display=swap";
document.head.append(link);

const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { alert("Storage is full. Delete a picture theme."); return false; }
};
let photos = read("funPhotos", []), current = read("funStudio", null);
let font = read("funStudioFont", null);

const stage = make("div");
stage.id = "studioBg";
document.body.prepend(stage);
const root = document.documentElement.style;

function particles(emoji, motion, colour) {
  return Array.from({ length: motion === "rain" ? 40 : 18 }, (_, i) => {
    const s = make("span", motion, emoji);
    s.style.cssText = `left:${(i * 37 + 3) % 100}%;top:${(i * 61) % 95}%;color:${colour};` +
      `font-size:${10 + i % 4 * 5}px;animation-delay:-${i * 1.3}s;` +
      `animation-duration:${motion === "rain" ? 1 + i % 3 * .3 : 7 + i % 5 * 2}s`;
    return s;
  });
}

function colours(dark, accent) {
  root.setProperty("--card", dark ? "#ffffff1f" : "#ffffffb8");
  root.setProperty("--text", dark ? "#ffffff" : "#2a2238");
  root.setProperty("--accent", accent);
  root.setProperty("--on", dark ? "#161022" : "#ffffff");
}

function apply() {
  if (!current) return;
  stage.replaceChildren();
  root.setProperty("--bg", "transparent");
  if (current.type === "anim" && themes[current.name]) {
    const [bg, accent, dark, emoji, motion] = themes[current.name];
    colours(dark, accent);
    const sky = make("div", "flow");
    sky.style.backgroundImage = `linear-gradient(135deg,${bg})`;
    stage.append(sky, ...particles(emoji, motion, accent));
  }
  const p = current.type === "photo" && photos.find(x => x.id === current.id);
  if (p) {
    colours(p.dark, p.accent);
    const img = make("div", "picture");
    img.style.cssText = `background:url(${p.url}) ${p.x}% ${p.y}%/cover;` +
      `transform:scale(${p.zoom});filter:blur(${p.blur}px)`;
    const shade = make("div", "picture");
    shade.style.background = p.dark ? `rgba(0,0,0,${p.dim})` : `rgba(255,255,255,${p.dim})`;
    stage.append(img, shade);
    const fx = themes[p.effect];
    if (fx) stage.append(...particles(fx[3], fx[4], p.accent));
  }
}
const choose = value => { current = value; write("funStudio", current); apply(); draw(); };

function useFont(name) {
  font = name;
  write("funStudioFont", name);
  root.setProperty("--look-font", `"${name}"`);
  draw();
}

async function addPhoto(file) {
  if (photos.length >= 5) return alert("Delete a picture first. The limit is 5.");
  try {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, 1100 / Math.max(image.width, image.height));
    const canvas = make("canvas");
    canvas.width = image.width * scale;
    canvas.height = image.height * scale;
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    const photo = { id: Date.now(), url: canvas.toDataURL("image/jpeg", .72), dim: .35,
      blur: 0, zoom: 1, x: 50, y: 50, dark: true, accent: "#ff82bd", effect: "" };
    photos.push(photo);
    if (write("funPhotos", photos)) choose({ type: "photo", id: photo.id });
    else photos.pop();
  } catch { alert("Couldn't open that picture."); }
}

// ---------- SETTINGS PANEL ----------
const studio = make("div", "appearance-card");
$("settingsPage").querySelector(".section-heading").after(studio);
$("funAppearanceControls")?.closest(".appearance-card").setAttribute("data-old-look", "");

function editor(p) {
  const wrap = make("div");
  const field = (label, input, key) => {
    if (input.type === "checkbox") input.checked = p[key];
    else input.value = p[key];
    input.oninput = () => {
      p[key] = input.type === "checkbox" ? input.checked : input.value;
      write("funPhotos", photos);
      apply();
    };
    const row = make("label", "", label);
    row.append(input);
    wrap.append(row);
  };
  const range = (min, max, step) =>
    Object.assign(make("input"), { type: "range", min, max, step });
  const effect = make("select");
  effect.add(new Option("No animation", ""));
  Object.keys(themes).forEach(n => effect.add(new Option(`${themes[n][3]} ${n}`, n)));
  field("Dim", range(0, .8, .05), "dim");
  field("Blur", range(0, 14, 1), "blur");
  field("Zoom", range(1, 2.5, .05), "zoom");
  field("Left ↔ right", range(0, 100, 1), "x");
  field("Up ↕ down", range(0, 100, 1), "y");
  field("Button colour", Object.assign(make("input"), { type: "color" }), "accent");
  field("Light text", Object.assign(make("input"), { type: "checkbox" }), "dark");
  field("Animation on top", effect, "effect");
  wrap.append(button("🗑 Delete this picture", () => {
    if (!confirm("Delete this picture theme?")) return;
    photos = photos.filter(x => x !== p);
    write("funPhotos", photos);
    choose({ type: "anim", name: "Aurora Waves" });
  }, "secondary-btn"));
  return wrap;
}

function draw() {
  const animated = make("div", "tiles");
  Object.entries(themes).forEach(([name, t]) => {
    const tile = button(`${t[3]} ${name}`, () => choose({ type: "anim", name }),
      "tile" + (current?.name === name ? " on" : ""));
    tile.style.cssText = `background:linear-gradient(135deg,${t[0]});color:${t[2] ? "#fff" : "#2a2238"}`;
    animated.append(tile);
  });

  const mine = make("div", "tiles"), file = make("input");
  file.type = "file";
  file.accept = "image/*";
  file.hidden = true;
  file.onchange = () => file.files[0] && addPhoto(file.files[0]);
  photos.forEach(p => {
    const tile = button("", () => choose({ type: "photo", id: p.id }),
      "tile" + (current?.id === p.id ? " on" : ""));
    tile.style.background = `url(${p.url}) center/cover`;
    mine.append(tile);
  });
  mine.append(button("＋ Add picture", () => file.click(), "tile add"));

  const list = make("div", "tiles fonts");
  fonts.forEach(name => {
    const tile = button(name, () => useFont(name), "font-tile" + (font === name ? " on" : ""));
    tile.style.setProperty("font-family", `"${name}"`, "important");
    list.append(tile);
  });

  const selected = current?.type === "photo" && photos.find(p => p.id === current.id);
  studio.replaceChildren(make("h3", "", "🎨 Theme Studio"),
    make("h4", "", "Animated themes"), animated,
    make("h4", "", "My pictures"), mine, file, ...(selected ? [editor(selected)] : []),
    make("h4", "", "Fonts"), list);
}

const style = make("style");
style.textContent = `
  [data-old-look]{display:none!important}
  #studioBg{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none}
  #studioBg .flow{position:absolute;inset:0;background-size:300% 300%;animation:flow 14s ease infinite}
  #studioBg .picture{position:absolute;inset:0}
  #studioBg span{position:absolute;opacity:.7;line-height:1;animation:linear infinite}
  #studioBg .fall,#studioBg .rain{top:-40px!important;animation-name:drop}
  #studioBg .rise{top:100%!important;animation-name:up}
  #studioBg .twinkle{animation:blink ease-in-out infinite}
  #studioBg .wander{animation:wander ease-in-out infinite alternate}
  #studioBg .drift{left:-60px!important;font-size:40px!important;animation-name:across;animation-duration:30s!important}
  #studioBg .meteor{top:-60px!important;animation-name:meteor}
  @keyframes flow{0%,100%{background-position:0 0}50%{background-position:100% 100%}}
  @keyframes drop{to{transform:translateY(115vh)}}
  @keyframes up{to{transform:translateY(-115vh)}}
  @keyframes blink{50%{opacity:.1;transform:scale(1.8)}}
  @keyframes wander{to{transform:translate(60px,-70px)}}
  @keyframes across{to{transform:translateX(130vw)}}
  @keyframes meteor{to{transform:translate(-70vw,115vh)}}
  .tiles{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px}
  .tiles .tile{height:74px;border-radius:18px;border:2px solid #fff6;font-weight:700;text-shadow:0 1px 3px #0005}
  .tiles .add{background:#8884;color:var(--text)}
  .tiles .font-tile{min-height:60px;background:#fff!important;color:#1d1630!important;border-radius:14px;font-size:14px;overflow-wrap:anywhere;padding:8px}
  .tiles .on{outline:4px solid var(--accent);outline-offset:1px}
`;
document.head.append(style);

apply();
if (font) useFont(font);
draw();
// ---------- PREVIOUS THEMES + TAP-TO-OPEN SECTIONS ----------
const baseApply = apply, baseDraw = draw, opened = new Set();

apply = function () {
  baseApply();
  if (current?.type !== "classic") return;
  const t = (window.funThemes || []).find(x => x[0] === current.name);
  if (t) ["--bg", "--card", "--text", "--accent", "--on"]
    .forEach((v, i) => root.setProperty(v, t[i + 1]));
};

const kind = t => {
  if (t[1].startsWith("linear")) return "🌈 Gradient themes";
  const [r, g, b] = [1, 3, 5].map(i => parseInt(t[1].slice(i, i + 2), 16));
  return r + g + b < 300 ? "🌙 Dark themes" : "☀️ Light themes";
};

draw = function () {
  baseDraw();

  // Turn every heading into a section you tap to open
  [...studio.querySelectorAll(":scope > h4")].forEach(heading => {
    const section = make("details"), title = heading.textContent;
    section.open = opened.has(title);
    section.append(make("summary", "", title));
    while (heading.nextSibling && heading.nextSibling.nodeName !== "H4")
      section.append(heading.nextSibling);
    section.ontoggle = () => section.open ? opened.add(title) : opened.delete(title);
    heading.replaceWith(section);
  });

  // Add the previous themes
  const groups = {};
  (window.funThemes || []).forEach(t => (groups[kind(t)] ||= []).push(t));
  Object.entries(groups).reverse().forEach(([title, list]) => {
    const section = make("details"), grid = make("div", "tiles classic");
    section.open = opened.has(title);
    section.append(make("summary", "", `${title} (${list.length})`), grid);
    section.ontoggle = () => section.open ? opened.add(title) : opened.delete(title);
    list.forEach(t => {
      const tile = button(t[0], () => choose({ type: "classic", name: t[0] }),
        "tile" + (current?.name === t[0] ? " on" : ""));
      tile.style.cssText = `background:${t[1]};color:${t[3]};border-bottom:7px solid ${t[4]}`;
      grid.append(tile);
    });
    studio.children[0].after(section);
  });
};

const sectionStyle = make("style");
sectionStyle.textContent = `
  .appearance-card details{margin:8px 0;border-radius:18px;background:#8882;padding:4px 12px}
  .appearance-card summary{padding:12px 2px;font-weight:700;cursor:pointer}
  .tiles.classic{grid-template-columns:repeat(3,1fr)}
  .tiles.classic .tile{height:58px;text-shadow:none;font-size:13px}
`;
document.head.append(sectionStyle);

apply();
draw();
// ---------- MORE AESTHETIC FONTS ----------
const aesthetic = [
  "Parisienne", "Allura", "Tangerine", "Alex Brush", "Homemade Apple", "Reenie Beanie",
  "Nothing You Could Do", "Gloria Hallelujah", "DM Serif Display", "Abril Fatface",
  "Marcellus", "Lobster Two", "Josefin Slab", "Poiret One", "Julius Sans One",
  "La Belle Aurore", "Cormorant Upright", "Dawning of a New Day", "Mr Dafoe", "Forum",
  "Gruppo", "Unica One", "Limelight", "Fascinate Inline"
];
const moreLink = make("link");
moreLink.rel = "stylesheet";
moreLink.href = "https://fonts.googleapis.com/css2?" +
  aesthetic.map(f => "family=" + encodeURIComponent(f)).join("&") + "&display=swap";
document.head.append(moreLink);
fonts.splice(0, fonts.length, ...new Set([...fonts, ...aesthetic]));
draw();
// ---------- ALL FONTS IN ONE PLACE ----------
const everyFont = [...new Set([...fonts,
  "Poppins", "Nunito", "Outfit", "Quicksand", "Comfortaa", "Fredoka", "Baloo 2",
  "Cormorant Garamond", "Lora", "Caveat", "Dancing Script", "Indie Flower", "Josefin Sans",
  "Raleway", "Manrope", "Montserrat", "Kalam", "Figtree", "Satisfy", "Sacramento",
  "Amatic SC", "Lobster", "Righteous", "Cinzel", "Patrick Hand", "Courgette",
  "Gochi Hand", "Delius", "Itim", "Sriracha", "Marck Script", "Kaushan Script", "Yellowtail",
  "Architects Daughter", "Bubblegum Sans", "Chewy", "Mali", "Gaegu", "Handlee", "Bad Script",
  "Parisienne", "Allura", "Tangerine", "Alex Brush", "Homemade Apple", "Reenie Beanie",
  "Nothing You Could Do", "Gloria Hallelujah", "DM Serif Display", "Abril Fatface",
  "Marcellus", "Lobster Two", "Josefin Slab", "Poiret One", "Julius Sans One",
  "La Belle Aurore", "Cormorant Upright", "Dawning of a New Day", "Mr Dafoe", "Forum",
  "Gruppo", "Unica One", "Limelight", "Fascinate Inline"])];

const allLink = make("link");
allLink.rel = "stylesheet";
allLink.href = "https://fonts.googleapis.com/css2?" +
  everyFont.map(f => "family=" + encodeURIComponent(f)).join("&") + "&display=swap";
document.head.append(allLink);

const fontCard = make("div", "appearance-card");
studio.after(fontCard);
const studioDraw = draw;
draw = function () {
  studioDraw();
  studio.querySelectorAll("details").forEach(d => {
    if (d.querySelector("summary").textContent === "Fonts") d.remove();
  });
  const grid = make("div", "tiles fonts");
  everyFont.forEach(name => {
    const tile = button(name, () => useFont(name), "font-tile" + (font === name ? " on" : ""));
    tile.style.setProperty("font-family", `"${name}"`, "important");
    grid.append(tile);
  });
  fontCard.replaceChildren(make("h3", "", `🖋 Fonts (${everyFont.length})`), grid);
};
draw();
// ---------- FONTS IN TAP-TO-OPEN GROUPS ----------
const fontGroups = {
  "🌿 Clean & Modern": ["DM Sans", "Poppins", "Nunito", "Outfit", "Quicksand", "Josefin Sans",
    "Raleway", "Manrope", "Montserrat", "Figtree", "Julius Sans One", "Gruppo"],
  "📖 Elegant Serif": ["Playfair Display", "Cormorant Garamond", "Lora", "DM Serif Display",
    "Marcellus", "Forum", "Italiana", "Cinzel", "Cinzel Decorative", "Cormorant Upright",
    "Josefin Slab", "Abril Fatface"],
  "💌 Cursive": ["Great Vibes", "Parisienne", "Allura", "Tangerine", "Alex Brush",
    "La Belle Aurore", "Mr Dafoe", "Dancing Script", "Satisfy", "Sacramento", "Pacifico",
    "Lobster", "Lobster Two", "Courgette", "Marck Script", "Kaushan Script", "Yellowtail"],
  "✏️ Handwriting": ["Shadows Into Light", "Homemade Apple", "Reenie Beanie",
    "Nothing You Could Do", "Gloria Hallelujah", "Dawning of a New Day", "Caveat",
    "Indie Flower", "Kalam", "Amatic SC", "Patrick Hand", "Gochi Hand", "Architects Daughter",
    "Gaegu", "Handlee", "Bad Script", "Permanent Marker", "Rock Salt"],
  "🧸 Cute & Round": ["Comfortaa", "Fredoka", "Baloo 2", "Delius", "Itim", "Sriracha",
    "Bubblegum Sans", "Chewy", "Mali", "Rubik Bubbles"],
  "👾 Pixel & Sci-fi": ["Press Start 2P", "VT323", "Silkscreen", "Orbitron", "Audiowide"],
  "🏰 Gothic & Vintage": ["UnifrakturCook", "MedievalSharp", "Special Elite", "Creepster",
    "Poiret One", "Limelight"],
  "🎉 Bold & Fun": ["Rubik Glitch", "Bungee Shade", "Monoton", "Bangers", "Luckiest Guy",
    "Righteous", "Unica One", "Fascinate Inline"]
};

// UnifrakturCook only comes in bold, so it has to be requested that way
const gothicLink = make("link");
gothicLink.rel = "stylesheet";
gothicLink.href = "https://fonts.googleapis.com/css2?family=UnifrakturCook:wght@700&display=swap";
document.head.append(gothicLink);

const flatDraw = draw;
draw = function () {
  flatDraw();
  const grid = fontCard.querySelector(".fonts");
  const tiles = new Map([...grid.children].map(t => [t.textContent, t]));
  tiles.get("UnifrakturCook")?.style.setProperty("font-weight", "700");

  const addGroup = (title, list) => {
    if (!list.length) return;
    const section = make("details"), inner = make("div", "tiles fonts");
    const key = "font:" + title;
    section.open = opened.has(key);
    section.ontoggle = () => section.open ? opened.add(key) : opened.delete(key);
    inner.append(...list);
    section.append(make("summary", "", `${title} (${list.length})`), inner);
    fontCard.append(section);
  };

  Object.entries(fontGroups).forEach(([title, names]) => {
    const list = names.map(n => tiles.get(n)).filter(Boolean);
    names.forEach(n => tiles.delete(n));
    addGroup(title, list);
  });
  addGroup("✨ More fonts", [...tiles.values()]);
  grid.remove();
};
draw();
// ---------- TAP-TO-OPEN NOTES ----------
(() => {
  const title = [...document.querySelectorAll("h1,h2,h3")]
    .find(h => h.textContent.trim() === "Notes");
  const add = [...document.querySelectorAll("button")]
    .find(b => b.textContent.includes("Leave a note"));
  if (!title || !add) return;

  let card = title.parentElement;
  while (card && !card.contains(add)) card = card.parentElement;
  if (!card || card === document.body) return;

  const head = [...card.children].find(c => c.contains(title));
  head.classList.add("notes-head");
  card.classList.add("notes-shut");

  const arrow = make("span", "", "▶ ");
  title.prepend(arrow);
  title.style.cursor = "pointer";
  title.onclick = () => {
    const shut = card.classList.toggle("notes-shut");
    arrow.textContent = shut ? "▶ " : "▼ ";
  };

  const css = make("style");
  css.textContent = ".notes-shut > :not(.notes-head){display:none!important}";
  document.head.append(css);
})();
// ---------- REPLY BAR GLASS V2 ----------
setInterval(() => {
  const paint = (el, styles) => Object.entries(styles)
    .forEach(([k, v]) => el.style.setProperty(k, v, "important"));
  const findSend = el => [...el.querySelectorAll("button,[role=button],input,div,span")]
    .find(x => (x.value || x.textContent).trim() === "Send");

  document.querySelectorAll('[placeholder^="Write a message" i]').forEach(input => {
    let bar = input.parentElement;
    while (bar && bar !== document.body && !findSend(bar)) bar = bar.parentElement;
    if (!bar || bar === document.body) return;

    let tint = getComputedStyle(findSend(bar)).backgroundColor;
    if (tint === "rgba(0, 0, 0, 0)") tint = "var(--accent, #ff82bd)";
    const mix = n => `color-mix(in srgb, ${tint} ${n}%, transparent)`;

    paint(bar, {
      background: mix(22),
      border: `1px solid ${mix(55)}`,
      "border-radius": "32px",
      "backdrop-filter": "blur(14px) saturate(150%)",
      "-webkit-backdrop-filter": "blur(14px) saturate(150%)"
    });
    paint(input, { background: "#ffffff1f", color: "#fff" });

    // clear the black strip behind the bar
    for (let p = bar.parentElement; p && p !== document.body && p.offsetHeight < 220; p = p.parentElement)
      paint(p, { background: "transparent" });
  });
}, 1000);
// ---------- NOTIFICATIONS + SOUNDS ----------
(() => {
  const tones = { Chime: [880, 1320], Bubble: [400, 800], Sparkle: [1047, 1319, 1568],
    Bell: [660, 660, 660], Retro: [523, 784, 1047] };
  const kinds = { message: "💬 Messages", call: "📞 Calls", other: "🔔 Other alerts" };
  const picked = read("funSounds", { message: "Chime", call: "Bell", other: "Sparkle" });
  const own = read("funOwnSounds", {});
  let ctx, player, ring, limit;

  navigator.serviceWorker?.register("sw.js").catch(console.warn);
  document.addEventListener("pointerdown", () => {
    ctx ||= new AudioContext();
    ctx.resume();
  });

  function playOnce(name, loop) {
    if (own[name]) {
      player = new Audio(own[name]);
      player.loop = loop;
      player.play().catch(console.warn);
      return;
    }
    ctx ||= new AudioContext();
    ctx.resume();
    (tones[name] || tones.Chime).forEach((freq, i) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + i * .18;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(.25, t);
      gain.gain.exponentialRampToValueAtTime(.001, t + .17);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + .18);
    });
  }

  window.stopNotify = () => {
    clearInterval(ring);
    clearTimeout(limit);
    player?.pause();
  };

  const play = kind => {
    stopNotify();
    const name = picked[kind], call = kind === "call";
    playOnce(name, call);
    if (!call) return;
    if (!own[name]) ring = setInterval(() => playOnce(name), 1500);
    limit = setTimeout(stopNotify, 30000);
  };

  // Call this when a message, call or alert arrives
  window.notifyApp = async (kind, title, body = "") => {
    play(kind);
    navigator.vibrate?.(kind === "call" ? [500, 300, 500] : 200);
    if (!document.hidden || window.Notification?.permission !== "granted") return;
    const reg = await navigator.serviceWorker?.getRegistration();
    reg?.showNotification(title, { body, tag: kind, renotify: true });
  };

  const card = make("div", "appearance-card");
  studio.after(card);

  function addSound(blob, name) {
    if (blob.size > 300000) return alert("Use a shorter sound, under 300 KB.");
    const reader = new FileReader();
    reader.onload = () => {
      const key = "🎵 " + name;
      own[key] = reader.result;
      if (write("funOwnSounds", own)) render();
      else delete own[key];
    };
    reader.readAsDataURL(blob);
  }

  async function record(btn) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream), parts = [];
      rec.ondataavailable = e => parts.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        const name = prompt("Name your sound", "My sound");
        if (name) addSound(new Blob(parts, { type: rec.mimeType }), name);
      };
      rec.start();
      btn.textContent = "🔴 Recording for 4 seconds...";
      setTimeout(() => { rec.stop(); btn.textContent = "🎤 Record my own"; }, 4000);
    } catch { alert("Allow the microphone to record a sound."); }
  }

  function render() {
    const rows = Object.entries(kinds).map(([kind, label]) => {
      const row = make("label", "", label + " "), select = make("select");
      [...Object.keys(tones), ...Object.keys(own)].forEach(n => select.add(new Option(n, n)));
      select.value = picked[kind];
      select.onchange = () => {
        picked[kind] = select.value;
        write("funSounds", picked);
        play(kind);
      };
      row.append(select, button("▶", () => play(kind)), button("■", stopNotify));
      return row;
    });

    const allow = button("🔔 Allow phone notifications", async () => {
      if (!window.Notification) return alert("This app or browser can't show web notifications.");
      const result = await Notification.requestPermission();
      alert(result === "granted" ? "Notifications allowed."
        : "Blocked. Turn notifications on in your phone's settings for this app or site.");
    });
    const test = button("Test: tap, then leave the app", () =>
      setTimeout(() => notifyApp("message", "Test message", "Notifications work"), 5000));

    const file = make("input");
    file.type = "file";
    file.accept = "audio/*";
    file.hidden = true;
    file.onchange = () => file.files[0] &&
      addSound(file.files[0], file.files[0].name.replace(/\.[^.]+$/, ""));

    const removers = Object.keys(own).map(key => button("🗑 " + key, () => {
      delete own[key];
      write("funOwnSounds", own);
      render();
    }));

    card.replaceChildren(make("h3", "", "🔔 Notifications & sounds"), allow, test, ...rows,
      button("🎤 Record my own", e => record(e.target)),
      button("＋ Add audio file", () => file.click()), file, ...removers);
  }

  const css = make("style");
  css.textContent = "select{color:#1d1630;background:#fff;border-radius:10px;padding:6px;margin:6px}";
  document.head.append(css);
  render();
})();

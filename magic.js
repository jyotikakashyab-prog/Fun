const $ = id => document.getElementById(id);
const make = (tag, cls = "", text = "") =>
  Object.assign(document.createElement(tag), { className: cls, textContent: text });

const packs = {
  "✨ Stardust": "✦ ✧ ✨ ⋆", "🌸 Sakura": "🌸 💮 🌺", "💗 Love": "💗 💕 💖",
  "🦋 Butterflies": "🦋", "🫧 Bubbles": "🫧", "🌙 Night": "🌙 ⭐ 💫",
  "🍓 Sweet": "🍓 🍒 🍭", "🌿 Garden": "🌿 🌼 🍃", "✏️ My own": "", "🚫 Nothing": ""
};
const moves = ["Pop", "Float up", "Burst", "Rain down", "Spin", "Ripple ring"];

let prefs = { pack: "✨ Stardust", own: "", move: "Pop", size: 22, trail: false, sky: true };
try { Object.assign(prefs, JSON.parse(localStorage.getItem("funMagic"))); } catch {}

const pick = () => {
  if (prefs.pack === "✏️ My own") return prefs.own || "💜";
  const list = packs[prefs.pack].split(" ");
  return list[Math.floor(Math.random() * list.length)];
};

function spark(x, y, move = prefs.move) {
  if (prefs.pack === "🚫 Nothing") return;
  const ring = move === "Ripple ring";
  const count = move === "Burst" ? 7 : move === "Rain down" ? 4 : 1;
  for (let i = 0; i < count; i++) {
    const el = make("span", "magic", ring ? "" : pick());
    el.style.cssText = `left:${x}px;top:${y}px;font-size:${prefs.size}px`;
    if (ring) el.style.cssText +=
      ";width:30px;height:30px;border:3px solid var(--accent,#ff82bd);border-radius:50%";
    document.body.append(el);
    const angle = i / count * Math.PI * 2;
    const end = {
      "Pop": "translate(-50%,-90%) scale(1.5)",
      "Float up": "translate(-50%,-400%) scale(1.1)",
      "Burst": `translate(calc(-50% + ${Math.cos(angle) * 70}px),calc(-50% + ${Math.sin(angle) * 70}px)) scale(.8)`,
      "Rain down": `translate(${(i - 2) * 30}px,120px) rotate(60deg)`,
      "Spin": "translate(-50%,-50%) rotate(540deg) scale(1.8)",
      "Ripple ring": "translate(-50%,-50%) scale(3.5)"
    }[move];
    el.animate([
      { transform: "translate(-50%,-50%) scale(.3)", opacity: 1 },
      { transform: end, opacity: 0 }
    ], { duration: 850, easing: "ease-out" }).onfinish = () => el.remove();
  }
}

document.addEventListener("pointerdown", e => spark(e.clientX, e.clientY), { passive: true });
let lastTrail = 0;
document.addEventListener("touchmove", e => {
  if (!prefs.trail || Date.now() - lastTrail < 90) return;
  lastTrail = Date.now();
  spark(e.touches[0].clientX, e.touches[0].clientY, "Pop");
}, { passive: true });

// ---------- LIVING SKY ----------
const sky = make("div");
sky.id = "livingSky";
document.body.append(sky);
function paintSky() {
  const hour = new Date().getHours();
  const [emoji, glow] = hour >= 5 && hour < 11 ? ["🌸", "#ffb3c6"]
    : hour >= 11 && hour < 17 ? ["☁️", "#a5d8ff"]
    : hour >= 17 && hour < 20 ? ["🍂", "#ffa94d"] : ["⭐", "#845ef7"];
  sky.style.background = `radial-gradient(circle at 80% 0,${glow}55,transparent 55%)`;
  sky.replaceChildren(...Array.from({ length: 9 }, (_, i) => {
    const s = make("span", "", emoji);
    s.style.cssText = `left:${i * 11 + 3}%;animation-delay:-${i * 3.3}s;animation-duration:${18 + i % 4 * 4}s`;
    return s;
  }));
  sky.hidden = !prefs.sky;
}
paintSky();
setInterval(paintSky, 30 * 60 * 1000);

// ---------- SETTINGS ----------
const card = make("div", "appearance-card");
card.append(make("h3", "", "🪄 Tap Magic"));
function field(label, input, key) {
  if (input.type === "checkbox") {
    input.checked = prefs[key];
    input.style.width = "auto";
  } else input.value = prefs[key];
  input.addEventListener("input", () => {
    prefs[key] = input.type === "checkbox" ? input.checked : input.value;
    localStorage.setItem("funMagic", JSON.stringify(prefs));
    if (key === "sky") paintSky();
  });
  const row = make("label");
  row.style.display = "block";
  row.append(label + " ", input);
  card.append(row);
}
const menu = list => {
  const s = make("select");
  list.forEach(v => s.add(new Option(v, v)));
  return s;
};
const input = type => Object.assign(make("input"), { type });
const own = input("text");
own.maxLength = 8;
own.placeholder = "Type an emoji or word";
const size = input("range");
size.min = 14;
size.max = 48;

field("What appears", menu(Object.keys(packs)), "pack");
field("My own (choose “My own” above)", own, "own");
field("Movement", menu(moves), "move");
field("Size", size, "size");
field("Trail while swiping", input("checkbox"), "trail");
field("Living Sky background", input("checkbox"), "sky");
$("settingsPage").append(card);

const style = make("style");
style.textContent = `
  .fun-tap-sparkle{display:none!important}
  .magic{position:fixed;z-index:999999;pointer-events:none;line-height:1;white-space:nowrap}
  #livingSky{position:fixed;inset:0;pointer-events:none;z-index:1;overflow:hidden}
  #livingSky span{position:absolute;top:-30px;font-size:16px;opacity:.35;animation:skyfall linear infinite}
  @keyframes skyfall{to{transform:translate(40px,110vh) rotate(300deg)}}
`;
document.head.append(style);

const sky2 = make("div");
sky2.id = "sky2";
document.body.append(sky2);
const scenes = { "Auto (time of day)": "", "🌸 Blossom": "🌸", "⭐ Starry": "⭐", "🫧 Bubbles": "🫧",
  "❄️ Snow": "❄️", "🌧️ Rain": "💧", "🦋 Butterflies": "🦋", "💗 Hearts": "💗",
  "🏮 Lanterns": "🏮", "🐠 Ocean": "🐠", "✏️ My own": "own" };
Object.assign(prefs, { scene: "Auto (time of day)", skyOwn: "", motion: "Fall", amount: 10, speed: 18, ...prefs });

function drawSky() {
  const h = new Date().getHours();
  const auto = h >= 5 && h < 11 ? "🌸" : h >= 11 && h < 17 ? "☁️" : h >= 17 && h < 20 ? "🍂" : "⭐";
  const chosen = scenes[prefs.scene];
  const emoji = chosen === "own" ? prefs.skyOwn || "💜" : chosen || auto;
  sky2.hidden = !prefs.sky;
  sky2.replaceChildren(...Array.from({ length: +prefs.amount }, (_, i) => {
    const s = make("span", prefs.motion, emoji);
    s.style.cssText = `left:${(i * 37 + 5) % 96}%;top:${(i * 53) % 90}%;` +
      `animation-duration:${32 - prefs.speed + i % 4 * 2}s;animation-delay:-${i * 2.7}s`;
    return s;
  }));
}
const range = (min, max) => Object.assign(input("range"), { min, max });
const mySky = input("text");
mySky.maxLength = 8;
field("Sky scene", menu(Object.keys(scenes)), "scene");
field("My sky emoji", mySky, "skyOwn");
field("Sky movement", menu(["Fall", "Rise", "Drift", "Twinkle"]), "motion");
field("How many", range(3, 30), "amount");
field("Sky speed", range(4, 28), "speed");
card.addEventListener("input", drawSky);
setInterval(drawSky, 30 * 60 * 1000);
drawSky();

const skyStyle = make("style");
skyStyle.textContent = `
  #livingSky{display:none!important}
  #sky2{position:fixed;inset:0;pointer-events:none;z-index:1;overflow:hidden}
  #sky2 span{position:absolute;font-size:18px;opacity:.4;animation:linear infinite}
  #sky2 .Fall{top:-30px!important;animation-name:skyfall}
  #sky2 .Rise{top:100%!important;animation-name:rise}
  #sky2 .Drift{left:-40px!important;animation-name:drift2}
  #sky2 .Twinkle{animation-name:twinkle}
  @keyframes rise{to{transform:translateY(-115vh)}}
  @keyframes drift2{to{transform:translateX(115vw)}}
  @keyframes twinkle{50%{opacity:1;transform:scale(1.6)}}
`;
document.head.append(skyStyle);

const $ = id => document.getElementById(id);
const make = (tag, cls = "", text = "") =>
  Object.assign(document.createElement(tag), { className: cls, textContent: text });

const looks = {
  "Natural": "none",
  "Soft Glow": "brightness(1.12) contrast(.92) saturate(1.15)",
  "Peachy": "sepia(.25) saturate(1.4) hue-rotate(-10deg) brightness(1.06)",
  "Film": "sepia(.3) contrast(1.15) saturate(.85)",
  "Pastel": "brightness(1.15) saturate(.75) contrast(.9)",
  "Golden": "sepia(.4) saturate(1.6) brightness(1.04)",
  "Moody": "brightness(.85) contrast(1.25) saturate(.8)",
  "Noir": "grayscale(1) contrast(1.35)",
  "Y2K": "saturate(1.8) contrast(1.1) hue-rotate(12deg)",
  "Frost": "hue-rotate(15deg) saturate(.8) brightness(1.12)"
};
const effects = {
  "No effect": "", "🌸 Petals": "🌸", "💗 Hearts": "💗", "✨ Sparkles": "✨",
  "❄️ Snow": "❄️", "🦋 Butterflies": "🦋", "🫧 Bubbles": "🫧",
  "📸 Polaroid": "polaroid", "📼 Date stamp": "date", "🌅 Light leak": "leak", "🎞 Vignette": "vignette"
};

function decorate(ctx, w, h, effect) {
  if (!effect) return;
  const t = performance.now() / 1000;
  if (effect === "polaroid") {
    const edge = w * 0.05;
    ctx.fillStyle = "#fffaf3";
    ctx.fillRect(0, 0, w, edge);
    ctx.fillRect(0, h - edge * 3.5, w, edge * 3.5);
    ctx.fillRect(0, 0, edge, h);
    ctx.fillRect(w - edge, 0, edge, h);
  } else if (effect === "date") {
    ctx.font = `bold ${w * 0.05}px monospace`;
    ctx.fillStyle = "#ffb347";
    ctx.fillText(new Date().toLocaleDateString(), w * 0.55, h * 0.88);
  } else if (effect === "leak" || effect === "vignette") {
    const leak = effect === "leak";
    const g = leak ? ctx.createLinearGradient(0, 0, w, h)
      : ctx.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, h * 0.7);
    g.addColorStop(0, leak ? "#ff7a5966" : "#0000");
    g.addColorStop(leak ? 0.5 : 1, leak ? "#ffb3c600" : "#000b");
    if (leak) g.addColorStop(1, "#8a6cff55");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.font = `${w * 0.06}px sans-serif`;
    for (let i = 0; i < 14; i++) {
      const x = ((i * 0.37) % 1) * w + Math.sin(t + i) * w * 0.03;
      const y = ((t * (0.06 + (i % 4) * 0.02) + i * 0.13) % 1) * h;
      ctx.fillText(effect, x, y);
    }
  }
}

function menus() {
  const look = make("select"), effect = make("select");
  Object.keys(looks).forEach(n => look.add(new Option(n, looks[n])));
  Object.keys(effects).forEach(n => effect.add(new Option(n, effects[n])));
  return [look, effect];
}

// ---------- SNAP CAMERA ----------
const video = $("cameraVideo");
const [snapLook, snapEffect] = menus();
const bar = make("div", "profile-actions");
bar.append(snapLook, snapEffect);
$("filterStrip").after(bar);

const overlay = make("canvas");
overlay.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none";
video.after(overlay);

snapLook.onchange = () => {
  document.querySelector('.filter-chip[data-filter="none"]').click();
  video.style.filter = snapLook.value;
};
$("filterStrip").addEventListener("click", e => {
  if (e.isTrusted && e.target.closest(".filter-chip")) snapLook.value = "none";
});

setInterval(() => {
  const live = !$("cameraModal").hidden && !video.hidden && video.videoWidth;
  overlay.hidden = !live;
  if (!live) return;
  if (snapLook.value !== "none") video.style.filter = snapLook.value;
  overlay.width = video.videoWidth;
  overlay.height = video.videoHeight;
  decorate(overlay.getContext("2d"), overlay.width, overlay.height, snapEffect.value);
}, 60);

document.addEventListener("click", e => {
  if (!e.target.closest("#cameraCapture") || !video.videoWidth) return;
  if (snapLook.value === "none" && !snapEffect.value) return;
  e.stopPropagation();
  const canvas = make("canvas");
  const w = canvas.width = video.videoWidth, h = canvas.height = video.videoHeight;
  const ctx = canvas.getContext("2d");
  ctx.save();
  ctx.filter = video.style.filter || "none";
  if (video.style.transform.includes("scaleX(-1)")) { ctx.translate(w, 0); ctx.scale(-1, 1); }
  ctx.drawImage(video, 0, 0, w, h);
  ctx.restore();
  decorate(ctx, w, h, snapEffect.value);
  canvas.toBlob(blob => {
    const files = new DataTransfer();
    files.items.add(new File([blob], "snap.jpg", { type: "image/jpeg" }));
    const input = $("cameraGalleryInput");
    input.files = files.files;
    input.dispatchEvent(new Event("change"));
    input.value = "";
    $("cameraImagePreview").style.filter = "none";
  }, "image/jpeg", 0.92);
}, true);

// ---------- VIDEO CALL ----------
const [callLook, callEffect] = menus();
const realCamera = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
let source = null, facing = "user";

navigator.mediaDevices.getUserMedia = async options => {
  if (!(options.audio && options.video)) return realCamera(options);
  facing = "user";
  const raw = await realCamera({ audio: true, video: { facingMode: facing } });
  source = make("video");
  source.muted = source.playsInline = true;
  source.srcObject = raw;
  await source.play();

  const canvas = make("canvas"), ctx = canvas.getContext("2d");
  const out = canvas.captureStream(30);
  const track = out.getVideoTracks()[0], player = source;
  const timer = setInterval(() => {
    if (track.readyState === "ended") {
      clearInterval(timer);
      player.srcObject.getTracks().forEach(t => t.stop());
      return;
    }
    const w = player.videoWidth, h = player.videoHeight;
    if (!w) return;
    if (canvas.width !== w) { canvas.width = w; canvas.height = h; }
    ctx.filter = callLook.value;
    ctx.drawImage(player, 0, 0, w, h);
    ctx.filter = "none";
    decorate(ctx, w, h, callEffect.value);
  }, 33);
  raw.getAudioTracks().forEach(t => out.addTrack(t));
  return out;
};

const screen = $("callTitle").parentElement;
const extras = make("div", "profile-actions");
extras.style.cssText = "width:100%;margin:0";
const flip = make("button", "secondary-btn", "↻ Flip");
flip.type = "button";
flip.onclick = async () => {
  const stream = source?.srcObject;
  if (!stream) return;
  flip.disabled = true;
  try {
    const next = facing === "user" ? "environment" : "user";
    stream.getVideoTracks().forEach(t => { t.stop(); stream.removeTrack(t); });
    const fresh = await realCamera({ video: { facingMode: next } });
    stream.addTrack(fresh.getVideoTracks()[0]);
    source.srcObject = stream;
    await source.play();
    facing = next;
    $("callLocal").style.transform = next === "user" ? "scaleX(-1)" : "none";
  } catch { alert("Couldn't switch camera."); }
  flip.disabled = false;
};
extras.append(callLook, callEffect, flip);
$("callEnd").parentElement.before(extras);

const clock = make("p");
clock.style.color = "#fff";
$("callTitle").after(clock);
let seconds = 0;
setInterval(() => {
  const connected = !screen.hidden && $("callTitle").textContent === "Connected";
  seconds = connected ? seconds + 1 : 0;
  clock.textContent = connected
    ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : "";
  extras.hidden = $("callCam").hidden;
  if (screen.hidden) { callLook.value = "none"; callEffect.value = ""; }
}, 1000);

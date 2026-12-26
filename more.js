import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, deleteDoc, collection, getDocs, query, where }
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
const popup = () => {
  const modal = make("div", "modal"), box = make("div", "modal-content");
  modal.hidden = true;
  modal.style.zIndex = 280;
  modal.append(box);
  document.body.append(modal);
  return [modal, box];
};

// ---------- CREATE REEL INSIDE CREATE PAGE ----------
$("createPage").append(document.querySelector(".reel-upload"));

// ---------- REELS ON PROFILES ----------
const [player, playerBox] = popup();
const closePlayer = () => { playerBox.replaceChildren(); player.hidden = true; };

function play(d, refresh) {
  const reel = d.data(), video = make("video");
  video.src = reel.videoUrl;
  video.controls = video.autoplay = video.playsInline = true;
  video.style.cssText = "width:100%;max-height:70vh;border-radius:16px";
  playerBox.replaceChildren(video, make("p", "", reel.caption || ""), button("Close", closePlayer));
  if (reel.uid === auth.currentUser.uid)
    playerBox.append(button("Delete reel", async () => {
      if (!confirm("Delete this reel?")) return;
      try { await deleteDoc(d.ref); closePlayer(); refresh(); }
      catch (e) { alert(e.message); }
    }));
  player.hidden = false;
}

function reelSection(before) {
  const wrap = make("div"), grid = make("div");
  grid.style.cssText = "display:grid;grid-template-columns:repeat(3,1fr);gap:4px";
  wrap.append(make("h3", "", "🎬 Reels"), grid);
  before.before(wrap);
  let turn = 0;
  return async function load(uid) {
    const now = ++turn;
    grid.replaceChildren();
    const snap = await getDocs(query(collection(db, "reels"), where("uid", "==", uid)));
    if (now !== turn) return;
    grid.replaceChildren(...snap.docs.map(d => {
      const tile = button("", () => {
        const url = d.data().videoUrl;
        if (/youtu/.test(url)) window.open(url, "_blank");
        else play(d, () => load(uid));
      }, "");
      tile.style.cssText = "aspect-ratio:9/16;padding:0;border-radius:10px;overflow:hidden;background:#000;color:#fff";
      if (/youtu/.test(d.data().videoUrl)) tile.textContent = "▶";
      else {
        const video = make("video");
        video.src = d.data().videoUrl + "#t=0.1";
        video.muted = video.playsInline = true;
        video.preload = "metadata";
        video.style.cssText = "width:100%;height:100%;object-fit:cover;pointer-events:none";
        tile.append(video);
      }
      return tile;
    }));
    if (snap.empty) grid.textContent = "No reels yet.";
  };
}

const myReels = reelSection($("profileViews").previousElementSibling);
const theirReels = reelSection($("otherPosts"));
new MutationObserver(() => {
  if (!$("profilePage").hidden) myReels(auth.currentUser.uid).catch(console.error);
}).observe($("profilePage"), { attributes: true, attributeFilter: ["hidden"] });
new MutationObserver(() => {
  const page = $("otherProfilePage");
  if (!page.hidden && page.dataset.uid) theirReels(page.dataset.uid).catch(console.error);
}).observe($("otherProfilePage"), { attributes: true, attributeFilter: ["hidden", "data-uid"] });

// Stop reels when leaving the Reels page
new MutationObserver(() => {
  if ($("reelsPage").hidden) $("reelsFeed").querySelectorAll("video").forEach(v => v.pause());
}).observe($("reelsPage"), { attributes: true, attributeFilter: ["hidden"] });

// ---------- CROP PROFILE PHOTO ----------
const [cropper, cropBox] = popup();
const canvas = make("canvas"), zoom = make("input"), input = $("profilePhotoInput");
canvas.width = canvas.height = 600;
canvas.style.cssText = "width:100%;max-width:300px;display:block;margin:auto;touch-action:none;border-radius:16px";
zoom.type = "range";
zoom.min = 1;
zoom.max = 4;
zoom.step = 0.01;
const ctx = canvas.getContext("2d");
let image, x = 0, y = 0, last = null;

function draw() {
  const scale = Math.max(600 / image.width, 600 / image.height) * zoom.value;
  const w = image.width * scale, h = image.height * scale;
  x = Math.min(0, Math.max(600 - w, x));
  y = Math.min(0, Math.max(600 - h, y));
  ctx.drawImage(image, x, y, w, h);
}
zoom.oninput = draw;
canvas.onpointerdown = e => { last = e; canvas.setPointerCapture(e.pointerId); };
canvas.onpointerup = canvas.onpointercancel = () => last = null;
canvas.onpointermove = e => {
  if (!last) return;
  const ratio = 600 / canvas.clientWidth;
  x += (e.clientX - last.clientX) * ratio;
  y += (e.clientY - last.clientY) * ratio;
  last = e;
  draw();
};

cropBox.append(make("h3", "", "Drag and zoom your photo"), canvas, zoom,
  button("Use photo", () => canvas.toBlob(blob => {
    const files = new DataTransfer();
    files.items.add(new File([blob], "profile.jpg", { type: "image/jpeg" }));
    input.files = files.files;
    input.dataset.cropped = 1;
    input.dispatchEvent(new Event("change"));
    input.value = "";
    cropper.hidden = true;
  }, "image/jpeg", 0.9), "primary-btn"),
  button("Cancel", () => { input.value = ""; cropper.hidden = true; }));

document.addEventListener("change", async e => {
  if (e.target !== input || !input.files[0]) return;
  if (input.dataset.cropped) return delete input.dataset.cropped;
  e.stopPropagation();
  try { image = await createImageBitmap(input.files[0]); }
  catch { return alert("Couldn't open that photo."); }
  zoom.value = 1;
  x = (600 - image.width * Math.max(600 / image.width, 600 / image.height)) / 2;
  y = (600 - image.height * Math.max(600 / image.width, 600 / image.height)) / 2;
  cropper.hidden = false;
  draw();
}, true);

// ---------- LOOK: NOTE LIKE TOP LEFT, FULL-SCREEN REELS ----------
const style = make("style");
style.textContent = `
  #notesList .note-card{position:relative;padding-top:38px}
  #notesList#notesList .note-card div>button:first-child{position:absolute;top:6px;left:8px;
    padding:2px 8px;font-size:12px;border-radius:20px!important}
  #reelsPage .section-heading{display:none}
  #reelsPage #reelsFeed,#reelsPage .reel-card{height:calc(100vh - 190px);height:calc(100dvh - 190px)}
  #reelsPage .reel-card{border-radius:24px;margin-bottom:8px}
`;
document.head.append(style);

// ---------- CHANGE PASSWORD IN SETTINGS ----------
import { updatePassword, reauthenticateWithCredential, EmailAuthProvider, updateCurrentUser }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

const passwordBox = make("div");
const fields = ["Current password", "New password", "Type new password again"].map(text => {
  const field = make("input");
  field.type = "password";
  field.placeholder = text;
  return field;
});
const note = make("p", "message");

const change = button("Change password", async () => {
  const [oldPass, newPass, again] = fields.map(f => f.value);
  const user = auth.currentUser;
  if (!oldPass || !newPass) return note.textContent = "Fill in all boxes.";
  if (newPass.length < 6) return note.textContent = "Use at least 6 characters.";
  if (newPass !== again) return note.textContent = "New passwords don't match.";
  change.disabled = true;
  note.textContent = "Changing...";
  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, oldPass));
    await updatePassword(user, newPass);
    // Keep one-tap account switching working
    const slot = getApps().find(a => a.name === "acc_" + user.uid);
    if (slot) await updateCurrentUser(getAuth(slot), user);
    fields.forEach(f => f.value = "");
    note.textContent = "Password changed ✅";
  } catch (e) {
    note.textContent = e.code === "auth/invalid-credential"
      ? "Current password is wrong." : e.message;
  }
  change.disabled = false;
}, "primary-btn");

passwordBox.append(...fields, change, note);
const resetButton = $("resetPasswordBtn");
resetButton.before(passwordBox);
resetButton.textContent = "Forgot current password? Email me a link";
resetButton.className = "text-btn";

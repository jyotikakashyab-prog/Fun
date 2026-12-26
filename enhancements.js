import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, updateProfile } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, addDoc, collection, getDocs, query, where,
  onSnapshot, updateDoc, Timestamp, serverTimestamp, limit } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyALGaQ-Q3whTl3J69CvlkPWrM4Eg_nfcYY",
  authDomain: "fun-social-8a28f.firebaseapp.com",
  projectId: "fun-social-8a28f",
  storageBucket: "fun-social-8a28f.firebasestorage.app",
  messagingSenderId: "1093626693945",
  appId: "1:1093626693945:web:ea07b7d326edc99f5d80e8"
};
const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = id => document.getElementById(id);
const IMGBB_API_KEY = "184868ea6dacd1afbc4d5ef441068b71";

let currentUser = null, cameraStream = null, cameraFacing = "user";
let cameraDestination = "snap", capturedBlob = null, snapListener = null;
let selectedNoteDecoration = "note-lavender", currentFilter = "none";
let newProfilePhoto = null, removePhoto = false;

const filters = {
  none: "none",
  warm: "sepia(15%) saturate(130%)",
  pink: "hue-rotate(-15deg) saturate(145%)",
  cool: "hue-rotate(170deg) saturate(80%)",
  vintage: "sepia(45%) contrast(90%)",
  mono: "grayscale(100%)",
  dream: "brightness(1.12) saturate(125%) blur(0.5px)",
  sepia: "sepia(100%)"
};

// HELPERS
function notify(text) {
  const el = $("toast");
  if (!el) return alert(text);
  el.textContent = text;
  el.style.display = "block";
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => el.style.display = "none", 2800);
}
function showMessage(id, text) { if ($(id)) $(id).textContent = text; }
function escapeText(text = "") {
  return String(text).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
const getName = () => currentUser?.displayName || "FUN User";
const tomorrow = () => Timestamp.fromDate(new Date(Date.now() + 24 * 60 * 60 * 1000));

async function uploadImage(file) {
  if (!file || !file.type.startsWith("image/")) throw new Error("Please select an image.");
  if (file.size > 10 * 1024 * 1024) throw new Error("Image must be smaller than 10 MB.");
  const form = new FormData();
  form.append("image", file);
  const response = await fetch(
    `https://api.imgbb.com/1/upload?key=${encodeURIComponent(IMGBB_API_KEY)}`,
    { method: "POST", body: form });
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.error?.message || "Upload failed.");
  return result.data.display_url;
}

// PROFILE EDITING
function setAvatarPreview(url) {
  const preview = $("editAvatarPreview");
  if (preview) preview.innerHTML = url
    ? `<img src="${escapeText(url)}" alt="Profile photo">` : "No photo";
}

async function openProfileEditor() {
  if (!currentUser) return;
  try {
    const snap = await getDoc(doc(db, "users", currentUser.uid));
    const profile = snap.data() || {};
    $("editDisplayName").value = profile.name || currentUser.displayName || "";
    $("editUsername").value = profile.username || "";
    $("editBio").value = profile.bio || "";
    newProfilePhoto = null;
    removePhoto = false;
    setAvatarPreview(profile.photoURL || currentUser.photoURL || "");
    $("profileEditModal").hidden = false;
    showMessage("profileEditMessage", "");
  } catch (error) { notify(error.message); }
}

$("editProfileBtn")?.addEventListener("click", openProfileEditor);
$("profileEditClose")?.addEventListener("click", () => $("profileEditModal").hidden = true);
$("chooseProfilePhoto")?.addEventListener("click", () => $("profilePhotoInput").click());
$("profilePhotoInput")?.addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;
  newProfilePhoto = file;
  removePhoto = false;
  setAvatarPreview(URL.createObjectURL(file));
});
$("removeProfilePhoto")?.addEventListener("click", () => {
  newProfilePhoto = null;
  removePhoto = true;
  setAvatarPreview("");
});
$("takeProfilePhoto")?.addEventListener("click", () => {
  cameraDestination = "profile";
  openCamera();
});

$("saveProfileBtn")?.addEventListener("click", async () => {
  if (!currentUser) return;
  const name = $("editDisplayName").value.trim();
  const username = $("editUsername").value.trim().replace(/^@/, "");
  const bio = $("editBio").value.trim();
  const button = $("saveProfileBtn");
  if (!name) return showMessage("profileEditMessage", "Enter your name.");
  if (username && !/^[a-zA-Z0-9._]{3,20}$/.test(username)) {
    return showMessage("profileEditMessage",
      "Username must be 3–20 characters (letters, numbers, . or _).");
  }
  button.disabled = true;
  showMessage("profileEditMessage", "Saving profile...");
  try {
    const ref = doc(db, "users", currentUser.uid);
    const oldData = (await getDoc(ref)).data() || {};
    let photoURL = oldData.photoURL || currentUser.photoURL || "";
    if (newProfilePhoto) photoURL = await uploadImage(newProfilePhoto);
    if (removePhoto) photoURL = "";
    await updateProfile(currentUser, { displayName: name, photoURL: photoURL || null });
    await setDoc(ref, {
      uid: currentUser.uid, name, displayName: name, username, bio, photoURL,
      email: currentUser.email || "", updatedAt: serverTimestamp()
    }, { merge: true });
    $("profileEditModal").hidden = true;
    $("profileName").textContent = name;
    $("profileBio").textContent = bio;
    $("profileAvatar").innerHTML = photoURL
      ? `<img src="${escapeText(photoURL)}" alt="Profile">`
      : escapeText(name.charAt(0).toUpperCase());
    notify("Profile updated!");
  } catch (error) {
    showMessage("profileEditMessage", error.message);
  } finally { button.disabled = false; }
});

// CAMERA
function stopCamera() {
  cameraStream?.getTracks().forEach(track => track.stop());
  cameraStream = null;
  if ($("cameraVideo")) $("cameraVideo").srcObject = null;
}

function showLive(live) {
  $("cameraImagePreview").hidden = live;
  $("cameraVideo").hidden = !live;
  $("cameraRetake").hidden = live;
  $("cameraUsePhoto").hidden = live;
}

async function openCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    return notify("Camera is unavailable. Use the gallery instead.");
  }
  $("cameraModal").hidden = false;
  showLive(true);
  try {
    stopCamera();
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: cameraFacing }, width: { ideal: 1280 }, height: { ideal: 1280 } },
      audio: false
    });
    const video = $("cameraVideo");
    video.srcObject = cameraStream;
    video.style.filter = filters[currentFilter];
    // Front camera works like a mirror
    video.style.transform = cameraFacing === "user" ? "scaleX(-1)" : "none";
    await video.play();
    $("cameraHint").textContent = "Ready to capture!";
  } catch (error) {
    console.error("Camera error:", error);
    $("cameraHint").textContent = "Camera unavailable. Try the gallery.";
  }
}

function closeCamera() {
  stopCamera();
  $("cameraModal").hidden = true;
  capturedBlob = null;
}

$("cameraClose")?.addEventListener("click", closeCamera);
$("snapCameraBtn")?.addEventListener("click", () => { cameraDestination = "snap"; openCamera(); });
$("storyCameraBtn")?.addEventListener("click", () => { cameraDestination = "story"; openCamera(); });
$("cameraFlip")?.addEventListener("click", () => {
  cameraFacing = cameraFacing === "user" ? "environment" : "user";
  openCamera();
});
$("cameraFlash")?.addEventListener("click", () =>
  notify("Flash depends on your device camera support."));

$("filterStrip")?.addEventListener("click", event => {
  const chip = event.target.closest(".filter-chip");
  if (!chip) return;
  currentFilter = chip.dataset.filter || "none";
  $("cameraVideo").style.filter = filters[currentFilter];
  $("cameraImagePreview").style.filter = filters[currentFilter];
  $("cameraFilterName").textContent =
    currentFilter.charAt(0).toUpperCase() + currentFilter.slice(1);
  document.querySelectorAll(".filter-chip").forEach(b =>
    b.classList.toggle("active", b === chip));
});

$("cameraCapture")?.addEventListener("click", () => {
  const video = $("cameraVideo"), canvas = $("cameraCanvas");
  if (!video?.videoWidth) return notify("Camera is not ready.");
  const width = video.videoWidth, height = video.videoHeight;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.filter = filters[currentFilter];
  if (cameraFacing === "user") {
    context.translate(width, 0);
    context.scale(-1, 1);
  }
  context.drawImage(video, 0, 0, width, height);
  canvas.toBlob(blob => {
    if (!blob) return notify("Could not capture photo.");
    capturedBlob = blob;
    $("cameraImagePreview").src = URL.createObjectURL(blob);
    $("cameraImagePreview").style.filter = "none";
    showLive(false);
    $("cameraHint").textContent = "Photo captured!";
  }, "image/jpeg", 0.9);
});

$("cameraRetake")?.addEventListener("click", () => {
  capturedBlob = null;
  showLive(true);
  $("cameraHint").textContent = "Take another photo.";
});
$("cameraGallery")?.addEventListener("click", () => $("cameraGalleryInput").click());
$("cameraGalleryInput")?.addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) return notify("Choose an image file.");
  capturedBlob = file;
  $("cameraImagePreview").src = URL.createObjectURL(file);
  showLive(false);
  $("cameraHint").textContent = "Gallery photo selected.";
});

function setSnapPhoto(url) {
  $("snapPreview").src = url;
  $("snapPreview").dataset.mediaUrl = url;
  $("snapPreviewWrap").hidden = false;
}

$("cameraUsePhoto")?.addEventListener("click", async () => {
  if (!capturedBlob) return;
  const button = $("cameraUsePhoto");
  button.disabled = true;
  try {
    const file = new File([capturedBlob], "fun-camera.jpg", { type: "image/jpeg" });
    if (cameraDestination === "profile") {
      newProfilePhoto = file;
      removePhoto = false;
      setAvatarPreview(URL.createObjectURL(file));
      $("profileEditModal").hidden = false;
      return closeCamera();
    }
    const mediaUrl = await uploadImage(file);
    if (cameraDestination === "story") {
      await addDoc(collection(db, "stories"), {
        uid: currentUser.uid, author: getName(), mediaUrl,
        createdAt: serverTimestamp(), expiresAt: tomorrow()
      });
      notify("Story shared!");
    } else {
      setSnapPhoto(mediaUrl);
      notify("Snap photo ready. Choose a friend and send it.");
    }
    closeCamera();
  } catch (error) {
    notify(error.message);
  } finally { button.disabled = false; }
});

// SNAPS
$("snapFile")?.addEventListener("change", async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    setSnapPhoto(await uploadImage(file));
    notify("Snap photo ready!");
  } catch (error) { notify(error.message); }
});

function clearSnap() {
  $("snapPreview").src = "";
  $("snapPreview").dataset.mediaUrl = "";
  $("snapPreviewWrap").hidden = true;
  $("snapText").value = "";
  $("snapFile").value = "";
}
$("snapClearBtn")?.addEventListener("click", clearSnap);

async function loadSnapRecipients() {
  try {
    const snap = await getDocs(collection(db, "users"));
    const select = $("snapRecipient");
    select.innerHTML = '<option value="">Choose a friend</option>';
    snap.docs.forEach(d => {
      if (d.id === currentUser.uid) return;
      const user = d.data();
      select.add(new Option(user.name || user.username || "FUN User", d.id));
    });
  } catch (error) { console.error("Recipient loading:", error); }
}

$("sendSnapBtn")?.addEventListener("click", async () => {
  const to = $("snapRecipient").value;
  const text = $("snapText").value.trim();
  const mediaUrl = $("snapPreview").dataset.mediaUrl || "";
  if (!currentUser) return showMessage("snapMessage", "Please sign in before sending a Snap.");
  if (!to) return showMessage("snapMessage", "Choose a friend first.");
  if (!text && !mediaUrl) return showMessage("snapMessage", "Add a photo or message.");
  const button = $("sendSnapBtn");
  button.disabled = true;
  showMessage("snapMessage", "Sending Snap...");
  try {
    const recipient = (await getDoc(doc(db, "users", to))).data() || {};
    await addDoc(collection(db, "snaps"), {
      from: currentUser.uid, fromName: getName(), to,
      toName: recipient.name || "FUN User", text, mediaUrl, status: "sent",
      createdAt: serverTimestamp(), expiresAt: tomorrow()
    });
    clearSnap();
    showMessage("snapMessage", "Snap sent!");
    notify("Snap sent!");
  } catch (error) {
    console.error("Snap sending error:", error);
    showMessage("snapMessage", "Snap sending failed: " + error.message);
  } finally { button.disabled = false; }
});

function listenForReceivedSnaps() {
  snapListener?.();
  snapListener = onSnapshot(
    query(collection(db, "snaps"), where("to", "==", currentUser.uid)),
    snapshot => {
      const container = $("receivedSnaps");
      container.innerHTML = "";
      const available = snapshot.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(s => {
          const expiry = s.expiresAt?.toMillis?.();
          return s.status !== "opened" && (!expiry || expiry > Date.now());
        })
        .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      available.forEach(s => {
        const button = document.createElement("button");
        button.className = "user-item snap-item";
        button.textContent = `📸 ${s.fromName || "Friend"} sent a Snap`;
        button.onclick = () => openReceivedSnap(s);
        container.append(button);
      });
      if (!available.length) container.textContent = "No new Snaps.";
    },
    error => console.error("Snap listener:", error));
}

async function openReceivedSnap(snap) {
  const content = $("snapViewerContent");
  try {
    await updateDoc(doc(db, "snaps", snap.id), { status: "opened" });
    content.innerHTML = "";
    const heading = document.createElement("h3");
    heading.textContent = `Snap from ${snap.fromName || "Friend"}`;
    content.append(heading);
    if (snap.mediaUrl) {
      const image = document.createElement("img");
      image.src = snap.mediaUrl;
      image.alt = "Snap";
      content.append(image);
    }
    if (snap.text) {
      const paragraph = document.createElement("p");
      paragraph.textContent = snap.text;
      content.append(paragraph);
    }
    $("snapViewer").hidden = false;
  } catch (error) { notify(error.message); }
}

$("snapViewerClose")?.addEventListener("click", () => {
  $("snapViewer").hidden = true;
  $("snapViewerContent").innerHTML = "";
});

// NOTES
const noteDecorations = [
  ["note-lavender", "💜 Lavender Dream", "#eee5ff", "#d9c5ff", "#49316d"],
  ["note-pink", "🌸 Sakura Pink", "#ffe4ef", "#ffc5dd", "#783b57"],
  ["note-peach", "🍑 Peach Glow", "#ffeadb", "#ffd0b3", "#77452e"],
  ["note-blue", "🦋 Baby Blue", "#e1f1ff", "#bcdcff", "#31577d"],
  ["note-mint", "🍃 Mint Fresh", "#dcf8ed", "#b8ead6", "#285c49"],
  ["note-gold", "✨ Golden Hour", "#fff2c9", "#ffdf8b", "#73551b"],
  ["note-dark", "🌙 Midnight", "#343044", "#171522", "#ffffff"],
  ["note-rose", "🎀 Rose Quartz", "#fbdde6", "#eab6c9", "#70394e"]
];

function installNoteStyles() {
  const style = document.createElement("style");
  style.textContent = `
    #notesList{display:flex;flex-wrap:wrap;align-items:flex-start;gap:12px}
    #notesList .note-card{display:inline-flex;flex-direction:column;justify-content:center;
      width:auto;min-width:105px;max-width:220px;min-height:85px;padding:13px 16px;
      border-radius:20px;overflow-wrap:anywhere;animation:funNoteAppear .35s ease both}
    #notesList .note-card p{margin:0;font-size:13px;line-height:1.45}
    #notesList .note-author{display:block;font-size:11px;font-weight:800;margin-bottom:5px;opacity:.75}
    ${noteDecorations.map(([name, , a, b, c]) =>
      `#notesList .${name}{background:linear-gradient(135deg,${a},${b});color:${c}}
       #notesList .${name} p{color:${c}}`).join("")}
    .fun-tap-sparkle{position:fixed;z-index:999999;pointer-events:none;font-size:18px;
      animation:funSparklePop .75s ease-out forwards}
    @keyframes funSparklePop{
      0%{opacity:0;transform:translate(-50%,-50%) scale(.2)}
      25%{opacity:1;transform:translate(-50%,-65%) scale(1.3) rotate(35deg)}
      100%{opacity:0;transform:translate(-50%,-125%) scale(.3) rotate(100deg)}}
    @keyframes funNoteAppear{
      from{opacity:0;transform:translateY(7px) scale(.96)}
      to{opacity:1;transform:none}}
  `;
  document.head.append(style);
}

function installNoteDecorationControl() {
  const noteText = $("noteText");
  if (!noteText || $("funNoteDecoration")) return;
  const select = document.createElement("select");
  select.id = "funNoteDecoration";
  noteDecorations.forEach(([value, label]) => select.add(new Option(label, value)));
  select.onchange = () => selectedNoteDecoration = select.value;
  noteText.after(select);
}

async function publishNote() {
  if (!currentUser) return showMessage("noteMessage", "Please sign in first.");
  const text = $("noteText").value.trim();
  if (!text) return showMessage("noteMessage", "Write something for your Note.");
  if (text.length > 100) return showMessage("noteMessage", "Notes have a 100-character limit.");
  const button = $("publishNoteBtn");
  button.disabled = true;
  try {
    await addDoc(collection(db, "notes"), {
      uid: currentUser.uid, name: getName(), text,
      decoration: selectedNoteDecoration,
      createdAt: serverTimestamp(), expiresAt: tomorrow()
    });
    $("noteText").value = "";
    showMessage("noteMessage", "Note shared!");
    notify("Your Note is live!");
    await loadNotes();
  } catch (error) {
    showMessage("noteMessage", error.message);
  } finally { button.disabled = false; }
}
$("publishNoteBtn")?.addEventListener("click", publishNote);

async function loadNotes() {
  if (!currentUser) return;
  try {
    const snap = await getDocs(query(collection(db, "notes"), limit(100)));
    const container = $("notesList");
    container.innerHTML = "";
    const notes = snap.docs.map(d => d.data())
      .filter(n => {
        const expiry = n.expiresAt?.toMillis?.();
        return !expiry || expiry > Date.now();
      })
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    notes.forEach(note => {
      const item = document.createElement("div");
      const known = noteDecorations.some(d => d[0] === note.decoration);
      item.className = "note-card " + (known ? note.decoration : "note-lavender");
      const author = document.createElement("span");
      author.className = "note-author";
      author.textContent = note.name || "FUN User";
      const paragraph = document.createElement("p");
      paragraph.textContent = note.text || "";
      item.append(author, paragraph);
      container.append(item);
    });
    if (!notes.length) container.textContent = "No Notes yet.";
  } catch (error) { console.error("Notes:", error); }
}

// TAP SPARKLES
function installTapSparkles() {
  const symbols = ["✦", "✧", "✨", "⋆", "✴"];
  document.addEventListener("pointerdown", event => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const sparkle = document.createElement("span");
    sparkle.className = "fun-tap-sparkle";
    sparkle.textContent = symbols[Math.floor(Math.random() * symbols.length)];
    sparkle.style.left = `${event.clientX}px`;
    sparkle.style.top = `${event.clientY}px`;
    document.body.append(sparkle);
    setTimeout(() => sparkle.remove(), 800);
  }, { passive: true });
}

// STARTUP
installNoteStyles();
installNoteDecorationControl();
installTapSparkles();

onAuthStateChanged(auth, async user => {
  currentUser = user;
  if (!user) {
    snapListener?.();
    snapListener = null;
    return;
  }
  await Promise.all([loadSnapRecipients(), loadNotes()]);
  listenForReceivedSnaps();
});

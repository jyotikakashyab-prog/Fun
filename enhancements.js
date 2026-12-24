
import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, updateProfile } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, setDoc, addDoc, collection, getDocs,
  query, where, serverTimestamp, Timestamp, updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const app = getApp();
const auth = getAuth(app);
const db = getFirestore(app);
const $ = id => document.getElementById(id);

// Paste your existing ImgBB API key here.
// It must match the key used in app.js.
const IMGBB_API_KEY = "968f890c4e86fc8f28d91fe5d9f7886b";
const SPOTIFY_CLIENT_ID = "de8f0663b3cf41eab165294cebef49c9";

const SPOTIFY_REDIRECT_URI =
  "https://jyotikakashyab-prog.github.io/Fun/";

let signedInUser = null;
let selectedSnapFile = null;
let selectedProfileFile = null;
let currentCameraStream = null;
let activeCameraFacing = "environment";
let activeFilter = "none";
let cameraDestination = "snap";
let capturedBlob = null;
let flashOn = false;
let removePhotoRequested = false;
let knownUsers = [];

const filters = {
  none: { css: "none", label: "ORIGINAL" },
  warm: { css: "saturate(1.18) sepia(.18) brightness(1.06)", label: "WARM GLOW" },
  pink: { css: "saturate(1.15) hue-rotate(325deg) brightness(1.06)", label: "PINK GLOW" },
  cool: { css: "saturate(.9) hue-rotate(14deg) brightness(1.04)", label: "COOL TONE" },
  vintage: { css: "sepia(.42) contrast(.92) saturate(.82)", label: "VINTAGE" },
  mono: { css: "grayscale(1) contrast(1.08)", label: "BLACK & WHITE" },
  dream: { css: "brightness(1.12) saturate(1.12) blur(.25px)", label: "DREAM SOFT" },
  sepia: { css: "sepia(.85)", label: "SEPIA" }
};

function showToast(message) {
  const el = $("toast");
  if (!el) return;
  el.textContent = message;
  el.style.display = "block";
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => el.style.display = "none", 2800);
}

function safeText(el, value) {
  if (el) el.textContent = value || "";
}

function showModal(id, visible) {
  if ($(id)) $(id).hidden = !visible;
}

async function uploadToImgBB(file) {
  if (!IMGBB_API_KEY || IMGBB_API_KEY.includes("PASTE_")) {
    throw new Error("Add your ImgBB key in enhancements.js first.");
  }

  if (!file || !file.type.startsWith("image/")) {
    throw new Error("Choose an image file.");
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Choose an image smaller than 10 MB.");
  }

  const form = new FormData();
  form.append("image", file);

  const response = await fetch(
    `https://api.imgbb.com/1/upload?key=${encodeURIComponent(IMGBB_API_KEY)}`,
    { method: "POST", body: form }
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.error?.message || "Image upload failed.");
  }

  return result.data.display_url;
}

function setAvatar(el, photoURL, fallback) {
  if (!el) return;

  if (photoURL) {
    el.innerHTML = "";
    const img = document.createElement("img");
    img.src = photoURL;
    img.alt = "Profile picture";
    img.referrerPolicy = "no-referrer";
    el.appendChild(img);
  } else {
    el.textContent =
      (fallback || "F").trim().charAt(0).toUpperCase() || "F";
  }
}

async function refreshProfileUI() {
  if (!signedInUser) return;

  const snap = await getDocs(
    query(collection(db, "users"), where("uid", "==", signedInUser.uid))
  );

  const profile = snap.empty ? {} : snap.docs[0].data();
  const name = profile.name || signedInUser.displayName || "FUN User";

  safeText($("profileName"), name);
  safeText($("profileBio"), profile.bio || "");

  setAvatar(
    $("profileAvatar"),
    profile.photoURL || signedInUser.photoURL,
    name
  );

  decorateVisibleAvatars();
}

function decorateVisibleAvatars() {
  if (!signedInUser) return;

  document.querySelectorAll(".user-item").forEach(item => {
    const name = item.querySelector("strong")?.textContent?.trim();
    const person = knownUsers.find(
      u => (u.name || u.displayName || "FUN User") === name
    );

    if (person) {
      setAvatar(item.querySelector(".avatar"), person.photoURL, name);
    }
  });

  document.querySelectorAll(".post-card").forEach(card => {
    const name = card.querySelector(".post-author")?.textContent?.trim();

    const person = knownUsers.find(
      u => (u.name || u.displayName || "FUN User") === name
    );

    if (name === (signedInUser.displayName || "")) {
      setAvatar(
        card.querySelector(".post-head .avatar"),
        signedInUser.photoURL,
        name
      );
    } else if (person) {
      setAvatar(
        card.querySelector(".post-head .avatar"),
        person.photoURL,
        name
      );
    }
  });

  const otherPage = $("otherProfilePage");

  if (otherPage && !otherPage.hidden) {
    const email = $("otherEmail")?.textContent?.trim();
    const person = knownUsers.find(u => u.email === email);

    if (person) {
      setAvatar(
        $("otherAvatar"),
        person.photoURL,
        person.name || person.displayName || "U"
      );
      safeText($("otherBio"), person.bio || "");
    }
  }
}

async function loadRecipientOptions() {
  if (!signedInUser || !$("snapRecipient")) return;

  try {
    const snap = await getDocs(collection(db, "users"));

    knownUsers = snap.docs
      .map(d => ({ uid: d.id, ...d.data() }))
      .filter(u => u.uid !== signedInUser.uid);

    const select = $("snapRecipient");
    const previous = select.value;

    select.innerHTML = '<option value="">Choose a friend…</option>';

    knownUsers.forEach(user => {
      const option = document.createElement("option");
      option.value = user.uid;
      option.textContent =
        user.name || user.displayName || user.email || "FUN User";
      select.appendChild(option);
    });

    if (knownUsers.some(u => u.uid === previous)) {
      select.value = previous;
    }

    decorateVisibleAvatars();
  } catch (error) {
    console.error("Could not load Snap recipients", error);
  }
}

// CAMERA

async function stopCamera() {
  if (currentCameraStream) {
    currentCameraStream.getTracks().forEach(track => track.stop());
  }

  currentCameraStream = null;

  if ($("cameraVideo")) {
    $("cameraVideo").srcObject = null;
  }
}

async function openCamera(destination = "snap") {
  cameraDestination = destination;
  activeFilter = "none";
  capturedBlob = null;

  if ($("cameraImagePreview")) $("cameraImagePreview").hidden = true;
  if ($("cameraVideo")) $("cameraVideo").hidden = false;
  if ($("cameraRetake")) $("cameraRetake").hidden = true;
  if ($("cameraUsePhoto")) $("cameraUsePhoto").hidden = true;
  if ($("cameraCapture")) $("cameraCapture").hidden = false;

  showModal("cameraModal", true);
  setFilter("none");
  await startCamera();
}

async function startCamera() {
  await stopCamera();

  const video = $("cameraVideo");
  const hint = $("cameraHint");

  if (!navigator.mediaDevices?.getUserMedia) {
    safeText(hint, "Camera unavailable. Please use Gallery.");
    return;
  }

  try {
    currentCameraStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: activeCameraFacing },
        width: { ideal: 1280 },
        height: { ideal: 1600 }
      }
    });

    video.srcObject = currentCameraStream;
    video.hidden = false;

    if (hint) hint.hidden = true;

    await video.play();
  } catch (error) {
    safeText(
      hint,
      error.name === "NotAllowedError"
        ? "Camera permission blocked. Allow camera access or use Gallery."
        : "Couldn't start the camera. Try Gallery instead."
    );

    if (hint) hint.hidden = false;
  }
}

function setFilter(name) {
  activeFilter = filters[name] ? name : "none";

  const filter = filters[activeFilter];

  if ($("cameraVideo")) {
    $("cameraVideo").style.filter = filter.css;
  }

  if ($("cameraImagePreview")) {
    $("cameraImagePreview").style.filter = filter.css;
  }

  safeText($("cameraFilterName"), filter.label);

  document.querySelectorAll(".filter-chip").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.filter === activeFilter
    );
  });
}

function capturePhoto() {
  const video = $("cameraVideo");

  if (!currentCameraStream || !video || !video.videoWidth) {
    showToast("Start the camera first, or choose a photo from Gallery.");
    return;
  }

  const canvas = $("cameraCanvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  const context = canvas.getContext("2d");
  context.filter = filters[activeFilter].css;

  if (activeCameraFacing === "user") {
    context.translate(canvas.width, 0);
    context.scale(-1, 1);
  }

  context.drawImage(video, 0, 0, canvas.width, canvas.height);

  canvas.toBlob(blob => {
    if (!blob) {
      showToast("Couldn't capture this photo.");
      return;
    }

    capturedBlob = blob;

    $("cameraImagePreview").src = URL.createObjectURL(blob);
    $("cameraImagePreview").style.filter = "none";
    $("cameraImagePreview").hidden = false;
    $("cameraVideo").hidden = true;

    $("cameraCapture").hidden = true;
    $("cameraRetake").hidden = false;
    $("cameraUsePhoto").hidden = false;

    safeText($("cameraModeLabel"), "PHOTO PREVIEW");
  }, "image/jpeg", 0.92);
}

function showSnapPreview(file) {
  const img = $("snapPreview");
  const placeholder = $("snapPreviewWrap")?.querySelector(".snap-placeholder");

  if (placeholder) placeholder.hidden = true;

  if (img) {
    img.src = URL.createObjectURL(file);
    img.hidden = false;
  }
}

function clearSnapPhoto() {
  selectedSnapFile = null;

  if ($("snapFile")) $("snapFile").value = "";

  if ($("snapPreview")) {
    $("snapPreview").src = "";
    $("snapPreview").hidden = true;
  }

  const placeholder = $("snapPreviewWrap")?.querySelector(".snap-placeholder");

  if (placeholder) placeholder.hidden = false;
}

function showProfilePhotoPreview(file) {
  const preview = $("editAvatarPreview");
  if (!preview) return;

  setAvatar(
    preview,
    URL.createObjectURL(file),
    signedInUser?.displayName || "F"
  );
}

function useCameraPhoto() {
  if (!capturedBlob) return;

  const file = new File(
    [capturedBlob],
    `fun-${Date.now()}.jpg`,
    { type: "image/jpeg" }
  );

  if (cameraDestination === "profile") {
    selectedProfileFile = file;
    removePhotoRequested = false;
    showProfilePhotoPreview(file);
  } else if (cameraDestination === "story") {
    const transfer = new DataTransfer();
    transfer.items.add(file);
    $("storyFile").files = transfer.files;
    $("storyFile").dispatchEvent(
      new Event("change", { bubbles: true })
    );
  } else {
    selectedSnapFile = file;
    showSnapPreview(file);
  }

  closeCamera();

  showToast(
    cameraDestination === "profile"
      ? "Profile photo selected."
      : cameraDestination === "story"
      ? "Photo added to your Moment."
      : "Snap photo ready!"
  );
}

async function closeCamera() {
  await stopCamera();
  showModal("cameraModal", false);
}

// Camera buttons

$("cameraClose")?.addEventListener("click", closeCamera);
$("cameraCapture")?.addEventListener("click", capturePhoto);
$("cameraUsePhoto")?.addEventListener("click", useCameraPhoto);

$("cameraRetake")?.addEventListener("click", () => {
  capturedBlob = null;
  $("cameraImagePreview").hidden = true;
  $("cameraVideo").hidden = false;
  $("cameraCapture").hidden = false;
  $("cameraRetake").hidden = true;
  $("cameraUsePhoto").hidden = true;

  safeText($("cameraModeLabel"), "LIVE FILTER STUDIO");
});

$("cameraFlip")?.addEventListener("click", async () => {
  activeCameraFacing =
    activeCameraFacing === "environment" ? "user" : "environment";

  await startCamera();
});

$("cameraFlash")?.addEventListener("click", async () => {
  flashOn = !flashOn;

  const track = currentCameraStream?.getVideoTracks?.()[0];

  if (track && track.getCapabilities?.().torch) {
    try {
      await track.applyConstraints({
        advanced: [{ torch: flashOn }]
      });
    } catch {
      showToast("Flash could not be switched on.");
    }
  } else {
    showToast("Flash is not supported by this camera.");
    flashOn = false;
  }
});

$("cameraGallery")?.addEventListener("click", () => {
  $("cameraGalleryInput").click();
});

$("cameraGalleryInput")?.addEventListener("change", event => {
  const file = event.target.files?.[0];
  if (!file) return;

  if (cameraDestination === "profile") {
    selectedProfileFile = file;
    showProfilePhotoPreview(file);
  } else if (cameraDestination === "story") {
    const transfer = new DataTransfer();
    transfer.items.add(file);
    $("storyFile").files = transfer.files;
    $("storyFile").dispatchEvent(
      new Event("change", { bubbles: true })
    );
  } else {
    selectedSnapFile = file;
    showSnapPreview(file);
  }

  closeCamera();
  event.target.value = "";
});

document.querySelectorAll(".filter-chip").forEach(button => {
  button.addEventListener("click", () => {
    setFilter(button.dataset.filter);
  });
});

$("snapCameraBtn")?.addEventListener("click", () => {
  openCamera("snap");
});

$("storyCameraBtn")?.addEventListener("click", event => {
  event.preventDefault();
  event.stopImmediatePropagation();
  openCamera("story");
}, true);

$("storyGalleryBtn")?.addEventListener("click", () => {
  $("storyFile").click();
});

$("snapFile")?.addEventListener("change", event => {
  const file = event.target.files?.[0];

  if (file) {
    selectedSnapFile = file;
    showSnapPreview(file);
  }
});

$("snapClearBtn")?.addEventListener("click", clearSnapPhoto);

// SEND SNAP

$("sendSnapBtn")?.addEventListener("click", async event => {
  event.preventDefault();
  event.stopImmediatePropagation();

  if (!signedInUser) {
    return showToast("Please log in first.");
  }

  const to = $("snapRecipient")?.value;
  const friend = knownUsers.find(u => u.uid === to);
  const text = $("snapText")?.value?.trim() || "";

  if (!friend) return showToast("Choose a friend first.");

  if (!text && !selectedSnapFile) {
    return showToast("Take a photo or write a message first.");
  }

  const button = $("sendSnapBtn");
  button.disabled = true;
  button.textContent = "Sending…";

  try {
    const mediaUrl = selectedSnapFile
      ? await uploadToImgBB(selectedSnapFile)
      : "";

    await addDoc(collection(db, "snaps"), {
      from: signedInUser.uid,
      fromName: signedInUser.displayName || "FUN User",
      to: friend.uid,
      toName: friend.name || friend.displayName || "FUN User",
      text,
      mediaUrl,
      status: "sent",
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromMillis(
        Date.now() + 24 * 60 * 60 * 1000
      )
    });

    clearSnapPhoto();
    $("snapText").value = "";
    $("snapRecipient").value = "";

    showToast("Your Snap has been sent!");
  } catch (error) {
    showToast("Snap failed: " + error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Send Snap ↗";
  }
}, true);

// PROFILE EDITOR

async function openProfileEditor() {
  if (!signedInUser) return;

  try {
    const snap = await getDocs(
      query(collection(db, "users"), where("uid", "==", signedInUser.uid))
    );

    const profile = snap.empty ? {} : snap.docs[0].data();

    $("editDisplayName").value =
      profile.name || signedInUser.displayName || "";

    $("editUsername").value = profile.username || "";
    $("editBio").value = profile.bio || "";

    selectedProfileFile = null;
    removePhotoRequested = false;

    setAvatar(
      $("editAvatarPreview"),
      profile.photoURL || signedInUser.photoURL,
      profile.name || signedInUser.displayName || "F"
    );

    safeText($("profileEditMessage"), "");
    showModal("profileEditModal", true);
  } catch (error) {
    showToast(error.message);
  }
}

$("editProfileBtn")?.addEventListener("click", event => {
  event.preventDefault();
  event.stopImmediatePropagation();
  openProfileEditor();
}, true);

$("profileEditClose")?.addEventListener("click", () => {
  showModal("profileEditModal", false);
});

$("chooseProfilePhoto")?.addEventListener("click", () => {
  $("profilePhotoInput").click();
});

$("takeProfilePhoto")?.addEventListener("click", () => {
  openCamera("profile");
});

$("removeProfilePhoto")?.addEventListener("click", () => {
  selectedProfileFile = null;
  removePhotoRequested = true;

  if ($("profilePhotoInput")) {
    $("profilePhotoInput").value = "";
  }

  setAvatar(
    $("editAvatarPreview"),
    "",
    $("editDisplayName").value || "F"
  );
});

$("profilePhotoInput")?.addEventListener("change", event => {
  const file = event.target.files?.[0];

  if (file) {
    selectedProfileFile = file;
    removePhotoRequested = false;
    showProfilePhotoPreview(file);
  }
});

$("saveProfileBtn")?.addEventListener("click", async () => {
  if (!signedInUser) return;

  const name = $("editDisplayName").value.trim();
  const username = $("editUsername").value
    .trim()
    .replace(/^@/, "")
    .toLowerCase();

  const bio = $("editBio").value.trim();

  if (!name) {
    return safeText(
      $("profileEditMessage"),
      "Please enter a display name."
    );
  }

  if (username && !/^[a-z0-9._]{3,24}$/.test(username)) {
    return safeText(
      $("profileEditMessage"),
      "Username must be 3–24 characters: letters, numbers, dots or underscores."
    );
  }

  const button = $("saveProfileBtn");
  button.disabled = true;
  button.textContent = "Saving…";

  try {
    let photoURL = signedInUser.photoURL || "";

    if (selectedProfileFile) {
      photoURL = await uploadToImgBB(selectedProfileFile);
    }

    if (removePhotoRequested) {
      photoURL = "";
    }

    await updateProfile(signedInUser, {
      displayName: name,
      photoURL: photoURL || null
    });

    await setDoc(
      doc(db, "users", signedInUser.uid),
      {
        uid: signedInUser.uid,
        name,
        username,
        bio,
        photoURL,
        email: signedInUser.email || "",
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );

    await signedInUser.reload();
    signedInUser = auth.currentUser;

    safeText($("profileName"), name);
    safeText($("profileBio"), bio);
    setAvatar($("profileAvatar"), photoURL, name);

    showModal("profileEditModal", false);
    showToast("Your profile has been updated!");

    await loadRecipientOptions();
    decorateVisibleAvatars();
  } catch (error) {
    safeText($("profileEditMessage"), error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Save changes";
  }
});

// OPEN RECEIVED SNAP

$("receivedSnaps")?.addEventListener("click", async event => {
  const button = event.target.closest("button");
  if (!button) return;

  event.preventDefault();
  event.stopImmediatePropagation();

  if (!signedInUser) return;

  const card = button.closest(".snap-item");
  const senderName =
    card?.querySelector("strong")?.textContent || "A friend";

  try {
    const q = query(
      collection(db, "snaps"),
      where("to", "==", signedInUser.uid),
      where("status", "in", ["sent", "delivered"])
    );

    const snaps = await getDocs(q);

    const chosen = snaps.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .filter(s => (s.fromName || "Friend") === senderName)
      .filter(s => {
        const expiry = s.expiresAt?.toMillis?.();
        return !expiry || expiry > Date.now();
      })
      .sort((a, b) =>
        (b.createdAt?.toMillis?.() || 0) -
        (a.createdAt?.toMillis?.() || 0)
      )[0];

    if (!chosen) {
      return showToast("This Snap is no longer available.");
    }

    await updateDoc(doc(db, "snaps", chosen.id), {
      status: "opened",
      openedAt: serverTimestamp()
    });

    const content = $("snapViewerContent");
    content.innerHTML = "";

    if (chosen.mediaUrl) {
      const img = document.createElement("img");
      img.src = chosen.mediaUrl;
      img.alt = "Opened Snap";
      content.appendChild(img);
    }

    if (chosen.text) {
      const p = document.createElement("p");
      p.textContent = chosen.text;
      content.appendChild(p);
    }

    if (!chosen.mediaUrl && !chosen.text) {
      content.textContent = `${senderName} sent you a Snap.`;
    }

    showModal("snapViewer", true);
  } catch (error) {
    showToast(error.message);
  }
}, true);

$("snapViewerClose")?.addEventListener("click", () => {
  showModal("snapViewer", false);
});

$("backToExplore")?.addEventListener("click", () => {
  setTimeout(decorateVisibleAvatars, 100);
});

// LOGIN STATE

onAuthStateChanged(auth, async user => {
  signedInUser = user;

  if (!user) {
    await stopCamera();
    return;
  }

  await loadRecipientOptions();
  await refreshProfileUI();
});

// Update avatar display when app.js redraws content.
const observer = new MutationObserver(() => {
  if (signedInUser) decorateVisibleAvatars();
});

observer.observe(document.body, {
  childList: true,
  subtree: true
});

// Stop camera when leaving the page.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopCamera();
});

console.log("FUN camera and profile studio ready ✨");

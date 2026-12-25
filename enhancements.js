import {
  initializeApp,
  getApps
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  addDoc,
  collection,
  getDocs,
  query,
  where,
  onSnapshot,
  updateDoc,
  Timestamp,
  serverTimestamp,
  limit
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyALGaQ-Q3whTl3J69CvlkPWrM4Eg_nfcYY",
  authDomain: "fun-social-8a28f.firebaseapp.com",
  projectId: "fun-social-8a28f",
  storageBucket: "fun-social-8a28f.firebasestorage.app",
  messagingSenderId: "1093626693945",
  appId: "1:1093626693945:web:ea07b7d326edc99f5d80e8"
};

const app = getApps().length
  ? getApps()[0]
  : initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);
const $ = id => document.getElementById(id);

// Use the SAME ImgBB key as app.js.
const IMGBB_API_KEY = "f09ae9bd754027fabf645c21f8b2c199";

// Spotify application settings
const SPOTIFY_CLIENT_ID = "de8f0663b3cf41eab165294cebef49c9";
const SPOTIFY_REDIRECT_URI =
  "https://jyotikakashyab-prog.github.io/Fun/";
const SPOTIFY_NOTE_DRAFT_KEY = "fun_spotify_note_draft";
const SPOTIFY_REFRESH_TOKEN_KEY = "fun_spotify_refresh_token";

let currentUser = null;
let cameraStream = null;
let cameraFacing = "user";
let cameraDestination = "snap";
let capturedBlob = null;
let selectedTrack = null;
let spotifyToken = null;
let snapListener = null;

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

let currentFilter = "none";

function notify(text) {
  const el = $("toast");
  if (!el) {
    alert(text);
    return;
  }

  el.textContent = text;
  el.style.display = "block";
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => el.style.display = "none", 2800);
}

function showMessage(id, text) {
  if ($(id)) $(id).textContent = text;
}

function escapeText(text = "") {
  return String(text).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

function getName() {
  return currentUser?.displayName || "FUN User";
}

async function uploadImage(file) {
  if (!file || !file.type.startsWith("image/")) {
    throw new Error("Please select an image.");
  }

  if (!IMGBB_API_KEY || IMGBB_API_KEY.includes("PASTE_")) {
    throw new Error("Add your ImgBB key in enhancements.js.");
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Image must be smaller than 10 MB.");
  }

  const form = new FormData();
  form.append("image", file);

  const response = await fetch(
    `https://api.imgbb.com/1/upload?key=${encodeURIComponent(IMGBB_API_KEY)}`,
    { method: "POST", body: form }
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.error?.message || "Upload failed.");
  }

  return result.data.display_url;
}

function setAvatarPreview(url) {
  const preview = $("editAvatarPreview");
  if (!preview) return;

  preview.innerHTML = url
    ? `<img src="${escapeText(url)}" alt="Profile photo">`
    : "No photo";
}

// --------------------------------------------------
// PROFILE EDITING
// --------------------------------------------------

let newProfilePhoto = null;
let removePhoto = false;

async function openProfileEditor() {
  if (!currentUser) return;

  try {
    const snap = await getDoc(doc(db, "users", currentUser.uid));
    const profile = snap.exists() ? snap.data() : {};

    $("editDisplayName").value =
      profile.name || currentUser.displayName || "";

    $("editUsername").value = profile.username || "";
    $("editBio").value = profile.bio || "";

    newProfilePhoto = null;
    removePhoto = false;

    setAvatarPreview(profile.photoURL || currentUser.photoURL || "");

    $("profileEditModal").hidden = false;
    showMessage("profileEditMessage", "");
  } catch (error) {
    notify(error.message);
  }
}

$("editProfileBtn")?.addEventListener("click", openProfileEditor);

$("profileEditClose")?.addEventListener("click", () => {
  $("profileEditModal").hidden = true;
});

$("chooseProfilePhoto")?.addEventListener("click", () => {
  $("profilePhotoInput").click();
});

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
  const name = $("editDisplayName").value.trim();
  const username = $("editUsername").value.trim().replace(/^@/, "");
  const bio = $("editBio").value.trim();
  const button = $("saveProfileBtn");

  if (!name) {
    return showMessage("profileEditMessage", "Enter your name.");
  }

  if (username && !/^[a-zA-Z0-9._]{3,20}$/.test(username)) {
    return showMessage(
      "profileEditMessage",
      "Username must be 3–20 characters (letters, numbers, . or _)."
    );
  }

  button.disabled = true;
  showMessage("profileEditMessage", "Saving profile...");

  try {
    const ref = doc(db, "users", currentUser.uid);
    const snap = await getDoc(ref);
    const oldData = snap.exists() ? snap.data() : {};

    let photoURL = oldData.photoURL || currentUser.photoURL || "";

    if (newProfilePhoto) {
      photoURL = await uploadImage(newProfilePhoto);
    }

    if (removePhoto) photoURL = "";

    await updateProfile(currentUser, {
      displayName: name,
      photoURL: photoURL || null
    });

    await setDoc(ref, {
      uid: currentUser.uid,
      name,
      displayName: name,
      username,
      bio,
      photoURL,
      email: currentUser.email || "",
      updatedAt: serverTimestamp()
    }, { merge: true });

    $("profileEditModal").hidden = true;

    $("profileName").textContent = name;
    $("profileBio").textContent = bio;

    if ($("profileAvatar")) {
      $("profileAvatar").innerHTML = photoURL
        ? `<img src="${escapeText(photoURL)}" alt="Profile">`
        : name.charAt(0).toUpperCase();
    }

    notify("Profile updated!");
  } catch (error) {
    showMessage("profileEditMessage", error.message);
  } finally {
    button.disabled = false;
  }
});

// --------------------------------------------------
// CAMERA
// --------------------------------------------------

async function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }

  if ($("cameraVideo")) $("cameraVideo").srcObject = null;
}

async function openCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    notify("Camera is unavailable. Use the gallery instead.");
    return;
  }

  $("cameraModal").hidden = false;
  $("cameraImagePreview").hidden = true;
  $("cameraVideo").hidden = false;
  $("cameraRetake").hidden = true;
  $("cameraUsePhoto").hidden = true;

  try {
    await stopCamera();

    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: cameraFacing,
        width: { ideal: 1280 },
        height: { ideal: 1280 }
      },
      audio: false
    });

    $("cameraVideo").srcObject = cameraStream;
    $("cameraVideo").style.filter = filters[currentFilter];
    $("cameraHint").textContent = "Ready to capture!";
  } catch (error) {
    $("cameraHint").textContent =
      "Camera permission denied or camera unavailable. Try the gallery.";
    console.error(error);
  }
}

function closeCamera() {
  stopCamera();
  $("cameraModal").hidden = true;
  capturedBlob = null;
}

$("cameraClose")?.addEventListener("click", closeCamera);

$("snapCameraBtn")?.addEventListener("click", () => {
  cameraDestination = "snap";
  openCamera();
});

$("storyCameraBtn")?.addEventListener("click", () => {
  cameraDestination = "story";
  openCamera();
});

$("takeProfilePhoto")?.addEventListener("click", () => {
  cameraDestination = "profile";
  openCamera();
});

$("cameraFlip")?.addEventListener("click", async () => {
  cameraFacing = cameraFacing === "user" ? "environment" : "user";
  await openCamera();
});

$("cameraFlash")?.addEventListener("click", () => {
  notify("Flash depends on your device camera support.");
});

$("filterStrip")?.addEventListener("click", event => {
  const chip = event.target.closest(".filter-chip");
  if (!chip) return;

  currentFilter = chip.dataset.filter || "none";

  $("cameraVideo").style.filter = filters[currentFilter];
  $("cameraImagePreview").style.filter = filters[currentFilter];

  $("cameraFilterName").textContent =
    currentFilter.charAt(0).toUpperCase() + currentFilter.slice(1);

  document.querySelectorAll(".filter-chip").forEach(button => {
    button.classList.toggle("active", button === chip);
  });
});

$("cameraCapture")?.addEventListener("click", () => {
  const video = $("cameraVideo");
  const canvas = $("cameraCanvas");

  if (!video.videoWidth) {
    return notify("Camera is not ready.");
  }

  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  const context = canvas.getContext("2d");
  context.filter = filters[currentFilter];
  context.drawImage(video, 0, 0, canvas.width, canvas.height);

  canvas.toBlob(blob => {
    if (!blob) return notify("Could not capture photo.");

    capturedBlob = blob;
    $("cameraImagePreview").src = URL.createObjectURL(blob);
    $("cameraImagePreview").hidden = false;
    $("cameraVideo").hidden = true;
    $("cameraRetake").hidden = false;
    $("cameraUsePhoto").hidden = false;
    $("cameraHint").textContent = "Photo captured!";
  }, "image/jpeg", 0.9);
});

$("cameraRetake")?.addEventListener("click", () => {
  capturedBlob = null;
  $("cameraImagePreview").hidden = true;
  $("cameraVideo").hidden = false;
  $("cameraRetake").hidden = true;
  $("cameraUsePhoto").hidden = true;
  $("cameraHint").textContent = "Take another photo.";
});

$("cameraGallery")?.addEventListener("click", () => {
  $("cameraGalleryInput").click();
});

$("cameraGalleryInput")?.addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    notify("Choose an image file.");
    return;
  }

  capturedBlob = file;
  $("cameraImagePreview").src = URL.createObjectURL(file);
  $("cameraImagePreview").hidden = false;
  $("cameraVideo").hidden = true;
  $("cameraRetake").hidden = false;
  $("cameraUsePhoto").hidden = false;
  $("cameraHint").textContent = "Gallery photo selected.";
});

$("cameraUsePhoto")?.addEventListener("click", async () => {
  if (!capturedBlob) return;

  const button = $("cameraUsePhoto");
  button.disabled = true;

  try {
    const file = new File(
      [capturedBlob],
      "fun-camera.jpg",
      { type: "image/jpeg" }
    );

    if (cameraDestination === "profile") {
      newProfilePhoto = file;
      removePhoto = false;
      setAvatarPreview(URL.createObjectURL(file));

      $("profileEditModal").hidden = false;
      closeCamera();
      return;
    }

    const mediaUrl = await uploadImage(file);

    if (cameraDestination === "story") {
      await addDoc(collection(db, "stories"), {
        uid: currentUser.uid,
        author: getName(),
        mediaUrl,
        createdAt: serverTimestamp(),
        expiresAt: Timestamp.fromDate(
          new Date(Date.now() + 24 * 60 * 60 * 1000)
        )
      });

      notify("Story shared!");
    } else {
      $("snapPreview").src = mediaUrl;
      $("snapPreviewWrap").hidden = false;
      $("snapPreview").dataset.mediaUrl = mediaUrl;
      notify("Snap photo ready. Choose a friend and send it.");
    }

    closeCamera();
  } catch (error) {
    notify(error.message);
  } finally {
    button.disabled = false;
  }
});

$("snapFile")?.addEventListener("change", async event => {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const url = await uploadImage(file);
    $("snapPreview").src = url;
    $("snapPreview").dataset.mediaUrl = url;
    $("snapPreviewWrap").hidden = false;
    notify("Snap photo ready!");
  } catch (error) {
    notify(error.message);
  }
});

$("snapClearBtn")?.addEventListener("click", () => {
  $("snapPreview").src = "";
  $("snapPreview").dataset.mediaUrl = "";
  $("snapPreviewWrap").hidden = true;
  $("snapText").value = "";
  $("snapFile").value = "";
});

// --------------------------------------------------
// SNAP RECIPIENTS AND SENDING
// --------------------------------------------------

async function loadSnapRecipients() {
  if (!currentUser) return;

  try {
    const snap = await getDocs(collection(db, "users"));
    const select = $("snapRecipient");

    select.innerHTML = '<option value="">Choose a friend</option>';

    snap.docs.forEach(d => {
      if (d.id === currentUser.uid) return;

      const user = d.data();
      const option = document.createElement("option");
      option.value = d.id;
      option.textContent =
        user.name || user.username || user.email || "FUN User";

      select.appendChild(option);
    });
  } catch (error) {
    console.error("Recipient loading:", error);
  }
}

$("sendSnapBtn")?.addEventListener("click", async () => {
  const to = $("snapRecipient").value;
  const text = $("snapText").value.trim();
  const mediaUrl = $("snapPreview").dataset.mediaUrl || "";

  if (!currentUser) {
    return showMessage("snapMessage", "Please sign in before sending a Snap.");
  }

  if (!to) return showMessage("snapMessage", "Choose a friend first.");

  if (!text && !mediaUrl) {
    return showMessage("snapMessage", "Add a photo or message.");
  }

  const button = $("sendSnapBtn");
  button.disabled = true;
  showMessage("snapMessage", "Sending Snap...");

  try {
    let recipientData = {};
    try {
      const recipient = await getDoc(doc(db, "users", to));
      if (recipient.exists()) recipientData = recipient.data();
    } catch (recipientError) {
      console.warn("Could not load Snap recipient details:", recipientError);
    }

    await addDoc(collection(db, "snaps"), {
      from: currentUser.uid,
      fromName: getName(),
      to,
      toName: recipientData.name || "FUN User",
      text,
      mediaUrl,
      status: "sent",
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromDate(
        new Date(Date.now() + 24 * 60 * 60 * 1000)
      )
    });

    $("snapText").value = "";
    $("snapPreview").src = "";
    $("snapPreview").dataset.mediaUrl = "";
    $("snapPreviewWrap").hidden = true;
    $("snapFile").value = "";

    showMessage("snapMessage", "Snap sent!");
    notify("Snap sent!");
  } catch (error) {
    const redact = value => String(value).replace(
      /\b(api[_-]?key|key|access[_-]?token|refresh[_-]?token|id[_-]?token|token|password|passwd|secret|client[_-]?secret|authorization)\b\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^&\s,;]+)/gi,
      "$1=[REDACTED]"
    ).replace(/\bBearer\s+\S+/gi, "Bearer [REDACTED]")
      .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, "[REDACTED_API_KEY]");

    const seen = new Set();
    const errorChain = [];
    let currentError = error;

    while (currentError != null) {
      if (typeof currentError === "object") {
        if (seen.has(currentError)) break;
        seen.add(currentError);
      }
      errorChain.push(currentError);
      currentError = typeof currentError === "object"
        ? currentError.cause
        : null;
    }

    const rootError = errorChain[0];
    const errorName = typeof rootError?.name === "string"
      ? rootError.name
      : "Unknown";
    const errorMessage = typeof rootError?.message === "string"
      ? rootError.message
      : String(rootError ?? "Unknown error");
    const firebaseError = errorChain.find(candidate =>
      typeof candidate?.code === "string"
    );
    const details = [
      `Error name: ${redact(errorName)}`,
      ...(firebaseError
        ? [`Firebase error code: ${redact(firebaseError.code)}`]
        : []),
      `Error message: ${redact(errorMessage)}`,
      errorChain.length > 1
        ? `Error cause:\n${errorChain.slice(1).map((cause, index) => {
            const causeName = typeof cause?.name === "string"
              ? cause.name
              : "Unknown";
            const causeMessage = typeof cause?.message === "string"
              ? cause.message
              : String(cause);
            const causeStack = typeof cause?.stack === "string"
              ? `\n${cause.stack}`
              : "";
            return `Cause ${index + 1}: ${causeName}: ${causeMessage}${causeStack}`;
          }).map(redact).join("\n\n")}`
        : "Error cause: (not available)",
      typeof rootError?.stack === "string"
        ? `Stack trace:\n${redact(rootError.stack)}`
        : "Stack trace: (not available)"
    ];

    const message = $("snapMessage");
    if (message) {
      message.style.whiteSpace = "pre-wrap";
      message.style.overflowWrap = "anywhere";
      message.style.maxHeight = "50vh";
      message.style.overflowY = "auto";
      message.textContent = details.join("\n\n");
    }
  } finally {
    button.disabled = false;
  }
});

// --------------------------------------------------
// RECEIVED SNAP VIEWER
// --------------------------------------------------

function listenForReceivedSnaps() {
  if (!currentUser) return;

  if (snapListener) snapListener();

  snapListener = onSnapshot(
    query(
      collection(db, "snaps"),
      where("to", "==", currentUser.uid)
    ),
    snapshot => {
      const container = $("receivedSnaps");
      if (!container) return;

      container.innerHTML = "";

      const available = snapshot.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(s => {
          const expiry = s.expiresAt?.toMillis?.();
          return s.status !== "opened" &&
            (!expiry || expiry > Date.now());
        })
        .sort((a, b) =>
          (b.createdAt?.toMillis?.() || 0) -
          (a.createdAt?.toMillis?.() || 0)
        );

      available.forEach(snap => {
        const button = document.createElement("button");
        button.className = "user-item snap-item";
        button.textContent = `📸 ${snap.fromName || "Friend"} sent a Snap`;
        button.addEventListener("click", () => openReceivedSnap(snap));
        container.appendChild(button);
      });

      if (!available.length) {
        container.textContent = "No new Snaps.";
      }
    },
    error => console.error("Snap listener:", error)
  );
}

async function openReceivedSnap(snap) {
  const viewer = $("snapViewer");
  const content = $("snapViewerContent");

  if (!viewer || !content) return;

  try {
    // Mark as opened so it is no longer available in the app.
    await updateDoc(doc(db, "snaps", snap.id), {
      status: "opened"
    });

    content.innerHTML = "";

    const heading = document.createElement("h3");
    heading.textContent = `Snap from ${snap.fromName || "Friend"}`;
    content.appendChild(heading);

    if (snap.mediaUrl) {
      const image = document.createElement("img");
      image.src = snap.mediaUrl;
      image.alt = "Snap";
      image.style.maxWidth = "100%";
      image.style.borderRadius = "16px";
      content.appendChild(image);
    }

    if (snap.text) {
      const paragraph = document.createElement("p");
      paragraph.textContent = snap.text;
      content.appendChild(paragraph);
    }

    viewer.hidden = false;
  } catch (error) {
    notify(error.message);
  }
}

$("snapViewerClose")?.addEventListener("click", () => {
  $("snapViewer").hidden = true;
  $("snapViewerContent").innerHTML = "";
});

// --------------------------------------------------
// SPOTIFY PKCE AUTHENTICATION
// --------------------------------------------------

function base64URL(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function createSpotifyLogin() {
  const random = crypto.getRandomValues(new Uint8Array(64));
  const verifier = base64URL(random);

  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier)
  );

  const challenge = base64URL(digest);

  localStorage.setItem("fun_spotify_verifier", verifier);

  const params = new URLSearchParams({
    client_id: SPOTIFY_CLIENT_ID,
    response_type: "code",
    redirect_uri: SPOTIFY_REDIRECT_URI,
    code_challenge_method: "S256",
    code_challenge: challenge,
    scope: "user-read-private"
  });

  window.location.href =
    "https://accounts.spotify.com/authorize?" + params.toString();
}

function saveSpotifyToken(data, previousRefreshToken = null) {
  if (!data.access_token) {
    throw new Error("Spotify did not return an access token.");
  }

  spotifyToken = data.access_token;
  localStorage.setItem("fun_spotify_token", spotifyToken);
  localStorage.setItem(
    "fun_spotify_expiry",
    String(Date.now() + data.expires_in * 1000)
  );

  const refreshToken = data.refresh_token || previousRefreshToken;
  if (refreshToken) {
    localStorage.setItem(SPOTIFY_REFRESH_TOKEN_KEY, refreshToken);
  }
}

function clearSpotifyTokens() {
  spotifyToken = null;
  localStorage.removeItem("fun_spotify_token");
  localStorage.removeItem("fun_spotify_expiry");
  localStorage.removeItem(SPOTIFY_REFRESH_TOKEN_KEY);
}

async function exchangeSpotifyCode() {
  const params = new URLSearchParams(location.search);
  const code = params.get("code");

  if (!code) {
    const authError = params.get("error");
    if (authError) {
      history.replaceState({}, document.title, location.pathname);
      showMessage("spotifyMessage", `Spotify authorization failed: ${authError}`);
      $("spotifyModal").hidden = false;
    }
    return;
  }

  const verifier = localStorage.getItem("fun_spotify_verifier");
  if (!verifier) {
    history.replaceState({}, document.title, location.pathname);
    showMessage("spotifyMessage", "Spotify sign-in expired. Please try again.");
    $("spotifyModal").hidden = false;
    return;
  }

  try {
    const response = await fetch(
      "https://accounts.spotify.com/api/token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          client_id: SPOTIFY_CLIENT_ID,
          grant_type: "authorization_code",
          code,
          redirect_uri: SPOTIFY_REDIRECT_URI,
          code_verifier: verifier
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error_description || "Spotify login failed.");
    }

    saveSpotifyToken(data);
    localStorage.removeItem("fun_spotify_verifier");

    history.replaceState({}, document.title, location.pathname);
    $("spotifyModal").hidden = false;
    notify("Spotify connected!");
  } catch (error) {
    showMessage("spotifyMessage", error.message);
    $("spotifyModal").hidden = false;
  }
}

async function getSpotifyToken() {
  const savedToken = localStorage.getItem("fun_spotify_token");
  const expiry = Number(localStorage.getItem("fun_spotify_expiry") || 0);

  if (savedToken && Date.now() < expiry - 60000) {
    spotifyToken = savedToken;
    return savedToken;
  }

  const refreshToken = localStorage.getItem(SPOTIFY_REFRESH_TOKEN_KEY);
  if (!refreshToken) {
    clearSpotifyTokens();
    return null;
  }

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      client_id: SPOTIFY_CLIENT_ID,
      grant_type: "refresh_token",
      refresh_token: refreshToken
    })
  });
  const data = await response.json();

  if (!response.ok) {
    if (response.status === 400 || response.status === 401) {
      clearSpotifyTokens();
      return null;
    }
    throw new Error(data.error_description || "Could not refresh Spotify.");
  }

  saveSpotifyToken(data, refreshToken);
  return spotifyToken;
}

$("openSpotifySearch")?.addEventListener("click", async () => {
  try {
    if (!await getSpotifyToken()) {
      localStorage.setItem(
        SPOTIFY_NOTE_DRAFT_KEY,
        $("noteText").value
      );
      await createSpotifyLogin();
      return;
    }

    $("spotifyModal").hidden = false;
  } catch (error) {
    showMessage("spotifyMessage", error.message);
    $("spotifyModal").hidden = false;
  }
});

$("spotifyClose")?.addEventListener("click", () => {
  $("spotifyModal").hidden = true;
});

async function searchSpotify() {
  const term = $("spotifySearchInput").value.trim();
  if (!term) return;

  try {
    if (!await getSpotifyToken()) {
      return showMessage("spotifyMessage", "Connect Spotify first.");
    }

    showMessage("spotifyMessage", "Searching...");
    $("spotifyResults").innerHTML = "";

    const response = await fetch(
      "https://api.spotify.com/v1/search?" +
      new URLSearchParams({
        q: term,
        type: "track",
        limit: "10"
      }),
      {
        headers: { Authorization: `Bearer ${spotifyToken}` }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error?.message || "Spotify search failed.");
    }

    const tracks = data.tracks?.items || [];

    if (!tracks.length) {
      return showMessage("spotifyMessage", "No songs found.");
    }

    showMessage("spotifyMessage", "");

    tracks.forEach(track => {
      const artist = track.artists.map(a => a.name).join(", ");
      const image = track.album.images?.[2]?.url ||
        track.album.images?.[0]?.url || "";

      const item = document.createElement("button");
      item.className = "spotify-track";

      item.innerHTML = `
        ${image ? `<img src="${escapeText(image)}" alt="">` : ""}
        <span>
          <strong>${escapeText(track.name)}</strong>
          <small>${escapeText(artist)}</small>
        </span>
      `;

      item.addEventListener("click", () => {
        selectedTrack = {
          title: track.name,
          artist,
          album: track.album.name,
          image,
          spotifyUrl: track.external_urls.spotify
        };

        $("selectedSpotifyTrack").innerHTML = `
          ${image ? `<img src="${escapeText(image)}" alt="">` : ""}
          <span>${escapeText(track.name)} — ${escapeText(artist)}</span>
        `;

        $("spotifyModal").hidden = true;
        notify("Song added to your Note!");
      });

      $("spotifyResults").appendChild(item);
    });
  } catch (error) {
    showMessage("spotifyMessage", error.message);
  }
}

$("spotifySearchBtn")?.addEventListener("click", searchSpotify);

$("spotifySearchInput")?.addEventListener("keydown", event => {
  if (event.key === "Enter") searchSpotify();
});

// --------------------------------------------------
// NOTES
// --------------------------------------------------

async function publishNote() {
  if (!currentUser) return;

  const text = $("noteText").value.trim();

  if (!text && !selectedTrack) {
    return showMessage("noteMessage", "Write a Note or add a song.");
  }

  if (text.length > 100) {
    return showMessage("noteMessage", "Notes have a 100-character limit.");
  }

  try {
    await addDoc(collection(db, "notes"), {
      uid: currentUser.uid,
      name: getName(),
      text,
      track: selectedTrack,
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromDate(
        new Date(Date.now() + 24 * 60 * 60 * 1000)
      )
    });

    $("noteText").value = "";
    selectedTrack = null;
    $("selectedSpotifyTrack").innerHTML = "";

    showMessage("noteMessage", "Note shared!");
    notify("Your Note is live!");
    loadNotes();
  } catch (error) {
    showMessage("noteMessage", error.message);
  }
}

$("publishNoteBtn")?.addEventListener("click", publishNote);

async function loadNotes() {
  if (!currentUser) return;

  try {
    const snap = await getDocs(
      query(collection(db, "notes"), limit(100))
    );

    const container = $("notesList");
    if (!container) return;

    container.innerHTML = "";

    const notes = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .filter(note => {
        const expiry = note.expiresAt?.toMillis?.();
        return !expiry || expiry > Date.now();
      })
      .sort((a, b) =>
        (b.createdAt?.toMillis?.() || 0) -
        (a.createdAt?.toMillis?.() || 0)
      );

    notes.forEach(note => {
      const item = document.createElement("div");
      item.className = "note-card";

      const text = document.createElement("p");
      text.textContent = `${note.name || "FUN User"}: ${note.text || ""}`;
      item.appendChild(text);

      if (note.track) {
        const track = document.createElement("a");
        track.href = note.track.spotifyUrl;
        track.target = "_blank";
        track.rel = "noopener noreferrer";
        track.className = "note-track";

        track.innerHTML = `
          ${note.track.image
            ? `<img src="${escapeText(note.track.image)}" alt="">`
            : ""}
          <span>
            <strong>${escapeText(note.track.title)}</strong>
            <small>${escapeText(note.track.artist)}</small>
            <small>♫ Listen on Spotify</small>
          </span>
        `;

        item.appendChild(track);
      }

      container.appendChild(item);
    });

    if (!notes.length) {
      container.textContent = "No Notes yet.";
    }
  } catch (error) {
    console.error("Notes:", error);
  }
}

// --------------------------------------------------
// STARTUP
// --------------------------------------------------

const savedNoteDraft = localStorage.getItem(SPOTIFY_NOTE_DRAFT_KEY);
if (savedNoteDraft !== null) {
  $("noteText").value = savedNoteDraft;
  localStorage.removeItem(SPOTIFY_NOTE_DRAFT_KEY);
}

onAuthStateChanged(auth, async user => {
  currentUser = user;

  if (!user) {
    if (snapListener) {
      snapListener();
      snapListener = null;
    }
    return;
  }

  try {
    await Promise.all([
      loadSnapRecipients(),
      loadNotes()
    ]);

    listenForReceivedSnaps();
  } catch (error) {
    console.error("Enhancements startup:", error);
  }
});

exchangeSpotifyCode();

console.log("FUN enhancements loaded ✨");

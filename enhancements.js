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

// --------------------------------------------------
// FIREBASE
// --------------------------------------------------

const firebaseConfig = {
  apiKey: "AIzaSyALGaQ-Q3whTl3J69cvlkPWrM4Eg_nfcYY",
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
const uploadStoredVideo = async (file, uid, purpose) => {
  const { uploadVideo } = await import("./videoStorage.js");
  return uploadVideo(app, file, uid, purpose);
};

// Use the same ImgBB key as app.js.
const IMGBB_API_KEY = "184868ea6dacd1afbc4d5ef441068b71";

let currentUser = null;
let cameraStream = null;
let cameraFacing = "user";
let cameraDestination = "snap";
let cameraMode = "photo";
let capturedBlob = null;
let capturedMediaType = "";
let cameraRecorder = null;
let recordingStream = null;
let recordingChunks = [];
let recordingFrame = 0;
let recordingTimer = null;
let discardRecording = false;
let cameraPreviewUrl = "";
let snapListener = null;
let snapViewerTimer = null;
let selectedNoteDecoration = "note-lavender";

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

// --------------------------------------------------
// GENERAL HELPERS
// --------------------------------------------------

function notify(text) {
  const el = $("toast");

  if (!el) {
    alert(text);
    return;
  }

  el.textContent = text;
  el.style.display = "block";

  clearTimeout(notify.timer);

  notify.timer = setTimeout(() => {
    el.style.display = "none";
  }, 2800);
}

function showMessage(id, text) {
  if ($(id)) {
    $(id).textContent = text;
  }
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

// --------------------------------------------------
// IMAGE UPLOAD
// --------------------------------------------------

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
    {
      method: "POST",
      body: form
    }
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.error?.message || "Upload failed.");
  }

  return result.data.display_url;
}

async function setSnapMedia(file) {
  const isVideo = file.type.startsWith("video/");
  const mediaUrl = isVideo
    ? await uploadStoredVideo(file, currentUser.uid, "snap")
    : await uploadImage(file);
  const image = $("snapPreview");
  const video = $("snapVideoPreview");

  image.src = isVideo ? "" : mediaUrl;
  video.src = isVideo ? mediaUrl : "";
  image.dataset.mediaUrl = mediaUrl;
  image.dataset.mediaType = file.type;
  $("snapPreviewWrap").hidden = false;
}

// --------------------------------------------------
// PROFILE PHOTO PREVIEW
// --------------------------------------------------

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
    const snap = await getDoc(
      doc(db, "users", currentUser.uid)
    );

    const profile = snap.exists() ? snap.data() : {};

    if ($("editDisplayName")) {
      $("editDisplayName").value =
        profile.name || currentUser.displayName || "";
    }

    if ($("editUsername")) {
      $("editUsername").value = profile.username || "";
    }

    if ($("editBio")) {
      $("editBio").value = profile.bio || "";
    }

    newProfilePhoto = null;
    removePhoto = false;

    setAvatarPreview(
      profile.photoURL || currentUser.photoURL || ""
    );

    if ($("profileEditModal")) {
      $("profileEditModal").hidden = false;
    }

    showMessage("profileEditMessage", "");

  } catch (error) {
    notify(error.message);
  }
}

$("editProfileBtn")?.addEventListener(
  "click",
  openProfileEditor
);

$("profileEditClose")?.addEventListener("click", () => {
  $("profileEditModal").hidden = true;
});

$("chooseProfilePhoto")?.addEventListener("click", () => {
  $("profilePhotoInput")?.click();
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
  cameraMode = "photo";
  openCamera();
});

$("saveProfileBtn")?.addEventListener("click", async () => {
  if (!currentUser) return;

  const name = $("editDisplayName")?.value.trim() || "";

  const username = (
    $("editUsername")?.value.trim() || ""
  ).replace(/^@/, "");

  const bio = $("editBio")?.value.trim() || "";

  const button = $("saveProfileBtn");

  if (!name) {
    return showMessage(
      "profileEditMessage",
      "Enter your name."
    );
  }

  if (username && !/^[a-zA-Z0-9._]{3,20}$/.test(username)) {
    return showMessage(
      "profileEditMessage",
      "Username must be 3–20 characters (letters, numbers, . or _)."
    );
  }

  button.disabled = true;

  showMessage(
    "profileEditMessage",
    "Saving profile..."
  );

  try {
    const ref = doc(db, "users", currentUser.uid);
    const snap = await getDoc(ref);

    const oldData = snap.exists() ? snap.data() : {};

    let photoURL =
      oldData.photoURL || currentUser.photoURL || "";

    if (newProfilePhoto) {
      photoURL = await uploadImage(newProfilePhoto);
    }

    if (removePhoto) {
      photoURL = "";
    }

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
    }, {
      merge: true
    });

    $("profileEditModal").hidden = true;

    if ($("profileName")) {
      $("profileName").textContent = name;
    }

    if ($("profileBio")) {
      $("profileBio").textContent = bio;
    }

    if ($("profileAvatar")) {
      $("profileAvatar").innerHTML = photoURL
        ? `<img src="${escapeText(photoURL)}" alt="Profile">`
        : name.charAt(0).toUpperCase();
    }

    notify("Profile updated!");

  } catch (error) {
    showMessage(
      "profileEditMessage",
      error.message
    );

  } finally {
    button.disabled = false;
  }
});

// --------------------------------------------------
// CAMERA
// --------------------------------------------------

async function stopCamera() {
  clearTimeout(recordingTimer);
  recordingTimer = null;

  if (cameraRecorder) {
    discardRecording = true;
    const recorder = cameraRecorder;

    if (recorder.state === "recording") recorder.stop();
    if (recorder.state === "inactive") {
      await new Promise(resolve =>
        recorder.addEventListener("stop", resolve, { once: true })
      );
    }
  }

  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }

  if (recordingStream) {
    recordingStream.getTracks().forEach(track => track.stop());
    recordingStream = null;
  }

  if ($("cameraVideo")) {
    $("cameraVideo").srcObject = null;
  }
}

async function openCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    notify("Camera is unavailable. Use the gallery instead.");
    return;
  }

  if (!$("cameraModal")) return;

  if (cameraPreviewUrl) URL.revokeObjectURL(cameraPreviewUrl);
  cameraPreviewUrl = "";
  capturedBlob = null;
  capturedMediaType = "";

  $("cameraModal").hidden = false;

  $("cameraImagePreview").hidden = true;
  $("cameraImagePreview").removeAttribute("src");
  $("cameraVideoPreview").hidden = true;
  $("cameraVideoPreview").pause();
  $("cameraVideoPreview").removeAttribute("src");
  $("cameraVideoPreview").load();
  $("cameraVideo").hidden = false;
  $("cameraRetake").hidden = true;
  $("cameraUsePhoto").hidden = true;
  $("cameraCapture").disabled = false;
  $("cameraCapture").textContent = "●";
  $("cameraModeToggle").hidden = cameraDestination === "profile";
  $("cameraModeLabel").textContent =
    `${cameraDestination.toUpperCase()} CAMERA`;
  $("cameraModeToggle").textContent =
    cameraMode === "photo" ? "Switch to video" : "Switch to photo";
  $("cameraGalleryInput").accept =
    cameraDestination === "profile"
      ? "image/*"
      : cameraMode === "photo" ? "image/*" : "video/*";

  try {
    await stopCamera();

    const constraints = {
      video: {
        facingMode: { ideal: cameraFacing },
        width: { ideal: 1280 },
        height: { ideal: 1280 }
      },
      audio: cameraMode === "video"
    };

    try {
      cameraStream = await navigator.mediaDevices.getUserMedia(constraints);
    } catch (error) {
      if (cameraMode !== "video") throw error;

      cameraStream = await navigator.mediaDevices.getUserMedia({
        ...constraints,
        audio: false
      });
      $("cameraHint").textContent =
        "Microphone unavailable; video will be silent.";
    }

    const video = $("cameraVideo");

    video.srcObject = cameraStream;
    video.style.filter = filters[currentFilter];

    // Mirror the front camera horizontally, like a selfie preview.
    video.style.transform =
      cameraFacing === "user" ? "scaleX(-1)" : "none";

    video.style.transformOrigin = "center center";

    await video.play();

    if (!constraints.audio || cameraStream.getAudioTracks().length) {
      $("cameraHint").textContent =
        cameraMode === "video"
          ? "Ready to record a video."
          : "Ready to capture!";
    }

  } catch (error) {
    console.error("Camera error:", error);

    $("cameraHint").textContent =
      "Camera unavailable. Try the gallery.";
  }
}

function closeCamera() {
  stopCamera();

  if ($("cameraModal")) {
    $("cameraModal").hidden = true;
  }

  $("cameraVideoPreview").pause();
  $("cameraVideoPreview").removeAttribute("src");
  $("cameraVideoPreview").load();
  $("cameraImagePreview").removeAttribute("src");
  $("cameraImagePreview").hidden = true;
  $("cameraVideoPreview").hidden = true;

  capturedBlob = null;
  capturedMediaType = "";

  if (cameraPreviewUrl) {
    URL.revokeObjectURL(cameraPreviewUrl);
    cameraPreviewUrl = "";
  }
}

$("cameraClose")?.addEventListener(
  "click",
  closeCamera
);

$("snapCameraBtn")?.addEventListener("click", () => {
  cameraDestination = "snap";
  openCamera();
});

$("storyCameraBtn")?.addEventListener("click", () => {
  cameraDestination = "story";
  openCamera();
});

$("reelCameraBtn")?.addEventListener("click", () => {
  cameraDestination = "reel";
  cameraMode = "video";
  openCamera();
});

$("cameraModeToggle")?.addEventListener("click", async () => {
  cameraMode = cameraMode === "photo" ? "video" : "photo";
  await openCamera();
});

$("cameraFlip")?.addEventListener("click", async () => {
  cameraFacing =
    cameraFacing === "user" ? "environment" : "user";

  await openCamera();
});

$("cameraFlash")?.addEventListener("click", () => {
  notify("Flash depends on your device camera support.");
});

$("filterStrip")?.addEventListener("click", event => {
  const chip = event.target.closest(".filter-chip");

  if (!chip) return;

  currentFilter = chip.dataset.filter || "none";

  if ($("cameraVideo")) {
    $("cameraVideo").style.filter =
      filters[currentFilter];
  }

  if ($("cameraImagePreview")) {
    $("cameraImagePreview").style.filter =
      filters[currentFilter];
  }

  if ($("cameraFilterName")) {
    $("cameraFilterName").textContent =
      currentFilter.charAt(0).toUpperCase() +
      currentFilter.slice(1);
  }

  document.querySelectorAll(".filter-chip").forEach(button => {
    button.classList.toggle("active", button === chip);
  });
});

function showCapturedMedia(blob, type, hint) {
  capturedBlob = blob;
  capturedMediaType = type;

  if (cameraPreviewUrl) URL.revokeObjectURL(cameraPreviewUrl);
  cameraPreviewUrl = URL.createObjectURL(blob);

  const isVideo = type.startsWith("video/");
  $("cameraImagePreview").hidden = isVideo;
  $("cameraVideoPreview").hidden = !isVideo;
  $("cameraImagePreview").removeAttribute("src");
  $("cameraVideoPreview").pause();
  $("cameraVideoPreview").removeAttribute("src");
  $("cameraVideo").hidden = true;
  $("cameraRetake").hidden = false;
  $("cameraUsePhoto").hidden = false;
  $("cameraCapture").disabled = true;
  $("cameraUsePhoto").textContent =
    isVideo ? "Use video" : "Use photo";
  $("cameraHint").textContent = hint;

  if (isVideo) {
    $("cameraVideoPreview").src = cameraPreviewUrl;
  } else {
    $("cameraImagePreview").src = cameraPreviewUrl;
  }
}

function drawRecordingFrame() {
  if (cameraRecorder?.state !== "recording") return;

  const video = $("cameraVideo");
  const canvas = $("cameraRecordCanvas");

  if (video.videoWidth && canvas) {
    const scale = Math.min(1, 1280 / video.videoWidth);
    const width = Math.round(video.videoWidth * scale);
    const height = Math.round(video.videoHeight * scale);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;

    const context = canvas.getContext("2d");
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, width, height);
    context.filter = filters[currentFilter];

    if (cameraFacing === "user") {
      context.translate(width, 0);
      context.scale(-1, 1);
    }

    context.drawImage(video, 0, 0, width, height);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.filter = "none";
  }

  recordingFrame = requestAnimationFrame(drawRecordingFrame);
}

function finishVideoRecording() {
  cancelAnimationFrame(recordingFrame);
  clearTimeout(recordingTimer);
  recordingTimer = null;

  if (recordingStream) {
    recordingStream.getTracks().forEach(track => track.stop());
    recordingStream = null;
  }

  const type =
    cameraRecorder?.mimeType ||
    recordingChunks.find(chunk => chunk.type)?.type ||
    "video/webm";
  const blob = new Blob(recordingChunks, { type });
  recordingChunks = [];
  cameraRecorder = null;
  $("cameraModeToggle").disabled = false;
  $("cameraFlip").disabled = false;
  $("cameraGallery").disabled = false;

  if (discardRecording) {
    discardRecording = false;
    $("cameraCapture").textContent = "●";
    return;
  }

  if (!blob.size) {
    $("cameraHint").textContent = "Could not record a video. Try again.";
    $("cameraCapture").textContent = "●";
    return;
  }

  showCapturedMedia(blob, blob.type, "Video captured!");
  $("cameraCapture").textContent = "●";
}

function startVideoRecording() {
  if (!window.MediaRecorder || !$("cameraRecordCanvas")?.captureStream) {
    return notify("Video recording is not supported by this browser.");
  }

  const canvas = $("cameraRecordCanvas");
  const video = $("cameraVideo");
  if (!video.videoWidth) return notify("Camera is not ready.");

  const scale = Math.min(1, 1280 / video.videoWidth);
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const canvasStream = canvas.captureStream(30);
  cameraStream?.getAudioTracks().forEach(track => {
    canvasStream.addTrack(track.clone());
  });
  recordingStream = canvasStream;

  const supportedTypes = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
    "video/mp4"
  ];
  const supportedType = typeof MediaRecorder.isTypeSupported === "function"
    ? supportedTypes.find(type => MediaRecorder.isTypeSupported(type))
    : "";

  try {
    cameraRecorder = new MediaRecorder(
      canvasStream,
      supportedType ? { mimeType: supportedType } : undefined
    );
  } catch (error) {
    canvasStream.getTracks().forEach(track => track.stop());
    recordingStream = null;
    console.error("Video recording error:", error);
    return notify("Could not start video recording on this device.");
  }

  recordingChunks = [];
  cameraRecorder.addEventListener("dataavailable", event => {
    if (event.data.size) recordingChunks.push(event.data);
  });
  cameraRecorder.addEventListener("stop", finishVideoRecording, { once: true });
  try {
    cameraRecorder.start();
  } catch (error) {
    canvasStream.getTracks().forEach(track => track.stop());
    recordingStream = null;
    cameraRecorder = null;
    console.error("Video recording error:", error);
    return notify("Could not start video recording on this device.");
  }
  $("cameraModeToggle").disabled = true;
  $("cameraFlip").disabled = true;
  $("cameraGallery").disabled = true;
  $("cameraCapture").textContent = "■ Stop";
  $("cameraHint").textContent = "Recording… tap Stop when you are done.";
  const maxDuration =
    cameraDestination === "reel" ? 60_000 :
    cameraDestination === "snap" ? 10_000 : 15_000;
  recordingTimer = setTimeout(() => {
    if (cameraRecorder?.state === "recording") {
      cameraRecorder.stop();
      $("cameraHint").textContent = "Maximum clip duration reached.";
    }
  }, maxDuration);
  drawRecordingFrame();
}

$("cameraCapture")?.addEventListener("click", () => {
  if (cameraMode === "video") {
    if (cameraRecorder?.state === "recording") {
      cameraRecorder.stop();
    } else {
      startVideoRecording();
    }
    return;
  }

  const video = $("cameraVideo");
  const canvas = $("cameraCanvas");

  if (!video?.videoWidth || !canvas) {
    return notify("Camera is not ready.");
  }

  const width = video.videoWidth;
  const height = video.videoHeight;

  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");

  context.filter = filters[currentFilter];

  if (cameraFacing === "user") {
    context.translate(width, 0);
    context.scale(-1, 1);
  }

  context.drawImage(video, 0, 0, width, height);

  context.filter = "none";

  canvas.toBlob(blob => {
    if (!blob) {
      return notify("Could not capture photo.");
    }

    showCapturedMedia(blob, "image/jpeg", "Photo captured!");

  }, "image/jpeg", 0.9);
});

$("cameraRetake")?.addEventListener("click", () => {
  capturedBlob = null;
  capturedMediaType = "";

  if (cameraPreviewUrl) {
    URL.revokeObjectURL(cameraPreviewUrl);
    cameraPreviewUrl = "";
  }

  $("cameraImagePreview").hidden = true;
  $("cameraVideoPreview").pause();
  $("cameraVideoPreview").removeAttribute("src");
  $("cameraVideoPreview").load();
  $("cameraVideoPreview").hidden = true;
  $("cameraVideo").hidden = false;
  $("cameraRetake").hidden = true;
  $("cameraUsePhoto").hidden = true;
  $("cameraCapture").disabled = false;
  $("cameraCapture").textContent = "●";

  $("cameraHint").textContent = "Take another photo.";
});

$("cameraGallery")?.addEventListener("click", () => {
  $("cameraGalleryInput")?.click();
});

$("cameraGalleryInput")?.addEventListener("change", event => {
  const file = event.target.files[0];

  if (!file) return;

  if (
    (cameraDestination === "profile" || cameraMode === "photo") &&
      !file.type.startsWith("image/") ||
    cameraMode === "video" && !file.type.startsWith("video/")
  ) {
    notify(cameraMode === "photo"
      ? "Choose an image file."
      : "Choose a video file.");
    return;
  }

  showCapturedMedia(file, file.type, "Gallery media selected.");
  event.target.value = "";
});

$("cameraUsePhoto")?.addEventListener("click", async () => {
  if (!capturedBlob) return;

  const button = $("cameraUsePhoto");
  button.disabled = true;

  try {
    const mediaType = capturedMediaType;
    const isVideo = capturedMediaType.startsWith("video/");
    const extension = isVideo
      ? capturedMediaType.split(";")[0].split("/")[1] || "webm"
      : "jpg";
    const file = new File(
      [capturedBlob],
      `fun-camera.${extension}`,
      { type: capturedMediaType }
    );

    if (cameraDestination === "profile") {
      newProfilePhoto = file;
      removePhoto = false;

      setAvatarPreview(URL.createObjectURL(file));

      if ($("profileEditModal")) {
        $("profileEditModal").hidden = false;
      }

      closeCamera();
      return;
    }

    if (cameraDestination === "reel") {
      const transfer = new DataTransfer();
      transfer.items.add(file);
      $("reelFile").files = transfer.files;
      showMessage("reelMessage", "Video ready. Add a caption and share it.");
      closeCamera();
      return;
    }

    const mediaUrl = isVideo
      ? await uploadStoredVideo(
          file,
          currentUser.uid,
          cameraDestination === "story" ? "story" : "snap"
        )
      : await uploadImage(file);

    if (cameraDestination === "story") {
      await addDoc(collection(db, "stories"), {
        uid: currentUser.uid,
        author: getName(),
        mediaUrl,
        mediaType,
        createdAt: serverTimestamp(),
        expiresAt: Timestamp.fromDate(
          new Date(Date.now() + 24 * 60 * 60 * 1000)
        )
      });

      notify("Story shared!");

    } else {
      $("snapPreview").src = isVideo ? "" : mediaUrl;
      $("snapVideoPreview").src = isVideo ? mediaUrl : "";
      $("snapPreview").dataset.mediaUrl = mediaUrl;
      $("snapPreview").dataset.mediaType = mediaType;
      $("snapPreviewWrap").hidden = false;

      notify("Snap ready. Choose a friend and send it.");
    }

    closeCamera();

  } catch (error) {
    notify(error.message);

  } finally {
    button.disabled = false;
  }
});

// --------------------------------------------------
// SNAP GALLERY
// --------------------------------------------------

$("snapFile")?.addEventListener("change", async event => {
  const file = event.target.files[0];

  if (!file) return;

  try {
    await setSnapMedia(file);

    notify(file.type.startsWith("video/")
      ? "Snap video ready!"
      : "Snap photo ready!");

  } catch (error) {
    notify(error.message);
  } finally {
    event.target.value = "";
  }
});

$("snapClearBtn")?.addEventListener("click", () => {
  $("snapPreview").src = "";
  $("snapVideoPreview").pause();
  $("snapVideoPreview").src = "";
  $("snapPreview").dataset.mediaUrl = "";
  $("snapPreview").dataset.mediaType = "";

  $("snapPreviewWrap").hidden = true;
  $("snapText").value = "";
  $("snapFile").value = "";
});

// --------------------------------------------------
// SNAP RECIPIENTS
// --------------------------------------------------

async function loadSnapRecipients() {
  if (!currentUser) return;

  try {
    const snap = await getDocs(collection(db, "users"));
    const select = $("snapRecipient");

    if (!select) return;

    select.innerHTML =
      '<option value="">Choose a friend</option>';

    snap.docs.forEach(d => {
      if (d.id === currentUser.uid) return;

      const user = d.data();

      const option = document.createElement("option");

      option.value = d.id;

      option.textContent =
        user.name ||
        user.username ||
        user.email ||
        "FUN User";

      select.appendChild(option);
    });

  } catch (error) {
    console.error("Recipient loading:", error);
  }
}

// --------------------------------------------------
// SEND SNAP
// --------------------------------------------------

$("sendSnapBtn")?.addEventListener("click", async () => {
  const to = $("snapRecipient")?.value || "";
  const text = $("snapText")?.value.trim() || "";

  const mediaUrl =
    $("snapPreview")?.dataset.mediaUrl || "";

  if (!currentUser) {
    return showMessage(
      "snapMessage",
      "Please sign in before sending a Snap."
    );
  }

  if (!to) {
    return showMessage(
      "snapMessage",
      "Choose a friend first."
    );
  }

  if (!text && !mediaUrl) {
    return showMessage(
      "snapMessage",
      "Add a photo or message."
    );
  }

  const button = $("sendSnapBtn");

  button.disabled = true;

  showMessage("snapMessage", "Sending Snap...");

  try {
    let recipientData = {};

    try {
      const recipient = await getDoc(
        doc(db, "users", to)
      );

      if (recipient.exists()) {
        recipientData = recipient.data();
      }

    } catch (recipientError) {
      console.warn(
        "Could not load Snap recipient details:",
        recipientError
      );
    }

    await addDoc(collection(db, "snaps"), {
      from: currentUser.uid,
      fromName: getName(),
      to,
      toName: recipientData.name || "FUN User",
      text,
      mediaUrl,
      mediaType: $("snapPreview")?.dataset.mediaType || "",
      viewSeconds: Number($("snapViewDuration")?.value) || 5,
      status: "sent",
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromDate(
        new Date(Date.now() + 24 * 60 * 60 * 1000)
      )
    });

    $("snapText").value = "";
    $("snapPreview").src = "";
    $("snapVideoPreview").pause();
    $("snapVideoPreview").src = "";
    $("snapPreview").dataset.mediaUrl = "";
    $("snapPreview").dataset.mediaType = "";

    $("snapPreviewWrap").hidden = true;
    $("snapFile").value = "";

    showMessage("snapMessage", "Snap sent!");

    notify("Snap sent!");

  } catch (error) {
    console.error("Snap sending error:", error);

    const message = $("snapMessage");

    if (message) {
      message.style.whiteSpace = "pre-wrap";
      message.style.overflowWrap = "anywhere";
      message.textContent =
        `Snap sending failed: ${error.code || "Error"}\n${error.message}`;
    }

  } finally {
    button.disabled = false;
  }
});

// --------------------------------------------------
// RECEIVED SNAPS
// --------------------------------------------------

function listenForReceivedSnaps() {
  if (!currentUser) return;

  if (snapListener) {
    snapListener();
  }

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
        .map(d => ({
          id: d.id,
          ...d.data()
        }))
        .filter(snap => {
          const expiry = snap.expiresAt?.toMillis?.();

          return snap.status !== "opened" &&
            (!expiry || expiry > Date.now());
        })
        .sort((a, b) =>
          (b.createdAt?.toMillis?.() || 0) -
          (a.createdAt?.toMillis?.() || 0)
        );

      available.forEach(snap => {
        const button = document.createElement("button");

        button.className = "user-item snap-item";

        button.textContent =
          `📸 ${snap.fromName || "Friend"} sent a Snap`;

        button.addEventListener("click", () => {
          openReceivedSnap(snap);
        });

        container.appendChild(button);
      });

      if (!available.length) {
        container.textContent = "No new Snaps.";
      }
    },

    error => {
      console.error("Snap listener:", error);
    }
  );
}

// --------------------------------------------------
// OPEN RECEIVED SNAP
// --------------------------------------------------

async function openReceivedSnap(snap) {
  const viewer = $("snapViewer");
  const content = $("snapViewerContent");

  if (!viewer || !content) return;

  try {
    clearTimeout(snapViewerTimer);
    await updateDoc(
      doc(db, "snaps", snap.id),
      { status: "opened" }
    );

    content.innerHTML = "";

    const heading = document.createElement("h3");

    const viewSeconds = Math.min(
      10,
      Math.max(3, Number(snap.viewSeconds) || 5)
    );
    heading.textContent =
      `Snap from ${snap.fromName || "Friend"} · ${viewSeconds}s`;

    content.appendChild(heading);

    if (snap.mediaUrl) {
      const media = document.createElement(
        snap.mediaType?.startsWith("video/") ? "video" : "img"
      );

      media.src = snap.mediaUrl;
      media.style.maxWidth = "100%";
      media.style.maxHeight = "65vh";
      media.style.borderRadius = "16px";

      if (media instanceof HTMLVideoElement) {
        media.controls = true;
        media.playsInline = true;
        media.autoplay = true;
      } else {
        media.alt = "Snap";
      }

      content.appendChild(media);
    }

    if (snap.text) {
      const paragraph = document.createElement("p");

      paragraph.textContent = snap.text;

      content.appendChild(paragraph);
    }

    viewer.hidden = false;
    snapViewerTimer = setTimeout(closeSnapViewer, viewSeconds * 1000);

  } catch (error) {
    notify(error.message);
  }
}

function closeSnapViewer() {
  clearTimeout(snapViewerTimer);
  snapViewerTimer = null;
  $("snapViewerContent").querySelector("video")?.pause();
  $("snapViewer").hidden = true;
  $("snapViewerContent").replaceChildren();
}

$("snapViewerClose")?.addEventListener("click", () => {
  closeSnapViewer();
});

// --------------------------------------------------
// NOTES - DECORATIONS
// --------------------------------------------------

const noteDecorations = [
  {
    value: "note-lavender",
    label: "💜 Lavender Dream"
  },
  {
    value: "note-pink",
    label: "🌸 Sakura Pink"
  },
  {
    value: "note-peach",
    label: "🍑 Peach Glow"
  },
  {
    value: "note-blue",
    label: "🦋 Baby Blue"
  },
  {
    value: "note-mint",
    label: "🍃 Mint Fresh"
  },
  {
    value: "note-gold",
    label: "✨ Golden Hour"
  },
  {
    value: "note-dark",
    label: "🌙 Midnight"
  },
  {
    value: "note-rose",
    label: "🎀 Rose Quartz"
  }
];

function installNoteStyles() {
  if ($("funNoteStyles")) return;

  const style = document.createElement("style");

  style.id = "funNoteStyles";

  style.textContent = `
    #notesList {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: 12px;
    }

    #notesList .note-card {
      display: inline-flex;
      flex-direction: column;
      justify-content: center;
      box-sizing: border-box;
      width: auto;
      min-width: 105px;
      max-width: 220px;
      min-height: 85px;
      padding: 13px 16px;
      border: 1px solid rgba(255,255,255,.15);
      border-radius: 20px;
      overflow-wrap: anywhere;
      box-shadow: 0 5px 18px rgba(0,0,0,.08);
      animation: funNoteAppear .35s ease both;
    }

    #notesList .note-card p {
      margin: 0;
      font-size: 13px;
      line-height: 1.45;
    }

    #notesList .note-author {
      display: block;
      font-size: 11px;
      font-weight: 800;
      margin-bottom: 5px;
      opacity: .75;
    }

    #notesList .note-lavender {
      background: linear-gradient(135deg,#eee5ff,#d9c5ff);
      color: #49316d;
    }

    #notesList .note-pink {
      background: linear-gradient(135deg,#ffe4ef,#ffc5dd);
      color: #783b57;
    }

    #notesList .note-peach {
      background: linear-gradient(135deg,#ffeadb,#ffd0b3);
      color: #77452e;
    }

    #notesList .note-blue {
      background: linear-gradient(135deg,#e1f1ff,#bcdcff);
      color: #31577d;
    }

    #notesList .note-mint {
      background: linear-gradient(135deg,#dcf8ed,#b8ead6);
      color: #285c49;
    }

    #notesList .note-gold {
      background: linear-gradient(135deg,#fff2c9,#ffdf8b);
      color: #73551b;
    }

    #notesList .note-dark {
      background: linear-gradient(135deg,#343044,#171522);
      color: #fff;
      border-color: rgba(255,255,255,.12);
    }

    #notesList .note-rose {
      background: linear-gradient(135deg,#fbdde6,#eab6c9);
      color: #70394e;
    }

    #funNoteDecorationWrap {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 9px 0;
      flex-wrap: wrap;
    }

    #funNoteDecorationWrap label {
      font-size: 13px;
      opacity: .8;
    }

    #funNoteDecoration {
      max-width: 100%;
      padding: 9px 12px;
      border-radius: 12px;
      border: 1px solid rgba(150,120,180,.3);
      background: var(--card, #fff);
      color: var(--text, #333);
      font: inherit;
    }

    .fun-tap-sparkle {
      position: fixed;
      z-index: 999999;
      pointer-events: none;
      left: 0;
      top: 0;
      font-size: 18px;
      line-height: 1;
      animation: funSparklePop .75s ease-out forwards;
      will-change: transform, opacity;
    }

    @keyframes funSparklePop {
      0% {
        opacity: 0;
        transform: translate(-50%,-50%) scale(.2) rotate(0deg);
      }
      25% {
        opacity: 1;
        transform: translate(-50%,-65%) scale(1.3) rotate(35deg);
      }
      100% {
        opacity: 0;
        transform: translate(-50%,-125%) scale(.3) rotate(100deg);
      }
    }

    @keyframes funNoteAppear {
      from {
        opacity: 0;
        transform: translateY(7px) scale(.96);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .fun-tap-sparkle,
      #notesList .note-card {
        animation: none;
      }
    }
  `;

  document.head.appendChild(style);
}

function installNoteDecorationControl() {
  const noteText = $("noteText");

  if (!noteText || $("funNoteDecorationWrap")) return;

  const wrapper = document.createElement("div");

  wrapper.id = "funNoteDecorationWrap";

  const label = document.createElement("label");

  label.textContent = "Note style";

  label.htmlFor = "funNoteDecoration";

  const select = document.createElement("select");

  select.id = "funNoteDecoration";

  noteDecorations.forEach(decoration => {
    const option = document.createElement("option");

    option.value = decoration.value;
    option.textContent = decoration.label;

    select.appendChild(option);
  });

  select.value = selectedNoteDecoration;

  select.addEventListener("change", () => {
    selectedNoteDecoration = select.value;
  });

  wrapper.append(label, select);

  noteText.insertAdjacentElement("afterend", wrapper);
}

// --------------------------------------------------
// NOTES - PUBLISH
// --------------------------------------------------

async function publishNote() {
  if (!currentUser) {
    return showMessage(
      "noteMessage",
      "Please sign in first."
    );
  }

  const text = $("noteText")?.value.trim() || "";

  if (!text) {
    return showMessage(
      "noteMessage",
      "Write something for your Note."
    );
  }

  if (text.length > 100) {
    return showMessage(
      "noteMessage",
      "Notes have a 100-character limit."
    );
  }

  const button = $("publishNoteBtn");

  if (button) button.disabled = true;

  try {
    await addDoc(collection(db, "notes"), {
      uid: currentUser.uid,
      name: getName(),
      text,
      decoration: selectedNoteDecoration,
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromDate(
        new Date(Date.now() + 24 * 60 * 60 * 1000)
      )
    });

    $("noteText").value = "";

    showMessage("noteMessage", "Note shared!");

    notify("Your Note is live!");

    await loadNotes();

  } catch (error) {
    showMessage("noteMessage", error.message);

  } finally {
    if (button) button.disabled = false;
  }
}

$("publishNoteBtn")?.addEventListener(
  "click",
  publishNote
);

// --------------------------------------------------
// NOTES - DISPLAY
// --------------------------------------------------

async function loadNotes() {
  if (!currentUser) return;

  try {
    const snap = await getDocs(
      query(
        collection(db, "notes"),
        limit(100)
      )
    );

    const container = $("notesList");

    if (!container) return;

    container.innerHTML = "";

    const notes = snap.docs
      .map(d => ({
        id: d.id,
        ...d.data()
      }))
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

      const allowedDecoration = noteDecorations.some(
        decoration => decoration.value === note.decoration
      );

      item.className = "note-card " + (
        allowedDecoration
          ? note.decoration
          : "note-lavender"
      );

      const author = document.createElement("span");

      author.className = "note-author";
      author.textContent = note.name || "FUN User";

      const paragraph = document.createElement("p");

      paragraph.textContent = note.text || "";

      item.append(author, paragraph);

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
// TAP SPARKLE EFFECT
// --------------------------------------------------

function installTapSparkles() {
  if (window.funSparklesInstalled) return;

  window.funSparklesInstalled = true;

  const symbols = ["✦", "✧", "✨", "⋆", "✴"];

  document.addEventListener("pointerdown", event => {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }

    const sparkle = document.createElement("span");

    sparkle.className = "fun-tap-sparkle";

    sparkle.textContent =
      symbols[Math.floor(Math.random() * symbols.length)];

    sparkle.style.left = `${event.clientX}px`;
    sparkle.style.top = `${event.clientY}px`;

    document.body.appendChild(sparkle);

    setTimeout(() => sparkle.remove(), 800);

  }, {
    passive: true
  });
}

// --------------------------------------------------
// STARTUP
// --------------------------------------------------

installNoteStyles();
installNoteDecorationControl();
installTapSparkles();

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

console.log("FUN enhancements loaded ✨");

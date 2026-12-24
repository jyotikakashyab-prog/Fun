import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup,
  updateProfile, signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  getFirestore, collection, addDoc, doc, setDoc, getDoc,
  onSnapshot, query, orderBy, serverTimestamp, deleteDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  getStorage, ref, uploadBytes, getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

// PASTE YOUR EXISTING FIREBASE CONFIG VALUES HERE.
const firebaseConfig = {
  apiKey: "AIzaSyALGaQ-Q3whTl3J69CvlkPWrM4Eg_nfcYY",
  authDomain: "fun-social-8a28f.firebaseapp.com",
  projectId: "fun-social-8a28f",
  storageBucket: "fun-social-8a28f.firebasestorage.app",
  messagingSenderId: "1093626693945",
  appId: "1:1093626693945:web:ea07b7d326edc99f5d80e8"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

// ======================================
// FUN CAMERA - STORIES AND REELS
// ======================================

let funCameraStream = null;
let funRecorder = null;
let funChunks = [];
let funCameraMode = "story";
let funFacingMode = "user";

const funCamera = document.getElementById("cameraModal");
const funVideo = document.getElementById("cameraPreview");

async function funUpload(file, folder) {
  if (!currentUser) throw new Error("Please log in first.");

  const fileRef = ref(
    storage,
    `${folder}/${currentUser.uid}/${Date.now()}_${file.name}`
  );

  await uploadBytes(fileRef, file);
  return await getDownloadURL(fileRef);
}

// PUBLISH STORY
async function funPublishStory(file) {
  try {
    if (!currentUser) throw new Error("Please log in.");

    toast("Uploading story...");

    const url = await funUpload(file, "stories");

    await addDoc(collection(db, "stories"), {
      uid: currentUser.uid,
      author: currentUser.displayName || "FUN User",
      mediaUrl: url,
      mediaType: file.type.startsWith("video") ? "video" : "image",
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromMillis(
        Date.now() + 24 * 60 * 60 * 1000
      )
    });

    toast("Story uploaded!");
    if (typeof listenToStories === "function") listenToStories();

  } catch (error) {
    console.error(error);
    toast("Story failed: " + error.message);
  }
}

// PUBLISH REEL
async function funPublishReel(file) {
  try {
    if (!currentUser) throw new Error("Please log in.");

    toast("Uploading reel...");

    const url = await funUpload(file, "reels");

    await addDoc(collection(db, "posts"), {
      uid: currentUser.uid,
      author: currentUser.displayName || "FUN User",
      text: "",
      mediaUrl: url,
      mediaType: "video",
      postType: "reel",
      createdAt: serverTimestamp()
    });

    toast("Reel uploaded!");

  } catch (error) {
    console.error(error);
    toast("Reel failed: " + error.message);
  }
}

// OPEN CAMERA
async function funOpenCamera(mode) {
  try {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Camera requires HTTPS and browser support.");
    }

    funCameraMode = mode;

    funCameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: funFacingMode },
      audio: true
    });

    funVideo.srcObject = funCameraStream;
    funCamera.hidden = false;

    document.getElementById("cameraTitle").textContent =
      mode === "story" ? "Create Story" : "Create Reel";

    document.getElementById("captureBtn").hidden =
      mode !== "story";

    document.getElementById("cameraMessage").textContent =
      "Camera ready!";
  } catch (error) {
    console.error(error);
    toast("Camera error: " + error.message);
  }
}

// STOP CAMERA
function funCloseCamera() {
  if (funRecorder && funRecorder.state !== "inactive") {
    funRecorder.stop();
  }

  if (funCameraStream) {
    funCameraStream.getTracks().forEach(track => track.stop());
    funCameraStream = null;
  }

  funVideo.srcObject = null;
  funCamera.hidden = true;
}

// CAMERA BUTTONS
document.getElementById("storyCameraBtn")
  ?.addEventListener("click", () => funOpenCamera("story"));

document.getElementById("reelCameraBtn")
  ?.addEventListener("click", () => funOpenCamera("reel"));

document.getElementById("createStoryBtn")
  ?.addEventListener("click", () => {
    document.getElementById("storyFile").click();
  });

// TAKE PHOTO
document.getElementById("captureBtn")
  ?.addEventListener("click", () => {
    const canvas = document.getElementById("cameraCanvas");

    canvas.width = funVideo.videoWidth;
    canvas.height = funVideo.videoHeight;

    canvas.getContext("2d").drawImage(
      funVideo, 0, 0, canvas.width, canvas.height
    );

    canvas.toBlob(async blob => {
      if (!blob) return;

      funCloseCamera();

      const file = new File(
        [blob], "fun-story.jpg", { type: "image/jpeg" }
      );

      await funPublishStory(file);
    }, "image/jpeg");
  });

// RECORD VIDEO
document.getElementById("recordBtn")
  ?.addEventListener("click", () => {
    if (!funCameraStream || !window.MediaRecorder) {
      toast("Video recording is unavailable.");
      return;
    }

    funChunks = [];

    const type = MediaRecorder.isTypeSupported("video/webm")
      ? "video/webm"
      : "";

    funRecorder = new MediaRecorder(
      funCameraStream,
      type ? { mimeType: type } : {}
    );

    funRecorder.ondataavailable = event => {
      if (event.data.size) funChunks.push(event.data);
    };

    funRecorder.onstop = async () => {
      const file = new File(
        funChunks,
        "fun-video.webm",
        { type: funRecorder.mimeType || "video/webm" }
      );

      funCloseCamera();

      if (funCameraMode === "story") {
        await funPublishStory(file);
      } else {
        await funPublishReel(file);
      }
    };

    funRecorder.start();

    document.getElementById("cameraMessage").textContent =
      "Recording... Press Stop to finish.";

    document.getElementById("stopCameraBtn").textContent =
      "■ Stop recording";
  });

// STOP OR CLOSE
document.getElementById("stopCameraBtn")
  ?.addEventListener("click", () => {
    if (funRecorder && funRecorder.state === "recording") {
      funRecorder.stop();
    } else {
      funCloseCamera();
    }

    document.getElementById("stopCameraBtn").textContent =
      "✕ Close";
  });

// SWITCH CAMERA
document.getElementById("switchCameraBtn")
  ?.addEventListener("click", async () => {
    funFacingMode =
      funFacingMode === "user" ? "environment" : "user";

    funCloseCamera();
    await funOpenCamera(funCameraMode);
  });

// STORY GALLERY
document.getElementById("storyFile")
  ?.addEventListener("change", async event => {
    const file = event.target.files[0];
    if (file) await funPublishStory(file);
    event.target.value = "";
  });

// REEL GALLERY
document.getElementById("reelFile")
  ?.addEventListener("change", async event => {
    const file = event.target.files[0];
    if (file) await funPublishReel(file);
    event.target.value = "";
  });



const $ = id => document.getElementById(id);
let currentUser = null;
let allPosts = [];
let unsubscribePosts = null;
const commentListeners = {};

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#039;"
  })[char]);
}

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.style.display = "block";
  setTimeout(() => el.style.display = "none", 2500);
}

function showPage(pageId) {
  document.querySelectorAll(".page").forEach(page => {
    page.hidden = page.id !== pageId;
  });

  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.page === pageId);
  });
}

function showApp() {
  $("authScreen").hidden = true;
  $("appScreen").hidden = false;
  $("bottomNav").hidden = false;
  $("profileName").textContent = currentUser.displayName || "FUN User";
  $("profileEmail").textContent = currentUser.email || "";
  $("profileAvatar").textContent =
    (currentUser.displayName || currentUser.email || "F")[0].toUpperCase();
  showPage("homePage");
}

function showAuth() {
  $("authScreen").hidden = false;
  $("appScreen").hidden = true;
  $("bottomNav").hidden = true;
}

// Sign up
$("signupBtn").addEventListener("click", async () => {
  const name = $("authName").value.trim();
  const email = $("authEmail").value.trim();
  const password = $("authPassword").value;

  if (!name || !email || password.length < 6) {
    $("authMessage").textContent = "Enter your name, email and a password of at least 6 characters.";
    return;
  }

  try {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(result.user, { displayName: name });
    await setDoc(doc(db, "users", result.user.uid), {
      uid: result.user.uid,
      name,
      email,
      createdAt: serverTimestamp()
    });
    toast("Welcome to FUN!");
  } catch (error) {
    $("authMessage").textContent = error.message;
  }
});

// Login
$("loginBtn").addEventListener("click", async () => {
  try {
    await signInWithEmailAndPassword(
      auth,
      $("authEmail").value.trim(),
      $("authPassword").value
    );
  } catch (error) {
    $("authMessage").textContent = error.message;
  }
});

// Google login
$("googleBtn").addEventListener("click", async () => {
  try {
    const provider = new GoogleAuthProvider();
    const result = await signInWithPopup(auth, provider);
    await setDoc(doc(db, "users", result.user.uid), {
      uid: result.user.uid,
      name: result.user.displayName || "FUN User",
      email: result.user.email,
      createdAt: serverTimestamp()
    }, { merge: true });
  } catch (error) {
    $("authMessage").textContent = error.message;
  }
});

// Authentication state
onAuthStateChanged(auth, user => {
  currentUser = user;

  if (user) {
    showApp();
    listenToPosts();
  } else {
    if (unsubscribePosts) unsubscribePosts();
    showAuth();
  }
});

// Navigation
document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.addEventListener("click", () => showPage(btn.dataset.page));
});

$("openCreate").addEventListener("click", () => showPage("createPage"));
$("openMessages").addEventListener("click", () => showPage("messagesPage"));

$("logoutBtn").addEventListener("click", async () => {
  await signOut(auth);
});

// Preview selected photo or video
$("postFile").addEventListener("change", () => {
  const file = $("postFile").files[0];
  const preview = $("filePreview");
  preview.innerHTML = "";

  if (!file) return;

  const url = URL.createObjectURL(file);
  const element = document.createElement(
    file.type.startsWith("video/") ? "video" : "img"
  );
  element.src = url;

  if (element.tagName === "VIDEO") {
    element.controls = true;
  }

  preview.appendChild(element);
});

// Create a post
$("publishBtn").addEventListener("click", async () => {
  if (!currentUser) return;

  const text = $("postText").value.trim();
  const file = $("postFile").files[0];
  const message = $("postMessage");

  if (!text && !file) {
    message.textContent = "Write something or select a photo/video.";
    return;
  }

  try {
    $("publishBtn").disabled = true;
    $("publishBtn").textContent = "Publishing...";
    let mediaUrl = "";
    let mediaType = "";

    if (file) {
      const fileRef = ref(
        storage,
        `posts/${currentUser.uid}/${Date.now()}_${file.name}`
      );
      await uploadBytes(fileRef, file);
      mediaUrl = await getDownloadURL(fileRef);
      mediaType = file.type.startsWith("video/") ? "video" : "image";
    }

    await addDoc(collection(db, "posts"), {
      uid: currentUser.uid,
      author: currentUser.displayName || "FUN User",
      text,
      mediaUrl,
      mediaType,
      createdAt: serverTimestamp()
    });

    $("postText").value = "";
    $("postFile").value = "";
    $("filePreview").innerHTML = "";
    message.textContent = "Your post is live!";
    showPage("homePage");
    toast("Posted successfully!");
  } catch (error) {
    message.textContent = error.message;
  } finally {
    $("publishBtn").disabled = false;
    $("publishBtn").textContent = "Share post";
  }
});

// Listen for posts in real time
function listenToPosts() {
  if (unsubscribePosts) unsubscribePosts();

  const postsQuery = query(
    collection(db, "posts"),
    orderBy("createdAt", "desc")
  );

  unsubscribePosts = onSnapshot(postsQuery, snapshot => {
    allPosts = snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    renderPosts();
  }, error => {
    $("feed").innerHTML =
      `<div class="empty-state">Couldn't load posts: ${escapeHTML(error.message)}</div>`;
  });
}

function renderPosts() {
  const feed = $("feed");
  const myPosts = $("myPosts");
  const reels = $("reelsFeed");
  const explore = $("exploreGrid");

  feed.innerHTML = "";
  myPosts.innerHTML = "";
  reels.innerHTML = "";
  explore.innerHTML = "";

  if (!allPosts.length) {
    feed.innerHTML = '<div class="empty-state">No posts yet. Be the first to share!</div>';
    reels.innerHTML = '<div class="empty-state">No videos yet. Share your first video!</div>';
    myPosts.innerHTML = '<div class="empty-state">You have not posted anything yet.</div>';
    return;
  }

  allPosts.forEach(post => {
    const card = createPostCard(post);
    feed.appendChild(card);

    if (post.uid === currentUser.uid) {
      myPosts.appendChild(createPostCard(post));
    }

    if (post.mediaUrl) {
      const item = document.createElement("div");
      item.className = "explore-item";
      item.innerHTML = post.mediaType === "video"
        ? `<video src="${escapeHTML(post.mediaUrl)}" muted playsinline></video>`
        : `<img src="${escapeHTML(post.mediaUrl)}" alt="Post">`;
      explore.appendChild(item);
    }

    if (post.mediaType === "video" && post.mediaUrl) {
      reels.appendChild(createReel(post));
    }
  });

  if (!myPosts.children.length) {
    myPosts.innerHTML = '<div class="empty-state">You have not posted anything yet.</div>';
  }

  if (!reels.children.length) {
    reels.innerHTML = '<div class="empty-state">No videos yet. Share your first video!</div>';
  }
}

function createPostCard(post) {
  const card = document.createElement("article");
  card.className = "post-card";

  const author = escapeHTML(post.author || "FUN User");
  const caption = escapeHTML(post.text || "");
  const media = post.mediaUrl
    ? post.mediaType === "video"
      ? `<video class="post-media" src="${escapeHTML(post.mediaUrl)}" controls playsinline></video>`
      : `<img class="post-media" src="${escapeHTML(post.mediaUrl)}" alt="Post image">`
    : "";

  const date = post.createdAt?.toDate
    ? post.createdAt.toDate().toLocaleDateString()
    : "Just now";

  card.innerHTML = `
    <div class="post-head">
      <div class="avatar">${author.charAt(0).toUpperCase()}</div>
      <div>
        <div class="post-author">${author}</div>
        <div class="post-date">${date}</div>
      </div>
    </div>
    ${caption ? `<div class="post-caption">${caption}</div>` : ""}
    ${media}
    <div class="post-actions">
      <button class="action-btn like-btn" aria-label="Like">♡</button>
      <button class="action-btn comment-focus" aria-label="Comment">▢</button>
      <button class="action-btn share-btn" aria-label="Share">↗</button>
    </div>
    <div class="like-count">Loading likes...</div>
    <div class="comment-area">
      <div class="comment-toggle">View comments</div>
      <div class="comments"></div>
      <form class="comment-form">
        <input placeholder="Write a comment..." maxlength="500">
        <button type="submit">Send</button>
      </form>
    </div>
  `;

  const likeButton = card.querySelector(".like-btn");
  const likeCount = card.querySelector(".like-count");
  const commentsBox = card.querySelector(".comments");
  const commentInput = card.querySelector(".comment-form input");

  const likesRef = collection(db, "posts", post.id, "likes");

  onSnapshot(likesRef, snapshot => {
    const liked = snapshot.docs.some(item => item.id === currentUser.uid);
    likeButton.classList.toggle("liked", liked);
    likeButton.textContent = liked ? "♥" : "♡";
    likeCount.textContent = `${snapshot.size} ${snapshot.size === 1 ? "like" : "likes"}`;
  });

  likeButton.addEventListener("click", async () => {
    const likeRef = doc(db, "posts", post.id, "likes", currentUser.uid);
    const existing = await getDoc(likeRef);

    if (existing.exists()) {
      await deleteDoc(likeRef);
    } else {
      await setDoc(likeRef, {
        uid: currentUser.uid,
        createdAt: serverTimestamp()
      });
    }
  });

  const commentsRef = collection(db, "posts", post.id, "comments");
  const commentsQuery = query(commentsRef, orderBy("createdAt", "asc"));

  const listener = onSnapshot(commentsQuery, snapshot => {
    commentsBox.innerHTML = "";

    snapshot.forEach(item => {
      const comment = item.data();
      const row = document.createElement("div");
      row.className = "comment";
      row.innerHTML = `<strong>${escapeHTML(comment.author || "User")}</strong>${escapeHTML(comment.text || "")}`;
      commentsBox.appendChild(row);
    });

    card.querySelector(".comment-toggle").textContent =
      snapshot.size ? `View comments (${snapshot.size})` : "No comments yet";
  });

  commentListeners[post.id] = listener;

  card.querySelector(".comment-form").addEventListener("submit", async event => {
    event.preventDefault();
    const text = commentInput.value.trim();
    if (!text) return;

    try {
      await addDoc(commentsRef, {
        uid: currentUser.uid,
        author: currentUser.displayName || "FUN User",
        text,
        createdAt: serverTimestamp()
      });
      commentInput.value = "";
    } catch (error) {
      toast(error.message);
    }
  });

  card.querySelector(".comment-focus").addEventListener("click", () => {
    commentInput.focus();
  });

  card.querySelector(".comment-toggle").addEventListener("click", () => {
    commentsBox.hidden = !commentsBox.hidden;
  });

  card.querySelector(".share-btn").addEventListener("click", async () => {
    const shareData = {
      title: "FUN post",
      text: post.text || "Check out this post on FUN!"
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(shareData.text);
        toast("Post text copied!");
      }
    } catch (error) {
      if (error.name !== "AbortError") toast("Could not share this post.");
    }
  });

  return card;
}

function createReel(post) {
  const reel = document.createElement("div");
  reel.className = "reel-card";
  reel.innerHTML = `
    <video src="${escapeHTML(post.mediaUrl)}" controls playsinline loop></video>
    <div class="reel-overlay">
      <strong>${escapeHTML(post.author || "FUN User")}</strong>
      <p>${escapeHTML(post.text || "")}</p>
    </div>
  `;
  return reel;
}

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

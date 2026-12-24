
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup,
  updateProfile, signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  getFirestore, collection, addDoc, doc, setDoc, getDoc,
  getDocs, updateDoc, deleteDoc, onSnapshot, query, where,
  orderBy, serverTimestamp, Timestamp, limit
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ========================================
// FIREBASE
// ========================================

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

// PASTE YOUR IMGBB API KEY BETWEEN THE QUOTES.
const IMGBB_API_KEY = "ad4c954c06c3adb9167a4312fadc5de6";

const $ = id => document.getElementById(id);

let currentUser = null;
let allPosts = [];
let allUsers = [];
let activeChatId = null;
let activeChatUser = null;
let unsubscribePosts = null;
let unsubscribeStories = null;
let unsubscribeRequests = null;
let unsubscribeSnaps = null;
let unsubscribeSentSnaps = null;
let unsubscribeChats = null;
let unsubscribeMessages = null;
let unsubscribeLikes = [];
let unsubscribeComments = [];
let currentProfileUser = null;

// ========================================
// HELPERS
// ========================================

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function toast(message) {
  const el = $("toast");
  if (!el) return;
  el.textContent = message;
  el.style.display = "block";
  setTimeout(() => el.style.display = "none", 3000);
}

function setText(id, value) {
  if ($(id)) $(id).textContent = value;
}

function listen(ref, callback, errorCallback) {
  return onSnapshot(ref, callback, error => {
    console.error(error);
    if (errorCallback) errorCallback(error);
    else toast(error.message);
  });
}

function userName(user = {}) {
  return user.name || user.displayName || "FUN User";
}

function avatar(name = "F") {
  return escapeHTML(name.charAt(0).toUpperCase());
}

function showPage(pageId) {
  document.querySelectorAll(".page").forEach(page => {
    page.hidden = page.id !== pageId;
  });

  document.querySelectorAll(".nav-btn").forEach(button => {
    button.classList.toggle("active", button.dataset.page === pageId);
  });
}

function showApp() {
  $("authScreen").hidden = true;
  $("appScreen").hidden = false;
  $("bottomNav").hidden = false;

  setText("profileName", currentUser.displayName || "FUN User");
  setText("profileEmail", currentUser.email || "");
  setText("profileAvatar", avatar(currentUser.displayName || currentUser.email || "F"));

  showPage("homePage");
}

function showAuth() {
  $("authScreen").hidden = false;
  $("appScreen").hidden = true;
  $("bottomNav").hidden = true;
}

function stopListeners() {
  [
    unsubscribePosts, unsubscribeStories, unsubscribeRequests,
    unsubscribeSnaps, unsubscribeSentSnaps, unsubscribeChats,
    unsubscribeMessages
  ].forEach(unsubscribe => {
    if (unsubscribe) unsubscribe();
  });

  unsubscribeLikes.forEach(unsubscribe => unsubscribe());
  unsubscribeComments.forEach(unsubscribe => unsubscribe());

  unsubscribeLikes = [];
  unsubscribeComments = [];
}

// ========================================
// IMGBB IMAGE UPLOAD
// ========================================

async function uploadImage(file) {
  if (!IMGBB_API_KEY || IMGBB_API_KEY.includes("PASTE_")) {
    throw new Error("Add your ImgBB API key in app.js first.");
  }

  if (!file || !file.type.startsWith("image/")) {
    throw new Error("Please select an image.");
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
    throw new Error(result.error?.message || "Image upload failed.");
  }

  return result.data.display_url;
}

// ========================================
// AUTHENTICATION
// ========================================

$("signupBtn").addEventListener("click", async () => {
  const name = $("authName").value.trim();
  const email = $("authEmail").value.trim();
  const password = $("authPassword").value;

  if (!name || !email || password.length < 6) {
    setText("authMessage", "Enter your name, email and a password of at least 6 characters.");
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
    setText("authMessage", error.message);
  }
});

$("loginBtn").addEventListener("click", async () => {
  try {
    await signInWithEmailAndPassword(
      auth,
      $("authEmail").value.trim(),
      $("authPassword").value
    );
  } catch (error) {
    setText("authMessage", error.message);
  }
});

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
    setText("authMessage", error.message);
  }
});

$("logoutBtn").addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async user => {
  currentUser = user;

  if (user) {
    showApp();

    await setDoc(doc(db, "users", user.uid), {
      uid: user.uid,
      name: user.displayName || "FUN User",
      email: user.email || ""
    }, { merge: true });

    loadUsers();
    listenToPosts();
    listenToStories();
    listenToRequests();
    listenToSnaps();
    listenToSentSnaps();
    listenToChats();
    updateMyStats();
  } else {
    stopListeners();
    showAuth();
  }
});

// ========================================
// NAVIGATION
// ========================================

document.querySelectorAll(".nav-btn").forEach(button => {
  button.addEventListener("click", () => showPage(button.dataset.page));
});

$("openCreate").addEventListener("click", () => showPage("createPage"));
$("openMessages").addEventListener("click", () => showPage("messagesPage"));

if ($("openNotifications")) {
  $("openNotifications").addEventListener("click", () => {
    showPage("notificationsPage");
  });
}

// ========================================
// USERS AND EXPLORE
// ========================================

async function loadUsers() {
  try {
    const snapshot = await getDocs(collection(db, "users"));

    allUsers = snapshot.docs
      .map(item => ({ id: item.id, ...item.data() }))
      .filter(user => user.uid !== currentUser.uid);

    renderExplore(allUsers);
  } catch (error) {
    console.error(error);
  }
}

function renderExplore(users) {
  const grid = $("exploreGrid");
  if (!grid) return;

  grid.innerHTML = "";

  if (!users.length) {
    grid.innerHTML = '<div class="empty-state">No users found yet.</div>';
    return;
  }

  users.forEach(user => {
    const item = document.createElement("div");
    item.className = "explore-item user-item";
    item.innerHTML = `
      <div class="avatar">${avatar(userName(user))}</div>
      <strong>${escapeHTML(userName(user))}</strong>
      <button type="button">View profile</button>
    `;

    item.querySelector("button").addEventListener("click", () => {
      openOtherProfile(user);
    });

    item.addEventListener("click", event => {
      if (event.target.tagName !== "BUTTON") openOtherProfile(user);
    });

    grid.appendChild(item);
  });
}

if ($("userSearch")) {
  $("userSearch").addEventListener("input", () => {
    const term = $("userSearch").value.toLowerCase();

    renderExplore(allUsers.filter(user =>
      userName(user).toLowerCase().includes(term) ||
      (user.email || "").toLowerCase().includes(term)
    ));
  });
}

// ========================================
// TEXT POSTS
// ========================================

$("publishBtn").addEventListener("click", async () => {
  if (!currentUser) return;

  const text = $("postText").value.trim();

  if (!text) {
    setText("postMessage", "Write something before sharing.");
    return;
  }

  try {
    $("publishBtn").disabled = true;
    $("publishBtn").textContent = "Publishing...";

    await addDoc(collection(db, "posts"), {
      uid: currentUser.uid,
      author: currentUser.displayName || "FUN User",
      text,
      createdAt: serverTimestamp()
    });

    $("postText").value = "";
    setText("postMessage", "Your post is live!");

    showPage("homePage");
    toast("Posted successfully!");

  } catch (error) {
    setText("postMessage", error.message);
  } finally {
    $("publishBtn").disabled = false;
    $("publishBtn").textContent = "Share post";
  }
});

function listenToPosts() {
  if (unsubscribePosts) unsubscribePosts();

  const postsQuery = query(
    collection(db, "posts"),
    orderBy("createdAt", "desc")
  );

  unsubscribePosts = listen(postsQuery, snapshot => {
    allPosts = snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    renderPosts();
  }, error => {
    if ($("feed")) {
      $("feed").innerHTML =
        `<div class="empty-state">Couldn't load posts: ${escapeHTML(error.message)}</div>`;
    }
  });
}

function renderPosts() {
  const feed = $("feed");
  const myPosts = $("myPosts");

  if (!feed) return;

  unsubscribeLikes.forEach(unsubscribe => unsubscribe());
  unsubscribeComments.forEach(unsubscribe => unsubscribe());
  unsubscribeLikes = [];
  unsubscribeComments = [];

  feed.innerHTML = "";
  if (myPosts) myPosts.innerHTML = "";

  if (!allPosts.length) {
    feed.innerHTML = '<div class="empty-state">No posts yet. Be the first to share!</div>';
    if (myPosts) {
      myPosts.innerHTML = '<div class="empty-state">You have not posted anything yet.</div>';
    }
    return;
  }

  allPosts.forEach(post => {
    feed.appendChild(createPostCard(post));

    if (myPosts && post.uid === currentUser.uid) {
      myPosts.appendChild(createPostCard(post));
    }
  });

  if (myPosts && !myPosts.children.length) {
    myPosts.innerHTML = '<div class="empty-state">You have not posted anything yet.</div>';
  }
}

function createPostCard(post) {
  const card = document.createElement("article");
  card.className = "post-card";

  const author = escapeHTML(post.author || "FUN User");
  const caption = escapeHTML(post.text || "");

  const date = post.createdAt?.toDate
    ? post.createdAt.toDate().toLocaleString()
    : "Just now";

  card.innerHTML = `
    <div class="post-head">
      <div class="avatar">${avatar(post.author || "F")}</div>
      <div>
        <div class="post-author">${author}</div>
        <div class="post-date">${escapeHTML(date)}</div>
      </div>
    </div>

    <div class="post-caption">${caption}</div>

    <div class="post-actions">
      <button class="action-btn like-btn">♡</button>
      <button class="action-btn comment-focus">▢</button>
      <button class="action-btn share-btn">↗</button>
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

  const stopLike = listen(likesRef, snapshot => {
    const liked = snapshot.docs.some(item => item.id === currentUser.uid);

    likeButton.classList.toggle("liked", liked);
    likeButton.textContent = liked ? "♥" : "♡";
    likeCount.textContent = `${snapshot.size} ${snapshot.size === 1 ? "like" : "likes"}`;
  });

  unsubscribeLikes.push(stopLike);

  likeButton.addEventListener("click", async () => {
    try {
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
    } catch (error) {
      toast(error.message);
    }
  });

  const commentsRef = collection(db, "posts", post.id, "comments");
  const commentsQuery = query(commentsRef, orderBy("createdAt", "asc"));

  const stopComments = listen(commentsQuery, snapshot => {
    commentsBox.innerHTML = "";

    snapshot.forEach(item => {
      const comment = item.data();
      const row = document.createElement("div");
      row.className = "comment";
      row.innerHTML = `
        <strong>${escapeHTML(comment.author || "User")}</strong>
        ${escapeHTML(comment.text || "")}
      `;
      commentsBox.appendChild(row);
    });

    card.querySelector(".comment-toggle").textContent =
      snapshot.size ? `View comments (${snapshot.size})` : "No comments yet";
  });

  unsubscribeComments.push(stopComments);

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
    try {
      const shareData = {
        title: "FUN post",
        text: post.text || "Check out this post on FUN!"
      };

      if (navigator.share) await navigator.share(shareData);
      else {
        await navigator.clipboard.writeText(shareData.text);
        toast("Post text copied!");
      }
    } catch (error) {
      if (error.name !== "AbortError") toast("Could not share.");
    }
  });

  return card;
}

// ========================================
// STORIES / MOMENTS
// ========================================

function listenToStories() {
  if (unsubscribeStories) unsubscribeStories();

  const storiesQuery = query(
    collection(db, "stories"),
    orderBy("createdAt", "desc")
  );

  unsubscribeStories = listen(storiesQuery, snapshot => {
    const stories = snapshot.docs
      .map(item => ({ id: item.id, ...item.data() }))
      .filter(story =>
        story.expiresAt?.toMillis
          ? story.expiresAt.toMillis() > Date.now()
          : true
      );

    renderStories(stories);
  });
}

function renderStories(stories) {
  const container = $("storiesList");
  if (!container) return;

  container.innerHTML = "";

  const create = document.createElement("button");
  create.className = "story-item";
  create.innerHTML = `<span class="story-ring">＋</span><small>Your story</small>`;
  create.addEventListener("click", createStory);
  container.appendChild(create);

  stories.forEach(story => {
    const item = document.createElement("button");
    item.className = "story-item";
    item.innerHTML = `
      <span class="story-ring">${avatar(story.author || "F")}</span>
      <small>${escapeHTML(story.author || "FUN User")}</small>
    `;

    item.addEventListener("click", () => viewStory(story));
    container.appendChild(item);
  });
}

async function createStory() {
  const choice = prompt("Write a text Story, or type PHOTO to upload a photo:");

  if (!choice) return;

  if (choice.trim().toUpperCase() === "PHOTO") {
    $("storyFile").click();
    return;
  }

  await publishStory({ text: choice.trim() });
}

async function publishStory({ text = "", file = null }) {
  try {
    if (!text && !file) return;

    toast("Publishing Story...");

    let mediaUrl = "";

    if (file) mediaUrl = await uploadImage(file);

    await addDoc(collection(db, "stories"), {
      uid: currentUser.uid,
      author: currentUser.displayName || "FUN User",
      text,
      mediaUrl,
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000)
    });

    toast("Story published!");
  } catch (error) {
    toast("Story failed: " + error.message);
  }
}

if ($("createStoryBtn")) {
  $("createStoryBtn").addEventListener("click", createStory);
}

if ($("storyCameraBtn")) {
  $("storyCameraBtn").addEventListener("click", () => $("storyFile").click());
}

if ($("storyFile")) {
  $("storyFile").addEventListener("change", async event => {
    const file = event.target.files[0];
    if (file) await publishStory({ file });
    event.target.value = "";
  });
}

function viewStory(story) {
  const content = story.mediaUrl
    ? `<img src="${escapeHTML(story.mediaUrl)}" style="width:100%;max-height:65vh;object-fit:contain">`
    : "";

  alert(
    `${story.author || "FUN User"}\n\n${story.text || ""}` +
    (story.mediaUrl ? "\n\nPhoto Story" : "")
  );

  // The image is available through the story URL.
  if (story.mediaUrl) {
    const win = window.open(story.mediaUrl, "_blank", "noopener");
    if (!win) toast("Allow pop-ups to view the photo.");
  }
}

// ========================================
// SNAPS
// ========================================

function listenToSnaps() {
  if (unsubscribeSnaps) unsubscribeSnaps();

  const q = query(
    collection(db, "snaps"),
    where("to", "==", currentUser.uid),
    orderBy("createdAt", "desc")
  );

  unsubscribeSnaps = listen(q, snapshot => {
    const snaps = snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    renderReceivedSnaps(snaps);
  });
}

function listenToSentSnaps() {
  if (unsubscribeSentSnaps) unsubscribeSentSnaps();

  const q = query(
    collection(db, "snaps"),
    where("from", "==", currentUser.uid),
    orderBy("createdAt", "desc")
  );

  unsubscribeSentSnaps = listen(q, snapshot => {
    const sent = snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    const box = $("snapMessage");
    if (box) {
      const status = sent.slice(0, 5).map(snap =>
        `${escapeHTML(snap.toName || "Friend")}: ${escapeHTML(snap.status || "sent")}`
      );

      if (status.length) {
        box.innerHTML = `Recent Snaps:<br>${status.join("<br>")}`;
      }
    }
  });
}

function renderReceivedSnaps(snaps) {
  const box = $("receivedSnaps");
  if (!box) return;

  box.innerHTML = "";

  const available = snaps.filter(snap =>
    snap.status !== "opened" &&
    (!snap.expiresAt?.toMillis || snap.expiresAt.toMillis() > Date.now())
  );

  if (!available.length) {
    box.innerHTML = '<div class="empty-state">No new Snaps.</div>';
    return;
  }

  available.forEach(snap => {
    const item = document.createElement("div");
    item.className = "snap-item";

    item.innerHTML = `
      <strong>${escapeHTML(snap.fromName || "Friend")}</strong>
      <p>${escapeHTML(snap.text || "📷 Photo Snap")}</p>
      <button type="button">Open Snap</button>
    `;

    item.querySelector("button").addEventListener("click", () => openSnap(snap));

    box.appendChild(item);

    if (snap.status === "sent") {
      updateDoc(doc(db, "snaps", snap.id), {
        status: "delivered"
      }).catch(console.error);
    }
  });
}

async function sendSnap() {
  try {
    const text = prompt("Write your Snap message (optional):") || "";
    const file = $("snapFile")?.files[0] || null;

    if (!text.trim() && !file) {
      toast("Write a message or select a photo first.");
      return;
    }

    const target = prompt("Enter the email address of the friend receiving your Snap:");
    if (!target) return;

    const friend = allUsers.find(user =>
      (user.email || "").toLowerCase() === target.trim().toLowerCase()
    );

    if (!friend) {
      toast("User not found. Ask them to create a FUN account first.");
      return;
    }

    toast("Sending Snap...");

    let mediaUrl = "";
    if (file) mediaUrl = await uploadImage(file);

    await addDoc(collection(db, "snaps"), {
      from: currentUser.uid,
      fromName: currentUser.displayName || "FUN User",
      to: friend.uid,
      toName: userName(friend),
      text: text.trim(),
      mediaUrl,
      status: "sent",
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000)
    });

    if ($("snapFile")) $("snapFile").value = "";

    toast("Snap sent!");
  } catch (error) {
    toast("Snap failed: " + error.message);
  }
}

if ($("sendSnapBtn")) {
  $("sendSnapBtn").addEventListener("click", sendSnap);
}

async function openSnap(snap) {
  try {
    if (snap.status === "opened") return;

    await updateDoc(doc(db, "snaps", snap.id), {
      status: "opened",
      openedAt: serverTimestamp()
    });

    let message = `${snap.fromName || "Friend"} sent you:\n\n${snap.text || ""}`;

    if (snap.mediaUrl) {
      message += "\n\nPhoto Snap: " + snap.mediaUrl;
    }

    alert(message);

    if (snap.mediaUrl) {
      window.open(snap.mediaUrl, "_blank", "noopener");
    }

    toast("Snap opened!");
  } catch (error) {
    toast(error.message);
  }
}

// ========================================
// FOLLOW REQUESTS
// ========================================

function requestId(from, to) {
  return `${from}_${to}`;
}

async function sendFollowRequest(user) {
  try {
    const id = requestId(currentUser.uid, user.uid);
    const requestRef = doc(db, "friendRequests", id);
    const existing = await getDoc(requestRef);

    if (existing.exists()) {
      toast("Request already sent.");
      return;
    }

    await setDoc(requestRef, {
      from: currentUser.uid,
      fromName: currentUser.displayName || "FUN User",
      to: user.uid,
      toName: userName(user),
      status: "pending",
      createdAt: serverTimestamp()
    });

    toast("Follow request sent!");
  } catch (error) {
    toast(error.message);
  }
}

async function acceptRequest(request) {
  try {
    await setDoc(doc(db, "follows", requestId(request.from, request.to)), {
      followerId: request.from,
      followingId: request.to,
      createdAt: serverTimestamp()
    });

    await updateDoc(doc(db, "friendRequests", request.id), {
      status: "accepted"
    });

    toast("Follow request accepted!");
    updateMyStats();
  } catch (error) {
    toast(error.message);
  }
}

async function rejectRequest(request) {
  try {
    await updateDoc(doc(db, "friendRequests", request.id), {
      status: "rejected"
    });

    toast("Request declined.");
  } catch (error) {
    toast(error.message);
  }
}

function listenToRequests() {
  if (unsubscribeRequests) unsubscribeRequests();

  const q = query(
    collection(db, "friendRequests"),
    where("to", "==", currentUser.uid),
    where("status", "==", "pending")
  );

  unsubscribeRequests = listen(q, snapshot => {
    const box = $("followRequests");
    if (!box) return;

    box.innerHTML = "";

    if (snapshot.empty) {
      box.innerHTML = '<div class="empty-state">No follow requests.</div>';
      return;
    }

    snapshot.forEach(item => {
      const request = { id: item.id, ...item.data() };
      const row = document.createElement("div");
      row.className = "request-item";

      row.innerHTML = `
        <strong>${escapeHTML(request.fromName || "FUN User")}</strong>
        <button class="accept">Accept</button>
        <button class="reject">Decline</button>
      `;

      row.querySelector(".accept").addEventListener("click", () => acceptRequest(request));
      row.querySelector(".reject").addEventListener("click", () => rejectRequest(request));

      box.appendChild(row);
    });
  });
}

async function updateMyStats() {
  try {
    const followers = await getDocs(query(
      collection(db, "follows"),
      where("followingId", "==", currentUser.uid)
    ));

    const following = await getDocs(query(
      collection(db, "follows"),
      where("followerId", "==", currentUser.uid)
    ));

    const posts = await getDocs(query(
      collection(db, "posts"),
      where("uid", "==", currentUser.uid)
    ));

    setText("followerCount", followers.size);
    setText("followingCount", following.size);
    setText("postCount", posts.size);
  } catch (error) {
    console.error(error);
  }
}

// ========================================
// OTHER USER PROFILE AND PROFILE VIEWS
// ========================================

async function openOtherProfile(user) {
  currentProfileUser = user;

  showPage("otherProfilePage");

  setText("otherName", userName(user));
  setText("otherEmail", user.email || "");
  setText("otherAvatar", avatar(userName(user)));

  try {
    if (user.uid !== currentUser.uid) {
      await setDoc(
        doc(db, "profileViews", user.uid, "views", currentUser.uid),
        {
          viewerId: currentUser.uid,
          viewerName: currentUser.displayName || "FUN User",
          viewedAt: serverTimestamp()
        },
        { merge: true }
      );
    }

    const followers = await getDocs(query(
      collection(db, "follows"),
      where("followingId", "==", user.uid)
    ));

    const following = await getDocs(query(
      collection(db, "follows"),
      where("followerId", "==", user.uid)
    ));

    const posts = await getDocs(query(
      collection(db, "posts"),
      where("uid", "==", user.uid),
      orderBy("createdAt", "desc")
    ));

    setText("otherFollowerCount", followers.size);
    setText("otherFollowingCount", following.size);
    setText("otherPostCount", posts.size);

    const grid = $("otherPosts");
    grid.innerHTML = "";

    if (posts.empty) {
      grid.innerHTML = '<div class="empty-state">No posts yet.</div>';
    }

    posts.forEach(item => {
      const post = item.data();
      const element = document.createElement("div");
      element.className = "post-card";
      element.textContent = post.text || "";
      grid.appendChild(element);
    });

    const followButton = $("followBtn");
    const existingFollow = await getDoc(
      doc(db, "follows", requestId(currentUser.uid, user.uid))
    );

    const existingRequest = await getDoc(
      doc(db, "friendRequests", requestId(currentUser.uid, user.uid))
    );

    if (followButton) {
      if (existingFollow.exists()) {
        followButton.textContent = "Following";
        followButton.disabled = true;
      } else if (existingRequest.exists()) {
        followButton.textContent = "Requested";
        followButton.disabled = true;
      } else {
        followButton.textContent = "Follow";
        followButton.disabled = false;
      }
    }
  } catch (error) {
    toast(error.message);
  }
}

if ($("backToExplore")) {
  $("backToExplore").addEventListener("click", () => showPage("explorePage"));
}

if ($("followBtn")) {
  $("followBtn").addEventListener("click", async () => {
    if (currentProfileUser) {
      await sendFollowRequest(currentProfileUser);
      $("followBtn").textContent = "Requested";
      $("followBtn").disabled = true;
    }
  });
}

if ($("messageUserBtn")) {
  $("messageUserBtn").addEventListener("click", async () => {
    if (currentProfileUser) {
      await openChat(currentProfileUser);
    }
  });
}

// Profile views
async function loadProfileViews() {
  try {
    const q = query(
      collection(db, "profileViews", currentUser.uid, "views"),
      orderBy("viewedAt", "desc"),
      limit(30)
    );

    const snapshot = await getDocs(q);
    const box = $("profileViews");

    if (!box) return;

    box.innerHTML = "";

    if (snapshot.empty) {
      box.textContent = "No profile views yet.";
      return;
    }

    snapshot.forEach(item => {
      const view = item.data();
      const row = document.createElement("div");
      row.textContent = `${view.viewerName || "Someone"} viewed your profile`;
      box.appendChild(row);
    });
  } catch (error) {
    console.error(error);
  }
}

// ========================================
// PRIVATE MESSAGES
// ========================================

function chatIdFor(a, b) {
  return [a, b].sort().join("_");
}

function listenToChats() {
  if (unsubscribeChats) unsubscribeChats();

  const q = query(
    collection(db, "chats"),
    where("members", "array-contains", currentUser.uid)
  );

  unsubscribeChats = listen(q, snapshot => {
    const box = $("chatList");
    if (!box) return;

    box.innerHTML = "";

    if (snapshot.empty) {
      box.innerHTML = '<div class="empty-state">No conversations yet. Find a friend in Explore to message them.</div>';
      return;
    }

    snapshot.forEach(item => {
      const chat = item.data();
      const otherId = chat.members.find(id => id !== currentUser.uid);

      const user = allUsers.find(person => person.uid === otherId);
      const name = user ? userName(user) : "FUN Friend";

      const row = document.createElement("button");
      row.className = "chat-list-item";
      row.textContent = name;

      row.addEventListener("click", () => {
        openChat(user || { uid: otherId, name });
      });

      box.appendChild(row);
    });
  });
}

async function openChat(user) {
  if (!user || !user.uid || user.uid === currentUser.uid) return;

  activeChatUser = user;
  activeChatId = chatIdFor(currentUser.uid, user.uid);

  try {
    await setDoc(doc(db, "chats", activeChatId), {
      members: [currentUser.uid, user.uid],
      updatedAt: serverTimestamp()
    }, { merge: true });

    showPage("messagesPage");
    setText("chatHeader", userName(user));

    if (unsubscribeMessages) unsubscribeMessages();

    const q = query(
      collection(db, "chats", activeChatId, "messages"),
      orderBy("createdAt", "asc")
    );

    unsubscribeMessages = listen(q, snapshot => {
      const box = $("chatMessages");
      if (!box) return;

      box.innerHTML = "";

      snapshot.forEach(item => {
        const message = item.data();
        const row = document.createElement("div");

        row.className = message.uid === currentUser.uid
          ? "message mine"
          : "message theirs";

        row.textContent = message.text || "";
        box.appendChild(row);
      });

      box.scrollTop = box.scrollHeight;
    });

  } catch (error) {
    toast(error.message);
  }
}

if ($("sendDmBtn")) {
  $("sendDmBtn").addEventListener("click", sendMessage);
}

if ($("dmText")) {
  $("dmText").addEventListener("keydown", event => {
    if (event.key === "Enter") sendMessage();
  });
}

async function sendMessage() {
  const text = $("dmText")?.value.trim();

  if (!text || !activeChatId || !activeChatUser) {
    if (!activeChatUser) toast("Open a friend's chat first.");
    return;
  }

  try {
    await addDoc(
      collection(db, "chats", activeChatId, "messages"),
      {
        uid: currentUser.uid,
        text,
        createdAt: serverTimestamp()
      }
    );

    await updateDoc(doc(db, "chats", activeChatId), {
      updatedAt: serverTimestamp()
    });

    $("dmText").value = "";
  } catch (error) {
    toast(error.message);
  }
}

// ========================================
// PROFILE BUTTONS
// ========================================

if ($("editProfileBtn")) {
  $("editProfileBtn").addEventListener("click", async () => {
    const name = prompt("Enter your new display name:", currentUser.displayName || "");

    if (!name || !name.trim()) return;

    try {
      await updateProfile(currentUser, { displayName: name.trim() });

      await setDoc(doc(db, "users", currentUser.uid), {
        name: name.trim()
      }, { merge: true });

      setText("profileName", name.trim());
      toast("Profile updated!");
      loadUsers();
    } catch (error) {
      toast(error.message);
    }
  });
}

// ========================================
// PROFILE VIEW BUTTON
// ========================================

if ($("profileName")) {
  $("profileName").addEventListener("click", loadProfileViews);
}

// ========================================
// STARTUP
// ========================================

console.log("FUN app initialized 💜");

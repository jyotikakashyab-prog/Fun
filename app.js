
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut,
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
  onSnapshot,
  query,
  where,
  orderBy, 
  serverTimestamp,
  updateDoc,
  deleteDoc,
  limit
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// FIREBASE CONFIG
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

// IMPORTANT: Paste your own ImgBB key here.
// Do not share this key publicly.
const IMGBB_API_KEY = "968f890c4e86fc8f28d91fe5d9f7886b";

let currentUser = null;
let users = [];
let posts = [];
let stories = [];
let currentChatId = null;
let currentChatUser = null;
let unsubscribers = [];
let activePage = "homePage";

function toast(message) {
  const el = $("toast");
  if (!el) return;
  el.textContent = message;
  el.style.display = "block";
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.style.display = "none", 2800);
}

function message(id, text) {
  if ($(id)) $(id).textContent = text;
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

function avatarHTML(user, size = "") {
  const name = user?.name || user?.displayName || "FUN";
  const photo = user?.photoURL || "";
  return `<div class="avatar ${size}">${photo
    ? `<img src="${escapeHTML(photo)}" alt="">`
    : escapeHTML(name.charAt(0).toUpperCase())}</div>`;
}

function dateValue(value) {
  return value?.toMillis?.() || 0;
}

function sortNewest(items, field = "createdAt") {
  return [...items].sort((a, b) =>
    dateValue(b[field]) - dateValue(a[field])
  );
}

function setPage(pageId) {
  activePage = pageId;

  document.querySelectorAll(".page").forEach(page => {
    page.hidden = page.id !== pageId;
    page.classList.toggle("active", page.id === pageId);
  });

  document.querySelectorAll(".nav-btn").forEach(button => {
    button.classList.toggle("active", button.dataset.page === pageId);
  });

  if (pageId === "profilePage") loadMyProfile();
  if (pageId === "explorePage") renderExplore();
  if (pageId === "requestsPage") loadRequests();
  if (pageId === "notificationsPage") loadNotifications();
  if (pageId === "messagesPage") loadChats();
}

function stopListeners() {
  unsubscribers.forEach(unsubscribe => unsubscribe());
  unsubscribers = [];
}

async function uploadImage(file) {
  if (!IMGBB_API_KEY || IMGBB_API_KEY.includes("PASTE_")) {
    throw new Error("Add your ImgBB API key in app.js first.");
  }

  if (!file || !file.type.startsWith("image/")) {
    throw new Error("Please choose an image.");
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

// AUTHENTICATION

$("signupBtn")?.addEventListener("click", async () => {
  const name = $("authName").value.trim();
  const email = $("authEmail").value.trim();
  const password = $("authPassword").value;

  if (!name || !email || !password) {
    return message("authMessage", "Fill in all fields.");
  }

  try {
    message("authMessage", "Creating your account...");
    const result = await createUserWithEmailAndPassword(
      auth, email, password
    );

    await updateProfile(result.user, { displayName: name });

    await setDoc(doc(db, "users", result.user.uid), {
      uid: result.user.uid,
      name,
      displayName: name,
      email,
      username: "",
      bio: "",
      photoURL: "",
      createdAt: serverTimestamp()
    });

    toast("Welcome to FUN!");
  } catch (error) {
    message("authMessage", error.message);
  }
});

$("loginBtn")?.addEventListener("click", async () => {
  try {
    message("authMessage", "Logging in...");
    await signInWithEmailAndPassword(
      auth,
      $("authEmail").value.trim(),
      $("authPassword").value
    );
  } catch (error) {
    message("authMessage", error.message);
  }
});

$("googleBtn")?.addEventListener("click", async () => {
  try {
    const provider = new GoogleAuthProvider();
    const result = await signInWithPopup(auth, provider);
    const ref = doc(db, "users", result.user.uid);
    const existing = await getDoc(ref);

    if (!existing.exists()) {
      await setDoc(ref, {
        uid: result.user.uid,
        name: result.user.displayName || "FUN User",
        displayName: result.user.displayName || "FUN User",
        email: result.user.email || "",
        photoURL: result.user.photoURL || "",
        username: "",
        bio: "",
        createdAt: serverTimestamp()
      });
    }
  } catch (error) {
    message("authMessage", error.message);
  }
});

$("logoutBtn")?.addEventListener("click", async () => {
  try {
    stopListeners();
    await signOut(auth);
    toast("Logged out.");
  } catch (error) {
    toast(error.message);
  }
});

// AUTH STATE

onAuthStateChanged(auth, async user => {
  currentUser = user;
  stopListeners();

  if (!user) {
    $("authScreen").hidden = false;
    $("appScreen").hidden = true;
    $("bottomNav").hidden = true;
    return;
  }

  $("authScreen").hidden = true;
  $("appScreen").hidden = false;
  $("bottomNav").hidden = false;

  try {
    const userRef = doc(db, "users", user.uid);
    const existing = await getDoc(userRef);

    if (!existing.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        name: user.displayName || "FUN User",
        displayName: user.displayName || "FUN User",
        email: user.email || "",
        photoURL: user.photoURL || "",
        username: "",
        bio: "",
        createdAt: serverTimestamp()
      });
    }

    await loadUsers();
    listenToPosts();
    listenToStories();
    listenToSnaps();
    updateMyStats();
    loadMyProfile();
    loadChats();
  } catch (error) {
    console.error("App startup error:", error);
    toast("App error: " + error.message);
  }
});

// NAVIGATION

document.querySelectorAll(".nav-btn").forEach(button => {
  button.addEventListener("click", () => {
    setPage(button.dataset.page);
  });
});

$("brandHome")?.addEventListener("click", event => {
  event.preventDefault();
  setPage("homePage");
});

$("openCreate")?.addEventListener("click", () => setPage("createPage"));
$("openMessages")?.addEventListener("click", () => setPage("messagesPage"));
$("openNotifications")?.addEventListener("click", () => setPage("notificationsPage"));

$("createStoryBtn")?.addEventListener("click", () => {
  $("storyFile").click();
});

// LOAD USERS

async function loadUsers() {
  const snap = await getDocs(collection(db, "users"));
  users = snap.docs.map(d => ({ uid: d.id, ...d.data() }));
}

function getUser(uid) {
  return users.find(u => u.uid === uid) || {
    uid,
    name: "FUN User"
  };
}

// POSTS

function listenToPosts() {
  const unsub = onSnapshot(
    query(collection(db, "posts"), limit(100)),
    snapshot => {
      posts = sortNewest(
        snapshot.docs.map(d => ({ id: d.id, ...d.data() }))
      );
      renderFeed();
      renderMyPosts();
    },
    error => toast("Posts: " + error.message)
  );

  unsubscribers.push(unsub);
}

function renderFeed() {
  const feed = $("feed");
  if (!feed) return;

  feed.innerHTML = "";

  if (!posts.length) {
    feed.innerHTML = "<p>No posts yet. Be the first to share!</p>";
    return;
  }

  posts.forEach(post => {
    const person = getUser(post.uid);
    const card = document.createElement("article");
    card.className = "post-card";

    const media = post.mediaUrl
      ? `<img src="${escapeHTML(post.mediaUrl)}" alt="Post">`
      : "";

    card.innerHTML = `
      <div class="post-head">
        ${avatarHTML(person)}
        <div>
          <div class="post-author">${escapeHTML(post.author || person.name)}</div>
          <small>${post.uid === currentUser?.uid ? "You" : "FUN community"}</small>
        </div>
      </div>
      ${media}
      <div class="post-content">${escapeHTML(post.text || "")}</div>
      <div class="post-actions">
        <button class="like-btn">♡ Like</button>
        <button class="comment-toggle">💬 Comment</button>
        ${post.uid === currentUser?.uid ? '<button class="delete-post">Delete</button>' : ""}
      </div>
      <div class="comment-area" hidden>
        <div class="comments-list"></div>
        <input class="comment-input" placeholder="Write a comment...">
        <button class="send-comment secondary-btn">Send</button>
      </div>
    `;

    card.querySelector(".like-btn").addEventListener("click", async () => {
      await toggleLike(post.id);
    });

    card.querySelector(".comment-toggle").addEventListener("click", () => {
      const area = card.querySelector(".comment-area");
      area.hidden = !area.hidden;
      if (!area.hidden) loadComments(post.id, card);
    });

    card.querySelector(".send-comment").addEventListener("click", async () => {
      const input = card.querySelector(".comment-input");
      const text = input.value.trim();
      if (!text) return;

      try {
        await addDoc(collection(db, "posts", post.id, "comments"), {
          uid: currentUser.uid,
          name: currentUser.displayName || "FUN User",
          text,
          createdAt: serverTimestamp()
        });
        input.value = "";
        loadComments(post.id, card);
      } catch (error) {
        toast(error.message);
      }
    });

    card.querySelector(".delete-post")?.addEventListener("click", async () => {
      if (!confirm("Delete this post?")) return;
      try {
        await deleteDoc(doc(db, "posts", post.id));
        toast("Post deleted.");
      } catch (error) {
        toast(error.message);
      }
    });

    feed.appendChild(card);
  });
}

async function toggleLike(postId) {
  const likeRef = doc(db, "posts", postId, "likes", currentUser.uid);

  try {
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
}

async function loadComments(postId, card) {
  try {
    const snap = await getDocs(
      collection(db, "posts", postId, "comments")
    );

    const list = card.querySelector(".comments-list");
    list.innerHTML = "";

    snap.docs.forEach(d => {
      const comment = d.data();
      const p = document.createElement("p");
      p.textContent = `${comment.name || "User"}: ${comment.text || ""}`;
      list.appendChild(p);
    });
  } catch (error) {
    toast(error.message);
  }
}

// CREATE POST

$("publishBtn")?.addEventListener("click", async () => {
  const text = $("postText").value.trim();
  const file = $("postFile").files[0];
  const button = $("publishBtn");

  if (!text && !file) return message("postMessage", "Write something or choose an image.");

  button.disabled = true;
  message("postMessage", "Publishing...");

  try {
    const mediaUrl = file ? await uploadImage(file) : "";

    await addDoc(collection(db, "posts"), {
      uid: currentUser.uid,
      author: currentUser.displayName || "FUN User",
      text,
      mediaUrl,
      createdAt: serverTimestamp()
    });

    $("postText").value = "";
    $("postFile").value = "";
    message("postMessage", "Published successfully!");
    setPage("homePage");
  } catch (error) {
    message("postMessage", error.message);
  } finally {
    button.disabled = false;
  }
});

// STORIES

function listenToStories() {
  const unsub = onSnapshot(
    query(collection(db, "stories"), limit(100)),
    snapshot => {
      const now = Date.now();

      stories = sortNewest(
        snapshot.docs.map(d => ({ id: d.id, ...d.data() }))
      ).filter(story => {
        const expiry = story.expiresAt?.toMillis?.();
        return !expiry || expiry > now;
      });

      renderStories();
    },
    error => toast("Stories: " + error.message)
  );

  unsubscribers.push(unsub);
}

function renderStories() {
  const list = $("storiesList");
  if (!list) return;

  list.innerHTML = "";

  stories.forEach(story => {
    const person = getUser(story.uid);
    const item = document.createElement("button");
    item.className = "story-item";

    item.innerHTML = `
      ${story.mediaUrl
        ? `<img src="${escapeHTML(story.mediaUrl)}" alt="">`
        : avatarHTML(person)}
      <div>${escapeHTML(person.name || story.author || "Story")}</div>
    `;

    item.addEventListener("click", () => {
      if (story.mediaUrl) window.open(story.mediaUrl, "_blank");
      else toast(story.text || "Story");
    });

    list.appendChild(item);
  });
}

$("storyFile")?.addEventListener("change", async event => {
  const file = event.target.files[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    toast("For now, Stories support images only.");
    event.target.value = "";
    return;
  }

  try {
    toast("Uploading Story...");
    const mediaUrl = await uploadImage(file);

    await addDoc(collection(db, "stories"), {
      uid: currentUser.uid,
      author: currentUser.displayName || "FUN User",
      mediaUrl,
      text: "",
      createdAt: serverTimestamp(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
    });

    toast("Story shared!");
  } catch (error) {
    toast(error.message);
  }

  event.target.value = "";
});

// EXPLORE

function renderExplore(search = "") {
  const grid = $("exploreGrid");
  if (!grid) return;

  grid.innerHTML = "";

  users
    .filter(user => user.uid !== currentUser?.uid)
    .filter(user => {
      const term = search.toLowerCase();
      return (user.name || "").toLowerCase().includes(term) ||
        (user.username || "").toLowerCase().includes(term);
    })
    .forEach(user => {
      const item = document.createElement("div");
      item.className = "user-item";
      item.innerHTML = `
        ${avatarHTML(user)}
        <div>
          <strong>${escapeHTML(user.name || "FUN User")}</strong>
          <small>@${escapeHTML(user.username || "user")}</small>
        </div>
      `;

      item.addEventListener("click", () => openOtherProfile(user));
      grid.appendChild(item);
    });
}

$("userSearch")?.addEventListener("input", event => {
  renderExplore(event.target.value);
});

// PROFILE

async function loadMyProfile() {
  if (!currentUser) return;

  try {
    const snap = await getDoc(doc(db, "users", currentUser.uid));
    const profile = snap.exists() ? snap.data() : {};

    $("profileName").textContent =
      profile.name || currentUser.displayName || "FUN User";

    $("profileEmail").textContent = currentUser.email || "";
    $("profileBio").textContent = profile.bio || "";

    const avatar = $("profileAvatar");
    avatar.innerHTML = avatarHTML({
      name: profile.name || currentUser.displayName,
      photoURL: profile.photoURL || currentUser.photoURL
    }).replace(/^<div class="avatar[^>]*>|<\/div>$/g, "");

    renderMyPosts();
  } catch (error) {
    console.error(error);
  }
}

function renderMyPosts() {
  const container = $("myPosts");
  if (!container || !currentUser) return;

  const mine = posts.filter(p => p.uid === currentUser.uid);
  container.innerHTML = "";

  mine.forEach(post => {
    const item = document.createElement("div");
    item.className = "post-card";
    item.innerHTML = `
      ${post.mediaUrl ? `<img src="${escapeHTML(post.mediaUrl)}" alt="">` : ""}
      <div class="post-content">${escapeHTML(post.text || "")}</div>
    `;
    container.appendChild(item);
  });
}

async function updateMyStats() {
  if (!currentUser) return;

  try {
    const allPosts = await getDocs(
      query(collection(db, "posts"), where("uid", "==", currentUser.uid))
    );

    const followers = await getDocs(
      query(collection(db, "follows"), where("followingId", "==", currentUser.uid))
    );

    const following = await getDocs(
      query(collection(db, "follows"), where("followerId", "==", currentUser.uid))
    );

    $("postCount").textContent = allPosts.size;
    $("followerCount").textContent = followers.size;
    $("followingCount").textContent = following.size;
  } catch (error) {
    console.error("Stats error:", error);
  }
}

// OTHER PROFILE

async function openOtherProfile(user) {
  setPage("otherProfilePage");

  $("otherName").textContent = user.name || "FUN User";
  $("otherEmail").textContent = user.email || "";
  $("otherBio").textContent = user.bio || "";

  const avatar = $("otherAvatar");
  avatar.innerHTML = avatarHTML(user, "large").replace(
    /^<div class="avatar[^>]*>|<\/div>$/g, ""
  );

  try {
    const [userPosts, followers, following] = await Promise.all([
      getDocs(query(collection(db, "posts"), where("uid", "==", user.uid))),
      getDocs(query(collection(db, "follows"), where("followingId", "==", user.uid))),
      getDocs(query(collection(db, "follows"), where("followerId", "==", user.uid)))
    ]);

    $("otherPostCount").textContent = userPosts.size;
    $("otherFollowerCount").textContent = followers.size;
    $("otherFollowingCount").textContent = following.size;

    $("otherPosts").innerHTML = "";
    userPosts.docs.forEach(d => {
      const post = d.data();
      const item = document.createElement("div");
      item.className = "post-card";
      item.innerHTML = `
        ${post.mediaUrl ? `<img src="${escapeHTML(post.mediaUrl)}" alt="">` : ""}
        <div class="post-content">${escapeHTML(post.text || "")}</div>
      `;
      $("otherPosts").appendChild(item);
    });

    const followRef = doc(
      db, "follows", `${currentUser.uid}_${user.uid}`
    );
    const isFollowing = (await getDoc(followRef)).exists();

    $("followBtn").textContent = isFollowing ? "Following" : "Follow";

    $("followBtn").onclick = () => toggleFollow(user);
    $("messageUserBtn").onclick = () => openChat(user);
  } catch (error) {
    toast(error.message);
  }
$("backToInbox")?.addEventListener("click", (event) => {
  event.preventDefault();

  const chatWindow = $("chatWindow");
  const inboxScreen = $("inboxScreen");

  if (chatWindow) chatWindow.hidden = true;
  if (inboxScreen) inboxScreen.hidden = false;

  if (chatMessagesUnsub) {
    chatMessagesUnsub();
    chatMessagesUnsub = null;
  }

  currentChatId = null;
  currentChatUser = null;

  loadChats();
});

async function toggleFollow(user) {
  const followRef = doc(
    db, "follows", `${currentUser.uid}_${user.uid}`
  );

  try {
    const existing = await getDoc(followRef);

    if (existing.exists()) {
      await deleteDoc(followRef);
      $("followBtn").textContent = "Follow";
    } else {
      await setDoc(followRef, {
        followerId: currentUser.uid,
        followingId: user.uid,
        createdAt: serverTimestamp()
      });

      await addDoc(collection(db, "friendRequests"), {
        from: currentUser.uid,
        fromName: currentUser.displayName || "FUN User",

      
// OTHER PROFILE

async function openOtherProfile(user) {
  setPage("otherProfilePage");

  $("otherName").textContent = user.name || "FUN User";
  $("otherEmail").textContent = user.email || "";
  $("otherBio").textContent = user.bio || "";

  const avatar = $("otherAvatar");
  avatar.innerHTML = avatarHTML(user, "large").replace(
    /^<div class="avatar[^>]*>|<\/div>$/g, ""
  );

  try {
    const [userPosts, followers, following] = await Promise.all([
      getDocs(query(collection(db, "posts"), where("uid", "==", user.uid))),
      getDocs(query(collection(db, "follows"), where("followingId", "==", user.uid))),
      getDocs(query(collection(db, "follows"), where("followerId", "==", user.uid)))
    ]);

    $("otherPostCount").textContent = userPosts.size;
    $("otherFollowerCount").textContent = followers.size;
    $("otherFollowingCount").textContent = following.size;

    $("otherPosts").innerHTML = "";

    userPosts.docs.forEach(d => {
      const post = d.data();
      const item = document.createElement("div");
      item.className = "post-card";

      item.innerHTML = `
        ${post.mediaUrl ? `<img src="${escapeHTML(post.mediaUrl)}" alt="">` : ""}
        <div class="post-content">${escapeHTML(post.text || "")}</div>
      `;

      $("otherPosts").appendChild(item);
    });

    const followRef = doc(
      db, "follows", `${currentUser.uid}_${user.uid}`
    );

    const isFollowing = (await getDoc(followRef)).exists();

    $("followBtn").textContent = isFollowing ? "Following" : "Follow";

    $("followBtn").onclick = () => toggleFollow(user);
    $("messageUserBtn").onclick = () => openChat(user);

  } catch (error) {
    toast(error.message);
  }
}

// BACK TO INBOX BUTTON

$("backToInbox")?.addEventListener("click", (event) => {
  event.preventDefault();

  const chatWindow = $("chatWindow");
  const inboxScreen = $("inboxScreen");

  if (chatWindow) chatWindow.hidden = true;
  if (inboxScreen) inboxScreen.hidden = false;

  if (chatMessagesUnsub) {
    chatMessagesUnsub();
    chatMessagesUnsub = null;
  }

  currentChatId = null;
  currentChatUser = null;

  loadChats();
});
  

// FOLLOW REQUESTS

async function loadRequests() {
  if (!currentUser) return;

  try {
    const snap = await getDocs(
      query(collection(db, "friendRequests"), where("to", "==", currentUser.uid))
    );

    const container = $("followRequests");
    container.innerHTML = "";

    snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .filter(r => r.status === "pending")
      .forEach(request => {
        const item = document.createElement("div");
        item.className = "user-item";
        item.innerHTML = `
          <strong>${escapeHTML(request.fromName || "Someone")}</strong>
          <button class="primary-btn">Accept</button>
          <button class="secondary-btn">Reject</button>
        `;

        item.querySelector(".primary-btn").onclick = () =>
          respondRequest(request, "accepted");

        item.querySelector(".secondary-btn").onclick = () =>
          respondRequest(request, "rejected");

        container.appendChild(item);
      });

    if (!container.children.length) {
      container.textContent = "No pending requests.";
    }
  } catch (error) {
    toast(error.message);
  }
}

async function respondRequest(request, status) {
  try {
    await updateDoc(doc(db, "friendRequests", request.id), { status });

    if (status === "accepted") {
      await setDoc(
        doc(db, "follows", `${request.from}_${currentUser.uid}`),
        {
          followerId: request.from,
          followingId: currentUser.uid,
          createdAt: serverTimestamp()
        }
      );
    }

    loadRequests();
    updateMyStats();
  } catch (error) {
    toast(error.message);
  }
}

// NOTIFICATIONS

async function loadNotifications() {
  if (!currentUser) return;

  try {
    const snap = await getDocs(
      query(collection(db, "friendRequests"), where("to", "==", currentUser.uid))
    );

    const container = $("notificationsList");
    container.innerHTML = "";

    snap.docs.forEach(d => {
      const request = d.data();
      const item = document.createElement("div");
      item.className = "user-item";
      item.textContent =
        `${request.fromName || "Someone"} sent you a follow request (${request.status}).`;
      container.appendChild(item);
    });

    if (!container.children.length) {
      container.textContent = "No notifications yet.";
    }
  } catch (error) {
    toast(error.message);
  }
}

 // MESSAGES — INSTAGRAM STYLE

let chatMessagesUnsub = null;

function getChatPerson(chat) {
  const otherUid = chat.members.find(uid => uid !== currentUser.uid);
  return getUser(otherUid);
}

function formatMessageTime(timestamp) {
  if (!timestamp?.toDate) return "";
  return timestamp.toDate().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });
}

// SEARCH PEOPLE TO START A CHAT
function searchPeopleToMessage(search = "") {
  const container = $("newChatResults");
  if (!container) return;

  container.innerHTML = "";

  const term = search.trim().toLowerCase();

  if (!term) return;

  const matches = users.filter(user =>
    user.uid !== currentUser?.uid &&
    (
      (user.name || "").toLowerCase().includes(term) ||
      (user.username || "").toLowerCase().includes(term)
    )
  ).slice(0, 15);

  if (!matches.length) {
    container.textContent = "No people found.";
    return;
  }

  matches.forEach(user => {
    const button = document.createElement("button");
    button.className = "user-item";
    button.innerHTML = `
      ${avatarHTML(user)}
      <div>
        <strong>${escapeHTML(user.name || "FUN User")}</strong>
        <small>@${escapeHTML(user.username || "user")}</small>
      </div>
      <span>Message</span>
    `;

    button.onclick = () => openChat(user);
    container.appendChild(button);
  });
}

$("newChatSearch")?.addEventListener("input", event => {
  searchPeopleToMessage(event.target.value);
});

// LOAD INBOX
async function loadChats() {
  if (!currentUser) return;

  try {
    const snap = await getDocs(
      query(
        collection(db, "chats"),
        where("members", "array-contains", currentUser.uid)
      )
    );

    const container = $("chatList");
    if (!container) return;

    container.innerHTML = "";

    const chatItems = await Promise.all(
      snap.docs.map(async d => {
        const chat = { id: d.id, ...d.data() };
        const person = getChatPerson(chat);

        let lastMessage = null;

        try {
          const latest = await getDocs(
            query(
              collection(db, "chats", chat.id, "messages"),
              orderBy("createdAt", "desc"),
              limit(1)
            )
          );

          if (!latest.empty) {
            lastMessage = latest.docs[0].data();
          }
        } catch (error) {
          console.error("Last message error:", error);
        }

        return { chat, person, lastMessage };
      })
    );

    chatItems.sort((a, b) =>
      dateValue(b.lastMessage?.createdAt) -
      dateValue(a.lastMessage?.createdAt)
    );

    chatItems.forEach(({ chat, person, lastMessage }) => {
      const button = document.createElement("button");
      button.className = "user-item chat-inbox-item";

      const preview = lastMessage
        ? `${lastMessage.uid === currentUser.uid ? "You: " : ""}${lastMessage.text || ""}`
        : "Start a conversation";

      button.innerHTML = `
        ${avatarHTML(person)}
        <div class="chat-inbox-details">
          <strong>${escapeHTML(person.name || "FUN User")}</strong>
          <small>${escapeHTML(preview)}</small>
        </div>
        <span class="chat-time">
          ${escapeHTML(formatMessageTime(lastMessage?.createdAt))}
        </span>
      `;

      button.onclick = () => openChat(person, chat.id);
      container.appendChild(button);
    });

    if (!container.children.length) {
      container.textContent = "No conversations yet. Search for someone above!";
    }
  } catch (error) {
    toast("Inbox: " + error.message);
  }
}

// OPEN OR CREATE CONVERSATION
async function openChat(user, existingChatId = null) {
  if (!currentUser || !user?.uid) return;

  try {
    currentChatUser = user;
    currentChatId = existingChatId;

    if (!currentChatId) {
      const snap = await getDocs(
        query(
          collection(db, "chats"),
          where("members", "array-contains", currentUser.uid)
        )
      );

      const existing = snap.docs.find(d =>
        d.data().members.includes(user.uid)
      );

      if (existing) {
        currentChatId = existing.id;
      } else {
        const newChat = await addDoc(collection(db, "chats"), {
          members: [currentUser.uid, user.uid],
          createdAt: serverTimestamp()
        });

        currentChatId = newChat.id;
      }
    }

    const header = $("chatHeader");

    if (header) {
      header.innerHTML = `
        ${avatarHTML(user)}
        <strong>${escapeHTML(user.name || "FUN User")}</strong>
      `;
    }

    $("inboxScreen").hidden = true;
    $("chatWindow").hidden = false;

    const search = $("newChatSearch");
    if (search) search.value = "";

    if ($("newChatResults")) {
      $("newChatResults").innerHTML = "";
    }

    loadChatMessages();

  } catch (error) {
    toast("Could not open chat: " + error.message);
  }
}

// LIVE CHAT MESSAGES
function loadChatMessages() {
  if (!currentChatId) return;

  if (chatMessagesUnsub) {
    chatMessagesUnsub();
    chatMessagesUnsub = null;
  }

  const container = $("chatMessages");
  if (!container) return;

  container.innerHTML = "Loading messages...";

  const messagesQuery = query(
    collection(db, "chats", currentChatId, "messages"),
    orderBy("createdAt", "asc"),
    limit(100)
  );

  chatMessagesUnsub = onSnapshot(
    messagesQuery,
    snapshot => {
      container.innerHTML = "";

      if (snapshot.empty) {
        container.innerHTML = "<p>Say hello and start chatting!</p>";
        return;
      }

      snapshot.docs.forEach(d => {
        const msg = d.data();
        const mine = msg.uid === currentUser.uid;

        const sender = mine
          ? {
              name: "You",
              photoURL: currentUser.photoURL || ""
            }
          : {
              name: msg.senderName || currentChatUser?.name || "FUN User",
              photoURL: msg.senderPhoto || currentChatUser?.photoURL || ""
            };

        const item = document.createElement("div");
        item.className = mine
          ? "chat-message mine"
          : "chat-message theirs";

        item.innerHTML = `
          <div class="chat-sender">${avatarHTML(sender, "chat-avatar")}
            <strong>${escapeHTML(sender.name)}</strong>
          </div>
          <div class="chat-bubble">${escapeHTML(msg.text || "")}</div>
          <small class="chat-message-time">
            ${escapeHTML(formatMessageTime(msg.createdAt))}
          </small>
        `;

        container.appendChild(item);
      });

      container.scrollTop = container.scrollHeight;
    },
    error => toast("Messages: " + error.message)
  );
}

// SEND MESSAGE
async function sendDirectMessage() {
  const input = $("dmText");
  const text = input?.value.trim();

  if (!text || !currentChatId || !currentChatUser) return;

  const button = $("sendDmBtn");
  if (button) button.disabled = true;

  try {
    await addDoc(
      collection(db, "chats", currentChatId, "messages"),
      {
        uid: currentUser.uid,
        senderName: currentUser.displayName || "FUN User",
        senderPhoto: currentUser.photoURL || "",
        text,
        createdAt: serverTimestamp()
      }
    );

    input.value = "";
  } catch (error) {
    toast("Message failed: " + error.message);
  } finally {
    if (button) button.disabled = false;
  }
}

$("sendDmBtn")?.addEventListener("click", sendDirectMessage);

$("dmText")?.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendDirectMessage();
  }
});


// RECEIVED SNAPS

function listenToSnaps() {
  const unsub = onSnapshot(
    query(collection(db, "snaps"), where("to", "==", currentUser.uid)),
    snapshot => {
      const container = $("receivedSnaps");
      container.innerHTML = "";

      const received = sortNewest(
        snapshot.docs.map(d => ({ id: d.id, ...d.data() }))
      ).filter(s => {
        const expiry = s.expiresAt?.toMillis?.();
        return s.status !== "opened" && (!expiry || expiry > Date.now());
      });

      received.forEach(snap => {
        const item = document.createElement("button");
        item.className = "user-item snap-item";
        item.innerHTML = `
          <strong>${escapeHTML(snap.fromName || "A friend")}</strong>
          <span> · New Snap</span>
        `;
        container.appendChild(item);
      });

      if (!received.length) {
        container.textContent = "No new Snaps.";
      }
    },
    error => toast("Snaps: " + error.message)
  );

  unsubscribers.push(unsub);
}

// REELS
// Video file hosting is not configured. Use a publicly accessible
// video URL until a video-hosting service is connected.

$("publishReelBtn")?.addEventListener("click", async () => {
  const file = $("reelFile").files[0];
  const caption = $("reelCaption").value.trim();

  if (file) {
    return message(
      "reelMessage",
      "Video hosting isn't connected yet. We'll add this separately."
    );
  }

  const url = prompt("Paste a publicly accessible video URL:");
  if (!url || !/^https?:\/\//i.test(url)) {
    return message("reelMessage", "Enter a valid video URL.");
  }

  try {
    await addDoc(collection(db, "reels"), {
      uid: currentUser.uid,
      author: currentUser.displayName || "FUN User",
      videoUrl: url,
      caption,
      createdAt: serverTimestamp()
    });

    $("reelCaption").value = "";
    message("reelMessage", "Reel shared!");
    loadReels();
  } catch (error) {
    message("reelMessage", error.message);
  }
});

async function loadReels() {
  try {
    const snap = await getDocs(
      query(collection(db, "reels"), limit(50))
    );

    const container = $("reelsFeed");
    container.innerHTML = "";

    sortNewest(snap.docs.map(d => d.data())).forEach(reel => {
      const card = document.createElement("div");
      card.className = "reel-card";

      const video = document.createElement("video");
      video.src = reel.videoUrl;
      video.controls = true;
      video.playsInline = true;

      const caption = document.createElement("p");
      caption.textContent = reel.caption || "";

      card.append(video, caption);
      container.appendChild(card);
    });
  } catch (error) {
    console.error(error);
  }
}

$("reelsPage")?.addEventListener("click", () => loadReels());

console.log("FUN app initialized ✨");

  // ==============================
// FUN THEME & FONT CUSTOMIZATION
// ==============================

const themeOptions = [
  "pink", "purple", "blue", "mint",
  "peach", "sage", "cream", "dark"
];

const fontOptions = [
  "Poppins", "Quicksand", "Nunito",
  "Playfair Display", "DM Sans",
  "Lora", "Outfit", "Comfortaa"
];

function applyFUNAppearance(theme, font) {

  if (!themeOptions.includes(theme)) theme = "pink";
  if (!fontOptions.includes(font)) font = "Poppins";

  document.documentElement.dataset.theme = theme;

  document.documentElement.style.setProperty(
    "--app-font",
    `"${font}"`
  );

  document.querySelectorAll(".theme-select").forEach(select => {
    select.value = theme;
  });

  document.querySelectorAll(".font-select").forEach(select => {
    select.value = font;
  });

  localStorage.setItem("funTheme", theme);
  localStorage.setItem("funFont", font);
}

// Load saved appearance
const savedFUNTheme = localStorage.getItem("funTheme") || "pink";
const savedFUNFont = localStorage.getItem("funFont") || "Poppins";

applyFUNAppearance(savedFUNTheme, savedFUNFont);

// Theme selection
document.addEventListener("change", event => {

  if (event.target.matches(".theme-select")) {
    applyFUNAppearance(
      event.target.value,
      localStorage.getItem("funFont") || "Poppins"
    );
  }

  if (event.target.matches(".font-select")) {
    applyFUNAppearance(
      localStorage.getItem("funTheme") || "pink",
      event.target.value
    );
  }

});

// Reset appearance
document.addEventListener("click", event => {

  if (event.target.closest(".reset-appearance")) {
    applyFUNAppearance("pink", "Poppins");
  }

});

// Open Settings from Profile
document.addEventListener("click", event => {

  if (event.target.closest("[data-open-settings]")) {
    setPage("settingsPage");
  }

});

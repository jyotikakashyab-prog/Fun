import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut, updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, addDoc, collection, getDocs, onSnapshot,
  query, where, orderBy, serverTimestamp, updateDoc, deleteDoc, limit, limitToLast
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

// Paste your NEW ImgBB key here
const IMGBB_API_KEY = "f09ae9bd754027fabf645c21f8b2c199";

let currentUser = null;
let pendingName = "";
let users = [];
let posts = [];
let stories = [];
let currentChatId = null;
let currentChatUser = null;
let chatMessagesUnsub = null;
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
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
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
  return [...items].sort((a, b) => dateValue(b[field]) - dateValue(a[field]));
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
  if (pageId === "profilePage") { loadMyProfile(); updateMyStats(); }
  if (pageId === "explorePage") renderExplore();
  if (pageId === "requestsPage") loadRequests();
  if (pageId === "notificationsPage") loadNotifications();
  if (pageId === "messagesPage") loadChats();
  if (pageId === "reelsPage") loadReels();
}

function stopListeners() {
  unsubscribers.forEach(unsubscribe => unsubscribe());
  unsubscribers = [];
  chatMessagesUnsub?.();
  chatMessagesUnsub = null;
  currentChatId = null;
  currentChatUser = null;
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
    pendingName = name;
    const result = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(result.user, { displayName: name });
    await setDoc(doc(db, "users", result.user.uid), {
      uid: result.user.uid, name, displayName: name, email,
      username: "", bio: "", photoURL: "", createdAt: serverTimestamp()
    });
    toast("Welcome to FUN!");
  } catch (error) {
    pendingName = "";
    message("authMessage", error.message);
  }
});

$("loginBtn")?.addEventListener("click", async () => {
  try {
    message("authMessage", "Logging in...");
    await signInWithEmailAndPassword(
      auth, $("authEmail").value.trim(), $("authPassword").value
    );
  } catch (error) {
    message("authMessage", error.message);
  }
});

$("googleBtn")?.addEventListener("click", async () => {
  try {
    // The auth state listener below creates the profile
    await signInWithPopup(auth, new GoogleAuthProvider());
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
    pendingName = "";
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
      const name = pendingName || user.displayName || "FUN User";
      await setDoc(userRef, {
        uid: user.uid, name, displayName: name, email: user.email || "",
        photoURL: user.photoURL || "", username: "", bio: "",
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
  button.addEventListener("click", () => setPage(button.dataset.page));
});

$("brandHome")?.addEventListener("click", event => {
  event.preventDefault();
  setPage("homePage");
});

$("openCreate")?.addEventListener("click", () => setPage("createPage"));
$("openMessages")?.addEventListener("click", () => setPage("messagesPage"));
$("openNotifications")?.addEventListener("click", () => setPage("notificationsPage"));
$("createStoryBtn")?.addEventListener("click", () => $("storyFile").click());
// USERS
async function loadUsers() {
  const snap = await getDocs(collection(db, "users"));
  users = snap.docs.map(d => ({ uid: d.id, ...d.data() }));
}

function getUser(uid) {
  return users.find(u => u.uid === uid) || { uid, name: "FUN User" };
}

// POSTS
function listenToPosts() {
  unsubscribers.push(onSnapshot(
    query(collection(db, "posts"), orderBy("createdAt", "desc"), limit(100)),
    snapshot => {
      posts = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      renderFeed();
      renderMyPosts();
    },
    error => toast("Posts: " + error.message)
  ));
}

function postHTML(post) {
  return `
    ${post.mediaUrl ? `<img src="${escapeHTML(post.mediaUrl)}" alt="Post">` : ""}
    <div class="post-content">${escapeHTML(post.text || "")}</div>`;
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
    card.innerHTML = `
      <div class="post-head">
        ${avatarHTML(person)}
        <div>
          <div class="post-author">${escapeHTML(post.author || person.name)}</div>
          <small>${post.uid === currentUser?.uid ? "You" : "FUN community"}</small>
        </div>
      </div>
      ${postHTML(post)}
      <div class="post-actions">
        <button class="like-btn">♡ Like</button>
        <button class="comment-toggle">💬 Comment</button>
        ${post.uid === currentUser?.uid ? '<button class="delete-post">Delete</button>' : ""}
      </div>
      <div class="comment-area" hidden>
        <div class="comments-list"></div>
        <input class="comment-input" placeholder="Write a comment...">
        <button class="send-comment secondary-btn">Send</button>
      </div>`;

    const likeBtn = card.querySelector(".like-btn");
    likeBtn.addEventListener("click", () => toggleLike(post.id, likeBtn));
    getDoc(doc(db, "posts", post.id, "likes", currentUser.uid))
      .then(s => { if (s.exists()) likeBtn.textContent = "♥ Liked"; })
      .catch(console.error);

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

async function toggleLike(postId, button) {
  const likeRef = doc(db, "posts", postId, "likes", currentUser.uid);
  try {
    if ((await getDoc(likeRef)).exists()) {
      await deleteDoc(likeRef);
      button.textContent = "♡ Like";
    } else {
      await setDoc(likeRef, { uid: currentUser.uid, createdAt: serverTimestamp() });
      button.textContent = "♥ Liked";
    }
  } catch (error) {
    toast(error.message);
  }
}

async function loadComments(postId, card) {
  try {
    const snap = await getDocs(query(
      collection(db, "posts", postId, "comments"), orderBy("createdAt", "asc")
    ));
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
      text, mediaUrl,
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
  unsubscribers.push(onSnapshot(
    query(collection(db, "stories"), orderBy("createdAt", "desc"), limit(100)),
    snapshot => {
      stories = snapshot.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(s => {
          const expiry = s.expiresAt?.toMillis?.();
          return !expiry || expiry > Date.now();
        });
      renderStories();
    },
    error => toast("Stories: " + error.message)
  ));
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
      <div>${escapeHTML(person.name || story.author || "Story")}</div>`;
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
function matchPeople(search) {
  const term = search.trim().toLowerCase();
  return users.filter(u =>
    u.uid !== currentUser?.uid &&
    ((u.name || "").toLowerCase().includes(term) ||
     (u.username || "").toLowerCase().includes(term))
  );
}

function userRow(user, tag, extra = "") {
  const item = document.createElement(tag);
  item.className = "user-item";
  item.innerHTML = `
    ${avatarHTML(user)}
    <div>
      <strong>${escapeHTML(user.name || "FUN User")}</strong>
      <small>@${escapeHTML(user.username || "user")}</small>
    </div>${extra}`;
  return item;
}

function renderExplore(search = "") {
  const grid = $("exploreGrid");
  if (!grid) return;
  grid.innerHTML = "";
  matchPeople(search).forEach(user => {
    const item = userRow(user, "div");
    item.addEventListener("click", () => openOtherProfile(user));
    grid.appendChild(item);
  });
}

$("userSearch")?.addEventListener("input", e => renderExplore(e.target.value));

// PROFILE
async function loadMyProfile() {
  if (!currentUser) return;
  try {
    const snap = await getDoc(doc(db, "users", currentUser.uid));
    const profile = snap.exists() ? snap.data() : {};
    $("profileName").textContent = profile.name || currentUser.displayName || "FUN User";
    $("profileEmail").textContent = currentUser.email || "";
    $("profileBio").textContent = profile.bio || "";
    $("profileAvatar").innerHTML = avatarHTML({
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
  container.innerHTML = "";
  posts.filter(p => p.uid === currentUser.uid).forEach(post => {
    const item = document.createElement("div");
    item.className = "post-card";
    item.innerHTML = postHTML(post);
    container.appendChild(item);
  });
}

async function updateMyStats() {
  if (!currentUser) return;
  try {
    const mine = (name, field) =>
      getDocs(query(collection(db, name), where(field, "==", currentUser.uid)));
    $("postCount").textContent = (await mine("posts", "uid")).size;
    $("followerCount").textContent = (await mine("follows", "followingId")).size;
    $("followingCount").textContent = (await mine("follows", "followerId")).size;
  } catch (error) {
    console.error("Stats error:", error);
  }
}

// OTHER PROFILE
async function openOtherProfile(user) {
  setPage("otherProfilePage");
  $("otherName").textContent = user.name || "FUN User";
  $("otherEmail").textContent = user.username ? "@" + user.username : "";
  $("otherBio").textContent = user.bio || "";
  $("otherAvatar").innerHTML = avatarHTML(user, "large")
    .replace(/^<div class="avatar[^>]*>|<\/div>$/g, "");
  $("followBtn").onclick = () => toggleFollow(user);
  $("messageUserBtn").onclick = () => openChat(user);

  try {
    const find = (name, field) =>
      getDocs(query(collection(db, name), where(field, "==", user.uid)));
    const [userPosts, followers, following] = await Promise.all([
      find("posts", "uid"),
      find("follows", "followingId"),
      find("follows", "followerId")
    ]);
    $("otherPostCount").textContent = userPosts.size;
    $("otherFollowerCount").textContent = followers.size;
    $("otherFollowingCount").textContent = following.size;
    $("otherPosts").innerHTML = "";
    userPosts.docs.forEach(d => {
      const item = document.createElement("div");
      item.className = "post-card";
      item.innerHTML = postHTML(d.data());
      $("otherPosts").appendChild(item);
    });

    const isFollowing = (await getDoc(
      doc(db, "follows", `${currentUser.uid}_${user.uid}`)
    )).exists();
    const sent = await getSentRequests(user.uid);
    const pending = sent.docs.some(d => d.data().status === "pending");
    $("followBtn").textContent =
      isFollowing ? "Following" : pending ? "Requested" : "Follow";
  } catch (error) {
    toast(error.message);
  }
}

// FOLLOW / UNFOLLOW
function getSentRequests(uid) {
  return getDocs(query(collection(db, "friendRequests"),
    where("from", "==", currentUser.uid), where("to", "==", uid)));
}

async function toggleFollow(user) {
  if (!currentUser || !user?.uid) return;
  const followRef = doc(db, "follows", `${currentUser.uid}_${user.uid}`);
  try {
    const following = (await getDoc(followRef)).exists();
    const sent = await getSentRequests(user.uid);
    const pending = sent.docs.some(d => d.data().status === "pending");

    if (following || pending) {
      if (following) await deleteDoc(followRef);
      await Promise.all(sent.docs.map(d => deleteDoc(d.ref)));
      $("followBtn").textContent = "Follow";
    } else {
      await addDoc(collection(db, "friendRequests"), {
        from: currentUser.uid,
        fromName: currentUser.displayName || "FUN User",
        to: user.uid,
        status: "pending",
        createdAt: serverTimestamp()
      });
      $("followBtn").textContent = "Requested";
      toast("Follow request sent!");
    }
    updateMyStats();
  } catch (error) {
    toast(error.message);
  }
}

// FOLLOW REQUESTS AND NOTIFICATIONS
function getMyRequests() {
  return getDocs(query(collection(db, "friendRequests"),
    where("to", "==", currentUser.uid)));
}

async function loadRequests() {
  if (!currentUser) return;
  try {
    const snap = await getMyRequests();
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
          <button class="secondary-btn">Reject</button>`;
        item.querySelector(".primary-btn").onclick = () => respondRequest(request, "accepted");
        item.querySelector(".secondary-btn").onclick = () => respondRequest(request, "rejected");
        container.appendChild(item);
      });
    if (!container.children.length) container.textContent = "No pending requests.";
  } catch (error) {
    toast(error.message);
  }
}

async function respondRequest(request, status) {
  try {
    await updateDoc(doc(db, "friendRequests", request.id), { status });
    if (status === "accepted") {
      await setDoc(doc(db, "follows", `${request.from}_${currentUser.uid}`), {
        followerId: request.from,
        followingId: currentUser.uid,
        createdAt: serverTimestamp()
      });
    }
    loadRequests();
    updateMyStats();
  } catch (error) {
    toast(error.message);
  }
}

async function loadNotifications() {
  if (!currentUser) return;
  try {
    const snap = await getMyRequests();
    const container = $("notificationsList");
    container.innerHTML = "";
    snap.docs.forEach(d => {
      const r = d.data();
      const item = document.createElement("div");
      item.className = "user-item";
      item.textContent = `${r.fromName || "Someone"} sent you a follow request (${r.status}).`;
      container.appendChild(item);
    });
    if (!container.children.length) container.textContent = "No notifications yet.";
  } catch (error) {
    toast(error.message);
  }
}

// MESSAGES
function formatMessageTime(timestamp) {
  if (!timestamp?.toDate) return "";
  return timestamp.toDate().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

$("newChatSearch")?.addEventListener("input", event => {
  const container = $("newChatResults");
  if (!container) return;
  container.innerHTML = "";
  const term = event.target.value;
  if (!term.trim()) return;

  const matches = matchPeople(term).slice(0, 15);
  if (!matches.length) {
    container.textContent = "No people found.";
    return;
  }
  matches.forEach(user => {
    const button = userRow(user, "button", "<span>Message</span>");
    button.onclick = () => openChat(user);
    container.appendChild(button);
  });
});

$("backToInbox")?.addEventListener("click", event => {
  event.preventDefault();
  if ($("chatWindow")) $("chatWindow").hidden = true;
  if ($("inboxScreen")) $("inboxScreen").hidden = false;
  chatMessagesUnsub?.();
  chatMessagesUnsub = null;
  currentChatId = null;
  currentChatUser = null;
  loadChats();
});

function getMyChats() {
  return getDocs(query(collection(db, "chats"),
    where("members", "array-contains", currentUser.uid)));
}

async function loadChats() {
  if (!currentUser) return;
  try {
    const snap = await getMyChats();
    const container = $("chatList");
    if (!container) return;

    const items = await Promise.all(snap.docs.map(async d => {
      const chat = { id: d.id, ...d.data() };
      const person = getUser(chat.members.find(uid => uid !== currentUser.uid));
      let last = null;
      try {
        const latest = await getDocs(query(
          collection(db, "chats", chat.id, "messages"),
          orderBy("createdAt", "desc"), limit(1)
        ));
        if (!latest.empty) last = latest.docs[0].data();
      } catch (error) {
        console.error("Last message error:", error);
      }
      return { chat, person, last };
    }));

    items.sort((a, b) => dateValue(b.last?.createdAt) - dateValue(a.last?.createdAt));

    container.innerHTML = "";
    items.forEach(({ chat, person, last }) => {
      const preview = last
        ? `${last.uid === currentUser.uid ? "You: " : ""}${last.text || ""}`
        : "Start a conversation";
      const button = document.createElement("button");
      button.className = "user-item chat-inbox-item";
      button.innerHTML = `
        ${avatarHTML(person)}
        <div class="chat-inbox-details">
          <strong>${escapeHTML(person.name || "FUN User")}</strong>
          <small>${escapeHTML(preview)}</small>
        </div>
        <span class="chat-time">${escapeHTML(formatMessageTime(last?.createdAt))}</span>`;
      button.onclick = () => openChat(person, chat.id);
      container.appendChild(button);
    });

    if (!items.length) {
      container.textContent = "No conversations yet. Search for someone above!";
    }
  } catch (error) {
    toast("Inbox: " + error.message);
  }
}

async function openChat(user, existingChatId = null) {
  if (!currentUser || !user?.uid) return;
  try {
    currentChatUser = user;
    currentChatId = existingChatId;

    if (!currentChatId) {
      const existing = (await getMyChats()).docs
        .find(d => d.data().members.includes(user.uid));
      currentChatId = existing
        ? existing.id
        : (await addDoc(collection(db, "chats"), {
            members: [currentUser.uid, user.uid],
            createdAt: serverTimestamp()
          })).id;
    }

    if ($("chatHeader")) {
      $("chatHeader").innerHTML =
        `${avatarHTML(user)}<strong>${escapeHTML(user.name || "FUN User")}</strong>`;
    }
    setPage("messagesPage");
    $("inboxScreen").hidden = true;
    $("chatWindow").hidden = false;
    if ($("newChatSearch")) $("newChatSearch").value = "";
    if ($("newChatResults")) $("newChatResults").innerHTML = "";
    loadChatMessages();
  } catch (error) {
    toast("Could not open chat: " + error.message);
  }
}

function loadChatMessages() {
  if (!currentChatId) return;
  chatMessagesUnsub?.();
  chatMessagesUnsub = null;

  const container = $("chatMessages");
  if (!container) return;
  container.innerHTML = "Loading messages...";

  chatMessagesUnsub = onSnapshot(
    query(collection(db, "chats", currentChatId, "messages"),
      orderBy("createdAt", "asc"), limitToLast(100)),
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
          ? { name: "You", photoURL: currentUser.photoURL || "" }
          : {
              name: msg.senderName || currentChatUser?.name || "FUN User",
              photoURL: msg.senderPhoto || currentChatUser?.photoURL || ""
            };
        const item = document.createElement("div");
        item.className = mine ? "chat-message mine" : "chat-message theirs";
        item.innerHTML = `
          <div class="chat-sender">${avatarHTML(sender, "chat-avatar")}
            <strong>${escapeHTML(sender.name)}</strong>
          </div>
          <div class="chat-bubble">${escapeHTML(msg.text || "")}</div>
          <small class="chat-message-time">${escapeHTML(formatMessageTime(msg.createdAt))}</small>`;
        container.appendChild(item);
      });
      container.scrollTop = container.scrollHeight;
    },
    error => toast("Messages: " + error.message)
  );
}

async function sendDirectMessage() {
  const input = $("dmText");
  const text = input?.value.trim();
  if (!text || !currentChatId || !currentChatUser) return;

  const button = $("sendDmBtn");
  if (button) button.disabled = true;
  try {
    await addDoc(collection(db, "chats", currentChatId, "messages"), {
      uid: currentUser.uid,
      senderName: currentUser.displayName || "FUN User",
      senderPhoto: currentUser.photoURL || "",
      text,
      createdAt: serverTimestamp()
    });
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

// SNAPS
function listenToSnaps() {
  const container = $("receivedSnaps");
  if (!container) return;

  unsubscribers.push(onSnapshot(
    query(collection(db, "snaps"), where("to", "==", currentUser.uid)),
    snapshot => {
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
          <span> · New Snap</span>`;
        container.appendChild(item);
      });
      if (!received.length) container.textContent = "No new Snaps.";
    },
    error => toast("Snaps: " + error.message)
  ));
}

// REELS (video URLs only for now)
$("publishReelBtn")?.addEventListener("click", async () => {
  const file = $("reelFile").files[0];
  const caption = $("reelCaption").value.trim();
  if (file) {
    return message("reelMessage", "Video hosting isn't connected yet. We'll add this separately.");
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
      query(collection(db, "reels"), orderBy("createdAt", "desc"), limit(50))
    );
    const container = $("reelsFeed");
    container.innerHTML = "";
    snap.docs.forEach(d => {
      const reel = d.data();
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

// THEMES AND FONTS
const themeOptions = ["pink", "purple", "blue", "mint", "peach", "sage", "cream", "dark"];
const fontOptions = [
  "Poppins", "Quicksand", "Nunito", "Playfair Display",
  "DM Sans", "Lora", "Outfit", "Comfortaa"
];

function applyFUNAppearance(theme, font) {
  if (!themeOptions.includes(theme)) theme = "pink";
  if (!fontOptions.includes(font)) font = "Poppins";
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.setProperty("--app-font", `"${font}"`);
  document.querySelectorAll(".theme-select").forEach(s => s.value = theme);
  document.querySelectorAll(".font-select").forEach(s => s.value = font);
  localStorage.setItem("funTheme", theme);
  localStorage.setItem("funFont", font);
}

applyFUNAppearance(
  localStorage.getItem("funTheme") || "pink",
  localStorage.getItem("funFont") || "Poppins"
);

document.addEventListener("change", event => {
  if (event.target.matches(".theme-select")) {
    applyFUNAppearance(event.target.value, localStorage.getItem("funFont"));
  }
  if (event.target.matches(".font-select")) {
    applyFUNAppearance(localStorage.getItem("funTheme"), event.target.value);
  }
});

document.addEventListener("click", event => {
  if (event.target.closest(".reset-appearance")) {
    applyFUNAppearance("pink", "Poppins");
  }
  if (event.target.closest("[data-open-settings]")) {
    setPage("settingsPage");
  }
});

console.log("FUN app initialized ✨");

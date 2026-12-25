
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  sendPasswordResetEmail,
  verifyPasswordResetCode,
  confirmPasswordReset,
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
  limit,
  limitToLast
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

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
const uploadStoredVideo = async (file, uid, purpose) => {
  const { uploadVideo } = await import("./videoStorage.js");
  return uploadVideo(app, file, uid, purpose);
};

// Keep your existing ImgBB key here.
// IMPORTANT: Rotate the key if it has been exposed publicly.
const IMGBB_API_KEY = "184868ea6dacd1afbc4d5ef441068b71";

let currentUser = null;
let pendingName = "";
let users = [];
let posts = [];
let stories = [];
let currentChatId = null;
let currentChatUser = null;
let chatMessagesUnsub = null;
let unsubscribers = [];

// HELPERS
function toast(text) {
  const el = $("toast");
  if (!el) return;

  el.textContent = text;
  el.style.display = "block";

  clearTimeout(toast.timer);

  toast.timer = setTimeout(() => {
    el.style.display = "none";
  }, 2800);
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

  return `<div class="avatar ${size}">${
    user?.photoURL
      ? `<img src="${escapeHTML(user.photoURL)}" alt="">`
      : escapeHTML(name.charAt(0).toUpperCase())
  }</div>`;
}

const dateValue = value =>
  value?.toMillis?.() || (value instanceof Date ? value.getTime() : 0);

function friendlyError(error) {
  return {
    "auth/invalid-credential": "Wrong email or password.",
    "auth/invalid-email": "That email address isn't valid.",
    "auth/email-already-in-use": "That email already has an account.",
    "auth/weak-password": "Use at least 6 characters for your password.",
    "auth/too-many-requests": "Too many tries. Wait a little.",
    "auth/network-request-failed": "Check your internet connection.",
    "auth/user-not-found": "No account was found with that email.",
    "auth/operation-not-allowed": "This sign-in method is disabled. Enable it in Firebase Authentication settings.",
    "auth/popup-closed-by-user": "Google sign-in was canceled.",
    "auth/popup-blocked": "Allow pop-ups for this site to sign in with Google.",
    "auth/expired-action-code": "This password reset link has expired. Request a new reset email.",
    "auth/invalid-action-code": "This password reset link is invalid or has already been used. Request a new reset email.",
    "auth/requires-recent-login": "Please log in again before doing this."
  }[error.code] || error.message || "Something went wrong.";
}

const passwordResetParams = new URLSearchParams(window.location.search);
const isPasswordResetLink =
  passwordResetParams.get("mode") === "resetPassword";
const passwordResetCode = passwordResetParams.get("oobCode") || "";

async function handlePasswordResetLink() {
  if (!isPasswordResetLink) return;

  $("authScreen").hidden = true;
  $("appScreen").hidden = true;
  $("bottomNav").hidden = true;
  document.querySelector(".topbar").hidden = true;
  $("passwordResetScreen").hidden = false;

  if (!passwordResetCode) {
    message("passwordResetMessage", "This password reset link is invalid.");
    return;
  }

  try {
    const email = await verifyPasswordResetCode(auth, passwordResetCode);
    message("passwordResetMessage", `Choose a new password for ${email}.`);
    $("passwordResetForm").hidden = false;
  } catch (error) {
    console.error("Password reset link error:", error);
    message("passwordResetMessage", friendlyError(error));
  }
}

handlePasswordResetLink();

$("passwordResetForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const password = $("passwordResetPassword").value;
  const confirmation = $("passwordResetConfirm").value;

  if (password !== confirmation) {
    message("passwordResetMessage", "The passwords do not match.");
    return;
  }

  const button = $("passwordResetSubmit");
  button.disabled = true;

  try {
    await confirmPasswordReset(auth, passwordResetCode, password);
    $("passwordResetForm").hidden = true;
    $("passwordResetReturn").hidden = false;
    message("passwordResetMessage", "Your password has been changed.");
  } catch (error) {
    console.error("Password reset failed:", error);
    message("passwordResetMessage", friendlyError(error));
  } finally {
    button.disabled = false;
  }
});

// NAVIGATION
function setPage(pageId) {
  document.querySelectorAll(".page").forEach(page => {
    page.hidden = page.id !== pageId;
    page.classList.toggle("active", page.id === pageId);
  });

  document.querySelectorAll(".nav-btn").forEach(button => {
    button.classList.toggle("active", button.dataset.page === pageId);
  });

  window.scrollTo(0, 0);

  if (pageId === "profilePage") {
    loadMyProfile();
    updateMyStats();
  }

  if (pageId === "explorePage") renderExplore();
  if (pageId === "messagesPage") loadChats();
  if (pageId === "reelsPage") loadReels();
}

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

function stopListeners() {
  unsubscribers.forEach(stop => stop());
  unsubscribers = [];

  chatMessagesUnsub?.();
  chatMessagesUnsub = null;

  currentChatId = null;
  currentChatUser = null;
}

// IMAGE UPLOAD
async function shrinkImage(file) {
  if (file.type === "image/gif") return file;

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1440 / Math.max(bitmap.width, bitmap.height));

  if (scale === 1) return file;

  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width * scale;
  canvas.height = bitmap.height * scale;

  canvas.getContext("2d").drawImage(
    bitmap,
    0,
    0,
    canvas.width,
    canvas.height
  );

  return new Promise(done =>
    canvas.toBlob(blob => done(blob || file), "image/jpeg", 0.85)
  );
}

async function uploadImage(file) {
  if (!file?.type.startsWith("image/")) {
    throw new Error("Please choose an image.");
  }

  if (!IMGBB_API_KEY || IMGBB_API_KEY.includes("YOUR_")) {
    throw new Error("Add your ImgBB key in app.js.");
  }

  const image = await shrinkImage(file);

  if (image.size > 10 * 1024 * 1024) {
    throw new Error("Image must be smaller than 10 MB.");
  }

  const form = new FormData();
  form.append("image", image);

  const response = await fetch(
    `https://api.imgbb.com/1/upload?key=${encodeURIComponent(IMGBB_API_KEY)}`,
    {
      method: "POST",
      body: form
    }
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.error?.message || "Image upload failed.");
  }

  return result.data.display_url;
}

// AUTHENTICATION

// SIGN UP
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

    const { user } = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    await updateProfile(user, { displayName: name });

    await setDoc(doc(db, "users", user.uid), {
      uid: user.uid,
      name,
      displayName: name
    }, { merge: true });

    toast("Welcome to FUN!");
  } catch (error) {
    pendingName = "";
    message("authMessage", friendlyError(error));
  }
});

// EMAIL LOGIN
$("loginBtn")?.addEventListener("click", async () => {
  const email = $("authEmail").value.trim();
  const password = $("authPassword").value;

  if (!email || !password) {
    return message("authMessage", "Enter your email and password.");
  }

  try {
    message("authMessage", "Logging in...");

    await signInWithEmailAndPassword(auth, email, password);

    message("authMessage", "");
  } catch (error) {
    message("authMessage", friendlyError(error));
  }
});

// GOOGLE LOGIN
$("googleBtn")?.addEventListener("click", async () => {
  const button = $("googleBtn");
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  button.disabled = true;
  message("authMessage", "Signing in with Google...");

  try {
    await signInWithPopup(auth, provider);
    message("authMessage", "");
  } catch (error) {
    console.error("Google sign-in error:", error);
    message("authMessage", friendlyError(error));
  } finally {
    button.disabled = false;
  }
});

// PASSWORD RESET
$("resetPasswordBtn")?.addEventListener("click", async () => {
  const email = currentUser?.email;
  const button = $("resetPasswordBtn");

  if (!email) {
    message(
      "resetPasswordMessage",
      "No email address is linked to this account."
    );
    return;
  }

  try {
    if (button) button.disabled = true;

    message("resetPasswordMessage", "Sending reset email...");

    await sendPasswordResetEmail(auth, email);

    message(
      "resetPasswordMessage",
      "Password reset email sent. Check your inbox and spam folder."
    );

    toast("Reset email sent!");
  } catch (error) {
    console.error("Password reset error:", error);

    message("resetPasswordMessage", friendlyError(error));
  } finally {
    if (button) button.disabled = false;
  }
});

// LOGIN WITH ENTER KEY
$("authPassword")?.addEventListener("keydown", event => {
  if (event.key === "Enter") $("loginBtn")?.click();
});

// LOGOUT
$("logoutBtn")?.addEventListener("click", async () => {
  try {
    stopListeners();
    await signOut(auth);
    toast("Logged out.");
  } catch (error) {
    toast(error.message);
  }
});

// USERS
function listenToUsers() {
  unsubscribers.push(
    onSnapshot(collection(db, "users"), snap => {
      users = snap.docs.map(d => ({
        ...d.data(),
        uid: d.id
      }));

      renderFeed();
      renderStories();
    }, error => toast("Users: " + error.message))
  );
}

const getUser = uid =>
  users.find(u => u.uid === uid) || {
    uid,
    name: "FUN User"
  };

// AUTH STATE
onAuthStateChanged(auth, async user => {
  currentUser = user;

  if (isPasswordResetLink) return;

  stopListeners();

  $("authScreen").hidden = !!user;
  $("appScreen").hidden = !user;
  $("bottomNav").hidden = !user;

  if (!user) {
    pendingName = "";
    return;
  }

  try {
    const userRef = doc(db, "users", user.uid);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
      const name = pendingName || user.displayName || "FUN User";

      await setDoc(userRef, {
        uid: user.uid,
        name,
        displayName: name,
        photoURL: user.photoURL || "",
        username: "",
        bio: "",
        createdAt: serverTimestamp()
      });
    }

    listenToUsers();
    listenToPosts();
    listenToStories();

    updateMyStats();
    loadMyProfile();
  } catch (error) {
    console.error("App startup error:", error);
    toast("App error: " + error.message);
  }
});

// POSTS
const openComments = new Set();

function timeAgo(value) {
  const seconds =
    (Date.now() - (dateValue(value) || Date.now())) / 1000;

  if (seconds < 60) return "just now";
  if (seconds < 3600) return Math.floor(seconds / 60) + "m ago";
  if (seconds < 86400) return Math.floor(seconds / 3600) + "h ago";

  return Math.floor(seconds / 86400) + "d ago";
}

function openUser(uid) {
  if (uid === currentUser.uid) {
    setPage("profilePage");
  } else {
    openOtherProfile(getUser(uid));
  }
}

function listenToPosts() {
  unsubscribers.push(
    onSnapshot(
      query(
        collection(db, "posts"),
        orderBy("createdAt", "desc"),
        limit(50)
      ),
      snapshot => {
        posts = snapshot.docs.map(d => ({
          id: d.id,
          ...d.data()
        }));

        renderFeed();
        renderMyPosts();
      },
      error => toast("Posts: " + error.message)
    )
  );
}

function postHTML(post) {
  return `
    ${post.mediaUrl
      ? `<img src="${escapeHTML(post.mediaUrl)}" alt="Post" loading="lazy">`
      : ""}
    <div class="post-content">${escapeHTML(post.text || "")}</div>
  `;
}

async function showLikes(postId, button) {
  const snap = await getDocs(
    collection(db, "posts", postId, "likes")
  );

  const liked = snap.docs.some(d => d.id === currentUser.uid);

  button.textContent =
    (liked ? "♥ Liked" : "♡ Like") +
    (snap.size ? ` · ${snap.size}` : "");
}

async function toggleLike(postId, button) {
  const ref = doc(db, "posts", postId, "likes", currentUser.uid);

  button.disabled = true;

  try {
    if ((await getDoc(ref)).exists()) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        uid: currentUser.uid,
        createdAt: serverTimestamp()
      });
    }

    await showLikes(postId, button);
  } catch (error) {
    toast(error.message);
  }

  button.disabled = false;
}

async function loadComments(postId, card) {
  try {
    const snap = await getDocs(
      query(
        collection(db, "posts", postId, "comments"),
        orderBy("createdAt", "asc")
      )
    );

    const list = card.querySelector(".comments-list");

    list.replaceChildren(...snap.docs.map(d => {
      const comment = d.data();
      const p = document.createElement("p");

      p.dataset.uid = comment.uid;
      p.textContent =
        `${getUser(comment.uid).name || comment.name}: ${comment.text} `;

      if (comment.uid === currentUser.uid) {
        const remove = document.createElement("button");

        remove.textContent = "✕";

        remove.onclick = async () => {
          await deleteDoc(d.ref);
          loadComments(postId, card);
        };

        p.append(remove);
      }

      return p;
    }));
  } catch (error) {
    toast(error.message);
  }
}

function renderFeed() {
  const feed = $("feed");

  if (!feed || !currentUser) return;

  feed.innerHTML = posts.length
    ? ""
    : "<p>No posts yet. Be the first to share!</p>";

  posts.forEach(post => {
    const person = getUser(post.uid);
    const card = document.createElement("article");

    card.className = "post-card";

    card.innerHTML = `
      <div class="post-head">
        ${avatarHTML(person)}
        <div>
          <div class="post-author">${escapeHTML(person.name || post.author)}</div>
          <small>${timeAgo(post.createdAt)}</small>
        </div>
      </div>

      ${postHTML(post)}

      <div class="post-actions">
        <button class="like-btn">♡ Like</button>
        <button class="comment-toggle">💬 Comment</button>
        <button class="share-post">↗ Share</button>
        ${post.uid === currentUser.uid
          ? '<button class="delete-post">🗑</button>'
          : ""}
      </div>

      <div class="comment-area" hidden>
        <div class="comments-list"></div>
        <input class="comment-input" placeholder="Write a comment...">
        <button class="send-comment secondary-btn">Send</button>
      </div>
    `;

    const find = selector => card.querySelector(selector);
    const area = find(".comment-area");
    const input = find(".comment-input");
    const like = find(".like-btn");

    find(".post-head").onclick = () => openUser(post.uid);

    like.onclick = () => toggleLike(post.id, like);

    showLikes(post.id, like).catch(console.error);

    if (openComments.has(post.id)) {
      area.hidden = false;
      loadComments(post.id, card);
    }

    find(".comment-toggle").onclick = () => {
      area.hidden = !area.hidden;

      if (area.hidden) {
        return openComments.delete(post.id);
      }

      openComments.add(post.id);
      loadComments(post.id, card);
    };

    find(".send-comment").onclick = async () => {
      const text = input.value.trim();

      if (!text) return;

      input.value = "";

      try {
        await addDoc(
          collection(db, "posts", post.id, "comments"),
          {
            uid: currentUser.uid,
            name: currentUser.displayName || "FUN User",
            text,
            createdAt: serverTimestamp()
          }
        );

        loadComments(post.id, card);
      } catch (error) {
        input.value = text;
        toast(error.message);
      }
    };

    input.onkeydown = e => {
      if (e.key === "Enter") find(".send-comment").click();
    };

    find(".share-post").onclick = () => {
      const data = {
        title: "FUN",
        text: post.text || "",
        url: post.mediaUrl || location.href
      };

      if (navigator.share) {
        navigator.share(data).catch(() => {});
      } else {
        navigator.clipboard.writeText(data.url)
          .then(() => toast("Link copied!"));
      }
    };

    find(".delete-post")?.addEventListener("click", async () => {
      if (!confirm("Delete this post?")) return;

      try {
        await deleteDoc(doc(db, "posts", post.id));
      } catch (error) {
        toast(error.message);
      }
    });

    feed.append(card);
  });
}

// CREATE POST
$("publishBtn")?.addEventListener("click", async () => {
  const text = $("postText").value.trim();
  const file = $("postFile").files[0];
  const button = $("publishBtn");

  if (!text && !file) {
    return message(
      "postMessage",
      "Write something or choose an image."
    );
  }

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

    message("postMessage", "");
    setPage("homePage");
  } catch (error) {
    message("postMessage", error.message);
  } finally {
    button.disabled = false;
  }
});

// STORIES
const viewer = document.createElement("div");

viewer.className = "modal";
viewer.hidden = true;

document.body.append(viewer);

let storyTimer;

function closeStory() {
  clearTimeout(storyTimer);
  viewer.hidden = true;
}

function showStory(list, index) {
  clearTimeout(storyTimer);

  const story = list[index];

  if (!story) return closeStory();

  const storyMedia = story.mediaType?.startsWith("video/")
    ? `<video src="${escapeHTML(story.mediaUrl)}" controls playsinline muted autoplay
        style="width:100%;max-height:70vh;object-fit:contain;margin:10px 0"></video>`
    : `<img src="${escapeHTML(story.mediaUrl)}" alt="Story"
        style="width:100%;max-height:70vh;object-fit:contain;margin:10px 0">`;

  viewer.innerHTML = `
    <div class="modal-content" style="text-align:center">
      <strong>${escapeHTML(getUser(story.uid).name)}</strong>
      <small>
        ${timeAgo(story.createdAt)} · ${index + 1}/${list.length}
      </small>

      ${storyMedia}

      <button class="secondary-btn close">Close</button>

      ${story.uid === currentUser.uid
        ? '<button class="secondary-btn remove">Delete</button>'
        : ""}
    </div>
  `;

  viewer.hidden = false;

  const media = viewer.querySelector("img, video");

  media.onclick = () => showStory(list, index + 1);
  if (media instanceof HTMLVideoElement) {
    media.onended = () => showStory(list, index + 1);
    media.onloadedmetadata = () => {
      clearTimeout(storyTimer);
      storyTimer = setTimeout(
        () => showStory(list, index + 1),
        Math.min(15_000, Math.max(5_000, media.duration * 1000))
      );
    };
  }

  viewer.querySelector(".close").onclick = closeStory;

  viewer.querySelector(".remove")?.addEventListener("click", async () => {
    closeStory();
    await deleteDoc(doc(db, "stories", story.id));
  });

  if (!(media instanceof HTMLVideoElement)) {
    storyTimer = setTimeout(
      () => showStory(list, index + 1),
      5000
    );
  } else {
    storyTimer = setTimeout(
      () => showStory(list, index + 1),
      15_000
    );
  }
}

function renderStories() {
  const list = $("storiesList");

  if (!list || !currentUser) return;

  list.innerHTML = "";

  const groups = new Map();

  [...stories].reverse().forEach(story => {
    if (!groups.has(story.uid)) {
      groups.set(story.uid, []);
    }

    groups.get(story.uid).push(story);
  });

  groups.forEach((items, uid) => {
    const button = document.createElement("button");
    const latest = items.at(-1);
    const thumbnail = latest.mediaType?.startsWith("video/")
      ? '<span class="story-video-thumb">▶</span>'
      : `<img src="${escapeHTML(latest.mediaUrl)}" alt="">`;

    button.className = "story-item";

    button.innerHTML = `
      ${thumbnail}
      <div>
        ${escapeHTML(uid === currentUser.uid
          ? "You"
          : getUser(uid).name)}
      </div>
    `;

    button.onclick = () => showStory(items, 0);

    list.append(button);
  });
}

function listenToStories() {
  unsubscribers.push(
    onSnapshot(
      query(
        collection(db, "stories"),
        orderBy("createdAt", "desc"),
        limit(100)
      ),
      snapshot => {
        stories = snapshot.docs
          .map(d => ({
            id: d.id,
            ...d.data()
          }))
          .filter(s =>
            !s.expiresAt || dateValue(s.expiresAt) > Date.now()
          );

        renderStories();
      },
      error => toast("Stories: " + error.message)
    )
  );
}

$("storyFile")?.addEventListener("change", async event => {
  const file = event.target.files[0];

  if (!file) return;

  try {
    toast("Uploading Story...");

    const isVideo = file.type.startsWith("video/");
    const mediaUrl = isVideo
      ? await uploadStoredVideo(file, currentUser.uid, "story")
      : await uploadImage(file);

    await addDoc(collection(db, "stories"), {
      uid: currentUser.uid,
      author: currentUser.displayName || "FUN User",
      mediaUrl,
      mediaType: file.type,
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
    `${u.name || ""} ${u.username || ""}`
      .toLowerCase()
      .includes(term)
  );
}

function userRow(user, tag) {
  const item = document.createElement(tag);

  item.className = "user-item";

  item.innerHTML = `
    ${avatarHTML(user)}
    <div>
      <strong>${escapeHTML(user.name || "FUN User")}</strong>
      <small>@${escapeHTML(user.username || "user")}</small>
    </div>
  `;

  return item;
}

function renderExplore(search = $("userSearch")?.value || "") {
  const grid = $("exploreGrid");

  if (!grid) return;

  grid.replaceChildren(
    ...matchPeople(search).map(user => {
      const item = userRow(user, "div");

      item.onclick = () => openOtherProfile(user);

      return item;
    })
  );
}

$("userSearch")?.addEventListener("input", () => renderExplore());

// PROFILE
async function loadMyProfile() {
  if (!currentUser) return;

  try {
    const snap = await getDoc(
      doc(db, "users", currentUser.uid)
    );

    const profile = snap.data() || {};
    const name = profile.name || currentUser.displayName || "FUN User";

    $("profileName").textContent = name;
    $("profileEmail").textContent = currentUser.email || "";
    $("profileBio").textContent = profile.bio || "";

    $("profileAvatar").innerHTML = avatarHTML({
      name,
      photoURL: profile.photoURL
    }).replace(/^<div class="avatar[^>]*>|<\/div>$/g, "");

    renderMyPosts();
  } catch (error) {
    console.error(error);
  }
}

function fillPosts(container, list) {
  if (!container) return;

  container.replaceChildren(
    ...list.map(post => {
      const item = document.createElement("div");

      item.className = "post-card";
      item.innerHTML = postHTML(post);

      return item;
    })
  );
}

function renderMyPosts() {
  if (!currentUser) return;

  fillPosts(
    $("myPosts"),
    posts.filter(p => p.uid === currentUser.uid)
  );
}

const findBy = (name, field, value) =>
  getDocs(
    query(
      collection(db, name),
      where(field, "==", value)
    )
  );

async function showStats(uid, prefix) {
  const [mine, followers, following] = await Promise.all([
    findBy("posts", "uid", uid),
    findBy("follows", "followingId", uid),
    findBy("follows", "followerId", uid)
  ]);

  const id = name =>
    $(prefix
      ? prefix + name
      : name[0].toLowerCase() + name.slice(1)
    );

  id("PostCount").textContent = mine.size;
  id("FollowerCount").textContent = followers.size;
  id("FollowingCount").textContent = following.size;

  return mine;
}

function updateMyStats() {
  if (currentUser) {
    showStats(currentUser.uid, "").catch(console.error);
  }
}

// OTHER PROFILE
async function openOtherProfile(user) {
  setPage("otherProfilePage");

  $("otherProfilePage").dataset.uid = user.uid;
  $("otherName").textContent = user.name || "FUN User";
  $("otherEmail").textContent = user.username
    ? "@" + user.username
    : "";
  $("otherBio").textContent = user.bio || "";

  $("otherAvatar").innerHTML = avatarHTML(user)
    .replace(/^<div class="avatar[^>]*>|<\/div>$/g, "");

  $("otherPosts").innerHTML = "";
  $("followBtn").textContent = "...";

  $("followBtn").onclick = () => toggleFollow(user);
  $("messageUserBtn").onclick = () => openChat(user);

  try {
    const theirs = await showStats(user.uid, "other");

    fillPosts(
      $("otherPosts"),
      theirs.docs.map(d => d.data())
    );

    const { following, pending } = await followState(user.uid);

    $("followBtn").textContent =
      following ? "Following" : pending ? "Requested" : "Follow";
  } catch (error) {
    toast(error.message);
  }
}

// FOLLOW
async function followState(uid) {
  const ref = doc(
    db,
    "follows",
    `${currentUser.uid}_${uid}`
  );

  const following = (await getDoc(ref)).exists();

  const sent = await getDocs(
    query(
      collection(db, "friendRequests"),
      where("from", "==", currentUser.uid),
      where("to", "==", uid)
    )
  );

  const pending = sent.docs.some(
    d => d.data().status === "pending"
  );

  return { ref, following, pending, sent };
}

async function toggleFollow(user) {
  $("followBtn").disabled = true;

  try {
    const { ref, following, pending, sent } =
      await followState(user.uid);

    if (following || pending) {
      if (following) await deleteDoc(ref);

      await Promise.all(
        sent.docs.map(d => deleteDoc(d.ref))
      );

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
    }

    await showStats(user.uid, "other");
  } catch (error) {
    toast(error.message);
  }

  $("followBtn").disabled = false;
}

// MESSAGES
const clock = value =>
  value?.toDate?.().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  }) || "";

$("newChatSearch")?.addEventListener("input", event => {
  const term = event.target.value.trim();

  $("newChatResults").replaceChildren(
    ...(term ? matchPeople(term).slice(0, 15) : [])
      .map(user => {
        const button = userRow(user, "button");

        button.onclick = () => openChat(user);

        return button;
      })
  );
});

const getMyChats = () => findChats();

function findChats() {
  return getDocs(
    query(
      collection(db, "chats"),
      where("members", "array-contains", currentUser.uid)
    )
  );
}

let chatLoad = 0;

async function loadChats() {
  if (!currentUser || !$("chatList")) return;

  const turn = ++chatLoad;

  try {
    const snap = await getMyChats();

    const items = await Promise.all(
      snap.docs.map(async d => {
        const person = getUser(
          d.data().members.find(id => id !== currentUser.uid)
        );

        const latest = await getDocs(
          query(
            collection(db, "chats", d.id, "messages"),
            orderBy("createdAt", "desc"),
            limit(1)
          )
        );

        return {
          id: d.id,
          person,
          last: latest.docs[0]?.data()
        };
      })
    );

    if (turn !== chatLoad) return;

    items.sort(
      (a, b) =>
        dateValue(b.last?.createdAt) -
        dateValue(a.last?.createdAt)
    );

    $("chatList").replaceChildren(
      ...items.map(({ id, person, last }) => {
        const button = document.createElement("button");

        button.className = "user-item chat-inbox-item";

        const preview = last
          ? (last.uid === currentUser.uid ? "You: " : "") + last.text
          : "Start a conversation";

        button.innerHTML = `
          ${avatarHTML(person)}
          <div class="chat-inbox-details">
            <strong>${escapeHTML(person.name)}</strong>
            <small>${escapeHTML(preview)}</small>
          </div>
          <span class="chat-time">${clock(last?.createdAt)}</span>
        `;

        button.onclick = () => openChat(person, id);

        return button;
      })
    );

    if (!items.length) {
      $("chatList").textContent = "No conversations yet.";
    }
  } catch (error) {
    toast("Inbox: " + error.message);
  }
}

async function openChat(user, chatId = null) {
  if (!user?.uid) return;

  try {
    if (!chatId) {
      const existing = (await getMyChats()).docs
        .find(d => d.data().members.includes(user.uid));

      chatId = existing?.id || (
        await addDoc(collection(db, "chats"), {
          members: [currentUser.uid, user.uid],
          createdAt: serverTimestamp()
        })
      ).id;
    }

    currentChatId = chatId;
    currentChatUser = user;

    $("chatHeader").innerHTML =
      `${avatarHTML(user)}<strong>${escapeHTML(user.name)}</strong>`;

    $("chatHeader").onclick = () => openOtherProfile(user);

    setPage("messagesPage");

    $("inboxScreen").hidden = true;
    $("chatWindow").hidden = false;

    $("newChatSearch").value = "";
    $("newChatResults").innerHTML = "";

    loadChatMessages();
  } catch (error) {
    toast("Could not open chat: " + error.message);
  }
}

function loadChatMessages() {
  chatMessagesUnsub?.();

  const container = $("chatMessages");
  container.innerHTML = "Loading messages...";

  chatMessagesUnsub = onSnapshot(
    query(
      collection(db, "chats", currentChatId, "messages"),
      orderBy("createdAt", "asc"),
      limitToLast(100)
    ),
    snapshot => {
      container.innerHTML = snapshot.empty
        ? "<p>Say hello! 👋</p>"
        : "";

      snapshot.docs.forEach(d => {
        const msg = d.data();
        const mine = msg.uid === currentUser.uid;

        const item = document.createElement("div");

        item.className =
          "chat-message " + (mine ? "mine" : "theirs");

        item.innerHTML = `
          <div class="chat-bubble">${escapeHTML(msg.text || "")}</div>
          <small class="chat-message-time">${clock(msg.createdAt)}</small>
        `;

        if (mine) {
          item.onclick = () => {
            if (confirm("Unsend this message?")) {
              deleteDoc(d.ref).catch(e => toast(e.message));
            }
          };
        }

        container.append(item);
      });

      container.scrollTop = container.scrollHeight;
    },
    error => toast("Messages: " + error.message)
  );
}

async function sendDirectMessage() {
  const input = $("dmText");
  const text = input.value.trim();

  if (!text || !currentChatId) return;

  input.value = "";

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
  } catch (error) {
    input.value = text;
    toast("Message failed: " + error.message);
  }
}

$("sendDmBtn")?.addEventListener("click", sendDirectMessage);

$("dmText")?.addEventListener("keydown", event => {
  if (event.key === "Enter") sendDirectMessage();
});

$("backToInbox")?.addEventListener("click", () => {
  $("chatWindow").hidden = true;
  $("inboxScreen").hidden = false;

  chatMessagesUnsub?.();
  chatMessagesUnsub = null;
  currentChatId = null;

  loadChats();
});

// REELS
$("publishReelBtn")?.addEventListener("click", async () => {
  const file = $("reelFile").files[0];

  if (!file) {
    return message(
      "reelMessage",
      "Choose or record a video for your Reel."
    );
  }

  if (!file.type.startsWith("video/")) {
    return message("reelMessage", "Choose a video file.");
  }

  const button = $("publishReelBtn");
  button.disabled = true;

  try {
    message("reelMessage", "Uploading Reel...");
    const videoUrl = await uploadStoredVideo(file, currentUser.uid, "reel");

    await addDoc(collection(db, "reels"), {
      uid: currentUser.uid,
      author: currentUser.displayName || "FUN User",
      videoUrl,
      caption: $("reelCaption").value.trim(),
      createdAt: serverTimestamp()
    });

    $("reelFile").value = "";
    $("reelCaption").value = "";

    message("reelMessage", "Reel shared!");

    loadReels();
  } catch (error) {
    console.error("Reel upload failed:", error);
    message("reelMessage", error.message);
  } finally {
    button.disabled = false;
  }
});

async function loadReels() {
  try {
    const snap = await getDocs(
      query(
        collection(db, "reels"),
        orderBy("createdAt", "desc"),
        limit(30)
      )
    );

    $("reelsFeed").replaceChildren(
      ...snap.docs.map(d => {
        const reel = d.data();
        const card = document.createElement("div");

        card.className = "reel-card";

        const video = document.createElement("video");

        video.src = reel.videoUrl;
        video.controls = true;
        video.playsInline = true;

        const caption = document.createElement("p");

        caption.textContent =
          `${reel.author}: ${reel.caption || ""}`;

        card.append(video, caption);

        return card;
      })
    );
  } catch (error) {
    toast("Reels: " + error.message);
  }
}

// SETTINGS AND SHARED ACCESS
document.addEventListener("click", event => {
  if (event.target.closest("[data-open-settings]")) {
    setPage("settingsPage");
  }
});

window.openProfile = openOtherProfile;

console.log("FUN app ready ✨");

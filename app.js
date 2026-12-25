import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut, updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, addDoc, collection, getDocs, onSnapshot,
  query, where, orderBy, serverTimestamp, updateDoc, deleteDoc, limit, limitToLast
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

const IMGBB_API_KEY = "";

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
  return `<div class="avatar ${size}">${user?.photoURL
    ? `<img src="${escapeHTML(user.photoURL)}" alt="">`
    : escapeHTML(name.charAt(0).toUpperCase())}</div>`;
}

const dateValue = value => value?.toMillis?.() || 0;

function friendlyError(error) {
  return {
    "auth/invalid-credential": "Wrong email or password.",
    "auth/invalid-email": "That email address isn't valid.",
    "auth/email-already-in-use": "That email already has an account.",
    "auth/weak-password": "Use at least 6 characters for your password.",
    "auth/too-many-requests": "Too many tries. Wait a little.",
    "auth/network-request-failed": "Check your internet connection."
  }[error.code] || error.message;
}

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
  if (pageId === "profilePage") { loadMyProfile(); updateMyStats(); }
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

// IMAGE UPLOAD (shrinks big photos first)
async function shrinkImage(file) {
  if (file.type === "image/gif") return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1440 / Math.max(bitmap.width, bitmap.height));
  if (scale === 1) return file;
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width * scale;
  canvas.height = bitmap.height * scale;
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise(done =>
    canvas.toBlob(blob => done(blob || file), "image/jpeg", 0.85));
}

async function uploadImage(file) {
  if (IMGBB_API_KEY.includes("PASTE_")) {
    throw new Error("Add your ImgBB key in app.js.");
  }
  if (!file?.type.startsWith("image/")) {
    throw new Error("Please choose an image.");
  }
  const image = await shrinkImage(file);
  if (image.size > 10 * 1024 * 1024) {
    throw new Error("Image must be smaller than 10 MB.");
  }
  const form = new FormData();
  form.append("image", image);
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
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(user, { displayName: name });
    await setDoc(doc(db, "users", user.uid),
      { uid: user.uid, name, displayName: name }, { merge: true });
    toast("Welcome to FUN!");
  } catch (error) {
    pendingName = "";
    message("authMessage", friendlyError(error));
  }
});

$("loginBtn")?.addEventListener("click", async () => {
  try {
    message("authMessage", "Logging in...");
    await signInWithEmailAndPassword(
      auth, $("authEmail").value.trim(), $("authPassword").value);
    message("authMessage", "");
  } catch (error) {
    message("authMessage", friendlyError(error));
  }
});

$("authPassword")?.addEventListener("keydown", event => {
  if (event.key === "Enter") $("loginBtn").click();
});

$("googleBtn")?.addEventListener("click", async () => {
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (error) {
    message("authMessage", friendlyError(error));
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

// USERS (live)
function listenToUsers() {
  unsubscribers.push(onSnapshot(collection(db, "users"), snap => {
    users = snap.docs.map(d => ({ ...d.data(), uid: d.id }));
    renderFeed();
    renderStories();
  }, error => toast("Users: " + error.message)));
}

const getUser = uid =>
  users.find(u => u.uid === uid) || { uid, name: "FUN User" };

// AUTH STATE
onAuthStateChanged(auth, async user => {
  currentUser = user;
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
    if (!(await getDoc(userRef)).exists()) {
      const name = pendingName || user.displayName || "FUN User";
      await setDoc(userRef, {
        uid: user.uid, name, displayName: name,
        photoURL: user.photoURL || "", username: "", bio: "",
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

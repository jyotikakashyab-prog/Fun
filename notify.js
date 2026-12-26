import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, query, where, orderBy, limit, onSnapshot }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const auth = getAuth(getApp()), db = getFirestore(getApp());
const $ = id => document.getElementById(id);
navigator.serviceWorker?.register("sw.js");
const off = () => localStorage.getItem("funNotifyOff");

async function notify(title, body) {
  if (off() || !document.hidden || window.Notification?.permission !== "granted") return;
  const worker = await navigator.serviceWorker.ready;
  worker.showNotification(title, { body, icon: "icon.svg", vibrate: [200, 100, 200] });
}

// Settings on/off button
const card = document.createElement("div");
card.className = "appearance-card";
card.innerHTML = "<h3>🔔 Notifications</h3>";
const allow = document.createElement("button");
allow.type = "button";
allow.className = "primary-btn";
const label = () => allow.textContent = !window.Notification ? "Not supported here"
  : Notification.permission === "denied" ? "Blocked: allow in browser site settings"
  : Notification.permission === "granted" && !off() ? "🔔 On (tap to turn off)"
  : "🔕 Off (tap to turn on)";
allow.onclick = async () => {
  if (!window.Notification) return;
  if (Notification.permission === "granted" && !off()) {
    localStorage.setItem("funNotifyOff", "1");
  } else {
    localStorage.removeItem("funNotifyOff");
    await Notification.requestPermission();
  }
  label();
};
label();
card.append(allow);
$("settingsPage").append(card);

// Messages, follow requests and calls
let stops = [];
onAuthStateChanged(auth, user => {
  stops.forEach(s => s());
  stops = [];
  if (!user) return;
  const started = Date.now(), seen = new Set();
  const added = (q, fn) => stops.push(onSnapshot(q, s => s.docChanges().forEach(c => {
    if (c.type === "added" && !seen.has(c.doc.ref.path)) { seen.add(c.doc.ref.path); fn(c.doc); }
  })));
  const isNew = d => d.data().createdAt?.toMillis() > started - 5000;

  added(query(collection(db, "chats"), where("members", "array-contains", user.uid)), chat => {
    added(query(collection(chat.ref, "messages"), orderBy("createdAt", "desc"), limit(1)), m => {
      const { uid, senderName, text } = m.data();
      if (uid === user.uid || !isNew(m)) return;
      notify(senderName || "New message", text.startsWith("[") ? "Sent you something ✨"
        : text.startsWith("https://res.cloudinary.com") ? "Sent a video 🎬" : text);
    });
  });
  added(query(collection(db, "friendRequests"), where("to", "==", user.uid)), r => {
    if (r.data().status === "pending" && isNew(r))
      notify("Follow request", `${r.data().fromName} wants to follow you`);
  });
  added(query(collection(db, "calls"), where("to", "==", user.uid)), c => {
    if (c.data().at > started - 5000) notify("Incoming call 📞", c.data().fromName);
  });
});

// Install button on the right side (browser only)
const APK = "fun.apk";
let prompter = null, hasApk = false;
const side = document.createElement("button");
side.type = "button";
side.textContent = "📲 Install app";
side.style.cssText = "position:fixed;right:0;top:45%;z-index:120;writing-mode:vertical-rl;" +
  "padding:14px 8px;border-radius:16px 0 0 16px;background:#c93672;color:#fff;font-weight:700";
side.hidden = matchMedia("(display-mode: standalone)").matches;
document.body.append(side);

fetch(APK, { method: "HEAD" }).then(r => {
  hasApk = r.ok;
  if (hasApk) side.textContent = "📲 Download APK";
}).catch(() => {});

addEventListener("beforeinstallprompt", e => { e.preventDefault(); prompter = e; });
addEventListener("appinstalled", () => side.hidden = true);
side.onclick = async () => {
  if (hasApk) return location.href = APK;
  if (!prompter) return alert("Open your browser menu (⋮) and tap “Add to Home screen” or “Install app”.");
  prompter.prompt();
  prompter = null;
};

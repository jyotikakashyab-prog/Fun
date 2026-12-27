import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, collection, query, where, orderBy, limit, onSnapshot }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const SERVER = "https://fun-push.jyotikakashyab.workers.dev";
const PUBLIC_KEY = "BLO8ZiFmAZ9A2s0ccdPW6HLYz4L3tG8dXnjUeWNS-6EqFpDhIPVQzUQ2hMSRhQVN6tIbUPjeEO5gW22qgKzBDyA";

const auth = getAuth(getApp()), db = getFirestore(getApp());
const key = Uint8Array.from(atob(PUBLIC_KEY.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));

async function subscribe() {
  await navigator.serviceWorker.register("sw.js");
  const worker = await navigator.serviceWorker.ready;
  const sub = await worker.pushManager.getSubscription() ||
    await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await setDoc(doc(db, "users", auth.currentUser.uid), { push: sub.endpoint }, { merge: true });
}

async function ping(uid) {
  const address = (await getDoc(doc(db, "users", uid))).data()?.push;
  if (address) fetch(SERVER, { method: "POST", body: address }).catch(console.warn);
}

const card = document.createElement("div");
card.className = "appearance-card";
card.innerHTML = "<h3>📲 Alerts when the app is closed</h3>";
const button = document.createElement("button");
button.type = "button";
button.className = "primary-btn";
button.textContent = "Turn on for this phone";
button.onclick = async () => {
  try {
    if (await Notification.requestPermission() !== "granted")
      return alert("Allow notifications in phone settings.");
    await subscribe();
    button.textContent = "On for this phone ✓";
  } catch (e) { alert("Couldn't turn on: " + e.message); }
};
card.append(button);
navigator.serviceWorker.ready.then(async worker => {
  if (Notification.permission === "granted" && await worker.pushManager.getSubscription())
    button.textContent = "On for this phone ✓";
});
document.getElementById("settingsPage").append(card);

let stops = [];
onAuthStateChanged(auth, user => {
  stops.forEach(s => s());
  stops = [];
  if (!user) return;
  if (window.Notification?.permission === "granted") subscribe().catch(console.warn);
  const started = Date.now(), seen = new Set();
  const once = (d, fn) => {
    if (seen.has(d.ref.path)) return;
    seen.add(d.ref.path);
    const time = d.data().createdAt?.toMillis?.() || d.data().at || Date.now();
    if (time > started) fn(d.data());
  };
  stops.push(onSnapshot(query(collection(db, "chats"), where("members", "array-contains", user.uid)), s =>
    s.docs.forEach(chat => {
      if (seen.has(chat.id)) return;
      seen.add(chat.id);
      const other = chat.data().members.find(m => m !== user.uid);
      stops.push(onSnapshot(query(collection(chat.ref, "messages"), orderBy("createdAt", "desc"), limit(1)),
        m => m.docs[0] && once(m.docs[0], data => data.uid === user.uid && ping(other))));
    })));
  for (const name of ["friendRequests", "calls"])
    stops.push(onSnapshot(query(collection(db, name), where("from", "==", user.uid)),
      s => s.docs.forEach(d => once(d, data => ping(data.to)))));
});

import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, sendPasswordResetEmail, signOut, deleteUser,
  EmailAuthProvider, reauthenticateWithCredential } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, deleteDoc, collection, getDocs, query, where,
  onSnapshot, serverTimestamp, increment, arrayUnion, Timestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const OWNER = "DVpPqNdBniTwse4O3we5SUqcKYt2";
const auth = getAuth(getApp()), db = getFirestore(getApp());
const $ = id => document.getElementById(id);
const make = (tag, text = "", cls = "") =>
  Object.assign(document.createElement(tag), { textContent: text, className: cls });
const button = (text, fn, cls = "secondary-btn") => {
  const b = make("button", text, cls);
  b.type = "button";
  b.onclick = () => Promise.resolve(fn(b)).catch(e => alert(e.message));
  return b;
};
const userData = async uid => (await getDoc(doc(db, "users", uid))).data();
let me = null, stops = [];

// Forgot password on the login screen
$("loginBtn").after(button("Forgot password?", async () => {
  const email = $("authEmail").value.trim();
  if (!email) return $("authMessage").textContent = "Type your email first.";
  await sendPasswordResetEmail(auth, email);
  $("authMessage").textContent = "If an account exists, a reset email was sent. Open only the newest one.";
}, "text-btn"));

// Remove the old duplicate dropdowns
document.querySelectorAll(".theme-select,.font-select,.reset-appearance").forEach(x => {
  if (x.previousElementSibling?.tagName === "H4") x.previousElementSibling.remove();
  x.remove();
});

// Settings: privacy and delete my account
const card = make("div", "", "appearance-card");
const privacy = button("", async () => {
  const hidden = !(await userData(me.uid))?.private;
  await setDoc(doc(db, "users", me.uid), { private: hidden }, { merge: true });
  label(hidden);
}, "primary-btn");
const label = hidden => privacy.textContent = hidden
  ? "🔒 Private account (tap for public)"
  : "🌍 Public account (tap for private)";
card.append(make("h3", "Privacy"), privacy, button("Delete my account", async () => {
  const password = prompt("This is permanent. Enter your password to delete your account:");
  if (!password) return;
  await reauthenticateWithCredential(me, EmailAuthProvider.credential(me.email, password));
  stopSync();
  await setDoc(doc(db, "users", me.uid), { deleting: true }, { merge: true });
  await purge(me.uid);
  await deleteUser(me);
  location.reload();
}));
$("settingsPage").append(card);

// Delete every piece of a user's data
async function purge(uid) {
  const all = (...path) => getDocs(collection(db, ...path)).then(s => s.docs);
  const match = (name, field, op = "==") =>
    getDocs(query(collection(db, name), where(field, op, uid))).then(s => s.docs);
  const wipe = docs => Promise.all(docs.map(d => deleteDoc(d.ref)));

  for (const post of await all("posts")) {
    const comments = await all("posts", post.id, "comments");
    if (post.data().uid === uid) {
      await wipe(comments);
      await wipe(await all("posts", post.id, "likes"));
      await deleteDoc(post.ref);
    } else {
      await wipe(comments.filter(c => c.data().uid === uid));
      await deleteDoc(doc(db, "posts", post.id, "likes", uid));
    }
  }
  for (const name of ["stories", "reels", "notes"]) await wipe(await match(name, "uid"));
  for (const name of ["snaps", "friendRequests"])
    for (const field of ["from", "to"]) await wipe(await match(name, field));
  for (const field of ["followerId", "followingId"]) await wipe(await match("follows", field));
  for (const chat of await match("chats", "members", "array-contains")) {
    await wipe(await all("chats", chat.id, "messages"));
    await deleteDoc(chat.ref);
  }
  for (const user of await all("users"))
    await deleteDoc(doc(db, "profileViews", user.id, "viewers", uid));
  for (const path of [["profileViews", uid, "viewers"], ["users", uid, "followers"], ["users", uid, "following"]])
    await wipe(await all(...path));
  await deleteDoc(doc(db, "users", uid));
}

// Owner only: delete someone else
const ownerDelete = button("Owner: delete account", async b => {
  const uid = $("otherProfilePage").dataset.uid;
  if (me.uid !== OWNER || uid === OWNER ||
      !confirm("Permanently delete this user's data and block them?")) return;
  b.disabled = true;
  try {
    await setDoc(doc(db, "banned", uid), { at: serverTimestamp() });
    await purge(uid);
    alert("Deleted. Also remove their login in Firebase Authentication.");
    location.reload();
  } finally { b.disabled = false; }
});
$("otherPosts").before(ownerDelete);

// Followers / following lists (hidden for private accounts)
const modal = make("div", "", "modal"), box = make("div", "", "modal-content");
modal.hidden = true;
modal.append(box);
modal.onclick = e => { if (e.target === modal) modal.hidden = true; };
document.body.append(modal);

async function showList(uid, kind) {
  box.replaceChildren(make("h2", kind), button("Close", () => modal.hidden = true));
  modal.hidden = false;
  if (uid !== me.uid && (await userData(uid))?.private)
    return box.append(make("p", "🔒 This account is private."));
  const snap = await getDocs(collection(db, "users", uid, kind));
  for (const d of snap.docs) {
    const user = await userData(d.id);
    if (!user) continue;
    const item = make("div", user.name || "FUN User", "user-item");
    item.dataset.uid = d.id;
    box.append(item);
  }
}
document.querySelectorAll(".profile-stats").forEach(stats => {
  const uid = () => stats.closest("#profilePage") ? me.uid : $("otherProfilePage").dataset.uid;
  ["followers", "following"].forEach((kind, i) =>
    stats.children[i + 1].onclick = () => showList(uid(), kind).catch(e => alert(e.message)));
});

// Keep my own lists in step with my follows
function sync(field, other, kind) {
  stops.push(onSnapshot(query(collection(db, "follows"), where(field, "==", me.uid)), async snap => {
    const wanted = new Set(snap.docs.map(d => d.data()[other]));
    const old = await getDocs(collection(db, "users", me.uid, kind));
    old.docs.filter(d => !wanted.has(d.id)).forEach(d => deleteDoc(d.ref));
    wanted.forEach(id => setDoc(doc(db, "users", me.uid, kind, id), { uid: id }));
  }));
}
function stopSync() { stops.forEach(s => s()); stops = []; }

// Record profile views
new MutationObserver(() => {
  const page = $("otherProfilePage"), uid = page.dataset.uid;
  if (page.hidden || !uid) return;
  ownerDelete.hidden = me.uid !== OWNER || uid === OWNER;
  setDoc(doc(db, "profileViews", uid, "viewers", me.uid),
    { count: increment(1), times: arrayUnion(Timestamp.now()) },
    { merge: true }).catch(console.error);
}).observe($("otherProfilePage"), { attributes: true, attributeFilter: ["hidden", "data-uid"] });

// Show who viewed me
async function showViews() {
  const snap = await getDocs(collection(db, "profileViews", me.uid, "viewers"));
  const rows = [];
  for (const d of snap.docs) {
    const user = await userData(d.id);
    if (!user) continue;
    const { count, times = [] } = d.data();
    const when = times.slice(-5).reverse().map(t => t.toDate().toLocaleString()).join(", ");
    const item = make("div", `${user.name || "FUN User"} · ${count}× · ${when}`, "user-item");
    item.dataset.uid = d.id;
    rows.push(item);
  }
  $("profileViews").replaceChildren(...rows);
  if (!rows.length) $("profileViews").textContent = "No views yet.";
}
new MutationObserver(() => { if (!$("profilePage").hidden) showViews().catch(console.error); })
  .observe($("profilePage"), { attributes: true, attributeFilter: ["hidden"] });

// A theme for each chat (saved on this device)
const picker = make("select");
picker.add(new Option("Chat theme: default", ""));
(window.funThemes || []).forEach(t => picker.add(new Option(t[0], t[0])));
document.querySelector(".chat-topbar").after(picker);
const chatKey = () => `funChat:${me.uid}:${$("chatWindow").dataset.uid}`;
function paint(name) {
  const theme = (window.funThemes || []).find(t => t[0] === name);
  ["--bg", "--card", "--text", "--accent", "--on"].forEach((v, i) =>
    theme ? $("chatWindow").style.setProperty(v, theme[i + 1])
          : $("chatWindow").style.removeProperty(v));
  $("chatMessages").style.background = theme ? theme[1] : "";
  picker.value = theme ? name : "";
}
picker.onchange = () => { localStorage.setItem(chatKey(), picker.value); paint(picker.value); };
new MutationObserver(() => paint(localStorage.getItem(chatKey())))
  .observe($("chatWindow"), { attributes: true, attributeFilter: ["hidden", "data-uid"] });

onAuthStateChanged(auth, async user => {
  stopSync();
  me = user;
  modal.hidden = true;
  if (!user) return;
  if ((await getDoc(doc(db, "banned", user.uid))).exists()) {
    alert("This account was removed by the owner.");
    return signOut(auth);
  }
  label((await userData(user.uid))?.private);
  sync("followingId", "followerId", "followers");
  sync("followerId", "followingId", "following");
});
// SWITCH ACCOUNT (one tap, no password)
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { updateCurrentUser } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const slotAuth = uid => getAuth(
  getApps().find(a => a.name === "acc_" + uid) ||
  initializeApp(getApp().options, "acc_" + uid));
const slots = () => {
  try { return JSON.parse(localStorage.getItem("funSlots")) || []; }
  catch { return []; }
};
const saveSlots = list => localStorage.setItem("funSlots", JSON.stringify(list));

async function forget(uid) {
  saveSlots(slots().filter(a => a.uid !== uid));
  await signOut(slotAuth(uid));
}

async function switchTo(uid) {
  const other = slotAuth(uid);
  await other.authStateReady();
  if (!other.currentUser) {
    await forget(uid);
    drawSwitch();
    throw new Error("Please log in to that account again.");
  }
  stopSync();
  await updateCurrentUser(auth, other.currentUser);
  location.reload();
}

const switchCard = make("div", "", "appearance-card");
$("settingsPage").append(switchCard);

function drawSwitch() {
  const user = auth.currentUser;
  if (!user) return;
  const rows = slots().filter(a => a.uid !== user.uid).map(a => {
    const row = make("div", "", "profile-actions");
    row.append(
      button(a.email, () => switchTo(a.uid)),
      button("Remove", async () => { await forget(a.uid); drawSwitch(); }));
    return row;
  });
  switchCard.replaceChildren(
    make("h3", "Switch account"),
    make("p", "Signed in as " + user.email),
    ...rows,
    button("＋ Add another account", async () => {
      stopSync();
      await signOut(auth);
      location.reload();
    }, "primary-btn"));
}

onAuthStateChanged(auth, async user => {
  if (!user) return;
  await updateCurrentUser(slotAuth(user.uid), user);
  const others = slots().filter(a => a.uid !== user.uid);
  saveSlots([{ uid: user.uid, email: user.email }, ...others].slice(0, 5));
  drawSwitch();
});

// Logging out also removes that account from one-tap switching
$("logoutBtn").addEventListener("click", () => {
  if (auth.currentUser) forget(auth.currentUser.uid);
});
// FOLLOW BACK
const backBox = make("div");
$("notificationsPage").querySelector(".section-heading").after(backBox);
let backStops = [];

onAuthStateChanged(auth, user => {
  backStops.forEach(stop => stop());
  backStops = [];
  backBox.replaceChildren();
  if (!user) return;

  let followers = [], following = [], requested = [], turn = 0;

  async function draw() {
    const now = ++turn;
    const rows = [];
    for (const id of followers.filter(f => !following.includes(f))) {
      const person = await userData(id);
      if (!person) continue;
      const item = make("div", "", "user-item");
      item.dataset.uid = id;
      const sent = requested.includes(id);
      const b = button(sent ? "Requested" : "Follow back", async btn => {
        btn.disabled = true;
        await setDoc(doc(collection(db, "friendRequests")), {
          from: user.uid,
          fromName: user.displayName || "FUN User",
          to: id,
          status: "pending",
          createdAt: serverTimestamp()
        });
      }, "primary-btn");
      b.disabled = sent;
      item.append(make("span", `${person.name || "FUN User"} follows you`), b);
      rows.push(item);
    }
    if (now === turn) backBox.replaceChildren(...rows);
  }

  const watch = (name, field, use) => backStops.push(onSnapshot(
    query(collection(db, name), where(field, "==", user.uid)),
    snap => { use(snap.docs.map(d => d.data())); draw(); }
  ));

  watch("follows", "followingId", list => followers = list.map(f => f.followerId));
  watch("follows", "followerId", list => following = list.map(f => f.followingId));
  watch("friendRequests", "from", list =>
    requested = list.filter(r => r.status === "pending").map(r => r.to));
});

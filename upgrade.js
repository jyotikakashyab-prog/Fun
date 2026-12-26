import { getApp, getApps, initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, sendPasswordResetEmail, signOut, deleteUser, updateCurrentUser,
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

// ---------- LOGIN AND CLEANUP ----------
$("loginBtn").after(button("Forgot password?", async () => {
  const email = $("authEmail").value.trim();
  if (!email) return $("authMessage").textContent = "Type your email first.";
  await sendPasswordResetEmail(auth, email);
  $("authMessage").textContent = "If an account exists, a reset email was sent. Open only the newest one.";
}, "text-btn"));

document.querySelectorAll(".theme-select,.font-select,.reset-appearance").forEach(x => {
  if (x.previousElementSibling?.tagName === "H4") x.previousElementSibling.remove();
  x.remove();
});

// ---------- SAVED ACCOUNTS ----------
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

// ---------- PRIVACY AND DELETE ----------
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
  const uid = me.uid;
  stopSync();
  await setDoc(doc(db, "users", uid), { deleting: true }, { merge: true });
  await purge(uid);
  await deleteUser(me);
  await forget(uid);
  location.reload();
}));
$("settingsPage").append(card);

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

// ---------- FOLLOWERS AND FOLLOWING ----------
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

function sync(field, other, kind) {
  stops.push(onSnapshot(query(collection(db, "follows"), where(field, "==", me.uid)), async snap => {
    const wanted = new Set(snap.docs.map(d => d.data()[other]));
    const old = await getDocs(collection(db, "users", me.uid, kind));
    old.docs.filter(d => !wanted.has(d.id)).forEach(d => deleteDoc(d.ref));
    wanted.forEach(id => setDoc(doc(db, "users", me.uid, kind, id), { uid: id }));
  }));
}
function stopSync() { stops.forEach(s => s()); stops = []; }

// ---------- PROFILE VIEWS ----------
new MutationObserver(() => {
  const page = $("otherProfilePage"), uid = page.dataset.uid;
  if (page.hidden || !uid) return;
  ownerDelete.hidden = me.uid !== OWNER || uid === OWNER;
  setDoc(doc(db, "profileViews", uid, "viewers", me.uid),
    { count: increment(1), times: arrayUnion(Timestamp.now()) },
    { merge: true }).catch(console.error);
}).observe($("otherProfilePage"), { attributes: true, attributeFilter: ["hidden", "data-uid"] });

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

// ---------- CHAT THEMES, PHOTO, NICKNAMES ----------
const tile = (emoji, base) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='90' height='90'><text x='12' y='35' font-size='18' opacity='.35'>${emoji}</text><text x='55' y='75' font-size='12' opacity='.25'>${emoji}</text></svg>`
  )}"), linear-gradient(160deg,${base})`;

const chatThemes = {
  "🌸 Sakura Rain": [tile("🌸", "#ffe3ee,#fff6f9"), "linear-gradient(135deg,#ff7eab,#c86dd7)", "#fff", "#ffffffdd", "#5a2a42"],
  "🌙 Moonlight": [tile("✨", "#0b1030,#2a1a55"), "linear-gradient(135deg,#7b6cff,#b36bff)", "#fff", "#ffffff22", "#fff"],
  "🦋 Butterfly": [tile("🦋", "#dff1ff,#eee5ff"), "linear-gradient(135deg,#4f8fe8,#8a6be0)", "#fff", "#ffffffdd", "#24345c"],
  "🍓 Strawberry Milk": [tile("🍓", "#fff0f0,#ffd9df"), "linear-gradient(135deg,#f0506e,#ff8a8a)", "#fff", "#fffaf5", "#6b2633"],
  "🌿 Forest Cafe": [tile("🍃", "#102a20,#2b4a35"), "linear-gradient(135deg,#d7f5b1,#8fd9a8)", "#14321f", "#ffffff22", "#f1fff4"],
  "☁️ Cloud Nine": [tile("☁️", "#bfe3ff,#ffe6f2"), "linear-gradient(135deg,#6aa8ff,#ff8fc7)", "#fff", "#ffffffe6", "#334466"],
  "🖤 Neon Love": [tile("💜", "#050508,#1c0b2b"), "linear-gradient(135deg,#ff2d95,#7b2dff)", "#fff", "#1f1f2e", "#f5eaff"]
};

window.chatThemes = chatThemes; window.chatTile = tile;
const chatStyle = make("style");
chatStyle.textContent = `
  #chatMessages{border-radius:24px}
  #chatWindow.styled .chat-message.mine .chat-bubble{background:var(--mine)!important;color:var(--mineText)!important;border:0}
  #chatWindow.styled .chat-message.theirs .chat-bubble{background:var(--their)!important;color:var(--theirText)!important;backdrop-filter:blur(8px)}
  #chatWindow.styled .chat-message-time{color:var(--theirText);background:var(--their);border-radius:8px;padding:1px 6px;opacity:.85}
  #chatWindow#chatWindow .chat-message.emoji .chat-bubble{background:transparent!important;border:0;box-shadow:none;backdrop-filter:none;font-size:46px;padding:0}
  .chat-tools{display:flex;gap:6px;flex-wrap:wrap}
  .chat-tools select{flex:1;min-width:150px}
`;
document.head.append(chatStyle);

const rooms = new Map();
let stopRooms = null;
const partner = () => $("chatWindow").dataset.uid;

async function saveChat(data) {
  const room = rooms.get(partner());
  if (!room) return alert("Chat is still loading. Try again.");
  try { await setDoc(doc(db, "chats", room.id), data, { merge: true }); }
  catch (e) { alert("Couldn't save: " + e.message); }
}

const picker = make("select");
picker.add(new Option("Chat theme: default", ""));
Object.keys(chatThemes).forEach(n => picker.add(new Option(n, n)));
picker.add(new Option("🖼 My photo", "photo"));

const photoInput = make("input");
photoInput.type = "file";
photoInput.accept = "image/*";
photoInput.hidden = true;

function paint() {
  const chat = $("chatWindow"), area = $("chatMessages");
  if (chat.hidden || !partner()) return;
  const data = rooms.get(partner())?.data || {};
  const theme = chatThemes[data.theme];
  chat.classList.toggle("styled", !!theme);
  ["--mine", "--mineText", "--their", "--theirText"].forEach((v, i) =>
    theme && chat.style.setProperty(v, theme[i + 1]));
  area.style.background = data.theme === "photo" && data.photo
    ? `url("${data.photo}") center/cover` : theme ? theme[0] : "";
  picker.value = data.theme || "";

  const title = $("chatHeader").querySelector("strong");
  if (title) {
    title.dataset.name ||= title.textContent;
    const mine = data.nicks?.[me.uid];
    title.textContent = (data.nicks?.[partner()] || title.dataset.name) +
      (mine ? ` · you: ${mine}` : "");
  }
}

picker.onchange = () => picker.value === "photo"
  ? photoInput.click()
  : saveChat({ theme: picker.value });

photoInput.onchange = async () => {
  const file = photoInput.files[0];
  if (!file) return paint();
  try {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, 1000 / Math.max(image.width, image.height));
    const canvas = make("canvas");
    canvas.width = image.width * scale;
    canvas.height = image.height * scale;
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL("image/jpeg", 0.7);
    if (photo.length > 900000) throw new Error("too big");
    await saveChat({ theme: "photo", photo });
  } catch {
    alert("Couldn't use that photo. Try another one.");
  }
  photoInput.value = "";
};

function askNick(uid, who) {
  const nick = prompt(`Nickname for ${who} (leave empty to remove):`,
    rooms.get(partner())?.data.nicks?.[uid] || "");
  if (nick !== null) saveChat({ nicks: { [uid]: nick.trim().slice(0, 30) } });
}

const tools = make("div", "", "chat-tools");
tools.append(picker,
  button("🖼 Change photo", () => photoInput.click()),
  button("✏️ Their nickname", () => askNick(partner(), "your friend")),
  button("✏️ My nickname", () => askNick(me.uid, "yourself")),
  photoInput);
document.querySelector(".chat-topbar").after(tools);

new MutationObserver(paint)
  .observe($("chatWindow"), { attributes: true, attributeFilter: ["hidden", "data-uid"] });

const emojiOnly = /^(\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|\u200d|\uFE0F|\s)+$/u;
new MutationObserver(() => {
  $("chatMessages").querySelectorAll(".chat-message").forEach(m => {
    const text = m.querySelector(".chat-bubble").textContent.trim();
    m.classList.toggle("emoji", text.length <= 16 && emojiOnly.test(text));
  });
}).observe($("chatMessages"), { childList: true });

// ---------- SWITCH ACCOUNT ----------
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

$("logoutBtn").addEventListener("click", () => {
  if (auth.currentUser) forget(auth.currentUser.uid);
});

// ---------- FOLLOW BACK ----------
const backBox = make("div");
$("notificationsPage").querySelector(".section-heading").after(backBox);
let backStops = [];

function watchFollowBack(user) {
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
          from: user.uid, fromName: user.displayName || "FUN User",
          to: id, status: "pending", createdAt: serverTimestamp()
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
    snap => { use(snap.docs.map(d => d.data())); draw(); }));

  watch("follows", "followingId", list => followers = list.map(f => f.followerId));
  watch("follows", "followerId", list => following = list.map(f => f.followingId));
  watch("friendRequests", "from", list =>
    requested = list.filter(r => r.status === "pending").map(r => r.to));
}

// ---------- START ----------
onAuthStateChanged(auth, async user => {
  stopSync();
  stopRooms?.();
  rooms.clear();
  backStops.forEach(s => s());
  backStops = [];
  backBox.replaceChildren();
  me = user;
  modal.hidden = true;
  if (!user) return;

  if ((await getDoc(doc(db, "banned", user.uid))).exists()) {
    alert("This account was removed by the owner.");
    return signOut(auth);
  }

  await updateCurrentUser(slotAuth(user.uid), user);
  saveSlots([{ uid: user.uid, email: user.email },
    ...slots().filter(a => a.uid !== user.uid)].slice(0, 5));
  drawSwitch();

  label((await userData(user.uid))?.private);
  sync("followingId", "followerId", "followers");
  sync("followerId", "followingId", "following");
  watchFollowBack(user);

  stopRooms = onSnapshot(
    query(collection(db, "chats"), where("members", "array-contains", user.uid)),
    snap => {
      rooms.clear();
      snap.docs.forEach(d => {
        const other = d.data().members.find(m => m !== user.uid);
        if (!rooms.has(other)) rooms.set(other, { id: d.id, data: d.data() });
      });
      paint();
    });
});
// ---------- SEEN STATUS ----------
const seenLabel = make("small");
seenLabel.style.cssText = "display:block;text-align:right;padding:4px 8px;min-height:22px";
$("chatMessages").after(seenLabel);
let seenStops = [], seenTurn = 0;

async function watchSeen() {
  const turn = ++seenTurn;
  seenStops.forEach(stop => stop());
  seenStops = [];
  seenLabel.textContent = "";

  const other = $("chatWindow").dataset.uid, myId = auth.currentUser?.uid;
  if (!myId || !other || $("chatWindow").hidden || $("messagesPage").hidden) return;

  const chats = await getDocs(query(collection(db, "chats"), where("members", "array-contains", myId)));
  const chat = chats.docs.find(d => d.data().members.includes(other));
  if (turn !== seenTurn || !chat) return;

  let seen = {}, latest = [];

  function update() {
    const newest = latest.reduce((a, b) =>
      (b.createdAt?.toMillis() || Infinity) > (a?.createdAt?.toMillis() || 0) ? b : a, null);
    seenLabel.textContent = "";
    if (!newest) return;
    const sentAt = newest.createdAt?.toMillis();

    if (newest.uid === myId) {
      const at = seen[other];
      seenLabel.textContent = at && sentAt && at.toMillis() >= sentAt
        ? "✓✓ Seen " + at.toDate().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : "✓ Sent";
    } else if (!document.hidden && sentAt && !(seen[myId]?.toMillis() >= sentAt)) {
      setDoc(chat.ref, { seen: { [myId]: serverTimestamp() } }, { merge: true }).catch(console.error);
    }
  }

  seenStops.push(
    onSnapshot(chat.ref, d => {
      seen = d.data({ serverTimestamps: "estimate" })?.seen || {};
      update();
    }),
    onSnapshot(collection(db, "chats", chat.id, "messages"), s => {
      latest = s.docs.map(d => d.data({ serverTimestamps: "estimate" }));
      update();
    }));
}

const seenWatcher = new MutationObserver(() => watchSeen().catch(console.error));
seenWatcher.observe($("chatWindow"), { attributes: true, attributeFilter: ["hidden", "data-uid"] });
seenWatcher.observe($("messagesPage"), { attributes: true, attributeFilter: ["hidden"] });
document.addEventListener("visibilitychange", () => watchSeen().catch(console.error));
onAuthStateChanged(auth, () => watchSeen().catch(console.error));
// ---------- EXPLORE: ONE PER ROW WITH FOLLOW ----------
let exFollowing = new Set(), exRequested = new Map(), exStops = [];

function paintExplore() {
  $("exploreGrid").querySelectorAll(".user-item[data-person]").forEach(item => {
    const id = item.dataset.person;
    let b = item.querySelector(".explore-follow");
    if (!b) {
      b = button("", async () => {
        const user = auth.currentUser;
        b.disabled = true;
        try {
          if (exFollowing.has(id) || exRequested.has(id)) {
            if (!confirm("Unfollow or cancel request?")) return;
            if (exFollowing.has(id)) await deleteDoc(doc(db, "follows", `${user.uid}_${id}`));
            for (const ref of exRequested.get(id) || []) await deleteDoc(ref);
          } else {
            await setDoc(doc(collection(db, "friendRequests")), {
              from: user.uid, fromName: user.displayName || "FUN User",
              to: id, status: "pending", createdAt: serverTimestamp()
            });
          }
        } finally { b.disabled = false; }
      }, "primary-btn explore-follow");
      const run = b.onclick;
      b.onclick = e => { e.stopPropagation(); run(e); };
      item.append(b);
    }
    const text = exFollowing.has(id) ? "Following" : exRequested.has(id) ? "Requested" : "Follow";
    if (b.textContent !== text) b.textContent = text;
  });
}
new MutationObserver(paintExplore).observe($("exploreGrid"), { childList: true });

onAuthStateChanged(auth, user => {
  exStops.forEach(stop => stop());
  exStops = [];
  if (!user) return;
  exStops = [
    onSnapshot(query(collection(db, "follows"), where("followerId", "==", user.uid)), s => {
      exFollowing = new Set(s.docs.map(d => d.data().followingId));
      paintExplore();
    }),
    onSnapshot(query(collection(db, "friendRequests"), where("from", "==", user.uid)), s => {
      exRequested = new Map();
      s.docs.filter(d => d.data().status === "pending").forEach(d => {
        const to = d.data().to;
        exRequested.set(to, [...(exRequested.get(to) || []), d.ref]);
      });
      paintExplore();
    })
  ];
});

const exStyle = make("style");
exStyle.textContent = `
  #exploreGrid#exploreGrid{grid-template-columns:1fr}
  #exploreGrid .user-item{flex-direction:row!important;text-align:left!important}
  #exploreGrid .user-item>div:not(.avatar){flex:1;width:auto!important;min-width:0}
  #exploreGrid .explore-follow{flex-shrink:0;padding:9px 16px;border-radius:30px}
`;
document.head.append(exStyle);
// ---------- PROFILE VIEWS WINDOW ----------
$("profileViews").hidden = true;
$("profileViews").previousElementSibling.hidden = true;

const viewsModal = make("div", "", "modal"), viewsBox = make("div", "", "modal-content");
viewsModal.hidden = true;
viewsModal.append(viewsBox);
viewsModal.onclick = e => { if (e.target === viewsModal) viewsModal.hidden = true; };
document.body.append(viewsModal);

const when = date => {
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / 86400000);
  const day = days === 0 ? "Today" : days === 1 ? "Yesterday"
    : date.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
  return `${day}, ${date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
};

async function openViews() {
  const back = button("← Back", () => viewsModal.hidden = true);
  viewsBox.replaceChildren(back, make("h2", "👀 Profile views"), make("p", "Loading…"));
  viewsModal.hidden = false;

  const snap = await getDocs(collection(db, "profileViews", me.uid, "viewers"));
  const list = [];
  for (const d of snap.docs) {
    const user = await userData(d.id);
    const { count = 0, times = [] } = d.data();
    if (user && times.length)
      list.push({ id: d.id, user, count, last: Math.max(...times.map(t => t.toMillis())) });
  }
  list.sort((a, b) => b.last - a.last);

  const rows = list.map(({ id, user, count, last }) => {
    const row = make("div", "", "user-item");
    row.dataset.uid = id;
    row.style.marginBottom = "10px";
    const avatar = make("div", (user.name || "F")[0], "avatar");
    if (user.photoURL) {
      const img = make("img");
      img.src = user.photoURL;
      avatar.replaceChildren(img);
    }
    const info = make("div");
    info.style.cssText = "flex:1;min-width:0";
    info.append(make("strong", user.name || "FUN User"), make("br"),
      make("small", "Last viewed: " + when(new Date(last))));
    const badge = make("strong", `${count}×`);
    badge.style.cssText = "background:var(--accent);color:var(--on);border-radius:20px;padding:4px 10px";
    row.append(avatar, info, badge);
    return row;
  });

  const total = list.reduce((sum, v) => sum + v.count, 0);
  viewsBox.replaceChildren(back, make("h2", "👀 Profile views"),
    make("p", `${list.length} people · ${total} views`),
    ...(rows.length ? rows : [make("p", "No views yet.")]));
}

$("editProfileBtn").parentElement.after(
  button("👀 Who viewed my profile", openViews, "primary-btn"));

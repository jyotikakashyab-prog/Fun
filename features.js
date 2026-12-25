import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, updateDoc, collection, getDocs,
  query, where, orderBy, limit, onSnapshot, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const auth = getAuth(getApp());
const db = getFirestore(getApp());
const $ = id => document.getElementById(id);

const style = document.createElement("style");
style.textContent = `
#cameraModal{z-index:210}
#openNotifications{position:relative}
#openNotifications[data-count]:after{content:attr(data-count);position:absolute;
  top:-5px;right:-5px;background:#e0245e;color:#fff;border-radius:20px;
  font-size:11px;padding:2px 6px}
.profile-stats div{cursor:pointer}
#notificationsList{display:none}
`;
document.head.append(style);

let me = null, stops = [], requests = [], drawing = 0;
const chats = new Map();
const reactions = new Map();

function el(tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

async function person(uid) {
  const snap = await getDoc(doc(db, "users", uid));
  return snap.data() || {};
}

function row(user, text) {
  const item = el("div", "", "user-item");
  const avatar = el("div", (user.name || "F")[0].toUpperCase(), "avatar");
  if (user.photoURL) {
    const img = el("img");
    img.src = user.photoURL;
    avatar.replaceChildren(img);
  }
  item.append(avatar, el("span", text));
  return item;
}

const time = x => x?.createdAt?.toMillis() || 0;

// FOLLOWERS AND FOLLOWING LISTS
const modal = el("div", "", "modal");
modal.hidden = true;
const box = el("div", "", "modal-content");
modal.append(box);
document.body.append(modal);
modal.onclick = e => { if (e.target === modal) modal.hidden = true; };

async function showList(uid, mine, theirs, title) {
  const close = el("button", "Close", "secondary-btn");
  close.onclick = () => modal.hidden = true;
  box.replaceChildren(el("h2", title), close);
  modal.hidden = false;
  const snap = await getDocs(query(collection(db, "follows"), where(mine, "==", uid)));
  for (const d of snap.docs) {
    const user = await person(d.data()[theirs]);
    box.append(row(user, user.name || "FUN User"));
  }
  if (snap.empty) box.append(el("p", "Nobody yet."));
}

document.querySelectorAll(".profile-stats").forEach(stats => {
  const uid = () => stats.closest("#profilePage")
    ? me.uid : $("otherProfilePage").dataset.uid;
  stats.children[1].onclick = () => showList(uid(), "followingId", "followerId", "Followers");
  stats.children[2].onclick = () => showList(uid(), "followerId", "followingId", "Following");
});

// NOTIFICATIONS
const activity = el("div");
$("notificationsPage").append(activity);
const seenKey = () => "funSeen:" + me.uid;

async function draw() {
  if (!me) return;
  const turn = ++drawing;
  const myId = me.uid;
  const seen = Number(localStorage.getItem(seenKey()) || 0);
  const items = [];
  let unread = 0;

  // follow requests
  for (const r of requests) {
    const user = await person(r.from);
    const item = row(user, `${user.name || r.fromName} wants to follow you`);
    const answer = async status => {
      if (status === "accepted") {
        await setDoc(doc(db, "follows", `${r.from}_${myId}`), {
          followerId: r.from, followingId: myId, createdAt: serverTimestamp()
        });
      }
      await updateDoc(doc(db, "friendRequests", r.id), { status });
    };
    for (const [label, status] of [["Accept", "accepted"], ["Decline", "rejected"]]) {
      const b = el("button", label, "secondary-btn");
      b.onclick = () => answer(status).catch(e => alert(e.message));
      item.append(b);
    }
    items.push(item);
    unread++;
  }

  // messages
  for (const { last } of chats.values()) {
    if (!last || last.uid === myId) continue;
    const item = row({ name: last.senderName, photoURL: last.senderPhoto },
      `${last.senderName}: ${last.text}`);
    item.onclick = () => $("openMessages").click();
    items.push(item);
    if (time(last) > seen) unread++;
  }

  // likes and comments
  const recent = [...reactions.values()].flat()
    .filter(r => r.uid !== myId)
    .sort((a, b) => time(b) - time(a))
    .slice(0, 20);
  for (const r of recent) {
    const user = await person(r.uid);
    const name = user.name || "Someone";
    items.push(row(user, r.kind === "likes"
      ? `${name} liked your post` : `${name} commented: ${r.text}`));
    if (time(r) > seen) unread++;
  }

  if (turn !== drawing) return;
  activity.replaceChildren(...items);
  if (!items.length) activity.textContent = "No notifications yet.";
  const bell = $("openNotifications");
  if (unread) bell.dataset.count = unread;
  else delete bell.dataset.count;
}

$("openNotifications").addEventListener("click", () => {
  if (!me) return;
  localStorage.setItem(seenKey(), Date.now());
  draw();
});

onAuthStateChanged(auth, user => {
  me = user;
  drawing++;
  stops.forEach(stop => stop());
  stops = [];
  requests = [];
  chats.clear();
  reactions.clear();
  modal.hidden = true;
  if (!user) return;

  stops.push(onSnapshot(
    query(collection(db, "friendRequests"), where("to", "==", user.uid)),
    snap => {
      requests = snap.docs.map(d => ({ id: d.id, ...d.data() }))
        .filter(r => r.status === "pending");
      draw();
    }));

  stops.push(onSnapshot(
    query(collection(db, "chats"), where("members", "array-contains", user.uid)),
    snap => snap.docs.forEach(chat => {
      if (chats.has(chat.id)) return;
      const entry = { last: null };
      chats.set(chat.id, entry);
      stops.push(onSnapshot(
        query(collection(db, "chats", chat.id, "messages"),
          orderBy("createdAt", "desc"), limit(1)),
        m => { entry.last = m.docs[0]?.data(); draw(); }));
    })));

  stops.push(onSnapshot(
    query(collection(db, "posts"), where("uid", "==", user.uid)),
    snap => snap.docs.forEach(post => {
      for (const kind of ["likes", "comments"]) {
        const key = post.id + kind;
        if (reactions.has(key)) continue;
        reactions.set(key, []);
        stops.push(onSnapshot(collection(db, "posts", post.id, kind), s => {
          reactions.set(key, s.docs.map(d => ({ ...d.data(), kind })));
          draw();
        }));
      }
    })));

  draw();
});

// SMALL FIXES
$("storyGalleryBtn").onclick = () => $("storyFile").click();
$("backToExplore").onclick = () =>
  document.querySelector('[data-page="explorePage"]').click();

function syncSnapPreview() {
  const image = $("snapPreview");
  const video = $("snapVideoPreview");
  const hasImage = Boolean(image.getAttribute("src"));
  const hasVideo = Boolean(video.getAttribute("src"));

  image.hidden = !hasImage;
  video.hidden = !hasVideo;
  $("snapPreviewWrap").hidden = !hasImage && !hasVideo;
  $("snapPreviewWrap").querySelector(".snap-placeholder").hidden =
    hasImage || hasVideo;
}

new MutationObserver(syncSnapPreview).observe($("snapPreview"), {
  attributes: true,
  attributeFilter: ["src"]
});
new MutationObserver(syncSnapPreview).observe($("snapVideoPreview"), {
  attributes: true,
  attributeFilter: ["src"]
});

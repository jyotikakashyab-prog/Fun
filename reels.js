import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, addDoc, deleteDoc, collection, getDocs, query,
  orderBy, limit, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const auth = getAuth(getApp()), db = getFirestore(getApp());
const $ = id => document.getElementById(id);
const make = (tag, cls = "", text = "") =>
  Object.assign(document.createElement(tag), { className: cls, textContent: text });
const userData = async uid => (await getDoc(doc(db, "users", uid))).data();
let muted = true, turn = 0;

const page = $("reelsPage"), feed = make("div");
feed.id = "instaReels";
$("reelsFeed").style.display = "none";
page.append(feed);

const modal = make("div", "modal"), box = make("div", "modal-content");
modal.hidden = true;
modal.style.zIndex = 290;
modal.append(box);
modal.onclick = e => { if (e.target === modal) modal.hidden = true; };
document.body.append(modal);

const action = (icon, label, fn) => {
  const b = make("button");
  b.type = "button";
  b.setAttribute("aria-label", label);
  const symbol = make("span", "", icon), count = make("small");
  b.append(symbol, count);
  b.onclick = e => {
    e.stopPropagation();
    Promise.resolve(fn(symbol, count)).catch(x => alert(x.message));
  };
  return b;
};

async function comments(d, countLabel) {
  const list = make("div"), input = make("input");
  input.placeholder = "Add a comment…";
  input.maxLength = 500;
  const load = async () => {
    const snap = await getDocs(query(collection(d.ref, "comments"), orderBy("createdAt")));
    countLabel.textContent = snap.size || "";
    const rows = [];
    for (const c of snap.docs) {
      const { uid, text } = c.data();
      const user = await userData(uid);
      if (!user) continue;
      const row = make("div", "user-item", `${user.name}: ${text} `);
      row.dataset.uid = uid;
      const me = auth.currentUser.uid;
      if (uid === me || d.data().uid === me) {
        const x = make("button", "secondary-btn", "✕");
        x.onclick = async () => { await deleteDoc(c.ref); await load(); };
        row.append(x);
      }
      rows.push(row);
    }
    list.replaceChildren(...rows);
    if (!rows.length) list.textContent = "No comments yet.";
  };
  const send = make("button", "primary-btn", "Post");
  send.onclick = async () => {
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    try {
      await addDoc(collection(d.ref, "comments"),
        { uid: auth.currentUser.uid, text, createdAt: serverTimestamp() });
      await load();
    } catch (e) { alert(e.message); }
  };
  const close = make("button", "secondary-btn", "Close");
  close.onclick = () => modal.hidden = true;
  box.replaceChildren(make("h3", "", "Comments"), list, input, send, close);
  modal.hidden = false;
  await load();
}

function slide(d, person) {
  const reel = d.data(), me = auth.currentUser.uid;
  const card = make("div", "reel-slide"), rail = make("div", "reel-rail");
  const youtube = reel.videoUrl.match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/)?.[1];
  const media = make(youtube ? "iframe" : "video");
  media.src = youtube ? `https://www.youtube.com/embed/${youtube}?playsinline=1` : reel.videoUrl;
  if (youtube) media.allow = "autoplay; encrypted-media; fullscreen";
  else { media.loop = media.playsInline = media.muted = true; media.preload = "metadata"; }

  const mine = doc(d.ref, "likes", me);
  const like = action("🤍", "Like", async () => {
    if ((await getDoc(mine)).exists()) await deleteDoc(mine);
    else await setDoc(mine, { uid: me, createdAt: serverTimestamp() });
    await showLikes();
  });
  const showLikes = async () => {
    const snap = await getDocs(collection(d.ref, "likes"));
    like.firstChild.textContent = snap.docs.some(x => x.id === me) ? "❤️" : "🤍";
    like.lastChild.textContent = snap.size || "";
  };
  showLikes().catch(console.error);

  const comment = action("💬", "Comment", (_, count) => comments(d, count));
  getDocs(collection(d.ref, "comments"))
    .then(s => comment.lastChild.textContent = s.size || "").catch(console.error);

  rail.append(like, comment,
    action("↗", "Share", () => navigator.share
      ? navigator.share({ url: reel.videoUrl }).catch(() => {})
      : navigator.clipboard.writeText(reel.videoUrl).then(() => alert("Link copied"))),
    action(muted ? "🔇" : "🔊", "Sound", () => {
      muted = !muted;
      feed.querySelectorAll("video").forEach(v => v.muted = muted);
      feed.querySelectorAll('[aria-label="Sound"] span')
        .forEach(s => s.textContent = muted ? "🔇" : "🔊");
    }));

  if (reel.uid === me) rail.append(action("🗑", "Delete reel", async () => {
    if (!confirm("Delete this reel?")) return;
    for (const name of ["likes", "comments"])
      for (const x of (await getDocs(collection(d.ref, name))).docs) await deleteDoc(x.ref);
    await deleteDoc(d.ref);
    card.remove();
  }));

  const info = make("div", "reel-info"), who = make("div", "user-item");
  who.dataset.uid = reel.uid;
  const avatar = make("div", "avatar", (person.name || "F")[0]);
  if (person.photoURL) {
    const img = make("img");
    img.src = person.photoURL;
    avatar.replaceChildren(img);
  }
  who.append(avatar, make("strong", "", person.name || "FUN User"));
  info.append(who, make("p", "", reel.caption || ""));
  card.append(media, rail, info);

  if (!youtube) {
    let tap;
    media.onclick = () => {
      if (tap) {
        clearTimeout(tap);
        tap = null;
        if (like.firstChild.textContent !== "❤️") like.click();
        const heart = make("div", "pop", "❤️");
        heart.style.cssText = "left:40%;top:40%";
        document.body.append(heart);
        return setTimeout(() => heart.remove(), 800);
      }
      tap = setTimeout(() => {
        tap = null;
        media.paused ? media.play() : media.pause();
      }, 280);
    };
  }
  return card;
}

const watcher = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting }) => {
  if (!isIntersecting) return target.pause();
  target.muted = muted;
  target.play().catch(() => {});
}), { threshold: 0.7 });

async function load() {
  const now = ++turn;
  watcher.disconnect();
  feed.textContent = "Loading…";
  const snap = await getDocs(query(collection(db, "reels"), orderBy("createdAt", "desc"), limit(30)));
  const slides = [];
  for (const d of snap.docs) {
    const person = await userData(d.data().uid);
    if (person) slides.push(slide(d, person));
  }
  if (now !== turn || page.hidden) return;
  feed.replaceChildren(...slides);
  if (!slides.length) feed.textContent = "No reels yet. Create one from ＋";
  feed.querySelectorAll("video").forEach(v => watcher.observe(v));
}

new MutationObserver(() => {
  if (!page.hidden) return load().catch(e => feed.textContent = e.message);
  turn++;
  watcher.disconnect();
  feed.replaceChildren();
  modal.hidden = true;
}).observe(page, { attributes: true, attributeFilter: ["hidden"] });

// Close comments when a name is tapped
box.addEventListener("click", e => {
  if (e.target.closest(".user-item[data-uid]") && !e.target.closest("button")) modal.hidden = true;
});

const style = make("style");
style.textContent = `
  #instaReels{position:fixed;left:0;right:0;top:65px;bottom:70px;z-index:40;overflow-y:auto;
    scroll-snap-type:y mandatory;background:#000;color:#fff;text-align:center}
  .reel-slide{position:relative;height:100%;scroll-snap-align:start;scroll-snap-stop:always}
  .reel-slide video,.reel-slide iframe{width:100%;height:100%;border:0;object-fit:cover}
  .reel-rail{position:absolute;right:8px;bottom:24px;display:flex;flex-direction:column;gap:16px}
  .reel-rail button{background:transparent;color:#fff!important;display:flex;flex-direction:column;
    align-items:center;font-size:30px;text-shadow:0 1px 6px #000;padding:0}
  .reel-rail small{color:#fff!important;font-size:12px;opacity:1}
  .reel-info{position:absolute;left:12px;right:70px;bottom:16px;text-align:left;text-shadow:0 1px 6px #000}
  #instaReels .reel-info .user-item{display:inline-flex;background:transparent!important;
    border:0!important;box-shadow:none;padding:0}
  #instaReels .reel-info strong,#instaReels .reel-info p{color:#fff!important}
`;
document.head.append(style);

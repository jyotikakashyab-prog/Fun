import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const auth = getAuth(getApp());
const db = getFirestore(getApp());
const $ = id => document.getElementById(id);

const style = document.createElement("style");
style.textContent = `
p[data-uid],.user-item[data-uid],.profile-stats div{cursor:pointer}
.profile-stats strong{color:var(--accent,#ff82bd)!important}
.story-item img{border:0!important;padding:3px!important;
  background:linear-gradient(45deg,#ffb347,#ff5f9e,#9b6bff)}
#feed .post-card img{touch-action:manipulation}
.pop{position:fixed;font-size:80px;color:#ff4d79;pointer-events:none;
  z-index:400;animation:pop .8s forwards}
@keyframes pop{0%{transform:scale(0)}40%{transform:scale(1.3)}
  100%{transform:scale(1);opacity:0}}
#reelsFeed{display:block;height:72vh;overflow-y:auto;scroll-snap-type:y mandatory}
.reel-card{height:72vh;position:relative;scroll-snap-align:start;background:#000}
.reel-card video,.reel-card iframe{width:100%;height:100%;border:0;object-fit:cover}
.reel-card p{position:absolute;bottom:45px;left:10px;color:#fff!important;
  text-shadow:0 1px 4px #000;pointer-events:none}
.quick{display:flex;gap:8px;padding-top:8px}
.quick button{background:transparent;font-size:24px}
`;
document.head.append(style);

// Tap a commenter or a person in a list to open their profile
document.addEventListener("click", async e => {
  if (e.target.closest("button,input")) return;
  const target = e.target.closest("p[data-uid], .user-item[data-uid]");
  if (!target) return;
  const uid = target.dataset.uid;
  const modal = target.closest(".modal");
  if (modal) modal.hidden = true;
  if (uid === auth.currentUser.uid) {
    document.querySelector('[data-page="profilePage"]').click();
    return;
  }
  const snap = await getDoc(doc(db, "users", uid));
  window.openProfile({ ...snap.data(), uid });
});

// Double-tap a photo to like it
let lastTap = 0, lastImage = null;
$("feed").addEventListener("click", e => {
  const img = e.target.closest(".post-card > img");
  if (!img) return;
  if (img === lastImage && Date.now() - lastTap < 350) {
    const like = img.closest(".post-card").querySelector(".like-btn");
    if (!like.textContent.includes("Liked")) like.click();
    const heart = document.createElement("div");
    heart.className = "pop";
    heart.textContent = "♥";
    heart.style.left = e.clientX - 35 + "px";
    heart.style.top = e.clientY - 50 + "px";
    document.body.append(heart);
    setTimeout(() => heart.remove(), 800);
  }
  lastImage = img;
  lastTap = Date.now();
});

// Swipe reels: autoplay, plus YouTube links
const watcher = new IntersectionObserver(entries => entries.forEach(x => {
  if (x.isIntersecting) x.target.play().catch(() => {});
  else x.target.pause();
}), { threshold: 0.7 });

new MutationObserver(() => {
  $("reelsFeed").querySelectorAll("video").forEach(video => {
    const id = video.src.match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/)?.[1];
    if (id) {
      const frame = document.createElement("iframe");
      frame.src = "https://www.youtube.com/embed/" + id + "?playsinline=1";
      frame.allow = "autoplay; encrypted-media; fullscreen";
      video.replaceWith(frame);
    } else {
      video.loop = true;
      video.muted = true;
      watcher.observe(video);
    }
  });
}).observe($("reelsFeed"), { childList: true });

// Quick emojis in chat
const quick = document.createElement("div");
quick.className = "quick";
for (const emoji of ["❤️", "😂", "😮", "😢", "🔥", "👍"]) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = emoji;
  b.onclick = () => {
    const input = $("dmText");
    const typing = input.value.trim() !== "";
    input.value += emoji;
    if (!typing) $("sendDmBtn").click();
  };
  quick.append(b);
}
document.querySelector(".chat-composer").before(quick);

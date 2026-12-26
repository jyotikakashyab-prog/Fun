import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, addDoc, deleteDoc, collection, getDocs, query,
  where, orderBy, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const auth = getAuth(getApp()), db = getFirestore(getApp());
const $ = id => document.getElementById(id);
const me = () => auth.currentUser.uid;
const make = (tag, cls = "", text = "") =>
  Object.assign(document.createElement(tag), { className: cls, textContent: text });
const button = (text, fn, cls = "text-btn") => {
  const b = make("button", cls, text);
  b.type = "button";
  b.onclick = e => { e.stopPropagation(); Promise.resolve(fn(b)).catch(x => alert(x.message)); };
  return b;
};
const userName = async uid => (await getDoc(doc(db, "users", uid))).data()?.name;

function likeButton(path) {
  const show = async b => {
    const snap = await getDocs(collection(db, ...path, "likes"));
    b.textContent = (snap.docs.some(d => d.id === me()) ? "❤️ " : "🤍 ") + (snap.size || "");
  };
  const b = button("🤍", async () => {
    const ref = doc(db, ...path, "likes", me());
    if ((await getDoc(ref)).exists()) await deleteDoc(ref);
    else await setDoc(ref, { uid: me(), createdAt: serverTimestamp() });
    await show(b);
  });
  show(b).catch(console.error);
  return b;
}

// Likes under comments in the feed
new MutationObserver(() => {
  $("feed").querySelectorAll("p[data-path]:not([data-liked])").forEach(p => {
    p.dataset.liked = 1;
    p.append(likeButton(p.dataset.path.split("/")));
  });
}).observe($("feed"), { childList: true, subtree: true });

// Swipe a comment right to reply
let start = null;
document.addEventListener("touchstart", e => {
  const row = e.target.closest("[data-path]");
  start = row ? { row, x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
}, { passive: true });
document.addEventListener("touchend", e => {
  if (!start) return;
  const dx = e.changedTouches[0].clientX - start.x, dy = e.changedTouches[0].clientY - start.y;
  if (dx > 60 && Math.abs(dy) < 40)
    [...start.row.querySelectorAll("button")].find(b => b.textContent.startsWith("↩"))?.click();
  start = null;
});

// Open a post from a comment notification
const modal = make("div", "modal"), box = make("div", "modal-content");
modal.hidden = true;
modal.append(box);
document.body.append(modal);

async function openPost(post, focusId) {
  const list = make("div");
  const load = async () => {
    const snap = await getDocs(query(collection(post.ref, "comments"), orderBy("createdAt")));
    const rows = [];
    for (const c of snap.docs) {
      const path = ["posts", post.id, "comments", c.id];
      const row = make("div", "user-item"), body = make("div"), replies = make("div");
      row.dataset.path = c.ref.path;
      body.style.cssText = "flex:1;min-width:0";
      body.append(make("strong", "", await userName(c.data().uid) || "FUN User"),
        make("div", "", c.data().text), replies);
      const old = await getDocs(collection(db, ...path, "replies"));
      for (const r of old.docs)
        replies.append(make("small", "", `↳ ${await userName(r.data().uid) || "FUN User"}: ${r.data().text}`),
          make("br"));
      const input = make("input");
      input.placeholder = "Write a reply, then press Enter";
      input.maxLength = 300;
      input.hidden = true;
      input.onkeydown = async e => {
        if (e.key !== "Enter" || !input.value.trim()) return;
        try {
          await addDoc(collection(db, ...path, "replies"),
            { uid: me(), text: input.value.trim(), createdAt: serverTimestamp() });
          await load();
        } catch (x) { alert(x.message); }
      };
      body.append(likeButton(path),
        button("↩ Reply", () => { input.hidden = false; input.focus(); }), input);
      if (c.id === focusId) row.style.outline = "3px solid var(--accent)";
      row.append(body);
      rows.push(row);
    }
    list.replaceChildren(...rows);
    list.querySelector('[style*="outline"]')?.scrollIntoView({ block: "center" });
  };
  const { text, mediaUrl } = post.data();
  const picture = make("img");
  picture.style.cssText = "width:100%;border-radius:16px";
  if (mediaUrl) picture.src = mediaUrl;
  box.replaceChildren(button("← Back", () => modal.hidden = true, "secondary-btn"),
    ...(mediaUrl ? [picture] : []), make("p", "", text || ""), list);
  modal.hidden = false;
  await load();
}

document.addEventListener("click", async e => {
  const item = e.target.closest("#notificationsPage .user-item");
  if (!item || e.target.closest("button") || !item.textContent.includes(" commented: ")) return;
  const text = item.textContent.split(" commented: ").slice(1).join(" commented: ");
  const posts = await getDocs(query(collection(db, "posts"), where("uid", "==", me())));
  for (const post of posts.docs) {
    const found = await getDocs(query(collection(post.ref, "comments"), where("text", "==", text)));
    if (!found.empty) return openPost(post, found.docs[0].id);
  }
  alert("That comment was deleted.");
});

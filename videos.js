import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, query, where, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const CLOUD = "jekpi0pt";
const PRESET = "d3xy8gqz";

const auth = getAuth(getApp()), db = getFirestore(getApp());
const $ = id => document.getElementById(id);

function upload(file, progress) {
  if (!file.type.startsWith("video/")) return Promise.reject(new Error("Choose a video."));
  if (file.size > 100 * 1024 * 1024) return Promise.reject(new Error("Video must be under 100 MB."));
  return new Promise((done, fail) => {
    const form = new FormData();
    form.append("file", file);
    form.append("upload_preset", PRESET);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `https://api.cloudinary.com/v1_1/${CLOUD}/video/upload`);
    xhr.upload.onprogress = e => progress(Math.round(e.loaded / e.total * 100));
    xhr.onload = () => {
      const result = JSON.parse(xhr.responseText);
      result.secure_url ? done(result.secure_url)
        : fail(new Error(result.error?.message || "Upload failed."));
    };
    xhr.onerror = () => fail(new Error("Check your internet connection."));
    xhr.send(form);
  });
}

// REELS from gallery
document.addEventListener("click", async e => {
  const button = e.target.closest("#publishReelBtn");
  if (!button) return;
  e.stopPropagation();
  const file = $("reelFile").files[0], status = $("reelMessage");
  if (!file) return status.textContent = "Choose a video first.";
  button.disabled = true;
  try {
    const videoUrl = await upload(file, p => status.textContent = `Uploading ${p}%`);
    await addDoc(collection(db, "reels"), {
      uid: auth.currentUser.uid,
      author: auth.currentUser.displayName || "FUN User",
      videoUrl, caption: $("reelCaption").value.trim(),
      createdAt: serverTimestamp()
    });
    $("reelFile").value = $("reelCaption").value = "";
    status.textContent = "Reel shared!";
    document.querySelector('[data-page="reelsPage"]').click();
  } catch (error) { status.textContent = error.message; }
  button.disabled = false;
}, true);

// VIDEOS in chat
const attach = document.createElement("button");
attach.type = "button";
attach.className = "icon-btn";
attach.textContent = "🎬";
const picker = document.createElement("input");
picker.type = "file";
picker.accept = "video/*";
picker.hidden = true;
$("dmText").before(attach, picker);
attach.onclick = () => picker.click();

picker.onchange = async () => {
  const file = picker.files[0], other = $("chatWindow").dataset.uid;
  if (!file) return;
  attach.disabled = true;
  try {
    const me = auth.currentUser;
    const chats = await getDocs(query(collection(db, "chats"), where("members", "array-contains", me.uid)));
    const chat = chats.docs.find(d => d.data().members.includes(other));
    if (!chat) throw new Error("Open the chat again and retry.");
    const url = await upload(file, p => attach.textContent = p + "%");
    await addDoc(collection(db, "chats", chat.id, "messages"), {
      uid: me.uid, senderName: me.displayName || "FUN User",
      senderPhoto: me.photoURL || "", text: url, createdAt: serverTimestamp()
    });
  } catch (error) { alert(error.message); }
  attach.disabled = false;
  attach.textContent = "🎬";
  picker.value = "";
};

new MutationObserver(() => {
  $("chatMessages").querySelectorAll(".chat-bubble").forEach(bubble => {
    const text = bubble.textContent.trim();
    if (!/^https:\/\/res\.cloudinary\.com\/[\w-]+\/video\/upload\/\S+$/.test(text)) return;
    const video = document.createElement("video");
    video.src = text;
    video.controls = video.playsInline = true;
    video.preload = "metadata";
    video.style.cssText = "width:220px;max-width:100%;border-radius:14px";
    video.onclick = e => e.stopPropagation();
    bubble.replaceChildren(video);
  });
}).observe($("chatMessages"), { childList: true });

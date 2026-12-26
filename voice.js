import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, query, where, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const CLOUD = "jekpi0pt", PRESET = "d3xy8gqz";
const auth = getAuth(getApp()), db = getFirestore(getApp());
const $ = id => document.getElementById(id);

const mic = document.createElement("button");
mic.type = "button";
mic.className = "icon-btn";
mic.textContent = "🎤";
mic.setAttribute("aria-label", "Voice message");
const cancel = mic.cloneNode();
cancel.textContent = "✕";
cancel.hidden = true;
$("dmText").before(cancel, mic);

let recorder = null, timer = null, discard = false;

async function send(blob, other) {
  const me = auth.currentUser;
  const chats = await getDocs(query(collection(db, "chats"), where("members", "array-contains", me.uid)));
  const chat = chats.docs.find(d => d.data().members.includes(other));
  if (!chat) throw new Error("Open the chat again and retry.");

  const form = new FormData();
  form.append("file", blob, "voice");
  form.append("upload_preset", PRESET);
  const result = await (await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/video/upload`,
    { method: "POST", body: form })).json();
  if (!result.secure_url) throw new Error(result.error?.message || "Upload failed.");

  const path = result.secure_url.replace("https://res.cloudinary.com/", "").replace(/\.\w+$/, ".mp3");
  await addDoc(collection(db, "chats", chat.id, "messages"), {
    uid: me.uid, senderName: me.displayName || "FUN User",
    senderPhoto: me.photoURL || "", text: `[voice:${path}]`,
    createdAt: serverTimestamp()
  });
}

async function start() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const other = $("chatWindow").dataset.uid, parts = [];
  const rec = recorder = new MediaRecorder(stream);
  discard = false;
  rec.ondataavailable = e => parts.push(e.data);
  rec.onstop = async () => {
    clearInterval(timer);
    stream.getTracks().forEach(t => t.stop());
    recorder = null;
    cancel.hidden = true;
    if (!discard) {
      mic.textContent = "⏳";
      mic.disabled = true;
      try { await send(new Blob(parts, { type: rec.mimeType }), other); }
      catch (e) { alert(e.message); }
      mic.disabled = false;
    }
    mic.textContent = "🎤";
  };
  rec.start();
  cancel.hidden = false;
  let seconds = 0;
  mic.textContent = "⏹0";
  timer = setInterval(() => {
    mic.textContent = "⏹" + ++seconds;
    if (seconds >= 120) rec.stop();
  }, 1000);
}

mic.onclick = () => {
  if (recorder) return recorder.stop();
  mic.disabled = true;
  start().catch(() => alert("Allow microphone access to record."))
    .finally(() => { if (mic.textContent !== "⏳") mic.disabled = false; });
};
cancel.onclick = () => { discard = true; recorder?.stop(); };
$("backToInbox").addEventListener("click", () => cancel.click());

new MutationObserver(() => {
  $("chatMessages").querySelectorAll(".chat-bubble").forEach(bubble => {
    const path = bubble.textContent.match(/^\[voice:([\w-]+\/video\/upload\/[\w\/.-]+)\]$/)?.[1];
    if (!path) return;
    const audio = document.createElement("audio");
    audio.controls = true;
    audio.preload = "metadata";
    audio.src = "https://res.cloudinary.com/" + path;
    audio.style.cssText = "width:220px;max-width:100%";
    audio.onclick = e => e.stopPropagation();
    bubble.replaceChildren(audio);
  });
}).observe($("chatMessages"), { childList: true });

const list = $("chatList");
new MutationObserver(() => {
  list.querySelectorAll(".chat-inbox-details small").forEach(s => {
    if (s.textContent.includes("[voice:"))
      s.textContent = s.textContent.replace(/\[voice:.*\]/, "🎤 Voice message");
  });
}).observe(list, { childList: true });

const style = document.createElement("style");
style.textContent = "#chatWindow#chatWindow .chat-composer .icon-btn{width:34px;height:34px;font-size:15px}#chatWindow .chat-composer input{min-width:0}";
document.head.append(style);

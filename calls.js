import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, setDoc, updateDoc, deleteDoc, addDoc, collection, getDocs,
  query, where, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const TURN_USER = "b81fc14bb110134256119598";
const TURN_PASSWORD = "XfWjePKn3doV5SES";

const auth = getAuth(getApp()), db = getFirestore(getApp());
const $ = id => document.getElementById(id);

const screen = document.createElement("div");
screen.hidden = true;
screen.style.cssText = "position:fixed;inset:0;z-index:500;background:#0d0a16;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px";
screen.innerHTML = `
  <h2 id="callTitle" style="color:#fff"></h2>
  <video id="callRemote" autoplay playsinline style="width:100%;flex:1;min-height:0;object-fit:cover;border-radius:20px"></video>
  <video id="callLocal" autoplay playsinline muted style="width:110px;position:absolute;right:24px;top:90px;border-radius:14px;transform:scaleX(-1)"></video>
  <div style="display:flex;gap:10px">
    <button id="callAccept" class="primary-btn">Accept</button>
    <button id="callMute" class="secondary-btn">Mute</button>
    <button id="callCam" class="secondary-btn">Camera off</button>
    <button id="callEnd" class="primary-btn" style="background:#e0245e!important">End</button>
  </div>`;
document.body.append(screen);

let pc = null, stream = null, ref = null, stops = [], incomingStop = null;

function show(title, ringing, video) {
  screen.hidden = false;
  $("callTitle").textContent = title;
  $("callAccept").hidden = !ringing;
  $("callMute").hidden = ringing;
  $("callCam").hidden = ringing || !video;
  $("callLocal").hidden = !video;
  $("callRemote").style.visibility = video ? "visible" : "hidden";
  $("callMute").textContent = "Mute";
  $("callCam").textContent = "Camera off";
}

async function hangUp() {
  const old = ref;
  ref = null;
  stops.forEach(s => s());
  stops = [];
  stream?.getTracks().forEach(t => t.stop());
  pc?.close();
  pc = stream = null;
  $("callRemote").srcObject = $("callLocal").srcObject = null;
  screen.hidden = true;
  if (!old) return;
  try {
    for (const side of ["offers", "answers"])
      for (const d of (await getDocs(collection(old, side))).docs) await deleteDoc(d.ref);
    await deleteDoc(old);
  } catch (e) { console.warn(e); }
}

async function connect(video, mine) {
  stream = await navigator.mediaDevices.getUserMedia({ audio: true, video });
  $("callLocal").srcObject = stream;
  pc = new RTCPeerConnection({ iceServers: [
    { urls: "stun:stun.relay.metered.ca:80" },
    { urls: ["turn:global.relay.metered.ca:80",
             "turn:global.relay.metered.ca:80?transport=tcp",
             "turn:global.relay.metered.ca:443",
             "turns:global.relay.metered.ca:443?transport=tcp"],
      username: TURN_USER, credential: TURN_PASSWORD }
  ] });
  stream.getTracks().forEach(t => pc.addTrack(t, stream));
  pc.ontrack = e => $("callRemote").srcObject = e.streams[0];
  const target = ref;
  pc.onicecandidate = e => e.candidate && addDoc(collection(target, mine), e.candidate.toJSON());
  pc.onconnectionstatechange = () => {
    if (pc?.connectionState === "connected") $("callTitle").textContent = "Connected";
    if (pc?.connectionState === "failed") { alert("Couldn't connect. Try another network."); hangUp(); }
  };
}

// Waits until the other side's description is set before adding network routes
function listen(side) {
  stops.push(onSnapshot(collection(ref, side), s =>
    s.docChanges().forEach(c => {
      if (c.type === "added") pc?.addIceCandidate(c.doc.data()).catch(console.warn);
    })));
}

async function startCall(video) {
  const to = $("chatWindow").dataset.uid;
  if (!to || ref) return;
  try {
    ref = doc(collection(db, "calls"));
    show("Calling…", false, video);
    await connect(video, "offers");
    const offer = await pc.createOffer();
    await setDoc(ref, {
      from: auth.currentUser.uid, fromName: auth.currentUser.displayName || "FUN User",
      to, video, at: Date.now(), offer: { type: offer.type, sdp: offer.sdp }
    });
    await pc.setLocalDescription(offer);
    let answered = false;
    stops.push(onSnapshot(ref, async d => {
      if (!d.exists()) { if (!d.metadata.fromCache) hangUp(); return; }
      if (d.data().answer && !answered) {
        answered = true;
        await pc.setRemoteDescription(d.data().answer);
        listen("answers");
      }
    }));
    const thisCall = ref;
    setTimeout(() => { if (ref === thisCall && !answered) hangUp(); }, 45000);
  } catch (e) {
    alert("Call failed: " + e.message);
    hangUp();
  }
}

function ring(snapshot) {
  const call = snapshot.data();
  ref = snapshot.ref;
  show(`${call.fromName} is ${call.video ? "video " : ""}calling…`, true, call.video);
  navigator.vibrate?.([500, 300, 500]);
  stops.push(onSnapshot(ref, d => { if (!d.exists()) hangUp(); }));
  $("callAccept").onclick = async () => {
    try {
      show("Connecting…", false, call.video);
      await connect(call.video, "answers");
      await pc.setRemoteDescription(call.offer);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await updateDoc(ref, { answer: { type: answer.type, sdp: answer.sdp } });
      listen("offers");
    } catch (e) {
      alert("Call failed: " + e.message);
      hangUp();
    }
  };
}

$("callEnd").onclick = hangUp;
$("callMute").onclick = () => stream?.getAudioTracks().forEach(t => {
  t.enabled = !t.enabled;
  $("callMute").textContent = t.enabled ? "Mute" : "Unmute";
});
$("callCam").onclick = () => stream?.getVideoTracks().forEach(t => {
  t.enabled = !t.enabled;
  $("callCam").textContent = t.enabled ? "Camera off" : "Camera on";
});

for (const [label, video] of [["📞", false], ["📹", true]]) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "icon-btn";
  b.textContent = label;
  b.onclick = () => startCall(video);
  document.querySelector(".chat-topbar").append(b);
}

onAuthStateChanged(auth, user => {
  incomingStop?.();
  incomingStop = null;
  hangUp();
  if (!user) return;
  incomingStop = onSnapshot(query(collection(db, "calls"), where("to", "==", user.uid)), s => {
    const fresh = s.docs.find(d => !d.data().answer && Date.now() - d.data().at < 45000);
    if (fresh && !ref) ring(fresh);
  });
});

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, updateProfile, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, doc, setDoc, getDoc, getDocs, addDoc, query, where, orderBy, onSnapshot, serverTimestamp, updateDoc, limit, runTransaction } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getStorage, ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyALGaQ-Q3whTl3J69CvlkPWrM4Eg_nfcYY",
  authDomain: "fun-social-8a28f.firebaseapp.com",
  projectId: "fun-social-8a28f",
  storageBucket: "fun-social-8a28f.firebasestorage.app",
  messagingSenderId: "1093626693945",
  appId: "1:1093626693945:web:ea07b7d326edc99f5d80e8"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);
const provider = new GoogleAuthProvider();
const $ = id => document.getElementById(id);

let user = null;
let activeChat = null;
let stopFeed, stopMessages, roomUnsub;
let roomId = null;
let dinoScore = 0;

function toast(msg) {
  $("toast").textContent = msg;
  $("toast").style.display = "block";
  setTimeout(() => {
    $("toast").style.display = "none";
  }, 2600);
}

const safe = s => String(s ?? "").replace(
  /[&<>"']/g,
  c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  }[c])
);

const initials = n => (n || "F").trim().slice(0,1).toUpperCase();

function page(id) {
  document.querySelectorAll(".page").forEach(x =>
    x.classList.toggle("active", x.id === id)
  );
  document.querySelectorAll(".nav").forEach(x =>
    x.classList.toggle("active", x.dataset.page === id)
  );
}

document.querySelectorAll(".nav").forEach(b => {
  b.onclick = () => page(user ? b.dataset.page : "auth");
});

function authError(e) {
  $("authMessage").textContent = e.message;
}

async function googleLogin() {
  try {
    await signInWithPopup(auth, provider);
  } catch(e) {
    authError(e);
  }
}

$("loginGoogle").onclick = googleLogin;
$("authGoogle").onclick = googleLogin;

async function ensureProfile(u, name) {
  const r = doc(db, "users", u.uid);
  const s = await getDoc(r);
  if (!s.exists()) {
    await setDoc(r, {
      uid: u.uid,
      name: name || u.displayName || "Member",
      country: "",
      bio: "",
      createdAt: serverTimestamp()
    });
  }
}

$("signUp").onclick = async () => {
  try {
    const name = $("authName").value.trim();
    const email = $("authEmail").value.trim();
    const pass = $("authPassword").value;
    if (!name || pass.length < 6)
      throw Error("Enter a name and password of at least 6 characters.");

    const c = await createUserWithEmailAndPassword(auth,email,pass);
    await updateProfile(c.user,{displayName:name});
    await ensureProfile(c.user,name);
    await updateDoc(doc(db,"users",c.user.uid),{name});
    await loadProfile();
  } catch(e) {
    authError(e);
  }
};

$("signIn").onclick = async () => {
  try {
    await signInWithEmailAndPassword(
      auth,
      $("authEmail").value.trim(),
      $("authPassword").value
    );
  } catch(e) {
    authError(e);
  }
};

$("logout").onclick = () => signOut(auth);
async function loadProfile() {
  const s = await getDoc(doc(db,"users",user.uid));
  const p = s.data() || {};

  $("miniName").textContent = p.name || "Member";
  $("miniAvatar").textContent = initials(p.name);
  $("profileAvatar").textContent = initials(p.name);
  $("profileName").textContent = p.name || "Member";
  $("profileEmail").textContent = user.email;
  $("bio").value = p.bio || "";
  $("country").value = p.country || "";
}

$("saveProfile").onclick = async () => {
  try {
    await updateDoc(doc(db,"users",user.uid),{
      bio: $("bio").value.trim(),
      country: $("country").value.trim()
    });
    toast("Profile saved!");
  } catch(e) {
    toast(e.message);
  }
};

async function upload(file,folder) {
  if (!file) return null;

  if (!/^(image|video)\//.test(file.type))
    throw Error("Choose an image or video.");

  if (file.size > 20 * 1024 * 1024)
    throw Error("Maximum file size is 20 MB.");

  const path = `${folder}/${user.uid}/${Date.now()}`;
  const r = ref(storage,path);

  await uploadBytes(r,file);
  return getDownloadURL(r);
}

$("publish").onclick = async () => {
  try {
    const text = $("postText").value.trim();
    const file = $("postFile").files[0];

    if (!text && !file)
      throw Error("Write something first.");

    const mediaUrl = await upload(file,"posts");

    await addDoc(collection(db,"posts"),{
      uid: user.uid,
      author: user.displayName || "Member",
      text,
      mediaUrl,
      mediaType: file?.type || "",
      createdAt: serverTimestamp()
    });

    $("postText").value = "";
    $("postFile").value = "";
    toast("Post shared!");
  } catch(e) {
    toast(e.message);
  }
};

function mediaLink(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" &&
      u.hostname === "firebasestorage.googleapis.com"
      ? safe(u.href) : "";
  } catch {
    return "";
  }
}

function listenFeed() {
  if (stopFeed) stopFeed();

  const q = query(
    collection(db,"posts"),
    orderBy("createdAt","desc"),
    limit(50)
  );

  stopFeed = onSnapshot(q,s => {
    const posts = s.docs.map(d => d.data());

    $("feedList").innerHTML = posts.map(p => {
      const url = mediaLink(p.mediaUrl);
      const media = !url ? "" :
        p.mediaType?.startsWith("video")
        ? `<video controls class="postmedia" src="${url}"></video>`
        : `<img class="postmedia" src="${url}" alt="Post">`;

      return `<article class="post">
        <b>${safe(p.author)}</b>
        <p>${safe(p.text)}</p>
        ${media}
      </article>`;
    }).join("") || "No posts yet.";

    $("reelList").innerHTML = posts.map(p => {
      if (p.videoId)
        return `<div class="reel">
          <iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(p.videoId)}" allowfullscreen loading="lazy"></iframe>
          <p>${safe(p.author)}</p>
        </div>`;

      const url = mediaLink(p.mediaUrl);
      if (url && p.mediaType?.startsWith("video"))
        return `<div class="reel">
          <video controls src="${url}"></video>
        </div>`;

      return "";
    }).join("") || "No videos yet.";
  },e => toast(e.message));
}

function youtubeId(url) {
  try {
    const u = new URL(url);
    let id = null;

    if (u.hostname === "youtu.be")
      id = u.pathname.slice(1);

    if (["youtube.com","www.youtube.com","m.youtube.com"].includes(u.hostname))
      id = u.searchParams.get("v") ||
        u.pathname.split("/")[2];

    return /^[\w-]{11}$/.test(id || "") ? id : null;
  } catch {
    return null;
  }
}

$("addVideoUrl").onclick = async () => {
  try {
    const id = youtubeId($("videoUrl").value.trim());

    if (!id)
      throw Error("Enter a valid YouTube link.");

    await addDoc(collection(db,"posts"),{
      uid: user.uid,
      author: user.displayName || "Member",
      text: "Shared a video",
      videoId: id,
      createdAt: serverTimestamp()
    });

    $("videoUrl").value = "";
    toast("Video shared!");
  } catch(e) {
    toast(e.message);
  }
};
let cachedPeople = [];

async function loadPeople() {
  const s = await getDocs(
    query(collection(db,"users"),limit(100))
  );

  cachedPeople = s.docs.map(d => d.data())
    .filter(p => p.uid !== user.uid);

  renderPeople(cachedPeople);
}

function renderPeople(people) {
  $("peopleList").innerHTML = people.map(p =>
    `<div class="person">
      <div class="avatar">${safe(initials(p.name))}</div>
      <div>
        <b>${safe(p.name)}</b>
        <p>${safe(p.country || "FUN member")}</p>
      </div>
      <button data-add="${safe(p.uid)}">Add friend</button>
    </div>`
  ).join("") || "No other members yet.";

  document.querySelectorAll("[data-add]").forEach(b => {
    b.onclick = () => sendRequest(b.dataset.add,b);
  });
}

$("peopleSearch").oninput = () => {
  const term = $("peopleSearch").value.toLowerCase();

  renderPeople(cachedPeople.filter(p =>
    `${p.name} ${p.country}`.toLowerCase().includes(term)
  ));
};

async function sendRequest(to,b) {
  try {
    await setDoc(doc(db,"friendRequests",`${user.uid}_${to}`),{
      from: user.uid,
      to,
      status: "pending",
      createdAt: serverTimestamp()
    });

    b.disabled = true;
    b.textContent = "Request sent";
  } catch(e) {
    toast(e.message);
  }
}

function chatId(a,b) {
  return [a,b].sort().join("_");
}

async function loadFriends() {
  const incoming = await getDocs(query(
    collection(db,"friendRequests"),
    where("to","==",user.uid),
    where("status","==","pending")
  ));

  $("requests").innerHTML = "";

  for (const d of incoming.docs) {
    const r = d.data();
    const u = await getDoc(doc(db,"users",r.from));

    const el = document.createElement("div");
    el.className = "person";

    el.innerHTML = `<b>${safe(u.data()?.name || "Member")}</b>
      <button>Accept</button>`;

    el.querySelector("button").onclick = async () => {
      try {
        await runTransaction(db,async t => {
          t.update(d.ref,{status:"accepted"});
          t.set(doc(db,"friendships",chatId(user.uid,r.from)),{
            members: [user.uid,r.from],
            createdAt: serverTimestamp()
          });
        });

        await loadFriends();
      } catch(e) {
        toast(e.message);
      }
    };

    $("requests").appendChild(el);
  }

  const fs = await getDocs(query(
    collection(db,"friendships"),
    where("members","array-contains",user.uid)
  ));

  let opts = '<option value="">Select a friend</option>';
  let html = "";
  const seen = new Set();

  for (const d of fs.docs) {
    const other = d.data().members.find(x => x !== user.uid);
    if (!other || seen.has(other)) continue;
    seen.add(other);

    const u = await getDoc(doc(db,"users",other));
    const n = safe(u.data()?.name || "Friend");

    opts += `<option value="${safe(other)}">${n}</option>`;
    html += `<div class="person"><b>${n}</b></div>`;
  }

  $("friendsList").innerHTML = html || "No friends yet.";
  $("chatFriend").innerHTML = opts;
}

$("chatFriend").onchange = () => {
  activeChat = $("chatFriend").value;
  listenMessages();
};

function listenMessages() {
  if (stopMessages) stopMessages();
  $("messages").innerHTML = "";

  if (!activeChat) return;

  const q = query(
    collection(db,"chats",chatId(user.uid,activeChat),"messages"),
    orderBy("createdAt","desc"),
    limit(100)
  );

  stopMessages = onSnapshot(q,s => {
    $("messages").innerHTML = s.docs.slice().reverse().map(d => {
      const m = d.data();
      return `<div class="bubble ${m.from === user.uid ? "mine" : ""}">
        ${safe(m.text)}
      </div>`;
    }).join("");

    $("messages").scrollTop = $("messages").scrollHeight;
  },e => toast(e.message));
}

$("sendMessage").onclick = async () => {
  try {
    const text = $("messageText").value.trim();

    if (!text || !activeChat)
      throw Error("Choose a friend and write a message.");

    await addDoc(collection(
      db,"chats",chatId(user.uid,activeChat),"messages"
    ),{
      from: user.uid,
      text,
      createdAt: serverTimestamp()
    });

    $("messageText").value = "";
  } catch(e) {
    toast(e.message);
  }
};

$("messageText").onkeydown = e => {
  if (e.key === "Enter") $("sendMessage").click();
};
function jump() {
  const d = $("dino");

  if (d.classList.contains("jump")) return;

  d.classList.add("jump");
  dinoScore++;

  $("dinoScore").textContent = "Score: " + dinoScore;

  setTimeout(() => d.classList.remove("jump"),500);
}

$("jump").onclick = jump;

document.addEventListener("keydown",e => {
  if (e.code === "Space" &&
      $("games").classList.contains("active") &&
      !["INPUT","TEXTAREA","BUTTON"].includes(e.target.tagName)) {
    e.preventDefault();
    jump();
  }
});

function renderRoom(data) {
  const pos = data.positions || [0,0];

  $("ludoBoard").innerHTML = Array.from(
    {length:25},(_,i) => {
      let t = "";

      pos.forEach((p,j) => {
        if (p === i) t += j === 0 ? "🔴" : "🔵";
      });

      return `<div>${t || ([0,4,20,24].includes(i) ? "🏠" : "")}</div>`;
    }
  ).join("");

  $("ludoStatus").textContent = data.winner
    ? `${data.winner} wins!`
    : `Turn: ${data.turn === 0 ? "Red" : "Blue"} | Dice: ${data.lastRoll || "-"}`;
}

function watchRoom() {
  if (roomUnsub) roomUnsub();

  roomUnsub = onSnapshot(
    doc(db,"ludoRooms",roomId),
    s => {
      if (s.exists()) renderRoom(s.data());
    },
    e => toast(e.message)
  );
}

$("createRoom").onclick = async () => {
  try {
    const code = crypto.randomUUID().slice(0,8).toUpperCase();

    await setDoc(doc(db,"ludoRooms",code),{
      host: user.uid,
      players: [user.uid],
      positions: [0,0],
      turn: 0,
      lastRoll: 0,
      winner: "",
      createdAt: serverTimestamp()
    });

    roomId = code;
    $("roomCode").value = code;
    $("roomStatus").textContent = "Room created!";
    watchRoom();
  } catch(e) {
    toast(e.message);
  }
};

$("joinRoom").onclick = async () => {
  try {
    const code = $("roomCode").value.trim().toUpperCase();
    const r = doc(db,"ludoRooms",code);

    await runTransaction(db,async t => {
      const s = await t.get(r);

      if (!s.exists())
        throw Error("Room not found.");

      const d = s.data();

      if (d.players.includes(user.uid)) return;

      if (d.players.length >= 2)
        throw Error("Room is full.");

      t.update(r,{
        players: [...d.players,user.uid]
      });
    });

    roomId = code;
    watchRoom();
    $("roomStatus").textContent = "Room joined!";
  } catch(e) {
    toast(e.message);
  }
};

$("rollDice").onclick = async () => {
  try {
    if (!roomId)
      throw Error("Create or join a room first.");

    const r = doc(db,"ludoRooms",roomId);
    const roll = Math.floor(Math.random()*6)+1;

    await runTransaction(db,async t => {
      const s = await t.get(r);

      if (!s.exists())
        throw Error("Room not found.");

      const d = s.data();
      const player = d.players.indexOf(user.uid);

      if (d.players.length < 2)
        throw Error("Waiting for another player.");

      if (d.winner)
        throw Error("Game finished.");

      if (player !== d.turn)
        throw Error("Wait for your turn.");

      const pos = [...d.positions];

      pos[player] = Math.min(24,pos[player]+roll);

      t.update(r,{
        positions: pos,
        lastRoll: roll,
        turn: roll === 6 ? player : 1-player,
        winner: pos[player] === 24
          ? (player === 0 ? "Red" : "Blue")
          : ""
      });
    });
  } catch(e) {
    toast(e.message);
  }
};

onAuthStateChanged(auth,async u => {
  user = u;

  if (stopFeed) stopFeed();
  if (stopMessages) stopMessages();
  if (roomUnsub) roomUnsub();

  activeChat = null;
  roomId = null;

  if (!u) {
    page("auth");

    ["messages","feedList","reelList","peopleList",
     "friendsList","requests"].forEach(id => {
      if ($(id)) $(id).innerHTML = "";
    });

    $("account").innerHTML =
      '<button id="headerLogin">Log in</button>';

    $("headerLogin").onclick = googleLogin;
    $("loginGoogle").style.display = "inline-block";
    return;
  }

  try {
    await ensureProfile(u);

    $("loginGoogle").style.display = "none";
    $("account").textContent = u.displayName || "Member";

    page("feed");

    await loadProfile();
    listenFeed();
    await loadPeople();
    await loadFriends();
  } catch(e) {
    toast(e.message);
  }
});

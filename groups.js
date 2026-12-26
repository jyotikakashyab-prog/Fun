import { getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, addDoc, updateDoc, deleteDoc, collection, getDocs, query,
  where, orderBy, limitToLast, onSnapshot, serverTimestamp, arrayUnion, arrayRemove }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const auth = getAuth(getApp()), db = getFirestore(getApp());
const $ = id => document.getElementById(id);
const me = () => auth.currentUser.uid;
const make = (tag, cls = "", text = "") =>
  Object.assign(document.createElement(tag), { className: cls, textContent: text });
const button = (text, fn, cls = "secondary-btn") => {
  const b = make("button", cls, text);
  b.type = "button";
  b.onclick = () => Promise.resolve(fn(b)).catch(e => alert(e.message));
  return b;
};

const screen = make("div", "group-screen");
screen.hidden = true;
document.body.append(screen);
let stops = [];
function close() {
  stops.forEach(s => s());
  stops = [];
  screen.hidden = true;
}

async function friends() {
  const snap = await getDocs(query(collection(db, "chats"), where("members", "array-contains", me())));
  const ids = [...new Set(snap.docs.map(d => d.data().members.find(m => m !== me())))];
  const users = await Promise.all(ids.map(async id =>
    ({ id, ...(await getDoc(doc(db, "users", id))).data() })));
  return users.filter(u => u.name);
}
function picks(list) {
  const boxes = list.map(u => {
    const label = make("label", "user-item"), check = make("input");
    check.type = "checkbox";
    check.value = u.id;
    check.style.width = "auto";
    label.append(check, " " + u.name);
    return label;
  });
  return { boxes, chosen: () => boxes.map(b => b.querySelector("input"))
    .filter(c => c.checked).map(c => c.value) };
}

async function home() {
  close();
  screen.hidden = false;
  screen.style.background = "";
  screen.replaceChildren(button("← Back", close), make("h2", "", "👥 Groups"),
    button("＋ New group", create, "primary-btn"));
  const snap = await getDocs(query(collection(db, "groups"), where("members", "array-contains", me())));
  snap.docs.forEach(d => screen.append(
    button(`👥 ${d.data().name} · ${d.data().members.length}`, () => open(d.ref), "user-item")));
}

async function create() {
  const name = make("input"), { boxes, chosen } = picks(await friends());
  name.placeholder = "Group name";
  name.maxLength = 30;
  screen.replaceChildren(button("← Back", home), make("h2", "", "New group"), name, ...boxes,
    button("Create", async () => {
      if (!name.value.trim() || !chosen().length) return alert("Add a name and pick friends.");
      open(await addDoc(collection(db, "groups"), { name: name.value.trim(),
        members: [me(), ...chosen()], createdBy: me(), createdAt: serverTimestamp() }));
    }, "primary-btn"));
}

function open(ref) {
  close();
  screen.hidden = false;
  let group = null, reply = null;
  const title = make("strong"), list = make("div", "g-list"), note = make("small", "g-note");
  const input = make("input"), theme = make("select"), file = make("input"), tools = make("div", "g-tools");
  input.placeholder = "Message the group…";
  input.maxLength = 2000;
  file.type = "file";
  file.accept = "image/*";
  file.hidden = true;
  theme.add(new Option("Theme: default", ""));
  Object.keys(window.chatThemes || {}).forEach(n => theme.add(new Option(n, n)));
  theme.onchange = () => updateDoc(ref, { theme: theme.value }).catch(e => alert(e.message));
  tools.hidden = true;

  const post = async data => {
    await addDoc(collection(ref, "messages"), { uid: me(),
      name: auth.currentUser.displayName || "FUN User", createdAt: serverTimestamp(),
      ...(reply ? { replyTo: reply } : {}), ...data });
    reply = null;
    note.textContent = "";
  };
  const send = async () => {
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    try { await post({ text }); } catch (e) { input.value = text; alert(e.message); }
  };
  input.onkeydown = e => e.key === "Enter" && send();
  file.onchange = async () => {
    if (!file.files[0]) return;
    note.textContent = "Uploading photo…";
    const form = new FormData();
    form.append("image", file.files[0]);
    try {
      const r = await (await fetch("https://api.imgbb.com/1/upload?key=184868ea6dacd1afbc4d5ef441068b71",
        { method: "POST", body: form })).json();
      if (!r.success) throw new Error("Upload failed.");
      await post({ text: "📷 Photo", photo: r.data.display_url });
    } catch (e) { alert(e.message); }
    note.textContent = "";
    file.value = "";
  };

  tools.append(theme,
    button("＋ Add members", async () => {
      if (group.createdBy !== me()) return alert("Only the group creator can add members.");
      const { boxes, chosen } = picks((await friends()).filter(u => !group.members.includes(u.id)));
      tools.replaceChildren(...boxes, button("Add", async () => {
        if (chosen().length) await updateDoc(ref, { members: arrayUnion(...chosen()) });
        open(ref);
      }, "primary-btn"));
    }),
    button("Leave group", async () => {
      if (!confirm("Leave this group?")) return;
      close();
      await updateDoc(ref, { members: arrayRemove(me()) });
      await home();
    }));

  const bar = make("div", "g-bar"), composer = make("div", "g-bar");
  bar.append(button("←", home), title, button("⋮", () => tools.hidden = !tools.hidden));
  composer.append(button("📷", () => file.click()), input, button("Send", send, "primary-btn"));
  screen.replaceChildren(bar, tools, list, note, composer, file);

  stops.push(onSnapshot(ref, d => {
    group = d.data();
    if (!group) return home();
    title.textContent = group.name;
    theme.value = group.theme || "";
    screen.style.background = window.chatThemes?.[group.theme]?.[0] || "";
  }, () => {}));

  stops.push(onSnapshot(query(collection(ref, "messages"), orderBy("createdAt"), limitToLast(100)), s => {
    list.replaceChildren(...s.docs.map(d => {
      const m = d.data(), mine = m.uid === me();
      const item = make("div", "g-msg" + (mine ? " mine" : ""));
      if (!mine) item.append(make("b", "", m.name));
      if (m.replyTo) item.append(make("small", "g-quote", m.replyTo));
      if (m.photo) {
        const img = make("img");
        img.src = m.photo;
        item.append(img);
      } else item.append(make("span", "", m.text));
      const row = make("div");
      row.append(button("↩", () => {
        reply = `${m.name}: ${m.text.slice(0, 60)}`;
        note.textContent = "Replying to " + reply;
        input.focus();
      }, ""));
      if (mine) row.append(button("🗑", () => confirm("Unsend?") && deleteDoc(d.ref), ""));
      item.append(row);
      return item;
    }));
    list.scrollTop = list.scrollHeight;
  }, e => alert(e.message)));
}

$("inboxScreen").querySelector(".section-heading")
  .after(button("👥 Group chats", home, "primary-btn"));

const style = make("style");
style.textContent = `
  .group-screen{position:fixed;inset:0;z-index:160;display:flex;flex-direction:column;gap:8px;padding:10px;overflow-y:auto;background:var(--bg,#1b1030),#1b1030;color:var(--text)}
  .group-screen[hidden],.g-tools[hidden]{display:none}
  .group-screen>*{flex-shrink:0}
  .g-bar{display:flex;align-items:center;gap:8px;background:#0006;color:#fff;border-radius:26px;padding:6px}
  .g-bar strong{flex:1;color:#fff}
  .g-bar input{flex:1;min-width:0;margin:0}
  .g-tools{display:flex;flex-direction:column;gap:6px}
  .group-screen .g-list{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:8px}
  .g-msg{align-self:flex-start;max-width:80%;background:#fffffff0;color:#241b33;border-radius:20px 20px 20px 6px;padding:8px 14px;display:flex;flex-direction:column;overflow-wrap:anywhere}
  .g-msg.mine{align-self:flex-end;background:#7c4dce;color:#fff;border-radius:20px 20px 6px 20px}
  .g-msg img{max-width:220px;border-radius:14px}
  .g-msg button{background:transparent;font-size:12px;opacity:.7}
  .g-quote{border-left:3px solid #ff82bd;padding-left:8px;opacity:.8;color:inherit}
  .g-note{background:#0006;color:#fff;border-radius:10px;padding:0 8px}
`;
document.head.append(style);

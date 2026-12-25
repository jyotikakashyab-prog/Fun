import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

const MAX_VIDEO_SIZE = 100 * 1024 * 1024;
const allowedPurposes = new Set(["reel", "snap", "story"]);

export async function uploadVideo(app, file, uid, purpose) {
  if (!file?.type.startsWith("video/")) {
    throw new Error("Choose a video file.");
  }

  if (file.size > MAX_VIDEO_SIZE) {
    throw new Error("Videos must be smaller than 100 MB.");
  }

  if (!uid || !allowedPurposes.has(purpose)) {
    throw new Error("The video upload destination is invalid.");
  }

  const extension =
    file.type.split(";")[0].split("/")[1].replace(/[^a-z0-9]/gi, "") ||
    "video";
  const uniqueId = crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const objectRef = ref(
    getStorage(app),
    `users/${uid}/${purpose}/${uniqueId}.${extension}`
  );

  await uploadBytes(objectRef, file, {
    contentType: file.type
  });

  return getDownloadURL(objectRef);
}

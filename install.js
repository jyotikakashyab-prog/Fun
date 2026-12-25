let prompter = null;

const button = document.createElement("button");
button.textContent = "⬇ Install FUN app";
button.style.cssText = "position:fixed;left:16px;right:16px;bottom:100px;" +
  "z-index:500;padding:16px;border-radius:16px;font-size:18px;" +
  "font-weight:700;background:#7450c7;color:#fff";

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  prompter = event;
  document.body.append(button);
});

button.onclick = async () => {
  prompter.prompt();
  await prompter.userChoice;
  button.remove();
};

window.addEventListener("appinstalled", () => button.remove());

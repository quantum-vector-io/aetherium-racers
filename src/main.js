import { GameManager } from "./core/GameManager.js";

window.addEventListener("DOMContentLoaded", () => {
  const container = document.getElementById("game-container");
  const uiRoot = document.getElementById("ui-root");
  const manager = new GameManager(container, uiRoot);
  manager.init();
});

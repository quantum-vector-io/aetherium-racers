import { clamp } from "../utils/math.js";

export class UIManager {
  constructor(root, gameManager) {
    this.root = root;
    this.gameManager = gameManager;
    this.hudElement = null;
    this.overlay = null;
    this.toast = null;
    this.boostFill = null;
    this.speedText = null;
    this.chainText = null;
    this.positionText = null;
    this.hangarPanel = null;
    this.inventoryList = null;
    this.shopList = null;
    this.currencyText = null;
    this._buildUI();
  }

  _buildUI() {
    this.hudElement = document.createElement("div");
    this.hudElement.className = "ui-hud";

    const speedCard = this._createCard("Velocity", `<div id="speed-text">000 km/s</div>`);
    const boostCard = this._createCard("Chrono-Boost", `
      <div class="ui-meter">
        <div id="boost-fill" class="ui-meter-fill"></div>
      </div>
      <div id="chain-text">Chain x0</div>
    `);
    const raceCard = this._createCard("Tactical", `
      <div id="position-text">Pos -- / --</div>
      <div id="lap-text">Lap 1 / 1</div>
    `);

    this.hudElement.append(speedCard, boostCard, raceCard);
    this.root.appendChild(this.hudElement);

    this.speedText = document.getElementById("speed-text");
    this.boostFill = document.getElementById("boost-fill");
    this.chainText = document.getElementById("chain-text");
    this.positionText = document.getElementById("position-text");

    this.hangarPanel = this._createCard("Hangar", `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <div id="currency-text">Aetherium 0</div>
        <button id="start-race-btn">Launch Race</button>
      </div>
      <div style="display:flex; gap:16px; flex-wrap:wrap;">
        <div style="flex:1; min-width:200px;">
          <h3 style="margin:0 0 8px 0; font-size:14px; letter-spacing:2px; text-transform:uppercase;">Owned Craft</h3>
          <div class="table" id="inventory-list"></div>
        </div>
        <div style="flex:1; min-width:200px;">
          <h3 style="margin:0 0 8px 0; font-size:14px; letter-spacing:2px; text-transform:uppercase;">Acquisition Bay</h3>
          <div class="table" id="shop-list"></div>
        </div>
      </div>
    `);
    this.hangarPanel.id = "hangar-panel";
    this.root.appendChild(this.hangarPanel);
    this.inventoryList = document.getElementById("inventory-list");
    this.shopList = document.getElementById("shop-list");
    this.currencyText = document.getElementById("currency-text");

    document.getElementById("start-race-btn").addEventListener("click", () => {
      this.gameManager.startRace();
    });

    this.toast = document.createElement("div");
    this.toast.className = "toast";
    this.root.appendChild(this.toast);
  }

  _createCard(title, innerHTML) {
    const card = document.createElement("div");
    card.className = "ui-card";
    card.innerHTML = `<div class="ui-title">${title}</div>${innerHTML}`;
    return card;
  }

  showMainMenu() {
    this._ensureOverlay();
    this.overlay.innerHTML = `
      <h1>Aetherium Racers</h1>
      <p>Chrono-drift through impossible tracks woven into spacetime. Chain drifts to charge the Chrono-Boost and claim victory.</p>
      <div style="display:flex; gap:12px;">
        <button id="main-start">Enter Apex</button>
        <button id="main-hangar">Hangar</button>
      </div>
    `;
    this.overlay.querySelector("#main-start").addEventListener("click", () => {
      this.gameManager.startRace();
    });
    this.overlay.querySelector("#main-hangar").addEventListener("click", () => {
      this.hideOverlay();
    });
    this.overlay.style.display = "flex";
    this.overlay.classList.remove("hidden");
  }

  showRaceCountdown() {
    this._ensureOverlay();
    this.overlay.innerHTML = `
      <h1>3</h1>
      <p>Synchronize drift vectors...</p>
    `;
    const phases = ["3", "2", "1", "GO!"];
    let index = 0;
    const interval = setInterval(() => {
      index += 1;
      if (index >= phases.length) {
        clearInterval(interval);
        this.hideOverlay();
        return;
      }
      this.overlay.querySelector("h1").textContent = phases[index];
    }, 800);
    this.overlay.style.display = "flex";
    this.overlay.classList.remove("hidden");
  }

  hideOverlay() {
    if (this.overlay) {
      this.overlay.classList.add("hidden");
      this.overlay.style.display = "none";
      this.overlay.innerHTML = "";
    }
  }

  updateHUD({ speed, boost, boostReady, driftChain, lap = 1, totalLaps = 1, position = 1 }) {
    if (!this.speedText) return;
    const speedValue = clamp(Math.floor(speed), 0, 999);
    this.speedText.textContent = `${speedValue.toString().padStart(3, "0")} km/s`;
    if (this.boostFill) {
      this.boostFill.style.width = `${clamp(boost * 100, 0, 100)}%`;
      this.boostFill.style.filter = boostReady ? "brightness(1.5)" : "";
    }
    if (this.chainText) {
      this.chainText.textContent = `Chain x${Math.max(1, driftChain)}`;
    }
    if (this.positionText) {
      this.positionText.textContent = `Pos ${position} / ${this.gameManager.aiController?.racers.length + 1 || 1}`;
    }
    const lapText = document.getElementById("lap-text");
    if (lapText) {
      lapText.textContent = `Lap ${lap} / ${totalLaps}`;
    }
  }

  showResults(rewards, position, time) {
    this._ensureOverlay();
    this.overlay.innerHTML = `
      <h1>Finish</h1>
      <p>Position ${position} | Time ${time.toFixed(2)}s</p>
      <div class="ui-card">
        <div>Reputation +${rewards.reputation}</div>
        <div>Aetherium +${rewards.aetherium}</div>
      </div>
      <button id="results-continue">Continue</button>
    `;
    this.overlay.querySelector("#results-continue").addEventListener("click", () => {
      this.hideOverlay();
      this.showMainMenu();
    });
    this.overlay.style.display = "flex";
    this.overlay.classList.remove("hidden");
    this.refreshHangar();
  }

  refreshHangar() {
    if (!this.inventoryList || !this.shopList) return;
    const progression = this.gameManager.progression;
    const inventory = progression.getInventory();
    const shopItems = progression.getShopInventory();

    this.inventoryList.innerHTML = "";
    inventory.forEach((item) => {
      const row = document.createElement("div");
      row.innerHTML = `
        <strong>${item.name}</strong>
        <div style="font-size:12px;opacity:0.7;">${item.description}</div>
        <div style="font-size:12px;">Top Speed ${item.stats?.topSpeed ?? "--"}</div>
      `;
      row.style.padding = "8px";
      row.style.border = "1px solid rgba(255,255,255,0.08)";
      row.style.borderRadius = "8px";
      this.inventoryList.appendChild(row);
    });

    this.shopList.innerHTML = "";
    shopItems.forEach((item) => {
      const row = document.createElement("div");
      const button = document.createElement("button");
      button.textContent = `Acquire (${item.cost} Aetherium)`;
      button.style.marginTop = "8px";
      button.addEventListener("click", () => {
        const result = progression.purchase(item.id);
        if (result.success) {
          this.gameManager.saveManager.save(progression.getSnapshot());
          this.showToast(`${item.name} acquired.`);
          this.refreshHangar();
        } else {
          this.showToast(result.reason ?? "Acquisition failed");
        }
      });
      row.innerHTML = `
        <strong>${item.name}</strong>
        <div style="font-size:12px;opacity:0.7;">${item.description}</div>
      `;
      row.appendChild(button);
      row.style.padding = "8px";
      row.style.border = "1px solid rgba(255,255,255,0.08)";
      row.style.borderRadius = "8px";
      this.shopList.appendChild(row);
    });

    if (this.currencyText) {
      this.currencyText.textContent = `Aetherium ${progression.getCurrency()} | REP ${progression.getReputation()}`;
    }
  }

  showToast(message, duration = 2200) {
    if (!this.toast) return;
    this.toast.textContent = message;
    this.toast.classList.add("show");
    setTimeout(() => this.toast?.classList.remove("show"), duration);
  }

  _ensureOverlay() {
    if (!this.overlay) {
      this.overlay = document.createElement("div");
      this.overlay.className = "overlay-menu";
      this.root.appendChild(this.overlay);
    }
    this.overlay.style.display = "flex";
    this.overlay.classList.remove("hidden");
  }
}



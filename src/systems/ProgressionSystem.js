import { ITEM_MAP, CHASSIS_ITEMS, MODULE_ITEMS } from "../data/items.js";

const POSITION_MULTIPLIERS = {
  1: 1.4,
  2: 1.1,
  3: 0.9,
  4: 0.75,
  5: 0.6
};

export class ProgressionSystem {
  constructor(saveData) {
    this.data = saveData ?? {
      playerName: "Rookie",
      reputation: 0,
      aetherium: 0,
      ownedItems: ["chassis_starter"],
      activeCraft: "chassis_starter"
    };
  }

  calculateRewards(position, timeSeconds) {
    const baseREP = 850;
    const positionMultiplier = POSITION_MULTIPLIERS[position] ?? 0.5;
    const timeBonus = Math.max(0, 150 - timeSeconds * 10);
    const reputation = Math.round(baseREP * positionMultiplier + timeBonus);
    const aetherium = Math.round(400 * positionMultiplier + timeBonus * 0.5);
    return { reputation, aetherium };
  }

  applyRewards({ reputation = 0, aetherium = 0 }) {
    this.data.reputation += reputation;
    this.data.aetherium += aetherium;
  }

  purchase(itemId) {
    const item = ITEM_MAP.get(itemId);
    if (!item) return { success: false, reason: "Unknown item" };
    if (this.data.ownedItems.includes(itemId)) {
      return { success: false, reason: "Already owned" };
    }
    const cost = item.cost ?? 0;
    if (this.data.aetherium < cost) {
      return { success: false, reason: "Insufficient Aetherium" };
    }
    this.data.aetherium -= cost;
    this.data.ownedItems.push(itemId);
    if (CHASSIS_ITEMS.some((ch) => ch.id === itemId)) {
      this.data.activeCraft = itemId;
    }
    return { success: true };
  }

  setActiveCraft(itemId) {
    if (this.data.ownedItems.includes(itemId)) {
      this.data.activeCraft = itemId;
    }
  }

  getInventory() {
    return this.data.ownedItems
      .map((id) => ITEM_MAP.get(id))
      .filter(Boolean);
  }

  getShopInventory() {
    return [...CHASSIS_ITEMS, ...MODULE_ITEMS].filter((item) => !this.data.ownedItems.includes(item.id));
  }

  getActiveCraftStats() {
    const craft = ITEM_MAP.get(this.data.activeCraft) ?? CHASSIS_ITEMS[0];
    const baseStats = { ...craft.stats };
    this.data.ownedItems.forEach((id) => {
      const item = ITEM_MAP.get(id);
      if (item?.bonus) {
        Object.entries(item.bonus).forEach(([key, value]) => {
          if (typeof baseStats[key] !== "number") return;
          if (value > 0 && value < 1) {
            baseStats[key] = Math.round(baseStats[key] * (1 + value));
          } else {
            baseStats[key] = Math.round(baseStats[key] + value);
          }
        });
      }
    });
    return baseStats;
  }

  getCurrency() {
    return this.data.aetherium;
  }

  getReputation() {
    return this.data.reputation;
  }

  getSnapshot() {
    return JSON.parse(JSON.stringify(this.data));
  }
}

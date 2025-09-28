const STORAGE_KEY = "aetherium_save_v1";

const DEFAULT_DATA = {
  playerName: "Rookie",
  reputation: 0,
  aetherium: 0,
  ownedItems: ["chassis_starter"],
  activeCraft: "chassis_starter"
};

export class SaveManager {
  constructor(storage) {
    const hasWindow = typeof window !== "undefined";
    this.storage = storage ?? (hasWindow ? window.localStorage : null);
    this.cache = null;
  }

  load() {
    if (!this.storage) {
      this.cache = { ...DEFAULT_DATA };
      return this.cache;
    }
    try {
      const data = this.storage.getItem(STORAGE_KEY);
      if (!data) {
        this.storage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_DATA));
        this.cache = { ...DEFAULT_DATA };
        return this.cache;
      }
      this.cache = { ...DEFAULT_DATA, ...JSON.parse(data) };
      return this.cache;
    } catch (error) {
      console.warn("SaveManager.load failed", error);
      this.cache = { ...DEFAULT_DATA };
      return this.cache;
    }
  }

  save(data) {
    if (!data) return;
    this.cache = data;
    if (!this.storage) return;
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.warn("SaveManager.save failed", error);
    }
  }

  addOwnedItem(itemId) {
    if (!this.cache) this.load();
    if (!this.cache.ownedItems.includes(itemId)) {
      this.cache.ownedItems.push(itemId);
      this.save(this.cache);
    }
  }
}

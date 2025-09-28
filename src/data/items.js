export const CHASSIS_ITEMS = [
  {
    id: "chassis_starter",
    name: "Flux Runner",
    description: "Balanced starter chassis tuned for stability.",
    cost: 0,
    stats: { topSpeed: 240, acceleration: 120, handling: 90, shield: 60 }
  },
  {
    id: "chassis_viper_mk1",
    name: "Viper Mk. I",
    description: "Aggressive thrust vectoring for elite pilots.",
    cost: 8000,
    stats: { topSpeed: 310, acceleration: 150, handling: 105, shield: 55 }
  },
  {
    id: "chassis_seraphine",
    name: "Seraphine",
    description: "Experimental frame with unmatched chrono-response.",
    cost: 14000,
    stats: { topSpeed: 340, acceleration: 170, handling: 130, shield: 45 }
  }
];

export const MODULE_ITEMS = [
  {
    id: "module_engine_t1",
    name: "Plasma Injectors",
    description: "+5% top speed",
    cost: 3500,
    bonus: { topSpeed: 0.05 }
  },
  {
    id: "module_handling_t1",
    name: "Flux Stabilizers",
    description: "+8 handling",
    cost: 3200,
    bonus: { handling: 8 }
  }
];

export const ITEM_MAP = new Map();
[...CHASSIS_ITEMS, ...MODULE_ITEMS].forEach((item) => ITEM_MAP.set(item.id, item));

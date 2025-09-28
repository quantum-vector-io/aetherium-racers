import * as THREE from "three";
import { RNG } from "../utils/random.js";

const AI_PROFILES = [
  { name: "Kael", aggression: 0.6, mastery: 0.7, color: 0xffaa00 },
  { name: "Nyx", aggression: 0.8, mastery: 0.85, color: 0xff4dd2 },
  { name: "Varr", aggression: 0.4, mastery: 0.65, color: 0x66ff99 },
  { name: "Seraph", aggression: 0.95, mastery: 0.95, color: 0xffffff },
  { name: "Rho", aggression: 0.5, mastery: 0.55, color: 0x7af4ff }
];

function createAICraft(color) {
  const group = new THREE.Group();
  const bodyGeometry = new THREE.CapsuleGeometry(0.45, 1.6, 8, 16);
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.85,
    roughness: 0.25,
    emissive: color,
    emissiveIntensity: 0.55
  });
  const mesh = new THREE.Mesh(bodyGeometry, bodyMaterial);
  mesh.rotation.x = Math.PI / 2;
  group.add(mesh);
  return group;
}

export class AIController {
  constructor(sceneManager, spline, count = 4, trackLength = 1200) {
    this.sceneManager = sceneManager;
    this.spline = spline;
    this.trackLength = Math.max(trackLength, 1);
    this.racers = [];
    this.reset(spline, count, trackLength);
  }

  reset(spline, count, trackLength = 1200) {
    this.spline = spline;
    this.trackLength = Math.max(trackLength, 1);
    this.racers.forEach((racer) => {
      this.sceneManager.scene.remove(racer.mesh);
    });
    this.racers = [];
    const rng = new RNG(Date.now());
    for (let i = 0; i < count; i += 1) {
      const profile = AI_PROFILES[i % AI_PROFILES.length];
      const mesh = createAICraft(profile.color);
      this.sceneManager.scene.add(mesh);
      this.racers.push({
        mesh,
        profile,
        progress: 0,
        laneOffset: rng.range(-2.8, 2.8),
        speed: rng.range(160, 220) * (0.8 + profile.mastery * 0.4),
        boostTimer: rng.range(3, 6),
        boostCooldown: rng.range(4, 7)
      });
    }
  }

  getMeshes() {
    return this.racers.map((racer) => racer.mesh);
  }

  update(delta) {
    if (!this.spline) return;
    this.racers.forEach((racer) => {
      racer.boostTimer -= delta;
      let boostActive = false;
      if (racer.boostTimer <= 0) {
        boostActive = true;
        racer.boostTimer = racer.boostCooldown;
      }
      const speed = racer.speed * (boostActive ? 1.35 : 1);
      const progression = (speed * delta) / this.trackLength;
      racer.progress = Math.min(racer.progress + progression, 1.15);

      const looped = racer.progress % 1;
      const position = this.spline.getPointAt(looped);
      const tangent = this.spline.getTangentAt(looped).normalize();
      const normal = new THREE.Vector3(0, 1, 0);
      const binormal = new THREE.Vector3().crossVectors(tangent, normal).normalize();
      const offsetPosition = position.clone()
        .add(binormal.multiplyScalar(racer.laneOffset))
        .add(normal.clone().multiplyScalar(1.1));
      racer.mesh.position.copy(offsetPosition);
      racer.mesh.lookAt(position.clone().add(tangent));
    });
  }

  getPlayerPositionEstimate(playerProgress) {
    const racersAhead = this.racers.filter((racer) => racer.progress >= playerProgress).length;
    return racersAhead + 1;
  }
}

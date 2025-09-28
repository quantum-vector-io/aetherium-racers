import * as THREE from "three";
import { CatmullRomCurve3 } from "three";
import { RNG } from "../utils/random.js";

const THEMES = {
  nebula: {
    trackColor: 0x3a74ff,
    emissive: 0x90d0ff,
    decoratorColor: 0xffcc66,
    accent: 0x7ff5ff
  },
  rustbelt: {
    trackColor: 0x9a5336,
    emissive: 0xffb17a,
    decoratorColor: 0xff7070,
    accent: 0xffe066
  },
  crystalline: {
    trackColor: 0x8e7aff,
    emissive: 0xd0b6ff,
    decoratorColor: 0x52ecce,
    accent: 0xfca5ff
  }
};

export class TrackGenerator {
  constructor(scene, seed = Date.now()) {
    this.scene = scene;
    this.seed = seed;
    this.currentTrack = null;
    this.spline = null;
    this.trackWidth = 6.5;
    this.trackLength = 1000;
  }

  generateTrack(theme = "nebula", complexity = 0.5, seed = Date.now()) {
    const profile = THEMES[theme] ?? THEMES.nebula;
    const rng = new RNG(seed);
    const pointCount = Math.floor(18 + complexity * 20);
    const radius = 70 + complexity * 50;

    const points = [];
    for (let i = 0; i < pointCount; i += 1) {
      const angle = (i / pointCount) * Math.PI * 2;
      const height = Math.sin(angle * rng.range(1.4, 2.6)) * rng.range(8, 26);
      const offsetRadius = radius + rng.range(-24, 36);
      points.push(
        new THREE.Vector3(
          Math.cos(angle) * offsetRadius,
          height,
          Math.sin(angle) * offsetRadius
        )
      );
    }

    this.spline = new CatmullRomCurve3(points, true, "catmullrom", 0.35 + complexity * 0.35);
    this.trackLength = this.spline.getLength();

    const tubularSegments = pointCount * 16;
    const tubeGeometry = new THREE.TubeGeometry(this.spline, tubularSegments, this.trackWidth * 0.28, 24, true);
    const tubeMaterial = new THREE.MeshStandardMaterial({
      color: profile.trackColor,
      emissive: profile.emissive,
      emissiveIntensity: 2.2,
      metalness: 0.75,
      roughness: 0.22
    });
    const mesh = new THREE.Mesh(tubeGeometry, tubeMaterial);
    mesh.receiveShadow = true;
    mesh.castShadow = false;

    const decorators = this._createDecorators(profile, rng);
    const accentLights = this._createFloatingLanterns(profile, rng);

    this.currentTrack = {
      mesh,
      decorators: [...decorators, ...accentLights],
      spline: this.spline,
      theme,
      startPosition: this.spline.getPointAt(0),
      forward: this.spline.getTangentAt(0).normalize(),
      trackWidth: this.trackWidth,
      length: this.trackLength
    };

    return this.currentTrack;
  }

  _createDecorators(profile, rng) {
    const decorators = [];
    const ringGeometry = new THREE.TorusGeometry(this.trackWidth * 1.1, 0.35, 12, 48);
    const ringMaterial = new THREE.MeshStandardMaterial({
      color: profile.decoratorColor,
      emissive: profile.decoratorColor,
      emissiveIntensity: 1.4,
      metalness: 0.5,
      roughness: 0.18
    });

    for (let i = 0; i < 10; i += 1) {
      const progress = rng.range(0, 1);
      const position = this.spline.getPointAt(progress);
      const tangent = this.spline.getTangentAt(progress).normalize();
      const normal = new THREE.Vector3(0, 1, 0);
      const binormal = new THREE.Vector3().crossVectors(tangent, normal).normalize();
      const mesh = new THREE.Mesh(ringGeometry, ringMaterial);
      mesh.position.copy(position.clone().add(normal.multiplyScalar(rng.range(3, 9))));
      mesh.lookAt(position.clone().add(tangent));
      mesh.rotateOnAxis(tangent, Math.PI / 2);
      mesh.castShadow = false;
      decorators.push(mesh);
    }

    const shardGeometry = new THREE.ConeGeometry(1.6, 4.8, 8);
    const shardMaterial = new THREE.MeshStandardMaterial({
      color: profile.accent,
      emissive: profile.accent,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.85,
      roughness: 0.1
    });
    for (let i = 0; i < 24; i += 1) {
      const progress = rng.range(0, 1);
      const position = this.spline.getPointAt(progress);
      const tangent = this.spline.getTangentAt(progress).normalize();
      const normal = new THREE.Vector3(0, 1, 0);
      const binormal = new THREE.Vector3().crossVectors(tangent, normal).normalize();
      const mesh = new THREE.Mesh(shardGeometry, shardMaterial);
      mesh.position.copy(position.add(binormal.multiplyScalar(rng.range(10, 18))).add(normal.multiplyScalar(rng.range(-2, 6))));
      mesh.rotation.set(rng.range(-0.4, 0.4), rng.range(0, Math.PI * 2), rng.range(-0.4, 0.4));
      mesh.castShadow = false;
      decorators.push(mesh);
    }

    return decorators;
  }

  _createFloatingLanterns(profile, rng) {
    const lanterns = [];
    const lightGeometry = new THREE.SphereGeometry(0.6, 12, 12);
    const lightMaterial = new THREE.MeshBasicMaterial({
      color: profile.accent,
      transparent: true,
      opacity: 0.9
    });

    for (let i = 0; i < 16; i += 1) {
      const progress = rng.range(0, 1);
      const position = this.spline.getPointAt(progress);
      const tangent = this.spline.getTangentAt(progress).normalize();
      const normal = new THREE.Vector3(0, 1, 0);
      const binormal = new THREE.Vector3().crossVectors(tangent, normal).normalize();
      const mesh = new THREE.Mesh(lightGeometry, lightMaterial);
      mesh.position.copy(position.clone().add(normal.multiplyScalar(rng.range(6, 16))).add(binormal.multiplyScalar(rng.range(-8, 8))));
      const pointLight = new THREE.PointLight(profile.accent, 0.6, 32, 2.4);
      pointLight.position.copy(mesh.position);
      lanterns.push(mesh, pointLight);
    }

    return lanterns;
  }

  update(delta) {
    if (!this.currentTrack) return;
    this.currentTrack.decorators.forEach((mesh, index) => {
      if (mesh instanceof THREE.Light) {
        mesh.intensity = 0.5 + Math.sin(performance.now() * 0.002 + index) * 0.25;
        return;
      }
      mesh.rotation.y += delta * 0.18 * (index % 2 === 0 ? 1 : -1);
    });
  }

  idleRotate(delta) {
    if (this.currentTrack?.mesh) {
      this.currentTrack.mesh.rotation.y += delta * 0.03;
    }
  }

  getTrackData() {
    return {
      spline: this.spline,
      trackWidth: this.trackWidth,
      length: this.trackLength
    };
  }
}

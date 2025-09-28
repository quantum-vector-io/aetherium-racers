import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

const CAMERA_LAG = 0.12;
const CAMERA_UP_OFFSET = new THREE.Vector3(0, 3.8, 0);

export class SceneManager {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 2600);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.composer = null;
    this.bloomPass = null;
    this.trackGroup = new THREE.Group();
    this.scene.add(this.trackGroup);
    this.nebulaMesh = null;

    this.cameraPosition = new THREE.Vector3(0, 8, 20);
    this.cameraTarget = new THREE.Vector3();
    this.desiredCameraPosition = new THREE.Vector3();
    this.desiredCameraTarget = new THREE.Vector3();
    this.cameraLag = CAMERA_LAG;
    this.tempVector = new THREE.Vector3();

    this._setup();
  }

  _setup() {
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 2.1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.container.appendChild(this.renderer.domElement);

    this.camera.position.copy(this.cameraPosition);
    this.camera.lookAt(this.cameraTarget);

    const ambient = new THREE.AmbientLight(0x6f85ff, 0.65);
    const hemiLight = new THREE.HemisphereLight(0xa4c7ff, 0x060912, 0.9);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(14, 22, 14);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 120;

    const fillLight = new THREE.DirectionalLight(0x66b7ff, 0.7);
    fillLight.position.set(-18, 12, -10);

    this.scene.add(ambient);
    this.scene.add(hemiLight);
    this.scene.add(keyLight);
    this.scene.add(fillLight);

    const fogColor = new THREE.Color(0x040814);
    this.scene.fog = new THREE.Fog(fogColor, 260, 680);
    this.scene.background = new THREE.Color(0x03050f);

    this._createBackgroundNebula();
    this._createComposer();
  }

  initialize() {
    // Placeholder for asynchronous asset bootstrapping.
  }

  _createBackgroundNebula() {
    const geometry = new THREE.SphereGeometry(780, 48, 32);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        colorA: { value: new THREE.Color(0x174bff) },
        colorB: { value: new THREE.Color(0x8f3eff) },
        sparkle: { value: new THREE.Color(0xffc778) },
        time: { value: 0 }
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldPosition;
        uniform vec3 colorA;
        uniform vec3 colorB;
        uniform vec3 sparkle;
        uniform float time;
        void main() {
          vec3 dir = normalize(vWorldPosition);
          float wave = sin(dot(dir, vec3(0.5, 0.2, 0.7)) * 8.0 + time * 0.4);
          float gradient = clamp((dir.y + 1.0) * 0.5, 0.0, 1.0);
          vec3 base = mix(colorA, colorB, gradient);
          float spark = pow(max(0.0, sin(dot(dir, vec3(0.9, 0.4, 0.1)) * 16.0 + time)), 3.0);
          vec3 color = base + sparkle * spark * 0.4;
          gl_FragColor = vec4(color, 0.78);
        }
      `,
      side: THREE.BackSide,
      transparent: true
    });
    this.nebulaMesh = new THREE.Mesh(geometry, material);
    this.scene.add(this.nebulaMesh);
  }

  _createComposer() {
    this.composer = new EffectComposer(this.renderer);
    const renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.18, 0.18, 0.92);
    this.composer.addPass(renderPass);
    this.composer.addPass(this.bloomPass);
  }

  setTrack(track) {
    this.trackGroup.clear();
    if (!track) return;
    this.trackGroup.add(track.mesh);
    track.decorators.forEach(mesh => this.trackGroup.add(mesh));
    if (track.startPosition && track.forward) {
      this.snapCameraTo(track.startPosition.clone().add(new THREE.Vector3(0, 1.4, 0)), track.forward);
    }
  }

  snapCameraTo(position, forward = new THREE.Vector3(0, 0, -1)) {
    const behind = this.tempVector.copy(forward).normalize().multiplyScalar(-10);
    this.cameraPosition.copy(position).add(behind).add(CAMERA_UP_OFFSET);
    this.cameraTarget.copy(position.clone().add(forward.clone().normalize().multiplyScalar(6)));
    this.desiredCameraPosition.copy(this.cameraPosition);
    this.desiredCameraTarget.copy(this.cameraTarget);
    this.camera.position.copy(this.cameraPosition);
    this.camera.lookAt(this.cameraTarget);
  }

  updateChaseCamera(targetPosition, forward, delta) {
    if (!targetPosition || !forward) {
      return;
    }
    const behind = this.tempVector.copy(forward).normalize().multiplyScalar(-9);
    this.desiredCameraPosition.copy(targetPosition).add(behind).add(CAMERA_UP_OFFSET);
    this.desiredCameraTarget.copy(targetPosition).add(forward.clone().normalize().multiplyScalar(8));

    const lerpFactor = 1 - Math.pow(1 - this.cameraLag, Math.max(delta * 60, 0));
    this.cameraPosition.lerp(this.desiredCameraPosition, lerpFactor);
    this.cameraTarget.lerp(this.desiredCameraTarget, lerpFactor);

    this.camera.position.copy(this.cameraPosition);
    this.camera.lookAt(this.cameraTarget);
  }

  handleResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer?.setSize(width, height);
  }

  render(delta) {
    if (this.nebulaMesh) {
      this.nebulaMesh.material.uniforms.time.value += delta * 0.65;
    }
    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
}

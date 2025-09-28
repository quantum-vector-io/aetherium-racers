import * as THREE from "three";
import { SceneManager } from "./SceneManager.js";
import { InputManager } from "./InputManager.js";
import { PlayerController } from "../actors/PlayerController.js";
import { AIController } from "../actors/AIController.js";
import { TrackGenerator } from "../systems/TrackGenerator.js";
import { UIManager } from "../systems/UIManager.js";
import { SaveManager } from "../systems/SaveManager.js";
import { ProgressionSystem } from "../systems/ProgressionSystem.js";
import { AudioManager } from "../audio/AudioManager.js";
import { seededRandom } from "../utils/random.js";

const DEFAULT_RACE_OPTIONS = {
  theme: "nebula",
  complexity: 0.55,
  aiCount: 4
};

export class GameManager {
  constructor(container, uiRoot) {
    this.container = container;
    this.uiRoot = uiRoot;
    this.sceneManager = null;
    this.inputManager = null;
    this.playerController = null;
    this.aiController = null;
    this.trackGenerator = null;
    this.uiManager = null;
    this.saveManager = null;
    this.progression = null;
    this.audioManager = null;
    this.clock = new THREE.Clock();
    this.state = "boot";
    this.raceContext = null;
    this.currentTrack = null;
    this._animate = this._animate.bind(this);
    this._seed = Date.now();
  }

  init() {
    this.sceneManager = new SceneManager(this.container);
    this.inputManager = new InputManager(window, navigator);
    this.trackGenerator = new TrackGenerator(this.sceneManager.scene, this._seed);
    this.saveManager = new SaveManager();
    this.progression = new ProgressionSystem(this.saveManager.load());
    this.audioManager = new AudioManager();
    this.uiManager = new UIManager(this.uiRoot, this);

    this.sceneManager.initialize();
    this.audioManager.initialize();
    this.uiManager.refreshHangar();
    this._bindEvents();

    this.state = "menu";
    this.uiManager.showMainMenu();

    requestAnimationFrame(this._animate);
  }

  _bindEvents() {
    window.addEventListener("resize", () => {
      this.sceneManager.handleResize();
    });
  }

  startRace(options = {}) {
    const config = { ...DEFAULT_RACE_OPTIONS, ...options };
    this.state = "loading";
    this.uiManager.showRaceCountdown();

    const seed = Math.floor(seededRandom(this._seed) * 1_000_000);
    const track = this.trackGenerator.generateTrack(config.theme, config.complexity, seed);
    this.currentTrack = track;
    this.sceneManager.setTrack(track);

    if (!this.playerController) {
      this.playerController = new PlayerController(this.sceneManager, this.inputManager, this.progression);
      this.sceneManager.scene.add(this.playerController.mesh);
    } else {
      this.playerController.reset();
    }
    if (track.startPosition) {
      const spawn = track.startPosition.clone().add(new THREE.Vector3(0, 1.4, 0));
      this.playerController.mesh.position.copy(spawn);
      this.sceneManager.snapCameraTo(spawn, track.forward ?? new THREE.Vector3(0, 0, -1));
    }

    if (!this.aiController) {
      this.aiController = new AIController(this.sceneManager, track.spline, config.aiCount, track.length);
    } else {
      this.aiController.reset(track.spline, config.aiCount, track.length);
    }

    this.raceContext = {
      startedAt: performance.now(),
      duration: 0,
      laps: 1,
      completed: false
    };

    this.audioManager.stopRaceMusic();

    setTimeout(() => {
      this.state = "race";
      this.clock.start();
      this.audioManager.playRaceMusic();
      this.uiManager.hideOverlay();
      this.uiManager.showToast("Race Start! Maintain the flow.");
    }, 3200);
  }

  endRace(playerPosition) {
    if (!this.raceContext || this.raceContext.completed) {
      return;
    }
    this.raceContext.completed = true;
    const raceTime = (performance.now() - this.raceContext.startedAt) / 1000;
    const rewards = this.progression.calculateRewards(playerPosition, raceTime);
    this.progression.applyRewards(rewards);
    this.saveManager.save(this.progression.getSnapshot());
    this.audioManager.stopRaceMusic();
    this.audioManager.playRaceComplete();
    this.uiManager.showResults(rewards, playerPosition, raceTime);
    this.state = "menu";
  }

  _animate() {
    requestAnimationFrame(this._animate);

    const delta = this.clock.getDelta();

    this.inputManager.update();
    if (this.state === "race" && this.currentTrack) {
      this.playerController.update(delta, {
        spline: this.currentTrack.spline,
        trackWidth: this.currentTrack.trackWidth,
        length: this.currentTrack.length
      });
      this.aiController.update(delta);
      this.trackGenerator.update(delta);

      const cameraTarget = this.playerController.getCameraTarget();
      this.sceneManager.updateChaseCamera(cameraTarget.position, cameraTarget.forward, delta);

      const hudData = this.playerController.getHUDData();
      this.uiManager.updateHUD({
        ...hudData,
        lap: 1,
        totalLaps: 1,
        position: this.aiController.getPlayerPositionEstimate(hudData.distanceAlongSpline)
      });

      if (hudData.distanceAlongSpline >= 1 && !this.raceContext.completed) {
        const position = this.aiController.getPlayerPositionEstimate(1);
        this.endRace(position);
      }
    } else {
      this.trackGenerator.idleRotate(delta);
    }

    this.sceneManager.render(delta);
  }
}

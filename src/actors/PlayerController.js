import * as THREE from "three";
import { PhysicsBody } from "../physics/PhysicsBody.js";
import { clamp, calculateDriftGain } from "../utils/math.js";

const BOOST_DURATION = 2.5;
const BOOST_MULTIPLIER = 1.9;
const DRAG_DECAY = 0.34;
const LATERAL_RESPONSIVENESS = 6.2;
const STEER_RESPONSIVENESS = 0.008;
const CAMERA_POSITION_SMOOTH = 9;
const CAMERA_FORWARD_SMOOTH = 6;
const MESH_POSITION_SMOOTH = 14;
const MESH_ROTATION_SMOOTH = 12;

function createPlayerCraft() {
  const group = new THREE.Group();

  const hullGeometry = new THREE.ConeGeometry(0.85, 2.8, 12);
  const hullMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xa4d9ff,
    metalness: 0.95,
    roughness: 0.08,
    clearcoat: 0.6,
    clearcoatRoughness: 0.2,
    emissive: 0x0c4bff,
    emissiveIntensity: 1.8
  });
  const hull = new THREE.Mesh(hullGeometry, hullMaterial);
  hull.rotation.x = Math.PI / 2;
  hull.castShadow = true;
  group.add(hull);

  const canopyGeometry = new THREE.SphereGeometry(0.48, 20, 20);
  const canopyMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.05,
    transmission: 0.75,
    transparent: true,
    opacity: 0.92,
    emissive: 0x92f0ff,
    emissiveIntensity: 0.6
  });
  const canopy = new THREE.Mesh(canopyGeometry, canopyMaterial);
  canopy.position.set(0, 0.3, 0.32);
  canopy.castShadow = true;
  group.add(canopy);

  const wingGeometry = new THREE.BoxGeometry(1.6, 0.12, 0.75);
  const wingMaterial = new THREE.MeshStandardMaterial({
    color: 0x23c4ff,
    emissive: 0x1280ff,
    emissiveIntensity: 1.6,
    metalness: 0.8,
    roughness: 0.2
  });
  const wing = new THREE.Mesh(wingGeometry, wingMaterial);
  wing.position.set(0, -0.22, 0.2);
  wing.castShadow = true;
  group.add(wing);

  const trailGeometry = new THREE.CylinderGeometry(0.18, 0.32, 1.6, 16, 1, true);
  const trailMaterial = new THREE.MeshBasicMaterial({
    color: 0x6dfbff,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide
  });
  const trail = new THREE.Mesh(trailGeometry, trailMaterial);
  trail.rotation.x = Math.PI / 2;
  trail.position.set(0, -0.05, -1.4);
  group.add(trail);

  const glowGeometry = new THREE.RingGeometry(0.25, 0.52, 28, 1);
  const glowMaterial = new THREE.MeshBasicMaterial({
    color: 0x8cfbff,
    transparent: true,
    opacity: 0.6,
    side: THREE.DoubleSide
  });
  const glow = new THREE.Mesh(glowGeometry, glowMaterial);
  glow.rotation.x = Math.PI / 2;
  glow.position.set(0, -0.12, -1.1);
  group.add(glow);

  group.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
    }
  });

  return group;
}

const smoothFactor = (lambda, delta) => 1 - Math.exp(-lambda * delta);

export class PlayerController {
  constructor(sceneManager, inputManager, progression) {
    this.sceneManager = sceneManager;
    this.inputManager = inputManager;
    this.progression = progression;
    this.body = new PhysicsBody({
      mass: 1.35,
      drag: 0.05,
      maxSpeed: 360
    });
    this.mesh = createPlayerCraft();
    this.mesh.position.copy(this.body.position);

    this.speed = 0;
    this.boostMeter = 0;
    this.boostActive = false;
    this.boostTimer = 0;
    this.driftTime = 0;
    this.driftAngleAccum = 0;
    this.driftChain = 0;
    this.isDrifting = false;
    this.distanceAlongSpline = 0;
    this.lateralOffset = 0;
    this.targetLateralOffset = 0;
    this.hoverPhase = 0;

    this.currentTangent = new THREE.Vector3(0, 0, -1);
    this.cameraAnchor = new THREE.Vector3();
    this.cameraForward = new THREE.Vector3(0, 0, -1);
    this.cameraTarget = { position: this.cameraAnchor, forward: this.cameraForward };

    this.anchorInitialized = false;
    this.forwardInitialized = false;

    this.tempMatrix = new THREE.Matrix4();
    this.tempQuat = new THREE.Quaternion();
    this.targetQuat = new THREE.Quaternion();
    this.upVector = new THREE.Vector3(0, 1, 0);
    this.binormal = new THREE.Vector3();
    this.tempVec = new THREE.Vector3();
    this.tempVec2 = new THREE.Vector3();
  }

  reset() {
    this.body.reset();
    this.mesh.position.set(0, 0, 0);
    this.mesh.rotation.set(0, 0, 0);
    this.mesh.quaternion.identity();
    this.speed = 0;
    this.boostMeter = 0;
    this.boostActive = false;
    this.boostTimer = 0;
    this.driftTime = 0;
    this.driftAngleAccum = 0;
    this.driftChain = 0;
    this.isDrifting = false;
    this.distanceAlongSpline = 0;
    this.lateralOffset = 0;
    this.targetLateralOffset = 0;
    this.hoverPhase = 0;
    this.anchorInitialized = false;
    this.forwardInitialized = false;
  }

  update(delta, trackData) {
    if (!trackData || !trackData.spline) return;

    this.hoverPhase += delta * 2.3;

    const stats = this.progression.getActiveCraftStats();
    const accelRate = stats.acceleration * 0.6;
    const brakeRate = stats.acceleration * 0.85;
    const topSpeed = stats.topSpeed;

    const accelerateInput = this.inputManager.getAxis("accelerate");
    const brakeInput = this.inputManager.getAxis("brake");
    const steerInput = this.inputManager.getAxis("steer");
    const driftRequested = this.inputManager.getButton("drift");
    const boostRequested = this.inputManager.getButton("boost");

    const netAcceleration = accelRate * accelerateInput - brakeRate * brakeInput;
    this.speed = clamp(this.speed + netAcceleration * delta, 0, topSpeed * 1.05);

    if (accelerateInput < 0.1 && brakeInput < 0.1) {
      this.speed = Math.max(0, this.speed - accelRate * DRAG_DECAY * delta);
    }

    const driftEligible = Math.abs(steerInput) > 0.25 && this.speed > topSpeed * 0.25;
    const maxOffset = trackData.trackWidth * 0.48;

    if (driftRequested && driftEligible) {
      this.isDrifting = true;
      this.driftTime += delta;
      const driftAngle = steerInput * 32;
      this.driftAngleAccum += Math.abs(driftAngle);
      this.targetLateralOffset = clamp(
        this.targetLateralOffset + steerInput * delta * LATERAL_RESPONSIVENESS,
        -maxOffset,
        maxOffset
      );
      const gain = calculateDriftGain(this.driftTime, driftAngle, 1 + this.driftChain * 0.25) * 0.0045;
      this.boostMeter = clamp(this.boostMeter + gain, 0, 1);
    } else {
      if (this.isDrifting && this.driftTime > 0.2) {
        this.driftChain += 1;
      }
      this.isDrifting = false;
      this.driftTime = 0;
      this.driftAngleAccum = 0;
      const recenter = smoothFactor(4.5, delta);
      this.targetLateralOffset = THREE.MathUtils.lerp(this.targetLateralOffset, 0, recenter);
      this.driftChain = Math.max(0, this.driftChain - delta * 0.5);
    }

    const steerAdjustment = steerInput * delta * stats.handling * STEER_RESPONSIVENESS;
    this.targetLateralOffset = clamp(
      this.targetLateralOffset + steerAdjustment,
      -trackData.trackWidth * 0.42,
      trackData.trackWidth * 0.42
    );

    const lateralBlend = smoothFactor(8, delta);
    this.lateralOffset = THREE.MathUtils.lerp(this.lateralOffset, this.targetLateralOffset, lateralBlend);

    if (this.boostMeter >= 1 && boostRequested && !this.boostActive) {
      this.boostActive = true;
      this.boostTimer = BOOST_DURATION;
      this.boostMeter = 0;
      this.driftChain = 0;
    }

    if (this.boostActive) {
      this.boostTimer -= delta;
      if (this.boostTimer <= 0) {
        this.boostActive = false;
        this.boostTimer = 0;
      }
    }

    const effectiveSpeed = this.speed * (this.boostActive ? BOOST_MULTIPLIER : 1);
    const progression = (effectiveSpeed * delta) / Math.max(trackData.length, 1);
    this.distanceAlongSpline = (this.distanceAlongSpline + progression) % 1;

    const basePosition = trackData.spline.getPointAt(this.distanceAlongSpline);
    const tangent = trackData.spline.getTangentAt(this.distanceAlongSpline).normalize();
    this.currentTangent.copy(tangent);
    this.binormal.crossVectors(tangent, this.upVector).normalize();

    const hoverHeight = 1.45 + Math.sin(this.hoverPhase) * 0.12;
    const offsetPosition = this.tempVec.copy(basePosition)
      .addScaledVector(this.binormal, this.lateralOffset)
      .addScaledVector(this.upVector, hoverHeight);

    const lookAhead = this.tempVec2.copy(basePosition).addScaledVector(tangent, 10);

    if (!this.anchorInitialized) {
      this.mesh.position.copy(offsetPosition);
      this.cameraAnchor.copy(offsetPosition);
      this.anchorInitialized = true;
    } else {
      const meshPosBlend = smoothFactor(MESH_POSITION_SMOOTH, delta);
      this.mesh.position.lerp(offsetPosition, meshPosBlend);
      const anchorBlend = smoothFactor(CAMERA_POSITION_SMOOTH, delta);
      this.cameraAnchor.lerp(offsetPosition, anchorBlend);
    }

    this.tempMatrix.lookAt(offsetPosition, lookAhead, this.upVector);
    this.targetQuat.setFromRotationMatrix(this.tempMatrix);
    const bankAngle = THREE.MathUtils.degToRad(-steerInput * (this.isDrifting ? 38 : 24));
    this.tempQuat.setFromAxisAngle(tangent, bankAngle);
    this.targetQuat.multiply(this.tempQuat);
    const rotationBlend = smoothFactor(MESH_ROTATION_SMOOTH, delta);
    this.mesh.quaternion.slerp(this.targetQuat, rotationBlend);

    if (!this.forwardInitialized) {
      this.cameraForward.copy(tangent);
      this.forwardInitialized = true;
    } else {
      const forwardBlend = smoothFactor(CAMERA_FORWARD_SMOOTH, delta);
      this.cameraForward.lerp(tangent, forwardBlend).normalize();
    }
  }

  getCameraTarget() {
    return this.cameraTarget;
  }

  getHUDData() {
    return {
      speed: this.speed,
      boost: this.boostActive ? 1 : this.boostMeter,
      boostReady: this.boostMeter >= 1 || this.boostActive,
      driftChain: Math.floor(this.driftChain),
      distanceAlongSpline: this.distanceAlongSpline,
      boostActive: this.boostActive,
      boostTimer: this.boostTimer
    };
  }
}

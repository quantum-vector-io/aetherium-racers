import * as THREE from "three";

export class PhysicsBody {
  constructor({ mass = 1, drag = 0.06, maxSpeed = 320 } = {}) {
    this.mass = mass;
    this.drag = drag;
    this.maxSpeed = maxSpeed;
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.acceleration = new THREE.Vector3();
    this.forward = new THREE.Vector3(0, 0, -1);
    this.up = new THREE.Vector3(0, 1, 0);
    this.right = new THREE.Vector3(1, 0, 0);
    this.bankAmount = 0;
  }

  reset() {
    this.position.set(0, 0, 0);
    this.velocity.set(0, 0, 0);
    this.acceleration.set(0, 0, 0);
  }

  addForce(force) {
    this.acceleration.add(force.clone().divideScalar(this.mass));
  }

  update(delta) {
    this.velocity.addScaledVector(this.acceleration, delta);
    const dragFactor = Math.max(0, 1 - this.drag * delta);
    this.velocity.multiplyScalar(dragFactor);

    const speed = this.velocity.length();
    if (speed > this.maxSpeed) {
      this.velocity.setLength(this.maxSpeed);
    }

    this.position.addScaledVector(this.velocity, delta);
    this.acceleration.set(0, 0, 0);

    if (speed > 0.001) {
      this.forward.copy(this.velocity).normalize();
      this.right.crossVectors(this.forward, this.up).normalize();
    }
  }
}

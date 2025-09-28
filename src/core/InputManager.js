const KEY_BINDINGS = {
  accelerate: ["KeyW", "ArrowUp"],
  brake: ["KeyS", "ArrowDown"],
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  drift: ["Space"],
  boost: ["ShiftLeft", "ShiftRight"],
  camera: ["KeyC"]
};

export class InputManager {
  constructor(win, nav) {
    this.window = win;
    this.navigator = nav;
    this.keys = new Set();
    this.gamepadIndex = null;
    this.gamepadState = {
      accelerate: 0,
      brake: 0,
      steer: 0,
      drift: 0,
      boost: 0
    };
    this._bindEvents();
  }

  _bindEvents() {
    this.window.addEventListener("keydown", (event) => {
      this.keys.add(event.code);
    });
    this.window.addEventListener("keyup", (event) => {
      this.keys.delete(event.code);
    });

    this.window.addEventListener("gamepadconnected", (event) => {
      this.gamepadIndex = event.gamepad.index;
    });
    this.window.addEventListener("gamepaddisconnected", () => {
      this.gamepadIndex = null;
    });
  }

  update() {
    if (this.gamepadIndex === null) {
      return;
    }
    const pads = this.navigator.getGamepads ? this.navigator.getGamepads() : [];
    const pad = pads[this.gamepadIndex];
    if (!pad) {
      return;
    }
    // Basic XInput mapping
    this.gamepadState.steer = pad.axes[0] || 0;
    this.gamepadState.accelerate = pad.buttons[7]?.value || 0;
    this.gamepadState.brake = pad.buttons[6]?.value || 0;
    this.gamepadState.drift = pad.buttons[0]?.pressed ? 1 : 0;
    this.gamepadState.boost = pad.buttons[1]?.pressed ? 1 : 0;
  }

  isDown(action) {
    const binding = KEY_BINDINGS[action];
    if (!binding) return false;
    return binding.some((code) => this.keys.has(code));
  }

  getAxis(action) {
    switch (action) {
      case "accelerate": {
        if (this.gamepadState.accelerate > 0.1) return this.gamepadState.accelerate;
        return this.isDown("accelerate") ? 1 : 0;
      }
      case "brake": {
        if (this.gamepadState.brake > 0.1) return this.gamepadState.brake;
        return this.isDown("brake") ? 1 : 0;
      }
      case "steer": {
        const steer = this.gamepadState.steer;
        if (Math.abs(steer) > 0.1) return steer;
        const left = this.isDown("left");
        const right = this.isDown("right");
        if (left && !right) return -1;
        if (right && !left) return 1;
        return 0;
      }
      default:
        return 0;
    }
  }

  getButton(action) {
    switch (action) {
      case "drift":
        return this.isDown("drift") || this.gamepadState.drift > 0.5;
      case "boost":
        return this.isDown("boost") || this.gamepadState.boost > 0.5;
      default:
        return false;
    }
  }
}

// Keyboard + mouse input for RICOCHET RIOT.
//
// One object owns every device state the game reads: held movement keys,
// the mouse position in canvas coordinates, whether the fire button is
// held, and edge-triggered action keys (pause, mute, restart, start).
// The game polls this object each frame; nothing else reads the DOM.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseX = canvas.width / 2;
    this.mouseY = canvas.height / 2 - 60;
    this.firing = false;
    this._pressed = new Set();
    this._handlers = [];

    const down = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this._pressed.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    };
    const up = (e) => this.keys.delete(e.key.toLowerCase());
    const move = (e) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      this.mouseX = (e.clientX - rect.left) * scaleX;
      this.mouseY = (e.clientY - rect.top) * scaleY;
    };
    const fireDown = (e) => {
      if (e.button !== 0) return;
      this.firing = true;
      this._pressed.add('mouse');
    };
    const fireUp = () => {
      this.firing = false;
    };
    const blur = () => {
      this.keys.clear();
      this.firing = false;
    };

    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('mousemove', move);
    canvas.addEventListener('mousedown', fireDown);
    window.addEventListener('mouseup', fireUp);
    window.addEventListener('blur', blur);
    this._handlers = [down, up, move, fireDown, fireUp, blur];
  }

  /** Movement vector from WASD / arrows, normalised. */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  get firingHeld() {
    return this.firing || this.keys.has(' ');
  }

  /** True once for a key pressed since the last frame; consumed on read. */
  wasPressed(key) {
    const k = key.toLowerCase();
    if (this._pressed.has(k)) {
      this._pressed.delete(k);
      return true;
    }
    return false;
  }

  /** Clear edge presses at the end of each frame. */
  endFrame() {
    this._pressed.clear();
  }
}

// Same-frame responsive Keyboard + Mouse input handler for STORMVANE.

import { ARENA } from './config.js';

export class InputController {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.keys = new Set();
    this.mouseX = ARENA.width * 0.5;
    this.mouseY = ARENA.height * 0.5;
    this.mouseInside = false;
    this.mouseSteerActive = false;
    this.lastKeyboardTime = 0;

    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
    this.onMouseMove = this.onMouseMove.bind(this);
    this.onMouseDown = this.onMouseDown.bind(this);
    this.onMouseUp = this.onMouseUp.bind(this);
    this.onMouseLeave = this.onMouseLeave.bind(this);
    this.onContextMenu = (e) => e.preventDefault();

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    canvas.addEventListener('mouseleave', this.onMouseLeave);
    canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  canvasCoords(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = ARENA.width / Math.max(1, rect.width);
    const scaleY = ARENA.height / Math.max(1, rect.height);
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  onKeyDown(event) {
    const code = event.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      event.preventDefault();
    }

    const wasDown = this.keys.has(code);
    this.keys.add(code);

    if (
      code === 'KeyW' || code === 'KeyA' || code === 'KeyS' || code === 'KeyD' ||
      code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight'
    ) {
      this.lastKeyboardTime = performance.now();
    }

    if (wasDown) return;

    if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
      this.callbacks.onPrimaryAction();
    } else if (code === 'Enter') {
      this.callbacks.onStartOrRestart();
    } else if (code === 'KeyR') {
      this.callbacks.onInstantRestart();
    } else if (code === 'KeyP' || code === 'Escape') {
      this.callbacks.onTogglePause();
    } else if (code === 'KeyM') {
      this.callbacks.onToggleMute();
    }
  }

  onKeyUp(event) {
    this.keys.delete(event.code);
  }

  onMouseMove(event) {
    const pt = this.canvasCoords(event);
    this.mouseX = pt.x;
    this.mouseY = pt.y;
    this.mouseInside = true;
  }

  onMouseDown(event) {
    const pt = this.canvasCoords(event);
    this.mouseX = pt.x;
    this.mouseY = pt.y;
    this.mouseInside = true;

    if (event.button === 0) {
      this.mouseSteerActive = true;
      this.callbacks.onCanvasClick(pt.x, pt.y);
    } else if (event.button === 2) {
      this.callbacks.onDashRequest();
    }
  }

  onMouseUp(event) {
    if (event.button === 0) {
      this.mouseSteerActive = false;
    }
  }

  onMouseLeave() {
    this.mouseInside = false;
    this.mouseSteerActive = false;
  }

  getMoveVector(playerX, playerY) {
    let kx = 0;
    let ky = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky += 1;

    if (kx !== 0 || ky !== 0) {
      const len = Math.hypot(kx, ky);
      return { x: kx / len, y: ky / len };
    }

    if (this.mouseSteerActive && this.mouseInside) {
      const dx = this.mouseX - playerX;
      const dy = this.mouseY - playerY;
      const dist = Math.hypot(dx, dy);
      if (dist > 14) {
        const scale = Math.min(1, dist / 64);
        return { x: (dx / dist) * scale, y: (dy / dist) * scale };
      }
    }

    return { x: 0, y: 0 };
  }

  getDashDirection(playerX, playerY) {
    const move = this.getMoveVector(playerX, playerY);
    if (Math.hypot(move.x, move.y) > 0.1) {
      return move;
    }
    if (this.mouseInside) {
      const dx = this.mouseX - playerX;
      const dy = this.mouseY - playerY;
      const dist = Math.hypot(dx, dy);
      if (dist > 8) return { x: dx / dist, y: dy / dist };
    }
    return { x: 0, y: 0 };
  }
}

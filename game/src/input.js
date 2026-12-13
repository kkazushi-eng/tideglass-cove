// Keyboard and mouse, translated into game intentions. The canvas is scaled
// to fit the window, so pointer positions are mapped back into the logical
// 1280×720 stage here and nowhere else.

import { W, H } from './config.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.mouse = { x: W * 0.7, y: 260, down: false };
    this.keys = new Set();
    this.pressQueue = [];     // discrete presses: 'castPress', 'castRelease', key names…
    this.onFirstGesture = null;
    this.gestureSeen = false;

    const toStage = (e) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * W,
        y: ((e.clientY - rect.top) / rect.height) * H,
      };
    };
    const gesture = () => {
      if (!this.gestureSeen) {
        this.gestureSeen = true;
        if (this.onFirstGesture) this.onFirstGesture();
      }
    };

    canvas.addEventListener('mousemove', (e) => {
      const p = toStage(e);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
    });
    canvas.addEventListener('mousedown', (e) => {
      gesture();
      const p = toStage(e);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      if (e.button === 0) {
        this.mouse.down = true;
        this.pressQueue.push({ type: 'press', x: p.x, y: p.y });
      } else if (e.button === 2) {
        this.pressQueue.push({ type: 'rightPress', x: p.x, y: p.y });
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0 && this.mouse.down) {
        this.mouse.down = false;
        this.pressQueue.push({ type: 'release' });
      }
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      gesture();
      const key = e.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(key);
      if (key === ' ') this.pressQueue.push({ type: 'press', x: this.mouse.x, y: this.mouse.y, viaKey: true });
      else this.pressQueue.push({ type: 'key', key });
    });
    window.addEventListener('keyup', (e) => {
      const key = e.key.toLowerCase();
      this.keys.delete(key);
      if (key === ' ') this.pressQueue.push({ type: 'release', viaKey: true });
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      if (this.mouse.down) {
        this.mouse.down = false;
        this.pressQueue.push({ type: 'release' });
      }
    });
  }

  // The one held input the game revolves around: charge, strike, reel.
  get actionHeld() {
    return this.mouse.down || this.keys.has(' ');
  }

  drainPresses() {
    const out = this.pressQueue;
    this.pressQueue = [];
    return out;
  }
}

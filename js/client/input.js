const isTyping = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const MODIFIER_CODES = new Set(['MetaLeft', 'MetaRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight']);

export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();

    this.clearAll = () => {
      this.down.clear();
      this.pressed.clear();
    };

    window.addEventListener('keydown', (e) => {
      if (isTyping(e.target)) return;
      if (MODIFIER_CODES.has(e.code) || e.ctrlKey || e.metaKey || e.altKey) {
        this.clearAll();
        return;
      }
      if (GAME_KEYS.has(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      if (MODIFIER_CODES.has(e.code)) this.clearAll();
      else this.down.delete(e.code);
    });

    // Block the native right-click menu over the game viewport (except text inputs)
    // so an accidental right-click never steals keyup; if a menu still opens outside, clear keys.
    window.addEventListener('contextmenu', (e) => {
      if (e.target && !isTyping(e.target) && e.target.closest?.('#app')) {
        e.preventDefault();
        return;
      }
      this.clearAll();
    });
    window.addEventListener('blur', this.clearAll);
    window.addEventListener('pagehide', this.clearAll);
    document.addEventListener('focusin', (e) => {
      if (isTyping(e.target)) this.clearAll();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.clearAll();
    });
  }

  axis() {
    const d = this.down;
    let x = (d.has('KeyD') || d.has('ArrowRight') ? 1 : 0) - (d.has('KeyA') || d.has('ArrowLeft') ? 1 : 0);
    let y = (d.has('KeyS') || d.has('ArrowDown') ? 1 : 0) - (d.has('KeyW') || d.has('ArrowUp') ? 1 : 0);
    if (x && y) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  /** True once per key press. */
  consume(code) {
    return this.pressed.delete(code);
  }

  /** Drop unconsumed presses at the end of a frame. */
  flush() {
    this.pressed.clear();
  }
}

(function (QB) {
  'use strict';

  const { Config } = QB;
  const INK = '#2a1d15';
  const CREAM = '#f3e6c4';

  /**
   * Canvas renderer. Reads World state only. The static floor is painted once into an
   * offscreen canvas. Sprites from QB.Assets are used when present, flat shapes otherwise.
   */
  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.widths = new Map(); // text -> measured width cache
      this.scale = 1; this.offX = 0; this.offY = 0;
      this.rebuildFloor();
      this._resize();
      new ResizeObserver(() => this._resize()).observe(canvas);
      window.addEventListener('resize', () => this._resize());
      // widths measured before the pixel font arrives would be wrong: drop them once it is ready
      if (document.fonts) document.fonts.load(`${Config.LOOK.label.size}px ${Config.LOOK.fontFamily}`).then(() => this.widths.clear());
    }

    /**
     * Pixel-perfect scaling: the backing store matches the real screen pixels (devicePixelRatio aware)
     * and the 960x640 world is drawn at a whole-number scale, centred. No blurry CSS stretching.
     */
    _resize() {
      const { canvas } = this;
      const dpr = window.devicePixelRatio || 1;
      const bw = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const bh = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      const fit = Math.min(bw / Config.WORLD.width, bh / Config.WORLD.height);
      this.scale = fit >= 1 ? Math.floor(fit) : fit; // whole numbers when possible
      this.offX = Math.floor((bw - Config.WORLD.width * this.scale) / 2);
      this.offY = Math.floor((bh - Config.WORLD.height * this.scale) / 2);
    }

    /** Call again after assets finish loading. */
    rebuildFloor() { this.floor = this._buildFloor(); }

    draw(world, view) {
      const { ctx } = this;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#3a281c';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.setTransform(this.scale, 0, 0, this.scale, this.offX, this.offY);
      ctx.drawImage(this.floor, 0, 0);
      if (!world.active) return;

      for (const t of Config.TABLES) this._table(ctx, t, world.tables.get(t.id), view.hint);

      const people = [...world.remotes.values()].map((r) => ({ x: r.x, y: r.y, name: r.name, color: r.color, self: false }));
      people.push({ x: world.me.x, y: world.me.y, name: world.me.name, color: world.me.color, self: true });
      people.sort((a, b) => a.y - b.y);
      for (const p of people) this._player(ctx, p);
    }

    _buildFloor() {
      const { width, height } = Config.WORLD;
      const c = document.createElement('canvas');
      c.width = width;
      c.height = height;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      const tile = 32;
      const tileImg = QB.Assets.get('floor_tile');
      for (let y = 0; y < height; y += tile) {
        for (let x = 0; x < width; x += tile) {
          if (tileImg) { g.drawImage(tileImg, x, y, tile, tile); continue; }
          g.fillStyle = ((x + y) / tile) % 2 ? '#c9a574' : '#c19d6b';
          g.fillRect(x, y, tile, tile);
        }
      }
      const rug = QB.Assets.get('rug');
      if (rug) {
        g.drawImage(rug, 704, 224);
      } else {
        g.fillStyle = '#a8483d';
        g.fillRect(704, 224, 192, 192);
        g.strokeStyle = '#e8c76a';
        g.lineWidth = 4;
        g.strokeRect(712, 232, 176, 176);
      }
      g.fillStyle = '#6e4a2e';
      g.fillRect(0, 0, width, 6);
      return c;
    }

    _table(ctx, t, st, hint) {
      const x = Math.round(t.x - t.w / 2);
      const y = Math.round(t.y - t.h / 2);
      const sprite = QB.Assets.get('table_' + t.type);
      if (sprite) {
        ctx.drawImage(sprite, x, y, t.w, t.h);
        if (st.inMatch) { ctx.fillStyle = 'rgba(196,80,58,0.35)'; ctx.fillRect(x, y, t.w, t.h); }
      } else {
        ctx.fillStyle = INK;
        ctx.fillRect(x - 3, y - 3, t.w + 6, t.h + 6);
        ctx.fillStyle = st.inMatch ? '#b5523b' : '#8a5a32';
        ctx.fillRect(x, y, t.w, t.h);
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.fillRect(x, y, t.w, 4);
      }

      this._label(ctx, this._tableLabel(t, st), t.x, y - 12);

      const chair = QB.Assets.get('chair');
      t.seats.forEach((pos, i) => {
        const taken = st.seats[i] !== null;
        const picked = hint && hint.tableId === t.id && hint.seat === i;
        const sx = Math.round(pos.x);
        const sy = Math.round(pos.y);
        if (chair) {
          ctx.drawImage(chair, Math.round(sx - chair.width / 2), Math.round(sy - chair.height / 2));
          if (picked) { ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.strokeRect(sx - 10, sy - 10, 20, 20); }
        } else {
          ctx.fillStyle = INK;
          ctx.fillRect(sx - 9, sy - 9, 18, 18);
          ctx.fillStyle = picked ? '#f2c14e' : taken ? '#7a6a5a' : '#d8c7a0';
          ctx.fillRect(sx - 6, sy - 6, 12, 12);
        }
      });
    }

    _tableLabel(t, st) {
      if (st.inMatch) return `${t.type} · playing`;
      if (st.settings) return `${t.type} · ${st.settings.topics.map((id) => QB.Topics[id]).join(', ')}`;
      if (st.seats.some((id) => id !== null)) return `${t.type} · setting up…`;
      return `${t.type} · open`;
    }

    _player(ctx, p) {
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x - 9, y + 8, 18, 5);
      const sprite = QB.Assets.get('player');
      if (sprite) {
        ctx.drawImage(sprite, Math.round(x - sprite.width / 2), Math.round(y + 12 - sprite.height));
        ctx.fillStyle = p.color; // colour bar keeps players distinguishable
        ctx.fillRect(x - 8, y + 12, 16, 3);
      } else {
        ctx.fillStyle = INK;
        ctx.fillRect(x - 10, y - 10, 20, 20);
        ctx.fillStyle = p.color;
        ctx.fillRect(x - 8, y - 8, 16, 16);
        ctx.fillStyle = INK;
        ctx.fillRect(x - 5, y - 3, 3, 4);
        ctx.fillRect(x + 2, y - 3, 3, 4);
      }
      if (p.self) {
        ctx.fillStyle = '#f2c14e';
        ctx.fillRect(x - 3, y - 20, 6, 6);
      }
      this._label(ctx, p.name, x, y - (p.self ? 24 : 16));
    }

    /** Text on a translucent plate. All numbers come from Config.LOOK. */
    _label(ctx, text, x, y) {
      const { fontFamily, label: L } = Config.LOOK;
      ctx.font = `${L.weight} ${L.size}px ${fontFamily}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = L.spacing + 'px';
      ctx.textAlign = 'left'; // we place text on whole pixels ourselves
      ctx.textBaseline = 'alphabetic';

      const key = text + '|' + L.size + '|' + L.spacing;
      let w = this.widths.get(key);
      if (w === undefined) { w = Math.ceil(ctx.measureText(text).width); this.widths.set(key, w); }

      const tx = Math.round(x - w / 2);
      const ty = Math.round(y);
      if (L.plateAlpha > 0) {
        ctx.fillStyle = `rgba(42,29,21,${L.plateAlpha})`;
        ctx.fillRect(tx - L.padX, ty - L.size - L.padY, w + L.padX * 2, L.size + L.padY * 2);
      }
      ctx.globalAlpha = L.textAlpha;
      ctx.fillStyle = 'rgba(42,29,21,0.7)'; // 1px drop shadow keeps it readable on any floor
      ctx.fillText(text, tx + 1, ty + 1);
      ctx.fillStyle = CREAM;
      ctx.fillText(text, tx, ty);
      ctx.globalAlpha = 1;
    }
  }

  QB.Renderer = Renderer;
})(window.QB = window.QB || {});
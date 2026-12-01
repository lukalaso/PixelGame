import { Config } from './config.js';
import { Util } from './util.js';

/**
 * Shared lobby physics & obstacle collision helpers used by both
 * client prediction (World) and authoritative server/bots (GameServer/BotController).
 */
export const Physics = {
  clampToWorld(x, y, r = Config.PLAYER.radius) {
    const m = Config.WORLD.wallMargin || 0;
    return {
      x: Util.clamp(x, m + r, Config.WORLD.width - m - r),
      y: Util.clamp(y, Config.WORLD.topWall + r, Config.WORLD.height - m - r),
    };
  },

  collidesWithTables(x, y, r = Config.PLAYER.radius) {
    const rSq = r * r;
    for (let i = 0; i < Config.TABLES.length; i++) {
      const t = Config.TABLES[i];
      const hw = t.w / 2;
      const hh = t.h / 2;
      const dx = x - Util.clamp(x, t.x - hw, t.x + hw);
      const dy = y - Util.clamp(y, t.y - hh, t.y + hh);
      if (dx * dx + dy * dy < rSq) return t;
    }
    if (Config.PROPS) {
      for (let i = 0; i < Config.PROPS.length; i++) {
        const p = Config.PROPS[i];
        const hw = p.w / 2;
        const hh = p.h / 2;
        const dx = x - Util.clamp(x, p.x - hw, p.x + hw);
        const dy = y - Util.clamp(y, p.y - hh, p.y + hh);
        if (dx * dx + dy * dy < rSq) return p;
      }
    }
    return null;
  },

  /** Axis-separated sliding against room walls, tables, and furniture props. */
  moveWithCollision(x, y, dx, dy, r = Config.PLAYER.radius) {
    const m = Config.WORLD.wallMargin || 0;
    let cx = x;
    let cy = y;

    if (dx !== 0) {
      const nx = Util.clamp(cx + dx, m + r, Config.WORLD.width - m - r);
      if (!Physics.collidesWithTables(nx, cy, r)) cx = nx;
    }
    if (dy !== 0) {
      const ny = Util.clamp(cy + dy, Config.WORLD.topWall + r, Config.WORLD.height - m - r);
      if (!Physics.collidesWithTables(cx, ny, r)) cy = ny;
    }
    return { x: cx, y: cy };
  },

  /**
   * Simple steering for bots: tries direct movement, and if blocked by an obstacle,
   * slides along the unblocked axis toward the side closest to the target.
   */
  steerToward(x, y, tx, ty, step, r = Config.PLAYER.radius) {
    const m = Config.WORLD.wallMargin || 0;
    const dx = tx - x;
    const dy = ty - y;
    const d = Math.hypot(dx, dy);
    if (d <= step) {
      const direct = Physics.clampToWorld(tx, ty, r);
      if (!Physics.collidesWithTables(direct.x, direct.y, r)) {
        return { x: direct.x, y: direct.y, arrived: true, blocked: false };
      }
    }

    const vx = (dx / (d || 1)) * step;
    const vy = (dy / (d || 1)) * step;
    const next = Physics.moveWithCollision(x, y, vx, vy, r);
    const moved = Math.hypot(next.x - x, next.y - y);
    if (moved > step * 0.25) {
      return { x: next.x, y: next.y, arrived: false, blocked: false };
    }

    const probeX = Util.clamp(x + vx, m + r, Config.WORLD.width - m - r);
    const probeY = Util.clamp(y + vy, Config.WORLD.topWall + r, Config.WORLD.height - m - r);
    const hit = Physics.collidesWithTables(probeX, y, r) || Physics.collidesWithTables(x, probeY, r);
    if (!hit) return { x: next.x, y: next.y, arrived: false, blocked: true };

    let sx = 0;
    let sy = 0;
    if (Math.abs(vx) >= Math.abs(vy)) {
      sy = (y < hit.y ? -1 : 1) * step;
    } else {
      sx = (x < hit.x ? -1 : 1) * step;
    }
    const detour = Physics.moveWithCollision(x, y, sx, sy, r);
    const detourMoved = Math.hypot(detour.x - x, detour.y - y) > 0.01;
    return { x: detour.x, y: detour.y, arrived: false, blocked: !detourMoved };
  },
};

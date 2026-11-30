import { Config } from './config.js';
import { Util } from './util.js';

/**
 * Shared lobby physics & table collision helpers used by both
 * client prediction (World) and authoritative server/bots (GameServer/BotController).
 */
export const Physics = {
  clampToWorld(x, y, r = Config.PLAYER.radius) {
    return {
      x: Util.clamp(x, r, Config.WORLD.width - r),
      y: Util.clamp(y, Config.WORLD.topWall + r, Config.WORLD.height - r),
    };
  },

  collidesWithTables(x, y, r = Config.PLAYER.radius) {
    for (let i = 0; i < Config.TABLES.length; i++) {
      const t = Config.TABLES[i];
      if (Math.abs(x - t.x) < t.w / 2 + r && Math.abs(y - t.y) < t.h / 2 + r) {
        return t;
      }
    }
    return null;
  },

  /** Axis-separated sliding against world bounds and tables. */
  moveWithCollision(x, y, dx, dy, r = Config.PLAYER.radius) {
    let cx = x;
    let cy = y;

    if (dx !== 0) {
      const nx = Util.clamp(cx + dx, r, Config.WORLD.width - r);
      if (!Physics.collidesWithTables(nx, cy, r)) cx = nx;
    }
    if (dy !== 0) {
      const ny = Util.clamp(cy + dy, Config.WORLD.topWall + r, Config.WORLD.height - r);
      if (!Physics.collidesWithTables(cx, ny, r)) cy = ny;
    }
    return { x: cx, y: cy };
  },

  /**
   * Simple steering for bots: tries direct movement, and if blocked by a table,
   * slides along the unblocked axis toward the side of the table closest to the target.
   */
  steerToward(x, y, tx, ty, step, r = Config.PLAYER.radius) {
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

    // Direct path is blocked head-on by a table; steer around its nearest edge.
    const probeX = Util.clamp(x + vx, r, Config.WORLD.width - r);
    const probeY = Util.clamp(y + vy, Config.WORLD.topWall + r, Config.WORLD.height - r);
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

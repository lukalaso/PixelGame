import { Config } from './config.js';
import { Util } from './util.js';

/**
 * Shared lobby physics & obstacle collision helpers used by both
 * client prediction (World) and authoritative server/bots (GameServer/BotController).
 */
export const Physics = {
  /** Top boundary depends on whether actor is inside the Guild Hall or out in the open Courtyard Park. */
  minYFor(x) {
    const hall = Config.WORLD.hallWidth || 960;
    return x >= hall ? (Config.WORLD.parkHorizon || 68) : Config.WORLD.topWall;
  },

  clampToWorld(x, y, r = Config.PLAYER.radius) {
    const m = Config.WORLD.wallMargin || 0;
    const cx = Util.clamp(x, m + r, Config.WORLD.width - m - r);
    const minY = Physics.minYFor(cx) + r;
    return {
      x: cx,
      y: Util.clamp(y, minY, Config.WORLD.height - m - r),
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
    if (Config.WALLS) {
      for (let i = 0; i < Config.WALLS.length; i++) {
        const w = Config.WALLS[i];
        const hw = w.w / 2;
        const hh = w.h / 2;
        const dx = x - Util.clamp(x, w.x - hw, w.x + hw);
        const dy = y - Util.clamp(y, w.y - hh, w.y + hh);
        if (dx * dx + dy * dy < rSq) return w;
      }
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

  /** Returns true when a world coordinate lies on walkable outdoor park grass (outside stone paths & pond). */
  isOnGrass(x, y) {
    const hall = Config.WORLD.hallWidth || 960;
    const m = Config.WORLD.wallMargin || 10;
    const horizon = Config.WORLD.parkHorizon || 92;
    if (x < hall + 18 || x > Config.WORLD.width - m) return false;
    if (y < horizon + 4 || y > Config.WORLD.height - m) return false;

    // Rounded doorstep porch & gently winding stepping-stone walkway to bench terrace
    const porchDx = (x - 1010) / 42;
    const porchDy = (y - 316) / 36;
    if (porchDx * porchDx + porchDy * porchDy <= 1) return false;

    if (x >= 1030 && x <= 1365) {
      const pathCenterY = 316 - Math.sin(((x - 1030) / 335) * Math.PI) * 14;
      if (Math.abs(y - pathCenterY) <= 22) return false;
    }

    // Oval flagstone patio terrace beneath park bench (center 1468, 304)
    const tdx = (x - 1468) / 114;
    const tdy = (y - 304) / 54;
    if (tdx * tdx + tdy * tdy <= 1) return false;

    // Oval riverstone garden pond footprint (center 1468, 438)
    const pdx = (x - 1468) / 78;
    const pdy = (y - 438) / 48;
    if (pdx * pdx + pdy * pdy <= 1) return false;

    return true;
  },

  /** Axis-separated sliding against room walls, tables, and furniture props. */
  moveWithCollision(x, y, dx, dy, r = Config.PLAYER.radius) {
    const m = Config.WORLD.wallMargin || 0;
    let cx = x;
    let cy = y;

    if (dx !== 0) {
      const nx = Util.clamp(cx + dx, m + r, Config.WORLD.width - m - r);
      const minY = Physics.minYFor(nx) + r;
      if (cy >= minY && !Physics.collidesWithTables(nx, cy, r)) cx = nx;
    }
    if (dy !== 0) {
      const minY = Physics.minYFor(cx) + r;
      const ny = Util.clamp(cy + dy, minY, Config.WORLD.height - m - r);
      if (!Physics.collidesWithTables(cx, ny, r)) cy = ny;
    }
    return { x: cx, y: cy };
  },

  /**
   * Consistent tangent-aware steering for bots:
   * - Moves directly when clear
   * - When blocked, tries axis slide or picks a consistent perpendicular detour using detourSign
   *   so bots skirt cleanly around props and never oscillate in place.
   */
  steerToward(x, y, tx, ty, step, r = Config.PLAYER.radius, detourSign = 0) {
    const dx = tx - x;
    const dy = ty - y;
    const d = Math.hypot(dx, dy);
    if (d <= step) {
      const direct = Physics.clampToWorld(tx, ty, r);
      if (!Physics.collidesWithTables(direct.x, direct.y, r)) {
        return { x: direct.x, y: direct.y, arrived: true, blocked: false, detourSign: 0 };
      }
    }

    const vx = (dx / (d || 1)) * step;
    const vy = (dy / (d || 1)) * step;
    const next = Physics.moveWithCollision(x, y, vx, vy, r);
    const moved = Math.hypot(next.x - x, next.y - y);
    if (moved > step * 0.35) {
      return { x: next.x, y: next.y, arrived: false, blocked: false, detourSign };
    }

    const m = Config.WORLD.wallMargin || 0;
    const minY = Physics.minYFor(x) + r;
    const probeX = Util.clamp(x + vx, m + r, Config.WORLD.width - m - r);
    const probeY = Util.clamp(y + vy, minY, Config.WORLD.height - m - r);
    const hit = Physics.collidesWithTables(probeX, y, r) || Physics.collidesWithTables(x, probeY, r);

    const horizBlocked = Math.abs(vx) >= Math.abs(vy);
    const preferred = detourSign || (hit ? (horizBlocked ? (y < hit.y ? -1 : 1) : (x < hit.x ? -1 : 1)) : 1);

    for (const sign of [preferred, -preferred]) {
      const sx = horizBlocked ? 0 : sign * step;
      const sy = horizBlocked ? sign * step : 0;
      const detour = Physics.moveWithCollision(x, y, sx, sy, r);
      if (Math.hypot(detour.x - x, detour.y - y) > step * 0.3) {
        return { x: detour.x, y: detour.y, arrived: false, blocked: false, detourSign: sign };
      }
    }

    return { x: next.x, y: next.y, arrived: false, blocked: true, detourSign: -preferred };
  },
};

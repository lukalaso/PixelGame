import { Config } from '../shared/config.js';
import { Physics } from '../shared/physics.js';
import { describeSettings } from '../shared/questions.js';
import { Sfx } from './sfx.js';

/** Glue: wires Net events -> World/Camera/Particles/Trails/UI, UI intents -> Net, and runs the frame loop. */
export class Game {
  constructor({ canvas, net, ui, input, world, renderer, camera, particles, trails }) {
    Object.assign(this, { canvas, net, ui, input, world, renderer, camera, particles, trails });
    this.last = 0;
    this.lastMoveSent = 0;
    this.savingProfile = false;
    this.hint = null;
    this.doorTransition = null;
    this.remoteDoorAnim = 0;
    this.rafId = null;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;
  }

  start() {
    this._bindNet();
    this._bindUI();
    this._bindCanvas();

    this.world.onStep = (x, y, dx, dy) => {
      const onGrass = Physics.isOnGrass(x, y);
      if (!this.reducedMotion) {
        if (onGrass) this.particles.emitGrass(x, y, dx, dy);
        else this.particles.emitDust(x, y, dx, dy);
      }
      Sfx.play(onGrass ? 'grass' : 'step');
    };

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      document.body.dataset.state = 'playing';
      this.ui.hideAuth();
      this.net.send('quickLogin', { avatar: this.ui.pickedAvatar });
    } else {
      this.ui.showAuth();
      this._syncBodyState();
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.last = performance.now();
    });
    this.rafId = requestAnimationFrame((t) => {
      this.last = t;
      this._frame(t);
    });
  }

  _syncBodyState() {
    if (!this.world.active && !this.ui.isMatchOpen()) {
      document.body.dataset.state = 'title';
    } else if (this.ui.isMatchOpen()) {
      document.body.dataset.state = 'match';
    } else if (this.ui.isBlocking()) {
      document.body.dataset.state = 'modal';
    } else {
      document.body.dataset.state = 'playing';
    }
  }

  _bindCanvas() {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || this.ui.isBlocking() || !this.world.active || !this.hint || this.doorTransition) return;
      const rect = this.canvas.getBoundingClientRect();
      const pt = this.camera.screenToWorld(
        e.clientX,
        e.clientY,
        rect,
        this.canvas.width,
        this.canvas.height,
        this.renderer.dpr,
      );
      let targetPos = null;
      if (this.hint.kind === 'lounge') targetPos = Config.LOUNGE_SEAT_BY_ID[this.hint.loungeId];
      else if (this.hint.kind === 'door') targetPos = Config.DOOR;
      else targetPos = Config.TABLE_BY_ID[this.hint.tableId]?.seats[this.hint.seat];
      if (targetPos && Math.hypot(pt.x - targetPos.x, pt.y - targetPos.y) <= 28) {
        this._interact();
      }
    });
  }

  _bindNet() {
    const { net, ui, world, camera, particles, trails } = this;

    net.on('authOk', ({ profile, playerId, spawn }) => {
      world.start(playerId, spawn);
      world.setSelf(profile);
      ui.setProfile(profile);
      ui.hideAuth();
      this.doorTransition = null;
      if (trails) trails.clear();
      camera.reset(spawn.x, spawn.y, 1.38);
      if (!this.reducedMotion) particles.emitSparkle(spawn.x, spawn.y, profile.color, 10);
      this._syncBodyState();
    });
    net.on('authError', ({ message }) => ui.setAuthError(message));
    net.on('loggedOut', () => {
      world.clear();
      particles.clear();
      this.doorTransition = null;
      if (trails) trails.clear();
      ui.closeMatch();
      ui.closeCreate();
      ui.closeProfile();
      ui.showAuth();
      this._syncBodyState();
    });

    net.on('profileUpdated', ({ profile }) => {
      const previousLevel = ui.profile ? ui.profile.level : null;
      world.setSelf(profile);
      ui.setProfile(profile);
      if (previousLevel !== null && profile.level > previousLevel) {
        ui.toast(`Level up! You are now level ${profile.level}`);
        Sfx.play('win');
        if (!this.reducedMotion) particles.emitSparkle(world.me.x, world.me.y - 8, '#f2c14e', 16);
      }
      if (this.savingProfile) {
        this.savingProfile = false;
        ui.closeProfile();
        ui.toast('Profile saved');
      }
      this._syncBodyState();
    });
    net.on('error', ({ message }) => {
      if (this.savingProfile && ui.isProfileOpen()) {
        this.savingProfile = false;
        ui.setProfileError(message);
        return;
      }
      this.savingProfile = false;
      ui.resetCreateBusy();
      ui.toast(message);
    });

    net.on('snapshot', (data) => world.applySnapshot(data));
    net.on('doorUsed', ({ playerId }) => {
      if (playerId !== world.playerId) this.remoteDoorAnim = 0.55;
    });
    net.on('lounge', ({ loungeId }) => {
      const wasLounge = !!world.myLounge;
      world.applyLounge(loungeId);
      if (!wasLounge && world.myLounge) {
        Sfx.play('sit');
        if (!this.reducedMotion) particles.emitSparkle(world.me.x, world.me.y - 4, '#f2c14e', 6);
      } else if (wasLounge && !world.myLounge) {
        Sfx.play('stand');
      }
      this._syncBodyState();
    });
    net.on('tables', (list) => {
      const wasSeated = !!world.mySeat;
      world.applyTables(list);
      const isSeated = !!world.mySeat;
      if (!wasSeated && isSeated) {
        Sfx.play('sit');
        camera.addTrauma(0.16);
        if (!this.reducedMotion) particles.emitSparkle(world.me.x, world.me.y, '#f2c14e', 8);
      } else if (wasSeated && !isSeated && !ui.isMatchOpen()) {
        Sfx.play('stand');
        if (!this.reducedMotion) particles.emitDust(world.me.x, world.me.y, 0, 0);
      }
      this._syncCreateDialog();
      this._syncBodyState();
    });
    net.on('position', ({ x, y }) => {
      if (!this.doorTransition) world.setPosition(x, y);
    });

    net.on('matchStart', (d) => {
      this.doorTransition = null;
      ui.matchStart(d, world.playerId);
      camera.addTrauma(0.24);
      this._syncBodyState();
    });
    net.on('matchQuestion', (d) => ui.matchQuestion(d));
    net.on('matchAnswered', (d) => ui.matchAnswered(d));
    net.on('matchRoundResult', (d) => ui.matchRoundResult(d));
    net.on('matchEnd', (d) => ui.matchEnd(d));
  }

  _bindUI() {
    const { net, ui, world } = this;
    ui.on('login', (d) => net.send('login', d));
    ui.on('register', (d) => net.send('register', d));
    ui.on('quickLogin', (d) => net.send('quickLogin', d));
    ui.on('logout', () => net.send('logout'));
    ui.on('saveProfile', (d) => {
      this.savingProfile = true;
      net.send('updateProfile', d);
    });
    ui.on('createGame', (d) => net.send('configureTable', d));
    ui.on('cancelCreate', ({ isNew }) => {
      if (isNew) net.send('leaveSeat');
      this._syncBodyState();
    });
    ui.on('editSettings', () => {
      const st = world.mySeatState();
      if (st && st.settings && st.hostId === world.playerId) {
        ui.openCreate(st.settings);
        this._syncBodyState();
      }
    });
    ui.on('answer', ({ choice }) => net.send('answer', { choice }));
    ui.on('forfeit', () => net.send('leaveSeat'));
    ui.on('interact', () => this._interact());
    ui.on('uiChanged', () => this._syncBodyState());
  }

  _interact() {
    if (this.ui.isBlocking() || !this.world.active || this.doorTransition) return;
    if (this.world.mySeat) {
      this.net.send('leaveSeat');
    } else if (this.world.myLounge) {
      this.net.send('leaveLounge');
    } else if (this.hint) {
      if (this.hint.kind === 'door') {
        this._startDoorTransition(this.hint.to);
      } else if (this.hint.kind === 'lounge') {
        this.net.send('sitLounge', { loungeId: this.hint.loungeId });
      } else {
        this.net.send('sit', { tableId: this.hint.tableId, seat: this.hint.seat });
      }
    }
  }

  _startDoorTransition(to) {
    const D = Config.DOOR;
    const goingOut = to === 'outside';
    const startX = goingOut ? this.world.me.x : this.world.me.x;
    const startY = this.world.me.y;
    const midX = goingOut ? D.x - 6 : D.x + 6;
    const endX = goingOut ? D.outX : D.inX;
    const endY = goingOut ? D.outY : D.inY;

    this.doorTransition = {
      to,
      elapsed: 0,
      duration: 0.90,
      swapped: false,
      startX,
      startY,
      midX,
      endX,
      endY,
    };
    this.world.me.facing = goingOut ? 'right' : 'left';
    this.world.me.walking = false;
    this.world.me.walkPhase = 0;
    this.input.clearAll();
    Sfx.play('door');
  }

  _updateDoorTransition(dt) {
    const tr = this.doorTransition;
    if (!tr) return { doorOpen: 0, doorFade: 0 };

    tr.elapsed += dt;
    const p = Math.min(1, tr.elapsed / tr.duration);
    const { me } = this.world;
    me.facing = tr.to === 'outside' ? 'right' : 'left';

    // 0..0.30: doors swing open; 0.30..0.68: stay open; 0.68..1.0: swing closed
    let doorOpen = 1;
    if (p < 0.30) doorOpen = p / 0.30;
    else if (p > 0.68) doorOpen = Math.max(0, 1 - (p - 0.68) / 0.32);

    // Smooth vignette crossfade peaking at zone swap (p = 0.50)
    let doorFade = 0;
    if (p >= 0.24 && p <= 0.76) {
      const u = (p - 0.24) / 0.52;
      doorFade = Math.sin(u * Math.PI) * 0.92;
    }

    if (p >= 0.20 && p < 0.50) {
      const walkT = (p - 0.20) / 0.30;
      me.x = tr.startX + (tr.midX - tr.startX) * walkT;
      me.y = tr.startY + (tr.endY - tr.startY) * walkT;
      me.walking = true;
      me.walkPhase += 140 * dt;
    } else if (p >= 0.50) {
      if (!tr.swapped) {
        tr.swapped = true;
        this.net.send('useDoor', { to: tr.to });
        me.x = tr.to === 'outside' ? Config.DOOR.x + 8 : Config.DOOR.x - 8;
        me.y = tr.endY;
        this.camera.reset(tr.endX, tr.endY, tr.to === 'outside' ? 1.10 : 1.38);
      }
      if (p <= 0.84) {
        const outT = (p - 0.50) / 0.34;
        const fromX = tr.to === 'outside' ? Config.DOOR.x + 8 : Config.DOOR.x - 8;
        me.x = fromX + (tr.endX - fromX) * outT;
        me.y = tr.endY;
        me.walking = true;
        me.walkPhase += 140 * dt;
      } else {
        me.x = tr.endX;
        me.y = tr.endY;
        me.walking = false;
        me.walkPhase = 0;
      }
    }

    if (p >= 1) {
      me.x = tr.endX;
      me.y = tr.endY;
      me.walking = false;
      me.walkPhase = 0;
      this.doorTransition = null;
    }
    return { doorOpen, doorFade };
  }

  _syncCreateDialog() {
    const { world, ui } = this;
    const st = world.mySeatState();
    const isHost = !!st && !st.inMatch && st.hostId === world.playerId;
    if (isHost && !st.settings && !ui.isCreateOpen()) ui.openCreate(null);
    else if (ui.isCreateOpen() && (!isHost || (ui.isCreateNew() && st.settings))) ui.closeCreate();
    this._syncBodyState();
  }

  _frame(t) {
    const dt = Math.min(Math.max(0, (t - this.last) / 1000), 0.05);
    this.last = t;
    const doorFx = this._update(dt, t);
    if (!this.ui.isMatchOpen()) {
      this.renderer.draw(this.world, { hint: this.hint, time: t, ...doorFx });
    }
    this.input.flush();
    this.rafId = requestAnimationFrame((n) => this._frame(n));
  }

  _update(dt, now) {
    const { world, ui, input, net, camera, particles, trails } = this;
    ui.tick(now);

    if (this.remoteDoorAnim > 0) this.remoteDoorAnim = Math.max(0, this.remoteDoorAnim - dt);

    if (input.consume('KeyM') && !ui.isAuthOpen() && !ui.isProfileOpen()) {
      ui.toggleMute();
    }

    const doorFx = this._updateDoorTransition(dt);
    const doorOpen = Math.max(doorFx.doorOpen, this.remoteDoorAnim > 0 ? Math.sin((this.remoteDoorAnim / 0.55) * Math.PI) : 0);

    const locked = ui.isBlocking() || !world.active || !!this.doorTransition;
    if (locked) input.clearAll();
    world.update(dt, locked ? { x: 0, y: 0 } : input.axis(), !!this.doorTransition);
    camera.update(dt, world, { reducedMotion: this.reducedMotion });
    particles.update(dt);

    if (trails) {
      trails.update(dt);
      if (world.active) {
        trails.recordActor(world.playerId, world.me.x, world.me.y, world.me.walking);
      }
      for (const [id, r] of world.remotes.entries()) {
        trails.recordActor(id, r.x, r.y, r.walking);
      }
    }

    if (!world.active) {
      this.hint = null;
      return { doorOpen, doorFade: doorFx.doorFade };
    }

    if (!this.doorTransition && world.moved && now - this.lastMoveSent >= 1000 / Config.NET.moveSendHz) {
      net.send('move', { x: world.me.x, y: world.me.y });
      this.lastMoveSent = now;
      world.moved = false;
    }

    const st = world.mySeatState();
    const inMatch = ui.isMatchOpen();
    this.hint = st || world.myLounge || inMatch || this.doorTransition ? null : world.nearestInteractable();
    ui.setPrompt(this._promptText(st, inMatch));
    ui.setSettingsButton(!!st && !st.inMatch && !!st.settings && st.hostId === world.playerId && !ui.isCreateOpen());

    if (locked) return { doorOpen, doorFade: doorFx.doorFade };

    if (input.consume('KeyP')) {
      ui.openProfile();
      this._syncBodyState();
      return { doorOpen, doorFade: doorFx.doorFade };
    }

    const interact = input.consume('KeyE') || input.consume('Escape');
    if (interact) this._interact();

    return { doorOpen, doorFade: doorFx.doorFade };
  }

  _promptText(st, inMatch) {
    const { world } = this;
    if (inMatch || this.doorTransition) return '';
    if (st) {
      if (!st.settings) return '';
      const cfg = Config.TABLE_BY_ID[world.mySeat.tableId];
      const filled = st.seats.filter(Boolean).length;
      return `Waiting for players ${filled}/${cfg.seats.length} · ${describeSettings(st.settings)} · E to stand up`;
    }
    if (world.myLounge) {
      const seat = Config.LOUNGE_SEAT_BY_ID[world.myLounge];
      return `Relaxing on ${seat ? seat.label : 'seat'} · E to stand up`;
    }
    if (this.hint) {
      if (this.hint.kind === 'door') {
        return this.hint.to === 'outside' ? 'E: go outside' : 'E: go inside';
      }
      if (this.hint.kind === 'lounge') {
        return `E: sit on ${this.hint.label}`;
      }
      const cfg = Config.TABLE_BY_ID[this.hint.tableId];
      const t = world.tables.get(cfg.id);
      return t.settings
        ? `E: join ${cfg.type} game · ${describeSettings(t.settings)}`
        : `E: sit & create ${cfg.type} game`;
    }
    return '';
  }
}

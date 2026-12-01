import { Config } from '../shared/config.js';
import { describeSettings } from '../shared/questions.js';
import { Sfx } from './sfx.js';

/** Glue: wires Net events -> World/UI, UI intents -> Net, and runs the frame loop. */
export class Game {
  constructor({ canvas, net, ui, input, world, renderer }) {
    Object.assign(this, { canvas, net, ui, input, world, renderer });
    this.last = 0;
    this.lastMoveSent = 0;
    this.savingProfile = false;
    this.hint = null;
    this.rafId = null;
  }

  start() {
    this._bindNet();
    this._bindUI();
    this.ui.showAuth();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.last = performance.now();
    });
    this.rafId = requestAnimationFrame((t) => {
      this.last = t;
      this._frame(t);
    });
  }

  _bindNet() {
    const { net, ui, world } = this;

    net.on('authOk', ({ profile, playerId, spawn }) => {
      world.start(playerId, spawn);
      world.setSelf(profile);
      ui.setProfile(profile);
      ui.hideAuth();
    });
    net.on('authError', ({ message }) => ui.setAuthError(message));
    net.on('loggedOut', () => {
      world.clear();
      ui.closeMatch();
      ui.closeCreate();
      ui.closeProfile();
      ui.showAuth();
    });

    net.on('profileUpdated', ({ profile }) => {
      const previousLevel = ui.profile ? ui.profile.level : null;
      world.setSelf(profile);
      ui.setProfile(profile);
      if (previousLevel !== null && profile.level > previousLevel) {
        ui.toast(`Level up! You are now level ${profile.level}`);
        Sfx.play('win');
      }
      if (this.savingProfile) {
        this.savingProfile = false;
        ui.closeProfile();
        ui.toast('Profile saved');
      }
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
    net.on('tables', (list) => {
      const wasSeated = !!world.mySeat;
      world.applyTables(list);
      const isSeated = !!world.mySeat;
      if (!wasSeated && isSeated) Sfx.play('sit');
      else if (wasSeated && !isSeated && !ui.isMatchOpen()) Sfx.play('stand');
      this._syncCreateDialog();
    });
    net.on('position', ({ x, y }) => world.setPosition(x, y));

    net.on('matchStart', (d) => ui.matchStart(d, world.playerId));
    net.on('matchQuestion', (d) => ui.matchQuestion(d));
    net.on('matchAnswered', (d) => ui.matchAnswered(d));
    net.on('matchRoundResult', (d) => ui.matchRoundResult(d));
    net.on('matchEnd', (d) => ui.matchEnd(d));
  }

  _bindUI() {
    const { net, ui, world } = this;
    ui.on('login', (d) => net.send('login', d));
    ui.on('register', (d) => net.send('register', d));
    ui.on('quickLogin', () => net.send('quickLogin'));
    ui.on('logout', () => net.send('logout'));
    ui.on('saveProfile', (d) => {
      this.savingProfile = true;
      net.send('updateProfile', d);
    });
    ui.on('createGame', (d) => net.send('configureTable', d));
    ui.on('cancelCreate', ({ isNew }) => {
      if (isNew) net.send('leaveSeat');
    });
    ui.on('editSettings', () => {
      const st = world.mySeatState();
      if (st && st.settings && st.hostId === world.playerId) ui.openCreate(st.settings);
    });
    ui.on('answer', ({ choice }) => net.send('answer', { choice }));
    ui.on('forfeit', () => net.send('leaveSeat'));
    ui.on('interact', () => this._interact());
  }

  _interact() {
    if (this.ui.isBlocking() || !this.world.active) return;
    if (this.world.mySeat) this.net.send('leaveSeat');
    else if (this.hint) this.net.send('sit', { tableId: this.hint.tableId, seat: this.hint.seat });
  }

  /** The host of a not-yet-configured table must create the game; keep the dialog in step with the server. */
  _syncCreateDialog() {
    const { world, ui } = this;
    const st = world.mySeatState();
    const isHost = !!st && !st.inMatch && st.hostId === world.playerId;
    if (isHost && !st.settings && !ui.isCreateOpen()) ui.openCreate(null);
    else if (ui.isCreateOpen() && (!isHost || (ui.isCreateNew() && st.settings))) ui.closeCreate();
  }

  _frame(t) {
    const dt = Math.min(Math.max(0, (t - this.last) / 1000), 0.05);
    this.last = t;
    this._update(dt, t);
    this.renderer.draw(this.world, { hint: this.hint, time: t });
    this.input.flush();
    this.rafId = requestAnimationFrame((n) => this._frame(n));
  }

  _update(dt, now) {
    const { world, ui, input, net } = this;
    ui.tick(now);
    if (!world.active) {
      this.hint = null;
      return;
    }

    const blocked = ui.isBlocking();
    if (blocked) input.clearAll();
    world.update(dt, blocked ? { x: 0, y: 0 } : input.axis());

    // Send position at a capped rate, only when it changed.
    if (world.moved && now - this.lastMoveSent >= 1000 / Config.NET.moveSendHz) {
      net.send('move', { x: world.me.x, y: world.me.y });
      this.lastMoveSent = now;
      world.moved = false;
    }

    const st = world.mySeatState();
    const inMatch = ui.isMatchOpen();
    this.hint = st || inMatch ? null : world.nearestSeat();
    ui.setPrompt(this._promptText(st, inMatch));
    ui.setSettingsButton(!!st && !st.inMatch && !!st.settings && st.hostId === world.playerId && !ui.isCreateOpen());

    if (blocked) return;
    const interact = input.consume('KeyE') || input.consume('Escape');
    if (interact) this._interact();
  }

  _promptText(st, inMatch) {
    const { world } = this;
    if (inMatch) return '';
    if (st) {
      if (!st.settings) return '';
      const cfg = Config.TABLE_BY_ID[world.mySeat.tableId];
      const filled = st.seats.filter(Boolean).length;
      return `Waiting for players ${filled}/${cfg.seats.length} · ${describeSettings(st.settings)} · E to stand up`;
    }
    if (this.hint) {
      const cfg = Config.TABLE_BY_ID[this.hint.tableId];
      const t = world.tables.get(cfg.id);
      return t.settings
        ? `E: join the ${cfg.type} game · ${describeSettings(t.settings)}`
        : `E: sit and create a ${cfg.type} game`;
    }
    return '';
  }
}

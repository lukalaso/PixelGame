import { Config } from '../shared/config.js';
import { Emitter } from '../shared/util.js';
import { Topics, poolFor, describeSettings } from '../shared/questions.js';
import { drawCharacterPreview } from './characterSprites.js';
import { Sfx } from './sfx.js';

const $ = (id) => document.getElementById(id);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text; // textContent only: names are user input
  return node;
}

/** Set a property only when it changed, so per-frame callers don't thrash the DOM. */
function setText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

/**
 * All DOM work lives here. Emits intent events (login, register, saveProfile, logout,
 * createGame, cancelCreate, editSettings, answer, forfeit, uiChanged) and knows nothing about the network.
 */
export class UI extends Emitter {
  constructor() {
    super();
    this.profile = null;
    this.authMode = 'login';
    this.match = null;
    this.pickedColor = Config.COLORS[0];
    this.pickedAvatar = Config.AVATARS[0];
    this.authAvatar = Config.AVATARS[0];
    this.toastTimer = null;
    this.create = { open: false, isNew: false, topics: new Set(), rounds: Config.MATCH.defaultRounds };
    this.lastTimerScale = '';
    this.lastPreviewKey = '';
    this._bindAuth();
    this._bindHud();
    this._bindProfile();
    this._bindCreate();
    this._bindMatch();
  }

  isBlocking() {
    return ['screen-auth', 'screen-profile', 'screen-create', 'screen-match'].some((id) => !$(id).hidden);
  }

  isAuthOpen() {
    return !$('screen-auth').hidden;
  }

  isMatchOpen() {
    return !$('screen-match').hidden;
  }

  isProfileOpen() {
    return !$('screen-profile').hidden;
  }

  // ---- auth -------------------------------------------------------------

  _bindAuth() {
    document.querySelectorAll('#auth-tabs button').forEach((b) =>
      b.addEventListener('click', () => this._setAuthMode(b.dataset.mode)),
    );
    document.querySelectorAll('#auth-avatars .avatar-choice').forEach((b) =>
      b.addEventListener('click', () => this._pickAuthAvatar(b.dataset.avatar)),
    );
    for (const id of ['auth-username', 'auth-password', 'auth-display']) {
      $(id).addEventListener('input', () => this.setAuthError(''));
    }
    $('auth-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.setAuthError('');
      this.emit(this.authMode, {
        username: $('auth-username').value,
        password: $('auth-password').value,
        displayName: $('auth-display').value,
        avatar: this.authAvatar,
      });
    });
    $('btn-quick-login').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.setAuthError('');
      this.emit('quickLogin', { avatar: this.authAvatar });
    });
    this._pickAuthAvatar(this.authAvatar);
    this._renderMiniPreviews();
    this._setAuthMode('login');
  }

  _pickAuthAvatar(avatar) {
    this.authAvatar = Config.AVATARS.includes(avatar) ? avatar : Config.AVATARS[0];
    document.querySelectorAll('#auth-avatars .avatar-choice').forEach((b) => {
      const active = b.dataset.avatar === this.authAvatar;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
  }

  _renderMiniPreviews() {
    document.querySelectorAll('#auth-avatars canvas.avatar-mini').forEach((c) => {
      drawCharacterPreview(c, c.dataset.preview, Config.COLORS[0], 0, false);
    });
    document.querySelectorAll('#profile-avatars canvas.avatar-mini').forEach((c) => {
      drawCharacterPreview(c, c.dataset.preview, this.pickedColor, 0, false);
    });
  }

  refreshPreviews() {
    this._renderMiniPreviews();
    this.lastPreviewKey = '';
  }

  _setAuthMode(mode) {
    this.authMode = mode;
    document.querySelectorAll('#auth-tabs button').forEach((b) => {
      const active = b.dataset.mode === mode;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    $('auth-display-row').hidden = mode !== 'register';
    $('auth-submit').textContent = mode === 'login' ? 'Log in' : 'Create account';
    this.setAuthError('');
  }

  setAuthError(msg) {
    $('auth-error').textContent = msg;
  }

  showAuth() {
    $('auth-password').value = '';
    $('screen-auth').hidden = false;
    $('hud').hidden = true;
    this.setAuthError('');
    this._renderMiniPreviews();
    $('auth-username').focus();
    this.emit('uiChanged');
  }

  hideAuth() {
    $('screen-auth').hidden = true;
    $('hud').hidden = false;
    this.emit('uiChanged');
  }

  // ---- HUD & profile ----------------------------------------------------

  _syncSfxButton() {
    $('sfx-label').textContent = Sfx.muted ? 'Off' : 'On';
    $('sfx-waves').hidden = Sfx.muted;
    $('sfx-mute').hidden = !Sfx.muted;
    $('btn-sfx').setAttribute('aria-pressed', String(!Sfx.muted));
  }

  toggleMute() {
    Sfx.toggleMute();
    this._syncSfxButton();
  }

  _bindHud() {
    this._syncSfxButton();
    $('btn-sfx').addEventListener('click', (e) => {
      this.toggleMute();
      e.currentTarget.blur();
    });
    $('btn-logout').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.emit('logout');
    });
    $('btn-profile').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.openProfile();
    });
    $('btn-settings').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.emit('editSettings');
    });
    $('hud-prompt').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.emit('interact');
    });
  }

  setPrompt(text) {
    const node = $('hud-prompt');
    const hasPrompt = text !== '';
    if (node.dataset.raw !== text) {
      node.dataset.raw = text;
      if (!hasPrompt) {
        node.replaceChildren();
      } else if (text.startsWith('E: ')) {
        node.replaceChildren(
          el('span', 'prompt-key', 'E'),
          el('span', 'prompt-text', text.slice(3)),
        );
      } else if (text.endsWith(' · E to stand up')) {
        node.replaceChildren(
          el('span', 'prompt-text', text.slice(0, -' · E to stand up'.length)),
          el('span', 'prompt-key', 'E'),
          el('span', 'prompt-text', 'stand up'),
        );
      } else {
        node.textContent = text;
      }
    }
    node.hidden = !hasPrompt;
    $('hud-help').hidden = hasPrompt;
  }

  setSettingsButton(visible) {
    if ($('btn-settings').hidden === visible) $('btn-settings').hidden = !visible;
  }

  toast(message) {
    const t = $('toast');
    t.textContent = message;
    t.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      t.hidden = true;
    }, 2800);
  }

  _bindProfile() {
    document.querySelectorAll('#profile-avatars .avatar-choice').forEach((b) =>
      b.addEventListener('click', () => this._pickAvatar(b.dataset.avatar)),
    );
    const box = $('profile-colors');
    Config.COLORS.forEach((c) => {
      const b = el('button', 'swatch');
      b.type = 'button';
      b.style.background = c;
      b.dataset.color = c;
      b.setAttribute('aria-label', 'Colour ' + c);
      b.addEventListener('click', () => this._pickColor(c));
      box.appendChild(b);
    });
    $('profile-display').addEventListener('input', () => this.setProfileError(''));
    $('btn-profile-close').addEventListener('click', () => this.closeProfile());
    $('profile-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.setProfileError('');
      this.emit('saveProfile', {
        displayName: $('profile-display').value,
        color: this.pickedColor,
        avatar: this.pickedAvatar,
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.isProfileOpen()) {
        e.stopPropagation();
        this.closeProfile();
      }
    });
  }

  _pickAvatar(avatar) {
    this.pickedAvatar = Config.AVATARS.includes(avatar) ? avatar : Config.AVATARS[0];
    document.querySelectorAll('#profile-avatars .avatar-choice').forEach((b) => {
      const active = b.dataset.avatar === this.pickedAvatar;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    this.lastPreviewKey = '';
  }

  _pickColor(color) {
    this.pickedColor = color;
    document.querySelectorAll('#profile-colors .swatch').forEach((b) =>
      b.classList.toggle('active', b.dataset.color === color),
    );
    this._renderMiniPreviews();
    this.lastPreviewKey = '';
  }

  setProfileError(msg) {
    $('profile-error').textContent = msg;
  }

  setProfile(profile) {
    this.profile = profile;
    $('hud-name').textContent = profile.displayName;
    $('hud-level').textContent = 'Lv ' + profile.level;
    $('hud-swatch').style.background = profile.color;
    const progress = profile.xp % 100;
    $('hud-xp-fill').style.width = `${progress}%`;

    const top = el('div', 'pstat-row');
    top.append(
      document.createTextNode(`@${profile.username} · Level ${profile.level} · `),
      el('span', 'pstat-xp', `${profile.xp} XP`),
    );
    const record = el('div', 'pstat-record');
    record.append(
      el('span', 'pstat-win', `${profile.wins} Wins`),
      document.createTextNode(' · '),
      el('span', 'pstat-loss', `${profile.losses} Losses`),
      document.createTextNode(' · '),
      el('span', 'pstat-draws', `${profile.draws} Draws`),
    );
    $('profile-stats').replaceChildren(top, record);
    $('profile-xp-fill').style.width = `${progress}%`;
    $('profile-xp-next').textContent = `${progress} / 100 XP to Level ${profile.level + 1}`;
  }

  openProfile() {
    if (!this.profile) return;
    $('profile-display').value = this.profile.displayName;
    this._pickAvatar(this.profile.avatar || Config.AVATARS[0]);
    this._pickColor(this.profile.color);
    this.setProfileError('');
    $('screen-profile').hidden = false;
    $('profile-display').focus();
    this.emit('uiChanged');
  }

  closeProfile() {
    $('screen-profile').hidden = true;
    this.setProfileError('');
    this.emit('uiChanged');
  }

  // ---- create / edit game -----------------------------------------------

  _bindCreate() {
    const chips = $('topic-chips');
    for (const [id, label] of Object.entries(Topics)) {
      const b = el('button', 'chip');
      b.type = 'button';
      b.dataset.topic = id;
      b.addEventListener('click', () => {
        const t = this.create.topics;
        if (t.has(id)) t.delete(id);
        else t.add(id);
        this._refreshCreate();
      });
      b.dataset.label = label;
      chips.appendChild(b);
    }
    const rounds = $('round-options');
    for (const r of Config.MATCH.roundOptions) {
      const b = el('button', 'chip', String(r));
      b.type = 'button';
      b.dataset.rounds = String(r);
      b.addEventListener('click', () => {
        this.create.rounds = r;
        this._refreshCreate();
      });
      rounds.appendChild(b);
    }
    $('btn-topics-all').addEventListener('click', () => {
      const all = Object.keys(Topics);
      const t = this.create.topics;
      if (all.every((id) => t.has(id))) t.clear();
      else all.forEach((id) => t.add(id));
      this._refreshCreate();
    });
    $('btn-create-confirm').addEventListener('click', () => this._confirmCreate());
    $('btn-create-cancel').addEventListener('click', () => this._cancelCreate());
    document.addEventListener('keydown', (e) => {
      if (!this.create.open) return;
      if (e.code === 'Escape') {
        e.stopPropagation();
        this._cancelCreate();
      } else if (e.code === 'Enter' && !$('btn-create-confirm').disabled) {
        e.preventDefault();
        this._confirmCreate();
      }
    });
  }

  isCreateOpen() {
    return this.create.open;
  }

  isCreateNew() {
    return this.create.isNew;
  }

  openCreate(settings) {
    const s = settings || { topics: Object.keys(Topics), rounds: Config.MATCH.defaultRounds };
    this.create = { open: true, isNew: !settings, topics: new Set(s.topics), rounds: s.rounds };
    $('create-title').textContent = settings ? 'Game settings' : 'Create game';
    $('btn-create-confirm').textContent = settings ? 'Save' : 'Create game';
    $('btn-create-confirm').disabled = false;
    $('screen-create').hidden = false;
    this._refreshCreate();
    this.emit('uiChanged');
  }

  closeCreate() {
    this.create.open = false;
    $('screen-create').hidden = true;
    this.emit('uiChanged');
  }

  resetCreateBusy() {
    $('btn-create-confirm').disabled = false;
    this._refreshCreate();
  }

  _refreshCreate() {
    const c = this.create;
    for (const chip of $('topic-chips').children) {
      const id = chip.dataset.topic;
      const count = poolFor([id]).length;
      chip.textContent = `${chip.dataset.label} (${count})`;
      chip.classList.toggle('active', c.topics.has(id));
      chip.setAttribute('aria-pressed', String(c.topics.has(id)));
    }
    const pool = poolFor([...c.topics]).length;
    const allowed = Config.MATCH.roundOptions.filter((r) => r <= pool);
    if (!allowed.includes(c.rounds)) c.rounds = allowed.length ? allowed[allowed.length - 1] : c.rounds;
    for (const b of $('round-options').children) {
      const r = Number(b.dataset.rounds);
      b.disabled = !allowed.includes(r);
      b.classList.toggle('active', r === c.rounds && !b.disabled);
    }
    $('btn-create-confirm').disabled = pool === 0;
    $('create-info').textContent = pool === 0
      ? 'Pick at least one topic.'
      : `${pool} questions available. This game will use ${Math.min(c.rounds, pool)}.`;
  }

  _confirmCreate() {
    const c = this.create;
    this.emit('createGame', { topics: [...c.topics], rounds: c.rounds });
    if (c.isNew) $('btn-create-confirm').disabled = true;
    else this.closeCreate();
  }

  _cancelCreate() {
    const isNew = this.create.isNew;
    this.closeCreate();
    this.emit('cancelCreate', { isNew });
  }

  // ---- match ------------------------------------------------------------

  _bindMatch() {
    $('btn-forfeit').addEventListener('click', () => {
      const m = this.match;
      $('forfeit-warning').textContent = m && m.type === '2v2'
        ? 'Leave? Cancels match (loss for you).'
        : 'Leave & forfeit?';
      $('btn-forfeit').hidden = true;
      $('forfeit-confirm').hidden = false;
    });
    $('btn-forfeit-no').addEventListener('click', () => this._resetForfeitConfirm());
    $('btn-forfeit-yes').addEventListener('click', () => {
      this._resetForfeitConfirm();
      this.emit('forfeit');
    });
    $('btn-match-close').addEventListener('click', () => this.closeMatch());
    document.addEventListener('keydown', (e) => {
      const m = this.match;
      if (!m || m.phase !== 'question') return;
      if (/^(Digit|Numpad)[1-4]$/.test(e.code)) {
        this._answer(Number(e.code.slice(-1)) - 1);
      }
    });
  }

  _resetForfeitConfirm(hideButton = false) {
    $('forfeit-confirm').hidden = true;
    $('btn-forfeit').hidden = hideButton;
  }

  matchStart(data, myId) {
    this.closeCreate();
    this.closeProfile();
    const players = new Map(data.players.map((p) => [p.id, p]));
    const me = players.get(myId);
    this.match = {
      id: data.matchId,
      type: data.type,
      myId,
      myTeam: me.team,
      players,
      total: data.totalRounds,
      phase: 'countdown',
      endsAt: performance.now() + data.countdownMs,
      durationMs: data.countdownMs,
      answered: false,
      answeredCount: 0,
    };
    $('screen-match').hidden = false;
    $('match-end').hidden = true;
    this._resetForfeitConfirm(false);
    $('match-round').textContent = 'Get ready';
    $('match-topics').textContent = describeSettings({ topics: data.topics, rounds: data.totalRounds });
    $('match-question').textContent = 'The match is about to begin!';
    $('match-options').replaceChildren();
    $('match-status').textContent = '';
    this._renderTeam('left', data.players.filter((p) => p.team === me.team));
    this._renderTeam('right', data.players.filter((p) => p.team !== me.team));
    this._setScore({ A: 0, B: 0 });
    this.lastTimerScale = '';
    $('timer-fill').style.transform = 'scaleX(1)';
    this.emit('uiChanged');
  }

  _renderTeam(side, players) {
    const box = $('names-' + side);
    box.replaceChildren();
    for (const p of players) {
      const span = el('span', 'pname');
      span.dataset.id = p.id;
      span.style.setProperty('--player', p.color);
      span.appendChild(el('span', 'pname-dot'));
      span.appendChild(document.createTextNode(p.name));
      span.appendChild(el('i', 'mark'));
      box.appendChild(span);
    }
  }

  _setScore(score) {
    const m = this.match;
    $('score-left').textContent = score[m.myTeam];
    $('score-right').textContent = score[m.myTeam === 'A' ? 'B' : 'A'];
  }

  _pnode(id) {
    return document.querySelector(`.pname[data-id="${CSS.escape(id)}"]`);
  }

  matchQuestion(data) {
    const m = this.match;
    if (!m) return;
    Object.assign(m, {
      phase: 'question',
      endsAt: performance.now() + data.durationMs,
      durationMs: data.durationMs,
      answered: false,
      answeredCount: 0,
    });
    document.querySelectorAll('.pname').forEach((n) => n.classList.remove('answered', 'right', 'wrong'));
    $('match-round').textContent = `Question ${data.round} of ${data.total}`;
    $('match-question').textContent = data.question.text;
    $('match-status').textContent = 'Pick an answer (keys 1-4)';
    $('timer-fill').classList.remove('urgent');
    Sfx.play('question');

    const box = $('match-options');
    box.replaceChildren();
    data.question.options.forEach((text, i) => {
      const b = el('button', 'option');
      b.type = 'button';
      b.dataset.label = text;
      b.appendChild(el('span', 'key', String(i + 1)));
      b.appendChild(document.createTextNode(text));
      b.addEventListener('click', () => this._answer(i));
      box.appendChild(b);
    });
  }

  _answer(choice) {
    const m = this.match;
    if (!m || m.phase !== 'question' || m.answered) return;
    m.answered = true;
    const buttons = $('match-options').children;
    for (const b of buttons) b.disabled = true;
    if (buttons[choice]) buttons[choice].classList.add('selected');
    $('match-status').textContent = 'Locked in. Waiting for the others…';
    Sfx.play('lock');
    this.emit('answer', { choice });
  }

  matchAnswered({ playerId }) {
    const m = this.match;
    if (!m) return;
    m.answeredCount++;
    const node = this._pnode(playerId);
    if (node) node.classList.add('answered');
    if (m.answered) {
      $('match-status').textContent = `Locked in. Waiting for the others… (${m.answeredCount}/${m.players.size})`;
    }
  }

  matchRoundResult(data) {
    const m = this.match;
    if (!m) return;
    Object.assign(m, { phase: 'result', endsAt: performance.now() + data.resultMs, durationMs: data.resultMs });
    const buttons = [...$('match-options').children];
    buttons.forEach((b) => { b.disabled = true; });
    if (buttons[data.correctIndex]) buttons[data.correctIndex].classList.add('correct');

    for (const r of data.results) {
      const node = this._pnode(r.playerId);
      if (node) {
        node.classList.remove('answered');
        node.classList.add(r.correct ? 'right' : 'wrong');
      }
    }
    const mine = data.results.find((r) => r.playerId === m.myId);
    if (mine && mine.choice !== null && !mine.correct && buttons[mine.choice]) {
      buttons[mine.choice].classList.add('wrong');
    }
    $('timer-fill').classList.remove('urgent');
    if (mine && mine.correct) Sfx.play('correct');
    else Sfx.play('wrong');
    const answerText = buttons[data.correctIndex]?.dataset.label;
    const reveal = answerText ? ` The answer: ${answerText}` : '';
    $('match-status').textContent = !mine || mine.choice === null
      ? `Time is up. No answer from you.${reveal}`
      : mine.correct
        ? 'Correct!'
        : `Not quite.${reveal}`;
    this._setScore(data.score);
  }

  matchEnd(data) {
    const m = this.match;
    if (!m) return;
    m.phase = 'ended';
    this._setScore(data.score);
    const mine = data.results.find((r) => r.playerId === m.myId);
    const titles = { win: 'Victory!', loss: 'Defeat', draw: 'Draw', noContest: 'Match cancelled' };
    $('end-title').textContent = titles[mine.outcome];
    $('end-title').dataset.outcome = mine.outcome;
    $('end-detail').textContent = this._endDetail(data, mine);
    $('end-xp').textContent = `+${mine.xp} XP`;
    Sfx.play(mine.outcome === 'win' ? 'win' : mine.outcome === 'loss' ? 'loss' : 'click');

    const board = $('end-board');
    board.replaceChildren();
    for (const team of [m.myTeam, m.myTeam === 'A' ? 'B' : 'A']) {
      const group = el('div', 'board-team');
      group.appendChild(
        el('div', 'board-head', team === m.myTeam ? `Your team · ${data.score[team]}` : `Opponents · ${data.score[team]}`),
      );
      for (const r of data.results.filter((x) => x.team === team)) {
        group.appendChild(el('div', 'board-row', `${r.name}: ${r.correct} correct`));
      }
      board.appendChild(group);
    }
    this._resetForfeitConfirm(true);
    $('match-end').hidden = false;
  }

  _endDetail(data, mine) {
    if (data.reason === 'left') {
      if (mine.outcome === 'noContest') {
        return 'A player left, so this match does not count for anyone. You keep the XP for your correct answers.';
      }
      if (mine.outcome === 'win') return 'Your opponent left the match.';
      return 'You left the match.';
    }
    if (mine.outcome === 'draw') return 'Same score and same speed. A draw!';
    return data.tiebreak ? 'Same score, decided by faster answers.' : 'Most correct answers wins.';
  }

  closeMatch() {
    this.match = null;
    this._resetForfeitConfirm(false);
    $('screen-match').hidden = true;
    this.emit('uiChanged');
  }

  /** Called every frame: drains the timer bar and animates the profile character preview. */
  tick(now) {
    if (this.isProfileOpen()) {
      const step = Math.floor(now / 420) % 6;
      const frame = step === 1 ? 1 : step === 3 ? 2 : 0;
      const blink = (now % 3200) < 150;
      const key = `${this.pickedAvatar}|${this.pickedColor}|${frame}|${blink}`;
      if (key !== this.lastPreviewKey) {
        this.lastPreviewKey = key;
        drawCharacterPreview($('profile-preview'), this.pickedAvatar, this.pickedColor, frame, blink);
      }
    }

    const m = this.match;
    if (!m || m.phase === 'ended') return;
    const left = Math.max(0, m.endsAt - now);
    const ratio = (left / Math.max(1, m.durationMs)).toFixed(3);
    if (ratio !== this.lastTimerScale) {
      this.lastTimerScale = ratio;
      $('timer-fill').style.transform = `scaleX(${ratio})`;
    }
    const secs = Math.ceil(left / 1000);
    setText($('timer-text'), m.phase === 'countdown' ? `Starting in ${secs}…` : secs + 's');
    $('timer-fill').classList.toggle('urgent', m.phase === 'question' && secs <= 4);
  }
}

import { Config } from './shared/config.js';
import { GameServer } from './server/server.js';
import { Net, MockTransport } from './client/net.js';
import { Input } from './client/input.js';
import { World } from './client/world.js';
import { Camera } from './client/camera.js';
import { ParticlePool } from './client/particles.js';
import { GrassTrails } from './client/trails.js';
import { Assets } from './client/assets.js';
import { clearCharacterSpriteCache } from './client/characterSprites.js';
import { Renderer } from './client/renderer.js';
import { UI } from './client/ui.js';
import { Game } from './client/game.js';

window.addEventListener('DOMContentLoaded', () => {
  // Swap this block for a WebSocketTransport when a real backend exists.
  const server = new GameServer(window.localStorage);
  Net.init(new MockTransport(server, Config.NET.latencyMs));

  const canvas = document.getElementById('game');
  const camera = new Camera();
  const particles = new ParticlePool(180);
  const trails = new GrassTrails(260);
  const renderer = new Renderer(canvas, camera, particles, trails);
  const ui = new UI();
  const game = new Game({
    canvas,
    net: Net,
    ui,
    input: new Input(),
    world: new World(),
    renderer,
    camera,
    particles,
    trails,
  });
  game.start();

  // Optional external sprites load in the background; floor & character sprites refresh once ready.
  Assets.load(Config.ASSETS).then(() => {
    clearCharacterSpriteCache();
    renderer.rebuildFloor();
    ui.refreshPreviews();
  });
});
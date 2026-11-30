import { Config } from './shared/config.js';
import { GameServer } from './server/server.js';
import { Net, MockTransport } from './client/net.js';
import { Input } from './client/input.js';
import { World } from './client/world.js';
import { Assets } from './client/assets.js';
import { Renderer } from './client/renderer.js';
import { UI } from './client/ui.js';
import { Game } from './client/game.js';

window.addEventListener('DOMContentLoaded', () => {
  // Swap this block for a WebSocketTransport when a real backend exists.
  const server = new GameServer(window.localStorage);
  Net.init(new MockTransport(server, Config.NET.latencyMs));

  const canvas = document.getElementById('game');
  const renderer = new Renderer(canvas);
  const game = new Game({
    canvas,
    net: Net,
    ui: new UI(),
    input: new Input(),
    world: new World(),
    renderer,
  });
  game.start();

  // Sprites load in the background; the floor is repainted once they are ready.
  Assets.load(Config.ASSETS).then(() => renderer.rebuildFloor());
});
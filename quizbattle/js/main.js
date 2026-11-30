(function (QB) {
  'use strict';

  window.addEventListener('DOMContentLoaded', () => {
    // Swap this block for a WebSocketTransport when a real backend exists.
    const server = new QB.GameServer(window.localStorage);
    QB.Net.init(new QB.MockTransport(server, QB.Config.NET.latencyMs));

    const canvas = document.getElementById('game');
    const renderer = new QB.Renderer(canvas);
    const game = new QB.Game({
      canvas,
      net: QB.Net,
      ui: new QB.UI(),
      input: new QB.Input(),
      world: new QB.World(),
      renderer,
    });
    game.start();

    // Sprites load in the background; the floor is repainted once they are ready.
    QB.Assets.load(QB.Config.ASSETS).then(() => renderer.rebuildFloor());
  });
})(window.QB = window.QB || {});
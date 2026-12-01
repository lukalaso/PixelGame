# Quiz Battle Lobby

A pixel-art multiplayer quiz lobby game where players walk around tables, customize their profile, and battle in 1v1 or 2v2 trivia matches.

## Running locally
```bash
npm install
npm run dev
```
Then open `http://localhost:3000`.

Run syntax checks and the automated game-rule tests:
```bash
npm run lint
npm test
```

Questions live in `js/shared/questions.js` (20 per topic). To add one, append an entry with a unique `id`, a `topic`, the `options` and the index of the correct `answer`; `npm test` checks that the bank is well formed.

## How it plays
- Register or log in (accounts persist in `localStorage`), edit your display name and colour.
- Walk with **WASD** / **arrow keys** and press **E** at a seat. The first person to sit at an empty table becomes host and configures topics and question count.
- 1v1 tables have 2 seats, 2v2 tables have 4. Matches start when all seats are filled; bots join open games when a human is waiting.
- **Winner = most correct answers** (team score = sum of members' correct answers). Ties break by faster total correct answer time; still tied is a draw.
- **Leaving:** in 1v1 the leaver loses and the opponent wins. In 2v2 the match is cancelled with no win/loss for the other three players (they keep XP for correct answers); the leaver takes a loss. Leaving before the first question costs nothing.

## Project structure
```text
index.html          App shell & overlays
style.css           Pixel UI styling
server.js           Express static server (port 3000)
package.json        npm scripts & dependencies
tests/              Node test suite (match rules, accounts, bots, server flow)
fonts/              Bundled Pixelify Sans & Press Start 2P fonts
assets/             Optional pixel-art PNG sprites (falls back to shapes)
js/
  main.js           ES module client entry point
  shared/           Config, math/util, collision physics, question bank
  server/           AccountStore, Match rules, BotController, GameServer
  client/           Net transport, Input, World, Assets, Renderer, UI, Game
```

## Going online later
1. Implement a `WebSocketTransport` with the same interface as `MockTransport` (`connect`, `send`, `close`, `onMessage`) and pass it to `Net.init()` in `js/main.js`.
2. Import `GameServer` directly in Node behind a WebSocket server (all `shared/` and `server/` files are standard ES modules) and swap `AccountStore` for a real database with `bcrypt`/`argon2` password hashing.


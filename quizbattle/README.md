# Quiz Battle Lobby (prototype)

Open `index.html` in a browser. No build step, no server needed.

## How it plays
- Register or log in (accounts live in localStorage), edit display name and colour.
- Walk with WASD/arrows, press **E** at a seat. The first person to sit at an empty table becomes the host and creates the game: pick one, several or all topics and the number of questions. Others can join once it's created, and the host can change settings while waiting.
- 1v1 tables have 2 seats, 2v2 tables have 4. The match starts when every seat is filled. Bots join any created game where a human is waiting, so you can test alone.
- **Winner = most correct answers** (a team's score is the sum of its members' correct answers). If tied, the team with the faster total answer time wins; still tied is a draw.
- **Leaving:** in 1v1 the leaver loses and the opponent wins. In 2v2 the match is cancelled with no win/loss for the other three players (they keep XP for their correct answers); the leaver takes a loss. Leaving before the first question costs nothing.

## Structure
```
js/shared/   config, util, question bank + topics (used by server and client)
js/server/   accounts, match rules, bots, GameServer (authoritative, message-based)
js/client/   net (transport), input, world model, renderer, ui (DOM), game (glue)
fonts/       Pixelify Sans + Press Start 2P (bundled, work offline)
```
The client never touches server state. All communication is `{type, data}` messages
(see `server.js` `handle()` and the `net.on(...)` calls in `client/game.js`).
Player positions go out as deltas (only players that changed), tables only when they change.

## Adding content
- Questions and topics: `js/shared/questions.js` (add a topic to `QB.Topics`, tag questions with its id).

## Going online later
1. Write a `WebSocketTransport` with the same methods as `MockTransport` and pass it to `Net.init()` in `main.js`.
2. Run `GameServer` in Node behind a WebSocket (convert the `QB` globals to modules), swap `AccountStore` for a database with real password hashing.

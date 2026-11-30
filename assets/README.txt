Drop PNG sprites here. Any missing file is skipped (a flat shape is drawn instead).
Names and sizes (see ASSETS in js/shared/config.js):

floor_tile.png  32x32   tiled over the lobby floor
rug.png         192x192 spawn-area rug
table_1v1.png   60x44
table_2v2.png   60x76
chair.png       ~18x18  drawn on every seat
player.png      ~20x24  feet at the bottom edge; a colour bar under it shows the player's colour

Use transparent PNGs, pixel art at 1x. Add new sprites by adding a line to ASSETS and a QB.Assets.get('key') call in js/client/renderer.js.

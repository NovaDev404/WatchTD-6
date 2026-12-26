# WatchTD 6 — native map build

This rebuild replaces the old procedural canvas map with a native, scrollable image map. This version uses the supplied 765 × 510 map artwork and collision mask in `assets/bip-6/`. The route in `scripts/build-map-data.mjs` is tailored to these images.

Amazfit Bip 6 / Zepp OS 3.0 tower-defence prototype. The map is now a `widget.IMG` inside a native `widget.VIEW_CONTAINER`; the watch handles map panning and clipping. No canvas is used for the map, actors, or game UI.

## Map assets

Place these files in `assets/bip-6/` (the target-specific asset directory for the `bip-6` key in `app.json`):

- `base_map.png`: the visual map, 765 × 510 px.
- `collision_map.png`: a same-size PNG using these exact solid colours:
  - white (`#FFFFFF`): visible balloon path; no tower placement.
  - black (`#000000`): buildable ground.
  - red (`#FF0000`): foliage; no tower placement.
  - yellow (`#FFFF00`): hidden path; balloons continue moving here but their sprites are hidden and towers cannot target them.

The included PNGs are the supplied map artwork and collision mask. Keep their dimensions aligned if you replace either image.

The build script reads `assets/bip-6/collision_map.png`, classifies the four colours, downsamples it to a 2-pixel collision grid, and creates a compact RLE lookup table. The balloon route is an explicit ordered centreline because this map contains two loop-backs and junctions; automatic skeleton tracing would choose ambiguous branches. The build validates the ordered route against the white/yellow mask. The watch does not decode a PNG or read mask pixels during gameplay.

Requirements for `collision_map.png`:

- 8-bit, non-interlaced PNG (RGB or RGBA is recommended).
- The white and yellow road areas must be connected wherever the configured route travels.
- The yellow entrance must connect to the white road; it is used as the hidden spawn section.
- Keep the route colours opaque and close to the four specified colours; anti-aliased edges are classified by nearest colour. Other image regions should be solid black if tower placement should be allowed there.
- The ordered route is specific to this supplied map. If you change the road layout, update `ROUTE_WAYPOINTS` in `scripts/build-map-data.mjs`; the build will reject waypoints that leave the white/yellow road.

## Build and install

```sh
npm install
npm run build
npm run preview
```

`npm run build` regenerates `page/map-data.js` from `assets/bip-6/collision_map.png` before running Zeus.

## Controls

- Drag the map to pan. Native `VIEW_CONTAINER` scrolling handles this.
- `−` / `+` changes map zoom while keeping the current centre.
- `MONKEYS` opens the tower picker.
- Choose a tower, then tap a black area to place it.
- White, red, and yellow collision areas reject placement.
- Balloons start just outside the left edge at the yellow entrance. They stay hidden under the yellow foliage section, appear when they reach the white road, and then follow this exact sequence: first junction right → loop around and return → down → second junction down → lower loop around and return → right → right-side loop → bottom exit.
- Balloon sprites are hidden on yellow cells and before the white-road reveal point; their path progress continues underneath the foliage.
- Towers do not target balloons while they are hidden beneath yellow foliage.
- `START`, `PAUSE`, `RESUME`, `NEXT ROUND`, and `RETRY` control waves.

## Rendering architecture

- `VIEW_CONTAINER` clips and scrolls the map natively. Its initial offset `(0, 0)` matches the old camera at `x = -50`, `y = 0`; a 50 px green content gutter preserves the original left-edge entrance without negative child coordinates.
- `IMG` displays `base_map.png` and native `IMG` child widgets display towers, balloons and projectiles.
- UI uses basic `TEXT` and `FILL_RECT` widgets.
- `collision_map.png` is build-time input only; it is not displayed on the watch. Both map PNGs live in `assets/bip-6/` so Zepp resolves the visual map from the correct device-specific asset directory.
- `page/index.js` does not create or draw to a canvas.

The project still uses placeholder tower/balloon graphics and simplified tower-defence logic. The map collision lookup is sampled on a 2 px grid (383 × 255 for the supplied 765 × 510 map); tower placement checks the tower footprint rather than just its centre. The explicit route waypoints live in `scripts/build-map-data.mjs` and are rounded at corners before being emitted to `page/map-data.js`. It is not an official Bloons TD 6 port.

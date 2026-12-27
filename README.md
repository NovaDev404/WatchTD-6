# WatchTD 6

A small tower-defence game for the **Amazfit Bip 6**, built with **Zepp OS 3.0**.

<details>
<summary>Project status</summary>

- App version: **1.1.0** (version code **6**)
- Target: Amazfit Bip 6
- Runtime: Zepp OS 3.0
- This is an independent tower-defence project, not an official Bloons TD 6 port.

</details>

## Features

- Native image-based map displayed inside a clipped viewport.
- Two-axis map panning with bounds clamped to the map edges.
- Zoom controls that keep the map centred where possible.
- Collision-map-based tower placement.
- Tower catalogue with **Dart Monkey** and **Tack Shooter**.
- Dart Monkey fires homing darts at visible balloons.
- Tack Shooter fires eight tacks in evenly spaced directions.
- Selected towers display a range circle.
- Tower range scales with map zoom.
- Balloon waves, money, lives, round display, pause/resume, next-round and retry controls.
- Native Zepp UI widgets for the map, actors and interface; the map and actors are not drawn on a canvas.

## Tower details

| Tower | Cost | Range |
|---|---:|---:|
| Dart Monkey | $200 | 32 units |
| Tack Shooter | $280 | 23 units |

Range is stored in game units. At the calibrated 1× map zoom, one range unit corresponds to **2.5 source-map pixels**. The displayed range is multiplied by the current map zoom, so the circle and targeting distance remain consistent as the map is zoomed.

Tower definitions are in `page/index.js` in the `TOWER_TYPES` array. The shared conversion is handled by `towerRangePx()`.

## Map assets

The map assets are stored in `assets/bip-6/`, the device-specific asset directory for the `bip-6` target.

- `base_map.png`: visual map artwork (765 × 510 px).
- `collision_map.png`: matching collision mask.
- `dart_monkey.png`: Dart Monkey tower sprite.
- `tack_shooter.png`: Tack Shooter tower sprite.
- `dart.png`: Dart projectile sprite.
- `tack.png`: Tack projectile sprite.

Keep the visual map and collision mask at matching dimensions if replacing either image.

### Collision mask colours

The collision mask uses these solid colours:

| Colour | Meaning | Tower placement |
|---|---|---|
| White (`#FFFFFF`) | Visible balloon path | Blocked |
| Black (`#000000`) | Buildable ground | Allowed, subject to tower footprint |
| Red (`#FF0000`) | Foliage | Blocked |
| Yellow (`#FFFF00`) | Hidden path beneath foliage | Blocked |

The yellow entrance is part of the balloon route. Balloons travel along it while hidden, then become visible on the white path. Towers cannot target balloons while they are hidden beneath the yellow foliage.

### Collision data generation

The build script reads `assets/bip-6/collision_map.png`, classifies the four colours, downsamples the mask to a 2-pixel collision grid, and generates a compact run-length-encoded lookup table in `page/map-data.js`.

The balloon route is an explicit ordered centreline in `scripts/build-map-data.mjs`. This map contains loop-backs and junctions, so automatic skeleton tracing could select ambiguous branches. The build validates the route against the white/yellow road mask.

Collision PNG requirements:

- 8-bit, non-interlaced PNG (RGB or RGBA recommended).
- White and yellow road regions must connect wherever the route travels.
- The yellow entrance must connect to the white road.
- Keep route colours opaque. Anti-aliased edges are classified by nearest colour.
- If the road layout changes, update `ROUTE_WAYPOINTS` in `scripts/build-map-data.mjs`; the build rejects route points outside the white/yellow path.

The watch decodes the generated collision lookup at runtime. It does not decode the source collision PNG during gameplay.

## Controls

- **Drag** the map to pan horizontally and vertically.
- **− / +** adjusts map zoom.
- **MONKEYS** opens the tower catalogue.
- Select a tower, then tap a buildable black area to place it.
- Select a placed tower to view its range circle.
- **START** begins a wave.
- **PAUSE / RESUME** controls an active wave.
- **NEXT ROUND** advances after a wave is cleared.
- **RETRY** restarts after the game ends.
- The right-swipe system gesture is blocked while the game is open; use the in-game exit control in the tower menu to leave the app.

## Rendering and game architecture

- `VIEW_CONTAINER` clips the map to the gameplay viewport.
- A native `IMG` widget displays `base_map.png`.
- Native `IMG` widgets display tower, balloon and projectile sprites.
- A separate overlay container displays the selected tower's range circle.
- Native `TEXT` and `FILL_RECT` widgets provide the HUD, buttons and menus.
- `collision_map.png` is build-time input; it is not displayed on the watch.
- Map panning and zoom are managed in `page/index.js`, with map offsets clamped to the scaled image bounds.

## Build and preview

Requirements: Node.js and the Zepp OS Zeus CLI dependency.

```sh
npm install
npm run build
npm run preview
```

The build script regenerates `page/map-data.js` from the collision mask before running Zeus.

To preview locally with the Zeus CLI, you can also run:

```sh
npx zeus preview --local
```

## Project structure

```text
assets/
  bip-6/
    base_map.png
    collision_map.png
    dart_monkey.png
    tack_shooter.png
    dart.png
    tack.png
page/
  index.js
  map-data.js       # Generated by the build script
scripts/
  build-map-data.mjs
app.json
package.json
```

## Disclaimer

WatchTD 6 is an independent fan-made tower-defence project. It is not affiliated with, endorsed by, or an official port of Bloons TD 6 or its creators.

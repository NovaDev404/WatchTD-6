import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ASSETS = path.join(ROOT, 'assets', 'bip-6')
const OUTPUT = path.join(ROOT, 'page', 'map-data.js')
const GAME_MAP_OUTPUT = path.join(ROOT, 'page', 'game-map-data.js')
const CELL = 2

// Centreline points traced from the medial axis of collision_map.png.
// They preserve the intended travel order while keeping balloons centred on
// the visible road, including the wider curves around each loop.
const ROUTE_WAYPOINTS = [
  [-24, 213],
  [363, 213],
  [375.648, 205.0629],
  [381.0629, 194],
  [383.9604, 180],
  [384.7809, 170],
  [381.9161, 157],
  [383.8834, 120],
  [375.0839, 107.7156],
  [367, 102.1515],
  [345, 94.9161],
  [323, 99.0839],
  [299, 95.1166],
  [277, 95.1166],
  [266, 98.9557],
  [257.7809, 106.0396],
  [250.8322, 141],
  [256.3077, 210.0839],
  [252.9161, 223],
  [253.9371, 301],
  [256.7599, 332],
  [255.6876, 368],
  [251.627, 382.0629],
  [236, 395.8834],
  [200, 408.0629],
  [152, 404.4406],
  [139.9371, 397.0629],
  [131.2494, 385],
  [126.8135, 333],
  [134.4103, 309],
  [142.9371, 298.9557],
  [167, 289.8531],
  [201, 290.9371],
  [222, 294.0839],
  [259, 291.9161],
  [394, 293.8625],
  [469, 287.627],
  [483.1469, 279.8834],
  [487.6667, 271],
  [488.0396, 255],
  [493.4033, 225],
  [491.0396, 194],
  [496.9557, 179.9371],
  [514, 170.5594],
  [526, 169.2751],
  [551, 170.3333],
  [569.0629, 179.3124],
  [572.648, 184],
  [577.8834, 202],
  [578.5991, 262],
  [575.4476, 295],
  [575.8834, 333],
  [569.627, 350],
  [553, 363.2797],
  [541, 365.9604],
  [516, 366.0443],
  [481, 361.0536],
  [462, 366.3683],
  [377, 365.9557],
  [351.1562, 377.352],
  [348.1166, 385],
  [342.8625, 442],
  [337.9371, 458],
  [341.1469, 490],
  [340, 530]
]
const ROUTE_REVEAL_X = 36

function paeth(a, b, c) {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
}

function readPng(file) {
  const input = fs.readFileSync(file)
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  if (input.length < 33 || !input.subarray(0, 8).equals(signature)) {
    throw new Error(`${path.basename(file)} is not a valid PNG`)
  }

  let width = 0
  let height = 0
  let bitDepth = 0
  let colorType = 0
  let interlace = 0
  let palette = null
  let transparency = null
  const compressed = []

  for (let offset = 8; offset < input.length;) {
    const length = input.readUInt32BE(offset)
    const type = input.toString('ascii', offset + 4, offset + 8)
    const dataStart = offset + 8
    const dataEnd = dataStart + length
    if (dataEnd + 4 > input.length) throw new Error('PNG chunk is truncated')
    const data = input.subarray(dataStart, dataEnd)

    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      bitDepth = data[8]
      colorType = data[9]
      interlace = data[12]
    } else if (type === 'PLTE') {
      palette = Buffer.from(data)
    } else if (type === 'tRNS') {
      transparency = Buffer.from(data)
    } else if (type === 'IDAT') {
      compressed.push(data)
    } else if (type === 'IEND') {
      break
    }
    offset = dataEnd + 4
  }

  if (!width || !height) throw new Error('PNG has invalid dimensions')
  if (bitDepth !== 8) throw new Error(`Only 8-bit PNGs are supported (found bit depth ${bitDepth})`)
  if (interlace !== 0) throw new Error('Interlaced PNGs are not supported; export as non-interlaced PNG')

  const channelsByType = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }
  const channels = channelsByType[colorType]
  if (!channels) throw new Error(`Unsupported PNG colour type ${colorType}`)
  if (colorType === 3 && !palette) throw new Error('Indexed PNG has no palette')

  const stride = width * channels
  const inflated = zlib.inflateSync(Buffer.concat(compressed))
  const raw = Buffer.alloc(stride * height)
  let inputOffset = 0

  for (let y = 0; y < height; y += 1) {
    const filter = inflated[inputOffset++]
    const rowOffset = y * stride
    const priorOffset = rowOffset - stride
    for (let x = 0; x < stride; x += 1) {
      const value = inflated[inputOffset++]
      const left = x >= channels ? raw[rowOffset + x - channels] : 0
      const up = y > 0 ? raw[priorOffset + x] : 0
      const upLeft = y > 0 && x >= channels ? raw[priorOffset + x - channels] : 0
      let predictor = 0
      if (filter === 1) predictor = left
      else if (filter === 2) predictor = up
      else if (filter === 3) predictor = Math.floor((left + up) / 2)
      else if (filter === 4) predictor = paeth(left, up, upLeft)
      else if (filter !== 0) throw new Error(`Unsupported PNG filter ${filter}`)
      raw[rowOffset + x] = (value + predictor) & 255
    }
  }

  return {
    width,
    height,
    colorType,
    channels,
    raw,
    palette,
    transparency,
    pixel(x, y) {
      const offset = (y * width + x) * channels
      if (colorType === 0) return [raw[offset], raw[offset], raw[offset], 255]
      if (colorType === 2) return [raw[offset], raw[offset + 1], raw[offset + 2], 255]
      if (colorType === 3) {
        const index = raw[offset]
        const p = index * 3
        return [palette[p] || 0, palette[p + 1] || 0, palette[p + 2] || 0,
          transparency && index < transparency.length ? transparency[index] : 255]
      }
      if (colorType === 4) return [raw[offset], raw[offset], raw[offset], raw[offset + 1]]
      return [raw[offset], raw[offset + 1], raw[offset + 2], raw[offset + 3]]
    }
  }
}

const TARGETS = [
  [255, 255, 255], // 0 white path
  [0, 0, 0],       // 1 black/buildable
  [255, 0, 0],     // 2 red foliage
  [255, 255, 0]    // 3 yellow hidden path
]

function classify(pixel) {
  const [r, g, b, a] = pixel
  if (a < 24) return 1
  let best = 0
  let bestDistance = Infinity
  for (let i = 0; i < TARGETS.length; i += 1) {
    const t = TARGETS[i]
    const dr = r - t[0]
    const dg = g - t[1]
    const db = b - t[2]
    const d = dr * dr + dg * dg + db * db
    if (d < bestDistance) {
      bestDistance = d
      best = i
    }
  }
  return best
}

function createCentrelineRoute(waypoints) {
  if (waypoints.length < 2) throw new Error('The route needs at least two centreline points')
  return waypoints.map(([x, y]) => ({ x, y }))
}

function validateRouteOnMask(route, image) {
  // Verify that every in-map route sample lands on white or yellow. Ignore
  // the deliberate off-map spawn and bottom exit extensions.
  for (let i = 0; i < route.length - 1; i += 1) {
    const a = route[i]
    const b = route[i + 1]
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    const samples = Math.max(1, Math.ceil(length))
    for (let step = 0; step <= samples; step += 1) {
      const t = step / samples
      const x = a.x + (b.x - a.x) * t
      const y = a.y + (b.y - a.y) * t
      if (x < 0 || y < 0 || x >= image.width || y >= image.height) continue
      const pixel = image.pixel(Math.floor(x), Math.floor(y))
      const type = classify(pixel)
      if (type !== 0 && type !== 3) {
        throw new Error(`Route leaves the white/yellow path near (${x.toFixed(1)}, ${y.toFixed(1)}); update ROUTE_WAYPOINTS`)
      }
    }
  }
}

function main() {
  const collisionPath = path.join(ASSETS, 'collision_map.png')
  const basePath = path.join(ASSETS, 'base_map.png')
  if (!fs.existsSync(collisionPath)) throw new Error('Missing assets/bip-6/collision_map.png')
  if (!fs.existsSync(basePath)) throw new Error('Missing assets/bip-6/base_map.png')

  const image = readPng(collisionPath)
  const base = readPng(basePath)
  if (image.width !== base.width || image.height !== base.height) {
    throw new Error(`base_map.png (${base.width}x${base.height}) and collision_map.png (${image.width}x${image.height}) must match`)
  }
  if (image.width < 16 || image.height < 16) throw new Error('Map image is too small')

  const cols = Math.ceil(image.width / CELL)
  const rows = Math.ceil(image.height / CELL)
  const grid = new Uint8Array(cols * rows)

  // Conservative 2x2 downsample: white path wins first, then yellow blocked
  // entrance/marker, red foliage, and finally black buildable ground.
  for (let gy = 0; gy < rows; gy += 1) {
    for (let gx = 0; gx < cols; gx += 1) {
      let hasWhite = false
      let hasYellow = false
      let hasRed = false
      for (let oy = 0; oy < CELL; oy += 1) {
        for (let ox = 0; ox < CELL; ox += 1) {
          const x = gx * CELL + ox
          const y = gy * CELL + oy
          if (x >= image.width || y >= image.height) continue
          const type = classify(image.pixel(x, y))
          if (type === 0) hasWhite = true
          else if (type === 3) hasYellow = true
          else if (type === 2) hasRed = true
        }
      }
      grid[gy * cols + gx] = hasWhite ? 0 : hasYellow ? 3 : hasRed ? 2 : 1
    }
  }

  const route = createCentrelineRoute(ROUTE_WAYPOINTS)
  validateRouteOnMask(route, image)

  // Each run is one 16-bit value: upper 14 bits = run length, lower 2 = class.
  const rleBytes = []
  for (let y = 0; y < rows; y += 1) {
    const row = y * cols
    let x = 0
    while (x < cols) {
      const type = grid[row + x]
      let run = 1
      while (x + run < cols && grid[row + x + run] === type && run < 16383) run += 1
      const packed = (run << 2) | type
      rleBytes.push(packed & 255, packed >>> 8)
      x += run
    }
  }

  const base64 = Buffer.from(rleBytes).toString('base64')
  const routeLiteral = route.map((p) => `[${p.x.toFixed(1)},${p.y.toFixed(1)}]`).join(',\n  ')
  const source = `// Generated by scripts/build-map-data.mjs. Do not edit by hand.\n` +
    `export const MAP_WIDTH = ${image.width}\n` +
    `export const MAP_HEIGHT = ${image.height}\n` +
    `export const COLLISION_CELL_SIZE = ${CELL}\n` +
    `export const COLLISION_COLS = ${cols}\n` +
    `export const COLLISION_ROWS = ${rows}\n` +
    `export const COLLISION_RLE_BASE64 = ${JSON.stringify(base64)}\n` +
    `export const MAP_ROUTE_REVEAL_X = ${ROUTE_REVEAL_X}\n` +
    `export const MAP_ROUTE = [\n  ${routeLiteral}\n]\n`

  fs.writeFileSync(OUTPUT, source)

  // Zepp's Rollup runtime plugin does not load JSON modules directly.
  // Generate a plain JavaScript module so both build and preview can import it.
  const gameMap = JSON.parse(fs.readFileSync(path.join(ROOT, 'map.json'), 'utf8'))
  fs.writeFileSync(GAME_MAP_OUTPUT, `// Generated from map.json. Do not edit by hand.\nexport default ${JSON.stringify(gameMap, null, 2)}\n`)
  console.log(`Map data generated: ${image.width}x${image.height}, collision grid ${cols}x${rows}, ${route.length} ordered route points, ${base64.length} base64 chars`)
}

try {
  main()
} catch (error) {
  console.error(`Map asset error: ${error.message}`)
  process.exitCode = 1
}

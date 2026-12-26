import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ASSETS = path.join(ROOT, 'assets', 'bip-6')
const OUTPUT = path.join(ROOT, 'page', 'map-data.js')
const CELL = 2

// The map contains two intentional loop-backs and multiple junctions, so a
// generic skeleton tracer cannot know which branch the balloons should take.
// These centreline waypoints explicitly describe the intended travel order.
// The first segment begins off the left edge, travels under the yellow foliage
// strip, and becomes visible once it reaches the white road.
const ROUTE_WAYPOINTS = [
  [-24, 213],  // hidden spawn, just outside the left edge
  [255, 213], // first junction: take the right branch
  [370, 213],
  [370, 100],
  [255, 100],
  [255, 213], // return to first junction, then head down
  [255, 293], // second junction
  [255, 400], // take the downward branch
  [140, 400],
  [140, 293],
  [255, 293], // return to second junction, then head right
  [493, 293],
  [493, 170],
  [560, 170],
  [560, 365],
  [350, 365],
  [350, 530]  // leave through the bottom edge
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

function createRoundedRoute(waypoints, radius = 18, steps = 4) {
  const points = waypoints.map(([x, y]) => ({ x, y }))
  if (points.length < 2) throw new Error('The route needs at least two waypoints')
  const route = [points[0]]

  for (let i = 1; i < points.length - 1; i += 1) {
    const previous = points[i - 1]
    const current = points[i]
    const next = points[i + 1]
    const inX = current.x - previous.x
    const inY = current.y - previous.y
    const outX = next.x - current.x
    const outY = next.y - current.y
    const inLength = Math.hypot(inX, inY)
    const outLength = Math.hypot(outX, outY)
    if (inLength < 0.001 || outLength < 0.001) continue

    const cross = inX * outY - inY * outX
    if (Math.abs(cross) < 0.001) {
      route.push(current)
      continue
    }

    const r = Math.min(radius, inLength * 0.35, outLength * 0.35)
    const before = {
      x: current.x - (inX / inLength) * r,
      y: current.y - (inY / inLength) * r
    }
    const after = {
      x: current.x + (outX / outLength) * r,
      y: current.y + (outY / outLength) * r
    }
    route.push(before)

    // A short quadratic corner keeps balloons centred on the curved road
    // instead of snapping through sharp 90-degree turns.
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps
      const oneMinus = 1 - t
      route.push({
        x: oneMinus * oneMinus * before.x + 2 * oneMinus * t * current.x + t * t * after.x,
        y: oneMinus * oneMinus * before.y + 2 * oneMinus * t * current.y + t * t * after.y
      })
    }
  }

  route.push(points[points.length - 1])
  return route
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

  const route = createRoundedRoute(ROUTE_WAYPOINTS)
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
  console.log(`Map data generated: ${image.width}x${image.height}, collision grid ${cols}x${rows}, ${route.length} ordered route points, ${base64.length} base64 chars`)
}

try {
  main()
} catch (error) {
  console.error(`Map asset error: ${error.message}`)
  process.exitCode = 1
}

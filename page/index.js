import {
  createWidget,
  deleteWidget,
  widget,
  event,
  prop,
  setStatusBarVisible
} from '@zos/ui'
import { setPageBrightTime, resetPageBrightTime, pauseDropWristScreenOff, resetDropWristScreenOff } from '@zos/display'
import { onGesture, offGesture, GESTURE_RIGHT } from '@zos/interaction'
import { exit } from '@zos/router'
import { MAP_WIDTH, MAP_HEIGHT, COLLISION_CELL_SIZE, COLLISION_COLS, COLLISION_ROWS, COLLISION_RLE_BASE64, MAP_ROUTE_REVEAL_X, MAP_ROUTE } from './map-data'
import GAME_MAP from './game-map-data'

const SCREEN_W = 390
const SCREEN_H = 450
const VIEW_Y = 48
const VIEW_H = 327
const FOOTER_Y = 375
const MAP_LEFT_PAD = 0
const MAP_CONTENT_W = MAP_WIDTH
const MIN_ZOOM = 0.75
const MAX_ZOOM = 1.55
const MAX_BALLOON_VIEWS = GAME_MAP.settings.maxBalloonViews
// Bloon artwork is portrait-shaped (approximately 0.79:1), so render it
// at its native aspect ratio instead of stretching it into a square.
const BALLOON_SPRITE_HEIGHT = 28
const BALLOON_SPRITE_WIDTH = 22
const MAX_TOWERS = GAME_MAP.settings.maxTowers
const MAX_PROJECTILE_VIEWS = MAX_TOWERS * GAME_MAP.settings.projectilesPerTower
// Tower range is stored in BTD-style units. At the calibration zoom (1x),
// one range unit equals 2.5 source-map pixels. The display scales with map zoom.
const RANGE_UNIT_PX = GAME_MAP.settings.rangeUnitPixels
const TOWER_TYPES = Object.keys(GAME_MAP.monkeys).map((id) => GAME_MAP.monkeys[id])

// Medium difficulty prices and the first two tiers of each upgrade path.
const TOWER_UPGRADES = {
  dart: [
    { key: 'sharp', name: 'PATH 1', upgrades: [
      { name: 'Sharp Shots', short: 'SHARP SHOTS', cost: 140, effect: 'Pierce +1', pierce: 3 },
      { name: 'Razor Sharp Shots', short: 'RAZOR SHARP', cost: 200, effect: 'Pierce +2', pierce: 5 }
    ] },
    { key: 'quick', name: 'PATH 2', upgrades: [
      { name: 'Quick Shots', short: 'QUICK SHOTS', cost: 100, effect: '15% faster', reload: 0.8075 },
      { name: 'Very Quick Shots', short: 'VERY QUICK', cost: 190, effect: '33% faster', reload: 0.6365 }
    ] },
    { key: 'range', name: 'PATH 3', upgrades: [
      { name: 'Long Range Darts', short: 'LONG RANGE', cost: 90, effect: 'Range +8', rangeUnits: 40 },
      { name: 'Enhanced Eyesight', short: 'EYESIGHT', cost: 200, effect: 'Range +8, camo', rangeUnits: 48, canDetectCamo: true }
    ] }
  ],
  tack: [
    { key: 'fast', name: 'PATH 1', upgrades: [
      { name: 'Faster Shooting', short: 'FASTER SHOTS', cost: 150, effect: '25% faster', reload: 0.84 },
      { name: 'Even Faster Shooting', short: 'EVEN FASTER', cost: 300, effect: '33% faster', reload: 0.63 }
    ] },
    { key: 'long', name: 'PATH 2', upgrades: [
      { name: 'Long Range Tacks', short: 'LONG RANGE', cost: 100, effect: 'Range +3.91', rangeUnits: 26.91 },
      { name: 'Super Range Tacks', short: 'SUPER RANGE', cost: 225, effect: 'Range +3.91, pierce 4', rangeUnits: 30.82, pierce: 4 }
    ] },
    { key: 'tacks', name: 'PATH 3', upgrades: [
      { name: 'More Tacks', short: 'MORE TACKS', cost: 110, effect: '10 per volley', shotsPerAttack: 10 },
      { name: 'Even More Tacks', short: 'EVEN MORE', cost: 110, effect: '12 per volley', shotsPerAttack: 12 }
    ] }
  ]
}

function getMonkeyDefinition(id) {
  return GAME_MAP.monkeys[id] || null
}

function towerRangePx(type) {
  return type.rangeUnits * RANGE_UNIT_PX
}

function towerFootprintPx(type) {
  return type.footprintRadiusUnits * RANGE_UNIT_PX
}
const TILE_WHITE_PATH = 0
const TILE_BLACK_GROUND = 1
const TILE_RED_FOLIAGE = 2
const TILE_YELLOW_HIDDEN_PATH = 3

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function distance(ax, ay, bx, by) {
  const dx = ax - bx
  const dy = ay - by
  return Math.sqrt(dx * dx + dy * dy)
}

function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax
  const dy = by - ay
  const lengthSquared = dx * dx + dy * dy
  if (lengthSquared <= 0.000001) return distance(px, py, ax, ay)
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / lengthSquared, 0, 1)
  return distance(px, py, ax + dx * t, ay + dy * t)
}

function normaliseAngle(angle) {
  return (angle % 360 + 360) % 360
}

function decodeBase64(value) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  const output = new Uint8Array(Math.floor(value.length * 3 / 4))
  let out = 0
  let buffer = 0
  let bits = 0
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charAt(i)
    if (code === '=') break
    const digit = alphabet.indexOf(code)
    if (digit < 0) continue
    buffer = (buffer << 6) | digit
    bits += 6
    if (bits >= 8) {
      bits -= 8
      output[out++] = (buffer >> bits) & 255
    }
  }
  return output.subarray(0, out)
}

function decodeCollisionMap() {
  const encoded = decodeBase64(COLLISION_RLE_BASE64)
  const pixels = new Uint8Array(COLLISION_COLS * COLLISION_ROWS)
  let cursor = 0

  for (let y = 0; y < COLLISION_ROWS; y += 1) {
    let x = 0
    while (x < COLLISION_COLS) {
      if (cursor + 1 >= encoded.length) throw new Error('Collision map data is truncated')
      const packed = encoded[cursor] | (encoded[cursor + 1] << 8)
      cursor += 2
      const colour = packed & 3
      const run = packed >>> 2
      if (run <= 0 || x + run > COLLISION_COLS) throw new Error('Collision map contains an invalid run')
      pixels.fill(colour, y * COLLISION_COLS + x, y * COLLISION_COLS + x + run)
      x += run
    }
  }
  return pixels
}

function getCollisionType(map, x, y) {
  if (!map || !isFinite(x) || !isFinite(y) || x < 0 || y < 0 || x >= MAP_WIDTH || y >= MAP_HEIGHT) {
    return TILE_RED_FOLIAGE
  }
  const gx = clamp(Math.floor(x / COLLISION_CELL_SIZE), 0, COLLISION_COLS - 1)
  const gy = clamp(Math.floor(y / COLLISION_CELL_SIZE), 0, COLLISION_ROWS - 1)
  return map[gy * COLLISION_COLS + gx]
}

function buildPathMetrics() {
  const points = []
  for (let i = 0; i < MAP_ROUTE.length; i += 1) {
    const p = MAP_ROUTE[i]
    if (p && isFinite(p[0]) && isFinite(p[1])) points.push({ x: p[0], y: p[1] })
  }
  const lengths = []
  let total = 0
  for (let i = 0; i < points.length - 1; i += 1) {
    const length = distance(points[i].x, points[i].y, points[i + 1].x, points[i + 1].y)
    lengths.push(length)
    total += length
  }
  return { points, lengths, total }
}

const PATH_METRICS = buildPathMetrics()

function pointOnPath(progress) {
  if (!isFinite(progress) || progress <= 0) return PATH_METRICS.points[0]
  let remaining = progress
  for (let i = 0; i < PATH_METRICS.lengths.length; i += 1) {
    const segmentLength = PATH_METRICS.lengths[i]
    if (remaining <= segmentLength) {
      const a = PATH_METRICS.points[i]
      const b = PATH_METRICS.points[i + 1]
      const t = segmentLength > 0 ? remaining / segmentLength : 0
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
    }
    remaining -= segmentLength
  }
  return PATH_METRICS.points[PATH_METRICS.points.length - 1]
}

function createRootRect(x, y, w, h, color, visible) {
  const result = createWidget(widget.FILL_RECT, { x, y, w, h, color })
  if (visible === false) result.setProperty(prop.VISIBLE, false)
  return result
}

function createRootText(x, y, w, h, text, size, color, visible) {
  const result = createWidget(widget.TEXT, {
    x, y, w, h, text,
    text_size: size,
    color
  })
  if (visible === false) result.setProperty(prop.VISIBLE, false)
  return result
}

function setText(target, text) {
  if (!target) return
  target.setProperty(prop.MORE, { text: String(text) })
}

function setVisible(target, visible) {
  if (target) target.setProperty(prop.VISIBLE, !!visible)
}

function setWidgetGeometry(target, x, y, w, h) {
  if (!target) return
  target.setProperty(prop.MORE, {
    x: Math.round(x),
    y: Math.round(y),
    w: Math.max(1, Math.round(w)),
    h: Math.max(1, Math.round(h))
  })
}

Page({
  state: {},

  onInit() {
    this.mapContainer = null
    this.mapImage = null
    this.timer = null
    this.zoom = 1
    // Camera offsets are positive distances into the image. The map image
    // itself is positioned at (-scrollX, -scrollY) inside the fixed viewport.
    this.scrollX = 0
    this.scrollY = 0
    this.scrollTap = { down: false, moved: false, x: 0, y: 0, lastX: 0, lastY: 0 }
    this.collisionMap = null
    this.balloonViews = []
    this.projectileViews = []
    this.towerViews = []
    this.selectionCircle = null
    this.selectionCircleBorder = null
    this.rangeOverlay = null
    this.mapGutter = null
    this.uiOverlay = null
    this.menuCards = []
    this.menuList = null

    this.mode = 'game'
    this.menuOpen = false
    this.placingType = null
    this.selectedTower = -1
    this.money = GAME_MAP.settings.startingMoney
    this.lives = GAME_MAP.settings.startingLives
    this.round = 1
    this.waveActive = false
    this.paused = false
    this.waveCleared = false
    this.spawnLeft = 0
    this.spawnClock = 0
    this.spawnQueue = []
    this.spawnIndex = 0
    this.currentWave = null
    this.nextBalloonId = 1
    this.nextProjectileId = 1
    this.balloons = []
    this.towers = []
    this.projectiles = []
    this.lastFrame = 0
    this.gameOver = false
    this.lastHud = ''
    this.lastFooter = ''
    this.lastStatusState = null
    this.lastPlaceHintVisible = null
    this.lastRoundClearedVisible = null

    // Consume only the system right-swipe gesture so it cannot navigate
    // away from the game. All other system gestures retain their defaults.
    this.gestureListenerRegistered = false
    try {
      onGesture({
        callback: (gesture) => {
          if (gesture === GESTURE_RIGHT) {
            console.log('Blocked right-swipe navigation')
            return true
          }
          return false
        }
      })
      this.gestureListenerRegistered = true
    } catch (error) {
      console.log('Right-swipe guard registration failed:', error)
    }
  },

  build() {
    setStatusBarVisible(false)

    // Keep the display awake while the game page is open.
    try {
      const brightResult = setPageBrightTime({ brightTime: 2147483000 })
      const wristResult = pauseDropWristScreenOff({ duration: 0 })
      console.log('Keep-awake:', brightResult, wristResult)
    } catch (error) {
      console.log('Keep-awake API unavailable:', error)
    }

    try {
      this.collisionMap = decodeCollisionMap()
    } catch (error) {
      console.log('Collision map load failed:', error)
      this.collisionMap = null
    }

    if (!this.collisionMap || PATH_METRICS.points.length < 2 || PATH_METRICS.total <= 0) {
      console.log('Map data is invalid; check assets/collision_map.png')
      return
    }

    // The map is a native image in a clipped viewport. App-managed offsets
    // provide deterministic two-axis panning and exact image-sized bounds.
    this.mapContainer = createWidget(widget.VIEW_CONTAINER, {
      x: 0,
      y: VIEW_Y,
      w: SCREEN_W,
      h: VIEW_H,
      // The viewport never scrolls; the map image is moved directly inside it.
      scroll_enable: 0,
      bounce: 0,
      z_index: 0
    })

    // Fixed viewport for tower-range graphics. It deliberately lives outside
    // mapContainer so its circle bounds can never change the map's scroll area.
    this.rangeOverlay = createWidget(widget.VIEW_CONTAINER, {
      x: 0,
      y: VIEW_Y,
      w: SCREEN_W,
      h: VIEW_H,
      scroll_enable: 0,
      z_index: 1,
      modal: 0
    })

    // Screen-space UI chrome. A modal container prevents map touches leaking
    // through the menu when it is displayed.
    this.uiOverlay = createWidget(widget.VIEW_CONTAINER, {
      x: 0,
      y: 0,
      w: SCREEN_W,
      h: SCREEN_H,
      scroll_enable: 0,
      z_index: 2,
      modal: 1
    })

    this.mapImage = this.mapContainer.createWidget(widget.IMG, {
      x: 0,
      y: 0,
      w: MAP_WIDTH,
      h: MAP_HEIGHT,
      src: 'base_map.png',
      auto_scale: true
    })

    this.createActorPools()
    this.createGameUi()
    this.applyZoomToMap()
    this.updateAllActorViews()
    this.updateUi(true)

    // Tap and drag events are attached to the map image; map panning is
    // implemented in onMapMove because mapContainer scrolling is disabled.
    this.mapImage.addEventListener(event.CLICK_DOWN, (info) => this.onMapDown(info))
    this.mapImage.addEventListener(event.MOVE, (info) => this.onMapMove(info))
    this.mapImage.addEventListener(event.CLICK_UP, (info) => this.onMapUp(info))

    this.lastFrame = Date.now()
    this.timer = setInterval(() => this.tick(), 50)
    console.log('WatchTD6 native-map game loop started')
  },

  onDestroy() {
    if (this.gestureListenerRegistered) {
      try {
        offGesture()
      } catch (error) {
        console.log('Right-swipe guard cleanup failed:', error)
      }
      this.gestureListenerRegistered = false
    }

    if (this.timer !== null) {
      clearInterval(this.timer)
      this.timer = null
    }
    try {
      resetPageBrightTime()
      resetDropWristScreenOff()
    } catch (error) {
      console.log('Keep-awake cleanup failed:', error)
    }
    this.mapContainer = null
    this.mapImage = null
    this.mapGutter = null
    this.uiOverlay = null
    this.collisionMap = null
    this.balloonViews = []
    this.projectileViews = []
    this.towerViews = []
    this.balloons = []
    this.towers = []
    this.projectiles = []
  },

  createActorPools() {
    for (let i = 0; i < MAX_BALLOON_VIEWS; i += 1) {
      const view = this.mapContainer.createWidget(widget.IMG, {
        x: MAP_LEFT_PAD,
        y: 0,
        w: BALLOON_SPRITE_WIDTH,
        h: BALLOON_SPRITE_HEIGHT,
        src: GAME_MAP.balloons.red.image,
        auto_scale: true
      })
      view.setProperty(prop.VISIBLE, false)
      view.setEnable(false)
      this.balloonViews.push({ widget: view, balloonId: 0 })
    }

    // Projectile widgets are created lazily as shots are fired, up to the
    // maximum needed for eight simultaneous tacks per tower.


    // Two translucent circles create a filled range indicator with a thick border.
    this.selectionCircleBorder = this.rangeOverlay.createWidget(widget.CIRCLE, {
      // Draw the darker, slightly larger circle first so it forms the border.
      center_x: SCREEN_W / 2,
      center_y: VIEW_H / 2,
      radius: 1,
      color: 0x555b66,
      alpha: 105
    })
    this.selectionCircleBorder.setProperty(prop.VISIBLE, false)
    this.selectionCircleBorder.setEnable(false)

    this.selectionCircle = this.rangeOverlay.createWidget(widget.CIRCLE, {
      // The lighter inner circle leaves a visible border around the range.
      center_x: SCREEN_W / 2,
      center_y: VIEW_H / 2,
      radius: 1,
      color: 0xb8bec8,
      alpha: 58
    })
    this.selectionCircle.setProperty(prop.VISIBLE, false)
    this.selectionCircle.setEnable(false)
  },

  createOverlayRect(x, y, w, h, color, visible) {
    const result = this.uiOverlay.createWidget(widget.FILL_RECT, { x, y, w, h, color })
    if (visible === false) result.setProperty(prop.VISIBLE, false)
    return result
  },

  createOverlayText(x, y, w, h, text, size, color, visible) {
    const result = this.uiOverlay.createWidget(widget.TEXT, {
      x, y, w, h, text, text_size: size, color
    })
    if (visible === false) result.setProperty(prop.VISIBLE, false)
    return result
  },

  createGameUi() {
    // Main game HUD remains in screen coordinates above the map.
    this.headerBg = createRootRect(0, 0, SCREEN_W, VIEW_Y, 0x101b2c)
    this.titleText = createRootText(12, 4, 150, 23, 'WATCHTD 6', 17, 0xffffff)
    this.livesText = createRootText(14, 26, 90, 20, '♥ 50', 15, 0xff7777)
    this.moneyText = createRootText(145, 26, 90, 20, '$650', 15, 0x8be3a2)
    this.roundText = createRootText(282, 26, 100, 20, 'ROUND 1', 14, 0xf4d477)

    this.footerBg = createRootRect(0, FOOTER_Y, SCREEN_W, SCREEN_H - FOOTER_Y, 0x101b2c)
    this.menuButton = this.createButton(10, 387, 130, 51, 0x235a83, 'MONKEYS', 'TOWERS', 16, 11, () => {
      if (this.mode === 'placing') this.cancelPlacement()
      else this.openTowerMenu()
    })
    this.zoomOutButton = this.createButton(143, 387, 52, 51, 0x29394d, '−', 'ZOOM', 24, 10, () => this.setZoom(this.zoom - 0.15))
    this.zoomInButton = this.createButton(201, 387, 52, 51, 0x29394d, '+', 'ZOOM', 24, 10, () => this.setZoom(this.zoom + 0.15))
    this.waveButton = this.createButton(262, 387, 118, 51, 0x26734a, 'START', 'WAVE CONTROL', 16, 10, () => this.toggleWave())

    this.placeHint = createRootText(10, 52, 370, 24, '', 13, 0xffffff, false)
    this.placeHint.setEnable(false)

    // Full-screen tower catalogue. The list is independently scrollable and
    // its cards are generated from TOWER_TYPES for easy future expansion.
    this.menuScreenBg = this.createOverlayRect(0, 0, SCREEN_W, SCREEN_H, 0x0b1422, false)
    this.menuHeaderBg = this.createOverlayRect(0, 0, SCREEN_W, 64, 0x14243a, false)
    this.menuTitle = this.createOverlayText(18, 12, 250, 40, 'MONKEY TOWERS', 22, 0xffffff, false)
    this.menuTitle.setEnable(false)
    this.menuCloseBg = this.createOverlayRect(322, 10, 56, 44, 0x743b48, false)
    this.menuCloseText = this.createOverlayText(322, 15, 56, 34, 'CLOSE', 13, 0xffffff, false)
    this.menuCloseText.setEnable(false)

    this.menuList = createWidget(widget.VIEW_CONTAINER, {
      x: 0,
      y: 68,
      w: SCREEN_W,
      h: 326,
      scroll_enable: 1,
      bounce: 0,
      pos_x: 0,
      pos_y: 0,
      z_index: 3,
      modal: 0
    })
    this.menuList.setProperty(prop.VISIBLE, false)

    this.menuCards = []
    const cardHeight = 88
    const cardGap = 8
    for (let i = 0; i < TOWER_TYPES.length; i += 1) {
      const type = TOWER_TYPES[i]
      const rowY = i * (cardHeight + cardGap) + 3
      const cardBg = this.menuList.createWidget(widget.FILL_RECT, {
        x: 14,
        y: rowY,
        w: 362,
        h: cardHeight,
        color: 0x263d56
      })
      const cardImage = this.menuList.createWidget(widget.IMG, {
        x: 22,
        y: rowY + 6,
        w: 76,
        h: 76,
        src: type.image,
        auto_scale: true
      })
      const cardName = this.menuList.createWidget(widget.TEXT, {
        x: 108,
        y: rowY + 17,
        w: 245,
        h: 25,
        text: type.name,
        text_size: 16,
        color: 0xffffff
      })
      const cardPrice = this.menuList.createWidget(widget.TEXT, {
        x: 108,
        y: rowY + 48,
        w: 245,
        h: 22,
        text: '$' + type.price,
        text_size: 15,
        color: 0x9be1a8
      })

      // Decorative children must not intercept the card's click.
      cardImage.setEnable(false)
      cardName.setEnable(false)
      cardPrice.setEnable(false)
      cardBg.addEventListener(event.CLICK_UP, () => this.chooseTower(i))
      this.menuCards.push({ bg: cardBg, image: cardImage, name: cardName, price: cardPrice })
    }

    this.menuFooterBg = this.createOverlayRect(0, 402, SCREEN_W, 48, 0x14243a, false)
    this.menuFeedback = this.createOverlayText(14, 408, 232, 34, 'SELECT A MONKEY', 13, 0xd5e3ef, false)
    this.menuFeedback.setEnable(false)

    // Keep a deliberate exit control available while right-swipe navigation is blocked.
    this.menuExitBg = this.createOverlayRect(258, 405, 120, 40, 0x743b48, false)
    this.menuExitText = this.createOverlayText(258, 408, 120, 34, 'EXIT APP', 13, 0xffffff, false)
    this.menuExitText.setEnable(false)
    this.menuExitBg.addEventListener(event.CLICK_UP, () => exit())

    this.statusPanel = createRootRect(45, 155, 300, 100, 0x42232b, false)
    this.statusPanel.setEnable(false)
    this.statusTitle = createRootText(70, 174, 250, 30, '', 24, 0xffffff, false)
    this.statusTitle.setEnable(false)
    this.statusLine = createRootText(64, 211, 265, 24, '', 13, 0xffffff, false)
    this.statusLine.setEnable(false)

    this.menuCloseBg.addEventListener(event.CLICK_UP, () => this.closeTowerMenu())

    this.towerPanelBg = this.createOverlayRect(12, 82, 366, 286, 0x14243a, false)
    this.towerPanelTitle = this.createOverlayText(24, 91, 275, 30, 'TOWER', 19, 0xffffff, false)
    this.towerPanelClose = this.createOverlayRect(322, 88, 44, 34, 0x743b48, false)
    this.towerPanelCloseText = this.createOverlayText(322, 92, 44, 26, 'X', 17, 0xffffff, false)
    this.towerUpgradeButtons = []
    for (let pathIndex = 0; pathIndex < 3; pathIndex += 1) {
      for (let tierIndex = 0; tierIndex < 2; tierIndex += 1) {
        const x = tierIndex === 0 ? 24 : 196
        const y = 132 + pathIndex * 59
        const bg = this.createOverlayRect(x, y, 166, 48, 0x315b83, false)
        const label = this.createOverlayText(x + 4, y + 4, 158, 40, '', 12, 0xffffff, false)
        label.setEnable(false)
        bg.addEventListener(event.CLICK_UP, () => this.buyTowerUpgrade(pathIndex, tierIndex))
        this.towerUpgradeButtons.push({ bg, label, pathIndex, tierIndex })
      }
    }
    this.towerSellBg = this.createOverlayRect(24, 313, 342, 43, 0x85434a, false)
    this.towerSellText = this.createOverlayText(34, 317, 322, 34, 'SELL TOWER', 15, 0xffffff, false)
    this.towerSellText.setEnable(false)
    this.towerPanelCloseText.setEnable(false)
    this.towerPanelTitle.setEnable(false)
    this.towerPanelClose.addEventListener(event.CLICK_UP, () => this.closeSelectedTowerMenu())
    this.towerSellBg.addEventListener(event.CLICK_UP, () => this.sellSelectedTower())
  },

  createButton(x, y, w, h, color, title, subtitle, titleSize, subtitleSize, callback) {
    const bg = createRootRect(x, y, w, h, color)
    const titleText = createRootText(x + 5, y + 5, w - 10, 25, title, titleSize, 0xffffff)
    const subtitleText = createRootText(x + 4, y + 29, w - 8, 17, subtitle, subtitleSize, 0xd6e5f2)
    const trigger = () => callback()

    // Text is decorative; let touches pass through to the background.
    titleText.setEnable(false)
    subtitleText.setEnable(false)

    bg.addEventListener(event.CLICK_UP, trigger)
    return { bg, titleText, subtitleText, callback }
  },

  readMapScroll() {
    // Native scrolling is disabled for the map. These app-managed values are
    // the sole source of truth; reading MORE can return stale widget geometry.
    this.clampMapScroll()
  },

  clampMapScroll() {
    if (!this.mapContainer) return
    const x = clamp(this.scrollX, 0, this.maxScrollX())
    const y = clamp(this.scrollY, 0, this.maxScrollY())
    const changed = Math.abs(x - this.scrollX) > 0.5 || Math.abs(y - this.scrollY) > 0.5
    this.scrollX = x
    this.scrollY = y
    if (changed) {
      this.applyZoomToMap()
      this.updateAllActorViews()
      this.updateSelectionOverlay()
    }
  },

  applyZoomToMap() {
    if (!this.mapContainer || !this.mapImage) return
    this.mapImage.setProperty(prop.MORE, {
      // Direct positioning avoids VIEW_CONTAINER scroll offset direction and
      // extent quirks. The image edge is clamped to the viewport edge.
      x: -Math.round(this.scrollX),
      y: -Math.round(this.scrollY),
      w: Math.round(MAP_WIDTH * this.zoom),
      h: Math.round(MAP_HEIGHT * this.zoom),
      auto_scale: true
    })
  },

  maxScrollX() {
    // Match the rounded dimensions assigned to the image widget itself.
    return Math.max(0, Math.round(MAP_WIDTH * this.zoom) - SCREEN_W)
  },

  maxScrollY() {
    return Math.max(0, Math.round(MAP_HEIGHT * this.zoom) - VIEW_H)
  },

  setZoom(nextZoom) {
    if (!this.mapContainer) return
    this.readMapScroll()
    const oldZoom = this.zoom
    const centreWorldX = (this.scrollX + SCREEN_W / 2) / oldZoom
    const centreWorldY = (this.scrollY + VIEW_H / 2) / oldZoom
    this.zoom = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM)
    this.applyZoomToMap()
    this.scrollX = clamp(centreWorldX * this.zoom - SCREEN_W / 2, 0, this.maxScrollX())
    this.scrollY = clamp(centreWorldY * this.zoom - VIEW_H / 2, 0, this.maxScrollY())
    this.applyZoomToMap()
    this.updateAllActorViews()
    this.updateSelectionOverlay()
  },

  screenToWorld(screenX, screenY) {
    this.readMapScroll()
    // Zepp gesture info reports screen-space coordinates; the container's
    // origin is VIEW_Y, so convert Y into its local scrollable coordinate.
    return {
      x: (this.scrollX + screenX) / this.zoom - MAP_LEFT_PAD,
      y: (this.scrollY + screenY - VIEW_Y) / this.zoom
    }
  },

  worldToContainer(x, y) {
    return {
      x: (x + MAP_LEFT_PAD) * this.zoom,
      y: y * this.zoom
    }
  },

  onMapDown(info) {
    this.readMapScroll()

    const x = Number(info.x) || 0
    const y = Number(info.y) || 0

    this.scrollTap.down = true
    this.scrollTap.moved = false
    this.scrollTap.x = x
    this.scrollTap.y = y
    this.scrollTap.lastX = x
    this.scrollTap.lastY = y
  },

  onMapMove(info) {
    if (!this.scrollTap.down || !this.mapContainer) return

    const rawX = Number(info.x)
    const rawY = Number(info.y)

    const x = isFinite(rawX) ? rawX : this.scrollTap.lastX
    const y = isFinite(rawY) ? rawY : this.scrollTap.lastY

    if (distance(x, y, this.scrollTap.x, this.scrollTap.y) > 8) {
      this.scrollTap.moved = true
    }

    // Move the image in the same direction as the finger on both axes.
    // Camera offsets therefore change opposite to the finger movement.
    const dx = this.scrollTap.lastX - x
    const dy = this.scrollTap.lastY - y

    if (dx !== 0 || dy !== 0) {
      this.scrollX = clamp(this.scrollX + dx, 0, this.maxScrollX())
      this.scrollY = clamp(this.scrollY + dy, 0, this.maxScrollY())
      this.applyZoomToMap()
      this.updateAllActorViews()
      this.updateSelectionOverlay()
    }

    this.scrollTap.lastX = x
    this.scrollTap.lastY = y
  },

  onMapUp(info) {
    if (!this.scrollTap.down) return
    const x = Number(info.x) || this.scrollTap.x
    const y = Number(info.y) || this.scrollTap.y
    const moved = this.scrollTap.moved || distance(x, y, this.scrollTap.x, this.scrollTap.y) > 8
    this.scrollTap.down = false
    this.readMapScroll()
    if (moved || y < VIEW_Y || y >= FOOTER_Y) return
    const world = this.screenToWorld(x, y)
    if (this.mode === 'placing') this.tryPlaceAt(world.x, world.y)
    else this.selectTowerAt(world.x, world.y)
  },

  collisionTypeAt(x, y) {
    return getCollisionType(this.collisionMap, x, y)
  },

  validPlacement(worldX, worldY, type) {
    // Check a circular collision footprint rather than the full rectangular
    // sprite bounds. This allows towers to fit into narrow ground pockets
    // beside bends in the path without placing them on the path itself.
    const footprintRadius = type ? towerFootprintPx(type) : 6 * RANGE_UNIT_PX
    if (!type || worldX < footprintRadius || worldY < footprintRadius ||
        worldX > MAP_WIDTH - footprintRadius || worldY > MAP_HEIGHT - footprintRadius) return false

    // Inspect every collision-grid cell whose centre falls inside the tower's
    // circular footprint. The collision grid is 2 px, so this is more precise
    // than the old sparse 5x5 samples and avoids rejecting usable corner space.
    const minCellX = Math.floor((worldX - footprintRadius) / COLLISION_CELL_SIZE)
    const maxCellX = Math.floor((worldX + footprintRadius) / COLLISION_CELL_SIZE)
    const minCellY = Math.floor((worldY - footprintRadius) / COLLISION_CELL_SIZE)
    const maxCellY = Math.floor((worldY + footprintRadius) / COLLISION_CELL_SIZE)
    const radiusSquared = footprintRadius * footprintRadius

    for (let gy = minCellY; gy <= maxCellY; gy += 1) {
      for (let gx = minCellX; gx <= maxCellX; gx += 1) {
        const sampleX = (gx + 0.5) * COLLISION_CELL_SIZE
        const sampleY = (gy + 0.5) * COLLISION_CELL_SIZE
        const dx = sampleX - worldX
        const dy = sampleY - worldY
        if (dx * dx + dy * dy > radiusSquared) continue

        if (this.collisionTypeAt(sampleX, sampleY) !== TILE_BLACK_GROUND) return false
      }
    }

    for (let i = 0; i < this.towers.length; i += 1) {
      if (distance(worldX, worldY, this.towers[i].x, this.towers[i].y) < type.minTowerSpacing) return false
    }
    return this.money >= type.price && this.towers.length < MAX_TOWERS
  },

  tryPlaceAt(worldX, worldY) {
    if (!this.placingType) return
    if (!this.validPlacement(worldX, worldY, this.placingType)) return
    const type = this.placingType
    this.money -= type.price
    const view = this.mapContainer.createWidget(widget.IMG, {
      x: 0,
      y: 0,
      w: type.spriteWidth,
      h: type.spriteHeight,
      src: type.image,
      auto_scale: true
    })
    view.setEnable(false)
    const tower = {
      id: this.towers.length + 1,
      type: type.id,
      projectile: type.projectile,
      x: worldX,
      y: worldY,
      cooldown: 0,
      angle: 0,
      view,
      upgrades: {},
      upgradeSpent: 0,
      damage: type.damage,
      reload: type.reload,
      rangeUnits: type.rangeUnits,
      pierce: type.pierce,
      shotsPerAttack: type.shotsPerAttack || type.salvoCount,
      canDetectCamo: type.canDetectCamo
    }
    this.towers.push(tower)
    this.towerViews.push(view)
    this.placingType = null
    this.mode = 'game'
    this.selectedTower = this.towers.length - 1
    this.updateTowerView(tower)
    this.updateSelectionOverlay()
    this.openSelectedTowerMenu()
    this.updateUi(true)
  },

  selectTowerAt(worldX, worldY) {
    let selected = -1
    for (let i = this.towers.length - 1; i >= 0; i -= 1) {
      if (distance(worldX, worldY, this.towers[i].x, this.towers[i].y) <= 30) {
        selected = i
        break
      }
    }
    this.selectedTower = selected
    this.updateSelectionOverlay()
    if (selected >= 0) this.openSelectedTowerMenu()
    else this.closeSelectedTowerMenu()
  },

  openSelectedTowerMenu() {
    if (this.menuOpen || this.selectedTower < 0 || this.selectedTower >= this.towers.length) return
    this.updateSelectedTowerMenu()
    this.setSelectedTowerMenuVisible(true)
  },

  closeSelectedTowerMenu() {
    this.setSelectedTowerMenuVisible(false)
  },

  setSelectedTowerMenuVisible(visible) {
    const items = [this.towerPanelBg, this.towerPanelTitle, this.towerPanelClose,
      this.towerPanelCloseText, this.towerSellBg, this.towerSellText]
    for (let i = 0; i < this.towerUpgradeButtons.length; i += 1) {
      items.push(this.towerUpgradeButtons[i].bg, this.towerUpgradeButtons[i].label)
    }
    for (let i = 0; i < items.length; i += 1) setVisible(items[i], visible)
  },

  updateSelectedTowerMenu() {
    const tower = this.towers[this.selectedTower]
    if (!tower) return
    const type = getMonkeyDefinition(tower.type)
    const paths = TOWER_UPGRADES[tower.type] || []
    const selectedPathCount = Object.keys(tower.upgrades).filter((key) => tower.upgrades[key] > 0).length
    setText(this.towerPanelTitle, type.name + '  $' + (type.price + tower.upgradeSpent))

    for (let i = 0; i < this.towerUpgradeButtons.length; i += 1) {
      const button = this.towerUpgradeButtons[i]
      const path = paths[button.pathIndex]
      const upgrade = path && path.upgrades[button.tierIndex]
      if (!upgrade) {
        setText(button.label, '')
        button.bg.setProperty(prop.MORE, { color: 0x344454 })
        continue
      }

      const currentTier = tower.upgrades[path.key] || 0
      const owned = currentTier > button.tierIndex
      const nextInPath = currentTier === button.tierIndex
      const pathLocked = currentTier === 0 && selectedPathCount >= 2
      const affordable = this.money >= upgrade.cost
      let label = upgrade.short + ' $' + upgrade.cost
      if (owned) label = 'OWNED  ' + upgrade.short
      else if (!nextInPath) label = 'LOCKED  ' + upgrade.short
      else if (pathLocked) label = '2 PATH LIMIT'
      else if (!affordable) label = upgrade.short + ' $' + upgrade.cost
      setText(button.label, label)
      const color = owned ? 0x28634b : (pathLocked || !nextInPath ? 0x344454 : (affordable ? 0x315b83 : 0x55505a))
      button.bg.setProperty(prop.MORE, { color })
    }

    const refund = Math.floor((type.price + tower.upgradeSpent) * 0.7)
    setText(this.towerSellText, 'SELL TOWER  +$' + refund + '  (70%)')
  },

  buyTowerUpgrade(pathIndex, tierIndex) {
    const tower = this.towers[this.selectedTower]
    if (!tower) return
    const paths = TOWER_UPGRADES[tower.type] || []
    const path = paths[pathIndex]
    const upgrade = path && path.upgrades[tierIndex]
    if (!upgrade) return

    const currentTier = tower.upgrades[path.key] || 0
    const selectedPathCount = Object.keys(tower.upgrades).filter((key) => tower.upgrades[key] > 0).length
    if (currentTier !== tierIndex || currentTier >= 2) return
    if (currentTier === 0 && selectedPathCount >= 2) return
    if (this.money < upgrade.cost) return

    this.money -= upgrade.cost
    tower.upgradeSpent += upgrade.cost
    tower.upgrades[path.key] = currentTier + 1
    if (upgrade.damage !== undefined) tower.damage = upgrade.damage
    if (upgrade.pierce !== undefined) tower.pierce = upgrade.pierce
    if (upgrade.reload !== undefined) tower.reload = upgrade.reload
    if (upgrade.rangeUnits !== undefined) tower.rangeUnits = upgrade.rangeUnits
    if (upgrade.shotsPerAttack !== undefined) tower.shotsPerAttack = upgrade.shotsPerAttack
    if (upgrade.canDetectCamo) tower.canDetectCamo = true
    this.updateSelectedTowerMenu()
    this.updateSelectionOverlay()
    this.updateUi(true)
  },

  sellSelectedTower() {
    const index = this.selectedTower
    const tower = this.towers[index]
    if (!tower) return
    const type = getMonkeyDefinition(tower.type)
    const refund = Math.floor((type.price + tower.upgradeSpent) * 0.7)
    if (tower.view) deleteWidget(tower.view)
    this.towers.splice(index, 1)
    this.towerViews = this.towers.map((item) => item.view)
    this.money += refund
    this.selectedTower = -1
    this.closeSelectedTowerMenu()
    this.updateSelectionOverlay()
    this.updateUi(true)
  },

  updateSelectionOverlay() {
    if (!this.selectionCircle || !this.selectionCircleBorder) return
    if (this.selectedTower < 0 || this.selectedTower >= this.towers.length) {
      this.selectionCircleBorder.setProperty(prop.VISIBLE, false)
      this.selectionCircle.setProperty(prop.VISIBLE, false)
      return
    }
    const tower = this.towers[this.selectedTower]
    const centre = this.worldToContainer(tower.x, tower.y)
    const type = getMonkeyDefinition(tower.type)
    const radius = (tower.rangeUnits || type.rangeUnits) * RANGE_UNIT_PX * this.zoom
    const centreX = centre.x - this.scrollX
    const centreY = centre.y - this.scrollY

    this.selectionCircleBorder.setProperty(prop.MORE, {
      center_x: centreX,
      center_y: centreY,
      radius: radius + 5,
      color: 0x555b66,
      alpha: 105
    })
    this.selectionCircle.setProperty(prop.MORE, {
      center_x: centreX,
      center_y: centreY,
      radius,
      color: 0xb8bec8,
      alpha: 58
    })
    this.selectionCircleBorder.setProperty(prop.VISIBLE, true)
    this.selectionCircle.setProperty(prop.VISIBLE, true)
  },

  openTowerMenu() {
    if (this.gameOver) return
    this.menuOpen = true
    this.mode = 'menu'
    this.selectedTower = -1
    this.closeSelectedTowerMenu()
    setText(this.menuFeedback, 'SELECT A MONKEY')
    this.menuFeedback.setProperty(prop.MORE, { color: 0xd5e3ef })
    if (this.menuList) this.menuList.setProperty(prop.MORE, { pos_y: 0 })
    this.updateSelectionOverlay()
    this.setGameUiVisible(false)
    this.setMenuVisible(true)
    this.updateUi(true)
  },

  closeTowerMenu() {
    this.menuOpen = false
    this.mode = 'game'
    this.setMenuVisible(false)
    this.setGameUiVisible(true)
    this.updateUi(true)
  },

  setGameUiVisible(visible) {
    const items = [
      this.headerBg, this.titleText, this.livesText, this.moneyText, this.roundText,
      this.footerBg,
      this.menuButton && this.menuButton.bg,
      this.menuButton && this.menuButton.titleText,
      this.menuButton && this.menuButton.subtitleText,
      this.zoomOutButton && this.zoomOutButton.bg,
      this.zoomOutButton && this.zoomOutButton.titleText,
      this.zoomOutButton && this.zoomOutButton.subtitleText,
      this.zoomInButton && this.zoomInButton.bg,
      this.zoomInButton && this.zoomInButton.titleText,
      this.zoomInButton && this.zoomInButton.subtitleText,
      this.waveButton && this.waveButton.bg,
      this.waveButton && this.waveButton.titleText,
      this.waveButton && this.waveButton.subtitleText,
      this.placeHint,
      this.statusPanel, this.statusTitle, this.statusLine,
      this.roundClearedPanel, this.roundClearedTitle, this.roundClearedBonus
    ]
    for (let i = 0; i < items.length; i += 1) setVisible(items[i], visible)
  },

  setMenuVisible(visible) {
    const items = [
      this.menuScreenBg, this.menuHeaderBg, this.menuTitle,
      this.menuCloseBg, this.menuCloseText, this.menuList,
      this.menuFooterBg, this.menuFeedback,
      this.menuExitBg, this.menuExitText
    ]
    for (let i = 0; i < items.length; i += 1) setVisible(items[i], visible)
  },

  chooseTower(index) {
    const type = TOWER_TYPES[index]
    if (!type) return

    if (this.towers.length >= MAX_TOWERS) {
      setText(this.menuFeedback, 'MAX TOWERS REACHED')
      this.menuFeedback.setProperty(prop.MORE, { color: 0xff9999 })
      return
    }

    if (this.money < type.price) {
      setText(this.menuFeedback, 'NOT ENOUGH MONEY - NEED $' + type.price)
      this.menuFeedback.setProperty(prop.MORE, { color: 0xff9999 })
      return
    }

    // Selection closes the catalogue and enters tap-to-place mode.
    this.placingType = type
    this.mode = 'placing'
    this.menuOpen = false
    this.selectedTower = -1
    setText(this.menuFeedback, 'SELECTED ' + type.name)
    this.setMenuVisible(false)
    this.setGameUiVisible(true)
    this.updateSelectionOverlay()
    this.updateUi(true)
  },

  cancelPlacement() {
    this.placingType = null
    this.mode = 'game'
    this.updateUi(true)
  },

  createBalloon(typeId) {
    const definition = GAME_MAP.balloons[typeId]
    if (!definition) {
      console.log('Unknown balloon type:', typeId)
      return false
    }

    let slot = -1
    for (let i = 0; i < this.balloonViews.length; i += 1) {
      if (this.balloonViews[i].balloonId === 0) {
        slot = i
        break
      }
    }
    if (slot < 0) return false

    const id = this.nextBalloonId++
    const slotView = this.balloonViews[slot]
    slotView.balloonId = id
    slotView.widget.setProperty(prop.MORE, { src: definition.image })
    slotView.widget.setProperty(prop.VISIBLE, false)
    this.balloons.push({
      id,
      typeId,
      distance: 0,
      viewSlot: slot,
      x: PATH_METRICS.points[0].x,
      y: PATH_METRICS.points[0].y,
      hidden: true
    })
    return true
  },

  // Returns true when the entire balloon is destroyed. If it contains
  // another balloon, the outer layer is paid out and the inner layer takes
  // its place without changing its path position or tracking ID.
  popBalloon(balloon, damage) {
    if (!balloon) return true
    const layersToPop = Math.max(1, damage || 1)
    for (let layer = 0; layer < layersToPop; layer += 1) {
      const definition = GAME_MAP.balloons[balloon.typeId]
      if (!definition) return true
      this.money += definition.cashPerPop
      if (!definition.inside) return true
      balloon.typeId = definition.inside
      const inside = GAME_MAP.balloons[balloon.typeId]
      const slot = this.balloonViews[balloon.viewSlot]
      if (slot && inside) slot.widget.setProperty(prop.MORE, { src: inside.image })
    }
    this.updateBalloonView(balloon)
    return false
  },

  freeBalloon(balloon) {
    const slot = this.balloonViews[balloon.viewSlot]
    if (slot) {
      slot.balloonId = 0
      slot.widget.setProperty(prop.VISIBLE, false)
    }
  },

  createProjectile(tower, target, directionIndex) {
    const isTack = tower.type === 'tack'
    if (!isTack && !target) return false

    // Directions are measured clockwise from up. The projectile artwork
    // itself points right, so rotate it by heading - 90 degrees.
    const heading = isTack
      ? directionIndex
      : normaliseAngle(Math.atan2(target.x - tower.x, tower.y - target.y) * 180 / Math.PI)
    const angle = normaliseAngle(heading - 90)
    const radians = heading * Math.PI / 180
    const directionX = Math.sin(radians)
    const directionY = -Math.cos(radians)
    // Dart Monkey's hand/dart sits above and slightly right of the
    // sprite centre in its unrotated artwork. Rotate that local offset with
    // the monkey so each dart visibly leaves from its hand while aiming.
    const monkey = getMonkeyDefinition(tower.type)
    const launchRadius = monkey.projectileSpawnOffset
    const handOffsetX = monkey.launchOffsetX
    const handOffsetY = monkey.launchOffsetY
    const towerRadians = (tower.angle || 0) * Math.PI / 180
    const launchOffsetX = handOffsetX * Math.cos(towerRadians) - handOffsetY * Math.sin(towerRadians)
    const launchOffsetY = handOffsetX * Math.sin(towerRadians) + handOffsetY * Math.cos(towerRadians)
    const launchX = tower.x + launchOffsetX + directionX * launchRadius
    const launchY = tower.y + launchOffsetY + directionY * launchRadius

    let slot = -1
    for (let i = 0; i < this.projectileViews.length; i += 1) {
      if (this.projectileViews[i].projectileId === 0) {
        slot = i
        break
      }
    }

    // Grow the pool only when a new projectile is needed. This avoids
    // creating 160 hidden image widgets when the game first opens.
    if (slot < 0 && this.projectileViews.length < MAX_PROJECTILE_VIEWS) {
      const view = this.mapContainer.createWidget(widget.IMG, {
        x: 0,
        y: 0,
        w: 12,
        h: 12,
        src: tower.projectile,
        auto_scale: true
      })
      view.setProperty(prop.VISIBLE, false)
      view.setEnable(false)
      this.projectileViews.push({ widget: view, projectileId: 0 })
      slot = this.projectileViews.length - 1
    }
    if (slot < 0) return false

    const id = this.nextProjectileId++
    const slotView = this.projectileViews[slot]
    slotView.projectileId = id
    slotView.widget.setProperty(prop.MORE, {
      src: tower.projectile,
      angle,
      center_x: 6,
      center_y: 6
    })
    slotView.widget.setProperty(prop.VISIBLE, true)

    this.projectiles.push({
      id,
      kind: isTack ? 'tack' : 'dart',
      x: launchX,
      y: launchY,
      targetId: isTack ? 0 : target.id,
      towerType: tower.type,
      towerId: tower.id,
      speed: monkey.projectileSpeed,
      damage: tower.damage || monkey.damage,
      remainingPierce: Math.max(1, tower.pierce || monkey.pierce || 1),
      hitBalloonIds: [],
      vx: directionX,
      vy: directionY,
      angle,
      travelled: 0,
      maxDistance: isTack ? Math.max(0, (tower.rangeUnits || monkey.rangeUnits) * RANGE_UNIT_PX - launchRadius) : 0,
      viewSlot: slot
    })
    return true
  },

  createTackSalvo(tower) {
    // Eight launch points, evenly spaced around the Tack Shooter.
    const monkey = getMonkeyDefinition(tower.type)
    const salvoCount = tower.shotsPerAttack || monkey.salvoCount
    const angleStep = 360 / salvoCount
    for (let i = 0; i < salvoCount; i += 1) {
      this.createProjectile(tower, null, i * angleStep)
    }
  },

  freeProjectile(projectile) {
    const slot = this.projectileViews[projectile.viewSlot]
    if (slot) {
      slot.projectileId = 0
      slot.widget.setProperty(prop.VISIBLE, false)
    }
  },

  getBalloonPosition(balloon) {
    const point = pointOnPath(balloon.distance)
    balloon.x = point.x
    balloon.y = point.y
    // Balloons begin just outside the left edge and remain hidden beneath
    // the yellow foliage-covered entrance until they reach the white road.
    balloon.hidden = point.x < MAP_ROUTE_REVEAL_X ||
      this.collisionTypeAt(point.x, point.y) === TILE_YELLOW_HIDDEN_PATH
    return point
  },

  aimTowerAt(tower, target, dt) {
    if (!tower || !target || tower.type !== 'dart') return
    const dx = target.x - tower.x
    const dy = target.y - tower.y
    const desiredHeading = normaliseAngle(Math.atan2(dx, -dy) * 180 / Math.PI)
    // The Dart Monkey artwork starts facing down (180 degrees), so the
    // widget rotation is the desired heading minus that starting direction.
    const desired = normaliseAngle(desiredHeading - 180)
    const current = isFinite(tower.angle) ? tower.angle : 0
    const difference = ((desired - current + 540) % 360) - 180
    const turn = Math.min(Math.abs(difference), 720 * dt)
    if (turn > 0.05) {
      tower.angle = (current + (difference < 0 ? -turn : turn) + 360) % 360
      this.updateTowerView(tower)
    }
  },

  updateTowerView(tower) {
    if (!tower || !tower.view) return
    const p = this.worldToContainer(tower.x, tower.y)
    setWidgetGeometry(tower.view, p.x - this.scrollX - 27 * this.zoom, p.y - this.scrollY - 29 * this.zoom, 54 * this.zoom, 58 * this.zoom)
    tower.view.setProperty(prop.MORE, {
      angle: tower.type === 'dart' ? tower.angle : 0,
      center_x: 27 * this.zoom,
      center_y: 29 * this.zoom
    })
  },

  updateBalloonView(balloon) {
    if (!balloon) return
    const slot = this.balloonViews[balloon.viewSlot]
    if (!slot || slot.balloonId !== balloon.id) return
    if (balloon.hidden) {
      slot.widget.setProperty(prop.VISIBLE, false)
      return
    }
    const p = this.worldToContainer(balloon.x, balloon.y)
    const halfWidth = (BALLOON_SPRITE_WIDTH / 2) * this.zoom
    const halfHeight = (BALLOON_SPRITE_HEIGHT / 2) * this.zoom
    setWidgetGeometry(slot.widget,
      p.x - this.scrollX - halfWidth,
      p.y - this.scrollY - halfHeight,
      BALLOON_SPRITE_WIDTH * this.zoom,
      BALLOON_SPRITE_HEIGHT * this.zoom)
    slot.widget.setProperty(prop.VISIBLE, true)
  },

  updateProjectileView(projectile) {
    if (!projectile) return
    const slot = this.projectileViews[projectile.viewSlot]
    if (!slot || slot.projectileId !== projectile.id) return
    const p = this.worldToContainer(projectile.x, projectile.y)
    setWidgetGeometry(slot.widget, p.x - this.scrollX - 6 * this.zoom, p.y - this.scrollY - 6 * this.zoom, 12 * this.zoom, 12 * this.zoom)
    slot.widget.setProperty(prop.MORE, {
      angle: projectile.angle || 0,
      center_x: 6 * this.zoom,
      center_y: 6 * this.zoom
    })
  },

  updateAllActorViews() {
    for (let i = 0; i < this.towers.length; i += 1) this.updateTowerView(this.towers[i])
    for (let i = 0; i < this.balloons.length; i += 1) {
      this.getBalloonPosition(this.balloons[i])
      this.updateBalloonView(this.balloons[i])
    }
    for (let i = 0; i < this.projectiles.length; i += 1) this.updateProjectileView(this.projectiles[i])
  },

  toggleWave() {
    if (this.gameOver) {
      this.resetGame()
      return
    }
    if (this.waveActive) {
      this.paused = !this.paused
      this.updateUi(true)
      return
    }
    this.startWave()
  },

  getWaveDefinition(round) {
    const waves = GAME_MAP.waves
    const base = waves[Math.min(round - 1, waves.length - 1)]
    if (!base) return null
    if (round <= waves.length) return base

    // After the authored waves, keep the game going by scaling the final
    // composition using the progression values stored in map.json.
    const extra = round - waves.length
    const endless = GAME_MAP.progression.endless
    const spawnInterval = Math.max(endless.minimumSpawnInterval,
      (base.spawnInterval || GAME_MAP.settings.spawnInterval) - extra * endless.spawnIntervalDecrease)
    return {
      spawnInterval,
      speedMultiplier: base.speedMultiplier + extra * endless.speedIncreasePerWave,
      reward: base.reward + extra * endless.rewardIncreasePerWave,
      spawns: base.spawns.map((entry) => {
        const count = Math.max(1, Math.round(entry.count * Math.pow(endless.balloonCountMultiplier, extra)))
        return {
          type: entry.type,
          count,
          startTimeSeconds: entry.startTimeSeconds || 0,
          // Endless rounds use their scaled interval for every group.
          durationSeconds: count * spawnInterval
        }
      })
    }
  },

  startWave() {
    const wave = this.getWaveDefinition(this.round)
    if (!wave) {
      console.log('No wave definition available for round:', this.round)
      return
    }

    this.currentWave = wave
    this.spawnQueue = []
    let sequence = 0
    for (let i = 0; i < wave.spawns.length; i += 1) {
      const entry = wave.spawns[i]
      const count = Math.max(0, Math.floor(entry.count || 0))
      if (!GAME_MAP.balloons[entry.type] || count <= 0) continue

      const startTime = Math.max(0, Number(entry.startTimeSeconds) || 0)
      const duration = Number(entry.durationSeconds)
      // durationSeconds is the total emission window for the group. Divide
      // by count so the first balloon spawns at startTime and the group
      // finishes after count evenly spaced spawn opportunities.
      const interval = isFinite(duration) && duration > 0
        ? duration / count
        : (wave.spawnInterval || GAME_MAP.settings.spawnInterval)

      for (let n = 0; n < count; n += 1) {
        this.spawnQueue.push({
          type: entry.type,
          spawnAt: startTime + n * interval,
          sequence: sequence++
        })
      }
    }
    this.spawnQueue.sort((a, b) => a.spawnAt - b.spawnAt || a.sequence - b.sequence)
    this.spawnIndex = 0
    this.spawnLeft = this.spawnQueue.length
    this.spawnClock = 0
    this.waveActive = this.spawnLeft > 0
    this.paused = false
    this.waveCleared = false
    this.updateUi(true)
  },

  resetGame() {
    for (let i = 0; i < this.balloons.length; i += 1) this.freeBalloon(this.balloons[i])
    for (let i = 0; i < this.projectiles.length; i += 1) this.freeProjectile(this.projectiles[i])
    this.money = GAME_MAP.settings.startingMoney
    this.lives = GAME_MAP.settings.startingLives
    this.round = 1
    this.waveActive = false
    this.paused = false
    this.waveCleared = false
    this.spawnLeft = 0
    this.spawnClock = 0
    this.spawnQueue = []
    this.spawnIndex = 0
    this.currentWave = null
    this.balloons = []
    this.projectiles = []
    for (let i = 0; i < this.towers.length; i += 1) {
      const tower = this.towers[i]
      if (tower.view) deleteWidget(tower.view)
    }
    this.towers = []
    this.towerViews = []
    this.nextBalloonId = 1
    this.nextProjectileId = 1
    this.gameOver = false
    this.selectedTower = -1
    this.placingType = null
    this.closeSelectedTowerMenu()
    this.mode = 'game'
    this.updateSelectionOverlay()
    this.updateUi(true)
  },

  tick() {
    if (!this.mapContainer) return
    try {
      const now = Date.now()
      const dt = clamp((now - this.lastFrame) / 1000, 0.001, 0.2)
      this.lastFrame = now
      this.readMapScroll()
      this.updateGame(dt)
      this.updateUi(false)
    } catch (error) {
      console.log('Native game loop error:', error)
    }
  },

  updateGame(dt) {
    if (!this.waveActive || this.paused || this.gameOver) return

    this.spawnClock += dt
    // Process every spawn event whose scheduled time has arrived. If the
    // pooled balloon widgets are full, leave the event queued and retry on
    // the next tick rather than dropping or reordering a balloon.
    while (this.spawnIndex < this.spawnQueue.length) {
      const nextSpawn = this.spawnQueue[this.spawnIndex]
      if (this.spawnClock < nextSpawn.spawnAt) break
      if (!this.createBalloon(nextSpawn.type)) break
      this.spawnIndex += 1
      this.spawnLeft = this.spawnQueue.length - this.spawnIndex
    }

    for (let i = this.balloons.length - 1; i >= 0; i -= 1) {
      const balloon = this.balloons[i]
      const definition = GAME_MAP.balloons[balloon.typeId]
      const speed = GAME_MAP.settings.baseBalloonSpeed *
        definition.speedMultiplier * this.currentWave.speedMultiplier
      balloon.distance += speed * dt
      if (!isFinite(balloon.distance)) balloon.distance = 0
      if (balloon.distance >= PATH_METRICS.total) {
        const escapedDefinition = GAME_MAP.balloons[balloon.typeId]
        this.freeBalloon(balloon)
        this.balloons.splice(i, 1)
        this.lives -= escapedDefinition ? escapedDefinition.leakDamage : 1
        if (this.lives <= 0) {
          this.lives = 0
          this.gameOver = true
          this.waveActive = false
          break
        }
      } else {
        this.getBalloonPosition(balloon)
        this.updateBalloonView(balloon)
      }
    }

    if (!this.gameOver) {
      for (let i = 0; i < this.towers.length; i += 1) {
        const tower = this.towers[i]
        tower.cooldown -= dt
        const type = getMonkeyDefinition(tower.type)
        let target = null
        let bestDistance = (tower.rangeUnits || type.rangeUnits) * RANGE_UNIT_PX

        for (let b = 0; b < this.balloons.length; b += 1) {
          const balloon = this.balloons[b]
          if (balloon.hidden) continue
          const d = distance(tower.x, tower.y, balloon.x, balloon.y)
          if (d < bestDistance) {
            bestDistance = d
            target = balloon
          }
        }

        if (!target) continue
        if (tower.type === 'dart') this.aimTowerAt(tower, target, dt)
        if (tower.cooldown > 0) continue

        tower.cooldown = tower.reload || type.reload
        if (tower.type === 'tack') this.createTackSalvo(tower)
        else this.createProjectile(tower, target)
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const projectile = this.projectiles[i]

      if (projectile.kind === 'tack') {
        const step = projectile.speed * dt
        const oldX = projectile.x
        const oldY = projectile.y
        projectile.x += projectile.vx * step
        projectile.y += projectile.vy * step
        projectile.travelled += step

        // A tack pops the first balloon it crosses, rather than homing onto
        // one target. Segment testing prevents fast tacks skipping balloons.
        let hitIndex = -1
        let closestHit = Infinity
        for (let b = 0; b < this.balloons.length; b += 1) {
          const balloon = this.balloons[b]
          if (balloon.hidden) continue
          const hitDistance = distanceToSegment(
            balloon.x, balloon.y,
            oldX, oldY,
            projectile.x, projectile.y
          )
          if (projectile.hitBalloonIds.indexOf(balloon.id) !== -1) continue
          if (hitDistance <= GAME_MAP.settings.tackHitRadius && hitDistance < closestHit) {
            closestHit = hitDistance
            hitIndex = b
          }
        }

        if (hitIndex >= 0) {
          const balloon = this.balloons[hitIndex]
          if (this.popBalloon(balloon, projectile.damage)) {
            this.freeBalloon(balloon)
            this.balloons.splice(hitIndex, 1)
          }
          projectile.hitBalloonIds.push(balloon.id)
          projectile.remainingPierce -= 1
          if (projectile.remainingPierce <= 0) {
            this.freeProjectile(projectile)
            this.projectiles.splice(i, 1)
          } else {
            this.updateProjectileView(projectile)
          }
        } else if (projectile.travelled >= projectile.maxDistance) {
          this.freeProjectile(projectile)
          this.projectiles.splice(i, 1)
        } else {
          this.updateProjectileView(projectile)
        }
        continue
      }

      let target = null
      for (let b = 0; b < this.balloons.length; b += 1) {
        if (this.balloons[b].id === projectile.targetId &&
            projectile.hitBalloonIds.indexOf(this.balloons[b].id) === -1) {
          target = this.balloons[b]
          break
        }
      }
      if (!target) {
        this.freeProjectile(projectile)
        this.projectiles.splice(i, 1)
        continue
      }

      const dx = target.x - projectile.x
      const dy = target.y - projectile.y
      const d = Math.sqrt(dx * dx + dy * dy)
      const step = projectile.speed * dt
      if (!isFinite(d) || d <= step + GAME_MAP.settings.balloonHitRadius) {
        for (let b = 0; b < this.balloons.length; b += 1) {
          if (this.balloons[b].id === target.id) {
            const hitBalloon = this.balloons[b]
            if (this.popBalloon(hitBalloon, projectile.damage)) {
              this.freeBalloon(hitBalloon)
              this.balloons.splice(b, 1)
            }
            projectile.hitBalloonIds.push(hitBalloon.id)
            projectile.remainingPierce -= 1
            break
          }
        }
        if (projectile.remainingPierce > 0) {
          const tower = this.towers.find((item) => item.id === projectile.towerId)
          let nextTarget = null
          let nearest = Infinity
          const maxRange = tower ? (tower.rangeUnits || getMonkeyDefinition(tower.type).rangeUnits) * RANGE_UNIT_PX : Infinity
          for (let b = 0; b < this.balloons.length; b += 1) {
            const candidate = this.balloons[b]
            if (candidate.hidden || projectile.hitBalloonIds.indexOf(candidate.id) !== -1) continue
            const candidateDistance = distance(tower ? tower.x : projectile.x, tower ? tower.y : projectile.y, candidate.x, candidate.y)
            if (candidateDistance <= maxRange && candidateDistance < nearest) {
              nearest = candidateDistance
              nextTarget = candidate
            }
          }
          if (nextTarget) {
            projectile.targetId = nextTarget.id
            continue
          }
        }
        this.freeProjectile(projectile)
        this.projectiles.splice(i, 1)
      } else if (d > 0) {
        // Dart artwork starts facing right (90 degrees).
        const desiredHeading = normaliseAngle(Math.atan2(dx, -dy) * 180 / Math.PI)
        projectile.angle = normaliseAngle(desiredHeading - 90)
        projectile.x += (dx / d) * step
        projectile.y += (dy / d) * step
        this.updateProjectileView(projectile)
      }
    }

    if (this.spawnLeft === 0 && this.balloons.length === 0 && this.projectiles.length === 0 &&
        this.waveActive) {
      this.waveActive = false
      this.paused = false
      this.waveCleared = true
      this.money += this.currentWave ? this.currentWave.reward : 0
      this.round += 1
    }
  },

  updateUi(force) {
    const hud = this.lives + '|' + this.money + '|' + this.round
    if (force || hud !== this.lastHud) {
      this.lastHud = hud
      setText(this.livesText, '♥ ' + this.lives)
      setText(this.moneyText, '$' + this.money)
      setText(this.roundText, 'ROUND ' + this.round)
    }

    let action = 'START'
    let sub = 'WAVE CONTROL'
    let color = 0x26734a
    if (this.gameOver) {
      action = 'RETRY'
      color = 0x9b4545
    } else if (this.waveActive && this.paused) {
      action = 'RESUME'
      sub = 'GAME PAUSED'
    } else if (this.waveActive) {
      action = 'PAUSE'
      sub = 'IN PROGRESS'
    } else if (this.waveCleared) {
      action = 'NEXT ROUND'
    }
    const footer = action + '|' + sub + '|' + color + '|' + this.mode
    if (force || footer !== this.lastFooter) {
      this.lastFooter = footer
      setText(this.waveButton.titleText, action)
      setText(this.waveButton.subtitleText, sub)
      this.waveButton.bg.setProperty(prop.MORE, { color })
      setText(this.menuButton.titleText, this.mode === 'placing' ? 'CANCEL' : 'MONKEYS')
      setText(this.menuButton.subtitleText, this.mode === 'placing' ? 'BACK' : 'TOWERS')
      this.menuButton.bg.setProperty(prop.MORE, { color: this.mode === 'placing' ? 0x8d4141 : 0x235a83 })
    }

    if (force || this.lastStatusState !== this.gameOver) {
      this.lastStatusState = this.gameOver
      setVisible(this.statusPanel, this.gameOver)
      setVisible(this.statusTitle, this.gameOver)
      setVisible(this.statusLine, this.gameOver)
      if (this.gameOver) {
        setText(this.statusTitle, 'GAME OVER')
        setText(this.statusLine, 'Tap RETRY to start again.')
      }
    }

    const hintVisible = this.mode === 'placing' && !!this.placingType
    if (force || hintVisible !== this.lastPlaceHintVisible) {
      this.lastPlaceHintVisible = hintVisible
      setVisible(this.placeHint, hintVisible)
      if (hintVisible) setText(this.placeHint, 'TAP TO PLACE ' + this.placingType.name)
    }

    // Show a compact round-cleared banner without drawing anything on canvas.
    this.setRoundClearedVisible(this.waveCleared && !this.gameOver && !this.menuOpen)
  },

  setRoundClearedVisible(visible) {
    if (!visible && !this.roundClearedPanel) return
    if (!this.roundClearedPanel) {
      this.roundClearedPanel = createRootRect(84, 58, 306, 96, 0x183d2b, false)
      this.roundClearedPanel.setEnable(false)
      this.roundClearedTitle = createRootText(107, 72, 260, 26, 'ROUND CLEARED!', 19, 0xb2f3ba, false)
      this.roundClearedTitle.setEnable(false)
      this.roundClearedBonus = createRootText(108, 102, 240, 22, '+$0 BONUS', 14, 0xffffff, false)
      this.roundClearedBonus.setEnable(false)
    }

    if (visible) {
      const reward = this.currentWave ? Math.max(0, Number(this.currentWave.reward) || 0) : 0
      const rewardLabel = '+' + String.fromCharCode(36) + reward + ' BONUS'
      setText(this.roundClearedBonus, rewardLabel)
    }

    if (this.lastRoundClearedVisible === visible) return
    this.lastRoundClearedVisible = visible
    setVisible(this.roundClearedPanel, visible)
    setVisible(this.roundClearedTitle, visible)
    setVisible(this.roundClearedBonus, visible)
  }
})

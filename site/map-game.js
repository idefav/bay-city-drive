// Dual-Mode GTA Tactical Map + Playable 2D Linwan City Mini-Cruiser Engine
// Copyright (c) 2026 idefav. Non-Commercial Personal Research Only.

import { INTERSECTIONS, LANDMARKS, RACES, ROADS, WATER_POLYGON, WORLD_BOUNDS } from './data.js?v=20261223'

const ROAD_WIDTHS = {
  express: 26,
  main: 22,
  avenue: 19,
  local: 15,
  residential: 13,
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v))
}

function pointInPolygon(x, z, poly) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i]
    const [xj, zj] = poly[j]
    const intersect = (zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi
    if (intersect) inside = !inside
  }
  return inside
}

function isOnBridgeDeck(x, z) {
  return Math.abs(x - 620) <= 34 && z >= -10 && z <= 740
}

function isBlockedWater(x, z) {
  if (isOnBridgeDeck(x, z)) return false
  return pointInPolygon(x, z, WATER_POLYGON)
}

function generateCityBlocks() {
  // Subtle GTA-style city block silhouettes derived from real Linwan road grid
  const xs = [-920, -370, -60, 240, 620, 930]
  const zs = [-900, -480, -270, -60, 370, 820]
  const blocks = []
  for (let xi = 0; xi < xs.length - 1; xi++) {
    for (let zi = 0; zi < zs.length - 1; zi++) {
      const x0 = xs[xi] + 34
      const x1 = xs[xi + 1] - 34
      const z0 = zs[zi] + 34
      const z1 = zs[zi + 1] - 34
      if (x1 - x0 < 50 || z1 - z0 < 50) continue
      const cx = (x0 + x1) * 0.5
      const cz = (z0 + z1) * 0.5
      if (pointInPolygon(cx, cz, WATER_POLYGON)) continue
      // Subdivide large parcels into architectural building footprints
      const cols = x1 - x0 > 320 ? 3 : 2
      const rows = z1 - z0 > 320 ? 3 : 2
      const pad = 16
      const cellW = (x1 - x0 - pad * (cols - 1)) / cols
      const cellH = (z1 - z0 - pad * (rows - 1)) / rows
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const bx = x0 + c * (cellW + pad)
          const bz = z0 + r * (cellH + pad)
          const bcx = bx + cellW * 0.5
          const bcz = bz + cellH * 0.5
          if (pointInPolygon(bcx, bcz, WATER_POLYGON)) continue
          const isCbd = Math.hypot(bcx + 60, bcz + 60) < 420
          blocks.push({ x: bx, z: bz, w: cellW, h: cellH, cbd: isCbd })
        }
      }
    }
  }
  return blocks
}

function createAmbientTraffic() {
  const agents = []
  const playableRoads = ROADS.filter((r) => r.kind !== 'residential')
  for (let i = 0; i < 22; i++) {
    const road = playableRoads[i % playableRoads.length]
    const dir = i % 2 === 0 ? 1 : -1
    const t = ((i * 0.37) % 1)
    const pos = road.lo + (road.hi - road.lo) * t
    agents.push({
      road,
      dir,
      pos,
      speed: 28 + (i % 5) * 8,
      laneOffset: dir * 5.2,
    })
  }
  return agents
}

export class LinwanMapGame {
  constructor({ canvas, vehicle, audio, onLandmarkSelect, onWantedChange, onHudUpdate, onBanner }) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.audio = audio
    this.onLandmarkSelect = onLandmarkSelect
    this.onWantedChange = onWantedChange
    this.onHudUpdate = onHudUpdate
    this.onBanner = onBanner

    this.blocks = generateCityBlocks()
    this.traffic = createAmbientTraffic()
    this.skidMarks = []
    this.particles = []
    this.police = []

    this.vehicle = vehicle
    this.car = {
      x: 620,
      z: 790,
      vx: 0,
      vz: 0,
      angle: -Math.PI / 2,
      speedKmh: 0,
      drifting: false,
      boosting: false,
      braking: false,
    }

    // Camera state: 'follow' tracks player cruiser; 'overview' allows free drag/zoom
    this.cameraMode = 'follow'
    this.cam = { x: 240, z: 420, zoom: 0.78, targetZoom: 0.78 }
    this.activeRouteId = 'sprint'
    this.gpsTarget = null
    this.selectedLandmarkId = 'bay-park'
    this.lastProximityLandmark = 'bay-park'

    this.wantedLevel = 0
    this.speedingTimer = 0
    this.wantedCooldown = 0
    this.lastSignalViolationAt = 0

    this.keys = new Set()
    this.touchControls = { up: false, down: false, left: false, right: false, drift: false, boost: false }
    this.dragging = false
    this.dragMoved = false
    this.dragStart = { x: 0, y: 0, camX: 0, camZ: 0 }

    this.active = false
    this.rafId = null
    this.lastTime = 0
    this.simTime = 0
    this.hudTick = 0

    this.bindEvents()
    this.resize()
    this.clampCamera()
    this.start()
  }

  setActive(isActive) {
    this.active = isActive
    if (isActive) {
      this.resize()
      this.lastTime = performance.now()
    } else {
      this.keys.clear()
    }
  }

  setVehicle(vehicle) {
    this.vehicle = vehicle
  }

  setRoute(routeId) {
    this.activeRouteId = routeId
    this.gpsTarget = null
    if (routeId && RACES[routeId]) {
      const pts = RACES[routeId].points
      let sx = 0
      let sz = 0
      for (const [px, pz] of pts) {
        sx += px
        sz += pz
      }
      this.cameraMode = 'overview'
      this.cam.x = sx / pts.length
      this.cam.z = sz / pts.length
      this.cam.targetZoom = 0.44
    }
  }

  setGpsToLandmark(landmarkId) {
    const lm = LANDMARKS.find((item) => item.id === landmarkId)
    if (!lm) return
    this.selectedLandmarkId = lm.id
    this.gpsTarget = { x: lm.x, z: lm.z, name: lm.name }
    this.activeRouteId = null
    this.audio.playBlip()
  }

  focusLandmark(landmarkId, switchOverview = true) {
    const lm = LANDMARKS.find((item) => item.id === landmarkId)
    if (!lm) return
    this.selectedLandmarkId = lm.id
    if (switchOverview) {
      this.cameraMode = 'overview'
      this.cam.x = lm.x
      this.cam.z = lm.z
      this.cam.targetZoom = Math.max(this.cam.targetZoom, 0.68)
    }
    this.onLandmarkSelect?.(lm)
  }

  toggleCameraMode(forceMode = null) {
    this.cameraMode = forceMode ?? (this.cameraMode === 'follow' ? 'overview' : 'follow')
    if (this.cameraMode === 'overview') {
      this.cam.x = 0
      this.cam.z = 20
      this.cam.targetZoom = 0.36
    } else {
      this.cam.targetZoom = 0.78
    }
    return this.cameraMode
  }

  resetCar(x = 620, z = 790, angle = -Math.PI / 2) {
    this.car.x = x
    this.car.z = z
    this.car.vx = 0
    this.car.vz = 0
    this.car.angle = angle
    this.car.speedKmh = 0
    this.cameraMode = 'follow'
    this.cam.targetZoom = 0.78
    this.skidMarks = []
  }

  clearWanted(reason = 'LESTER 消星服务 · 通缉已解除') {
    if (this.wantedLevel === 0) return
    this.wantedLevel = 0
    this.police = []
    this.speedingTimer = 0
    this.wantedCooldown = 3.5
    this.onWantedChange?.(0)
    this.audio.playCleared()
    this.onBanner?.({ kind: 'passed', title: 'MISSION PASSED', subtitle: reason })
  }

  raiseWanted(reason) {
    if (this.wantedCooldown > 0 || this.wantedLevel >= 5) return
    this.wantedLevel += 1
    this.wantedCooldown = 4.2
    this.spawnPoliceUnits()
    this.onWantedChange?.(this.wantedLevel)
    this.audio.playWantedUp()
    this.onBanner?.({
      kind: 'wanted',
      title: `WANTED LEVEL ${'★'.repeat(this.wantedLevel)}`,
      subtitle: reason,
    })
  }

  spawnPoliceUnits() {
    while (this.police.length < Math.min(3, this.wantedLevel)) {
      const angle = Math.random() * Math.PI * 2
      const dist = 260 + Math.random() * 140
      let px = clamp(this.car.x + Math.cos(angle) * dist, -920, 920)
      let pz = clamp(this.car.z + Math.sin(angle) * dist, -900, 820)
      if (isBlockedWater(px, pz)) {
        px = -60
        pz = -60
      }
      this.police.push({ x: px, z: pz, angle: 0, speed: 120 + this.wantedLevel * 18 })
    }
  }

  setTouchControl(name, pressed) {
    if (name in this.touchControls) {
      this.touchControls[name] = pressed
      if (pressed && this.cameraMode === 'overview') {
        this.cameraMode = 'follow'
        this.cam.targetZoom = Math.max(this.cam.targetZoom, 0.72)
      }
    }
  }

  getSnapshot() {
    return {
      x: Math.round(this.car.x),
      z: Math.round(this.car.z),
      speedKmh: Math.round(this.car.speedKmh),
      street: this.detectStreet(this.car.x, this.car.z).name,
      wantedLevel: this.wantedLevel,
      cameraMode: this.cameraMode,
      activeRouteId: this.activeRouteId,
      selectedLandmarkId: this.selectedLandmarkId,
    }
  }

  bindEvents() {
    this._onResize = () => this.resize()
    window.addEventListener('resize', this._onResize)

    this._onKeyDown = (e) => {
      if (!this.active) return
      const tag = document.activeElement?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      const driveCodes = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight']
      if (driveCodes.includes(e.code)) {
        e.preventDefault()
        this.keys.add(e.code)
        if (this.cameraMode === 'overview' && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
          this.cameraMode = 'follow'
          this.cam.targetZoom = Math.max(this.cam.targetZoom, 0.72)
        }
      }
    }

    this._onKeyUp = (e) => {
      this.keys.delete(e.code)
    }

    this._onBlur = () => {
      this.keys.clear()
      for (const k of Object.keys(this.touchControls)) this.touchControls[k] = false
    }

    window.addEventListener('keydown', this._onKeyDown)
    window.addEventListener('keyup', this._onKeyUp)
    window.addEventListener('blur', this._onBlur)

    this._onPointerDown = (e) => {
      this.dragging = true
      this.dragMoved = false
      this.dragStart = { x: e.clientX, y: e.clientY, camX: this.cam.x, camZ: this.cam.z }
      this.canvas.setPointerCapture?.(e.pointerId)
    }

    this._onPointerMove = (e) => {
      if (!this.dragging) return
      const dx = e.clientX - this.dragStart.x
      const dy = e.clientY - this.dragStart.y
      if (Math.hypot(dx, dy) > 5) {
        this.dragMoved = true
        this.cameraMode = 'overview'
      }
      if (this.dragMoved) {
        const scale = this.worldScale()
        this.cam.x = clamp(this.dragStart.camX - dx / scale, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX)
        this.cam.z = clamp(this.dragStart.camZ - dy / scale, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ)
      }
    }

    this._onPointerUp = (e) => {
      if (!this.dragging) return
      this.dragging = false
      if (!this.dragMoved) {
        this.handleClick(e)
      }
    }

    this._onWheel = (e) => {
      e.preventDefault()
      const factor = e.deltaY < 0 ? 1.12 : 0.89
      this.cam.targetZoom = clamp(this.cam.targetZoom * factor, 0.28, 1.85)
    }

    this.canvas.addEventListener('pointerdown', this._onPointerDown)
    this.canvas.addEventListener('pointermove', this._onPointerMove)
    this.canvas.addEventListener('pointerup', this._onPointerUp)
    this.canvas.addEventListener('pointercancel', this._onPointerUp)
    this.canvas.addEventListener('wheel', this._onWheel, { passive: false })
  }

  handleClick(e) {
    const rect = this.canvas.getBoundingClientRect()
    const sx = e.clientX - rect.left
    const sy = e.clientY - rect.top
    const { x: wx, z: wz } = this.screenToWorld(sx, sy)

    let best = null
    let bestDist = 115 / Math.max(0.45, this.cam.zoom)
    for (const lm of LANDMARKS) {
      const d = Math.hypot(wx - lm.x, wz - lm.z)
      if (d < bestDist) {
        best = lm
        bestDist = d
      }
    }
    if (best) {
      this.selectedLandmarkId = best.id
      this.audio.playBlip()
      this.onLandmarkSelect?.(best)
    } else {
      // Double-purpose tactical waypoint: click anywhere on map to drop custom purple GPS pin
      this.gpsTarget = { x: clamp(wx, -960, 960), z: clamp(wz, -940, 860), name: '自定义 GPS 标记点' }
      this.activeRouteId = null
      this.audio.playBlip()
    }
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect()
    if (rect.width < 10 || rect.height < 10) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.width = rect.width
    this.height = rect.height
    this.canvas.width = Math.round(rect.width * dpr)
    this.canvas.height = Math.round(rect.height * dpr)
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.clampCamera()
  }

  clampCamera() {
    const s = this.worldScale()
    if (!s || !this.width || !this.height) return
    const halfW = this.width / (2 * s)
    const halfH = this.height / (2 * s)
    const pad = 36
    const minX = WORLD_BOUNDS.minX - pad + halfW
    const maxX = WORLD_BOUNDS.maxX + pad - halfW
    const minZ = WORLD_BOUNDS.minZ - pad + halfH
    const maxZ = WORLD_BOUNDS.maxZ + pad - halfH
    this.cam.x = minX <= maxX ? clamp(this.cam.x, minX, maxX) : 0
    this.cam.z = minZ <= maxZ ? clamp(this.cam.z, minZ, maxZ) : 0
  }

  worldScale() {
    const base = Math.min(this.width || 800, this.height || 560) / 1080
    return base * this.cam.zoom
  }

  worldToScreen(wx, wz) {
    const s = this.worldScale()
    return {
      x: (wx - this.cam.x) * s + (this.width || 800) * 0.5,
      y: (wz - this.cam.z) * s + (this.height || 560) * 0.5,
    }
  }

  screenToWorld(sx, sy) {
    const s = this.worldScale()
    return {
      x: (sx - (this.width || 800) * 0.5) / s + this.cam.x,
      z: (sy - (this.height || 560) * 0.5) / s + this.cam.z,
    }
  }

  detectStreet(x, z) {
    let best = { name: '临湾市城区', limit: 60, dist: Infinity }
    for (const road of ROADS) {
      const dist = road.north ? Math.abs(x - road.fixed) : Math.abs(z - road.fixed)
      const along = road.north ? z : x
      if (along >= road.lo - 35 && along <= road.hi + 35 && dist < best.dist) {
        best = { name: road.name, limit: road.limit, dist }
      }
    }
    return best.dist <= 48 ? best : { name: '临湾市自由区', limit: 60, dist: best.dist }
  }

  signalPhase(inter, timeSec) {
    if (!inter.signalized) return 'none'
    const cycle = 20
    const t = (timeSec + inter.offset) % cycle
    if (t < 8) return 'ns-green'
    if (t < 10) return 'yellow'
    if (t < 18) return 'ew-green'
    return 'yellow'
  }

  start() {
    this.lastTime = performance.now()
    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000))
      this.lastTime = now
      if (this.active) {
        this.update(dt)
        this.render()
      }
      this.rafId = requestAnimationFrame(loop)
    }
    this.rafId = requestAnimationFrame(loop)
  }

  update(dt) {
    this.simTime += dt
    if (this.wantedCooldown > 0) this.wantedCooldown = Math.max(0, this.wantedCooldown - dt)

    // Smooth camera zoom
    this.cam.zoom += (this.cam.targetZoom - this.cam.zoom) * Math.min(1, dt * 8)

    this.updateCar(dt)
    this.updateTraffic(dt)
    this.updatePolice(dt)
    this.updateParticles(dt)

    if (this.cameraMode === 'follow') {
      const lookAhead = Math.min(75, this.car.speedKmh * 0.22)
      const tx = this.car.x + Math.cos(this.car.angle) * lookAhead
      const tz = this.car.z + Math.sin(this.car.angle) * lookAhead
      const followRate = Math.min(1, dt * 6.5)
      this.cam.x += (tx - this.cam.x) * followRate
      this.cam.z += (tz - this.cam.z) * followRate
    }
    this.clampCamera()

    this.hudTick += dt
    if (this.hudTick >= 0.1) {
      this.hudTick = 0
      const street = this.detectStreet(this.car.x, this.car.z)
      this.onHudUpdate?.({
        speedKmh: Math.round(this.car.speedKmh),
        street: street.name,
        limit: street.limit,
        x: Math.round(this.car.x),
        z: Math.round(this.car.z),
        boosting: this.car.boosting,
        drifting: this.car.drifting,
        cameraMode: this.cameraMode,
      })
    }
  }

  updateCar(dt) {
    const up = this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchControls.up
    const down = this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchControls.down
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchControls.left
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchControls.right
    const drift = this.keys.has('Space') || this.touchControls.drift
    const boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchControls.boost

    const tune = this.vehicle.cruiser
    const fx = Math.cos(this.car.angle)
    const fz = Math.sin(this.car.angle)
    const rx = -fz
    const rz = fx

    const forwardVel = this.car.vx * fx + this.car.vz * fz
    const lateralVel = this.car.vx * rx + this.car.vz * rz

    let accel = 0
    if (up) accel += tune.accel * (boost ? 1.48 : 1)
    if (down) accel -= forwardVel > 8 ? tune.accel * 1.45 : tune.accel * 0.65

    this.car.braking = down && forwardVel > 8
    this.car.boosting = Boolean(boost && up)

    // Speed-sensitive steering
    const steerInput = (right ? 1 : 0) - (left ? 1 : 0)
    const speedMag = Math.hypot(this.car.vx, this.car.vz)
    const steerAuthority = clamp(speedMag / 34, 0, 1) * (forwardVel >= -2 ? 1 : -1)
    const turnRate = tune.turn * (drift ? 1.32 : 1.0)
    this.car.angle += steerInput * turnRate * steerAuthority * dt

    const nextFx = Math.cos(this.car.angle)
    const nextFz = Math.sin(this.car.angle)
    const nextRx = -nextFz
    const nextRz = nextFx

    const maxWorldSpeed = (tune.maxSpeed * (boost ? 1.12 : 1)) * 0.72
    let nextForward = clamp(forwardVel + accel * dt, -72, maxWorldSpeed)
    // Natural rolling & aerodynamic drag
    if (!up && !down) {
      nextForward *= Math.pow(0.28, dt)
    }
    const lateralDamping = drift ? tune.driftGrip : 0.08
    const nextLateral = lateralVel * Math.pow(lateralDamping, dt * 8)

    this.car.vx = nextFx * nextForward + nextRx * nextLateral
    this.car.vz = nextFz * nextForward + nextRz * nextLateral

    const nextX = clamp(this.car.x + this.car.vx * dt, WORLD_BOUNDS.minX + 45, WORLD_BOUNDS.maxX - 45)
    const nextZ = clamp(this.car.z + this.car.vz * dt, WORLD_BOUNDS.minZ + 45, WORLD_BOUNDS.maxZ - 45)

    if (isBlockedWater(nextX, nextZ)) {
      // Soft guardrail bounce keeps player safely on bridge or shore
      this.car.vx *= -0.32
      this.car.vz *= -0.32
    } else {
      this.car.x = nextX
      this.car.z = nextZ
    }

    const curSpeed = Math.hypot(this.car.vx, this.car.vz)
    this.car.speedKmh = Math.min(tune.maxSpeed * (boost ? 1.08 : 1), curSpeed / 0.72)
    this.car.drifting = Boolean(drift && curSpeed > 42 && Math.abs(nextLateral) > 12)

    // Leave drift tire marks
    if (this.car.drifting || (this.car.braking && curSpeed > 75)) {
      const rearX = this.car.x - nextFx * 8
      const rearZ = this.car.z - nextFz * 8
      this.skidMarks.push(
        { x: rearX + nextRx * 4.5, z: rearZ + nextRz * 4.5, alpha: 0.55 },
        { x: rearX - nextRx * 4.5, z: rearZ - nextRz * 4.5, alpha: 0.55 },
      )
      if (this.skidMarks.length > 260) this.skidMarks.splice(0, this.skidMarks.length - 260)
    }

    // Nitro flame particles
    if (this.car.boosting && curSpeed > 25) {
      this.particles.push({
        x: this.car.x - nextFx * 12 + (Math.random() - 0.5) * 4,
        z: this.car.z - nextFz * 12 + (Math.random() - 0.5) * 4,
        vx: -nextFx * 45 + (Math.random() - 0.5) * 20,
        vz: -nextFz * 45 + (Math.random() - 0.5) * 20,
        life: 0.32,
        color: Math.random() > 0.4 ? '#ffd526' : '#38d9ff',
      })
    }

    this.checkTrafficRulesAndLandmarks(dt)
  }

  checkTrafficRulesAndLandmarks(dt) {
    // 1. High-speed reckless driving raises wanted stars
    if (this.car.speedKmh > 175) {
      this.speedingTimer += dt
      if (this.speedingTimer > 2.3) {
        this.speedingTimer = 0
        this.raiseWanted('临湾交警通报：超速飙车超过 175 km/h')
      }
    } else {
      this.speedingTimer = Math.max(0, this.speedingTimer - dt * 0.6)
    }

    // 2. Red-light violation check
    if (this.car.speedKmh > 78 && this.simTime - this.lastSignalViolationAt > 4.5) {
      for (const inter of INTERSECTIONS) {
        if (!inter.signalized) continue
        if (Math.hypot(this.car.x - inter.x, this.car.z - inter.z) < 22) {
          const phase = this.signalPhase(inter, this.simTime)
          const movingNS = Math.abs(Math.sin(this.car.angle)) > Math.abs(Math.cos(this.car.angle))
          const red = (movingNS && phase === 'ew-green') || (!movingNS && phase === 'ns-green')
          if (red) {
            this.lastSignalViolationAt = this.simTime
            this.raiseWanted('信号灯抓拍：高速闯红灯')
            break
          }
        }
      }
    }

    // 3. Landmark proximity & Safehouse wanted clear
    for (const lm of LANDMARKS) {
      const d = Math.hypot(this.car.x - lm.x, this.car.z - lm.z)
      if (d < Math.min(72, lm.radius * 0.65)) {
        if (lm.kind === 'safehouse' && this.wantedLevel > 0) {
          this.clearWanted('已驶入南湾花园安全屋 · 通缉星级归零')
        }
        if (this.lastProximityLandmark !== lm.id && this.car.speedKmh > 12) {
          this.lastProximityLandmark = lm.id
          this.selectedLandmarkId = lm.id
          this.audio.playBlip()
          this.onLandmarkSelect?.(lm)
          this.onBanner?.({ kind: 'landmark', title: lm.name, subtitle: `${lm.en} · ${lm.tag}` })
        }
        break
      }
    }

    // 4. Custom GPS arrival
    if (this.gpsTarget && Math.hypot(this.car.x - this.gpsTarget.x, this.car.z - this.gpsTarget.z) < 42) {
      const destName = this.gpsTarget.name
      this.gpsTarget = null
      this.audio.playCleared()
      this.onBanner?.({ kind: 'passed', title: 'DESTINATION REACHED', subtitle: `已抵达导航目的地：${destName}` })
    }
  }

  updateTraffic(dt) {
    for (const a of this.traffic) {
      a.pos += a.dir * a.speed * dt
      if (a.pos > a.road.hi) {
        a.pos = a.road.hi
        a.dir = -1
        a.laneOffset = -5.2
      } else if (a.pos < a.road.lo) {
        a.pos = a.road.lo
        a.dir = 1
        a.laneOffset = 5.2
      }
    }
  }

  updatePolice(dt) {
    if (this.wantedLevel === 0) return
    for (const unit of this.police) {
      const dx = this.car.x - unit.x
      const dz = this.car.z - unit.z
      const dist = Math.hypot(dx, dz) || 1
      unit.angle = Math.atan2(dz, dx)
      const spd = Math.min(unit.speed, dist > 38 ? unit.speed : 24)
      const nx = unit.x + (dx / dist) * spd * dt
      const nz = unit.z + (dz / dist) * spd * dt
      if (!isBlockedWater(nx, nz)) {
        unit.x = nx
        unit.z = nz
      }
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.x += p.vx * dt
      p.z += p.vz * dt
      p.life -= dt
      if (p.life <= 0) this.particles.splice(i, 1)
    }
    for (let i = this.skidMarks.length - 1; i >= 0; i--) {
      this.skidMarks[i].alpha -= dt * 0.035
      if (this.skidMarks[i].alpha <= 0.02) this.skidMarks.splice(i, 1)
    }
  }

  render() {
    const ctx = this.ctx
    const w = this.width || 800
    const h = this.height || 560
    const s = this.worldScale()

    // 1. Tactical land base
    ctx.fillStyle = '#0d1420'
    ctx.fillRect(0, 0, w, h)

    ctx.save()
    ctx.translate(w * 0.5 - this.cam.x * s, h * 0.5 - this.cam.z * s)
    ctx.scale(s, s)

    // 2. Tactical coordinate grid
    ctx.strokeStyle = 'rgba(130, 165, 210, 0.06)'
    ctx.lineWidth = 1.4 / s
    ctx.beginPath()
    for (let g = -1000; g <= 1000; g += 200) {
      ctx.moveTo(g, -1020)
      ctx.lineTo(g, 1020)
      ctx.moveTo(-1020, g)
      ctx.lineTo(1020, g)
    }
    ctx.stroke()

    // 3. Bay water polygon + coastal contour glow
    ctx.beginPath()
    WATER_POLYGON.forEach(([wx, wz], idx) => {
      if (idx === 0) ctx.moveTo(wx, wz)
      else ctx.lineTo(wx, wz)
    })
    ctx.closePath()
    const waterGrad = ctx.createLinearGradient(346, 10, 1020, 1020)
    waterGrad.addColorStop(0, '#092238')
    waterGrad.addColorStop(1, '#061524')
    ctx.fillStyle = waterGrad
    ctx.fill()
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)'
    ctx.lineWidth = 3
    ctx.stroke()

    // Animated water sonar ripple lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)'
    ctx.lineWidth = 1.5
    const waveOffset = (this.simTime * 14) % 48
    for (let wz = 60; wz < 980; wz += 48) {
      ctx.beginPath()
      ctx.moveTo(370, wz + waveOffset)
      ctx.lineTo(990, wz + waveOffset)
      ctx.stroke()
    }

    // 4. City building blocks
    for (const b of this.blocks) {
      ctx.fillStyle = b.cbd ? '#1b2638' : '#141d2c'
      ctx.fillRect(b.x, b.z, b.w, b.h)
      ctx.strokeStyle = b.cbd ? 'rgba(255, 213, 38, 0.14)' : 'rgba(148, 163, 184, 0.08)'
      ctx.lineWidth = 1.2
      ctx.strokeRect(b.x, b.z, b.w, b.h)
    }

    // 5. Streets & special structures (tunnels first, surface roads, bridge & flyover on top)
    const drawRoad = (road) => {
      const rw = ROAD_WIDTHS[road.profile] ?? 18
      const x1 = road.north ? road.fixed : road.lo
      const z1 = road.north ? road.lo : road.fixed
      const x2 = road.north ? road.fixed : road.hi
      const z2 = road.north ? road.hi : road.fixed

      // Road curb shadow
      ctx.lineCap = 'square'
      ctx.strokeStyle = road.kind === 'flyover' ? 'rgba(0, 0, 0, 0.55)' : '#070b11'
      ctx.lineWidth = rw + 5
      ctx.beginPath()
      ctx.moveTo(x1, z1)
      ctx.lineTo(x2, z2)
      ctx.stroke()

      // Road asphalt body
      ctx.strokeStyle = road.kind === 'bridge' ? '#364459' : road.kind === 'flyover' ? '#3a4254' : '#263142'
      ctx.lineWidth = rw
      ctx.beginPath()
      ctx.moveTo(x1, z1)
      ctx.lineTo(x2, z2)
      ctx.stroke()

      // Center divider line
      ctx.strokeStyle = road.kind === 'flyover' ? 'rgba(255, 213, 38, 0.7)' : 'rgba(255, 213, 38, 0.35)'
      ctx.lineWidth = 1.6
      ctx.setLineDash(road.kind === 'bridge' ? [14, 10] : [18, 14])
      ctx.beginPath()
      ctx.moveTo(x1, z1)
      ctx.lineTo(x2, z2)
      ctx.stroke()
      ctx.setLineDash([])

      // Subsea tunnel dashed highlight segment
      if (road.kind === 'tunnel' && road.structure) {
        ctx.strokeStyle = '#38bdf8'
        ctx.lineWidth = rw + 4
        ctx.setLineDash([12, 10])
        ctx.beginPath()
        ctx.moveTo(road.fixed, road.structure[0])
        ctx.lineTo(road.fixed, road.structure[1])
        ctx.stroke()
        ctx.setLineDash([])
      }

      // Bay Cable Bridge twin pylon markers
      if (road.kind === 'bridge' && road.structure) {
        ctx.strokeStyle = '#ffd526'
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.moveTo(road.fixed - rw * 0.55, road.structure[0])
        ctx.lineTo(road.fixed - rw * 0.55, road.structure[1])
        ctx.moveTo(road.fixed + rw * 0.55, road.structure[0])
        ctx.lineTo(road.fixed + rw * 0.55, road.structure[1])
        ctx.stroke()
        // Cable towers
        for (const tz of [220, 510]) {
          ctx.fillStyle = '#ffd526'
          ctx.fillRect(road.fixed - rw * 0.78, tz - 5, rw * 1.56, 10)
        }
      }
    }

    ROADS.filter((r) => r.kind !== 'flyover' && r.kind !== 'bridge').forEach(drawRoad)
    ROADS.filter((r) => r.kind === 'bridge' || r.kind === 'flyover').forEach(drawRoad)

    // 6. Active GTA Purple GPS Race / Waypoint Path
    if (this.activeRouteId && RACES[this.activeRouteId]) {
      const pts = RACES[this.activeRouteId].points
      ctx.save()
      ctx.strokeStyle = 'rgba(178, 92, 255, 0.34)'
      ctx.lineWidth = 18
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      ctx.beginPath()
      pts.forEach(([px, pz], idx) => (idx === 0 ? ctx.moveTo(px, pz) : ctx.lineTo(px, pz)))
      ctx.stroke()

      ctx.strokeStyle = '#c47bff'
      ctx.lineWidth = 7
      ctx.setLineDash([22, 12])
      ctx.lineDashOffset = -this.simTime * 55
      ctx.stroke()
      ctx.restore()
    } else if (this.gpsTarget) {
      // Manhattan-style GPS route to custom target
      ctx.save()
      ctx.strokeStyle = '#c47bff'
      ctx.lineWidth = 6
      ctx.setLineDash([16, 10])
      ctx.lineDashOffset = -this.simTime * 48
      ctx.beginPath()
      ctx.moveTo(this.car.x, this.car.z)
      ctx.lineTo(this.gpsTarget.x, this.car.z)
      ctx.lineTo(this.gpsTarget.x, this.gpsTarget.z)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = '#c47bff'
      ctx.beginPath()
      ctx.arc(this.gpsTarget.x, this.gpsTarget.z, 13, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    // 7. Traffic signal intersections
    for (const inter of INTERSECTIONS) {
      if (!inter.signalized) continue
      const phase = this.signalPhase(inter, this.simTime)
      const nsColor = phase === 'ns-green' ? '#22c55e' : phase === 'yellow' ? '#facc15' : '#ef4444'
      const ewColor = phase === 'ew-green' ? '#22c55e' : phase === 'yellow' ? '#facc15' : '#ef4444'
      ctx.fillStyle = nsColor
      ctx.fillRect(inter.x - 3, inter.z - 15, 6, 4)
      ctx.fillRect(inter.x - 3, inter.z + 11, 6, 4)
      ctx.fillStyle = ewColor
      ctx.fillRect(inter.x - 15, inter.z - 3, 4, 6)
      ctx.fillRect(inter.x + 11, inter.z - 3, 4, 6)
    }

    // 8. Drift tire marks
    for (const mark of this.skidMarks) {
      ctx.fillStyle = `rgba(5, 7, 10, ${mark.alpha.toFixed(2)})`
      ctx.beginPath()
      ctx.arc(mark.x, mark.z, 2.8, 0, Math.PI * 2)
      ctx.fill()
    }

    // 9. Ambient civilian traffic blips
    ctx.fillStyle = 'rgba(203, 213, 225, 0.55)'
    for (const a of this.traffic) {
      const tx = a.road.north ? a.road.fixed + a.laneOffset : a.pos
      const tz = a.road.north ? a.pos : a.road.fixed + a.laneOffset
      ctx.save()
      ctx.translate(tx, tz)
      ctx.rotate(a.road.north ? (a.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : a.dir > 0 ? 0 : Math.PI)
      ctx.fillRect(-5, -2.5, 10, 5)
      ctx.restore()
    }

    // 10. Landmark blips & mission halos
    const pulse = (Math.sin(this.simTime * 4) + 1) * 0.5
    for (const lm of LANDMARKS) {
      const selected = lm.id === this.selectedLandmarkId
      const blipColor =
        lm.kind === 'safehouse'
          ? '#22c55e'
          : lm.kind === 'spawn' || lm.kind === 'bridge'
            ? '#ffd526'
            : lm.kind === 'tunnel'
              ? '#38bdf8'
              : '#f8fafc'

      // Pulsing interactive mission ring
      ctx.strokeStyle = selected ? '#ffd526' : blipColor
      ctx.globalAlpha = selected ? 0.8 : 0.25 + pulse * 0.25
      ctx.lineWidth = selected ? 3.5 : 2
      ctx.beginPath()
      ctx.arc(lm.x, lm.z, (selected ? 34 : 24) + pulse * 8, 0, Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = 1

      // Blip badge disc
      ctx.fillStyle = '#070a10'
      ctx.beginPath()
      ctx.arc(lm.x, lm.z, 15, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = blipColor
      ctx.lineWidth = 3
      ctx.stroke()

      ctx.fillStyle = blipColor
      ctx.font = '700 13px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const glyph =
        lm.kind === 'safehouse' ? 'H' : lm.kind === 'spawn' ? '⚑' : lm.kind === 'cbd' ? '★' : lm.kind === 'tunnel' ? 'T' : '◆'
      ctx.fillText(glyph, lm.x, lm.z + 0.5)
    }

    // 11. Road name labels
    if (this.cam.zoom >= 0.42) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.52)'
      ctx.font = '600 14px "PingFang SC", system-ui, sans-serif'
      ctx.textAlign = 'center'
      for (const road of ROADS) {
        const mid = (road.lo + road.hi) * 0.5
        ctx.save()
        if (road.north) {
          ctx.translate(road.fixed - 20, mid)
          ctx.rotate(-Math.PI / 2)
        } else {
          ctx.translate(mid, road.fixed - 18)
        }
        ctx.fillText(road.name, 0, 0)
        ctx.restore()
      }
    }

    // 12. Nitro particles
    for (const p of this.particles) {
      ctx.fillStyle = p.color
      ctx.globalAlpha = clamp(p.life * 3, 0, 1)
      ctx.beginPath()
      ctx.arc(p.x, p.z, 3.8, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // 13. Police interceptor units when wanted
    const sirenRed = Math.floor(this.simTime * 10) % 2 === 0
    for (const unit of this.police) {
      ctx.save()
      ctx.translate(unit.x, unit.z)
      ctx.rotate(unit.angle)
      // Flashing strobe aura
      ctx.fillStyle = sirenRed ? 'rgba(239, 68, 68, 0.38)' : 'rgba(59, 130, 246, 0.38)'
      ctx.beginPath()
      ctx.arc(0, 0, 22, 0, Math.PI * 2)
      ctx.fill()
      // Cruiser body
      ctx.fillStyle = '#0f172a'
      ctx.strokeStyle = '#f8fafc'
      ctx.lineWidth = 2
      ctx.fillRect(-11, -6, 22, 12)
      ctx.strokeRect(-11, -6, 22, 12)
      // Roof lightbar
      ctx.fillStyle = sirenRed ? '#ff2a4b' : '#2f8bff'
      ctx.fillRect(-2, -5.5, 4, 5.5)
      ctx.fillStyle = sirenRed ? '#2f8bff' : '#ff2a4b'
      ctx.fillRect(-2, 0, 4, 5.5)
      ctx.restore()
    }

    // 14. Player hero cruiser vehicle
    this.drawPlayerCar(ctx)

    ctx.restore()

    // 14b. Screen-space landmark pills with safe-area bounds (never clipped or under top toolbar)
    const topSafe = w < 640 ? 84 : 52
    const bottomSafe = w < 640 ? h - 88 : h - 102
    ctx.save()
    ctx.font = '700 12px "PingFang SC", system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const lm of LANDMARKS) {
      const selected = lm.id === this.selectedLandmarkId
      if (this.cam.zoom <= 0.34 && !selected) continue
      const pt = this.worldToScreen(lm.x, lm.z)
      if (pt.x < 16 || pt.x > w - 16 || pt.y < topSafe || pt.y > bottomSafe) continue
      const label = lm.name.split(' · ')[0]
      const tw = ctx.measureText(label).width
      const pillW = tw + 14
      const pillH = 20
      const lx = clamp(pt.x, pillW * 0.5 + 10, w - pillW * 0.5 - 10)
      const ly = clamp(pt.y + 18, topSafe + pillH * 0.5 + 2, bottomSafe - pillH * 0.5)
      ctx.fillStyle = selected ? 'rgba(255, 219, 35, 0.95)' : 'rgba(7, 10, 16, 0.84)'
      ctx.fillRect(lx - pillW * 0.5, ly - pillH * 0.5, pillW, pillH)
      ctx.fillStyle = selected ? '#14171a' : '#f1f5f9'
      ctx.fillText(label, lx, ly + 0.5)
    }
    ctx.restore()

    // 15. Police red/blue screen vignette when wanted
    if (this.wantedLevel > 0) {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.35, w * 0.5, h * 0.5, Math.max(w, h) * 0.65)
      grad.addColorStop(0, 'rgba(0,0,0,0)')
      grad.addColorStop(1, sirenRed ? 'rgba(255, 42, 75, 0.20)' : 'rgba(47, 139, 255, 0.20)')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)
    }
  }

  drawPlayerCar(ctx) {
    const { x, z, angle, braking, boosting } = this.car
    ctx.save()
    ctx.translate(x, z)
    ctx.rotate(angle)

    // Headlight beam cones
    const beam = ctx.createLinearGradient(10, 0, 76, 0)
    beam.addColorStop(0, 'rgba(255, 248, 200, 0.42)')
    beam.addColorStop(1, 'rgba(255, 248, 200, 0)')
    ctx.fillStyle = beam
    ctx.beginPath()
    ctx.moveTo(10, -5)
    ctx.lineTo(76, -24)
    ctx.lineTo(76, 24)
    ctx.lineTo(10, 5)
    ctx.closePath()
    ctx.fill()

    // Player radar triangle aura
    ctx.strokeStyle = this.vehicle.colorHex
    ctx.globalAlpha = 0.45
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.arc(0, 0, 21, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = 1

    // Car body shell
    ctx.fillStyle = this.vehicle.colorHex
    ctx.strokeStyle = '#090b10'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(-14, -7.5, 28, 15, 4)
    ctx.fill()
    ctx.stroke()

    // Windshield & cabin roof
    ctx.fillStyle = '#0e1726'
    ctx.beginPath()
    ctx.roundRect(-6, -5.2, 13, 10.4, 2.5)
    ctx.fill()

    // Taillights / Brake glow
    ctx.fillStyle = braking ? '#ff2a3c' : 'rgba(255, 58, 76, 0.72)'
    ctx.fillRect(-14.5, -6, 2.6, 12)
    if (braking) {
      ctx.fillStyle = 'rgba(255, 42, 60, 0.4)'
      ctx.beginPath()
      ctx.arc(-15, 0, 12, 0, Math.PI * 2)
      ctx.fill()
    }

    // Nitro glow
    if (boosting) {
      ctx.fillStyle = '#38d9ff'
      ctx.beginPath()
      ctx.moveTo(-14, -4)
      ctx.lineTo(-27 - Math.random() * 8, 0)
      ctx.lineTo(-14, 4)
      ctx.closePath()
      ctx.fill()
    }

    ctx.restore()
  }

  dispose() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId)
    window.removeEventListener('resize', this._onResize)
    window.removeEventListener('keydown', this._onKeyDown)
    window.removeEventListener('keyup', this._onKeyUp)
    window.removeEventListener('blur', this._onBlur)
    this.canvas.removeEventListener('pointerdown', this._onPointerDown)
    this.canvas.removeEventListener('pointermove', this._onPointerMove)
    this.canvas.removeEventListener('pointerup', this._onPointerUp)
    this.canvas.removeEventListener('pointercancel', this._onPointerUp)
    this.canvas.removeEventListener('wheel', this._onWheel)
  }
}

// Bay City Drive · GTA Interactive Portal Controller
// Copyright (c) 2026 idefav. Non-Commercial Personal Research Only.

import { GtaAudioEngine } from './audio.js'
import {
  CONTROL_MAPPINGS,
  LANDMARKS,
  LOADING_TIPS,
  MISSIONS,
  RT_CLIMATES,
  VEHICLES,
} from './data.js'
import { LinwanMapGame } from './map-game.js'

const TAB_ORDER = ['map', 'garage', 'rt', 'missions', 'controls', 'brief']
const RADIO_LABELS = {
  off: 'RADIO: OFF',
  synth: 'RADIO: BAY SYNTH',
  midnight: 'RADIO: MIDNIGHT',
}

const audio = new GtaAudioEngine()

const state = {
  activeTab: 'map',
  selectedVehicleId: VEHICLES[0].id,
  garageAngleIdx: 0,
  rtClimateId: RT_CLIMATES[0].id,
  controlPlatform: 'keyboard',
  deferredInstallPrompt: null,
}

let mapGame = null
let bannerTimer = null
let toastTimer = null

function $(selector) {
  return document.querySelector(selector)
}

function showToast(text) {
  const el = $('#portal-toast')
  if (!el) return
  el.textContent = text
  el.classList.add('is-visible')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2400)
}

function showMapBanner({ kind = 'landmark', title, subtitle }) {
  const el = $('#map-banner')
  if (!el) return
  el.dataset.kind = kind
  el.querySelector('strong').textContent = title
  el.querySelector('span').textContent = subtitle
  el.classList.add('is-visible')
  clearTimeout(bannerTimer)
  bannerTimer = setTimeout(() => el.classList.remove('is-visible'), 2600)
}

function getVehicle(id = state.selectedVehicleId) {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0]
}

/* ==================== 1. GTA LOADING SPLASH ==================== */
function initLoader() {
  const loader = $('#gta-loader')
  if (!loader) return

  const skipImmediately =
    sessionStorage.getItem('bcd_portal_loaded') === '1' ||
    new URLSearchParams(window.location.search).get('skipIntro') === '1'

  if (skipImmediately) {
    loader.classList.add('is-hidden')
    return
  }

  const slides = Array.from(loader.querySelectorAll('.loader-slide'))
  const tipEl = $('#loader-tip')
  const pctEl = $('#loader-pct')
  const barEl = $('#loader-bar-fill')

  let pct = 0
  let slideIdx = 0
  let tipIdx = 0
  let closed = false

  const closeLoader = () => {
    if (closed) return
    closed = true
    clearInterval(progressTimer)
    clearInterval(slideTimer)
    sessionStorage.setItem('bcd_portal_loaded', '1')
    loader.classList.add('is-hidden')
    window.removeEventListener('keydown', onAnyKey)
  }

  const onAnyKey = () => closeLoader()
  window.addEventListener('keydown', onAnyKey, { once: true })
  $('#loader-skip-btn')?.addEventListener('click', () => {
    audio.playConfirm()
    closeLoader()
  })

  const progressTimer = setInterval(() => {
    pct = Math.min(100, pct + 7)
    if (pctEl) pctEl.textContent = `${pct}%`
    if (barEl) barEl.style.width = `${pct}%`
    if (pct >= 100) {
      setTimeout(closeLoader, 240)
    }
  }, 115)

  const slideTimer = setInterval(() => {
    slides[slideIdx]?.classList.remove('is-active')
    slideIdx = (slideIdx + 1) % slides.length
    slides[slideIdx]?.classList.add('is-active')
    tipIdx = (tipIdx + 1) % LOADING_TIPS.length
    if (tipEl) tipEl.textContent = LOADING_TIPS[tipIdx]
  }, 950)
}

/* ==================== 2. PAUSE MENU TABS & HUD ==================== */
function switchTab(tabId, silent = false) {
  if (!TAB_ORDER.includes(tabId)) return
  state.activeTab = tabId
  if (!silent) audio.playTab()

  document.querySelectorAll('.gta-tab').forEach((btn) => {
    const active = btn.dataset.tab === tabId
    btn.classList.toggle('is-active', active)
    btn.setAttribute('aria-selected', String(active))
  })
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('is-active', panel.id === `panel-${tabId}`)
  })

  mapGame?.setActive(tabId === 'map')
}

function renderWantedStars(level) {
  const box = $('#wanted-stars')
  if (!box) return
  box.dataset.level = String(level)
  box.classList.toggle('is-alert', level > 0)
  box.title = level > 0 ? `当前通缉 ${level} 星 · 点击呼叫消星（或驾车驶入南湾花园安全屋）` : '通缉星级：安全（在地图飙车或闯红灯将触发通缉）'
  box.querySelectorAll('.star').forEach((star, idx) => {
    star.classList.toggle('is-lit', idx < level)
  })
}

function initHeaderControls() {
  document.querySelectorAll('.gta-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab))
  })

  $('#wanted-stars')?.addEventListener('click', () => {
    if (mapGame && mapGame.wantedLevel > 0) {
      mapGame.clearWanted('已呼叫莱斯特消星热键 · 警报解除')
    } else {
      audio.playBlip()
      showToast('当前无通缉星级：在临湾地图飙车超速或闯红灯可触发追捕彩蛋')
    }
  })

  const radioBtn = $('#radio-toggle')
  radioBtn?.addEventListener('click', () => {
    const mode = audio.cycleRadio()
    radioBtn.classList.toggle('is-on', mode !== 'off')
    radioBtn.querySelector('.label').textContent = RADIO_LABELS[mode]
    audio.playConfirm()
    showToast(mode === 'off' ? '临湾电台已关闭' : `已切换电台：${RADIO_LABELS[mode]}`)
  })

  // Global keyboard shortcuts (Q / E cycle Pause Menu tabs, 1-6 jump tabs, X clear wanted)
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
    if (state.activeTab === 'controls') {
      handleControlKeyTest(e)
      return
    }
    if (e.code === 'KeyQ') {
      const idx = (TAB_ORDER.indexOf(state.activeTab) - 1 + TAB_ORDER.length) % TAB_ORDER.length
      switchTab(TAB_ORDER[idx])
    } else if (e.code === 'KeyE') {
      const idx = (TAB_ORDER.indexOf(state.activeTab) + 1) % TAB_ORDER.length
      switchTab(TAB_ORDER[idx])
    } else if (e.code === 'KeyX' && mapGame && mapGame.wantedLevel > 0) {
      mapGame.clearWanted('快捷键 X 呼叫消星成功')
    } else if (/^Digit[1-6]$/.test(e.code)) {
      switchTab(TAB_ORDER[Number(e.code.slice(-1)) - 1])
    }
  })
}

/* ==================== 3. TAB 1: MAP + BRIEFING ==================== */
function renderLandmarkBrief(lm) {
  $('#brief-tag').textContent = lm.tag
  $('#brief-en').textContent = lm.en
  $('#brief-img').src = lm.image
  $('#brief-img').alt = lm.name
  $('#brief-title').textContent = lm.name
  $('#brief-desc').textContent = lm.brief
  $('#brief-tip').textContent = lm.tips

  const gpsBtn = $('#brief-gps-btn')
  if (gpsBtn) {
    gpsBtn.dataset.landmarkId = lm.id
  }
  document.querySelectorAll('#landmark-chips .chip-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.landmarkId === lm.id)
  })
}

function initMapTab() {
  const chipsRoot = $('#landmark-chips')
  if (chipsRoot) {
    chipsRoot.innerHTML = LANDMARKS.map(
      (lm) => `<button type="button" class="chip-btn" data-landmark-id="${lm.id}">${lm.name.split(' · ')[0]}</button>`,
    ).join('')
    chipsRoot.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-landmark-id]')
      if (!btn) return
      audio.playBlip()
      mapGame?.focusLandmark(btn.dataset.landmarkId, true)
      syncMapButtons()
    })
  }

  $('#brief-gps-btn')?.addEventListener('click', (e) => {
    const id = e.currentTarget.dataset.landmarkId || 'bay-park'
    mapGame?.setGpsToLandmark(id)
    syncMapButtons()
    showToast('已规划临湾市紫色 GPS 导航路线，按 WASD 驾车前往')
  })

  const canvas = $('#linwan-map')
  mapGame = new LinwanMapGame({
    canvas,
    vehicle: getVehicle(),
    audio,
    onLandmarkSelect: (lm) => renderLandmarkBrief(lm),
    onWantedChange: (level) => renderWantedStars(level),
    onBanner: (info) => showMapBanner(info),
    onHudUpdate: (hud) => {
      $('#cruiser-speed-num').textContent = String(hud.speedKmh).padStart(3, '0')
      $('#cruiser-street').textContent = `${hud.street} · 限速 ${hud.limit}`
      $('#cruiser-coords').textContent = `X:${hud.x} Z:${hud.z}`
    },
  })

  renderLandmarkBrief(LANDMARKS[0])
  updateActiveCarLabel()

  const syncMapButtons = () => {
    const mode = mapGame.cameraMode
    $('#map-cam-follow')?.classList.toggle('is-active', mode === 'follow')
    $('#map-cam-overview')?.classList.toggle('is-active', mode === 'overview')
    $('#map-route-free')?.classList.toggle('is-active', !mapGame.activeRouteId)
    $('#map-route-sprint')?.classList.toggle('is-active', mapGame.activeRouteId === 'sprint')
    $('#map-route-circuit')?.classList.toggle('is-active', mapGame.activeRouteId === 'circuit')
  }

  $('#map-cam-follow')?.addEventListener('click', () => {
    audio.playTab()
    mapGame.toggleCameraMode('follow')
    syncMapButtons()
  })
  $('#map-cam-overview')?.addEventListener('click', () => {
    audio.playTab()
    mapGame.toggleCameraMode('overview')
    syncMapButtons()
  })
  $('#map-route-free')?.addEventListener('click', () => {
    audio.playTab()
    mapGame.setRoute(null)
    syncMapButtons()
  })
  $('#map-route-sprint')?.addEventListener('click', () => {
    audio.playBlip()
    mapGame.setRoute('sprint')
    syncMapButtons()
    showMapBanner({ kind: 'landmark', title: 'BAY SPRINT · 滨海冲刺', subtitle: '紫色 GPS 赛道已叠加至临湾战术地图' })
  })
  $('#map-route-circuit')?.addEventListener('click', () => {
    audio.playBlip()
    mapGame.setRoute('circuit')
    syncMapButtons()
    showMapBanner({ kind: 'landmark', title: 'CITY CIRCUIT · 湾城环赛', subtitle: '5 对手 2 圈封路街赛路线已高亮' })
  })
  $('#map-reset-car')?.addEventListener('click', () => {
    audio.playConfirm()
    mapGame.resetCar()
    syncMapButtons()
    showToast('座驾已复位至跨湾大桥南端发车点')
  })

  // Touch / Mouse pad buttons for driving without keyboard
  document.querySelectorAll('[data-touch]').forEach((btn) => {
    const key = btn.dataset.touch
    const down = (e) => {
      e.preventDefault()
      btn.classList.add('is-down')
      mapGame.setTouchControl(key, true)
    }
    const up = () => {
      btn.classList.remove('is-down')
      mapGame.setTouchControl(key, false)
    }
    btn.addEventListener('pointerdown', down)
    btn.addEventListener('pointerup', up)
    btn.addEventListener('pointerleave', up)
    btn.addEventListener('pointercancel', up)
  })

  syncMapButtons()
}

function updateActiveCarLabel() {
  const car = getVehicle()
  const el = $('#cruiser-car-name')
  if (el) {
    el.textContent = `${car.brand} ${car.name} (${car.colorName})`
    el.style.color = car.colorHex
  }
}

/* ==================== 4. TAB 2: GARAGE ==================== */
function renderGarage() {
  const car = getVehicle()
  const selector = $('#garage-selector')
  if (selector && !selector.dataset.bound) {
    selector.innerHTML = VEHICLES.map(
      (v) => `
      <button type="button" class="car-tab" data-vehicle-id="${v.id}" style="--car-color:${v.colorHex}">
        <div>
          <small>${v.year} · ${v.brand}</small>
          <strong>${v.name}</strong>
          <small>${v.colorName} · ${v.power}</small>
        </div>
        <span class="swatch" style="background:${v.colorHex}"></span>
      </button>`,
    ).join('')
    selector.dataset.bound = '1'
    selector.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-vehicle-id]')
      if (!btn) return
      state.selectedVehicleId = btn.dataset.vehicleId
      state.garageAngleIdx = 0
      audio.playTab()
      renderGarage()
    })
  }

  document.querySelectorAll('.car-tab').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.vehicleId === car.id)
  })

  const angle = car.gallery[state.garageAngleIdx] ?? car.gallery[0]
  $('#garage-photo').src = angle.src
  $('#garage-photo').alt = `${car.brand} ${car.name} - ${angle.label}`
  $('#garage-badge').textContent = `${car.index} · ${car.brand} ${car.name}`

  const anglesEl = $('#garage-angles')
  anglesEl.innerHTML = car.gallery
    .map(
      (g, idx) =>
        `<button type="button" class="map-btn ${idx === state.garageAngleIdx ? 'is-active' : ''}" data-angle-idx="${idx}">${g.label}</button>`,
    )
    .join('')

  $('#garage-title').textContent = `${car.brand} ${car.name}`
  $('#garage-subtitle').textContent = `${car.year} · ${car.colorName} · ${car.drivetrain}`
  $('#garage-tagline').textContent = car.tagline

  const statLabels = [
    ['极速表现', car.stats.topSpeed],
    ['弹射加速', car.stats.acceleration],
    ['制动效能', car.stats.braking],
    ['弯道操控', car.stats.handling],
    ['全路况抓地', car.stats.traction],
  ]
  $('#garage-stats').innerHTML = statLabels
    .map(
      ([label, val]) => `
      <div class="stat-row">
        <span>${label}</span>
        <div class="stat-track"><div class="stat-fill" style="width:${val}%"></div></div>
        <strong>${val}</strong>
      </div>`,
    )
    .join('')

  $('#garage-specs').innerHTML = [
    ['最大功率', car.power],
    ['0–100 km/h', car.zeroTo100],
    ['极速上限', `${car.topSpeedKmh} km/h`],
    ['整备质量', car.mass],
    ['长 × 宽 × 高', car.dimensions],
    ['标定轴距', car.wheelbase],
  ]
    .map(([k, v]) => `<div class="spec-item"><small>${k}</small><strong>${v}</strong></div>`)
    .join('')
}

function initGarageTab() {
  renderGarage()
  $('#garage-angles')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-angle-idx]')
    if (!btn) return
    state.garageAngleIdx = Number(btn.dataset.angleIdx)
    audio.playBlip()
    renderGarage()
  })

  $('#garage-equip-btn')?.addEventListener('click', () => {
    const car = getVehicle()
    mapGame?.setVehicle(car)
    updateActiveCarLabel()
    audio.playConfirm()
    showToast(`已将 ${car.brand} ${car.name} 设为临湾地图巡航座驾`)
    switchTab('map', true)
    showMapBanner({ kind: 'passed', title: `${car.brand} ${car.name}`, subtitle: `已交付临湾地图 · 极速 ${car.topSpeedKmh} km/h` })
  })
}

/* ==================== 5. TAB 3: RAY TRACING COMPARE ==================== */
function renderRtClimate(climateId) {
  const climate = RT_CLIMATES.find((c) => c.id === climateId) ?? RT_CLIMATES[0]
  state.rtClimateId = climate.id

  $('#rt-before-img').src = climate.raster
  $('#rt-after-img').src = climate.full
  $('#rt-climate-badge').textContent = climate.badge
  $('#rt-climate-title').textContent = climate.label
  $('#rt-climate-summary').textContent = climate.summary
  $('#rt-climate-metrics').innerHTML = climate.metrics.map((m) => `<span class="rt-pill">${m}</span>`).join('')

  document.querySelectorAll('#rt-climate-tabs .map-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.climateId === climate.id)
  })
}

function initRtTab() {
  const tabRoot = $('#rt-climate-tabs')
  if (tabRoot) {
    tabRoot.innerHTML = RT_CLIMATES.map(
      (c) => `<button type="button" class="map-btn" data-climate-id="${c.id}">${c.label}</button>`,
    ).join('')
    tabRoot.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-climate-id]')
      if (!btn) return
      audio.playTab()
      renderRtClimate(btn.dataset.climateId)
    })
  }

  const slider = $('#rt-compare-range')
  const stage = $('#rt-compare-stage')
  const updateSplit = (val) => {
    stage?.style.setProperty('--split', `${val}%`)
  }
  slider?.addEventListener('input', (e) => updateSplit(e.target.value))
  updateSplit(slider?.value ?? 52)
  renderRtClimate(state.rtClimateId)
}

/* ==================== 6. TAB 4: MISSIONS ==================== */
function initMissionsTab() {
  const root = $('#missions-grid')
  if (!root) return
  root.innerHTML = MISSIONS.map(
    (m) => `
    <article class="mission-card">
      <div class="mission-img">
        <img src="${m.image}" alt="${m.title}" loading="lazy" />
        <span class="mission-code">${m.code}</span>
      </div>
      <div class="mission-body">
        <h3>${m.title}</h3>
        <div class="mission-meta"><span>${m.mode}</span><span>${m.difficulty}</span></div>
        <p>${m.desc}</p>
        <div class="action-row">
          <a class="cta-primary" href="./play/">▶ 启动 3D 正式版体验</a>
          ${
            m.mapRoute
              ? `<button type="button" class="cta-secondary" data-mission-route="${m.mapRoute}">在地图高亮赛道 GPS</button>`
              : ''
          }
        </div>
      </div>
    </article>`,
  ).join('')

  root.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mission-route]')
    if (!btn) return
    const routeId = btn.dataset.missionRoute
    audio.playConfirm()
    switchTab('map', true)
    mapGame?.setRoute(routeId)
    $('#map-route-free')?.classList.remove('is-active')
    $('#map-route-sprint')?.classList.toggle('is-active', routeId === 'sprint')
    $('#map-route-circuit')?.classList.toggle('is-active', routeId === 'circuit')
    showMapBanner({
      kind: 'landmark',
      title: routeId === 'sprint' ? 'BAY SPRINT · 滨海冲刺' : 'CITY CIRCUIT · 湾城环赛',
      subtitle: '已加载赛道紫色 GPS 导航路径',
    })
  })
}

/* ==================== 7. TAB 5: CONTROLS + KEY TESTER ==================== */
function renderControls(platform) {
  state.controlPlatform = platform
  document.querySelectorAll('#control-platform-tabs .map-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.platform === platform)
  })
  const items = CONTROL_MAPPINGS[platform] ?? CONTROL_MAPPINGS.keyboard
  $('#controls-grid').innerHTML = items
    .map(
      (item) => `
      <div class="control-item" data-key-code="${item.code ?? ''}">
        <div class="keycap">${item.key}</div>
        <div>
          <small>${item.group}</small>
          <strong>${item.action}</strong>
        </div>
      </div>`,
    )
    .join('')
}

function handleControlKeyTest(e) {
  if (state.controlPlatform !== 'keyboard') return
  const matched = document.querySelector(`#controls-grid .control-item[data-key-code="${e.code}"]`)
  if (!matched) return
  e.preventDefault()
  audio.playKey()
  matched.classList.add('is-pressed')
  const action = matched.querySelector('strong')?.textContent ?? ''
  const keycap = matched.querySelector('.keycap')?.textContent ?? e.code
  $('#key-tester-status').textContent = `实时按键回显：[ ${keycap} ] → ${action}`
  setTimeout(() => matched.classList.remove('is-pressed'), 260)
}

function initControlsTab() {
  $('#control-platform-tabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-platform]')
    if (!btn) return
    audio.playTab()
    renderControls(btn.dataset.platform)
  })
  renderControls('keyboard')
}

/* ==================== 8. TAB 6: BRIEF, PWA & COPY ==================== */
function initBriefTab() {
  const copyBtn = $('#copy-local-cmd')
  copyBtn?.addEventListener('click', async () => {
    const cmd = 'python3 -m http.server 5199 --bind 127.0.0.1'
    try {
      await navigator.clipboard.writeText(cmd)
      audio.playConfirm()
      showToast('已复制本地启动命令')
    } catch {
      showToast('请手动复制上方 HTTP 启动命令')
    }
  })

  const installBtn = $('#pwa-install-btn')
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    state.deferredInstallPrompt = e
    if (installBtn) {
      installBtn.hidden = false
    }
  })

  installBtn?.addEventListener('click', async () => {
    if (!state.deferredInstallPrompt) {
      showToast('请点击浏览器地址栏右侧的「安装应用」图标')
      return
    }
    state.deferredInstallPrompt.prompt()
    await state.deferredInstallPrompt.userChoice
    state.deferredInstallPrompt = null
    installBtn.hidden = true
  })
}

/* ==================== BOOTSTRAP ==================== */
function boot() {
  initLoader()
  initHeaderControls()
  initMapTab()
  initGarageTab()
  initRtTab()
  initMissionsTab()
  initControlsTab()
  initBriefTab()

  // Read-only telemetry handle for automated verification
  window.__BAY_CITY_PORTAL__ = {
    getState: () => ({
      activeTab: state.activeTab,
      selectedVehicleId: state.selectedVehicleId,
      rtClimateId: state.rtClimateId,
      controlPlatform: state.controlPlatform,
      map: mapGame?.getSnapshot() ?? null,
    }),
  }
}

boot()

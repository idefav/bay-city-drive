// Bay City Drive · Native Startup Screen & Glassmorphic GTA Overlay Controller
// Copyright (c) 2026 idefav. Non-Commercial Personal Research Only.

import { GtaAudioEngine } from './audio.js'
import {
  CONTROL_MAPPINGS,
  LANDMARKS,
  MISSIONS,
  RT_CLIMATES,
  VEHICLES,
} from './data.js?v=20261223'
import { LinwanMapGame } from './map-game.js?v=20261223'

const TAB_ORDER = ['map', 'garage', 'rt', 'missions', 'controls', 'brief']
const RADIO_LABELS = {
  off: 'RADIO: OFF',
  synth: 'RADIO: BAY SYNTH',
  midnight: 'RADIO: MIDNIGHT',
}
const RADIO_SHORT = {
  off: '电台',
  synth: 'SYNTH',
  midnight: 'LO-FI',
}
const ICON_PATHS = {
  cloudSun: 'M6 21a4 4 0 0 1 0-8 5.5 5.5 0 0 1 10.7-1A4.5 4.5 0 1 1 17 21ZM12 5.5a4.6 4.6 0 0 1 8 5M16 1v1M9.6 3.5l.9.9M22.4 3.5l-.9.9M22 8h1',
  sun: 'M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  snow: 'M12 1v22M9 3l3 3 3-3M9 21l3-3 3 3M2.5 6.5l19 11M2.5 10.5l4-1-1-4M21.5 13.5l-4 1 1 4M2.5 17.5l19-11M2.5 13.5l4 1-1 4M21.5 10.5l-4-1 1-4',
  audio: 'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  power: 'M14 1L4 14h7l-1 9 10-14h-7z',
  wheel:
    'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M3 10q9-4 18 0M3 12q7 0 8 9m10-9q-7 0-8 9M10.5 12a1.5 1.5 0 1 1 3 0 1.5 1.5 0 1 1-3 0',
}

const audio = new GtaAudioEngine()

const state = {
  overlayOpen: false,
  homeIndex: 0,
  activeTab: 'map',
  selectedVehicleId: VEHICLES[0].id,
  garageAngleIdx: 0,
  rtClimateId: RT_CLIMATES[0].id,
  controlPlatform: 'keyboard',
  muted: false,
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

/* ==================== 1. NATIVE MINIMALIST LOADING CURTAIN ==================== */
function initLoadingCurtain() {
  const curtain = $('#native-loading')
  const fill = $('#loading-fill')
  const params = new URLSearchParams(window.location.search)
  const skip =
    params.get('skipIntro') === '1' ||
    params.has('panel') ||
    sessionStorage.getItem('bcd_native_home_ready') === '1'

  const finish = () => {
    sessionStorage.setItem('bcd_native_home_ready', '1')
    if (fill) fill.style.width = '100%'
    document.body.classList.remove('is-loading')
    curtain?.classList.add('is-hidden')
  }

  if (!curtain || skip) {
    finish()
    return
  }

  if (fill) fill.style.width = '48%'
  let done = false
  const complete = () => {
    if (done) return
    done = true
    if (fill) fill.style.width = '100%'
    setTimeout(finish, 140)
  }

  // Dismiss as soon as the primary hero backdrop finishes decoding (or 750ms max cap)
  const probe = new Image()
  probe.src = getVehicle().heroImage
  const timer = setTimeout(complete, 750)
  const onReady = () => {
    clearTimeout(timer)
    complete()
  }
  if (probe.complete) {
    onReady()
  } else {
    probe.addEventListener('load', onReady, { once: true })
    probe.addEventListener('error', onReady, { once: true })
  }
}

/* ==================== 2. NATIVE HOME STARTUP SCREEN ==================== */
function renderHomeVehicle() {
  const car = getVehicle()
  $('.native-weather .clock').textContent = car.heroWeather.label
  $('.native-weather .weather-icon path').setAttribute('d', ICON_PATHS[car.heroWeather.icon])
  if (!document.querySelector(`[data-hero-vehicle="${car.id}"]`)) {
    const bg = document.createElement('div')
    bg.className = 'hero-bg'
    bg.dataset.heroVehicle = car.id
    bg.style.backgroundImage = `url('${car.heroImage}')`
    $('#hero-stage').append(bg)
  }
  document.querySelectorAll('.hero-bg').forEach((bg) => {
    bg.classList.toggle('is-active', bg.dataset.heroVehicle === car.id)
  })

  const modelEl = $('#home-car-model')
  if (modelEl) {
    const isElectric = car.powerKind === 'electric'
    const iconCls = isElectric ? 'icon' : 'icon wheel-icon'
    const path = isElectric ? ICON_PATHS.power : ICON_PATHS.wheel
    modelEl.innerHTML = `<svg class="${iconCls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg><span>${car.brand} ${car.model} <b>${car.trim}</b></span>`
  }

  const specEl = $('#home-car-spec')
  if (specEl) {
    specEl.innerHTML = `<i style="background:${car.colorHex}"></i>${car.colorName}<span class="split"></span>${car.power}<span class="split"></span>${car.driveLayout}`
  }
}

function selectHomeMenu(index, playSfx = false) {
  const choices = Array.from(document.querySelectorAll('#home-nav .choice'))
  if (!choices.length) return
  state.homeIndex = ((index % choices.length) + choices.length) % choices.length
  choices.forEach((el, idx) => el.classList.toggle('selected', idx === state.homeIndex))
  if (playSfx) audio.playTab()
}

function cycleVehicle(delta) {
  const idx = VEHICLES.findIndex((v) => v.id === state.selectedVehicleId)
  const next = VEHICLES[(idx + delta + VEHICLES.length) % VEHICLES.length]
  state.selectedVehicleId = next.id
  state.garageAngleIdx = 0
  renderHomeVehicle()
  mapGame?.setVehicle(next)
  updateActiveCarLabel()
  renderGarage()
  audio.playBlip()
}

function syncAudioUi() {
  const mode = audio.radioMode
  const isOn = mode !== 'off' && !state.muted

  const overlayRadio = $('#radio-toggle')
  if (overlayRadio) {
    overlayRadio.classList.toggle('is-on', isOn)
    overlayRadio.querySelector('.label').textContent = RADIO_LABELS[mode]
  }

  const homeRadio = $('#home-radio-toggle')
  if (homeRadio) {
    homeRadio.classList.toggle('is-on', isOn)
    homeRadio.querySelector('.label').textContent = RADIO_SHORT[mode]
  }

  const soundPath = $('#sound-icon-path')
  if (soundPath) {
    soundPath.setAttribute('d', state.muted ? ICON_PATHS.mute : ICON_PATHS.audio)
  }
}

function toggleRadio() {
  if (state.muted) {
    state.muted = audio.setMuted(false)
  }
  const mode = audio.cycleRadio()
  syncAudioUi()
  audio.playConfirm()
  showToast(mode === 'off' ? '临湾电台已关闭' : `已切换电台：${RADIO_LABELS[mode]}`)
}

function openOverlay(tabId = 'map', silent = false) {
  const target = TAB_ORDER.includes(tabId) ? tabId : 'map'
  state.overlayOpen = true
  const overlay = $('#portal-overlay')
  if (overlay) overlay.hidden = false
  switchTab(target, silent)
  if (!silent) audio.playConfirm()
}

function closeOverlay(silent = false) {
  if (!state.overlayOpen) return
  state.overlayOpen = false
  const overlay = $('#portal-overlay')
  if (overlay) overlay.hidden = true
  mapGame?.setActive(false)
  if (!silent) audio.playTab()
}

function initHomeControls() {
  const nav = $('#home-nav')
  nav?.addEventListener('pointerover', (e) => {
    const choice = e.target.closest('.choice')
    if (!choice) return
    const idx = Number(choice.dataset.index)
    if (!Number.isNaN(idx) && idx !== state.homeIndex) {
      selectHomeMenu(idx, true)
    }
  })

  nav?.addEventListener('click', (e) => {
    const choice = e.target.closest('.choice')
    if (!choice) return
    const panel = choice.dataset.openPanel
    if (panel) {
      e.preventDefault()
      selectHomeMenu(Number(choice.dataset.index), false)
      openOverlay(panel)
    }
  })

  $('#home-vehicle-switch')?.addEventListener('click', () => {
    cycleVehicle(1)
    const car = getVehicle()
    showToast(`当前展示：${car.brand} ${car.name}（${car.colorName}）`)
  })

  $('#home-radio-toggle')?.addEventListener('click', toggleRadio)

  $('#sound-toggle')?.addEventListener('click', () => {
    state.muted = audio.setMuted(!state.muted)
    syncAudioUi()
    showToast(state.muted ? '门户音效已静音' : '门户音效已开启')
  })

  $('#fullscreen-toggle')?.addEventListener('click', async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      showToast('当前浏览器环境不支持自动全屏')
    }
  })

  renderHomeVehicle()
  syncAudioUi()
}

/* ==================== 3. OVERLAY TABS, HUD & KEYBOARD ==================== */
function switchTab(tabId, silent = false) {
  if (!TAB_ORDER.includes(tabId)) return
  state.activeTab = tabId
  if (!silent) audio.playTab()

  document.querySelectorAll('.overlay-tabs .gta-tab').forEach((btn) => {
    const active = btn.dataset.tab === tabId
    btn.classList.toggle('is-active', active)
    btn.setAttribute('aria-selected', String(active))
  })
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('is-active', panel.id === `panel-${tabId}`)
  })

  const mapVisible = state.overlayOpen && tabId === 'map'
  mapGame?.setActive(mapVisible)
  if (mapVisible) {
    requestAnimationFrame(() => mapGame?.resize())
  }
}

function renderWantedStars(level) {
  const box = $('#wanted-stars')
  if (!box) return
  box.dataset.level = String(level)
  box.classList.toggle('is-alert', level > 0)
  box.title =
    level > 0
      ? `当前通缉 ${level} 星 · 点击呼叫消星（或驾车驶入南湾花园安全屋）`
      : '通缉星级：安全（在地图飙车或闯红灯将触发通缉）'
  box.querySelectorAll('.star').forEach((star, idx) => {
    star.classList.toggle('is-lit', idx < level)
  })
}

function initOverlayControls() {
  $('#overlay-close-btn')?.addEventListener('click', () => closeOverlay())

  document.querySelectorAll('.overlay-tabs .gta-tab').forEach((btn) => {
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

  $('#radio-toggle')?.addEventListener('click', toggleRadio)

  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return

    // Home screen native keyboard navigation
    if (!state.overlayOpen) {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault()
        selectHomeMenu(state.homeIndex - 1, true)
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault()
        selectHomeMenu(state.homeIndex + 1, true)
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault()
        const activeChoice = document.querySelectorAll('#home-nav .choice')[state.homeIndex]
        if (activeChoice) activeChoice.click()
      } else if (e.code === 'KeyQ') {
        cycleVehicle(-1)
      } else if (e.code === 'KeyE') {
        cycleVehicle(1)
      } else if (/^Digit[1-6]$/.test(e.code)) {
        openOverlay(TAB_ORDER[Number(e.code.slice(-1)) - 1])
      }
      return
    }

    // Overlay shortcuts
    if (e.code === 'Escape') {
      e.preventDefault()
      closeOverlay()
      return
    }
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

/* ==================== 4. TAB 1: MAP + BRIEFING ==================== */
function renderLandmarkBrief(lm) {
  $('#brief-tag').textContent = lm.tag
  $('#brief-en').textContent = lm.en
  $('#brief-img').src = lm.image
  $('#brief-img').alt = lm.name
  $('#brief-title').textContent = lm.name
  $('#brief-desc').textContent = lm.brief
  $('#brief-tip').textContent = lm.tips

  const gpsBtn = $('#brief-gps-btn')
  if (gpsBtn) gpsBtn.dataset.landmarkId = lm.id
  document.querySelectorAll('#landmark-chips .chip-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.landmarkId === lm.id)
  })
}

function updateActiveCarLabel() {
  const car = getVehicle()
  const el = $('#cruiser-car-name')
  if (el) {
    el.textContent = `${car.brand} ${car.name}`
    el.style.color = car.colorHex
  }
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

/* ==================== 5. TAB 2: GARAGE ==================== */
function renderGarage() {
  const car = getVehicle()
  const selector = $('#garage-selector')
  if (selector && !selector.dataset.bound) {
    selector.innerHTML = VEHICLES.map(
      (v) => `
      <button type="button" class="car-tab" data-vehicle-id="${v.id}" style="--car-color:${v.colorHex}">
        <div>
          <small>${[v.year, v.brand].filter(Boolean).join(' · ')}</small>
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
      renderHomeVehicle()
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
  $('#garage-subtitle').textContent = [car.year, car.colorName, car.drivetrain].filter(Boolean).join(' · ')
  $('#garage-tagline').textContent = car.tagline

  const statLabels = car.stats ? [
    ['极速表现', car.stats.topSpeed],
    ['弹射加速', car.stats.acceleration],
    ['制动效能', car.stats.braking],
    ['弯道操控', car.stats.handling],
    ['全路况抓地', car.stats.traction],
  ] : [
    ['极速 km/h', car.topSpeedKmh, 440],
    ['扭矩 N·m', car.torqueNm, 1600],
    ['红线 rpm', car.redlineRpm, 9000],
  ]
  $('#garage-stats').innerHTML = statLabels
    .map(
      ([label, val, max = 100]) => `
      <div class="stat-row">
        <span>${label}</span>
        <div class="stat-track"><div class="stat-fill" style="width:${100 * val / max}%"></div></div>
        <strong>${val}</strong>
      </div>`,
    )
    .join('')

  $('#garage-specs').innerHTML = [
    ['最大功率', car.power],
    car.zeroTo100 ? ['0–100 km/h', car.zeroTo100] : ['驱动形式', car.driveLayout],
    ['极速上限', `${car.topSpeedKmh} km/h`],
    [car.zeroTo100 ? '整备质量' : '半载总质量', car.mass],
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
    renderHomeVehicle()
    mapGame?.setVehicle(car)
    updateActiveCarLabel()
    audio.playConfirm()
    showToast(`已将 ${car.brand} ${car.name} 设为主屏展示与地图巡航座驾`)
    switchTab('map', true)
    showMapBanner({ kind: 'passed', title: `${car.brand} ${car.name}`, subtitle: `已交付临湾地图 · 极速 ${car.topSpeedKmh} km/h` })
  })
}

/* ==================== 6. TAB 3: RAY TRACING COMPARE ==================== */
function renderRtClimate(climateId) {
  const climate = RT_CLIMATES.find((c) => c.id === climateId) ?? RT_CLIMATES[0]
  state.rtClimateId = climate.id

  $('#rt-before-img').src = climate.raster
  $('#rt-after-img').src = climate.full
  $('#rt-before-img').alt = climate.label + '，标准光栅渲染'
  $('#rt-after-img').alt = climate.label + '，实时光追渲染'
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
  const updateSplit = (val) => stage?.style.setProperty('--split', `${val}%`)
  slider?.addEventListener('input', (e) => updateSplit(e.target.value))
  updateSplit(slider?.value ?? 52)
  renderRtClimate(state.rtClimateId)
}

/* ==================== 7. TAB 4: MISSIONS ==================== */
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

/* ==================== 8. TAB 5: CONTROLS + KEY TESTER ==================== */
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

/* ==================== 9. TAB 6: BRIEF, PWA & COPY ==================== */
function initBriefTab() {
  $('#copy-local-cmd')?.addEventListener('click', async () => {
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
    if (installBtn) installBtn.hidden = false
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
  initLoadingCurtain()
  initHomeControls()
  initOverlayControls()
  initMapTab()
  initGarageTab()
  initRtTab()
  initMissionsTab()
  initControlsTab()
  initBriefTab()

  // Optional deep link (?panel=map|garage|rt|missions|controls|brief)
  const panelParam = new URLSearchParams(window.location.search).get('panel')
  if (panelParam && TAB_ORDER.includes(panelParam)) {
    openOverlay(panelParam, true)
  }

  window.__BAY_CITY_PORTAL__ = {
    openOverlay,
    closeOverlay,
    cycleVehicle,
    getState: () => ({
      overlayOpen: state.overlayOpen,
      homeIndex: state.homeIndex,
      activeTab: state.activeTab,
      selectedVehicleId: state.selectedVehicleId,
      rtClimateId: state.rtClimateId,
      controlPlatform: state.controlPlatform,
      map: mapGame?.getSnapshot() ?? null,
    }),
  }
}

boot()

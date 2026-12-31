'use strict'
;(() => {
 const NFC_KEY = 'menzza.nfc.card'
 const ONBOARD_KEY = 'menzza.nfc.onboarded'
 const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
 const nfcSvg = '<svg class="nfc-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8.3a7 7 0 0 1 0 7.4M9.5 6a10.5 10.5 0 0 1 0 12M13 3.8a14 14 0 0 1 0 16.4M17 9l2 2-2 2"/></svg>'
 const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

 // Custom visual mini-illustrations for the illustrated NFC guide (adapt to light & dark themes via currentColor)
 const artHold =
  '<svg class="nfc-art" viewBox="0 0 56 56" aria-hidden="true">' +
   '<rect x="10" y="6" width="24" height="44" rx="5" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-width="2"/>' +
   '<circle cx="22" cy="21" r="6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="3 2.5"/>' +
   '<rect x="21" y="16" width="27" height="18" rx="4" fill="#3241c4" stroke="#ffffff55" stroke-width="1.2"/>' +
   '<rect x="25" y="21" width="6.5" height="4.5" rx="1" fill="#ffd978"/>' +
   '<path d="M35 28h9" stroke="#ffffffcc" stroke-width="2" stroke-linecap="round"/>' +
  '</svg>'

 const artAutoOpen =
  '<svg class="nfc-art" viewBox="0 0 56 56" aria-hidden="true">' +
   '<rect x="14" y="6" width="28" height="44" rx="6" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-width="2"/>' +
   '<rect x="19" y="13" width="18" height="28" rx="3" fill="#3241c4"/>' +
   '<path d="M24 27l3 3 6-7" fill="none" stroke="#7ef2d4" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
   '<path d="M8 22a6 6 0 0 0 0 12M48 22a6 6 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
  '</svg>'

 const artReadOnly =
  '<svg class="nfc-art" viewBox="0 0 56 56" aria-hidden="true">' +
   '<path d="M28 7l16 6v13c0 11-7 18-16 23-9-5-16-12-16-23V13l16-6z" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' +
   '<ellipse cx="28" cy="27" rx="9" ry="5.5" fill="#3241c4"/>' +
   '<circle cx="28" cy="27" r="2.6" fill="#7ef2d4"/>' +
  '</svg>'

 const artToggleOff =
  '<svg class="nfc-toggle-art" viewBox="0 0 140 84" aria-hidden="true">' +
   '<rect x="8" y="14" width="124" height="56" rx="28" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-opacity=".5" stroke-width="2.5"/>' +
   '<circle class="nfc-toggle-knob" cx="38" cy="42" r="21" fill="currentColor"/>' +
   '<path d="M86 33a12 12 0 0 1 0 18M94 28a18 18 0 0 1 0 28" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>' +
  '</svg>'

 const artScanDone =
  '<svg class="nfc-done-art" viewBox="0 0 88 88" aria-hidden="true">' +
   '<circle cx="44" cy="44" r="38" fill="#18b892" fill-opacity=".15" stroke="#18b892" stroke-width="2.5"/>' +
   '<circle cx="44" cy="44" r="26" fill="#18b892"/>' +
   '<path d="M32 45l8.5 8.5L57 36" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>' +
  '</svg>'

 const artBell =
  '<svg class="nfc-bell-art" viewBox="0 0 96 96" aria-hidden="true">' +
   '<circle cx="48" cy="48" r="40" fill="currentColor" fill-opacity=".11"/>' +
   '<path d="M48 22a16 16 0 0 0-16 16v11.5c0 3.2-1.4 6.2-3.8 8.3L26 59.8c-.9.8-.3 2.2.9 2.2h42.2c1.2 0 1.8-1.4.9-2.2l-2.2-2c-2.4-2.1-3.8-5.1-3.8-8.3V38a16 16 0 0 0-16-16Z" fill="#3241c4"/>' +
   '<path d="M41.5 66a6.5 6.5 0 0 0 13 0" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>' +
   '<circle cx="65" cy="29" r="7" fill="#18b892" stroke="var(--paper)" stroke-width="3"/>' +
  '</svg>'

 function buildHeroTapScene(reading) {
  return (
   '<div class="nfc-scene' + (reading ? ' is-reading' : '') + '" aria-hidden="true">' +
    '<div class="nfc-phone-back">' +
     '<span class="nfc-camera"><i></i><i></i></span>' +
     '<span class="nfc-antenna">' +
      '<span class="nfc-wave w1"></span>' +
      '<span class="nfc-wave w2"></span>' +
      '<span class="nfc-wave w3"></span>' +
     '</span>' +
    '</div>' +
    '<div class="nfc-mini-card">' +
     '<div class="nfc-mini-top"><span class="nfc-chip"></span><span class="nfc-mini-tag">STUDENT</span></div>' +
     '<span class="nfc-mini-lines"><i></i><i></i></span>' +
     '<span class="nfc-scan-beam"></span>' +
    '</div>' +
   '</div>'
  )
 }

 function buildGuideCards() {
  return (
   '<div class="nfc-cards">' +
    '<div class="nfc-info-card">' + artHold + '<div><b>Prisloni i ne puštaj</b><span>Prisloni karticu na poleđinu telefona i zadrži je dok se obroci ne učitaju.</span></div></div>' +
    '<div class="nfc-info-card">' + artAutoOpen + '<div><b>Otvara se sama</b><span>Kad prisloniš karticu uz telefon, Menzza se sama otvori i odmah pokaže stanje.</span></div></div>' +
    '<div class="nfc-info-card">' + artReadOnly + '<div><b>Samo za proveru stanja</b><span>Aplikacija isključivo čita podatke — ne skida obroke, ne troši novac i ne menja ništa na kartici.</span></div></div>' +
   '</div>'
  )
 }

 let currentStatus = window.MenzzaNFC ? window.MenzzaNFC.getStatus() : 'enabled'
 let isReading = false
 let onboardError = ''
 let onboardStep = 0
 let step1ScannedCard = null
 let awaitingNotifPrompt = false
 let savedScan = null
 try {
  savedScan = JSON.parse(localStorage.getItem(NFC_KEY))
  if (savedScan?.card) {
   let dirty = false
   for (const k of ['anonymizedDump', 'uidHex', 'transactionCounter']) {
    if (k in savedScan.card) { delete savedScan.card[k]; dirty = true }
   }
   if (dirty) localStorage.setItem(NFC_KEY, JSON.stringify(savedScan))
  }
 } catch {}

 // Expose illustrated NFC tutorial for the unified "?" guide in the top menu
 window.renderGuideNfcSection = slot => {
  if (!slot) return
  const offAction = window.MenzzaNFC && currentStatus === 'disabled'
   ? '<button type="button" class="primary wide" id="guideEnableNfc">Uključi NFC u podešavanjima</button>'
   : ''
  slot.innerHTML =
   '<div class="nfc-guide-wrap">' +
    buildHeroTapScene(false) +
    buildGuideCards() +
    offAction +
   '</div>'
  if ($('guideEnableNfc')) {
   $('guideEnableNfc').onclick = () => window.MenzzaNFC.openNfcSettings()
  }
 }

 if (!window.MenzzaNFC) return

 const cardEl = $('card')
 const countersEl = $('counters')
 const profileBtn = $('profile')

 const bar = document.createElement('div')
 bar.id = 'nfcBar'
 cardEl.insertBefore(bar, countersEl)

 const fxLayer = document.createElement('div')
 fxLayer.className = 'nfc-fx'
 fxLayer.setAttribute('aria-hidden', 'true')
 cardEl.appendChild(fxLayer)

 function isOnboarded() {
  try { return localStorage.getItem(ONBOARD_KEY) === '1' } catch { return false }
 }

 function markOnboarded() {
  try { localStorage.setItem(ONBOARD_KEY, '1') } catch {}
 }

 function isOnboardingOpen() {
  return modal.open && !!$('nfcOnboard')
 }

 function formatMeals(m) {
  if (!m) return '–'
  const parts = []
  if (m.breakfast) parts.push('Doručak ' + m.breakfast)
  if (m.lunch) parts.push('Ručak ' + m.lunch)
  if (m.dinner) parts.push('Večera ' + m.dinner)
  return parts.length ? parts.join(' · ') : '0'
 }

 function updateProfileBadge() {
  if (!profileBtn) return
  profileBtn.classList.toggle('has-card', !!savedScan?.card)
 }

 function playScanChime() {
  const Context = window.AudioContext || window.webkitAudioContext
  if (!Context) return
  try {
   if (!window._nfcAudio || window._nfcAudio.state === 'closed') window._nfcAudio = new Context()
   const ctx = window._nfcAudio
   const play = () => {
    const t = ctx.currentTime
    const notes = [[587.33, 0, 0.14], [880, 0.085, 0.24]]
    for (const [freq, delay, dur] of notes) {
     const osc = ctx.createOscillator()
     const gain = ctx.createGain()
     osc.type = 'sine'
     osc.frequency.setValueAtTime(freq, t + delay)
     gain.gain.setValueAtTime(0.0001, t + delay)
     gain.gain.linearRampToValueAtTime(0.11, t + delay + 0.015)
     gain.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur)
     osc.connect(gain).connect(ctx.destination)
     osc.start(t + delay)
     osc.stop(t + delay + dur + 0.02)
    }
   }
   if (ctx.state === 'running') play()
   else ctx.resume().then(play).catch(() => {})
  } catch {}
 }

 function animateNumber(el, from, to, formatFn, duration = 380) {
  if (!el) return
  if (reducedMotion.matches || from === to || !Number.isFinite(from)) {
   el.textContent = formatFn(to)
   return
  }
  const start = performance.now()
  function tick(ts) {
   const p = Math.min(1, (ts - start) / duration)
   const eased = 1 - Math.pow(1 - p, 3)
   const val = Math.round(from + (to - from) * eased)
   el.textContent = formatFn(val)
   if (p < 1) requestAnimationFrame(tick)
   else el.textContent = formatFn(to)
  }
  requestAnimationFrame(tick)
 }

 function triggerCardSuccessAnimation(prevCounts, nextCounts, prevCash, nextCash) {
  cardEl.classList.remove('nfc-reading', 'nfc-scanned', 'nfc-shake')
  void cardEl.offsetWidth
  cardEl.classList.add('nfc-scanned')

  if (!reducedMotion.matches) {
   fxLayer.innerHTML = '<span class="nfc-ring"></span><span class="nfc-ring nfc-ring-2"></span><span class="nfc-sheen"></span>'
   const colors = ['#ffffff', '#a8b8ff', '#7ef2d4', '#ffe082']
   for (let i = 0; i < 12; i++) {
    const spark = document.createElement('i')
    spark.className = 'nfc-spark'
    const angle = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.35
    const dist = 48 + Math.random() * 72
    spark.style.setProperty('--dx', Math.round(Math.cos(angle) * dist) + 'px')
    spark.style.setProperty('--dy', Math.round(Math.sin(angle) * dist) + 'px')
    spark.style.setProperty('--c', colors[i % colors.length])
    spark.style.setProperty('--d', (i * 18) + 'ms')
    fxLayer.appendChild(spark)
   }
   setTimeout(() => {
    cardEl.classList.remove('nfc-scanned')
    fxLayer.innerHTML = ''
   }, 950)
  } else {
   setTimeout(() => cardEl.classList.remove('nfc-scanned'), 400)
  }

  Array.from(countersEl.children).forEach((tile, i) => {
   tile.classList.remove('nfc-tile-pop')
   tile.style.setProperty('--stagger', (i * 75) + 'ms')
   void tile.offsetWidth
   tile.classList.add('nfc-tile-pop')
   const numEl = tile.querySelector('b')
   animateNumber(numEl, prevCounts[i], nextCounts[i], n => String(n), 380 + i * 50)
  })

  if (typeof nextCash === 'number') {
   const cashEl = $('cashLeft')
   cashEl.classList.remove('nfc-cash-pop')
   void cashEl.offsetWidth
   cashEl.classList.add('nfc-cash-pop')
   animateNumber(cashEl, prevCash, nextCash, n => rsd(n), 460)
  }
 }

 function triggerShake(el) {
  if (!el) return
  el.classList.remove('nfc-shake')
  void el.offsetWidth
  el.classList.add('nfc-shake')
  setTimeout(() => el.classList.remove('nfc-shake'), 480)
 }

 function renderBar() {
  if (isReading) {
   bar.className = 'nfc-bar nfc-busy'
   bar.innerHTML = '<span>' + nfcSvg + '<b>Čitam karticu — ne pomeraj je...</b></span>'
   return
  }
  if (currentStatus === 'disabled') {
   bar.className = 'nfc-bar nfc-off'
   bar.innerHTML = '<span>' + nfcSvg + '<b>NFC je isključen</b></span><button type="button" id="nfcEnableBtn">Upali NFC</button>'
   $('nfcEnableBtn').onclick = () => window.MenzzaNFC.openNfcSettings()
  } else if (currentStatus === 'enabled') {
   bar.className = 'nfc-bar nfc-on'
   bar.innerHTML = '<span>' + nfcSvg + '<span>Prisloni karticu za proveru stanja</span></span>'
  } else {
   bar.className = 'nfc-bar nfc-none'
   bar.innerHTML = '<span>' + nfcSvg + '<span>Telefon nema NFC čitač</span></span>'
  }
 }

 function buildStepper(activeStep) {
  const hasNfc = currentStatus !== 'unsupported'
  const items = hasNfc
   ? [{ id: 1, label: 'Kartica' }, { id: 2, label: 'Menza' }, { id: 3, label: 'Podsetnici' }]
   : [{ id: 2, label: 'Menza' }, { id: 3, label: 'Podsetnici' }]
  return (
   '<div class="onboard-steps" aria-label="Koraci podešavanja">' +
    items.map((item, idx) => {
     const done = item.id < activeStep || (item.id === 1 && activeStep === 1 && !!step1ScannedCard)
     const current = item.id === activeStep && !done
     const cls = done ? 'is-done' : current ? 'is-active' : ''
     return '<div class="onboard-step ' + cls + '"><i>' + (done ? '✓' : (idx + 1)) + '</i><span>' + item.label + '</span></div>'
    }).join('<span class="onboard-sep" aria-hidden="true"></span>') +
   '</div>'
  )
 }

 function firstNameOf(fullName) {
  if (!fullName) return ''
  return fullName.trim().split(/\s+/)[0] || ''
 }

 function finishOnboarding() {
  awaitingNotifPrompt = false
  window._onboardPickPlace = null
  onboardStep = 0
  step1ScannedCard = null
  markOnboarded()
  window.cleanupMap?.()
  closeModal(() => {
   render()
   renderBar()
   updateProfileBadge()
  })
 }

 function showOnboarding(step) {
  if (isOnboarded()) return
  const hasNfc = currentStatus !== 'unsupported'
  const targetStep = step || (hasNfc ? 1 : 2)
  onboardStep = targetStep

  // STEP 1: NFC Card scan tutorial (or confirmation once scanned)
  if (targetStep === 1 && hasNfc) {
   window._onboardPickPlace = null
   window.cleanupMap?.()

   if (step1ScannedCard) {
    const c = step1ScannedCard
    const fname = firstNameOf(c.holderName)
    const cityBadge = c.cityName ? '<span class="nfc-done-city">' + esc(c.cityName) + '</span>' : ''
    const cashLine = typeof c.cashRsd === 'number'
     ? '<div class="nfc-done-cash"><span>Na kartici</span><b>' + esc(rsd(c.cashRsd)) + '</b></div>'
     : ''
    const html =
     '<div id="nfcOnboard" class="nfc-onboard is-done-step">' +
      buildStepper(1) +
      '<div class="nfc-done-stage">' +
       artScanDone +
       '<h3>' + (fname ? 'Zdravo, ' + esc(fname) + '!' : 'Kartica je uspešno očitana!') + '</h3>' +
       '<p class="nfc-lead">Tvoji obroci su učitani.' + (c.cityName ? ' Automatski smo prepoznali grad:' : '') + '</p>' +
       cityBadge +
       '<div class="nfc-done-meals">' +
        '<div><span>Doručak</span><b>' + c.meals.breakfast + '</b></div>' +
        '<div><span>Ručak</span><b>' + c.meals.lunch + '</b></div>' +
        '<div><span>Večera</span><b>' + c.meals.dinner + '</b></div>' +
       '</div>' +
       cashLine +
      '</div>' +
      '<button type="button" class="primary wide nfc-cta" id="nfcNextToMap">Dalje · Izaberi menzu</button>' +
     '</div>'
    dialog('Kartica očitana', html, false)
    $('nfcNextToMap').onclick = () => showOnboarding(2)
    return
   }

   if (currentStatus === 'disabled') {
    const html =
     '<div id="nfcOnboard" class="nfc-onboard is-off">' +
      buildStepper(1) +
      '<div class="nfc-off-stage">' + artToggleOff + '</div>' +
      '<p class="nfc-lead">Prvo uključi <b>NFC</b> na telefonu da bi Menzza očitala tvoje doručke, ručkove, večere i novac sa studentske kartice.</p>' +
      buildGuideCards() +
      '<button type="button" class="primary wide nfc-cta" id="nfcOnboardSettings">Otvori NFC podešavanja</button>' +
     '</div>'
    dialog('Uključi NFC', html, false)
    $('nfcOnboardSettings').onclick = () => window.MenzzaNFC.openNfcSettings()
    return
   }

   const title = isReading ? 'Čitam karticu...' : 'Skeniraj karticu'
   const statusPill = isReading
    ? '<div class="nfc-live-pill reading">Ne puštaj karticu dok se obroci ne učitaju...</div>'
    : '<div class="nfc-live-pill">NFC je aktivan · prisloni karticu na poleđinu telefona</div>'
   const errHtml = onboardError
    ? '<p class="nfc-onboard-err" role="alert">' + esc(onboardError) + '</p>'
    : ''
   const html =
    '<div id="nfcOnboard" class="nfc-onboard' + (isReading ? ' is-reading' : '') + '">' +
     buildStepper(1) +
     buildHeroTapScene(isReading) +
     statusPill +
     errHtml +
     buildGuideCards() +
    '</div>'
   dialog(title, html, false)
   return
  }

  // STEP 2: Choose menza (location permission asked ONLY here!)
  if (targetStep === 2) {
   window._onboardPickPlace = () => {
    window._onboardPickPlace = null
    window.cleanupMap?.()
    showOnboarding(3)
   }
   const headerHtml =
    buildStepper(2) +
    '<p class="onboard-sub">Dozvoli lokaciju da pronađemo najbližu menzu ili je izaberi na mapi i sa liste ispod.</p>'
   showMap(true, currentCityKey(), {
    title: 'Izaberi svoju menzu',
    headerHtml,
   })
   return
  }

  // STEP 3: Optional notifications
  window._onboardPickPlace = null
  window.cleanupMap?.()
  const isBg = currentCityKey() === 'bg'
  const notifItems = isBg
   ? [
      ['Kupovina obroka', 'Podsetnik 21. za pojedinačnu kupovinu i 27. za sledeći mesec.'],
      ['Kraj meseca', 'Podsetnik 1–2 dana pre kraja meseca da obroci ne propadnu.'],
      ['Nisko stanje i istek kartice', 'Kad ostaneš na 1 ili 0 obroka i pred istek važenja kartice.'],
     ]
   : [
      ['Nisko stanje obroka', 'Podsetnik kada na kartici ostane 1 ili 0 obroka za dopunu.'],
      ['Istek studentske kartice', 'Podsetnik 14 dana i 3 dana pre isteka važenja kartice.'],
     ]
  const html =
   '<div id="nfcOnboard" class="nfc-onboard is-notif-step">' +
    buildStepper(3) +
    '<div class="nfc-notif-stage">' +
     artBell +
     '<p class="nfc-lead">Želiš li lokalne podsetnike? Sve radi direktno na telefonu — bez spama i možeš da ih promeniš bilo kad u podešavanjima.</p>' +
     '<div class="nfc-notif-list">' +
      notifItems.map(([t, d]) => '<div class="nfc-notif-item"><b>' + t + '</b><span>' + d + '</span></div>').join('') +
     '</div>' +
    '</div>' +
    '<div class="nfc-step-actions">' +
     '<button type="button" class="primary wide" id="nfcEnableNotif">Uključi podsetnike</button>' +
     '<button type="button" class="wide nfc-skip-btn" id="nfcSkipNotif">Ne sada, uđi u aplikaciju</button>' +
    '</div>' +
   '</div>'
  dialog('Podsetnici (opciono)', html, false)
  $('nfcEnableNotif').onclick = () => {
   if (awaitingNotifPrompt) return
   awaitingNotifPrompt = true
   if (typeof window.MenzzaNFC.enableNotificationsForOnboarding === 'function') {
    window.MenzzaNFC.enableNotificationsForOnboarding()
   } else {
    window.MenzzaNFC.setNotificationsEnabled?.(true)
    finishOnboarding()
   }
  }
  $('nfcSkipNotif').onclick = () => {
   window.MenzzaNFC.setNotificationsEnabled?.(false)
   finishOnboarding()
  }
 }

 window.onMenzzaNotificationPermissionResult = () => {
  if (awaitingNotifPrompt && !isOnboarded()) {
   finishOnboarding()
  }
 }

 function maybeStartOnboarding() {
  if (isOnboarded()) return
  if (modal.open && !isOnboardingOpen()) return
  if (currentStatus === 'unsupported') {
   showOnboarding(state.place == null ? 2 : 3)
   return
  }
  if (!savedScan?.card) {
   showOnboarding(1)
  } else if (state.place == null) {
   showOnboarding(2)
  } else {
   showOnboarding(3)
  }
 }

 function getInitials(name) {
  if (!name) return 'SC'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase() || 'SC'
 }

 function parseSerbianDate(str) {
  if (!str) return null
  const m = /^(\d{2})\.(\d{2})\.(\d{4})\.?$/.exec(str.trim())
  if (!m) return null
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 23, 59, 59)
 }

 function showCardDetails() {
  const c = savedScan?.card
  if (!c) {
   const action = currentStatus === 'disabled'
    ? '<button type="button" class="primary wide" id="nfcProfileEnable">Otvori NFC podešavanja</button>'
    : ''
   dialog(
    'Profil',
    '<p>Još nisi očitao/la karticu. Prisloni studentsku karticu na poleđinu telefona i zadrži je dok se podaci ne učitaju.</p>' + action,
   )
   if ($('nfcProfileEnable')) {
    $('nfcProfileEnable').onclick = () => window.MenzzaNFC.openNfcSettings()
   }
   return
  }

  // 1. Hero identity card
  const subBits = [c.facultyName, c.studyYear].filter(Boolean)
  const badges = [
   c.indexNumber ? '<span class="prof-badge">Indeks ' + esc(c.indexNumber) + '</span>' : '',
   c.cityName ? '<span class="prof-badge">' + esc(c.cityName) + '</span>' : '',
  ].filter(Boolean).join('')
  const heroHtml =
   '<div class="prof-hero">' +
    '<div class="prof-avatar" aria-hidden="true">' + esc(getInitials(c.holderName)) + '</div>' +
    '<div class="prof-id">' +
     '<h3>' + esc(c.holderName || 'Studentska kartica') + '</h3>' +
     (subBits.length ? '<p>' + esc(subBits.join(' · ')) + '</p>' : '') +
     (badges ? '<div class="prof-badges">' + badges + '</div>' : '') +
    '</div>' +
   '</div>'

  // 2. Purchasable quota & next month meals (only when scan belongs to the current month)
  const curD = now()
  const curYm = curD.getFullYear() + '-' + String(curD.getMonth() + 1).padStart(2, '0')
  const isCurrentMonthScan = !c.balanceMonth || c.balanceMonth >= curYm
  const quotaHtml = isCurrentMonthScan && c.mealsLeftToBuy
   ? '<div class="prof-block">' +
      '<h4>Preostalo za kupovinu ovog meseca</h4>' +
      '<div class="prof-meals-grid">' +
       '<div><span>Doručak</span><b>' + c.mealsLeftToBuy.breakfast + '</b></div>' +
       '<div><span>Ručak</span><b>' + c.mealsLeftToBuy.lunch + '</b></div>' +
       '<div><span>Večera</span><b>' + c.mealsLeftToBuy.dinner + '</b></div>' +
      '</div>' +
     '</div>'
   : ''

  const nextMonthHtml = isCurrentMonthScan && c.nextMonthMeals
   ? '<div class="prof-block prof-next">' +
      '<h4>Kupljeno za sledeći mesec</h4>' +
      '<div class="prof-meals-grid">' +
       '<div><span>Doručak</span><b>' + c.nextMonthMeals.breakfast + '</b></div>' +
       '<div><span>Ručak</span><b>' + c.nextMonthMeals.lunch + '</b></div>' +
       '<div><span>Večera</span><b>' + c.nextMonthMeals.dinner + '</b></div>' +
      '</div>' +
     '</div>'
   : ''

  // 3. Last activity (clean, without raw counter)
  let activityHtml = ''
  if (c.lastTransaction) {
   const txMeals = formatMeals(c.lastTransaction)
   activityHtml =
    '<div class="prof-block">' +
     '<h4>Poslednje korišćenje</h4>' +
     '<div class="prof-tx"><b>' + esc(c.lastTransaction.date) + '</b><span>' + esc(txMeals) + '</span></div>' +
    '</div>'
  }

  // 4. Card validity & metadata (balanced 2x2 grid at the bottom)
  const validityStr = c.expiryDate || c.renewalOrExpiryDate
  const validityDate = parseSerbianDate(validityStr)
  const isExpired = !!(validityDate && validityDate < now())
  const metaItems = [
   validityStr ? { label: 'Status kartice', value: isExpired ? 'Istekla' : 'Aktivna ✓', warn: isExpired, ok: !isExpired } : null,
   validityStr ? { label: 'Važi do', value: validityStr, warn: isExpired } : null,
   c.cardNumber ? { label: 'Broj kartice', value: c.cardNumber } : null,
   c.issuedDate ? { label: 'Izdata', value: c.issuedDate } : null,
   c.renewedDate && c.renewedDate !== c.issuedDate ? { label: 'Overena', value: c.renewedDate } : null,
   c.medicalCheckDate ? { label: 'Sistematski', value: c.medicalCheckDate } : null,
  ].filter(Boolean)

  const metaHtml = metaItems.length
   ? '<div class="prof-block">' +
      '<h4>Detalji kartice</h4>' +
      '<div class="prof-meta-grid">' +
       metaItems.map(item =>
        '<div class="prof-meta-item' + (item.warn ? ' warn' : item.ok ? ' ok' : '') + '"><span>' + esc(item.label) + '</span><b>' + esc(item.value) + '</b></div>'
       ).join('') +
      '</div>' +
     '</div>'
   : ''

  dialog('Profil', '<div class="prof-wrap">' + heroHtml + quotaHtml + nextMonthHtml + activityHtml + metaHtml + '</div>')
 }

 window._openCardProfile = showCardDetails

 window.onMenzzaNfcStatus = status => {
  const changed = status !== currentStatus
  currentStatus = status
  if (status !== 'enabled') isReading = false
  renderBar()
  if (!changed) return
  if (isOnboardingOpen()) {
   if (onboardStep === 1 && !step1ScannedCard) {
    onboardError = ''
    showOnboarding(1)
   }
  } else if (modal.open && $('guideNfcSlot')) {
   window.renderGuideNfcSection($('guideNfcSlot'))
  } else {
   maybeStartOnboarding()
  }
 }

 window.onMenzzaNfcReading = () => {
  isReading = true
  onboardError = ''
  cardEl.classList.add('nfc-reading')
  renderBar()
  if (isOnboardingOpen() && onboardStep === 1 && !step1ScannedCard) showOnboarding(1)
 }

 window.onMenzzaNfcError = message => {
  isReading = false
  cardEl.classList.remove('nfc-reading')
  renderBar()
  if (isOnboardingOpen() && onboardStep === 1 && !step1ScannedCard) {
   onboardError = message
   showOnboarding(1)
   triggerShake($('nfcOnboard'))
  } else {
   triggerShake(cardEl)
   notify(message)
  }
 }

 window.onMenzzaCard = card => {
  if (!card || !card.meals) return
  isReading = false
  onboardError = ''

  const inOnboarding = !isOnboarded()
  const detectedCity = CITY_BY_CODE[card.cityCode]
  const citySwitched = detectedCity ? switchCity(detectedCity, inOnboarding) : false

  const d = now()
  const curKey = month(d)
  const existingCounts = typeof resolveMonthCounts === 'function' ? resolveMonthCounts(d) : state.months[curKey]
  const prevCounts = existingCounts ? [...existingCounts] : [0, 0, 0]
  const prevCash = state.known ? Number(state.money) : 0
  const nextCounts = [card.meals.breakfast, card.meals.lunch, card.meals.dinner]

  state.cardCity = detectedCity || currentCityKey()
  state.months[curKey] = nextCounts
  const nextDate = new Date(d.getFullYear(), d.getMonth() + 1, 1)
  const nextKey = month(nextDate)
  if (card.nextMonthMeals) {
   state.months[nextKey] = [
    card.nextMonthMeals.breakfast,
    card.nextMonthMeals.lunch,
    card.nextMonthMeals.dinner,
   ]
  } else {
   delete state.months[nextKey]
  }
  if (typeof pruneMonths === 'function') pruneMonths(d)
  if (typeof card.cashRsd === 'number') {
   state.money = card.cashRsd
   state.known = true
  }
  savedScan = { card }
  try { localStorage.setItem(NFC_KEY, JSON.stringify(savedScan)) } catch {}

  if (inOnboarding) {
   try { localStorage.setItem(key, JSON.stringify(state)) } catch {}
   render()
   playScanChime()
   renderBar()
   updateProfileBadge()
   if (onboardStep <= 1) {
    step1ScannedCard = card
    showOnboarding(1)
   } else if (onboardStep === 2 && citySwitched && typeof switchMapCity === 'function') {
    switchMapCity(detectedCity)
   }
   return
  }

  save()
  if (state.place == null) choose()
  playScanChime()
  renderBar()
  updateProfileBadge()
  triggerCardSuccessAnimation(prevCounts, nextCounts, prevCash, card.cashRsd)
 }

 renderBar()
 updateProfileBadge()

 let consumedPending = false
 try {
  const pending = window.MenzzaNFC.consumePendingCardJson()
  if (pending) {
   consumedPending = true
   window.onMenzzaCard(JSON.parse(pending))
  }
 } catch {}

 if (!consumedPending) {
  if (!isOnboarded()) {
   maybeStartOnboarding()
  } else if (state.place == null) {
   choose()
  }
 }
})()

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

 function showOnboarding() {
  if (currentStatus === 'unsupported') {
   const wasOnboarded = isOnboarded()
  markOnboarded()
  if (!wasOnboarded) {
   window.MenzzaNFC.requestNotificationPermissionIfNeeded?.()
  }
   return
  }
  if (isOnboarded()) return

  if (currentStatus === 'disabled') {
   const html =
    '<div id="nfcOnboard" class="nfc-onboard is-off">' +
     '<div class="nfc-off-stage">' + artToggleOff + '</div>' +
     '<p class="nfc-lead">Uključi <b>NFC</b> na telefonu da bi Menzza očitala tvoje doručke, ručkove, večere i novac sa studentske kartice.</p>' +
     buildGuideCards() +
     '<button type="button" class="primary wide nfc-cta" id="nfcOnboardSettings">Otvori NFC podešavanja</button>' +
    '</div>'
   dialog('Uključi NFC', html, false)
   $('nfcOnboardSettings').onclick = () => window.MenzzaNFC.openNfcSettings()
   return
  }

  const title = isReading ? 'Čitam karticu...' : 'Kako radi Menzza?'
  const statusPill = isReading
   ? '<div class="nfc-live-pill reading">Ne puštaj karticu dok se obroci ne učitaju...</div>'
   : '<div class="nfc-live-pill">NFC je aktivan · prisloni karticu na poleđinu telefona</div>'
  const errHtml = onboardError
   ? '<p class="nfc-onboard-err" role="alert">' + esc(onboardError) + '</p>'
   : ''
  const html =
   '<div id="nfcOnboard" class="nfc-onboard' + (isReading ? ' is-reading' : '') + '">' +
    buildHeroTapScene(isReading) +
    statusPill +
    errHtml +
    buildGuideCards() +
   '</div>'
  dialog(title, html, false)
 }

 function maybeStartOnboarding() {
  if (isOnboarded()) return
  if (currentStatus === 'unsupported') { markOnboarded(); return }
  if (state.place == null) return
  if (modal.open && !isOnboardingOpen()) return
  showOnboarding()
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

 window.onMenzzaPlacePicked = () => {
  maybeStartOnboarding()
 }

 window.onMenzzaNfcStatus = status => {
  currentStatus = status
  if (status !== 'enabled') isReading = false
  renderBar()
  if (isOnboardingOpen()) {
   onboardError = ''
   showOnboarding()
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
  if (isOnboardingOpen()) showOnboarding()
 }

 window.onMenzzaNfcError = message => {
  isReading = false
  cardEl.classList.remove('nfc-reading')
  renderBar()
  if (isOnboardingOpen()) {
   onboardError = message
   showOnboarding()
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
  const wasOnboarded = isOnboarded()
  markOnboarded()
  if (!wasOnboarded) {
   window.MenzzaNFC.requestNotificationPermissionIfNeeded?.()
  }

  const detectedCity = CITY_BY_CODE[card.cityCode]
  const citySwitched = detectedCity ? switchCity(detectedCity) : false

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

  const msg = citySwitched
   ? 'Kartica očitana · Prebačeno na ' + CITIES[detectedCity].name
   : 'Kartica očitana'
  save(msg)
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
  maybeStartOnboarding()
 }
})()

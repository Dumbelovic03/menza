'use strict'
;(() => {
 if (!window.MenzzaNFC) return

 const NFC_KEY = 'menzza.nfc.card'
 const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
 const nfcSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8.3a7 7 0 0 1 0 7.4M9.5 6a10.5 10.5 0 0 1 0 12M13 3.8a14 14 0 0 1 0 16.4M17 9l2 2-2 2"/></svg>'

 let currentStatus = 'disabled'
 let savedScan = null
 try { savedScan = JSON.parse(localStorage.getItem(NFC_KEY)) } catch {}

 const cardEl = $('card')
 const countersEl = $('counters')
 const bar = document.createElement('div')
 bar.id = 'nfcBar'
 cardEl.insertBefore(bar, countersEl)

 const meta = document.createElement('div')
 meta.id = 'nfcMeta'
 meta.hidden = true
 cardEl.appendChild(meta)

 function formatTime(ts) {
  if (!ts) return ''
  const dt = new Date(ts)
  return dt.toLocaleTimeString('sr-Latn-RS', { hour: '2-digit', minute: '2-digit' })
 }

 function formatMeals(m) {
  if (!m) return '–'
  const parts = []
  if (m.breakfast) parts.push('Doručak ' + m.breakfast)
  if (m.lunch) parts.push('Ručak ' + m.lunch)
  if (m.dinner) parts.push('Večera ' + m.dinner)
  return parts.length ? parts.join(' · ') : '0'
 }

 function renderBar() {
  if (currentStatus === 'disabled') {
   bar.className = 'nfc-bar nfc-off'
   bar.innerHTML = '<span>' + nfcSvg + '<b>NFC je isključen</b></span><button type="button" id="nfcEnableBtn">Upali NFC</button>'
   $('nfcEnableBtn').onclick = () => window.MenzzaNFC.openNfcSettings()
  } else if (currentStatus === 'enabled') {
   bar.className = 'nfc-bar nfc-on'
   const suffix = savedScan?.scannedAt ? ' · očitano u ' + formatTime(savedScan.scannedAt) : ''
   bar.innerHTML = '<span>' + nfcSvg + '<span>Prisloni studentsku karticu' + suffix + '</span></span>'
  } else {
   bar.className = 'nfc-bar nfc-none'
   bar.innerHTML = '<span>' + nfcSvg + '<span>Telefon nema NFC — unos je ručni</span></span>'
  }
 }

 function renderMeta() {
  const c = savedScan?.card
  if (!c) { meta.hidden = true; return }
  meta.hidden = false
  const bits = [c.holderName, c.facultyName || c.cityName].filter(Boolean)
  const label = bits.length ? bits.join(' · ') : 'Kartica očitana'
  meta.innerHTML = '<span class="nfc-who">' + esc(label) + '</span><button type="button" id="nfcDetailsBtn">Detalji kartice</button>'
  $('nfcDetailsBtn').onclick = showCardDetails
 }

 function detailRow(label, value) {
  if (value === null || value === undefined || value === '') return ''
  return '<div class="nfc-row"><span>' + esc(label) + '</span><b>' + esc(value) + '</b></div>'
 }

 function showCardDetails() {
  const c = savedScan?.card
  if (!c) return
  const tx = c.lastTransaction
   ? c.lastTransaction.date + ' (' + formatMeals(c.lastTransaction) + ')'
   : null
  const nextMeals = c.nextMonthMeals
   ? 'D ' + c.nextMonthMeals.breakfast + ' · R ' + c.nextMonthMeals.lunch + ' · V ' + c.nextMonthMeals.dinner
   : null
  const leftToBuy = c.mealsLeftToBuy
   ? 'D ' + c.mealsLeftToBuy.breakfast + ' · R ' + c.mealsLeftToBuy.lunch + ' · V ' + c.mealsLeftToBuy.dinner
   : null
  const rows = [
   detailRow('Student', c.holderName),
   detailRow('Centar', c.cityName),
   detailRow('Fakultet', c.facultyName),
   detailRow('Godina studija', c.studyYear),
   detailRow('Indeks', c.indexNumber),
   detailRow('Broj kartice', c.cardNumber),
   detailRow('Na kartici', c.cashRsd != null ? rsd(c.cashRsd) : null),
   detailRow('Obroci (tekući mesec)', 'D ' + c.meals.breakfast + ' · R ' + c.meals.lunch + ' · V ' + c.meals.dinner),
   detailRow('Obroci (sledeći mesec)', nextMeals),
   detailRow('Preostalo za kupovinu', leftToBuy),
   detailRow('Poslednja transakcija', tx),
   detailRow('Broj transakcija', c.transactionCounter != null ? String(c.transactionCounter) : null),
   detailRow('Izdata', c.issuedDate),
   detailRow('Overena', c.renewedDate && c.renewedDate !== c.issuedDate ? c.renewedDate : null),
   detailRow('Važenje / overa', c.expiryDate || c.renewalOrExpiryDate),
   detailRow('Sistematski pregled', c.medicalCheckDate),
  ].join('')

  const dumpBtn = c.anonymizedDump
   ? '<button type="button" class="wide" id="nfcCopyDump">Kopiraj anonimizovani dump</button>'
   : ''
  dialog('Podaci sa kartice', '<div class="nfc-details">' + rows + '</div>' + dumpBtn)
  if ($('nfcCopyDump')) {
   $('nfcCopyDump').onclick = () => window.MenzzaNFC.copyText(c.anonymizedDump)
  }
 }

 window.onMenzzaNfcStatus = status => {
  currentStatus = status
  renderBar()
 }

 window.onMenzzaNfcError = message => {
  notify(message)
 }

 window.onMenzzaCard = card => {
  if (!card || !card.meals) return
  const d = now()
  state.months[month(d)] = [card.meals.breakfast, card.meals.lunch, card.meals.dinner]
  if (card.nextMonthMeals) {
   const nextDate = new Date(d.getFullYear(), d.getMonth() + 1, 1)
   state.months[month(nextDate)] = [
    card.nextMonthMeals.breakfast,
    card.nextMonthMeals.lunch,
    card.nextMonthMeals.dinner,
   ]
  }
  if (typeof card.cashRsd === 'number') {
   state.money = card.cashRsd
   state.known = true
  }
  savedScan = { card, scannedAt: Date.now() }
  try { localStorage.setItem(NFC_KEY, JSON.stringify(savedScan)) } catch {}
  save('Kartica očitana')
  mealPop()
  Array.from($('counters').children).forEach(el => el.querySelector('b')?.classList.add('pop'))
  renderBar()
  renderMeta()
 }

 currentStatus = window.MenzzaNFC.getStatus()
 renderBar()
 renderMeta()

 try {
  const pending = window.MenzzaNFC.consumePendingCardJson()
  if (pending) window.onMenzzaCard(JSON.parse(pending))
 } catch {}
})()

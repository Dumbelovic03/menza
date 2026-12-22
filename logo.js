(() => {
  const button = document.querySelector('#menzza-logo')
  const bowl = button.querySelector('img')
  const speech = document.querySelector('#logo-speech')
  const lines = [
    'STUDENTI POBEĐUJU!',
    'Potpiši me, ima pohovani kačkavalj.',
    'Teto, je l’ vam ovaj pre mene sin?',
    'Čuvam mesto za još šestoro.',
    'Jebote, opet sam oprao žeton.',
    'Samo mi je kartica na budžetu.',
    'Red je do faksa.',
    'Kevo, kuvam svaki dan. Kafu.'
  ]
  let remaining = [], last, jump, timer

  function reset() {
    clearTimeout(timer)
    if (jump) {
      jump.onfinish = null
      jump.cancel()
    }
    jump = null
    speech.textContent = ''
    button.classList.remove('jumping')
  }

  button.addEventListener('click', () => {
    if (button.classList.contains('jumping')) return
    if (!remaining.length) remaining = [...lines]
    const choices = remaining.filter(line => line !== last)
    last = choices[Math.floor(Math.random() * choices.length)]
    remaining.splice(remaining.indexOf(last), 1)

    button.classList.add('jumping')
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const rect = bowl.getBoundingClientRect()
    const x = innerWidth / 2 - rect.left - rect.width / 2
    const y = innerHeight * .52 - rect.top - rect.height / 2
    const show = () => { speech.textContent = last }
    if (reduced || !bowl.animate) {
      show()
      timer = setTimeout(reset, 2000)
      return
    }

    const frame = (offset, dx, dy, angle, scale, easing = 'ease-out') => ({
      offset, easing,
      transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + angle + 'deg) scale(' + scale + ')'
    })
    jump = bowl.animate([
      frame(0, 0, 0, 0, 1, 'ease-in'),
      frame(.14, x * 1.42, y * 1.22, 16, 1.28),
      frame(.23, x * 1.2, y * .58, -10, 1.65, 'ease-in'),
      frame(.31, x, y, 0, 1.45),
      frame(.35, x, y - 9, 4, 1.58),
      frame(.39, x, y, 0, 1.55),
      frame(.83, x, y, 0, 1.55),
      frame(.92, x * .5, y * .12, -14, 1.24, 'ease-in'),
      frame(1, 0, 0, 0, 1)
    ], 3000)
    timer = setTimeout(() => {
      show()
      timer = setTimeout(() => { speech.textContent = '' }, 1560)
    }, 930)
    jump.onfinish = reset
  })
  window.addEventListener('resize', reset)
  window.addEventListener('scroll', reset, { passive: true })
})()

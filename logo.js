(() => {
  const button = document.querySelector('#menzza-logo')
  const bowl = button.querySelector('img')
  const speech = document.querySelector('#logo-speech')
  const lines = [
    'STUDENTI POBEĐUJU!',
    'Menzza bralee',
    'IDE HAS',
    'Nisam menzovao od vremena pa do sad',
    'Stojane ides li u menzu'
  ]
  let next = 0, jump, timer

  function reset() {
    clearTimeout(timer)
    if (jump) {
      jump.onfinish = null
      jump.cancel()
      jump = null
    }
    speech.textContent = ''
    button.classList.remove('jumping')
  }

  button.addEventListener('click', () => {
    if (button.classList.contains('jumping')) return
    button.classList.add('jumping')
    const line = lines[next]
    next = (next + 1) % lines.length
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !bowl.animate) {
      speech.textContent = line
      timer = setTimeout(reset, 2000)
      return
    }

    const rect = bowl.getBoundingClientRect()
    const x = innerWidth / 2 - rect.left - rect.width / 2
    const y = innerHeight / 2 - rect.top - rect.height / 2
    const size = Math.min(184, innerWidth * .4, innerHeight * .31)
    const zoom = size / Math.min(rect.width, rect.height)
    speech.style.setProperty('--lift', (size / 2 + 16) + 'px')

    // Hold the bottom edge in place as the bowl squashes on landing.
    const frame = (offset, dx, dy, angle, scale, squash = 1, easing = 'ease-out') => ({
      offset, easing,
      transform: 'translate(' + dx + 'px,' + (dy + size * (1 - squash) / 2) +
        'px) rotate(' + angle + 'deg) scale(' + scale / squash + ',' + scale * squash + ')'
    })
    jump = bowl.animate([
      frame(0, 0, 0, 0, 1),
      frame(.04, 0, 4, -9, .9),
      frame(.17, x * .68, y * 1.12, 13, zoom * .61, .89),
      frame(.25, x * .87, y * .64, -8, zoom * .88, 1, 'ease-in'),
      frame(.33, x, y, 0, zoom, .87),
      frame(.38, x, y - size * .09, 3, zoom, 1.035, 'ease-in'),
      frame(.43, x, y, 0, zoom, .98),
      frame(.47, x, y, 0, zoom),
      frame(.78, x, y, 0, zoom),
      frame(.82, x, y, 0, zoom, .9),
      frame(.93, x * .45, y * .13, -15, zoom * .48, 1, 'ease-in'),
      frame(1, 0, 0, 0, 1)
    ], 3200)
    timer = setTimeout(() => {
      speech.textContent = line
      timer = setTimeout(() => { speech.textContent = '' }, 1340)
    }, 1240)
    jump.onfinish = reset
  })
  window.addEventListener('resize', reset)
  window.addEventListener('scroll', reset, { passive: true })
})()

(() => {
  const button = document.querySelector('#menzza-logo')
  const bowl = button.querySelector('img')
  const speech = document.querySelector('#logo-speech')
  const lines = [
    'STUDENTI POBEĐUJU!',
    'Menzza bralee',
    'IDE HAS',
    'Cao Magii',
    'Nisam menzovao od vremena pa do sad',
    'Stojane ides li u menzu',
    'Menzzira me na maxx'
  ]
  let remaining = [], last, jump, timer, audio, output
  const duration = 3200

  function pickLine() {
    if (!remaining.length) remaining = [...lines]
    const choices = remaining.filter(line => line !== last)
    last = choices[Math.floor(Math.random() * choices.length)]
    remaining.splice(remaining.indexOf(last), 1)
    return last
  }

  // Schedule short pitch bends at the same offsets as the animation.
  function bounceSound(reduced) {
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) return
    try {
      if (!audio || audio.state === 'closed') audio = new Context()
      const bus = output = audio.createGain()
      bus.connect(audio.destination)
      const play = () => {
        if (output !== bus || audio.state !== 'running') return
        const start = audio.currentTime
        function tone(offset, low, peak, end, length, volume) {
          const at = start + offset * duration / 1000
          const osc = audio.createOscillator()
          const gain = audio.createGain()
          osc.frequency.setValueAtTime(low, at)
          osc.frequency.exponentialRampToValueAtTime(peak, at + length * .32)
          osc.frequency.exponentialRampToValueAtTime(end, at + length)
          gain.gain.setValueAtTime(0, at)
          gain.gain.linearRampToValueAtTime(volume, at + .009)
          gain.gain.exponentialRampToValueAtTime(.0001, at + length)
          osc.connect(gain).connect(bus)
          osc.start(at)
          osc.stop(at + length)
        }
        tone(0, 320, 680, 460, .18, .12)
        if (reduced) return
        tone(.17, 210, 560, 325, .24, .14)
        tone(.33, 280, 710, 480, .18, .11)
        tone(.43, 520, 390, 250, .09, .065)
        tone(.82, 340, 780, 490, .21, .1)
        tone(.955, 550, 340, 225, .12, .08)
      }
      if (audio.state === 'running') play()
      else audio.resume().then(play).catch(() => {})
    } catch {
      // The visual effect also works without audio access.
    }
  }

  function reset() {
    clearTimeout(timer)
    output?.disconnect()
    output = null
    if (jump) {
      jump.onfinish = null
      jump.cancel()
      jump = null
    }
    speech.textContent = ''
    button.classList.remove('jumping')
  }

  button.addEventListener('click', () => {
    if (button.classList.contains('jumping')) reset()
    button.classList.add('jumping')
    const line = pickLine()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || !bowl.animate
    bounceSound(reduced)
    if (reduced) {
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
    ], duration)
    timer = setTimeout(() => {
      speech.textContent = line
      timer = setTimeout(() => { speech.textContent = '' }, 1340)
    }, 1240)
    jump.onfinish = reset
  })
  window.addEventListener('resize', reset)
  window.addEventListener('scroll', reset, { passive: true })
})()

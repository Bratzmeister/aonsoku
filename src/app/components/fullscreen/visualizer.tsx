import { useEffect, useRef } from 'react'
import { usePlayerFullscreen, usePlayerIsPlaying } from '@/store/player.store'
import { useVisualizerStore } from '@/store/visualizer.store'
import { getVisualizerAnalyser } from '@/utils/audio-visualizer'

const BAR_COUNT = 128
const PARTICLE_COUNT = 80

const HUES = [318, 288, 262, 192, 168]

type Particle = {
  x: number
  y: number
  z: number
  speed: number
  hue: number
  phase: number
}

function createParticles(): Particle[] {
  return Array.from({ length: PARTICLE_COUNT }, () => ({
    x: Math.random(),
    y: Math.random(),
    z: 0.2 + Math.random() * 0.8,
    speed: 0.006 + Math.random() * 0.02,
    hue: HUES[Math.floor(Math.random() * HUES.length)],
    phase: Math.random() * Math.PI * 2,
  }))
}

/**
 * Grimes-ish holographic spectrum: neon ring, chromatic ghosts, drifting
 * particles and a faint perspective grid. Drawn over the Big Player backdrop.
 */
export function FullscreenVisualizer() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const enabled = useVisualizerStore((state) => state.enabled)
  const { isFullscreen } = usePlayerFullscreen()
  const isPlaying = usePlayerIsPlaying()

  const active = enabled && isFullscreen

  useEffect(() => {
    if (!active) return

    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    let width = 0
    let height = 0
    let dpr = 1
    let frame = 0
    let lastTime = performance.now()
    let elapsed = 0

    const particles = createParticles()
    const spectrum = new Float32Array(BAR_COUNT)
    let frequencyData: Uint8Array | null = null
    let analyser = getVisualizerAnalyser()

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()

    const readSpectrum = (): number => {
      if (!analyser) analyser = getVisualizerAnalyser()
      if (analyser && analyser.fftSize !== 2048) analyser.fftSize = 2048

      let energy = 0
      if (analyser && isPlaying) {
        const bins = analyser.frequencyBinCount
        if (!frequencyData || frequencyData.length !== bins) {
          frequencyData = new Uint8Array(bins)
        }
        analyser.getByteFrequencyData(frequencyData)
        for (let i = 0; i < BAR_COUNT; i++) {
          const ratio = i / BAR_COUNT
          const bin = Math.min(
            bins - 1,
            Math.floor(Math.pow(ratio, 1.65) * (bins - 1)),
          )
          const value = frequencyData[bin] / 255
          spectrum[i] += (value - spectrum[i]) * 0.35
          energy += spectrum[i]
        }
        energy /= BAR_COUNT
      }

      if (energy < 0.015) {
        // Idle / radio / suspended context: slow synthetic aurora so the
        // background never looks dead.
        energy = 0
        for (let i = 0; i < BAR_COUNT; i++) {
          const wave =
            Math.sin(elapsed * 0.8 + i * 0.21) * 0.5 +
            Math.sin(elapsed * 0.31 - i * 0.07) * 0.5
          const target = 0.04 + Math.abs(wave) * 0.045
          spectrum[i] += (target - spectrum[i]) * 0.08
          energy += spectrum[i]
        }
        energy /= BAR_COUNT
      }

      return energy
    }

    const drawParticles = (delta: number) => {
      for (const particle of particles) {
        particle.y -= particle.speed * delta * (0.4 + particle.z)
        if (particle.y < -0.05) {
          particle.y = 1.05
          particle.x = Math.random()
        }
        const px = particle.x * width
        const py = particle.y * height
        const radius =
          (0.8 + particle.z * 2.2) *
          (1 + Math.sin(elapsed + particle.phase) * 0.15)
        const alpha = 0.18 + particle.z * 0.5
        ctx.beginPath()
        ctx.fillStyle = `hsla(${particle.hue}, 100%, 72%, ${alpha})`
        ctx.shadowColor = `hsla(${particle.hue}, 100%, 65%, ${alpha})`
        ctx.shadowBlur = 12
        ctx.arc(px, py, radius, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const drawGrid = (bass: number) => {
      const horizon = height * 0.78
      const vanishX = width / 2
      ctx.save()
      ctx.strokeStyle = 'rgba(94, 242, 255, 0.16)'
      ctx.lineWidth = 1
      ctx.shadowColor = 'rgba(94, 242, 255, 0.35)'
      ctx.shadowBlur = 8
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath()
        ctx.moveTo(vanishX + i * 18, horizon)
        ctx.lineTo(vanishX + i * width * 0.16, height + 40)
        ctx.stroke()
      }
      const lines = 9
      const offset = (elapsed * 0.25) % 1
      for (let i = 0; i < lines; i++) {
        const t = (i + offset) / lines
        const y = horizon + Math.pow(t, 2.2) * (height - horizon + 40)
        ctx.globalAlpha = 0.08 + 0.22 * (1 - t) + bass * 0.1
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(width, y)
        ctx.stroke()
      }
      ctx.restore()
    }

    const drawRing = (bass: number) => {
      const cx = width * 0.5
      const cy = height * 0.44
      const scale = Math.min(width, height)
      const smoothBass = 0.65 + bass * 1.6
      const radius = scale * (0.19 + bass * 0.03)
      const maxBar = scale * 0.2

      const glow = ctx.createRadialGradient(
        cx,
        cy,
        radius * 0.2,
        cx,
        cy,
        radius * 2.1,
      )
      glow.addColorStop(0, `rgba(255, 79, 216, ${0.08 + bass * 0.1})`)
      glow.addColorStop(0.55, 'rgba(123, 92, 255, 0.05)')
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(cx, cy, radius * 2.1, 0, Math.PI * 2)
      ctx.fill()

      const rotation = elapsed * 0.045
      ctx.lineWidth = 2
      for (let i = 0; i < BAR_COUNT; i++) {
        const angle = rotation + (i / BAR_COUNT) * Math.PI * 2
        // mirrored halves: a symmetrical mandala instead of a one-sided EQ
        const mirrored = i < BAR_COUNT / 2 ? i : BAR_COUNT - 1 - i
        const value = spectrum[mirrored]
        const length = scale * 0.012 + value * maxBar * smoothBass
        const hue = HUES[i % HUES.length]
        const x0 = cx + Math.cos(angle) * radius
        const y0 = cy + Math.sin(angle) * radius
        const x1 = cx + Math.cos(angle) * (radius + length)
        const y1 = cy + Math.sin(angle) * (radius + length)

        ctx.strokeStyle = `hsla(${hue}, 100%, ${64 + value * 16}%, ${0.35 + value * 0.55})`
        ctx.shadowColor = `hsla(${hue}, 100%, 64%, 0.9)`
        ctx.shadowBlur = 14
        ctx.beginPath()
        ctx.moveTo(x0, y0)
        ctx.lineTo(x1, y1)
        ctx.stroke()

        // inward ghost for a mirrored/holographic look
        ctx.strokeStyle = `hsla(${hue + 22}, 100%, 70%, ${0.08 + value * 0.16})`
        ctx.shadowBlur = 6
        ctx.beginPath()
        ctx.moveTo(
          cx + Math.cos(angle) * (radius - length * 0.28),
          cy + Math.sin(angle) * (radius - length * 0.28),
        )
        ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius)
        ctx.stroke()
      }

      // chromatic ghost rings
      ctx.shadowBlur = 0
      for (const [offset, color] of [
        [1.6, 'rgba(255, 64, 214, 0.35)'],
        [-1.6, 'rgba(94, 242, 255, 0.3)'],
      ] as const) {
        ctx.beginPath()
        ctx.strokeStyle = color
        ctx.lineWidth = 1
        ctx.arc(
          cx + offset,
          cy + offset * 0.6,
          radius + scale * 0.035,
          0,
          Math.PI * 2,
        )
        ctx.stroke()
      }
    }

    const draw = (now: number) => {
      const delta = Math.min(now - lastTime, 50)
      lastTime = now
      if (!reducedMotion) elapsed += delta / 1000

      ctx.clearRect(0, 0, width, height)
      ctx.globalCompositeOperation = 'lighter'

      const bass = readSpectrum()

      drawGrid(bass)
      drawRing(bass)
      if (!reducedMotion) drawParticles(delta / 16.67)

      ctx.globalCompositeOperation = 'source-over'

      if (!reducedMotion) frame = window.requestAnimationFrame(draw)
    }

    frame = window.requestAnimationFrame(draw)

    return () => {
      window.cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [active, isPlaying])

  if (!enabled) return null

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[1] h-full w-full opacity-80 mix-blend-screen"
    />
  )
}

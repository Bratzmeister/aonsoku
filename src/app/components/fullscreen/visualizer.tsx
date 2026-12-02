import { useEffect, useRef } from 'react'
import { usePlayerFullscreen, usePlayerIsPlaying } from '@/store/player.store'
import { useVisualizerStore } from '@/store/visualizer.store'
import { getVisualizerAnalyser } from '@/utils/audio-visualizer'

const SPECTRUM_BARS = 128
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

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s
  const hp = (h % 360) / 60
  const x = c * (1 - Math.abs((hp % 2) - 1))
  let r = 0
  let g = 0
  let b = 0
  if (hp < 1) [r, g, b] = [c, x, 0]
  else if (hp < 2) [r, g, b] = [x, c, 0]
  else if (hp < 3) [r, g, b] = [0, c, x]
  else if (hp < 4) [r, g, b] = [0, x, c]
  else if (hp < 5) [r, g, b] = [x, 0, c]
  else [r, g, b] = [c, 0, x]
  const m = l - c / 2
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ]
}

/**
 * The Big Player's visualizer. "Halo" is the original Grimes-ish ring; the
 * other styles add the retro Winamp/AIMP looks directly into the same view.
 */
export function FullscreenVisualizer() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const enabled = useVisualizerStore((state) => state.enabled)
  const style = useVisualizerStore((state) => state.style)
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
    const spectrum = new Float32Array(SPECTRUM_BARS)
    const peaks = new Float32Array(SPECTRUM_BARS)
    let frequencyData: Uint8Array | null = null
    let waveformData: Uint8Array | null = null
    let analyser = getVisualizerAnalyser()

    // Offscreen buffers for the pixel-heavy styles.
    const plasmaCanvas = document.createElement('canvas')
    const plasmaCtx = plasmaCanvas.getContext('2d')
    const plasmaPalette = new Uint8ClampedArray(256 * 3)
    let plasmaImage: ImageData | null = null
    let plasmaWidth = 256
    let plasmaHeight = 144

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.max(1, Math.floor(width * dpr))
      canvas.height = Math.max(1, Math.floor(height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      plasmaWidth = 256
      plasmaHeight = Math.max(120, Math.round((plasmaWidth * height) / width))
      plasmaCanvas.width = plasmaWidth
      plasmaCanvas.height = plasmaHeight
      plasmaImage =
        plasmaCtx?.createImageData(plasmaWidth, plasmaHeight) ?? null
    }

    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()

    const readAudio = (): { bass: number; energy: number } => {
      if (!analyser) analyser = getVisualizerAnalyser()
      if (analyser && analyser.fftSize !== 2048) analyser.fftSize = 2048

      let energy = 0
      let bass = 0
      let hasSignal = false

      if (analyser && isPlaying) {
        const bins = analyser.frequencyBinCount
        if (!frequencyData || frequencyData.length !== bins) {
          frequencyData = new Uint8Array(bins)
        }
        if (!waveformData || waveformData.length !== analyser.fftSize) {
          waveformData = new Uint8Array(analyser.fftSize)
        }
        analyser.getByteFrequencyData(frequencyData)
        analyser.getByteTimeDomainData(waveformData)

        for (let i = 0; i < SPECTRUM_BARS; i++) {
          const ratio = i / SPECTRUM_BARS
          const bin = Math.min(
            bins - 1,
            Math.floor(Math.pow(ratio, 1.6) * (bins - 1)),
          )
          const value = frequencyData[bin] / 255
          spectrum[i] += (value - spectrum[i]) * 0.36
          energy += spectrum[i]
          if (value > 0.015) hasSignal = true
        }
        for (let i = 0; i < Math.min(12, bins); i++) {
          bass += frequencyData[i] / 255 / 12
        }
      }

      energy /= SPECTRUM_BARS

      if (!hasSignal || energy < 0.015) {
        for (let i = 0; i < SPECTRUM_BARS; i++) {
          const wave =
            Math.sin(elapsed * 0.9 + i * 0.21) * 0.5 +
            Math.sin(elapsed * 0.33 - i * 0.07) * 0.5
          spectrum[i] += (0.04 + Math.abs(wave) * 0.045 - spectrum[i]) * 0.08
        }
        bass = 0.08

        const length = waveformData?.length ?? 1024
        if (!waveformData || waveformData.length !== length) {
          waveformData = new Uint8Array(length)
        }
        for (let i = 0; i < waveformData.length; i++) {
          waveformData[i] =
            128 +
            Math.sin(i * 0.06 + elapsed * 4) * 28 +
            Math.sin(i * 0.013 - elapsed * 1.7) * 14
        }
      }

      return { bass, energy }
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
      for (let i = 0; i < SPECTRUM_BARS; i++) {
        const angle = rotation + (i / SPECTRUM_BARS) * Math.PI * 2
        const mirrored = i < SPECTRUM_BARS / 2 ? i : SPECTRUM_BARS - 1 - i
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

    const drawBars = () => {
      ctx.fillStyle = 'rgba(3, 4, 10, 0.82)'
      ctx.fillRect(0, 0, width, height)

      const base = height * 0.94
      const count = 96
      const barWidth = width / count

      ctx.strokeStyle = 'rgba(0, 255, 160, 0.08)'
      ctx.lineWidth = 1
      for (let i = 1; i < 8; i++) {
        const y = base - (height * 0.8 * i) / 8
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(width, y)
        ctx.stroke()
      }

      const gradient = ctx.createLinearGradient(0, height * 0.1, 0, base)
      gradient.addColorStop(0, '#ff2d55')
      gradient.addColorStop(0.35, '#ffd400')
      gradient.addColorStop(0.7, '#8dff00')
      gradient.addColorStop(1, '#00ffa8')
      ctx.fillStyle = gradient
      ctx.shadowColor = 'rgba(0, 255, 160, 0.45)'
      ctx.shadowBlur = 10

      for (let i = 0; i < count; i++) {
        const index = Math.floor((i / count) * SPECTRUM_BARS)
        const value = Math.min(1, Math.pow(spectrum[index], 0.35) * 1.15)
        const barHeight = Math.max(2, value * height * 0.8)
        const x = i * barWidth + barWidth * 0.18
        const w = barWidth * 0.64

        ctx.fillRect(x, base - barHeight, w, barHeight)
        ctx.globalAlpha = 0.14
        ctx.fillRect(x, base, w, barHeight * 0.35)
        ctx.globalAlpha = 1

        peaks[i] = Math.max(barHeight, peaks[i] - height * 0.004)
        ctx.fillStyle = 'rgba(235, 255, 245, 0.8)'
        ctx.shadowBlur = 4
        ctx.fillRect(x, base - peaks[i] - 3, w, 2)
        ctx.fillStyle = gradient
        ctx.shadowBlur = 10
      }
      ctx.shadowBlur = 0
    }

    const drawScope = () => {
      ctx.fillStyle = 'rgba(0, 8, 5, 0.5)'
      ctx.fillRect(0, 0, width, height)

      ctx.strokeStyle = 'rgba(57, 255, 136, 0.12)'
      ctx.lineWidth = 1
      for (let i = 1; i < 10; i++) {
        const x = (width * i) / 10
        const y = (height * i) / 10
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, height)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(width, y)
        ctx.stroke()
      }

      const wave = waveformData
      if (!wave?.length) return

      const amp = height * 0.32
      const trace = (color: string, lineWidth: number) => {
        ctx.beginPath()
        ctx.strokeStyle = color
        ctx.lineWidth = lineWidth
        ctx.shadowColor = color
        ctx.shadowBlur = 14
        for (let x = 0; x < width; x += 2) {
          const index = Math.floor((x / width) * wave.length)
          const value = (wave[index] - 128) / 128
          const y = height / 2 + value * amp
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }

      trace('#39ff88', 2.2)
      ctx.globalAlpha = 0.4
      trace('#8ef7ff', 1)
      ctx.globalAlpha = 1
      ctx.shadowBlur = 0
    }

    const drawFire = (bass: number) => {
      ctx.fillStyle = '#050000'
      ctx.fillRect(0, 0, width, height)

      const glow = ctx.createRadialGradient(
        width / 2,
        height,
        height * 0.05,
        width / 2,
        height,
        height * 0.9,
      )
      glow.addColorStop(0, 'rgba(255, 120, 20, 0.18)')
      glow.addColorStop(0.5, 'rgba(120, 20, 0, 0.06)')
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, width, height)

      const columns = 64
      const columnWidth = width / columns
      ctx.globalCompositeOperation = 'lighter'
      ctx.shadowColor = 'rgba(255, 96, 0, 0.35)'
      ctx.shadowBlur = 16

      for (let i = 0; i < columns; i++) {
        const index = Math.floor((i / columns) * SPECTRUM_BARS)
        const energy = Math.min(1, spectrum[index] * 1.5 + bass * 0.25)
        const flicker = 0.72 + Math.sin(elapsed * 7 + i * 0.7) * 0.28
        const flameHeight = height * (0.04 + energy * 0.6 * flicker)
        const x = i * columnWidth + columnWidth / 2
        const sway =
          Math.sin(elapsed * 2.2 + i * 0.35) * width * 0.012 * (0.4 + energy)
        const half = columnWidth * 0.98

        const gradient = ctx.createLinearGradient(
          0,
          height,
          0,
          height - flameHeight,
        )
        gradient.addColorStop(0, 'rgba(255, 226, 160, 0.72)')
        gradient.addColorStop(0.22, 'rgba(255, 168, 28, 0.5)')
        gradient.addColorStop(0.6, 'rgba(255, 70, 0, 0.28)')
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')

        const tongue = (scale: number, alpha: number) => {
          ctx.globalAlpha = alpha
          ctx.fillStyle = gradient
          ctx.beginPath()
          ctx.moveTo(x - half * scale, height)
          ctx.quadraticCurveTo(
            x - half * scale * 0.7 + sway,
            height - flameHeight * scale * 0.55,
            x + sway * 1.4,
            height - flameHeight * scale,
          )
          ctx.quadraticCurveTo(
            x + half * scale * 0.7 + sway,
            height - flameHeight * scale * 0.55,
            x + half * scale,
            height,
          )
          ctx.closePath()
          ctx.fill()
        }

        tongue(1, 0.5)
        tongue(0.52, 0.42)
      }

      ctx.globalAlpha = 1
      ctx.shadowBlur = 0
      ctx.globalCompositeOperation = 'source-over'

      for (let i = 0; i < 18; i++) {
        const x = (Math.sin(i * 7.3 + elapsed * 0.9) * 0.5 + 0.5) * width
        const y =
          height -
          ((elapsed * (0.04 + (i % 5) * 0.012) + i * 0.37) % 1) * height * 0.55
        ctx.fillStyle = `rgba(255, ${150 + (i % 5) * 18}, 60, 0.4)`
        ctx.fillRect(x, y, 1 + (i % 3), 1 + (i % 3))
      }
    }

    const drawPlasma = (bass: number) => {
      if (!plasmaImage || !plasmaCtx) return
      const data = plasmaImage.data
      const t = elapsed * 1.2
      const hueShift = (elapsed * 26) % 360
      const cx = plasmaWidth / 2
      const cy = plasmaHeight / 2
      const warp = 0.05 + bass * 0.12

      for (let i = 0; i < 256; i++) {
        const [r, g, b] = hslToRgb((hueShift + i * 1.4) % 360, 0.9, 0.55)
        plasmaPalette[i * 3] = r
        plasmaPalette[i * 3 + 1] = g
        plasmaPalette[i * 3 + 2] = b
      }

      for (let y = 0; y < plasmaHeight; y++) {
        for (let x = 0; x < plasmaWidth; x++) {
          const radial = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2)
          const value =
            Math.sin(x * 0.055 + t) +
            Math.sin(y * 0.075 - t * 0.75) +
            Math.sin((x + y) * warp + t * 0.45) +
            Math.sin(radial * 0.06 - t * 1.4)
          const index = Math.max(
            0,
            Math.min(255, Math.round(((value + 4) / 8) * 255)),
          )
          const paletteIndex = index * 3
          const pixel = (y * plasmaWidth + x) * 4
          data[pixel] = plasmaPalette[paletteIndex]
          data[pixel + 1] = plasmaPalette[paletteIndex + 1]
          data[pixel + 2] = plasmaPalette[paletteIndex + 2]
          data[pixel + 3] = 255
        }
      }
      plasmaCtx.putImageData(plasmaImage, 0, 0)

      ctx.save()
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(plasmaCanvas, 0, 0, width, height)
      ctx.restore()

      const wave = waveformData
      if (wave?.length) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)'
        ctx.lineWidth = 1
        ctx.beginPath()
        for (let x = 0; x < width; x += 2) {
          const value =
            (wave[Math.floor((x / width) * wave.length)] - 128) / 128
          const y = height / 2 + value * height * 0.18
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
    }

    const draw = (now: number) => {
      const delta = Math.min(now - lastTime, 60)
      lastTime = now
      if (!reducedMotion) elapsed += delta / 1000

      const { bass } = readAudio()

      if (style === 'halo') {
        ctx.clearRect(0, 0, width, height)
        ctx.globalCompositeOperation = 'lighter'
        drawGrid(bass)
        drawRing(bass)
        if (!reducedMotion) drawParticles(delta / 16.67)
        ctx.globalCompositeOperation = 'source-over'
      } else {
        ctx.globalCompositeOperation = 'source-over'
        if (style === 'bars') drawBars()
        else if (style === 'scope') drawScope()
        else if (style === 'fire') drawFire(bass)
        else drawPlasma(bass)
      }

      if (!reducedMotion) frame = window.requestAnimationFrame(draw)
    }

    frame = window.requestAnimationFrame(draw)

    return () => {
      window.cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [active, isPlaying, style])

  if (!enabled) return null

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={
        style === 'halo'
          ? 'pointer-events-none absolute inset-0 z-[1] h-full w-full opacity-80 mix-blend-screen'
          : 'pointer-events-none absolute inset-0 z-[1] h-full w-full opacity-85'
      }
    />
  )
}

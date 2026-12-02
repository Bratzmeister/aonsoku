import { ChevronRight, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  usePlayerActions,
  usePlayerIsPlaying,
  usePlayerStore,
} from '@/store/player.store'
import { useVisualizerMode } from '@/store/ui.store'
import {
  useVisualizerStore,
  VISUALIZER_STYLES,
  type VisualizerStyle,
} from '@/store/visualizer.store'
import { getVisualizerAnalyser } from '@/utils/audio-visualizer'

const SPECTRUM_BARS = 64
const WAVE_POINTS = 1024

const STYLE_META: Record<VisualizerStyle, { name: string; tag: string }> = {
  bars: { name: 'Spectrum Analyzer', tag: 'WINAMP MODE' },
  scope: { name: 'Oscilloscope', tag: 'PHOSPHOR' },
  fire: { name: 'Inferno', tag: 'AIMP MODE' },
  plasma: { name: 'Milkdrop Plasma', tag: 'PSYCHEDELIC' },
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

export function VisualizerMode() {
  const { t } = useTranslation()
  const { open, setOpen } = useVisualizerMode()
  const { style, setStyle } = useVisualizerStore()
  const isPlaying = usePlayerIsPlaying()
  const { togglePlayPause } = usePlayerActions()
  const currentSong = usePlayerStore((state) => state.songlist.currentSong)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [showHud, setShowHud] = useState(true)
  const hudTimer = useRef<number | null>(null)

  const cycleStyle = useCallback(() => {
    const index = VISUALIZER_STYLES.indexOf(style)
    setStyle(VISUALIZER_STYLES[(index + 1) % VISUALIZER_STYLES.length])
  }, [setStyle, style])

  const revealHud = useCallback(() => {
    setShowHud(true)
    if (hudTimer.current) window.clearTimeout(hudTimer.current)
    hudTimer.current = window.setTimeout(() => setShowHud(false), 3000)
  }, [])

  useEffect(() => {
    if (!open) return

    revealHud()
    return () => {
      if (hudTimer.current) window.clearTimeout(hudTimer.current)
    }
  }, [open, revealHud])

  useEffect(() => {
    if (!open) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        return
      }
      if (event.key.toLowerCase() === 'v') {
        cycleStyle()
        return
      }
      if (event.code === 'Space') {
        event.preventDefault()
        togglePlayPause()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, setOpen, cycleStyle, togglePlayPause])

  useEffect(() => {
    if (!open) return

    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let frame = 0
    let width = 0
    let height = 0
    let elapsed = 0
    let last = performance.now()
    let frequencyData: Uint8Array | null = null
    let waveformData: Uint8Array | null = null
    const spectrum = new Float32Array(SPECTRUM_BARS)
    const peaks = new Float32Array(SPECTRUM_BARS)

    // plasma buffer
    const plasmaCanvas = document.createElement('canvas')
    const plasmaCtx = plasmaCanvas.getContext('2d')
    let plasmaWidth = 0
    let plasmaHeight = 0
    let plasmaImage: ImageData | null = null
    const plasmaPalette = new Uint8ClampedArray(256 * 3)

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      plasmaWidth = 256
      plasmaHeight = Math.max(120, Math.round((plasmaWidth * height) / width))
      plasmaCanvas.width = plasmaWidth
      plasmaCanvas.height = plasmaHeight
      plasmaImage =
        plasmaCtx?.createImageData(plasmaWidth, plasmaHeight) ?? null
    }

    window.addEventListener('resize', resize)
    resize()

    const readAudio = () => {
      const analyser = getVisualizerAnalyser()
      let hasSignal = false
      let bass = 0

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
          spectrum[i] += (value - spectrum[i]) * 0.4
          if (value > 0.015) hasSignal = true
        }
        for (let i = 0; i < Math.min(12, bins); i++) {
          bass += frequencyData[i] / 255 / 12
        }
      }

      if (!hasSignal) {
        for (let i = 0; i < SPECTRUM_BARS; i++) {
          const wave =
            Math.sin(elapsed * 1.7 + i * 0.33) * 0.5 +
            Math.sin(elapsed * 0.6 - i * 0.12) * 0.5
          spectrum[i] += (Math.abs(wave) * 0.08 - spectrum[i]) * 0.1
        }
        bass = 0.08

        if (!waveformData) waveformData = new Uint8Array(WAVE_POINTS)
        for (let i = 0; i < waveformData.length; i++) {
          waveformData[i] =
            128 +
            Math.sin(i * 0.06 + elapsed * 4) * 28 +
            Math.sin(i * 0.013 - elapsed * 1.7) * 14
        }
      }

      return bass
    }

    const fillBackground = (color = '#03040a') => {
      ctx.fillStyle = color
      ctx.fillRect(0, 0, width, height)
    }

    const drawBars = (bass: number) => {
      fillBackground()
      const base = height * 0.92
      const barWidth = width / SPECTRUM_BARS

      ctx.strokeStyle = 'rgba(0, 255, 160, 0.08)'
      ctx.lineWidth = 1
      for (let i = 1; i < 8; i++) {
        const y = base - (height * 0.75 * i) / 8
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(width, y)
        ctx.stroke()
      }

      const gradient = ctx.createLinearGradient(0, height * 0.15, 0, base)
      gradient.addColorStop(0, '#ff2d55')
      gradient.addColorStop(0.35, '#ffd400')
      gradient.addColorStop(0.7, '#8dff00')
      gradient.addColorStop(1, '#00ffa8')

      ctx.shadowBlur = 12
      ctx.shadowColor = 'rgba(0, 255, 160, 0.55)'
      for (let i = 0; i < SPECTRUM_BARS; i++) {
        const value = Math.min(1, spectrum[i] * 1.5 + bass * 0.08)
        const barHeight = Math.max(2, value * height * 0.76)
        const x = i * barWidth + barWidth * 0.16
        const w = barWidth * 0.68

        ctx.fillStyle = gradient
        ctx.fillRect(x, base - barHeight, w, barHeight)

        ctx.globalAlpha = 0.16
        ctx.fillRect(x, base, w, barHeight * 0.4)
        ctx.globalAlpha = 1

        peaks[i] = Math.max(barHeight, peaks[i] - height * 0.004)
        ctx.fillStyle = '#eafff4'
        ctx.shadowBlur = 6
        ctx.fillRect(x, base - peaks[i] - 3, w, 2)
        ctx.shadowBlur = 12
      }
      ctx.shadowBlur = 0
    }

    const drawScope = () => {
      ctx.fillStyle = 'rgba(0, 8, 5, 0.32)'
      ctx.fillRect(0, 0, width, height)

      ctx.strokeStyle = 'rgba(57, 255, 136, 0.14)'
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

      const wave = waveformData ?? new Uint8Array(0)
      if (!wave.length) return

      const amp = height * 0.33
      const trace = (offset: number, color: string, lineWidth: number) => {
        ctx.beginPath()
        ctx.strokeStyle = color
        ctx.lineWidth = lineWidth
        ctx.shadowColor = color
        ctx.shadowBlur = 16
        for (let x = 0; x < width; x += 2) {
          const index = Math.floor((x / width) * wave.length)
          const value = (wave[index] - 128) / 128
          const y =
            height / 2 +
            Math.sin((x / width) * Math.PI * 2) * offset +
            value * amp
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }

      trace(0, '#39ff88', 2.4)
      trace(height * 0.012, 'rgba(57, 210, 255, 0.45)', 1)
      ctx.shadowBlur = 0
    }

    const drawFire = (bass: number) => {
      fillBackground('#050000')

      const centre = ctx.createRadialGradient(
        width / 2,
        height,
        height * 0.05,
        width / 2,
        height,
        height * 0.9,
      )
      centre.addColorStop(0, 'rgba(255, 120, 20, 0.25)')
      centre.addColorStop(0.5, 'rgba(120, 20, 0, 0.08)')
      centre.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = centre
      ctx.fillRect(0, 0, width, height)

      const columns = 64
      const columnWidth = width / columns
      ctx.globalCompositeOperation = 'lighter'
      ctx.shadowColor = 'rgba(255, 96, 0, 0.4)'
      ctx.shadowBlur = 18

      for (let i = 0; i < columns; i++) {
        const index = Math.floor((i / columns) * SPECTRUM_BARS)
        const energy = Math.min(1, spectrum[index] * 1.6 + bass * 0.25)
        const flicker = 0.72 + Math.sin(elapsed * 7 + i * 0.7) * 0.28
        const flameHeight = height * (0.04 + energy * 0.72 * flicker)
        const x = i * columnWidth + columnWidth / 2
        const sway =
          Math.sin(elapsed * 2.2 + i * 0.35) * width * 0.012 * (0.4 + energy)
        const half = columnWidth * 0.58

        const gradient = ctx.createLinearGradient(
          0,
          height,
          0,
          height - flameHeight,
        )
        gradient.addColorStop(0, 'rgba(255, 248, 214, 0.9)')
        gradient.addColorStop(0.22, 'rgba(255, 206, 56, 0.75)')
        gradient.addColorStop(0.55, 'rgba(255, 86, 0, 0.45)')
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')

        ctx.fillStyle = gradient
        ctx.beginPath()
        ctx.moveTo(x - half, height)
        ctx.quadraticCurveTo(
          x - half * 0.7 + sway,
          height - flameHeight * 0.55,
          x + sway * 1.4,
          height - flameHeight,
        )
        ctx.quadraticCurveTo(
          x + half * 0.7 + sway,
          height - flameHeight * 0.55,
          x + half,
          height,
        )
        ctx.closePath()
        ctx.fill()
      }

      ctx.globalCompositeOperation = 'source-over'

      for (let i = 0; i < 24; i++) {
        const x = (Math.sin(i * 7.3 + elapsed * 0.9) * 0.5 + 0.5) * width
        const y =
          height -
          ((elapsed * (0.04 + (i % 5) * 0.012) + i * 0.37) % 1) * height * 0.6
        const size = 1 + (i % 3)
        ctx.fillStyle = `rgba(255, ${140 + (i % 5) * 20}, 60, 0.45)`
        ctx.fillRect(x, y, size, size)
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

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)'
      ctx.lineWidth = 1
      ctx.beginPath()
      const wave = waveformData
      if (wave?.length) {
        for (let x = 0; x < width; x += 2) {
          const value =
            (wave[Math.floor((x / width) * wave.length)] - 128) / 128
          const y = height / 2 + value * height * 0.2
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
    }

    const draw = (now: number) => {
      const delta = Math.min(now - last, 60)
      last = now
      elapsed += delta / 1000

      const bass = readAudio()

      if (style === 'bars') drawBars(bass)
      else if (style === 'scope') drawScope()
      else if (style === 'fire') drawFire(bass)
      else drawPlasma(bass)

      frame = window.requestAnimationFrame(draw)
    }

    frame = window.requestAnimationFrame(draw)

    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [open, style, isPlaying])

  if (!open) return null

  const meta = STYLE_META[style]
  const styleIndex = VISUALIZER_STYLES.indexOf(style) + 1
  const title = currentSong?.title || 'Aonsoku'
  const artist = currentSong?.artist || ''

  return (
    <div
      className="fixed inset-0 z-[200] bg-black text-white overflow-hidden"
      data-testid="visualizer-mode"
      onMouseMove={revealHud}
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
        onClick={() => {
          cycleStyle()
          revealHud()
        }}
      />

      {/* CRT scanlines + vignette */}
      <div
        className="pointer-events-none absolute inset-0 z-10 opacity-60"
        style={{
          background:
            'repeating-linear-gradient(to bottom, rgba(0,0,0,0.32) 0px, rgba(0,0,0,0.32) 1px, transparent 1px, transparent 3px)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.75) 100%)',
        }}
      />

      <div
        className={`pointer-events-none absolute inset-0 z-20 transition-opacity duration-500 ${
          showHud ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="pointer-events-auto absolute left-0 right-0 top-0 flex items-start justify-between bg-gradient-to-b from-black/80 to-transparent p-6 font-mono">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] tracking-[0.35em] text-emerald-300/70">
              AONSOKU {'//'} VISUALIZER {styleIndex.toString().padStart(2, '0')}
              /{VISUALIZER_STYLES.length.toString().padStart(2, '0')}
            </span>
            <span className="max-w-[60vw] truncate text-2xl font-bold tracking-wide text-white drop-shadow-[0_0_10px_rgba(57,255,136,0.7)] 2xl:text-3xl">
              {title}
            </span>
            {artist && (
              <span className="truncate text-sm text-emerald-100/70">
                {artist}
              </span>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <div className="mr-2 flex flex-col items-end">
              <span className="text-lg font-bold tracking-widest text-emerald-300 drop-shadow-[0_0_8px_rgba(57,255,136,0.8)]">
                {meta.name}
              </span>
              <span className="text-[10px] tracking-[0.3em] text-white/40">
                {meta.tag}
              </span>
            </div>
            <button
              type="button"
              onClick={cycleStyle}
              className="rounded border border-emerald-400/40 bg-black/50 p-2 text-emerald-300 transition hover:bg-emerald-400/20"
              aria-label={t('visualizerMode.next')}
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded border border-white/20 bg-black/50 p-2 text-white/80 transition hover:bg-white/10"
              aria-label={t('visualizerMode.close')}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between bg-gradient-to-t from-black/80 to-transparent p-5 font-mono text-[10px] tracking-[0.2em] text-white/45">
          <span>
            V NEXT VISUAL {'//'} SPACE {isPlaying ? 'PAUSE' : 'PLAY'} {'//'} ESC
            EXIT
          </span>
          <span>CLICK SCREEN TO CHANGE VISUAL</span>
        </div>
      </div>
    </div>
  )
}

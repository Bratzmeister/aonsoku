import { type RefObject, useCallback, useEffect, useRef } from 'react'
import {
  AudioContext,
  type IAnalyserNode,
  type IAudioContext,
  type IGainNode,
  type IMediaElementAudioSourceNode,
} from 'standardized-audio-context'
import { usePlayerMediaType, useReplayGainState } from '@/store/player.store'
import {
  setVisualizerAnalyser,
  type VisualizerAnalyser,
} from '@/utils/audio-visualizer'
import { logger } from '@/utils/logger'
import { ReplayGainParams } from '@/utils/replayGain'

type IAudioSource = IMediaElementAudioSourceNode<IAudioContext>

export function useAudioContext(audioRef: RefObject<HTMLAudioElement | null>) {
  const { isSong } = usePlayerMediaType()
  const { replayGainError, replayGainEnabled } = useReplayGainState()

  const audioContextRef = useRef<IAudioContext | null>(null)
  const sourceNodeRef = useRef<IAudioSource | null>(null)
  const gainNodeRef = useRef<IGainNode<IAudioContext> | null>(null)
  const analyserNodeRef = useRef<IAnalyserNode<IAudioContext> | null>(null)

  const setupAudioContext = useCallback(() => {
    const audio = audioRef.current
    if (!audio || !isSong || replayGainError) return

    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContext()
    }

    const audioContext = audioContextRef.current

    if (!sourceNodeRef.current) {
      sourceNodeRef.current = audioContext.createMediaElementSource(audio)
    }

    if (!gainNodeRef.current) {
      gainNodeRef.current = audioContext.createGain()
      analyserNodeRef.current = audioContext.createAnalyser()
      analyserNodeRef.current.fftSize = 2048
      analyserNodeRef.current.smoothingTimeConstant = 0.82

      // source -> gain -> analyser -> destination: the analyser feeds the
      // visualizer without changing what reaches the speakers.
      sourceNodeRef.current.connect(gainNodeRef.current)
      gainNodeRef.current.connect(analyserNodeRef.current)
      analyserNodeRef.current.connect(audioContext.destination)

      setVisualizerAnalyser(
        analyserNodeRef.current as unknown as VisualizerAnalyser,
      )
    }
  }, [audioRef, isSong, replayGainError])

  const resumeContext = useCallback(async () => {
    if (!isSong) return

    // Create the graph on playback (a user gesture), not on mount: an
    // AudioContext created before a gesture stays suspended and would mute the
    // media element routed through it.
    setupAudioContext()

    const audioContext = audioContextRef.current
    if (!audioContext) return

    logger.info('AudioContext State', { state: audioContext.state })

    if (audioContext.state === 'suspended') {
      await audioContext.resume()
    }
    if (audioContext.state === 'closed') {
      setupAudioContext()
    }
  }, [isSong, setupAudioContext])

  const setupGain = useCallback(
    (gainValue: number, replayGain?: ReplayGainParams) => {
      setupAudioContext()

      if (!audioContextRef.current || !gainNodeRef.current) {
        return
      }

      if (!gainValue || Number.isNaN(gainValue)) {
        logger.error('Invalid gain value', { gainValue })
        return
      }

      const currentTime = audioContextRef.current.currentTime

      logger.info('Replay Gain Status', {
        enabled: replayGainEnabled,
        gainValue,
        ...replayGain,
      })

      gainNodeRef.current.gain.setValueAtTime(gainValue, currentTime)
    },
    [replayGainEnabled, setupAudioContext],
  )

  const resetRefs = useCallback(() => {
    if (sourceNodeRef.current) {
      sourceNodeRef.current.disconnect()
      sourceNodeRef.current = null
    }
    if (analyserNodeRef.current) {
      analyserNodeRef.current.disconnect()
      analyserNodeRef.current = null
    }
    if (gainNodeRef.current) {
      gainNodeRef.current.disconnect()
      gainNodeRef.current = null
    }
    setVisualizerAnalyser(null)
    if (audioContextRef.current) {
      audioContextRef.current.close()
      audioContextRef.current = null
    }
  }, [])

  useEffect(() => {
    if (replayGainError) resetRefs()
  }, [replayGainError, resetRefs])

  // biome-ignore lint/correctness/useExhaustiveDependencies: clear state after unmount
  useEffect(() => {
    return () => resetRefs()
  }, [])

  return {
    audioContextRef,
    sourceNodeRef,
    gainNodeRef,
    analyserNodeRef,
    setupAudioContext,
    resumeContext,
    setupGain,
    resetRefs,
  }
}

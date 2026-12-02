import type { IAnalyserNode, IAudioContext } from 'standardized-audio-context'

export type VisualizerAnalyser = IAnalyserNode<IAudioContext>

let analyser: VisualizerAnalyser | null = null

export function setVisualizerAnalyser(node: VisualizerAnalyser | null) {
  analyser = node
}

export function getVisualizerAnalyser(): VisualizerAnalyser | null {
  return analyser
}

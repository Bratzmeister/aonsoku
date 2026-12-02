import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface IVisualizerStore {
  enabled: boolean
  setEnabled: (enabled: boolean) => void
}

export const useVisualizerStore = create<IVisualizerStore>()(
  persist(
    (set) => ({
      enabled: true,
      setEnabled: (enabled) => set({ enabled }),
    }),
    { name: 'visualizer_store', version: 1 },
  ),
)

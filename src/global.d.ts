interface Window {
  claude?: {
    hot?: {
      data?: unknown
      ready?: (cb: (data: unknown) => void) => void
      snapshot?: (fn: () => unknown) => void
    }
  }
}

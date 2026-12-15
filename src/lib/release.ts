const DEFAULT_GITHUB_REPO = 'Sujal-Kumar-0211/After-Flows'
export const APP_VERSION = 'v1.0'

export function isNativeAndroid(): boolean {
  if (typeof window === 'undefined') return false
  const win = window as Window & {
    Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string }
    AfterFlowsNative?: unknown
  }
  return Boolean(win.AfterFlowsNative || win.Capacitor?.isNativePlatform?.() || win.Capacitor?.getPlatform?.() === 'android')
}

export function getGitHubRepoFromLocation(): string {
  const configured = import.meta.env.VITE_GITHUB_REPO as string | undefined
  if (configured?.trim()) return configured.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/$/, '')
  if (typeof window !== 'undefined' && window.location) {
    const { hostname = '', pathname = '' } = window.location
    if (hostname.endsWith('.github.io')) {
      const owner = hostname.replace(/\.github\.io$/, '')
      const firstSeg = pathname.split('/').filter(Boolean)[0]
      if (owner && firstSeg) return `${owner}/${firstSeg}`
    }
  }
  return DEFAULT_GITHUB_REPO
}

export function getApkDownloadUrl(): string {
  const explicit = import.meta.env.VITE_APK_URL as string | undefined
  if (explicit?.trim()) return explicit.trim()
  const repo = getGitHubRepoFromLocation()
  return `https://github.com/${repo}/releases/latest/download/after-flows.apk`
}

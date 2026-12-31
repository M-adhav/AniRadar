import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { BrandMark } from './Icons.tsx'
import { LanguageSelect, useI18n } from './i18n.tsx'

// Keep in sync with android/app/build.gradle versionCode & versionName
export const APP_VERSION_CODE = 4
export const APP_VERSION_NAME = '2.2.0'

const VERSION_URL = 'https://aniradar-app.vercel.app/version.json'
const UPDATE_CACHE_KEY = 'aniradar-required-update'

type VersionInfo = {
  minVersionCode: number
  latestVersionCode?: number
  latestVersion: string
  apkUrl: string
  uptodownUrl?: string
}

function loadCachedRequirement(): VersionInfo | null {
  try {
    const raw = localStorage.getItem(UPDATE_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as VersionInfo
    if (typeof parsed.minVersionCode === 'number' && parsed.minVersionCode > APP_VERSION_CODE) {
      return parsed
    }
    return null
  } catch {
    return null
  }
}

export default function UpdateGate({ children }: { children: React.ReactNode }) {
  const { t } = useI18n()
  const isNative = Capacitor.isNativePlatform()
  const [required, setRequired] = useState<VersionInfo | null>(() =>
    isNative ? loadCachedRequirement() : null,
  )

  useEffect(() => {
    if (!isNative) return

    let cancelled = false

    async function checkVersion() {
      try {
        const res = await fetch(`${VERSION_URL}?t=${Date.now()}`, { cache: 'no-store' })
        if (!res.ok) return
        const data = (await res.json()) as VersionInfo
        if (cancelled || typeof data.minVersionCode !== 'number') return

        if (data.minVersionCode > APP_VERSION_CODE) {
          localStorage.setItem(UPDATE_CACHE_KEY, JSON.stringify(data))
          setRequired(data)
        } else {
          localStorage.removeItem(UPDATE_CACHE_KEY)
          setRequired(null)
        }
      } catch {
        // Offline: keep cached requirement if one was previously enforced
      }
    }

    checkVersion()

    const onVisible = () => {
      if (document.visibilityState === 'visible') checkVersion()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [isNative])

  if (!required) return <>{children}</>

  return (
    <div className="gate-screen">
      <div className="gate-top">
        <span className="brand">
          <span className="brand-mark"><BrandMark size={22} /></span>
          <span>AniRadar</span>
        </span>
        <LanguageSelect />
      </div>

      <div className="gate-card">
        <span className="gate-eyebrow">{t.latestVersion}: v{required.latestVersion}</span>
        <h1>{t.updateRequiredTitle}</h1>
        <p className="gate-desc">
          {t.updateRequiredBody(`v${APP_VERSION_NAME}`, `v${required.latestVersion}`)}
        </p>

        <div className="gate-versions">
          <div>
            <span>{t.installedVersion}</span>
            <strong>v{APP_VERSION_NAME}</strong>
          </div>
          <div>
            <span>{t.latestVersion}</span>
            <strong>v{required.latestVersion}</strong>
          </div>
        </div>

        <a
          className="gate-primary"
          href={required.apkUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t.downloadUpdate}
        </a>

        {required.uptodownUrl && (
          <a
            className="gate-secondary"
            href={required.uptodownUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t.downloadFromUptodown}
          </a>
        )}
      </div>
    </div>
  )
}

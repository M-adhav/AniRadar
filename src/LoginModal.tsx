import { useState } from 'react'
import { Capacitor } from '@capacitor/core'
import {
    resetPassword,
    signInWithEmail,
    signInWithGoogle,
    signUpWithEmail,
} from './firebase.ts'
import { BrandMark, CloseIcon } from './Icons.tsx'
import { LanguageSelect, useI18n } from './i18n.tsx'

type Props = {
    onClose?: () => void
    required?: boolean
}

export default function LoginModal({ onClose, required = false }: Props) {
    const { t } = useI18n()
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [busy, setBusy] = useState(false)
    const [message, setMessage] = useState('')
    const [isInfo, setIsInfo] = useState(false)

    const onApp = Capacitor.isNativePlatform()

    function explain(error: unknown): string {
        const code =
            typeof error === 'object' && error !== null && 'code' in error
                ? String((error as { code: unknown }).code)
                : ''

        switch (code) {
            case 'auth/invalid-credential':
            case 'auth/wrong-password':
            case 'auth/user-not-found':
                return t.errWrongCreds
            case 'auth/email-already-in-use':
                return t.errEmailInUse
            case 'auth/weak-password':
                return t.errWeakPassword
            case 'auth/invalid-email':
            case 'auth/missing-email':
                return t.errInvalidEmail
            case 'auth/missing-password':
                return t.errMissingPassword
            case 'auth/too-many-requests':
                return t.errTooManyRequests
            case 'auth/network-request-failed':
                return t.noInternet
            case 'auth/unauthorized-domain':
                return t.errUnauthorizedDomain
            case 'auth/popup-closed-by-user':
            case 'auth/cancelled-popup-request':
                return ''
            default:
                return t.errorGeneric
        }
    }

    async function run(action: () => Promise<unknown>, success?: string) {
        setBusy(true)
        setMessage('')
        setIsInfo(false)

        try {
            await action()

            if (success) {
                setMessage(success)
                setIsInfo(true)
            } else if (onClose) {
                onClose()
            }
        } catch (error) {
            setMessage(explain(error))
        } finally {
            setBusy(false)
        }
    }

    const formContent = (
        <>
            <form
                onSubmit={(event) => {
                    event.preventDefault()
                    run(() => signInWithEmail(email.trim(), password))
                }}
            >
                <input
                    type="email"
                    autoComplete="email"
                    placeholder={t.email}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                />
                <input
                    type="password"
                    autoComplete="current-password"
                    placeholder={t.password}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                />

                <button className="modal-primary" type="submit" disabled={busy}>
                    {t.signIn}
                </button>
                <button
                    className="modal-secondary"
                    type="button"
                    disabled={busy}
                    onClick={() => run(() => signUpWithEmail(email.trim(), password))}
                >
                    {t.createAccount}
                </button>
            </form>

            <button
                className="modal-link"
                disabled={busy}
                onClick={() => run(() => resetPassword(email.trim()), t.resetSent)}
            >
                {t.forgotPassword}
            </button>

            {!onApp && (
                <>
                    <div className="modal-divider">
                        <span>{t.or}</span>
                    </div>

                    <button
                        className="modal-google"
                        disabled={busy}
                        onClick={() => run(() => signInWithGoogle())}
                    >
                        {t.continueWithGoogle}
                    </button>
                </>
            )}

            {message && (
                <p className={isInfo ? 'modal-info' : 'modal-error'}>{message}</p>
            )}
        </>
    )

    if (required) {
        return (
            <div className="gate-screen">
                <div className="gate-top">
                    <span className="brand">
                        <span className="brand-mark"><BrandMark size={22} /></span>
                        <span>AniRadar</span>
                    </span>
                    <LanguageSelect />
                </div>

                <div className="gate-card modal">
                    <h1>{t.authGateTitle}</h1>
                    <p className="modal-intro">{t.authGateSubtitle}</p>
                    {formContent}
                </div>
            </div>
        )
    }

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div
                className="modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="login-modal-title"
                onClick={(event) => event.stopPropagation()}
            >
                <button className="modal-close" onClick={onClose} title={t.close} aria-label={t.close}>
                    <CloseIcon size={16} />
                </button>

                <h3 id="login-modal-title">{t.signIn}</h3>
                <p className="modal-intro">{t.authGateSubtitle}</p>
                {formContent}
            </div>
        </div>
    )
}

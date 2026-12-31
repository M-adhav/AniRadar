import { useState } from 'react'
import { Capacitor } from '@capacitor/core'
import {
    resetPassword,
    signInWithEmail,
    signInWithGoogle,
    signUpWithEmail,
} from './firebase.ts'
import { CloseIcon } from './Icons.tsx'

type Props = {
    onClose: () => void
}

// Turns Firebase error codes into plain messages
function explain(error: unknown): string {
    const code =
        typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code: unknown }).code)
            : ''

    switch (code) {
        case 'auth/invalid-credential':
        case 'auth/wrong-password':
        case 'auth/user-not-found':
            return 'Wrong email or password.'
        case 'auth/email-already-in-use':
            return 'That email already has an account. Tap Sign in instead.'
        case 'auth/weak-password':
            return 'Choose a password with at least 6 characters.'
        case 'auth/invalid-email':
        case 'auth/missing-email':
            return 'That email address does not look right.'
        case 'auth/missing-password':
            return 'Enter your password.'
        case 'auth/too-many-requests':
            return 'Too many tries. Wait a minute and try again.'
        case 'auth/network-request-failed':
            return 'No internet connection.'
        case 'auth/unauthorized-domain':
            return 'This website address is not allowed yet. Add it in Firebase: Authentication, Settings, Authorized domains.'
        case 'auth/popup-closed-by-user':
        case 'auth/cancelled-popup-request':
            return ''
        default:
            return 'Something went wrong. Please try again.'
    }
}

export default function LoginModal({ onClose }: Props) {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [busy, setBusy] = useState(false)
    const [message, setMessage] = useState('')
    const [isInfo, setIsInfo] = useState(false)

    const onApp = Capacitor.isNativePlatform()

    async function run(action: () => Promise<unknown>, success?: string) {
        setBusy(true)
        setMessage('')
        setIsInfo(false)

        try {
            await action()

            if (success) {
                setMessage(success)
                setIsInfo(true)
            } else {
                onClose()
            }
        } catch (error) {
            setMessage(explain(error))
        } finally {
            setBusy(false)
        }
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
                <button className="modal-close" onClick={onClose} title="Close" aria-label="Close">
                    <CloseIcon size={16} />
                </button>

                <h3 id="login-modal-title">Sign in</h3>
                <p className="modal-intro">
                    Sync your watchlist across devices and receive release alerts.
                </p>

                <form
                    onSubmit={(event) => {
                        event.preventDefault()
                        run(() => signInWithEmail(email.trim(), password))
                    }}
                >
                    <input
                        type="email"
                        autoComplete="email"
                        placeholder="Email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                    />
                    <input
                        type="password"
                        autoComplete="current-password"
                        placeholder="Password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                    />

                    <button className="modal-primary" type="submit" disabled={busy}>
                        Sign in
                    </button>
                    <button
                        className="modal-secondary"
                        type="button"
                        disabled={busy}
                        onClick={() => run(() => signUpWithEmail(email.trim(), password))}
                    >
                        Create account
                    </button>
                </form>

                <button
                    className="modal-link"
                    disabled={busy}
                    onClick={() =>
                        run(
                            () => resetPassword(email.trim()),
                            'Password reset email sent. Check your inbox.',
                        )
                    }
                >
                    Forgot password?
                </button>

                {!onApp && (
                    <>
                        <div className="modal-divider">
                            <span>or</span>
                        </div>

                        <button
                            className="modal-google"
                            disabled={busy}
                            onClick={() => run(() => signInWithGoogle())}
                        >
                            Continue with Google
                        </button>
                    </>
                )}

                {message && (
                    <p className={isInfo ? 'modal-info' : 'modal-error'}>{message}</p>
                )}
            </div>
        </div>
    )
}

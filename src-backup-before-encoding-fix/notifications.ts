import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { PushNotifications } from '@capacitor/push-notifications'

export type PlannedNotice = {
    id: number
    title: string
    body: string
    at: Date
}

// Reminders work inside the Android app, not in a normal browser tab
export const canNotify = Capacitor.isNativePlatform()

// Asks the phone for permission (shows the "Allow notifications?" box)
export async function enableNotifications(): Promise<boolean> {
    if (!canNotify) return false

    const current = await LocalNotifications.checkPermissions()
    if (current.display === 'granted') return true

    const asked = await LocalNotifications.requestPermissions()
    return asked.display === 'granted'
}

// Makes the phone's scheduled reminders match the plan exactly
export async function syncNotifications(plan: PlannedNotice[]) {
    if (!canNotify) return

    const pending = await LocalNotifications.getPending()
    const wanted = new Set(plan.map((notice) => notice.id))

    const stale = pending.notifications
        .filter((notice) => !wanted.has(notice.id))
        .map((notice) => ({ id: notice.id }))

    if (stale.length > 0) {
        await LocalNotifications.cancel({ notifications: stale })
    }

    if (plan.length > 0) {
        await LocalNotifications.schedule({
            notifications: plan.map((notice) => ({
                id: notice.id,
                title: notice.title,
                body: notice.body,
                schedule: { at: notice.at, allowWhileIdle: true },
            })),
        })
    }
}

export async function clearNotifications() {
    if (!canNotify) return

    const pending = await LocalNotifications.getPending()

    if (pending.notifications.length > 0) {
        await LocalNotifications.cancel({
            notifications: pending.notifications.map((notice) => ({ id: notice.id })),
        })
    }
}

// A test reminder that arrives in about 8 seconds
export async function sendTest() {
    if (!canNotify) return

    await LocalNotifications.schedule({
        notifications: [
            {
                id: 2147483000,
                title: 'AniRadar',
                body: 'Notifications are working.',
                schedule: { at: new Date(Date.now() + 8000), allowWhileIdle: true },
            },
        ],
    })
}

// ---------- Push (alerts sent by the server while the app is closed) ----------

type PushHandlers = {
    onToken: (token: string) => void
    onMessage: (title: string, body: string) => void
}

// Asks for permission and gets this phone's push address (token)
export async function registerPush({ onToken, onMessage }: PushHandlers) {
    if (!canNotify) return false

    let permission = await PushNotifications.checkPermissions()

    if (
        permission.receive === 'prompt' ||
        permission.receive === 'prompt-with-rationale'
    ) {
        permission = await PushNotifications.requestPermissions()
    }

    if (permission.receive !== 'granted') return false

    // Avoid listening twice if this runs again
    await PushNotifications.removeAllListeners()

    await PushNotifications.addListener('registration', (token) => {
        onToken(token.value)
    })

    // A push that arrives while the app is open
    await PushNotifications.addListener('pushNotificationReceived', (message) => {
        onMessage(message.title ?? 'AniRadar', message.body ?? '')
    })

    await PushNotifications.register()
    return true
}
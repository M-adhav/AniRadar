import { Capacitor } from '@capacitor/core'
import { initializeApp } from 'firebase/app'
import {
    GoogleAuthProvider,
    createUserWithEmailAndPassword,
    getAuth,
    indexedDBLocalPersistence,
    initializeAuth,
    sendPasswordResetEmail,
    signInWithEmailAndPassword,
    signInWithPopup,
    signOut,
} from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
    apiKey: 'AIzaSyA7EjgTYyeXw2EdSH-d1CA3hQwJJHIPcFE',
    authDomain: 'aniradar-52f9d.firebaseapp.com',
    projectId: 'aniradar-52f9d',
    storageBucket: 'aniradar-52f9d.firebasestorage.app',
    messagingSenderId: '210657545724',
    appId: '1:210657545724:web:d5db61169b617fd0dd3679',
}

const app = initializeApp(firebaseConfig)

// Inside the Android app Firebase needs this simpler setup
export const auth = Capacitor.isNativePlatform()
    ? initializeAuth(app, { persistence: indexedDBLocalPersistence })
    : getAuth(app)

export const db = getFirestore(app)

export function signUpWithEmail(email: string, password: string) {
    return createUserWithEmailAndPassword(auth, email, password)
}

export function signInWithEmail(email: string, password: string) {
    return signInWithEmailAndPassword(auth, email, password)
}

export function resetPassword(email: string) {
    return sendPasswordResetEmail(auth, email)
}

export function signInWithGoogle() {
    return signInWithPopup(auth, new GoogleAuthProvider())
}

export function logOut() {
    return signOut(auth)
}
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type Lang = 'en' | 'ja' | 'hi' | 'es' | 'pt' | 'fr'

export const LANG_OPTIONS: { id: Lang; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'ja', label: '日本語' },
  { id: 'hi', label: 'हिन्दी' },
  { id: 'es', label: 'Español' },
  { id: 'pt', label: 'Português' },
  { id: 'fr', label: 'Français' },
]

export type Messages = {
  // Nav
  navHome: string
  navWatchlist: string
  navLibrary: string
  navDiscover: string
  profile: string

  // Common
  back: string
  close: string
  remove: string
  removeAll: string
  dismiss: string
  browseAnime: string
  tryAgain: string
  inList: string
  add: string
  adding: string
  addingSeasons: string
  searching: string
  loading: string
  noInternet: string
  errorGeneric: string
  library: string

  // Watch status
  watching: string
  planned: string
  completed: string
  any: string

  // Release tabs
  all: string
  upcoming: string
  airing: string
  finished: string

  // Home
  radarTitle: string
  radarEmptySub: string
  radarCountSub: (series: number, titles: number) => string
  searchAnimeAdd: string
  nothingTracked: string
  nothingTrackedSub: string
  statWatching: string
  statUpcoming: string
  statNew: string
  upNext: string
  currentlyWatching: string
  currentlyWatchingNote: string
  currentlyWatchingEmpty: string
  releasingSoon: string
  releasingSoonNote: string
  releasingSoonEmpty: string
  newFromRadar: string
  newFromRadarNote: string
  newFromRadarEmpty: string

  // Watchlist / Library / Discover headers
  watchlistTitle: string
  watchlistSub: string
  libraryTitle: string
  librarySub: string
  discoverTitle: string
  discoverSub: string
  titlesCount: (n: number) => string
  seriesCount: (n: number) => string
  filterWatchlist: string
  filterLibrary: string
  watchlistEmpty: string
  watchlistEmptySub: string
  noMatching: string
  noMatchingSub: string
  libraryEmpty: string
  libraryEmptySub: string
  noSeriesFound: string
  noSeriesFoundSub: string
  searchError: string
  searchNoResults: string
  discoverErrorTitle: string
  discoverErrorSub: string
  trendingNow: string
  trendingNote: string
  airingThisSeason: string
  mostAnticipated: string
  mostAnticipatedNote: string
  removeSeriesConfirm: (title: string) => string

  // Season detail
  episodeDetails: string
  releasedLabel: string
  nextReleaseLabel: string
  synopsis: string
  notReleasedYet: string
  noUpcomingEp: string
  dateNotAnnounced: string
  unknown: string

  // Profile
  account: string
  guest: string
  notSignedIn: string
  signedIn: string
  syncedMsg: string
  connectingMsg: string
  signInSyncMsg: string
  statSeries: string
  statTitles: string
  language: string
  languageDesc: string
  notifications: string
  notificationsDescSignedIn: string
  notificationsDescGuest: string
  turnOn: string
  turnOff: string
  notificationsAndroidOnly: string
  signOut: string
  signIn: string
  signOutConfirm: string

  // Auth gate / Login
  authGateTitle: string
  authGateSubtitle: string
  email: string
  password: string
  createAccount: string
  forgotPassword: string
  or: string
  continueWithGoogle: string
  resetSent: string
  errWrongCreds: string
  errEmailInUse: string
  errWeakPassword: string
  errInvalidEmail: string
  errMissingPassword: string
  errTooManyRequests: string
  errUnauthorizedDomain: string
  checkingSession: string

  // Compulsory update gate
  updateRequiredTitle: string
  updateRequiredBody: (current: string, latest: string) => string
  downloadUpdate: string
  downloadFromUptodown: string
  installedVersion: string
  latestVersion: string

  // Footer
  dataVia: string

  // Daily schedule
  catalog: string
  schedule: string
  todaysSchedule: string
  allAiring: string
  inMyList: string
  noAiringToday: string
  scheduleError: string
  epShort: (ep: number) => string
}

const en: Messages = {
  navHome: 'Home',
  navWatchlist: 'Watchlist',
  navLibrary: 'Library',
  navDiscover: 'Discover',
  profile: 'Profile',

  back: 'Back',
  close: 'Close',
  remove: 'Remove anime',
  removeAll: 'Remove all',
  dismiss: 'Dismiss',
  browseAnime: 'Browse anime',
  tryAgain: 'Try again',
  inList: 'In list',
  add: '+ Add',
  adding: 'Adding...',
  addingSeasons: 'Adding all seasons...',
  searching: 'Searching...',
  loading: 'Loading catalog...',
  noInternet: 'No internet connection.',
  errorGeneric: 'Something went wrong. Please try again.',
  library: 'Library',

  watching: 'Watching',
  planned: 'Plan to watch',
  completed: 'Completed',
  any: 'Any',

  all: 'All',
  upcoming: 'Upcoming',
  airing: 'Airing',
  finished: 'Finished',

  radarTitle: 'Radar',
  radarEmptySub: 'Track airing episodes and upcoming seasons',
  radarCountSub: (s, t) => `${s} series tracked across ${t} titles`,
  searchAnimeAdd: 'Search anime to add...',
  nothingTracked: 'Nothing tracked yet',
  nothingTrackedSub: 'Add a series from Discover to track airing episodes, countdowns, and new seasons.',
  statWatching: 'Watching',
  statUpcoming: 'Upcoming',
  statNew: 'New releases',
  upNext: 'UP NEXT',
  currentlyWatching: 'Currently watching',
  currentlyWatchingNote: 'Episode progress and next air dates',
  currentlyWatchingEmpty: 'Nothing is marked as Watching yet. Update a title from your Watchlist or Library.',
  releasingSoon: 'Releasing soon',
  releasingSoonNote: 'Upcoming premieres, earliest first',
  releasingSoonEmpty: 'No upcoming releases in your list.',
  newFromRadar: 'New from the radar',
  newFromRadarNote: 'Sequels and movies recently found for your series',
  newFromRadarEmpty: 'Nothing new right now. Checked automatically when you open the app.',

  watchlistTitle: 'Watchlist',
  watchlistSub: 'Filter and manage every tracked title',
  libraryTitle: 'Library',
  librarySub: 'Grouped by franchise in release order',
  discoverTitle: 'Discover',
  discoverSub: 'Search AniList to add an entire series at once',
  titlesCount: (n) => `${n} ${n === 1 ? 'title' : 'titles'}`,
  seriesCount: (n) => `${n} series`,
  filterWatchlist: 'Filter watchlist by title...',
  filterLibrary: 'Filter library by series...',
  watchlistEmpty: 'Your watchlist is empty',
  watchlistEmptySub: 'Search in Discover to add anime and start tracking releases.',
  noMatching: 'No matching titles',
  noMatchingSub: 'Try another status filter or search query.',
  libraryEmpty: 'Your library is empty',
  libraryEmptySub: 'Add an anime from Discover and all its seasons are grouped here.',
  noSeriesFound: 'No series found',
  noSeriesFoundSub: 'Try searching with another title.',
  searchError: 'Could not reach AniList. Check your internet and try again.',
  searchNoResults: 'No anime found. Check the spelling.',
  discoverErrorTitle: 'Could not load Discover',
  discoverErrorSub: 'Check your internet connection and try again.',
  trendingNow: 'Trending now',
  trendingNote: 'Popular on AniList right now',
  airingThisSeason: 'Airing this season',
  mostAnticipated: 'Most anticipated',
  mostAnticipatedNote: 'Upcoming titles with the most follows',
  removeSeriesConfirm: (title) => `Remove "${title}" and all its seasons?`,

  episodeDetails: 'Episode details',
  releasedLabel: 'Released',
  nextReleaseLabel: 'Next release',
  synopsis: 'Synopsis',
  notReleasedYet: 'Not released yet',
  noUpcomingEp: 'No upcoming episode',
  dateNotAnnounced: 'Release date not announced yet',
  unknown: 'Unknown',

  account: 'Account',
  guest: 'Guest',
  notSignedIn: 'Not signed in',
  signedIn: 'Signed in',
  syncedMsg: 'Synced to your account.',
  connectingMsg: 'Connecting to your account...',
  signInSyncMsg: 'Sign in to sync your list across devices.',
  statSeries: 'Series',
  statTitles: 'Titles',
  language: 'Language',
  languageDesc: 'Choose the display language for AniRadar.',
  notifications: 'Notifications',
  notificationsDescSignedIn: 'Alerts for airing episodes, premieres, new seasons, and release date changes.',
  notificationsDescGuest: 'Reminders for airing episodes and premieres. Sign in for sequel and date-change alerts.',
  turnOn: 'Turn on',
  turnOff: 'Turn off',
  notificationsAndroidOnly: 'Available in the Android app.',
  signOut: 'Sign out',
  signIn: 'Sign in',
  signOutConfirm: 'Sign out? Your list stays saved in your account and is cleared from this device.',

  authGateTitle: 'Sign in to AniRadar',
  authGateSubtitle: 'Sign in or create a free account to access your watchlist, countdowns, and sequel alerts.',
  email: 'Email',
  password: 'Password',
  createAccount: 'Create account',
  forgotPassword: 'Forgot password?',
  or: 'or',
  continueWithGoogle: 'Continue with Google',
  resetSent: 'Password reset email sent. Check your inbox.',
  errWrongCreds: 'Wrong email or password.',
  errEmailInUse: 'That email already has an account. Tap Sign in instead.',
  errWeakPassword: 'Choose a password with at least 6 characters.',
  errInvalidEmail: 'That email address does not look right.',
  errMissingPassword: 'Enter your password.',
  errTooManyRequests: 'Too many tries. Wait a minute and try again.',
  errUnauthorizedDomain: 'This website address is not allowed yet in Firebase Authorized domains.',
  checkingSession: 'Checking session...',

  updateRequiredTitle: 'Update required',
  updateRequiredBody: (cur, lat) =>
    `A newer version of AniRadar (${lat}) is required to continue. You are currently on ${cur}.`,
  downloadUpdate: 'Download update',
  downloadFromUptodown: 'Open on Uptodown',
  installedVersion: 'Installed',
  latestVersion: 'Required',

  dataVia: 'Data via AniList',

  catalog: 'Catalog',
  schedule: 'Schedule',
  todaysSchedule: "Today's schedule",
  allAiring: 'All airing',
  inMyList: 'In my list',
  noAiringToday: 'No scheduled episodes for this day',
  scheduleError: 'Could not load release schedule',
  epShort: (ep) => `EP ${ep}`,
}

const ja: Messages = {
  ...en,
  navHome: 'ホーム',
  navWatchlist: 'リスト',
  navLibrary: 'ライブラリ',
  navDiscover: '見つける',
  profile: 'プロフィール',

  back: '戻る',
  close: '閉じる',
  remove: '削除',
  removeAll: 'すべて削除',
  dismiss: '閉じる',
  browseAnime: 'アニメを探す',
  tryAgain: '再試行',
  inList: '追加済み',
  add: '+ 追加',
  adding: '追加中...',
  addingSeasons: '関連シリーズを追加中...',
  searching: '検索中...',
  loading: '読み込み中...',
  noInternet: 'インターネットに接続されていません。',
  errorGeneric: 'エラーが発生しました。もう一度お試しください。',
  library: 'ライブラリ',

  watching: '視聴中',
  planned: '視聴予定',
  completed: '視聴済み',
  any: 'すべて',

  all: 'すべて',
  upcoming: '公開予定',
  airing: '放送中',
  finished: '完結',

  radarTitle: 'レーダー',
  radarEmptySub: '放送中・公開予定のアニメを追跡',
  radarCountSub: (s, t) => `${s}シリーズ・全${t}作品を追跡中`,
  searchAnimeAdd: '追加するアニメを検索...',
  nothingTracked: 'まだ作品がありません',
  nothingTrackedSub: '「見つける」から作品を追加して放送予定や続編をチェックしましょう。',
  statWatching: '視聴中',
  statUpcoming: '公開予定',
  statNew: '新着',
  upNext: '次の配信',
  currentlyWatching: '視聴中',
  currentlyWatchingNote: '話数の進捗と次回放送予定',
  currentlyWatchingEmpty: '視聴中の作品はありません。',
  releasingSoon: 'まもなく公開',
  releasingSoonNote: '放送・公開が近い順',
  releasingSoonEmpty: '公開予定の作品はありません。',
  newFromRadar: 'レーダー新着',
  newFromRadarNote: '新しく見つかった続編・映画',
  newFromRadarEmpty: '新着はありません。起動時に自動でチェックします。',

  watchlistTitle: 'ウォッチリスト',
  watchlistSub: '登録した全作品を絞り込み・管理',
  libraryTitle: 'ライブラリ',
  librarySub: 'シリーズごとに公開順で表示',
  discoverTitle: '見つける',
  discoverSub: 'AniListで検索してシリーズを一括追加',
  titlesCount: (n) => `${n}作品`,
  seriesCount: (n) => `${n}シリーズ`,
  filterWatchlist: 'タイトルで絞り込む...',
  filterLibrary: 'シリーズで絞り込む...',
  watchlistEmpty: 'ウォッチリストは空です',
  watchlistEmptySub: '「見つける」からアニメを追加してください。',
  noMatching: '一致する作品がありません',
  noMatchingSub: '別のフィルターや検索語を試してください。',
  libraryEmpty: 'ライブラリは空です',
  libraryEmptySub: 'アニメを追加するとシリーズごとにまとまります。',
  noSeriesFound: 'シリーズが見つかりません',
  noSeriesFoundSub: '別のタイトルで検索してください。',
  searchError: 'AniListに接続できませんでした。',
  searchNoResults: '見つかりませんでした。',
  discoverErrorTitle: '読み込めませんでした',
  discoverErrorSub: '通信環境を確認して再試行してください。',
  trendingNow: 'トレンド',
  trendingNote: 'AniListで人気の作品',
  airingThisSeason: '今期放送中',
  mostAnticipated: '注目予定作',
  mostAnticipatedNote: '公開前の注目作品',
  removeSeriesConfirm: (title) => `「${title}」と全シーズンを削除しますか？`,

  episodeDetails: 'エピソード詳細',
  releasedLabel: '配信済み',
  nextReleaseLabel: '次回',
  synopsis: 'あらすじ',
  notReleasedYet: '未放送',
  noUpcomingEp: '予定なし',
  dateNotAnnounced: '放送日は未発表です',
  unknown: '不明',

  account: 'アカウント',
  guest: 'ゲスト',
  notSignedIn: '未ログイン',
  signedIn: 'ログイン済み',
  syncedMsg: 'アカウントと同期済みです。',
  connectingMsg: 'アカウントに接続中...',
  statSeries: 'シリーズ',
  statTitles: '作品数',
  language: '言語',
  languageDesc: 'AniRadarの表示言語を選択します。',
  notifications: '通知',
  turnOn: 'オンにする',
  turnOff: 'オフにする',
  notificationsAndroidOnly: 'Androidアプリで利用できます。',
  signOut: 'ログアウト',
  signIn: 'ログイン',
  signOutConfirm: 'ログアウトしますか？リストはアカウントに保存されます。',

  authGateTitle: 'AniRadarにログイン',
  authGateSubtitle: 'ウォッチリストや続編通知を利用するにはログインまたはアカウント作成してください。',
  email: 'メールアドレス',
  password: 'パスワード',
  createAccount: 'アカウント作成',
  forgotPassword: 'パスワードをお忘れですか？',
  or: 'または',
  continueWithGoogle: 'Googleで続ける',
  resetSent: 'パスワード再設定メールを送信しました。',
  checkingSession: 'セッション確認中...',

  updateRequiredTitle: 'アップデートが必要です',
  updateRequiredBody: (cur, lat) => `続けるにはAniRadar ${lat}への更新が必要です（現在: ${cur}）。`,
  downloadUpdate: 'アップデートをダウンロード',
  downloadFromUptodown: 'Uptodownで開く',
  installedVersion: '現在',
  latestVersion: '必須',
  dataVia: 'データ提供: AniList',

  catalog: 'カタログ',
  schedule: '週間予定',
  todaysSchedule: '今日の放送予定',
  allAiring: 'すべて放送中',
  inMyList: 'マイリストのみ',
  noAiringToday: 'この日の放送予定はありません',
  scheduleError: '予定を読み込めませんでした',
  epShort: (ep) => `第${ep}話`,
}

const hi: Messages = {
  ...en,
  navHome: 'होम',
  navWatchlist: 'वॉचलिस्ट',
  navLibrary: 'लाइब्रेरी',
  navDiscover: 'खोजें',
  profile: 'प्रोफ़ाइल',

  back: 'वापस',
  close: 'बंद करें',
  remove: 'हटाएँ',
  removeAll: 'सभी हटाएँ',
  dismiss: 'बंद करें',
  browseAnime: 'एनिमे देखें',
  tryAgain: 'फिर से कोशिश करें',
  inList: 'लिस्ट में है',
  add: '+ जोड़ें',
  adding: 'जोड़ रहे हैं...',
  addingSeasons: 'सभी सीज़न जोड़ रहे हैं...',
  searching: 'खोज रहे हैं...',
  loading: 'लोड हो रहा है...',
  noInternet: 'इंटरनेट कनेक्शन नहीं है।',
  errorGeneric: 'कुछ गलत हो गया। कृपया फिर से कोशिश करें।',
  library: 'लाइब्रेरी',

  watching: 'देख रहे हैं',
  planned: 'देखना है',
  completed: 'पूरा हुआ',
  any: 'सभी',

  all: 'सभी',
  upcoming: 'आने वाले',
  airing: 'चल रहे',
  finished: 'समाप्त',

  radarTitle: 'रडार',
  radarEmptySub: 'नए एपिसोड और आने वाले सीज़न ट्रैक करें',
  radarCountSub: (s, t) => `${s} सीरीज़ · ${t} टाइटल ट्रैक हो रहे हैं`,
  searchAnimeAdd: 'जोड़ने के लिए एनिमे खोजें...',
  nothingTracked: 'अभी कुछ ट्रैक नहीं है',
  nothingTrackedSub: 'एपिसोड और नए सीज़न ट्रैक करने के लिए खोजें से कोई एनिमे जोड़ें।',
  statWatching: 'देख रहे हैं',
  statUpcoming: 'आने वाले',
  statNew: 'नए रिलीज़',
  upNext: 'अगला',
  currentlyWatching: 'अभी देख रहे हैं',
  currentlyWatchingNote: 'एपिसोड प्रगति और अगला एयर टाइम',
  currentlyWatchingEmpty: 'अभी कोई एनिमे "देख रहे हैं" में नहीं है।',
  releasingSoon: 'जल्द आ रहे हैं',
  releasingSoonNote: 'सबसे पहले आने वाले रिलीज़',
  releasingSoonEmpty: 'आपकी लिस्ट में कोई आने वाला रिलीज़ नहीं है।',
  newFromRadar: 'रडार से नया',
  newFromRadarNote: 'आपकी सीरीज़ के लिए मिले नए सीज़न और मूवी',
  newFromRadarEmpty: 'अभी कुछ नया नहीं है।',

  watchlistTitle: 'वॉचलिस्ट',
  watchlistSub: 'सभी ट्रैक किए गए टाइटल फ़िल्टर करें',
  libraryTitle: 'लाइब्रेरी',
  librarySub: 'रिलीज़ के क्रम में फ़्रैंचाइज़ी के अनुसार',
  discoverTitle: 'खोजें',
  discoverSub: 'पूरी सीरीज़ एक साथ जोड़ने के लिए AniList खोजें',
  titlesCount: (n) => `${n} टाइटल`,
  seriesCount: (n) => `${n} सीरीज़`,
  filterWatchlist: 'नाम से वॉचलिस्ट खोजें...',
  filterLibrary: 'सीरीज़ नाम से खोजें...',
  watchlistEmpty: 'आपकी वॉचलिस्ट खाली है',
  watchlistEmptySub: 'एनिमे जोड़ने के लिए खोजें पर जाएँ।',
  noMatching: 'कोई टाइटल नहीं मिला',
  noMatchingSub: 'दूसरा फ़िल्टर या नाम आज़माएँ।',
  libraryEmpty: 'आपकी लाइब्रेरी खाली है',
  libraryEmptySub: 'खोजें से एनिमे जोड़ने पर सभी सीज़न यहाँ दिखेंगे।',
  noSeriesFound: 'कोई सीरीज़ नहीं मिली',
  noSeriesFoundSub: 'दूसरा नाम लिखकर खोजें।',
  searchError: 'AniList से कनेक्ट नहीं हो सका।',
  searchNoResults: 'कोई एनिमे नहीं मिला।',
  discoverErrorTitle: 'लोड नहीं हो सका',
  discoverErrorSub: 'इंटरनेट जांचें और फिर कोशिश करें।',
  trendingNow: 'ट्रेंडिंग',
  trendingNote: 'AniList पर अभी लोकप्रिय',
  airingThisSeason: 'इस सीज़न में चल रहे',
  mostAnticipated: 'सबसे प्रतीक्षित',
  mostAnticipatedNote: 'सबसे ज़्यादा फॉलो किए गए आने वाले टाइटल',

  episodeDetails: 'एपिसोड विवरण',
  releasedLabel: 'रिलीज़ हुए',
  nextReleaseLabel: 'अगला रिलीज़',
  synopsis: 'कहानी',
  notReleasedYet: 'अभी रिलीज़ नहीं हुआ',
  noUpcomingEp: 'कोई आगामी एपिसोड नहीं',
  dateNotAnnounced: 'तारीख़ अभी घोषित नहीं है',
  unknown: 'अज्ञात',

  account: 'अकाउंट',
  guest: 'गेस्ट',
  notSignedIn: 'साइन इन नहीं है',
  signedIn: 'साइन इन है',
  syncedMsg: 'आपके अकाउंट से सिंक है।',
  connectingMsg: 'अकाउंट से जुड़ रहे हैं...',
  statSeries: 'सीरीज़',
  statTitles: 'टाइटल',
  language: 'भाषा',
  languageDesc: 'AniRadar की भाषा चुनें।',
  notifications: 'नोटिफ़िकेशन',
  turnOn: 'चालू करें',
  turnOff: 'बंद करें',
  notificationsAndroidOnly: 'Android ऐप में उपलब्ध है।',
  signOut: 'साइन आउट',
  signIn: 'साइन इन',
  signOutConfirm: 'साइन आउट करें? आपकी लिस्ट अकाउंट में सुरक्षित रहेगी।',

  authGateTitle: 'AniRadar में साइन इन करें',
  authGateSubtitle: 'अपनी वॉचलिस्ट, काउंटडाउन और अलर्ट देखने के लिए साइन इन या नया अकाउंट बनाएँ।',
  email: 'ईमेल',
  password: 'पासवर्ड',
  createAccount: 'नया अकाउंट बनाएँ',
  forgotPassword: 'पासवर्ड भूल गए?',
  or: 'या',
  continueWithGoogle: 'Google से जारी रखें',
  resetSent: 'पासवर्ड रीसेट ईमेल भेज दिया गया है।',
  checkingSession: 'सेशन जांच रहे हैं...',

  updateRequiredTitle: 'अपडेट ज़रूरी है',
  updateRequiredBody: (cur, lat) => `जारी रखने के लिए AniRadar ${lat} में अपडेट करें (अभी: ${cur})।`,
  downloadUpdate: 'अपडेट डाउनलोड करें',
  downloadFromUptodown: 'Uptodown पर खोलें',
  installedVersion: 'मौजूदा',
  latestVersion: 'ज़रूरी',
  dataVia: 'डेटा: AniList',

  catalog: 'कैटलॉग',
  schedule: 'शेड्यूल',
  todaysSchedule: 'आज का शेड्यूल',
  allAiring: 'सभी एयरिंग',
  inMyList: 'मेरी लिस्ट में',
  noAiringToday: 'इस दिन कोई एपिसोड शेड्यूल नहीं है',
  scheduleError: 'शेड्यूल लोड नहीं हो सका',
  epShort: (ep) => `EP ${ep}`,
}

const es: Messages = {
  ...en,
  navHome: 'Inicio',
  navWatchlist: 'Lista',
  navLibrary: 'Biblioteca',
  navDiscover: 'Explorar',
  profile: 'Perfil',
  back: 'Volver',
  close: 'Cerrar',
  remove: 'Eliminar anime',
  removeAll: 'Eliminar todo',
  dismiss: 'Ocultar',
  browseAnime: 'Explorar anime',
  tryAgain: 'Reintentar',
  inList: 'Guardado',
  add: '+ Añadir',
  adding: 'Añadiendo...',
  addingSeasons: 'Añadiendo temporadas...',
  searching: 'Buscando...',
  loading: 'Cargando catálogo...',
  noInternet: 'Sin conexión a internet.',
  errorGeneric: 'Algo salió mal. Inténtalo de nuevo.',
  library: 'Biblioteca',
  watching: 'Viendo',
  planned: 'Pendiente',
  completed: 'Completado',
  any: 'Todos',
  all: 'Todo',
  upcoming: 'Próximos',
  airing: 'En emisión',
  finished: 'Finalizados',
  radarTitle: 'Radar',
  radarEmptySub: 'Sigue episodios en emisión y próximas temporadas',
  radarCountSub: (s, t) => `${s} series en ${t} títulos`,
  searchAnimeAdd: 'Buscar anime para añadir...',
  nothingTracked: 'Nada guardado aún',
  nothingTrackedSub: 'Añade una serie en Explorar para seguir episodios y estrenos.',
  statWatching: 'Viendo',
  statUpcoming: 'Próximos',
  statNew: 'Nuevos',
  upNext: 'SIGUIENTE',
  currentlyWatching: 'Viendo ahora',
  currentlyWatchingNote: 'Progreso y próximos episodios',
  currentlyWatchingEmpty: 'Aún no hay títulos marcados como Viendo.',
  releasingSoon: 'Estrenos próximos',
  releasingSoonNote: 'Ordenados por fecha más cercana',
  releasingSoonEmpty: 'No hay próximos estrenos en tu lista.',
  newFromRadar: 'Nuevo del radar',
  newFromRadarNote: 'Secuelas y películas detectadas recientemente',
  newFromRadarEmpty: 'Nada nuevo por ahora.',
  watchlistTitle: 'Lista',
  watchlistSub: 'Filtra y gestiona todos tus títulos',
  libraryTitle: 'Biblioteca',
  librarySub: 'Agrupado por franquicia y fecha',
  discoverTitle: 'Explorar',
  discoverSub: 'Busca en AniList para añadir la saga completa',
  titlesCount: (n) => `${n} ${n === 1 ? 'título' : 'títulos'}`,
  seriesCount: (n) => `${n} ${n === 1 ? 'serie' : 'series'}`,
  filterWatchlist: 'Filtrar lista por título...',
  filterLibrary: 'Filtrar biblioteca por serie...',
  watchlistEmpty: 'Tu lista está vacía',
  watchlistEmptySub: 'Ve a Explorar para añadir tu primer anime.',
  noMatching: 'Sin coincidencias',
  noMatchingSub: 'Prueba otro filtro o búsqueda.',
  libraryEmpty: 'Tu biblioteca está vacía',
  libraryEmptySub: 'Añade un anime desde Explorar para agrupar sus temporadas.',
  noSeriesFound: 'No se encontraron series',
  noSeriesFoundSub: 'Prueba con otro título.',
  trendingNow: 'Tendencias',
  trendingNote: 'Lo más popular en AniList ahora',
  airingThisSeason: 'En emisión esta temporada',
  mostAnticipated: 'Más esperados',
  mostAnticipatedNote: 'Próximos títulos más seguidos',
  episodeDetails: 'Detalles de episodios',
  releasedLabel: 'Emitidos',
  nextReleaseLabel: 'Próximo estreno',
  synopsis: 'Sinopsis',
  notReleasedYet: 'Aún no estrenado',
  noUpcomingEp: 'Sin episodio próximo',
  dateNotAnnounced: 'Fecha sin anunciar',
  unknown: 'Desconocido',
  account: 'Cuenta',
  guest: 'Invitado',
  notSignedIn: 'Sesión no iniciada',
  signedIn: 'Sesión iniciada',
  syncedMsg: 'Sincronizado con tu cuenta.',
  connectingMsg: 'Conectando con tu cuenta...',
  statSeries: 'Series',
  statTitles: 'Títulos',
  language: 'Idioma',
  languageDesc: 'Elige el idioma de la interfaz de AniRadar.',
  notifications: 'Notificaciones',
  turnOn: 'Activar',
  turnOff: 'Desactivar',
  notificationsAndroidOnly: 'Disponible en la app de Android.',
  signOut: 'Cerrar sesión',
  signIn: 'Iniciar sesión',
  authGateTitle: 'Inicia sesión en AniRadar',
  authGateSubtitle: 'Inicia sesión o crea una cuenta gratis para acceder a tu lista y alertas.',
  email: 'Correo electrónico',
  password: 'Contraseña',
  createAccount: 'Crear cuenta',
  forgotPassword: '¿Olvidaste tu contraseña?',
  or: 'o',
  continueWithGoogle: 'Continuar con Google',
  resetSent: 'Correo de restablecimiento enviado.',
  checkingSession: 'Comprobando sesión...',
  updateRequiredTitle: 'Actualización obligatoria',
  updateRequiredBody: (cur, lat) => `Necesitas AniRadar ${lat} para continuar (tienes ${cur}).`,
  downloadUpdate: 'Descargar actualización',
  downloadFromUptodown: 'Abrir en Uptodown',
  installedVersion: 'Instalada',
  latestVersion: 'Requerida',
  dataVia: 'Datos de AniList',

  catalog: 'Catálogo',
  schedule: 'Horario',
  todaysSchedule: 'Estrenos de hoy',
  allAiring: 'Todos',
  inMyList: 'En mi lista',
  noAiringToday: 'No hay episodios programados este día',
  scheduleError: 'No se pudo cargar el horario',
  epShort: (ep) => `EP ${ep}`,
}

const pt: Messages = {
  ...en,
  navHome: 'Início',
  navWatchlist: 'Lista',
  navLibrary: 'Biblioteca',
  navDiscover: 'Descobrir',
  profile: 'Perfil',
  back: 'Voltar',
  close: 'Fechar',
  remove: 'Remover anime',
  removeAll: 'Remover tudo',
  dismiss: 'Dispensar',
  browseAnime: 'Explorar anime',
  tryAgain: 'Tentar novamente',
  inList: 'Na lista',
  add: '+ Adicionar',
  adding: 'Adicionando...',
  addingSeasons: 'Adicionando temporadas...',
  searching: 'Buscando...',
  loading: 'Carregando catálogo...',
  noInternet: 'Sem conexão com a internet.',
  errorGeneric: 'Algo deu errado. Tente novamente.',
  library: 'Biblioteca',
  watching: 'Assistindo',
  planned: 'Planejado',
  completed: 'Concluído',
  any: 'Todos',
  all: 'Tudo',
  upcoming: 'Em breve',
  airing: 'No ar',
  finished: 'Finalizados',
  radarTitle: 'Radar',
  radarEmptySub: 'Acompanhe episódios e próximas temporadas',
  radarCountSub: (s, t) => `${s} séries em ${t} títulos`,
  searchAnimeAdd: 'Buscar anime para adicionar...',
  nothingTracked: 'Nada adicionado ainda',
  nothingTrackedSub: 'Adicione uma série em Descobrir para acompanhar episódios e estreias.',
  statWatching: 'Assistindo',
  statUpcoming: 'Em breve',
  statNew: 'Novidades',
  upNext: 'PRÓXIMO',
  currentlyWatching: 'Assistindo agora',
  currentlyWatchingNote: 'Progresso e próximos episódios',
  currentlyWatchingEmpty: 'Nenhum título marcado como Assistindo.',
  releasingSoon: 'Lançamentos em breve',
  releasingSoonNote: 'Estreias mais próximas primeiro',
  releasingSoonEmpty: 'Nenhum lançamento próximo na sua lista.',
  newFromRadar: 'Novo no radar',
  newFromRadarNote: 'Sequências e filmes encontrados recentemente',
  newFromRadarEmpty: 'Nada novo por enquanto.',
  watchlistTitle: 'Lista',
  watchlistSub: 'Filtre e gerencie seus títulos',
  libraryTitle: 'Biblioteca',
  librarySub: 'Agrupado por franquia em ordem',
  discoverTitle: 'Descobrir',
  discoverSub: 'Busque no AniList para adicionar a série inteira',
  titlesCount: (n) => `${n} ${n === 1 ? 'título' : 'títulos'}`,
  seriesCount: (n) => `${n} ${n === 1 ? 'série' : 'séries'}`,
  filterWatchlist: 'Filtrar lista por título...',
  filterLibrary: 'Filtrar biblioteca por série...',
  watchlistEmpty: 'Sua lista está vazia',
  watchlistEmptySub: 'Use Descobrir para adicionar seu primeiro anime.',
  noMatching: 'Nenhum resultado',
  noMatchingSub: 'Tente outro filtro ou busca.',
  libraryEmpty: 'Sua biblioteca está vazia',
  libraryEmptySub: 'Adicione um anime em Descobrir para agrupar as temporadas.',
  noSeriesFound: 'Nenhuma série encontrada',
  noSeriesFoundSub: 'Tente buscar outro título.',
  trendingNow: 'Em alta',
  trendingNote: 'Populares no AniList agora',
  airingThisSeason: 'No ar nesta temporada',
  mostAnticipated: 'Mais aguardados',
  mostAnticipatedNote: 'Próximos títulos mais seguidos',
  episodeDetails: 'Detalhes dos episódios',
  releasedLabel: 'Lançados',
  nextReleaseLabel: 'Próximo',
  synopsis: 'Sinopse',
  notReleasedYet: 'Ainda não lançado',
  noUpcomingEp: 'Sem próximo episódio',
  dateNotAnnounced: 'Data ainda não anunciada',
  unknown: 'Desconhecido',
  account: 'Conta',
  guest: 'Convidado',
  notSignedIn: 'Não conectado',
  signedIn: 'Conectado',
  syncedMsg: 'Sincronizado com sua conta.',
  connectingMsg: 'Conectando...',
  statSeries: 'Séries',
  statTitles: 'Títulos',
  language: 'Idioma',
  languageDesc: 'Escolha o idioma exibido no AniRadar.',
  notifications: 'Notificações',
  turnOn: 'Ativar',
  turnOff: 'Desativar',
  notificationsAndroidOnly: 'Disponível no app Android.',
  signOut: 'Sair',
  signIn: 'Entrar',
  authGateTitle: 'Entrar no AniRadar',
  authGateSubtitle: 'Entre ou crie uma conta grátis para acessar sua lista e alertas.',
  email: 'E-mail',
  password: 'Senha',
  createAccount: 'Criar conta',
  forgotPassword: 'Esqueceu a senha?',
  or: 'ou',
  continueWithGoogle: 'Continuar com Google',
  resetSent: 'E-mail de redefinição enviado.',
  checkingSession: 'Verificando sessão...',
  updateRequiredTitle: 'Atualização obrigatória',
  updateRequiredBody: (cur, lat) => `Atualize para o AniRadar ${lat} para continuar (atual: ${cur}).`,
  downloadUpdate: 'Baixar atualização',
  downloadFromUptodown: 'Abrir no Uptodown',
  installedVersion: 'Instalada',
  latestVersion: 'Necessária',
  dataVia: 'Dados via AniList',

  catalog: 'Catálogo',
  schedule: 'Agenda',
  todaysSchedule: 'Estreias de hoje',
  allAiring: 'Todos',
  inMyList: 'Na minha lista',
  noAiringToday: 'Nenhum episódio agendado neste dia',
  scheduleError: 'Não foi possível carregar a agenda',
  epShort: (ep) => `EP ${ep}`,
}

const fr: Messages = {
  ...en,
  navHome: 'Accueil',
  navWatchlist: 'Liste',
  navLibrary: 'Bibliothèque',
  navDiscover: 'Découvrir',
  profile: 'Profil',
  back: 'Retour',
  close: 'Fermer',
  remove: 'Supprimer',
  removeAll: 'Tout supprimer',
  dismiss: 'Masquer',
  browseAnime: 'Parcourir',
  tryAgain: 'Réessayer',
  inList: 'Ajouté',
  add: '+ Ajouter',
  adding: 'Ajout...',
  addingSeasons: 'Ajout des saisons...',
  searching: 'Recherche...',
  loading: 'Chargement...',
  noInternet: 'Aucune connexion Internet.',
  errorGeneric: 'Une erreur est survenue. Réessayez.',
  library: 'Bibliothèque',
  watching: 'En cours',
  planned: 'À voir',
  completed: 'Terminé',
  any: 'Tous',
  all: 'Tout',
  upcoming: 'À venir',
  airing: 'En cours',
  finished: 'Terminés',
  radarTitle: 'Radar',
  radarEmptySub: 'Suivez vos épisodes et prochaines saisons',
  radarCountSub: (s, t) => `${s} séries · ${t} titres suivis`,
  searchAnimeAdd: 'Rechercher un anime...',
  nothingTracked: 'Aucun suivi pour le moment',
  nothingTrackedSub: 'Ajoutez une série depuis Découvrir pour suivre les sorties.',
  statWatching: 'En cours',
  statUpcoming: 'À venir',
  statNew: 'Nouveautés',
  upNext: 'À SUIVRE',
  currentlyWatching: 'En cours de visionnage',
  currentlyWatchingNote: 'Progression et prochains épisodes',
  currentlyWatchingEmpty: 'Aucun titre marqué En cours.',
  releasingSoon: 'Sorties prochaines',
  releasingSoonNote: 'Par ordre de sortie',
  releasingSoonEmpty: 'Aucune sortie prévue dans votre liste.',
  newFromRadar: 'Nouveau sur le radar',
  newFromRadarNote: 'Suites et films récemment détectés',
  newFromRadarEmpty: 'Rien de nouveau pour le moment.',
  watchlistTitle: 'Liste',
  watchlistSub: 'Filtrez et gérez tous vos titres',
  libraryTitle: 'Bibliothèque',
  librarySub: 'Regroupé par franchise',
  discoverTitle: 'Découvrir',
  discoverSub: 'Recherchez sur AniList pour ajouter toute la série',
  titlesCount: (n) => `${n} ${n === 1 ? 'titre' : 'titres'}`,
  seriesCount: (n) => `${n} ${n === 1 ? 'série' : 'séries'}`,
  filterWatchlist: 'Filtrer par titre...',
  filterLibrary: 'Filtrer par série...',
  watchlistEmpty: 'Votre liste est vide',
  watchlistEmptySub: 'Passez par Découvrir pour ajouter un anime.',
  noMatching: 'Aucun résultat',
  noMatchingSub: 'Essayez un autre filtre ou terme.',
  libraryEmpty: 'Votre bibliothèque est vide',
  libraryEmptySub: 'Ajoutez un anime pour regrouper ses saisons.',
  noSeriesFound: 'Aucune série trouvée',
  noSeriesFoundSub: 'Essayez un autre titre.',
  trendingNow: 'Tendances',
  trendingNote: 'Populaire sur AniList',
  airingThisSeason: 'En cours cette saison',
  mostAnticipated: 'Les plus attendus',
  mostAnticipatedNote: 'Sorties les plus suivies',
  episodeDetails: 'Détails des épisodes',
  releasedLabel: 'Diffusés',
  nextReleaseLabel: 'Prochaine sortie',
  synopsis: 'Synopsis',
  notReleasedYet: 'Pas encore sorti',
  noUpcomingEp: 'Aucun épisode prévu',
  dateNotAnnounced: 'Date non annoncée',
  unknown: 'Inconnu',
  account: 'Compte',
  guest: 'Invité',
  notSignedIn: 'Non connecté',
  signedIn: 'Connecté',
  syncedMsg: 'Synchronisé avec votre compte.',
  connectingMsg: 'Connexion...',
  statSeries: 'Séries',
  statTitles: 'Titres',
  language: 'Langue',
  languageDesc: 'Choisissez la langue d’AniRadar.',
  notifications: 'Notifications',
  turnOn: 'Activer',
  turnOff: 'Désactiver',
  notificationsAndroidOnly: 'Disponible dans l’app Android.',
  signOut: 'Déconnexion',
  signIn: 'Connexion',
  authGateTitle: 'Connectez-vous à AniRadar',
  authGateSubtitle: 'Connectez-vous ou créez un compte gratuit pour accéder à votre liste et vos alertes.',
  email: 'E-mail',
  password: 'Mot de passe',
  createAccount: 'Créer un compte',
  forgotPassword: 'Mot de passe oublié ?',
  or: 'ou',
  continueWithGoogle: 'Continuer avec Google',
  resetSent: 'E-mail de réinitialisation envoyé.',
  checkingSession: 'Vérification...',
  updateRequiredTitle: 'Mise à jour requise',
  updateRequiredBody: (cur, lat) => `Installez AniRadar ${lat} pour continuer (version actuelle : ${cur}).`,
  downloadUpdate: 'Télécharger la mise à jour',
  downloadFromUptodown: 'Ouvrir sur Uptodown',
  installedVersion: 'Installée',
  latestVersion: 'Requise',
  dataVia: 'Données via AniList',

  catalog: 'Catalogue',
  schedule: 'Calendrier',
  todaysSchedule: 'Sorties du jour',
  allAiring: 'Tous',
  inMyList: 'Dans ma liste',
  noAiringToday: 'Aucun épisode prévu ce jour',
  scheduleError: 'Impossible de charger le calendrier',
  epShort: (ep) => `ÉP ${ep}`,
}

const DICT: Record<Lang, Messages> = { en, ja, hi, es, pt, fr }

const LANG_KEY = 'aniradar-lang'

function detectLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY) as Lang | null
    if (saved && saved in DICT) return saved
  } catch {
    // ignore
  }
  const browser = (navigator.language || 'en').slice(0, 2).toLowerCase() as Lang
  return browser in DICT ? browser : 'en'
}

type I18nValue = {
  lang: Lang
  setLang: (lang: Lang) => void
  t: Messages
}

const I18nContext = createContext<I18nValue>({
  lang: 'en',
  setLang: () => {},
  t: en,
})

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(detectLang)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  function setLang(next: Lang) {
    setLangState(next)
    try {
      localStorage.setItem(LANG_KEY, next)
    } catch {
      // ignore
    }
  }

  return (
    <I18nContext.Provider value={{ lang, setLang, t: DICT[lang] }}>
      {children}
    </I18nContext.Provider>
  )
}

export function useI18n() {
  return useContext(I18nContext)
}

export function LanguageSelect({ className = '' }: { className?: string }) {
  const { lang, setLang } = useI18n()

  return (
    <select
      className={`lang-select ${className}`.trim()}
      value={lang}
      onChange={(event) => setLang(event.target.value as Lang)}
      aria-label="Language"
    >
      {LANG_OPTIONS.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))}
    </select>
  )
}

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

const API_BASE = import.meta.env.PROD ? '' : 'http://localhost:8080'
/* Web3Forms access key is public by design: it only routes form submissions
   to the site owner's email and cannot read anything. Spam protection is the
   honeypot field below plus Web3Forms' own filtering. */
const WEB3FORMS_ACCESS_KEY = 'bba97f37-3fa3-4589-90fb-3932e3155751'
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '')
const MOD = IS_MAC ? '⌘' : 'Ctrl'

function repoParts(githubUrl) {
    const path = (githubUrl || '').replace('https://github.com/', '').replace(/\/$/, '')
    const [owner, name] = path.split('/')
    return { owner: owner || '', name: name || path }
}

function parseRepoUrl(raw) {
    const value = (raw || '').trim().replace(/\/$/, '').replace(/\.git$/i, '')
    const match = value.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/)
    if (!match) return null
    return { owner: match[1], name: match[2], url: `https://github.com/${match[1]}/${match[2]}` }
}

function relativeTime(iso) {
    if (!iso) return ''
    const then = new Date(iso).getTime()
    if (Number.isNaN(then)) return ''
    const diff = Date.now() - then
    const mins = Math.floor(diff / 60000)
    if (mins < 1) return 'now'
    if (mins < 60) return `${mins}m`
    const hours = Math.floor(mins / 60)
    if (hours < 24) return `${hours}h`
    const days = Math.floor(hours / 24)
    if (days < 7) return `${days}d`
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function loadJson(key, fallback) {
    try {
        const value = JSON.parse(localStorage.getItem(key) || 'null')
        return value ?? fallback
    } catch {
        return fallback
    }
}

/* Lucide-style stroke icons */
function Icon({ size = 16, children }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {children}
        </svg>
    )
}
const SearchIcon = ({ size = 16 }) => (<Icon size={size}><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></Icon>)
const BookIcon = ({ size = 17 }) => (<Icon size={size}><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" /></Icon>)
const MessageIcon = ({ size = 14 }) => (<Icon size={size}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></Icon>)
const PlusIcon = ({ size = 16 }) => (<Icon size={size}><path d="M12 5v14M5 12h14" /></Icon>)
const GearIcon = ({ size = 18 }) => (<Icon size={size}><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" /><circle cx="12" cy="12" r="3" /></Icon>)
const LogoutIcon = ({ size = 17 }) => (<Icon size={size}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></Icon>)
const MenuIcon = ({ size = 20 }) => (<Icon size={size}><path d="M4 6h16M4 12h16M4 18h16" /></Icon>)
const RefreshIcon = ({ size = 15 }) => (<Icon size={size}><path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6" /></Icon>)
const MoonIcon = ({ size = 17 }) => (<Icon size={size}><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /></Icon>)
const SunIcon = ({ size = 17 }) => (<Icon size={size}><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></Icon>)
const ShieldIcon = ({ size = 11 }) => (<Icon size={size}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="m9 12 2 2 4-4" /></Icon>)
const CopyIcon = ({ size = 13 }) => (<Icon size={size}><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></Icon>)
const CheckIcon = ({ size = 13 }) => (<Icon size={size}><path d="M20 6 9 17l-5-5" /></Icon>)
const XIcon = ({ size = 17 }) => (<Icon size={size}><path d="M18 6 6 18M6 6l12 12" /></Icon>)
const ChevronIcon = ({ size = 16 }) => (<Icon size={size}><path d="m6 9 6 6 6-6" /></Icon>)
const FileIcon = ({ size = 15 }) => (<Icon size={size}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></Icon>)
const ArrowUpIcon = ({ size = 17 }) => (<Icon size={size}><path d="M12 19V5m-7 7 7-7 7 7" /></Icon>)
const AlertIcon = ({ size = 15 }) => (<Icon size={size}><circle cx="12" cy="12" r="10" /><path d="M12 8v4m0 4h.01" /></Icon>)
const UsersIcon = ({ size = 13 }) => (<Icon size={size}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></Icon>)
const GithubIcon = ({ size = 17 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55v-2.17c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.19 1.76 1.19 1.03 1.75 2.69 1.25 3.34.95.1-.74.4-1.25.72-1.53-2.55-.29-5.23-1.28-5.23-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.25 1.27.41.36.78 1.06.78 2.14v3.17c0 .3.2.67.8.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
    </svg>
)

/* Markdown: headings, bold, inline code, lists, code fences, [Source N] citations */
function renderInline(text, keyPrefix, onCitation) {
    const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[Source \d+\])/g)
    return parts.map((part, i) => {
        const key = `${keyPrefix}-${i}`
        if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={key}>{part.slice(2, -2)}</strong>
        }
        if (part.startsWith('`') && part.endsWith('`') && part.length > 1) {
            return <code key={key} className="inline">{part.slice(1, -1)}</code>
        }
        const cite = part.match(/^\[Source (\d+)\]$/)
        if (cite) {
            const n = Number(cite[1])
            return (
                <button key={key} type="button" className="citation" title={`Open source ${n}`}
                    onClick={() => onCitation && onCitation(n)}>
                    {n}
                </button>
            )
        }
        return part
    })
}

function FormattedText({ text, onCitation, onCopyCode }) {
    const lines = (text || '').split('\n')
    const blocks = []
    let list = null
    let fence = null

    function flushList() {
        if (list) { blocks.push(list); list = null }
    }

    lines.forEach((rawLine, index) => {
        const fenceMatch = rawLine.trim().match(/^```(\S*)\s*$/)
        if (fence) {
            if (fenceMatch) {
                blocks.push({ type: 'code', lang: fence.lang, text: fence.lines.join('\n'), key: fence.key })
                fence = null
            } else {
                fence.lines.push(rawLine)
            }
            return
        }
        if (fenceMatch) {
            flushList()
            fence = { lang: fenceMatch[1] || 'code', lines: [], key: index }
            return
        }
        const line = rawLine.trim()
        const bullet = line.match(/^[*-]\s+(.*)/)
        const numbered = line.match(/^\d+[.)]\s+(.*)/)
        const heading = line.match(/^#{1,4}\s+(.*)/)
        if (bullet || numbered) {
            const type = bullet ? 'ul' : 'ol'
            if (!list || list.type !== type) {
                flushList()
                list = { type, items: [], key: index }
            }
            list.items.push((bullet || numbered)[1])
            return
        }
        flushList()
        if (!line) return
        if (heading) blocks.push({ type: 'h', text: heading[1], key: index })
        else blocks.push({ type: 'p', text: line, key: index })
    })
    if (fence) blocks.push({ type: 'code', lang: fence.lang, text: fence.lines.join('\n'), key: fence.key })
    flushList()

    return (
        <div className="msg-text">
            {blocks.map((block) => {
                if (block.type === 'code') {
                    return (
                        <div key={block.key} className="code-block">
                            <div className="code-head">
                                <span>{block.lang}</span>
                                <button type="button" onClick={() => onCopyCode && onCopyCode(block.text)}>Copy</button>
                            </div>
                            <pre>{block.text}</pre>
                        </div>
                    )
                }
                if (block.type === 'ul' || block.type === 'ol') {
                    const ListTag = block.type
                    return (
                        <ListTag key={block.key}>
                            {block.items.map((item, i) => (
                                <li key={i}>{renderInline(item, `${block.key}-${i}`, onCitation)}</li>
                            ))}
                        </ListTag>
                    )
                }
                if (block.type === 'h') {
                    return <h3 key={block.key}>{renderInline(block.text, block.key, onCitation)}</h3>
                }
                return <p key={block.key}>{renderInline(block.text, block.key, onCitation)}</p>
            })}
        </div>
    )
}

/* CSRF: frontend and backend are different domains in production, so the
   token is fetched from the backend and kept in memory for POST requests. */
let cachedCsrfToken = null

async function csrfToken(forceRefresh = false) {
    if (cachedCsrfToken && !forceRefresh) return cachedCsrfToken
    try {
        const response = await fetch(`${API_BASE}/api/auth/csrf`, { credentials: 'include' })
        if (!response.ok) return null
        const data = await response.json()
        cachedCsrfToken = data.token || null
    } catch {
        cachedCsrfToken = null
    }
    return cachedCsrfToken
}

async function apiFetch(path, options = {}) {
    const method = options.method || 'GET'

    async function send(token) {
        const headers = { ...options.headers }
        const geminiKey = localStorage.getItem('devpilot.geminiApiKey')
        if (geminiKey && (path.endsWith('/index') || path.endsWith('/chat'))) {
            headers['X-Gemini-Api-Key'] = geminiKey
        }
        if (method !== 'GET' && token) headers['X-XSRF-TOKEN'] = token
        return fetch(`${API_BASE}${path}`, { ...options, method, headers, credentials: 'include' })
    }

    const token = method === 'GET' ? null : await csrfToken()
    const response = await send(token)
    if (method !== 'GET' && response.status === 403) {
        const freshToken = await csrfToken(true)
        if (freshToken && freshToken !== token) return send(freshToken)
    }
    return response
}

const INDEX_STEPS = [
    'Fetching files from GitHub',
    'Splitting code into chunks',
    'Embedding with Gemini (768 dims)',
    'Saving vectors to pgvector',
]
const SUGGESTIONS = [
    'How does authentication work?',
    'How does indexing work?',
    'How is duplicate repo checking done?',
    'How does chat retrieval work?',
    'How does BYOK work?',
]
const EXAMPLES = ['spring-projects/spring-boot', 'facebook/react', 'vercel/next.js']

function IndexProgress({ step, detail }) {
    const pct = Math.min(100, Math.round(((step + 1) / (INDEX_STEPS.length + 1)) * 100))
    return (
        <div>
            <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${step >= INDEX_STEPS.length ? 100 : pct}%` }} />
            </div>
            <ul className="steps">
                {INDEX_STEPS.map((label, i) => (
                    <li key={label} className={`step${i < step ? ' done' : i === step ? ' doing' : ''}`}>
                        <span className="step-icon">
                            {i < step ? <CheckIcon size={11} /> : i === step ? <span className="spin" /> : null}
                        </span>
                        {label}
                        {i === step && detail ? <span className="step-detail">{detail}</span> : null}
                    </li>
                ))}
            </ul>
        </div>
    )
}

function App() {
    const [repos, setRepos] = useState([])
    const [selectedRepoId, setSelectedRepoId] = useState(null)
    const [reposError, setReposError] = useState('')
    const [view, setView] = useState('home') // home | chat | about
    const [messages, setMessages] = useState([])
    const [chats, setChats] = useState([])
    const [selectedChatId, setSelectedChatId] = useState(null)
    const [isLoadingChats, setIsLoadingChats] = useState(false)
    const [question, setQuestion] = useState('')
    const [isChatting, setIsChatting] = useState(false)
    const [thinkStep, setThinkStep] = useState(0)
    const [chatError, setChatError] = useState('')
    const [user, setUser] = useState(null)
    const [isCheckingAuth, setIsCheckingAuth] = useState(true)
    const [userCount, setUserCount] = useState(null)
    const [indexedRepoIds, setIndexedRepoIds] = useState(() => loadJson('devpilot.indexedRepoIds', []))
    const [repoCounts, setRepoCounts] = useState(() => loadJson('devpilot.repoCounts', {}))
    const [theme, setTheme] = useState(() => {
        const saved = localStorage.getItem('devpilot.theme')
        if (saved === 'dark' || saved === 'light') return saved
        return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    })
    const [sidebarOpen, setSidebarOpen] = useState(() => {
        if (window.innerWidth <= 860) return false
        const saved = localStorage.getItem('devpilot.sidebarOpen')
        return saved === null ? true : saved === 'true'
    })
    const [search, setSearch] = useState('')
    const [addOpen, setAddOpen] = useState(false)
    const [settingsOpen, setSettingsOpen] = useState(false)
    const [feedbackOpen, setFeedbackOpen] = useState(false)
    const [feedbackBusy, setFeedbackBusy] = useState(false)
    const [paletteOpen, setPaletteOpen] = useState(false)
    const [drawer, setDrawer] = useState(null) // { source, repo }
    const [toasts, setToasts] = useState([])
    const [indexing, setIndexing] = useState(null) // { repoId, step, detail }
    const [openSources, setOpenSources] = useState({})
    const [copiedIdx, setCopiedIdx] = useState(null)

    const messagesEndRef = useRef(null)
    const selectRepoRef = useRef(null)
    const requestSeqRef = useRef(0)
    const composerRef = useRef(null)
    const toastIdRef = useRef(0)

    const selectedRepo = repos.find((repo) => repo.id === selectedRepoId) || null
    const isIndexing = indexing !== null
    const selectedCounts = selectedRepoId ? repoCounts[selectedRepoId] : null
    const isSelectedRepoIndexed = Boolean(
        selectedRepoId && (indexedRepoIds.includes(selectedRepoId) || chats.length > 0),
    )
    const isZeroFiles = Boolean(selectedCounts && selectedCounts.files === 0)

    const toast = useCallback((text, isError = false) => {
        const id = ++toastIdRef.current
        setToasts((prev) => [...prev.slice(-2), { id, text, isError }])
        setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3400)
    }, [])

    /* Public user count for social proof; silently hidden until backend serves it. */
    useEffect(() => {
        let cancelled = false
        fetch(`${API_BASE}/api/stats/users`)
            .then((response) => (response.ok ? response.json() : null))
            .then((data) => {
                if (!cancelled && data && typeof data.users === 'number') {
                    setUserCount(data.users)
                }
            })
            .catch(() => { /* hide count on failure, no error UI */ })
        return () => { cancelled = true }
    }, [])

    const userCountLabel = userCount === null
        ? null
        : `${userCount.toLocaleString('en-IN')} developer${userCount === 1 ? '' : 's'} joined`

    /* Desktop: collapsible sidebar, preference persisted. Mobile: overlay drawer, transient. */
    function toggleSidebar() {
        setSidebarOpen((prev) => {
            const next = !prev
            if (window.innerWidth > 860) {
                localStorage.setItem('devpilot.sidebarOpen', String(next))
            }
            return next
        })
    }

    function closeSidebarOnMobile() {
        if (window.innerWidth <= 860) setSidebarOpen(false)
    }

    useLayoutEffect(() => {
        document.documentElement.dataset.theme = theme
        localStorage.setItem('devpilot.theme', theme)
    }, [theme])

    useEffect(() => {
        localStorage.setItem('devpilot.indexedRepoIds', JSON.stringify(indexedRepoIds))
    }, [indexedRepoIds])

    useEffect(() => {
        localStorage.setItem('devpilot.repoCounts', JSON.stringify(repoCounts))
    }, [repoCounts])

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages, isChatting, indexing])

    useEffect(() => {
        async function loadCurrentUserAndRepos() {
            try {
                const meResponse = await apiFetch('/api/auth/me')
                if (meResponse.status === 401) {
                    setUser(null)
                    return
                }
                if (!meResponse.ok) throw new Error('Could not check login')
                const currentUser = await meResponse.json()
                setUser(currentUser)

                const response = await apiFetch('/api/repos')
                if (!response.ok) throw new Error('Could not load repos')
                const data = await response.json()
                setRepos(data)

                const savedRepoId = Number(localStorage.getItem('devpilot.selectedRepoId'))
                const savedChatId = Number(localStorage.getItem('devpilot.selectedChatId'))
                const savedRepo = data.find((repo) => repo.id === savedRepoId)
                if (savedRepo) {
                    await selectRepoRef.current(savedRepo, savedChatId || null)
                } else {
                    localStorage.removeItem('devpilot.selectedRepoId')
                    localStorage.removeItem('devpilot.selectedChatId')
                }
            } catch {
                setReposError('Could not load repos. Is the backend running?')
            } finally {
                setIsCheckingAuth(false)
            }
        }
        loadCurrentUserAndRepos()
    }, [])

    function markIndexed(repoId, counts) {
        setIndexedRepoIds((prev) => (prev.includes(repoId) ? prev : [...prev, repoId]))
        if (counts) {
            setRepoCounts((prev) => ({ ...prev, [repoId]: counts }))
        }
    }

    async function loadChats(repoId) {
        const response = await apiFetch(`/api/repos/${repoId}/chats`)
        if (!response.ok) throw new Error('Could not load chats')
        return response.json()
    }

    async function openChat(repoId, chat, seq = ++requestSeqRef.current) {
        setSelectedChatId(chat.id)
        localStorage.setItem('devpilot.selectedChatId', String(chat.id))
        setMessages([])
        setChatError('')
        const response = await apiFetch(`/api/repos/${repoId}/chats/${chat.id}/messages`)
        if (!response.ok) throw new Error('Could not load messages')
        const data = await response.json()
        if (seq !== requestSeqRef.current) return
        setMessages(data.map((message) => ({
            role: message.role.toLowerCase(),
            content: message.content,
            sources: message.sources || [],
        })))
    }

    async function selectRepo(repo, preferredChatId = null) {
        if (isIndexing || isChatting) return
        const seq = ++requestSeqRef.current
        setSelectedRepoId(repo.id)
        localStorage.setItem('devpilot.selectedRepoId', String(repo.id))
        setView('chat')
        closeSidebarOnMobile()
        setMessages([])
        setChats([])
        setSelectedChatId(null)
        setQuestion('')
        setChatError('')
        setIsLoadingChats(true)
        try {
            const data = await loadChats(repo.id)
            if (seq !== requestSeqRef.current) return
            setChats(data)
            if (data.length > 0) markIndexed(repo.id)
            const chatToOpen = data.find((chat) => chat.id === preferredChatId) || data[0]
            if (chatToOpen) {
                await openChat(repo.id, chatToOpen, seq)
            } else {
                localStorage.removeItem('devpilot.selectedChatId')
            }
        } catch {
            setChatError('Could not load saved chats. Is the backend running?')
        } finally {
            setIsLoadingChats(false)
        }
    }

    useEffect(() => {
        selectRepoRef.current = selectRepo
    })

    async function selectChat(chat) {
        if (!selectedRepoId || isChatting) return
        closeSidebarOnMobile()
        try {
            await openChat(selectedRepoId, chat)
        } catch {
            setChatError('Could not load messages. Is the backend running?')
        }
    }

    function startNewChat() {
        if (isChatting) return
        if (selectedRepo && !isSelectedRepoIndexed) {
            toast('Index this repo first')
            return
        }
        setSelectedChatId(null)
        localStorage.removeItem('devpilot.selectedChatId')
        setMessages([])
        setQuestion('')
        setChatError('')
        closeSidebarOnMobile()
        requestAnimationFrame(() => composerRef.current?.focus())
    }

    function goHome() {
        if (isIndexing || isChatting) return
        setSelectedRepoId(null)
        setView('home')
        setMessages([])
        setChats([])
        setSelectedChatId(null)
        closeSidebarOnMobile()
        localStorage.removeItem('devpilot.selectedRepoId')
        localStorage.removeItem('devpilot.selectedChatId')
    }

    /* One real POST /index; steps advance on timers, last completes on response. */
    async function runIndex(repo) {
        setIndexing({ repoId: repo.id, step: 0, detail: '' })
        const started = Date.now()
        const timer = setInterval(() => {
            setIndexing((prev) => {
                if (!prev || prev.repoId !== repo.id) return prev
                const elapsed = Math.floor((Date.now() - started) / 1000)
                const step = Math.min(2, Math.floor(elapsed / 4))
                return { ...prev, step, detail: elapsed > 3 ? `${elapsed}s` : '' }
            })
        }, 500)
        try {
            const response = await apiFetch(`/api/repos/${repo.id}/index`, { method: 'POST' })
            const data = await response.json().catch(() => ({}))
            if (!response.ok) throw new Error(data.error || 'Indexing failed.')
            clearInterval(timer)
            setIndexing({ repoId: repo.id, step: INDEX_STEPS.length, detail: '' })
            markIndexed(repo.id, { files: data.fileCount, chunks: data.chunkCount })
            await new Promise((resolve) => setTimeout(resolve, 450))
            return data
        } finally {
            clearInterval(timer)
            setIndexing(null)
        }
    }

    async function handleIndexSelected() {
        if (!selectedRepo || isIndexing) return
        setChatError('')
        const wasIndexed = isSelectedRepoIndexed
        try {
            const result = await runIndex(selectedRepo)
            const { name } = repoParts(selectedRepo.githubUrl)
            if (result.fileCount === 0) {
                toast(`No code files found in ${name}`, true)
            } else if (wasIndexed) {
                toast(`Re-indexed ${name} · ${result.chunkCount} chunks`)
            } else {
                toast(`${name} is indexed · ${result.fileCount} files · ${result.chunkCount} chunks`)
            }
        } catch (error) {
            setChatError(error.message || 'Something went wrong.')
            toast(error.message || 'Indexing failed', true)
        }
    }

    async function sendQuestion(rawText) {
        const text = (rawText || '').trim()
        if (!text || !selectedRepoId || isChatting) return
        if (!isSelectedRepoIndexed || isZeroFiles) {
            toast('Index this repo first')
            return
        }
        setChatError('')
        setQuestion('')
        if (composerRef.current) composerRef.current.style.height = 'auto'
        setMessages((prev) => [...prev, { role: 'user', content: text, sources: [] }])
        setIsChatting(true)
        setThinkStep(0)
        const thinkTimer = setInterval(
            () => setThinkStep((prev) => Math.min(2, prev + 1)),
            900,
        )
        try {
            const response = await apiFetch(`/api/repos/${selectedRepoId}/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ question: text, chatId: selectedChatId }),
            })
            const data = await response.json().catch(() => ({}))
            if (!response.ok) throw new Error(data.error || 'Chat failed. Check the backend log.')
            setMessages((prev) => [...prev, {
                role: 'assistant',
                content: data.answer,
                sources: data.sources || [],
            }])
            if (data.chatId) {
                setSelectedChatId(data.chatId)
                localStorage.setItem('devpilot.selectedChatId', String(data.chatId))
                const updatedChats = await loadChats(selectedRepoId).catch(() => null)
                if (updatedChats) setChats(updatedChats)
            }
        } catch (error) {
            setChatError(error.message || 'Something went wrong.')
            setQuestion(text)
        } finally {
            clearInterval(thinkTimer)
            setIsChatting(false)
        }
    }

    function handleComposerSubmit(event) {
        event.preventDefault()
        sendQuestion(question)
    }

    function handleComposerKey(event) {
        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            sendQuestion(question)
        }
    }

    function handleSuggestion(event) {
        sendQuestion(event.currentTarget.dataset.question)
    }

    async function handleLogout() {
        try {
            await apiFetch('/api/auth/logout', { method: 'POST' })
        } finally {
            setUser(null)
            setRepos([])
            setSelectedRepoId(null)
            setMessages([])
            setChats([])
            setSelectedChatId(null)
            setSettingsOpen(false)
            setView('home')
            setReposError('')
            localStorage.removeItem('devpilot.selectedRepoId')
            localStorage.removeItem('devpilot.selectedChatId')
        }
    }

    function toggleTheme() {
        const next = theme === 'dark' ? 'light' : 'dark'
        setTheme(next)
        toast(next === 'dark' ? 'Dark mode on' : 'Light mode on')
    }

    async function copyText(text, label) {
        try {
            await navigator.clipboard.writeText(text)
            toast(label)
            return true
        } catch {
            toast('Copy failed', true)
            return false
        }
    }

    /* Keyboard shortcuts */
    useEffect(() => {
        function onKey(event) {
            const mod = event.metaKey || event.ctrlKey
            if (mod && event.key.toLowerCase() === 'k') {
                event.preventDefault()
                setPaletteOpen((prev) => !prev)
            } else if (mod && event.shiftKey && event.key.toLowerCase() === 'o') {
                event.preventDefault()
                startNewChat()
            } else if (mod && !event.shiftKey && event.key.toLowerCase() === 'b') {
                event.preventDefault()
                toggleSidebar()
            } else if (mod && event.shiftKey && event.key.toLowerCase() === 'l') {
                event.preventDefault()
                toggleTheme()
            } else if (event.key === 'Escape') {
                setPaletteOpen(false)
                if (!isIndexing) setAddOpen(false)
                if (!feedbackBusy) setFeedbackOpen(false)
                setSettingsOpen(false)
                setDrawer(null)
                closeSidebarOnMobile()
            }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    })

    function repoStatus(repo) {
        const counts = repoCounts[repo.id]
        const indexed = indexedRepoIds.includes(repo.id)
            || (repo.id === selectedRepoId && chats.length > 0)
        if (counts && counts.files === 0) return { kind: 'amber', sub: 'no code files' }
        if (indexed && counts) return { kind: 'green', sub: `${counts.chunks} chunks` }
        if (indexed) return { kind: 'green', sub: 'indexed' }
        return { kind: 'none', sub: 'not indexed' }
    }

    const filteredRepos = useMemo(() => {
        const q = search.trim().toLowerCase()
        if (!q) return repos
        return repos.filter((repo) => {
            const { owner, name } = repoParts(repo.githubUrl)
            if (`${owner}/${name}`.toLowerCase().includes(q)) return true
            if (repo.id === selectedRepoId) {
                return chats.some((chat) => chat.title.toLowerCase().includes(q))
            }
            return false
        })
    }, [repos, search, chats, selectedRepoId])

    const filteredChats = useMemo(() => {
        const q = search.trim().toLowerCase()
        if (!q) return chats
        const { owner, name } = selectedRepo ? repoParts(selectedRepo.githubUrl) : { owner: '', name: '' }
        if (`${owner}/${name}`.toLowerCase().includes(q)) return chats
        return chats.filter((chat) => chat.title.toLowerCase().includes(q))
    }, [chats, search, selectedRepo])

    const initials = (user?.login || 'U').slice(0, 2).toUpperCase()

    function renderSidebar() {
        return (
            <aside className={`sidebar${sidebarOpen ? ' open' : ' closed'}`} aria-hidden={!sidebarOpen}>
                <button type="button" className="brand" onClick={goHome} style={{ textAlign: 'left' }}>
                    <span className="brand-mark">{'</>'}</span>
                    <span>
                        <span className="brand-name">DevPilot</span>
                        <span className="brand-tag" style={{ display: 'block' }}>Chat with any repository</span>
                    </span>
                </button>

                <div className="search-wrap">
                    <span className="search-icon"><SearchIcon size={16} /></span>
                    <input
                        type="text"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search repos and chats"
                        aria-label="Search repos and chats"
                    />
                    <kbd>{IS_MAC ? '⌘K' : 'Ctrl K'}</kbd>
                </div>

                <div className="repo-scroll">
                    <div className="repo-label">
                        <span>Repositories</span>
                        <span>{repos.length}</span>
                    </div>
                    {reposError ? (
                        <p className="sidebar-error">{reposError}</p>
                    ) : repos.length === 0 ? (
                        <p className="sidebar-empty">
                            {user ? 'No repos yet. Add one to start.' : 'Login to see your repos.'}
                        </p>
                    ) : filteredRepos.length === 0 ? (
                        <p className="search-empty">No repos or chats match &ldquo;{search.trim()}&rdquo;</p>
                    ) : (
                        filteredRepos.map((repo) => {
                            const { owner, name } = repoParts(repo.githubUrl)
                            const status = repoStatus(repo)
                            const isActive = repo.id === selectedRepoId
                            return (
                                <div key={repo.id} className={`repo-row${isActive ? ' active' : ''}`}>
                                    <button
                                        type="button"
                                        className="repo-head"
                                        title={repo.githubUrl}
                                        onClick={() => selectRepo(repo)}
                                    >
                                        <span className="book"><BookIcon size={17} /></span>
                                        <span className="repo-meta">
                                            <span className="repo-name" style={{ display: 'block' }}>{name}</span>
                                            <span className="repo-sub" style={{ display: 'block' }}>
                                                {owner} · {status.sub}
                                            </span>
                                        </span>
                                        <span className={`status-dot ${status.kind === 'none' ? '' : status.kind}`} />
                                    </button>
                                    {isActive && (
                                        <div className="chat-list">
                                            {isSelectedRepoIndexed && (
                                                <button
                                                    type="button"
                                                    className={`chat-item new-chat${selectedChatId === null ? ' active' : ''}`}
                                                    onClick={startNewChat}
                                                >
                                                    <PlusIcon size={14} />
                                                    <span className="chat-title">New chat</span>
                                                </button>
                                            )}
                                            {isLoadingChats ? (
                                                <p className="sidebar-empty">Loading chats…</p>
                                            ) : (
                                                filteredChats.map((chat) => (
                                                    <button
                                                        key={chat.id}
                                                        type="button"
                                                        title={chat.title}
                                                        className={`chat-item${selectedChatId === chat.id ? ' active' : ''}`}
                                                        onClick={() => selectChat(chat)}
                                                    >
                                                        <span className="msg-icon"><MessageIcon size={14} /></span>
                                                        <span className="chat-title">{chat.title}</span>
                                                        <span className="chat-time">
                                                            {relativeTime(chat.updatedAt || chat.createdAt)}
                                                        </span>
                                                    </button>
                                                ))
                                            )}
                                        </div>
                                    )}
                                </div>
                            )
                        })
                    )}
                </div>

                {user && (
                    <button type="button" className="add-repo-btn" onClick={() => setAddOpen(true)}>
                        <PlusIcon size={16} /> Add repository
                    </button>
                )}

                <div className="sidebar-footer">
                    {user ? (
                        <>
                            <div className="user-row">
                                <img className="avatar-img" src={user.avatarUrl} alt="" />
                                <span className="user-meta">
                                    <span className="user-name" style={{ display: 'block' }}>{user.name || user.login}</span>
                                    <span className="user-sub" style={{ display: 'block' }}>@{user.login}</span>
                                </span>
                                <button type="button" className="icon-btn" title="Settings"
                                    onClick={() => setSettingsOpen(true)}>
                                    <GearIcon size={18} />
                                </button>
                                <button type="button" className="icon-btn" title="Logout" onClick={handleLogout}>
                                    <LogoutIcon size={17} />
                                </button>
                            </div>
                            {userCountLabel && (
                                <div className="user-count"><UsersIcon size={13} /> {userCountLabel}</div>
                            )}
                            <div className="footer-links">
                                <button type="button" className="about-link"
                                    onClick={() => { setView('about'); closeSidebarOnMobile() }}>
                                    About DevPilot
                                </button>
                                <button type="button" className="about-link"
                                    onClick={() => { setFeedbackOpen(true); closeSidebarOnMobile() }}>
                                    Report a bug / Feedback
                                </button>
                            </div>
                        </>
                    ) : (
                        <>
                            {!isCheckingAuth && (
                                <a className="login-btn" href={`${API_BASE}/oauth2/authorization/github`}>
                                    <GithubIcon size={17} /> Login with GitHub
                                </a>
                            )}
                            {userCountLabel && (
                                <div className="user-count"><UsersIcon size={13} /> {userCountLabel}</div>
                            )}
                            <div className="footer-links">
                                <button type="button" className="about-link"
                                    onClick={() => { setView('about'); closeSidebarOnMobile() }}>
                                    About DevPilot
                                </button>
                                <button type="button" className="about-link"
                                    onClick={() => { setFeedbackOpen(true); closeSidebarOnMobile() }}>
                                    Report a bug / Feedback
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </aside>
        )
    }

    function renderTopbar() {
        const parts = selectedRepo ? repoParts(selectedRepo.githubUrl) : null
        let pill = null
        if (selectedRepo && view === 'chat') {
            if (isZeroFiles) {
                pill = (
                    <span className="pill amber"><span className="dot" />
                        <span className="full">Indexed · 0 files found</span>
                        <span className="short">0 files</span>
                    </span>
                )
            } else if (isSelectedRepoIndexed) {
                pill = (
                    <span className="pill green"><span className="dot" />
                        <span className="full">
                            Indexed{selectedCounts ? ` · ${selectedCounts.files} files · ${selectedCounts.chunks} chunks` : ''}
                        </span>
                        <span className="short">Indexed</span>
                    </span>
                )
            } else {
                pill = (
                    <span className="pill"><span className="dot" />
                        <span className="full">Not indexed yet</span>
                        <span className="short">Not indexed</span>
                    </span>
                )
            }
        }
        return (
            <header className="topbar">
                <button type="button" className="icon-btn hamburger"
                    title={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
                    aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
                    aria-expanded={sidebarOpen}
                    onClick={toggleSidebar}>
                    <MenuIcon size={20} />
                </button>
                {!sidebarOpen && (
                    <button type="button" className="topbar-brand" onClick={goHome}
                        title="DevPilot home">
                        <span className="topbar-brand-mark">{'</>'}</span>
                        <span className="topbar-brand-name">DevPilot</span>
                    </button>
                )}
                <div className="crumb">
                    {parts && view === 'chat' ? (
                        <>
                            <span className="owner">{parts.owner}</span>
                            <span className="sep"> / </span>
                            <span className="name">{parts.name}</span>
                        </>
                    ) : (
                        <span className="name">{view === 'about' ? 'About' : 'DevPilot'}</span>
                    )}
                </div>
                {pill}
                <div className="topbar-right">
                    {selectedRepo && view === 'chat' && (
                        <button type="button" className="btn" onClick={handleIndexSelected}
                            disabled={isIndexing || isChatting}>
                            <RefreshIcon size={15} />
                            <span className="btn-label">
                                {isIndexing ? 'Indexing…' : isSelectedRepoIndexed ? 'Re-index' : 'Index repo'}
                            </span>
                        </button>
                    )}
                    <button type="button" className="icon-btn"
                        title={theme === 'dark' ? 'Light mode' : 'Dark mode'} onClick={toggleTheme}>
                        {theme === 'dark' ? <SunIcon size={17} /> : <MoonIcon size={17} />}
                    </button>
                </div>
            </header>
        )
    }

    function renderMessage(message, index) {
        const isUser = message.role === 'user'
        const sources = message.sources || []
        const sourcesOpen = Boolean(openSources[index])
        return (
            <div key={index} className="msg">
                <span className={`msg-avatar${isUser ? '' : ' bot'}`}>{isUser ? initials : '</>'}</span>
                <div className="msg-body">
                    <div className="msg-name-row">
                        <span className="msg-name">{isUser ? 'You' : 'DevPilot'}</span>
                        {!isUser && sources.length > 0 && (
                            <span className="grounded-pill"><ShieldIcon size={11} /> Grounded in code</span>
                        )}
                        {!isUser && (
                            <button type="button" className="copy-btn"
                                onClick={async () => {
                                    if (await copyText(message.content, 'Answer copied')) {
                                        setCopiedIdx(index)
                                        setTimeout(() => setCopiedIdx(null), 1600)
                                    }
                                }}>
                                {copiedIdx === index ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                                {copiedIdx === index ? 'Copied' : 'Copy'}
                            </button>
                        )}
                    </div>
                    {isUser ? (
                        <div className="msg-text"><p style={{ whiteSpace: 'pre-wrap' }}>{message.content}</p></div>
                    ) : (
                        <FormattedText
                            text={message.content}
                            onCitation={(n) => {
                                const source = sources[n - 1]
                                if (source && selectedRepo) setDrawer({ source, repo: selectedRepo })
                            }}
                            onCopyCode={(code) => copyText(code, 'Code copied')}
                        />
                    )}
                    {!isUser && sources.length > 0 && (
                        <div className={`sources${sourcesOpen ? ' open' : ''}`}>
                            <button type="button" className="sources-head"
                                onClick={() => setOpenSources((prev) => ({ ...prev, [index]: !prev[index] }))}>
                                <FileIcon size={15} />
                                Sources · {sources.length} file{sources.length === 1 ? '' : 's'}
                                <span className="chev"><ChevronIcon size={16} /></span>
                            </button>
                            {sourcesOpen && sources.map((source, sourceIndex) => {
                                const fileName = (source.filePath || '').split('/').pop()
                                const dir = (source.filePath || '').slice(0, -(fileName.length + 1))
                                const lineText = source.startLine
                                    ? ` · lines ${source.startLine}${source.endLine && source.endLine !== source.startLine ? `–${source.endLine}` : ''}`
                                    : ` · chunk ${source.chunkIndex ?? ''}`
                                const pct = typeof source.score === 'number'
                                    ? Math.max(0, Math.min(100, Math.round(source.score * 100)))
                                    : null
                                return (
                                    <button key={sourceIndex} type="button" className="source-row"
                                        onClick={() => selectedRepo && setDrawer({ source, repo: selectedRepo })}>
                                        <span className="source-num">{sourceIndex + 1}</span>
                                        <span className="source-meta">
                                            <span className="source-file" style={{ display: 'block' }}>{fileName}</span>
                                            <span className="source-path" style={{ display: 'block' }}>
                                                {dir ? `${dir}/` : ''}{fileName}{lineText}
                                            </span>
                                        </span>
                                        {pct !== null && (
                                            <span className="match">
                                                <span className="match-bar">
                                                    <span className="match-fill" style={{ display: 'block', width: `${pct}%` }} />
                                                </span>
                                                <span className="match-label">{pct}% match</span>
                                            </span>
                                        )}
                                    </button>
                                )
                            })}
                        </div>
                    )}
                </div>
            </div>
        )
    }

    function renderChatMain() {
        const { name } = repoParts(selectedRepo.githubUrl)
        const thinkLines = [
            `Searching chunks in ${name}`,
            'Reading the closest files',
            'Writing a grounded answer',
        ]
        return (
            <>
                <div className="chat-scroll">
                    <div className="chat-inner">
                        {messages.length === 0 && !isChatting && (
                            isLoadingChats ? (
                                <div className="connecting"><span className="spin" /><p>Loading saved chats…</p></div>
                            ) : indexing && indexing.repoId === selectedRepoId ? (
                                <div className="state-card">
                                    <h2>Indexing {name}</h2>
                                    <p>DevPilot is reading this repository so you can chat with it.</p>
                                    <IndexProgress step={indexing.step} detail={indexing.detail} />
                                </div>
                            ) : isZeroFiles ? (
                                <div className="state-card">
                                    <h2>No code files were found</h2>
                                    <p>
                                        Indexing finished but found no supported code files in {name}.
                                        Files without an extension, like a plain README, are skipped.
                                    </p>
                                    <button type="button" className="btn-primary" onClick={handleIndexSelected}
                                        disabled={isIndexing}>
                                        Re-index anyway
                                    </button>
                                </div>
                            ) : !isSelectedRepoIndexed ? (
                                <div className="state-card">
                                    <h2>Index {name} to start chatting</h2>
                                    <p>DevPilot reads the code once, then answers questions with the source files listed underneath.</p>
                                    <button type="button" className="btn-primary" onClick={handleIndexSelected}
                                        disabled={isIndexing}>
                                        Index this repository
                                    </button>
                                </div>
                            ) : (
                                <div className="empty">
                                    <div className="empty-mark">{'</>'}</div>
                                    <h1>Ask anything about {name}</h1>
                                    <p>
                                        {selectedCounts
                                            ? `${selectedCounts.files} files · ${selectedCounts.chunks} chunks indexed. Answers come only from this code, with the files listed underneath.`
                                            : 'Answers come only from this code, with the files listed underneath.'}
                                    </p>
                                    <div className="try-label">Try asking</div>
                                    <div className="chips">
                                        {SUGGESTIONS.map((suggestion) => (
                                            <button key={suggestion} type="button" className="chip"
                                                data-question={suggestion} onClick={handleSuggestion}>
                                                {suggestion}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )
                        )}

                        {messages.map(renderMessage)}

                        {indexing && indexing.repoId === selectedRepoId && messages.length > 0 && (
                            <div className="state-card">
                                <h2>Indexing {name}</h2>
                                <p>DevPilot is reading this repository so you can chat with it.</p>
                                <IndexProgress step={indexing.step} detail={indexing.detail} />
                            </div>
                        )}

                        {isChatting && (
                            <div className="msg">
                                <span className="msg-avatar bot">{'</>'}</span>
                                <div className="msg-body">
                                    <div className="msg-name-row"><span className="msg-name">DevPilot</span></div>
                                    <div className="thinking">
                                        {thinkLines.map((line, i) => (
                                            <div key={line}
                                                className={`think-line${i < thinkStep ? ' done' : i === thinkStep ? ' active' : ''}`}>
                                                <span className="think-dot" /> {line}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {chatError && <p className="error-text">{chatError}</p>}
                        <div ref={messagesEndRef} />
                    </div>
                </div>

                <div className="composer">
                    <div className="composer-inner">
                        <form className="composer-box" onSubmit={handleComposerSubmit}>
                            <textarea
                                ref={composerRef}
                                rows={1}
                                maxLength={1000}
                                value={question}
                                placeholder={isSelectedRepoIndexed
                                    ? `Ask about ${name}…`
                                    : 'Index this repo to start asking questions'}
                                disabled={isChatting || isIndexing || isLoadingChats || !isSelectedRepoIndexed || isZeroFiles}
                                onChange={(event) => {
                                    setQuestion(event.target.value)
                                    const el = event.target
                                    el.style.height = 'auto'
                                    el.style.height = `${Math.min(150, el.scrollHeight)}px`
                                }}
                                onKeyDown={handleComposerKey}
                            />
                            <div className="composer-foot">
                                <span className="composer-hint">
                                    <kbd>Enter</kbd> to send
                                    <span className="shift-hint">· <kbd>Shift+Enter</kbd> new line</span>
                                </span>
                                <span className={`char-count${question.length > 900 ? ' warn' : ''}`}>
                                    {question.length} / 1000
                                </span>
                                <button type="submit" className="send-btn" title="Send"
                                    disabled={!question.trim() || isChatting || isIndexing || !isSelectedRepoIndexed || isZeroFiles}>
                                    <ArrowUpIcon size={17} />
                                </button>
                            </div>
                        </form>
                        <p className="composer-note">Grounded answers with cited sources.</p>
                    </div>
                </div>
            </>
        )
    }

    function renderHome() {
        return (
            <div className="chat-scroll">
                <div className="chat-inner">
                    <div className="empty">
                        <div className="empty-mark">{'</>'}</div>
                        <h1>Chat with any repository</h1>
                        <p>Paste a public GitHub repo URL. DevPilot indexes its code so you can chat with it.</p>
                        {isCheckingAuth ? (
                            <div className="connecting">
                                <span className="spin" />
                                <p>Connecting…</p>
                            </div>
                        ) : user ? (
                            <div style={{ marginTop: 24 }}>
                                <button type="button" className="btn-primary" onClick={() => setAddOpen(true)}>
                                    <PlusIcon size={16} /> Add a repository
                                </button>
                            </div>
                        ) : (
                            <div style={{ marginTop: 24 }}>
                                <a className="btn-primary" style={{ textDecoration: 'none' }}
                                    href={`${API_BASE}/oauth2/authorization/github`}>
                                    <GithubIcon size={17} /> Login with GitHub
                                </a>
                                <p style={{ marginTop: 14, fontSize: 13.5 }}>
                                    Login to save repos and keep your chats private.
                                </p>
                            </div>
                        )}
                        {userCountLabel && (
                            <p className="home-user-count"><UsersIcon size={13} /> {userCountLabel}</p>
                        )}
                        {reposError && <p className="error-text">{reposError}</p>}
                    </div>
                </div>
            </div>
        )
    }

    function renderAbout() {
        return (
            <div className="chat-scroll">
                <div className="about-wrap">
                    <button type="button" className="back-btn"
                        onClick={() => setView(selectedRepoId ? 'chat' : 'home')}>
                        ← Back
                    </button>
                    <div className="about-card">
                        <h1>About DevPilot</h1>
                        <p>
                            DevPilot lets you chat with a GitHub repository. It reads the code, stores it
                            as searchable chunks, and answers questions using only that code — with the
                            source files shown for every answer.
                        </p>
                        <h2>How it works</h2>
                        <ol>
                            <li>Paste a public GitHub repo URL.</li>
                            <li>DevPilot indexes the useful code files.</li>
                            <li>Ask questions and get answers with sources.</li>
                        </ol>
                        <h2>Built with</h2>
                        <p>
                            Java, Spring Boot, Spring AI, PostgreSQL with pgvector, Google Gemini,
                            React, Vite, and Tailwind CSS.
                        </p>
                        <h2>Found a bug?</h2>
                        <p>
                            Tell us what went wrong or what you would like to see — it goes
                            straight to the developer.
                        </p>
                        <div style={{ marginTop: 14 }}>
                            <button type="button" className="btn-primary"
                                onClick={() => setFeedbackOpen(true)}>
                                <MessageIcon size={15} /> Report a bug / Feedback
                            </button>
                        </div>
                        <h2>Current limitation</h2>
                        <p>
                            Public repositories only for now. Indexing uses your GitHub sign-in token,
                            so large repos work, but very large repos take a few minutes because
                            embedding requests are batched.
                        </p>
                    </div>
                </div>
            </div>
        )
    }

    async function handleAddRepo(parsed) {
        let repo = repos.find((saved) => {
            const parts = repoParts(saved.githubUrl)
            return `${parts.owner}/${parts.name}`.toLowerCase()
                === `${parsed.owner}/${parsed.name}`.toLowerCase()
        })
        if (!repo) {
            const response = await apiFetch('/api/repos', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ githubUrl: parsed.url }),
            })
            const data = await response.json().catch(() => ({}))
            if (!response.ok) throw new Error(data.error || 'Could not add this repo.')
            repo = data
            setRepos((prev) => [...prev, repo])
        }
        const result = await runIndex(repo)
        await selectRepo(repo)
        if (result.fileCount === 0) {
            toast(`No code files found in ${parsed.name}`, true)
        } else {
            toast(`${parsed.name} is indexed · ${result.fileCount} files · ${result.chunkCount} chunks`)
        }
        return result
    }

    const paletteItems = [
        ...(user ? [{
            id: 'add', label: 'Add a repository', hint: 'action', icon: <PlusIcon size={14} />,
            run: () => setAddOpen(true),
        }] : []),
        ...(selectedRepo ? [{
            id: 'new-chat', label: `New chat in ${repoParts(selectedRepo.githubUrl).name}`,
            hint: 'action', icon: <MessageIcon size={14} />,
            run: () => { setView('chat'); startNewChat() },
        }] : []),
        {
            id: 'theme', label: 'Toggle dark mode', hint: 'action',
            icon: theme === 'dark' ? <SunIcon size={14} /> : <MoonIcon size={14} />,
            run: toggleTheme,
        },
        ...(user ? [{
            id: 'settings', label: 'Open settings', hint: 'action', icon: <GearIcon size={14} />,
            run: () => setSettingsOpen(true),
        }] : []),
        {
            id: 'about', label: 'About DevPilot', hint: 'action', icon: <BookIcon size={14} />,
            run: () => setView('about'),
        },
        {
            id: 'feedback', label: 'Report a bug / Feedback', hint: 'action',
            icon: <MessageIcon size={14} />,
            run: () => setFeedbackOpen(true),
        },
        ...repos.map((repo) => {
            const { owner, name } = repoParts(repo.githubUrl)
            return {
                id: `repo-${repo.id}`,
                label: `${owner}/${name}`,
                hint: repoStatus(repo).sub,
                icon: <BookIcon size={14} />,
                run: () => selectRepo(repo),
            }
        }),
        ...(selectedRepo ? chats.map((chat) => ({
            id: `chat-${chat.id}`,
            label: chat.title,
            hint: `chat in ${repoParts(selectedRepo.githubUrl).name}`,
            icon: <MessageIcon size={14} />,
            run: () => { setView('chat'); selectChat(chat) },
        })) : []),
    ]

    return (
        <div className="shell">
            {sidebarOpen && <div className="scrim" onClick={() => closeSidebarOnMobile()} />}
            {renderSidebar()}
            <div className="main">
                {renderTopbar()}
                {view === 'about'
                    ? renderAbout()
                    : view === 'chat' && selectedRepo
                        ? renderChatMain()
                        : renderHome()}
            </div>

            {addOpen && (
                <AddRepoModal
                    repos={repos}
                    indexing={indexing}
                    onClose={() => { if (!isIndexing) setAddOpen(false) }}
                    onAdd={handleAddRepo}
                />
            )}
            {settingsOpen && user && (
                <SettingsModal
                    user={user}
                    repoCount={repos.length}
                    onClose={() => setSettingsOpen(false)}
                    onLogout={handleLogout}
                    toast={toast}
                />
            )}
            {feedbackOpen && (
                <FeedbackModal
                    context={{
                        repo: selectedRepo
                            ? (() => { const parts = repoParts(selectedRepo.githubUrl); return `${parts.owner}/${parts.name}` })()
                            : 'none',
                        view,
                        login: user ? user.login : 'not logged in',
                        theme,
                    }}
                    onClose={() => { if (!feedbackBusy) setFeedbackOpen(false) }}
                    onBusyChange={setFeedbackBusy}
                    toast={toast}
                />
            )}
            {paletteOpen && (
                <CommandPalette items={paletteItems} onClose={() => setPaletteOpen(false)} />
            )}
            {drawer && (
                <SourceDrawer
                    source={drawer.source}
                    repo={drawer.repo}
                    onClose={() => setDrawer(null)}
                />
            )}

            <div className="toasts" aria-live="polite">
                {toasts.map((item) => (
                    <div key={item.id} className={`toast${item.isError ? ' error' : ''}`}>
                        <span className="t-icon">
                            {item.isError ? <AlertIcon size={15} /> : <CheckIcon size={15} />}
                        </span>
                        {item.text}
                    </div>
                ))}
            </div>
        </div>
    )
}

function AddRepoModal({ repos, indexing, onClose, onAdd }) {
    const [url, setUrl] = useState('')
    const [phase, setPhase] = useState('idle') // idle | working | error
    const [error, setError] = useState('')
    const inputRef = useRef(null)

    useEffect(() => { inputRef.current?.focus() }, [])

    const parsed = parseRepoUrl(url)
    const duplicate = parsed && repos.some((saved) => {
        const parts = repoParts(saved.githubUrl)
        return `${parts.owner}/${parts.name}`.toLowerCase()
            === `${parsed.owner}/${parsed.name}`.toLowerCase()
    })
    const touched = url.trim().length > 0
    const valid = Boolean(parsed)

    let message = 'Public repositories only. Indexing usually takes under a minute.'
    let messageClass = ''
    if (touched && !parsed) {
        message = "That doesn't look like a GitHub repo URL — expected github.com/owner/repository."
        messageClass = 'bad'
    } else if (duplicate) {
        message = `${parsed.owner}/${parsed.name} is already in your list — this will re-index it.`
        messageClass = 'bad'
    } else if (parsed) {
        message = `Ready to index ${parsed.owner}/${parsed.name}.`
        messageClass = 'good'
    }

    async function confirm() {
        if (!valid || phase === 'working') return
        setPhase('working')
        setError('')
        try {
            await onAdd(parsed)
            onClose()
        } catch (err) {
            setPhase('error')
            setError(err.message || 'Something went wrong.')
        }
    }

    return (
        <div className="overlay" onClick={onClose}>
            <div className="modal" role="dialog" aria-modal="true" aria-label="Add a repository"
                onClick={(event) => event.stopPropagation()}>
                <div className="modal-head">
                    <div>
                        <h2>{phase === 'working' && parsed
                            ? `Indexing ${parsed.owner}/${parsed.name}`
                            : 'Add a repository'}</h2>
                        <p className="modal-sub">
                            Paste a public GitHub repo URL. DevPilot indexes its code so you can chat with it.
                        </p>
                    </div>
                    <button type="button" className="icon-btn" title="Close" onClick={onClose}
                        disabled={phase === 'working'}>
                        <XIcon size={17} />
                    </button>
                </div>
                <div className="modal-body">
                    {phase === 'working' ? (
                        <IndexProgress
                            step={indexing ? indexing.step : 0}
                            detail={indexing ? indexing.detail : ''}
                        />
                    ) : (
                        <>
                            <label className="field-label" htmlFor="repo-url">GitHub repository URL</label>
                            <div className="field-wrap">
                                <input
                                    id="repo-url"
                                    ref={inputRef}
                                    className={`field-input${touched ? (valid ? ' good' : ' bad') : ''}`}
                                    type="text"
                                    value={url}
                                    placeholder="https://github.com/owner/repository"
                                    onChange={(event) => { setUrl(event.target.value); setPhase('idle') }}
                                    onKeyDown={(event) => { if (event.key === 'Enter') confirm() }}
                                />
                                {touched && (
                                    <span className={`field-icon ${valid ? 'good' : 'bad'}`}>
                                        {valid ? <CheckIcon size={16} /> : <AlertIcon size={16} />}
                                    </span>
                                )}
                            </div>
                            <p className={`field-msg ${messageClass}`}>{message}</p>
                            {phase === 'error' && <p className="field-msg bad">{error}</p>}
                            <div className="example-label">Try an example</div>
                            <div className="example-chips">
                                {EXAMPLES.map((example) => (
                                    <button key={example} type="button" className="example-chip"
                                        onClick={() => setUrl(`https://github.com/${example}`)}>
                                        {example}
                                    </button>
                                ))}
                            </div>
                        </>
                    )}
                </div>
                {phase !== 'working' && (
                    <div className="modal-foot">
                        <button type="button" className="btn" onClick={onClose}>Cancel</button>
                        <button type="button" className="btn-primary" disabled={!valid} onClick={confirm}>
                            {phase === 'error' ? 'Retry' : duplicate ? 'Re-index' : 'Add & index'}
                        </button>
                    </div>
                )}
            </div>
        </div>
    )
}

function SettingsModal({ user, repoCount, onClose, onLogout, toast }) {
    const [keyInput, setKeyInput] = useState(() => localStorage.getItem('devpilot.geminiApiKey') || '')
    const [showKey, setShowKey] = useState(false)
    const [hasSavedKey, setHasSavedKey] = useState(
        () => Boolean(localStorage.getItem('devpilot.geminiApiKey')))
    const [showGuide, setShowGuide] = useState(
        () => !localStorage.getItem('devpilot.geminiApiKey'))

    function save() {
        const key = keyInput.trim()
        if (key) localStorage.setItem('devpilot.geminiApiKey', key)
        else localStorage.removeItem('devpilot.geminiApiKey')
        toast('Settings saved')
        onClose()
    }

    function removeKey() {
        localStorage.removeItem('devpilot.geminiApiKey')
        setHasSavedKey(false)
        setKeyInput('')
        toast('Key removed')
    }

    return (
        <div className="overlay" onClick={onClose}>
            <div className="modal" role="dialog" aria-modal="true" aria-label="Settings"
                onClick={(event) => event.stopPropagation()}>
                <div className="modal-head">
                    <div>
                        <h2>Settings</h2>
                        <p className="modal-sub">
                            Your own Gemini key is used for indexing and chat, and stays in your browser.
                        </p>
                    </div>
                    <button type="button" className="icon-btn" title="Close" onClick={onClose}>
                        <XIcon size={17} />
                    </button>
                </div>
                <div className="modal-body">
                    <label className="field-label" htmlFor="gemini-key">Gemini API key</label>
                    <div className="key-row">
                        <div className="field-wrap">
                            <input
                                id="gemini-key"
                                className="field-input"
                                type={showKey ? 'text' : 'password'}
                                value={keyInput}
                                placeholder="Paste your key"
                                onChange={(event) => setKeyInput(event.target.value)}
                            />
                        </div>
                        <button type="button" className="btn" onClick={() => setShowKey((prev) => !prev)}>
                            {showKey ? 'Hide' : 'Show'}
                        </button>
                    </div>
                    <p className="hint">
                        {hasSavedKey
                            ? 'A key is saved in this browser. Indexing and chat use your quota.'
                            : 'No key saved — the shared server key will be used.'}{' '}
                        <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
                            Get a free key
                        </a>
                    </p>

                    <div className="key-guide">
                        <button type="button" className="key-guide-toggle"
                            aria-expanded={showGuide}
                            onClick={() => setShowGuide((prev) => !prev)}>
                            <span>How to create a free Gemini API key</span>
                            <span className="key-guide-chevron" aria-hidden="true">
                                {showGuide ? '▾' : '▸'}
                            </span>
                        </button>
                        {showGuide && (
                            <div className="key-guide-body">
                                <ol className="key-steps">
                                    <li>
                                        Open{' '}
                                        <a href="https://aistudio.google.com/apikey"
                                            target="_blank" rel="noreferrer">
                                            Google AI Studio
                                        </a>{' '}
                                        (opens in a new tab).
                                    </li>
                                    <li>Sign in with your Google account.</li>
                                    <li>Click <strong>Create API key</strong>.</li>
                                    <li>Copy the key.</li>
                                    <li>Paste it in the box above and click <strong>Save</strong>.</li>
                                </ol>
                                <p className="key-guide-note">
                                    It is free. Your key stays only in your browser —
                                    it is never shared or stored on our server.
                                </p>
                            </div>
                        )}
                    </div>

                    <div className="profile-mini">
                        <img className="avatar-img" src={user.avatarUrl} alt="" />
                        <span className="user-meta">
                            <span className="user-name" style={{ display: 'block' }}>{user.name || user.login}</span>
                            <span className="user-sub" style={{ display: 'block' }}>
                                @{user.login} · {repoCount} saved repo{repoCount === 1 ? '' : 's'}
                            </span>
                        </span>
                        {user.profileUrl && (
                            <a className="btn" href={user.profileUrl} target="_blank" rel="noreferrer">
                                GitHub profile
                            </a>
                        )}
                    </div>

                    <div className="shortcuts">
                        <h3>Keyboard shortcuts</h3>
                        <div className="shortcut-row"><span>Command palette</span><kbd>{MOD} K</kbd></div>
                        <div className="shortcut-row"><span>New chat</span><kbd>{MOD} Shift O</kbd></div>
                        <div className="shortcut-row"><span>Toggle dark mode</span><kbd>{MOD} Shift L</kbd></div>
                        <div className="shortcut-row"><span>Toggle sidebar</span><kbd>{MOD} B</kbd></div>
                        <div className="shortcut-row"><span>Close</span><kbd>Esc</kbd></div>
                    </div>
                </div>
                <div className="modal-foot">
                    {hasSavedKey && (
                        <button type="button" className="btn" onClick={removeKey}>Remove key</button>
                    )}
                    <button type="button" className="btn" onClick={onLogout}>Logout</button>
                    <button type="button" className="btn-primary" onClick={save}>Save</button>
                </div>
            </div>
        </div>
    )
}

function FeedbackModal({ context, onClose, onBusyChange, toast }) {
    const [type, setType] = useState('Bug report')
    const [email, setEmail] = useState('')
    const [message, setMessage] = useState('')
    const [phase, setPhase] = useState('idle') // idle | sending | success | error
    const [errors, setErrors] = useState({})
    const [submitError, setSubmitError] = useState('')
    const firstFieldRef = useRef(null)

    useEffect(() => { firstFieldRef.current?.focus() }, [])

    const busy = phase === 'sending'

    function validate() {
        const next = {}
        if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            next.email = 'That email does not look right — check it or leave it empty.'
        }
        if (message.trim().length < 10) {
            next.message = 'Please write a little more (at least 10 characters) so we can understand the issue.'
        }
        setErrors(next)
        return Object.keys(next).length === 0
    }

    async function submit() {
        if (busy || !validate()) return
        setPhase('sending')
        onBusyChange(true)
        setSubmitError('')
        const reporterEmail = email.trim()
        const timestamp = new Date().toISOString()
        const contextText = [
            `Repo: ${context.repo}`,
            `View: ${context.view}`,
            `GitHub login: ${context.login}`,
            `Page: ${window.location.href}`,
            `Theme: ${context.theme}`,
            `Time: ${timestamp}`,
            `Browser: ${navigator.userAgent}`,
        ].join('\n')
        try {
            const response = await fetch('https://api.web3forms.com/submit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    access_key: WEB3FORMS_ACCESS_KEY,
                    subject: `[DevPilot] ${type}`,
                    from_name: 'DevPilot Feedback',
                    ...(reporterEmail ? { email: reporterEmail, replyto: reporterEmail } : {}),
                    message: `${message.trim()}\n\n--- Context ---\n${contextText}`,
                    feedback_type: type,
                    repo: context.repo,
                    view: context.view,
                    github_user: context.login,
                    page_url: window.location.href,
                    theme: context.theme,
                    timestamp,
                    browser: navigator.userAgent,
                    botcheck: false,
                }),
            })
            const data = await response.json().catch(() => ({}))
            if (!response.ok || data.success !== true) {
                throw new Error(data.message || 'Sending failed. Please try again.')
            }
            setPhase('success')
            toast('Feedback sent — thank you!')
        } catch (err) {
            setPhase('error')
            setSubmitError(err.message || 'Sending failed. Check your connection and try again.')
        } finally {
            onBusyChange(false)
        }
    }

    return (
        <div className="overlay" onClick={() => { if (!busy) onClose() }}>
            <div className="modal" role="dialog" aria-modal="true" aria-label="Report a bug / Feedback"
                onClick={(event) => event.stopPropagation()}>
                <div className="modal-head">
                    <div>
                        <h2>Report a bug / Feedback</h2>
                        <p className="modal-sub">
                            Found a bug or have an idea? Tell us — it goes straight to the developer.
                        </p>
                    </div>
                    <button type="button" className="icon-btn" title="Close" onClick={onClose}
                        disabled={busy}>
                        <XIcon size={17} />
                    </button>
                </div>
                {phase === 'success' ? (
                    <>
                        <div className="modal-body">
                            <div className="feedback-success">
                                <span className="feedback-check"><CheckIcon size={26} /></span>
                                <h3>Thanks for telling us!</h3>
                                <p>
                                    Your report was sent to the developer. If you shared your
                                    email, we&apos;ll reply there after reviewing.
                                </p>
                            </div>
                        </div>
                        <div className="modal-foot">
                            <button type="button" className="btn-primary" onClick={onClose}>Close</button>
                        </div>
                    </>
                ) : (
                    <>
                        <div className="modal-body">
                            <div className="field-group">
                                <label className="field-label" htmlFor="feedback-type">Type</label>
                                <select id="feedback-type" ref={firstFieldRef} className="field-input field-select"
                                    value={type} disabled={busy}
                                    onChange={(event) => setType(event.target.value)}>
                                    <option>Bug report</option>
                                    <option>Feature request</option>
                                    <option>Other</option>
                                </select>
                            </div>
                            <div className="field-group">
                                <label className="field-label" htmlFor="feedback-email">Your email (optional)</label>
                                <input id="feedback-email" type="email"
                                    className={`field-input${errors.email ? ' bad' : ''}`}
                                    value={email} placeholder="you@example.com" disabled={busy}
                                    onChange={(event) => {
                                        setEmail(event.target.value)
                                        setErrors((prev) => ({ ...prev, email: undefined }))
                                    }} />
                                {errors.email
                                    ? <p className="field-msg bad">{errors.email}</p>
                                    : <p className="field-msg">Optional — only used to reply to you.</p>}
                            </div>
                            <div className="field-group">
                                <label className="field-label" htmlFor="feedback-message">Message</label>
                                <textarea id="feedback-message" rows={5} maxLength={2000}
                                    className={`field-input feedback-textarea${errors.message ? ' bad' : ''}`}
                                    value={message} disabled={busy}
                                    placeholder="What happened? Steps to reproduce help a lot."
                                    onChange={(event) => {
                                        setMessage(event.target.value)
                                        setErrors((prev) => ({ ...prev, message: undefined }))
                                    }} />
                                <div className="feedback-foot-row">
                                    {errors.message
                                        ? <p className="field-msg bad">{errors.message}</p>
                                        : <p className="field-msg">We automatically include the current repo and page.</p>}
                                    <span className="char-count">{message.length} / 2000</span>
                                </div>
                            </div>
                            {/* Honeypot: humans never see or fill this; bots do. */}
                            <input type="checkbox" name="botcheck" className="honeypot"
                                tabIndex={-1} autoComplete="off" aria-hidden="true" />
                            {phase === 'error' && <p className="field-msg bad">{submitError}</p>}
                        </div>
                        <div className="modal-foot">
                            <button type="button" className="btn" onClick={onClose} disabled={busy}>
                                Cancel
                            </button>
                            <button type="button" className="btn-primary" onClick={submit} disabled={busy}>
                                {busy ? 'Sending…' : phase === 'error' ? 'Retry' : 'Send feedback'}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    )
}

function CommandPalette({ items, onClose }) {
    const [query, setQuery] = useState('')
    const [index, setIndex] = useState(0)
    const inputRef = useRef(null)

    useEffect(() => { inputRef.current?.focus() }, [])

    const filtered = items.filter((item) =>
        `${item.label} ${item.hint}`.toLowerCase().includes(query.trim().toLowerCase()))
    const selected = Math.min(index, Math.max(0, filtered.length - 1))

    function choose(item) {
        onClose()
        item.run()
    }

    return (
        <div className="overlay" onClick={onClose}>
            <div className="modal palette" role="dialog" aria-modal="true" aria-label="Command palette"
                onClick={(event) => event.stopPropagation()}>
                <div className="palette-input-row">
                    <SearchIcon size={18} />
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        placeholder="Search repos, chats and actions…"
                        onChange={(event) => { setQuery(event.target.value); setIndex(0) }}
                        onKeyDown={(event) => {
                            if (event.key === 'ArrowDown') {
                                event.preventDefault()
                                setIndex((prev) => Math.min(filtered.length - 1, prev + 1))
                            } else if (event.key === 'ArrowUp') {
                                event.preventDefault()
                                setIndex((prev) => Math.max(0, prev - 1))
                            } else if (event.key === 'Enter' && filtered[selected]) {
                                choose(filtered[selected])
                            }
                        }}
                    />
                    <kbd>esc</kbd>
                </div>
                <div className="palette-list">
                    {filtered.length === 0 ? (
                        <p className="search-empty">Nothing matches &ldquo;{query.trim()}&rdquo;</p>
                    ) : (
                        filtered.map((item, i) => (
                            <button
                                key={item.id}
                                type="button"
                                className={`palette-item${i === selected ? ' selected' : ''}`}
                                onMouseEnter={() => setIndex(i)}
                                onClick={() => choose(item)}
                            >
                                <span className="p-icon">{item.icon}</span>
                                <span className="p-label">{item.label}</span>
                                <span className="p-hint">{item.hint}</span>
                            </button>
                        ))
                    )}
                </div>
                <div className="palette-foot">↑↓ navigate · Enter open · esc close</div>
            </div>
        </div>
    )
}

function SourceDrawer({ source, repo, onClose }) {
    const { owner, name } = repoParts(repo.githubUrl)
    const fileName = (source.filePath || '').split('/').pop()
    const encodedPath = (source.filePath || '').split('/').map(encodeURIComponent).join('/')
    const githubUrl = `https://github.com/${owner}/${name}/blob/HEAD/${encodedPath}`
    const [state, setState] = useState({ status: 'loading', text: '' })

    useEffect(() => {
        let cancelled = false
        async function load() {
            try {
                const response = await fetch(
                    `https://raw.githubusercontent.com/${owner}/${name}/HEAD/${encodedPath}`,
                )
                if (!response.ok) throw new Error('fetch failed')
                const text = await response.text()
                if (!cancelled) setState({ status: 'ready', text })
            } catch {
                if (!cancelled) setState({ status: 'error', text: '' })
            }
        }
        load()
        return () => { cancelled = true }
    }, [owner, name, encodedPath])

    const pct = typeof source.score === 'number'
        ? Math.max(0, Math.min(100, Math.round(source.score * 100)))
        : null
    const lines = state.text.split('\n')

    return (
        <>
            <div className="drawer-overlay" onClick={onClose} />
            <aside className="drawer" aria-label={`Source ${fileName}`}>
                <div className="drawer-head">
                    <div style={{ minWidth: 0 }}>
                        <h2>{fileName}</h2>
                        <p className="drawer-path">{source.filePath}</p>
                    </div>
                    <button type="button" className="icon-btn" title="Close" onClick={onClose}>
                        <XIcon size={17} />
                    </button>
                </div>
                <div className="drawer-body">
                    {pct !== null && <span className="match-pill">{pct}% match</span>}
                    {state.status === 'loading' && (
                        <div className="file-loading"><span className="spin" /> Loading file from GitHub…</div>
                    )}
                    {state.status === 'error' && (
                        <p className="drawer-note">
                            Could not load this file preview. You can still open it on GitHub below.
                        </p>
                    )}
                    {state.status === 'ready' && (
                        <div className="file-code">
                            <table>
                                <tbody>
                                    {lines.map((line, i) => {
                                        const lineNo = i + 1
                                        const highlighted = source.startLine
                                            && lineNo >= source.startLine
                                            && lineNo <= (source.endLine || source.startLine)
                                        return (
                                            <tr key={lineNo} className={highlighted ? 'hl' : ''}>
                                                <td className="gutter">{lineNo}</td>
                                                <td>{line || ' '}</td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                    <p className="drawer-note">
                        {source.startLine
                            ? `Highlighted lines ${source.startLine}${source.endLine && source.endLine !== source.startLine ? `–${source.endLine}` : ''} are the chunk DevPilot used for this answer.`
                            : 'This chunk was indexed before line ranges were saved, so no lines are highlighted. Re-index the repo to get highlights.'}
                    </p>
                    <a className="btn" href={githubUrl} target="_blank" rel="noreferrer">
                        <GithubIcon size={15} /> Open on GitHub
                    </a>
                </div>
            </aside>
        </>
    )
}

export default App

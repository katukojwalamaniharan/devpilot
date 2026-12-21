import { useEffect, useRef, useState } from 'react'

function repoParts(githubUrl) {
    const path = githubUrl.replace('https://github.com/', '')
    const [owner, name] = path.split('/')
    return { owner, name: name || path }
}

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8080'

const SUGGESTED_QUESTIONS = [
    'How does authentication work?',
    'Where is the main entry point?',
    'Explain the project structure',
    'How does indexing work?',
]

const THINKING_STEPS = [
    'Searching code chunks…',
    'Reading sources…',
    'Writing answer…',
]

const ADD_STEPS = ['Adding repo', 'Fetching files', 'Embedding chunks', 'Ready']

// A GitHub repo URL looks like github.com/owner/repo (scheme optional).
const GITHUB_REPO_PATTERN =
    /^(https?:\/\/)?(www\.)?github\.com\/[\w.-]+\/[\w.-]+?(\.git)?\/?$/i

function normalizeRepoUrl(value) {
    let url = value.trim().replace(/\/$/, '')
    if (url && !/^https?:\/\//i.test(url)) {
        url = `https://${url}`
    }
    return url
}

// Small inline SVG icons (stroke style, inherit currentColor).
function Icon({ children, className = 'h-4 w-4' }) {
    return (
        <svg
            className={className}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {children}
        </svg>
    )
}

const SearchIcon = ({ className }) => (
    <Icon className={className}>
        <circle cx="11" cy="11" r="7" />
        <path d="m21 21-4.3-4.3" />
    </Icon>
)

const MenuIcon = ({ className }) => (
    <Icon className={className}>
        <path d="M4 6h16M4 12h16M4 18h16" />
    </Icon>
)

const CloseIcon = ({ className }) => (
    <Icon className={className}>
        <path d="M18 6 6 18M6 6l12 12" />
    </Icon>
)

const SunIcon = ({ className }) => (
    <Icon className={className}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </Icon>
)

const MoonIcon = ({ className }) => (
    <Icon className={className}>
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
    </Icon>
)

const CopyIcon = ({ className }) => (
    <Icon className={className}>
        <rect x="9" y="9" width="12" height="12" rx="2" />
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </Icon>
)

const CheckIcon = ({ className }) => (
    <Icon className={className}>
        <path d="M20 6 9 17l-5-5" />
    </Icon>
)

const ExternalIcon = ({ className }) => (
    <Icon className={className}>
        <path d="M15 3h6v6M10 14 21 3M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5" />
    </Icon>
)

const SendIcon = ({ className }) => (
    <Icon className={className}>
        <path d="m22 2-7 20-4-9-9-4Z" />
        <path d="M22 2 11 13" />
    </Icon>
)

// Renders the AI answer's simple markdown: **bold**, `code`, bullets,
// numbered lists and headings. Plain text is shown as-is.
function renderInline(text, keyPrefix) {
    const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
    return parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={`${keyPrefix}-${i}`}>{part.slice(2, -2)}</strong>
        }
        if (part.startsWith('`') && part.endsWith('`') && part.length > 1) {
            return (
                <code
                    key={`${keyPrefix}-${i}`}
                    className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[0.85em] break-all dark:bg-zinc-800"
                >
                    {part.slice(1, -1)}
                </code>
            )
        }
        return part
    })
}

function FormattedText({ text }) {
    const lines = (text || '').split('\n')
    const blocks = []
    let list = null

    function flushList() {
        if (list) {
            blocks.push(list)
            list = null
        }
    }

    lines.forEach((rawLine, index) => {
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
        if (heading) {
            blocks.push({ type: 'h', text: heading[1], key: index })
        } else {
            blocks.push({ type: 'p', text: line, key: index })
        }
    })
    flushList()

    return (
        <div className="flex flex-col gap-2 text-sm leading-6">
            {blocks.map((block) => {
                if (block.type === 'ul' || block.type === 'ol') {
                    const ListTag = block.type
                    return (
                        <ListTag
                            key={block.key}
                            className={
                                block.type === 'ul'
                                    ? 'list-disc space-y-1 pl-5'
                                    : 'list-decimal space-y-1 pl-5'
                            }
                        >
                            {block.items.map((item, i) => (
                                <li key={i}>{renderInline(item, `${block.key}-${i}`)}</li>
                            ))}
                        </ListTag>
                    )
                }
                if (block.type === 'h') {
                    return (
                        <p key={block.key} className="font-semibold">
                            {renderInline(block.text, block.key)}
                        </p>
                    )
                }
                return <p key={block.key}>{renderInline(block.text, block.key)}</p>
            })}
        </div>
    )
}

// In production the frontend (Vercel) and backend (Render) are different
// domains, so the browser will not let this page read the backend's
// XSRF-TOKEN cookie. Fetch the token from the backend instead and keep
// it in memory for POST requests.
let cachedCsrfToken = null

async function csrfToken(forceRefresh = false) {
    if (cachedCsrfToken && !forceRefresh) {
        return cachedCsrfToken
    }
    try {
        const response = await fetch(`${API_BASE}/api/auth/csrf`, {
            credentials: 'include',
        })
        if (!response.ok) {
            return null
        }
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
        if (method !== 'GET' && token) {
            headers['X-XSRF-TOKEN'] = token
        }
        return fetch(`${API_BASE}${path}`, {
            ...options,
            method,
            headers,
            credentials: 'include',
        })
    }

    const token = method === 'GET' ? null : await csrfToken()
    const response = await send(token)

    // A 403 on a POST usually means the token rotated (for example after
    // login). The request was blocked before running, so fetch a fresh
    // token and retry once.
    if (method !== 'GET' && response.status === 403) {
        const freshToken = await csrfToken(true)
        if (freshToken && freshToken !== token) {
            return send(freshToken)
        }
    }

    return response
}

// Current time in ms, for the step indicators.
const nowMs = () => Date.now()

function readJsonStorage(key, fallback) {
    try {
        return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback))
    } catch {
        return fallback
    }
}

// Shared by the desktop sidebar and the mobile drawer. `onNavigate`
// closes the drawer after a tap; it is undefined on desktop.
function Sidebar({
    repos,
    filteredRepos,
    reposError,
    repoSearch,
    onRepoSearchChange,
    selectedRepoId,
    indexedRepoIds,
    repoCounts,
    chats,
    selectedChatId,
    isLoadingChats,
    user,
    onNewRepo,
    onSelectRepo,
    onNewChat,
    onSelectChat,
    onProfile,
    onAbout,
    onNavigate,
}) {
    const go = (action) => () => {
        action()
        onNavigate?.()
    }
    return (
        <>
            <button
                type="button"
                onClick={go(onNewRepo)}
                className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-3 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-700 active:scale-[0.98] dark:bg-blue-600 dark:hover:bg-blue-500"
            >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-base leading-none">
                    +
                </span>
                New repo
            </button>

            <div className="relative mb-4">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                    type="text"
                    value={repoSearch}
                    onChange={(event) => onRepoSearchChange(event.target.value)}
                    placeholder="Search repos…"
                    className="w-full rounded-xl border border-zinc-200 bg-white py-2 pr-3 pl-9 text-sm shadow-sm outline-none transition placeholder:text-zinc-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:placeholder:text-zinc-500"
                />
            </div>

            <h2 className="text-sm font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                Repositories
            </h2>

            {reposError ? (
                <p className="mt-3 text-sm text-red-600 dark:text-red-400">{reposError}</p>
            ) : repos.length === 0 ? (
                <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
                    {user
                        ? 'No repos yet. Add one to start.'
                        : 'Login to see your repos.'}
                </p>
            ) : filteredRepos.length === 0 ? (
                <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
                    No repos match “{repoSearch.trim()}”.
                </p>
            ) : (
                <div className="mt-3 flex min-h-0 flex-col gap-1 overflow-y-auto">
                    {filteredRepos.map((repo) => {
                        const { owner, name } = repoParts(repo.githubUrl)
                        const isSelected = selectedRepoId === repo.id
                        const isIndexed =
                            indexedRepoIds.includes(repo.id) ||
                            (isSelected && chats.length > 0)
                        const counts = repoCounts[repo.id]
                        return (
                            <div key={repo.id}>
                                <button
                                    type="button"
                                    title={repo.githubUrl}
                                    onClick={go(() => onSelectRepo(repo))}
                                    className={`w-full rounded-xl px-3 py-2.5 text-left transition ${
                                        isSelected
                                            ? 'bg-white text-zinc-900 shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:text-zinc-50 dark:ring-zinc-700'
                                            : 'text-zinc-700 hover:bg-white hover:shadow-sm dark:text-zinc-300 dark:hover:bg-zinc-900'
                                    }`}
                                >
                                    <span className="flex items-center gap-2">
                                        <span
                                            title={isIndexed ? 'Indexed' : 'Not indexed yet'}
                                            className={`h-2 w-2 shrink-0 rounded-full ${
                                                isIndexed
                                                    ? 'bg-green-500'
                                                    : 'bg-zinc-300 dark:bg-zinc-600'
                                            }`}
                                        />
                                        <span className="truncate text-sm font-medium">
                                            {name}
                                        </span>
                                    </span>
                                    <span className="mt-0.5 block truncate pl-4 text-xs text-zinc-500 dark:text-zinc-400">
                                        {owner}
                                        {counts &&
                                            ` · ${counts.fileCount} files · ${counts.chunkCount} chunks`}
                                    </span>
                                </button>
                                {isSelected && (
                                    <div className="mt-1 ml-3 flex flex-col gap-1 border-l border-zinc-300 pl-2 dark:border-zinc-700">
                                        <button
                                            type="button"
                                            onClick={go(onNewChat)}
                                            className={`rounded-md px-2 py-1 text-left text-xs font-medium ${
                                                selectedChatId === null
                                                    ? 'bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-50'
                                                    : 'text-zinc-600 hover:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800'
                                            }`}
                                        >
                                            + New chat
                                        </button>
                                        {isLoadingChats ? (
                                            <p className="px-2 py-1 text-xs text-zinc-500 dark:text-zinc-400">
                                                Loading chats...
                                            </p>
                                        ) : (
                                            chats.map((chat) => (
                                                <button
                                                    key={chat.id}
                                                    type="button"
                                                    title={chat.title}
                                                    onClick={go(() => onSelectChat(chat))}
                                                    className={`truncate rounded-md px-2 py-1 text-left text-xs ${
                                                        selectedChatId === chat.id
                                                            ? 'bg-zinc-200 font-medium text-zinc-900 dark:bg-zinc-800 dark:text-zinc-50'
                                                            : 'text-zinc-600 hover:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800'
                                                    }`}
                                                >
                                                    {chat.title}
                                                </button>
                                            ))
                                        )}
                                    </div>
                                )}
                            </div>
                        )
                    })}
                </div>
            )}

            <div className="mt-auto flex flex-col items-start gap-2 pt-4">
                {user && (
                    <button
                        type="button"
                        onClick={go(onProfile)}
                        className="text-left text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-50"
                    >
                        Profile &amp; Settings
                    </button>
                )}
                <button
                    type="button"
                    onClick={go(onAbout)}
                    className="text-left text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-50"
                >
                    About
                </button>
            </div>
        </>
    )
}

function App() {
    const [repos, setRepos] = useState([])
    const [selectedRepoId, setSelectedRepoId] = useState(null)
    const [reposError, setReposError] = useState('')
    const [repoSearch, setRepoSearch] = useState('')
    const [view, setView] = useState('add')
    const [repoUrl, setRepoUrl] = useState('')
    const [addStatus, setAddStatus] = useState('idle')
    const [addError, setAddError] = useState('')
    const [messages, setMessages] = useState([])
    const [chats, setChats] = useState([])
    const [selectedChatId, setSelectedChatId] = useState(null)
    const [isLoadingChats, setIsLoadingChats] = useState(false)
    const [question, setQuestion] = useState('')
    const [isChatting, setIsChatting] = useState(false)
    const [isIndexing, setIsIndexing] = useState(false)
    const [indexedRepoIds, setIndexedRepoIds] = useState(() =>
        readJsonStorage('devpilot.indexedRepoIds', []),
    )
    // File/chunk counts are only known when this browser ran the indexing
    // (the backend does not return them with the repo list), so they are
    // remembered locally per repo and never invented.
    const [repoCounts, setRepoCounts] = useState(() =>
        readJsonStorage('devpilot.repoCounts', {}),
    )
    const [chatError, setChatError] = useState('')
    const [user, setUser] = useState(null)
    const [geminiKeyInput, setGeminiKeyInput] = useState(
        () => localStorage.getItem('devpilot.geminiApiKey') || '',
    )
    const [geminiKeySaved, setGeminiKeySaved] = useState(false)
    const [isCheckingAuth, setIsCheckingAuth] = useState(true)
    const [theme, setTheme] = useState(() => {
        const saved = localStorage.getItem('devpilot.theme')
        if (saved === 'dark' || saved === 'light') return saved
        return window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
    })
    const [toasts, setToasts] = useState([])
    const [drawerOpen, setDrawerOpen] = useState(false)
    const [paletteOpen, setPaletteOpen] = useState(false)
    const [paletteQuery, setPaletteQuery] = useState('')
    const [paletteIndex, setPaletteIndex] = useState(0)
    const [copiedIndex, setCopiedIndex] = useState(null)
    // Timestamps drive the thinking / indexing step indicators while the
    // real request runs.
    const [chatStartedAt, setChatStartedAt] = useState(0)
    const [indexStartedAt, setIndexStartedAt] = useState(0)
    const [now, setNow] = useState(nowMs)
    const messagesEndRef = useRef(null)
    const selectRepoRef = useRef(null)
    const requestSeqRef = useRef(0)
    const composerRef = useRef(null)
    const paletteInputRef = useRef(null)
    const toastIdRef = useRef(0)

    function pushToast(message, type = 'success') {
        const id = ++toastIdRef.current
        setToasts((previous) => [...previous.slice(-2), { id, message, type }])
        window.setTimeout(() => {
            setToasts((previous) => previous.filter((toast) => toast.id !== id))
        }, 3600)
    }

    function toggleTheme() {
        setTheme((previous) => {
            const next = previous === 'dark' ? 'light' : 'dark'
            localStorage.setItem('devpilot.theme', next)
            return next
        })
    }

    useEffect(() => {
        document.documentElement.classList.toggle('dark', theme === 'dark')
    }, [theme])

    useEffect(() => {
        async function loadCurrentUserAndRepos() {
            try {
                const meResponse = await apiFetch('/api/auth/me')
                if (meResponse.status === 401) {
                    setUser(null)
                    return
                }
                if (!meResponse.ok) {
                    throw new Error('Could not check login')
                }

                const currentUser = await meResponse.json()
                setUser(currentUser)

                const response = await apiFetch('/api/repos')
                if (!response.ok) {
                    throw new Error('Could not load repos')
                }
                const data = await response.json()
                setRepos(data)

                const savedRepoId = Number(
                    localStorage.getItem('devpilot.selectedRepoId'),
                )
                const savedChatId = Number(
                    localStorage.getItem('devpilot.selectedChatId'),
                )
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

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages, isChatting, isIndexing])

    // Tick while a request runs so the step indicators can advance.
    const isBusy = addStatus !== 'idle'
    useEffect(() => {
        if (!isChatting && !isIndexing && !isBusy) return undefined
        const timer = window.setInterval(() => setNow(nowMs()), 400)
        return () => window.clearInterval(timer)
    }, [isChatting, isIndexing, isBusy])

    // Auto-grow the composer with its content, up to a cap.
    useEffect(() => {
        const textarea = composerRef.current
        if (!textarea) return
        textarea.style.height = 'auto'
        textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`
    }, [question, view])

    // Ctrl/⌘K opens the command palette from anywhere.
    useEffect(() => {
        function handleKeyDown(event) {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault()
                setPaletteQuery('')
                setPaletteIndex(0)
                setPaletteOpen((previous) => !previous)
            }
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [])

    useEffect(() => {
        if (paletteOpen) {
            paletteInputRef.current?.focus()
        }
    }, [paletteOpen])

    const selectedRepo = repos.find((repo) => repo.id === selectedRepoId)

    function markIndexed(repoId, result) {
        setIndexedRepoIds((previous) =>
            previous.includes(repoId) ? previous : [...previous, repoId],
        )
        if (result && result.fileCount != null && result.chunkCount != null) {
            setRepoCounts((previous) => ({
                ...previous,
                [repoId]: {
                    fileCount: result.fileCount,
                    chunkCount: result.chunkCount,
                },
            }))
        }
    }

    async function loadChats(repoId) {
        const response = await apiFetch(`/api/repos/${repoId}/chats`)
        if (!response.ok) {
            throw new Error('Could not load chats')
        }
        return response.json()
    }

    async function openChat(repoId, chat, seq = ++requestSeqRef.current) {
        setSelectedChatId(chat.id)
        localStorage.setItem('devpilot.selectedChatId', String(chat.id))
        setMessages([])
        setChatError('')
        const response = await apiFetch(
            `/api/repos/${repoId}/chats/${chat.id}/messages`,
        )
        if (!response.ok) {
            throw new Error('Could not load messages')
        }
        const data = await response.json()
        if (seq !== requestSeqRef.current) return
        setMessages(
            data.map((message) => ({
                role: message.role.toLowerCase(),
                content: message.content,
                sources: message.sources || [],
            })),
        )
    }

    async function selectRepo(repo, preferredChatId = null) {
        if (isIndexing) {
            return
        }
        const seq = ++requestSeqRef.current
        setSelectedRepoId(repo.id)
        localStorage.setItem('devpilot.selectedRepoId', String(repo.id))
        setView('chat')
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
            if (data.length > 0) {
                // Saved chats only exist after indexing, so this backfills
                // the Re-index label for repos indexed before this fix.
                markIndexed(repo.id)
            }
            const chatToOpen =
                data.find((chat) => chat.id === preferredChatId) || data[0]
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

    async function selectChat(chat) {
        if (!selectedRepoId || isChatting) {
            return
        }
        setView('chat')
        try {
            await openChat(selectedRepoId, chat)
        } catch {
            setChatError('Could not load messages. Is the backend running?')
        }
    }

    function startNewChat() {
        if (isChatting) {
            return
        }
        setSelectedChatId(null)
        localStorage.removeItem('devpilot.selectedChatId')
        setMessages([])
        setQuestion('')
        setChatError('')
        if (selectedRepoId) {
            setView('chat')
        }
    }

    useEffect(() => {
        selectRepoRef.current = selectRepo
    })

    function startNewRepo() {
        if (isIndexing) {
            return
        }
        setSelectedRepoId(null)
        setView('add')
        setRepoUrl('')
        setMessages([])
        setChats([])
        setSelectedChatId(null)
        localStorage.removeItem('devpilot.selectedRepoId')
        localStorage.removeItem('devpilot.selectedChatId')
        setAddError('')
    }

    async function handleAddAndIndex(event) {
        event.preventDefault()
        const url = normalizeRepoUrl(repoUrl)
        if (!url) {
            setAddError('Enter a GitHub repository URL.')
            return
        }
        if (!GITHUB_REPO_PATTERN.test(repoUrl.trim())) {
            setAddError('That does not look like a GitHub repo URL. Use https://github.com/owner/repo.')
            return
        }

        setAddError('')

        try {
            const normalize = (value) =>
                value.trim().replace(/\/$/, '').replace(/\.git$/i, '').toLowerCase()
            let repo = repos.find(
                (saved) => normalize(saved.githubUrl) === normalize(url),
            )
            if (repo && indexedRepoIds.includes(repo.id)) {
                setRepoUrl('')
                await selectRepo(repo)
                return
            }

            if (!repo) {
                setAddStatus('adding')
                const response = await apiFetch('/api/repos', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ githubUrl: url }),
                })
                const data = await response.json().catch(() => ({}))
                if (!response.ok) {
                    throw new Error(data.error || 'Could not add this repo.')
                }
                repo = data
                setRepos((previous) => [...previous, repo])
            }

            setSelectedRepoId(repo.id)
            localStorage.setItem('devpilot.selectedRepoId', String(repo.id))
            localStorage.removeItem('devpilot.selectedChatId')
            setChats([])
            setSelectedChatId(null)
            setIndexStartedAt(nowMs())
            setNow(nowMs())
            setAddStatus('indexing')

            const indexResponse = await apiFetch(
                `/api/repos/${repo.id}/index`,
                { method: 'POST' },
            )
            if (!indexResponse.ok) {
                const errorData = await indexResponse.json().catch(() => ({}))
                throw new Error(
                    errorData.error || 'Repo saved, but indexing failed.',
                )
            }
            const result = await indexResponse.json()
            markIndexed(repo.id, result)

            setRepoUrl('')
            setMessages([
                {
                    role: 'assistant',
                    content: `Indexed ${result.fileCount} files into ${result.chunkCount} chunks. Ask me anything about this repo.`,
                    sources: [],
                },
            ])
            setAddStatus('ready')
            pushToast(
                `Indexed ${repoParts(repo.githubUrl).name}: ${result.fileCount} files, ${result.chunkCount} chunks`,
            )
            // Let the "Ready" step show briefly before opening the chat.
            await new Promise((resolve) => window.setTimeout(resolve, 900))
            setView('chat')
        } catch (error) {
            const message = error.message || 'Something went wrong.'
            setAddError(message)
            pushToast(message, 'error')
        } finally {
            setAddStatus('idle')
        }
    }

    async function handleIndexSelected() {
        if (!selectedRepoId || isIndexing) {
            return
        }

        setChatError('')
        setIndexStartedAt(nowMs())
        setNow(nowMs())
        setIsIndexing(true)

        try {
            const response = await apiFetch(
                `/api/repos/${selectedRepoId}/index`,
                { method: 'POST' },
            )
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}))
                throw new Error(errorData.error || 'Indexing failed.')
            }
            const result = await response.json()
            markIndexed(selectedRepoId, result)
            pushToast(
                `Indexed ${result.fileCount} files into ${result.chunkCount} chunks`,
            )

            setMessages((previous) => [
                ...previous,
                {
                    role: 'assistant',
                    content: `Indexed ${result.fileCount} files into ${result.chunkCount} chunks. Ask me anything about this repo.`,
                    sources: [],
                },
            ])
        } catch (error) {
            const message = error.message || 'Something went wrong.'
            setChatError(message)
            pushToast(message, 'error')
        } finally {
            setIsIndexing(false)
        }
    }

    async function handleAsk(event, presetQuestion) {
        event?.preventDefault()
        const text = (presetQuestion ?? question).trim()
        if (!text || !selectedRepoId || isChatting) {
            return
        }

        setChatError('')
        setQuestion('')
        setMessages((previous) => [
            ...previous,
            { role: 'user', content: text, sources: [] },
        ])
        setChatStartedAt(nowMs())
        setNow(nowMs())
        setIsChatting(true)

        try {
            const response = await apiFetch(
                `/api/repos/${selectedRepoId}/chat`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ question: text, chatId: selectedChatId }),
                },
            )
            const data = await response.json().catch(() => ({}))
            if (!response.ok) {
                throw new Error(data.error || 'Chat failed. Check the backend log.')
            }

            setMessages((previous) => [
                ...previous,
                { role: 'assistant', content: data.answer, sources: data.sources },
            ])
            if (data.chatId) {
                setSelectedChatId(data.chatId)
                localStorage.setItem('devpilot.selectedChatId', String(data.chatId))
                const updatedChats = await loadChats(selectedRepoId).catch(() => null)
                if (updatedChats) {
                    setChats(updatedChats)
                }
            }
        } catch (error) {
            const message = error.message || 'Something went wrong.'
            setChatError(message)
            pushToast(message, 'error')
            setQuestion(text)
        } finally {
            setIsChatting(false)
        }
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
            localStorage.removeItem('devpilot.selectedRepoId')
            localStorage.removeItem('devpilot.selectedChatId')
            setView('add')
            setReposError('')
            setDrawerOpen(false)
        }
    }

    async function copyAnswer(message, index) {
        try {
            await navigator.clipboard.writeText(message.content)
            setCopiedIndex(index)
            pushToast('Copied to clipboard')
            window.setTimeout(() => setCopiedIndex(null), 2000)
        } catch {
            pushToast('Could not copy. Your browser blocked clipboard access.', 'error')
        }
    }

    useEffect(() => {
        localStorage.setItem('devpilot.indexedRepoIds', JSON.stringify(indexedRepoIds))
    }, [indexedRepoIds])

    useEffect(() => {
        localStorage.setItem('devpilot.repoCounts', JSON.stringify(repoCounts))
    }, [repoCounts])

    const isSelectedRepoIndexed =
        indexedRepoIds.includes(selectedRepoId) || chats.length > 0

    const filteredRepos = repos.filter((repo) => {
        const query = repoSearch.trim().toLowerCase()
        if (!query) return true
        const { owner, name } = repoParts(repo.githubUrl)
        return (
            name.toLowerCase().includes(query) ||
            (owner || '').toLowerCase().includes(query)
        )
    })

    // Thinking steps advance on a timer while the real chat request runs.
    const chatElapsed = now - chatStartedAt
    const thinkingStep = chatElapsed < 1400 ? 0 : chatElapsed < 3400 ? 1 : 2

    // Add-repo progress: real phases, with the indexing phase split into
    // fetching / embedding sub-steps on a timer (the backend reports no
    // intermediate progress).
    const indexElapsed = now - indexStartedAt
    const addStep =
        addStatus === 'adding'
            ? 0
            : addStatus === 'indexing'
              ? indexElapsed < 5000
                  ? 1
                  : 2
              : addStatus === 'ready'
                ? 3
                : -1
    const reindexStep = indexElapsed < 5000 ? 'Fetching files…' : 'Embedding chunks…'

    const trimmedRepoUrl = repoUrl.trim()
    const repoUrlState = !trimmedRepoUrl
        ? 'empty'
        : GITHUB_REPO_PATTERN.test(trimmedRepoUrl)
          ? 'valid'
          : 'invalid'

    // Command palette items: actions first, then repos, then this repo's chats.
    const paletteItems = [
        { id: 'action-new-repo', label: 'New repo', hint: 'Action', run: startNewRepo },
        ...(selectedRepoId
            ? [{ id: 'action-new-chat', label: 'New chat', hint: 'Action', run: startNewChat }]
            : []),
        ...(user
            ? [{ id: 'action-profile', label: 'Profile & Settings', hint: 'Action', run: () => setView('profile') }]
            : []),
        { id: 'action-about', label: 'About DevPilot', hint: 'Action', run: () => setView('about') },
        {
            id: 'action-theme',
            label: theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode',
            hint: 'Action',
            run: toggleTheme,
        },
        ...repos.map((repo) => {
            const { owner, name } = repoParts(repo.githubUrl)
            return {
                id: `repo-${repo.id}`,
                label: name,
                hint: `Repository · ${owner}`,
                run: () => selectRepo(repo),
            }
        }),
        ...chats.map((chat) => ({
            id: `chat-${chat.id}`,
            label: chat.title,
            hint: 'Chat',
            run: () => selectChat(chat),
        })),
    ].filter((item) => {
        const query = paletteQuery.trim().toLowerCase()
        if (!query) return true
        return (
            item.label.toLowerCase().includes(query) ||
            item.hint.toLowerCase().includes(query)
        )
    })

    function runPaletteItem(item) {
        setPaletteOpen(false)
        setDrawerOpen(false)
        item.run()
    }

    function handlePaletteKeyDown(event) {
        if (event.key === 'ArrowDown') {
            event.preventDefault()
            setPaletteIndex((previous) =>
                Math.min(previous + 1, paletteItems.length - 1),
            )
        } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            setPaletteIndex((previous) => Math.max(previous - 1, 0))
        } else if (event.key === 'Enter') {
            event.preventDefault()
            const item = paletteItems[paletteIndex]
            if (item) runPaletteItem(item)
        } else if (event.key === 'Escape') {
            setPaletteOpen(false)
        }
    }

    return (
        <div className="flex h-screen flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
            <header className="flex h-14 items-center justify-between border-b border-zinc-200/70 bg-white px-4 shadow-[0_1px_0_rgba(0,0,0,0.02)] dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        aria-label="Open menu"
                        onClick={() => setDrawerOpen(true)}
                        className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 md:hidden dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
                    >
                        <MenuIcon className="h-5 w-5" />
                    </button>
                    <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-900 font-mono text-sm font-bold text-white shadow-sm dark:bg-blue-600">
                        {'</>'}
                        <span className="absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full bg-orange-500 ring-2 ring-white dark:ring-zinc-900" />
                    </span>
                    <span className="leading-tight">
                        <span className="block text-lg font-semibold">DevPilot</span>
                        <span className="hidden text-xs text-zinc-500 sm:block dark:text-zinc-400">
                            Chat with any repository
                        </span>
                    </span>
                </div>
                <div className="flex items-center gap-2 sm:gap-3">
                    <button
                        type="button"
                        onClick={() => {
                            setPaletteQuery('')
                            setPaletteIndex(0)
                            setPaletteOpen(true)
                        }}
                        className="hidden items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-500 transition hover:border-zinc-300 hover:text-zinc-700 sm:flex dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                    >
                        <SearchIcon className="h-3.5 w-3.5" />
                        Search
                        <kbd className="rounded border border-zinc-300 bg-white px-1 font-sans text-[10px] dark:border-zinc-600 dark:bg-zinc-900">
                            Ctrl K
                        </kbd>
                    </button>
                    <button
                        type="button"
                        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                        title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                        onClick={toggleTheme}
                        className="rounded-lg p-2 text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
                    >
                        {theme === 'dark' ? (
                            <SunIcon className="h-5 w-5" />
                        ) : (
                            <MoonIcon className="h-5 w-5" />
                        )}
                    </button>
                    {user ? (
                        <>
                            <button
                                type="button"
                                onClick={() => setView('profile')}
                                className="flex items-center gap-2 text-sm text-zinc-700 hover:text-zinc-900 dark:text-zinc-200 dark:hover:text-zinc-50"
                            >
                                <img
                                    src={user.avatarUrl}
                                    alt=""
                                    className="h-7 w-7 rounded-full"
                                />
                                <span className="hidden sm:block">{user.login}</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-50"
                            >
                                Logout
                            </button>
                        </>
                    ) : (
                        !isCheckingAuth && (
                            <a
                                href={`${API_BASE}/oauth2/authorization/github`}
                                className="rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-blue-600 dark:hover:bg-blue-500"
                            >
                                Login with GitHub
                            </a>
                        )
                    )}
                </div>
            </header>

            {/* Mobile drawer sidebar (replaces the old select dropdowns). */}
            <div
                aria-hidden={!drawerOpen}
                onClick={() => setDrawerOpen(false)}
                className={`fixed inset-0 z-40 bg-black/40 transition-opacity md:hidden ${
                    drawerOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
                }`}
            />
            <aside
                className={`fixed top-0 left-0 z-50 flex h-full w-72 flex-col bg-zinc-50 p-4 shadow-xl transition-transform md:hidden dark:bg-zinc-950 ${
                    drawerOpen ? 'translate-x-0' : '-translate-x-full'
                }`}
            >
                <div className="mb-3 flex items-center justify-between">
                    <span className="flex items-center gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 font-mono text-xs font-bold text-white dark:bg-blue-600">
                            {'</>'}
                        </span>
                        <span className="font-semibold">DevPilot</span>
                    </span>
                    <button
                        type="button"
                        aria-label="Close menu"
                        onClick={() => setDrawerOpen(false)}
                        className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
                    >
                        <CloseIcon className="h-5 w-5" />
                    </button>
                </div>
                <Sidebar
                        repos={repos}
                        filteredRepos={filteredRepos}
                        reposError={reposError}
                        repoSearch={repoSearch}
                        onRepoSearchChange={setRepoSearch}
                        selectedRepoId={selectedRepoId}
                        indexedRepoIds={indexedRepoIds}
                        repoCounts={repoCounts}
                        chats={chats}
                        selectedChatId={selectedChatId}
                        isLoadingChats={isLoadingChats}
                        user={user}
                        onNewRepo={startNewRepo}
                        onSelectRepo={selectRepo}
                        onNewChat={startNewChat}
                        onSelectChat={selectChat}
                        onProfile={() => setView('profile')}
                        onAbout={() => setView('about')}
                        onNavigate={() => setDrawerOpen(false)}
                    />
            </aside>

            <div className="flex min-h-0 flex-1">
                <aside className="hidden w-72 flex-col border-r border-zinc-200/70 bg-zinc-50 p-4 md:flex dark:border-zinc-800 dark:bg-zinc-950">
                    <Sidebar
                        repos={repos}
                        filteredRepos={filteredRepos}
                        reposError={reposError}
                        repoSearch={repoSearch}
                        onRepoSearchChange={setRepoSearch}
                        selectedRepoId={selectedRepoId}
                        indexedRepoIds={indexedRepoIds}
                        repoCounts={repoCounts}
                        chats={chats}
                        selectedChatId={selectedChatId}
                        isLoadingChats={isLoadingChats}
                        user={user}
                        onNewRepo={startNewRepo}
                        onSelectRepo={selectRepo}
                        onNewChat={startNewChat}
                        onSelectChat={selectChat}
                        onProfile={() => setView('profile')}
                        onAbout={() => setView('about')}
                    />
                </aside>

                {view === 'add' ? (
                    <main className="flex flex-1 items-center justify-center p-6">
                        <div className="w-full max-w-2xl">
                            <h1 className="text-center text-3xl font-semibold">
                                Chat with any repository
                            </h1>
                            <p className="mt-2 text-center text-zinc-500 dark:text-zinc-400">
                                Paste a GitHub repo URL. DevPilot indexes it, then answers
                                questions with sources.
                            </p>

                            {isCheckingAuth ? (
                                <div className="mt-6 flex flex-col items-center gap-2 text-center text-zinc-500 dark:text-zinc-400">
                                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900 dark:border-zinc-700 dark:border-t-zinc-100" />
                                    <p>Connecting…</p>
                                </div>
                            ) : !user ? (
                                <div className="mt-6 text-center">
                                    <a
                                        href={`${API_BASE}/oauth2/authorization/github`}
                                        className="inline-block rounded-full bg-zinc-900 px-6 py-3 font-medium text-white shadow-sm transition hover:bg-zinc-700 active:scale-[0.98] dark:bg-blue-600 dark:hover:bg-blue-500"
                                    >
                                        Login with GitHub
                                    </a>
                                    <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
                                        Login to save repos and keep your chats private.
                                    </p>
                                </div>
                            ) : (
                                <>
                                    <form
                                        onSubmit={handleAddAndIndex}
                                        className="mt-6 flex flex-col gap-2 sm:flex-row"
                                    >
                                        <input
                                            type="text"
                                            inputMode="url"
                                            value={repoUrl}
                                            onChange={(event) => setRepoUrl(event.target.value)}
                                            placeholder="https://github.com/owner/repo"
                                            disabled={isBusy}
                                            className={`flex-1 rounded-full border bg-white px-5 py-3 shadow-sm outline-none transition disabled:opacity-60 dark:bg-zinc-900 ${
                                                repoUrlState === 'invalid'
                                                    ? 'border-red-300 focus:border-red-400 focus:ring-2 focus:ring-red-500/20 dark:border-red-800'
                                                    : repoUrlState === 'valid'
                                                      ? 'border-green-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/20 dark:border-green-800'
                                                      : 'border-zinc-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700'
                                            }`}
                                        />
                                        <button
                                            type="submit"
                                            disabled={isBusy}
                                            className="rounded-full bg-zinc-900 px-6 py-3 font-medium text-white shadow-sm transition hover:bg-zinc-700 active:scale-[0.98] disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
                                        >
                                            {addStatus === 'adding'
                                                ? 'Adding...'
                                                : addStatus === 'indexing'
                                                  ? 'Indexing...'
                                                  : addStatus === 'ready'
                                                    ? 'Ready'
                                                    : 'Add & Index'}
                                        </button>
                                    </form>

                                    {repoUrlState === 'valid' && !isBusy && (
                                        <p className="mt-2 flex items-center gap-1.5 text-sm text-green-700 dark:text-green-400">
                                            <CheckIcon className="h-4 w-4" />
                                            Looks like a valid GitHub repo URL.
                                        </p>
                                    )}
                                    {repoUrlState === 'invalid' && !isBusy && (
                                        <p className="mt-2 text-sm text-red-600 dark:text-red-400">
                                            Enter a URL like https://github.com/owner/repo
                                        </p>
                                    )}

                                    {isBusy && (
                                        <ol className="mx-auto mt-6 flex max-w-md flex-col gap-2.5">
                                            {ADD_STEPS.map((step, stepIndex) => {
                                                const state =
                                                    stepIndex < addStep
                                                        ? 'done'
                                                        : stepIndex === addStep
                                                          ? addStatus === 'ready'
                                                              ? 'done'
                                                              : 'active'
                                                          : 'pending'
                                                return (
                                                    <li
                                                        key={step}
                                                        className={`flex items-center gap-3 text-sm ${
                                                            state === 'pending'
                                                                ? 'text-zinc-400 dark:text-zinc-500'
                                                                : 'text-zinc-800 dark:text-zinc-100'
                                                        }`}
                                                    >
                                                        {state === 'done' ? (
                                                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-green-500 text-white">
                                                                <CheckIcon className="h-3 w-3" />
                                                            </span>
                                                        ) : state === 'active' ? (
                                                            <span className="h-5 w-5 animate-spin rounded-full border-2 border-zinc-300 border-t-blue-600 dark:border-zinc-700 dark:border-t-blue-400" />
                                                        ) : (
                                                            <span className="h-5 w-5 rounded-full border-2 border-zinc-200 dark:border-zinc-700" />
                                                        )}
                                                        <span
                                                            className={
                                                                state === 'active'
                                                                    ? 'font-medium'
                                                                    : ''
                                                            }
                                                        >
                                                            {step}
                                                            {state === 'active' ? '…' : ''}
                                                        </span>
                                                    </li>
                                                )
                                            })}
                                        </ol>
                                    )}
                                </>
                            )}

                            {addError && (
                                <p className="mt-3 text-center text-sm text-red-600 dark:text-red-400">
                                    {addError}
                                </p>
                            )}
                        </div>
                    </main>
                ) : view === 'profile' && user ? (
                    <main className="flex-1 overflow-y-auto p-6">
                        <div className="mx-auto max-w-2xl">
                            <button
                                type="button"
                                onClick={() => setView(selectedRepoId ? 'chat' : 'add')}
                                className="text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-50"
                            >
                                ← Back
                            </button>

                            <div className="mt-6 flex items-center gap-4">
                                <img
                                    src={user.avatarUrl}
                                    alt=""
                                    className="h-16 w-16 rounded-full"
                                />
                                <div>
                                    <h1 className="text-2xl font-semibold">
                                        {user.name || user.login}
                                    </h1>
                                    <p className="text-zinc-500 dark:text-zinc-400">@{user.login}</p>
                                </div>
                            </div>

                            <h2 className="mt-10 font-semibold">Profile</h2>
                            <dl className="mt-3 flex flex-col gap-2 text-sm text-zinc-600 dark:text-zinc-300">
                                <div className="flex justify-between border-b border-zinc-200 py-2 dark:border-zinc-800">
                                    <dt>GitHub username</dt>
                                    <dd className="font-medium text-zinc-900 dark:text-zinc-50">{user.login}</dd>
                                </div>
                                <div className="flex justify-between border-b border-zinc-200 py-2 dark:border-zinc-800">
                                    <dt>Saved repos</dt>
                                    <dd className="font-medium text-zinc-900 dark:text-zinc-50">{repos.length}</dd>
                                </div>
                                <div className="flex justify-between border-b border-zinc-200 py-2 dark:border-zinc-800">
                                    <dt>GitHub profile</dt>
                                    <dd>
                                        <a
                                            href={user.profileUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="font-medium text-zinc-900 underline dark:text-zinc-50"
                                        >
                                            Open on GitHub
                                        </a>
                                    </dd>
                                </div>
                            </dl>

                            <h2 className="mt-10 font-semibold">Settings</h2>

                            <div className="mt-4 flex items-center justify-between border-b border-zinc-200 py-3 dark:border-zinc-800">
                                <div>
                                    <p className="text-sm font-semibold">Appearance</p>
                                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                                        {theme === 'dark' ? 'Dark mode is on.' : 'Light mode is on.'}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={toggleTheme}
                                    className="flex items-center gap-2 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                                >
                                    {theme === 'dark' ? (
                                        <SunIcon className="h-4 w-4" />
                                    ) : (
                                        <MoonIcon className="h-4 w-4" />
                                    )}
                                    {theme === 'dark' ? 'Light' : 'Dark'}
                                </button>
                            </div>

                            <h3 className="mt-6 text-sm font-semibold">
                                Your Gemini API key (optional)
                            </h3>
                            <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                                Add your own free Gemini key so indexing and chat
                                use your quota. It is stored only in this browser,
                                never on our server.{' '}
                                <a
                                    href="https://aistudio.google.com/apikey"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-medium text-zinc-900 underline dark:text-zinc-50"
                                >
                                    Get a free key
                                </a>
                            </p>
                            <div className="mt-3 flex gap-2">
                                <input
                                    type="password"
                                    value={geminiKeyInput}
                                    onChange={(event) => {
                                        setGeminiKeyInput(event.target.value)
                                        setGeminiKeySaved(false)
                                    }}
                                    placeholder="Paste Gemini API key"
                                    className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700 dark:bg-zinc-900"
                                />
                                <button
                                    type="button"
                                    onClick={() => {
                                        const key = geminiKeyInput.trim()
                                        if (key) {
                                            localStorage.setItem('devpilot.geminiApiKey', key)
                                            pushToast('Gemini key saved in this browser')
                                        } else {
                                            localStorage.removeItem('devpilot.geminiApiKey')
                                            pushToast('Gemini key removed from this browser')
                                        }
                                        setGeminiKeySaved(true)
                                    }}
                                    className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-blue-600 dark:hover:bg-blue-500"
                                >
                                    Save
                                </button>
                            </div>
                            {geminiKeySaved && (
                                <p className="mt-2 text-sm text-green-700 dark:text-green-400">
                                    Saved in this browser.
                                </p>
                            )}

                            <p className="mt-6 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                                DevPilot is connected to GitHub with basic profile
                                permission only.
                            </p>
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="mt-4 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                            >
                                Logout from DevPilot
                            </button>
                        </div>
                    </main>
                ) : view === 'about' ? (
                    <main className="flex-1 overflow-y-auto p-6">
                        <div className="mx-auto max-w-2xl">
                            <button
                                type="button"
                                onClick={() => setView(selectedRepoId ? 'chat' : 'add')}
                                className="text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-50"
                            >
                                ← Back
                            </button>

                            <h1 className="mt-4 text-3xl font-semibold">About DevPilot</h1>
                            <p className="mt-3 leading-7 text-zinc-600 dark:text-zinc-300">
                                DevPilot lets you chat with a GitHub repository. It reads the
                                code, stores it as searchable chunks, and answers questions
                                using only that code — with the source files shown for every
                                answer.
                            </p>

                            <h2 className="mt-8 font-semibold">How it works</h2>
                            <ol className="mt-3 flex flex-col gap-2 text-zinc-600 dark:text-zinc-300">
                                <li>1. Paste a public GitHub repo URL.</li>
                                <li>2. DevPilot indexes the useful code files.</li>
                                <li>3. Ask questions and get answers with sources.</li>
                            </ol>

                            <h2 className="mt-8 font-semibold">Built with</h2>
                            <p className="mt-3 leading-7 text-zinc-600 dark:text-zinc-300">
                                Java, Spring Boot, Spring AI, PostgreSQL with pgvector,
                                Google Gemini, React, Vite, and Tailwind CSS.
                            </p>

                            <h2 className="mt-8 font-semibold">Current limitation</h2>
                            <p className="mt-3 leading-7 text-zinc-600 dark:text-zinc-300">
                                Public repositories only for now. Indexing uses your
                                GitHub sign-in token, so large repos work, but very
                                large repos take a few minutes because embedding
                                requests are batched.
                            </p>
                        </div>
                    </main>
                ) : (

                    <main className="flex min-w-0 flex-1 flex-col">
                        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 bg-white px-6 py-4 dark:border-zinc-800 dark:bg-zinc-900">
                            <div className="min-w-0">
                                <h1 className="flex items-center gap-2 truncate font-semibold">
                                    <span
                                        title={isSelectedRepoIndexed ? 'Indexed' : 'Not indexed yet'}
                                        className={`h-2 w-2 shrink-0 rounded-full ${
                                            isSelectedRepoIndexed
                                                ? 'bg-green-500'
                                                : 'bg-zinc-300 dark:bg-zinc-600'
                                        }`}
                                    />
                                    <span className="truncate">
                                        {selectedRepo
                                            ? repoParts(selectedRepo.githubUrl).name
                                            : 'Repository'}
                                    </span>
                                </h1>
                                <p className="truncate text-sm text-zinc-500 dark:text-zinc-400">
                                    {selectedRepo?.githubUrl}
                                    {selectedRepo && repoCounts[selectedRepo.id] &&
                                        ` · ${repoCounts[selectedRepo.id].fileCount} files · ${repoCounts[selectedRepo.id].chunkCount} chunks`}
                                </p>
                            </div>
                            <div className="flex shrink-0 gap-2">
                                <button
                                    type="button"
                                    onClick={handleIndexSelected}
                                    disabled={isIndexing || isChatting}
                                    className="shrink-0 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-800"
                                >
                                    {isIndexing
                                        ? 'Indexing...'
                                        : isSelectedRepoIndexed
                                            ? 'Re-index repo'
                                            : 'Index repo'}
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto bg-zinc-50/60 px-6 py-6 dark:bg-zinc-950">
                            <div className="mx-auto flex max-w-3xl flex-col gap-4">
                                {messages.length === 0 &&
                                    (isLoadingChats ? (
                                        <p className="text-center text-zinc-500 dark:text-zinc-400">
                                            Loading saved chats...
                                        </p>
                                    ) : !isSelectedRepoIndexed ? (
                                        <div className="mx-auto max-w-md rounded-2xl border border-zinc-200 bg-white p-5 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                                            <p className="font-medium">Index this repo first</p>
                                            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                                                DevPilot reads the code once, then answers
                                                questions with sources.
                                            </p>
                                            <button
                                                type="button"
                                                onClick={handleIndexSelected}
                                                disabled={isIndexing}
                                                className="mt-4 rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-700 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
                                            >
                                                {isIndexing ? 'Indexing...' : 'Index repo'}
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="mx-auto w-full max-w-xl text-center">
                                            <p className="text-zinc-500 dark:text-zinc-400">
                                                Ask a question about this repo.
                                            </p>
                                            <div className="mt-4 flex flex-wrap justify-center gap-2">
                                                {SUGGESTED_QUESTIONS.map((suggestion) => (
                                                    <button
                                                        key={suggestion}
                                                        type="button"
                                                        disabled={isChatting || isIndexing}
                                                        onClick={() => handleAsk(null, suggestion)}
                                                        className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm text-zinc-700 shadow-sm transition hover:border-blue-400 hover:text-blue-700 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-blue-500 dark:hover:text-blue-300"
                                                    >
                                                        {suggestion}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    ))}

                                {messages.map((message, index) => (
                                    <div
                                        key={index}
                                        className={`group relative max-w-[85%] rounded-2xl px-4 py-3 ${
                                            message.role === 'user'
                                                ? 'self-end bg-zinc-900 text-white shadow-sm dark:bg-blue-600'
                                                : 'self-start border border-zinc-100 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900'
                                        }`}
                                    >
                                        {message.role === 'user' ? (
                                            <p className="text-sm leading-6 whitespace-pre-wrap">
                                                {message.content}
                                            </p>
                                        ) : (
                                            <>
                                                <FormattedText text={message.content} />
                                                <button
                                                    type="button"
                                                    onClick={() => copyAnswer(message, index)}
                                                    title="Copy answer"
                                                    className="absolute top-2 right-2 flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-zinc-400 opacity-0 transition group-hover:opacity-100 hover:bg-zinc-100 hover:text-zinc-700 focus:opacity-100 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                                                >
                                                    {copiedIndex === index ? (
                                                        <>
                                                            <CheckIcon className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
                                                            Copied
                                                        </>
                                                    ) : (
                                                        <CopyIcon className="h-3.5 w-3.5" />
                                                    )}
                                                </button>
                                            </>
                                        )}

                                        {message.sources?.length > 0 && (
                                            <details className="group/sources mt-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                                                <summary className="cursor-pointer list-none text-xs font-semibold tracking-wide text-zinc-500 uppercase select-none hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100">
                                                    Sources ({message.sources.length}){' '}
                                                    <span className="inline-block transition-transform group-open/sources:rotate-90">
                                                        ▸
                                                    </span>
                                                </summary>
                                                <ol className="mt-2 flex flex-col gap-1">
                                                    {message.sources.map((source, sourceIndex) => {
                                                        const repoBase = (selectedRepo?.githubUrl || '')
                                                            .replace(/\/$/, '')
                                                            .replace(/\.git$/i, '')
                                                        const fileUrl = repoBase
                                                            ? `${repoBase}/blob/HEAD/${source.filePath
                                                                  .split('/')
                                                                  .map(encodeURIComponent)
                                                                  .join('/')}`
                                                            : null
                                                        const row = (
                                                            <>
                                                                <span className="min-w-0 flex-1 truncate font-mono">
                                                                    {source.filePath}
                                                                </span>
                                                                <span className="shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                                                                    chunk {source.chunkIndex}
                                                                </span>
                                                                {fileUrl && (
                                                                    <ExternalIcon className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                                                                )}
                                                            </>
                                                        )
                                                        return (
                                                            <li key={sourceIndex}>
                                                                {fileUrl ? (
                                                                    <a
                                                                        href={fileUrl}
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                        title={`Open ${source.filePath} on GitHub`}
                                                                        className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-zinc-600 transition hover:bg-zinc-50 hover:text-blue-700 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-blue-300"
                                                                    >
                                                                        {row}
                                                                    </a>
                                                                ) : (
                                                                    <span className="flex items-center gap-2 px-2 py-1.5 text-xs text-zinc-600 dark:text-zinc-300">
                                                                        {row}
                                                                    </span>
                                                                )}
                                                            </li>
                                                        )
                                                    })}
                                                </ol>
                                            </details>
                                        )}
                                    </div>
                                ))}

                                {isChatting && (
                                    <div className="self-start rounded-2xl border border-zinc-100 bg-white px-4 py-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                                        <ol className="flex flex-col gap-1.5">
                                            {THINKING_STEPS.map((step, stepIndex) => (
                                                <li
                                                    key={step}
                                                    className={`flex items-center gap-2 text-sm ${
                                                        stepIndex < thinkingStep
                                                            ? 'text-zinc-400 dark:text-zinc-500'
                                                            : stepIndex === thinkingStep
                                                              ? 'font-medium text-zinc-800 dark:text-zinc-100'
                                                              : 'text-zinc-300 dark:text-zinc-600'
                                                    }`}
                                                >
                                                    {stepIndex < thinkingStep ? (
                                                        <CheckIcon className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
                                                    ) : stepIndex === thinkingStep ? (
                                                        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-zinc-300 border-t-blue-600 dark:border-zinc-700 dark:border-t-blue-400" />
                                                    ) : (
                                                        <span className="h-3.5 w-3.5 rounded-full border-2 border-zinc-200 dark:border-zinc-700" />
                                                    )}
                                                    {step}
                                                </li>
                                            ))}
                                        </ol>
                                    </div>
                                )}

                                {isIndexing && (
                                    <div className="flex items-center gap-2 self-start rounded-2xl border border-zinc-100 bg-white px-4 py-3 text-sm text-zinc-500 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-300 border-t-blue-600 dark:border-zinc-700 dark:border-t-blue-400" />
                                        Indexing this repo… {reindexStep}
                                    </div>
                                )}

                                {chatError && (
                                    <p className="text-center text-sm text-red-600 dark:text-red-400">
                                        {chatError}
                                    </p>
                                )}

                                <div ref={messagesEndRef} />
                            </div>
                        </div>

                        <form
                            onSubmit={handleAsk}
                            className="border-t border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
                        >
                            <div className="mx-auto max-w-3xl">
                                <div className="flex items-end gap-2">
                                    <div className="relative flex-1">
                                        <textarea
                                            ref={composerRef}
                                            rows={1}
                                            value={question}
                                            onChange={(event) => setQuestion(event.target.value)}
                                            onKeyDown={(event) => {
                                                if (event.key === 'Enter' && !event.shiftKey) {
                                                    event.preventDefault()
                                                    handleAsk(event)
                                                }
                                            }}
                                            maxLength={1000}
                                            placeholder={
                                                isSelectedRepoIndexed
                                                    ? 'Ask about this repo...'
                                                    : 'Index this repo first...'
                                            }
                                            disabled={
                                                isChatting ||
                                                isIndexing ||
                                                isLoadingChats ||
                                                !isSelectedRepoIndexed
                                            }
                                            className="max-h-40 w-full resize-none rounded-3xl border border-zinc-200 bg-zinc-50 px-5 py-3 pr-16 shadow-inner outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800 dark:focus:bg-zinc-900"
                                        />
                                        <span
                                            className={`pointer-events-none absolute right-4 bottom-3 text-xs ${
                                                question.length >= 1000
                                                    ? 'font-medium text-red-600 dark:text-red-400'
                                                    : question.length >= 900
                                                      ? 'text-orange-500'
                                                      : 'text-zinc-400 dark:text-zinc-500'
                                            }`}
                                        >
                                            {question.length}/1000
                                        </span>
                                    </div>
                                    <button
                                        type="submit"
                                        disabled={
                                            isChatting ||
                                            isIndexing ||
                                            isLoadingChats ||
                                            !isSelectedRepoIndexed ||
                                            !question.trim()
                                        }
                                        className="flex shrink-0 items-center gap-2 rounded-full bg-zinc-900 px-6 py-3 font-medium text-white shadow-sm transition hover:bg-zinc-700 active:scale-[0.98] disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
                                    >
                                        {isChatting ? (
                                            'Thinking...'
                                        ) : (
                                            <>
                                                Send
                                                <SendIcon className="h-4 w-4" />
                                            </>
                                        )}
                                    </button>
                                </div>
                                <p className="mt-2 hidden text-center text-xs text-zinc-400 sm:block dark:text-zinc-500">
                                    Enter to send · Shift+Enter for a new line
                                </p>
                            </div>
                        </form>
                    </main>
                )}
            </div>

            {/* Ctrl/⌘K command palette */}
            {paletteOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-[12vh]"
                    onClick={() => setPaletteOpen(false)}
                >
                    <div
                        className="palette-in w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-700"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="relative border-b border-zinc-200 dark:border-zinc-800">
                            <SearchIcon className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                            <input
                                ref={paletteInputRef}
                                type="text"
                                value={paletteQuery}
                                onChange={(event) => {
                                    setPaletteQuery(event.target.value)
                                    setPaletteIndex(0)
                                }}
                                onKeyDown={handlePaletteKeyDown}
                                placeholder="Search repos, chats, actions…"
                                className="w-full bg-transparent py-3.5 pr-4 pl-11 text-sm outline-none placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
                            />
                        </div>
                        <div className="max-h-80 overflow-y-auto p-2">
                            {paletteItems.length === 0 ? (
                                <p className="px-3 py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
                                    No matches for “{paletteQuery.trim()}”.
                                </p>
                            ) : (
                                paletteItems.map((item, itemIndex) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onMouseEnter={() => setPaletteIndex(itemIndex)}
                                        onClick={() => runPaletteItem(item)}
                                        className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                                            itemIndex === paletteIndex
                                                ? 'bg-blue-50 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-50'
                                                : 'text-zinc-700 dark:text-zinc-300'
                                        }`}
                                    >
                                        <span className="min-w-0 truncate font-medium">
                                            {item.label}
                                        </span>
                                        <span className="shrink-0 text-xs text-zinc-400 dark:text-zinc-500">
                                            {item.hint}
                                        </span>
                                    </button>
                                ))
                            )}
                        </div>
                        <div className="flex gap-4 border-t border-zinc-200 px-4 py-2 text-xs text-zinc-400 dark:border-zinc-800 dark:text-zinc-500">
                            <span>↑↓ Navigate</span>
                            <span>Enter Open</span>
                            <span>Esc Close</span>
                        </div>
                    </div>
                </div>
            )}

            {/* Toasts */}
            <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
                {toasts.map((toast) => (
                    <div
                        key={toast.id}
                        className={`toast-in pointer-events-auto flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm shadow-lg ring-1 ${
                            toast.type === 'error'
                                ? 'bg-red-50 text-red-800 ring-red-200 dark:bg-red-950 dark:text-red-200 dark:ring-red-900'
                                : 'bg-zinc-900 text-white ring-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:ring-zinc-100'
                        }`}
                    >
                        {toast.type === 'error' ? (
                            <CloseIcon className="mt-0.5 h-4 w-4 shrink-0" />
                        ) : (
                            <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-green-400 dark:text-green-600" />
                        )}
                        <span className="min-w-0">{toast.message}</span>
                    </div>
                ))}
            </div>
        </div>
    )
}

export default App

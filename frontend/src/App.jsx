import { useEffect, useRef, useState } from 'react'

function repoParts(githubUrl) {
    const path = githubUrl.replace('https://github.com/', '')
    const [owner, name] = path.split('/')
    return { owner, name: name || path }
}

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8080'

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
                    className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[0.85em] break-all"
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

function App() {
    const [repos, setRepos] = useState([])
    const [selectedRepoId, setSelectedRepoId] = useState(null)
    const [reposError, setReposError] = useState('')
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
    const [indexedRepoIds, setIndexedRepoIds] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem('devpilot.indexedRepoIds') || '[]')
        } catch {
            return []
        }
    })
    const [chatError, setChatError] = useState('')
    const [user, setUser] = useState(null)
    const [geminiKeyInput, setGeminiKeyInput] = useState(
        () => localStorage.getItem('devpilot.geminiApiKey') || '',
    )
    const [geminiKeySaved, setGeminiKeySaved] = useState(false)
    const [isCheckingAuth, setIsCheckingAuth] = useState(true)
    const messagesEndRef = useRef(null)
    const selectRepoRef = useRef(null)
    const requestSeqRef = useRef(0)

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

    const selectedRepo = repos.find((repo) => repo.id === selectedRepoId)

    function markIndexed(repoId) {
        setIndexedRepoIds((previous) =>
            previous.includes(repoId) ? previous : [...previous, repoId],
        )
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

    function handleMobileRepoChange(event) {
        const repo = repos.find((saved) => saved.id === Number(event.target.value))
        if (repo) {
            selectRepo(repo)
        }
    }

    async function handleAddAndIndex(event) {
        event.preventDefault()
        const url = repoUrl.trim().replace(/\/$/, '')
        if (!url) {
            setAddError('Enter a GitHub repository URL.')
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
            markIndexed(repo.id)

            setRepoUrl('')
            setMessages([
                {
                    role: 'assistant',
                    content: `Indexed ${result.fileCount} files into ${result.chunkCount} chunks. Ask me anything about this repo.`,
                    sources: [],
                },
            ])
            setView('chat')
        } catch (error) {
            setAddError(error.message || 'Something went wrong.')
        } finally {
            setAddStatus('idle')
        }
    }

    async function handleIndexSelected() {
        if (!selectedRepoId || isIndexing) {
            return
        }

        setChatError('')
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
            markIndexed(selectedRepoId)

            setMessages((previous) => [
                ...previous,
                {
                    role: 'assistant',
                    content: `Indexed ${result.fileCount} files into ${result.chunkCount} chunks. Ask me anything about this repo.`,
                    sources: [],
                },
            ])
        } catch (error) {
            setChatError(error.message || 'Something went wrong.')
        } finally {
            setIsIndexing(false)
        }
    }

    async function handleAsk(event) {
        event.preventDefault()
        const text = question.trim()
        if (!text || !selectedRepoId) {
            return
        }

        setChatError('')
        setQuestion('')
        setMessages((previous) => [
            ...previous,
            { role: 'user', content: text, sources: [] },
        ])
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
            setChatError(error.message || 'Something went wrong.')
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
        }
    }

    useEffect(() => {
        localStorage.setItem('devpilot.indexedRepoIds', JSON.stringify(indexedRepoIds))
    }, [indexedRepoIds])

    const isBusy = addStatus !== 'idle'
    const isSelectedRepoIndexed =
        indexedRepoIds.includes(selectedRepoId) || chats.length > 0

    return (
        <div className="flex h-screen flex-col bg-zinc-50 text-zinc-900">
            <header className="flex h-14 items-center justify-between border-b border-zinc-200/70 bg-white px-4 shadow-[0_1px_0_rgba(0,0,0,0.02)]">
                <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-900 font-mono text-sm font-bold text-white shadow-sm">
                        {'</>'}
                    </span>
                    <span className="leading-tight">
                        <span className="block text-lg font-semibold">DevPilot</span>
                        <span className="hidden text-xs text-zinc-500 sm:block">
                            Chat with any repository
                        </span>
                    </span>
                </div>
                <div className="flex items-center gap-4">
                    {user ? (
                        <>
                            <button
                                type="button"
                                onClick={() => setView('profile')}
                                className="flex items-center gap-2 text-sm text-zinc-700 hover:text-zinc-900"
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
                                className="text-sm text-zinc-600 hover:text-zinc-900"
                            >
                                Logout
                            </button>
                        </>
                    ) : (
                        !isCheckingAuth && (
                            <a
                                href={`${API_BASE}/oauth2/authorization/github`}
                                className="rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-700"
                            >
                                Login with GitHub
                            </a>
                        )
                    )}
                    <button
                        type="button"
                        onClick={() => setView('about')}
                        className="text-sm text-zinc-600 hover:text-zinc-900 md:hidden"
                    >
                        About
                    </button>
                </div>
            </header>

            <div className="flex gap-2 border-b border-zinc-200 bg-white p-3 md:hidden">
                <select
                    value={selectedRepoId ?? ''}
                    onChange={handleMobileRepoChange}
                    className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-900"
                >
                    <option value="">Select a repo</option>
                    {repos.map((repo) => {
                        const { owner, name } = repoParts(repo.githubUrl)
                        return (
                            <option key={repo.id} value={repo.id}>
                                {name} · {owner}
                            </option>
                        )
                    })}
                </select>
                <button
                    type="button"
                    onClick={startNewRepo}
                    className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white"
                >
                    + New
                </button>
            </div>

            {selectedRepoId && view === 'chat' && chats.length > 0 && (
                <div className="border-b border-zinc-200 bg-white p-3 md:hidden">
                    <select
                        value={selectedChatId ?? ''}
                        onChange={(event) => {
                            const chat = chats.find(
                                (saved) => saved.id === Number(event.target.value),
                            )
                            if (chat) {
                                selectChat(chat)
                            } else {
                                startNewChat()
                            }
                        }}
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-900"
                    >
                        <option value="">+ New chat</option>
                        {chats.map((chat) => (
                            <option key={chat.id} value={chat.id}>
                                {chat.title}
                            </option>
                        ))}
                    </select>
                </div>
            )}

            <div className="flex min-h-0 flex-1">
                <aside className="hidden w-72 flex-col border-r border-zinc-200/70 bg-zinc-50 p-4 md:flex">
                    <button
                        type="button"
                        onClick={startNewRepo}
                        className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-3 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-700 active:scale-[0.98]"
                    >
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-base leading-none">
                            +
                        </span>
                        New repo
                    </button>

                    <h2 className="text-sm font-semibold tracking-wide text-zinc-500 uppercase">
                        Repositories
                    </h2>

                    {reposError ? (
                        <p className="mt-3 text-sm text-red-600">{reposError}</p>
                    ) : repos.length === 0 ? (
                        <p className="mt-3 text-sm text-zinc-500">
                            {user
                                ? 'No repos yet. Add one to start.'
                                : 'Login to see your repos.'}
                        </p>
                    ) : (
                        <div className="mt-3 flex min-h-0 flex-col gap-1 overflow-y-auto">
                            {repos.map((repo) => {
                                const { owner, name } = repoParts(repo.githubUrl)
                                const isSelected = selectedRepoId === repo.id
                                return (
                                    <div key={repo.id}>
                                        <button
                                            type="button"
                                            title={repo.githubUrl}
                                            onClick={() => selectRepo(repo)}
                                            className={`w-full rounded-xl px-3 py-2.5 text-left transition ${
                                                isSelected
                                                    ? 'bg-white text-zinc-900 shadow-sm ring-1 ring-zinc-200'
                                                    : 'text-zinc-700 hover:bg-white hover:shadow-sm'
                                            }`}
                                        >
                      <span className="block truncate text-sm font-medium">
                        {name}
                      </span>
                                            <span
                                                className={`block truncate text-xs ${
                                                    isSelected ? 'text-zinc-500' : 'text-zinc-500'
                                                }`}
                                            >
                        {owner}
                      </span>
                                        </button>
                                        {isSelected && (
                                            <div className="mt-1 ml-3 flex flex-col gap-1 border-l border-zinc-300 pl-2">
                                                <button
                                                    type="button"
                                                    onClick={startNewChat}
                                                    className={`rounded-md px-2 py-1 text-left text-xs font-medium ${
                                                        selectedChatId === null
                                                            ? 'bg-zinc-200 text-zinc-900'
                                                            : 'text-zinc-600 hover:bg-zinc-200'
                                                    }`}
                                                >
                                                    + New chat
                                                </button>
                                                {isLoadingChats ? (
                                                    <p className="px-2 py-1 text-xs text-zinc-500">
                                                        Loading chats...
                                                    </p>
                                                ) : (
                                                    chats.map((chat) => (
                                                        <button
                                                            key={chat.id}
                                                            type="button"
                                                            title={chat.title}
                                                            onClick={() => selectChat(chat)}
                                                            className={`truncate rounded-md px-2 py-1 text-left text-xs ${
                                                                selectedChatId === chat.id
                                                                    ? 'bg-zinc-200 font-medium text-zinc-900'
                                                                    : 'text-zinc-600 hover:bg-zinc-200'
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
                                onClick={() => setView('profile')}
                                className="text-left text-sm text-zinc-600 hover:text-zinc-900"
                            >
                                Profile &amp; Settings
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setView('about')}
                            className="text-left text-sm text-zinc-600 hover:text-zinc-900"
                        >
                            About
                        </button>
                    </div>
                </aside>

                {view === 'add' ? (
                    <main className="flex flex-1 items-center justify-center p-6">
                        <div className="w-full max-w-2xl">
                            <h1 className="text-center text-3xl font-semibold">
                                Chat with any repository
                            </h1>
                            <p className="mt-2 text-center text-zinc-500">
                                Paste a GitHub repo URL. DevPilot indexes it, then answers
                                questions with sources.
                            </p>

                            {isCheckingAuth ? (
                                <div className="mt-6 flex flex-col items-center gap-2 text-center text-zinc-500">
                                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900" />
                                    <p>Connecting…</p>
                                </div>
                            ) : !user ? (
                                <div className="mt-6 text-center">
                                    <a
                                        href={`${API_BASE}/oauth2/authorization/github`}
                                        className="inline-block rounded-full bg-zinc-900 px-6 py-3 font-medium text-white shadow-sm transition hover:bg-zinc-700 active:scale-[0.98]"
                                    >
                                        Login with GitHub
                                    </a>
                                    <p className="mt-3 text-sm text-zinc-500">
                                        Login to save repos and keep your chats private.
                                    </p>
                                </div>
                            ) : (
                                <form
                                    onSubmit={handleAddAndIndex}
                                    className="mt-6 flex flex-col gap-2 sm:flex-row"
                                >
                                    <input
                                        type="url"
                                        value={repoUrl}
                                        onChange={(event) => setRepoUrl(event.target.value)}
                                        placeholder="https://github.com/owner/repo"
                                        disabled={isBusy}
                                        className="flex-1 rounded-full border border-zinc-200 bg-white px-5 py-3 shadow-sm outline-none transition focus:border-zinc-400 disabled:opacity-60"
                                    />
                                    <button
                                        type="submit"
                                        disabled={isBusy}
                                        className="rounded-full bg-zinc-900 px-6 py-3 font-medium text-white shadow-sm transition hover:bg-zinc-700 active:scale-[0.98] disabled:opacity-60"
                                    >
                                        {addStatus === 'adding'
                                            ? 'Adding...'
                                            : addStatus === 'indexing'
                                                ? 'Indexing...'
                                                : 'Add & Index'}
                                    </button>
                                </form>
                            )}

                            {addError && (
                                <p className="mt-3 text-center text-sm text-red-600">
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
                                className="text-sm text-zinc-600 hover:text-zinc-900"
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
                                    <p className="text-zinc-500">@{user.login}</p>
                                </div>
                            </div>

                            <h2 className="mt-10 font-semibold">Profile</h2>
                            <dl className="mt-3 flex flex-col gap-2 text-sm text-zinc-600">
                                <div className="flex justify-between border-b border-zinc-200 py-2">
                                    <dt>GitHub username</dt>
                                    <dd className="font-medium text-zinc-900">{user.login}</dd>
                                </div>
                                <div className="flex justify-between border-b border-zinc-200 py-2">
                                    <dt>Saved repos</dt>
                                    <dd className="font-medium text-zinc-900">{repos.length}</dd>
                                </div>
                                <div className="flex justify-between border-b border-zinc-200 py-2">
                                    <dt>GitHub profile</dt>
                                    <dd>
                                        <a
                                            href={user.profileUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="font-medium text-zinc-900 underline"
                                        >
                                            Open on GitHub
                                        </a>
                                    </dd>
                                </div>
                            </dl>

                            <h2 className="mt-10 font-semibold">Settings</h2>

                            <h3 className="mt-6 text-sm font-semibold">
                                Your Gemini API key (optional)
                            </h3>
                            <p className="mt-2 text-sm leading-6 text-zinc-600">
                                Add your own free Gemini key so indexing and chat
                                use your quota. It is stored only in this browser,
                                never on our server.{' '}
                                <a
                                    href="https://aistudio.google.com/apikey"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-medium text-zinc-900 underline"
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
                                    className="min-w-0 flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
                                />
                                <button
                                    type="button"
                                    onClick={() => {
                                        const key = geminiKeyInput.trim()
                                        if (key) {
                                            localStorage.setItem('devpilot.geminiApiKey', key)
                                        } else {
                                            localStorage.removeItem('devpilot.geminiApiKey')
                                        }
                                        setGeminiKeySaved(true)
                                    }}
                                    className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
                                >
                                    Save
                                </button>
                            </div>
                            {geminiKeySaved && (
                                <p className="mt-2 text-sm text-green-700">
                                    Saved in this browser.
                                </p>
                            )}

                            <p className="mt-6 text-sm leading-6 text-zinc-600">
                                DevPilot is connected to GitHub with basic profile
                                permission only.
                            </p>
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="mt-4 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100"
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
                                className="text-sm text-zinc-600 hover:text-zinc-900"
                            >
                                ← Back
                            </button>

                            <h1 className="mt-4 text-3xl font-semibold">About DevPilot</h1>
                            <p className="mt-3 leading-7 text-zinc-600">
                                DevPilot lets you chat with a GitHub repository. It reads the
                                code, stores it as searchable chunks, and answers questions
                                using only that code — with the source files shown for every
                                answer.
                            </p>

                            <h2 className="mt-8 font-semibold">How it works</h2>
                            <ol className="mt-3 flex flex-col gap-2 text-zinc-600">
                                <li>1. Paste a public GitHub repo URL.</li>
                                <li>2. DevPilot indexes the useful code files.</li>
                                <li>3. Ask questions and get answers with sources.</li>
                            </ol>

                            <h2 className="mt-8 font-semibold">Built with</h2>
                            <p className="mt-3 leading-7 text-zinc-600">
                                Java, Spring Boot, Spring AI, PostgreSQL with pgvector,
                                Google Gemini, React, Vite, and Tailwind CSS.
                            </p>

                            <h2 className="mt-8 font-semibold">Current limitation</h2>
                            <p className="mt-3 leading-7 text-zinc-600">
                                Public repositories only for now. Indexing uses your
                                GitHub sign-in token, so large repos work, but very
                                large repos take a few minutes because embedding
                                requests are batched.
                            </p>
                        </div>
                    </main>
                ) : (
                    <main className="flex min-w-0 flex-1 flex-col">
                        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 bg-white px-6 py-4">
                            <div className="min-w-0">
                                <h1 className="truncate font-semibold">
                                    {selectedRepo
                                        ? repoParts(selectedRepo.githubUrl).name
                                        : 'Repository'}
                                </h1>
                                <p className="truncate text-sm text-zinc-500">
                                    {selectedRepo?.githubUrl}
                                </p>
                            </div>
                            <div className="flex shrink-0 gap-2">
                                <button
                                    type="button"
                                    onClick={handleIndexSelected}
                                    disabled={isIndexing || isChatting}
                                    className="shrink-0 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 disabled:opacity-60"
                                >
                                    {isIndexing
                                        ? 'Indexing...'
                                        : isSelectedRepoIndexed
                                            ? 'Re-index repo'
                                            : 'Index repo'}
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto bg-zinc-50/60 px-6 py-6">
                            <div className="mx-auto flex max-w-3xl flex-col gap-4">
                                {messages.length === 0 &&
                                    (isLoadingChats ? (
                                        <p className="text-center text-zinc-500">
                                            Loading saved chats...
                                        </p>
                                    ) : !isSelectedRepoIndexed ? (
                                        <div className="mx-auto max-w-md rounded-2xl border border-zinc-200 bg-white p-5 text-center shadow-sm">
                                            <p className="font-medium">Index this repo first</p>
                                            <p className="mt-1 text-sm text-zinc-500">
                                                DevPilot reads the code once, then answers
                                                questions with sources.
                                            </p>
                                            <button
                                                type="button"
                                                onClick={handleIndexSelected}
                                                disabled={isIndexing}
                                                className="mt-4 rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-700 disabled:opacity-60"
                                            >
                                                {isIndexing ? 'Indexing...' : 'Index repo'}
                                            </button>
                                        </div>
                                    ) : (
                                        <p className="text-center text-zinc-500">
                                            Ask a question about this repo.
                                        </p>
                                    ))}

                                {messages.map((message, index) => (
                                    <div
                                        key={index}
                                        className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                                            message.role === 'user'
                                                ? 'self-end bg-zinc-900 text-white shadow-sm'
                                                : 'self-start border border-zinc-100 bg-white shadow-sm'
                                        }`}
                                    >
                                        {message.role === 'user' ? (
                                            <p className="text-sm leading-6 whitespace-pre-wrap">
                                                {message.content}
                                            </p>
                                        ) : (
                                            <FormattedText text={message.content} />
                                        )}

                                        {message.sources?.length > 0 && (
                                            <details className="group mt-3 border-t border-zinc-200 pt-3">
                                                <summary className="cursor-pointer list-none text-xs font-semibold tracking-wide text-zinc-500 uppercase select-none hover:text-zinc-800">
                                                    Sources ({message.sources.length}){' '}
                                                    <span className="inline-block transition-transform group-open:rotate-90">
                                                        ▸
                                                    </span>
                                                </summary>
                                                <ol className="mt-2 flex flex-col gap-1">
                                                    {message.sources.map((source, sourceIndex) => (
                                                        <li
                                                            key={sourceIndex}
                                                            className="text-xs break-all text-zinc-600"
                                                        >
                                                            [Source {sourceIndex + 1}] {source.filePath} ·
                                                            chunk {source.chunkIndex}
                                                        </li>
                                                    ))}
                                                </ol>
                                            </details>
                                        )}
                                    </div>
                                ))}

                                {isChatting && (
                                    <div className="flex items-center gap-1.5 self-start rounded-2xl border border-zinc-100 bg-white px-4 py-3.5 shadow-sm">
                                        <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400 [animation-delay:0ms]" />
                                        <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400 [animation-delay:150ms]" />
                                        <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400 [animation-delay:300ms]" />
                                    </div>
                                )}

                                {isIndexing && (
                                    <div className="flex items-center gap-2 self-start rounded-2xl border border-zinc-100 bg-white px-4 py-3 text-sm text-zinc-500 shadow-sm">
                                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900" />
                                        Indexing this repo...
                                    </div>
                                )}

                                {chatError && (
                                    <p className="text-center text-sm text-red-600">
                                        {chatError}
                                    </p>
                                )}

                                <div ref={messagesEndRef} />
                            </div>
                        </div>

                        <form
                            onSubmit={handleAsk}
                            className="border-t border-zinc-200 bg-white p-4"
                        >
                            <div className="mx-auto flex max-w-3xl gap-2">
                                <input
                                    type="text"
                                    value={question}
                                    onChange={(event) => setQuestion(event.target.value)}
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
                                    className="flex-1 rounded-full border border-zinc-200 bg-zinc-50 px-5 py-3 shadow-inner outline-none transition focus:border-zinc-400 focus:bg-white disabled:opacity-60"
                                />
                                <button
                                    type="submit"
                                    disabled={
                                        isChatting ||
                                        isIndexing ||
                                        isLoadingChats ||
                                        !isSelectedRepoIndexed
                                    }
                                    className="rounded-full bg-zinc-900 px-6 py-3 font-medium text-white shadow-sm transition hover:bg-zinc-700 active:scale-[0.98] disabled:opacity-60"
                                >
                                    {isChatting ? 'Thinking...' : 'Send'}
                                </button>
                            </div>
                        </form>
                    </main>
                )}
            </div>
        </div>
    )
}

export default App
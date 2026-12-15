import { useEffect, useRef, useState } from 'react'

function repoParts(githubUrl) {
    const path = githubUrl.replace('https://github.com/', '')
    const [owner, name] = path.split('/')
    return { owner, name: name || path }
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
    const [question, setQuestion] = useState('')
    const [isChatting, setIsChatting] = useState(false)
    const [isIndexing, setIsIndexing] = useState(false)
    const [indexedRepoIds, setIndexedRepoIds] = useState([])
    const [chatError, setChatError] = useState('')
    const messagesEndRef = useRef(null)

    useEffect(() => {
        async function loadRepos() {
            try {
                const response = await fetch('http://localhost:8080/api/repos')
                if (!response.ok) {
                    throw new Error('Could not load repos')
                }
                const data = await response.json()
                setRepos(data)
            } catch {
                setReposError('Could not load repos. Is the backend running?')
            }
        }

        loadRepos()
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

    function selectRepo(repo) {
        if (isIndexing) {
            return
        }
        setSelectedRepoId(repo.id)
        setView('chat')
        setMessages([])
        setQuestion('')
        setChatError('')
    }

    function startNewRepo() {
        if (isIndexing) {
            return
        }
        setSelectedRepoId(null)
        setView('add')
        setRepoUrl('')
        setMessages([])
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
            let repo = repos.find(
                (saved) => saved.githubUrl.replace(/\/$/, '') === url,
            )

            if (!repo) {
                setAddStatus('adding')
                const response = await fetch('http://localhost:8080/api/repos', {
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
            setAddStatus('indexing')

            const indexResponse = await fetch(
                `http://localhost:8080/api/repos/${repo.id}/index`,
                { method: 'POST' },
            )
            if (!indexResponse.ok) {
                throw new Error(
                    'Repo saved, but indexing failed. Check the backend log.',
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
            const response = await fetch(
                `http://localhost:8080/api/repos/${selectedRepoId}/index`,
                { method: 'POST' },
            )
            if (!response.ok) {
                throw new Error('Indexing failed. Check the backend log.')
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
            const response = await fetch(
                `http://localhost:8080/api/repos/${selectedRepoId}/chat`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ question: text }),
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
        } catch (error) {
            setChatError(error.message || 'Something went wrong.')
        } finally {
            setIsChatting(false)
        }
    }

    const isBusy = addStatus !== 'idle'

    return (
        <div className="flex h-screen flex-col bg-zinc-50 text-zinc-900">
            <header className="flex h-14 items-center justify-between border-b border-zinc-200 bg-white px-4">
                <span className="text-lg font-semibold">DevPilot</span>
                <div className="flex items-center gap-4">
          <span className="hidden text-sm text-zinc-500 sm:block">
            Chat with any codebase
          </span>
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

            <div className="flex min-h-0 flex-1">
                <aside className="hidden w-64 flex-col border-r border-zinc-200 bg-zinc-100 p-4 md:flex">
                    <button
                        type="button"
                        onClick={startNewRepo}
                        className="mb-4 w-full rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-700"
                    >
                        + New repo
                    </button>

                    <h2 className="text-sm font-semibold tracking-wide text-zinc-500 uppercase">
                        Chats
                    </h2>

                    {reposError ? (
                        <p className="mt-3 text-sm text-red-600">{reposError}</p>
                    ) : repos.length === 0 ? (
                        <p className="mt-3 text-sm text-zinc-500">
                            No repos yet. Add one to start.
                        </p>
                    ) : (
                        <div className="mt-3 flex min-h-0 flex-col gap-1 overflow-y-auto">
                            {repos.map((repo) => {
                                const { owner, name } = repoParts(repo.githubUrl)
                                const isSelected = selectedRepoId === repo.id
                                return (
                                    <button
                                        key={repo.id}
                                        type="button"
                                        title={repo.githubUrl}
                                        onClick={() => selectRepo(repo)}
                                        className={`rounded-lg px-3 py-2 text-left ${
                                            isSelected
                                                ? 'bg-zinc-900 text-white'
                                                : 'text-zinc-700 hover:bg-zinc-200'
                                        }`}
                                    >
                    <span className="block truncate text-sm font-medium">
                      {name}
                    </span>
                                        <span
                                            className={`block truncate text-xs ${
                                                isSelected ? 'text-zinc-300' : 'text-zinc-500'
                                            }`}
                                        >
                      {owner}
                    </span>
                                    </button>
                                )
                            })}
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={() => setView('about')}
                        className="mt-auto pt-4 text-left text-sm text-zinc-600 hover:text-zinc-900"
                    >
                        About
                    </button>
                </aside>

                {view === 'add' ? (
                    <main className="flex flex-1 items-center justify-center p-6">
                        <div className="w-full max-w-2xl">
                            <h1 className="text-center text-3xl font-semibold">
                                Chat with any codebase
                            </h1>
                            <p className="mt-2 text-center text-zinc-500">
                                Paste a GitHub repo URL. DevPilot indexes it, then answers
                                questions with sources.
                            </p>

                            <form
                                onSubmit={handleAddAndIndex}
                                className="mt-6 flex flex-col gap-2 sm:flex-row"
                            >
                                <input
                                    type="url"
                                    value={repoUrl}
                                    onChange={(event) => setRepoUrl(event.target.value)}
                                    placeholder="Enter GitHub URL..."
                                    disabled={isBusy}
                                    className="flex-1 rounded-xl border border-zinc-300 bg-white px-4 py-3 outline-none focus:border-zinc-900 disabled:opacity-60"
                                />
                                <button
                                    type="submit"
                                    disabled={isBusy}
                                    className="rounded-xl bg-zinc-900 px-5 py-3 font-medium text-white hover:bg-zinc-700 disabled:opacity-60"
                                >
                                    {addStatus === 'adding'
                                        ? 'Adding...'
                                        : addStatus === 'indexing'
                                            ? 'Indexing...'
                                            : 'Add & Index'}
                                </button>
                            </form>

                            {addError && (
                                <p className="mt-3 text-center text-sm text-red-600">
                                    {addError}
                                </p>
                            )}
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
                                Very large repositories can hit GitHub's unauthenticated API
                                rate limit during indexing. GitHub sign-in is planned to
                                raise that limit and support private repositories.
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
                            <button
                                type="button"
                                onClick={handleIndexSelected}
                                disabled={isIndexing || isChatting}
                                className="shrink-0 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 disabled:opacity-60"
                            >
                                {isIndexing
                                    ? 'Indexing...'
                                    : indexedRepoIds.includes(selectedRepoId)
                                        ? 'Re-index repo'
                                        : 'Index repo'}
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto px-6 py-6">
                            <div className="mx-auto flex max-w-3xl flex-col gap-4">
                                {messages.length === 0 && (
                                    <p className="text-center text-zinc-500">
                                        Ask a question about this repo.
                                    </p>
                                )}

                                {messages.map((message, index) => (
                                    <div
                                        key={index}
                                        className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                                            message.role === 'user'
                                                ? 'self-end bg-zinc-900 text-white'
                                                : 'self-start border border-zinc-200 bg-white'
                                        }`}
                                    >
                                        <p className="text-sm leading-6 whitespace-pre-wrap">
                                            {message.content}
                                        </p>

                                        {message.sources?.length > 0 && (
                                            <div className="mt-3 border-t border-zinc-200 pt-3">
                                                <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">
                                                    Sources
                                                </p>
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
                                            </div>
                                        )}
                                    </div>
                                ))}

                                {isChatting && (
                                    <div className="self-start rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-500">
                                        Thinking...
                                    </div>
                                )}

                                {isIndexing && (
                                    <div className="self-start rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-500">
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
                                    placeholder="Ask about this repo..."
                                    disabled={isChatting || isIndexing}
                                    className="flex-1 rounded-xl border border-zinc-300 px-4 py-3 outline-none focus:border-zinc-900 disabled:opacity-60"
                                />
                                <button
                                    type="submit"
                                    disabled={isChatting || isIndexing}
                                    className="rounded-xl bg-zinc-900 px-5 py-3 font-medium text-white hover:bg-zinc-700 disabled:opacity-60"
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
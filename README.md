# DevPilot

Chat with any public GitHub codebase. DevPilot indexes a repository, stores code chunks as vectors, and answers questions grounded in the actual code — with source citations for every answer.

## Features

- **GitHub OAuth login** — sign in with GitHub; your repos and chats are private to your account (repo ownership is enforced on every request).
- **Repo indexing (RAG)** — fetches files through the GitHub API using your OAuth token (`public_repo` scope), chunks the code, embeds it with Google Gemini, and stores vectors in PostgreSQL with pgvector.
- **Grounded chat with citations** — answers come from retrieved code chunks and cite the exact files they came from.
- **Saved chats** — multiple database-backed chats per repo, with full history and sources restored after refresh.
- **Rate-limit safe indexing** — embeddings are added in batches of 40 with a pause between batches to stay under Gemini's free-tier limit of 100 embedding requests/minute.

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Java 27, Spring Boot 4.2, Spring Security (OAuth2), Spring Data JPA |
| AI | Spring AI 2.1, Google Gemini (chat: `gemini-3.5-flash-lite`, embeddings: 768 dimensions) |
| Database | PostgreSQL 16 + pgvector (Docker) |
| Frontend | React, Vite, Tailwind CSS |

## How It Works

1. You add a public GitHub repo URL.
2. The backend lists the repo's files via the GitHub API (authenticated with your OAuth token, so large repos don't hit the unauthenticated rate limit), downloads the useful source files, and splits them into chunks.
3. Each chunk is embedded and stored in pgvector with metadata (repo, file path, chunk index).
4. When you ask a question, the most relevant chunks are retrieved and sent to Gemini with your question. The answer cites its sources.
5. Questions, answers, and sources are saved in PostgreSQL as chat sessions/messages.

## Run Locally

### Prerequisites

- Java 27, Node.js, Docker
- A Google Gemini API key (free tier works)
- A GitHub OAuth app (homepage `http://localhost:5173`, callback `http://localhost:8080/login/oauth2/code/github`)

### Environment variables

Set these on your machine — never commit their values:

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Google Gemini API key |
| `GITHUB_CLIENT_ID` | GitHub OAuth app client ID |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth app client secret |
| `DB_PASSWORD` | Local PostgreSQL password |

### Steps

```bash
# 1. Database (PostgreSQL + pgvector on port 5433)
docker compose up -d

# 2. Backend (port 8080)
cd backend
./mvnw spring-boot:run

# 3. Frontend (port 5173)
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`, log in with GitHub, add a public repo, index it, and ask questions.

> After restarting the backend, log out and log in again — the GitHub token lives in the server session.

## Limitations

- Public repositories only (`public_repo` OAuth scope). Private repo support is a planned upgrade.
- Indexing is per-file through the GitHub API (no ZIP download), so very large repos take a few minutes.
- Gemini free tier allows 100 embedding requests/minute; indexing batches and pauses to respect this.

## Author

Built by [Maniharan Chary](https://github.com/katukojwalamaniharan) — Java full-stack developer.

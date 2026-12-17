# AI Article Scraper and Rewriter

A full-stack application that rewrites blog articles with AI. It finds competing articles on Google, reads them, and uses them as reference to write an improved version, showing each step as it happens.

**Live demo:** [ai-article-scraper-rewriter.vercel.app](https://ai-article-scraper-rewriter.vercel.app/)

The backend runs on a free server that sleeps when idle, so the first visit can take up to about 80 seconds to load.

![Article list](frontend/images/articles.png)

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [API reference](#api-reference)
- [Testing](#testing)
- [Deployment](#deployment)
- [Project structure](#project-structure)

## Features

- **Reference-based rewriting:** uses up to three competing articles as source material and lists them with the result.
- **Live progress:** streams every step to the browser, including which sites were read or skipped.
- **Model fallback:** tries several AI models in order, so one unavailable model does not stop a rewrite.
- **Side-by-side comparison:** shows the original next to the formatted rewrite.
- **Article management:** add, edit, delete, search and filter articles.
- **Blog scraper:** imports articles from the BeyondChats blog from the command line.
- **Responsive and accessible:** works on mobile, supports keyboard use, and respects reduced-motion settings.

## Screenshots

**Original and rewrite, side by side**

![Article page with the original and the rewrite](frontend/images/article.png)

**Rewrite in progress**

![Live progress of a rewrite](frontend/images/rewrite-progress.png)

## How it works

```mermaid
flowchart LR
    A[Article] --> B[Search Google]
    B --> C[Read up to 3 competitors]
    C --> D[Write with AI]
    D --> E[(MongoDB)]
    E --> F[Show side by side]
```

1. **Search:** the article title is searched on Google through Serper. Video, shopping, forum and PDF results are filtered out.
2. **Read:** Jina Reader extracts the text of each competing article. Pages that cannot be read are skipped.
3. **Write:** the original and the references are sent to a model on OpenRouter. If it fails, the next model is tried.
4. **Save:** the rewrite and its references are stored with the original, which is never changed.

## Tech stack

| Area | Technologies |
|---|---|
| Frontend | React 19, Vite, React Router, Motion, Axios, CSS |
| Backend | Node.js, Express 5, Mongoose, Cheerio |
| Database | MongoDB |
| Services | Serper (search), Jina Reader (page text), OpenRouter (AI models) |
| Testing | Vitest, Node.js test runner |
| Hosting | Vercel (frontend), Render (backend) |

## Getting started

### Prerequisites

- Node.js 22.12 or later
- A MongoDB database
- API keys for [Serper](https://serper.dev) and [OpenRouter](https://openrouter.ai)

To look around without a database or keys, use [demo mode](#demo-mode).

### 1. Clone the repository

```bash
git clone https://github.com/Vivek-DK/AI-Article-Scraper-Rewriter.git
cd AI-Article-Scraper-Rewriter
```

### 2. Start the backend

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

Fill in `.env` before running the last command. The API runs on `http://localhost:8080`.

### 3. Start the frontend

In a second terminal, from the project folder:

```bash
cd frontend
npm install
npm run dev
```

Open the address shown in the terminal, usually `http://localhost:5173`.

### Demo mode

In place of `npm run dev` in the backend, run:

```bash
npm run demo
```

This uses a temporary database with sample articles, and placeholder search and AI results. The first run downloads a MongoDB binary.

### Import articles from the BeyondChats blog

```bash
cd backend
node scraper/beyondchatsScraper.js
```

Articles that are already in the database are skipped.

## Environment variables

**Backend** (`backend/.env`)

| Variable | Required | Description |
|---|---|---|
| `MONGO_URL` | Yes | MongoDB connection string |
| `SERPER_API_KEY` | For rewriting | Serper API key |
| `OPENROUTER_API_KEY` | For rewriting | OpenRouter API key |
| `OPENROUTER_MODELS` | No | Comma-separated text models to try in order |
| `PORT` | No | Server port, `8080` by default |

**Frontend** (`frontend/.env`)

| Variable | Required | Description |
|---|---|---|
| `VITE_API_URL` | No | Backend address. Defaults to `http://localhost:8080` in development and the hosted API in production builds |

## API reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Check that the server is running |
| `GET` | `/api/articles` | List all articles |
| `GET` | `/api/articles/:id` | Get one article |
| `POST` | `/api/articles` | Add an article |
| `PUT` | `/api/articles/:id` | Update an article |
| `DELETE` | `/api/articles/:id` | Delete an article |
| `POST` | `/api/articles/:id/rewrite` | Rewrite and respond when finished |
| `POST` | `/api/articles/:id/rewrite/stream` | Rewrite and stream progress, one JSON object per line |

Adding an article requires `title`, `content` and a unique `sourceUrl`; `author` is optional. Rewriting requires at least 300 characters of content.

## Testing

Run in either `backend` or `frontend`:

```bash
npm test
```

Backend tests use a temporary in-memory database and make no calls to external services.

## Deployment

| | Backend on Render | Frontend on Vercel |
|---|---|---|
| Root directory | `backend` | `frontend` |
| Build command | `npm install` | `npm run build` |
| Start command | `npm start` | Not needed |
| Variables | `MONGO_URL`, `SERPER_API_KEY`, `OPENROUTER_API_KEY` | `VITE_API_URL` set to your backend address |

Deploy the backend first.

## Project structure

```
backend/
  dev/          Demo server and sample articles
  llm/          AI models and rewrite prompt
  scraper/      BeyondChats blog scraper
  scripts/      Google search and page reading
  src/          Express app, routes, controllers, models, services
  test/         Backend tests
frontend/
  images/       README screenshots
  public/       Static files
  src/
    api/        Backend requests
    components/ Reusable interface parts
    lib/        Helpers and their tests
    pages/      Article list and article page
    state/      Shared application state
```

## Author

**Vivek DK**, Full Stack Developer

[GitHub](https://github.com/Vivek-DK)

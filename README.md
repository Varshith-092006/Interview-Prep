# PrepWise AI — AI Interview Preparation Platform

Practice real job interviews by **talking** to an AI interviewer. Upload your resume, pick a role and interview
type, have a live voice conversation, then get an AI-graded report with scores and per-question feedback.

---

## What it does

| Feature                 | How it works                                                                                              |
| ----------------------- | --------------------------------------------------------------------------------------------------------- |
| **Resume analysis**     | Upload a PDF/DOCX → text is extracted → Gemini returns skills, projects, experience and an ATS score (0–100) |
| **Voice interview**     | The server builds a personalized interviewer prompt and creates a Vapi voice assistant; you speak in the browser |
| **5 interview modes**   | Technical, HR, Behavioral, System Design, DSA — each with its own question style, plus seniority and difficulty |
| **AI feedback report**  | After the call, Gemini grades the transcript: Technical / Communication / Confidence scores (0–10) + per-question notes |
| **Analytics dashboard** | Score trend, average per mode, skill radar and improvement over time                                       |
| **Accounts**            | Register / login with JWT, password reset by email, profile editing                                        |

## Tech stack

- **Frontend:** React 19, Vite, Tailwind CSS 4, Framer Motion, React Router 7, Zustand, Recharts, Vapi Web SDK
- **Backend:** Node.js, Express 5, MongoDB + Mongoose, JWT + bcrypt, Multer, pdf-parse, mammoth, Nodemailer
- **AI:** Google Gemini 2.5 Flash (resume analysis + grading, JSON mode) · Vapi (real-time voice, GPT-4o-mini interviewer)
- **Events:** Apache Kafka (kafkajs) with a transactional outbox in MongoDB — or in-process when `EVENT_BUS=inline`

---

## How a request flows

```
React page ──► services/api.js (adds JWT) ──► Express route ──► controller ──► service ──► MongoDB / Gemini / Vapi
```

- **Routes** only map URLs to controller functions.
- **Controllers** handle HTTP: read the request, check ownership, send the response.
- **Services** hold the real logic: prompts, AI calls, grading, statistics.
- **Models** define the MongoDB documents.

### The interview lifecycle

1. **Create** — `POST /api/interviews` saves the settings (role, mode, seniority, difficulty, number of questions, optional resume).
2. **Start** — `POST /api/voice/:id/start`: the server builds the interviewer prompt from the settings + resume,
   creates a Vapi assistant with its private key and returns only the **assistant ID**. The browser joins the call.
3. **Talk** — every finished sentence is saved with `POST /api/voice/:id/transcript`.
4. **Finish** — when the AI hangs up (or you click *End*), `POST /api/voice/:id/complete` marks it done and, in the
   **same MongoDB transaction**, queues two events: `interview.completed` and `vapi.cleanup`.
5. **Grade** — a background worker consumes `interview.completed`, grades the transcript with Gemini and saves the
   report. The feedback page polls `GET /api/feedback/:id` and shows the report as soon as it is ready.

More detail with diagrams: [docs/interview-flow.md](docs/interview-flow.md) · Kafka topics, partitions and the
outbox pattern: [docs/kafka-architecture.md](docs/kafka-architecture.md).

---

## Project structure

```
AI-Interview-Prep/
├── README.md                     ← you are here
├── docker-compose.yml            ← local MongoDB replica set + Kafka + Kafka UI
├── docs/
│   ├── interview-flow.md         ← step-by-step interview flow with diagram
│   ├── kafka-architecture.md     ← topics, partitions, outbox pattern, failure handling
│   └── project-explanation.md    ← how to present this project in an interview
│
├── client/                       ← React frontend (Vite)
│   ├── index.html
│   ├── public/favicon.svg
│   └── src/
│       ├── main.jsx              ← entry: toasts + skeleton theme + <App/>
│       ├── App.jsx               ← route table; restores the logged-in user on refresh
│       ├── index.css             ← Tailwind + shared classes (glass, grid-pattern, gradient-text)
│       ├── constants.js          ← interview modes/difficulties/seniorities, input styles
│       ├── services/api.js       ← axios instance: adds token, logs out on 401
│       ├── store/authStore.js    ← Zustand: user + token
│       ├── hooks/
│       │   ├── useFetch.js           ← load data from a GET endpoint
│       │   ├── usePolling.js         ← re-check background work until it finishes
│       │   └── useVoiceInterview.js  ← all Vapi call logic (start, transcripts, finish)
│       ├── components/
│       │   ├── ui.jsx                ← Logo, Spinner, PrimaryButton, PasswordInput, Page, Card, PageHeader, EmptyState
│       │   ├── Navbar.jsx
│       │   ├── ProtectedRoute.jsx    ← redirects logged-out users to /login
│       │   ├── AuthLayout.jsx        ← shared card for login/register/reset
│       │   └── SpeakerOrb.jsx        ← animated speaker circle on the interview screen
│       └── pages/                ← one file per screen
│           ├── LandingPage.jsx   LoginPage.jsx   RegisterPage.jsx   ResetPasswordPage.jsx
│           ├── DashboardPage.jsx     ← list, filter, bookmark interviews
│           ├── ResumeUploadPage.jsx  ← upload + ATS analysis
│           ├── CreateInterviewPage.jsx
│           ├── InterviewPage.jsx     ← live voice interview room
│           ├── FeedbackPage.jsx      ← AI report
│           ├── AnalyticsPage.jsx
│           └── ProfilePage.jsx
│
└── server/                       ← Express API
    ├── uploads/                  ← resumes live here only while being parsed (git-ignored)
    └── src/
        ├── server.js             ← entry: check config, connect MongoDB, listen
        ├── worker.js             ← Kafka consumer process (EVENT_BUS=kafka)
        ├── app.js                ← middleware + mounts one router per feature
        ├── constants.js          ← modes, difficulties, seniorities
        ├── config/gemini.js      ← Gemini client: generateJSON(prompt)
        ├── routes/               ← URL → controller (auth, resume, interview, voice, feedback, analytics)
        ├── controllers/          ← HTTP handlers for each feature
        ├── events/               ← event-driven layer (see docs/kafka-architecture.md)
        │   ├── topics.js             ← topic names + partition counts
        │   ├── outbox.js             ← inTransaction() + addEvent(): data and event saved atomically
        │   ├── relay.js              ← publishes pending outbox events, retries with backoff
        │   ├── bus.js                ← routes events to Kafka or straight to a handler (inline)
        │   ├── kafka.js · consumers.js ← producer, topic setup, consumer groups + dead-letter
        │   ├── idempotency.js        ← skip events a consumer already processed
        │   └── handlers/             ← resumeAnalyzer, feedbackGenerator, vapiCleaner, notifier
        ├── services/
        │   ├── interviewPrompt.js    ← builds the interviewer's instructions
        │   ├── vapiService.js        ← create/delete Vapi assistants
        │   ├── resumeService.js      ← extract text + Gemini resume analysis
        │   ├── feedbackService.js    ← Gemini grading of a transcript
        │   └── analyticsService.js   ← dashboard statistics
        ├── models/               ← User, Resume, Interview, Transcript, Feedback, OutboxEvent, ProcessedEvent
        ├── middleware/           ← auth (JWT), upload (Multer), rateLimit, errorHandler
        └── utils/                ← http responses, input validation, AI-output sanitizing, email
```

---

## API reference

All routes except register/login/password reset need `Authorization: Bearer <token>`.
Users can only ever access their **own** interviews, resumes and feedback.

| Method | Endpoint                               | Purpose                                   |
| ------ | -------------------------------------- | ----------------------------------------- |
| POST   | `/api/auth/register` · `/api/auth/login` | Create account / sign in → `{ token, user }` |
| GET    | `/api/auth/me`                         | Current user                              |
| PUT    | `/api/auth/me`                         | Update name / email                       |
| POST   | `/api/auth/forgot-password`            | Email a reset link                        |
| POST   | `/api/auth/reset-password/:token`      | Set a new password                        |
| POST   | `/api/resumes`                         | Upload a resume (form field `resume`) → 202, analyzed in the background |
| GET    | `/api/resumes`                         | My resumes                                |
| GET    | `/api/resumes/:id`                     | One resume + analysis status (`processing` / `ready` / `failed`) |
| POST   | `/api/interviews`                      | Create an interview                       |
| GET    | `/api/interviews`                      | My interviews                             |
| GET    | `/api/interviews/:id`                  | One interview                             |
| PUT    | `/api/interviews/:id/bookmark`         | Toggle bookmark                           |
| POST   | `/api/voice/:id/start`                 | Create the Vapi assistant → `{ assistantId }` |
| POST   | `/api/voice/:id/transcript`            | Save one spoken line                      |
| POST   | `/api/voice/:id/complete`              | End the interview                         |
| GET    | `/api/feedback/:id`                    | `{ feedback, status }` — status `pending` while grading |
| POST   | `/api/feedback/:id`                    | Queue grading again (e.g. after a failure) → 202 |
| GET    | `/api/analytics`                       | Dashboard statistics                      |
| GET    | `/api/health`                          | Database state, event-bus mode, outbox backlog (no login) |

---

## Getting started

### Prerequisites

- Node.js 18+
- A MongoDB database (MongoDB Atlas free tier works)
- A [Google AI Studio](https://aistudio.google.com/) API key (Gemini)
- A [Vapi](https://vapi.ai) account (private API key + public key)

### 1. Configure environment variables

Copy the examples and fill in your values:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

**`server/.env`**

| Variable                         | Description                                                      |
| -------------------------------- | ---------------------------------------------------------------- |
| `PORT`                           | API port (default `5000`)                                        |
| `MONGO_URI`                      | MongoDB connection string — must be a **replica set** (Atlas is; locally use `docker compose`) |
| `JWT_SECRET`                     | Random string, **at least 32 characters** (the server refuses to start otherwise) |
| `GEMINI_API_KEY`                 | Google Gemini API key                                            |
| `CLIENT_URL`                     | Frontend URL, used for CORS and password-reset links             |
| `VAPI_API_KEY`                   | Vapi **private** key (creates assistants — keep secret)          |
| `VAPI_PUBLIC_KEY`                | Vapi public key                                                  |
| `SMTP_HOST` … `FROM_NAME`        | Optional email settings. Without them, reset emails go to a free Ethereal test inbox and the preview link is printed in the console |
| `VAPI_MODEL`, `VAPI_VOICE_ID`, … | Optional: change the interviewer's LLM or voice                  |
| `EVENT_BUS`                      | `inline` (default, no Kafka) or `kafka` (run `npm run worker` too)  |
| `KAFKA_BROKERS`, `KAFKA_USERNAME`, `KAFKA_PASSWORD`, `KAFKA_REPLICATION_FACTOR` | Kafka connection (only with `EVENT_BUS=kafka`) |

**`client/.env`**

| Variable               | Description                                  |
| ---------------------- | -------------------------------------------- |
| `VITE_API_URL`         | Backend URL, e.g. `http://localhost:5000/api` |
| `VITE_VAPI_PUBLIC_KEY` | Vapi public key                              |

Generate a JWT secret with:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### 2. Run it

```bash
# terminal 1 — API on http://localhost:5000
cd server
npm install
npm run dev

# terminal 2 — website on http://localhost:5173
cd client
npm install
npm run dev
```

### 3. Vapi dashboard (recommended)

No pre-made assistant is needed: the server creates one per interview. To stop others from misusing your
**public** key, open the Vapi dashboard → your public key and **restrict it to your site's domains** and
**disable transient assistants**.

---

## Scripts

| Where  | Command          | What it does               |
| ------ | ---------------- | -------------------------- |
| server | `npm run dev`    | Start API with auto-reload |
| server | `npm start`      | Start API (production)     |
| server | `npm run worker` | Start Kafka consumers (scale by running more) |
| server | `npm run kafka:topics` | Create the Kafka topics |
| root   | `docker compose up -d` | Local MongoDB replica set + Kafka + Kafka UI |
| client | `npm run dev`    | Start dev server           |
| client | `npm run build`  | Production build → `dist/` |
| client | `npm run lint`   | ESLint                     |
| root   | `npx prettier --write .` | Format all code with the shared `.prettierrc` |

## Reliability (Kafka + outbox)

- Every state change and the event it triggers are saved in **one MongoDB transaction** (transactional outbox),
  so an event can't be lost or published for a change that didn't happen.
- If Kafka is down, events wait in MongoDB and are published automatically when it is back.
- Consumers are idempotent: redelivered messages are skipped, and failures go to a `dead-letter` topic after 3 tries.
- Details and failure table: [docs/kafka-architecture.md](docs/kafka-architecture.md).

## Security notes

- Every database lookup is scoped to the logged-in user.
- The interviewer prompt and the Vapi private key never reach the browser.
- Passwords are hashed with bcrypt; reset tokens are stored hashed and expire after 10 minutes.
- Login, registration, password reset, uploads and AI grading are rate-limited.
- Uploads: PDF/DOCX only, max 5 MB, deleted right after parsing.
- Errors sent to the browser never include internal details.

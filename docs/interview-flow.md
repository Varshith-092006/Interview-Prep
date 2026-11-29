# Interview Flow — From "Create" to Feedback Report

This document follows one voice interview through every file involved.

## Overview

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Page as React page
    participant API as Express API
    participant DB as MongoDB
    participant Vapi
    participant K as Kafka / worker
    participant Gemini

    User->>Page: Fill in role, mode, seniority… (CreateInterviewPage)
    Page->>API: POST /api/interviews
    API->>DB: Save Interview (status: Pending)
    Page->>Page: Navigate to /interview/:id

    User->>Page: Click "Start Interview" (InterviewPage)
    Page->>API: POST /api/voice/:id/start
    API->>DB: Load interview + user's resume
    API->>API: buildSystemPrompt() (services/interviewPrompt.js)
    API->>Vapi: Create assistant (private key)
    API-->>Page: { assistantId }
    Page->>Vapi: vapi.start(assistantId) — browser joins the call

    loop Each spoken sentence
        Vapi-->>Page: "transcript" event (final)
        Page->>API: POST /api/voice/:id/transcript
        API->>DB: Save Transcript line
    end

    Vapi-->>Page: call-end (AI said "This concludes our interview")
    Page->>API: POST /api/voice/:id/complete
    API->>DB: ONE transaction: Interview Completed + outbox events
    API-->>Page: 200 (immediately)
    Page->>Page: Navigate to /feedback/:id, poll status

    API->>K: Outbox relay publishes interview.completed + vapi.cleanup
    K->>Gemini: feedback-generator grades transcript (JSON mode)
    K->>DB: ONE transaction: save Feedback + score + feedback.generated event
    K->>Vapi: vapi-cleaner deletes the assistant
    Page->>API: GET /api/feedback/:id → status ready
```

## Step by step

### 1. Create the interview

- **Frontend:** `client/src/pages/CreateInterviewPage.jsx` loads the user's resumes (`useFetch("/resumes")`),
  validates the form and calls `POST /api/interviews`.
- **Backend:** `routes/interviewRoutes.js` → `controllers/interviewController.js#createInterview`.
  It checks that an attached resume belongs to the user, clamps the question count to 1–20 and saves an
  `Interview` with status `Pending`.

### 2. Start the voice session

- **Frontend:** `InterviewPage.jsx` uses the `useVoiceInterview` hook (`client/src/hooks/useVoiceInterview.js`).
  `start()` calls `POST /api/voice/:id/start`.
- **Backend:** `controllers/voiceController.js#startSession`
  1. Loads the interview with `Interview.findOwned()` (only the owner's).
  2. Loads the attached resume's `parsedData`.
  3. `services/vapiService.js#createAssistant` sends Vapi:
     - the **system prompt** from `services/interviewPrompt.js#buildSystemPrompt` — mode-specific question
       style, difficulty and seniority calibration, resume details, and a strict question limit;
     - the first message, model (`gpt-4o-mini`) and voice (`alloy`);
     - `endCallFunctionEnabled` so the AI can hang up after the last answer.
  4. Saves the assistant ID on the interview (status `Active`) and returns only that ID.
- The browser creates `new Vapi(publicKey)` and calls `vapi.start(assistantId)`.

> The prompt is built and sent to Vapi **by the server**, so users cannot read or change the interviewer's
> instructions, and the private Vapi key never leaves the server.

### 3. During the call

`useVoiceInterview` listens to Vapi events:

| Event                        | What happens                                      |
| ---------------------------- | ------------------------------------------------- |
| `call-start`                 | UI switches to "Interview in progress", timer starts |
| `speech-start` / `speech-end`| AI orb pulses while the AI talks                  |
| `message` → `speech-update`  | Your orb pulses while you talk                    |
| `message` → `transcript`     | **Final** lines are sent to `POST /api/voice/:id/transcript` (partial ones are skipped) |
| `call-end`                   | Runs `finish()`                                   |

`voiceController#saveTranscriptLine` stores each line as a `Transcript` document (speaker `AI` or `User`),
and ignores lines once the interview is completed.

### 4. Finish

`finish()` runs **once** (guarded by a ref, because both the *End* button and `call-end` trigger it):

1. Stop the Vapi call.
2. `POST /api/voice/:id/complete` — in **one MongoDB transaction** the interview becomes `Completed`
   (`feedbackStatus: pending`) and two outbox events are written: `interview.completed` and `vapi.cleanup`.
   Calling it twice is harmless: an already completed interview queues nothing new.
3. Navigate to `/feedback/:id` right away.

### 5. Grade in the background

The outbox relay publishes `interview.completed` (to Kafka, or straight to the handler when `EVENT_BUS=inline`).
The `feedback-generator` handler ([`events/handlers/feedbackGenerator.js`](../server/src/events/handlers/feedbackGenerator.js)):

1. Skips the event if it was already processed (idempotent consumer) or a report already exists.
2. If the candidate never spoke, marks the interview `no_answers` (no retry, no invented score).
3. Grades the transcript with Gemini (`services/feedbackService.js#gradeInterview`, JSON mode, 0–10 rules, sanitized output).
4. In one transaction: saves the `Feedback`, sets `Interview.score` + `feedbackStatus: ready`, and writes a
   `feedback.generated` outbox event (consumed by the `notifier`).
5. On Gemini errors it is retried; after the last attempt the interview is marked `failed`.

Meanwhile `vapi-cleaner` deletes the Vapi assistant. See [kafka-architecture.md](kafka-architecture.md).

### 6. Show the report

`FeedbackPage.jsx` polls `GET /api/feedback/:id` (via `usePolling`) while the status is `pending`, then shows score rings, overall feedback, strengths,
weaknesses, recommendations and an expandable per-question analysis. If grading failed, it offers a
**Generate feedback** button (`POST /api/feedback/:id` queues the event again).

## Data model

```
User ──< Resume
  │
  └──< Interview >── Resume (optional)
          │
          ├──< Transcript   (one per spoken line)
          └──  Feedback     (one per interview)
```

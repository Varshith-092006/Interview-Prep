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
    API->>Vapi: Delete assistant
    API->>DB: Interview status: Completed
    Page->>API: POST /api/feedback/:id
    API->>DB: Load transcript
    API->>Gemini: Grade transcript (JSON mode)
    API->>DB: Save Feedback, set Interview.score
    Page->>Page: Navigate to /feedback/:id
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
2. `POST /api/voice/:id/complete` → status `Completed`, Vapi assistant deleted.
3. `POST /api/feedback/:id` → grading (next step).
4. Navigate to `/feedback/:id`. If nothing was said, the server answers `422` and the user is sent back to
   the dashboard with an explanation instead.

### 5. Grade with Gemini

`controllers/feedbackController.js#generateFeedback` → `services/feedbackService.js#getOrCreateFeedback`:

1. Returns existing feedback if there is one.
2. Refuses (422) if the candidate never spoke.
3. Sends the transcript to Gemini with explicit 0–10 scoring rules (`config/gemini.js#generateJSON`, JSON mode, one retry).
4. Cleans the answer (`utils/sanitize.js`): numbers clamped to 0–10, a 0–100 reply converted, lists forced to strings.
5. Saves one `Feedback` document (unique per interview) and sets `Interview.score` to the mean of the three scores.

Simultaneous requests for the same interview share one Gemini call, so a double click can't create two reports.

### 6. Show the report

`FeedbackPage.jsx` loads `GET /api/feedback/:id` and shows score rings, overall feedback, strengths,
weaknesses, recommendations and an expandable per-question analysis. If grading failed earlier, it offers a
**Generate feedback** button.

## Data model

```
User ──< Resume
  │
  └──< Interview >── Resume (optional)
          │
          ├──< Transcript   (one per spoken line)
          └──  Feedback     (one per interview)
```

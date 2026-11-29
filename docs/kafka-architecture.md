# Background Jobs: Kafka + Outbox

Slow work (Gemini calls, deleting Vapi assistants, emails) runs as **background jobs**, so a request can
answer straight away. With Kafka, many worker processes can share those jobs.

## The 5 files

| File | What it does |
| ---- | ------------ |
| [`events/topics.js`](../server/src/events/topics.js) | The list of topics and how many partitions each one has |
| [`events/outbox.js`](../server/src/events/outbox.js) | `inTransaction()` + `addEvent()`: save the data and its job together |
| [`events/relay.js`](../server/src/events/relay.js) | Every second: send waiting jobs to Kafka (or run them directly without Kafka) |
| [`events/kafka.js`](../server/src/events/kafka.js) | Connect, send to a topic, create topics, read topics (consumers) |
| [`events/handlers/`](../server/src/events/handlers/index.js) | The code each job runs, plus a check so a job never runs twice |

## Topics, partitions and consumer groups

```mermaid
flowchart LR
    API["API server<br/>(relay)"]

    T1[["resume.uploaded<br/>6 partitions · key userId"]]
    T2[["interview.completed<br/>6 partitions · key interviewId"]]
    T3[["vapi.cleanup<br/>3 partitions · key interviewId"]]
    T4[["feedback.generated<br/>3 partitions · key userId"]]

    C1("resume-analyzer")
    C2("feedback-generator")
    C3("vapi-cleaner")
    C4("notifier")

    API --> T1 --> C1
    API --> T2 --> C2
    API --> T3 --> C3
    API --> T4 --> C4
    C2 -. queues .-> API
```

| Topic                 | Partitions | Key           | Created by                       | Consumer group       | What the job does                           |
| --------------------- | ---------- | ------------- | -------------------------------- | -------------------- | ------------------------------------------- |
| `resume.uploaded`     | 6          | `userId`      | `POST /api/resumes`              | `resume-analyzer`    | Gemini resume analysis → `Resume` ready     |
| `interview.completed` | 6          | `interviewId` | `POST /api/voice/:id/complete`, `POST /api/feedback/:id` | `feedback-generator` | Gemini grading → `Feedback` saved |
| `vapi.cleanup`        | 3          | `interviewId` | `complete` / `start` (old assistant) | `vapi-cleaner`   | Deletes the Vapi assistant                  |
| `feedback.generated`  | 3          | `userId`      | `feedback-generator` job         | `notifier`           | "Your report is ready" email (if SMTP set)  |

**Why these numbers?** One partition is read by only one worker in a group, so the partition count is the
most workers that can share a topic. The two Gemini topics get 6; the light ones get 3. The key keeps all
jobs for one interview in the same partition, so they run in order.

## The flow

```mermaid
sequenceDiagram
    participant C as Controller
    participant DB as MongoDB
    participant R as Relay
    participant K as Kafka
    participant W as Worker

    C->>DB: in ONE transaction: update interview + add OutboxEvent (pending)
    C-->>C: reply to the browser immediately
    loop every second
        R->>DB: find pending jobs
        R->>K: send to the topic
        R->>DB: mark published (or retry later if Kafka is down)
    end
    K->>W: deliver the message
    W->>DB: already done? (ProcessedEvent) → skip
    W->>W: run the job (Gemini…)
    W->>DB: save the result, record ProcessedEvent
```

## What happens when something fails

| Failure                         | Result |
| ------------------------------- | ------ |
| Crash while saving              | The transaction saves nothing, so there's no half-done data. |
| **Kafka is down**               | Jobs stay `pending` in MongoDB. The relay retries (2s, 4s, 8s … max 60s) until Kafka is back. Nothing is lost. `GET /api/health` shows how many are waiting. |
| The same job arrives twice      | `ProcessedEvent` remembers finished jobs, so the repeat is skipped. |
| Worker crashes during a job     | Kafka gives the message to a worker again; the "already done" check prevents double work. |
| Gemini/Vapi error               | The worker tries 3 times. If all fail, the interview/resume is marked `failed` and the UI shows a Retry button. |
| Nothing was said in the interview | Not retried: the interview is marked `no_answers` with an explanation. |

## Two modes: `EVENT_BUS`

| `EVENT_BUS`        | Where jobs run                                     | Needs Kafka | Use for                      |
| ------------------ | -------------------------------------------------- | ----------- | ---------------------------- |
| `inline` (default) | Inside the API: the relay runs the job itself      | No          | Simple hosting (Render), dev |
| `kafka`            | In `npm run worker` processes (start more to scale) | Yes        | Bigger scale                 |

Both modes use the outbox and the same job code. Without Kafka, a job that fails 5 times is marked `failed`.

## Run it locally with Kafka

```bash
docker compose up -d        # MongoDB replica set + Kafka + Kafka UI (http://localhost:8080)

# server/.env
#   MONGO_URI=mongodb://localhost:27017/prepwise?replicaSet=rs0
#   EVENT_BUS=kafka
#   KAFKA_BROKERS=localhost:9092

cd server
npm run dev                 # API + relay (also creates the topics)
npm run worker              # reads the topics and runs the jobs; start more copies to scale
```

Try the "Kafka is down" case: `docker compose stop kafka`, finish an interview (the API still answers),
watch `GET /api/health` → `outbox.pending` go up, then `docker compose start kafka` and watch it go back to 0.

## Production notes

- MongoDB must be a replica set (MongoDB Atlas always is); transactions need it.
- Hosted Kafka: set `KAFKA_BROKERS`, `KAFKA_USERNAME` and `KAFKA_PASSWORD` (TLS is turned on automatically).
- Run the worker as a separate service (e.g. a Render *Background Worker* with start command `npm run worker`).

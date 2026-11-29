# Event-Driven Architecture: Kafka + Transactional Outbox

Slow or external work (Gemini calls, Vapi cleanup, emails) runs in background workers fed by Kafka, so
HTTP requests return immediately and the heavy work scales horizontally.

## Topics, partitions and consumer groups

```mermaid
flowchart LR
    API["API server<br/>(outbox relay)"]
    FW["Feedback worker<br/>(outbox relay)"]

    T1[["resume.uploaded<br/>6 partitions · key userId"]]
    T2[["interview.completed<br/>6 partitions · key interviewId"]]
    T3[["vapi.cleanup<br/>3 partitions · key interviewId"]]
    T4[["feedback.generated<br/>3 partitions · key userId"]]
    DLQ[["dead-letter<br/>3 partitions"]]

    C1("resume-analyzer")
    C2("feedback-generator")
    C3("vapi-cleaner")
    C4("notifier")
    OPS("Ops review / replay")

    API --> T1 --> C1
    API --> T2 --> C2
    API --> T3 --> C3
    FW --> T4 --> C4
    C1 & C2 & C3 & C4 -. after 3 failed attempts .-> DLQ --> OPS
```

| Topic                 | Partitions | Key           | Produced by                      | Consumer group       | What the consumer does                      |
| --------------------- | ---------- | ------------- | -------------------------------- | -------------------- | ------------------------------------------- |
| `resume.uploaded`     | 6          | `userId`      | `POST /api/resumes`              | `resume-analyzer`    | Gemini resume analysis → `Resume` ready     |
| `interview.completed` | 6          | `interviewId` | `POST /api/voice/:id/complete`, `POST /api/feedback/:id` | `feedback-generator` | Gemini grading → `Feedback` saved |
| `vapi.cleanup`        | 3          | `interviewId` | `complete` / `start` (old assistant) | `vapi-cleaner`   | Deletes the Vapi assistant                  |
| `feedback.generated`  | 3          | `userId`      | `feedback-generator`             | `notifier`           | "Your report is ready" email (if SMTP set)  |
| `dead-letter`         | 3          | original key  | any consumer, after 3 failures   | — (manual)           | Inspect in Kafka UI, fix, replay            |

**Why these numbers?** A partition is consumed by at most one member of a group, so partitions = the
maximum parallelism. The two Gemini-bound topics get 6 (run up to 6 workers); the light ones get 3.
Keys keep all events of one interview on one partition, so they're processed in order.
Replication factor is configurable (`KAFKA_REPLICATION_FACTOR`, use 3 in production).

## Transactional outbox (no lost events)

Writing to MongoDB and *then* to Kafka is unsafe: if Kafka is down, or the process crashes between the two
writes, the event is lost and the interview is never graded. Instead:

```mermaid
sequenceDiagram
    participant C as Controller
    participant DB as MongoDB
    participant R as Outbox relay
    participant K as Kafka
    participant W as Worker (consumer group)

    C->>DB: BEGIN TRANSACTION
    C->>DB: update interview (status: Completed)
    C->>DB: insert OutboxEvent (status: pending)
    C->>DB: COMMIT (both or neither)
    C-->>C: respond 200 immediately
    loop every second
        R->>DB: claim due events (atomic lock)
        R->>K: produce (idempotent producer, acks=all)
        R->>DB: mark published
    end
    K->>W: deliver message
    W->>DB: already processed? (ProcessedEvent)
    W->>W: do the work (Gemini…)
    W->>DB: save result (+ next outbox event) in one transaction
    W->>DB: record ProcessedEvent
    W-->>K: commit offset
```

Code: [`events/outbox.js`](../server/src/events/outbox.js) (write), [`events/relay.js`](../server/src/events/relay.js) (publish),
[`events/consumers.js`](../server/src/events/consumers.js) (consume), [`events/idempotency.js`](../server/src/events/idempotency.js) (dedupe).

## What happens when something fails

| Failure                                  | Result                                                                                                  |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| MongoDB write fails / request crashes    | Transaction rolls back → **no data and no event**. Nothing half-done.                                    |
| **Kafka broker down**                    | Events stay `pending` in MongoDB; the relay retries with backoff (2s → 60s max), **forever**. When the broker returns they are published in order. `GET /api/health` shows the backlog. |
| Relay instance dies mid-publish          | Its lock expires after 2 minutes and another instance (or the restarted one) takes the event over.        |
| Duplicate publish (retry after timeout)  | Idempotent producer de-duplicates in the broker; consumers also skip already-processed event IDs.         |
| Worker crashes mid-message               | Offset isn't committed → Kafka redelivers → `ProcessedEvent` check + idempotent handlers prevent double work. |
| Gemini/Vapi error                        | Retried 3× with backoff, then sent to `dead-letter`; the interview/resume is marked `failed` so the UI can offer a retry. |
| Permanent problem (e.g. nothing said)    | Not retried: the interview is marked `no_answers` with an explanation.                                   |

## Two modes: `EVENT_BUS`

| `EVENT_BUS`        | Where handlers run                                 | Needs Kafka | Use for                         |
| ------------------ | -------------------------------------------------- | ----------- | ------------------------------- |
| `inline` (default) | Inside the API process, called by the relay        | No          | Simple hosting (Render), dev    |
| `kafka`            | In `npm run worker` processes (scale horizontally) | Yes         | Production scale                |

Both modes use the outbox and the same handlers. In inline mode a handler that fails 5 times marks the
outbox event `failed` (the inline equivalent of the dead-letter topic).

## Run it locally with Kafka

```bash
docker compose up -d                       # MongoDB replica set + Kafka + Kafka UI (http://localhost:8080)

# server/.env
#   MONGO_URI=mongodb://localhost:27017/prepwise?replicaSet=rs0
#   EVENT_BUS=kafka
#   KAFKA_BROKERS=localhost:9092

cd server
npm run kafka:topics                       # creates the 5 topics (the worker also does this)
npm run dev                                # API + outbox relay
npm run worker                             # consumers — start more copies to scale
```

Try the broker-failure case: `docker compose stop kafka`, finish an interview (the API still answers),
watch `GET /api/health` → `outbox.pending` grow, then `docker compose start kafka` and see it drain.

## Production notes

- MongoDB must be a replica set (MongoDB Atlas always is).
- Managed Kafka: set `KAFKA_BROKERS`, `KAFKA_USERNAME`, `KAFKA_PASSWORD` (SASL/TLS is enabled automatically), and `KAFKA_REPLICATION_FACTOR=3`.
- Run the worker as a separate service (e.g. a Render *Background Worker* with start command `npm run worker`).
- The relay can run on every API instance; set `RUN_RELAY=false` where you don't want it.

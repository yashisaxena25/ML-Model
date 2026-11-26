# WPOC Health Assessment REST API (planned)

The prototype's data layer (`assets/js/data.js`) mirrors these endpoints. Swapping the sample arrays for `fetch()` calls to these routes connects a real backend without changing the screens.

Base path: `/api/v1`. All responses are JSON. Admin routes need the `admin` or `reviewer` role.

| Method | Path | Purpose |
|---|---|---|
| GET | `/symptoms?category=&q=` | Searchable symptom list (active only) |
| POST | `/evaluations` | Body `{symptoms:[{id,severity,duration,frequency}]}` → `{redFlags[], crisis, results[]}` |
| GET | `/conditions/:id` | Condition details (approved and active only) |
| GET | `/conditions/:id/treatments` | General treatment, lifestyle and prevention guidance |
| GET | `/doctors?specialization=&lat=&lng=&radiusKm=&minRating=&maxFee=&sort=` | Doctor search |
| GET | `/doctors/:id` | Doctor profile, availability and reviews |
| GET | `/hospitals/nearby?lat=&lng=&radiusKm=` | Nearby hospitals and clinics |
| POST | `/appointments` | Request a booking `{doctorId, slotAt, reason}` |
| GET / PATCH | `/appointments` · `/appointments/:id` | List or cancel bookings |
| GET / PUT | `/me/health-profile` | Health profile (encrypted at rest) |
| GET | `/communities` | Community list |
| POST / DELETE | `/communities/:id/members` | Join or leave |
| GET / POST | `/communities/:id/posts` | Feed; posting requires `consentGiven: true` |
| POST | `/posts/:id/comments` · `/posts/:id/like` · `/posts/:id/bookmark` | Interactions |
| POST | `/posts/:id/report` | Report content or misinformation |
| POST | `/ai/chat` | Server-side AI assistant (see below) |
| * | `/admin/*` | Manage symptoms, conditions, links, treatments, doctors, hospitals, communities, moderation, AI sources |

## Evaluation engine

Implemented client-side in `evaluate()` in `assets/js/app.js`; move it to the server as is.

- Key symptoms weigh 2 and common symptoms 1. Symptoms marked Severe get a ×1.15 boost.
- Score = 70% weighted coverage of the condition's symptoms + 30% coverage of the user's symptoms.
- Duration of 2 weeks or more boosts chronic conditions; shorter durations boost acute ones.
- Output is a label (Strong, Moderate or Limited match) plus "matches X of Y symptoms". There are no probability percentages.
- Red-flag rules run first and are returned separately, so the UI can show urgent guidance before any results.

## AI assistant (`POST /ai/chat`)

```
client → /ai/chat {sessionId, message, context:{selectedSymptoms, results}}
       → guardrails (pre): crisis / emergency / prescribing detection
       → retriever: vector search over APPROVED knowledge sources only
       → provider adapter: OpenAI | Azure OpenAI | Anthropic | …  (keys in server secrets)
       → guardrails (post): no diagnosis claims, no medicines or doses, cite sources
       → ai_chat_history (with consent)
```

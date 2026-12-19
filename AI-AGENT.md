# PawVago AI travel agent

The "Ask PawVago AI" widget now talks to an agent instead of a plain chatbot. The model plans a pet trip by calling read-only tools over PawVago's own reviewed data, then answers with the checks it ran and the official sources it used.

## How it works

`travel-assistant.js` (widget) → `api/travel-assistant.js` (auth, input checks, rate limit, daily quota) → `lib/travel-agent.js` (agent loop) → `lib/agent-tools.js` (tools).

The agent stays inside the existing `api/travel-assistant.js` function, because the Hobby plan allows at most 12 functions.

| Tool | What it does | Data |
|---|---|---|
| `get_my_pets_and_trips` | Reads the member's saved pet and latest trips with the member's own token (row-level security). Only name, species, breed and weight for pets, and cities, countries, date, mode and status for trips. | Supabase `pets`, `trips` |
| `check_airlines` | Cabin and checked-hold screen with the same matcher as the journey checker. With airline names it gives details. Without names it gives a broad screen, labelled as NOT confirming that the airline flies the route. | `data/pet-policy-snapshot.json`, `airline-matcher.js` |
| `get_entry_requirements` | Documents, vaccinations and dated deadlines | `compliance-engine.js` |
| `get_rail_operators` | Train operators' pet rules and cross-border blocks | `data/rail-pet-policies.json`, `travel-engine.js` |
| `find_pet_places` | Link to the PawVago places directory for a covered city | `data/places-cities.json` |
| `search_official_sources` | Live web search, only when PawVago data has no answer, once per question | OpenAI search model |

## Safety and cost limits

- Every tool is read-only. The agent cannot book, pay, send messages or change data.
- Tool arguments are validated in `lib/agent-tools.js`. Unknown tools, bad JSON and oversized arguments fail safely.
- Clients can only send `message`, `history` and `lang`. History keeps only user and assistant text, so a client cannot inject system or tool messages.
- Tool results and web pages are treated as data in the system prompt.
- Per question, the agent makes at most 5 model calls, runs at most 4 tools per step and 1 live search, and stops within a 50-second budget. The function's `maxDuration` is 60 s.
- One question uses one unit of the existing daily AI quota (`reserve_ai_request`). There is also a per-IP burst limit (`travel-agent`, 30 per 10 minutes).
- Logs hold only provider status codes, never messages, tokens or keys.

## Settings (Vercel environment variables)

| Variable | Default | Meaning |
|---|---|---|
| `PAWVAGO_AGENT` | on | Set to `off` to go back to the plain chat reply (rollback). |
| `PAWVAGO_AGENT_MODEL` | `OPENAI_MODEL`, then `gpt-6-luna` | Model that runs the agent |
| `PAWVAGO_AGENT_REASONING` | `low` | Reasoning effort. If the model rejects it, the agent retries once with a compatible setting. |
| `PAWVAGO_SEARCH_MODEL` | `gpt-5-search-api` | Model for live web search |

The agent also uses the existing `OPENAI_API_KEY`, `PV_AI_SUPABASE_URL`, `PV_AI_SUPABASE_ANON_KEY` and `PV_AI_QUOTA_SECRET`.

## Tests

`node --test tests/travel-agent.test.mjs` covers the tools against the real data files, the loop's limits, the model fallback and the API boundary. No network access is used.

## Next steps (not in this version)

- Route check: call the existing flight-route lookup (`lib/flight-routes.js`) so the agent lists only airlines that fly the route on the travel date.
- Actions with member confirmation: save a trip, turn on Smart Timeline reminders, start a Verified Trip File.
- Partner links for pet-friendly hotels at the destination.
- Streaming replies and translated widget text.

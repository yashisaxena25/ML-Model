# WPOC Health Assessment — AI health symptom checker prototype

<img src="assets/img/wpoc-logo.png" alt="White Polar Consultancy" width="320">

A clickable prototype of an AI-powered health guidance platform, built by **White Polar Consultancy (WPOC)**. Every screen in the brief works, using sample data.

> Health information only. WPOC Health Assessment is not a diagnostic service. All medical content, doctors, hospitals, reviews and community posts are **sample data** and must be reviewed by qualified clinicians before any production use.

## Run it

There's no build step. Serve the folder locally:

```powershell
python -m http.server 5173 --bind 127.0.0.1
```

Open <http://127.0.0.1:5173>. This loopback address permits browser geolocation and matches the backend's allowed local CORS origins. The app also needs internet access for its web font, OpenStreetMap map tiles, and the nearby-care service. Bookings, profile and bookmarks are saved in the browser's localStorage. Settings → Reset demo data clears them.

## Connect the existing ML service

The symptom check sends supported symptom names to the existing FastAPI `POST /predict` endpoint. Severity, duration and frequency are displayed by the prototype but are not inputs to this model. Symptoms without a close match in the model are listed and excluded from the request. The result is a single model prediction, not the prototype's sample ranked condition matches.

Open two PowerShell terminals at the repository root. In the first, start the backend:

```powershell
cd .\ml-service
.\.venv\Scripts\Activate.ps1
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8765
```

In the second, serve this folder on a port allowed by the backend's current CORS settings:

```powershell
cd .\WPOC-HealthAssessmentModel\WPOC-HealthAssessmentModel
python -m http.server 5173 --bind 127.0.0.1
```

Open <http://127.0.0.1:5173>. The frontend calls `http://127.0.0.1:8765` by default. To use a different backend URL, add `?apiUrl=http://127.0.0.1:8765` to the page address. The health assistant also uses the existing backend and needs `GROQ_API_KEY` configured in the backend environment; the symptom prediction does not need that key.

## Deploy the frontend to Vercel

Import the repository into Vercel and set **Root Directory** to `WPOC-HealthAssessmentModel/WPOC-HealthAssessmentModel`, **Framework Preset** to **Other**, leave **Build Command** blank, and set **Output Directory** to `.`. Before deploying, change `window.WPOC_API_URL` in `assets/js/config.js` to your Render service's public origin (for example, `https://your-service.onrender.com`, without a trailing slash). This file contains a public API URL, never a secret. In Render, set `CORS_ORIGINS` to the exact Vercel production origin and any custom domain origin, separated by commas. Keep Geoapify and Groq keys only in the backend environment.

## Nearby hospitals and clinics

The nearby-care page uses the existing FastAPI `POST /nearby` endpoint backed by Geoapify Geocoding and Places. Add `GEOAPIFY_API_KEY` to `ml-service/.env`; the key stays on the backend and is never sent to this frontend. Device location is requested only after selecting **Use my location**; city, address and postal-code search are also available. Results are capped at 60 places within 10 km; the radius slider filters those loaded results locally. Distances shown are straight-line distances, not travel times. Place coverage and address details depend on the provider data. The page uses Leaflet 1.9.4 and OpenStreetMap raster tiles, with Geoapify and OpenStreetMap attribution. Ratings, consultation fees, and specialties are shown only when provider data supplies them.

## Folder structure

```
WPOC-HealthAssessmentModel/
├── index.html                  App shell (sidebar nav + main view)
├── assets/
│   ├── css/styles.css          Theme (light/dark), layout, components
│   ├── js/data.js              Sample data layer: symptoms, conditions, doctors, hospitals, communities
│   ├── js/app.js               Evaluation engine, views, AI assistant demo, admin, event handling
│   ├── js/table-labels.js      Mobile labels for stacked tables
│   └── img/              wpoc-logo.png, wpoc-logo-white.png (dark mode), wpoc-mark.png (favicon)
├── data/seed/*.json            Seed data for the database (generated from data.js)
├── database/schema.sql         PostgreSQL schema — 17 tables
└── docs/API.md                 Planned REST API, evaluation rules, AI/RAG flow
```

## Screens

Home dashboard · Check your symptoms · Possible conditions · Treatment & guidance · Find doctors · Nearby hospitals (map) · Patient community · AI health assistant · My health profile · My appointments · Settings · Admin panel (content, review workflow, links between conditions and symptoms, moderation, AI sources, schema).

## Safety behaviour built in

- Emergency red flags (heart attack, stroke, meningitis, coughing blood and others) show an urgent-care warning before any results.
- Selecting thoughts of self-harm shows crisis resources (112, Tele-MANAS 14416).
- Results show match labels and symptom counts, never probability percentages.
- No medicines or doses are prescribed anywhere. The assistant refuses dosing questions.
- Only conditions that are approved and active feed the engine and the assistant.
- Community posts are anonymous by default and need explicit consent. Reported posts are hidden until a moderator reviews them.

## Next phase

1. Next.js frontend: port each `V.*` view in `app.js` to a React component.
2. FastAPI or Node backend implementing `docs/API.md`; load `database/schema.sql` and `data/seed/*.json`.
3. Auth with roles (patient, doctor, reviewer, admin).
4. AI: provider adapter plus a vector index over approved sources (RAG).
5. Maps: Google Maps adapter with the browser Geolocation API.
6. Clinical review of all content before launch.

## Branding

White Polar Consultancy branding is applied throughout:

- **Logo:** the full WPOC logo at the top of the sidebar and in the footer. A white version is used in dark mode, and the WPC monogram is the favicon and the mobile top-bar mark.
- **Primary colour:** WPOC navy `#262076` for headings, primary buttons, active navigation and selections. In dark mode it switches to a lavender tint (`#b9b4f7`) on a deep-navy background.
- **Supporting colours:** teal, blue and green for health accents. Red is reserved for urgent-care warnings.
- **Type:** Raleway for headings, matching the logo's geometric lettering, and Figtree for body text.

All brand values are CSS variables at the top of `assets/css/styles.css` (`--brand`, `--brands`, `--onb`).

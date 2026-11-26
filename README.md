# Oye-Tabiyat Disease Prediction

Oye-Tabiyat is an educational symptom exploration app. Its predictions and health information are not a diagnosis or a substitute for care from a clinician.

## Architecture

- `frontend/` contains the existing React and Vite interface.
- `ml-service/` contains the FastAPI service, symptom preprocessing, and the trained scikit-learn model in `models/disease_model.joblib` with its feature order in `models/symptom_columns.joblib`.
- `ml-service/data/disease_info.json` supplies the additional information shown with a prediction.
- Prediction history is held in API process memory. The most recent 1,000 predictions are retained, and history is cleared when the API restarts. The project does not use a database.
- Optional AI interpretation and chat use Groq when `GROQ_API_KEY` is configured. Nearby care search uses Geoapify geocoding and Places APIs, with the API key kept in the backend environment.

## Requirements

Install Python 3.10 or newer and Node.js 20 or newer. Use the dependencies in `ml-service/requirements.txt` and `frontend/package.json`.

## Install and run

Open two PowerShell terminals in the repository root.

### Backend and ML service

```powershell
cd .\ml-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8765
```

### Frontend

```powershell
cd .\frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

## Configuration

The frontend reads `VITE_API_URL` from `frontend/.env`. The default in `.env.example` is `http://localhost:8765`.

The backend can run predictions without environment variables. Add `GROQ_API_KEY` to `ml-service/.env` to enable AI interpretation and chat. Nearby address and place searches require `GEOAPIFY_API_KEY` in `ml-service/.env`; copy the blank setting from `ml-service/.env.example` and obtain a key from [Geoapify MyProjects](https://myprojects.geoapify.com/). Keep the key on the backend, never put it in frontend files, and restrict it to the backend server's IP when practical. Do not commit `ml-service/.env`. Geoapify's current free plan lists 3,000 credits per day; usage depends on API calls and returned place counts, and paid plans are optional for higher usage. The nearby results and map tiles require internet access.

## Use predictions

Choose one or more symptoms and select **Explore result**. The frontend sends the symptom names to the API, which maps supported names to the saved model's feature columns and returns the model prediction, confidence when available, feature explanation, disease information, and a disclaimer. Empty selections are rejected in the interface and by API request validation.

## API endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/` | API status message |
| `GET` | `/health` | Service and model health |
| `POST` | `/predict` | Predict from `symptoms` and a browser `guest_id` |
| `GET` | `/history?guest_id=...` | Read recent in-memory predictions for that browser |
| `POST` | `/ai-analyze` | Optional Groq interpretation of a model result |
| `POST` | `/chat` | Optional health information chat through Groq |
| `POST` | `/nearby` | Search for nearby clinics and hospitals |
| `GET` | `/docs` | Interactive API documentation |

Prediction request example:

```json
{
  "symptoms": ["headache", "nausea"],
  "guest_id": "a-browser-generated-id"
}
```

## Troubleshooting

- If Uvicorn reports `Could not import module "app"` while your current directory is `ml-service`, use `main:app`: the FastAPI instance is named `app` in `main.py`, and there is no `app.py` module. Start it with `python -m uvicorn main:app --reload --host 127.0.0.1 --port 8765` from `ml-service`.
- If the frontend cannot reach the API, check that the backend is running on port `8765` and that `VITE_API_URL` matches it. Restart Vite after changing `.env`.
- If browser requests fail due to CORS, use the default Vite ports 5173 or 5174, which the API allows.
- If AI features report that they are not configured, add a valid `GROQ_API_KEY` to `ml-service/.env` and restart the API. Predictions do not require this key.
- History belongs to the running API process and clears on restart. Separate API worker processes keep separate in-memory histories.
- If model loading fails, reinstall the pinned backend dependencies from `ml-service/requirements.txt` and keep both model files under `ml-service/models/`.

## Deployment: Render backend

Create a Render **Web Service** connected to this repository, with **Root Directory** set to `ml-service` and **Language** set to Python 3. Use these commands:

- Build Command: `pip install -r requirements.txt`
- Start Command: `uvicorn main:app --host 0.0.0.0 --port $PORT`

Render provides `PORT`; do not hardcode a production port. Add the environment variables in the Render service dashboard:

- `CORS_ORIGINS`: comma-separated frontend origins, such as `https://your-project.vercel.app` (add your custom domain too, if you use one). Enter origins only, with no path or trailing slash. The backend also keeps the local Vite origins allowed.
- `GEOAPIFY_API_KEY`: required for `/nearby` address and place searches.
- `GROQ_API_KEY`: optional; required for `/chat` and `/ai-analyze`.
- `GROQ_MODEL`: optional; defaults to the value in `main.py` when omitted.

Do not set `PORT` manually or put API keys in frontend files. Model files are loaded relative to `main.py` and must remain in `ml-service/models/`.

## Deployment: Vercel frontend

Import the same repository as a Vercel project with **Root Directory** set to `WPOC-HealthAssessmentModel/WPOC-HealthAssessmentModel`, **Framework Preset** set to **Other**, **Build Command** left blank, and **Output Directory** set to `.`. No frontend build or Vercel environment variable is needed. Before deployment, set `window.WPOC_API_URL` in `assets/js/config.js` to the Render service origin, for example `https://your-service.onrender.com` (no trailing slash). This URL is public; keep all API keys in Render. Deploy the static frontend and add its final Vercel production/custom-domain origins to the backend's `CORS_ORIGINS`, then redeploy the backend.

## Repository publishing checks

The repository currently tracks `frontend/node_modules` and has an existing staged removal for `frontend/.env`. Keep the existing React worktree changes intact, but do not stage or publish the repository wholesale without reviewing the staged and untracked files. Check the history and rotate any credential that may have been present in a previously committed `.env` file. Add only the intended project files to a deployment commit; local training CSVs and the downloaded WPOC archive are ignored by `.gitignore`.

# CausalSepsis — Real-Time Clinical Risk Prediction System

CausalSepsis is an end-to-end clinical risk-monitoring demo that combines real-time patient telemetry, explainable sepsis-risk predictions, causal discovery, and counterfactual intervention simulations. Built with React, Vite, FastAPI, Python, and machine-learning libraries, it provides an interactive dashboard for exploring ICU patient risk, vital-sign trends, uncertainty, and model-generated recommendations.

The project demonstrates how predictive analytics and causal reasoning can be presented in a practical clinical interface. It includes a React-based monitoring dashboard, a REST API for patient and intervention data, and an experimental Python backend for data processing and risk modeling.

> **Important:** This is a research/demo application, not a medical device. Its sample data and model outputs are illustrative and must not be used to diagnose, treat, or make decisions about patients.

## Technology Stack

- **Frontend:** React, Vite, Chart.js, Recharts, Bootstrap, and Framer Motion
- **Backend:** FastAPI and Uvicorn
- **Data and ML:** Python, NumPy, pandas, scikit-learn, XGBoost, PyTorch, SHAP, and MLflow
- **Causal Analysis:** NetworkX, SciPy, and counterfactual intervention simulations

## Screenshots

### ICU ward overview

[![CausalSepsis ICU ward overview](docs/images/ward-overview.png)](docs/images/ward-overview.png)

### Model explainability

[![CausalSepsis model explainability view](docs/images/model-explainability.png)](docs/images/model-explainability.png)

Screenshots show the demonstration interface and may contain illustrative metrics and patient identifiers.

## Features

- ICU cohort overview with risk tiers, ward filters, and patient summaries.
- Patient monitor with vital-sign timelines and a patient-specific causal graph.
- Counterfactual intervention simulator exposed through the API.
- Model explainability and alert configuration views.
- FastAPI endpoints for listing patients, retrieving patient details, and simulating interventions.

## Requirements

- Python 3.10
- Node.js and npm

## Run locally

Run the backend and frontend in separate terminals from the project root.

### 1. Backend

```powershell
py -3.10 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m backend.main
```

The API listens at `http://localhost:8000`. Its interactive API documentation is at `http://localhost:8000/docs`.

### 2. Frontend

```powershell
cd frontend
npm ci
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`).

Stop either server with **Ctrl+C** in its terminal.

## Sample data

The repository includes small sample telemetry files for the local demo. To regenerate them, run this from the project root after installing the backend dependencies:

```powershell
.\.venv\Scripts\python.exe generate_data.py
```

## API endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/` | API status and feature summary |
| `GET` | `/patients` | List available demo patients |
| `GET` | `/patient/{patient_id}` | Retrieve patient risk, timeline, causal graph, and recommendations |
| `POST` | `/simulate` | Simulate an intervention for a patient |

## Project layout

```text
backend/       FastAPI app, data processing, causal discovery, and model code
data/          Small demo telemetry samples
docs/images/   README screenshots
frontend/      React and Vite application
scripts/       Training and deployment helper scripts
```
<<<<<<< HEAD
# WildGuard 🌿

**AI-Powered Voice Verification for Wildlife Conservation**

WildGuard helps forest departments verify the authenticity of voice-based incident reports from field rangers. It uses two Detectif.ai models:
- **Eidos** – Verifies whether the speaker matches a registered forest ranger
- **Aletheia** – Detects whether the recording contains AI-generated or synthetic speech

> ⚠️ WildGuard verifies **voice authenticity**, not whether the reported incident actually happened.

---

## Project Structure

```
HACATHON/
├── wildguard-frontend/     # React + TypeScript + Tailwind CSS
│   ├── src/
│   │   ├── pages/          # LandingPage, LoginPage, RangerPortal, ControlRoomDashboard, ReportDetail, RangersPage, VerificationHistory, AnalyticsPage
│   │   ├── components/     # DashboardLayout
│   │   ├── context/        # AuthContext
│   │   ├── store/          # dataStore (localStorage + demo data)
│   │   ├── api/            # detectif.ts (API client)
│   │   └── types/          # TypeScript interfaces
│   └── ...
└── wildguard-backend/      # Python FastAPI
    ├── main.py             # API routes + Detectif.ai integration
    ├── requirements.txt
    └── .env.example
```

---

## Quick Start

### 1. Frontend

```bash
cd wildguard-frontend
npm install
npm run dev
```

Open: http://localhost:5173

### 2. Backend

```bash
cd wildguard-backend

# Create virtual environment
python -m venv venv
venv\Scripts\activate      # Windows
# source venv/bin/activate # macOS/Linux

pip install -r requirements.txt

# Set up environment
copy .env.example .env
# Edit .env and add your Detectif.ai API key

python main.py
```

Backend API: http://localhost:8000  
API Docs: http://localhost:8000/docs

---

## Demo Login

The app includes demo data and quick login buttons. No backend required for demo mode.

| Role | Demo Button |
|------|-------------|
| Control Room Officer | "Demo Officer Login" |
| Forest Ranger | "Demo Ranger Login" |

---

## Detectif.ai API Key

1. Sign up at https://platform.detectif.ai
2. Get your API key from the dashboard
3. Add it to `wildguard-backend/.env`:
   ```
   DETECTIF_API_KEY=your_actual_key_here
   ```

**Without an API key**: The backend runs in demo mode — it returns clearly labelled simulated results and never fabricates real API responses.

---

## Pages

| Page | URL | Access |
|------|-----|--------|
| Landing Page | `/` | Public |
| Login | `/login` | Public |
| Ranger Portal | `/ranger` | Rangers |
| Control Room Dashboard | `/dashboard` | Officers |
| Report Detail | `/report/:id` | Officers |
| Rangers Management | `/rangers` | Officers |
| Verification History | `/verification-history` | Officers |
| Analytics | `/analytics` | Officers |

---

## Voice Assessment Outcomes

| Outcome | Condition |
|---------|-----------|
| ✅ Checks Passed | Eidos match + Aletheia real |
| ⚠️ Identity Mismatch | Eidos no_match |
| 🟠 Possible Synthetic Audio | Aletheia fake |
| 🔴 High Concern | Both checks failed |
| ❓ Inconclusive | API failure or insufficient audio |

> Even when both checks pass, the incident remains **unconfirmed** until an officer independently verifies it.

---

## Tech Stack

- **Frontend**: React 18 + TypeScript + Tailwind CSS v4 + Vite
- **Backend**: Python FastAPI + SQLite
- **Charts**: Recharts
- **Icons**: Lucide React
- **AI**: Detectif.ai (Eidos + Aletheia)

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Backend health + API key status |
| GET | `/rangers` | List all rangers |
| POST | `/rangers` | Register a new ranger |
| POST | `/enroll` | Enroll ranger voice (Eidos) |
| POST | `/verify` | Verify speaker (Eidos) |
| POST | `/detect` | Detect deepfake (Aletheia) |
| POST | `/verify-full` | Run both Eidos + Aletheia |
| GET | `/reports` | List all reports |
| POST | `/reports` | Submit incident report |
| GET | `/reports/{id}` | Get report details |
| POST | `/reports/{id}/review` | Add officer review |

---

Built for the Wildlife Conservation Hackathon · Powered by Detectif.ai
=======
# WildGuard
>>>>>>> a73a3308687a9fd4286c93633cffc4ada0d756c5

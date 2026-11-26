"""
WildGuard – FastAPI Backend
Integrates Detectif.ai Eidos (speaker verification) and Aletheia (deepfake detection).
Automatically verifies voice authenticity when walkie-talkie reports are submitted.
"""

import os
import io
import asyncio
import sqlite3
from pathlib import Path
from datetime import datetime
from typing import Optional

import httpx
import sounddevice as sd
from fastapi import FastAPI, File, Form, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv

load_dotenv()

DETECTIF_API_KEY = os.getenv("DETECTIF_API_KEY", "").strip()
DETECTIF_BASE_URL = os.getenv("DETECTIF_BASE_URL", "https://platform.detectif.ai").rstrip("/")
DB_PATH = Path("wildguard.db")
AUDIO_DIR = Path("audio_files")
AUDIO_DIR.mkdir(exist_ok=True)

app = FastAPI(title="WildGuard API", version="1.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/audio", StaticFiles(directory=str(AUDIO_DIR)), name="audio")


# ── Database ──────────────────────────────────────────────────────────────────

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db()
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS rangers (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            badge TEXT UNIQUE NOT NULL,
            zone TEXT,
            phone TEXT,
            email TEXT,
            enrolled_voice INTEGER DEFAULT 0,
            enrolled_at TEXT,
            status TEXT DEFAULT 'active',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS voice_profiles (
            ranger_id TEXT PRIMARY KEY,
            speaker_id TEXT,
            enrolled_at TEXT,
            FOREIGN KEY (ranger_id) REFERENCES rangers(id)
        );

        CREATE TABLE IF NOT EXISTS incident_reports (
            id TEXT PRIMARY KEY,
            ranger_id TEXT NOT NULL,
            ranger_name TEXT,
            incident_type TEXT,
            description TEXT,
            location TEXT,
            latitude REAL,
            longitude REAL,
            priority TEXT DEFAULT 'high',
            timestamp TEXT,
            audio_path TEXT,
            audio_url TEXT,
            source TEXT DEFAULT 'walkie_talkie',
            radio_channel TEXT DEFAULT 'CH-04 (VHF 156.2 MHz)',
            status TEXT DEFAULT 'pending',
            sync_status TEXT DEFAULT 'uploaded',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS verification_results (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            report_id TEXT NOT NULL,
            eidos_decision TEXT,
            eidos_score REAL,
            eidos_message TEXT,
            aletheia_verdict TEXT,
            aletheia_score REAL,
            aletheia_message TEXT,
            verified_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (report_id) REFERENCES incident_reports(id)
        );

        CREATE TABLE IF NOT EXISTS officer_reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            report_id TEXT NOT NULL,
            officer_id TEXT,
            officer_name TEXT,
            action TEXT,
            remarks TEXT,
            reviewed_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (report_id) REFERENCES incident_reports(id)
        );
    """)

    # Ensure new columns exist if DB was created earlier
    existing_cols = {
        row["name"] for row in conn.execute("PRAGMA table_info(incident_reports)").fetchall()
    }
    for col, ddl in [
        ("audio_url", "TEXT"),
        ("source", "TEXT DEFAULT 'walkie_talkie'"),
        ("radio_channel", "TEXT DEFAULT 'CH-04 (VHF 156.2 MHz)'"),
    ]:
        if col not in existing_cols:
            conn.execute(f"ALTER TABLE incident_reports ADD COLUMN {col} {ddl}")

    # Seed initial rangers if empty
    count = conn.execute("SELECT COUNT(*) as c FROM rangers").fetchone()["c"]
    if count == 0:
        seed_rangers = [
            ("R001", "Arjun Mehra", "WG-2201", "Zone A – North", "+91-98001-23456", "arjun@wildguard.in", 0, None),
            ("R002", "Priya Nair", "WG-2202", "Zone B – East", "+91-98001-23457", "priya@wildguard.in", 0, None),
            ("R003", "Suresh Patel", "WG-2203", "Zone C – South", "+91-98001-23458", "suresh@wildguard.in", 0, None),
            ("R004", "Kavitha Rao", "WG-2204", "Zone D – West", "+91-98001-23459", "kavitha@wildguard.in", 0, None),
        ]
        conn.executemany(
            "INSERT INTO rangers (id, name, badge, zone, phone, email, enrolled_voice, enrolled_at) VALUES (?,?,?,?,?,?,?,?)",
            seed_rangers,
        )

    conn.commit()
    conn.close()


@app.on_event("startup")
async def startup():
    init_db()


def api_is_configured() -> bool:
    return bool(DETECTIF_API_KEY and DETECTIF_API_KEY != "your_detectif_api_key_here")


# ── Detectif.ai Verification Helpers ──────────────────────────────────────────

async def run_eidos_verify(client: httpx.AsyncClient, ranger_id: str, filename: str, audio_bytes: bytes, content_type: str) -> dict:
    try:
        resp = await client.post(
            f"{DETECTIF_BASE_URL}/v1/speakers/verify",
            headers={"Authorization": f"Bearer {DETECTIF_API_KEY}"},
            files={"file": (filename, io.BytesIO(audio_bytes), content_type)},
            data={"speaker_id": ranger_id},
            timeout=30,
        )
        if resp.status_code != 200:
            err_msg = resp.text[:300]
            try:
                err_data = resp.json()
                if "error" in err_data:
                    code = err_data["error"].get("code", "")
                    m = err_data["error"].get("message", "")
                    if code == "silent_audio":
                        err_msg = "The audio is silent (no speech detected). Detectif.ai requires at least 3 seconds of audible speech."
                    elif "speech" in code or "too_short" in code:
                        err_msg = f"Insufficient speech: {m}"
                    else:
                        err_msg = f"{code}: {m}"
            except Exception:
                pass
            return {
                "decision": "inconclusive",
                "score": 0.0,
                "message": f"Eidos API ({resp.status_code}): {err_msg}",
            }
        data = resp.json()
        # Detectif.ai returns: { "result": { "decision": "match"|"no_match", "similarity": 0.xx } }
        result = data.get("result") or {}
        raw_decision = str(result.get("decision") or "inconclusive").lower()
        if raw_decision not in ("match", "no_match"):
            raw_decision = "inconclusive"
        score = float(result.get("similarity") or result.get("score") or result.get("confidence") or 0.0)
        msg = (
            f"Speaker matches enrolled profile. (similarity={score:.3f}, threshold={result.get('threshold', 'N/A')})"
            if raw_decision == "match"
            else f"Speaker does not match enrolled profile. (similarity={score:.3f}, threshold={result.get('threshold', 'N/A')})"
            if raw_decision == "no_match"
            else "Inconclusive result from Eidos."
        )
        return {"decision": raw_decision, "score": score, "message": msg}
    except Exception as exc:
        return {"decision": "inconclusive", "score": 0.0, "message": f"Eidos request failed: {exc}"}


async def run_aletheia_detect(client: httpx.AsyncClient, filename: str, audio_bytes: bytes, content_type: str) -> dict:
    try:
        resp = await client.post(
            f"{DETECTIF_BASE_URL}/v1/deepfake/detect",
            headers={"Authorization": f"Bearer {DETECTIF_API_KEY}"},
            files={"file": (filename, io.BytesIO(audio_bytes), content_type)},
            timeout=30,
        )
        if resp.status_code != 200:
            err_msg = resp.text[:300]
            try:
                err_data = resp.json()
                if "error" in err_data:
                    code = err_data["error"].get("code", "")
                    m = err_data["error"].get("message", "")
                    if code == "silent_audio":
                        err_msg = "The audio is silent (no speech detected). Detectif.ai requires at least 2 seconds of detected speech."
                    elif "speech" in code or "too_short" in code:
                        err_msg = f"Insufficient speech: {m}"
                    else:
                        err_msg = f"{code}: {m}"
            except Exception:
                pass
            return {
                "verdict": "inconclusive",
                "score": 0.0,
                "message": f"Aletheia API ({resp.status_code}): {err_msg}",
            }
        data = resp.json()
        # Detectif.ai returns: { "result": { "verdict": "real"|"fake", "label": "genuine"|"synthetic", "is_synthetic": bool, "score": 0.xx } }
        result = data.get("result") or {}
        raw_verdict = str(result.get("verdict") or result.get("label") or "").lower()
        is_synthetic = result.get("is_synthetic", None)

        if raw_verdict in ("real", "bonafide", "genuine", "authentic", "human"):
            verdict = "real"
        elif raw_verdict in ("fake", "spoof", "synthetic", "deepfake", "ai") or is_synthetic is True:
            verdict = "fake"
        elif is_synthetic is False:
            verdict = "real"
        else:
            verdict = "inconclusive"

        score = float(result.get("score") or result.get("confidence") or result.get("probability") or 0.0)
        threshold = result.get("threshold", "N/A")
        msg = (
            f"No synthetic speech detected. (score={score:.3f}, threshold={threshold})"
            if verdict == "real"
            else f"Synthetic speech indicators detected. (score={score:.3f}, threshold={threshold})"
            if verdict == "fake"
            else "Inconclusive result from Aletheia."
        )
        return {"verdict": verdict, "score": score, "message": msg}
    except Exception as exc:
        return {"verdict": "inconclusive", "score": 0.0, "message": f"Aletheia request failed: {exc}"}


def sanitize_content_type(filename: str, raw_content_type: Optional[str] = None) -> str:
    ext = Path(filename).suffix.lower()
    if ext == ".wav":
        return "audio/wav"
    if ext == ".mp3":
        return "audio/mpeg"
    if ext == ".ogg":
        return "audio/ogg"
    if ext == ".webm":
        return "audio/webm"
    if ext in (".m4a", ".aac"):
        return "audio/mp4"
    if ext == ".flac":
        return "audio/flac"

    ct = (raw_content_type or "").split(";")[0].strip().lower()
    if ct in ("audio/wav", "audio/x-wav", "audio/wave"):
        return "audio/wav"
    if ct in ("audio/mpeg", "audio/mp3"):
        return "audio/mpeg"
    if ct in ("audio/webm", "video/webm"):
        return "audio/webm"
    if ct in ("audio/ogg", "application/ogg"):
        return "audio/ogg"
    return ct or "audio/wav"


async def verify_audio_automatically(ranger_id: str, filename: str, audio_bytes: bytes, content_type: str) -> tuple[dict, dict]:
    clean_ct = sanitize_content_type(filename, content_type)
    if not api_is_configured():
        return (
            {"decision": "inconclusive", "score": 0.0, "message": "Detectif.ai API key is not configured on backend."},
            {"verdict": "inconclusive", "score": 0.0, "message": "Detectif.ai API key is not configured on backend."},
        )

    async with httpx.AsyncClient() as client:
        eidos, aletheia = await asyncio.gather(
            run_eidos_verify(client, ranger_id, filename, audio_bytes, clean_ct),
            run_aletheia_detect(client, filename, audio_bytes, clean_ct),
        )
    return eidos, aletheia


def format_report_row(conn: sqlite3.Connection, row: sqlite3.Row) -> dict:
    report_id = row["id"]
    vr = conn.execute(
        "SELECT * FROM verification_results WHERE report_id=? ORDER BY verified_at DESC LIMIT 1",
        (report_id,),
    ).fetchone()
    reviews = conn.execute(
        "SELECT * FROM officer_reviews WHERE report_id=? ORDER BY reviewed_at DESC",
        (report_id,),
    ).fetchall()

    eidos_result = None
    aletheia_result = None
    if vr:
        if vr["eidos_decision"]:
            eidos_result = {
                "decision": vr["eidos_decision"],
                "score": vr["eidos_score"] or 0.0,
                "message": vr["eidos_message"] or "",
            }
        if vr["aletheia_verdict"]:
            aletheia_result = {
                "verdict": vr["aletheia_verdict"],
                "score": vr["aletheia_score"] or 0.0,
                "message": vr["aletheia_message"] or "",
            }

    return {
        "id": row["id"],
        "rangerId": row["ranger_id"],
        "rangerName": row["ranger_name"] or row["ranger_id"],
        "incidentType": row["incident_type"],
        "description": row["description"],
        "location": row["location"],
        "latitude": row["latitude"],
        "longitude": row["longitude"],
        "priority": row["priority"],
        "timestamp": row["timestamp"],
        "audioUrl": row["audio_url"],
        "source": row["source"] or "walkie_talkie",
        "radioChannel": row["radio_channel"] or "CH-04 (VHF 156.2 MHz)",
        "status": row["status"],
        "syncStatus": row["sync_status"],
        "eidosResult": eidos_result,
        "aletheiaResult": aletheia_result,
        "actions": [
            {
                "action": rev["action"],
                "timestamp": rev["reviewed_at"],
                "officerId": rev["officer_id"],
                "officerName": rev["officer_name"],
                "remarks": rev["remarks"],
            }
            for rev in reviews
        ],
    }


# ── Health & Radio Status ─────────────────────────────────────────────────────

@app.get("/health")
async def health():
    configured = api_is_configured()
    return {
        "status": "ok",
        "api_configured": configured,
        "demo_mode": not configured,
        "auto_verify": True,
        "timestamp": datetime.utcnow().isoformat(),
    }


@app.get("/radio/devices")
async def radio_devices():
    """List local audio input interfaces available for the Radio Receiver -> Audio Interface pipeline."""
    try:
        devices = sd.query_devices()
        inputs = [
            {
                "index": idx,
                "name": d["name"],
                "channels": d["max_input_channels"],
                "sample_rate": d["default_samplerate"],
            }
            for idx, d in enumerate(devices)
            if d["max_input_channels"] > 0
        ]
        return {"available": len(inputs) > 0, "inputs": inputs}
    except Exception as exc:
        return {"available": False, "inputs": [], "error": str(exc)}


# ── Rangers ───────────────────────────────────────────────────────────────────

@app.get("/rangers")
async def list_rangers():
    conn = get_db()
    rows = conn.execute("""
        SELECT r.*, COUNT(ir.id) as reports_count
        FROM rangers r
        LEFT JOIN incident_reports ir ON ir.ranger_id = r.id
        GROUP BY r.id
        ORDER BY r.created_at DESC
    """).fetchall()
    conn.close()
    return [
        {
            "id": r["id"],
            "name": r["name"],
            "badge": r["badge"],
            "zone": r["zone"] or "",
            "phone": r["phone"] or "",
            "email": r["email"] or "",
            "enrolledVoice": bool(r["enrolled_voice"]),
            "enrolledAt": r["enrolled_at"],
            "reportsCount": r["reports_count"],
            "status": r["status"],
        }
        for r in rows
    ]


@app.post("/rangers")
async def create_ranger(
    name: str = Form(...),
    badge: str = Form(...),
    zone: str = Form(""),
    phone: str = Form(""),
    email: str = Form(""),
):
    ranger_id = f"R{int(datetime.utcnow().timestamp()) % 10000:04d}"
    conn = get_db()
    try:
        conn.execute(
            "INSERT INTO rangers (id, name, badge, zone, phone, email) VALUES (?,?,?,?,?,?)",
            (ranger_id, name, badge, zone, phone, email),
        )
        conn.commit()
    except sqlite3.IntegrityError:
        conn.close()
        raise HTTPException(400, "Badge ID already exists.")
    conn.close()
    return {"id": ranger_id, "message": "Ranger registered successfully."}


# ── Voice Enrolment (Eidos) ───────────────────────────────────────────────────

@app.post("/enroll")
async def enroll_speaker(
    ranger_id: str = Form(...),
    audio: UploadFile = File(...),
):
    if not api_is_configured():
        raise HTTPException(503, "Detectif.ai API key is not configured in .env.")

    audio_bytes = await audio.read()
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{DETECTIF_BASE_URL}/v1/speakers/enroll",
            headers={"Authorization": f"Bearer {DETECTIF_API_KEY}"},
            files={"file": (audio.filename or "enroll.wav", audio_bytes, audio.content_type or "audio/wav")},
            data={"speaker_id": ranger_id},
            timeout=30,
        )
    if response.status_code != 200:
        raise HTTPException(response.status_code, f"Eidos enrolment failed: {response.text}")

    result = response.json()
    conn = get_db()
    conn.execute(
        "INSERT OR REPLACE INTO voice_profiles (ranger_id, speaker_id, enrolled_at) VALUES (?,?,?)",
        (ranger_id, result.get("speaker_id", ranger_id), datetime.utcnow().isoformat()),
    )
    conn.execute(
        "UPDATE rangers SET enrolled_voice=1, enrolled_at=? WHERE id=?",
        (datetime.utcnow().date().isoformat(), ranger_id),
    )
    conn.commit()
    conn.close()
    return {"success": True, "demo": False, **result}


# ── Reports (Auto-Verified on Submission) ─────────────────────────────────────

@app.get("/reports")
async def list_reports():
    conn = get_db()
    rows = conn.execute("SELECT * FROM incident_reports ORDER BY created_at DESC").fetchall()
    result = [format_report_row(conn, r) for r in rows]
    conn.close()
    return result


@app.post("/reports")
async def submit_report(
    ranger_id: str = Form(...),
    ranger_name: Optional[str] = Form(None),
    incident_type: str = Form(...),
    description: str = Form(...),
    location: str = Form(...),
    priority: str = Form("high"),
    source: str = Form("walkie_talkie"),
    radio_channel: str = Form("CH-04 (VHF 156.2 MHz)"),
    auto_verify: bool = Form(True),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    audio: UploadFile = File(...),
):
    """
    Receives a walkie-talkie or test audio transmission, saves the audio,
    and automatically runs Eidos + Aletheia verification when auto_verify=True.
    """
    report_id = f"RPT-2026-{int(datetime.utcnow().timestamp() * 10) % 100000:05d}"
    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(400, "Empty audio transmission received.")

    safe_name = Path(audio.filename or "transmission.wav").name
    stored_filename = f"{report_id}_{safe_name}"
    audio_path = AUDIO_DIR / stored_filename
    audio_path.write_bytes(audio_bytes)
    audio_url = f"/api/audio/{stored_filename}"

    conn = get_db()
    if not ranger_name:
        r_row = conn.execute("SELECT name FROM rangers WHERE id=?", (ranger_id,)).fetchone()
        ranger_name = r_row["name"] if r_row else ranger_id

    now_iso = datetime.utcnow().isoformat()
    conn.execute(
        """INSERT INTO incident_reports
           (id, ranger_id, ranger_name, incident_type, description, location,
            priority, latitude, longitude, timestamp, audio_path, audio_url,
            source, radio_channel, status, sync_status)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (
            report_id, ranger_id, ranger_name, incident_type, description, location,
            priority, latitude, longitude, now_iso, str(audio_path), audio_url,
            source, radio_channel, "pending", "verification_pending",
        ),
    )
    conn.commit()

    if auto_verify:
        eidos, aletheia = await verify_audio_automatically(
            ranger_id,
            safe_name,
            audio_bytes,
            audio.content_type or "audio/wav",
        )

        conn.execute(
            """INSERT INTO verification_results
               (report_id, eidos_decision, eidos_score, eidos_message,
                aletheia_verdict, aletheia_score, aletheia_message, verified_at)
               VALUES (?,?,?,?,?,?,?,?)""",
            (
                report_id,
                eidos["decision"], eidos["score"], eidos["message"],
                aletheia["verdict"], aletheia["score"], aletheia["message"],
                datetime.utcnow().isoformat(),
            ),
        )
        conn.execute("UPDATE incident_reports SET sync_status='verification_complete' WHERE id=?", (report_id,))
        conn.commit()

    saved_row = conn.execute("SELECT * FROM incident_reports WHERE id=?", (report_id,)).fetchone()
    formatted = format_report_row(conn, saved_row)
    conn.close()
    return formatted


@app.post("/reports/{report_id}/verify")
async def manual_verify_report(report_id: str):
    """Manually trigger (or re-run) Eidos + Aletheia API verification for an existing report."""
    conn = get_db()
    row = conn.execute("SELECT * FROM incident_reports WHERE id=?", (report_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Report not found.")

    audio_path_str = row["audio_path"]
    if not audio_path_str or not Path(audio_path_str).exists():
        conn.close()
        raise HTTPException(400, "No stored audio file found for this report.")

    audio_path = Path(audio_path_str)
    audio_bytes = audio_path.read_bytes()
    content_type = sanitize_content_type(audio_path.name, None)

    eidos, aletheia = await verify_audio_automatically(
        row["ranger_id"],
        audio_path.name,
        audio_bytes,
        content_type,
    )

    conn.execute(
        """INSERT INTO verification_results
           (report_id, eidos_decision, eidos_score, eidos_message,
            aletheia_verdict, aletheia_score, aletheia_message, verified_at)
           VALUES (?,?,?,?,?,?,?,?)""",
        (
            report_id,
            eidos["decision"], eidos["score"], eidos["message"],
            aletheia["verdict"], aletheia["score"], aletheia["message"],
            datetime.utcnow().isoformat(),
        ),
    )
    conn.execute("UPDATE incident_reports SET sync_status='verification_complete' WHERE id=?", (report_id,))
    conn.commit()

    updated_row = conn.execute("SELECT * FROM incident_reports WHERE id=?", (report_id,)).fetchone()
    formatted = format_report_row(conn, updated_row)
    conn.close()
    return formatted


@app.get("/reports/{report_id}")
async def get_report(report_id: str):
    conn = get_db()
    row = conn.execute("SELECT * FROM incident_reports WHERE id=?", (report_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Report not found.")
    formatted = format_report_row(conn, row)
    conn.close()
    return formatted


@app.post("/reports/{report_id}/review")
async def add_review(
    report_id: str,
    officer_id: str = Form(...),
    officer_name: str = Form(...),
    action: str = Form(...),
    remarks: str = Form(""),
):
    status_map = {
        "Confirm Incident": "confirmed",
        "Mark Unverified": "unverified",
        "Mark Under Investigation": "under_investigation",
    }
    conn = get_db()
    row = conn.execute("SELECT id FROM incident_reports WHERE id=?", (report_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Report not found.")

    conn.execute(
        "INSERT INTO officer_reviews (report_id, officer_id, officer_name, action, remarks) VALUES (?,?,?,?,?)",
        (report_id, officer_id, officer_name, action, remarks),
    )
    if action in status_map:
        conn.execute("UPDATE incident_reports SET status=? WHERE id=?", (status_map[action], report_id))
    conn.commit()

    updated_row = conn.execute("SELECT * FROM incident_reports WHERE id=?", (report_id,)).fetchone()
    formatted = format_report_row(conn, updated_row)
    conn.close()
    return formatted


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)

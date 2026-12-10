"""Hospital Management System (HMS) — Flask backend.

The backend is the Python code Ayyubi wrote for his console HMS project,
adapted into a small web API:

  - doctor_data_base : the same 5 doctors (name, specialization, days,
    time, fees, diseases they treat)
  - patient_data_base : registered patients, keyed by 13-digit CNIC
  - appointment_data_base : booked appointments, keyed by appointment ID
  - room_data_base : 6 rooms/beds (General / Private / ICU)

Patients, appointments and rooms are saved to data.json, so nothing is
lost when the server restarts.

Run:
    python -m venv venv
    venv\\Scripts\\activate        (Windows)
    pip install -r requirements.txt
    python app.py
Then open http://127.0.0.1:5000 and log in as rep_1001.
"""

import json
import os
import threading

from flask import Flask, jsonify, render_template, request, session

app = Flask(__name__)
app.secret_key = "hms-local-dev-key"  # local learning project only

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(BASE_DIR, "data.json")
_data_lock = threading.Lock()

# ---------------------------------------------------------------- doctors
# Same doctors as the console project — unchanged.
doctor_data_base = {
    "D001": {
        "name": "Dr. Ahmed Khan",
        "specialization": "Cardiologist",
        "days": ["Monday", "Wednesday", "Friday"],
        "time": "10:00 AM - 02:00 PM",
        "fees": 2500,
        "deals_with_disease": ["Heart Disease", "High Blood Pressure", "Chest Pain"],
    },
    "D002": {
        "name": "Dr. Ayesha Malik",
        "specialization": "Dermatologist",
        "days": ["Tuesday", "Thursday", "Saturday"],
        "time": "12:00 PM - 04:00 PM",
        "fees": 2000,
        "deals_with_disease": ["Acne", "Eczema", "Skin Allergy", "Psoriasis"],
    },
    "D003": {
        "name": "Dr. Usman Ali",
        "specialization": "Neurologist",
        "days": ["Monday", "Tuesday", "Thursday"],
        "time": "09:00 AM - 01:00 PM",
        "fees": 3000,
        "deals_with_disease": ["Migraine", "Epilepsy", "Stroke", "Parkinson"],
    },
    "D004": {
        "name": "Dr. Sara Ahmed",
        "specialization": "General Physician",
        "days": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        "time": "10:00 AM - 06:00 PM",
        "fees": 1000,
        "deals_with_disease": ["Fever", "Flu", "Cough", "Headache", "Cold"],
    },
    "D005": {
        "name": "Dr. Hamza Sheikh",
        "specialization": "Orthopedic Specialist",
        "days": ["Monday", "Wednesday", "Saturday"],
        "time": "02:00 PM - 06:00 PM",
        "fees": 2500,
        "deals_with_disease": ["Fracture", "Joint Pain", "Back Pain", "Arthritis"],
    },
}

# ---------------------------------------------------------------- data
# Default rooms (saved to data.json on first run).
DEFAULT_ROOMS = {
    "R101": {"ward": "General", "type": "Bed", "charges_per_day": 1500, "status": "Available", "patient": None},
    "R102": {"ward": "General", "type": "Bed", "charges_per_day": 1500, "status": "Available", "patient": None},
    "R201": {"ward": "Private", "type": "Room", "charges_per_day": 4000, "status": "Available", "patient": None},
    "R202": {"ward": "Private", "type": "Room", "charges_per_day": 4000, "status": "Available", "patient": None},
    "ICU1": {"ward": "ICU", "type": "Bed", "charges_per_day": 8000, "status": "Available", "patient": None},
    "ICU2": {"ward": "ICU", "type": "Bed", "charges_per_day": 8000, "status": "Available", "patient": None},
}

patient_data_base = {}
appointment_data_base = {}
room_data_base = {}


def load_data():
    """Load patients, appointments and rooms from data.json (if it exists)."""
    global patient_data_base, appointment_data_base, room_data_base
    if os.path.exists(DATA_FILE):
        with open(DATA_FILE, encoding="utf-8") as f:
            data = json.load(f)
        patient_data_base = data.get("patients", {})
        appointment_data_base = data.get("appointments", {})
        room_data_base = data.get("rooms", DEFAULT_ROOMS)
    else:
        room_data_base = {k: dict(v) for k, v in DEFAULT_ROOMS.items()}
        save_data()


def save_data():
    """Save patients, appointments and rooms to data.json."""
    with _data_lock:
        data = {
            "patients": patient_data_base,
            "appointments": appointment_data_base,
            "rooms": room_data_base,
        }
        with open(DATA_FILE, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)


load_data()

# ---------------------------------------------------------------- helpers
RECEPTIONIST_ID = "rep_1001"
RECEPTIONIST_PASSWORD = "hms@1234"


def logged_in():
    return session.get("user") == RECEPTIONIST_ID


def require_login():
    if not logged_in():
        return jsonify({"error": "Please log in first."}), 401
    return None


def valid_cnic(cnic):
    return isinstance(cnic, str) and len(cnic) == 13 and cnic.isdigit()


def valid_phone(phone):
    return (
        isinstance(phone, str)
        and len(phone) == 11
        and phone.isdigit()
        and phone[:2] == "03"
    )


# ---------------------------------------------------------------- pages
@app.route("/")
def home():
    return render_template("index.html")


# ---------------------------------------------------------------- auth
@app.route("/api/login", methods=["POST"])
def login():
    body = request.get_json(force=True, silent=True) or {}
    user_id = str(body.get("user_id", "")).strip()
    password = str(body.get("password", "")).strip()
    if user_id == RECEPTIONIST_ID and password == RECEPTIONIST_PASSWORD:
        session["user"] = RECEPTIONIST_ID
        return jsonify({"ok": True, "user": RECEPTIONIST_ID})
    return jsonify({"error": "Invalid ID or password."}), 401


@app.route("/api/logout", methods=["POST"])
def logout():
    session.pop("user", None)
    return jsonify({"ok": True})


@app.route("/api/me")
def me():
    if logged_in():
        return jsonify({"user": RECEPTIONIST_ID})
    return jsonify({"error": "Not logged in."}), 401


# ---------------------------------------------------------------- doctors
@app.route("/api/doctors")
def list_doctors():
    auth = require_login()
    if auth:
        return auth
    return jsonify(
        [{"id": did, **info} for did, info in doctor_data_base.items()]
    )


# ---------------------------------------------------------------- patients
@app.route("/api/patients", methods=["GET", "POST"])
def patients():
    auth = require_login()
    if auth:
        return auth

    if request.method == "GET":
        query = (request.args.get("q") or "").strip().lower()
        result = []
        for cnic, p in patient_data_base.items():
            if query and query not in p.get("name", "").lower() and query not in cnic:
                continue
            result.append({"cnic": cnic, **p})
        return jsonify(result)

    body = request.get_json(force=True, silent=True) or {}
    cnic = str(body.get("cnic", "")).strip()
    if not valid_cnic(cnic):
        return jsonify({"error": "Invalid CNIC (must be 13 digits)."}), 400
    if cnic in patient_data_base:
        return jsonify({"error": "This patient already exists."}), 400

    phone = str(body.get("phone_number", "")).strip()
    if not valid_phone(phone):
        return jsonify({"error": "Invalid phone number (11 digits, starting with 03)."}), 400

    name = str(body.get("name", "")).strip()
    if not name:
        return jsonify({"error": "Patient name is required."}), 400

    diseases = body.get("disease") or []
    if isinstance(diseases, str):
        diseases = [diseases] if diseases.strip() else []

    patient_data_base[cnic] = {
        "name": name,
        "age": str(body.get("age", "")).strip(),
        "Gender": str(body.get("gender", "")).strip(),
        "Blood_grp": str(body.get("blood_group", "")).strip(),
        "phone_number": phone,
        "Address": str(body.get("address", "")).strip(),
        "doctor": str(body.get("doctor", "")).strip(),
        "disease": diseases,
    }
    save_data()
    return jsonify({"ok": True, "cnic": cnic}), 201


@app.route("/api/patients/<cnic>")
def get_patient(cnic):
    auth = require_login()
    if auth:
        return auth
    if cnic not in patient_data_base:
        return jsonify({"error": "This patient doesn't exist."}), 404
    return jsonify({"cnic": cnic, **patient_data_base[cnic]})


# ---------------------------------------------------------------- appointments
@app.route("/api/appointments", methods=["GET", "POST"])
def appointments():
    auth = require_login()
    if auth:
        return auth

    if request.method == "GET":
        result = [
            {"id": aid, **a} for aid, a in appointment_data_base.items()
        ]
        return jsonify(result)

    body = request.get_json(force=True, silent=True) or {}
    cnic = str(body.get("cnic", "")).strip()
    if cnic not in patient_data_base:
        return jsonify({"error": "This patient doesn't exist."}), 404

    disease = str(body.get("disease", "")).strip()
    doctor_id = str(body.get("doctor_id", "")).strip()
    if doctor_id not in doctor_data_base:
        return jsonify({"error": "Invalid doctor ID."}), 400
    doctor = doctor_data_base[doctor_id]
    treated = [d.lower() for d in doctor["deals_with_disease"]]
    if disease.lower() not in treated:
        return jsonify({"error": f"{doctor['name']} does not treat '{disease}'."}), 400

    day = str(body.get("day", "")).strip()
    day_matched = None
    for d in doctor["days"]:
        if d.lower() == day.lower():
            day_matched = d
            break
    if day_matched is None:
        return jsonify({"error": "This doctor is not available on that day."}), 400

    appointment_id = f"A{len(appointment_data_base) + 1:03d}"
    appointment_data_base[appointment_id] = {
        "cnic": cnic,
        "patient": patient_data_base[cnic]["name"],
        "disease": disease,
        "doctor_id": doctor_id,
        "doctor": doctor["name"],
        "day": day_matched,
        "time": doctor["time"],
        "fees": doctor["fees"],
        "status": "Booked",
    }
    save_data()
    return jsonify({"ok": True, "id": appointment_id, **appointment_data_base[appointment_id]}), 201


@app.route("/api/appointments/<appointment_id>/cancel", methods=["POST"])
def cancel_appointment(appointment_id):
    auth = require_login()
    if auth:
        return auth
    if appointment_id not in appointment_data_base:
        return jsonify({"error": "No appointment found with this ID."}), 404
    appointment = appointment_data_base[appointment_id]
    if appointment["status"] == "Cancelled":
        return jsonify({"error": "This appointment is already cancelled."}), 400
    appointment["status"] = "Cancelled"
    save_data()
    return jsonify({"ok": True, "id": appointment_id, **appointment})


# ---------------------------------------------------------------- rooms
@app.route("/api/rooms")
def list_rooms():
    auth = require_login()
    if auth:
        return auth
    result = []
    for room_id, room in room_data_base.items():
        patient_name = None
        if room.get("patient") in patient_data_base:
            patient_name = patient_data_base[room["patient"]]["name"]
        result.append({"id": room_id, **room, "patient_name": patient_name})
    return jsonify(result)


@app.route("/api/rooms/admit", methods=["POST"])
def admit():
    auth = require_login()
    if auth:
        return auth
    body = request.get_json(force=True, silent=True) or {}
    cnic = str(body.get("cnic", "")).strip()
    room_id = str(body.get("room_id", "")).strip()
    if cnic not in patient_data_base:
        return jsonify({"error": "This patient doesn't exist."}), 404
    if room_id not in room_data_base:
        return jsonify({"error": "Invalid room/bed ID."}), 400
    if room_data_base[room_id]["status"] != "Available":
        return jsonify({"error": "This room/bed is already occupied."}), 400
    room_data_base[room_id]["status"] = "Occupied"
    room_data_base[room_id]["patient"] = cnic
    save_data()
    return jsonify({"ok": True, "room": room_id})


@app.route("/api/rooms/discharge", methods=["POST"])
def discharge():
    auth = require_login()
    if auth:
        return auth
    body = request.get_json(force=True, silent=True) or {}
    room_id = str(body.get("room_id", "")).strip()
    if room_id not in room_data_base:
        return jsonify({"error": "Invalid room/bed ID."}), 400
    if room_data_base[room_id]["status"] != "Occupied":
        return jsonify({"error": "This room/bed is already empty."}), 400
    patient_cnic = room_data_base[room_id]["patient"]
    room_data_base[room_id]["status"] = "Available"
    room_data_base[room_id]["patient"] = None
    save_data()
    return jsonify(
        {
            "ok": True,
            "room": room_id,
            "patient": patient_data_base.get(patient_cnic, {}).get("name"),
        }
    )


# ---------------------------------------------------------------- billing
@app.route("/api/billing/<cnic>")
def billing(cnic):
    auth = require_login()
    if auth:
        return auth
    if cnic not in patient_data_base:
        return jsonify({"error": "This patient doesn't exist."}), 404
    try:
        days = int(request.args.get("days", 1))
    except ValueError:
        days = 1
    if days < 1:
        days = 1

    patient = patient_data_base[cnic]
    items = []
    total = 0
    for appointment_id, a in appointment_data_base.items():
        if a["cnic"] == cnic and a["status"] == "Booked":
            items.append(
                {
                    "type": "Doctor fee",
                    "detail": f"{a['doctor']} ({a['disease']}) — {a['day']}",
                    "amount": a["fees"],
                }
            )
            total += a["fees"]
    for room_id, room in room_data_base.items():
        if room.get("patient") == cnic:
            amount = room["charges_per_day"] * days
            items.append(
                {
                    "type": "Room / bed",
                    "detail": f"{room_id} ({room['ward']} {room['type']}) — Rs. {room['charges_per_day']} x {days} day(s)",
                    "amount": amount,
                }
            )
            total += amount

    return jsonify(
        {
            "cnic": cnic,
            "patient": patient["name"],
            "days": days,
            "items": items,
            "total": total,
        }
    )


# ---------------------------------------------------------------- dashboard
@app.route("/api/stats")
def stats():
    auth = require_login()
    if auth:
        return auth
    booked = [a for a in appointment_data_base.values() if a["status"] == "Booked"]
    occupied = [r for r in room_data_base.values() if r["status"] == "Occupied"]
    revenue = sum(a["fees"] for a in booked)
    return jsonify(
        {
            "total_patients": len(patient_data_base),
            "booked_appointments": len(booked),
            "occupied_beds": len(occupied),
            "total_beds": len(room_data_base),
            "revenue": revenue,
        }
    )


if __name__ == "__main__":
    app.run(debug=True)

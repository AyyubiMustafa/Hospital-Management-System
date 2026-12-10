# Hospital Management System — Complete Website

A complete hospital management website. The **backend is Python (Flask)**,
and the frontend is **HTML + CSS + JavaScript with Bootstrap 5**.

**Live demo:** https://ayyubimustafa.pythonanywhere.com
(Demo login — ID: `rep_1001`, Password: `hms@1234`)

## What it does

- **Login** — receptionist login (same as the console project)
- **Dashboard** — total patients, booked appointments, occupied beds,
  booked fees, doctors list, booked appointments
- **Patients** — register a patient (13-digit CNIC and 11-digit phone
  starting with 03 are validated, same as the console project), search
  patients, view full details
- **Appointments** — book by disease: it finds the doctors who treat
  that disease, you pick the doctor and one of their days; cancel by ID
- **Rooms & Beds** — 6 rooms/beds (General, Private, ICU) with per-day
  charges; admit and discharge patients
- **Billing** — itemized bill: doctor fees for booked appointments plus
  room charges for the days stayed, with a print button

**Added features:** the dashboard, patient search, and saving everything
to `data.json`, so patients, appointments and rooms are still there after
the server restarts (the console version kept everything only in memory).

## Project structure

```
hospital-management-website/
  app.py                  Flask backend (your HMS logic as a web API)
  requirements.txt        Python packages (Flask)
  data.json               created on first run — saved patients/appointments/rooms
  templates/
    index.html            the website page (HTML + Bootstrap)
  static/
    css/style.css         custom theme on top of Bootstrap
    js/app.js             frontend logic (talks to the Flask API)
```

## How to run (Windows)

```bat
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

Then open **http://127.0.0.1:5000** in your browser.

Login:

- ID: `rep_1001`
- Password: `hms@1234`

## How to run (Linux / Mac)

```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python3 app.py
```

Then open **http://127.0.0.1:5000**.

## Notes

- The `venv` folder is not included — create it with the steps above.
- This is a local learning project: it runs on your own computer only,
  and the login is the practice account from the console project.
- Stop the server with `Ctrl + C` in the terminal.

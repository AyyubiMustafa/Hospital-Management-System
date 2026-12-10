/* Hospital Management System — frontend logic (talks to the Flask API) */

const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));

/* ---------- API helper ---------- */
async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (res.status === 401) {
    showLogin();
    throw new Error("Please log in first.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

/* ---------- alerts ---------- */
function showAlert(message, type = "success") {
  $("alertBox").innerHTML = `
    <div class="alert alert-${type} alert-dismissible fade show" role="alert">
      ${esc(message)}
      <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    </div>`;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ---------- login / logout ---------- */
function showLogin() {
  $("loginView").classList.remove("d-none");
  $("appView").classList.add("d-none");
}

function showApp() {
  $("loginView").classList.add("d-none");
  $("appView").classList.remove("d-none");
}

$("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("loginError").classList.add("d-none");
  try {
    await api("/api/login", {
      method: "POST",
      body: JSON.stringify({
        user_id: $("loginId").value.trim(),
        password: $("loginPassword").value,
      }),
    });
    showApp();
    showView("dashboard");
  } catch (err) {
    $("loginError").textContent = err.message;
    $("loginError").classList.remove("d-none");
  }
});

$("logoutBtn").addEventListener("click", async () => {
  try {
    await api("/api/logout", { method: "POST" });
  } catch (_) {}
  showLogin();
});

/* ---------- tabs / views ---------- */
function showView(name) {
  document.querySelectorAll("#mainTabs .nav-link").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === name);
  });
  document.querySelectorAll(".view").forEach((section) => {
    section.classList.toggle("d-none", section.id !== `view-${name}`);
  });
  loadView(name);
}

document.querySelectorAll("#mainTabs .nav-link").forEach((btn) => {
  btn.addEventListener("click", () => showView(btn.dataset.view));
});

function loadView(name) {
  if (name === "dashboard") loadDashboard();
  if (name === "patients") loadPatients();
  if (name === "appointments") loadAppointments();
  if (name === "rooms") loadRooms();
}

/* ---------- dashboard ---------- */
async function loadDashboard() {
  try {
    const stats = await api("/api/stats");
    $("statPatients").textContent = stats.total_patients;
    $("statAppointments").textContent = stats.booked_appointments;
    $("statBeds").textContent = `${stats.occupied_beds} / ${stats.total_beds}`;
    $("statRevenue").textContent = stats.revenue.toLocaleString();

    const doctors = await api("/api/doctors");
    $("doctorsTable").innerHTML = doctors
      .map(
        (d) => `<tr>
          <td>${esc(d.id)}</td>
          <td>${esc(d.name)}</td>
          <td>${esc(d.specialization)}</td>
          <td>${esc(d.days.join(", "))}</td>
          <td>${esc(d.time)}</td>
          <td>Rs. ${d.fees.toLocaleString()}</td>
        </tr>`
      )
      .join("");

    const appointments = await api("/api/appointments");
    const booked = appointments.filter((a) => a.status === "Booked");
    $("recentAppointments").innerHTML =
      booked.length === 0
        ? `<li class="list-group-item text-muted">No booked appointments yet.</li>`
        : booked
            .map(
              (a) => `<li class="list-group-item">
                <strong>${esc(a.patient)}</strong> — ${esc(a.doctor)}
                <br><small class="text-muted">${esc(a.disease)} · ${esc(a.day)} · ${esc(a.time)} · Rs. ${a.fees}</small>
              </li>`
            )
            .join("");
  } catch (err) {
    showAlert(err.message, "danger");
  }
}

/* ---------- patients ---------- */
let diseases = [];

function renderDiseaseChips() {
  $("diseaseChips").innerHTML = diseases
    .map(
      (d, i) => `<span class="chip">${esc(d)}
        <button type="button" data-i="${i}" aria-label="remove">&times;</button>
      </span>`
    )
    .join("");
  $("diseaseChips").querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      diseases.splice(Number(btn.dataset.i), 1);
      renderDiseaseChips();
    });
  });
}

function addDisease() {
  const value = $("pDiseaseInput").value.trim();
  if (value && !diseases.includes(value)) diseases.push(value);
  $("pDiseaseInput").value = "";
  renderDiseaseChips();
}

$("addDiseaseBtn").addEventListener("click", addDisease);
$("pDiseaseInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    addDisease();
  }
});

$("patientForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const cnic = $("pCnic").value.trim();
  const phone = $("pPhone").value.trim();
  if (!/^\d{13}$/.test(cnic)) return showAlert("Invalid CNIC (must be 13 digits).", "danger");
  if (!/^03\d{9}$/.test(phone)) return showAlert("Invalid phone number (11 digits, starting with 03).", "danger");
  try {
    await api("/api/patients", {
      method: "POST",
      body: JSON.stringify({
        cnic,
        name: $("pName").value.trim(),
        age: $("pAge").value.trim(),
        gender: $("pGender").value,
        blood_group: $("pBlood").value,
        phone_number: phone,
        address: $("pAddress").value.trim(),
        doctor: $("pDoctor").value.trim(),
        disease: diseases,
      }),
    });
    showAlert("Patient registered successfully!");
    e.target.reset();
    diseases = [];
    renderDiseaseChips();
    loadPatients();
  } catch (err) {
    showAlert(err.message, "danger");
  }
});

async function loadPatients() {
  try {
    const q = $("patientSearch").value.trim();
    const patients = await api(`/api/patients${q ? `?q=${encodeURIComponent(q)}` : ""}`);
    $("patientsTable").innerHTML =
      patients.length === 0
        ? `<tr><td colspan="7" class="text-muted text-center">No patients found.</td></tr>`
        : patients
            .map(
              (p) => `<tr>
                <td>${esc(p.cnic)}</td>
                <td>${esc(p.name)}</td>
                <td>${esc(p.age)}</td>
                <td>${esc(p.Gender)}</td>
                <td>${esc(p.Blood_grp)}</td>
                <td>${esc(p.phone_number)}</td>
                <td><button class="btn btn-sm btn-outline-primary" data-cnic="${esc(p.cnic)}">View</button></td>
              </tr>`
            )
            .join("");
    $("patientsTable").querySelectorAll("button[data-cnic]").forEach((btn) => {
      btn.addEventListener("click", () => viewPatient(btn.dataset.cnic));
    });
  } catch (err) {
    showAlert(err.message, "danger");
  }
}

$("patientSearch").addEventListener("input", loadPatients);

async function viewPatient(cnic) {
  try {
    const p = await api(`/api/patients/${cnic}`);
    $("patientModalBody").innerHTML = `
      <dl class="row mb-0">
        <dt class="col-4">CNIC</dt><dd class="col-8">${esc(p.cnic)}</dd>
        <dt class="col-4">Name</dt><dd class="col-8">${esc(p.name)}</dd>
        <dt class="col-4">Age</dt><dd class="col-8">${esc(p.age)}</dd>
        <dt class="col-4">Gender</dt><dd class="col-8">${esc(p.Gender)}</dd>
        <dt class="col-4">Blood Group</dt><dd class="col-8">${esc(p.Blood_grp)}</dd>
        <dt class="col-4">Phone</dt><dd class="col-8">${esc(p.phone_number)}</dd>
        <dt class="col-4">Address</dt><dd class="col-8">${esc(p.Address)}</dd>
        <dt class="col-4">Doctor</dt><dd class="col-8">${esc(p.doctor)}</dd>
        <dt class="col-4">Diseases</dt><dd class="col-8">${esc((p.disease || []).join(", ")) || "None"}</dd>
      </dl>`;
    new bootstrap.Modal($("patientModal")).show();
  } catch (err) {
    showAlert(err.message, "danger");
  }
}

/* ---------- appointments ---------- */
let loadedPatient = null;
let allDoctors = [];

$("loadPatientBtn").addEventListener("click", async () => {
  const cnic = $("aCnic").value.trim();
  if (!/^\d{13}$/.test(cnic)) return showAlert("Enter a valid 13-digit CNIC first.", "danger");
  try {
    loadedPatient = await api(`/api/patients/${cnic}`);
    $("aPatientInfo").textContent = `${loadedPatient.name} — ${(loadedPatient.disease || []).join(", ") || "no disease recorded"}`;
    const diseases = loadedPatient.disease || [];
    $("aDisease").innerHTML =
      diseases.length === 0
        ? `<option value="">No disease recorded for this patient</option>`
        : `<option value="">Select disease</option>` +
          diseases.map((d) => `<option value="${esc(d)}">${esc(d)}</option>`).join("");
    $("doctorChoices").innerHTML = "";
    $("aDay").innerHTML = `<option value="">Select a doctor first</option>`;
  } catch (err) {
    loadedPatient = null;
    $("aPatientInfo").textContent = "";
    showAlert(err.message, "danger");
  }
});

$("aDisease").addEventListener("change", async () => {
  const disease = $("aDisease").value;
  $("doctorChoices").innerHTML = "";
  $("aDay").innerHTML = `<option value="">Select a doctor first</option>`;
  if (!disease) return;
  try {
    if (allDoctors.length === 0) allDoctors = await api("/api/doctors");
    const matching = allDoctors.filter((d) =>
      d.deals_with_disease.some((x) => x.toLowerCase() === disease.toLowerCase())
    );
    if (matching.length === 0) {
      $("doctorChoices").innerHTML = `<div class="alert alert-warning py-2 mb-0">No doctor available for "${esc(disease)}".</div>`;
      return;
    }
    $("doctorChoices").innerHTML = matching
      .map(
        (d) => `<label class="doctor-choice">
          <input type="radio" name="doctorChoice" value="${esc(d.id)}">
          <strong>${esc(d.name)}</strong> (${esc(d.specialization)})<br>
          <small class="text-muted">${esc(d.days.join(", "))} · ${esc(d.time)} · Rs. ${d.fees}</small>
        </label>`
      )
      .join("");
    document.querySelectorAll('input[name="doctorChoice"]').forEach((radio) => {
      radio.addEventListener("change", () => {
        const doctor = allDoctors.find((d) => d.id === radio.value);
        $("aDay").innerHTML =
          `<option value="">Select day</option>` +
          doctor.days.map((day) => `<option value="${esc(day)}">${esc(day)}</option>`).join("");
      });
    });
  } catch (err) {
    showAlert(err.message, "danger");
  }
});

$("appointmentForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const doctorRadio = document.querySelector('input[name="doctorChoice"]:checked');
  if (!loadedPatient) return showAlert("Load a patient first.", "danger");
  if (!doctorRadio) return showAlert("Select a doctor.", "danger");
  try {
    const result = await api("/api/appointments", {
      method: "POST",
      body: JSON.stringify({
        cnic: loadedPatient.cnic,
        disease: $("aDisease").value,
        doctor_id: doctorRadio.value,
        day: $("aDay").value,
      }),
    });
    showAlert(`Appointment booked! ID: ${result.id} — ${result.doctor}, ${result.day}, Rs. ${result.fees}`);
    e.target.reset();
    $("aPatientInfo").textContent = "";
    $("doctorChoices").innerHTML = "";
    $("aDay").innerHTML = `<option value="">Select a doctor first</option>`;
    loadedPatient = null;
    loadAppointments();
  } catch (err) {
    showAlert(err.message, "danger");
  }
});

async function loadAppointments() {
  try {
    const appointments = await api("/api/appointments");
    $("appointmentsTable").innerHTML =
      appointments.length === 0
        ? `<tr><td colspan="9" class="text-muted text-center">No appointments yet.</td></tr>`
        : appointments
            .map(
              (a) => `<tr>
                <td>${esc(a.id)}</td>
                <td>${esc(a.patient)}</td>
                <td>${esc(a.doctor)}</td>
                <td>${esc(a.disease)}</td>
                <td>${esc(a.day)}</td>
                <td>${esc(a.time)}</td>
                <td>Rs. ${a.fees}</td>
                <td><span class="badge ${a.status === "Booked" ? "bg-success" : "bg-secondary"}">${esc(a.status)}</span></td>
                <td>${a.status === "Booked" ? `<button class="btn btn-sm btn-outline-danger" data-id="${esc(a.id)}">Cancel</button>` : ""}</td>
              </tr>`
            )
            .join("");
    $("appointmentsTable").querySelectorAll("button[data-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/appointments/${btn.dataset.id}/cancel`, { method: "POST" });
          showAlert(`Appointment ${btn.dataset.id} cancelled.`);
          loadAppointments();
        } catch (err) {
          showAlert(err.message, "danger");
        }
      });
    });
  } catch (err) {
    showAlert(err.message, "danger");
  }
}

/* ---------- rooms ---------- */
async function loadRooms() {
  try {
    const rooms = await api("/api/rooms");
    $("roomsGrid").innerHTML = rooms
      .map(
        (r) => `<div class="col-6 col-lg-4 col-xl-2">
          <div class="card room-card ${r.status === "Occupied" ? "occupied" : ""}">
            <div class="card-body">
              <div class="room-id">${esc(r.id)}</div>
              <div>${esc(r.ward)} ${esc(r.type)}</div>
              <div class="text-muted small">Rs. ${r.charges_per_day.toLocaleString()} / day</div>
              <div class="mt-2"><span class="badge ${r.status === "Available" ? "bg-success" : "bg-warning text-dark"}">${esc(r.status)}</span></div>
              <div class="small mt-1">${r.patient_name ? esc(r.patient_name) : "&nbsp;"}</div>
            </div>
          </div>
        </div>`
      )
      .join("");

    const available = rooms.filter((r) => r.status === "Available");
    $("rRoom").innerHTML =
      available.length === 0
        ? `<option value="">No rooms available</option>`
        : available
            .map((r) => `<option value="${esc(r.id)}">${esc(r.id)} — ${esc(r.ward)} ${esc(r.type)} (Rs. ${r.charges_per_day}/day)</option>`)
            .join("");

    const occupied = rooms.filter((r) => r.status === "Occupied");
    $("dRoom").innerHTML =
      occupied.length === 0
        ? `<option value="">No occupied rooms</option>`
        : occupied
            .map((r) => `<option value="${esc(r.id)}">${esc(r.id)} — ${esc(r.patient_name)}</option>`)
            .join("");
  } catch (err) {
    showAlert(err.message, "danger");
  }
}

$("admitForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    await api("/api/rooms/admit", {
      method: "POST",
      body: JSON.stringify({ cnic: $("rCnic").value.trim(), room_id: $("rRoom").value }),
    });
    showAlert(`Patient admitted to ${$("rRoom").value}.`);
    e.target.reset();
    loadRooms();
  } catch (err) {
    showAlert(err.message, "danger");
  }
});

$("dischargeForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const result = await api("/api/rooms/discharge", {
      method: "POST",
      body: JSON.stringify({ room_id: $("dRoom").value }),
    });
    showAlert(`Patient ${result.patient || ""} discharged from ${result.room}.`);
    loadRooms();
  } catch (err) {
    showAlert(err.message, "danger");
  }
});

/* ---------- billing ---------- */
$("billingForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const cnic = $("bCnic").value.trim();
  const days = Number($("bDays").value) || 1;
  try {
    const bill = await api(`/api/billing/${cnic}?days=${days}`);
    $("billResult").innerHTML = `
      <div class="card bill-card">
        <div class="card-header">Bill — ${esc(bill.patient)} <span class="text-muted fw-normal">(CNIC: ${esc(bill.cnic)})</span></div>
        <div class="card-body">
          ${
            bill.items.length === 0
              ? `<p class="text-muted">No charges for this patient.</p>`
              : `<table class="table">
                  <thead><tr><th>Item</th><th>Details</th><th class="text-end">Amount</th></tr></thead>
                  <tbody>
                    ${bill.items.map((item) => `<tr>
                      <td>${esc(item.type)}</td>
                      <td>${esc(item.detail)}</td>
                      <td class="text-end">Rs. ${item.amount.toLocaleString()}</td>
                    </tr>`).join("")}
                  </tbody>
                </table>`
          }
          <div class="d-flex justify-content-between align-items-center mt-3">
            <span class="bill-total">Total: Rs. ${bill.total.toLocaleString()}</span>
            <button class="btn btn-outline-primary no-print" onclick="window.print()">Print Bill</button>
          </div>
        </div>
      </div>`;
  } catch (err) {
    showAlert(err.message, "danger");
  }
});

/* ---------- start ---------- */
(async function init() {
  try {
    await api("/api/me");
    showApp();
    showView("dashboard");
  } catch (_) {
    showLogin();
  }
})();

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

const API = "http://localhost:5000/api";

type Patient = {
  id: string;
  name: string;
  age: number;
  gender: string;
  phone: string;
  email: string;
};

type Doctor = {
  id: string;
  name: string;
  department: string;
  specialization: string;
  available: boolean;
};

type Appointment = {
  id: string;
  patientId: string;
  doctorId: string;
  date: string;
  time: string;
  status: string;
  patient?: Patient;
  doctor?: Doctor;
};

type Dashboard = {
  totalPatients: number;
  totalDoctors: number;
  totalAppointments: number;
  pendingAppointments: number;
  totalInvoices: number;
  pendingPayments: number;
};


type Invoice = {
  id: string;
  patientId: string;
  amount: number;
  description: string;
  status: "PAID" | "PENDING";
  createdAt: string;
  patient?: Patient;
};

type AuditLog = {
  id: string;
  action: string;
  resource: string;
  resourceId: string;
  timestamp: string;
};


type LabOrder = {
  id: string;
  patientId: string;
  testName: string;
  priority: string;
  status: string;
  createdAt: string;
  patient?: Patient;
};

type Encounter = {
  id: string;
  patientId: string;
  doctorId: string;
  notes: string;
  status: string;
  createdAt: string;
  patient?: Patient;
  doctor?: Doctor;
  diagnoses: { id: string; diagnosis: string; notes?: string }[];
  prescriptions: {
    id: string;
    medicineName: string;
    dosage: string;
    frequency: string;
    duration: string;
    instructions?: string;
  }[];
};


const nav = [
  ["Overview", "▦"],
  ["Patients", "♙"],
  ["Doctors", "⚕"],
  ["Appointments", "▣"],
  ["Laboratory", "⚗"],
  ["Billing", "＄"],
  ["Audit Logs", "◷"],
  ["Encounters", "▤"],
] as const;



const tomorrow = () => "";

function statusLabel(value: string) {
  return value === "SCHEDULED" ? "Scheduled"
    : value === "COMPLETED" ? "Completed"
    : value === "CANCELLED" ? "Cancelled"
    : value;
}

function initials(name: string) {
  return name.split(" ").filter(Boolean).slice(0, 2)
    .map(x => x[0]).join("").toUpperCase();
}

export default function Home() {
  const [active, setActive] = useState("Overview");
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);

  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState("");
  const [notice, setNotice] = useState("");

  const [showPatientForm, setShowPatientForm] = useState(false);
  const [showAppointmentForm, setShowAppointmentForm] = useState(false);

  const [patientName, setPatientName] = useState("");
  const [patientAge, setPatientAge] = useState("25");
  const [patientGender, setPatientGender] = useState("Male");
  const [patientPhone, setPatientPhone] = useState("");
  const [patientEmail, setPatientEmail] = useState("");

  const [appointmentPatient, setAppointmentPatient] = useState("");
  const [appointmentDoctor, setAppointmentDoctor] = useState("");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [appointmentTime, setAppointmentTime] = useState("10:00");


  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [invoicePatient, setInvoicePatient] = useState("");
  const [invoiceAmount, setInvoiceAmount] = useState("");
  const [invoiceDescription, setInvoiceDescription] = useState("");

  const [labOrders, setLabOrders] = useState<LabOrder[]>([]);
  const [showLabForm, setShowLabForm] = useState(false);
  const [labPatient, setLabPatient] = useState("");
  const [labTestName, setLabTestName] = useState("");
  const [labPriority, setLabPriority] = useState("NORMAL");

  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [showEncounterForm, setShowEncounterForm] = useState(false);

  const [encounterPatient, setEncounterPatient] = useState("");
  const [encounterDoctor, setEncounterDoctor] = useState("");
  const [encounterNotes, setEncounterNotes] = useState("");
  const [encounterDiagnosis, setEncounterDiagnosis] = useState("");

  const [medicineName, setMedicineName] = useState("");
  const [medicineDosage, setMedicineDosage] = useState("");
  const [medicineFrequency, setMedicineFrequency] = useState("");
  const [medicineDuration, setMedicineDuration] = useState("");
  const [medicineInstructions, setMedicineInstructions] = useState("");

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3000);
  };

  const request = async (path: string, options?: RequestInit) => {
    const response = await fetch(`${API}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options?.headers
      }
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Something went wrong");
    }

    return result;
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setApiError("");

    try {
      const [dashboardResult, patientResult, doctorResult, appointmentResult, invoiceResult, auditResult, labResult, encounterResult] =
        await Promise.all([
          request("/dashboard"),
          request("/patients"),
          request("/doctors"),
          request("/appointments"),
          request("/billing"),
          request("/audit-logs"),
          request("/lab-orders"),
          request("/encounters")
        ]);

      setDashboard(dashboardResult.data);
      setPatients(patientResult.data);
      setDoctors(doctorResult.data);
      setAppointments(appointmentResult.data);
      setInvoices(invoiceResult.data);
      setAuditLogs(auditResult.data);
      setLabOrders(labResult.data);
      setEncounters(encounterResult.data);

      if (!appointmentPatient && patientResult.data.length) {
        setAppointmentPatient(patientResult.data[0].id);
      }

      if (!appointmentDoctor && doctorResult.data.length) {
        setAppointmentDoctor(doctorResult.data[0].id);
      }
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : "Unable to connect to API"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const date = new Date();
    date.setDate(date.getDate() + 1);

    setAppointmentDate(
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
    );

    const currentDate = new Date();
    setToday(
      `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}-${String(currentDate.getDate()).padStart(2, "0")}`
    );
    loadData();
  }, [loadData]);

  const filteredPatients = useMemo(
    () => patients.filter(p =>
      `${p.name} ${p.email} ${p.phone}`.toLowerCase()
        .includes(query.toLowerCase())
    ),
    [patients, query]
  );

  const filteredAppointments = useMemo(
    () => appointments.filter(a =>
      `${a.patient?.name || ""} ${a.doctor?.name || ""} ${a.status}`
        .toLowerCase().includes(query.toLowerCase())
    ),
    [appointments, query]
  );

  async function addPatient(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);

    try {
      await request("/patients", {
        method: "POST",
        body: JSON.stringify({
          name: patientName.trim(),
          age: Number(patientAge),
          gender: patientGender,
          phone: patientPhone.replace(/\D/g, "").slice(-10),
          email: patientEmail.trim().toLowerCase()
        })
      });

      await loadData();
      setPatientName("");
      setPatientAge("25");
      setPatientPhone("");
      setPatientEmail("");
      setShowPatientForm(false);
      flash("Patient registered successfully.");
    } catch (err) {
      flash(err instanceof Error ? err.message : "Patient registration failed");
    } finally {
      setSaving(false);
    }
  }

  async function addAppointment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);

    try {
      await request("/appointments", {
        method: "POST",
        body: JSON.stringify({
          patientId: appointmentPatient,
          doctorId: appointmentDoctor,
          date: appointmentDate,
          time: appointmentTime
        })
      });

      await loadData();
      setShowAppointmentForm(false);
      flash("Appointment booked successfully.");
    } catch (err) {
      flash(err instanceof Error ? err.message : "Appointment booking failed");
    } finally {
      setSaving(false);
    }
  }

  const [today, setToday] = useState("");

  const appointmentsToday = appointments.filter(
    a => a.date.slice(0, 10) === today &&
      a.status !== "CANCELLED"
  ).length;


  async function addInvoice(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);

    try {
      await request("/billing", {
        method: "POST",
        body: JSON.stringify({
          patientId: invoicePatient,
          amount: Number(invoiceAmount),
          description: invoiceDescription.trim()
        })
      });

      await loadData();
      setInvoiceAmount("");
      setInvoiceDescription("");
      setShowInvoiceForm(false);
      flash("Invoice created successfully.");
    } catch (err) {
      flash(err instanceof Error ? err.message : "Invoice creation failed");
    } finally {
      setSaving(false);
    }
  }

  async function markInvoicePaid(id: string) {
    try {
      await request(`/billing/${id}/pay`, { method: "PATCH" });
      await loadData();
      flash("Invoice marked as paid.");
    } catch (err) {
      flash(err instanceof Error ? err.message : "Payment update failed");
    }
  }


  async function addLabOrder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);

    try {
      await request("/lab-orders", {
        method: "POST",
        body: JSON.stringify({
          patientId: labPatient,
          testName: labTestName.trim(),
          priority: labPriority
        })
      });

      await loadData();
      setLabTestName("");
      setLabPriority("NORMAL");
      setShowLabForm(false);
      flash("Laboratory order created.");
    } catch (err) {
      flash(err instanceof Error ? err.message : "Could not create lab order");
    } finally {
      setSaving(false);
    }
  }

  async function updateLabStatus(id: string, status: string) {
    try {
      await request(`/lab-orders/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });

      await loadData();
      flash("Laboratory status updated.");
    } catch (err) {
      flash(err instanceof Error ? err.message : "Status update failed");
    }
  }

  async function addEncounter(e: React.FormEvent<HTMLFormElement>) {
  e.preventDefault();
  setSaving(true);

  try {
    const prescriptions = medicineName.trim()
      ? [{
          medicineName: medicineName.trim(),
          dosage: medicineDosage.trim(),
          frequency: medicineFrequency.trim(),
          duration: medicineDuration.trim(),
          instructions: medicineInstructions.trim()
        }]
      : [];

    await request("/encounters", {
      method: "POST",
      body: JSON.stringify({
        patientId: encounterPatient,
        doctorId: encounterDoctor,
        notes: encounterNotes.trim(),
        diagnosis: encounterDiagnosis.trim(),
        prescriptions
      })
    });

    await loadData();

    setEncounterNotes("");
    setEncounterDiagnosis("");
    setMedicineName("");
    setMedicineDosage("");
    setMedicineFrequency("");
    setMedicineDuration("");
    setMedicineInstructions("");
    setShowEncounterForm(false);

    flash("Encounter created successfully.");
  } catch (err) {
    flash(err instanceof Error ? err.message : "Encounter creation failed");
  } finally {
    setSaving(false);
  }
}

  async function completeEncounter(id: string) {
    try {
      await request(`/encounters/${id}/complete`, {
        method: "PATCH"
      });

      await loadData();
      flash("Encounter marked as completed.");
    } catch (err) {
      flash(err instanceof Error ? err.message : "Could not complete encounter");
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">✚</div>
          <div><strong>MediCore</strong><span>CARE MANAGEMENT</span></div>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav>
          {nav.map(([label, icon]) => (
            <button
              key={label}
              onClick={() => { setActive(label); setQuery(""); }}
              className={`nav-item ${active === label ? "selected" : ""}`}
            >
              <span className="nav-icon">{icon}</span>
              {label}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">?</div>
            <strong>Need assistance?</strong>
            <p>Contact the hospital support team.</p>
            <button onClick={() => flash("support@medicore.demo")}>
              Get help <span>→</span>
            </button>
          </div>
          <div className="profile">
            <div className="avatar">AD</div>
            <div><strong>Admin User</strong><span>Hospital Administrator</span></div>
            <span className="dots">•••</span>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> <strong>{active}</strong>
          </div>
          <div className="top-actions">
            <div className="system-status"><i/> API connected</div>
            <button className="icon-button" onClick={loadData}>↻</button>
            <div className="top-avatar">AD</div>
          </div>
        </header>

        <div className="content">
          <div className="welcome-row">
            <div>
              <div className="eyebrow">MEDICORE MANAGEMENT SYSTEM</div>
              <h1>{active === "Overview" ? "Good morning, Admin" : active}</h1>
              <p>
                {active === "Overview"
                  ? "Here’s what’s happening at your hospital today."
                  : `Manage and monitor ${active.toLowerCase()} across MediCore.`}
              </p>
            </div>

            <div className="welcome-actions">
              <button className="button secondary" onClick={loadData}>↻ Refresh</button>
              <button
                className="button primary"
                onClick={() => {
                  if (active === "Appointments") {
                    setShowAppointmentForm(true);
                  } else if (active === "Encounters") {
                    setEncounterPatient(patients[0]?.id || "");
                    setEncounterDoctor(doctors[0]?.id || "");
                    setShowEncounterForm(true);
                  } else {
                    setShowPatientForm(true);
                  }
                }}
              >
                 ＋ {
                      active === "Appointments"
                        ? "New appointment"
                        : active === "Encounters"
                        ? "New encounter"
                        : "Add patient"
                    }
              </button>
            </div>
          </div>

          {apiError && (
            <div className="panel" style={{ padding: 16, marginBottom: 20 }}>
              <strong>API connection issue:</strong> {apiError}
              <button className="button secondary" onClick={loadData}>Retry</button>
            </div>
          )}

          {loading && <p>Loading hospital data...</p>}

          {!loading && !apiError && active === "Overview" && (
            <>
              <section className="stats-grid">
                <Stat title="Total patients" value={dashboard?.totalPatients ?? 0}
                  change="Database" note="registered patients" icon="♙" tone="blue"/>
                <Stat title="Appointments today" value={appointmentsToday}
                  change="Live data" note="scheduled visits" icon="▣" tone="purple"/>
                <Stat title="Available doctors"
                  value={doctors.filter(d => d.available).length}
                  change="Database" note="available doctors" icon="⚕" tone="green"/>
                <Stat title="Pending invoices" value={dashboard?.pendingPayments ?? 0}
                  change="Database" note="awaiting payment" icon="＄" tone="orange"/>
              </section>

              <section className="dashboard-grid">
                <div className="panel activity-panel">
                  <div className="panel-heading">
                    <div><h2>Hospital overview</h2><p>Live database summary</p></div>
                  </div>
                  <div className="department-list">
                    <Dept name="Total patients" count={String(dashboard?.totalPatients ?? 0)} percent={100} color="blue"/>
                    <Dept name="Total doctors" count={String(dashboard?.totalDoctors ?? 0)} percent={100} color="purple"/>
                    <Dept name="Total appointments" count={String(dashboard?.totalAppointments ?? 0)} percent={100} color="green"/>
                    <Dept name="Total invoices" count={String(dashboard?.totalInvoices ?? 0)} percent={100} color="orange"/>
                  </div>
                </div>

                <div className="panel department-panel">
                  <div className="panel-heading">
                    <div><h2>Doctor availability</h2><p>Current database records</p></div>
                  </div>
                  <div className="department-list">
                    {doctors.map(d => (
                      <div className="dept-row" key={d.id}>
                        <div className="dept-top">
                          <span>{d.name}</span>
                          <strong>{d.available ? "Available" : "Unavailable"}</strong>
                        </div>
                        <div>{d.department}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section className="panel table-panel">
                <div className="panel-heading">
                  <div><h2>Recent appointments</h2><p>Database appointment records</p></div>
                  <button className="text-button" onClick={() => setActive("Appointments")}>
                    View all appointments →
                  </button>
                </div>
                <AppointmentTable rows={appointments.slice(0, 5)}/>
              </section>
            </>
          )}

          {!loading && !apiError && active === "Patients" && (
            <section className="panel table-panel">
              <div className="panel-heading">
                <div><h2>Patient directory</h2><p>{patients.length} registered patients</p></div>
                <button className="button primary" onClick={() => setShowPatientForm(true)}>＋ Add patient</button>
              </div>
              <Search value={query} onChange={setQuery} placeholder="Search patients by name, email or phone..."/>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>PATIENT</th><th>PATIENT ID</th><th>AGE / GENDER</th><th>PHONE</th><th>EMAIL</th><th>STATUS</th></tr></thead>
                  <tbody>
                    {filteredPatients.map(p => (
                      <tr key={p.id}>
                        <td><div className="person-cell"><div className="mini-avatar">{initials(p.name)}</div><strong>{p.name}</strong></div></td>
                        <td>{p.id}</td><td>{p.age} yrs · {p.gender}</td>
                        <td>{p.phone}</td><td>{p.email}</td><td><Status value="Active"/></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredPatients.length === 0 && <Empty/>}
              </div>
            </section>
          )}

          {!loading && !apiError && active === "Doctors" && (
            <section className="doctor-grid">
              {doctors.map(d => (
                <div className="panel doctor-card" key={d.id}>
                  <div className="doctor-avatar">{initials(d.name)}</div>
                  <div><h3>{d.name}</h3><p>{d.specialization}</p></div>
                  <Status value={d.available ? "Available" : "Unavailable"}/>
                  <div className="doctor-meta"><span>DEPARTMENT</span><strong>{d.department}</strong></div>
                  <div className="doctor-meta"><span>DOCTOR ID</span><strong>{d.id}</strong></div>
                </div>
              ))}
            </section>
          )}

          {!loading && !apiError && active === "Appointments" && (
            <section className="panel table-panel">
              <div className="panel-heading">
                <div><h2>Appointment schedule</h2><p>Manage patient bookings and doctor availability.</p></div>
                <button className="button primary" onClick={() => setShowAppointmentForm(true)}>＋ New appointment</button>
              </div>
              <Search value={query} onChange={setQuery} placeholder="Search by patient, doctor or status..."/>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>APPOINTMENT</th><th>PATIENT</th><th>DOCTOR</th><th>DATE</th><th>TIME</th><th>STATUS</th></tr></thead>
                  <tbody>
                    {filteredAppointments.map(a => (
                      <tr key={a.id}>
                        <td>{a.id.slice(0, 8)}</td>
                        <td><strong>{a.patient?.name || a.patientId}</strong></td>
                        <td>{a.doctor?.name || a.doctorId}</td>
                        <td>{new Date(a.date).toLocaleDateString()}</td>
                        <td>{a.time}</td>
                        <td><Status value={statusLabel(a.status)}/></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredAppointments.length === 0 && <Empty/>}
              </div>
            </section>
          )}

          
          {active === "Laboratory" && (
            <>
              <section className="stats-grid">
                <Stat title="Total lab orders" value={labOrders.length}
                  change="Database" note="all orders" icon="⚗" tone="blue"/>
                <Stat title="Pending" value={labOrders.filter(o => o.status === "PENDING").length}
                  change="Database" note="awaiting processing" icon="◷" tone="orange"/>
                <Stat title="Processing" value={labOrders.filter(o => o.status === "PROCESSING").length}
                  change="Database" note="in progress" icon="⚕" tone="purple"/>
                <Stat title="Completed" value={labOrders.filter(o => o.status === "COMPLETED").length}
                  change="Database" note="completed tests" icon="✓" tone="green"/>
              </section>

              <section className="panel table-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Laboratory orders</h2>
                    <p>Manage diagnostic tests and sample processing.</p>
                  </div>
                  <button className="button primary" onClick={() => {
                    setLabPatient(patients[0]?.id || "");
                    setShowLabForm(true);
                  }}>
                    ＋ New lab order
                  </button>
                </div>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>ORDER ID</th>
                        <th>PATIENT</th>
                        <th>TEST</th>
                        <th>ORDERED</th>
                        <th>PRIORITY</th>
                        <th>STATUS</th>
                        <th>UPDATE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {labOrders.map(order => (
                        <tr key={order.id}>
                          <td>{order.id.slice(0, 8)}</td>
                          <td>{order.patient?.name || order.patientId}</td>
                          <td>{order.testName}</td>
                          <td>{new Date(order.createdAt).toLocaleDateString()}</td>
                          <td>{order.priority}</td>
                          <td>
                            <Status value={
                              order.status.charAt(0) + order.status.slice(1).toLowerCase()
                            }/>
                          </td>
                          <td>
                            <select
                              value={order.status}
                              onChange={e => updateLabStatus(order.id, e.target.value)}
                              aria-label="Update laboratory order status"
                            >
                              <option value="PENDING">Pending</option>
                              <option value="PROCESSING">Processing</option>
                              <option value="COMPLETED">Completed</option>
                              <option value="CANCELLED">Cancelled</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {labOrders.length === 0 && <Empty/>}
                </div>
              </section>
            </>
          )}

          {active === "Encounters" && (
            <section className="panel table-panel">
              <div className="panel-heading">
                <div>
                  <h2>Patient consultations</h2>
                  <p>{encounters.length} consultation records</p>
                </div>

                <button
                  className="button primary"
                  onClick={() => {
                    setEncounterPatient(patients[0]?.id || "");
                    setEncounterDoctor(doctors[0]?.id || "");
                    setShowEncounterForm(true);
                  }}
                >
                  + New encounter
                </button>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>PATIENT</th>
                      <th>DOCTOR</th>
                      <th>DIAGNOSIS</th>
                      <th>PRESCRIPTIONS</th>
                      <th>DATE</th>
                      <th>STATUS / ACTION</th>
                    </tr>
                  </thead>

                  <tbody>
                    {encounters.map(encounter => (
                      <tr key={encounter.id}>
                        <td>{encounter.patient?.name || encounter.patientId}</td>
                        <td>{encounter.doctor?.name || encounter.doctorId}</td>
                        <td>
                          {encounter.diagnoses?.map(d => d.diagnosis).join(", ") || "—"}
                        </td>
                        <td>
                          {encounter.prescriptions?.length || 0} medicine(s)
                        </td>
                        <td>{new Date(encounter.createdAt).toLocaleDateString()}</td>
                        <td>
                          {encounter.status === "COMPLETED" ? (
                            <Status value="Completed" />
                          ) : (
                            <button
                              className="button secondary"
                              onClick={() => completeEncounter(encounter.id)}
                            >
                              Complete
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {encounters.length === 0 && <Empty />}
              </div>
            </section>
          )}


          {active === "Billing" && (
            <>
              <section className="stats-grid">
                <Stat title="Total invoices" value={invoices.length}
                  change="Database" note="all invoices" icon="＄" tone="blue"/>
                <Stat title="Paid invoices"
                  value={invoices.filter(i => i.status === "PAID").length}
                  change="Database" note="successfully paid" icon="✓" tone="green"/>
                <Stat title="Pending invoices"
                  value={invoices.filter(i => i.status === "PENDING").length}
                  change="Database" note="awaiting payment" icon="◷" tone="orange"/>
                <Stat title="Total revenue"
                  value={`₹ ${invoices.filter(i => i.status === "PAID").reduce((sum, i) => sum + i.amount, 0).toLocaleString("en-IN")}`}
                  change="Paid invoices" note="recorded payments" icon="＄" tone="purple"/>
              </section>

              <section className="panel table-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Invoice directory</h2>
                    <p>Manage hospital billing and payment status.</p>
                  </div>
                  <button className="button primary"
                    onClick={() => {
                      setInvoicePatient(patients[0]?.id || "");
                      setShowInvoiceForm(true);
                    }}>
                    ＋ Create invoice
                  </button>
                </div>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>INVOICE ID</th>
                        <th>PATIENT</th>
                        <th>DESCRIPTION</th>
                        <th>DATE</th>
                        <th>AMOUNT</th>
                        <th>STATUS / ACTION</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.map(invoice => (
                        <tr key={invoice.id}>
                          <td>{invoice.id.slice(0, 8)}</td>
                          <td>{invoice.patient?.name || invoice.patientId}</td>
                          <td>{invoice.description}</td>
                          <td>{new Date(invoice.createdAt).toLocaleDateString()}</td>
                          <td>₹ {invoice.amount.toLocaleString("en-IN")}</td>
                          <td>
                            {invoice.status === "PAID" ? (
                              <Status value="Paid"/>
                            ) : (
                              <button className="button secondary"
                                onClick={() => markInvoicePaid(invoice.id)}>
                                Mark paid
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {invoices.length === 0 && <Empty/>}
                </div>
              </section>
            </>
          )}
          
          {active === "Audit Logs" && (
            <section className="panel table-panel">
              <div className="panel-heading">
                <div>
                  <h2>System audit trail</h2>
                  <p>{auditLogs.length} recorded activities</p>
                </div>
                <button className="button secondary" onClick={loadData}>
                  ↻ Refresh
                </button>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>TIME</th>
                      <th>ACTIVITY</th>
                      <th>MODULE</th>
                      <th>RESOURCE ID</th>
                      <th>RESULT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map(log => (
                      <tr key={log.id}>
                        <td>{new Date(log.timestamp).toLocaleString()}</td>
                        <td>{log.action.replaceAll("_", " ")}</td>
                        <td>{log.resource}</td>
                        <td>{log.resourceId.slice(0, 12)}</td>
                        <td><Status value="Success"/></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {auditLogs.length === 0 && <Empty/>}
              </div>
            </section>
          )}

          <footer className="footer">
            <span>© 2026 MediCore Healthcare Systems</span>
            <span>Prototype environment</span>
          </footer>
        </div>
      </main>

      {showPatientForm && (
        <Modal title="Register new patient" onClose={() => setShowPatientForm(false)}>
          <form onSubmit={addPatient} className="form-grid">
            <label className="wide">Full name
              <input required value={patientName} onChange={e => setPatientName(e.target.value)} placeholder="Enter patient name"/>
            </label>
            <label>Age
              <input required min="0" max="120" type="number" value={patientAge} onChange={e => setPatientAge(e.target.value)}/>
            </label>
            <label>Gender
              <select value={patientGender} onChange={e => setPatientGender(e.target.value)}>
                <option>Male</option><option>Female</option><option>Other</option>
              </select>
            </label>
            <label className="wide">Phone number
              <input required pattern="[0-9+\s-]{10,16}" value={patientPhone} onChange={e => setPatientPhone(e.target.value)} placeholder="10 digit mobile number"/>
            </label>
            <label className="wide">Email
              <input required type="email" value={patientEmail} onChange={e => setPatientEmail(e.target.value)} placeholder="patient@example.com"/>
            </label>
            <div className="form-actions">
              <button type="button" className="button secondary" onClick={() => setShowPatientForm(false)}>Cancel</button>
              <button disabled={saving} className="button primary">{saving ? "Saving..." : "Register patient"}</button>
            </div>
          </form>
        </Modal>
      )}

      {showAppointmentForm && (
        <Modal title="Book an appointment" onClose={() => setShowAppointmentForm(false)}>
          <form onSubmit={addAppointment} className="form-grid">
            <label className="wide">Patient
              <select required value={appointmentPatient} onChange={e => setAppointmentPatient(e.target.value)}>
                {patients.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label className="wide">Doctor
              <select required value={appointmentDoctor} onChange={e => setAppointmentDoctor(e.target.value)}>
                {doctors.filter(d => d.available).map(d => <option key={d.id} value={d.id}>{d.name} — {d.department}</option>)}
              </select>
            </label>
            <label>Appointment date
              <input required type="date" min={tomorrow()} value={appointmentDate} onChange={e => setAppointmentDate(e.target.value)}/>
            </label>
            <label>Appointment time
              <input required type="time" value={appointmentTime} onChange={e => setAppointmentTime(e.target.value)}/>
            </label>
            <div className="form-actions">
              <button type="button" className="button secondary" onClick={() => setShowAppointmentForm(false)}>Cancel</button>
              <button disabled={saving || !patients.length || !doctors.some(d => d.available)} className="button primary">
                {saving ? "Booking..." : "Confirm booking"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showInvoiceForm && (
        <Modal title="Create new invoice" onClose={() => setShowInvoiceForm(false)}>
          <form onSubmit={addInvoice} className="form-grid">
            <label className="wide">
              Select patient
              <select
                required
                value={invoicePatient}
                onChange={e => setInvoicePatient(e.target.value)}
              >
                {patients.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </label>

            <label className="wide">
              Invoice amount (₹)
              <input
                required
                type="number"
                min="1"
                step="0.01"
                value={invoiceAmount}
                onChange={e => setInvoiceAmount(e.target.value)}
                placeholder="Enter amount"
              />
            </label>

            <label className="wide">
              Description
              <input
                required
                value={invoiceDescription}
                onChange={e => setInvoiceDescription(e.target.value)}
                placeholder="e.g. Consultation charges"
              />
            </label>

            <div className="form-actions">
              <button
                type="button"
                className="button secondary"
                onClick={() => setShowInvoiceForm(false)}
              >
                Cancel
              </button>
              <button
                disabled={saving || patients.length === 0}
                className="button primary"
              >
                {saving ? "Creating..." : "Create invoice"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showEncounterForm && (
        <Modal
          title="New patient consultation"
          onClose={() => setShowEncounterForm(false)}
        >
          <form onSubmit={addEncounter} className="form-grid">
            <label className="wide">
              Patient
              <select
                required
                value={encounterPatient}
                onChange={e => setEncounterPatient(e.target.value)}
              >
                {patients.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </label>

            <label className="wide">
              Doctor
              <select
                required
                value={encounterDoctor}
                onChange={e => setEncounterDoctor(e.target.value)}
              >
                {doctors.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </label>

            <label className="wide">
              Consultation notes
              <textarea
                required
                value={encounterNotes}
                onChange={e => setEncounterNotes(e.target.value)}
                placeholder="Enter consultation notes"
              />
            </label>

            <label className="wide">
              Diagnosis
              <input
                value={encounterDiagnosis}
                onChange={e => setEncounterDiagnosis(e.target.value)}
                placeholder="Enter diagnosis (optional)"
              />
            </label>

            <div className="wide">
              <h3>Prescription (optional)</h3>
            </div>

            <label className="wide">
              Medicine name
              <input
                value={medicineName}
                onChange={e => setMedicineName(e.target.value)}
                placeholder="Medicine name"
              />
            </label>

            <label>
              Dosage
              <input
                value={medicineDosage}
                onChange={e => setMedicineDosage(e.target.value)}
                placeholder="e.g. 500 mg"
              />
            </label>

            <label>
              Frequency
              <input
                value={medicineFrequency}
                onChange={e => setMedicineFrequency(e.target.value)}
                placeholder="e.g. Twice daily"
              />
            </label>

            <label>
              Duration
              <input
                value={medicineDuration}
                onChange={e => setMedicineDuration(e.target.value)}
                placeholder="e.g. 5 days"
              />
            </label>

            <label className="wide">
              Instructions
              <input
                value={medicineInstructions}
                onChange={e => setMedicineInstructions(e.target.value)}
                placeholder="Optional instructions"
              />
            </label>

            <div className="form-actions">
              <button
                type="button"
                className="button secondary"
                onClick={() => setShowEncounterForm(false)}
              >
                Cancel
              </button>

              <button
                disabled={
                  saving ||
                  !patients.length ||
                  !doctors.length ||
                  (!!medicineName.trim() &&
                    (!medicineDosage.trim() ||
                    !medicineFrequency.trim() ||
                    !medicineDuration.trim()))
                }
                className="button primary"
              >
                {saving ? "Saving..." : "Save encounter"}
              </button>
            </div>
          </form>
        </Modal>
      )}


      {showLabForm && (
        <Modal title="Create laboratory order" onClose={() => setShowLabForm(false)}>
          <form onSubmit={addLabOrder} className="form-grid">
            <label className="wide">
              Select patient
              <select required value={labPatient}
                onChange={e => setLabPatient(e.target.value)}>
                {patients.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </label>

            <label className="wide">
              Test name
              <input required value={labTestName}
                onChange={e => setLabTestName(e.target.value)}
                placeholder="e.g. Complete Blood Count"/>
            </label>

            <label className="wide">
              Priority
              <select value={labPriority}
                onChange={e => setLabPriority(e.target.value)}>
                <option value="NORMAL">Normal</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </label>

            <div className="form-actions">
              <button type="button" className="button secondary"
                onClick={() => setShowLabForm(false)}>Cancel</button>
              <button disabled={saving || patients.length === 0}
                className="button primary">
                {saving ? "Creating..." : "Create order"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {notice && <div className="toast">✓ {notice}</div>}
    </div>
  );
}

function Stat({ title, value, change, note, icon, tone }: {
  title: string; value: string | number; change: string;
  note: string; icon: string; tone: string;
}) {
  return (
    <div className="panel stat-card">
      <div className={`stat-icon ${tone}`}>{icon}</div>
      <span className="stat-title">{title}</span>
      <strong className="stat-value">{value}</strong>
      <div className="stat-bottom"><b>{change}</b><span>{note}</span></div>
    </div>
  );
}

function Dept({ name, count, percent, color }: {
  name: string; count: string; percent: number; color: string;
}) {
  return (
    <div className="dept-row">
      <div className="dept-top"><span>{name}</span><strong>{count}</strong></div>
      <div className="progress"><i className={color} style={{ width: `${percent}%` }}/></div>
    </div>
  );
}

function Status({ value }: { value: string }) {
  const cls = value.toLowerCase().replaceAll(" ", "-");
  return <span className={`status ${cls}`}>{value}</span>;
}

function Search({ value, onChange, placeholder }: {
  value: string; onChange: (v: string) => void; placeholder: string;
}) {
  return (
    <div className="search-box">
      <span>⌕</span>
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}/>
    </div>
  );
}

function Empty() {
  return <div className="empty-state">No matching records found.</div>;
}

function Modal({ title, onClose, children }: {
  title: string; onClose: () => void; children: React.ReactNode;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={e => {
      if (e.target === e.currentTarget) onClose();
    }}>
      <div className="modal">
        <div className="modal-head">
          <h2>{title}</h2>
          <button onClick={onClose}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function AppointmentTable({ rows }: { rows: Appointment[] }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>PATIENT</th><th>DOCTOR</th><th>DATE & TIME</th><th>STATUS</th></tr></thead>
        <tbody>
          {rows.map(a => (
            <tr key={a.id}>
              <td><strong>{a.patient?.name || a.patientId}</strong><small>{a.id.slice(0, 8)}</small></td>
              <td>{a.doctor?.name || a.doctorId}</td>
              <td>{new Date(a.date).toLocaleDateString()} · {a.time}</td>
              <td><Status value={statusLabel(a.status)}/></td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <Empty/>}
    </div>
  );
}

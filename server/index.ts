import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import dotenv from "dotenv";
import { Prisma } from "@prisma/client";
import prisma from "./prisma";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(cors({ origin: "http://localhost:3000" }));
app.use(express.json());

function error(res: Response, status: number, message: string) {
  return res.status(status).json({
    success: false,
    message
  });
}

function isPrismaError(
  err: unknown,
  code: string
): err is Prisma.PrismaClientKnownRequestError {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError &&
    err.code === code
  );
}

async function addAudit(
  action: string,
  resource: string,
  resourceId: string
) {
  return prisma.auditLog.create({
    data: { action, resource, resourceId }
  });
}

// Health check
app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      success: true,
      message: "MediCore API and database are running",
      timestamp: new Date().toISOString()
    });
  } catch {
    error(res, 503, "Database connection unavailable");
  }
});

// Dashboard statistics
app.get("/api/dashboard", async (_req, res) => {
  try {
    const [
      totalPatients,
      totalDoctors,
      totalAppointments,
      pendingAppointments,
      totalInvoices,
      pendingPayments
    ] = await Promise.all([
      prisma.patient.count(),
      prisma.doctor.count(),
      prisma.appointment.count(),
      prisma.appointment.count({ where: { status: "SCHEDULED" } }),
      prisma.invoice.count(),
      prisma.invoice.count({ where: { status: "PENDING" } })
    ]);

    res.json({
      success: true,
      data: {
        totalPatients,
        totalDoctors,
        totalAppointments,
        pendingAppointments,
        totalInvoices,
        pendingPayments
      }
    });
  } catch (err) {
    console.error(err);
    error(res, 500, "Could not load dashboard");
  }
});

// Get all patients
app.get("/api/patients", async (_req, res) => {
  try {
    const patients = await prisma.patient.findMany({
      orderBy: { createdAt: "desc" }
    });

    res.json({
      success: true,
      count: patients.length,
      data: patients
    });
  } catch (err) {
    console.error(err);
    error(res, 500, "Could not load patients");
  }
});

// Register patient
app.post("/api/patients", async (req, res) => {
  try {
    const { name, age, gender, phone, email } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      !Number.isInteger(age) ||
      age < 0 ||
      age > 120 ||
      !["Male", "Female", "Other"].includes(gender) ||
      typeof phone !== "string" ||
      !/^\d{10}$/.test(phone) ||
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return error(res, 400, "Invalid patient information");
    }

    const patient = await prisma.patient.create({
      data: {
        name: name.trim(),
        age,
        gender,
        phone,
        email: email.trim().toLowerCase()
      }
    });

    await addAudit("PATIENT_CREATED", "Patient", patient.id);

    return res.status(201).json({
      success: true,
      message: "Patient registered successfully",
      data: patient
    });
  } catch (err) {
    if (isPrismaError(err, "P2002")) {
      return error(res, 409, "Phone or email already registered");
    }

    console.error(err);
    return error(res, 500, "Could not register patient");
  }
});

// Get patient by ID
app.get("/api/patients/:id", async (req, res) => {
  try {
    const patient = await prisma.patient.findUnique({
      where: { id: req.params.id }
    });

    if (!patient) return error(res, 404, "Patient not found");

    return res.json({ success: true, data: patient });
  } catch (err) {
    console.error(err);
    return error(res, 500, "Could not load patient");
  }
});

// Get doctors
app.get("/api/doctors", async (_req, res) => {
  try {
    const doctors = await prisma.doctor.findMany({
      orderBy: { name: "asc" }
    });

    res.json({
      success: true,
      count: doctors.length,
      data: doctors
    });
  } catch (err) {
    console.error(err);
    error(res, 500, "Could not load doctors");
  }
});

// Get doctor by ID
app.get("/api/doctors/:id", async (req, res) => {
  try {
    const doctor = await prisma.doctor.findUnique({
      where: { id: req.params.id }
    });

    if (!doctor) return error(res, 404, "Doctor not found");

    return res.json({ success: true, data: doctor });
  } catch (err) {
    console.error(err);
    return error(res, 500, "Could not load doctor");
  }
});

// Get appointments
app.get("/api/appointments", async (_req, res) => {
  try {
    const appointments = await prisma.appointment.findMany({
      include: {
        patient: true,
        doctor: true
      },
      orderBy: [{ date: "asc" }, { time: "asc" }]
    });

    res.json({
      success: true,
      count: appointments.length,
      data: appointments
    });
  } catch (err) {
    console.error(err);
    error(res, 500, "Could not load appointments");
  }
});

// Book appointment
app.post("/api/appointments", async (req, res) => {
  try {
    const { patientId, doctorId, date, time } = req.body;

    if (
      typeof patientId !== "string" ||
      typeof doctorId !== "string" ||
      typeof date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      typeof time !== "string" ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
    ) {
      return error(res, 400, "Invalid appointment information");
    }

    const appointmentDate = new Date(`${date}T00:00:00.000Z`);
    const requestedDateTime = new Date(`${date}T${time}:00`);

    if (
      Number.isNaN(appointmentDate.getTime()) ||
      appointmentDate.toISOString().slice(0, 10) !== date ||
      Number.isNaN(requestedDateTime.getTime()) ||
      requestedDateTime.getTime() < Date.now()
    ) {
      return error(
        res,
        400,
        "Appointment date/time must be valid and in the future"
      );
    }

    const [patient, doctor] = await Promise.all([
      prisma.patient.findUnique({ where: { id: patientId } }),
      prisma.doctor.findUnique({ where: { id: doctorId } })
    ]);

    if (!patient) return error(res, 404, "Patient not found");

    if (!doctor || !doctor.available) {
      return error(res, 404, "Doctor unavailable");
    }

    const conflict = await prisma.appointment.findFirst({
      where: {
        doctorId,
        date: appointmentDate,
        time,
        status: { not: "CANCELLED" }
      }
    });

    if (conflict) {
      return error(
        res,
        409,
        "Doctor already has an appointment at this time"
      );
    }

    const appointment = await prisma.$transaction(async (tx) => {
      const created = await tx.appointment.create({
        data: {
          patientId,
          doctorId,
          date: appointmentDate,
          time
        },
        include: {
          patient: true,
          doctor: true
        }
      });

      await tx.auditLog.create({
        data: {
          action: "APPOINTMENT_BOOKED",
          resource: "Appointment",
          resourceId: created.id
        }
      });

      return created;
    });

    return res.status(201).json({
      success: true,
      message: "Appointment booked successfully",
      data: appointment
    });
  } catch (err) {
    if (isPrismaError(err, "P2002")) {
      return error(
        res,
        409,
        "Doctor already has an appointment at this time"
      );
    }

    console.error(err);
    return error(res, 500, "Could not book appointment");
  }
});

// Update appointment status
app.patch("/api/appointments/:id/status", async (req, res) => {
  try {
    const { status } = req.body;

    const statusMap: Record<string, "SCHEDULED" | "COMPLETED" | "CANCELLED"> = {
      Scheduled: "SCHEDULED",
      Completed: "COMPLETED",
      Cancelled: "CANCELLED"
    };

    if (typeof status !== "string" || !statusMap[status]) {
      return error(res, 400, "Invalid appointment status");
    }

    const existing = await prisma.appointment.findUnique({
      where: { id: req.params.id }
    });

    if (!existing) return error(res, 404, "Appointment not found");

    const appointment = await prisma.$transaction(async (tx) => {
      const updated = await tx.appointment.update({
        where: { id: req.params.id },
        data: { status: statusMap[status] },
        include: { patient: true, doctor: true }
      });

      await tx.auditLog.create({
        data: {
          action: "APPOINTMENT_STATUS_UPDATED",
          resource: "Appointment",
          resourceId: updated.id
        }
      });

      return updated;
    });

    return res.json({
      success: true,
      message: "Appointment updated",
      data: appointment
    });
  } catch (err) {
    console.error(err);
    return error(res, 500, "Could not update appointment");
  }
});

// Get invoices
app.get("/api/billing", async (_req, res) => {
  try {
    const invoices = await prisma.invoice.findMany({
      include: { patient: true },
      orderBy: { createdAt: "desc" }
    });

    res.json({
      success: true,
      count: invoices.length,
      data: invoices
    });
  } catch (err) {
    console.error(err);
    error(res, 500, "Could not load invoices");
  }
});

// Create invoice
app.post("/api/billing", async (req, res) => {
  try {
    const { patientId, amount, description } = req.body;

    if (
      typeof patientId !== "string" ||
      typeof amount !== "number" ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      typeof description !== "string" ||
      !description.trim()
    ) {
      return error(res, 400, "Invalid billing information");
    }

    const patient = await prisma.patient.findUnique({
      where: { id: patientId }
    });

    if (!patient) return error(res, 404, "Patient not found");

    const invoice = await prisma.$transaction(async (tx) => {
      const created = await tx.invoice.create({
        data: {
          patientId,
          amount,
          description: description.trim()
        },
        include: { patient: true }
      });

      await tx.auditLog.create({
        data: {
          action: "INVOICE_CREATED",
          resource: "Invoice",
          resourceId: created.id
        }
      });

      return created;
    });

    return res.status(201).json({
      success: true,
      message: "Invoice created successfully",
      data: invoice
    });
  } catch (err) {
    console.error(err);
    return error(res, 500, "Could not create invoice");
  }
});

// Mark invoice paid
app.patch("/api/billing/:id/pay", async (req, res) => {
  try {
    const existing = await prisma.invoice.findUnique({
      where: { id: req.params.id }
    });

    if (!existing) return error(res, 404, "Invoice not found");

    if (existing.status === "PAID") {
      return error(res, 409, "Invoice is already paid");
    }

    const invoice = await prisma.$transaction(async (tx) => {
      const updated = await tx.invoice.update({
        where: { id: req.params.id },
        data: { status: "PAID" },
        include: { patient: true }
      });

      await tx.auditLog.create({
        data: {
          action: "INVOICE_PAID",
          resource: "Invoice",
          resourceId: updated.id
        }
      });

      return updated;
    });

    return res.json({
      success: true,
      message: "Payment status updated",
      data: invoice
    });
  } catch (err) {
    console.error(err);
    return error(res, 500, "Could not update payment");
  }
});


// Laboratory: get all lab orders
app.get("/api/lab-orders", async (_req, res) => {
  try {
    const orders = await prisma.labOrder.findMany({
      include: { patient: true },
      orderBy: { createdAt: "desc" }
    });

    res.json({
      success: true,
      count: orders.length,
      data: orders
    });
  } catch (err) {
    console.error(err);
    error(res, 500, "Could not load laboratory orders");
  }
});

// Laboratory: create order
app.post("/api/lab-orders", async (req, res) => {
  try {
    const { patientId, testName, priority } = req.body;

    if (
      typeof patientId !== "string" ||
      typeof testName !== "string" ||
      !testName.trim() ||
      !["NORMAL", "HIGH", "URGENT"].includes(priority)
    ) {
      return error(res, 400, "Invalid laboratory order information");
    }

    const patient = await prisma.patient.findUnique({
      where: { id: patientId }
    });

    if (!patient) return error(res, 404, "Patient not found");

    const order = await prisma.$transaction(async tx => {
      const created = await tx.labOrder.create({
        data: {
          patientId,
          testName: testName.trim(),
          priority
        },
        include: { patient: true }
      });

      await tx.auditLog.create({
        data: {
          action: "LAB_ORDER_CREATED",
          resource: "LabOrder",
          resourceId: created.id
        }
      });

      return created;
    });

    return res.status(201).json({
      success: true,
      message: "Laboratory order created",
      data: order
    });
  } catch (err) {
    console.error(err);
    return error(res, 500, "Could not create laboratory order");
  }
});

// Laboratory: update order status
app.patch("/api/lab-orders/:id/status", async (req, res) => {
  try {
    const statusMap: Record<string, "PENDING" | "PROCESSING" | "COMPLETED" | "CANCELLED"> = {
      PENDING: "PENDING",
      PROCESSING: "PROCESSING",
      COMPLETED: "COMPLETED",
      CANCELLED: "CANCELLED"
    };

    const inputStatus = String(req.body.status ?? "").trim().toUpperCase();
    const status = statusMap[inputStatus];

    if (!status) return error(res, 400, "Invalid laboratory status");

    const existing = await prisma.labOrder.findUnique({
      where: { id: req.params.id }
    });

    if (!existing) return error(res, 404, "Laboratory order not found");

    const order = await prisma.$transaction(async tx => {
      const updated = await tx.labOrder.update({
        where: { id: req.params.id },
        data: { status },
        include: { patient: true }
      });

      await tx.auditLog.create({
        data: {
          action: "LAB_ORDER_STATUS_UPDATED",
          resource: "LabOrder",
          resourceId: updated.id
        }
      });

      return updated;
    });

    return res.json({
      success: true,
      message: "Laboratory order updated",
      data: order
    });
  } catch (err) {
    console.error(err);
    return error(res, 500, "Could not update laboratory order");
  }
});




// Get all encounters
app.get("/api/encounters", async (_req, res) => {
  try {
    const encounters = await prisma.encounter.findMany({
      include: {
        patient: true,
        doctor: true,
        diagnoses: true,
        prescriptions: true
      },
      orderBy: { createdAt: "desc" }
    });

    return res.json({
      success: true,
      count: encounters.length,
      data: encounters
    });
  } catch (err) {
    console.error(err);
    return error(res, 500, "Could not fetch encounters");
  }
});

// Create encounter with diagnosis and prescriptions
app.post("/api/encounters", async (req, res) => {
  try {
    const {
      patientId,
      doctorId,
      notes,
      diagnosis,
      prescriptions
    } = req.body;

    if (
      typeof patientId !== "string" ||
      typeof doctorId !== "string" ||
      typeof notes !== "string" ||
      !notes.trim()
    ) {
      return error(res, 400, "Patient, doctor and consultation notes are required");
    }

    if (diagnosis && typeof diagnosis !== "string") {
      return error(res, 400, "Invalid diagnosis");
    }

    if (prescriptions !== undefined && !Array.isArray(prescriptions)) {
      return error(res, 400, "Prescriptions must be an array");
    }

    const invalidPrescription = (prescriptions ?? []).some((p: any) =>
      !p.medicineName?.trim() ||
      !p.dosage?.trim() ||
      !p.frequency?.trim() ||
      !p.duration?.trim()
    );

    if (invalidPrescription) {
      return error(res, 400, "All prescription fields are required");
    }

    const encounter = await prisma.$transaction(async (tx) => {
      const created = await tx.encounter.create({
        data: {
          patientId,
          doctorId,
          notes: notes.trim(),
          diagnoses: diagnosis?.trim()
            ? {
                create: [{ diagnosis: diagnosis.trim() }]
              }
            : undefined,
          prescriptions: prescriptions?.length
            ? {
                create: prescriptions.map((p: any) => ({
                  medicineName: p.medicineName.trim(),
                  dosage: p.dosage.trim(),
                  frequency: p.frequency.trim(),
                  duration: p.duration.trim(),
                  instructions: p.instructions?.trim() || null
                }))
              }
            : undefined
        },
        include: {
          patient: true,
          doctor: true,
          diagnoses: true,
          prescriptions: true
        }
      });

      await tx.auditLog.create({
        data: {
          action: "ENCOUNTER_CREATED",
          resource: "Encounter",
          resourceId: created.id
        }
      });

      return created;
    });

    return res.status(201).json({
      success: true,
      message: "Encounter created successfully",
      data: encounter
    });
  } catch (err) {
    console.error(err);
    return error(res, 500, "Could not create encounter");
  }
});

// Complete encounter
app.patch("/api/encounters/:id/complete", async (req, res) => {
  try {
    const existing = await prisma.encounter.findUnique({
      where: { id: req.params.id }
    });

    if (!existing) {
      return error(res, 404, "Encounter not found");
    }

    const encounter = await prisma.$transaction(async (tx) => {
      const updated = await tx.encounter.update({
        where: { id: req.params.id },
        data: { status: "COMPLETED" }
      });

      await tx.auditLog.create({
        data: {
          action: "ENCOUNTER_COMPLETED",
          resource: "Encounter",
          resourceId: updated.id
        }
      });

      return updated;
    });

    return res.json({
      success: true,
      message: "Encounter completed",
      data: encounter
    });
  } catch (err) {
    console.error(err);
    return error(res, 500, "Could not complete encounter");
  }
});


// Audit logs
app.get("/api/audit-logs", async (_req, res) => {
  try {
    const auditLogs = await prisma.auditLog.findMany({
      orderBy: { timestamp: "desc" },
      take: 100
    });

    res.json({
      success: true,
      count: auditLogs.length,
      data: auditLogs
    });
  } catch (err) {
    console.error(err);
    error(res, 500, "Could not load audit logs");
  }
});

// 404 handler
app.use((_req, res) => {
  error(res, 404, "API endpoint not found");
});

// Global error handler
app.use((
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  console.error("API Error:", err.message);

  return res.status(500).json({
    success: false,
    message: "Internal server error"
  });
});

app.listen(PORT, () => {
  console.log(`MediCore API running at http://localhost:${PORT}`);
});

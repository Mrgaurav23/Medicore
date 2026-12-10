import dotenv from "dotenv";
import prisma from "./prisma";

dotenv.config();

async function main() {
  const patients = [
    {
      id: "P001",
      name: "Rahul Sharma",
      age: 32,
      gender: "Male",
      phone: "9876543210",
      email: "rahul@example.com"
    },
    {
      id: "P002",
      name: "Priya Verma",
      age: 27,
      gender: "Female",
      phone: "9876543211",
      email: "priya@example.com"
    }
  ];

  const doctors = [
    {
      id: "D001",
      name: "Dr. Amit Patel",
      department: "Cardiology",
      specialization: "Cardiologist"
    },
    {
      id: "D002",
      name: "Dr. Neha Singh",
      department: "Neurology",
      specialization: "Neurologist"
    },
    {
      id: "D003",
      name: "Dr. Raj Malhotra",
      department: "Orthopedics",
      specialization: "Orthopedic"
    }
  ];

  for (const patient of patients) {
    await prisma.patient.upsert({
      where: { id: patient.id },
      update: {},
      create: patient
    });
  }

  for (const doctor of doctors) {
    await prisma.doctor.upsert({
      where: { id: doctor.id },
      update: {},
      create: doctor
    });
  }

  console.log("MediCore sample data inserted successfully.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import { describe, expect, it } from "vitest";
import { appRouter } from "./routers/routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(role: string, linkedPatientId: number | null = null, linkedDoctorId: number | null = null): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: `sample-${role}`,
    email: `${role}@example.com`,
    name: `Sample ${role}`,
    loginMethod: "manus",
    role: role as any,
    linkedDoctorId,
    linkedPatientId,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    user,
    req: {
      protocol: "https",
      hostname: "example.com",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
      cookie: () => {},
    } as TrpcContext["res"],
    db: {} as TrpcContext["db"],
  };
}

describe("Authorization - Role-based access", () => {
  it("unauthenticated user cannot access protected procedures", async () => {
    const ctx = {
      user: null,
      req: { protocol: "https", hostname: "example.com", headers: {} } as TrpcContext["req"],
      res: { clearCookie: () => {}, cookie: () => {} } as TrpcContext["res"],
      db: {} as TrpcContext["db"],
    };
    const caller = appRouter.createCaller(ctx);
    await expect(caller.patient.list()).rejects.toThrow();
    await expect(caller.doctor.list()).rejects.toThrow();
    await expect(caller.appointment.list()).rejects.toThrow();
    await expect(caller.medicalRecords.getByPatient({ patientId: 1 })).rejects.toThrow();
  });

  it("patient cannot create patients", async () => {
    const ctx = createAuthContext("patient", 1);
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.patient.create({
        name: "Test",
        email: "test@test.com",
        phone: "123",
        cpf: "123.456.789-00",
        dateOfBirth: "2000-01-01",
      })
    ).rejects.toThrow();
  });

  it("patient cannot delete patients", async () => {
    const ctx = createAuthContext("patient", 1);
    const caller = appRouter.createCaller(ctx);
    await expect(caller.patient.delete({ id: 1 })).rejects.toThrow();
  });

  it("doctor cannot delete patients", async () => {
    const ctx = createAuthContext("doctor", null, 1);
    const caller = appRouter.createCaller(ctx);
    await expect(caller.patient.delete({ id: 1 })).rejects.toThrow();
  });

  it("patient cannot create appointments", async () => {
    const ctx = createAuthContext("patient", 1);
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.appointment.create({
        patientId: 1,
        doctorId: 1,
        appointmentDate: new Date("2025-01-01T10:00:00"),
      })
    ).rejects.toThrow();
  });

  it("patient cannot create medical records", async () => {
    const ctx = createAuthContext("patient", 1);
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.medicalRecords.create({
        patientId: 1,
        symptoms: "test",
        diagnosis: "test",
        treatment: "test",
        prescription: "test",
      })
    ).rejects.toThrow();
  });

  it("patient cannot create doctors", async () => {
    const ctx = createAuthContext("patient", 1);
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.doctor.create({
        name: "Dr. Test",
        email: "dr@test.com",
        phone: "123",
        specialtyId: 1,
      })
    ).rejects.toThrow();
  });

  it("patient cannot create specialties", async () => {
    const ctx = createAuthContext("patient", 1);
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.specialty.create({ name: "Test Specialty" })
    ).rejects.toThrow();
  });
});

describe("Authorization - IDOR protection", () => {
  it("patient cannot access other patient's medical records", async () => {
    const ctx = createAuthContext("patient", 1);
    const caller = appRouter.createCaller(ctx);
    await expect(caller.medicalRecords.getByPatient({ patientId: 999 })).rejects.toThrow();
  });
});

describe("Conflict validation", () => {
  it("appointment create is staff-only", async () => {
    const ctx = createAuthContext("patient", 1);
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.appointment.create({
        patientId: 1,
        doctorId: 1,
        appointmentDate: new Date("2025-01-01T10:00:00"),
      })
    ).rejects.toThrow();
  });
});


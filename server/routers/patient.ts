import { z } from "zod";
import { router, protectedProcedure, adminProcedure, staffProcedure } from "../_core/trpc";
import { patients, appointments, doctors } from "../../drizzle/schema";
import { eq, desc, and, inArray } from "drizzle-orm";
import { canAccessPatientData, patientMatches } from "../_core/permissions";

export const patientRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    const user = ctx.user;
    if (!user) throw new Error("Não autenticado");

    // Admin e staff veem todos os pacientes ativos
    if (user.role === "admin" || user.role === "user") {
      return await ctx.db
        .select()
        .from(patients)
        .where(eq(patients.isActive, true))
        .orderBy(desc(patients.createdAt));
    }

    // Médicos veem apenas pacientes com consultas marcadas
    if (user.role === "doctor" && user.linkedDoctorId) {
      const doctorAppointments = await ctx.db
        .select({ patientId: appointments.patientId })
        .from(appointments)
        .where(eq(appointments.doctorId, user.linkedDoctorId));
      const patientIds = Array.from(new Set(doctorAppointments.map(a => a.patientId)));
      if (patientIds.length === 0) return [];
      return await ctx.db
        .select()
        .from(patients)
        .where(and(eq(patients.isActive, true), inArray(patients.id, patientIds)))
        .orderBy(desc(patients.createdAt));
    }

    // Pacientes veem apenas os próprios dados
    if (user.role === "patient" && user.linkedPatientId) {
      const [patient] = await ctx.db
        .select()
        .from(patients)
        .where(and(eq(patients.id, user.linkedPatientId), eq(patients.isActive, true)));
      return patient ? [patient] : [];
    }

    return [];
  }),

  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user || !canAccessPatientData(ctx.user, input.id)) {
        throw new Error("Acesso negado: não tem permissão para ver este paciente");
      }
      const [result] = await ctx.db.select().from(patients).where(eq(patients.id, input.id));
      return result;
    }),

  create: staffProcedure
    .input(z.object({
      name: z.string().min(1, "Nome é obrigatório").max(255),
      email: z.string().email("Email inválido").max(255),
      phone: z.string().min(1, "Telefone é obrigatório").max(20),
      cpf: z.string().regex(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/, "CPF inválido (formato: 000.000.000-00)"),
      dateOfBirth: z.string().transform((str) => new Date(str)),
      medicalHistory: z.string().max(5000).optional(),
      address: z.string().max(255).optional(),
      city: z.string().max(100).optional(),
      state: z.string().max(2).optional(),
      zipCode: z.string().regex(/^\d{5}-?\d{3}$/, "CEP inválido").optional(),
      emergencyContact: z.string().max(255).optional(),
      emergencyPhone: z.string().max(20).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.insert(patients).values(input);
    }),

  update: staffProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(1).max(255).optional(),
      email: z.string().email().max(255).optional(),
      phone: z.string().min(1).max(20).optional(),
      cpf: z.string().regex(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/).optional(),
      dateOfBirth: z.string().transform((str) => new Date(str)).optional(),
      medicalHistory: z.string().max(5000).optional(),
      address: z.string().max(255).optional(),
      city: z.string().max(100).optional(),
      state: z.string().max(2).optional(),
      zipCode: z.string().regex(/^\d{5}-?\d{3}$/).optional(),
      emergencyContact: z.string().max(255).optional(),
      emergencyPhone: z.string().max(20).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user || !canAccessPatientData(ctx.user, input.id)) {
        throw new Error("Acesso negado: não tem permissão para editar este paciente");
      }
      const { id, dateOfBirth, ...data } = input;
      return await ctx.db.update(patients).set({ ...data, dateOfBirth }).where(eq(patients.id, id));
    }),

  delete: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.update(patients).set({ isActive: false }).where(eq(patients.id, input.id));
    }),
});

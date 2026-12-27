import { z } from "zod";
import { router, protectedProcedure, staffProcedure } from "../_core/trpc";
import { appointments, patients, doctors, specialties } from "../../drizzle/schema";
import { eq, desc, and } from "drizzle-orm";
import { checkAppointmentConflict } from "../db";
import { canAccessPatientData, doctorMatches, patientMatches } from "../_core/permissions";

export const appointmentRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    const user = ctx.user;
    if (!user) throw new Error("Não autenticado");

    const baseQuery = ctx.db
      .select({
        id: appointments.id,
        appointmentDate: appointments.appointmentDate,
        status: appointments.status,
        patientName: patients.name,
        doctorName: doctors.name,
        patientId: appointments.patientId,
        doctorId: appointments.doctorId,
      })
      .from(appointments)
      .innerJoin(patients, eq(appointments.patientId, patients.id))
      .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
      .orderBy(desc(appointments.appointmentDate));

    // Pacientes veem apenas as suas consultas
    if (user.role === "patient" && user.linkedPatientId) {
      return await baseQuery.where(eq(appointments.patientId, user.linkedPatientId));
    }

    // Médicos veem apenas as suas consultas
    if (user.role === "doctor" && user.linkedDoctorId) {
      return await baseQuery.where(eq(appointments.doctorId, user.linkedDoctorId));
    }

    return await baseQuery;
  }),

  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const [result] = await ctx.db
        .select({
          id: appointments.id,
          appointmentDate: appointments.appointmentDate,
          status: appointments.status,
          patientName: patients.name,
          doctorName: doctors.name,
          patientId: appointments.patientId,
          doctorId: appointments.doctorId,
          specialty: specialties.name,
        })
        .from(appointments)
        .innerJoin(patients, eq(appointments.patientId, patients.id))
        .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
        .leftJoin(specialties, eq(doctors.specialtyId, specialties.id))
        .where(eq(appointments.id, input.id));

      if (!result) throw new Error("Consulta não encontrada");

      // Verificar acesso
      if (ctx.user && !canAccessPatientData(ctx.user, result.patientId)) {
        if (ctx.user.role === "doctor" && !doctorMatches(ctx.user, result.doctorId)) {
          throw new Error("Acesso negado");
        }
        if (ctx.user.role === "patient" && !patientMatches(ctx.user, result.patientId)) {
          throw new Error("Acesso negado");
        }
      }

      return result;
    }),

  create: staffProcedure
    .input(z.object({
      patientId: z.number(),
      doctorId: z.number(),
      appointmentDate: z.date(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Verificar conflito de horário
      const dateStr = input.appointmentDate.toISOString().split("T")[0];
      const timeStr = input.appointmentDate.toTimeString().slice(0, 5);
      const hasConflict = await checkAppointmentConflict(input.doctorId, dateStr, timeStr);
      if (hasConflict) {
        throw new Error("Conflito de horário: o médico já tem uma consulta agendada neste horário");
      }

      return await ctx.db.insert(appointments).values({ ...input, status: "scheduled" });
    }),

  cancel: staffProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      return await ctx.db
        .update(appointments)
        .set({ status: "cancelled" })
        .where(eq(appointments.id, input.id));
    }),

  updateStatus: staffProcedure
    .input(z.object({ id: z.number(), status: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return await ctx.db
        .update(appointments)
        .set({ status: input.status })
        .where(eq(appointments.id, input.id));
    }),
});

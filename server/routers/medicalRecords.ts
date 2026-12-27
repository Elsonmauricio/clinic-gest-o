import { z } from "zod";
import { router, protectedProcedure, staffProcedure } from "../_core/trpc";
import { medicalRecords } from "../../drizzle/schema";
import { eq, and } from "drizzle-orm";
import { canAccessPatientData } from "../_core/permissions";

export const medicalRecordsRouter = router({
  // Lista prontuários de um paciente específico
  getByPatient: protectedProcedure
    .input(z.object({ patientId: z.number() }))
    .query(async ({ ctx, input }) => {
      if (!ctx.user || !canAccessPatientData(ctx.user, input.patientId)) {
        throw new Error("Acesso negado: não tem permissão para ver prontuários deste paciente");
      }
      return await ctx.db
        .select()
        .from(medicalRecords)
        .where(eq(medicalRecords.patientId, input.patientId))
        .orderBy(medicalRecords.createdAt);
    }),

  // Cria um novo prontuário/nota clínica
  create: staffProcedure
    .input(z.object({
      patientId: z.number(),
      symptoms: z.string().min(1, "Sintomas são obrigatórios"),
      diagnosis: z.string().min(1, "Diagnóstico é obrigatório"),
      treatment: z.string(),
      prescription: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user || !canAccessPatientData(ctx.user, input.patientId)) {
        throw new Error("Acesso negado: não tem permissão para criar prontuário para este paciente");
      }
      const [result] = await ctx.db.insert(medicalRecords).values({
        ...input,
        createdAt: new Date(),
      });
      return result;
    }),
});

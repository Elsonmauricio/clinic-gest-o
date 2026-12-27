import { z } from "zod";
import { router, protectedProcedure, staffProcedure } from "../_core/trpc";
import { doctors, specialties } from "../../drizzle/schema";
import { eq, asc } from "drizzle-orm";
import { getNextDoctorLicenseNumber } from "../db";

export const doctorRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return await ctx.db
      .select({
        id: doctors.id,
        name: doctors.name,
        email: doctors.email,
        phone: doctors.phone,
        licenseNumber: doctors.licenseNumber,
        specialtyId: doctors.specialtyId,
        specialty: specialties.name,
        bio: doctors.bio,
        isActive: doctors.isActive,
        availability: doctors.availability,
      })
      .from(doctors)
      .leftJoin(specialties, eq(doctors.specialtyId, specialties.id))
      .orderBy(asc(doctors.name));
  }),

  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const [result] = await ctx.db.select().from(doctors).where(eq(doctors.id, input.id));
      return result;
    }),

  create: staffProcedure
    .input(z.object({
      name: z.string().min(1, "Nome é obrigatório").max(255),
      email: z.string().email("Email inválido").max(255),
      phone: z.string().min(1, "Telefone é obrigatório").max(20),
      specialtyId: z.number().positive("Especialidade é obrigatória"),
      licenseNumber: z.string().min(1).max(50).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Gerar número de licença se não fornecido
      const licenseNumber = input.licenseNumber || await getNextDoctorLicenseNumber();
      return await ctx.db.insert(doctors).values({ ...input, licenseNumber });
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(1).optional(),
      email: z.string().email().optional(),
      phone: z.string().optional(),
      specialtyId: z.number().optional(),
      licenseNumber: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      return await ctx.db.update(doctors).set(data).where(eq(doctors.id, id));
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.delete(doctors).where(eq(doctors.id, input.id));
    }),

  updateAvailability: protectedProcedure
    .input(z.object({
      id: z.number(),
      availability: z.any(),
    }))
    .mutation(async ({ ctx, input }) => {
      return await ctx.db
        .update(doctors)
        .set({ availability: input.availability })
        .where(eq(doctors.id, input.id));
    }),

  getAvailabilityCalendar: protectedProcedure
    .input(z.object({ doctorId: z.number(), month: z.number() }))
    .query(async () => {
      return {
        disabledDates: [],
        availableDates: [],
      };
    }),
});

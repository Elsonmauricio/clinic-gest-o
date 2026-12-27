import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { sql, eq } from "drizzle-orm";
import { patients, doctors, appointments, specialties } from "../../drizzle/schema";

export const statisticsRouter = router({
  getOverview: protectedProcedure.query(async ({ ctx }) => {
    const [patientCount] = await ctx.db
      .select({ count: sql<number>`COUNT(*)` })
      .from(patients)
      .where(eq(patients.isActive, true));
    const [doctorCount] = await ctx.db
      .select({ count: sql<number>`COUNT(*)` })
      .from(doctors)
      .where(eq(doctors.isActive, true));
    const [appointmentCount] = await ctx.db
      .select({ count: sql<number>`COUNT(*)` })
      .from(appointments);
    const [specialtyCount] = await ctx.db
      .select({ count: sql<number>`COUNT(*)` })
      .from(specialties);

    return {
      totalPatients: Number(patientCount?.count ?? 0),
      totalDoctors: Number(doctorCount?.count ?? 0),
      totalAppointments: Number(appointmentCount?.count ?? 0),
      totalSpecialties: Number(specialtyCount?.count ?? 0),
    };
  }),
});

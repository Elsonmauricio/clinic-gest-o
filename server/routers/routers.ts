import { router } from "../_core/trpc";
import { authRouter } from "./auth";
import { patientRouter } from "./patient";
import { doctorRouter } from "./doctor";
import { specialtyRouter } from "./specialty";
import { appointmentRouter } from "./appointment";
import { medicalRecordsRouter } from "./medicalRecords";
import { statisticsRouter } from "./statistics";
import { systemRouter } from "../_core/systemRouter";

export const appRouter = router({
  auth: authRouter,
  patient: patientRouter,
  doctor: doctorRouter,
  specialty: specialtyRouter,
  appointment: appointmentRouter,
  medicalRecords: medicalRecordsRouter,
  statistics: statisticsRouter,
  system: systemRouter,
});

export type AppRouter = typeof appRouter;

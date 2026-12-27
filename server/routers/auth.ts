import { router, protectedProcedure, publicProcedure } from "../_core/trpc";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "../_core/cookies";

export const authRouter = router({
  me: protectedProcedure.query(({ ctx }) => {
    return {
      user: ctx.user,
      isAuthenticated: true,
    };
  }),

  // Procedimento para terminar a sessão (Logout)
  logout: publicProcedure.mutation(({ ctx }) => {
    const cookieOptions = getSessionCookieOptions(ctx.req);
    ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
    return { success: true };
  }),
});

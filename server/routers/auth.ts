import { COOKIE_NAME } from "@shared/const";
import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";
import { users, type User } from "../../drizzle/schema";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_MS,
  createSessionToken,
  hashPassword,
  verifyPassword,
} from "../_core/auth";
import { getSessionCookieOptions } from "../_core/cookies";
import {
  isGoogleLoginAvailable,
  isPublicRegistrationEnabled,
} from "../_core/authPolicy";
import {
  checkLoginRateLimit,
  loginClientIp,
  resetLoginRateLimit,
} from "../_core/loginRateLimit";
import { getDb } from "../db";
import { resolveEffectiveOnboardingStatus } from "../onboardingDb";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("بريد إلكتروني غير صالح.")
  .max(320, "البريد الإلكتروني طويل جدًا.");

async function toPublicUser(user: User) {
  const { passwordHash: _passwordHash, ...safeUser } = user;
  const onboardingStatus = await resolveEffectiveOnboardingStatus(user);
  return {
    ...safeUser,
    onboardingStatus,
    onboarding_status: onboardingStatus,
    preferred_locale: user.preferredLocale,
  };
}

export const authRouter = router({
  me: publicProcedure.query(({ ctx }) =>
    ctx.user ? toPublicUser(ctx.user) : null
  ),

  config: publicProcedure.query(() => ({
    registrationEnabled: isPublicRegistrationEnabled(),
    googleLoginEnabled: isGoogleLoginAvailable(),
  })),

  register: publicProcedure
    .input(
      z.object({
        name: z
          .string()
          .trim()
          .min(1, "الاسم مطلوب.")
          .max(160, "الاسم طويل جدًا."),
        email: emailSchema,
        password: z
          .string()
          .min(8, "كلمة المرور يجب أن تكون 8 أحرف على الأقل.")
          .max(128, "كلمة المرور طويلة جدًا."),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!isPublicRegistrationEnabled()) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "التسجيل العام مغلق حاليًا.",
        });
      }

      const db = await getDb();
      if (!db) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "قاعدة البيانات غير متاحة حاليًا.",
        });
      }

      const email = input.email.trim().toLowerCase();
      const passwordHash = await hashPassword(input.password);

      const [existing] = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (existing) {
        // Never attach a password to an existing account without proving email
        // ownership via a verification flow (account-takeover prevention).
        throw new TRPCError({
          code: "CONFLICT",
          message: "هذا البريد الإلكتروني مستخدم بالفعل. سجّل الدخول بحسابك.",
        });
      }

      const openId = `email_${nanoid(24)}`;
      const [created] = await db.insert(users).values({
        openId,
        name: input.name.trim(),
        email,
        loginMethod: "email",
        passwordHash,
        role: "merchant",
        lastSignedIn: new Date(),
      });

      const userId = Number(created?.insertId);
      if (!userId) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "تعذر إنشاء الحساب.",
        });
      }

      const [fetched] = await db
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      if (!fetched) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "تعذر تحميل الحساب.",
        });
      }
      const user: User = fetched;

      const token = await createSessionToken(
        {
          openId: user.openId,
          email: user.email,
          name: user.name,
        },
        { passwordHash: user.passwordHash }
      );
      ctx.res.cookie(SESSION_COOKIE_NAME, token, {
        ...getSessionCookieOptions(ctx.req),
        maxAge: SESSION_MAX_AGE_MS,
      });

      return toPublicUser(user);
    }),

  login: publicProcedure
    .input(
      z.object({
        email: emailSchema,
        password: z.string().min(1, "كلمة المرور مطلوبة."),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const email = input.email.trim().toLowerCase();
      const ip = loginClientIp(ctx.req);
      if (!checkLoginRateLimit(ip, email)) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message:
            "تم تجاوز عدد محاولات تسجيل الدخول. حاول مرة أخرى بعد قليل.",
        });
      }

      const db = await getDb();
      if (!db) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "قاعدة البيانات غير متاحة حاليًا.",
        });
      }

      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (
        !user ||
        !user.passwordHash ||
        !(await verifyPassword(input.password, user.passwordHash))
      ) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
        });
      }

      resetLoginRateLimit(ip, email);

      await db
        .update(users)
        .set({ lastSignedIn: new Date() })
        .where(eq(users.id, user.id));

      const token = await createSessionToken(
        {
          openId: user.openId,
          email: user.email,
          name: user.name,
        },
        { passwordHash: user.passwordHash }
      );
      ctx.res.cookie(SESSION_COOKIE_NAME, token, {
        ...getSessionCookieOptions(ctx.req),
        maxAge: SESSION_MAX_AGE_MS,
      });

      return toPublicUser(user);
    }),

  changePassword: protectedProcedure
    .input(
      z.object({
        currentPassword: z
          .string()
          .min(1, "كلمة المرور الحالية مطلوبة.")
          .max(128, "كلمة المرور طويلة جدًا."),
        newPassword: z
          .string()
          .min(8, "كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.")
          .max(128, "كلمة المرور الجديدة طويلة جدًا."),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user.passwordHash) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "هذا الحساب لا يحتوي على كلمة مرور. استخدم الدخول عبر مزوّد آخر.",
        });
      }
      const currentValid = await verifyPassword(
        input.currentPassword,
        ctx.user.passwordHash
      );
      if (!currentValid) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "كلمة المرور الحالية غير صحيحة.",
        });
      }
      if (input.currentPassword === input.newPassword) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "كلمة المرور الجديدة يجب أن تختلف عن الحالية.",
        });
      }
      const db = await getDb();
      if (!db) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "قاعدة البيانات غير متاحة حاليًا.",
        });
      }

      const newPasswordHash = await hashPassword(input.newPassword);
      await db
        .update(users)
        .set({ passwordHash: newPasswordHash, lastSignedIn: new Date() })
        .where(eq(users.id, ctx.user.id));

      const token = await createSessionToken(
        {
          openId: ctx.user.openId,
          email: ctx.user.email,
          name: ctx.user.name,
        },
        { passwordHash: newPasswordHash }
      );
      ctx.res.cookie(SESSION_COOKIE_NAME, token, {
        ...getSessionCookieOptions(ctx.req),
        maxAge: SESSION_MAX_AGE_MS,
      });

      return { success: true } as const;
    }),

  logout: publicProcedure.mutation(({ ctx }) => {
    const cookieOptions = getSessionCookieOptions(ctx.req);
    ctx.res.clearCookie(SESSION_COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
    ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
    return { success: true } as const;
  }),
});

import { z } from "zod";

export function makeLoginSchema(t: (k: string) => string) {
  return z.object({
    email: z.string().trim().toLowerCase().email(t("auth.validation.emailInvalid")),
    password: z.string().min(1, t("auth.validation.passwordRequired")),
  });
}

export function makeRegisterSchema(t: (k: string) => string) {
  return z.object({
    name: z.string().trim().min(1, t("auth.validation.nameRequired")).max(160, t("auth.validation.nameTooLong")),
    email: z.string().trim().toLowerCase().email(t("auth.validation.emailInvalid")),
    password: z
      .string()
      .min(8, t("auth.validation.passwordMin"))
      .max(128, t("auth.validation.passwordMax")),
  });
}

export type LoginValues = z.infer<ReturnType<typeof makeLoginSchema>>;
export type RegisterValues = z.infer<ReturnType<typeof makeRegisterSchema>>;

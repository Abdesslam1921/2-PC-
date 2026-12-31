import {
  AuthMobileJourney,
  AuthOrbitScene,
  type AuthSceneField,
} from "@/components/AuthOrbitScene";
import { trpc } from "@/lib/trpc";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  LogIn,
  Mail,
  UserRound,
} from "lucide-react";
import { useEffect, useMemo, useState, type FocusEvent } from "react";
import { useForm } from "react-hook-form";
import { useT } from "@/i18n/LanguageContext";
import { LanguageSwitcher } from "@/i18n/LanguageSwitcher";
import { z } from "zod";
import "@/styles/auth.css";

function makeLoginSchema(t: (k: string) => string) {
  return z.object({
    email: z.string().trim().toLowerCase().email(t("auth.validation.emailInvalid")),
    password: z.string().min(1, t("auth.validation.passwordRequired")),
  });
}

function makeRegisterSchema(t: (k: string) => string) {
  return z.object({
    name: z.string().trim().min(1, t("auth.validation.nameRequired")).max(160, t("auth.validation.nameTooLong")),
    email: z.string().trim().toLowerCase().email(t("auth.validation.emailInvalid")),
    password: z
      .string()
      .min(8, t("auth.validation.passwordMin"))
      .max(128, t("auth.validation.passwordMax")),
  });
}

type LoginValues = z.infer<ReturnType<typeof makeLoginSchema>>;
type RegisterValues = z.infer<ReturnType<typeof makeRegisterSchema>>;
type AuthMode = "login" | "register";

function initialMode(): AuthMode {
  if (typeof window === "undefined") return "login";
  const search = new URLSearchParams(window.location.search);
  return search.get("mode") === "register" ? "register" : "login";
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="auth-error-text" role="alert">
      {message}
    </p>
  );
}

function FormError({ message }: { message: string }) {
  return (
    <div className="auth-error-box" role="alert">
      <AlertCircle aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

export default function Login() {
  const [mode, setMode] = useState<AuthMode>(() => initialMode());
  const [activeField, setActiveField] = useState<AuthSceneField>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [motion] = useState<boolean>(() => !prefersReducedMotion());
  const [googleError] = useState(
    () =>
      typeof window !== "undefined" &&
      window.location.search.includes("google=error")
  );
  const utils = trpc.useUtils();
  const t = useT();

  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });
  const configQuery = trpc.auth.config.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });
  const registrationEnabled = configQuery.data?.registrationEnabled === true;
  const googleLoginEnabled = configQuery.data?.googleLoginEnabled === true;
  const activeMode: AuthMode =
    mode === "register" && registrationEnabled ? "register" : "login";

  const loginSchema = useMemo(() => makeLoginSchema(t), [t]);
  const registerSchema = useMemo(() => makeRegisterSchema(t), [t]);

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const registerForm = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: "", password: "", name: "" },
  });

  const login = trpc.auth.login.useMutation({
    onSuccess: async () => {
      await utils.auth.me.invalidate();
      window.location.href = "/dashboard";
    },
  });

  const register = trpc.auth.register.useMutation({
    onSuccess: async () => {
      await utils.auth.me.invalidate();
      window.location.href = "/dashboard";
    },
  });

  useEffect(() => {
    if (activeMode === "login") setShowPassword(false);
    setActiveField(null);
  }, [activeMode]);

  if (meQuery.data) {
    if (typeof window !== "undefined") window.location.href = "/dashboard";
    return null;
  }

  const switchMode = (next: AuthMode) => {
    if (next === "register" && !registrationEnabled) return;
    setMode(next);
    loginForm.clearErrors();
    registerForm.clearErrors();
    login.reset?.();
    register.reset?.();
  };

  const handleFormFocus = (event: FocusEvent<HTMLFormElement>) => {
    const name = (event.target as unknown as HTMLInputElement).name;
    if (name === "name" || name === "email" || name === "password") {
      setActiveField(name);
    }
  };

  const handleFormBlur = (event: React.FocusEvent<HTMLFormElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setActiveField(null);
    }
  };

  const submitLogin = loginForm.handleSubmit(values => login.mutate(values));
  const submitRegister = registerForm.handleSubmit(values =>
    register.mutate(values)
  );

  const heading =
    activeMode === "login" ? t("auth.login.title") : t("auth.register.title");
  const subtitle =
    activeMode === "login"
      ? t("auth.login.subtitle")
      : t("auth.register.subtitle");

  return (
    <div
      className={`auth-page${motion ? " auth-motion" : ""}`}
      lang="ar"
    >
      <div className="auth-bg" aria-hidden="true">
        <div className="auth-aurora">
          <span className="auth-orb auth-orb-1" />
          <span className="auth-orb auth-orb-2" />
          <span className="auth-orb auth-orb-3" />
        </div>
        <div className="auth-zellige" />
        <div className="auth-grain" />
        <div className="auth-gold-dust">
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
      </div>

      <AuthOrbitScene activeField={activeField} motion={motion} />

      <main className="auth-main">
        <AuthMobileJourney activeField={activeField} />
        <section className="auth-card" aria-labelledby="auth-heading">
          <div className="auth-card__head">
            <LanguageSwitcher />
            <div className="auth-brand">
              <span className="auth-seal" aria-hidden="true">
                ع
              </span>
              <span>{t("auth.brand")}</span>
            </div>
            <h1 id="auth-heading">{heading}</h1>
            <p className="auth-sub">{subtitle}</p>
          </div>

          {registrationEnabled && (
            <div
              className="auth-tabs"
              role="tablist"
              aria-label={t("auth.accountSelect")}
            >
              <button
                type="button"
                role="tab"
                id="auth-tab-login"
                aria-selected={activeMode === "login"}
                aria-controls="auth-panel-login"
                className="auth-tab"
                onClick={() => switchMode("login")}
              >
                {t("auth.tab.login")}
              </button>
              <button
                type="button"
                role="tab"
                id="auth-tab-register"
                aria-selected={activeMode === "register"}
                aria-controls="auth-panel-register"
                className="auth-tab"
                onClick={() => switchMode("register")}
              >
                {t("auth.tab.register")}
              </button>
            </div>
          )}

          <div className="auth-body">
            {activeMode === "login" ? (
              <form
                id="auth-panel-login"
                role="tabpanel"
                aria-labelledby={
                  registrationEnabled ? "auth-tab-login" : undefined
                }
                onSubmit={submitLogin}
                noValidate
                className="auth-form"
                onFocus={handleFormFocus}
                onBlur={handleFormBlur}
              >
                <label className="auth-field">
                  <span className="auth-label">{t("auth.label.email")}</span>
                  <div className="auth-input-wrap">
                    <Mail className="auth-input-icon" aria-hidden="true" />
                    <input
                      type="email"
                      dir="ltr"
                      autoComplete="username"
                      placeholder={t("auth.placeholder.email")}
                      className="auth-input"
                      aria-invalid={
                        loginForm.formState.errors.email ? "true" : "false"
                      }
                      aria-describedby={
                        loginForm.formState.errors.email
                          ? "login-email-error"
                          : undefined
                      }
                      {...loginForm.register("email")}
                    />
                  </div>
                  <FieldError
                    id="login-email-error"
                    message={loginForm.formState.errors.email?.message}
                  />
                </label>

                <label className="auth-field">
                  <span className="auth-label">{t("auth.label.password")}</span>
                  <div className="auth-input-wrap">
                    <LockKeyhole
                      className="auth-input-icon"
                      aria-hidden="true"
                    />
                    <input
                      type={showPassword ? "text" : "password"}
                      dir="ltr"
                      autoComplete="current-password"
                      placeholder={t("auth.placeholder.password")}
                      className="auth-input auth-input--password"
                      aria-invalid={
                        loginForm.formState.errors.password ? "true" : "false"
                      }
                      aria-describedby={
                        loginForm.formState.errors.password
                          ? "login-password-error"
                          : undefined
                      }
                      {...loginForm.register("password")}
                    />
                    <button
                      type="button"
                      className="auth-toggle"
                      aria-label={
                        showPassword
                          ? t("auth.password.hide")
                          : t("auth.password.show")
                      }
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword(current => !current)}
                    >
                      {showPassword ? (
                        <EyeOff aria-hidden="true" />
                      ) : (
                        <Eye aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <FieldError
                    id="login-password-error"
                    message={loginForm.formState.errors.password?.message}
                  />
                </label>

                {login.error && (
                  <FormError
                      message={
                        login.error.message ||
                        t("auth.error.loginFailed")
                      }
                  />
                )}

                <button
                  type="submit"
                  disabled={login.isPending}
                  className="auth-submit"
                >
                  {login.isPending ? (
                    <Loader2 className="auth-spin" aria-hidden="true" />
                  ) : (
                    <LogIn aria-hidden="true" />
                  )}
                  {login.isPending ? t("auth.button.loginPending") : t("auth.button.login")}
                </button>
              </form>
            ) : (
              <form
                id="auth-panel-register"
                role="tabpanel"
                aria-labelledby="auth-tab-register"
                onSubmit={submitRegister}
                noValidate
                className="auth-form"
                onFocus={handleFormFocus}
                onBlur={handleFormBlur}
              >
                <label className="auth-field">
                  <span className="auth-label">{t("auth.label.name")}</span>
                  <div className="auth-input-wrap">
                    <UserRound
                      className="auth-input-icon"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      autoComplete="name"
                      placeholder={t("auth.placeholder.name")}
                      className="auth-input"
                      aria-invalid={
                        registerForm.formState.errors.name ? "true" : "false"
                      }
                      aria-describedby={
                        registerForm.formState.errors.name
                          ? "register-name-error"
                          : undefined
                      }
                      {...registerForm.register("name")}
                    />
                  </div>
                  <FieldError
                    id="register-name-error"
                    message={registerForm.formState.errors.name?.message}
                  />
                </label>

                <label className="auth-field">
                  <span className="auth-label">{t("auth.label.email")}</span>
                  <div className="auth-input-wrap">
                    <Mail className="auth-input-icon" aria-hidden="true" />
                    <input
                      type="email"
                      dir="ltr"
                      autoComplete="email"
                      placeholder={t("auth.placeholder.email")}
                      className="auth-input"
                      aria-invalid={
                        registerForm.formState.errors.email ? "true" : "false"
                      }
                      aria-describedby={
                        registerForm.formState.errors.email
                          ? "register-email-error"
                          : undefined
                      }
                      {...registerForm.register("email")}
                    />
                  </div>
                  <FieldError
                    id="register-email-error"
                    message={registerForm.formState.errors.email?.message}
                  />
                </label>

                <label className="auth-field">
                  <span className="auth-label">{t("auth.label.password")}</span>
                  <div className="auth-input-wrap">
                    <LockKeyhole
                      className="auth-input-icon"
                      aria-hidden="true"
                    />
                    <input
                      type={showPassword ? "text" : "password"}
                      dir="ltr"
                      autoComplete="new-password"
                      placeholder={t("auth.placeholder.passwordMin")}
                      className="auth-input auth-input--password auth-input--rtl-placeholder"
                      aria-invalid={
                        registerForm.formState.errors.password
                          ? "true"
                          : "false"
                      }
                      aria-describedby={
                        registerForm.formState.errors.password
                          ? "register-password-error"
                          : undefined
                      }
                      {...registerForm.register("password")}
                    />
                    <button
                      type="button"
                      className="auth-toggle"
                      aria-label={
                        showPassword
                          ? t("auth.password.hide")
                          : t("auth.password.show")
                      }
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword(current => !current)}
                    >
                      {showPassword ? (
                        <EyeOff aria-hidden="true" />
                      ) : (
                        <Eye aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <FieldError
                    id="register-password-error"
                    message={registerForm.formState.errors.password?.message}
                  />
                  <p className="auth-hint">
                    يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.
                  </p>
                </label>

                {register.error && (
                  <FormError
                      message={
                        register.error.message ||
                        t("auth.error.registerFailed")
                      }
                  />
                )}

                <button
                  type="submit"
                  disabled={register.isPending}
                  className="auth-submit"
                >
                  {register.isPending ? (
                    <Loader2 className="auth-spin" aria-hidden="true" />
                  ) : (
                    <UserRound aria-hidden="true" />
                  )}
                  {register.isPending ? t("auth.button.registerPending") : t("auth.button.register")}
                </button>
              </form>
            )}

            {googleLoginEnabled && (
              <>
                <div className="auth-divider">
                  <span>{t("auth.divider")}</span>
                </div>

                {googleError && (
                  <div style={{ marginBottom: 14 }}>
                    <FormError message={t("auth.error.googleFailed")} />
                  </div>
                )}

                <button
                  type="button"
                  className="auth-google"
                  onClick={() => {
                    window.location.href = "/api/google/auth/start";
                  }}
                >
                  <GoogleIcon />
                  {activeMode === "login"
                    ? t("auth.button.google.login")
                    : t("auth.button.google.register")}
                </button>
              </>
            )}

            <p className="auth-terms">
              {activeMode === "register"
                ? t("auth.terms.register")
                : t("auth.terms.login")}
            </p>
          </div>
        </section>

          <p className="auth-demo-note">
            {t("auth.demoNote")}
          </p>

        <p className="auth-foot">
          <a href="/">{t("auth.backHome")}</a>
        </p>
      </main>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.46a5.53 5.53 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.81z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.29a12 12 0 0 0 0 10.78l3.99-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.6 4.58 1.79l3.44-3.44A11.98 11.98 0 0 0 12 0 12 12 0 0 0 1.29 6.61l3.99 3.1C6.23 6.87 8.88 4.76 12 4.76z"
      />
    </svg>
  );
}

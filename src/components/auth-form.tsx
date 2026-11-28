"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ApiError, post } from "@/lib/api";
import { OtpField, PasswordField } from "./auth-controls";

type Step = "login" | "register-email" | "register-code" | "register-details" | "register-password" | "forgot" | "reset-sent" | "reset";

const headings: Record<Step, string> = {
  login: "Login",
  "register-email": "Create Account",
  "register-code": "Create Account",
  "register-details": "Create Account",
  "register-password": "Create Account",
  forgot: "Forgot Password",
  "reset-sent": "Password Reset Sent",
  reset: "Create a New Password",
};

/** Coordinates sign-in, email verification, registration, and password recovery without losing information between steps. */
export function AuthForm({ error, onSuccess, onError, onClearError }: {
  error?: string;
  onSuccess: () => void | Promise<void>;
  onError: (error: unknown) => void;
  onClearError: () => void;
}) {
  const [linkToken, setLinkToken] = useState(() => new URLSearchParams(window.location.search).get("token") ?? "");
  const [step, setStep] = useState<Step>(() =>
    linkToken || window.location.pathname === "/reset-password" ? "reset" : "login",
  );
  const [email, setEmail] = useState("");
  const [details, setDetails] = useState<Record<string, FormDataEntryValue>>({});
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);
  const [otpVersion, setOtpVersion] = useState(0);
  const [missingLogin, setMissingLogin] = useState({ username: false, password: false });

  useEffect(() => {
    if (resendSeconds === 0) return;
    const timer = window.setTimeout(() => setResendSeconds((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  function change(next: Step) {
    if (step === "reset" && next === "login") {
      window.history.replaceState(null, "", "/");
      setLinkToken("");
    }
    setNotice("");
    if (next === "login") setMissingLogin({ username: false, password: false });
    onClearError();
    setStep(next);
    window.scrollTo(0, 0);
  }

  async function resendCode() {
    onClearError();
    setPending(true);
    try {
      await post("/auth/send-email-verification", { email });
      setResendSeconds(60);
      setOtpVersion((version) => version + 1);
    } catch (error) {
      onError(error);
    } finally {
      setPending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true);
    setNotice("");
    onClearError();

    try {
      switch (step) {
        case "login": {
          const missing = { username: !String(fields.username ?? "").trim(), password: !fields.password };
          setMissingLogin(missing);
          if (missing.username || missing.password) throw new Error("Something went wrong");
          await post("/auth/login", fields);
          await onSuccess();
          break;
        }
        case "register-email":
          await post("/auth/send-email-verification", fields);
          setEmail(String(fields.email));
          setResendSeconds(60);
      setOtpVersion((version) => version + 1);
          change("register-code");
          break;
        case "register-code":
          await post("/auth/confirm-email-verification", { email, code: fields.code });
          change("register-details");
          break;
        case "register-details": {
          const username = String(fields.username ?? "").trim();
          if (username.includes("@")) {
            throw new Error("Enter a username here, such as alex_23. Your email is already verified.");
          }
          if (!/^[A-Za-z0-9_]{2,}$/.test(username)) {
            throw new Error("Use at least two characters for your username: letters, numbers, or underscores.");
          }
          setDetails({ ...fields, username });
          change("register-password");
          break;
        }
        case "register-password":
          if (fields.password !== fields.confirmPassword) throw new Error("Passwords do not match.");
          await post("/auth/register", { ...details, ...fields, email, phone: String(details.phone ?? "").trim() || undefined });
          setDetails({});
          change("login");
          setNotice("Account created. You can now sign in.");
          break;
        case "forgot": {
          const redirectUrl = new URL("/reset-password", window.location.origin).href;
          await post("/auth/forgot-password", { email: String(fields.email).trim(), redirectUrl });
          setEmail(String(fields.email).trim());
          change("reset-sent");
          break;
        }
        case "reset": {
          if (fields.newPassword !== fields.confirmPassword) throw new Error("Passwords do not match.");
          const input = String(fields.resetLink ?? "").trim();
          const token = linkToken || (URL.canParse(input) ? new URL(input).searchParams.get("token") : input);
          if (!token) throw new Error("Paste the complete reset link or code from your email.");
          await post("/auth/reset-password", {
            token,
            newPassword: fields.newPassword,
            confirmPassword: fields.confirmPassword,
          });
          change("login");
          setNotice("Password updated. You can now sign in.");
          break;
        }
      }
    } catch (error) {
      if (step === "register-password" && error instanceof ApiError &&
          error.issues.some(({ path }) => ["username", "firstName", "lastName", "phone"].includes(path))) {
        setStep("register-details");
      }
      onError(error);
    } finally {
      setPending(false);
    }
  }

  const registrationStep = ["register-email", "register-code", "register-details", "register-password"].indexOf(step);
  const showRegistrationProgress = registrationStep > 0;

  return (
    <form className="panel stack login" key={step} data-step={step} noValidate={step === "login"} onSubmit={submit}>
      {step === "reset-sent" && <button className="auth-back" type="button" aria-label="Back" onClick={() => change("forgot")}>‹</button>}
      {showRegistrationProgress && <ol className="registration-progress" aria-label={"Step " + (registrationStep + 1) + " of 4"}>
        {[0, 1, 2, 3].map((index) => <li key={index} data-complete={index <= registrationStep} aria-current={index === registrationStep ? "step" : undefined} />)}
      </ol>}
      <h1 className="auth-title">{headings[step]}</h1>
      {step === "register-code" && <h2 className="auth-subtitle">Verify OTP</h2>}
      {step === "register-details" && <h2 className="auth-subtitle">Tell us more about you</h2>}
      {step === "register-password" && <h2 className="auth-subtitle">Create a strong password</h2>}
      {step === "forgot" && <p className="detail">{"Don’t worry, we will help you recover your account."}</p>}
      {step === "reset" && <p className="detail">Create a new strong password for your account.</p>}
      {step === "reset-sent" && <div className="stack detail" role="status">
        <p>We have sent a password reset link to:<br /><strong className="auth-email">{email}</strong></p>
        <p>Please check your inbox and follow the instructions to reset your password.</p>
        <p>If you don’t see the email within a few minutes, check your spam or junk folder.</p>
      </div>}
      {notice && <p role="status" className="correct">{notice}</p>}
      {(step === "register-email" || step === "forgot") && (
        <label>Email<input name="email" type="email" autoComplete="email" defaultValue={email} placeholder="user@example.com" required /></label>
      )}
      {step === "register-code" && <>
        <p className="detail">Please enter the 6-digits code we have sent to:<br />
          <strong>{email}</strong>. <button className="auth-text-button" type="button" disabled={pending} onClick={() => change("register-email")}>Edit</button>
        </p>
        <OtpField key={otpVersion} />
        {resendSeconds > 0 ? <p className="detail otp-resend">You can request another code in: {resendSeconds}s</p>
          : <button className="auth-text-button otp-resend" type="button" disabled={pending} onClick={() => void resendCode()}>Resend code</button>}
      </>}
      {step === "register-details" && <>
        <div className="field-row">
          <label><span>First name<span className="auth-required">*</span></span><input name="firstName" autoComplete="given-name" defaultValue={String(details.firstName ?? "")} required /></label>
          <label><span>Last name<span className="auth-required">*</span></span><input name="lastName" autoComplete="family-name" defaultValue={String(details.lastName ?? "")} required /></label>
        </div>
        <label><span>Username<span className="auth-required">*</span></span>
          <input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false}
            aria-describedby="username-rules" defaultValue={String(details.username ?? "")} required />
          <span className="sr-only" id="username-rules">Choose a login name like alex_23. Use at least two letters, numbers, or underscores.</span>
        </label>
        <label>Phone
          <span className="phone-field"><span aria-hidden="true">🇪🇬 EG(+20)</span><input name="phone" type="tel" autoComplete="tel"
            aria-describedby="phone-rules" defaultValue={String(details.phone ?? "")} /></span>
          <span className="sr-only" id="phone-rules">Optional Egyptian mobile number.</span>
        </label>
      </>}
      {step === "login" && <>
        <label>Username<input name="username" autoComplete="username" placeholder="user123" aria-invalid={missingLogin.username}
          aria-describedby={missingLogin.username ? "username-required" : undefined} required />
          {missingLogin.username && <span id="username-required" className="auth-required">Your username is required</span>}
        </label>
        <PasswordField label="Password" name="password" login invalid={missingLogin.password} />
        <button className="forgot-link" type="button" disabled={pending} onClick={() => change("forgot")}>Forgot your password?</button>
      </>}
      {step === "reset" && !linkToken && <label>Reset link or code
        <input name="resetLink" autoComplete="off" autoCapitalize="none" spellCheck={false} required />
      </label>}
      {(step === "register-password" || step === "reset") && <>
        <PasswordField label={step === "reset" ? "New Password" : "Password"} name={step === "reset" ? "newPassword" : "password"}
          markRequired={step === "register-password"} description="password-rules" />
        <PasswordField label={step === "reset" ? "Confirm New Password" : "Confirm Password"} name="confirmPassword"
          markRequired={step === "register-password"} />
        <p id="password-rules" className="sr-only">Use at least 8 characters. Include uppercase and lowercase letters, a number, and a symbol.</p>
      </>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      {step !== "reset-sent" && <button className={registrationStep >= 0 && registrationStep < 3 ? "secondary auth-next" : "primary"} disabled={pending}>
        {pending ? "Please wait…" : step === "login" ? "Login" : step === "register-password" ? "Create Account" : step === "register-code" ? "Verify Code" : step === "reset" ? "Reset Password" : "Next ›"}
      </button>}
      <div className="actions auth-links">
        {(step === "forgot" || step === "reset-sent") && <button type="button" disabled={pending} onClick={() => change("reset")}>I have a reset link or code</button>}
        {(step === "login" || step === "forgot" || step === "reset-sent" || step === "reset") ? <>
          <span>{"Don't have an account?"}</span>
          <button type="button" disabled={pending} onClick={() => change("register-email")}>Create yours</button>
        </> : step === "register-email" ? <><span>Already have an account?</span><button type="button" onClick={() => change("login")}>Login</button></> : <button type="button" disabled={pending} onClick={() => change(
          step === "register-password" ? "register-details" : step === "register-code" ? "register-email" : "login",
        )}>Back</button>}
      </div>
    </form>
  );
}

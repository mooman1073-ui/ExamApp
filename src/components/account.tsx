"use client";

import { useEffect, useState, type FormEvent } from "react";
import { mutate, type User } from "@/lib/api";
import { OtpField, PasswordField } from "./auth-controls";
import { AppDialog } from "./app-dialog";

/** Manages profile updates, password changes, email verification, and account deletion. */
export function Account({ user, onUpdate, onLogout, onDeleted, onBack }: {
  user: User;
  onUpdate: (user: User) => void;
  onLogout: () => void;
  onDeleted: () => void;
  onBack: () => void;
}) {
  const [view, setView] = useState<"profile" | "password">("profile");
  const [dialog, setDialog] = useState<"email" | "code" | "delete" | null>(null);
  const [pending, setPending] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!seconds) return;
    const timer = window.setTimeout(() => setSeconds((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string }>();

  async function run(action: () => Promise<void>, success?: string) {
    setFeedback(undefined);
    setPending(true);
    try {
      await action();
      if (success) setFeedback({ error: false, text: success });
    } catch (reason) {
      setFeedback({ error: true, text: reason instanceof Error ? reason.message : "The request failed." });
    } finally {
      setPending(false);
    }
  }

  function fields(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    return Object.fromEntries(new FormData(event.currentTarget));
  }

  return <>
    <p className="breadcrumbs">Account{view === "password" && " / Change Password"}</p>
    <div className="toolbar student-heading">
      <button type="button" className="secondary self-stretch" aria-label="Go back" onClick={view === "profile" ? onBack : () => setView("profile")}>‹</button>
      <h1 className="banner"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <circle cx="12" cy="7" r="5" /><path d="M3 23v-2a9 9 0 0 1 18 0v2" />
      </svg>Account Settings</h1>
    </div>
    <div className="account-layout">
      <nav className="account-menu" aria-label="Account settings">
        <button aria-pressed={view === "profile"} onClick={() => { setView("profile"); setFeedback(undefined); }}>Profile</button>
        <button aria-pressed={view === "password"} onClick={() => { setView("password"); setFeedback(undefined); }}>Change Password</button>
        <button className="danger-link" onClick={onLogout}>Logout</button>
      </nav>
      <div className="account-content stack">
        {!dialog && feedback && (view === "profile" || !feedback.error) && <p role={feedback.error ? "alert" : "status"} className={"account-feedback " + (feedback.error ? "error" : "account-feedback-success")}>{feedback.text}</p>}
        {view === "profile" ? <form className="stack" onSubmit={(event) => {
          const { firstName, lastName, phone } = fields(event);
          void run(async () => {
            const profile = await mutate<{ user?: User } & Partial<User>>("/users/profile", "PATCH", {
              firstName, lastName, ...(phone || !user.phone ? { phone: phone || undefined } : {}),
            });
            onUpdate(profile.user ?? { ...user, ...profile });
          }, "Profile updated.");
        }}>
          <div className="field-row">
            <label>First name<input name="firstName" defaultValue={user.firstName} autoComplete="given-name" required /></label>
            <label>Last name<input name="lastName" defaultValue={user.lastName} autoComplete="family-name" required /></label>
          </div>
          <label>Username<input value={user.username} readOnly /></label>
          <div className="auth-field">
            <div className="card-heading"><label htmlFor="account-email">Email</label>
              <button className="auth-text-button" type="button" onClick={() => { setNewEmail(""); setDialog("email"); setFeedback(undefined); }}>Change</button></div>
            <input id="account-email" value={user.email ?? ""} readOnly />
          </div>
          <label>Phone<span className="phone-field"><span aria-hidden="true">🇪🇬 EG(+20)</span><input name="phone" defaultValue={user.phone ?? ""} type="tel" autoComplete="tel" /></span></label>
          <details className="account-photo"><summary>Profile photo</summary><input aria-label="Profile photo" accept="image/jpeg,image/png,image/gif,image/webp" type="file" disabled={pending} onChange={(event) => {
            const image = event.target.files?.[0];
            if (!image) return;
            event.target.value = "";
            void run(async () => {
              const form = new FormData();
              form.set("image", image);
              const uploaded = await mutate<{ url?: string; imageUrl?: string }>("/upload", "POST", form);
              const profilePhoto = uploaded.url ?? uploaded.imageUrl;
              if (!profilePhoto) throw new Error("The service did not return an image URL.");
              const profile = await mutate<{ user?: User } & Partial<User>>("/users/profile", "PATCH", { profilePhoto });
              onUpdate(profile.user ?? { ...user, profilePhoto, ...profile });
            }, "Profile photo updated.");
          }} /></details>
          <div className="field-row">
            {user.role !== "SUPER_ADMIN" && <button className="danger-link" type="button" onClick={() => setDialog("delete")}>Delete My Account</button>}
            <button className="primary" disabled={pending}>Save Changes</button>
          </div>
        </form> : <form className="stack" onSubmit={(event) => {
          const form = event.currentTarget;
          const data = fields(event);
          void run(async () => {
            await mutate("/users/change-password", "POST", data);
            form.reset();
          }, "Your password has been updated.");
        }}>
          <PasswordField label="Current Password" name="currentPassword" login />
          <hr className="account-rule" />
          <PasswordField label="New Password" name="newPassword" />
          <PasswordField label="Confirm New Password" name="confirmPassword" />
          {feedback?.error && <p className="auth-error" role="alert">{feedback.text}</p>}
          <button className="primary" disabled={pending}>Update Password</button>
        </form>}
      </div>
    </div>
    {dialog && <AppDialog className={"account-dialog" + (dialog === "delete" ? " account-delete" : "")}
      titleId="account-dialog-title" busy={pending} onDismiss={() => setDialog(null)}>
        <button className="account-dialog-close" type="button" aria-label="Close" disabled={pending} onClick={() => setDialog(null)}>×</button>
        {dialog === "delete" ? <>
          <div className="account-dialog-body stack">
            <span className="delete-symbol" aria-hidden="true">⚠</span>
            <h2 id="account-dialog-title">Are you sure you want to delete your account?</h2>
            <p className="detail">This action is permanent and cannot be undone.</p>
            {feedback?.error && <p className="error" role="alert">{feedback.text}</p>}
          </div>
          <div className="field-row account-dialog-footer">
            <button className="neutral-button" onClick={() => setDialog(null)} disabled={pending}>Cancel</button>
            <button className="danger-button" disabled={pending} onClick={() => void run(async () => {
              await mutate("/users/account", "DELETE");
              onDeleted();
            })}>Yes, delete</button>
          </div>
        </> : <form key={dialog} onSubmit={(event) => {
          const data = fields(event);
          void run(async () => {
            if (dialog === "email") {
              await mutate("/users/email/request", "POST", data);
              setNewEmail(String(data.newEmail));
              setSeconds(60);
              setDialog("code");
              return;
            }
            const profile = await mutate<{ user?: User } & Partial<User>>("/users/email/confirm", "POST", data);
            onUpdate(profile.user ?? { ...user, ...profile });
            setDialog(null);
            setFeedback({ error: false, text: "Email updated." });
          });
        }}>
          <div className="account-dialog-body stack">
            <ol className="registration-progress" aria-label={dialog === "email" ? "Step 1 of 2" : "Step 2 of 2"}>
              <li data-complete="true" aria-current={dialog === "email" ? "step" : undefined} />
              <li data-complete={dialog === "code"} aria-current={dialog === "code" ? "step" : undefined} />
            </ol>
            <h2 id="account-dialog-title" className="auth-title">Change Email</h2>
            <p className="auth-subtitle">{dialog === "email" ? "Enter your new email" : "Verify OTP"}</p>
            {feedback?.error && <p className="error" role="alert">{feedback.text}</p>}
            {dialog === "email" ? <label>Email<input name="newEmail" type="email" defaultValue={newEmail} placeholder="user@example.com" required /></label> : <>
              <p className="detail">Please enter the 6-digits code we have sent to:<br />
                <strong>{newEmail}</strong>. <button className="auth-text-button" type="button" disabled={pending}
                  onClick={() => { setDialog("email"); setFeedback(undefined); }}>Edit</button>
              </p>
              <OtpField />
              {seconds > 0 ? <p className="detail otp-resend">You can request another code in: {seconds}s</p>
                : <button className="auth-text-button otp-resend" type="button" disabled={pending} onClick={() => void run(async () => {
                  await mutate("/users/email/request", "POST", { newEmail });
                  setSeconds(60);
                })}>Resend code</button>}
            </>}
          </div>
          <div className="account-dialog-footer"><button className="primary" disabled={pending}>{dialog === "email" ? "Next ›" : "Verify Code"}</button></div>
        </form>}
    </AppDialog>}
  </>;
}

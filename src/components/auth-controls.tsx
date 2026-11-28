"use client";

import { useState } from "react";

/** Uses one input for typing, pasting, and autofill while displaying the code in six boxes. */
export function OtpField() {
  const [code, setCode] = useState("");
  return <div className="otp-control">
    <input aria-label="Verification code" name="code" autoComplete="one-time-code" inputMode="numeric"
      value={code} onChange={(event) => setCode(event.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
      pattern="[0-9]{6}" required />
    <div className="otp-slots" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => <span key={index} data-active={Math.min(code.length, 5) === index}>{code[index]}</span>)}
    </div>
  </div>;
}

/** Keeps password visibility local to each field and connects hints or errors to the input. */
export function PasswordField({ label, name, login, invalid, markRequired, description }: {
  label: string;
  name: string;
  login?: boolean;
  invalid?: boolean;
  markRequired?: boolean;
  description?: string;
}) {
  const [visible, setVisible] = useState(false);
  return <div className="auth-field">
    <label htmlFor={name}>{label}{markRequired && <span className="auth-required">*</span>}</label>
    <span className="password-field">
      <input id={name} name={name} type={visible ? "text" : "password"} autoComplete={login ? "current-password" : "new-password"} placeholder="********"
        minLength={!login && name !== "confirmPassword" ? 8 : undefined} aria-invalid={invalid}
        aria-describedby={invalid ? "password-required" : description} required />
      <button type="button" className="password-toggle" aria-label={visible ? "Hide " + label.toLowerCase() : "Show " + label.toLowerCase()}
        aria-pressed={visible} onClick={() => setVisible((current) => !current)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M2 12s3.7-6 10-6 10 6 10 6-3.7 6-10 6S2 12 2 12Z" />
          <circle cx="12" cy="12" r="2.5" />
          {!visible && <path d="m3 3 18 18" />}
        </svg>
      </button>
    </span>
    {invalid && <span id="password-required" className="auth-required">Your password is required</span>}
  </div>;
}

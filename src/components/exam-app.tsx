"use client";

import { useEffect, useState } from "react";
import { ApiError, getProfile, post, request, type Diploma, type Exam, type Question, type Result, type User } from "@/lib/api";
import { readDraft, saveDraft, type ExamDraft } from "@/lib/exam-draft";
import { Account } from "./account";
import { Admin } from "./admin";
import { AuthForm } from "./auth-form";
import { InterfaceIcon } from "./interface-icon";
import { DashboardLayout, type DashboardSection } from "./dashboard-layout";
import { Attempt, Catalog, History, Results } from "./student-screens";

type Screen =
  | { name: "login" | "diplomas" | "history" | "account" | "audit" }
  | { name: "admin-exams"; diplomaId?: string }
  | { name: "exams"; diploma: Diploma }
  | { name: "attempt"; draft: ExamDraft; questions: Question[] }
  | { name: "result"; result: Result; retry?: { exam: Exam; diploma: Diploma; questions: Question[] } };

async function initialScreen(profile: User, signal?: AbortSignal): Promise<Screen> {
  const draft = profile.role === "USER" ? readDraft(profile.id) : undefined;
  if (draft) {
    try {
      const { questions } = await request<{ questions: Question[] }>("/questions/exam/" + draft.exam.id, { signal });
      if (questions.length) return { name: "attempt", draft, questions };
      saveDraft(profile.id);
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 404) saveDraft(profile.id);
    }
  }
  return { name: "diplomas" };
}

function leaveAttempt(userId: string) {
  if (!window.confirm("Leave this exam? Your current answers will be lost.")) return false;
  saveDraft(userId);
  return true;
}

/** Restores the session and routes users to the screens available to their account role. */
export default function ExamApp() {
  const [screen, setScreen] = useState<Screen>({ name: "login" });
  const [user, setUser] = useState<User>();
  const [initializing, setInitializing] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    if (window.location.pathname === "/reset-password" || new URLSearchParams(window.location.search).has("token")) {
      queueMicrotask(() => { if (!controller.signal.aborted) setInitializing(false); });
      return () => controller.abort();
    }
    getProfile(controller.signal).then(async (profile) => {
      const next = await initialScreen(profile, controller.signal);
      if (!controller.signal.aborted) {
        setUser(profile);
        setScreen(next);
      }
    }).catch((reason: Error) => {
      if (!controller.signal.aborted && !(reason instanceof ApiError && reason.status === 401)) setError(reason.message);
    }).finally(() => { if (!controller.signal.aborted) setInitializing(false); });
    return () => controller.abort();
  }, []);

  function navigate(next: Screen) {
    setError("");
    setScreen(next);
    window.scrollTo(0, 0);
  }

  function signedOut() {
    setUser(undefined);
    navigate({ name: "login" });
  }

  function showError(reason: unknown) {
    if (reason instanceof ApiError && reason.status === 401 && screen.name !== "login") signedOut();
    setError(reason instanceof Error ? reason.message : "Something went wrong.");
  }

  async function signOut() {
    try {
      await post("/auth/logout", {});
      signedOut();
    } catch (reason) {
      showError(reason);
    }
  }

  if (initializing) return <main className="shell" role="status">Loading Exam App…</main>;
  if (screen.name === "login" || !user) return <main className="auth-layout">
    <aside className="auth-sidebar">
      <div className="auth-content">
        <p className="auth-brand product-name"><InterfaceIcon name="brand" size={30} />Exam App</p>
        <h1>Empower your learning journey with our smart exam platform.</h1>
        <ul className="stack">
          <li><span><InterfaceIcon name="brain" /></span><div><strong>Tailored Diplomas</strong><p>Choose from specialized tracks like Frontend, Backend, and Mobile Development.</p></div></li>
          <li><span><InterfaceIcon name="exams" /></span><div><strong>Focused Exams</strong><p>Access topic-specific tests including HTML, CSS, JavaScript, and more.</p></div></li>
          <li><span><InterfaceIcon name="steps" /></span><div><strong>Smart Multi-Step Forms</strong><p>Choose from specialized tracks like Frontend, Backend, and Mobile Development.</p></div></li>
        </ul>
      </div>
    </aside>
    <div className="auth-form-region">
      <AuthForm error={error} onSuccess={async () => {
        const profile = await getProfile();
        const next = await initialScreen(profile);
        setUser(profile);
        navigate(next);
      }} onError={showError} onClearError={() => setError("")} />
    </div>
  </main>;

  const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";
  const selected: DashboardSection = screen.name === "admin-exams" ? "exams"
    : screen.name === "exams" || screen.name === "attempt" ? "diplomas"
    : screen.name === "result" ? "history" : screen.name;

  return <DashboardLayout user={user} selected={selected} onLogout={() => void signOut()} onSelect={(section) => {
    if (screen.name === "attempt" && !leaveAttempt(user.id)) return;
    navigate({ name: section === "exams" ? "admin-exams" : section });
  }}>
    {error && <p className="error mb-4" role="alert">{error}</p>}
    {screen.name === "account" && <Account key={user.id} user={user} onUpdate={setUser} onLogout={() => void signOut()} onDeleted={signedOut} onBack={() => navigate({ name: "diplomas" })} />}
    {isAdmin && (screen.name === "diplomas" || screen.name === "admin-exams" || screen.name === "audit") && <Admin
      key={screen.name + (screen.name === "admin-exams" ? screen.diplomaId ?? "" : "")}
      resource={screen.name === "admin-exams" ? "exams" : screen.name}
      diplomaId={screen.name === "admin-exams" ? screen.diplomaId : undefined}
      user={user} onOpenExams={(diplomaId) => navigate({ name: "admin-exams", diplomaId })} />}
    {!isAdmin && screen.name === "diplomas" && (
      <Catalog key="diplomas" title="Diplomas" endpoint="/diplomas" action="View exams" variant="diplomas"
        onSelect={(diploma) => navigate({ name: "exams", diploma })} onError={showError} />
    )}
    {screen.name === "exams" && (
      <Catalog<Exam> key={screen.diploma.id} title={screen.diploma.title + " Exams"} diplomaTitle={screen.diploma.title}
        endpoint={"/exams?diplomaId=" + encodeURIComponent(screen.diploma.id)} action="Start"
        onBack={() => navigate({ name: "diplomas" })}
        onSelect={async (exam) => {
          const { questions } = await request<{ questions: Question[] }>("/questions/exam/" + exam.id);
          if (!questions.length) throw new Error("This exam has no questions yet.");
          const saved = readDraft(user.id);
          const draft = saved?.exam.id === exam.id ? { ...saved, exam, diploma: screen.diploma }
            : { exam, diploma: screen.diploma, startedAt: Date.now(), answers: {} };
          saveDraft(user.id, draft);
          navigate({ name: "attempt", draft, questions });
        }} onError={showError} />
    )}
    {screen.name === "attempt" && (
      <Attempt draft={screen.draft} questions={screen.questions}
        onDiplomas={() => {
          if (leaveAttempt(user.id)) navigate({ name: "diplomas" });
        }}
        onBack={() => {
          if (leaveAttempt(user.id)) navigate({ name: "exams", diploma: screen.draft.diploma });
        }}
        onDraftChange={(draft) => {
          saveDraft(user.id, draft);
          setScreen({ ...screen, draft });
        }}
        onResult={(result) => {
          saveDraft(user.id);
          navigate({ name: "result", result, retry: { exam: screen.draft.exam, diploma: screen.draft.diploma, questions: screen.questions } });
        }} onError={showError} />
    )}
    {screen.name === "history" && <History onResult={(result) => navigate({ name: "result", result })} onError={showError} />}
    {screen.name === "result" && <Results result={screen.result} diplomaTitle={screen.retry?.diploma.title}
      onDiplomas={() => navigate({ name: "diplomas" })}
      onBack={() => navigate(screen.retry ? { name: "exams", diploma: screen.retry.diploma } : { name: "history" })}
      onRetry={screen.retry ? () => {
        if (!screen.retry) return;
        const { exam, diploma, questions } = screen.retry;
        const draft = { exam, diploma, startedAt: Date.now(), answers: {} };
        saveDraft(user.id, draft);
        navigate({ name: "attempt", draft, questions });
      } : undefined} />}
  </DashboardLayout>;
}

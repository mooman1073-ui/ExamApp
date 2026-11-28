"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { post, request, type Diploma, type Page, type Question, type Result, type Submission } from "@/lib/api";
import { DiplomaImage } from "@/components/diploma-image";
import type { ExamDraft } from "@/lib/exam-draft";

/** Selects the decorative header icon for the current student screen. */
function StudentHeadingIcon({ kind }: { kind: "diplomas" | "exams" | "questions" }) {
  return <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind === "diplomas" && <path d="M2 9l10-5 10 5-10 5-10-5Zm4 2v6c3 3 9 3 12 0v-6m4-2v7" />}
    {kind === "exams" && <path d="M12 20V7c-1-2-4-3-10-3v14c5 0 8 0 10 2Zm0-13c1-2 4-3 10-3v5m-1 6v3c-4 0-7 0-9 2m4-8 2 2 4-4" />}
    {kind === "questions" && <><circle cx="12" cy="12" r="11" /><path d="M9 8a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01" /></>}
  </svg>;
}

/** Displays the student screen title and an optional back action. */
function Heading({ title, onBack, kind }: { title: string; onBack?: () => void; kind?: "diplomas" | "exams" | "questions" }) {
  return <div className="toolbar student-heading">
    {onBack && <button type="button" className="secondary self-stretch" aria-label="Go back" onClick={onBack}>‹</button>}
    <h1 className="banner">{kind && <StudentHeadingIcon kind={kind} />}{title}</h1>
  </div>;
}

function usePage<T>(endpoint: string, page: number) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{ key: string; result?: Page<T>; error?: Error }>({ key: "" });
  const path = endpoint + (endpoint.includes("?") ? "&" : "?") + "page=" + page;
  const key = path + "#" + revision;

  useEffect(() => {
    const controller = new AbortController();
    request<Page<T>>(path, { signal: controller.signal })
      .then((result) => setState({ key, result }))
      .catch((error: Error) => {
        if (!controller.signal.aborted) setState({ key, error });
      });
    return () => controller.abort();
  }, [key, path]);

  return { ...(state.key === key ? state : { key }), retry: () => setRevision((value) => value + 1) };
}

/** Provides page navigation only when the API reports more than one page. */
function Pagination({ page, total, onChange }: { page: number; total: number; onChange: (page: number) => void }) {
  if (total < 2) return null;
  return <nav className="actions" aria-label="Pagination">
    <button className="secondary" disabled={page === 1} onClick={() => onChange(page - 1)}>Previous</button>
    <span>Page {page} of {total}</span>
    <button className="secondary" disabled={page >= total} onClick={() => onChange(page + 1)}>Next</button>
  </nav>;
}

/** Provides navigation to available parent screens in the student flow. */
function StudentBreadcrumbs({ current, diplomaTitle, onDiplomas, onDiploma }: {
  current: string;
  diplomaTitle?: string;
  onDiplomas?: () => void;
  onDiploma?: () => void;
}) {
  return <nav className="breadcrumbs student-breadcrumbs" aria-label="Breadcrumb">
    <ol>
      {onDiplomas && <li><button type="button" onClick={onDiplomas}>Diplomas</button></li>}
      {diplomaTitle && <li>{onDiploma
        ? <button type="button" onClick={onDiploma}>{diplomaTitle}</button>
        : <span>{diplomaTitle}</span>}
      </li>}
      <li><span aria-current="page">{current}</span></li>
    </ol>
  </nav>;
}

/** Shows diploma tiles or exam cards and delegates the selected item to the app shell. */
export function Catalog<T extends Diploma>({ title, endpoint, action, onSelect, onBack, onError, diplomaTitle, variant = "exams" }: {
  title: string;
  endpoint: string;
  action: string;
  variant?: "diplomas" | "exams";
  diplomaTitle?: string;
  onSelect: (item: T) => void | Promise<void>;
  onBack?: () => void;
  onError: (reason: unknown) => void;
}) {
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const { result, error, retry } = usePage<T>(endpoint, page);

  async function select(item: T) {
    setPending(item.id);
    try {
      await onSelect(item);
    } catch (reason) {
      onError(reason);
    } finally {
      setPending(null);
    }
  }

  return <>
    <StudentBreadcrumbs current={diplomaTitle ? "Exams" : "Diplomas"} diplomaTitle={diplomaTitle} onDiplomas={diplomaTitle ? onBack : undefined} />
    <Heading title={title} onBack={onBack} kind={variant} />
    <section className={variant === "diplomas" ? "diploma-grid" : "panel stack exam-list"} aria-label={title}>
      {!result && !error && <p role="status">Loading…</p>}
      {error && <CatalogError message={error.message} onRetry={retry} />}
      {result?.data.length === 0 && <p className="catalog-status">{diplomaTitle ? "No exams available for this diploma yet." : "No diplomas available yet."}</p>}
      {result?.data.map((item) => variant === "diplomas" ? (
        <button className="diploma-tile" key={item.id} aria-label={item.title + " — View exams"} disabled={pending !== null} onClick={() => select(item)}>
          <DiplomaImage title={item.title} image={item.image} className="diploma-image" />
          <div className="diploma-copy"><strong>{item.title}</strong>{item.description && <p>{item.description}</p>}</div>
        </button>
      ) : (
        <article className="card" key={item.id}>
          <div className="tile">
            <ExamImage item={item} />
          </div>
          <div>
            <div className="card-heading">
              <h2 className="card-title">{item.title}</h2>
              {"questionsCount" in item && "duration" in item && (
                <span className="exam-meta detail"><span><span aria-hidden="true">ⓘ</span> {String(item.questionsCount)} {Number(item.questionsCount) === 1 ? "Question" : "Questions"}</span><span><span aria-hidden="true">◷</span> {String(item.duration)} {Number(item.duration) === 1 ? "minute" : "minutes"}</span></span>
              )}
            </div>
            {item.description && <p className={"detail description" + (expanded === item.id ? "" : " exam-description")}>{item.description}</p>}
            <div className="actions">
              {item.description && item.description.length > 180 && <button className="text-link" type="button" aria-expanded={expanded === item.id}
                onClick={() => setExpanded(expanded === item.id ? null : item.id)}>{expanded === item.id ? "See Less" : "See More"}</button>}
              <button className="primary" disabled={pending !== null} onClick={() => select(item)}>
                {pending === item.id ? "Loading…" : action + " →"}
              </button>
            </div>
          </div>
        </article>
      ))}
      {variant === "exams" && !!result?.data.length && page === result.metadata.totalPages && <p className="student-list-footer">End of list</p>}
    </section>
    {result && <div className="student-list-footer"><Pagination page={page} total={result.metadata.totalPages} onChange={setPage} /></div>}
  </>;
}

/** Gives catalog users a retry action when a request fails. */
function CatalogError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="catalog-status stack"><p role="alert" className="error">{message}</p><button className="secondary justify-self-start" type="button" onClick={onRetry}>Try again</button></div>;
}

const examArtwork: Readonly<Record<string, string>> = {
  "html exam": "html",
  "css exam": "css",
  "css fundamentals": "css",
  "javascript exam": "javascript",
  "react exam": "react",
  "angular exam": "angular",
  "vue exam": "vue",
};

/** Shows the API image, or the matching Figma tile when an exam has no uploaded image. */
function ExamImage({ item }: { item: Diploma }) {
  const title = item.title.trim().toLowerCase();
  const artwork = !item.image && Object.hasOwn(examArtwork, title) ? examArtwork[title] : undefined;
  if (artwork) {
    // The exported image includes the tile background and border.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={"/design/exams/" + artwork + ".png"} className="exam-artwork" alt="" />;
  }
  if (!item.image) return <span aria-hidden="true">{item.title.slice(0, 2).toUpperCase()}</span>;
  // The API returns the image URL for each resource.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={item.image} alt="" />;
}

/** Keeps answers across question navigation, tracks remaining time, and sends the final submission. */
export function Attempt({ draft, questions, onBack, onDiplomas, onDraftChange, onResult, onError }: {
  draft: ExamDraft;
  questions: Question[];
  onBack: () => void;
  onDiplomas: () => void;
  onDraftChange: (draft: ExamDraft) => void;
  onResult: (result: Result) => void;
  onError: (reason: unknown) => void;
}) {
  const { exam, diploma, startedAt, answers } = draft;
  const index = Math.max(0, questions.findIndex((question) => question.id === draft.questionId));
  const [now, setNow] = useState(() => Date.now());
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const question = questions[index];
  const remaining = Math.max(0, Math.ceil((startedAt + exam.duration * 60000 - now) / 1000));
  const timerShare = exam.duration > 0 ? Math.min(100, remaining / (exam.duration * 60) * 100) : 0;

  function moveQuestion(next: number) {
    onDraftChange({ ...draft, questionId: questions[next].id });
  }

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  async function submit() {
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    try {
      onResult(await post<Result>("/submissions", {
        examId: exam.id,
        startedAt: new Date(startedAt).toISOString(),
        answers: questions.flatMap(({ id, answers: options }) =>
          options.some((option) => option.id === answers[id]) ? [{ questionId: id, answerId: answers[id] }] : [],
        ),
      }));
    } catch (reason) {
      onError(reason);
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return <>
    <StudentBreadcrumbs current={exam.title} diplomaTitle={diploma.title} onDiplomas={onDiplomas} onDiploma={onBack} />
    <Heading title={exam.title + " Questions"} onBack={onBack} kind="questions" />
    <section className="panel stack attempt-panel">
      <div className="card-heading detail">
        <div className="grow">
          <div className="card-heading"><span>{diploma.title} - {exam.title.replace(/ Exam$/, "")} Quiz</span><span>Question {index + 1} of {questions.length}</span></div>
          <progress className="progress-meter" aria-label="Question progress" value={index + 1} max={questions.length} />
        </div>
        <span className="timer-ring" role="timer" style={{ "--time-left": timerShare + "%" } as CSSProperties}><span>{String(Math.floor(remaining / 60)).padStart(2, "0")}:{String(remaining % 60).padStart(2, "0")}</span></span>
      </div>
      {remaining === 0 && <p role="status">Time is up. Submit your saved answers.</p>}
      <fieldset className="stack" disabled={pending || remaining === 0}>
        <legend className="card-title mb-4">{question.text}</legend>
        {question.answers.map((answer) => (
          <label className="answer" key={answer.id}>
            <input type="radio" name={question.id} checked={answers[question.id] === answer.id}
              onChange={() => {
                if (Date.now() < startedAt + exam.duration * 60000) {
                  onDraftChange({ ...draft, answers: { ...answers, [question.id]: answer.id } });
                }
              }} />
            {answer.text}
          </label>
        ))}
      </fieldset>
      <div className="question-actions">
        <button className="neutral-button" disabled={index === 0 || pending} onClick={() => moveQuestion(index - 1)}>‹ Previous</button>
        {index < questions.length - 1 && remaining > 0
          ? <button className="primary" disabled={pending} onClick={() => moveQuestion(index + 1)}>Next ›</button>
          : <button className="primary" disabled={pending} onClick={submit}>{pending ? "Submitting…" : "Submit Exam"}</button>}
      </div>
    </section>
  </>;
}

/** Loads saved submissions and opens the answer details for a selected attempt. */
export function History({ onResult, onError }: { onResult: (result: Result) => void; onError: (reason: unknown) => void }) {
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState(false);
  const { result, error, retry } = usePage<Submission>("/submissions", page);

  async function open(id: string) {
    setPending(true);
    try {
      onResult(await request<Result>("/submissions/" + id));
    } catch (reason) {
      onError(reason);
    } finally {
      setPending(false);
    }
  }

  return <>
    <Heading title="Results" />
    <section className="panel stack">
      {!result && !error && <p role="status">Loading results…</p>}
      {error && <CatalogError message={error.message} onRetry={retry} />}
      {result?.data.length === 0 && <p>No submitted exams yet.</p>}
      {result?.data.map((submission) => <div className="card-heading" key={submission.id}>
        <span>{submission.exam?.title ?? submission.examTitle ?? "Exam"} · {submission.correctAnswers}/{submission.totalQuestions}</span>
        <button className="secondary" disabled={pending} onClick={() => open(submission.id)}>View answers</button>
      </div>)}
      {result && <Pagination page={page} total={result.metadata.totalPages} onChange={setPage} />}
    </section>
  </>;
}

/** Displays the submitted score and compares selected answers with the correct answers. */
export function Results({ result, diplomaTitle, onBack, onDiplomas, onRetry }: { result: Result; diplomaTitle?: string; onBack: () => void; onDiplomas: () => void; onRetry?: () => void }) {
  const { submission, analytics } = result;
  const share = submission.totalQuestions ? 100 * submission.correctAnswers / submission.totalQuestions : 0;
  const wrong = Math.max(0, submission.totalQuestions - submission.correctAnswers);
  const title = submission.examTitle ?? submission.exam?.title ?? "Exam";
  return <>
    <StudentBreadcrumbs current={title} diplomaTitle={diplomaTitle} onDiplomas={onDiplomas} onDiploma={diplomaTitle ? onBack : undefined} />
    <Heading title={title + " Questions"} onBack={onBack} kind="questions" />
    <section className="panel stack answers-panel">
      <div><p className="card-heading detail"><span>{title.replace(/ Exam$/, "")} Quiz</span><span>Question {submission.totalQuestions} of {submission.totalQuestions}</span></p>
        <progress className="progress-meter" aria-label="Exam complete" value={1} max={1} />
      </div>
      <h2 className="card-title">Results:</h2>
      <div className="result-layout">
        <div className="result-summary">
          <div className="result-chart" style={{ "--correct-share": share + "%" } as CSSProperties}><span><span className="sr-only">{Math.round(share)}% correct</span></span></div>
          <div className="result-legend"><p><span className="result-swatch correct-swatch" aria-hidden="true" />Correct: {submission.correctAnswers}</p>
            <p><span className="result-swatch incorrect-swatch" aria-hidden="true" />Incorrect: {wrong}</p></div>
        </div>
        <div className="stack result-answers">{analytics.map((answer) => (
          <article className="stack" key={answer.questionId}>
            <h3 className="card-title">{answer.questionText}</h3>
            {answer.selectedAnswer?.text && <p className={"result-answer selected-result" + (answer.isCorrect ? " correct-result" : "")}>{answer.selectedAnswer.text}</p>}
            {!answer.isCorrect && answer.correctAnswer?.text && <p className="result-answer correct-result">{answer.correctAnswer.text}</p>}
          </article>
        ))}</div>
      </div>
      <div className="question-actions">
        {onRetry && <button className="neutral-button" onClick={onRetry}>Restart</button>}
        <button className="primary" onClick={onBack}>Explore</button>
      </div>
    </section>
  </>;
}

import { useState, type FormEvent } from "react";
import { mutate, type Question } from "@/lib/api";

type Draft = { text: string; answers: { text: string; isCorrect: boolean }[] };

function emptyQuestion(): Draft {
  return { text: "", answers: [{ text: "", isCorrect: true }, { text: "", isCorrect: false }] };
}

/** Edits one question or a batch of drafts and checks that each question has exactly one correct answer before saving. */
export function QuestionEditor({ examId, question, bulk, onCancel, onSave }: {
  examId: string;
  question?: Question;
  bulk: boolean;
  onCancel: () => void;
  onSave: () => void;
}) {
  const [drafts, setDrafts] = useState<Draft[]>(() => [question
    ? { text: question.text, answers: question.answers.map((answer) => ({ text: answer.text, isCorrect: !!answer.isCorrect })) }
    : emptyQuestion()]);
  const [active, setActive] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const draft = drafts[active];

  function update(next: Draft) {
    setDrafts((previous) => previous.map((item, index) => index === active ? next : item));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = drafts.findIndex(({ text, answers }) => !text.trim()
      || answers.some((answer) => !answer.text.trim())
      || answers.filter((answer) => answer.isCorrect).length !== 1);
    if (invalid >= 0) {
      setActive(invalid);
      setError("Enter a question, at least two answers, and select exactly one correct answer.");
      return;
    }

    setError("");
    setPending(true);
    try {
      if (question) await mutate("/questions/" + question.id, "PUT", draft);
      else if (bulk) await mutate("/questions/exam/" + examId + "/bulk", "POST", { questions: drafts });
      else await mutate("/questions/exam/" + examId, "POST", draft);
      onSave();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The question could not be saved.");
    } finally {
      setPending(false);
    }
  }

  return <form className="stack" onSubmit={save}>
    <div className="admin-heading">
      <h1>{bulk ? "Add Bulk Questions" : question ? "Edit Question" : "Add Question"}</h1>
      <div className="actions">
        <button type="button" className="neutral-button" onClick={onCancel}>Cancel</button>
        <button className="success-button" disabled={pending}>Save</button>
      </div>
    </div>
    {error && <p className="error" role="alert">{error}</p>}
    <section className="admin-panel">
      <h2 className="admin-bar">{bulk ? "Questions" : "Question Information"}</h2>
      {bulk && <div className="actions question-tabs" aria-label="Question drafts">
        {drafts.map((_, index) => <button type="button" className="secondary" key={index} aria-pressed={active === index}
          onClick={() => setActive(index)}>Q{index + 1}</button>)}
        <button type="button" className="secondary" onClick={() => {
          setDrafts((previous) => [...previous, emptyQuestion()]);
          setActive(drafts.length);
        }}>+ Add question</button>
        {drafts.length > 1 && <button type="button" className="neutral-button" onClick={() => {
          setDrafts((previous) => previous.filter((_, index) => index !== active));
          setActive(Math.max(0, active - 1));
        }}>Remove question</button>}
      </div>}
      <div className="admin-body"><label>Question<textarea value={draft.text}
        onChange={(event) => update({ ...draft, text: event.target.value })} rows={3} required /></label></div>
    </section>
    <section className="admin-panel">
      <h2 className="admin-bar">Question Answers</h2>
      <fieldset className="admin-body stack">
        <legend className="sr-only">Select the correct answer</legend>
        {draft.answers.map((answer, index) => <div className="answer-editor" key={index}>
          <label className="inline-check"><input type="radio" name="correct" checked={answer.isCorrect}
            onChange={() => update({ ...draft, answers: draft.answers.map((item, position) => ({ ...item, isCorrect: index === position })) })} /> Correct</label>
          <input aria-label={"Answer " + (index + 1)} value={answer.text} required
            onChange={(event) => update({ ...draft, answers: draft.answers.map((item, position) => position === index ? { ...item, text: event.target.value } : item) })} />
          <button className="danger-link" type="button" disabled={draft.answers.length <= 2} onClick={() => {
            const answers = draft.answers.filter((_, position) => position !== index);
            if (answer.isCorrect) answers[0] = { ...answers[0], isCorrect: true };
            update({ ...draft, answers });
          }}>Remove</button>
        </div>)}
        <button type="button" className="success-button justify-self-end" onClick={() => update({
          ...draft, answers: [...draft.answers, { text: "", isCorrect: false }],
        })}>+ Add Answer</button>
      </fieldset>
    </section>
  </form>;
}

import type { Diploma, Exam } from "@/lib/api";

export type ExamDraft = {
  exam: Exam;
  diploma: Diploma;
  startedAt: number;
  questionId?: string;
  answers: Record<string, string>;
};

function storageKey(userId: string) {
  return "exam-app:attempt:" + userId;
}

/** Reads the current tab's attempt for the signed-in student. */
export function readDraft(userId: string): ExamDraft | undefined {
  try {
    const saved = window.sessionStorage.getItem(storageKey(userId));
    if (!saved) return;
    const draft = JSON.parse(saved) as Partial<ExamDraft>;
    if (typeof draft.exam?.id !== "string" || typeof draft.diploma?.id !== "string" ||
        typeof draft.startedAt !== "number" || !Number.isFinite(draft.startedAt) ||
        !draft.answers || typeof draft.answers !== "object" || Array.isArray(draft.answers)) return;
    return draft as ExamDraft;
  } catch {
    return undefined;
  }
}

/** Stores timing and answers without saving exam questions or session credentials. */
export function saveDraft(userId: string, draft?: ExamDraft) {
  try {
    const key = storageKey(userId);
    if (draft) window.sessionStorage.setItem(key, JSON.stringify(draft));
    else window.sessionStorage.removeItem(key);
  } catch {
    // The exam remains usable when browser storage is disabled.
  }
}

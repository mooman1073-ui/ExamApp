type ValidationIssue = { path: string; message?: string; messages?: string[] };

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly issues: ValidationIssue[] = []) {
    const details = issues.flatMap((issue) => issue.messages ?? (issue.message ? [issue.message] : []));
    super(details.length ? details.join(" · ") : message);
    this.name = "ApiError";
  }
}

type Envelope<T> = { payload?: T; message?: string; status?: boolean; errors?: ValidationIssue[] };

export async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const headers = new Headers(options?.headers);
  if (typeof options?.body === "string") headers.set("Content-Type", "application/json");

  const response = await fetch("/api/backend" + path, { ...options, headers });
  const data: Envelope<T> | null = await response.json().catch(() => null);

  if (!response.ok || !data || data.status === false) {
    throw new ApiError(data?.message ?? "The request could not be completed.", response.status, Array.isArray(data?.errors) ? data.errors : []);
  }

  return (data.payload ?? data) as T;
}

export function post<T>(path: string, body: unknown) {
  return request<T>(path, { method: "POST", body: JSON.stringify(body) });
}

export type Page<T> = { data: T[]; metadata: { page: number; totalPages: number; limit?: number; total?: number } };
export type Diploma = { id: string; title: string; description?: string; image?: string };
export type Exam = Diploma & { duration: number; questionsCount: number; diplomaId: string; diploma?: Pick<Diploma, "id" | "title"> };
export type Question = { id: string; text: string; answers: { id: string; text: string; isCorrect?: boolean }[] };
export type Submission = {
  id: string;
  examTitle?: string;
  exam?: { title: string };
  score?: number;
  correctAnswers: number;
  totalQuestions: number;
};

export type Result = {
  submission: Submission;
  analytics: { questionId: string; questionText: string; isCorrect: boolean; selectedAnswer?: { text?: string }; correctAnswer?: { text?: string } }[];
};

export type User = {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  phone?: string | null;
  profilePhoto?: string | null;
  role: "USER" | "ADMIN" | "SUPER_ADMIN";
};

export function mutate<T>(path: string, method: "POST" | "PUT" | "PATCH" | "DELETE", data?: unknown) {
  const body = data instanceof FormData || data === undefined ? data : JSON.stringify(data);
  return request<T>(path, { method, body });
}

export async function getProfile(signal?: AbortSignal) {
  const profile = await request<User | { user: User }>("/users/profile", { signal });
  return "user" in profile ? profile.user : profile;
}

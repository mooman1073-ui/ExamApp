"use client";

import { DiplomaImage } from "@/components/diploma-image";

import { useEffect, useState, type FormEvent } from "react";
import { mutate, request, type Diploma, type Exam, type Page, type Question, type User } from "@/lib/api";
import { QuestionEditor } from "./question-editor";
import { AppDialog } from "./app-dialog";

type Resource = "diplomas" | "exams" | "audit";
type ResourceItem = Diploma & Partial<Exam> & { immutable?: boolean };
type AuditLog = { id: string; action: string; category: string; actorUsername?: string; actorEmail?: string; entityType?: string; createdAt: string; path?: string; metadata?: unknown };
type View =
  | { kind: "list" }
  | { kind: "detail"; id: string }
  | { kind: "edit"; item?: ResourceItem }
  | { kind: "question"; exam: ResourceItem; question?: Question; bulk: boolean }
  | { kind: "question-detail"; exam: ResourceItem; question: Question };

type Confirmation = { title: string; path: string; next: View };

const headings = { diplomas: "Diplomas", exams: "Exams", audit: "Audit Log" };
const singular = { diplomas: "Diploma", exams: "Exam", audit: "Audit Entry" };
const emptyPage: Page<ResourceItem | AuditLog> = { data: [], metadata: { page: 1, totalPages: 1 } };

/** Coordinates admin resource navigation, list filters, and confirmation before deleting records. */
export function Admin({ resource, diplomaId, user, onOpenExams }: { resource: Resource; diplomaId?: string; user: User; onOpenExams: (diplomaId: string) => void }) {
  const [view, setView] = useState<View>({ kind: "list" });
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [sorting, setSorting] = useState("");
  const [immutable, setImmutable] = useState("");
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<Confirmation>();
  const [record, setRecord] = useState<{ key: string; data: unknown; error?: string }>();
  const base = resource === "audit" ? "/admin/audit-logs" : "/" + resource;
  const filters = new URLSearchParams({ page: String(page), limit: "20" });
  if (resource !== "audit" && diplomaId) filters.set("diplomaId", diplomaId);
  if (query) filters.set("search", query);
  if (category) filters.set("category", category);
  if (immutable) filters.set("immutable", immutable);
  const [sortBy, sortOrder] = sorting.split(":");
  if (sortBy && sortOrder) {
    filters.set("sortBy", sortBy);
    filters.set("sortOrder", sortOrder);
  }
  const requestPath = view.kind === "list" ? base + "?" + filters.toString() : view.kind === "detail" ? base + "/" + view.id : "";
  const requestKey = requestPath + "#" + revision;

  useEffect(() => {
    if (!requestPath) return;
    const controller = new AbortController();
    request(requestPath, { signal: controller.signal }).then((data) => setRecord({ key: requestKey, data }))
      .catch((reason: Error) => {
        if (!controller.signal.aborted) setRecord({ key: requestKey, data: null, error: reason.message });
      });
    return () => controller.abort();
  }, [requestKey, requestPath]);

  const data = record?.key === requestKey ? record.data : null;
  const loading = !!requestPath && record?.key !== requestKey;
  const loadError = record?.key === requestKey ? record.error : undefined;

  function show(next: View) {
    setError("");
    setView(next);
  }

  function refresh(next: View) {
    show(next);
    setRevision((value) => value + 1);
  }

  async function update(action: () => Promise<unknown>, next: View) {
    setBusy(true);
    setError("");
    try {
      await action();
      setConfirm(undefined);
      refresh(next);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The request failed.");
    } finally {
      setBusy(false);
    }
  }

  function remove(name: string, path: string, next: View = { kind: "list" }) {
    setConfirm({ title: name, path, next });
  }

  const back = () => show({ kind: "list" });
  const list = view.kind === "list" && data != null ? data as Page<ResourceItem | AuditLog> : emptyPage;
  const rangeStart = list.data.length ? (list.metadata.page - 1) * (list.metadata.limit ?? 20) + 1 : 0;
  const rangeEnd = rangeStart ? rangeStart + list.data.length - 1 : 0;
  const recordTitle = view.kind === "detail" && data != null && resource !== "audit"
    ? unpack<ResourceItem>(data, resource === "diplomas" ? "diploma" : "exam").title : undefined;

  return <div className={"stack admin-screen admin-screen-" + resource}>
    <p className="breadcrumbs admin-breadcrumbs">{view.kind === "list" ? headings[resource] : <>
      <button type="button" onClick={back}>{headings[resource]}</button> / <span>{recordTitle || (view.kind === "edit" ? "Add / Edit" : "Details")}</span>
    </>}</p>
    {loadError && <div className="admin-body stack"><p className="error" role="alert">{loadError}</p><button className="neutral-button justify-self-start" onClick={() => refresh(view)}>Try again</button></div>}
    {error && !confirm && <p className="error" role="alert">{error}</p>}
    {loading && <p role="status">Loading…</p>}

    {view.kind === "list" && <>
      <div className="admin-heading admin-list-toolbar">
        <h1 className="sr-only">{headings[resource]}</h1>
        <div className="admin-pagination actions" aria-label="Pagination">
          <span>{rangeStart} - {rangeEnd} of {list.metadata.total ?? list.data.length}</span>
          <div className="admin-page-count">
          <button className="neutral-button" aria-label="Previous page" disabled={list.metadata.page === 1} onClick={() => setPage(list.metadata.page - 1)}>‹</button>
          <span>Page {list.metadata.page} of {list.metadata.totalPages}</span>
          <button className="neutral-button" aria-label="Next page" disabled={list.metadata.page >= list.metadata.totalPages} onClick={() => setPage(list.metadata.page + 1)}>›</button>
          </div>
        </div>
        {resource === "audit"
          ? <button className="danger-button" onClick={() => remove("Clear all audit logs?", base)}>Clear All Logs</button>
          : <button className="success-button" onClick={() => show({ kind: "edit" })}>+ Add New {singular[resource]}</button>}
      </div>
      <details className="admin-panel admin-filters" open>
        <summary className="admin-bar"><span>☷ Search &amp; Filters</span><span className="filter-visibility" aria-hidden="true" /></summary>
        <form className="admin-body stack" onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          setPage(1);
          setQuery(String(fields.get("search") ?? "").trim());
          setCategory(String(fields.get("category") ?? ""));
          setImmutable(String(fields.get("immutable") ?? ""));
        }} onReset={(event) => {
          event.preventDefault();
          event.currentTarget.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select").forEach((field) => { field.value = ""; });
          setPage(1); setQuery(""); setCategory(""); setImmutable("");
        }}>
          <label><span className="sr-only">Search</span><input type="search" name="search" defaultValue={query} placeholder={resource === "audit" ? "Search audit log" : "Search by title"} maxLength={200} /></label>
          <div className="field-row">
            {resource === "audit" && <label>Category<select name="category" defaultValue={category}>
              <option value="">All categories</option>
              {["DIPLOMA", "EXAM", "QUESTION", "USER", "SYSTEM"].map((text) => <option key={text}>{text}</option>)}
            </select></label>}
            {resource !== "audit" && <label><span className="sr-only">Immutability</span><select name="immutable" defaultValue={immutable}>
              <option value="">Immutability</option><option value="true">Immutable</option><option value="false">Mutable</option>
            </select></label>}
          </div>
          <div className="actions justify-end">
            <button type="reset" className="neutral-button">Clear</button>
            <button className="neutral-button">Apply</button>
          </div>
        </form>
      </details>
      {data != null && <AdminTable resource={resource} result={list} sorting={sorting} onSort={(value) => { setSorting(value); setPage(1); }}
        onOpen={(id) => show({ kind: "detail", id })}
        onEdit={(item) => show({ kind: "edit", item })} onDelete={(id) => remove("Delete this " + singular[resource].toLowerCase() + "?", base + "/" + id)} />}
    </>}

    {view.kind === "detail" && data != null && (resource === "audit"
      ? <AuditDetail entry={unpack<AuditLog>(data, "log", "auditLog")} onBack={back}
        onDelete={() => remove("Delete this audit entry?", base + "/" + view.id)} />
      : (() => {
        const item = unpack<ResourceItem>(data, resource === "diplomas" ? "diploma" : "exam");
        return <ResourceDetail item={item} resource={resource} onBack={back} onEdit={() => show({ kind: "edit", item })}
          onDelete={() => remove("Delete this " + singular[resource].toLowerCase() + "?", base + "/" + view.id)}
          onOpenExams={() => onOpenExams(item.id)}
          onQuestion={(question, bulk = false) => show({ kind: "question", exam: item, question, bulk })}
          onQuestionDetail={(question) => show({ kind: "question-detail", exam: item, question })}
          onQuestionDelete={(id) => remove("Delete this question?", "/questions/" + id, view)}
          canChangeImmutable={user.role === "SUPER_ADMIN"}
          onChangeImmutable={() => void update(() => mutate("/admin" + base + "/" + item.id + "/immutable", "PATCH", { immutable: !item.immutable }), view)} />;
      })())}

    {view.kind === "edit" && resource !== "audit" && <ResourceEditor resource={resource} item={view.item} pending={busy} onCancel={() => {
      show(view.item ? { kind: "detail", id: view.item.id } : { kind: "list" });
    }} onSave={(fields, image) => update(async () => {
      if (image) {
        const upload = new FormData();
        upload.set("image", image);
        const uploaded = await mutate<{ url?: string; imageUrl?: string }>("/upload", "POST", upload);
        const imageUrl = uploaded.url ?? uploaded.imageUrl;
        if (!imageUrl) throw new Error("The service did not return an image URL.");
        fields.image = imageUrl;
      }
      await mutate(base + (view.item ? "/" + view.item.id : ""), view.item ? "PUT" : "POST", fields);
    }, view.item ? { kind: "detail", id: view.item.id } : { kind: "list" })} />}

    {view.kind === "question" && <QuestionEditor examId={view.exam.id} question={view.question} bulk={view.bulk}
      onCancel={() => show({ kind: "detail", id: view.exam.id })} onSave={() => refresh({ kind: "detail", id: view.exam.id })} />}
    {view.kind === "question-detail" && <QuestionDetail existing={view.question} onBack={() => show({ kind: "detail", id: view.exam.id })}
      onEdit={(question) => show({ kind: "question", exam: view.exam, question, bulk: false })}
      onDelete={() => remove("Delete this question?", "/questions/" + view.question.id, { kind: "detail", id: view.exam.id })} />}

    {confirm && <AppDialog className="panel stack admin-confirm" titleId="confirm-delete-title" busy={busy}
      onDismiss={() => { setConfirm(undefined); setError(""); }}>
        <h2 id="confirm-delete-title" className="error font-bold">{confirm.title}</h2>
        <p>This action cannot be undone.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="field-row">
          <button className="neutral-button" disabled={busy} onClick={() => { setConfirm(undefined); setError(""); }}>Cancel</button>
          <button className="danger-button" disabled={busy} onClick={() => void update(() => mutate(confirm.path, "DELETE"), confirm.next)}>Confirm</button>
        </div>
    </AppDialog>}
  </div>;
}

function unpack<T>(data: unknown, ...keys: string[]) {
  const record = data as Record<string, unknown>;
  for (const key of keys) {
    if (record[key]) return record[key] as T;
  }
  return data as T;
}

/** Displays the columns and row actions appropriate to the selected admin resource. */
function AdminTable({ resource, result, sorting, onSort, onOpen, onEdit, onDelete }: {
  resource: Resource;
  result: Page<ResourceItem | AuditLog>;
  sorting: string;
  onSort: (value: string) => void;
  onOpen: (id: string) => void;
  onEdit: (item: ResourceItem) => void;
  onDelete: (id: string) => void;
}) {
  return <section className="admin-panel">
    <div className="table-scroll" tabIndex={0} role="region" aria-label={headings[resource] + " table"}><table className="admin-table">
      <thead><tr>
        {resource === "audit" ? <><th>Action</th><th>User</th><th>Category</th><th>Created</th></> : <>
          <th>Image</th><th>Title</th><th>{resource === "exams" ? "Diploma" : "Description"}</th>
          {resource === "exams" && <th>Questions</th>}
        </>}
        <th scope="col" className="admin-actions-column">
          <details className="row-actions sort-menu">
            <summary aria-label="Sort rows">Sort ⇵</summary>
            <div>
              {(resource === "audit"
                ? [["createdAt:desc", "Newest (descending)"], ["createdAt:asc", "Newest (ascending)"]]
                : [["title:desc", "Title (descending)"], ["title:asc", "Title (ascending)"], ["createdAt:desc", "Newest (descending)"], ["createdAt:asc", "Newest (ascending)"]]
              ).map(([value, label]) => <button key={value} type="button" aria-pressed={sorting === value} onClick={(event) => {
                onSort(value);
                if (event.currentTarget.closest("details")) event.currentTarget.closest("details")!.open = false;
              }}>{label}</button>)}
            </div>
          </details>
        </th>
      </tr></thead>
      <tbody>{result.data.map((item) => <tr key={item.id}>
        {"action" in item ? <><td>{item.action}</td><td>{item.actorUsername ?? "—"}</td><td>{item.category}</td><td>{date(item.createdAt)}</td></> : <>
          <td>{resource === "diplomas" ? <DiplomaImage title={item.title} image={item.image} className="admin-resource-image" /> : item.image && <ResourceImage url={item.image} title={item.title} />}</td><td>{item.title}</td>
          <td>{resource === "exams" ? item.diploma?.title ?? "—" : <p className="admin-row-description">{item.description}</p>}</td>
          {resource === "exams" && <td>{item.questionsCount}</td>}
        </>}
        <td><details className="row-actions">
          <summary aria-label="Row actions">⋯</summary>
          <div>
            <button onClick={() => onOpen(item.id)}>View</button>
            {"title" in item && <button onClick={() => onEdit(item)}>Edit</button>}
            <button className="error" onClick={() => onDelete(item.id)}>Delete</button>
          </div>
        </details></td>
      </tr>)}</tbody>
    </table></div>
    {result.data.length === 0 && <p className="admin-body">No records found.</p>}
  </section>;
}

/** Displays the image URL returned for a diploma or exam. */
function ResourceImage({ url, title }: { url: string; title: string }) {
  // The backend returns the image URL for each resource.
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="admin-resource-image" src={url} alt={title} />;
}

/** Shows diploma or exam details and loads question management controls for exams. */
function ResourceDetail({ item, resource, onBack, onEdit, onDelete, onOpenExams, onQuestion, onQuestionDetail, onQuestionDelete, canChangeImmutable, onChangeImmutable }: {
  item: ResourceItem;
  resource: "diplomas" | "exams";
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onOpenExams: () => void;
  onQuestion: (question?: Question, bulk?: boolean) => void;
  onQuestionDetail: (question: Question) => void;
  onQuestionDelete: (id: string) => void;
  canChangeImmutable: boolean;
  onChangeImmutable: () => void;
}) {
  const [questions, setQuestions] = useState<Question[]>();
  const [error, setError] = useState("");
  useEffect(() => {
    if (resource !== "exams") return;
    const controller = new AbortController();
    request<{ questions: Question[] }>("/questions/exam/" + item.id, { signal: controller.signal })
      .then((result) => setQuestions(result.questions))
      .catch((reason: Error) => { if (!controller.signal.aborted) setError(reason.message); });
    return () => controller.abort();
  }, [item.id, resource]);

  return <>
    <div className="admin-heading admin-record-heading"><h1>{item.title}</h1><div className="actions">
      <button className="neutral-button" onClick={resource === "diplomas" ? onOpenExams : onBack}>{resource === "diplomas" ? "View Exams" : "Back"}</button>
      <button className="primary" onClick={onEdit}>Edit</button>
      <button className="danger-button" onClick={onDelete}>Delete</button>
    </div></div>
    <section className="admin-panel admin-record" aria-label={singular[resource] + " Information"}>
      <dl className="admin-body stack">
        {(resource === "diplomas" || item.image) && <div><dt>Image</dt><dd>{resource === "diplomas" ? <DiplomaImage title={item.title} image={item.image} className="admin-resource-image" /> : item.image && <ResourceImage url={item.image} title={item.title} />}</dd></div>}
        <div><dt>Title</dt><dd>{item.title}</dd></div>
        <div><dt>Description</dt><dd>{item.description || "—"}</dd></div>
        {resource === "exams" && <>
          <div><dt>Diploma</dt><dd>{item.diploma?.title || "—"}</dd></div>
          <div><dt>Duration</dt><dd>{item.duration} minutes</dd></div>
          <div><dt>Questions</dt><dd>{item.questionsCount}</dd></div>
        </>}
      </dl>
      {canChangeImmutable && <button className="secondary m-4" onClick={onChangeImmutable}>{item.immutable ? "Unlock changes" : "Lock changes"}</button>}
    </section>
    {resource === "exams" && <section className="admin-panel">
      <h2 className="admin-bar">Exam Questions</h2>
      <div className="admin-body stack">
        <div className="actions justify-end">
          <button className="primary" onClick={() => onQuestion(undefined, true)}>Add Bulk Questions</button>
          <button className="success-button" onClick={() => onQuestion()}>+ Add Question</button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {!questions && !error && <p role="status">Loading questions…</p>}
        {questions?.length === 0 && <p>No questions yet.</p>}
        <ol className="stack">{questions?.map((question, index) => <li className="admin-question-row" key={question.id}>
          <span>{index + 1}. {question.text}</span>
          <div className="actions">
            <button className="secondary" onClick={() => onQuestionDetail(question)}>View</button>
            <button className="neutral-button" onClick={() => onQuestionDetail(question)}>Edit answers</button>
            <button className="danger-link" onClick={() => onQuestionDelete(question.id)}>Delete</button>
          </div>
        </li>)}</ol>
      </div>
    </section>}
  </>;
}

/** Collects diploma or exam changes and passes any selected image to the save handler. */
function ResourceEditor({ resource, item, pending, onCancel, onSave }: {
  resource: "diplomas" | "exams";
  item?: ResourceItem;
  pending: boolean;
  onCancel: () => void;
  onSave: (fields: Record<string, string | number>, image?: File) => void;
}) {
  const [diplomas, setDiplomas] = useState<Diploma[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (resource !== "exams") return;
    const controller = new AbortController();
    async function load() {
      const entries: Diploma[] = [];
      let page = 1;
      let total = 1;
      do {
        const response = await request<Page<Diploma>>("/diplomas?limit=100&page=" + page, { signal: controller.signal });
        entries.push(...response.data);
        total = response.metadata.totalPages;
        page++;
      } while (page <= total);
      setDiplomas(entries);
    }
    void load().catch((reason: Error) => { if (!controller.signal.aborted) setError(reason.message); });
    return () => controller.abort();
  }, [resource]);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const record: Record<string, string | number> = {
      title: String(fields.get("title")).trim(),
      description: String(fields.get("description")).trim(),
    };
    if (resource === "exams") {
      record.diplomaId = String(fields.get("diplomaId"));
      record.duration = Number(fields.get("duration"));
    }
    const image = fields.get("image");
    onSave(record, image instanceof File && image.size ? image : undefined);
  }

  return <form className="stack" onSubmit={save}>
    <div className="admin-heading"><h1>{item ? "Edit " : "Add New "}{singular[resource]}</h1>
      <div className="actions"><button type="button" className="neutral-button" onClick={onCancel}>Cancel</button>
        <button className="success-button" disabled={pending || (resource === "exams" && !diplomas.length)}>Save</button></div>
    </div>
    {error && <p className="error" role="alert">{error}</p>}
    <section className="admin-panel"><h2 className="admin-bar">{singular[resource]} Information</h2>
      <div className="admin-body stack">
        {item?.image && <ResourceImage url={item.image} title={item.title} />}
        <label>Image<span className="admin-upload">Drop an image here or select from your computer<input type="file" name="image" accept="image/jpeg,image/png,image/gif,image/webp" /></span></label>
        <label>Title<input name="title" defaultValue={item?.title} required /></label>
        {resource === "exams" && <div className="field-row">
          <label>Diploma<select name="diplomaId" key={diplomas.length} defaultValue={item?.diplomaId ?? ""} required>
            <option value="">Select a diploma</option>
            {diplomas.map((diploma) => <option key={diploma.id} value={diploma.id}>{diploma.title}</option>)}
          </select></label>
          <label>Duration in minutes<input name="duration" type="number" min={1} defaultValue={item?.duration} required /></label>
        </div>}
        <label>Description<textarea name="description" rows={5} defaultValue={item?.description} /></label>
      </div>
    </section>
  </form>;
}

/** Loads a question with its answers so admins can inspect or edit it. */
function QuestionDetail({ existing, onBack, onEdit, onDelete }: {
  existing: Question;
  onBack: () => void;
  onEdit: (question: Question) => void;
  onDelete: () => void;
}) {
  const [question, setQuestion] = useState<Question>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    request("/questions/" + existing.id, { signal: controller.signal })
      .then((data) => setQuestion(unpack<Question>(data, "question")))
      .catch((reason: Error) => { if (!controller.signal.aborted) setError(reason.message); });
    return () => controller.abort();
  }, [existing.id]);
  return <>
    <div className="admin-heading"><h1>Question</h1><div className="actions">
      <button className="neutral-button" onClick={onBack}>Back</button>
      <button className="primary" disabled={!question} onClick={() => question && onEdit(question)}>Edit</button>
      <button className="danger-button" onClick={onDelete}>Delete</button>
    </div></div>
    {error && <p className="error" role="alert">{error}</p>}
    <section className="admin-panel"><h2 className="admin-bar">Question Information</h2>
      <p className="admin-body">{question?.text ?? existing.text}</p>
    </section>
    <section className="admin-panel"><h2 className="admin-bar">Question Answers</h2>
      <div className="admin-body stack">{question?.answers.map((answer) => <p key={answer.id}
        className={answer.isCorrect ? "correct" : undefined}>{answer.text}{answer.isCorrect && " (Correct)"}</p>)}</div>
    </section>
  </>;
}

function date(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

/** Displays a single audit event and the details recorded by the backend. */
function AuditDetail({ entry, onBack, onDelete }: { entry: AuditLog; onBack: () => void; onDelete: () => void }) {
  return <>
    <div className="admin-heading"><h1>{entry.action}</h1><div className="actions">
      <button className="neutral-button" onClick={onBack}>Back</button>
      <button className="danger-button" onClick={onDelete}>Delete</button>
    </div></div>
    <section className="admin-panel">
      <h2 className="admin-bar">Audit Log Details</h2>
      <dl className="admin-body audit-details">
        <dt>User</dt><dd>{entry.actorUsername ?? "—"} {entry.actorEmail}</dd>
        <dt>Category</dt><dd>{entry.category}</dd>
        <dt>Entity</dt><dd>{entry.entityType ?? "—"}</dd>
        <dt>Created</dt><dd>{date(entry.createdAt)}</dd>
        <dt>Request</dt><dd>{entry.path ?? "—"}</dd>
      </dl>
      {entry.metadata != null && <pre className="admin-body table-scroll">{JSON.stringify(entry.metadata, null, 2)}</pre>}
    </section>
  </>;
}

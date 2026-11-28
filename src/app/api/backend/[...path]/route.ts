import { NextRequest, NextResponse } from "next/server";

const origin = process.env.EXAM_API_ORIGIN ?? "https://exam-app.elevate-bootcamp.cloud";
const sessionCookie = "exam_session";
const routes: Record<string, RegExp[]> = {
  GET: [
    /^(diplomas|exams|submissions|questions|admin\/audit-logs)(?:\/[a-f\d-]{36})?$/i,
    /^questions\/exam\/[a-f\d-]{36}$/i,
    /^users\/profile$/,
  ],
  POST: [
    /^auth\/(login|send-email-verification|confirm-email-verification|register|forgot-password|reset-password)$/,
    /^(diplomas|exams|submissions|upload|users\/(change-password|email\/(request|confirm)))$/,
    /^questions\/exam\/[a-f\d-]{36}(?:\/bulk)?$/i,
  ],
  PUT: [/^(diplomas|exams|questions)\/[a-f\d-]{36}$/i],
  PATCH: [/^users\/profile$/, /^admin\/(diplomas|exams|questions)\/[a-f\d-]{36}\/immutable$/i],
  DELETE: [/^(diplomas|exams|questions)\/[a-f\d-]{36}$/i, /^admin\/audit-logs(?:\/[a-f\d-]{36})?$/i, /^users\/account$/],
};

type Context = { params: Promise<{ path: string[] }> };

async function forward(request: NextRequest, context: Context) {
  const path = (await context.params).path.join("/");
  const mutation = request.method !== "GET";
  const source = request.headers.get("origin");
  const host = request.headers.get("host");
  // Next.js can normalize a loopback hostname in nextUrl.
  const expectedOrigin = host ? request.nextUrl.protocol + "//" + host : request.nextUrl.origin;

  if (mutation && source && source !== expectedOrigin) {
    return NextResponse.json({ message: "Request origin is invalid." }, { status: 403 });
  }

  if (request.method === "POST" && path === "auth/logout") {
    const response = NextResponse.json({ status: true });
    response.cookies.delete(sessionCookie);
    return response;
  }

  if (!routes[request.method]?.some((pattern) => pattern.test(path))) {
    return NextResponse.json({ message: "Endpoint not found." }, { status: 404 });
  }

  const token = request.cookies.get(sessionCookie)?.value;
  const requiresSession = !path.startsWith("auth/");
  if (requiresSession && !token) {
    return NextResponse.json({ message: "Please sign in to continue." }, { status: 401 });
  }

  const headers = new Headers({ Accept: "application/json" });
  if (requiresSession && token) headers.set("Authorization", "Bearer " + token);

  try {
    const contentType = request.headers.get("content-type");
    const body = mutation && contentType ? await request.arrayBuffer() : undefined;
    if (body && contentType) headers.set("Content-Type", contentType);

    const upstream = await fetch(new URL("/api/" + path + request.nextUrl.search, origin), {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    const data = upstream.status === 204 ? { status: true } : await upstream.json();

    if (upstream.ok && path === "auth/login") {
      const credentials = data.payload ?? data;
      if (typeof credentials.token !== "string" || !credentials.token) {
        return NextResponse.json({ message: "The exam service did not return a session." }, { status: 502 });
      }
      const response = NextResponse.json({ payload: { user: credentials.user } });
      response.cookies.set(sessionCookie, credentials.token, {
        httpOnly: true,
        sameSite: "lax",
        secure: request.nextUrl.protocol === "https:",
        path: "/",
      });
      return response;
    }

    const response = NextResponse.json(data, { status: upstream.status === 204 ? 200 : upstream.status });
    if ((upstream.status === 401 && requiresSession) || (upstream.ok && path === "users/account")) {
      response.cookies.delete(sessionCookie);
    }
    return response;
  } catch {
    return NextResponse.json({ message: "The exam service is temporarily unavailable." }, { status: 502 });
  }
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;

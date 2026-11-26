import { type NextRequest, NextResponse } from "next/server";

/** Proxy Next → FastAPI. En prod (`next start`), défaut = même machine que start.sh prod ; en dev, localhost. */
const BACKEND =
  process.env.BACKEND_URL ??
  (process.env.NODE_ENV === "production" ? "http://127.0.0.1:8000" : "http://localhost:8000");

async function handler(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const url = new URL(`${BACKEND}/${path.join("/")}`);
  url.search = req.nextUrl.search;

  const headers = new Headers();
  req.headers.forEach((value, key) => {
    if (key.toLowerCase() === "content-type" || key.toLowerCase() === "accept" || key.toLowerCase() === "authorization") {
      headers.set(key, value);
    }
  });

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  let body: string | ArrayBuffer | undefined;
  if (hasBody) {
    const contentType = req.headers.get("content-type") ?? "";
    if (contentType.includes("multipart/form-data")) {
      body = await req.arrayBuffer();
    } else {
      body = await req.text();
    }
  }

  try {
    const res = await fetch(url.toString(), {
      method: req.method,
      headers,
      body: hasBody ? body : undefined,
    });

    const resHeaders = new Headers();
    res.headers.forEach((value, key) => {
      if (["content-type", "content-length"].includes(key.toLowerCase())) resHeaders.set(key, value);
    });

    const contentType = res.headers.get("content-type") ?? "";
    const isSse = contentType.includes("text/event-stream");
    const isBinary = contentType.startsWith("image/") || contentType.startsWith("application/octet-stream");

    if (isSse) {
      // Pass extra headers through for SSE
      res.headers.forEach((value, key) => {
        if (["cache-control", "x-accel-buffering"].includes(key.toLowerCase())) {
          resHeaders.set(key, value);
        }
      });
      return new NextResponse(res.body, { status: res.status, headers: resHeaders });
    }

    const resBody = isBinary ? await res.arrayBuffer() : await res.text();
    return new NextResponse(isBinary ? resBody : (resBody || null), {
      status: res.status,
      headers: resHeaders,
    });
  } catch (err) {
    console.error("[proxy] Backend fetch error:", err);
    return NextResponse.json(
      { detail: `Backend unavailable: ${err instanceof Error ? err.message : String(err)}` },
      { status: 503 }
    );
  }
}

export const GET = handler;
export const POST = handler;
export const PATCH = handler;
export const DELETE = handler;
export const PUT = handler;

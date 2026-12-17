export type Staff = {
  id: number;
  username: string;
  name: string;
  role: import("./model").Role;
  enabled: number;
};
export const publicUrl = (
  import.meta.env.VITE_PUBLIC_URL || location.origin
).replace(/\/$/, "");
export class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export async function api(
  path: string,
  data: unknown = {},
  files?: Map<string, Blob>,
) {
  const headers: Record<string, string> = { "X-Bubelo": "1" };
  let body: string | FormData = JSON.stringify(data);
  if (files?.size) {
    const form = new FormData();
    form.append("json", body);
    for (const [id, blob] of files) form.append(id, blob);
    body = form;
  } else headers["Content-Type"] = "application/json";
  const res = await fetch("/api/" + path, {
    method: "POST",
    body,
    headers,
    cache: "no-store",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    if (res.status === 401 && path !== "staff/login")
      window.dispatchEvent(new Event("session-ended"));
    throw new RequestError(err.error || "Inténtalo de nuevo.", res.status);
  }
  return path === "staff/media" ? res.blob() : res.json();
}

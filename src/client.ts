import type { Snapshot, FileRef } from "../server/domain.js";
export type Job = Snapshot["tasks"][number];
const key = "afterbatch";
export function session() {
  return sessionStorage.getItem(key);
}
export function remember(token: string, tab: Window = window) {
  tab.sessionStorage.setItem(key, token);
}
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
export function errorOf(e: unknown) {
  return e instanceof ApiError
    ? e
    : new ApiError(500, "unexpected", "Please retry.");
}
export async function request(op: string, data: object = {}, binary = false) {
  let response: Response;
  try {
    response = await fetch("/api/transfer", {
      method: "POST",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + (session() || ""),
      },
      body: JSON.stringify({ op, ...data }),
    });
  } catch {
    throw new ApiError(0, "offline", "Connection interrupted");
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const code = typeof payload?.code === "string" ? payload.code : "http";
    const message =
      response.status < 500 &&
      typeof payload?.message === "string" &&
      code !== "http"
        ? payload.message
        : "";
    throw new ApiError(response.status, code, message);
  }
  if (binary) {
    const mime = response.headers.get("content-type")?.split(";")[0];
    if (
      !mime ||
      !(op === "pack"
        ? mime === "application/zip"
        : ["image/png", "text/plain"].includes(mime))
    )
      throw new ApiError(500, "format", "Unexpected file format.");
    return response.blob();
  }
  const result = await response.json().catch(() => null);
  if (
    !result ||
    (op === "incoming" ? !result.token : !Array.isArray(result.tasks))
  )
    throw new ApiError(500, "format", "Invalid response.");
  return result;
}
export function fileData(
  task: string,
  file: FileRef,
  revision: number,
): Promise<Blob> {
  return request("file", { task, revision, file: file.id }, true);
}
export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

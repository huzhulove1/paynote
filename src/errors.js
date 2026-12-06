export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export function redact(message, secrets) {
  let text = String(message ?? "Request failed.");
  for (const secret of secrets) {
    if (secret && secret.length > 0) text = text.split(secret).join("[redacted]");
  }
  return text.slice(0, 500);
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers } });
}

export function error(message, status = 400, extra = {}) {
  return json({ ok: false, error: message, ...extra }, status);
}

export function ok(data = {}, status = 200) {
  return json(Array.isArray(data) ? { ok: true, data } : { ok: true, ...data }, status);
}

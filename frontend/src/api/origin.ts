// Evaluated on the server at request time so a build can move between environments.
export function apiOrigin() {
  const address = process.env.ARKHEON_API_ORIGIN || "http://127.0.0.1:4000";
  const url = new URL(address);
  if (url.origin!==address || !["http:","https:"].includes(url.protocol))
    throw Error("ARKHEON_API_ORIGIN 必须为完整的 HTTP 或 HTTPS 源地址。");
  return url.origin;
}

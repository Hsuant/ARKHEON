export function validHref(url:unknown):url is string {
  if (typeof url!=="string" || /[\s\\\x00-\x1f]/.test(url)) return false;
  return /^\/(?!\/)/.test(url) || /^mailto:[^@]+@[^@]+$/i.test(url)
    || (/^https?:\/\//i.test(url) && URL.canParse(url));
}

export function validImage(url:unknown):url is string {
  return validHref(url) && /^(\/|https?:\/\/)/i.test(url);
}

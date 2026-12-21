export const preferenceKey = "arkheon-appearance";
export const fields = ["theme","scene","motion"] as const;
export type Field = typeof fields[number];
export type Settings = Record<Field,string>;
export type Options = Record<Field,{id:string; label:string}[]>;
export type Policy = { options:Options; defaults:Settings };

export function preferences(cookie:string|undefined, policy:Policy):Partial<Settings> {
  const result:Partial<Settings> = {};
  if (!cookie) return result;
  try {
    const data = JSON.parse(decodeURIComponent(cookie));
    for (const key of fields) {
      const id = data?.[key];
      if (typeof id==="string" && policy.options[key].some(item=>item.id===id)) result[key] = id;
    }
  } catch { /* Ignore malformed preferences. */ }
  return result;
}

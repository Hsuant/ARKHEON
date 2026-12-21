import { fields, type Options, type Policy } from "../contracts/appearance.ts";
export * from "../contracts/appearance.ts";

function record(value:unknown):Record<string,unknown> {
  return value && typeof value==="object" ? value as Record<string,unknown> : {};
}

export function resolvePolicy(catalog:Options, data:unknown):Policy {
  const { enabled, defaults } = record(data);
  const policy:Policy = { options:{...catalog}, defaults:{theme:"",scene:"",motion:""} };
  for (const key of fields) {
    const ids = record(enabled)[key];
    const choices = catalog[key].filter(item=>Array.isArray(ids) && ids.includes(item.id));
    if (choices.length) policy.options[key] = choices;
    const available = policy.options[key];
    policy.defaults[key] = (available.find(item=>item.id===record(defaults)[key]) ?? available[0]).id;
  }
  return policy;
}


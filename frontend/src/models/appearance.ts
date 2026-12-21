import { fields, type Field, type Settings, type Options, type Policy } from "../contracts/appearance.ts";
export { fields, preferenceKey, type Field, type Settings, type Options, type Policy } from "../contracts/appearance.ts";

export function previewPolicy(catalog:Options,config:{enabled:Record<Field,string[]>;defaults:Settings}):Policy {
  const options = {...catalog};
  for (const key of fields) options[key] = catalog[key].filter(item=>config.enabled[key].includes(item.id));
  return {options,defaults:config.defaults};
}

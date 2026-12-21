export type ProfileItem = { title:string; detail?:string; year?:string; href?:string };
export type ProfileSection = {
  title:string; subtitle?:string; visible?:boolean; text?:string; items?:ProfileItem[];
};
export type AboutContent = {
  name?:string; avatar?:string; headline:string; intro:string; sections:ProfileSection[];
};

export function publicProfile(data:AboutContent):AboutContent {
  return {...data,sections:data.sections.filter(s=>s.visible!==false)};
}

import { savePost, type PostAction } from "../services/articlesService.ts";
import type { Manuscript } from "../domain/manuscript.ts";

export function writePost(data:Manuscript,revision:number,action:PostAction) {
  const {item,...state} = savePost(data,revision,action);
  return {state,item};
}

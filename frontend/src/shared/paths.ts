export const articlePath = (id:string) => "/articles/" + encodeURIComponent(id);
export const sections = ["cover","feature","topics","archive"] as const;
export const labels = ["封面","选读","专题","归档"];

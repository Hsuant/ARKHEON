export type BlockPack = {
  api:1;kind:"block";id:string;name:string;version:string;publisher:string;description:string;
  layout:"list"|"cards"|"timeline";source:"items"|"articles";limit:number;
  fields:("title"|"year"|"detail")[];
};

export type Extension = {
  kind:"theme"|"block";id:string;name:string;version:string;
};
export type Offer = Extension & {publisher:string;description:string;sha256:string};
export type RepositoryState = {
  host:string;installed:Extension[];reserved:string[];themeRevision:number;pluginRevision:number;
  externalTheme:boolean;
};

export function newer(version:string,installed:string) {
  const previous=installed.split(".").map(Number);
  for (const [index,part] of version.split(".").entries()) {
    const difference=Number(part)-previous[index];
    if (difference) return difference>0;
  }
  return false;
}

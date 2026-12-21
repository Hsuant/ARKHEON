export type Day = {day:string;views:number;reads:number;sessions:number};
export type Overview = {
  articles:number; drafts:number; external:boolean; media:{count:number;bytes:number};
  theme:string;scene:string;installed:number;enabled:number;
};
export type Report = {
  now:number;days:number;overview:Overview;
  series:Day[];previous:number;
  sources:{source:string;views:number}[];
  ranking:{id:string;title:string;views:number}[];
  activity:{at:number;area:string;action:string;detail:string}[];
  system:{uptime:number;memory:number;database:number};
};

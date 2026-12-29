export type ReadingConfig = {
  template:"immersive"|"simple";
  cover:boolean;toc:boolean;progress:boolean;notes:boolean;author:boolean;date:boolean;
  animated:boolean;comments:boolean;related:boolean;adjacent:boolean;
};

export const initialReading:ReadingConfig = {
  template:"immersive",cover:true,toc:true,progress:true,notes:true,author:true,date:true,
  animated:true,comments:true,related:false,adjacent:false,
};

export type ReadingLink = {id:string;title:string};
export type ReadingLinks = {previous?:ReadingLink;next?:ReadingLink;related:ReadingLink[]};

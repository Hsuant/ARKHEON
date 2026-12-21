export type FooterLink = {label:string;href:string};
export type FooterGroup = {title:string;links:FooterLink[]};
export type FooterContent = {
  brand:string;tagline:string;description:string; optional?:boolean;copyright:string;topLabel:string;
  groups:FooterGroup[];links:FooterLink[];
};

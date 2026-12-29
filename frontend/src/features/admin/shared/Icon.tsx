const paths = {
  pages:"M7 3h13v14H7zM4 7v14h12M10 7h7M10 11h5",
  reading:"M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3zM12 6v15",
  home:"M3 10L12 3l9 7v11H3zM9 21v-8h6v8",
  comments:"M3 4h18v13H10l-5 4v-4H3zM7 9h10m-10 4h6",
  dashboard:"M3 3h7v10H3zM14 3h7v6h-7zM3 17h7v4H3zM14 13h7v8h-7z",
  themes:"M12 3a9 9 0 1 0 0 18c3 0 1-3 1-4a2 2 0 0 1 2-2h3c5 0 4-12-6-12ZM7 11h.3m2-4h.3m4 0h.3m3 4h.3",
  desktop:"M3 4h18v13H3zM8 21h8M12 17v4",
  phone:"M6 2h12v20H6zM11 19h2",
  check:"M4 12l5 5L20 6",
  media:"M6 3h15v14H6zM3 7v14h14M6 14l5-5 4 4 2-2 4 4M17 7h.1",
  upload:"M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6",
  copy:"M8 8h13v13H8zM16 5V3H3v13h2",
  articles:"M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h6",
  search:"M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0m-2 6 6 6",
  edit:"M4 16 16 4l4 4L8 20l-5 1zM13 7l4 4",
  settings:"M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  image:"M3 4h18v16H3zM3 16l6-6 5 5 3-3 4 4M17 8h.1",
  profile:"M20 21v-2a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  blocks:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  community:"M4 4h16l2 6H2zM4 10v10h16V10M9 20v-6h6v6M8 4l-1 6m9-6 1 6",
  plugins:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM17 14v7m-3-3.5h7",
  footer:"M3 4h18v16H3zM3 14h18M7 17h3",
  link:"M14 4h6v6M20 4 10 14M10 5H4v15h15v-6",
  logout:"M10 4H4v16h6M9 12h12m-5-5 5 5-5 5",
  eye:"M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  hide:"M3 3l18 18M9 5q7-2 13 7l-3 4M6 7l-4 5q6 9 14 6",
  lock:"M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3",
  send:"M3 10 21 3l-7 18-3-8-8-3zM11 13 21 3",
  save:"M4 3h13l4 4v14H4zM8 3v6h8V3M8 21v-7h9v7",
  plus:"M12 4v16M4 12h16", up:"M6 15l6-6 6 6", down:"M6 9l6 6 6-6",
  close:"M6 6l12 12M6 18 18 6", right:"M4 12h16m-6-6 6 6-6 6",
  trash:"M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7",
  expand:"M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5",
  reset:"M4 10a8 8 0 1 1 1 7M4 4v6h6",
};
export type IconName = keyof typeof paths | "logo";
export default function Icon({name,size=18}:{name:IconName;size?:number}) {
  if (name==="logo") return <img src="/icon.svg" width={size} height={size} alt=""/>;
  return <svg width={size} height={size} viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.6"
    fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}

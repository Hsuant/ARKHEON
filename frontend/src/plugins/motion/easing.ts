// Preserve the route curves used by existing motion plugins.
export const curves = {
  none:(t:number)=>t,
  "power1.inOut":(t:number)=>t<.5 ? 2*t*t : 1-2*(1-t)**2,
  "power2.inOut":(t:number)=>t<.5 ? 4*t**3 : 1-4*(1-t)**3,
  "sine.inOut":(t:number)=>(1-Math.cos(Math.PI*t))/2,
};

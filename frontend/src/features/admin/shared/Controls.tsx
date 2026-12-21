import Icon from "./Icon";

export type EditorProps<T> = {data:T; edit:(update:(draft:T)=>void)=>void};

export function Field({label,value="",change,rows,hint}:{
  label:string;value?:string;change:(value:string)=>void;rows?:number;hint?:string;
}) {
  return <label className="field">{label}
    {rows ? <textarea rows={rows} value={value} placeholder={hint} onChange={e=>change(e.target.value)}/> :
      <input value={value} placeholder={hint} onChange={e=>change(e.target.value)}/>}
  </label>;
}

export function Toggle({label,on,change}:{label:string;on:boolean;change:()=>void}) {
  return <button role="switch" aria-checked={on} aria-label={label} className="switch" onClick={change}/>;
}

export function Add({label,click}:{label:string;click:()=>void}) {
  return <button className="insert" onClick={click}><Icon name="plus" size={16}/>{label}</button>;
}

export function Order<T>({label,index,count,update,moved}:{
  label:string;index:number;count:number;update:(fn:(items:T[])=>void)=>void;moved?:(index:number)=>void;
}) {
  function move(to:number) {
    update(items=>items.splice(to,0,...items.splice(index,1)));
    moved?.(to);
  }
  return <div className="order">
    <button disabled={!index} title={"上移"+label} onClick={()=>move(index-1)}><Icon name="up"/></button>
    <button disabled={index===count-1} title={"下移"+label} onClick={()=>move(index+1)}><Icon name="down"/></button>
    <button title={"删除"+label} onClick={()=>{
      if (confirm("删除"+label+"？")) {
        update(items=>items.splice(index,1));
        moved?.(-1);
      }
    }}><Icon name="trash" size={16}/></button>
  </div>;
}

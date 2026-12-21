type Entry<T> = { label:string; load:()=>Promise<T>; pending?:Promise<T> };

export class Registry<T> {
  private entries = new Map<string,Entry<T>>();

  register(id:string, label:string, load:()=>Promise<T>) {
    if (!/^[a-z][a-z0-9-]*$/.test(id) || this.entries.has(id))
      throw new Error("Invalid or duplicate plugin id: "+id);
    this.entries.set(id,{label,load});
    return this;
  }

  options() {
    return Array.from(this.entries,([id,{label}])=>({id,label}));
  }

  async load(id:string,runtime?:(id:string)=>Promise<T>) {
    const entry = this.entries.get(id);
    if (!entry && runtime && /^[a-z][a-z0-9-]{0,63}$/.test(id)) return runtime(id);
    if (!entry) throw new Error("Unknown plugin: "+id);
    entry.pending ??= Promise.resolve().then(entry.load).catch(error=>{
      entry.pending = undefined;
      throw error;
    });
    return entry.pending;
  }
}

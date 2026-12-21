export class ApiError extends Error {
  readonly status:number;
  constructor(status:number,message:string) {
    super(message);
    this.status = status;
  }
}

const messages:Record<number,string> = {
  400:"请检查提交的内容。",401:"登录已过期，请在新标签页重新登录后重试。",
  403:"当前操作未获得授权。",404:"内容不存在。",409:"内容已更新，请先复制修改后再刷新页面。",
  413:"提交的内容过大。",422:"请检查输入的字段。",429:"请求过于频繁，请稍后重试。",
};

export async function responseData<T>(response:Response):Promise<T> {
  const data = await response.json().catch(err=>{
    if (err instanceof SyntaxError) return undefined;
    throw err;
  });
  if (!response.ok) {
    const message = typeof data?.error==="string" && data.error;
    throw new ApiError(response.status,message || messages[response.status] || "服务暂时不可用，请稍后重试。");
  }
  if (data===undefined) throw new ApiError(502,"服务返回的数据格式无效，请重试。");
  return data;
}

export async function request<T>(url:string,options:RequestInit={}):Promise<T> {
  const timeout = AbortSignal.timeout(46000);
  const signal = options.signal ? AbortSignal.any([options.signal,timeout]) : timeout;
  try {
    return await responseData<T>(await fetch(url,{...options,signal}));
  } catch (err) {
    if (options.signal?.aborted || err instanceof ApiError) throw err;
    throw new ApiError(0,timeout.aborted ? "请求超时，请检查操作结果后重试。" : "连接失败，请检查网络后重试。");
  }
}

export type StorageTarget = "local"|"s3";
export type StorageFields = {
  target:StorageTarget; directory:string; bucket:string; region:string; endpoint:string;
};
export type StorageInput = StorageFields & {accessKey:string;secretKey:string};
export type StorageState = StorageFields & {
  revision:number;
  hasCredentials:boolean;
  counts:Record<StorageTarget|"sqlite",number>;
  migration?:{total:number;done:number;running:boolean;error?:string};
};

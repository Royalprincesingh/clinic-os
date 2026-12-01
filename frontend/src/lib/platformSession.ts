// Platform tokens are deliberately kept in memory, separate from clinic storage.
let token='';
export const getPlatformToken=()=>token;
export const setPlatformToken=(value:string)=>{token=value;};
export const clearPlatformToken=()=>{token='';};

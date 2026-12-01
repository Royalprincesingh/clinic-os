// One base URL for auth, platform and clinic APIs. Existing loopback URLs
// from older local .env files use the same-origin Vite proxy in development.
const configured=import.meta.env.VITE_API_URL?.trim()||'/api/v1';
let resolved=configured;
if(import.meta.env.DEV&&typeof window!=='undefined'){
 try{const u=new URL(configured);const local=new Set(['localhost','127.0.0.1','[::1]']);if(local.has(u.hostname)&&local.has(window.location.hostname))resolved=u.pathname.replace(/\/$/,'');}catch{/* Relative API base */}
}
export const API_BASE_URL=resolved.replace(/\/$/,'');

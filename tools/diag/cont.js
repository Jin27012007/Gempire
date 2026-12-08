global.window={};require(require('path').join(__dirname,'../../gempire-models.js'));const M=window.GempireModels;
const ROSTER=['quartz','quartz@r_espada','quartz@r_arco','quartz@manoplas','quartz@chicote','amethyst','amethyst@r_machado','jasper','jasper@r_lanca','agate','ruby','topaz','zircon','obsidian','obsidian@r_espada','snowflake_obsidian','lapis','lapis@rebelde','emerald','nephrite','pyrope','hessonite','demantoid','morganite','morganite@r_lanca','aquamarine','aquamarine@r_arco','bismuth@b_martelo','bismuth@b_barricada','peridot','jade','sapphire@nenhuma','sapphire@r_espada:sabre'];
const xf=(m,p)=>[0,1,2].map(i=>m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2]+m[12+i]);const out=[],SN=[];
const KEYP=['head','foreL','foreR','footL','footR','hips'];
for(const e of ROSTER){const [c,w0]=e.split('@'),[w,sv]=(w0||'').split(':');const r=M.rig({caste:c,seed:3,weapon:w||undefined,swordVar:sv});const H=r.H;
 for(const clip of r.clips||[]){const loop=['idle','walk','run','flee','stun','bound','fly','flyMove','heat'].includes(clip);const T=loop?6:M.clipLen(clip);let prev=null,worst=0,wt=0,wp='';const dt=1/240;
  for(let t=0;t<T;t+=dt){let Mx;try{Mx=M.poseMatrices(r,clip,t,{duel:1});}catch(x){out.push([e,clip,'ERR '+x.message]);break;}const P={};for(const n of KEYP)if(Mx[n]&&r.parts[n])P[n]=xf(Mx[n],r.parts[n].pivot);
   if(prev)for(const n in P){if(!prev[n])continue;const d=Math.hypot(P[n][0]-prev[n][0],P[n][1]-prev[n][1],P[n][2]-prev[n][2])/H;if(d>worst){worst=d;wt=t;wp=n;}}prev=P;}
  if(worst>.05)out.push([e,clip,'salto '+worst.toFixed(2)+'H em t='+(wt).toFixed(3)+'s de '+T.toFixed(2)+' ('+wp+')']);
  if(!loop){const pz=t=>{const Mx=M.poseMatrices(r,clip,t,{duel:1});const P={};for(const n of KEYP)if(Mx[n]&&r.parts[n])P[n]=xf(Mx[n],r.parts[n].pivot);return P;},I=pz.call(null,0),idl=(()=>{const Mx=M.poseMatrices(r,'idle',0,{duel:1});const P={};for(const n of KEYP)if(Mx[n]&&r.parts[n])P[n]=xf(Mx[n],r.parts[n].pivot);return P;})(),E=pz(T-1e-3);
   const dd=(A,B)=>{let m=0,k='';for(const n in A)if(B[n]){const d=Math.hypot(A[n][0]-B[n][0],A[n][1]-B[n][1],A[n][2]-B[n][2])/H;if(d>m){m=d;k=n;}}return [m,k];};const a=dd(I,idl),b=dd(E,idl);
   if(a[0]>.15)SN.push([e,clip,'início longe da pose parada: '+a[0].toFixed(2)+'H ('+a[1]+')']);if(b[0]>.15)SN.push([e,clip,'fim longe da pose parada: '+b[0].toFixed(2)+'H ('+b[1]+')']);}}}
out.forEach(x=>console.log(x.join(' | ')));console.log('total',out.length);console.log('--- estalos início/fim');SN.forEach(x=>console.log(x.join(' | ')));

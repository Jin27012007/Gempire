global.window={};require(require('path').join(__dirname,'../../gempire-models.js'));const M=window.GempireModels;
const ROSTER=['quartz','quartz@r_espada','quartz@r_arco','quartz@manoplas','amethyst@r_machado','jasper@r_lanca','agate','ruby','topaz','zircon','obsidian','snowflake_obsidian','lapis','lapis@rebelde','emerald','nephrite','pyrope','hessonite','demantoid','morganite','morganite@r_lanca','aquamarine','aquamarine@r_arco','bismuth@b_martelo','peridot','jade','sapphire@nenhuma','sapphire@r_espada:sabre'];
const noXF=process.argv[2]==='off';const xf=(m,p)=>[0,1,2].map(i=>m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2]+m[12+i]);
const mk=(e,seed)=>{const [c,w0]=e.split('@'),[w,sv]=(w0||'').split(':');const r=M.rig({caste:c,seed,weapon:w||undefined,swordVar:sv});r._e=e;return r;};
const R={};let n=0,big=0;
for(let i=0;i<ROSTER.length;i++){const j=(i*7+3)%ROSTER.length;if(i===j)continue;const A=mk(ROSTER[i],i),B=mk(ROSTER[j],j+40);const D=M.duel(A,B,{seed:i+1,noXF});const prev=D.F.map(()=>null);
 for(let k=0;k<60*40;k++){const now=k/60;D.step(now);D.F.forEach((f,q)=>{const pa=D.poseAt(q,now);if(!pa||pa.poof){prev[q]=null;return;}const Mx=M.poseMatrices(f.rig,pa.clip,pa.t,pa.o);const P={};for(const nn of ['head','foreL','foreR','footL','footR'])if(Mx[nn])P[nn]=xf(Mx[nn],f.rig.parts[nn].pivot);
  const pv=prev[q];if(pv){let mx=0;for(const nn in P)if(pv.P[nn])mx=Math.max(mx,Math.hypot(P[nn][0]-pv.P[nn][0],P[nn][1]-pv.P[nn][1],P[nn][2]-pv.P[nn][2])/f.rig.H);
   if(pv.clip!==pa.clip||pa.t<pv.t-.05){n++;if(mx>.12){big++;const key=f.rig._e+' '+pv.clip+'→'+pa.clip;R[key]=Math.max(R[key]||0,mx);}}}
  prev[q]={P,clip:pa.clip,t:pa.t};});}}
console.log('trocas',n,'com estalo >0.12H/quadro',big);Object.entries(R).sort((a,b)=>b[1]-a[1]).slice(0,30).forEach(([k,v])=>console.log(v.toFixed(2),k));

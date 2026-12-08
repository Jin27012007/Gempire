const fs=require('fs');const fsx=fs.readdirSync(process.cwd()).filter(f=>/^out_.*\.json$/.test(f));const ISS=[],CL={},W={},EV={},DUR=[];let RC={};
for(const f of fsx){const d=JSON.parse(fs.readFileSync(f));ISS.push(...d.ISS.map(x=>Object.assign(x,{mode:f.split('_')[1]})));for(const k in d.CLIPS){CL[k]=CL[k]||{};for(const c in d.CLIPS[k])CL[k][c]=(CL[k][c]||0)+d.CLIPS[k][c];}Object.assign(W,d.WINS);for(const k in d.EV)EV[k]=(EV[k]||0)+d.EV[k];DUR.push(...d.DUR);RC=d.RIGCLIPS;}
const by={};ISS.forEach(x=>{(by[x.k]=by[x.k]||[]).push(x);});
console.log('ISSUES by kind:',Object.fromEntries(Object.entries(by).map(([k,v])=>[k,v.length])));
const grp=(k,f)=>{const g={};(by[k]||[]).forEach(x=>{const key=f(x);g[key]=(g[key]||0)+1;});return Object.entries(g).sort((a,b)=>b[1]-a[1]);};
for(const k of Object.keys(by)){console.log('\n==',k);const g=grp(k,x=>k.match(/Err/)?x.msg:k==='impasse'?'':x.who+' | '+(x.clip||'')+(x.part?' | '+x.part:''));g.slice(0,25).forEach(([a,n])=>console.log(String(n).padStart(4),a.slice(0,260)));
 if(k==='impasse')by[k].slice(0,12).forEach(x=>console.log('   ',x.duel,'::',x.clips));}

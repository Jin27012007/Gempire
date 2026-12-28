// Duelos (Node, sem navegador): 20 duelos sorteados (sempre os mesmos), passo fixo de 1/60 s até 90 s.
// Confere erros, NaN nas poses, Gems fora do lugar e se o duelo é determinístico pela semente.
global.window={};const path=require('path');require(path.join(__dirname,'../../gempire-models.js'));const M=window.GempireModels;
let GA=null;try{require(path.join(__dirname,'../../gempire-attributes.js'));GA=window.GempireAttributes;}catch(e){}
const FIGHT=[['quartz',['espada','machado','martelo','clava','escudo','manoplas']],['jasper',['espada','machado','martelo','clava']],['amethyst',['machado','martelo','clava','espada']],['agate',['chicote']],['ruby',[null]],['topaz',[null]],['nephrite',[null]],['peridot',[null]],['bismuth',[null]],['lapis',[null]],['emerald',[null]],['pearl',[null]]];
function rng(s){let v=s>>>0;return ()=>{v+=0x6D2B79F5;let t=v;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
const N=+process.argv[2]||20,R=rng(12345);const fin=a=>Array.prototype.every.call(a,v=>Number.isFinite(v));
function mk(i){const [c,ws]=FIGHT[Math.floor(R()*FIGHT.length)],w=ws[Math.floor(R()*ws.length)];const o={caste:c,seed:'duelo'+i+'_'+Math.floor(R()*1e6),weapon:w||undefined};const r=M.rig(o);r.desc=o;
    if(GA){const qz=c==='amethyst'||c==='jasper';try{r.stats=GA.roll(qz?'quartz':c,'B',qz?c:undefined);}catch(e){}}return {o,r,n:c+(w?'/'+w:'')};}
function run(a,b,seed){const A=M.rig(a.o),B=M.rig(b.o);A.desc=a.o;B.desc=b.o;if(a.r.stats)A.stats=a.r.stats;if(b.r.stats)B.stats=b.r.stats;
    const D=M.duel(A,B,{seed});let w=null,t=0,poofs=0;const probs=[];
    for(let k=1;k<=60*90&&w==null;k++){t=k/60;const ev=D.step(t)||[];for(const e of ev)if(e.type==='round')w=e.win;
        if(k%15===0)D.F.forEach((f,i)=>{if(!f.pos||!Number.isFinite(f.pos[0])||!Number.isFinite(f.pos[1]))probs.push('posição inválida');else if(Math.hypot(f.pos[0],f.pos[1])>40)probs.push('fora da arena');
            let pa=null;try{pa=D.poseAt(i,t);}catch(e){probs.push('poseAt: '+e.message);}if(pa&&pa.W&&!fin(pa.W))probs.push('matriz com NaN');});}
    D.F.forEach((f,i)=>{try{const pa=D.poseAt(i,t);if(pa&&pa.poof!=null)poofs++;}catch(e){}});
    return {w,t,poofs,probs:[...new Set(probs)]};}
let errs=[],wins=[0,0,0],dur=0,poofs=0,pearlW=0;
for(let i=0;i<N;i++){const a=mk(i),b=mk(i+100),seed=1+Math.floor(R()*1e5);let r;
    try{r=run(a,b,seed);}catch(e){errs.push('duelo '+i+' ('+a.n+' × '+b.n+'): '+e.message);continue;}
    if(r.probs.length)errs.push('duelo '+i+' ('+a.n+' × '+b.n+'): '+r.probs.join(', '));
    wins[r.w==null?2:r.w]++;dur+=r.t;poofs+=r.poofs;if(r.w!=null&&[a,b][r.w].o.caste==='pearl')pearlW++;
    if(i<3){const r2=run(a,b,seed);if(r2.w!==r.w||Math.abs(r2.t-r.t)>1e-9)errs.push('duelo '+i+' não é determinístico ('+r.w+'@'+r.t.toFixed(2)+' × '+r2.w+'@'+r2.t.toFixed(2)+')');}}
console.log('duelos '+N+' · vitórias A '+wins[0]+' B '+wins[1]+' empates '+wins[2]+' · pérola venceu '+pearlW+' · dur. média '+(dur/N).toFixed(1)+' s · pedras (poof) '+poofs+' · erros '+errs.length);
if(errs.length)console.log('errs '+JSON.stringify(errs.slice(0,20),null,1));process.exit(errs.length?1:0);

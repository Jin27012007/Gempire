// Modelos 3D das Gems (Node, sem navegador): monta o rig de cada casta/arma e confere todas as animações,
// a explosão (poof) e a pedra. Saída: "modelos: N rigs, M poses, ruins X".
global.window={};const path=require('path');require(path.join(__dirname,'../../gempire-diamond-bodies.js'));require(path.join(__dirname,'../../gempire-diamond-models.js'));require(path.join(__dirname,'../../gempire-models.js'));const M=window.GempireModels;
const ROSTER=['diamond#calice','diamond#veu','diamond#pinaculo','diamond#asas','universal#padrao','universal#esguia','universal#robusta','universal#atletica','universal#pequena','universal#diamante','quartz','quartz@espada','quartz@arco','quartz@manoplas','quartz@chicote','quartz@escudo','amethyst','amethyst@machado','jasper','agate','ruby','topaz','zircon','obsidian','snowflake_obsidian','lapis','emerald','nephrite','pyrope','hessonite','demantoid','morganite','aquamarine','bismuth','peridot','jade','sapphire','pearl','quartz!off','ruby!off','pearl!off'];
const fin=a=>Array.isArray(a)||ArrayBuffer.isView(a)?Array.prototype.every.call(a,v=>Number.isFinite(v)):Number.isFinite(a);
let rigs=0,poses=0;const bad=[];
for(const e of ROSTER){const off=e.endsWith('!off'),[c0,w]=e.replace('!off','').split('@'),[c,bd]=c0.split('#');const o={caste:c,seed:'reg_'+e,weapon:w,offcolor:off||undefined,body:bd,style:c==='diamond'?bd:undefined};let r;
    try{r=M.rig(o);}catch(er){bad.push(e+': rig '+er.message);continue;}if(!r){bad.push(e+': rig nulo');continue;}r.desc=o;rigs++;
    for(const n in r.parts){const d=r.parts[n].data;if(!d||!fin(d))bad.push(e+': malha '+n+' inválida');}
    for(const clip of r.clips||['idle']){for(const t of [0,.37,1.3,4.1]){let PM;try{PM=M.poseMatrices(r,clip,t,clip==='walk'?{freq:1.4}:{});}catch(er){bad.push(e+' '+clip+': '+er.message);break;}poses++;
        for(const n in PM)if(!fin(PM[n])){bad.push(e+' '+clip+' t='+t+': matriz '+n+' com NaN');break;}}}
    if(M.poofInfo){try{const I=M.poofInfo(o);for(const k of [0,.3,.7,1,1.6]){const P=M.poofAt(I,k);if(!P)bad.push(e+': poofAt vazio');}(I.stones||[]).forEach(s=>{const m=M.stoneMesh(s);if(!m||!m.data||!fin(m.data))bad.push(e+': pedra inválida');});}catch(er){bad.push(e+': poof '+er.message);}}}
console.log('modelos: '+rigs+' rigs, '+poses+' poses, ruins '+bad.length);if(bad.length)console.log('errs '+JSON.stringify(bad.slice(0,20),null,1));process.exit(bad.length?1:0);

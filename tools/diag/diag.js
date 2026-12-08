// diagnóstico de duelos: node diag.js shard nShards mode(rr|off|team) [secs]
global.window={};require(require('path').join(__dirname,'../../gempire-models.js'));const M=window.GempireModels;let GA=null;try{require(require('path').join(__dirname,'../../gempire-attributes.js'));GA=window.GempireAttributes;}catch(e){}
const [shard,nSh,mode,secs0]=[+process.argv[2]||0,+process.argv[3]||1,process.argv[4]||'rr',+process.argv[5]||75];
const ROSTER=['quartz','quartz@r_espada','quartz@r_arco','quartz@manoplas','quartz@chicote','amethyst','amethyst@r_machado','jasper','jasper@r_lanca','agate','ruby','topaz','zircon','obsidian','obsidian@r_espada','snowflake_obsidian','lapis','lapis@rebelde','emerald','nephrite','pyrope','hessonite','demantoid','morganite','morganite@r_lanca','aquamarine','aquamarine@r_arco','bismuth@b_martelo','bismuth@b_barricada','peridot','jade','sapphire@nenhuma','sapphire@r_espada:sabre'];
const mk=(e,seed,off)=>{const [c,w0]=e.split('@'),[w,sv]=(w0||'').split(':');const o={caste:c,seed,weapon:w||undefined,swordVar:sv,offcolor:off||undefined};const r=M.rig(o);r.desc=o;if(GA&&!r.fusion){const qz=c==='amethyst'||c==='jasper';try{r.stats=GA.roll(qz?'quartz':c,'B',qz?c:undefined);}catch(e){}}r._e=e+(off?'!off':'');return r;};
const mul=(a,b)=>{const o=new Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];o[i*4+j]=s;}return o;};
const xf=(m,p)=>[0,1,2].map(i=>m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2]+m[12+i]);
let jobs=[];
if(mode==='rr'){for(let i=0;i<ROSTER.length;i++)for(let j=i+1;j<ROSTER.length;j++)jobs.push({A:[ROSTER[i]],B:[ROSTER[j]],seed:i*100+j});}
if(mode==='mirror'){ROSTER.forEach((e,i)=>jobs.push({A:[e],B:[e],seed:i+7}));}
if(mode==='off'){ROSTER.forEach((e,i)=>{jobs.push({A:[e],B:['quartz'],offA:1,seed:i+11});jobs.push({A:[e],B:[e],offA:1,offB:1,seed:i+31});});}
if(mode==='team'){const R=ROSTER;for(let k=0;k<40;k++){const p=n=>Array.from({length:n},(_,j)=>R[(k*7+j*11+n*3)%R.length]);jobs.push({A:p(3),B:[R[(k*5+2)%R.length],R[(k*13+9)%R.length],R[(k*3+17)%R.length]],seed:k+500});}}
jobs=jobs.filter((_,i)=>i%nSh===shard);if(process.env.ONLY)jobs=jobs.filter(J=>J.A.concat(J.B).some(e=>e===process.env.ONLY));
const ISS=[];const issue=(k,d,info)=>ISS.push(Object.assign({k,duel:d},info||{}));
const CLIPS={},WINS={},EV={},DUR=[],HITS={},DMGT={};
const DOWN=new Set(['dodge','slide','bound','hurtHeavy','flinchHeavy','stun','poof','summon','unfuse','land','clash','megastomp','stomp','grab','panic']);
for(const J of jobs){const tag=J.A.join('+')+(J.offA?'!off':'')+' × '+J.B.join('+')+(J.offB?'!off':'');let D,A,B;
 try{A=J.A.map((e,j)=>mk(e,J.seed*3+j,J.offA));B=J.B.map((e,j)=>mk(e,J.seed*3+50+j,J.offB));D=M.duel(A[0],B[0],{seed:J.seed,teamA:A.slice(1),teamB:B.slice(1)});}catch(e){issue('buildErr',tag,{msg:String(e&&e.stack||e).split('\n').slice(0,3).join(' | ')});continue;}
 const F=D.F,N=F.length,st=F.map(()=>({clip:null,since:0,lastHp:100,prev:null,ovl:0,flr:0,col:0}));let lastDmg=0,winner=null,end=null,errs=0;const fps=60,T=secs0;
 for(let i=0;i<=T*fps;i++){const now=i/fps;let ev;const hpB=F.map(f=>f.hp);
  try{ev=D.step(now);}catch(e){issue('stepErr',tag,{t:now.toFixed(2),msg:String(e&&e.stack||e).split('\n').slice(0,3).join(' | ')});errs++;break;}
  const hp0=hpB;for(const e of ev){EV[e.type]=(EV[e.type]||0)+1;if(e.type==='hit'&&F[e.by]&&F[e.who]){const k=F[e.by].rig._e,H2=(HITS[k]=HITS[k]||{}),c=F[e.by].clip||'?';H2[c]=H2[c]||[0,0];H2[c][0]++;H2[c][1]+=Math.max(0,(e._hp0??hp0[e.who])-F[e.who].hp);}if(e.type==='round'&&!winner){winner=e.win;end=now;}}
  if(winner!=null&&now>end+4)break;
  F.forEach((f,j)=>{const S=st[j],nm=f.rig._e;if(!isFinite(f.pos[0])||!isFinite(f.pos[1])||!isFinite(f.hp)||!isFinite(f.yaw))issue('nanState',tag,{who:nm,t:now.toFixed(2),clip:f.clip});
   if(f.hp!==S.lastHp){lastDmg=now;S.lastHp=f.hp;}
   if(f.state==='poof'||f.gone)return;
   const c=f.clip;(CLIPS[nm]=CLIPS[nm]||{})[c]=(CLIPS[nm][c]||0)+1;
   if(c!==S.clip){S.clip=c;S.since=now;}else if(!['idle','walk','stun','bound','block','heat'].includes(c)&&now-S.since>9&&!S.stk){S.stk=1;issue('stuckClip',tag,{who:nm,clip:c,t:now.toFixed(1),state:f.state});}
   if(false&&f.rig.clips&&!f.rig.clips.includes(c)&&!['idle','walk','stun','hurt','hurtHeavy','bound','clash','flinch','flinchHeavy','dodge','block','summon','run','flee'].includes(c)&&!S['mc'+c]){try{const pa=D.poseAt(j,now),a=M.poseMatrices(f.rig,pa.clip,pa.t,pa.o),b=M.poseMatrices(f.rig,'idle',pa.t,pa.o);let df=0;for(const n in a)if(b[n])for(let q=0;q<16;q++)df+=Math.abs(a[n][q]-b[n][q]);if(df<1e-6){S['mc'+c]=1;issue('clipShowsIdle',tag,{who:nm,clip:c,broken:!!f.broken,pc:pa.clip,nw:pa.o.noWeapon,st:f.state,pt:+pa.t.toFixed(2),t:now.toFixed(2)});}}catch(e){}}
   for(let q=j+1;q<N;q++){const g=F[q];if(g.state==='poof'||g.gone)continue;const d=Math.hypot(g.pos[0]-f.pos[0],g.pos[1]-f.pos[1]);if(d<Math.min(f.rig.H,g.rig.H)*.12){S.ovl+=1/fps;if(S.ovl>1.5&&!S['ov'+q]){S['ov'+q]=1;issue('overlap',tag,{who:nm,with:g.rig._e,t:now.toFixed(1),clip:f.clip+'/'+g.clip});}}}
  });
  if(i%4===0)F.forEach((f,j)=>{let pa;try{pa=D.poseAt(j,now);}catch(e){issue('poseAtErr',tag,{who:f.rig._e,msg:String(e).slice(0,150)});return;}if(!pa||f.state==='poof')return;let Mx;
   try{Mx=M.poseMatrices(f.rig,pa.clip,pa.t,pa.o);}catch(e){if(!st[j]['pe'+pa.clip]){st[j]['pe'+pa.clip]=1;issue('poseErr',tag,{who:f.rig._e,clip:pa.clip,msg:String(e).slice(0,150)});}return;}
   const S=st[j],H=f.rig.H,P={};let bad=false;
   for(const n in Mx){const m=Mx[n];if(m.some(v=>!isFinite(v))){bad=true;break;}const pt=f.rig.parts[n];if(!pt||!pt.pivot)continue;const w=xf(m,pt.pivot);P[n]=w;
    if(/^(hips|body|head|leg|shin|foot|arm|fore)/.test(n)&&pa.clip!=='spindash'){const sc=[0,1,2].map(c=>Math.hypot(m[c*4],m[c*4+1],m[c*4+2]));if(sc.some(v=>Math.abs(v-1)>.04)&&!S['sc'+n]){S['sc'+n]=1;issue('scaleShear',tag,{who:f.rig._e,part:n,clip:pa.clip,sc:sc.map(v=>v.toFixed(2)).join(',')});}}}
   if(bad){if(!S.nanp){S.nanp=1;issue('nanPose',tag,{who:f.rig._e,clip:pa.clip,t:pa.t});}return;}
   const lo=Math.min(...['footL','footR','shinL','shinR'].filter(n=>P[n]).map(n=>P[n][1]));if(isFinite(lo)&&lo<-H*.06&&!DOWN.has(pa.clip)){S.flr++;if(S.flr>6&&!S['fl'+pa.clip]){S['fl'+pa.clip]=1;issue('belowFloor',tag,{who:f.rig._e,clip:pa.clip,y:(lo/H).toFixed(2)+'H'});}}else S.flr=0;
   if(P.head&&P.head[1]<H*.25&&!DOWN.has(pa.clip)&&!['hurt'].includes(pa.clip)&&!S['cl'+pa.clip]){S['cl'+pa.clip]=1;issue('headLow',tag,{who:f.rig._e,clip:pa.clip,y:(P.head[1]/H).toFixed(2)+'H'});}
   if(S.prev&&S.prevClip===pa.clip){for(const n of ['head','foreL','foreR','footL','footR']){if(!P[n]||!S.prev[n])continue;const d=Math.hypot(P[n][0]-S.prev[n][0],P[n][1]-S.prev[n][1],P[n][2]-S.prev[n][2]);if(false&&!S['pop'+pa.clip+n]){S['pop'+pa.clip+n]=1;issue('pop',tag,{who:f.rig._e,clip:pa.clip,part:n,d:(d/H).toFixed(2)+'H/4f',t:now.toFixed(2)});}}}
   S.prev=P;S.prevClip=pa.clip;
   if(i%60===0){try{D.puffs(now);D.props&&D.props(now);D.walls(now);}catch(e){issue('fxErr',tag,{msg:String(e).slice(0,150)});}}});
  if(winner==null&&now-lastDmg>25&&!J.imp){J.imp=1;issue('impasse',tag,{t:now.toFixed(0),clips:F.map(f=>f.rig._e+':'+f.clip).join(' ')});}
 }
 const wn=winner==null?'none':winner===0?'A':'B';(WINS[tag]=wn);DUR.push([tag,end==null?null:+end.toFixed(1)]);
}
require('fs').writeFileSync(`out_${mode}_${shard}.json`,JSON.stringify({ISS,CLIPS,WINS,EV,DUR,HITS,ROSTER,RIGCLIPS:Object.fromEntries(ROSTER.map(e=>{try{return [e,mk(e,1).clips||[]];}catch(x){return [e,[]];}}))}));
console.log('done',shard,jobs.length,ISS.length);

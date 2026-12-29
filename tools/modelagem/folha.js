// Folha de modelo: desenha uma Gem em várias vistas, na malha, nos pesos das juntas e em poses de teste de deformação.
// Abre direto no navegador (tools/modelagem/folha.html?caste=quartz&seed=folha1&skin=1) ou pela captura automática
// (tools/modelagem/capturar.js), que salva a folha com e sem as juntas contínuas para comparar.
(function(){
'use strict';
const M=window.GempireModels,L=window.GempireLook,Q=new URLSearchParams(location.search);
const W=420,HH=480;
const cv=document.createElement('canvas');cv.width=W;cv.height=HH;
const gl=cv.getContext('webgl',{antialias:true,preserveDrawingBuffer:true,alpha:false});
// ---- matrizes
const mul=(a,b)=>{const o=new Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];o[i*4+j]=s;}return o;};
const persp=(f,a,n,fa)=>{const t=1/Math.tan(f/2);return [t/a,0,0,0,0,t,0,0,0,0,(fa+n)/(n-fa),-1,0,0,2*fa*n/(n-fa),0];};
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nz=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l);};
const look=(e,t)=>{const f=nz(sub(t,e)),s=nz(cr(f,[0,1,0])),u=cr(s,f);return [s[0],u[0],-f[0],0,s[1],u[1],-f[1],0,s[2],u[2],-f[2],0,-(s[0]*e[0]+s[1]*e[1]+s[2]*e[2]),-(u[0]*e[0]+u[1]*e[1]+u[2]*e[2]),f[0]*e[0]+f[1]*e[1]+f[2]*e[2],1];};
// ---- shaders (mesma luz do jogo)
const VS='attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;attribute float aE;uniform mat4 uVP;uniform mat4 uM;varying vec3 vN;varying vec3 vC;varying vec3 vW;varying float vE;varying vec2 vJ;'+(M.SKIN_VS||'attribute vec2 aJ;uniform mat4 uJ[4];mat4 gSkin(mat4 m){return m+mat4(0.0)*aJ.x;}')+
  'void main(){mat4 Mx=gSkin(uM);vec4 w=Mx*vec4(aP,1.0);vW=w.xyz;vN=mat3(Mx)*aN;vC=aC;vE=aE;vJ=aJ;gl_Position=uVP*w;}';
const FS='precision mediump float;varying vec3 vN;varying vec3 vC;varying vec3 vW;varying float vE;varying vec2 vJ;uniform vec3 uEye;uniform float uMode;uniform vec3 uLine;'+L.GLSL+
  'void main(){if(uMode>1.5){gl_FragColor=vec4(uLine,1.0);return;}vec3 n=normalize(vN);vec3 V=normalize(uEye-vW);if(dot(n,V)<0.0)n=-n;vec3 c=vC;'+
  'if(uMode>0.5){float k=vJ.x;vec3 h=k<0.5?vec3(1.0,0.3,0.35):k<1.5?vec3(0.3,0.8,1.0):k<2.5?vec3(1.0,0.85,0.25):vec3(0.5,1.0,0.45);c=mix(vec3(0.5),h,clamp(vJ.y*1.6,0.0,1.0));}'+
  'vec3 Lk=normalize(vec3(-0.5,0.75,0.6));float hemi=0.5+0.5*n.y;vec3 amb=mix(vec3(0.3,0.27,0.42),vec3(0.6,0.57,0.7),hemi);float ndl=dot(n,Lk);'+
  'vec3 col=gLit(c,amb,vec3(0.78,0.74,0.7),ndl,vec3(0.6,0.5,1.0))+c*max(dot(n,normalize(vec3(0.7,0.2,-0.6))),0.0)*vec3(0.25,0.27,0.4);'+
  'vec3 H=normalize(Lk+V);col+=smoothstep(0.3,0.75,pow(max(dot(n,H),0.0),30.0))*0.22*gK(ndl);col+=gRim(n,V,vec3(0.6,0.55,0.9),hemi)*0.25;col=mix(col,gEmit(c,n,V),clamp(vE,0.0,1.0));gl_FragColor=vec4(gGrade(col),1.0);}';
const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o;};
const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);
const u={},a={};for(let i=0;i<gl.getProgramParameter(pr,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(pr,i).name;u[n]=gl.getUniformLocation(pr,n);}
for(let i=0;i<gl.getProgramParameter(pr,gl.ACTIVE_ATTRIBUTES);i++){const n=gl.getActiveAttrib(pr,i).name;a[n]=gl.getAttribLocation(pr,n);}
const buf=d=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d instanceof Float32Array?d:new Float32Array(d),gl.STATIC_DRAW);return b;};
// ---- poses de teste (ângulos em radianos; parte ausente = repouso)
const POSES=H=>({
  'braços elevados':{armL:{rz:2.45},armR:{rz:-2.45},foreL:{rz:.25},foreR:{rz:-.25}},
  'braços cruzados':{armL:{rx:-1.05,rz:-.55,ry:-.2},armR:{rx:-1.05,rz:.55,ry:.2},foreL:{rx:-.2,ry:-1.75},foreR:{rx:-.25,ry:1.75}},
  'cotovelos flexionados':{armL:{rx:-.35,rz:.25},armR:{rx:-.35,rz:-.25},foreL:{rx:-2.1},foreR:{rx:-2.1}},
  'pernas flexionadas':{legL:{rx:-1.25},shinL:{rx:1.9},footL:{rx:-.5},legR:{rx:.45},shinR:{rx:.9}},
  'agachamento':{hips:{t:[0,-H*.17,0],rx:.25},body:{rx:.35},legL:{rx:-1.7,rz:-.25},legR:{rx:-1.7,rz:.25},shinL:{rx:2.2},shinR:{rx:2.2},footL:{rx:-.55},footR:{rx:-.55},armL:{rx:-1.1},armR:{rx:-1.1}},
  'torção do tronco':{body:{ry:.75,rz:.08},head:{ry:-.3},armL:{rx:.45},armR:{rx:-.6}},
  'movimento de cabeça':{head:{ry:.85,rx:.32,rz:.18}},
});
function rigFor(caste,seed,raw){if(Q.get('sc')!=null&&M.SCULPT){const L=Q.get('sc').split(',');['hair','face','neck'].forEach(k=>M.SCULPT[k]=L.includes(k));}const hv=Q.get('hair'),bd=Q.get('body');const r=M.rig(Object.assign({caste,seed,weapon:'nenhuma',noSculpt:!!raw},hv?{hairVar:hv}:{},bd?{body:bd}:{},Q.get('style')?{style:Q.get('style'),color:Q.get('color')||'#f3e27a',color2:Q.get('color2')||'#fff4b0'}:{}));r.desc={caste,seed};return r;}
function upload(rig,skin){const B={},jw=skin&&M.joints?M.joints(rig):null;for(const n in rig.parts){const d0=rig.parts[n].data;if(!d0||!d0.length)continue;const d=d0 instanceof Float32Array?d0:new Float32Array(d0);const o={b:buf(d),n:d.length/10,J:jw&&jw[n]?{b:buf(jw[n].J),nb:jw[n].nb}:null};
    // arestas (malha): cada triângulo vira 3 segmentos
    const E=new Float32Array(d.length*2),EJ=jw&&jw[n]?new Float32Array(d.length/10*4):null;for(let t=0;t<d.length/30;t++)for(let k=0;k<3;k++){const i0=t*3+k,i1=t*3+(k+1)%3,q=(t*3+k)*2;E.set(d.subarray(i0*10,i0*10+10),q*10);E.set(d.subarray(i1*10,i1*10+10),(q+1)*10);if(EJ){EJ.set(jw[n].J.subarray(i0*2,i0*2+2),q*2);EJ.set(jw[n].J.subarray(i1*2,i1*2+2),(q+1)*2);}}
    o.e=buf(E);o.en=E.length/10;o.eJ=EJ?buf(EJ):null;B[n]=o;}return B;}
function draw(rig,B,P,cam,mode){const H=rig.H;gl.viewport(0,0,W,HH);gl.clearColor(.075,.06,.11,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.useProgram(pr);
  const base=M.poseOf(rig,'idle',0,{}),hid={};for(const k in base)if(base[k]&&base[k].s!=null&&base[k].s<.01)hid[k]=base[k];// partes escondidas no repouso (ex.: a bola do Quartzo)
  const PM=P&&P.__pm?P.__pm:M.poseMatrices(rig,'idle',0,{xfrom:Object.assign({},hid,P||{}),xk:0});
  if(cam.focus&&!rig.parts[cam.focus])cam=Object.assign({},cam,{focus:rig.parts.body?'body':null});
  if(cam.focus){const pt=rig.parts[cam.focus],m=PM[cam.focus],v=pt.pivot;const T=[m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12],m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13],m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]];let sc=1;if(cam.fo){const d=pt.data;let top=-1e9;for(let i=1;i<d.length;i+=10)top=Math.max(top,d[i]);const sp=Math.max(.05,top-v[1]);T[1]+=cam.fo[1]*sp;sc=sp/(H*.16);}cam=Object.assign({},cam,{t:T,d:cam.d*(cam.fo?Math.min(2.2,Math.max(.45,sc)):1)});}
  const eye=[cam.t[0]+Math.sin(cam.yaw)*Math.cos(cam.pitch)*cam.d,cam.t[1]+Math.sin(cam.pitch)*cam.d,cam.t[2]+Math.cos(cam.yaw)*Math.cos(cam.pitch)*cam.d],VP=mul(persp(cam.fov||.5,W/HH,.01,50),look(eye,cam.t));
  gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform3fv(u.uEye,eye);
  const pass=(lines)=>{for(const n in B){if(rig.parts[n].alpha)continue;const o=B[n],J=lines?o.eJ:o.J&&o.J.b;
    if(o.J&&J){gl.bindBuffer(gl.ARRAY_BUFFER,J);gl.enableVertexAttribArray(a.aJ);gl.vertexAttribPointer(a.aJ,2,gl.FLOAT,false,8,0);const F=new Float32Array(64);o.J.nb.forEach((m,k)=>PM[m]&&F.set(PM[m],k*16));gl.uniformMatrix4fv(u['uJ[0]'],false,F);}
    else{gl.disableVertexAttribArray(a.aJ);gl.vertexAttrib2f(a.aJ,0,0);}
    gl.bindBuffer(gl.ARRAY_BUFFER,lines?o.e:o.b);[['aP',3,0],['aN',3,12],['aC',3,24],['aE',1,36]].forEach(([k,s,off])=>{gl.enableVertexAttribArray(a[k]);gl.vertexAttribPointer(a[k],s,gl.FLOAT,false,40,off);});
    gl.uniformMatrix4fv(u.uM,false,PM[n]);gl.drawArrays(lines?gl.LINES:gl.TRIANGLES,0,lines?o.en:o.n);}};
  gl.uniform1f(u.uMode,mode==='pesos'?1:0);if(mode==='malha'){gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1);}pass(false);gl.disable(gl.POLYGON_OFFSET_FILL);
  if(mode==='malha'){gl.uniform1f(u.uMode,2);gl.uniform3fv(u.uLine,[.12,.08,.2]);pass(true);}}
function cell(title,fn){const d=document.createElement('div');d.className='cell';const c=document.createElement('canvas');c.width=W;c.height=HH;d.appendChild(c);const b=document.createElement('b');b.textContent=title;d.appendChild(b);document.getElementById('grid').appendChild(d);fn();c.getContext('2d').drawImage(cv,0,0);}
function sheet(){const caste=document.getElementById('caste').value,seed=document.getElementById('seed').value,skin=document.getElementById('skin').checked;document.getElementById('grid').innerHTML='';
  const rig=rigFor(caste,seed,!skin),H=rig.H,B=upload(rig,skin),PS=POSES(H),body={t:[0,H*.52,0],d:H*2.35,pitch:.05},face={focus:'head',fo:[0,.5,0],d:H*.55,pitch:.03},hair={focus:'head',fo:[0,.4,0],d:H*.9,pitch:.35};
  const views=[['frente',{},Object.assign({yaw:0},body)],['lado',{},Object.assign({yaw:Math.PI/2},body)],['costas',{},Object.assign({yaw:Math.PI},body)],['três quartos',{},Object.assign({yaw:.65},body)],
    ['rosto',{},Object.assign({yaw:.18},face)],['cabelo',{},Object.assign({yaw:2.4},hair)],['mão',{},{yaw:1.25,t:[H*.23,H*.4,H*.02],d:H*.42,pitch:.1}],['pé',{},{yaw:.9,t:[H*.076,H*.06,H*.03],d:H*.45,pitch:.25}],['malha','malha',Object.assign({yaw:.5},body)],['juntas (pesos)','pesos',Object.assign({yaw:.5},body)]];
  views.forEach(([t,m,c])=>cell(t,()=>draw(rig,B,{},c,typeof m==='string'?m:null)));
  // closes das juntas (onde costumam aparecer linhas de encaixe)
  [['close: ombro (braço elevado)',PS['braços elevados'],{yaw:.9,focus:'armL',d:H*.75,pitch:.15}],['close: cotovelo',PS['cotovelos flexionados'],{yaw:1.3,focus:'foreL',d:H*.7,pitch:.05}],
   ['close: joelho',PS['pernas flexionadas'],{yaw:1.3,focus:'shinL',d:H*.75,pitch:.1}],['close: pescoço',{},{yaw:.6,focus:'head',d:H*.6,pitch:.12}],
   ['close: quadril',PS['agachamento'],{yaw:.9,focus:'legL',d:H*.8,pitch:.1}],['close: ombros (frente)',{},{yaw:0,focus:'head',d:H*.8,pitch:.08}],['close: ombros (3/4 costas)',{},{yaw:2.4,focus:'head',d:H*.8,pitch:.12}],['close: cintura (torção)',PS['torção do tronco'],{yaw:.4,focus:'body',d:H*.75,pitch:.05}]].forEach(([t,P,c])=>cell(t,()=>draw(rig,B,P,c,null)));
  const dc=k=>Object.assign({yaw:k==='braços cruzados'?.35:k==='agachamento'||k==='pernas flexionadas'?1.05:.55},body,k==='movimento de cabeça'?{t:[0,H*.78,0],d:H*1.1,pitch:.05}:{});
  Object.entries(PS).forEach(([k,P])=>cell(k,()=>draw(rig,B,P,dc(k),null)));
  cell('andando',()=>draw2(rig,B,'walk',.3,Object.assign({yaw:1.0},body)));
  document.getElementById('info').textContent=(rig.variantName||caste)+' · '+Object.values(rig.parts).reduce((s,p)=>s+(p.data?p.data.length/30:0),0).toFixed(0)+' triângulos'+(skin?' · juntas contínuas':' · peças rígidas');
  document.body.dataset.ready='1';}
function draw2(rig,B,clip,t,cam){const P=M.poseOf(rig,clip,t,{freq:1.2});draw(rig,B,P,cam,null);}
const sel=document.getElementById('caste');['universal','diamond','quartz','ruby','agate','amethyst','jasper','pearl','sapphire','lapis','peridot','zircon','bismuth','aquamarine','morganite','pyrope','hessonite','obsidian','nephrite','emerald','topaz','jade'].forEach(c=>{const o=document.createElement('option');o.value=o.textContent=c;sel.appendChild(o);});
if(Q.get('caste'))sel.value=Q.get('caste');if(Q.get('seed'))document.getElementById('seed').value=Q.get('seed');if(Q.get('skin')==='0')document.getElementById('skin').checked=false;
// a folha força as juntas para qualquer casta escolhida (no jogo, só as castas ligadas em SKIN.on)
if(M.SKIN)M.SKIN.all=true;
document.getElementById('go').onclick=sheet;sheet();
})();

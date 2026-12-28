/* =========================================================================
 * GEMPIRE · Globo 3D (WebGL)
 *
 * O planeta é uma esfera 3D com uma única textura (superfície da arte
 * procedural + cobertura das Gems e dos rebeldes). Toda a degradação é
 * geometria, nada é desenhado em 2D:
 *  - A crosta é dividida em placas irregulares (Voronoi deformado sobre uma
 *    esfera geodésica). Cada placa é um bloco com espessura: face de cima com
 *    a textura, paredes de rocha em camadas e face de baixo. Por baixo há um
 *    corpo de rocha maciço, então o planeta nunca parece oco.
 *  - Física de fratura por impacto: cada planeta tem um epicentro (às vezes um
 *    segundo, menor). As placas são pequenas perto dele e grandes longe, em
 *    anéis concêntricos com trincas radiais, como rocha quebrada de verdade.
 *  - Degradação (estágios 0–4, contínuos): a frente de fratura se espalha a
 *    partir do epicentro. Dentro dela as placas assentam (fissuras finas); as
 *    próximas da cratera giram numa dobradiça na borda de fora e mergulham
 *    para o buraco; as da cratera caem para dentro, mostrando a espessura.
 *  - Esgotamento: mais placas afundadas dentro da área fraturada.
 *  - Fragmentação: a cratera engole o planeta, tudo cede para dentro.
 *  - Desgaste: com o consumo da colônia, as cores se apagam e o planeta
 *    escurece (gloom).
 *  - Destroços em órbita são pedras 3D.
 *  - Na Gênese, a luz da nova Diamante brilha por dentro, vista pelos vãos.
 * Sem WebGL, draw() devolve false e o jogo desenha a esfera 2D sem dano.
 * ========================================================================= */
(function(){
    'use strict';
    // Vértice: posição(3) normal(3) centro da placa(3) sorte(1) tipo(1) direção da textura(3) centro do pedaço(3) sorte do pedaço(1).
    const STRIDE=18,RIN=.9,BODY=.895,LEVEL=5;
    const VS='attribute vec3 aPos;attribute vec3 aNrm;attribute vec3 aCent;attribute float aRand;attribute float aKind;attribute vec3 aDir;attribute vec3 aSub;attribute float aSubR;'+
        'uniform mat3 uRot;uniform float uView;uniform float uSink;uniform float uSinkFrac;uniform vec3 uE1;uniform vec3 uE2;uniform float uE2K;uniform float uFront;uniform float uCrater;uniform float uCollapse;'+
        'varying vec3 vDir;varying vec3 vN;varying float vKind;varying float vRad;varying float vR;varying vec3 vP;'+
        'vec3 rotAx(vec3 v,vec3 a,float t){float c=cos(t),s=sin(t);return v*c+cross(a,v)*s+a*dot(a,v)*(1.0-c);}'+
        'void main(){vec3 p=aPos;vec3 n=aNrm;vRad=length(aPos);vKind=aKind;vDir=aDir;vP=aPos;'+
        'if(aKind<2.5&&(uFront>0.0||uCollapse>0.0)){vec3 c=aCent;float r=aRand;float r2=fract(r*7.13+0.31);float r3=fract(r*3.71+0.17);'+
        // Distância angular ao epicentro mais próximo (o segundo é menor: distância escalada).
        'float d1=acos(clamp(dot(c,uE1),-1.0,1.0));float d2=uE2K>0.0?acos(clamp(dot(c,uE2),-1.0,1.0))/uE2K:9.0;'+
        'vec3 E=d1<=d2?uE1:uE2;float d=min(d1,d2);float jag=(r-0.5)*0.22;'+
        // Zona fraturada: assentamento diferencial (fissuras finas).
        'float inF=clamp((uFront-d+jag)/0.22,0.0,1.0);'+
        'float sink=inF*(0.006+r*0.016);'+
        'if(r2<uSinkFrac)sink+=inF*uSink*(0.5+r3);'+
        // Dobradiça: perto da cratera a placa gira na borda de fora e mergulha para o buraco.
        'float near=inF*clamp(1.0-(d-uCrater)/0.8,0.0,1.0);float ang=near*near*(0.08+r*0.2);'+
        // Cratera: decidida por PEDAÇO (a borda corta as placas); cada pedaço cai à sua profundidade, mais fundo no centro (abismo).
        'float s1=acos(clamp(dot(aSub,uE1),-1.0,1.0));float s2=uE2K>0.0?acos(clamp(dot(aSub,uE2),-1.0,1.0))/uE2K:9.0;float ds=min(s1,s2);'+
        'float sr=aSubR;float inC=clamp((uCrater-ds+(sr-0.5)*0.2)/0.1,0.0,1.0);float deep=clamp(uCrater-ds,0.0,1.2);'+
        'sink+=inC*(0.08+sr*0.16+deep*0.22);ang+=inC*(fract(sr*5.31)-0.5)*0.22;'+
        'sink+=uCollapse*(0.06+r*0.08);'+
        'vec3 t=E-c*dot(E,c);float tl=length(t);vec3 tn=tl>0.0001?t/tl:vec3(1.0,0.0,0.0);'+
        'vec3 ax=normalize(cross(c,tn)+vec3(0.00001));float sz=min(0.6,0.05+0.33*d);vec3 pc=normalize(c-tn*sz);'+
        'p=rotAx(p-pc,ax,ang)+pc;n=rotAx(n,ax,ang);p*=1.0-min(sink,0.62);}'+
        // Da convenção da textura (linha 0 = sul) para a vista, sem espelhar.
        'vR=length(p);vec3 q=uRot*vec3(p.x,-p.y,-p.z);vN=uRot*vec3(n.x,-n.y,-n.z);'+
        'gl_Position=vec4(q.xy*uView,-q.z*0.2,1.0);}';
    const FS='#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n'+window.GempireLook.GLSL+'uniform sampler2D uTex;uniform sampler2D uClouds;uniform float uCloudShift;uniform float uHasClouds;uniform float uGloom;uniform float uRimK;'+
        'uniform float uSurf;uniform vec3 uRim;uniform vec3 uCloudCol;uniform vec3 uShadow;uniform vec3 uRock;uniform vec3 uCrust;uniform vec3 uMantle;uniform vec3 uDeep;uniform vec3 uLava;uniform float uLavaK;uniform vec3 uGlow;uniform float uGlowK;uniform float uTime;'+
        'varying vec3 vDir;varying vec3 vN;varying float vKind;varying float vRad;varying float vR;varying vec3 vP;'+
        'float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}'+
        'float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);'+
        'return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}'+
        'float rockN(vec3 p){return vn(p*14.0)*0.68+vn(p*37.0)*0.32;}'+
        // Camadas geológicas: crosta, manto e camada profunda (fronteiras irregulares pelo ruído).
        'vec3 strata(float rad,float rn){float q=rad+(rn-0.5)*0.07;return mix(mix(uDeep,uMantle,smoothstep(0.5,0.58,q)),uCrust,smoothstep(0.76,0.84,q));}'+
        'vec2 uvOf(vec3 d){d=normalize(d);return vec2(atan(d.x,d.z)/6.2831853+0.5,asin(clamp(d.y,-1.0,1.0))/3.14159265+0.5);}'+
        'vec3 gloom(vec3 c){float l=dot(c,vec3(0.3,0.59,0.11));return mix(c,vec3(l)*vec3(0.86,0.84,0.95),min(1.0,uGloom*1.05))*(1.0-uGloom*0.45);}'+
        'void main(){vec3 n=normalize(vN);if(n.z<0.0)n=-n;vec3 col;vec3 em=vec3(0.0);float pulse=0.75+0.25*sin(uTime*0.005);'+
        'float heat=0.0;'+
        'if(vKind>3.5){float rn=rockN(vP);col=uDeep*(0.6+0.5*rn);heat=0.9;em=uGlow*uGlowK*pulse;}'+
        'else if(vKind>2.5){col=uCrust*0.95;}'+
        'else if(vKind>1.5){float t=clamp((vRad-0.3)/0.7,0.0,1.0);float rn=rockN(vP);col=strata(vRad,rn)*(0.68+0.6*rn);'+
        'float crev=1.0-smoothstep(0.26,0.4,rn);col*=1.0-crev*0.45;heat=crev*0.75+(1.0-smoothstep(0.35,0.7,vRad))*0.6;'+
        'em=uGlow*uGlowK*(1.0-t)*0.7*pulse;}'+
        'else if(vKind>0.5){float rn=rockN(vP);col=strata(vRad,rn)*0.8*(0.7+0.6*rn);heat=(1.0-smoothstep(0.3,0.6,vRad))*0.7;em=uGlow*uGlowK*0.45*pulse;}'+
        'else{vec2 uv=uvOf(vDir);col=texture2D(uTex,uv).rgb;'+
        'if(uHasClouds>0.5){float cl=texture2D(uClouds,vec2(uv.x+uCloudShift,uv.y)).r;col=mix(col,uCloudCol,cl*0.8*(1.0-uGloom*0.6));}}'+
        'col=gloom(col);'+
        'vec3 L=normalize(vec3(-0.55,0.55,0.65));float d=dot(n,L);float lit=smoothstep(-0.25,0.5,d);float band=floor(lit*3.0+0.5)/3.0;lit=mix(lit,band,0.3);'+
        'if(vKind>0.5&&vKind<2.5)lit=mix(0.58,lit,0.25);'+'vec3 tnt=clamp(mix(vec3(0.55,0.48,1.0),uShadow*1.8+0.25,0.45),0.0,1.0);vec3 shaded=mix(gShadow(col,tnt)*0.27+uShadow*0.09,col,lit);'+'if(vKind<2.5||vKind>3.5)shaded*=mix(0.34,1.0,smoothstep(uSurf-0.48,uSurf-0.015,vR));'+
        'if(vKind<0.5){shaded+=vec3(pow(max(dot(reflect(-L,n),vec3(0.0,0.0,1.0)),0.0),24.0)*0.16*(1.0-uGloom));'+
        'float rim=pow(1.0-max(n.z,0.0),2.6);shaded=mix(shaded,uRim,rim*0.55*uRimK);}'+
        'if(vKind<2.5||vKind>3.5)heat+=(1.0-smoothstep(0.45,uSurf-0.1,vR))*0.75;heat=min(heat,1.2);'+
        'gl_FragColor=vec4(gGrade(shaded)+em+uLava*uLavaK*heat*(0.8+0.2*pulse),1.0);}';
    let gl=null,canvas=null,prog=null,ok=null,loc={},blackTex=null,body=null,rockBuf=null,rockBase=null;
    const texCache=new Map(),geoCache=new Map();
    // ------------------------------------------------------------ geometria
    function icosphere(level){
        const t=(1+Math.sqrt(5))/2;
        let V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(v=>{const m=Math.hypot(...v);return v.map(x=>x/m);});
        let F=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
        for(let l=0;l<level;l++){
            const cache=new Map(),NF=[];
            const mid=(a,b)=>{const k=a<b?a+'_'+b:b+'_'+a;let i=cache.get(k);if(i!==undefined)return i;const p=V[a],q=V[b],m=[(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2],h=Math.hypot(...m);i=V.length;V.push(m.map(x=>x/h));cache.set(k,i);return i;};
            F.forEach(([a,b,c])=>{const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);NF.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]);});
            F=NF;
        }
        return {V,F};
    }
    let ICO=null;
    const Z3=[0,0,0];
    const push=(a,p,n,c,r,k,d,s,sr)=>{s=s||Z3;a.push(p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2],r,k,d[0],d[1],d[2],s[0],s[1],s[2],sr||0);};
    const sc=(p,k)=>[p[0]*k,p[1]*k,p[2]*k];
    function rngOf(seed){let s=(seed>>>0)||1;return ()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
    function smoothBorders(V,F,plateOf){
        const n=V.length,P=V.map(v=>v.slice()),adj=Array.from({length:n},()=>new Set()),bAdj=Array.from({length:n},()=>new Set()),vp=Array.from({length:n},()=>new Set()),ef=new Map();
        F.forEach((f,fi)=>{for(let k=0;k<3;k++){const x=f[k],y=f[(k+1)%3];adj[x].add(y);adj[y].add(x);vp[x].add(plateOf[fi]);const key=x<y?x*65536+y:y*65536+x;const e=ef.get(key);if(e)e.push(fi);else ef.set(key,[fi]);}});
        ef.forEach((fs,key)=>{if(fs.length===2&&plateOf[fs[0]]!==plateOf[fs[1]]){const x=Math.floor(key/65536),y=key%65536;bAdj[x].add(y);bAdj[y].add(x);}});
        const onB=i=>bAdj[i].size>0,free=i=>bAdj[i].size===2&&vp[i].size===2;
        const relax=(ok,nb,w,passes)=>{for(let it=0;it<passes;it++){const Q=P.map(v=>v.slice());for(let i=0;i<n;i++){if(!ok(i))continue;const N=nb(i);if(!N.size)continue;let x=0,y=0,z=0;N.forEach(j=>{x+=P[j][0];y+=P[j][1];z+=P[j][2];});
            const m=N.size,q=[P[i][0]*(1-w)+x/m*w,P[i][1]*(1-w)+y/m*w,P[i][2]*(1-w)+z/m*w],h=Math.hypot(...q)||1;Q[i]=q.map(v=>v/h);}for(let i=0;i<n;i++)P[i]=Q[i];}};
        relax(free,i=>bAdj[i],.5,3);
        relax(i=>!onB(i),i=>adj[i],.5,3);
        return P;
    }
    // Epicentros de impacto (dependem só da semente).
    const epiCache=new Map();
    function epicenters(seed){let e=epiCache.get(seed);if(e)return e;const R=rngOf(Math.imul(seed^0x5bd1e995,2246822519)+3);
        const dir=()=>{const z=R()*2-1,a=R()*6.283,q=Math.sqrt(1-z*z);return [Math.cos(a)*q,z,Math.sin(a)*q];};
        const E1=dir();let E2=dir();for(let i=0;i<8;i++){const c=E1[0]*E2[0]+E1[1]*E2[1]+E1[2]*E2[2];if(c<.2)break;E2=dir();}
        e={E1,E2,E2K:R()<.5?.6:0};epiCache.set(seed,e);return e;}
    // Placas do planeta (dependem só da semente): blocos com espessura e paredes onde a vizinha é outra placa.
    // Interior por bioma: cor da crosta, do manto e da camada profunda, e o brilho do núcleo (lava, gelo...).
    const BIOME={
        rocky:{crust:[132,100,84],mantle:[150,84,56],deep:[160,70,42],lava:[255,110,40],lavaK:.28},
        volcanic:{crust:[64,50,52],mantle:[86,44,36],deep:[110,40,22],lava:[255,118,28],lavaK:1},
        icy:{crust:[205,222,238],mantle:[140,178,212],deep:[78,118,170],lava:[130,220,255],lavaK:.4},
        oceanic:{crust:[118,110,100],mantle:[132,100,76],deep:[150,84,50],lava:[255,140,60],lavaK:.3},
        organic:{crust:[118,100,74],mantle:[134,94,62],deep:[155,80,45],lava:[255,130,50],lavaK:.3}};
    // Tamanho do mundo: pequeno = crosta grossa e poucos blocos grandes; gigante = crosta fina e muitos fragmentos menores.
    const SIZE=[{ring:1.85,d0:.24,far:8,subs:110,rin:.2,rinR:.16},{ring:1.55,d0:.17,far:12,subs:170,rin:.32,rinR:.22},{ring:1.4,d0:.13,far:18,subs:190,rin:.5,rinR:.2}];
    const sizeClass=r=>{r=Number(r)||25;return r>=31?2:r>=21?1:0;};
    function plateGeometry(seed,cls){
        cls=cls==null?1:cls;const SZ=SIZE[cls],PLATES=SZ.far,SUBS=SZ.subs,gkey=seed+'|'+cls;
        let g=geoCache.get(gkey);if(g)return g;
        if(!ICO)ICO=icosphere(LEVEL);
        const {V,F}=ICO,R=rngOf(Math.imul(seed,2654435761)+17),ph=[R()*6,R()*6];
        const {E1,E2,E2K}=epicenters(seed);
        const ang=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2])));
        // Ponto a distância angular d do epicentro E, na direção (azimute) th.
        const around=(E,d,th)=>{const u=Math.abs(E[1])<.9?[0,1,0]:[1,0,0];let x=[E[1]*u[2]-E[2]*u[1],E[2]*u[0]-E[0]*u[2],E[0]*u[1]-E[1]*u[0]];const xm=Math.hypot(...x);x=x.map(v=>v/xm);
            const y=[E[1]*x[2]-E[2]*x[1],E[2]*x[0]-E[0]*x[2],E[0]*x[1]-E[1]*x[0]];const cd=Math.cos(d),sd=Math.sin(d),ct=Math.cos(th),st=Math.sin(th);
            return [E[0]*cd+(x[0]*ct+y[0]*st)*sd,E[1]*cd+(x[1]*ct+y[1]*st)*sd,E[2]*cd+(x[2]*ct+y[2]*st)*sd];};
        // Anéis concêntricos com placas cada vez maiores: trincas radiais + concêntricas.
        const seeds=[E1.slice()];
        const rings=(E,scale,maxD)=>{for(let d=SZ.d0;d*scale<maxD;d*=SZ.ring){const n=5+Math.floor(R()*3),off=R()*6.283;
            for(let j=0;j<n;j++)seeds.push(around(E,Math.min(3,d*scale*(.82+R()*.36)),off+(j+(R()-.5)*.55)*6.283/n));}};
        rings(E1,1,1.6);if(E2K>0){seeds.push(E2.slice());rings(E2,E2K,.9);}
        // Longe dos epicentros, poucas placas grandes.
        for(let i=0;i<PLATES;i++){const y=1-2*(i+.5)/PLATES,rr=Math.sqrt(1-y*y),th=i*2.399963+R()*.9;const p=[Math.cos(th)*rr,y,Math.sin(th)*rr];
            if(ang(p,E1)>1.75&&(!E2K||ang(p,E2)>1.0))seeds.push(p);}
        const warp=c=>{const w=(a,b,f)=>Math.sin(a*f+ph[0])*Math.cos(b*f*1.13+ph[1]);const d=Math.min(ang(c,E1),E2K?ang(c,E2)/E2K:9),A=.25+Math.min(1,d)*.75;
            return [c[0]+A*(.07*w(c[1],c[2],5.1)+.05*w(c[2],c[1],11.3))+.022*w(c[1],c[0],23),c[1]+A*(.07*w(c[2],c[0],5.4)+.05*w(c[0],c[2],10.7))+.022*w(c[2],c[1],26),c[2]+A*(.07*w(c[0],c[1],4.9)+.05*w(c[1],c[0],11.9))+.022*w(c[0],c[2],21)];};
        const plateOf=F.map(([a,b,c])=>{const m=[(V[a][0]+V[b][0]+V[c][0])/3,(V[a][1]+V[b][1]+V[c][1])/3,(V[a][2]+V[b][2]+V[c][2])/3],w=warp(m);let best=0,bv=-9;
            seeds.forEach((s,i)=>{const d=w[0]*s[0]+w[1]*s[1]+w[2]*s[2];if(d>bv){bv=d;best=i;}});return best;});
        // Bordas suaves: a malha geodésica deixa as fronteiras em zigue-zague (parece feito de cubos).
        // Os vértices ao longo de cada trinca deslizam para a média dos vizinhos da mesma trinca (junções ficam presas),
        // e depois a malha em volta relaxa um pouco para acompanhar.
        // Pedaços menores dentro das placas: quando caem na cratera, cada um cai de um jeito (escombros, não um bloco inteiro).
        const subs=[];for(let i=0;i<SUBS;i++){const y=1-2*(i+.5)/SUBS,rr=Math.sqrt(1-y*y),th=i*2.399963;const p=[Math.cos(th)*rr+(R()-.5)*.12,y+(R()-.5)*.12,Math.sin(th)*rr+(R()-.5)*.12],m=Math.hypot(...p);subs.push(p.map(v=>v/m));}
        const subOf=F.map(([a,b,c])=>{const m=[(V[a][0]+V[b][0]+V[c][0])/3,(V[a][1]+V[b][1]+V[c][1])/3,(V[a][2]+V[b][2]+V[c][2])/3],w=warp(m.map((v,i)=>v+.03*Math.sin(m[(i+1)%3]*17+ph[1])));let best=0,bv=-9;
            subs.forEach((s,i)=>{const d=w[0]*s[0]+w[1]*s[1]+w[2]*s[2];if(d>bv){bv=d;best=i;}});return best;});
        const pieceOf=plateOf.map((p,fi)=>p*1024+subOf[fi]);
        const subR=subs.map((_,i)=>{let h=Math.imul(i+3+(seed%6007),2654435761)>>>0;h=(h^(h>>>16))>>>0;return (h%1000)/1000;});
        const VS=smoothBorders(V,F,pieceOf);
        const rand=seeds.map((_,i)=>{let h=Math.imul(i+1+(seed%9973),2654435761)>>>0;h=(h^(h>>>15))>>>0;return (h%1000)/1000;});
        // Cada placa é uma cunha que desce até perto do centro, com profundidade própria.
        const rinOf=seeds.map((_,i)=>{let h=Math.imul(i+7+(seed%7919),2246822519)>>>0;h=(h^(h>>>13))>>>0;return SZ.rin+(h%1000)/1000*SZ.rinR;});
        // Ordem no buffer: faces de cima, paredes, faces de baixo (assim um planeta intacto desenha só o começo).
        const a=[];
        F.forEach(([i0,i1,i2],fi)=>{const p=plateOf[fi],c=seeds[p],r=rand[p],sb=subs[subOf[fi]],sr=subR[subOf[fi]];
            [i0,i1,i2].forEach(i=>push(a,VS[i],VS[i],c,r,0,VS[i],sb,sr));
            });
        const topCount=a.length/STRIDE;
        // Paredes: cada aresta entre placas diferentes ganha uma parede de cada lado.
        const edges=new Map();
        F.forEach((f,fi)=>{for(let k=0;k<3;k++){const x=f[k],y=f[(k+1)%3],key=x<y?x+'_'+y:y+'_'+x;const e=edges.get(key);if(e)e.push(fi);else edges.set(key,[fi,x,y]);}});
        const cen=fi=>{const [a1,b1,c1]=F[fi];return [(VS[a1][0]+VS[b1][0]+VS[c1][0])/3,(VS[a1][1]+VS[b1][1]+VS[c1][1])/3,(VS[a1][2]+VS[b1][2]+VS[c1][2])/3];};
        // Paredes de rocha: subdivididas na altura, com relevo irregular (penhasco, não painel liso).
        const jit=q=>{const k=Math.round(q[0]*4096)*73856093^Math.round(q[1]*4096)*19349663^Math.round(q[2]*4096)*83492791;const h=i=>{let t=Math.imul(k+i*977,2654435761)>>>0;t=(t^(t>>>15))>>>0;return (t%1000)/1000-.5;};return [h(1),h(2),h(3)];};
        // Paredes entre placas: 3 faixas de relevo. Entre pedaços da mesma placa (fundo da cratera, na sombra): 1 faixa.
        const ROWS=[0,.45,.8,1],ROWS_SUB=[0,1];const subGroups=[];
        const wallPt=(e,ri,u)=>{const rr=ri+(1-ri)*u,q=sc(e,rr);if(u>=1)return q;const j=jit(q),amp=.045*(1-u)+.012;return [q[0]+j[0]*amp,q[1]+j[1]*amp,q[2]+j[2]*amp];};
        edges.forEach(e=>{if(e.length<4)return;const [fA,x,y,fB]=e;if(pieceOf[fA]===pieceOf[fB])return;
            const e0=VS[x],e1=VS[y],mid=[(e0[0]+e1[0])/2,(e0[1]+e1[1])/2,(e0[2]+e1[2])/2],dir=[e1[0]-e0[0],e1[1]-e0[1],e1[2]-e0[2]];
            let n=[dir[1]*mid[2]-dir[2]*mid[1],dir[2]*mid[0]-dir[0]*mid[2],dir[0]*mid[1]-dir[1]*mid[0]];const m=Math.hypot(...n)||1;n=n.map(v=>v/m);
            [[fA,fB],[fB,fA]].forEach(([own,other])=>{const oc=cen(other),toward=[oc[0]-mid[0],oc[1]-mid[1],oc[2]-mid[2]];const nn=(n[0]*toward[0]+n[1]*toward[1]+n[2]*toward[2]<0)?n:n.map(v=>-v);
                const p=plateOf[own],c=seeds[p],r=rand[p],ri=rinOf[p],sb=subs[subOf[own]],sr=subR[subOf[own]];let dst=a;if(plateOf[fA]===plateOf[fB]){dst=[];subGroups.push({d:Math.min(ang(sb,E1),E2K?ang(sb,E2)/E2K:9),v:dst});}
                const RR=dst!==a?ROWS_SUB:ROWS;for(let k=0;k<RR.length-1;k++){const A0=wallPt(e0,ri,RR[k]),B0=wallPt(e1,ri,RR[k]),A1=wallPt(e0,ri,RR[k+1]),B1=wallPt(e1,ri,RR[k+1]);
                    [[A0,A1,B1],[A0,B1,B0]].forEach(T=>{const u1=[T[1][0]-T[0][0],T[1][1]-T[0][1],T[1][2]-T[0][2]],u2=[T[2][0]-T[0][0],T[2][1]-T[0][1],T[2][2]-T[0][2]];
                        let fn=[u1[1]*u2[2]-u1[2]*u2[1],u1[2]*u2[0]-u1[0]*u2[2],u1[0]*u2[1]-u1[1]*u2[0]];const fm=Math.hypot(...fn)||1;fn=fn.map(v=>v/fm);
                        if(fn[0]*nn[0]+fn[1]*nn[1]+fn[2]*nn[2]<0)fn=fn.map(v=>-v);T.forEach(q=>push(dst,q,fn,c,r,2,mid,sb,sr));});}});});
        const wallEnd=a.length/STRIDE;
        // Paredes entre pedaços ordenadas pela distância ao epicentro: só as que estão dentro da cratera são desenhadas.
        subGroups.sort((x,y)=>x.d-y.d);const subCut=[];subGroups.forEach(gr=>{for(let i=0;i<gr.v.length;i++)a.push(gr.v[i]);subCut.push([gr.d,a.length/STRIDE]);});
        const subEnd=a.length/STRIDE;
        // As faces de baixo das placas não vão para a GPU: com o afundamento para dentro, nunca aparecem.
        g=upload(a);g.top=topCount;g.walls=wallEnd;g.subWalls=subEnd;g.subCut=subCut;geoCache.set(gkey,g);
        if(geoCache.size>8){const [k,v]=geoCache.entries().next().value;gl.deleteBuffer(v.buf);geoCache.delete(k);}
        return g;
    }
    function upload(arr){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);return {buf:b,count:arr.length/STRIDE};}
    // O corpo maciço quase sempre fica escondido: malha mais leve.
    function bodyGeometry(){
        // Miolo de rocha irregular (não uma esfera perfeita), abaixo da cunha mais rasa.
        const I=icosphere(3),a=[],Z=[0,0,0];
        const rr=v=>.24+.07*(.5+.25*Math.sin(v[0]*5.3+1.1)*Math.cos(v[1]*4.7)+.25*Math.sin(v[2]*6.1+v[0]*2.3));
        const P=I.V.map(v=>sc(v,rr(v)));
        I.F.forEach(([x,y,z])=>{const A=P[x],B=P[y],C=P[z],e1=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],e2=[C[0]-A[0],C[1]-A[1],C[2]-A[2]];
            let n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];const m=Math.hypot(...n)||1;n=n.map(q=>q/m);
            if(n[0]*A[0]+n[1]*A[1]+n[2]*A[2]<0)n=n.map(q=>-q);
            [x,y,z].forEach((i,k)=>push(a,[A,B,C][k],n,Z,0,4,I.V[i]));});
        return upload(a);
    }
    // Pedra irregular para os destroços em órbita.
    function buildRock(){const I=icosphere(1);return I.F.map(f=>f.map(i=>I.V[i]));}
    const hash=k=>{let h=Math.imul(k+1,2654435761)>>>0;h=(h^(h>>>15))>>>0;return (h%1000)/1000;};
    function rocks(n,time,seed,ej){
        const total=n+(ej?ej.n:0);if(!total)return 0;const a=[],Z=[0,0,0];
        for(let k=0;k<total;k++){
            const r=hash(seed+k*7),r2=hash(seed+k*13+1),r3=hash(seed+k*29+2);
            const orbit=1.12+r*.24,inc=(r2-.5)*.9,ang=time*(.00004+r3*.00004)+k*2.399,spin=time*.0004*(r-.5);
            let cp=[Math.cos(ang)*orbit,Math.sin(ang)*orbit*Math.sin(inc),Math.sin(ang)*orbit*Math.cos(inc)];let size=.05+r2*.07;
            if(k>=n){// Ejeção: pedrinhas sobre a cratera, subindo devagar e voltando (ciclo), sem se afastar muito.
                const E=ej.E,u=Math.abs(E[1])<.9?[0,1,0]:[1,0,0];let x=[E[1]*u[2]-E[2]*u[1],E[2]*u[0]-E[0]*u[2],E[0]*u[1]-E[1]*u[0]];const xm=Math.hypot(...x);x=x.map(v=>v/xm);
                const y=[E[1]*x[2]-E[2]*x[1],E[2]*x[0]-E[0]*x[2],E[0]*x[1]-E[1]*x[0]],d=ej.spread*Math.sqrt(r),th=r3*6.283,cyc=((time*.00006+r2)%1),h=.96+.26*Math.sin(cyc*Math.PI)+r*.05;
                const cd=Math.cos(d),sd=Math.sin(d);cp=[0,1,2].map(i=>(E[i]*cd+(x[i]*Math.cos(th)+y[i]*Math.sin(th))*sd)*h);size=.018+r2*.03;}
            const cs=Math.cos(spin),ss=Math.sin(spin);
            const deform=v=>{const h=hash(seed+k*31+Math.round((v[0]+2)*7)*97+Math.round((v[1]+2)*7)*13+Math.round((v[2]+2)*7));const s=size*(.7+h*.6);return [v[0]*s*1.3,v[1]*s*.8,v[2]*s];};
            const rot=v=>[v[0]*cs-v[2]*ss,v[1],v[0]*ss+v[2]*cs];
            rockBase.forEach(tri=>{const P=tri.map(v=>rot(deform(v)));const e1=[P[1][0]-P[0][0],P[1][1]-P[0][1],P[1][2]-P[0][2]],e2=[P[2][0]-P[0][0],P[2][1]-P[0][1],P[2][2]-P[0][2]];
                let nr=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];const m=Math.hypot(...nr)||1;nr=nr.map(x=>x/m);
                const mid=[(P[0][0]+P[1][0]+P[2][0])/3,(P[0][1]+P[1][1]+P[2][1])/3,(P[0][2]+P[1][2]+P[2][2])/3];if(nr[0]*mid[0]+nr[1]*mid[1]+nr[2]*mid[2]<0)nr=nr.map(x=>-x);
                P.forEach(p=>push(a,[p[0]+cp[0],p[1]+cp[1],p[2]+cp[2]],nr,Z,0,3,[0,1,0]));});
        }
        gl.bindBuffer(gl.ARRAY_BUFFER,rockBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.DYNAMIC_DRAW);
        return a.length/STRIDE;
    }
    // ------------------------------------------------------------ WebGL
    function init(){
        if(ok!==null)return ok;
        try{
            canvas=document.createElement('canvas');
            gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:true,preserveDrawingBuffer:true})||canvas.getContext('experimental-webgl');
            if(!gl){ok=false;return ok;}
            const sh=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
            prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);
            if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog));
            gl.useProgram(prog);
            ['aPos','aNrm','aCent','aRand','aKind','aDir','aSub','aSubR'].forEach(k=>loc[k]=gl.getAttribLocation(prog,k));
            ['uRot','uTex','uClouds','uCloudShift','uHasClouds','uGloom','uRimK','uRim','uCloudCol','uShadow','uRock','uCrust','uMantle','uDeep','uLava','uLavaK','uGlow','uGlowK','uTime','uView','uSurf','uSink','uSinkFrac','uE1','uE2','uE2K','uFront','uCrater','uCollapse'].forEach(k=>loc[k]=gl.getUniformLocation(prog,k));
            body=bodyGeometry();rockBase=buildRock();rockBuf=gl.createBuffer();
            gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
            gl.uniform1i(loc.uTex,0);gl.uniform1i(loc.uClouds,1);
            blackTex=makeTex(1,1,gl.LUMINANCE,new Uint8Array([0]));
            ok=true;
        }catch(e){console.warn('Globo 3D indisponível:',e);ok=false;}
        return ok;
    }
    function makeTex(w,h,format,data){
        const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
        gl.texImage2D(gl.TEXTURE_2D,0,format,w,h,0,format,gl.UNSIGNED_BYTE,data);
        const pot=(w&(w-1))===0&&(h&(h-1))===0;
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,pot?gl.REPEAT:gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        return t;
    }
    function textures(tex){
        let e=texCache.get(tex);if(e)return e;
        const N=tex.W*tex.H,src=tex.rgba,rgba=new Uint8Array(N*4);
        for(let i=0;i<N;i++){rgba[i*4]=src[i*4];rgba[i*4+1]=src[i*4+1];rgba[i*4+2]=src[i*4+2];rgba[i*4+3]=255;}
        e={surface:makeTex(tex.W,tex.H,gl.RGBA,rgba),clouds:tex.clouds?makeTex(tex.W,tex.H,gl.LUMINANCE,new Uint8Array(tex.clouds)):null};
        texCache.set(tex,e);
        if(texCache.size>8){const [k,v]=texCache.entries().next().value;gl.deleteTexture(v.surface);if(v.clouds)gl.deleteTexture(v.clouds);texCache.delete(k);}
        return e;
    }
    function bind(buf){
        gl.bindBuffer(gl.ARRAY_BUFFER,buf);const B=STRIDE*4;
        [['aPos',3,0],['aNrm',3,3],['aCent',3,6],['aRand',1,9],['aKind',1,10],['aDir',3,11],['aSub',3,14],['aSubR',1,17]].forEach(([k,n,o])=>{gl.enableVertexAttribArray(loc[k]);gl.vertexAttribPointer(loc[k],n,gl.FLOAT,false,B,o*4);});
    }
    const norm=c=>(Array.isArray(c)?c:[201,166,255]).map(v=>Math.max(0,Math.min(1,v/255)));
    const hexRGB=h=>{if(Array.isArray(h))return h;const s=String(h||'').replace('#','');if(s.length<6)return null;const n=parseInt(s.slice(0,6),16);return [(n>>16)&255,(n>>8)&255,n&255];};
    const lerpTable=(tab,s)=>{const i=Math.max(0,Math.min(tab.length-1,Math.floor(s))),f=Math.max(0,Math.min(1,s-i)),b=tab[Math.min(tab.length-1,i+1)];return tab[i]+(b-tab[i])*f;};
    // Desenha o globo no contexto 2D; devolve false se não houver WebGL.
    // o: {cx,cy,radius,tex,seed,yaw,pitch,time,rim,stage(0–4, contínuo),depleted,shatter(0–1),gloom(0–1),debris,glow(cor da luz interna)}
    let snap=null,snapCtx=null,lastKey='',lastAt=0,lastK=1.08,statsLast=null,lastInterval=66;
    function draw(ctx,o){
        if(!o||!o.tex||!init())return false;
        // Reaproveita o último quadro por alguns milissegundos, mesmo girando: o globo 3D é redesenhado a ~30 quadros/s
        // intacto, ~15 com dano e ~10 estilhaçado; a tela continua a 60. (O ângulo de câmera não entra na chave.)
        const key=[o.tex.key||'',o.seed,o.stage,o.depleted,(+o.shatter||0).toFixed(3),o.gloom,o.debris,o.glow,o.size,o.biome,Math.round(o.radius)].join('|'),nowT=performance.now();
        // Sem o jogador arrastando, o giro automático é lento: um quadro 3D a cada ~110 ms basta.
        let dragging=false;try{dragging=!!(typeof state!=='undefined'&&state.planetCamera&&state.planetCamera.isDragging);}catch(e){}
        const interval=dragging?lastInterval:Math.max(lastInterval,110);
        if(key===lastKey&&nowT-lastAt<interval&&snap&&snap.width){const R0=o.radius*lastK;ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(snap,o.cx-R0,o.cy-R0,R0*2,R0*2);ctx.restore();return true;}
        lastKey=key;lastAt=nowT;
        const shatter=Math.max(0,Math.min(1,Number(o.shatter)||0)),debris=Math.max(0,Math.floor(Number(o.debris)||0));
        const stage=shatter?4:Math.max(0,Math.min(4,Number(o.stage)||0));
        const ejecta=stage>=1.8||shatter>0||(!!o.depleted&&stage>=1.5);const k=debris?1.5:(ejecta?1.32:1.08);lastK=k;
        // Resolução do globo conforme a qualidade gráfica: copiar o quadro 3D para a tela é o passo mais caro.
        const qk=(window.GempirePlanetArt&&GempirePlanetArt.getQuality&&GempirePlanetArt.getQuality())||'medium',QG=qk==='high'?[1.5,1400]:qk==='low'?[1,640]:[1.25,960];
        const dpr=Math.max(1,Math.min(QG[0],window.devicePixelRatio||1)),size=Math.max(64,Math.min(QG[1],Math.round(o.radius*2*k*dpr)));
        if(canvas.width!==size||canvas.height!==size){canvas.width=size;canvas.height=size;}
        gl.viewport(0,0,size,size);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.useProgram(prog);
        const t=textures(o.tex),g=plateGeometry((Number(o.seed)||Number(o.tex.seed)||1)>>>0,sizeClass(o.size));
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t.surface);
        gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,t.clouds||blackTex);
        const y=Number(o.yaw)||0,p=Math.max(-1.25,Math.min(1.25,Number(o.pitch)||0)),cy=Math.cos(y),sy=Math.sin(y),cp=Math.cos(p),sp=Math.sin(p);
        gl.uniformMatrix3fv(loc.uRot,false,new Float32Array([cy,sp*sy,-cp*sy, 0,cp,sp, sy,-sp*cy,cp*cy]));
        const time=Number(o.time)||0,gloom=Math.max(0,Math.min(1,(Number(o.gloom)||0)+shatter*.35+stage*.05));
        const sh=norm(o.tex.shadow||[30,16,50]),rock=[sh[0]*.3+.5,sh[1]*.3+.48,sh[2]*.3+.55];
        gl.uniform1f(loc.uCloudShift,(time*.0000045)%1);gl.uniform1f(loc.uHasClouds,t.clouds&&!shatter&&stage<3?1:0);
        gl.uniform1f(loc.uGloom,gloom);gl.uniform1f(loc.uRimK,shatter?0:1-stage*.15);
        gl.uniform3fv(loc.uRim,norm(o.rim));gl.uniform3fv(loc.uCloudCol,norm(o.tex.cloudColor||[255,255,255]));gl.uniform3fv(loc.uShadow,sh);gl.uniform3fv(loc.uRock,rock);
        const B=BIOME[o.biome]||null,shK=shatter*.5+Math.min(1,stage/4)*.5;
        gl.uniform3fv(loc.uCrust,B?norm(B.crust):rock.map(v=>v*.85));gl.uniform3fv(loc.uMantle,B?norm(B.mantle):rock.map(v=>v*.7));gl.uniform3fv(loc.uDeep,B?norm(B.deep):rock.map(v=>v*.55));
        gl.uniform3fv(loc.uLava,B?norm(B.lava):[1,.45,.2]);gl.uniform1f(loc.uLavaK,(B?B.lavaK:.25)*(.35+.65*shK));
        const glow=hexRGB(o.glow);gl.uniform3fv(loc.uGlow,glow?norm(glow):[0,0,0]);gl.uniform1f(loc.uGlowK,glow?Math.min(1,stage/2.5)*.9+shatter*.4:0);
        gl.uniform1f(loc.uTime,time);gl.uniform1f(loc.uView,1/k);
        // Degradação contínua: frente de fratura, cratera e colapso.
        const seedN=(Number(o.seed)||Number(o.tex.seed)||1)>>>0,ep=epicenters(seedN),dep=o.depleted?1:0;
        gl.uniform3fv(loc.uE1,ep.E1);gl.uniform3fv(loc.uE2,ep.E2);gl.uniform1f(loc.uE2K,stage>=2||shatter?ep.E2K:0);
        const crater=lerpTable([0,0,.1,.28,.48],stage)+dep*.1+shatter*shatter*1.0;
        gl.uniform1f(loc.uFront,lerpTable([0,.55,.95,1.45,2.1],stage)+dep*.3+shatter*1.2);gl.uniform1f(loc.uCrater,crater);
        gl.uniform1f(loc.uSink,.07);gl.uniform1f(loc.uSinkFrac,lerpTable([0,0,.1,.16,.22],stage)+dep*.2);
        gl.uniform1f(loc.uCollapse,shatter);gl.uniform1f(loc.uSurf,1-shatter*.13);
        // Corpo maciço, placas e pedras em órbita.
        // Intacto: só a superfície. Com dano: paredes e corpo maciço; inclinado/estilhaçado: também as faces de baixo.
        const damaged=stage>0||shatter>0||!!o.depleted;
        
        let nDraw=!damaged?g.top:g.walls;if(damaged&&crater>.01){const reach=crater+.3;nDraw=g.walls;for(const [dd,end] of g.subCut){if(dd>reach)break;nDraw=end;}}bind(g.buf);gl.drawArrays(gl.TRIANGLES,0,nDraw);lastInterval=nDraw<=g.top?50:nDraw>g.top*2?100:66;statsLast={verts:nDraw,top:g.top,walls:g.walls,subWalls:g.subWalls,total:g.count,size};
        // Corpo por último: o teste de profundidade descarta o que está escondido antes de sombrear.
        if(damaged){bind(body.buf);gl.drawArrays(gl.TRIANGLES,0,body.count);}
        const nr=rocks(debris,time,((Number(o.seed)||7)%100000)*13,ejecta&&crater>.03?{E:ep.E1,n:Math.min(14,Math.round(4+crater*8)),spread:Math.min(.9,crater+.15)}:null);if(nr){bind(rockBuf);gl.drawArrays(gl.TRIANGLES,0,nr);}
        // Uma única leitura do WebGL por quadro 3D; os quadros reaproveitados copiam do instantâneo 2D (bem mais barato).
        if(!snap){snap=document.createElement('canvas');snapCtx=snap.getContext('2d');}
        if(snap.width!==canvas.width||snap.height!==canvas.height){snap.width=canvas.width;snap.height=canvas.height;}else snapCtx.clearRect(0,0,snap.width,snap.height);
        snapCtx.drawImage(canvas,0,0);
        const R=o.radius*k;ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(snap,o.cx-R,o.cy-R,R*2,R*2);ctx.restore();
        return true;
    }
    window.GempireGlobe3D={stats:()=>statsLast,draw,available:()=>init(),epicenter:seed=>epicenters((Number(seed)||1)>>>0).E1.slice()};
})();

// Modelos 3D geométricos das Diamantes (estilo low-poly facetado, ~1,80 m, Y para cima, frente em +Z).
// Cálice, Véu, Pináculo e Asas vêm dos .obj em assets/diamond-models/ (avatar_01..04).
// Auréola, Lâmina, Bastião, Eclipse e Prisma são gerados aqui no mesmo vocabulário (anéis octogonais, placas,
// pontas e capas em lâmina) e gravados como .obj ao lado dos outros. Depois tudo vira gempire-diamond-models.js.
// Uso: node tools/build-diamond-models.js
const fs=require('fs'),path=require('path'),ROOT=path.join(__dirname,'..'),DIR=path.join(ROOT,'assets/diamond-models');
const PI=Math.PI,TAU=PI*2;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nrm=a=>{const l=Math.hypot(...a)||1;return mul(a,1/l);};
class OB{constructor(title){this.title=title;this.v=[];this.g=[];}
    V(p){this.v.push(p);return this.v.length;}
    G(name){this.cur={name,f:[]};this.g.push(this.cur);return this;}
    F(...ix){this.cur.f.push(ix);}
    ringFaces(A,B){const n=A.length;for(let i=0;i<n;i++)this.F(A[i],A[(i+1)%n],B[(i+1)%n],B[i]);}
    fan(c,A,rev){const n=A.length;for(let i=0;i<n;i++)rev?this.F(c,A[i],A[(i+1)%n]):this.F(c,A[(i+1)%n],A[i]);}
    // anéis [y,cx,cz,rx,rzFrente,rzCostas]; vértice 0 na frente, girando para +x
    loft(R,n,o={}){const I=R.map(r=>{const a=[];for(let i=0;i<n;i++){const t=i/n*TAU+(o.rot||0),c=Math.cos(t);a.push(this.V([r[1]+Math.sin(t)*r[3],r[0],r[2]+c*(c>=0?r[4]:(r[5]??r[4]))]));}return a;});
        for(let k=0;k<I.length-1;k++)this.ringFaces(I[k],I[k+1]);
        if(o.caps!==false){const b=R[0],t=R[R.length-1];this.fan(this.V(o.bot||[b[1],b[0],b[2]]),I[0]);this.fan(this.V(o.top||[t[1],t[0],t[2]]),I[I.length-1],true);}return this;}
    // tubo ao longo de pontos [x,y,z,r]
    tube(P,n,o={}){const ref=o.ref||[0,0,1],I=P.map((p,k)=>{const q0=P[Math.max(0,k-1)],q1=P[Math.min(P.length-1,k+1)],T=nrm(sub(q1,q0));let r=ref;if(Math.abs(T[0]*r[0]+T[1]*r[1]+T[2]*r[2])>.95)r=[1,0,0];
            const U=nrm(cross(T,r)),W=cross(U,T),a=[];for(let i=0;i<n;i++){const t=i/n*TAU;a.push(this.V(add(p.slice(0,3),add(mul(U,Math.cos(t)*p[3]),mul(W,Math.sin(t)*p[3]*(o.flat||1))))));}return a;});
        for(let k=0;k<I.length-1;k++)this.ringFaces(I[k],I[k+1]);const a=P[0],b=P[P.length-1];this.fan(this.V(a.slice(0,3)),I[0],true);this.fan(this.V(b.slice(0,3)),I[I.length-1]);return this;}
    // elipsoide facetado (anéis por latitude e polos)
    blob(c,r,lat=4,lon=8){const R=[];for(let k=1;k<lat;k++){const f=PI*(1-k/lat),s=Math.sin(f);R.push([c[1]+Math.cos(f)*r[1],c[0],c[2],r[0]*s,r[2]*s,r[2]*s]);}
        return this.loft(R,lon,{bot:[c[0],c[1]-r[1],c[2]],top:[c[0],c[1]+r[1],c[2]],rot:PI/lon});}
    // placa: polígono [x,y] extrudado entre zF e zB, com centro levemente saliente (como as golas e ombreiras dos modelos)
    plate(poly,zF,zB,o={}){const tilt=o.tilt||(()=>0),A=poly.map(p=>this.V([p[0],p[1],zF+tilt(p)])),B=poly.map(p=>this.V([p[0],p[1],zB+tilt(p)]));
        for(let i=0;i<poly.length;i++){const j=(i+1)%poly.length;this.F(A[i],B[i],B[j],A[j]);}
        const cx=poly.reduce((s,p)=>s+p[0],0)/poly.length,cy=poly.reduce((s,p)=>s+p[1],0)/poly.length,bz=(o.bulge??.012);
        this.fan(this.V([cx,cy,zF+bz+tilt([cx,cy])]),A,true);this.fan(this.V([cx,cy,zB-bz+tilt([cx,cy])]),B);return this;}
    // ponta: base em losango e ápice (como as pontas das coroas)
    spike(c,w,apex,o={}){const d=nrm(sub(apex,c)),U=nrm(cross(d,o.ref||[0,0,1])),W=nrm(cross(U,d)),wz=o.wz??w*.55;
        const B=[add(c,mul(U,w)),add(c,mul(W,wz)),add(c,mul(U,-w)),add(c,mul(W,-wz))].map(p=>this.V(p)),A=this.V(apex);
        this.F(B[3],B[2],B[1],B[0]);for(let i=0;i<4;i++)this.F(A,B[i],B[(i+1)%4]);return this;}
    // disco (auréola): anel de n lados com espessura t, centro c, plano XY
    disc(c,r,n,t,o={}){const A=[],B=[];for(let i=0;i<n;i++){const a=i/n*TAU+(o.rot||0),x=c[0]+Math.cos(a)*r,y=c[1]+Math.sin(a)*r;A.push(this.V([x,y,c[2]+t/2]));B.push(this.V([x,y,c[2]-t/2]));}
        for(let i=0;i<n;i++){const j=(i+1)%n;this.F(A[i],B[i],B[j],A[j]);}this.fan(this.V([c[0],c[1],c[2]+t/2+.006]),A,true);this.fan(this.V([c[0],c[1],c[2]-t/2-.006]),B);return this;}
    // lâmina: cada linha é uma polilinha 3D; ganha espessura t para dentro (para o eixo) e vira um anel fechado
    sheet(rows,t,axis=[0,0]){const I=rows.map(row=>{const out=row.map(p=>this.V(p)),inn=row.slice().reverse().map(p=>{const d=nrm([axis[0]-p[0],0,axis[1]-p[2]]);return this.V(add(p,mul(d,t)));});return out.concat(inn);});
        for(let k=0;k<I.length-1;k++)this.ringFaces(I[k],I[k+1]);
        const cen=k=>{const r=rows[k],m=r[Math.floor(r.length/2)];const d=nrm([axis[0]-m[0],0,axis[1]-m[2]]);return add(m,mul(d,t/2));};
        this.fan(this.V(cen(0)),I[0]);this.fan(this.V(cen(rows.length-1)),I[I.length-1],true);return this;}
    obj(){const L=['# '+this.title,'# Unidades: metros (altura ~1.80m), eixo Y para cima',''];this.v.forEach(p=>L.push('v '+p.map(x=>x.toFixed(5)).join(' ')));L.push('');
        this.g.forEach(g=>{L.push('o '+g.name,'g '+g.name);g.f.forEach(f=>L.push('f '+f.join(' ')));L.push('');});return L.join('\n')+'\n';}}

// capa/manto envolvente: arco de ±th (graus, 0 = costas) com raio R por linha
const arc=(y,R,kz,th,cx=0,cz=0,m=7,th0)=>{const a0=(th0??-th)*PI/180,a1=th*PI/180,o=[];for(let i=0;i<m;i++){const a=a0+(a1-a0)*i/(m-1);o.push([cx+Math.sin(a)*R,y,cz-Math.cos(a)*R*kz]);}return o;};
// partes comuns (proporções tiradas dos avatares 01–04)
const torso=(ob,k=1,y0=.99)=>ob.G('Torso').loft([[y0,0,0,.095*k,.09*k,.08*k],[y0+.126,0,0,.125*k,.12*k,.1*k],[y0+.27,0,0,.165*k,.14*k,.115*k],[y0+.342,0,0,.11*k,.095,.085],[y0+.396,0,0,.055,.055,.055],[y0+.45,0,0,.048,.05,.05]],8);
const head=(ob,cx=0,cy=1.53)=>ob.G('Cabeca').loft([[cy-.117,cx,0,.035,.06,.045],[cy-.063,cx,.005,.072,.10,.085],[cy,cx,.005,.085,.11,.098],[cy+.058,cx,.003,.078,.10,.092],[cy+.099,cx,0,.045,.055,.055]],8);
const arm=(ob,pts,n=6)=>ob.tube(pts,n);
const hand=(ob,w,dir,spread=.5,len=.07)=>{for(let i=-1;i<=1;i++){const a=Math.atan2(dir[1],dir[0])+i*spread,p=[w[0]+Math.cos(a)*len,w[1]+Math.sin(a)*len,w[2]+.01];ob.tube([[w[0],w[1],w[2],.016],[(w[0]+p[0])/2,(w[1]+p[1])/2,(w[2]+p[2])/2,.011],[p[0],p[1],p[2],.003]],5);}};
// painel frontal colado à frente de um vestido (linhas [y,meiaLargura,zFrente])
const panel=(ob,name,rows)=>ob.G(name).loft(rows.map(([y,hw,zf])=>[y,0,zf-.035,hw,.04,.035]),4,{rot:0});

const M={};
// Auréola: manto facetado aberto na frente, braços abertos com mãos espalmadas, halo radial e losango no peito
{const ob=new OB('Aureola - Modelo 3D Geometrico Estilizado');
    ob.G('Vestido').loft([[0,0,0,.36,.27,.22],[.3,0,0,.3,.23,.19],[.62,0,0,.23,.18,.15],[.88,0,0,.16,.14,.11],[.99,0,0,.1,.1,.085]],8);
    panel(ob,'Painel_Frontal_Vestido',[[.01,.17,.275],[.45,.11,.215],[.8,.06,.16],[.99,.02,.105]]);
    torso(ob);head(ob);
    ob.G('Cabelo_Coque').loft([[1.47,0,-.008,.082,.07,.105],[1.55,0,-.01,.094,.082,.112],[1.62,0,-.012,.084,.06,.1],[1.655,0,-.02,.05,.03,.07]],8).blob([0,1.69,-.05],[.06,.05,.055],4,8);
    ob.G('Halo_Radial').disc([0,1.58,-.13],.2,16,.025);
    [[0,1],[.35,.94],[.71,.71],[.94,.35],[1,0],[-.35,.94],[-.71,.71],[-.94,.35],[-1,0]].forEach(([x,y])=>{const L=Math.abs(y)<.1?.4:Math.abs(x)<.1?.33:.3,b=[x*.18,1.58+y*.18,-.13];ob.spike(b,.035,[x*L,1.58+y*L,-.13],{wz:.012});});
    ob.G('Gola').plate([[-.075,1.4],[0,1.31],[.075,1.4],[.1,1.43],[0,1.37],[-.1,1.43]],.1,.07,{bulge:.008});
    ob.G('Broche_Losango').plate([[0,1.33],[.055,1.25],[0,1.15],[-.055,1.25]],.165,.135,{bulge:.02});
    ob.G('Ombreiras').spike([.15,1.3,0],.05,[.26,1.36,0],{wz:.06}).spike([-.15,1.3,0],.05,[-.26,1.36,0],{wz:.06});
    ob.G('Bracos');[1,-1].forEach(s=>{arm(ob,[[s*.165,1.27,0,.047],[s*.27,1.2,.015,.038],[s*.37,1.13,.03,.032],[s*.47,1.12,.045,.027],[s*.56,1.13,.055,.022]]);hand(ob,[s*.56,1.13,.055],[s,.35],.55);});
    ob.G('Capa_Manto').sheet([arc(0,.47,.62,118,0,-.02,9),arc(.45,.39,.6,112,0,-.02,9),arc(.9,.3,.55,104,0,-.01,9),arc(1.22,.22,.6,96,0,0,9),arc(1.33,.15,.62,80,0,0,9)],.035);
    M.regal=ob;}
// Lâmina: vestido sereia com fenda, cabelo em massas curvas, halo; um braço caído e o outro erguido com a mão aberta
{const ob=new OB('Lamina - Modelo 3D Geometrico Estilizado');
    ob.G('Vestido').loft([[0,.05,-.03,.36,.24,.32],[.16,.03,-.02,.24,.17,.21],[.42,0,0,.13,.12,.11],[.72,0,0,.18,.15,.14],[.9,0,0,.14,.12,.11],[.99,0,0,.1,.1,.085]],8);
    ob.G('Painel_Fenda').loft([[.01,.2,.12,.09,.05,.03],[.25,.12,.1,.05,.045,.03],[.5,.07,.09,.02,.03,.02]],4);
    torso(ob,.88);head(ob,.008);
    ob.G('Cabelo_Massas').blob([-.02,1.6,-.035],[.105,.1,.1],4,8).blob([-.13,1.64,-.06],[.11,.12,.09],4,8).blob([-.21,1.47,-.06],[.1,.15,.085],4,8).blob([-.18,1.27,-.05],[.08,.13,.075],4,8).blob([.07,1.69,-.05],[.09,.06,.08],4,8).blob([-.11,1.1,-.06],[.06,.1,.06],4,8);
    ob.G('Halo').disc([-.05,1.68,-.15],.22,16,.022);
    ob.G('Bracos');arm(ob,[[-.15,1.27,0,.044],[-.18,1.16,.01,.036],[-.2,1.04,.02,.03],[-.215,.94,.035,.025],[-.22,.86,.045,.02]]);hand(ob,[-.22,.86,.045],[-.15,-1],.35,.065);
    arm(ob,[[.15,1.27,0,.044],[.23,1.2,.02,.036],[.3,1.15,.04,.03],[.34,1.25,.055,.025],[.36,1.36,.06,.02]]);hand(ob,[.36,1.36,.06],[.5,1],.5,.07);
    M.slender=ob;}
// Bastião: manto monumental hexagonal quase fechado, ombreiras em cunha, gola alta e coroa de ponta única
{const ob=new OB('Bastiao - Modelo 3D Geometrico Estilizado');
    ob.G('Vestido').loft([[0,0,0,.25,.2,.18],[.5,0,0,.22,.18,.16],[.9,0,0,.16,.14,.12],[.99,0,0,.11,.11,.09]],8);
    panel(ob,'Painel_Escuro',[[.01,.09,.205],[.5,.07,.185],[.99,.04,.115]]);
    torso(ob,1.05);head(ob,0,1.55);
    ob.G('Cabelo_Espetado').loft([[1.5,0,-.012,.088,.07,.1],[1.6,0,-.012,.092,.07,.1],[1.66,0,-.015,.06,.04,.075]],8).spike([.05,1.64,-.03],.03,[.11,1.72,-.06]).spike([-.05,1.64,-.03],.03,[-.11,1.72,-.06]);
    ob.G('Coroa_Ponta').loft([[1.62,0,0,.07,.075,.075],[1.66,0,0,.075,.08,.08]],8).spike([0,1.66,.02],.03,[0,1.88,0]).spike([.05,1.65,.03],.022,[.12,1.76,.02]).spike([-.05,1.65,.03],.022,[-.12,1.76,.02]);
    ob.G('Gola_Alta').plate([[.07,1.38],[.2,1.58],[.17,1.4],[.1,1.3]],-.02,-.1).plate([[-.07,1.38],[-.2,1.58],[-.17,1.4],[-.1,1.3]],-.02,-.1);
    ob.G('Ombreiras').plate([[.1,1.27],[.24,1.33],[.36,1.5],[.4,1.25],[.3,1.17]],.05,-.05,{bulge:.04}).plate([[-.1,1.27],[-.3,1.17],[-.4,1.25],[-.36,1.5],[-.24,1.33]],.05,-.05,{bulge:.04});
    ob.G('Manto').sheet([arc(0,.37,.72,150,0,-.02,11),arc(.32,.44,.7,146,0,-.02,11),arc(.72,.43,.66,140,0,-.02,11),arc(1.05,.36,.64,128,0,0,11),arc(1.27,.26,.62,112,0,0,11),arc(1.34,.15,.6,90,0,0,11)],.04);
    M.broad=ob;}
// Eclipse: figura alongada, disco de eclipse com raios, coroa de pontas, mão na cintura e cauda facetada
{const ob=new OB('Eclipse - Modelo 3D Geometrico Estilizado');
    ob.G('Vestido').loft([[0,.04,0,.2,.15,.16],[.3,.02,0,.14,.12,.12],[.62,0,0,.12,.11,.1],[.86,0,0,.15,.13,.12],[.99,0,0,.1,.1,.085]],8);
    ob.G('Cauda_Facetada').sheet([[[.12,.88,-.08],[.2,.86,-.02],[.24,.84,.03]],[[.2,.45,-.16],[.33,.42,-.04],[.4,.4,.04]],[[.3,0,-.34],[.5,0,-.1],[.58,0,.08]]],.03,[.1,0]).sheet([[[-.12,.88,-.08],[0,.88,-.11],[.12,.88,-.08]],[[-.18,.4,-.18],[0,.42,-.22],[.18,.4,-.2]],[[-.24,0,-.3],[.03,0,-.42],[.3,0,-.34]]],.03);
    torso(ob,.86);head(ob,.012);
    ob.G('Cabelo_Rabo').loft([[1.47,0,-.008,.08,.07,.1],[1.58,0,-.01,.09,.08,.108],[1.64,0,-.015,.06,.035,.075]],8).tube([[.02,1.64,-.07,.05],[.05,1.72,-.12,.042],[.1,1.74,-.19,.03],[.16,1.67,-.24,.016],[.2,1.58,-.25,.004]],6);
    ob.G('Halo_Eclipse').disc([.03,1.63,-.14],.23,18,.025);
    [[1,0,.42],[-1,0,.42],[.6,.8,.36],[-.6,.8,.36]].forEach(([x,y,L])=>ob.spike([.03+x*.2,1.63+y*.2,-.14],.03,[.03+x*L,1.63+y*L,-.14],{wz:.01}));
    ob.G('Coroa_Pontas').loft([[1.625,0,0,.072,.078,.078],[1.655,0,0,.076,.082,.082]],8).spike([0,1.655,.03],.028,[0,1.94,-.02]).spike([.05,1.65,.02],.02,[.1,1.79,0]).spike([-.05,1.65,.02],.02,[-.1,1.79,0]);
    ob.G('Bracos');arm(ob,[[.145,1.27,0,.042],[.22,1.17,-.01,.035],[.3,1.08,-.02,.03],[.22,1.01,.03,.025],[.13,.98,.07,.02]]);hand(ob,[.13,.98,.07],[-1,-.1],.4,.06);
    arm(ob,[[-.145,1.27,0,.042],[-.18,1.15,.01,.035],[-.2,1.02,.02,.03],[-.205,.92,.03,.025],[-.21,.83,.04,.02]]);hand(ob,[-.21,.83,.04],[0,-1],.35,.065);
    M.radiant=ob;}
// Prisma: vestido volumoso em bufos, cabelo em nuvem, corpete e ornamentos orbitais em volta da cabeça
{const ob=new OB('Prisma - Modelo 3D Geometrico Estilizado');
    ob.G('Vestido').loft([[0,0,0,.4,.31,.29],[.3,0,0,.43,.33,.31],[.58,0,0,.34,.27,.25],[.82,0,0,.2,.17,.15],[.99,0,0,.11,.11,.09]],10);
    ob.G('Saia_Bufos');[1,-1].forEach(s=>ob.blob([s*.36,.24,-.03],[.09,.17,.13],4,8).blob([s*.32,.56,-.04],[.1,.15,.12],4,8).blob([s*.22,.82,-.03],[.08,.1,.09],4,8));
    torso(ob,1.04);ob.G('Corpete_Frontal').plate([[0,1.0],[.09,1.17],[.07,1.28],[0,1.22],[-.07,1.28],[-.09,1.17]],.135,.1,{bulge:.012});
    head(ob);
    ob.G('Cabelo_Nuvem').blob([0,1.71,-.05],[.11,.075,.1],4,8);[1,-1].forEach(s=>ob.blob([s*.1,1.63,-.05],[.085,.09,.09],4,8).blob([s*.15,1.47,-.05],[.085,.1,.08],4,8).blob([s*.21,1.29,-.04],[.1,.09,.09],4,8));
    ob.G('Orbita');{const c=[0,1.62,-.1],r=.23,P=[];for(let i=0;i<=24;i++){const a=i/24*TAU;P.push([c[0]+Math.cos(a)*r,c[1]+Math.sin(a)*r,c[2],.012]);}ob.tube(P,5);
        for(let i=0;i<7;i++){const a=PI*(.05+.9*i/6);ob.blob([c[0]+Math.cos(a)*r,c[1]+Math.sin(a)*r,c[2]],[.036,.036,.036],3,6);}}
    M['regal-angular']=ob;}

for(const k in M){const f={regal:'avatar_aurora',slender:'avatar_lamina',broad:'avatar_bastiao',radiant:'avatar_eclipse','regal-angular':'avatar_prisma'}[k];fs.writeFileSync(path.join(DIR,f+'.obj'),M[k].obj());}
// empacota: estilo -> {v:[x,y,z,...] (milímetros), g:[[nome,[faces...]]]} com faces como listas de índices (base 0)
const FILES={calice:'avatar_01',veu:'avatar_02',pinaculo:'avatar_03',asas:'avatar_04',regal:'avatar_aurora',slender:'avatar_lamina',broad:'avatar_bastiao',radiant:'avatar_eclipse','regal-angular':'avatar_prisma'};
const OUT={};for(const k in FILES){const t=fs.readFileSync(path.join(DIR,FILES[k]+'.obj'),'utf8').split(/\r?\n/),v=[],g=[];let cur=null;
    for(const l of t){const p=l.trim().split(/\s+/);if(p[0]==='v')v.push(...p.slice(1,4).map(x=>Math.round(+x*1e3)));else if(p[0]==='o'||p[0]==='g'){if(p[0]==='o'||!cur||cur[0]!==p[1]){if(!cur||cur[0]!==p[1]){cur=[p[1],[]];g.push(cur);}}}
        else if(p[0]==='f'){if(!cur){cur=['Corpo',[]];g.push(cur);}cur[1].push(p.slice(1).map(x=>parseInt(x,10)-1));}}
    OUT[k]={v,g};}
const js='// Gerado por tools/build-diamond-models.js a partir de assets/diamond-models/*.obj (não editar à mão)\n'+
    '// Modelos geométricos das Diamantes: vértices em milímetros (altura ~1,80 m), faces por grupo.\nwindow.GempireDiamondModels='+JSON.stringify(OUT)+';\n';
fs.writeFileSync(path.join(ROOT,'gempire-diamond-models.js'),js);
console.log('ok',Object.keys(OUT).map(k=>k+':'+OUT[k].v.length/3).join(' '),Math.round(js.length/1024)+'KB');

/* =========================================================================
 * GEMPIRE · Modelos 3D (registro substituível)
 *
 * Fonte única dos modelos usados pelas salas 3D. Por enquanto são
 * PROVISÓRIOS: silhuetas facetadas simples, uma por casta, e aglomerados de
 * cristal para a decoração. A etapa "modelos de pedras e de Gems" troca as
 * funções deste registro sem mexer nas salas:
 *
 *   GempireModels.register('gem', (mb, opts) => { ... });
 *   GempireModels.register('crystal', (mb, opts) => { ... });
 *   GempireModels.register('stone', (mb, opts) => { ... });   // a gema física
 *   GempireModels.register('bubble', (mb, opts) => { ... });  // bolha translúcida
 *
 * Contrato de um modelo:
 *  - Recebe um construtor de malha `mb` (veja mesh()) e as opções.
 *  - Desenha em coordenadas locais: pés em y=0, de frente para +z, altura
 *    em unidades do salão (uma Gem comum mede ~1,7; uma Diamante ~5,6).
 *  - Cores em [r,g,b] de 0 a 1; `emit` (0..1) faz a face brilhar sozinha.
 *  - Nada de estado de jogo aqui: só geometria.
 * ========================================================================= */
(function(){
    'use strict';
    // ------------------------------------------------------------ malha
    // Triângulos soltos com normal por face (visual facetado, de cristal).
    function mesh(){
        const d=[];// pos(3) normal(3) cor(3) brilho(1)
        const m={data:d,
            tri(a,b,c,col,e){
                const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
                let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
                for(const p of [a,b,c])d.push(p[0],p[1],p[2],nx,ny,nz,col[0],col[1],col[2],e||0);
                return m;},
            quad(a,b,c,dd,col,e){m.tri(a,b,c,col,e);m.tri(a,c,dd,col,e);return m;},
            // Prisma (ou tronco de pirâmide) vertical com `n` lados, base em y0.
            prism(x,y0,z,r0,r1,h,n,col,e,o){
                o=o||{};const rot=o.rot||0,sx=o.sx||1,sz=o.sz||1,top=o.cap!==false,bot=o.bottom!==false,col2=m.solid?col:(o.col2||col);
                const P=(r,y,i)=>{const t=rot+i/n*Math.PI*2;return [x+Math.cos(t)*r*sx,y,z+Math.sin(t)*r*sz];};
                for(let i=0;i<n;i++){const a=P(r0,y0,i),b=P(r0,y0,i+1),c=P(r1,y0+h,i+1),dd=P(r1,y0+h,i);m.quad(a,dd,c,b,i%2?col:col2,e);
                    if(top&&r1>0)m.tri([x,y0+h,z],c,dd,col,e);if(bot&&r0>0)m.tri([x,y0,z],a,b,col,e);}
                return m;},
            // Cristal bipiramidal: corpo em `n` lados com pontas em cima e embaixo, eixo inclinável.
            crystal(x,y,z,r,hUp,hDown,n,col,e,o){
                o=o||{};const rot=o.rot||0,tx=o.tx||0,tz=o.tz||0,col2=m.solid?col:(o.col2||col),mid=o.mid||0;
                const tip=[x+tx*hUp,y+hUp,z+tz*hUp],base=[x-tx*hDown,y-hDown,z-tz*hDown];
                const ring=(yy,i)=>{const t=rot+i/n*Math.PI*2;return [x+Math.cos(t)*r+tx*(yy-y),yy,z+Math.sin(t)*r+tz*(yy-y)];};
                for(let i=0;i<n;i++){
                    if(mid>0){const a=ring(y,i),b=ring(y,i+1),c=ring(y+mid,i+1),dd=ring(y+mid,i);m.quad(a,dd,c,b,i%2?col:col2,e);
                        m.tri(tip,ring(y+mid,i),ring(y+mid,i+1),i%2?col2:col,e);}
                    else m.tri(tip,ring(y,i),ring(y,i+1),i%2?col2:col,e);
                    if(hDown>0)m.tri(base,ring(y,i+1),ring(y,i),i%2?col:col2,e);}
                return m;},
            box(x0,y0,z0,x1,y1,z1,col,e,o){
                o=o||{};const c2=m.solid?col:(o.col2||col);
                const A=[x0,y0,z0],B=[x1,y0,z0],C=[x1,y0,z1],D=[x0,y0,z1],E=[x0,y1,z0],F=[x1,y1,z0],G=[x1,y1,z1],H=[x0,y1,z1];
                m.quad(E,H,G,F,c2,e);if(o.bottom!==false)m.quad(A,B,C,D,col,e);
                m.quad(D,C,G,H,col,e);m.quad(B,A,E,F,col,e);m.quad(A,D,H,E,c2,e);m.quad(C,B,F,G,c2,e);return m;},
            count(){return d.length/10;}};
        return m;
    }

    // ------------------------------------------------------------ cores
    const hex=h=>{if(Array.isArray(h))return h.slice(0,3);h=String(h||'#ccc').replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const n=parseInt(h,16)||0xcccccc;return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
    const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
    const shade=(c,k)=>k>=0?mix(c,[1,1,1],k):mix(c,[0,0,0],-k);
    // =====================================================================
    // GEMS (corpos) — conforme o "Guia de Anatomia de Gems".
    // Camada travada (casta): faixa de altura, cabeças, silhueta, massa (bulk),
    // arquétipo de cabelo e pontos de ancoragem da pedra. Camada livre (seed):
    // altura/largura dentro da faixa, tom de pele, variação do cabelo e o ponto
    // do corpo onde a pedra fica. A pedra tem no máximo 10% da altura da Gem.
    // Todas vestem o traje com o losango no peito, na cor da Diamante dona dela
    // (opção `diamondColor`).
    // Opções: caste, seed, color, hairColor, diamondColor, height, overcooked,
    // offcolor, gemAt (força o ponto da pedra), hairVar (força a variação).
    // =====================================================================
    const U=1.45;// altura de "1,0x" (humano padrão) em unidades do salão; Diamante = 5,6
    // Silhuetas: meia-largura de ombro, cintura e quadril (fração da altura).
    const SIL={
        line:{sh:.1,wa:.07,hp:.08},invTri:{sh:.165,wa:.09,hp:.095},block:{sh:.16,wa:.145,hp:.145},
        hourglass:{sh:.12,wa:.07,hp:.115},triBase:{sh:.1,wa:.085,hp:.2},rectSlim:{sh:.1,wa:.08,hp:.085},
        lozenge:{sh:.135,wa:.065,hp:.075},triHead:{sh:.13,wa:.1,hp:.1},trapezoid:{sh:.17,wa:.13,hp:.14},
        square:{sh:.19,wa:.165,hp:.165},invTriSlim:{sh:.14,wa:.08,hp:.085},rectAth:{sh:.13,wa:.1,hp:.105},
        pear:{sh:.11,wa:.1,hp:.165},circle:{sh:.16,wa:.17,hp:.16},hourglassBig:{sh:.15,wa:.085,hp:.135},
        diamond:{sh:.125,wa:.06,hp:.09}};
    // h = faixa de altura (x humano), hd = cabeças, sil, bk = bulk, hair = arquétipo, vars = variações,
    // p/s = pontos primários/secundários da pedra, cut = 'var' (corte variável), eyes = 1 (Safira/Nefrita).
    const CASTE={
        pearl:{n:'Pérola',h:[1.25,1.36],hd:7.5,sil:'line',bk:.15,neck:.42,hair:'pixie',vars:['ponta','chanel','coque','repicado_medio','rente'],p:['forehead','chest','navel'],s:['nape'],color:'#f3e8ff',hairC:'#f5c2dd'},
        quartz:{n:'Quartzo',h:[1.3,1.5],hd:7,sil:'invTri',bk:.8,hair:'mane',vars:['selvagem','rabo','media','camadas'],p:['chest','shoulder','navel','arm'],s:['forehead','back','thigh','handback'],color:'#f9a8d4'},
        topaz:{n:'Topázio',h:[1.5,1.7],hd:6,sil:'block',bk:.95,neck:.05,head:'square',big:1,hair:'block',vars:['reto','chanfro','redondo'],p:['shoulder','forehead','navel','ear'],s:['chest','back'],color:'#f5d63a'},
        jade:{n:'Jade',h:[.9,1.1],hd:6.5,sil:'hourglass',bk:.35,skirt:1,hair:'buns',vars:['coques','bob','nuca','mechas'],p:['chest','forehead','navel'],s:['cheek','shoulder','neck'],cut:'var',color:'#6ee7b7'},
        sapphire:{n:'Safira',h:[.65,.75],hd:5,sil:'triBase',bk:.25,skirt:1,eyes:1,hair:'long',vars:['olho','ondas','enrolado','central'],p:['palm','handback'],s:['chest','forehead'],color:'#93c5fd'},
        lapis:{n:'Lápis-Lazúli',h:[1.15,1.27],hd:7,sil:'rectSlim',bk:.25,hair:'longMid',vars:['chanel','cachos','rabinho','repicado','pixie','franja','lateral','topete','bufante','ondas','coque','chiquinhas','virado','mechas','assimetrico','raspado','cacheado','meiopreso','faixa','espigado'],p:['back'],s:['chest','shoulder'],color:'#60a5fa'},
        zircon:{n:'Zircônia',h:[1.15,1.25],hd:8,sil:'lozenge',bk:.2,pads:1,hair:'helm',vars:['topete','onda','crista','elmo','cacho','risca','pompadour','coque','duplo','peruca'],p:['chest','neck'],s:['forehead','handback'],color:'#67e8f9'},
        emerald:{n:'Esmeralda',h:[1.56,1.72],hd:7.5,sil:'hourglass',bk:.35,pads:.6,hair:'theatre',vars:['chama','selvagem','juba','chanel','crista','varrido','rabo','cortina','curto'],p:['eye'],s:['chest','forehead'],cut:'var',color:'#34d399'},
        peridot:{n:'Peridoto',h:[1.15,1.27],hd:4.5,sil:'triHead',bk:.3,headW:.46,hair:'tri',vars:['triangulo','estrela','pontas','redondo'],p:['forehead','chest'],s:['navel','shoulder','handback'],color:'#bef264'},
        bismuth:{n:'Bismuto',h:[1.25,1.4],hd:6.5,sil:'trapezoid',bk:.85,fore:1.35,big:1,hair:'braids',vars:['dreads','tranca','moicano','soltos'],p:['chest','shoulder'],s:['back','forearm'],color:'#f0abfc',hairC:'#a78bfa'},
        ruby:{n:'Rubi',h:[.65,.75],hd:4,sil:'square',bk:.6,head:'square',hair:'block',vars:['redondo','franja','faixa','espetado'],p:['handback','shoulder','navel','chest','eye'],s:['cheek','forehead','arm','knee'],color:'#f87171'},
        agate:{n:'Ágata',h:[1.45,1.6],hd:7.5,sil:'invTriSlim',bk:.65,hair:'agate',vars:['cones','pontas','alto'],p:['nape','forehead'],s:['chest','shoulder'],color:'#a5b4fc'},
        nephrite:{n:'Nefrita',h:[1.15,1.27],hd:6.5,sil:'rectAth',bk:.3,eyes:1,hair:'swept',vars:['juba','chiquinhas','abas','rabo','longo','trancas','cachos','espetos','coque','asas'],p:['cyclops'],s:[],color:'#86efac'},
        morganite:{n:'Morganita',h:[.85,.95],hd:5.5,sil:'pear',bk:.45,skirt:1,hair:'curls',vars:['cachos','coques','espiral','bob'],p:['chest','navel'],s:['cheek','handback'],cut:'var',color:'#fbcfe8'},
        aquamarine:{n:'Água-marinha',h:[.55,.65],hd:3.5,sil:'circle',bk:.3,headW:.42,hair:'bob',vars:['chanel','fora','laco'],p:['cheek','forehead'],s:['chest','neck'],color:'#a5f3fc'},
        demantoid:{n:'Demantoide',h:[1.45,1.62],hd:7,sil:'invTriSlim',bk:.3,pads:.7,hair:'angular',vars:['assimetrico','tras','prisma'],p:['forehead','chest'],s:['shoulder','handback'],cut:'var',color:'#4ade80'},
        pyrope:{n:'Piropo',h:[1.45,1.6],hd:7,sil:'hourglassBig',bk:.55,hair:'royal',vars:['coroa','ondas','alto'],p:['chest','forehead'],s:['navel','shoulder'],cut:'var',color:'#fb7185'},
        hessonite:{n:'Hessonita',h:[1.5,1.66],hd:7.5,sil:'invTri',bk:.6,hair:'flame',vars:['pontas','chama','camadas'],p:['chest','shoulder'],s:['handback','forehead'],color:'#fdba74'},
        obsidian:{n:'Obsidiana',h:[1.5,1.68],hd:6,sil:'trapezoid',bk:.92,fore:1.35,big:1,hair:'heavy',vars:['nuvem','leao','chama','cascata','rolos','coroa'],p:['chest','shoulder','back'],s:['forearm','navel'],color:'#4b4658',hairC:'#16141c'},
        snowflake_obsidian:{n:'Obsidiana Floco de Neve',h:[1.5,1.68],hd:6,sil:'trapezoid',bk:.92,fore:1.35,big:1,hair:'crystal',vars:['recorte','estrela','hexagono','dendrito','tiara','duplo'],p:['chest','shoulder','forehead'],s:['back','forearm'],color:'#55525f',hairC:'#e5e7eb',spots:1},
        diamond:{n:'Diamante',fixed:5.6,hd:8,sil:'diamond',bk:.3,skirt:1,pads:1.4,hair:'diamond',vars:['coroa','crista','chamas'],p:['chest'],s:['forehead','navel'],color:'#e2e8f0'},
        // castas antigas (compatibilidade)
        amethyst:{n:'Ametista',h:[1.3,1.5],hd:7,sil:'invTri',bk:.8,hair:'mane',vars:['selvagem','media'],p:['chest'],s:[],color:'#c084fc'},
        jasper:{n:'Jaspe',h:[1.4,1.55],hd:7,sil:'invTri',bk:.85,hair:'mane',vars:['selvagem','camadas'],p:['forehead'],s:[],color:'#f97316'}
    };
    function casteOf(id){return CASTE[id]||CASTE.quartz;}
    const heightOf=(id,seed)=>{const K=casteOf(id);if(K.fixed)return K.fixed;const R=rng(seedOf(seed??0)*7+13);return (K.h[0]+(K.h[1]-K.h[0])*R())*U;};
    function seedOf(v){if(typeof v==='number')return Math.abs(Math.floor(v))%233280;let h=2166136261;String(v==null?'':v).split('').forEach(c=>{h^=c.charCodeAt(0);h=Math.imul(h,16777619);});return (h>>>0)%233280;}
    function rng(seed){let s=(seed%233280)||17;return ()=>((s=(s*9301+49297)%233280)/233280);}

    // ---- primitivas em eixo livre
    const V3={add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul:(a,k)=>[a[0]*k,a[1]*k,a[2]*k],
        cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot3:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l];}};
    function basis(d){const n=V3.norm(d);const up=Math.abs(n[1])>.9?[1,0,0]:[0,1,0];const u=V3.norm(V3.cross(up,n)),v=V3.cross(n,u);return [u,v,n];}
    // Tronco de cone de `a` até `b` (membros, mechas, tranças).
    function seg(mb,a,b,r0,r1,n,col,e,o){o=o||{};const [u,v]=basis(V3.sub(b,a)),rot=o.rot||0;
        const P=(c,r,i)=>{const t=rot+i/n*TAU;return V3.add(c,V3.add(V3.mul(u,Math.cos(t)*r),V3.mul(v,Math.sin(t)*r)));};
        for(let i=0;i<n;i++){const p0=P(a,r0,i),p1=P(a,r0,i+1),q0=P(b,r1,i),q1=P(b,r1,i+1);mb.quad(p0,p1,q1,q0,o.col2&&i%2&&!mb.solid?o.col2:col,e);
            if(o.cap!==false){if(r1>0)mb.tri(b,q0,q1,col,e);if(r0>0)mb.tri(a,p1,p0,col,e);}}
        return mb;}
    const spike=(mb,a,dir,len,r,n,col,e,o)=>seg(mb,a,V3.add(a,V3.mul(V3.norm(dir),len)),r,0,n,col,e,o);
    // Elipsoide facetado.
    function ell(mb,c,rx,ry,rz,col,e,o){o=o||{};const la=o.lat||4,lo=o.lon||8,rot=o.rot||0;
        const P=(i,j)=>{const ph=-Math.PI/2+i/la*Math.PI,th=rot+j/lo*TAU,cp=Math.cos(ph);return [c[0]+Math.cos(th)*cp*rx,c[1]+Math.sin(ph)*ry,c[2]+Math.sin(th)*cp*rz];};
        for(let i=0;i<la;i++)for(let j=0;j<lo;j++){const a=P(i,j),b=P(i,j+1),cc=P(i+1,j+1),d=P(i+1,j),k=o.col2&&(i+j)%2&&!mb.solid?o.col2:col;
            if(i===0)mb.tri(a,cc,d,k,e);else if(i===la-1)mb.tri(a,b,d,k,e);else mb.quad(a,b,cc,d,k,e);}
        return mb;}
    // Pedra pequena presa na superfície: mesa apontando para a normal `n`.
    function setStoneB(mb,caste,o,p,n,s){return setStone(mb,caste,o,p,n,s);}
    function setStone(mb,caste,o,p,n,s){
        const k0=mb.count();try{setStone0(mb,caste,o,p,n,s);}finally{(mb.keep=mb.keep||[]).push([k0,mb.count()]);(mb.stones=mb.stones||[]).push({caste,p:p.slice(),n:n.slice(),s,color:caste==='diamond'?o.color:o.stoneColor,alt:o.alt});}}
    function setStone0(mb,caste,o,p,n,s){
        const d=STONES[caste]||STONES.quartz,sink=d.prof==='pearl'?-.4:d.prof==='cabochon'?-.05:.06;const [u,v,w]=basis(n),base=V3.add(p,V3.mul(w,s*sink));
        const xf=q=>V3.add(base,V3.add(V3.mul(u,q[0]*s),V3.add(V3.mul(w,q[1]*s),V3.mul(v,q[2]*s))));
        cutStone(mb,{caste,color:caste==='diamond'?o.color:o.stoneColor,alt:o.alt,emit:.12},null,xf);}
    // a pedra não tem lugar fixo por tipo: sorteia entre todos os pontos possíveis da casta
    function pickWeighted(R,p,s){const all=p.concat(s);R();return all[Math.floor(R()*all.length)%all.length];}

    // ---- superfície de revolução facetada (anéis [y, raio x, raio z]); devolve z(x,y) da frente/costas
    function lathe(mb,rings,n,colOf,o){o=o||{};const rot=o.rot??Math.PI/n;
        const P=(k,i)=>{const [y,rx,rz]=rings[k],t=rot+i/n*TAU;return [Math.cos(t)*rx,y,Math.sin(t)*rz];};
        for(let k=0;k<rings.length-1;k++){const c=colOf(k);for(let i=0;i<n;i++)mb.quad(P(k,i),P(k,i+1),P(k+1,i+1),P(k+1,i),i%2&&!mb.solid?shade(c,.04):c,0);}
        const L=rings.length-1;if(o.top!==false)for(let i=0;i<n;i++)mb.tri([0,rings[L][0],0],P(L,i+1),P(L,i),colOf(L-1),0);
        if(o.bottom!==false)for(let i=0;i<n;i++)mb.tri([0,rings[0][0],0],P(0,i),P(0,i+1),colOf(0),0);
        const z=(x,y,back)=>{let k=0;while(k<L-1&&y>rings[k+1][0])k++;const [y0,a0,b0]=rings[k],[y1,a1,b1]=rings[k+1],f=Math.max(0,Math.min(1,(y-y0)/((y1-y0)||1))),rx=a0+(a1-a0)*f,rz=b0+(b1-b0)*f;
            let best=0;for(let i=0;i<n;i++){const t0=rot+i/n*TAU,t1=rot+(i+1)/n*TAU,x0=Math.cos(t0)*rx,z0=Math.sin(t0)*rz,x1=Math.cos(t1)*rx,z1=Math.sin(t1)*rz;
                if(back?(z0>0&&z1>0):(z0<0&&z1<0))continue;const lo=Math.min(x0,x1),hi=Math.max(x0,x1);if(x>=lo&&x<=hi&&hi>lo){const zz=z0+(z1-z0)*(x-x0)/(x1-x0);if(back?zz<best:zz>best)best=zz;}}return best;};
        return {z};}
    // Decalque: quadrilátero (pontos x,y) colado na superfície `surf`, um pouco à frente.
    function decal(mb,surf,q,col,off,e,back){const N=5,at=(u,v)=>{const x=(q[0][0]*(1-u)+q[1][0]*u)*(1-v)+(q[3][0]*(1-u)+q[2][0]*u)*v,y=(q[0][1]*(1-u)+q[1][1]*u)*(1-v)+(q[3][1]*(1-u)+q[2][1]*u)*v;return [x,y,surf.z(x,y,back)+(back?-off:off)];};
        for(let i=0;i<N;i++)for(let j=0;j<N;j++)mb.quad(at(i/N,j/N),at((i+1)/N,j/N),at((i+1)/N,(j+1)/N),at(i/N,(j+1)/N),col,e||0);}

    // =====================================================================
    // TOPÁZIO — guarda palaciana (referências enviadas): corpo em barril,
    // braços enormes com punhos, pernas curtas e grossas, cabeça quadrada
    // afundada nos ombros (sem pescoço), cabelo "flat-top" claro com a máscara
    // em volta dos olhos, colete com decote em V e o losango da Diamante no
    // decote, cinto e calça. Segura a arma (maça, machado ou martelo).
    // Pedra: ombro, testa, umbigo (numa janela do colete) ou orelha.
    // Modelo ARTICULADO: partes body/head/legL/legR/armL/armR com pivôs;
    // animações 'idle' (parada de guarda) e 'walk' (caminhada) em poseOf().
    // =====================================================================
    // Variantes de cor: pele, pedra, cabelo claro, máscara e o traje.
    const TOPAZ_VAR={
        amarelo:{n:'Topázio Amarelo',skin:'#f5d63a',gem:'#f2b81f',mask:'#f08a24',vest:'#7a4520',vest2:'#5e3417',belt:'#a8682f',pants:'#45260f',w:4},
        imperial:{n:'Topázio Imperial',skin:'#f6ad6a',gem:'#e8692c',mask:'#d9531e',vest:'#6e3420',vest2:'#522313',belt:'#a5552c',pants:'#3a1a0e',w:2},
        azul:{n:'Topázio Azul',skin:'#8fcdf2',gem:'#3e95dc',mask:'#2f6fb5',vest:'#2f426e',vest2:'#223154',belt:'#5470a8',pants:'#18223b',w:2},
        londres:{n:'Topázio London Blue',skin:'#5f8fbf',gem:'#21508f',mask:'#1e3d6e',vest:'#2a2f45',vest2:'#1d2133',belt:'#47506f',pants:'#141826',w:1},
        rosa:{n:'Topázio Rosa',skin:'#f5aac6',gem:'#e2679b',mask:'#c94a7e',vest:'#6b2945',vest2:'#511d33',belt:'#9c4568',pants:'#33121f',w:1.5},
        branco:{n:'Topázio Branco',skin:'#eef0f5',gem:'#dfe7f2',mask:'#9aa7bf',vest:'#5a6070',vest2:'#454a58',belt:'#868da0',pants:'#2c303b',w:1.5}
    };
    function pickVar(R,tbl){const ks=Object.keys(tbl),tot=ks.reduce((a,k)=>a+(tbl[k].w||1),0);let x=R()*tot;for(const k of ks){x-=tbl[k].w||1;if(x<=0)return k;}return ks[0];}
    function topazRig(o){
        const OC=offOf(o,'topaz');if(OC&&(OC.color||OC.gemAt))o=Object.assign({},o,OC.color?{color:OC.color}:{},OC.gemAt?{gemAt:OC.gemAt}:{});
        const K=CASTE.topaz,R=rng(seedOf(o.seed??0)*7+13);let H=o.height||heightOf('topaz',o.seed);R();if(o.overcooked)H*=.75;if(OC)H*=OC.h;
        // Fusão (o.fusedWith = seed da parceira): mesma Gem um pouco maior, com as duas pedras e a arma de duas pontas.
        const fz2=o.fusedWith!=null?topazRig({seed:o.fusedWith,variant:o.variant2,diamondColor:o.diamondColor,_meta:1}):null;if(fz2)H=Math.max(H,fz2.H)*1.18;
        const w=1+(R()-.5)*.1,lum=(R()-.5)*.12,vk=TOPAZ_VAR[o.variant]?o.variant:pickVar(R,TOPAZ_VAR),V0=TOPAZ_VAR[vk];
        // fusão de variantes diferentes: as cores se misturam
        const V=fz2&&fz2.variant!==vk?Object.fromEntries(Object.keys(V0).map(k=>[k,typeof V0[k]==='string'&&V0[k][0]==='#'?mix(hex(V0[k]),hex(TOPAZ_VAR[fz2.variant][k]),.5):V0[k]])):V0;
        const skin=shade(o.color?hex(o.color):hex(V.skin),lum),skin2=shade(skin,-.1);
        const vest=hex(V.vest),vest2=hex(V.vest2),belt=hex(V.belt),pants=hex(V.pants);
        const pale=mix(skin,[1,1,.94],.55),mask=mix(skin,hex(V.mask),.65),dark=shade(hex(V.pants),-.2);
        const dc=hex(o.diamondColor||'#f1f5f9'),ins=mix(dc,[1,1,1],.35),insB=shade(dc,-.35);
        // tronco mais alto: tudo entre o quadril (.3) e o topo dos ombros (.765) é esticado por k
        const k=1.16,u=H/(.975+.465*(k-1));
        const s=v=>v*u,X=v=>v*u*w,Y=v=>(v<=.3?v:v<=.765?.3+(v-.3)*k:v+.465*(k-1))*u;
        const P={body:mesh(),head:mesh(),legL:mesh(),legR:mesh(),armL:mesh(),armR:mesh(),weapon:mesh()};
        Object.values(P).forEach(m=>m.solid=true);
        const B=P.body,Hm=P.head;
        // tronco: calça · cinto · colete em barril · ombros arredondados
        const rings=[[Y(.27),X(.15),s(.12)],[Y(.35),X(.19),s(.15)],[Y(.355),X(.195),s(.155)],[Y(.425),X(.21),s(.165)],[Y(.43),X(.212),s(.166)],[Y(.52),X(.225),s(.178)],[Y(.61),X(.226),s(.176)],[Y(.68),X(.2),s(.16)],[Y(.735),X(.15),s(.13)],[Y(.765),X(.09),s(.09)]];
        const T=lathe(B,rings,22,q=>q<2?pants:q<4?belt:vest);
        // pernas curtas e grossas, pés largos
        [-1,1].forEach(sd=>{const L=sd<0?P.legL:P.legR,x=X(.1)*sd;seg(L,[x,Y(.3),0],[sd*X(.115),s(.16),s(.01)],s(.088),s(.078),14,pants,0);seg(L,[sd*X(.115),s(.16),s(.01)],[sd*X(.12),s(.045),0],s(.078),s(.068),14,pants,0);
            ell(L,[sd*X(.125),s(.03),s(.035)],s(.075),s(.035),s(.105),vest2,0,{lat:6,lon:14});});
        // braços: o direito (x<0) segura a arma à frente; o esquerdo pende com o punho fechado
        const arm={};[-1,1].forEach(sd=>{const A=sd<0?P.armR:P.armL,hold=sd<0;
            const S=[sd*X(.245),Y(.665),0],E=hold?[sd*X(.32),Y(.47),s(.07)]:[sd*X(.33),Y(.47),s(.015)],W=hold?[sd*X(.31),Y(.41),s(.17)]:[sd*X(.335),s(.35),s(.04)],F=hold?[sd*X(.305),Y(.405),s(.21)]:[sd*X(.335),s(.29),s(.05)];
            ell(A,S,s(.115),s(.1),s(.105),skin,0,{lat:8,lon:16});seg(A,[sd*X(.28),Y(.64),0],E,s(.105),s(.085),14,skin,0);seg(A,E,W,s(.088),s(.072),14,skin2,0);
            ell(A,F,s(.072),s(.075),s(.08),skin,0,{lat:7,lon:14});ell(A,[F[0]-sd*s(.045),F[1]+s(.01),F[2]+s(.045)],s(.025),s(.03),s(.025),skin2,0,{lat:5,lon:10});arm[sd]={S,F,mb:A};});
        // arma na mão direita: cabo vertical passando pelo punho. Na fusão a arma fica dupla (cabeça nas duas pontas, pega no meio).
        const wk=o.weapon||['maca','machado','martelo'][Math.floor(R()*3)%3],F=arm[-1].F,A=P.weapon,wood=hex('#3a2410'),met=mix(pale,[1,1,1],.25),met2=mix(skin,hex(V.mask),.5);
        const dbl=!!fz2,hh=F[1]-s(.17),y0=dbl?F[1]-hh:s(.03),yT=dbl?F[1]+hh:F[1]+s(.6);seg(A,[F[0],y0,F[2]],[F[0],yT,F[2]],s(.015),s(.015),10,wood,0);
        const head=(yE,d)=>{const Yo=v=>yE-d*v;// v = distância da ponta para dentro do cabo
            if(wk==='machado'){const cy=Yo(.13),slab=(q,col,th)=>{const z0=F[2]-th,z1=F[2]+th;A.quad([q[0][0],q[0][1],z1],[q[1][0],q[1][1],z1],[q[2][0],q[2][1],z1],[q[3][0],q[3][1],z1],col,0);A.quad([q[0][0],q[0][1],z0],[q[3][0],q[3][1],z0],[q[2][0],q[2][1],z0],[q[1][0],q[1][1],z0],col,0);
                    for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4];A.quad([a[0],a[1],z0],[b[0],b[1],z0],[b[0],b[1],z1],[a[0],a[1],z1],col,0);}};
                [-1,1].forEach(sd=>{const x=F[0],o1=sd*s(.16),o2=sd*s(.2),o3=sd*s(.05);
                    slab([[x+o3,cy+s(.17)],[x+o3+sd*s(.04),cy+s(.19)],[x+o2,cy],[x+o1,cy]],met,s(.01));slab([[x+o1,cy],[x+o2,cy],[x+o3+sd*s(.04),cy-s(.19)],[x+o3,cy-s(.17)]],met,s(.01));
                    slab([[x,cy+s(.02)],[x+sd*s(.12),cy+s(.07)],[x+sd*s(.12),cy-s(.07)],[x,cy-s(.02)]],met2,s(.007));});
                A.crystal(F[0],Yo(.06),F[2],s(.032),d>0?s(.08):s(.04),d>0?s(.04):s(.08),6,met,.08,{mid:0});}
            else if(wk==='martelo'){const ya=Yo(.11),yb=Yo(-.02),yc=Yo(.09),yd=Yo(0);A.box(F[0]-s(.12),Math.min(ya,yb),F[2]-s(.065),F[0]+s(.12),Math.max(ya,yb),F[2]+s(.065),met,0);
                [-1,1].forEach(sd=>A.box(F[0]+sd*s(.11)-s(.01)*(sd>0?0:2)+(sd>0?0:0),Math.min(yc,yd),F[2]-s(.075),F[0]+sd*s(.11)+s(.02)*(sd>0?1:0),Math.max(yc,yd),F[2]+s(.075),met2,0));}
            else{const c=Yo(.08);A.crystal(F[0],c,F[2],s(.07),d>0?s(.13):s(.06),d>0?s(.06):s(.13),6,met,.06,{mid:0,col2:met2});
                for(let i=0;i<6;i++){const a=i/6*TAU;spike(A,[F[0]+Math.cos(a)*s(.06),Yo(.04),F[2]+Math.sin(a)*s(.06)],[Math.cos(a),.15*d,Math.sin(a)],s(.05),s(.018),4,met2,0);}}};
        head(yT,1);if(dbl)head(y0,-1);else if(wk==='maca')A.crystal(F[0],y0+s(.02),F[2],s(.03),0,s(.04),6,met,0);
        // decote em V (costuras) e losango da Diamante no decote
        [-1,1].forEach(sd=>decal(B,T,[[sd*X(.16),Y(.735)],[sd*X(.175),Y(.72)],[sd*X(.012),Y(.6)],[sd*X(-.012),Y(.615)]],vest2,s(.004)));
        const cy=Y(.695),lh=s(.046),lw=X(.058);
        decal(B,T,[[0,cy+lh*1.25],[lw*1.25,cy],[0,cy-lh*1.25],[-lw*1.25,cy]],insB,s(.005),.15);decal(B,T,[[0,cy+lh],[lw,cy],[0,cy-lh],[-lw,cy]],ins,s(.008),.25);
        // cabeça quadrada, afundada nos ombros
        const hy0=Y(.715),hy1=Y(.905),hr0=X(.108),hr1=X(.1);
        Hm.prism(0,hy0,s(.01),hr0,hr1,hy1-hy0,8,skin,0,{rot:Math.PI/8,sz:.88});
        const Hd={z:(x,y)=>{const f=(y-hy0)/(hy1-hy0),r=hr0+(hr1-hr0)*f;const half=r*Math.sin(Math.PI/8);return s(.01)+r*Math.cos(Math.PI/8)*.88*(Math.abs(x)<=half?1:Math.max(0,1-(Math.abs(x)-half)/(r*.9-half)*.45));}};
        // cabelo: flat-top claro + máscara (faixa da testa, lados e nuca)
        const hv=o.hairVar||K.vars[Math.floor(R()*K.vars.length)%K.vars.length],bandR=X(.112),bz=s(.005);
        Hm.prism(0,Y(.83),bz,bandR,bandR,s(.065),8,mask,0,{rot:Math.PI/8,sz:.9});
        [-1,1].forEach(sd=>Hm.box(sd>0?X(.085):-X(.105),Y(.775),-s(.085),sd>0?X(.105):-X(.085),Y(.835),s(.04),mask,0));
        Hm.box(-X(.09),Y(.765),-s(.1),X(.09),Y(.835),-s(.06),mask,0);
        const tY=Y(.885),tH=s(hv==='reto'?.095:.085);
        if(hv==='redondo')ell(Hm,[0,tY+tH*.35,bz],X(.118),tH*.85,s(.11),pale,0,{lat:6,lon:16,rot:Math.PI/8});
        else Hm.prism(0,tY,bz+s(.008),X(.12),hv==='chanfro'?X(.095):X(.118),tH,8,pale,0,{rot:Math.PI/8,sz:.92});
        // rosto
        const fz=bz+bandR*Math.cos(Math.PI/8)*.9;
        [-1,1].forEach(sd=>{Hm.box(sd*X(.022)-X(.018),Y(.851),fz,sd*X(.022)+X(.018),Y(.862),fz+s(.006),dark,0);
            Hm.quad([sd*X(.006),Y(.873),fz+s(.007)],[sd*X(.05),Y(.866),fz+s(.007)],[sd*X(.05),Y(.874),fz+s(.007)],[sd*X(.006),Y(.881),fz+s(.007)],shade(mask,-.45),0);});
        Hm.prism(0,Y(.795),Hd.z(0,Y(.81)),s(.012),s(.006),s(.035),4,skin2,0,{rot:Math.PI/4});
        ell(Hm,[0,Y(.768),Hd.z(0,Y(.768))+s(.004)],X(.03),s(.013),s(.01),shade(skin,-.32),0,{lat:5,lon:10});Hm.box(-X(.024),Y(.7665),Hd.z(0,Y(.767))+s(.011),X(.024),Y(.7695),Hd.z(0,Y(.767))+s(.013),dark,0);
        // pedra (cor da variante; até 10% da altura). Na fusão, as duas pedras nos lugares de cada uma.
        const place=(gemAt,sd,col)=>{const so={stoneColor:col},sc=s(.034);
            switch(gemAt){
                case 'forehead':setStone(Hm,'topaz',so,[0,Y(.884),fz+s(.004)],[0,.2,1],s(.026));break;
                case 'ear':setStone(Hm,'topaz',so,[sd*X(.108),Y(.805),-s(.02)],[sd,0,0],sc);break;
                case 'navel':{decal(B,T,[[-X(.065),Y(.53)],[X(.065),Y(.53)],[X(.065),Y(.415)],[-X(.065),Y(.415)]],skin,s(.004));decal(B,T,[[X(.065),Y(.53)],[0,Y(.595)],[0,Y(.595)],[-X(.065),Y(.53)]],skin,s(.004));
                    setStone(B,'topaz',so,[0,Y(.485),T.z(0,Y(.485))+s(.006)],[0,0,1],sc);break;}
                case 'back':setStone(B,'topaz',so,[0,Y(.6),T.z(0,Y(.6),1)],[0,0,-1],sc);break;
                case 'chest':setStone(B,'topaz',so,[0,Y(.635),T.z(0,Y(.635))],[0,.1,1],sc);break;
                default:{const a=arm[sd].S,n=V3.norm([sd*.75,.25,.6]);setStone(arm[sd].mb,'topaz',so,V3.add(a,[n[0]*s(.108),n[1]*s(.098),n[2]*s(.1)]),n,sc);}}};
        const sd=R()<.5?-1:1,gemAt=o.gemAt||pickWeighted(R,K.p,K.s);place(gemAt,sd,TOPAZ_VAR[vk].gem);
        let gem2=null;if(fz2){let g=fz2.gemAt,s2=fz2.gemSide;// mesmo lugar? lado oposto, ou o ponto vizinho
            if(g===gemAt&&(g==='shoulder'||g==='ear')&&s2===sd)s2=-sd;else if(g===gemAt)g={navel:'chest',chest:'navel',forehead:'ear',back:'chest'}[g]||'chest';
            place(g,s2,TOPAZ_VAR[fz2.variant].gem);gem2=g;}
        Object.values(P).forEach(m=>smoothNormals(m,42));
        const piv={body:[0,Y(.3),0],head:[0,Y(.73),0],legL:[-X(.1),Y(.3),0],legR:[X(.1),Y(.3),0],armL:[X(.245),Y(.665),0],armR:[-X(.245),Y(.665),0],weapon:F.slice()};
        const par={body:null,head:'body',legL:null,legR:null,armL:'body',armR:'body',weapon:'armR'};
        const parts={};Object.keys(P).forEach(n=>parts[n]={data:P[n].data,pivot:piv[n],parent:par[n],stones:P[n].stones||[]});
        if(parts.shield){if(!wkR)parts.shield.alpha=.5;const c4=arm[1].ctl[4],c6=arm[1].ctl[6],d=[c6[0]-c4[0],c6[1]-c4[1],c6[2]-c4[2]],l=Math.hypot(...d);parts.shield.axis=d.map(v=>v/l);}
        return offify({caste:'topaz',smoke:hex(V.skin),H,variant:vk,variantName:fz2?'Fusão de Topázios':V0.n,weapon:wk,gemAt,gemSide:sd,gem2,fused:!!fz2,fuseSrc:fz2?[{caste:'topaz',seed:o.seed,variant:vk,diamondColor:o.diamondColor},{caste:'topaz',seed:o.fusedWith,variant:fz2.variant,diamondColor:o.diamondColor}]:null,legLen:Y(.3),armLen:Y(.665)-Y(.405),parts,
            pts:{L:['armL',[X(.26),Y(.4),s(.03)]],R:['armR',[-X(.26),Y(.4),s(.03)]],S:['armR',[-X(.2),Y(.4),s(.06)]],C:['body',[0,Y(.6),s(.1)]],SHD:['body',[-X(.24),Y(.64),s(.08)]],FL:['legL',[-X(.1),Y(.02),s(.05)]],FR:['legR',[X(.1),Y(.02),s(.05)]],H:['head',[0,Y(.86),s(.06)]]},
            armRest:{L:{S:piv.armL,E:[X(.255),Y(.535),0],F:[X(.26),Y(.4),s(.03)]},R:{S:piv.armR,E:[-X(.255),Y(.535),0],F:[-X(.26),Y(.4),s(.03)]}},
            clips:['idle','walk','attack','tzpunch','tzsmash','tzcharge','tzhug','hurt','hurtHeavy','bound','clash','stun']},P,OC);
    }
    // =====================================================================
    // SAFIRA — do tamanho das Rubis. Vestido em sino até o chão (sem pernas: anda deslizando), faixa clara na
    // frente, mangas bufantes claras, mãos juntas no peito com os dedos entrelaçados. Cabeça grande e redonda;
    // a franja sempre cobre os olhos e o cabelo é longo (liso, ondulado, nuvem ou cachos). Pele, cabelo e
    // vestido em tons de azul.
    // =====================================================================
    const SAP_VAR={
        real:{n:'Safira',w:3,skin:'#4c63d2',dress:'#2a3aa6',panel:'#8fb0f2',sleeve:'#dce8ff',hair:'#d8e6ff',gem:'#2f5bd8'},
        celeste:{n:'Safira Celeste',w:2,skin:'#5c8fe6',dress:'#3567c9',panel:'#a9cbf6',sleeve:'#e6f1ff',hair:'#e9f3ff',gem:'#4f86e8'},
        profunda:{n:'Safira Profunda',w:2,skin:'#3a45a6',dress:'#1d2778',panel:'#5d77d4',sleeve:'#b9c9f5',hair:'#b5c9fb',gem:'#1f3cb0'},
        gelo:{n:'Safira Gelo',w:1.5,skin:'#73a9e8',dress:'#4c87d6',panel:'#cfe2f8',sleeve:'#f3f8ff',hair:'#f6fbff',gem:'#8ab4f2'},
        anil:{n:'Safira Anil',w:1.5,skin:'#5050c6',dress:'#2c2c94',panel:'#9a9cf0',sleeve:'#d7d9ff',hair:'#cdd3ff',gem:'#3b3fc8'},
        oceano:{n:'Safira Oceano',w:1.5,skin:'#3f93d2',dress:'#1f69ad',panel:'#8fd0f0',sleeve:'#dff4ff',hair:'#d2f1ff',gem:'#2a7fd0'}};
    const SAP_REB=['r_espada','r_lanca','r_machado','r_martelo','r_maca','r_escudo','r_arco'],SAP_HAIR=['liso','ondas','nuvem','cachos','leque','repicado','tranca','duas','parafuso'],SAP_FR=['reta','lateral','pontas'];
    function sapphireRig(o){const R=rng(seedOf(o.seed??0)*7+13);let H=o.height||heightOf('sapphire',o.seed);R();
        const vk=SAP_VAR[o.variant]?o.variant:pickVar(R,SAP_VAR),V=SAP_VAR[vk],lum=(R()-.5)*.1;
        const skin=shade(o.color?hex(o.color):hex(V.skin),lum),skin2=shade(skin,-.14),dress=shade(hex(V.dress),lum*.6),dressD=shade(dress,-.22),panel=hex(V.panel),sleeve=hex(V.sleeve),hairC=shade(hex(V.hair),lum*.4),dark=shade(skin,-.55);
        // rebelde armada: usa o esqueleto de combate da rubi rebelde (mesma altura) e troca o que é visível pelo corpo da safira
        const RB=SAP_REB.includes(o.weapon)?quartzRig({caste:'ruby',seed:o.seed,weapon:o.weapon,swordVar:o.swordVar,height:H,diamondColor:o.diamondColor,gemAt:'chest'}):null;
        const s=v=>v*H,P={skirt:mesh(),body:mesh(),head:mesh(),armL:mesh(),armR:mesh()};if(RB){P.foreL=mesh();P.foreR=mesh();}Object.values(P).forEach(m=>m.solid=true);const B=P.body,Sk=P.skirt,Hm=P.head;
        const hv=SAP_HAIR.includes(o.hairVar)?o.hairVar:SAP_HAIR[Math.floor(R()*SAP_HAIR.length)%SAP_HAIR.length],fr=SAP_FR.includes(o.fringe)?o.fringe:SAP_FR[Math.floor(R()*SAP_FR.length)%SAP_FR.length];
        const wd=1+(R()-.5)*.12;// volume do vestido
        // saia em sino até o chão, barra mais escura; faixa clara na frente
        const SRn=[[0,.33,.315],[.018,.345,.33],[.06,.342,.327],[.13,.322,.308],[.2,.287,.274],[.27,.237,.227],[.33,.185,.177],[.38,.14,.134],[.41,.112,.106],[.43,.095,.09]];
        const SR=SRn.map(([y,a,b])=>[s(y),s(a)*wd,s(b)*wd]),rAt=y=>{for(let i=1;i<SRn.length;i++)if(y<=SRn[i][0]){const[a0,r0]=SRn[i-1],[a1,r1]=SRn[i];return r0+(r1-r0)*(y-a0)/(a1-a0);}return SRn[SRn.length-1][1];};
        const ST=lathe(Sk,SR,32,k=>k===0?dressD:dress);
        for(let j=0;j<12;j++){const y0=.425-j*.034,y1=Math.max(.022,y0-.034),w=y=>rAt(y)*wd*(.36+.12*(.425-y)/.4);decal(Sk,ST,[[-s(w(y0)),s(y0)],[s(w(y0)),s(y0)],[s(w(y1)),s(y1)],[-s(w(y1)),s(y1)]],panel,s(.005));}// faixa em pedaços: acompanha a curva do sino
        // corpete com a faixa clara subindo até o peito; pescoço
        const BR=[[.42,.096,.088],[.47,.1,.086],[.53,.108,.088],[.575,.1,.08],[.6,.074,.06],[.612,.04,.035]].map(([y,a,b])=>[s(y),s(a),s(b)]);
        const BT=lathe(B,BR,22,()=>dress);decal(B,BT,[[-s(.03),s(.565)],[s(.03),s(.565)],[s(.034),s(.425)],[-s(.034),s(.425)]],panel,s(.004));
        seg(B,[0,s(.595),0],[0,s(.66),0],s(.03),s(.029),12,skin,0);
        // losango da Diamante no peito do traje (cor da Diamante)
        {const dc=hex(o.diamondColor||'#f1f5f9'),ins=mix(dc,[1,1,1],.35),insB=shade(dc,-.35),cy=s(.562),lh=s(.027),lw=s(.02);
            decal(B,BT,[[0,cy+lh*1.3],[lw*1.3,cy],[0,cy-lh*1.3],[-lw*1.3,cy]],insB,s(.006),.15);decal(B,BT,[[0,cy+lh],[lw,cy],[0,cy-lh],[-lw,cy]],ins,s(.009),.25);}
        // braços: mangas bufantes nos ombros; antebraços dobrados e as mãos juntas no peito, dedos entrelaçados
        if(RB)[-1,1].forEach(sd=>{const A=RB.armRest[sd<0?'R':'L'],U=sd<0?P.armR:P.armL,Fm=sd<0?P.foreR:P.foreL,{S,E,F}=A;// braços livres: manga bufante, antebraço e punho
            ell(U,[S[0]-sd*s(.006),S[1]-s(.01),S[2]],s(.068),s(.062),s(.064),sleeve,0,{lat:8,lon:14});tube(U,[[S[0],S[1]-s(.03),S[2],s(.025)],[(S[0]+E[0])/2,(S[1]+E[1])/2,(S[2]+E[2])/2,s(.026)],[...E,s(.026)]],10,()=>skin,{});
            tube(Fm,[[...E,s(.026)],[(E[0]+F[0])/2,(E[1]+F[1])/2,(E[2]+F[2])/2,s(.024)],[F[0],F[1]+s(.02),F[2],s(.022)]],10,()=>skin,{});ell(Fm,F,s(.03),s(.034),s(.03),skin,0,{lat:6,lon:12});});
        const arm={};if(!RB)[-1,1].forEach(sd=>{const A=sd<0?P.armR:P.armL,S=[sd*s(.112),s(.578),0],E=[sd*s(.14),s(.45),s(.035)],W=[sd*s(.03),s(.488),s(.105)];
            ell(A,[sd*s(.118),s(.575),0],s(.068),s(.062),s(.064),sleeve,0,{lat:8,lon:14});tube(A,[[sd*s(.123),s(.552),s(.01),s(.024)],[sd*s(.132),s(.51),s(.02),s(.026)],[...E,s(.026)]],10,()=>skin,{});
            tube(A,[[...E,s(.026)],[sd*s(.1),s(.46),s(.078),s(.024)],[...W,s(.022)]],10,()=>skin,{});
            ell(A,[sd*s(.016),s(.495),s(.122)],s(.03),s(.036),s(.026),skin,0,{lat:6,lon:12});arm[sd]={S,E,W,mb:A};});
        if(!RB)for(let i=0;i<8;i++){const x=s(-.03+i*.0086),own=i%2?P.armL:P.armR,zf=s(.122)+(i%2?s(.012):s(.02));// dedos alternados de cada mão
            tube(own,[[x,s(.516),s(.128),s(.0072)],[x,s(.524),zf,s(.0072)],[x,s(.513),zf+s(.012),s(.0065)]],6,()=>i%2?skin:skin2,{});}
        // cabeça grande e redonda
        const hc=[0,s(.755),0],hr=[s(.125),s(.13),s(.12)],fz=(x,y)=>hr[2]*Math.sqrt(Math.max(0,1-(x/hr[0])**2-((y-hc[1])/hr[1])**2));
        ell(Hm,hc,hr[0],hr[1],hr[2],skin,0,{lat:12,lon:20});ell(Hm,[0,s(.716),fz(0,s(.716))-s(.004)],s(.012),s(.009),s(.01),skin2,0,{lat:4,lon:8});
        tube(Hm,[[-s(.016),s(.674),fz(-s(.016),s(.674))+s(.002),s(.0035)],[0,s(.671),fz(0,s(.671))+s(.003),s(.0035)],[s(.014),s(.673),fz(s(.014),s(.673))+s(.002),s(.0035)]],5,()=>dark,{});
        // cabelo: calota, franja que cobre os olhos e o comprimento (varia)
        const hcol=()=>shade(hairC,(R()-.5)*.08);ell(Hm,[0,s(.778),-s(.014)],s(.14),s(.135),s(.13),hairC,0,{lat:10,lon:18});
        const NB=13;for(let i=0;i<NB;i++){const u=i/(NB-1)*2-1,lat=fr==='lateral'?.35*(u+1)/2:0,x=s(.122)*u,L=s(.72-.012*Math.abs(u)+(R()-.5)*.012)+(fr==='lateral'?s(.02)*u:0)+(fr==='pontas'?(i%2?-s(.022):s(.004)):0);
            const pt=(y,dx,off)=>{const xx=x*dx+s(lat*.12);return [xx,y,fz(Math.max(-hr[0]*.98,Math.min(hr[0]*.98,xx)),y)+off];};
            tube(Hm,[[...pt(s(.885),.5,s(.03)),s(.022)],[...pt(s(.85),.92,s(.014)),s(.022)],[...pt(s(.79),1,s(.016)),s(.02)],[...pt(L,1.03,s(.018)),s(.012)]],8,()=>hcol(),{});}
        const yE={liso:.36,ondas:.42,nuvem:.47,cachos:.42,leque:.38,repicado:.4,tranca:.64,duas:.63,parafuso:.52}[hv],rad={liso:.03,ondas:.036,nuvem:.05,cachos:.026,leque:.034,repicado:.028,tranca:.03,duas:.03,parafuso:.03}[hv],
            spread={liso:1.12,ondas:1.3,nuvem:1.7,cachos:1.3,leque:1.95,repicado:1.25,tranca:1,duas:1,parafuso:1.15}[hv],tip=(hv==='leque'||hv==='repicado')?.8:.45;
        // nada de cabelo atravessando a saia: empurra para fora da superfície do sino
        const offSk=p=>{const yy=p[1]/H;if(yy>.44)return p;const r=Math.hypot(p[0],p[2]),need=s(rAt(Math.max(0,yy))*wd+.025);if(r>=need||r<1e-6)return p;const k=need/r;return [p[0]*k,p[1],p[2]*k,p[3]];};
        // mechas longas: nascem no alto da cabeça, acompanham a curva do crânio e só então caem, abrindo aos poucos
        const cC=[0,s(.778),-s(.014)],cR=[s(.141),s(.136),s(.131)],sm=x=>x*x*(3-2*x);let si=0;
        for(let a=50;a<=310;a+=hv==='cachos'?16:11,si++){const th=(a+(R()-.5)*6)*Math.PI/180,sx=Math.sin(th),cz=Math.cos(th),side=Math.abs(cz)<.6?1:0,ph=R()*TAU,rr=s(rad)*(.85+R()*.3);
            const len=yE+(side?.03:0)+(R()-.5)*.03+(hv==='repicado'?[0,-.07,-.035][si%3]:0),surf=(phi,off)=>[sx*Math.sin(phi)*(cR[0]+off),cC[1]+Math.cos(phi)*(cR[1]+off),cC[2]+cz*Math.sin(phi)*(cR[2]+off)];
            const C=[];[.3,.62,.95,1.25,1.5].forEach((phi,i)=>C.push([...surf(phi,s(.003+.002*i)),rr*(.6+.1*i)]));
            const top=C[C.length-1],y0=top[1];
            // presos (trança / duas mechas): a mecha curva até o ponto onde o cabelo é amarrado
            const G=hv==='tranca'?[0,s(.64),-s(.17)]:hv==='duas'?[(sx<0?-1:1)*s(.135),s(.635),-s(.075)]:null;
            const fall=G?(f=>{const M=[top[0]*1.12,(y0+G[1])/2,cC[2]+(top[2]-cC[2])*1.12],u=1-f;return [u*u*top[0]+2*u*f*M[0]+f*f*G[0],u*u*y0+2*u*f*M[1]+f*f*G[1],u*u*top[2]+2*u*f*M[2]+f*f*G[2]];})
                :(f=>{const g=sm(Math.min(1,f*1.15)),k=1+(spread-1)*g,dr=Math.sin(f*2.6+ph)*s(.009)*f,w=hv==='ondas'?Math.sin(f*7+ph)*s(.016)*f:0;
                return [top[0]*k+(dr+w)*cz,y0-(y0-s(len))*f,cC[2]+(top[2]-cC[2])*k-(dr+w)*sx];});
            for(let j=1;j<=8;j++){const f=j/8;C.push(offSk([...fall(f),rr*(G?1-.4*f:1-tip*f*f)]));}
            if(hv==='cachos'){const e=C[C.length-1];C.pop();for(let j=0;j<10;j++){const b=j/10*TAU*2+ph,yy=e[1]+s(.06)*(1-j/10);C.push([e[0]+Math.cos(b)*s(.022),yy,e[2]+Math.sin(b)*s(.022),s(.016)]);}}
            tube(Hm,C,8,()=>hcol(),{});
            if(hv==='nuvem')for(let j=0;j<3;j++){const q=fall(.3+j*.3+(R()-.5)*.14),z=.8+R()*.4;ell(Hm,q,s(.05)*z,s(.046)*z,s(.05)*z,hcol(),0,{lat:6,lon:10});}}
        const tie=mix(panel,dress,.5);
        if(hv==='tranca'){// trança grossa descendo pelas costas e apoiada na saia
            ell(Hm,[0,s(.64),-s(.17)],s(.034),s(.026),s(.03),tie,0,{lat:6,lon:10});
            for(let k=0;k<3;k++){const C=[];for(let j=0;j<=16;j++){const f=j/16,y=s(.63-.33*f),ph=k*TAU/3+f*TAU*3.2,w=s(.024)*(1-.35*f);
                C.push(offSk([Math.sin(ph)*w,y,-s(.17)-Math.cos(ph)*w*.5-s(.03)*f,s(.02)*(1-.3*f)]));}tube(Hm,C,7,()=>hcol(),{});}
            const e=offSk([0,s(.29),-s(.2)]);ell(Hm,e,s(.02),s(.016),s(.02),tie,0,{lat:5,lon:8});
            for(let j=0;j<5;j++){const ang=(j-2)*.35;tube(Hm,[[e[0],e[1],e[2],s(.014)],offSk([e[0]+Math.sin(ang)*s(.03),e[1]-s(.05),e[2]-s(.01),s(.006)])],6,()=>hcol(),{});}}
        if(hv==='duas')[-1,1].forEach(c=>{// duas mechas presas na altura dos ombros
            const G=[c*s(.135),s(.635),-s(.075)];ell(Hm,G,s(.026),s(.024),s(.026),tie,0,{lat:6,lon:10});
            for(let k=0;k<6;k++){const an=k/6*TAU,C=[[G[0]+Math.cos(an)*s(.012),G[1]-s(.01),G[2]+Math.sin(an)*s(.012),s(.024)]];
                for(let j=1;j<=7;j++){const f=j/7;C.push(offSk([c*s(.135+.07*Math.sqrt(f))+Math.cos(an)*s(.02)*(1+f),s(.625-.29*f),-s(.075)+Math.sin(an)*s(.02)*(1+f)+Math.sin(f*4+k)*s(.008),s(.024)*(1-.75*f*f)]));}
                tube(Hm,C,7,()=>hcol(),{});}});
        if(hv==='parafuso')[[-1,0],[1,0],[-1,1],[1,1]].forEach(([c,b])=>{// cachos em espiral (canudos) caindo dos ombros
            const ax=c*s(b?.11:.17),az=b?-s(.13):-s(.02),C=[];for(let j=0;j<=30;j++){const f=j/30,an=f*TAU*4.2+(b?1:0),r=s(.032)*(1-.35*f);
                C.push(offSk([ax*(1+.25*f)+Math.cos(an)*r,s(.6-.27*f),az*(1+.2*f)+Math.sin(an)*r,s(.022)*(1-.45*f)]));}
            C.unshift([ax,s(.66),az,s(.03)]);tube(Hm,C,8,()=>hcol(),{});});
        // pedra: palma / costas da mão (primárias), peito ou testa
        const K=CASTE.sapphire,sd=R()<.5?-1:1,gemAt=o.gemAt||pickWeighted(R,K.p,K.s),so={stoneColor:V.gem},gs=s(.026);
        if(RB&&(gemAt==='palm'||gemAt==='handback')){const F=RB.armRest[sd<0?'R':'L'].F;setStone(sd<0?P.foreR:P.foreL,'sapphire',so,gemAt==='palm'?[F[0]-sd*s(.028),F[1],F[2]]:[F[0]+sd*s(.028),F[1],F[2]],V3.norm(gemAt==='palm'?[-sd,0,.25]:[sd,0,.25]),gs*.9);}
        else if(gemAt==='palm')setStone(sd<0?P.armR:P.armL,'sapphire',so,[sd*s(.045),s(.498),s(.118)],V3.norm([sd*.9,.1,.4]),gs*.9);
        else if(gemAt==='handback')setStone(sd<0?P.armR:P.armL,'sapphire',so,[sd*s(.04),s(.49),s(.13)],V3.norm([sd*.5,.1,.85]),gs);
        else if(gemAt==='forehead')setStone(Hm,'sapphire',so,[0,s(.875),fz(0,s(.875))+s(.03)],[0,.4,1],gs);
        else setStone(B,'sapphire',so,[0,s(.568),BT.z(0,s(.568))+s(.011)],[0,.15,1],gs*.85);
        Object.values(P).forEach(m=>smoothNormals(m,42));
        if(RB)return sapRebel(RB,P,{H,s,vk,V,hv,fr,gemAt,sd,skin,hairC});
        const piv={skirt:[0,s(.42),0],body:[0,s(.42),0],head:[0,s(.63),0],armL:[s(.112),s(.578),0],armR:[-s(.112),s(.578),0]},par={skirt:'body',body:null,head:'body',armL:'body',armR:'body'};
        const parts={};Object.keys(P).forEach(n=>parts[n]={data:P[n].data,pivot:piv[n],parent:par[n],stones:P[n].stones||[]});
        const AR0=sd=>({S:[sd*s(.112),s(.578),0],E:[sd*s(.14),s(.45),s(.035)],F:[sd*s(.016),s(.495),s(.122)]});
        return {caste:'sapphire',style:'sapphire',armRest:{L:AR0(1),R:AR0(-1)},smoke:hex(V.skin),H,variant:vk,variantName:V.n,hair:hv+' · franja '+fr,gemAt,gemSide:sd,gemCol:hex(V.gem),parts,legLen:s(.3),
            pts:{L:['armL',[s(.016),s(.495),s(.122)]],R:['armR',[-s(.016),s(.495),s(.122)]],H:['head',[0,s(.8),s(.12)]],C:['body',[0,s(.55),s(.1)]]},
            clips:['idle','walk','run','vision','hurt','hurtHeavy','flinch','flinchHeavy','bound','clash','stun']};}
    // parede de gelo espinhosa (local: +z para a frente, base no chão, largura ±.85H)
    // quadrilátero com a face virada para fora (para longe de C)
    function quadOut(m,C,a,b,c,d,col,e){const n=V3.cross(V3.sub(b,a),V3.sub(c,a)),ct=[(a[0]+b[0]+c[0]+d[0])/4,(a[1]+b[1]+c[1]+d[1])/4,(a[2]+b[2]+c[2]+d[2])/4];if(V3.dot3(n,V3.sub(ct,C))<0)m.quad(d,c,b,a,col,e||0);else m.quad(a,b,c,d,col,e||0);}
    // Muralha de gelo da Obsidiana Floco de Neve: blocos maciços em arco (côncavo para quem a ergueu), bem mais alta e grossa que a da Safira
    function sfWallMesh(WH,W,Rr){const m=mesh(),R=rng(4471),ice=hex('#b8e2f7'),iceD=hex('#5b9fd0'),tip=[.95,.99,1],th=WH*.16,fm=W/Rr,N=17,P=(f,r,y)=>[r*Math.sin(f),y,r*Math.cos(f)-Rr];
        for(let i=0;i<N;i++){const f0=-fm+2*fm*i/N-.01,f1=-fm+2*fm*(i+1)/N+.01,fc=(f0+f1)/2,e=1-.3*Math.pow(fc/fm,2),h0=WH*(.78+.22*R())*e,h1=h0*(.9+.12*R()),ri=Rr-th*(.9+.15*R()),ro=Rr+th*(.9+.15*R()),C=P(fc,Rr,h0*.45);
            const A=[P(f0,ri,0),P(f1,ri,0),P(f1,ri,h1),P(f0,ri,h0)],B=[P(f0,ro,0),P(f1,ro,0),P(f1,ro,h1*.94),P(f0,ro,h0*.94)],cl=y=>mix(i%3?ice:iceD,tip,Math.min(1,y/WH*.6));
            quadOut(m,C,A[0],A[1],A[2],A[3],cl(h0*.5),.08);quadOut(m,C,B[0],B[1],B[2],B[3],cl(h0*.5),.08);quadOut(m,C,A[3],A[2],B[2],B[3],cl(h0),.12);quadOut(m,C,A[0],A[3],B[3],B[0],cl(h0*.4),.05);quadOut(m,C,A[1],B[1],B[2],A[2],cl(h0*.4),.05);
            if(R()<.7){const q=P(fc+(R()-.5)*fm/N,Rr+(R()-.5)*th,h0*.95),L=WH*(.18+.2*R());tube(m,[[q[0],q[1]-WH*.05,q[2],th*.55],[q[0]+(R()-.5)*th,q[1]+L,q[2]+(R()-.5)*th,WH*.004]],6,(pp,ff)=>mix(ice,tip,(ff||0)*.9),{round1:false});}}
        for(let i=0;i<10;i++){const f=(R()*2-1)*fm*.9,y=WH*(.1+.5*R()),q=P(f,Rr+th,y),L=WH*(.08+.08*R()),nn=[Math.sin(f),0,Math.cos(f)];tube(m,[[q[0]-nn[0]*th*.3,q[1],q[2]-nn[2]*th*.3,WH*.04],[q[0]+nn[0]*L,q[1]+L*.4,q[2]+nn[2]*L,WH*.003]],5,(pp,ff)=>mix(ice,tip,(ff||0)*.8),{round1:false});}
        smoothNormals(m,30);return m.data;}
    // Peças soltas do duelo: estaca de gelo (unidade = comprimento, ao longo de +y) e bloco de gelo do congelamento (unidade = altura da gem)
    function propMesh(k){const m=mesh(),R=rng(k==='stake'?331:k==='iceblock'?557:97),ice=hex('#b8e2f7'),iceD=hex('#4f93c8'),tip=[.95,.99,1];
        if(k.startsWith('stake')){// explosão de gelo: lâminas facetadas e serrilhadas inclinadas para o alvo (+z) saindo de um monte de gelo quebrado; unidade = comprimento da lâmina principal
            const Rs=rng(331+97*(+k.slice(5)||0)),deep=hex('#2f6fb8'),mid=hex('#5fa9e6'),lite=hex('#bfe6fb'),snow=[.9,.96,1];
            const shardCol=(t,j)=>{const c=t<.45?mix(deep,mid,t/.45):mix(mid,lite,(t-.45)/.55);return mix(c,j%3===0?snow:deep,j%3===0?.25*t:.12*(1-t));};
            const blade=(b0,dir,len,r0,sides,flat,bend)=>{const d=V3.norm(dir),u0=Math.abs(d[1])>.9?[1,0,0]:V3.norm(V3.cross(d,[0,1,0])),v0=V3.cross(u0,d),N=4,rings=[];
                const jit=[];for(let i=0;i<sides;i++)jit.push(.7+.6*Rs());
                for(let j=0;j<N;j++){const t=j/N,r=r0*Math.pow(1-t,.85),c=V3.add(V3.add(b0,V3.mul(d,len*t)),V3.mul(bend,len*t*t));rings.push(jit.map((q,i)=>{const a=i/sides*TAU+(j%2?.25:0)*(Rs()-.5);return V3.add(c,V3.add(V3.mul(u0,Math.cos(a)*r*q),V3.mul(v0,Math.sin(a)*r*q*flat)));}));}
                const tip=V3.add(V3.add(b0,V3.mul(d,len)),V3.mul(bend,len)),ctr=t=>V3.add(b0,V3.mul(d,len*t));
                for(let j=0;j<N;j++)for(let i=0;i<sides;i++){const i1=(i+1)%sides,t=(j+.5)/N,C=ctr(t);if(j<N-1)quadOut(m,C,rings[j][i],rings[j][i1],rings[j+1][i1],rings[j+1][i],shardCol(t,i+j),.12);
                    else{const A=rings[j][i],B=rings[j][i1],n=V3.cross(V3.sub(B,A),V3.sub(tip,A));(V3.dot3(n,V3.sub(A,C))<0?m.tri(B,A,tip,shardCol(.95,i),.18):m.tri(A,B,tip,shardCol(.95,i),.18));}}};
            const lean=(yaw,tilt)=>[Math.sin(tilt)*Math.sin(yaw),Math.cos(tilt),Math.sin(tilt)*Math.cos(yaw)];
            // lâmina principal (a do acerto): inclinada ~35° para o alvo
            blade([0,-.04,0],lean(0,.62),1,.2,6,.6,[0,.04,.05]);[-1,1].forEach(sd=>blade([sd*.09,-.04,-.06],lean(sd*.3,.55+.15*Rs()),.62+.22*Rs(),.13,5,.55,[sd*.03,.03,.04]));
            // lâminas menores em leque, quase todas para a frente, algumas para os lados — serrilhado de cristal
            const NS=9+Math.floor(Rs()*4);for(let i=0;i<NS;i++){const yaw=(Rs()-.5)*1.5,tilt=.5+.55*Rs(),L=.25+.45*Rs(),off=[(Rs()-.5)*.45,-.03,(Rs()-.75)*.5];
                blade(off,lean(yaw,tilt),L,.05+.07*L,4+Math.floor(Rs()*2),.45+.3*Rs(),[(Rs()-.5)*.1,.02,.06]);}
            // farpas finas nas lâminas grandes
            for(let i=0;i<4;i++){const t=.25+.45*Rs(),q=V3.mul(lean(0,.62),t),sd=Rs()<.5?-1:1;blade([q[0]+sd*.05,q[1],q[2]],lean(sd*.9,.9+.3*Rs()),.12+.12*Rs(),.03,4,.5,[0,0,0]);}
            // monte de gelo quebrado (alongado na direção do avanço, para emendar com a próxima)
            for(let i=0;i<20;i++){const z=-.65+1.05*Rs(),x=(Rs()-.5)*.6*(1-.4*Math.abs(z)),h=.04+.08*Rs(),w=.06+.07*Rs(),c=[x,0,z],a=Rs()*TAU,ca=Math.cos(a),sa=Math.sin(a),P=(px,py,pz)=>[x+px*ca-pz*sa,py,z+px*sa+pz*ca],cl=mix(Rs()<.4?snow:lite,mid,.3*Rs());
                const B=[P(-w,0,-w*.8),P(w,0,-w*.7),P(w*.8,0,w),P(-w*.9,0,w*.8)],T=[P(-w*.5,h,-w*.3),P(w*.4,h*.9,-w*.4),P(w*.3,h*1.1,w*.4),P(-w*.4,h,w*.3)];
                const cc=[x,h*.4,z];quadOut(m,cc,B[0],B[1],T[1],T[0],cl,.06);quadOut(m,cc,B[1],B[2],T[2],T[1],cl,.06);quadOut(m,cc,B[2],B[3],T[3],T[2],cl,.06);quadOut(m,cc,B[3],B[0],T[0],T[3],cl,.06);quadOut(m,cc,T[0],T[1],T[2],T[3],mix(cl,snow,.4),.08);}
            return m.data;}
        else if(k==='iceblock'){[[0,0,0,.36,1.1,.3],[.08,0,.05,.3,.85,.28],[-.1,0,-.04,.28,.95,.26]].forEach(([x,y,z,w,h,dd],j)=>{const c=[x,h/2,z],a=(R()-.5)*.3,cs=Math.cos(a),sn=Math.sin(a),V=(u,v,ww)=>[x+u*cs-ww*sn,v,z+u*sn+ww*cs];
                const b=[V(-w,0,-dd),V(w,0,-dd),V(w,0,dd),V(-w,0,dd)],t=[V(-w*.92,h,-dd*.9),V(w*.9,h*.96,-dd*.92),V(w*.94,h*.98,dd*.9),V(-w*.9,h*1.02,dd*.92)],cl=mix(j?ice:iceD,tip,.35);
                quadOut(m,c,b[0],b[1],t[1],t[0],cl,.12);quadOut(m,c,b[1],b[2],t[2],t[1],cl,.12);quadOut(m,c,b[2],b[3],t[3],t[2],cl,.12);quadOut(m,c,b[3],b[0],t[0],t[3],cl,.12);quadOut(m,c,t[0],t[1],t[2],t[3],mix(cl,tip,.4),.15);});
            for(let i=0;i<9;i++){const a=R()*TAU,y=.1+.85*R(),b=[Math.cos(a)*.3,y,Math.sin(a)*.25],L=.12+.12*R();tube(m,[[b[0]*.8,b[1],b[2]*.8,.05],[b[0]+Math.cos(a)*L,y+L*.5,b[2]+Math.sin(a)*L,.003]],5,(pp,ff)=>mix(ice,tip,(ff||0)*.8),{round1:false});}}
        smoothNormals(m,25);return m.data;}
    function iceWallMesh(WH,W,kind,Rr){if(kind==='sf')return sfWallMesh(WH,W,Rr);const m=mesh(),R=rng(9173),ice=hex('#a9dcf5'),iceD=hex('#5fa8d8'),tip=[.95,.99,1];W=W||WH*.75;
        ell(m,[0,0,0],W*1.06,WH*.09,WH*.12,iceD,.1,{lat:6,lon:18});
        const N=19;for(let i=0;i<N;i++){const x=-W+2*W*(i+.5)/N+(R()-.5)*W*.06,e=1-.4*Math.pow(Math.abs(x)/W,2),h=WH*(.55+.45*R())*e,z=(R()-.5)*WH*.06,dx=(R()-.5)*WH*.08+x*.06,dz=(R()-.5)*WH*.07,r0=WH*(.05+.025*R());
            tube(m,[[x,-WH*.02,z,r0],[x+dx*.55,h*.55,z+dz*.55,r0*.85],[x+dx*.9,h*.9,z+dz*.9,r0*.45],[x+dx,h,z+dz,WH*.002]],6,(p,f)=>mix(i%3?ice:iceD,tip,Math.min(1,(f||0)*.9)),{round1:false});}
        for(let i=0;i<34;i++){const x=(R()*2-1)*W*.92,y=WH*(.06+.62*R())*(1-.4*Math.pow(Math.abs(x)/W,2)),s=i%2?1:-1,L=WH*(.11+.1*R());// espinhos para fora (frente e trás)
            tube(m,[[x,y,0,WH*.022],[x+(R()-.5)*WH*.06,y+WH*(.03+.06*R()),s*L,WH*.002]],5,(p,f)=>mix(ice,tip,(f||0)*.8),{round1:false});}
        smoothNormals(m,40);return m.data;}
    // Safira rebelde: o rig da rubi rebelde dá ossos, arma, pontos de golpe e golpes; as malhas visíveis passam a ser as da safira
    function sapRebel(RB,P,c){const {H,s}=c,mv=(mb,f)=>{const d=mb.data;for(let i=0;i<d.length;i+=10){const q=f([d[i],d[i+1],d[i+2]]);d[i]=q[0];d[i+1]=q[1];d[i+2]=q[2];}(mb.stones||[]).forEach(st=>st.p=f(st.p));};
        const hp=RB.parts.head.pivot,dy=hp[1]+s(.11)-s(.755);mv(P.head,q=>[q[0],q[1]+dy,q[2]]);// cabeça grande sobre o pescoço da rubi
        mv(P.body,q=>q[1]>s(.42)?[q[0],s(.42)+(q[1]-s(.42))*1.15,q[2]]:q);// corpete um pouco mais alto, até os ombros
        const parts=RB.parts,keep=['weapon','shield','shieldF','bow','bstr','arrowN','quiver'];
        Object.keys(parts).forEach(n=>{if(!keep.includes(n))parts[n].stones=[];});
        ['hips','legL','legR','shinL','shinR','footL','footR'].forEach(n=>{parts[n].data=[];});delete parts.ball;
        ['body','head','armL','armR','foreL','foreR'].forEach(n=>{parts[n].data=P[n].data;parts[n].stones=P[n].stones||[];});
        parts.skirt={data:P.skirt.data,pivot:[0,s(.42),0],parent:null,stones:[]};
        let GSP=null;['body','head','foreL','foreR'].some(n=>{const st=parts[n].stones[0];if(st){GSP=[n,st.p.slice(),st.n.slice()];return true;}return false;});
        return Object.assign(RB,{caste:'sapphire',sapReb:true,smoke:hex(c.V.skin),variant:c.vk,variantName:c.V.n+' rebelde',hair:c.hv+' · franja '+c.fr,gemAt:c.gemAt,gemSide:c.sd,gemCol:hex(c.V.gem),gemSpot:GSP,
            unarmed:['attack','headbutt','leappunch','icewall','dodge'],pts:Object.assign({},RB.pts,{BALL:RB.pts.C}),clips:RB.clips.filter(k=>!['kick','leappunch','spindash','runpunch','flykick','stomp'].includes(k)).concat(['leappunch','icewall','run'])});}
    // a rebelde usa os golpes das quartzo/rubis; a saia acompanha o quadril (sem afundar no chão) e desliza
    function sapRebPose(rig,clip,t,o){const H=rig.H,run=clip==='run';
        if(clip==='gearspin'){// giro de engrenagem (Jade rebelde): gira duas voltas como uma engrenagem, braços abertos e a arma cortando em volta
            const P=quartzPose(rig,'idle',t,o),T=PT0(t,PER.gearspin),ang=gearAng(T),k=Math.min(1,ez0(T/.2))*(1-ez0((T-1.3)/.3)),h=P.hips||{},ht=h.t||[0,0,0];
            P.hips=Object.assign({},h,{ry:(h.ry||0)+ang,t:[ht[0],ht[1]-H*.015*k,ht[2]]});P.skirt={t:P.hips.t,ry:ang,rx:0,rz:0};
            const two=['lanca','martelo'].includes(rig.weapon);if(!two){P.armR={rx:-.15*k,rz:-1.35*k};P.foreR={rx:-.15*k};if(rig.weapon!=='escudo'&&rig.weapon!=='arco'){P.armL={rx:-.15*k,rz:1.35*k};P.foreL={rx:-.15*k};}}
            P.body=Object.assign({},P.body,{rx:.05*k});P.head=Object.assign({},P.head,{rx:-.12*k});return P;}
        if(clip==='icewall'){// ergue a mão livre, desce num gesto firme e o gelo brota do chão à frente; a saia se abre com o impulso
            const P=quartzPose(rig,'idle',t,o),T=PT0(t,PER.icewall),ez=x=>x<0?0:x>1?1:x*x*(3-2*x),up=ez(T/.42)*(T<.5?1:0),dn=T>=.42?ez((T-.42)/.13):0,back=T>1?ez((T-1)/.5):0,k=1-back;
            const wk=rig.weaponKind,fr=wk==='r_lanca'||wk==='r_martelo'?null:wk==='r_arco'||wk==='r_escudo'?'R':'L';
            const lean=(-.12*up+.24*dn)*k;P.body=Object.assign({},P.body,{rx:((P.body&&P.body.rx)||0)+lean,t:[0,-H*.03*dn*k,0]});P.head=Object.assign({},P.head,{rx:((P.head&&P.head.rx)||0)-lean*.6+.12*dn*k});
            if(fr){P['arm'+fr]={rx:T<.42?-2.5*up:(-2.5+1.3*dn)*k,rz:(fr==='L'?.15:-.15)*(up+dn)*k};P['fore'+fr]={rx:-.35*up*(1-dn)};}
            P.skirt={t:[0,0,0],rx:-.06*dn*k,rz:0};return P;}
        const P=quartzPose(rig,run?'walk':clip,t,run?Object.assign({},o,{freq:(o.freq||1.3)*1.2}):o),h=P.hips||{},ht=h.t||[0,0,0];
        P.skirt={t:[ht[0],Math.max(ht[1],-H*.015),ht[2]],ry:h.ry||0,rx:(h.rx||0)*.35,rz:(h.rz||0)*.35};
        if(clip==='walk'||run){const ph=t*TAU*(o.freq||1.05)*(run?1:.8);P.skirt.rx+=-Math.sin(ph*2-.5)*(run?.05:.03)-(run?.06:.025);P.skirt.rz+=-Math.sin(ph-.7)*(run?.06:.035);
            if(run){const b=P.body=P.body||{};b.rx=(b.rx||0)+.12;const hd=P.head=P.head||{};hd.rx=(hd.rx||0)-.1;}}
        return P;}
    const gearAng=T=>ez0((T-.15)/1.15)*TAU*2;
    // poses da Safira: o vestido desliza (sem passos); o corpo balança de leve e a saia acompanha com atraso
    function sapPose(rig,clip,t,o){o=o||{};const P={},H=rig.H,ez=x=>x<0?0:x>1?1:x*x*(3-2*x),pul=(T,a,b,c,d)=>T<a?0:T<b?1-Math.pow(1-(T-a)/(b-a),2):T<c?1:T<d?1-ez((T-c)/(d-c)):0;
        // caminhada: desliza; os passos escondidos empurram a frente da saia a cada passo, o quadril gira de leve e a cabeça compensa
        if(clip==='walk'){const ph=t*TAU*(o.freq||1.05)*.8,s1=Math.sin(ph),s2=Math.sin(ph*2),lag=Math.sin(ph-.7);
            P.body={t:[0,(1-Math.cos(ph*2))*H*.0045,0],rx:.04+s2*.008,rz:s1*.022,ry:s1*.045};
            P.skirt={rx:-Math.sin(ph*2-.5)*.03-.025,rz:-lag*.035,ry:-Math.sin(ph-.4)*.03};
            P.head={ry:-s1*.05,rz:-s1*.02,rx:.04-s2*.012};
            const ar=Math.sin(ph*2-.9)*.025;P.armL={rx:ar};P.armR={rx:ar};}
        // corrida: inclina para frente, pequenos saltos, a saia vai para trás e ondula; mãos apertadas junto ao peito
        else if(clip==='run'){const ph=t*TAU*(o.freq||1.3)*.9,s1=Math.sin(ph),s2=Math.sin(ph*2),hop=Math.abs(Math.sin(ph));
            P.body={t:[0,H*(.012+hop*.022),0],rx:.17+s2*.02,rz:s1*.045,ry:s1*.07};
            P.skirt={rx:-.08+Math.sin(ph*2-1.1)*.05,rz:-Math.sin(ph-1)*.07,ry:-Math.sin(ph-.6)*.05};
            P.head={rx:-.13-s2*.03,ry:-s1*.08,rz:-s1*.03};
            const ar=-.16+Math.sin(ph*2-1.2)*.05;P.armL={rx:ar};P.armR={rx:ar};}
        else if(clip==='hurt'||clip==='flinch'){const k=pul(t%1.4,0,.1,.25,.9);P.body={rx:-.22*k};P.head={rx:-.25*k};P.skirt={rx:.12*k};}
        else if(clip==='hurtHeavy'||clip==='flinchHeavy'){const k=pul(t%1.6,0,.12,.45,1.3);P.body={rx:-.42*k,t:[0,0,-H*.12*k]};P.head={rx:-.35*k};P.skirt={rx:.25*k};}
        else if(clip==='stun'){const w=Math.sin(t*2.6);P.body={rz:w*.08,rx:.1};P.head={rx:.3,rz:-w*.14};P.skirt={rz:-w*.05};}
        else if(clip==='bound'){const w=Math.sin(t*14)*.05;P.body={rz:w};P.head={rz:-w*1.5};}
        // à espera de uma visão: imóvel, a cabeça se ergue devagar, as mãos sobem um pouco junto ao peito
        else if(clip==='vision'){const b=Math.sin(t*TAU/4.5),k=1;P.body={t:[0,b*H*.0015,0],rx:-.02*k};P.head={rx:-.12*k+b*.01,ry:Math.sin(t*.21)*.04};P.armL={rx:-.08*k};P.armR={rx:-.08*k};P.skirt={rz:Math.sin(t*.5)*.003};}
        // parada: respira (peito sobe, mãos acompanham), troca o peso de tempos em tempos, olha em volta com pausas e inclina a cabeça
        else{const b=Math.sin(t*TAU/3.6),sh=ez((Math.sin(t*TAU/7.5)+1)/2)*2-1,seg=Math.floor(t/2.8),fr=(t/2.8)-seg,h1=Math.sin(seg*12.9898)*43758.5453,h0=Math.sin((seg-1)*12.9898)*43758.5453,
                tg=k=>(k-Math.floor(k))*2-1,look=tg(h0)+(tg(h1)-tg(h0))*ez(fr/.35),tilt=Math.sin(t*.31)*Math.max(0,Math.sin(t*.17));
            P.body={t:[0,b*H*.0025,0],rx:.01+b*.008,rz:sh*.018,ry:sh*.02};P.skirt={rz:-sh*.012+Math.sin(t*.9-.8)*.004,rx:-b*.004};
            P.head={ry:look*.35,rx:.06+b*.012-Math.abs(look)*.02,rz:-sh*.015+tilt*.08};const ar=-b*.02;P.armL={rx:ar};P.armR={rx:ar};}
        return P;}
    // =====================================================================
    // JADES (aristocratas): vestidos sem pernas, braços cruzados no peito com as mãos para cima, olhos fechados e o queixo
    // erguido. Formas de saia: cone, estrela (prisma em estrela listrado, babado em zigue-zague), engrenagem (dentes e tampa),
    // sino e coluna; jades coloridas (verdes e outras cores) usam sino, coluna ou cone.
    // =====================================================================
    const JADE_VAR={
        cone:{n:'Jade Cone',shape:'cone',skin:'#c9c3f0',dress:'#8f86d8',dress2:'#e8e6fb',top:'#6f66c4',sleeve:'#eef0fb',hair:'#eef1fb',gem:'#b9b2ee',hs:['gota','gota','chama'],sh:['asas','ombreira'],w:2},
        estrela:{n:'Jade Estrela',shape:'estrela',skin:'#efb8ee',dress:'#e9a6e8',dress2:'#ecebf7',top:'#7a5aa8',sleeve:'#e6e3f6',hair:'#d9d2ee',gem:'#c9a3e8',hs:['coque','gota'],sh:['asas'],w:2},
        engrenagem:{n:'Jade Engrenagem',shape:'engrenagem',skin:'#c1b6e6',dress:'#a99ae0',dress2:'#e9e5f8',top:'#5b4f9e',sleeve:'#9a8fc4',hair:'#8d84a8',gem:'#b4a6e6',hs:['cilindro','cilindro','coque'],sh:['bufante'],w:2},
        verde:{n:'Jade Verde',shape:['coluna','sino'],skin:'#79e0b4',dress:'#5fd8a6',dress2:'#2f9f72',top:'#3fbf8c',sleeve:'#5fd8a6',hair:'#2a7a5a',gem:'#3da36a',hs:['longo','chanel'],sh:['bufante','ombreira'],w:1.5},
        limao:{n:'Jade Limão',shape:['sino','cone'],skin:'#d9f2b0',dress:'#d6ec7e',dress2:'#a9cf5c',top:'#9ccf5a',sleeve:'#a9dd6e',hair:'#dcef78',gem:'#7fc94f',hs:['chapeu','chama','chanel'],sh:['ombreira','bufante'],w:1.5},
        oliva:{n:'Jade Oliva',shape:['sino','cone'],skin:'#c8e6a8',dress:'#a9b956',dress2:'#d1dd7c',top:'#8d9c3d',sleeve:'#c9d870',hair:'#c3d35a',gem:'#9bb446',hs:['chama','chapeu'],sh:['ombreira'],w:1},
        menta:{n:'Jade Menta',shape:'coluna',skin:'#9fe3c8',dress:'#2f7f6a',dress2:'#69c9a8',top:'#3c9a80',sleeve:'#7fd6b9',hair:'#1f6b55',gem:'#58b896',hs:['chanel','longo'],sh:['bufante'],w:1},
        ambar:{n:'Jade Âmbar',shape:['estrela','engrenagem'],skin:'#f0b98a',dress:'#e8a56a',dress2:'#f7e3c8',top:'#b8703a',sleeve:'#e6b48a',hair:'#c98a52',gem:'#e0a060',hs:['chanel','coque'],sh:['asas','bufante'],w:1},
        rosa:{n:'Jade Rosa',shape:['sino','estrela'],skin:'#f4c6e0',dress:'#e8a3cc',dress2:'#f7dceb',top:'#c06aa0',sleeve:'#f3d3e6',hair:'#e6b3d4',gem:'#e58fbf',hs:['coque','chanel'],sh:['bufante','asas'],w:1},
        lavanda:{n:'Jade Lavanda',shape:'sino',skin:'#c9a6e0',dress:'#a07cc8',dress2:'#7c58a8',top:'#8a66b8',sleeve:'#b896d8',hair:'#9a72c0',gem:'#b48ee0',hs:['coque','chanel'],sh:['bufante'],w:1},
        celeste:{n:'Jade Celeste',shape:['estrela','cone'],skin:'#b8cff2',dress:'#8fb0e6',dress2:'#eef3fb',top:'#5f7fc4',sleeve:'#e3ebf8',hair:'#eaf0fb',gem:'#9fbbe9',hs:['gota','coque'],sh:['asas'],w:1}};
    const JADE_SHAPES=['cone','estrela','engrenagem','sino','coluna'],JADE_HAIR=['gota','chama','coque','chanel','longo','chapeu','cilindro'];
    function jadeRig(o){const R=rng(seedOf(o.seed??0)*7+29);let H=o.height||heightOf('jade',o.seed);R();
        const vk=JADE_VAR[o.variant]?o.variant:pickVar(R,JADE_VAR),V=JADE_VAR[vk],lum=(R()-.5)*.08,pk=a=>Array.isArray(a)?a[Math.floor(R()*a.length)%a.length]:a;
        const shape=JADE_SHAPES.includes(o.shape)?o.shape:pk(V.shape),hv=JADE_HAIR.includes(o.hairVar)?o.hairVar:pk(V.hs),shK=pk(V.sh);
        const skin=shade(o.color?hex(o.color):hex(V.skin),lum),skin2=shade(skin,-.12),dress=shade(hex(V.dress),lum*.5),dress2=hex(V.dress2),dressD=shade(dress,-.2),top=hex(V.top),sleeve=hex(V.sleeve),hairC=shade(hex(V.hair),lum*.4),dark=shade(skin,-.55);
        const s=v=>v*H,P={skirt:mesh(),body:mesh(),head:mesh(),armL:mesh(),armR:mesh(),foreL:mesh(),foreR:mesh()};Object.values(P).forEach(m=>m.solid=true);const Sk=P.skirt,B=P.body,Hm=P.head,WY=.44;
        // rebelde armada: ossos, arma e golpes da rubi rebelde (mesma altura), com os ombros estreitados para o corpo da Jade
        const RB=SAP_REB.includes(o.weapon)?quartzRig({caste:'ruby',seed:o.seed,weapon:o.weapon,swordVar:o.swordVar,height:H,diamondColor:o.diamondColor,gemAt:'chest'}):null;
        if(RB)slimRig(RB,.66);
        // ---------------- saia
        const bands=(surf,yTop,w0,w1,col)=>{for(let j=0;j<10;j++){const y0=yTop-j*yTop/10,y1=Math.max(.015,y0-yTop/10),w=y=>w0+(w1-w0)*(yTop-y)/yTop;decal(Sk,surf,[[-s(w(y0)),s(y0)],[s(w(y0)),s(y0)],[s(w(y1)),s(y1)],[-s(w(y1)),s(y1)]],col,s(.004));}};
        if(shape==='cone'||shape==='sino'||shape==='coluna'){
            const SR=(shape==='cone'?[[0,.24,.22],[.02,.245,.225],[.15,.2,.185],[.3,.145,.135],[WY,.085,.075]]:shape==='sino'?[[0,.25,.24],[.02,.26,.25],[.1,.252,.242],[.2,.222,.212],[.3,.17,.16],[.38,.12,.11],[WY,.085,.075]]:[[0,.15,.13],[.02,.155,.135],[.2,.13,.115],[.35,.1,.09],[WY,.085,.075]]).map(([y,a,b])=>[s(y),s(a),s(b)]);
            const ST=lathe(Sk,SR,shape==='coluna'?20:26,k=>k===0?dressD:dress);
            if(shape==='coluna'){const L=y=>.015-.085*(WY-y)/WY,Rr=y=>L(y)+.05+.04*(WY-y)/WY;for(let j=0;j<10;j++){const y0=WY-.005-j*.043,y1=Math.max(.015,y0-.043);decal(Sk,ST,[[s(L(y0)),s(y0)],[s(Rr(y0)),s(y0)],[s(Rr(y1)),s(y1)],[s(L(y1)),s(y1)]],dress2,s(.004));}}// painel cruzado
            else bands(ST,WY-.005,.03,shape==='cone'?.11:.13,dress2);}
        else if(shape==='estrela'){const K=8,Ro=s(.205),Ri=s(.145),y1=s(.35),pt=(j,r,y)=>{const a=j*Math.PI/K;return [Math.sin(a)*r,y,Math.cos(a)*r];},rj=j=>j%2?Ri:Ro;
            for(let j=0;j<2*K;j++){const a=pt(j,rj(j),0),b=pt(j+1,rj(j+1),0),c=pt(j+1,rj(j+1),y1),d=pt(j,rj(j),y1);Sk.quad(a,b,c,d,(Math.floor(j/2)+(j%2))%2?dress2:dress,0);}// listras: cada face uma cor
            for(let j=0;j<2*K;j++){const a=pt(j,rj(j)*1.02,y1),b=pt(j+1,rj(j+1)*1.02,y1),c=pt(j+1,s(.088),s(WY)),d=pt(j,s(.088),s(WY));Sk.quad(a,b,c,d,top,0);}
            for(let j=0;j<2*K;j+=2){const tip=pt(j,Ro*1.06,s(.27)),l=pt(j-.8,Ro*.98,y1+s(.012)),r=pt(j+.8,Ro*.98,y1+s(.012));Sk.tri(l,r,tip,top,0);Sk.tri(r,l,tip,top,0);}}// babado em zigue-zague
        else{const N=8,Rb=s(.165),Rt=s(.212),y1=s(.33),y2=s(.385),pts=[];for(let i=0;i<N;i++){const a0=i*TAU/N,p=TAU/N;pts.push([Rb,a0,0],[Rb,a0+.22*p,0],[Rt,a0+.22*p,1],[Rt,a0+.78*p,1],[Rb,a0+.78*p,0]);}
            const P3=([r,a],y,k)=>[Math.sin(a)*r*k,y,Math.cos(a)*r*k];
            for(let i=0;i<pts.length;i++){const A=pts[i],Bq=pts[(i+1)%pts.length],c=A[2]&&Bq[2]?dress2:!A[2]&&!Bq[2]?dressD:dress;Sk.quad(P3(A,0,1),P3(Bq,0,1),P3(Bq,y1,1),P3(A,y1,1),c,0);// dentes da engrenagem
                Sk.quad(P3(A,y1,1.07),P3(Bq,y1,1.07),P3(Bq,y2,1.07),P3(A,y2,1.07),top,0);Sk.tri([0,y2,0],P3(A,y2,1.07),P3(Bq,y2,1.07),shade(top,.08),0);Sk.tri([0,y1,0],P3(Bq,y1,1.07),P3(A,y1,1.07),top,0);}// tampa
            lathe(Sk,[[y2,s(.15),s(.14)],[s(.415),s(.11),s(.1)],[s(WY),s(.085),s(.075)]],18,()=>shade(top,-.08),{bottom:false});}
        // ---------------- corpete, pescoço
        const BR=[[WY,.09,.075],[.5,.1,.076],[.56,.106,.08],[.6,.1,.073],[.614,.097,.068],[.626,.083,.058],[.635,.058,.044],[.642,.034,.03]].map(([y,a,b])=>[s(y),s(a),s(b)]);
        const BT=lathe(B,BR,22,()=>top);decal(B,BT,[[0,s(.6)],[s(.035),s(.57)],[0,s(.52)],[-s(.035),s(.57)]],shade(top,.18),s(.004));// detalhe do decote
        seg(B,[0,s(.62),0],[0,s(.68),0],s(.026),s(.025),12,skin,0);
        // ombros
        [-1,1].forEach(sd=>{const A=sd<0?P.armR:P.armL,x=v=>sd*s(v);
            if(shK==='bufante')ell(A,[x(.105),s(.605),0],s(.05),s(.045),s(.048),sleeve,0,{lat:7,lon:12});
            else if(shK==='ombreira')tube(A,[[x(.06),s(.63),0,s(.04)],[x(.13),s(.628),0,s(.03)],[x(.18),s(.645),0,s(.004)]],8,()=>sleeve,{flat:.45,round1:false});
            else[[.2,.7,.0],[.19,.66,-.01],[.17,.62,-.02]].forEach(([ex,ey,ez],k)=>tube(A,[[x(.08),s(.6),s(-.02),s(.03)],[x((.08+ex)/2),s((.6+ey)/2+.01),s(-.03+ez),s(.026)],[x(ex),s(ey),s(-.035+ez),s(.004)]],7,()=>shade(sleeve,-.03*k),{flat:.35,round1:false}));});// asinhas
        // braços cruzados: cada antebraço cruza para o lado oposto e as mãos sobem junto ao peito
        let AR={};if(RB){AR=RB.armRest;[-1,1].forEach(sd=>{const U=sd<0?P.armR:P.armL,Fm=sd<0?P.foreR:P.foreL,{S,E,F}=AR[sd<0?'R':'L'],m=(a,b)=>a.map((v,i)=>(v+b[i])/2);// braços livres para lutar
            tube(U,[[S[0],S[1]-s(.015),S[2],s(.023)],[...m(S,E),s(.022)],[...E,s(.02)]],10,()=>skin,{});ell(Fm,E,s(.02),s(.02),s(.02),skin,0,{lat:6,lon:8});
            tube(Fm,[[...E,s(.02)],[...m(E,F),s(.018)],[F[0],F[1]+s(.02),F[2],s(.016)]],10,()=>skin,{});ell(Fm,[F[0],F[1]-s(.004),F[2]],s(.02),s(.027),s(.018),skin2,0,{lat:6,lon:10});});}
        else{[-1,1].forEach(sd=>{const A=sd<0?P.armR:P.armL,S=[sd*s(.1),s(.6),0],E=[sd*s(.125),s(.5),s(.05)],zf=sd<0?s(.125):s(.112),W=[-sd*s(.035),s(.585),zf];
            tube(A,[[S[0],S[1]-s(.02),S[2],s(.022)],[sd*s(.118),s(.55),s(.02),s(.022)],[...E,s(.021)]],10,()=>skin,{});
            const Fm=sd<0?P.foreR:P.foreL;ell(Fm,E,s(.021),s(.021),s(.021),skin,0,{lat:6,lon:8});// cotovelo (o antebraço é uma peça própria, para o baile)
            tube(Fm,[[...E,s(.021)],[sd*s(.04),s(.545),zf-s(.01),s(.019)],[...W,s(.017)]],10,()=>skin,{});
            ell(Fm,[W[0]-sd*s(.008),W[1]+s(.03),W[2]],s(.017),s(.036),s(.011),skin2,0,{lat:6,lon:10});AR[sd<0?'R':'L']={S,E,F:[W[0],W[1]+s(.02),W[2]]};});}
        // ---------------- cabeça: olhos fechados, queixo erguido (na pose)
        const cyl=hv==='cilindro',hc=[0,s(.745),cyl?s(.018):0],hr=[s(.072),s(.08),s(.07)],fz=(x,y)=>hc[2]+hr[2]*Math.sqrt(Math.max(0,1-(x/hr[0])**2-((y-hc[1])/hr[1])**2));
        ell(Hm,hc,hr[0],hr[1],hr[2],skin,0,{lat:12,lon:18});ell(Hm,[0,s(.738),fz(0,s(.738))-s(.002)],s(.008),s(.012),s(.009),skin2,0,{lat:4,lon:8});
        [-1,1].forEach(k=>tube(Hm,[[k*s(.016),s(.757),fz(k*s(.016),s(.757))+s(.001),s(.0028)],[k*s(.028),s(.753),fz(k*s(.028),s(.753))+s(.001),s(.003)],[k*s(.04),s(.757),fz(k*s(.04),s(.757))+s(.001),s(.0028)]],5,()=>dark,{}));
        tube(Hm,[[-s(.01),s(.708),fz(-s(.01),s(.708))+s(.001),s(.0026)],[s(.01),s(.709),fz(s(.01),s(.709))+s(.001),s(.0026)]],5,()=>shade(dark,.15),{});
        // ---------------- cabelo
        const hcol=()=>shade(hairC,(R()-.5)*.06),cap=()=>ell(Hm,[0,s(.758),hc[2]-s(.012)],s(.078),s(.078),s(.074),hairC,0,{lat:10,lon:16});
        const strands=(yEnd,spread)=>{for(let a=65;a<=295;a+=13){const th=a*Math.PI/180,sx=Math.sin(th),cz=Math.cos(th),r0=[sx*s(.074),s(.795),cz*s(.07)-s(.01)];
            tube(Hm,[[...r0,s(.024)],[sx*s(.082),s(.74),cz*s(.078)-s(.012),s(.024)],[sx*s(.085*spread),s(yEnd+.03),cz*s(.08*spread)-s(.015),s(.02)],[sx*s(.086*spread),s(yEnd),cz*s(.08*spread)-s(.016),s(.012)]],8,()=>hcol(),{});}};
        const fringe=(y)=>{for(let i=0;i<9;i++){const u=i/8*2-1,x=s(.062)*u;tube(Hm,[[x*.5,s(.81),fz(x*.5,s(.8))+s(.006),s(.018)],[x,s(.79),fz(x,s(.79))+s(.008),s(.016)],[x*1.04,s(y),fz(x*1.04,s(y))+s(.007),s(.01)]],6,()=>hcol(),{});}};
        if(hv==='gota'){cap();tube(Hm,[[0,s(.77),hc[2]-s(.012),s(.08)],[0,s(.84),-s(.016),s(.07)],[0,s(.92),-s(.02),s(.04)],[0,s(.99),-s(.022),s(.003)]],16,()=>hairC,{round1:false});fringe(.79);}
        else if(hv==='chama'){cap();tube(Hm,[[0,s(.77),hc[2]-s(.012),s(.078)],[s(.012),s(.85),-s(.018),s(.062)],[s(.045),s(.92),-s(.024),s(.03)],[s(.09),s(.975),-s(.03),s(.003)]],14,()=>hairC,{round1:false});fringe(.785);}
        else if(hv==='coque'){cap();[[-.06,.77],[.06,.77],[-.07,.72],[.07,.72],[-.04,.81],[.04,.81],[0,.825]].forEach(([x,y])=>ell(Hm,[s(x),s(y),hc[2]-s(.02)],s(.048),s(.044),s(.05),hcol(),0,{lat:6,lon:10}));
            ell(Hm,[0,s(.87),-s(.01)],s(.04),s(.034),s(.04),hairC,0,{lat:8,lon:12});tube(Hm,Array.from({length:13},(_,i)=>{const a=i/12*TAU;return [Math.cos(a)*s(.033),s(.845),-s(.01)+Math.sin(a)*s(.033),s(.006)];}),6,()=>shade(top,.1),{round0:false,round1:false});fringe(.785);}
        else if(hv==='chanel'){cap();strands(.68,1.05);fringe(.775);}
        else if(hv==='longo'){cap();strands(.47,1.2);fringe(.77);}
        else if(hv==='chapeu'){cap();[-1,1].forEach(k=>tube(Hm,[[k*s(.03),s(.8),-s(.01),s(.055)],[k*s(.11),s(.85),-s(.02),s(.04)],[k*s(.17),s(.9),-s(.03),s(.018)],[k*s(.2),s(.95),-s(.035),s(.003)]],12,()=>hairC,{round1:false}));
            tube(Hm,[[-s(.06),s(.83),fz(0,s(.82))-s(.01),s(.012)],[0,s(.845),fz(0,s(.83)),s(.013)],[s(.06),s(.83),fz(0,s(.82))-s(.01),s(.012)]],8,()=>shade(hairC,-.15),{});fringe(.785);}
        else{// cilindro deitado: a cabeça encaixada num tambor de cabelo, rosto à frente
            seg(Hm,[-s(.115),s(.77),-s(.02)],[s(.1),s(.77),-s(.02)],s(.088),s(.088),20,hairC,0);ell(Hm,[-s(.116),s(.77),-s(.02)],s(.006),s(.088),s(.088),shade(hairC,.35),0,{lat:8,lon:16});ell(Hm,[s(.101),s(.77),-s(.02)],s(.006),s(.088),s(.088),shade(hairC,-.1),0,{lat:8,lon:16});}
        // ---------------- pedra
        const K=CASTE.jade,sd=R()<.5?-1:1,gemAt=o.gemAt||pickWeighted(R,K.p,K.s),so={stoneColor:V.gem},gs=s(.022);
        if(gemAt==='forehead')setStone(Hm,'jade',so,[0,s(.79),fz(0,s(.79))+s(cyl?.002:.012)],[0,.3,1],gs);
        else if(gemAt==='cheek')setStone(Hm,'jade',so,[sd*s(.04),s(.728),fz(sd*s(.04),s(.728))],V3.norm([sd*.5,0,1]),gs*.8);
        else if(gemAt==='neck')setStone(B,'jade',so,[0,s(.655),s(.026)],[0,0,1],gs*.8);
        else if(gemAt==='shoulder')setStone(B,'jade',so,[sd*s(.085),s(.615),s(.03)],V3.norm([sd*.4,.6,.6]),gs*.8);
        else if(gemAt==='navel')setStone(B,'jade',so,[0,s(.475),BT.z(0,s(.475))+s(.004)],[0,0,1],gs);
        else setStone(B,'jade',so,[0,s(.6),BT.z(0,s(.6))+s(.004)],[0,.2,1],gs);
        Sk!==null&&smoothNormals(Sk,shape==='estrela'||shape==='engrenagem'?20:42);[B,Hm,P.armL,P.armR,P.foreL,P.foreR].forEach(m=>smoothNormals(m,42));
        if(RB){const parts=RB.parts,keep=RB.wpn||[];Object.keys(parts).forEach(n=>{if(!keep.includes(n))parts[n].stones=[];});
            ['hips','legL','legR','shinL','shinR','footL','footR'].forEach(n=>{if(parts[n])parts[n].data=[];});delete parts.ball;
            ['body','head','armL','armR','foreL','foreR'].forEach(n=>{parts[n].data=P[n].data;parts[n].stones=P[n].stones||[];});
            parts.skirt={data:P.skirt.data,pivot:[0,s(WY),0],parent:null,stones:[]};
            let GSP=null;['body','head'].some(n=>{const st=parts[n].stones[0];if(st){GSP=[n,st.p.slice(),st.n.slice()];return true;}return false;});
            const GR={cone:[.235,.245,0,0],sino:[.255,.26,0,0],coluna:[.15,.155,0,0],estrela:[.175,.205,8,0],engrenagem:[.19,.212,8,Math.PI/8]}[shape];
            return Object.assign(RB,{caste:'jade',sapReb:true,jadeReb:true,smoke:hex(V.skin),variant:vk,variantName:V.n+' rebelde',shape,hair:hv+' · '+shK,gemAt,gemSide:sd,gemCol:hex(V.gem),gemSpot:GSP,gear:{Rp:s(GR[0]),Rt:s(GR[1]),n:GR[2],off:GR[3]},
                unarmed:['attack','headbutt','gearspin','dodge'],pts:Object.fromEntries(Object.entries(Object.assign({},RB.pts,{BALL:RB.pts.C})).filter(([k,v])=>v&&parts[v[0]])),
                clips:RB.clips.filter(k=>!['kick','leappunch','spindash','runpunch','flykick','stomp','summon','powerup','slide'].includes(k)).concat(['run','gearspin'])});}
        const piv={skirt:[0,s(WY),0],body:[0,s(WY),0],head:[0,s(.66),0],armL:[s(.1),s(.6),0],armR:[-s(.1),s(.6),0],foreL:[s(.125),s(.5),s(.05)],foreR:[-s(.125),s(.5),s(.05)]},par={skirt:'body',body:null,head:'body',armL:'body',armR:'body',foreL:'armL',foreR:'armR'};
        const parts={};Object.keys(P).forEach(n=>parts[n]={data:P[n].data,pivot:piv[n],parent:par[n],stones:P[n].stones||[]});
        // engrenagem da saia (para o baile): raio primitivo, raio externo, nº de dentes e o ângulo de um dente
        const GR={cone:[.235,.245,0,0],sino:[.255,.26,0,0],coluna:[.15,.155,0,0],estrela:[.175,.205,8,0],engrenagem:[.19,.212,8,Math.PI/8]}[shape];
        return {caste:'jade',style:'jade',armRest:AR,smoke:hex(V.skin),H,gear:{Rp:s(GR[0]),Rt:s(GR[1]),n:GR[2],off:GR[3]},variant:vk,variantName:V.n,shape,hair:hv+' · '+shK,gemAt,gemSide:sd,gemCol:hex(V.gem),parts,legLen:s(.3),
            pts:{L:['foreL',AR.L.F],R:['foreR',AR.R.F],H:['head',[0,s(.8),s(.07)]],C:['body',[0,s(.55),s(.09)]]},clips:['idle','walk','run','panic','dance','ball','grace','bow','hurt','hurtHeavy','flinch','flinchHeavy','bound','clash','stun']};}
    // pose das Jades: o mesmo deslizar das Safiras, com o queixo erguido e um balanço lento e pomposo
    const ARM_UP=[.25,2.35,0],FORE_UP=[0,-3.55,0];// braços em arco acima da cabeça (en haut)
    const JADE_Q={cheek:[-.89,-1.264,.917,.319],front:[.206,-2.002,.006,.917],wave:[-.113,-2.85,0,1.99]};// [rx,rz,ry,antebraço] do braço esquerdo
    function jadePose(rig,clip,t,o){
        // baile: a saia fica sempre nivelada e presa ao giro do corpo (é a engrenagem); o tronco ondula por cima dela
        if(clip==='dance'){const H=rig.H,w=t*TAU*.45,s1=Math.sin(w),c1=Math.cos(w*.5);
            const b={t:[0,H*.006*(1-Math.cos(w*2)),0],rx:-.03+s1*.02,rz:.05*c1};
            return {body:b,skirt:{rx:-b.rx,rz:-b.rz},head:{rx:-.2+Math.sin(w*2)*.03,rz:-.06*c1,ry:s1*.06},armL:{rx:-.14+s1*.04},armR:{rx:-.14-s1*.04}};}
        // coreografia do baile (ciclo de 6,8 s, o mesmo do salão): 0–2,2 s os braços sobem com graça (e elas se afastam),
        // 2,2–4,2 s descem (e se aproximam da parceira), 4,2–6,8 s giram rolando como engrenagens para o lado
        if(clip==='ball'||clip==='grace'){const H=rig.H,ez=x=>x<0?0:x>1?1:x*x*(3-2*x),T=clip==='grace'?1.9:((t%6.8)+6.8)%6.8;
            const k=T<2.2?ez(T/1.5):T<4.2?1-ez((T-2.2)/1.6):0,rl=T>=4.2?Math.sin((T-4.2)/2.6*Math.PI):0,w=t*TAU*.45;
            const b={t:[0,H*(.018*k+.006*rl),0],rx:-.03*k+.03*rl,rz:.02*Math.sin(w)*(1-k)};
            return {body:b,skirt:{rx:-b.rx,rz:-b.rz},head:{rx:-.2-.12*k,ry:.05*Math.sin(w*.5)*(1-k),rz:.04*k},
                armL:{rx:-ARM_UP[0]*k,rz:ARM_UP[1]*k,ry:ARM_UP[2]*k},armR:{rx:-ARM_UP[0]*k,rz:-ARM_UP[1]*k,ry:-ARM_UP[2]*k},foreL:{rx:-FORE_UP[0]*k,rz:FORE_UP[1]*k,ry:FORE_UP[2]*k},foreR:{rx:-FORE_UP[0]*k,rz:-FORE_UP[1]*k,ry:-FORE_UP[2]*k}};}
        // reverência: inclina o tronco com o queixo ainda altivo; a saia não se mexe
        if(clip==='bow'){const ez=x=>x<0?0:x>1?1:x*x*(3-2*x),T=t%3.2,k=ez(T/.7)*(1-ez((T-2)/.9));
            return {body:{rx:.36*k,t:[0,-rig.H*.012*k,0]},skirt:{rx:-.36*k},head:{rx:.12*k-.13*(1-k)},armL:{rx:-.12*k},armR:{rx:-.12*k}};}
        // desespero: mãos no rosto, tremendo, olhando para os lados; joelhos cedem e o corpo se encolhe
        if(clip==='panic'){const H=rig.H,w=t*TAU/1.6,tr=Math.sin(t*47)*.025,look=Math.sin(w)*.55,sob=.5+.5*Math.sin(w*2),C=JADE_Q.cheek,F=JADE_Q.front,k=.75+.25*Math.sin(w*.5);
            const arm=(sd,ph)=>{const m=sd==='L'?1:-1,u=k+.15*Math.sin(w*2+ph),q=C.map((v,i)=>F[i]+(v-F[i])*u);return [{rx:q[0]+tr,rz:q[1]*m,ry:q[2]*m},{rx:q[3]+tr*2}];};
            const [aL,fL]=arm('L',0),[aR,fR]=arm('R',1.3),b={t:[0,-H*(.012+.006*sob),0],rx:.12+.03*sob,rz:tr*.6,ry:look*.25};
            return {body:b,skirt:{rx:-b.rx*.6,rz:-b.rz,ry:-b.ry},head:{rx:-.05+.08*sob,ry:look*.7,rz:tr},armL:aL,foreL:fL,armR:aR,foreR:fR};}
        // fuga: corre inclinada pedindo socorro, braços erguidos se debatendo, olhando para trás de vez em quando
        if(clip==='run'){const P=sapPose(rig,'run',t,o),ph=t*TAU*(o.freq||1.3)*.9,W=JADE_Q.wave,F=JADE_Q.front,back=Math.pow(Math.max(0,Math.sin(t*1.7)),6);
            const arm=(sd,s0)=>{const m=sd==='L'?1:-1,u=.5+.5*Math.sin(ph*1.5+s0),q=F.map((v,i)=>v+(W[i]-v)*u);P['arm'+sd]={rx:q[0],rz:q[1]*m,ry:q[2]*m};P['fore'+sd]={rx:q[3]};};
            arm('L',0);arm('R',Math.PI);P.body=Object.assign({},P.body,{rx:((P.body&&P.body.rx)||0)+.06});P.skirt=Object.assign({},P.skirt,{rx:-P.body.rx+.07});P.head=Object.assign({},P.head,{rx:-.25,ry:1.1*back*(Math.sin(t*.9)>0?1:-1)});return P;}
        const P=sapPose(rig,clip,t,o),hd=P.head=P.head||{};
        if(!['hurt','hurtHeavy','flinch','flinchHeavy','stun'].includes(clip)){hd.rx=(hd.rx||0)-.13;const b=P.body=P.body||{};b.ry=(b.ry||0)+Math.sin(t*.6)*.05;b.rz=(b.rz||0)+Math.sin(t*.6+1)*.012;}
        return P;}
    // =====================================================================
    // PERIDOTOS — referências enviadas: pouco mais baixas que as Quartzo, corpo esguio de collant escuro com legging,
    // botas e luvas; algumas com o colete cropped de ombros pontudos, outras sem; cabelo armado em forma geométrica,
    // visor sobre os olhos e o losango do peito na cor da Diamante. Três tons: Peridoto, Olivina e Crisólita.
    // O esqueleto (e com ele andar, correr e os golpes) é o das Quartzo, estreitado; as peças visíveis são próprias.
    const PER_VAR={
        peridoto:{n:'Peridoto',skin:'#8ee05c',top:'#3fbd4e',suit:'#123f27',legs:'#2fa352',boots:'#0f3522',hair:'#f2f6b2',visor:'#c8f5d2',gem:'#7fe04c',w:3},
        olivina:{n:'Olivina',skin:'#b8de64',top:'#79a72f',suit:'#273d11',legs:'#84b23d',boots:'#2a3d12',hair:'#f4f8d6',visor:'#e8f7c2',gem:'#abd84a',w:2},
        crisolita:{n:'Crisólita',skin:'#95e3c2',top:'#2d9e88',suit:'#0f3d37',legs:'#17524b',boots:'#0d2e2a',hair:'#dff7ec',visor:'#c0f3e6',gem:'#3ccaa8',w:2}};
    const PER_HAIR=['losango','triangulo','redondo','trapezio','hexagono'];
    // NEFRITAS — mesma altura das Peridoto, ainda mais magras, pescoço longo; um único olho grande no meio do rosto;
    // o alto da cabeça é calvo (capuz escuro ou manchas escuras dos lados) e o cabelo só nasce dos lados e atrás.
    // Collant escuro com um painel verde (barriga, faixa da cintura ou busto), frisos verdes, luvas e botas;
    // às vezes gola branca felpuda ou ombreiras felpudas.
    const NEP_VAR={
        nefrita:{n:'Nefrita',skin:'#41b354',cap:'#0d1610',suit:'#0c1a10',top:'#3cc055',legs:'#0c1a10',sleeve:'#0c1a10',glove:'#4a2c1d',boots:'#4a2c1d',acc:'#3ff27a',hair:'#8fb59c',fluff:'#f3f5ec',iris:'#c9ec8c',visor:'#7ff0a8',gem:'#36c060',panel:'barriga',capS:'capuz',w:3},
        oliva:{n:'Nefrita Oliva',skin:'#48a75a',cap:'#26240f',suit:'#3d3517',top:'#4cb35e',legs:'#221f10',sleeve:'#3d3517',glove:'#347a47',boots:'#347a47',acc:'#b6ea8e',hair:'#f7f2c6',fluff:'#f8f5e6',iris:'#f3f1c6',visor:'#b6ea8e',gem:'#13ad86',panel:'cinto',capS:'capuz',w:2},
        menta:{n:'Nefrita Menta',skin:'#4fc35e',cap:'#123a1d',suit:'#0e2a16',top:'#6ddb9c',legs:'#0e2a16',sleeve:'#4fc35e',glove:'#2e8a4b',boots:'#2e8a4b',acc:'#6ddb9c',hair:'#e8f39c',fluff:'#f4f7e4',iris:'#f1f6c2',visor:'#9ff0bd',gem:'#5bd36c',panel:'busto',capS:'lados',w:2}};
    const NEP_HAIR=['juba','chiquinhas','abas','rabo','longo','trancas','cachos','espetos','coque','asas'],NEP_PANEL=['barriga','cinto','busto'],NEP_OUT=['gola','ombros','liso','liso'];
    function peridotRig(o){const NEP=o.caste==='nephrite',R=rng(seedOf(o.seed??0)*7+(NEP?53:41));let H=o.height||heightOf(NEP?'nephrite':'peridot',o.seed);R();
        const VT=NEP?NEP_VAR:PER_VAR,HL=NEP?NEP_HAIR:PER_HAIR,vk=VT[o.variant]?o.variant:pickVar(R,VT),V=VT[vk],lum=(R()-.5)*.08;
        const hv=HL.includes(o.hairVar)?o.hairVar:HL[Math.floor(R()*HL.length)%HL.length];
        const vest=NEP?false:o.vest!=null?!!o.vest:R()<.6,glove=NEP?R()<.85:R()<.65,bootHi=NEP?R()<.85:R()<.65,band=NEP?R()<.75:R()<.55;
        const nPanel=NEP?(NEP_PANEL.includes(o.panel)?o.panel:R()<.6?V.panel:NEP_PANEL[Math.floor(R()*3)%3]):null,nOut=NEP?(NEP_OUT.includes(o.outfit)?o.outfit:NEP_OUT[Math.floor(R()*4)%4]):null,
            nCap=NEP?(R()<.7?V.capS:V.capS==='capuz'?'lados':'capuz'):null,nStripe=NEP&&R()<.75,capC=NEP?hex(V.cap):null,accC=NEP?hex(V.acc):null;
        const skin=shade(o.color?hex(o.color):hex(V.skin),lum),top=shade(hex(V.top),lum*.5),suit=hex(V.suit),legs=hex(V.legs),boots=hex(V.boots),
            hairC=shade(hex(V.hair),lum*.3),visor=mix(hex(V.visor),[1,1,1],.45),dc=hex(o.diamondColor||'#f1f5f9'),ink=mix(skin,[.04,.09,.05],.82),bandC=NEP?accC:hairC;
        // esqueleto: o das Quartzo, na altura da Peridoto, com ombros e quadris estreitados
        const armed=SAP_REB.includes(o.weapon),reb=armed&&!(NEP&&o.loyal);// Nefrita leal pode pegar uma arma do armeiro sem virar rebelde
        const RB=quartzRig({caste:'quartz',seed:o.seed,height:H,weapon:armed?o.weapon:'nenhuma',swordVar:o.swordVar,outfit:'macacao',marks:false}),kx=NEP?.62:.76,sx=p=>[p[0]*kx,p[1],p[2]];
        // peças da arma (rebeldes): andam junto com o pivô estreitado, sem deformar
        const WPN=Object.keys(RB.parts).filter(n=>['weapon','shield','shieldF','bow','bstr','arrowN','quiver'].includes(n)||/^whip\d+$/.test(n));
        for(const n in RB.parts){const pp=RB.parts[n];if(pp.pivot){const q=sx(pp.pivot);if(WPN.includes(n)){const dx=q[0]-pp.pivot[0],d=pp.data;for(let i=0;i<d.length;i+=10)d[i]+=dx;}pp.pivot=q;}}
        ['wG0'].forEach(k=>{if(RB[k])RB[k]=sx(RB[k]);});if(RB.shieldC)RB.shieldC=sx(RB.shieldC);if(RB.summon)RB.summon=RB.summon.map(([n,q])=>[n,sx(q)]);
        if(RB.fist)RB.fist={L:sx(RB.fist.L),R:sx(RB.fist.R)};if(RB.anch)RB.anch=RB.anch.map(([n,q])=>[n,sx(q)]);
        ['L','R'].forEach(k=>{const A=RB.armRest[k];for(const j in A)A[j]=sx(A[j]);});
        const PTS={};for(const k in RB.pts){const [n,q]=RB.pts[k];PTS[k]=[n,sx(q)];}
        const s=v=>v*H,pv=n=>RB.parts[n].pivot,hipY=pv('hips')[1],bodyY=pv('body')[1],neckY=pv('head')[1],S0=pv('armL'),sw=S0[0];
        const P={hips:mesh(),body:mesh(),head:mesh(),legL:mesh(),legR:mesh(),shinL:mesh(),shinR:mesh(),footL:mesh(),footR:mesh(),armL:mesh(),armR:mesh(),foreL:mesh(),foreR:mesh()};Object.values(P).forEach(m=>m.solid=true);
        const B=P.body,Hm=P.head;
        // recalcula a normal de cada triângulo (depois de deformar)
        const renorm=(mb,i0)=>{const d=mb.data;for(let i=i0;i<d.length;i+=30){const ux=d[i+10]-d[i],uy=d[i+11]-d[i+1],uz=d[i+12]-d[i+2],vx=d[i+20]-d[i],vy=d[i+21]-d[i+1],vz=d[i+22]-d[i+2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;for(let v=0;v<3;v++){d[i+v*10+3]=nx/l;d[i+v*10+4]=ny/l;d[i+v*10+5]=nz/l;}}};
        // repinta os triângulos (a partir de um índice) cujo centro cai numa região
        const recol=(mb,i0,fn)=>{const d=mb.data;for(let i=i0;i<d.length;i+=30){const c=[(d[i]+d[i+10]+d[i+20])/3,(d[i+1]+d[i+11]+d[i+21])/3,(d[i+2]+d[i+12]+d[i+22])/3],k=fn(c);if(k)for(let v=0;v<3;v++){d[i+v*10+6]=k[0];d[i+v*10+7]=k[1];d[i+v*10+8]=k[2];}}};
        // face com a orientação de sempre (normal do produto vetorial para dentro), olhando para fora a partir de C
        const face=(mb,C,pts,col,e)=>{const c=pts.reduce((a,p)=>V3.add(a,V3.mul(p,1/pts.length)),[0,0,0]),n=V3.cross(V3.sub(pts[1],pts[0]),V3.sub(pts[2],pts[0])),out=V3.sub(c,C);
            const q=V3.dot3(n,out)>0?pts.slice().reverse():pts;q.length===3?mb.tri(q[0],q[1],q[2],col,e||0):mb.quad(q[0],q[1],q[2],q[3],col,e||0);};
        // ---------------- tronco (collant escuro) e quadril
        const SY=S0[1],TR=[[bodyY-s(.03),s(.078),s(.056)],[bodyY+s(.02),s(.06),s(.046)],[(bodyY+SY)/2+s(.012),s(.078),s(.054)],[SY-s(.04),sw*.84,s(.062)],[SY+s(.008),sw*.72,s(.058)],[SY+s(.03),s(.045),s(.038)],[neckY+s(.03),s(.033),s(.031)]];
        if(NEP){TR[0][1]*=.86;TR[1][1]*=.84;TR[2][1]*=.88;TR[0][2]*=.92;TR[1][2]*=.9;TR[2][2]*=.92;TR[2][1]=s(.074);TR[3][1]=sw*.95;TR[3][2]=s(.06);TR[4][1]=sw*.86;TR[5][1]=s(.045);TR[6][1]=s(.024);TR[6][2]=s(.023);}// caixa torácica até os ombros (sem T)
        const nTorso=k=>nPanel==='barriga'?(k<=1?top:suit):nPanel==='cinto'?(k===1?top:suit):(k>=2&&k<5?top:suit);
        const TS=lathe(B,TR,24,k=>vest?suit:NEP?nTorso(k):k>=2&&k<5?top:suit),hw=NEP?.85:1;
        const HPS=lathe(P.hips,[[hipY-s(.045),s(.07)*hw,s(.048)],[hipY-s(.02),s(.09)*hw,s(.062)*hw],[hipY+s(.01),s(.092)*hw,s(.064)*hw],[bodyY-s(.02),s(.078)*hw,s(.056)*hw]],28,()=>suit);
        // colete cropped de ombros pontudos (ou, sem colete, o próprio collant de duas cores)
        let VS=TS;
        if(vest){const yb=SY-s(.1),v0=B.data.length;VS=lathe(B,[[yb,sw*1.1,s(.08)],[SY-s(.02),sw*1.18,s(.083)],[SY+s(.022),sw*.98,s(.07)],[SY+s(.038),s(.06),s(.045)]],32,k=>k===0?shade(top,.02):top,{bottom:true});
            // as pontas dos ombros saem do próprio colete: os cantos de cima sobem em bico
            const d=B.data;for(let i=v0;i<d.length;i+=10){const ax=Math.abs(d[i]),k=Math.max(0,(ax-sw*.62)/(sw*.58)),w=Math.max(0,Math.min(1,(d[i+1]-(SY-s(.06)))/s(.09)));if(k>0&&w>0){d[i+1]+=s(.075)*Math.pow(k,1.6)*w;d[i]*=1+.04*k*w;}}
            renorm(B,v0);}
        // decote em V escuro com o losango da Diamante
        const vy=SY+s(vest?.03:.02),vb=SY-s(vest?.085:.075);decal(B,VS,[[-s(.05),vy],[s(.05),vy],[s(.002),vb],[-s(.002),vb]],suit,s(.005));
        const ly=(vy+vb)/2-s(.012);decal(B,VS,[[0,ly+s(.03)],[s(.02),ly],[0,ly-s(.03)],[-s(.02),ly]],dc,s(.009),.12);
        if(!vest&&!NEP)[-1,1].forEach(sd=>ell(B,[sd*sw*.8,SY+s(.004),0],s(.05),s(.026),s(.05),top,0,{lat:6,lon:12}));
        if(NEP){// frisos verdes brilhantes no peito e no quadril
            if(nStripe)[-1,1].forEach(sd=>{[0,1].forEach(j=>{const y=SY-s(.03)-j*s(.014),x0=sd*s(.032),x1=sd*s(.052);decal(B,TS,[[Math.min(x0,x1),y+s(.004)],[Math.max(x0,x1),y+s(.004)],[Math.max(x0,x1),y-s(.002)],[Math.min(x0,x1),y-s(.002)]],accC,s(.004),.35);
                const yh=hipY-s(.0)-j*s(.014),h0x=sd*s(.03),h1x=sd*s(.05);decal(P.hips,HPS,[[Math.min(h0x,h1x),yh+s(.004)],[Math.max(h0x,h1x),yh+s(.004)],[Math.max(h0x,h1x),yh-s(.002)],[Math.min(h0x,h1x),yh-s(.002)]],accC,s(.004),.35);});});
            const fl=hex(V.fluff);
            if(nOut==='gola'){// gola branca felpuda, aberta em V na frente
                for(let i=0;i<11;i++){const a=.55+i/10*(TAU-1.1);ell(B,[Math.sin(a)*s(.05),SY+s(.03)+Math.abs(Math.cos(a))*s(.006),Math.cos(a)*s(.045)],s(.032),s(.018),s(.03),fl,0,{lat:6,lon:10});}
                [-1,1].forEach(sd=>ell(B,[sd*s(.026),SY+s(.008),TS.z(sd*s(.026),SY+s(.008))+s(.005)],s(.018),s(.034),s(.01),fl,0,{lat:6,lon:10}));}
            if(nOut==='ombros')[-1,1].forEach(sd=>{const L=sd>0?'L':'R',S=RB.armRest[L].S;// ombreiras felpudas
                [[0,s(.018),0,s(.046),s(.03),s(.042)],[sd*s(.035),s(.004),0,s(.036),s(.026),s(.036)],[sd*s(.015),-s(.008),s(.012),s(.03),s(.022),s(.03)],[sd*s(.02),s(.01),-s(.016),s(.032),s(.024),s(.03)]].forEach(([dx,dy,dz,a,b,c])=>ell(B,[S[0]+dx,S[1]+dy,S[2]+dz],a,b,c,fl,0,{lat:8,lon:14}));});}// ombreiras assentadas no tronco// ombreiras pequenas
        // ---------------- pernas: legging, botas (altas ou curtas), faixa clara no cano
        [-1,1].forEach(sd=>{const L=sd>0?'L':'R',Hp=pv('leg'+L),K=pv('shin'+L),A=pv('foot'+L);
            // coxa feita à mão: cada coluna tem um vértice exatamente na divisa do V do collant, então a borda sai lisa
            const T0=[Hp[0],Hp[1]+s(.03),Hp[2]],ax=V3.sub(K,T0),rad=v=>v<.5?s(.05)+(s(.047)-s(.05))*v*2:s(.047)+(s(.036)-s(.047))*(v-.5)*2,
                e1=[1,0,0],e2=V3.norm(V3.cross(ax,e1)),pt=(v,th)=>{const c=V3.add(T0,V3.mul(ax,v)),r=rad(v);return V3.add(c,V3.add(V3.mul(e1,Math.cos(th)*r),V3.mul(e2,Math.sin(th)*r)));},
                yB=q=>hipY-s(.1)+Math.max(0,sd*q[0])*1.25,NC=40,cols=[];
            for(let c=0;c<=NC;c++){const th=c/NC*TAU;let lo=0,hi=1;for(let it=0;it<30;it++){const m=(lo+hi)/2,q=pt(m,th);if(q[1]>yB(q))lo=m;else hi=m;}const vb=(lo+hi)/2,col=[];
                for(let r=0;r<=5;r++)col.push(pt(vb*r/5,th));for(let r=1;r<=12;r++)col.push(pt(vb+(1-vb)*r/12,th));cols.push(col);}
            for(let c=0;c<NC;c++)for(let r=0;r<17;r++){const ctr=V3.add(T0,V3.mul(ax,.5));face(P['leg'+L],ctr,[cols[c][r],cols[c+1][r],cols[c+1][r+1],cols[c][r+1]],r<5?suit:legs);}
            const kb=V3.add(K,[0,-s(.04),0]);tube(P['shin'+L],[[K[0],K[1]+s(.01),K[2],s(.036)],[(K[0]+A[0])/2,(K[1]+A[1])/2,(K[2]+A[2])/2,s(.031)],[A[0],A[1],A[2],s(.027)]],16,()=>bootHi?boots:legs,{});if(!bootHi)tube(P['shin'+L],[[A[0],A[1]+s(.06),A[2],s(.037)],[A[0],A[1],A[2],s(.036)]],16,()=>boots,{});
            if(bootHi&&NEP){tube(P['shin'+L],[[kb[0],kb[1]-s(.01),kb[2],s(.038)],[kb[0],kb[1]+s(.03),kb[2],s(.04)]],14,()=>boots,{});if(band)tube(P['shin'+L],[[kb[0],kb[1]+s(.03),kb[2],s(.042)],[kb[0],kb[1]+s(.045),kb[2],s(.042)]],14,()=>bandC,{});}
            else if(bootHi){tube(P['shin'+L],[[kb[0],kb[1]-s(.02),kb[2],s(.043)],[kb[0],kb[1]+s(.05),kb[2],s(.046)]],14,()=>boots,{});if(band)tube(P['shin'+L],[[kb[0],kb[1]+s(.044),kb[2],s(.051)],[kb[0],kb[1]+s(.06),kb[2],s(.051)]],14,()=>bandC,{});}
            ell(P['foot'+L],[A[0],A[1]-s(.035),A[2]+s(.035)],s(.034),s(.028),s(.075),boots,0,{lat:6,lon:10});});
        // ---------------- braços: pele em cima, luvas escuras (ou pele) do cotovelo à mão
        const AR=RB.armRest;[-1,1].forEach(sd=>{const L=sd>0?'L':'R',S=AR[L].S,E=AR[L].E,F=AR[L].F,gc=glove?(NEP?hex(V.glove):suit):skin;
            if(!vest)ell(P['arm'+L],S,s(.033),s(.03),s(.033),NEP?hex(V.sleeve):top,0,{lat:10,lon:20});
            const S2=V3.add(S,V3.mul(V3.norm(V3.sub(E,S)),s(vest?.04:.02)));tube(P['arm'+L],[[S2[0],S2[1],S2[2],s(.029)],[(S2[0]+E[0])/2,(S2[1]+E[1])/2,(S2[2]+E[2])/2,s(.027)],[E[0],E[1],E[2],s(.024)]],20,()=>NEP?hex(V.sleeve):skin,{round0:true});
            tube(P['fore'+L],[[E[0],E[1]+s(.004),E[2],s(.03)],[(E[0]+F[0])/2,(E[1]+F[1])/2,(E[2]+F[2])/2,s(.024)],[F[0],F[1]+s(.02),F[2],s(.021)]],20,()=>gc,{});
            if(glove&&band)tube(P['fore'+L],[[E[0],E[1]-s(.005),E[2],s(.036)],[E[0]+(F[0]-E[0])*.08,E[1]+(F[1]-E[1])*.08,E[2],s(.036)]],20,()=>bandC,{});
            ell(P['fore'+L],[F[0],F[1]-s(.005),F[2]],s(.026),s(.032),s(.024),gc,0,{lat:8,lon:16});});
        // ---------------- cabeça angulosa (queixo fino), visor, olhos, boca
        const NPR=[[-.078,.004,.004],[-.072,.03,.03],[-.058,.052,.051],[-.035,.067,.065],[-.005,.075,.072],[.025,.075,.072],[.05,.066,.064],[.067,.046,.045],[.076,.022,.021],[.079,0,0]];
        const hy=neckY+s(NEP?.082:.11),HS=NEP?lathe(Hm,NPR.map(([y,a,b])=>[hy+s(y),s(a),s(b)]),28,()=>skin):lathe(Hm,[[hy-s(.118),s(.003),s(.006)],[hy-s(.095),s(.016),s(.03)],[hy-s(.06),s(.045),s(.058)],[hy-s(.025),s(.068),s(.072)],[hy+s(.02),s(.076),s(.076)],[hy+s(.065),s(.068),s(.068)],[hy+s(.095),s(.035),s(.04)],[hy+s(.105),0,0]],14,()=>skin);
        if(NEP){tube(B,[[0,neckY-s(.01),0,s(.024)],[0,neckY+s(.03),0,s(.021)]],12,()=>skin,{});tube(Hm,[[0,neckY+s(.005),0,s(.022)],[0,hy-s(.06),0,s(.021)]],12,()=>skin,{});}
        else tube(B,[[0,neckY-s(.01),0,s(.03)],[0,neckY+s(.05),0,s(.028)]],10,()=>skin,{});
        // visor: cobre os olhos e sobe até a testa; a borda de baixo desce em V até o nariz
        const ey=hy+s(NEP?.016:.008),vt=hy+s(.078);
        // raio da cabeça (Nefrita) numa altura: para o capuz escuro e os discos do rosto
        const hR=y=>{const r=NPR.map(([a,b,c])=>[hy+s(a),s(b),s(c)]);if(y<=r[0][0])return [r[0][1],r[0][2]];for(let k=0;k<r.length-1;k++)if(y<=r[k+1][0]){const f=(y-r[k][0])/(r[k+1][0]-r[k][0]);return [r[k][1]+(r[k+1][1]-r[k][1])*f,r[k][2]+(r[k+1][2]-r[k][2])*f];}return [0,0];};
        // disco colado na frente da cabeça (grade polar, segue a curvatura)
        const disc=(cx,cy,rx,ry,col,e,off,M=4,N=36)=>{const pt=(r,a)=>{const x=cx+Math.cos(a)*rx*r,y=cy+Math.sin(a)*ry*r,[hx,hz]=hR(y),zz=hz*Math.sqrt(Math.max(0,1-Math.pow(Math.min(1,Math.abs(x)/(hx||1)),2)));return [x,y,zz+off];};
            for(let m=0;m<M;m++)for(let n=0;n<N;n++){const a0=n/N*TAU,a1=(n+1)/N*TAU,r0=m/M,r1=(m+1)/M;if(m===0)face(Hm,[0,hy,0],[pt(0,0),pt(r1,a0),pt(r1,a1)],col,e||0);else face(Hm,[0,hy,0],[pt(r0,a0),pt(r1,a0),pt(r1,a1),pt(r0,a1)],col,e||0);}};
        if(NEP){
            // capuz escuro: casca colada ao crânio, com uma janela redonda para o rosto (ou só manchas dos lados)
            const yc=hy+s(.0),fr=s(nCap==='capuz'?.063:.07),yLo=nCap==='capuz'?yc-fr*.92:hy-s(.035),yHi=nCap==='capuz'?hy+s(.079):hy+s(.05),NY=18,NA=40,rows=[];
            for(let j=0;j<=NY;j++){const y=yLo+(yHi-yLo)*j/NY,[hx,hz]=hR(y),dy=y-yc,hw=Math.sqrt(Math.max(0,fr*fr-dy*dy)),tw=hx>0?Math.asin(Math.min(1,hw/hx)):Math.PI;
                const a0=Math.max(tw,.02),a1=nCap==='capuz'?Math.PI:Math.min(Math.PI,a0+1.25),row=[];
                for(let i=0;i<=NA;i++){const a=a0+(a1-a0)*i/NA;row.push([[Math.sin(a)*(hx*1.03+s(.0015)),y,Math.cos(a)*(hz*1.03+s(.0015))],[-Math.sin(a)*(hx*1.03+s(.0015)),y,Math.cos(a)*(hz*1.03+s(.0015))]]);}rows.push(row);}
            for(let j=0;j<NY;j++)for(let i=0;i<NA;i++)[0,1].forEach(k=>face(Hm,[0,(rows[j][i][k][1]+rows[j+1][i][k][1])/2,0],[rows[j][i][k],rows[j][i+1][k],rows[j+1][i+1][k],rows[j+1][i][k]],capC));
            // um único olho grande: contorno, branco, íris, pupila e brilho
            const er=s(.036);disc(0,ey,er*1.09,er*1.09,ink,0,s(.003));disc(0,ey,er,er,[.97,.98,.92],.06,s(.0045));
            const ir=er*.56,iy=ey-s(.002);disc(0,iy,ir,ir,hex(V.iris),.08,s(.0058));disc(0,iy,ir*.5,ir*.5,[.03,.04,.03],0,s(.007));disc(-ir*.35,iy+ir*.4,ir*.18,ir*.18,[1,1,1],.4,s(.008),2,16);
            // pálpebra de cima (traço) e a boca pequena e ondulada
            decal(Hm,HS,[[-er*.9,ey+er*1.18],[er*.9,ey+er*1.18],[er*.8,ey+er*1.1],[-er*.8,ey+er*1.1]],ink,s(.0035));
            [[hy-s(.047),s(.012)],[hy-s(.054),s(.007)]].forEach(([y,w],j)=>decal(Hm,HS,[[-w,y+s(.0016)],[w,y+s(.0016)],[w*.8,y-s(.0016)],[-w*.8,y-s(.0016)]],j?mix(skin,ink,.6):ink,s(.003)));
        }else{
        [-1,1].forEach(sd=>decal(Hm,HS,sd<0?[[-s(.072),vt],[0,vt+s(.004)],[0,ey-s(.04)],[-s(.08),ey-s(.006)]]:[[0,vt+s(.004)],[s(.072),vt],[s(.08),ey-s(.006)],[0,ey-s(.04)]],visor,s(.005),.35));
        // olhos grandes e redondos (brancos por trás do visor) com pupilas pequenas e escuras
        [-1,1].forEach(sd=>{const ex=sd*s(.031),z=HS.z(ex,ey),yb=ey-s(.008),r=s(.02),cy=ey+s(.001),eye=[];// olho: arco em cima, base reta embaixo (olhar sereno, sem espanto)
            for(let k=0;k<=12;k++){const a=k/12*Math.PI,y=Math.max(yb,cy+Math.sin(a)*r);eye.push([ex+Math.cos(a)*r*Math.sqrt(Math.max(0,1-Math.pow(Math.max(0,yb-cy)/r,2)))*(Math.abs(Math.cos(a))>.01?1:1),y]);}
            const ew=Math.sqrt(r*r-Math.pow(cy-yb,2));eye[0]=[ex+ew,yb];eye[12]=[ex-ew,yb];const ec=[ex,(cy+yb)/2+s(.004)],EW=mix(visor,[1,1,1],.7),zz=(x,y)=>HS.z(x,y)+s(.007);
            for(let k=0;k<12;k++){const A=eye[k],Bq=eye[k+1];face(Hm,[0,hy,0],[[ec[0],ec[1],zz(ec[0],ec[1])],[A[0],A[1],zz(A[0],A[1])],[Bq[0],Bq[1],zz(Bq[0],Bq[1])]],EW,.1);}
            face(Hm,[0,hy,0],[[ec[0],ec[1],zz(ec[0],ec[1])],[eye[12][0],yb,zz(eye[12][0],yb)],[eye[0][0],yb,zz(eye[0][0],yb)]],EW,.1);
            ell(Hm,[ex+sd*s(.002),yb+s(.007),z+s(.0105)],s(.0062),s(.0062),s(.002),ink,0,{lat:3,lon:10});
            decal(Hm,HS,[[ex-s(.021),yb+s(.0015)],[ex+s(.021),yb+s(.0015)],[ex+s(.021),yb-s(.001)],[ex-s(.021),yb-s(.001)]],ink,s(.0085));// risco da base
            decal(Hm,HS,[[ex-s(.02),ey+s(.04)+sd*s(.003)],[ex+s(.02),ey+s(.04)-sd*s(.003)],[ex+s(.02),ey+s(.033)-sd*s(.003)],[ex-s(.02),ey+s(.033)+sd*s(.003)]],ink,s(.009));});// sobrancelhas franzidas
        decal(Hm,HS,[[-s(.011),hy-s(.062)],[s(.011),hy-s(.062)],[s(.008),hy-s(.067)],[-s(.008),hy-s(.067)]],ink,s(.003));}
        // ---------------- cabelo armado em forma geométrica (atrás do rosto, emoldurando-o)
        const HC=[0,hy+s(.06),-s(.04)],h0=Hm.data.length;
        // bloco de cabelo: o contorno geométrico continua, mas o volume é arredondado (vários anéis suaves) e de uma cor só
        const slab=(poly,zf,zm,zb,kf,kb)=>{const c=poly.reduce((a,p)=>[a[0]+p[0]/poly.length,a[1]+p[1]/poly.length],[0,0]),C3=[c[0],c[1],(zf+zb)/2];
            const fine=[];poly.forEach((p,i)=>{const q=poly[(i+1)%poly.length];for(let k=0;k<4;k++)fine.push([p[0]+(q[0]-p[0])*k/4,p[1]+(q[1]-p[1])*k/4]);});
            const NR=16,tm=(zf-zm)/(zf-zb),rings=[],ex0=Math.max(...fine.map(p=>Math.abs(p[0]-c[0])))*.82,ey0=Math.max(...fine.map(p=>Math.abs(p[1]-c[1])))*.82;for(let i=0;i<NR;i++){const u=i/(NR-1);let z,k;
                if(u<=tm){const w=u/tm;z=zf+(zm-zf)*(1-Math.cos(w*Math.PI/2));k=kf+(1-kf)*Math.sin(w*Math.PI/2);}
                else{const w=(u-tm)/(1-tm),an=w*Math.PI/2*.94;z=zm+(zb-zm)*Math.sin(an);k=Math.cos(an);}
                const bw=u<=tm?0:(u-tm)/(1-tm),rw=Math.pow(bw,.7),drop=s(.035)*Math.pow(bw,1.6);
                rings.push(fine.map(([x,y])=>{const dx=x-c[0],dy=y-c[1],an=Math.atan2(dy/ey0,dx/ex0),rx=c[0]+Math.cos(an)*ex0,ry=c[1]+Math.sin(an)*ey0,px=x+(rx-x)*rw,py=y+(ry-y)*rw;return [c[0]+(px-c[0])*k,c[1]+(py-c[1])*k-drop,z];}));}
            // a nuca fecha numa cúpula arredondada (sem tampa chata, sem cara de telhado)
            const NRt=rings.length;
            const n=fine.length;for(let r=0;r<NRt-1;r++)for(let i=0;i<n;i++){const j=(i+1)%n;face(Hm,C3,[rings[r][i],rings[r][j],rings[r+1][j],rings[r+1][i]],hairC);}
            for(let i=0;i<n;i++){const j=(i+1)%n;face(Hm,C3,[[c[0],c[1]-s(.035),zb-s(.002)],rings[NRt-1][j],rings[NRt-1][i]],hairC);face(Hm,C3,[[c[0],c[1],zf+s(.004)],rings[0][i],rings[0][j]],hairC);}};
        const Y=v=>hy+s(v);
        if(NEP){// o cabelo só nasce dos lados e de trás (o alto da cabeça fica calvo)
            const hk=.92+R()*.2;
            if(hv==='chiquinhas')[-1,1].forEach(sd=>{ell(Hm,[sd*s(.108),Y(.035),-s(.02)],s(.064)*hk,s(.074)*hk,s(.058)*hk,hairC,0,{lat:12,lon:20});
                ell(Hm,[sd*s(.118)*hk,Y(-.03),-s(.015)],s(.05)*hk,s(.03),s(.048)*hk,hairC,0,{lat:10,lon:18});ell(Hm,[sd*s(.066),Y(.03),-s(.025)],s(.025),s(.03),s(.028),hairC,0,{lat:8,lon:12});});
            else if(hv==='abas'||hv==='longo'){// chanel (pontas viradas para fora, tufinho no alto) ou cabelo longo e liso caindo atrás
                const LG=hv==='longo',aF=LG?1.75:1.3,NA=30,NV=LG?14:10,yB=LG?Y(-.18):Y(-.065),O=[],I=[];for(let v=0;v<=NV;v++){const u=v/NV,gr=s(.004)+(LG?s(.012)*Math.sin(u*Math.PI*.6)+s(.03)*Math.pow(u,.8):s(.016)*Math.sin(u*Math.PI*.85)+s(.034)*Math.pow(u,4))*hk,ro=[],ri=[];
                    for(let i=0;i<=NA;i++){const a=aF+(TAU-2*aF)*i/NA,yt=Y(.025)+s(.04)*Math.max(0,-Math.cos(a)),y=yt+(yB-yt)*u+(LG?0:s(.02)*Math.pow(Math.max(0,u-.75)/.25,2)),[hx,hz]=hR(Math.max(y,hy-s(.045))),rx=hx+gr,rz=hz+gr*.8;ro.push([Math.sin(a)*rx,y,Math.cos(a)*rz]);ri.push([Math.sin(a)*(rx-s(.016)),y,Math.cos(a)*(rz-s(.016))]);}O.push(ro);I.push(ri);}
                for(let v=0;v<NV;v++)for(let i=0;i<NA;i++){const cy=(O[v][i][1]+O[v+1][i][1])/2;face(Hm,[0,cy,0],[O[v][i],O[v][i+1],O[v+1][i+1],O[v+1][i]],hairC);const q=[I[v][i],I[v][i+1],I[v+1][i+1],I[v+1][i]],m=q.reduce((a,p)=>V3.add(a,V3.mul(p,.25)),[0,0,0]);face(Hm,[m[0]*2,cy,m[2]*2],q,hairC);}
                for(let i=0;i<NA;i++){const c=V3.mul(V3.add(O[NV][i],I[NV][i]),.5);face(Hm,[c[0],c[1]+s(.05),c[2]],[O[NV][i],O[NV][i+1],I[NV][i+1],I[NV][i]],hairC);}
                [0,NA].forEach(i=>{const j=i?NA-1:1;for(let v=0;v<NV;v++)face(Hm,V3.mul(V3.add(O[v][j],I[v+1][j]),.5),[O[v][i],I[v][i],I[v+1][i],O[v+1][i]],hairC);});
                if(!LG)ell(Hm,[0,Y(.08),0],s(.022),s(.018),s(.022),hairC,0,{lat:8,lon:14});}
            else if(hv==='trancas')[-1,1].forEach(sd=>{// duas tranças que saem dos lados da cabeça
                ell(Hm,[sd*s(.068),Y(-.005),-s(.025)],s(.026),s(.034),s(.03),hairC,0,{lat:8,lon:12});
                for(let k=0;k<8;k++){const t=k/7,r=s(.021-.006*t)*hk;ell(Hm,[sd*s(.078+.018*t),Y(-.035-.024*k),-s(.03+.025*t)],r,r*1.1,r,shade(hairC,k%2?-.04:0),0,{lat:7,lon:10});}
                tube(Hm,[[sd*s(.096),Y(-.21),-s(.055),s(.013)],[sd*s(.098),Y(-.225),-s(.056),s(.013)]],10,()=>accC,{});
                tube(Hm,[[sd*s(.098),Y(-.225),-s(.056),s(.012)],[sd*s(.1),Y(-.26),-s(.06),s(.002)]],10,()=>hairC,{});});
            else if(hv==='cachos'){// coroa de cachos em volta da nuca e dos lados
                for(let r=0;r<2;r++)for(let k=0;k<=10;k++){const a=1.35+(TAU-2.7)*k/10+r*.12,y=Y(.012-r*.048),[hx,hz]=hR(y),cr=s(.026-.004*r)*hk;ell(Hm,[Math.sin(a)*(hx+cr*.55),y,Math.cos(a)*(hz+cr*.55)],cr,cr,cr,shade(hairC,(k+r)%2?-.05:0),0,{lat:8,lon:12});}}
            else if(hv==='espetos')[-1,1].forEach(sd=>{// mechas espetadas saindo dos lados, em leque
                [[.01,.11,.05,0],[-.025,.13,-.01,-.02],[-.06,.1,-.07,-.03],[.035,.07,.1,-.01]].forEach(([y0,dx,dy,dz])=>{const b=[sd*s(.06),Y(y0),-s(.02)];
                    tube(Hm,[[b[0],b[1],b[2],s(.03)*hk],[b[0]+sd*s(dx*.5),b[1]+s(dy*.4),b[2]+s(dz),s(.022)*hk],[b[0]+sd*s(dx),b[1]+s(dy),b[2]+s(dz*1.5),s(.003)]],10,()=>hairC,{});});});
            else if(hv==='coque'){// coque alto atrás e duas mechas soltas nos lados
                ell(Hm,[0,Y(.035),-s(.088)],s(.05)*hk,s(.048)*hk,s(.042)*hk,hairC,0,{lat:12,lon:18});ell(Hm,[0,Y(.035),-s(.066)],s(.058)*hk,s(.016),s(.03),accC,.2,{lat:6,lon:16});
                [-1,1].forEach(sd=>tube(Hm,[[sd*s(.066),Y(.0),-s(.01),s(.016)],[sd*s(.074),Y(-.05),s(.0),s(.012)],[sd*s(.07),Y(-.09),s(.005),s(.003)]],10,()=>hairC,{}));}
            else if(hv==='asas')[-1,1].forEach(sd=>{// mechas laterais que sobem e se abrem como asas
                tube(Hm,[[sd*s(.064),Y(-.03),-s(.02),s(.034)*hk],[sd*s(.11),Y(.02),-s(.03),s(.032)*hk],[sd*s(.15),Y(.09),-s(.04),s(.02)*hk],[sd*s(.16),Y(.15),-s(.045),s(.003)]],14,()=>hairC,{});
                tube(Hm,[[sd*s(.1),Y(.0),-s(.03),s(.02)],[sd*s(.15),Y(.01),-s(.04),s(.012)],[sd*s(.19),Y(.04),-s(.045),s(.002)]],10,()=>hairC,{});});
            else if(hv==='rabo'){ell(Hm,[0,Y(-.005),-s(.072)],s(.05)*hk,s(.046),s(.04),hairC,0,{lat:10,lon:18});
                tube(Hm,[[0,Y(-.02),-s(.095),s(.034)*hk],[0,Y(-.1),-s(.118),s(.032)*hk],[0,Y(-.19),-s(.112),s(.024)*hk],[0,Y(-.25),-s(.1),s(.006)]],14,()=>hairC,{});
                [-1,1].forEach(sd=>ell(Hm,[sd*s(.064),Y(.0),-s(.04)],s(.022),s(.04),s(.03),hairC,0,{lat:8,lon:12}));}
            else{// juba espetada atrás da cabeça, em chamas, descendo até os ombros
                const K=13,poly=[];for(let i=0;i<=K;i++){const a=-2.55+i*5.1/K,r=(i%2?.09:.135)*hk*(1+.12*Math.cos(a*1.3)),y=Math.cos(a)*r;poly.push([s(Math.sin(a)*r),Y(.02+(y<0?y*1.35:y))]);}
                poly.push([s(.06),Y(-.18)],[-s(.06),Y(-.18)]);slab(poly,-s(.02),-s(.05),-s(.12),.9,.45);}
        }
        else if(hv==='losango')slab([[0,Y(.31)],[s(.17),Y(.09)],[0,Y(-.07)],[-s(.17),Y(.09)]],s(.06),-s(.07),-s(.3),.8,.4);
        else if(hv==='triangulo')slab([[0,Y(.27)],[s(.23),Y(.0)],[s(.15),Y(-.03)],[-s(.15),Y(-.03)],[-s(.23),Y(.0)]],s(.05),-s(.07),-s(.29),.84,.42);
        else if(hv==='redondo'){ell(Hm,[0,Y(.09),-s(.13)],s(.18),s(.18),s(.2),hairC,0,{lat:14,lon:24});}
        else if(hv==='trapezio')slab([[-s(.19),Y(.25)],[s(.19),Y(.25)],[s(.12),Y(-.05)],[-s(.12),Y(-.05)]],s(.05),-s(.07),-s(.29),.86,.44);
        else slab(Array.from({length:6},(_,i)=>{const a=i/6*TAU;return [Math.sin(a)*s(.16),Y(.1)+Math.cos(a)*s(.19)];}),s(.05),-s(.07),-s(.29),.85,.42);
        // volume do cabelo varia de Peridoto para Peridoto: mais largo/estreito, mais alto/baixo, mais fundo/raso
        // (cresce a partir da base e da frente, sem cobrir o rosto)
        const HV=NEP?[1,1,1]:o.hairVol&&o.hairVol.length===3?o.hairVol:[.84+R()*.36,.84+R()*.42,.82+R()*.45],yB=hy-s(.07),zF=s(.03);
        if(!NEP){const d=Hm.data;for(let i=h0;i<d.length;i+=10){d[i]*=HV[0];if(d[i+1]>yB)d[i+1]=yB+(d[i+1]-yB)*HV[1];if(d[i+2]<zF)d[i+2]=zF+(d[i+2]-zF)*HV[2];}renorm(Hm,h0);}
        const volN=(HV[0]+HV[1]+HV[2])/3,volTag=volN<.95?'volume baixo':volN>1.12?'volume alto':'volume médio';
        // Nefrita: braços e pernas mais finos (aperta cada osso em volta do seu eixo; normais corrigidas)
        const lf=NEP?.8:1,af=NEP?.82:1;
        if(NEP){const thin=(mb,a,b,f)=>{const d=mb.data,ab=V3.sub(b,a),L2=V3.dot3(ab,ab);for(let i=0;i<d.length;i+=10){const p=[d[i],d[i+1],d[i+2]],t=Math.max(0,Math.min(1,V3.dot3(V3.sub(p,a),ab)/L2)),c=V3.add(a,V3.mul(ab,t));
                for(let j=0;j<3;j++)d[i+j]=c[j]+(p[j]-c[j])*f;const n=[d[i+3],d[i+4],d[i+5]],np=V3.dot3(n,ab)/L2,nn=V3.norm(V3.add(V3.mul(ab,np),V3.mul(V3.sub(n,V3.mul(ab,np)),1/f)));d[i+3]=nn[0];d[i+4]=nn[1];d[i+5]=nn[2];}};
            ['L','R'].forEach(L=>{thin(P['leg'+L],pv('leg'+L),pv('shin'+L),lf);thin(P['shin'+L],pv('shin'+L),pv('foot'+L),lf);thin(P['foot'+L],pv('foot'+L),V3.add(pv('foot'+L),[0,-s(.03),s(.08)]),.85);
                thin(P['arm'+L],AR[L].S,AR[L].E,af);thin(P['fore'+L],AR[L].E,AR[L].F,af);});}
        // ---------------- pedra
        // a pedra cai num lugar sorteado entre todos os possíveis do corpo
        const GEMS=NEP?['forehead','chest','chest','navel','navel','back','nape','shoulder','handback','palm','cheek','thigh','knee','forearm']:['forehead','cheek','nape','chest','back','navel','shoulder','arm','forearm','handback','palm','thigh','knee'];
        const GC=NEP?'nephrite':'peridot',sd=R()<.5?-1:1,gemAt=GEMS.includes(o.gemAt)?o.gemAt:GEMS[Math.floor(R()*GEMS.length)%GEMS.length],so={stoneColor:V.gem},gs=s(.026),Sd=sd>0?'L':'R',Ar=AR[Sd],mid=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
        if(gemAt==='forehead'&&NEP)setStone(Hm,GC,so,[0,hy+s(.062),HS.z(0,hy+s(.062))+s(.01)],[0,.6,1],gs*.75);
        else if(gemAt==='cheek'&&NEP)setStone(Hm,GC,so,[sd*s(.048),hy-s(.03),HS.z(sd*s(.048),hy-s(.03))+s(.004)],V3.norm([sd*.6,0,1]),gs*.6);
        else if(gemAt==='forehead')setStone(Hm,'peridot',so,[0,ey+s(.05),HS.z(0,ey+s(.05))+s(.009)],[0,.35,1],gs*.85);
        else if(gemAt==='cheek')setStone(Hm,GC,so,[sd*s(.045),hy-s(.035),HS.z(sd*s(.045),hy-s(.035))+s(.004)],V3.norm([sd*.5,0,1]),gs*.7);
        else if(gemAt==='nape')setStone(B,GC,so,[0,neckY+s(.02),-s(.03)],[0,.2,-1],gs*.75);
        else if(gemAt==='chest')setStone(B,GC,so,[0,ly-s(.05),VS.z(0,ly-s(.05))+s(.006)],[0,.1,1],gs);
        else if(gemAt==='back')setStone(B,GC,so,[0,SY-s(.07),(vest?VS:TS).z(0,SY-s(.07),true)-s(.006)],[0,.1,-1],gs);
        else if(gemAt==='navel')setStone(B,GC,so,[0,bodyY+s(.02),TS.z(0,bodyY+s(.02))+s(.004)],[0,0,1],gs);
        else if(gemAt==='shoulder')setStone(P['arm'+Sd],GC,so,[Ar.S[0]+sd*s(.03)*af,Ar.S[1]+s(.01),Ar.S[2]+s(.01)],V3.norm([sd,.3,.3]),gs*.8);
        else if(gemAt==='arm'){const q=mid(Ar.S,Ar.E,.55);setStone(P['arm'+Sd],GC,so,[q[0]+sd*s(.027)*af,q[1],q[2]],[sd,0,0],gs*.75);}
        else if(gemAt==='forearm'){const q=mid(Ar.E,Ar.F,.5);setStone(P['fore'+Sd],GC,so,[q[0]+sd*s(.023)*af,q[1],q[2]+s(.006)],V3.norm([sd,0,.3]),gs*.7);}
        else if(gemAt==='palm')setStone(P['fore'+Sd],GC,so,[Ar.F[0]-sd*s(.022)*af,Ar.F[1]-s(.005),Ar.F[2]],[-sd,0,0],gs*.65);
        else if(gemAt==='thigh'||gemAt==='knee'){const Hp=pv('leg'+Sd),Kn=pv('shin'+Sd);const q=gemAt==='knee'?Kn:mid(Hp,Kn,.5),r=(gemAt==='knee'?s(.04):s(.045))*lf;setStone(P[(gemAt==='knee'?'shin':'leg')+Sd],GC,so,[q[0],q[1]+(gemAt==='knee'?s(.005):0),q[2]+r],[0,0,1],gs*.8);}
        else setStone(P['fore'+Sd],GC,so,[Ar.F[0]+sd*s(.02)*af,Ar.F[1],Ar.F[2]+s(.005)],V3.norm([sd,0,.3]),gs*.7);
        Object.values(P).forEach(m=>smoothNormals(m,38));
        // monta sobre o esqueleto: troca as peças visíveis, descarta arma e bola
        const parts=RB.parts;Object.keys(parts).forEach(n=>{if(WPN.includes(n))return;if(!P[n])delete parts[n];else{parts[n].data=P[n].data;parts[n].stones=P[n].stones||[];}});
        // tela digital holográfica (escondida fora da animação 'screen'): painel translúcido com grade, barras e o losango da Diamante
        const SC=[-s(.02),SY+s(.03),s(.27)],sw2=s(.15),sh2=s(.095),scr=mesh(),glow=mix(hex(V.visor),hex(V.gem),.35),lineC=mix(glow,[1,1,1],.55);
        const pane=(x0,y0,x1,y1,dz,col,e)=>{[1,-1].forEach(f=>face(scr,[SC[0],SC[1],SC[2]-f],[[x0,y0,SC[2]+f*dz],[x1,y0,SC[2]+f*dz],[x1,y1,SC[2]+f*dz],[x0,y1,SC[2]+f*dz]],col,e));};
        pane(SC[0]-sw2,SC[1]-sh2,SC[0]+sw2,SC[1]+sh2,0,glow,.75);
        const bw=s(.006),X0=SC[0]-sw2,X1=SC[0]+sw2,Y0=SC[1]-sh2,Y1=SC[1]+sh2,dz=s(.002);
        pane(X0,Y1-bw,X1,Y1,dz,lineC,1);pane(X0,Y0,X1,Y0+bw,dz,lineC,1);pane(X0,Y0,X0+bw,Y1,dz,lineC,1);pane(X1-bw,Y0,X1,Y1,dz,lineC,1);
        pane(X0,Y1-s(.03),X1,Y1-s(.03)+bw*.6,dz,lineC,.9);// barra de título
        for(let i=0;i<5;i++){const x=X0+s(.02)+i*s(.026),hb=s(.02)+((i*37)%5)*s(.012);pane(x,Y0+s(.015),x+s(.016),Y0+s(.015)+hb,dz,lineC,.95);}// gráfico de barras
        for(let i=0;i<4;i++){const y=Y1-s(.05)-i*s(.02);pane(SC[0]+s(.01),y,X1-s(.02)-(i%2)*s(.03),y+bw*.55,dz,lineC,.9);}// linhas de texto
        {const cx=SC[0]-s(.065),cy=Y1-s(.065),r=s(.022);[1,-1].forEach(f=>face(scr,[SC[0],SC[1],SC[2]-f],[[cx,cy+r,SC[2]+f*dz*1.5],[cx+r*.7,cy,SC[2]+f*dz*1.5],[cx,cy-r,SC[2]+f*dz*1.5],[cx-r*.7,cy,SC[2]+f*dz*1.5]],dc,1));}// losango da Diamante
        parts.screen={data:scr.data,pivot:SC,parent:'body',stones:[],alpha:.68};
        let GSP=null;Object.keys(P).some(n=>{const st=parts[n].stones[0];if(st){GSP=[n,st.p.slice(),st.n.slice()];return true;}return false;});
        if(!armed){delete PTS.W;delete PTS.SH;delete PTS.WT;}delete PTS.BALL;for(const k in PTS)if(!parts[PTS[k][0]])delete PTS[k];
        const WS=armed&&(RB.weaponKind==='r_arco'||RB.weaponKind==='r_escudo')?'L':'R';
        return Object.assign(RB,{caste:NEP?'nephrite':'peridot',peri:true,nep:NEP,rebel:reb,armed,metalPull:reb&&!NEP,pullSide:WS,screenC:SC,variantName:V.n+(reb?' rebelde':''),smoke:hex(V.skin),variant:vk,hair:NEP?hv+' · '+nOut+' · painel '+nPanel+' · '+nCap:hv+' · '+volTag+(vest?' · colete':' · sem colete'),hairVol:HV,gemAt,gemSide:sd,gemCol:hex(V.gem),gemSpot:GSP,pts:PTS,
            clips:RB.clips.filter(k=>!(armed?['powerup','summon','spindash']:['powerup','summon','swingH','swingV','slam','chargeH','spindash']).includes(k)).concat(['run'],armed?(NEP?['screen']:['metalpull']):['salute','screen'])});}
    // =====================================================================
    // LÁPIS-LAZÚLI — altura das Peridotos, bem magras e finas; pescoço fino e curto, queixo fino; cabelo curto de cortes variados
    // (chanel com pontas viradas, cachos em espiral, rabinho, repicado, pixie, franja reta, de lado, topete); cropped (losangos,
    // frente única amarrada na nuca) ou vestido com cinta escura; saia longa até os joelhos (reta, rodada ou mais curta na frente);
    // descalças; tons de azul; podem formar asas de água para voar
    const LP_VAR={
        lapis:{n:'Lápis-Lazúli',skin:'#5cc8f5',hair:'#1f5fd1',top:'#2563eb',topD:'#1e2a8a',skirt:'#1d5fe0',skirtIn:'#1a2f8f',eye:'#0b1f5c',gem:'#2b55c4',w:3},
        celeste:{n:'Lápis Celeste',skin:'#86a9f0',hair:'#1b3fb0',top:'#2f6ae8',topD:'#1a2f8c',skirt:'#2a6af0',skirtIn:'#1d3fa8',eye:'#101c55',gem:'#2a4fc0',w:2.5},
        cobalto:{n:'Lápis Cobalto',skin:'#4a9be8',hair:'#0e2f8a',top:'#1d4ed8',topD:'#172554',skirt:'#1e40af',skirtIn:'#13204f',eye:'#0a1745',gem:'#1e3fa8',w:2},
        turquesa:{n:'Lápis Turquesa',skin:'#6fd6f0',hair:'#1d6fb8',top:'#2b86d9',topD:'#1b3f8f',skirt:'#2477d1',skirtIn:'#173f84',eye:'#0d2a5a',gem:'#2a6fc8',w:2},
        noite:{n:'Lápis Noturna',skin:'#6b93e8',hair:'#1e1b6b',top:'#3b3fb8',topD:'#1e1b4b',skirt:'#33308f',skirtIn:'#1a1845',eye:'#120f3d',gem:'#3a3fb0',w:1.5}};
    const LP_HAIR=['chanel','cachos','rabinho','repicado','pixie','franja','lateral','topete','bufante','ondas','coque','chiquinhas','virado','mechas','assimetrico','raspado','cacheado','meiopreso','faixa','espigado'],LP_TOP=['losango','losango','frente','vestido'],LP_SKIRT=['reta','rodada','curta'],
        LP_GEM=['back','back','shoulder','shoulder','navel','navel','chest','forehead','cheek','handback','knee','nape'],LP_POSE=['aberto','cruzados','cintura'];
    function lapisRig(o){const R=rng(seedOf(o.seed??0)*7+107);let H=o.height||heightOf('lapis',o.seed);R();
        const VT=LP_VAR,vk=VT[o.variant]?o.variant:pickVar(R,VT),V=VT[vk],lum=(R()-.5)*.06;
        const hv=LP_HAIR.includes(o.hairVar)?o.hairVar:LP_HAIR[Math.floor(R()*LP_HAIR.length)%LP_HAIR.length];
        const tOut=LP_TOP.includes(o.outfit)?o.outfit:LP_TOP[Math.floor(R()*LP_TOP.length)%LP_TOP.length];
        const sk=LP_SKIRT.includes(o.skirt)?o.skirt:tOut==='vestido'&&R()<.6?'curta':LP_SKIRT[Math.floor(R()*3)%3];
        const FRG=['reta','lado','repartida','curta','mechas','aberta'],frg=hv==='franja'?'reta':hv==='topete'?'aberta':FRG.includes(o.fringe)?o.fringe:FRG[Math.floor(R()*FRG.length)%FRG.length],frk=o.freckles!=null?!!o.freckles:R()<.4,band=tOut==='vestido'||R()<.35,lPose=LP_POSE.includes(o.pose)?o.pose:LP_POSE[Math.floor(R()*3)%3],hsd=R()<.5?-1:1;
        const skin=shade(o.color?hex(o.color):hex(V.skin),lum),hairC=shade(hex(V.hair),lum*.5),top=hex(V.top),topD=hex(V.topD),skC=hex(V.skirt),skI=hex(V.skirtIn),eyeC=hex(V.eye);
        const reb=SAP_REB.includes(o.weapon)||o.weapon==='rebelde'||o.rebel===true;// a rebelde não usa arma forjada: luta com a água, como as do Império
        const RB=slimRig(quartzRig({caste:'quartz',seed:o.seed,height:H,weapon:'nenhuma',swordVar:o.swordVar,outfit:'macacao',marks:false}),.57),WPN=RB.wpn;
        const s=v=>v*H,pv=n=>RB.parts[n].pivot,hipY=pv('hips')[1],bodyY=pv('body')[1],neckY=pv('head')[1],AR=RB.armRest,SY=AR.L.S[1],sw=AR.L.S[0];
        const P={hips:mesh(),body:mesh(),head:mesh(),legL:mesh(),legR:mesh(),shinL:mesh(),shinR:mesh(),footL:mesh(),footR:mesh(),armL:mesh(),armR:mesh(),foreL:mesh(),foreR:mesh(),wingL:mesh(),wingR:mesh(),bow:mesh(),skirt:mesh()};
        Object.keys(P).forEach(k=>{if(!/^wing/.test(k))P[k].solid=true;});const B=P.body,Hm=P.head,Hp=P.hips;
        const face=(mb,C,pts,col,e)=>{const c=pts.reduce((a,p)=>V3.add(a,V3.mul(p,1/pts.length)),[0,0,0]),n=V3.cross(V3.sub(pts[1],pts[0]),V3.sub(pts[2],pts[0])),out=V3.sub(c,C);
            const q=V3.dot3(n,out)>0?pts.slice().reverse():pts;q.length===3?mb.tri(q[0],q[1],q[2],col,e||0):mb.quad(q[0],q[1],q[2],q[3],col,e||0);};
        // ---------------- tronco fininho (pele) e o cropped por cima
        const TR=[[bodyY-s(.035),s(.056),s(.042)],[bodyY+s(.01),s(.046),s(.035)],[(bodyY+SY)/2,s(.052),s(.039)],[SY-s(.06),s(.062),s(.044)],[SY-s(.035),sw*.9,s(.046)],[SY-s(.008),sw*1.0,s(.045)],[SY+s(.012),sw*.92,s(.04)],[SY+s(.026),sw*.64,s(.03)],[SY+s(.034),sw*.3,s(.02)],[SY+s(.038),s(.016),s(.015)]];
        const TS=lathe(B,TR,24,()=>skin);
        const trAt=y=>{if(y<=TR[0][0])return [TR[0][1],TR[0][2]];for(let k=0;k<TR.length-1;k++)if(y<=TR[k+1][0]){const f=(y-TR[k][0])/(TR[k+1][0]-TR[k][0]);return [TR[k][1]+(TR[k+1][1]-TR[k][1])*f,TR[k][2]+(TR[k+1][2]-TR[k][2])*f];}const L=TR[TR.length-1];return [L[1],L[2]];};
        const yTb=tOut==='vestido'?bodyY-s(.03):SY-s(.085),TY=[yTb,yTb+s(.015),(yTb+SY)/2,SY-s(.02),SY,SY+s(.012)].filter((y,i,a)=>i===0||y>a[i-1]+1e-6);
        const TOP=lathe(B,TY.map((y,i)=>{const [a,b]=trAt(y),k=i===TY.length-1?.92:1.07;return [y,a*k+s(.002),b*k+s(.002)];}),24,()=>top);
        const vt=SY+s(.012),vb=SY-s(tOut==='frente'?.06:.04);
        if(tOut!=='frente')decal(B,TOP,[[-sw*.46,vt],[sw*.46,vt],[s(.003),vb],[-s(.003),vb]],skin,s(.003));// decote em V
        else{decal(B,TOP,[[-sw*.48,vt],[sw*.48,vt],[s(.004),vb],[-s(.004),vb]],skin,s(.003));// frente única: decote fundo, alças até a nuca
            [-1,1].forEach(e=>tube(B,[[e*sw*.42,SY-s(.012),trAt(SY-s(.012))[1]*1.07,s(.007)],[e*s(.022),SY+s(.024),s(.012),s(.006)],[e*s(.012),neckY+s(.01),-s(.01),s(.005)]],6,()=>top,{}));}
        if(tOut==='losango'||tOut==='frente'){const y0=SY-s(.012),dy=s(.04);decal(B,TOP,[[0,y0],[s(.03),y0-dy*.75],[0,y0-dy*1.6],[-s(.03),y0-dy*.75]],topD,s(.004));// losango escuro no meio
            [-1,1].forEach(e=>decal(B,TOP,[[e*s(.03),yTb+s(.002)],[e*s(.062),yTb+s(.002)],[e*s(.058),SY-s(.04)],[e*s(.034),yTb+s(.03)]],topD,s(.004)));}
        else{decal(B,TOP,[[0,SY-s(.012)],[s(.03),SY-s(.05)],[0,SY-s(.1)],[-s(.03),SY-s(.05)]],topD,s(.004));
            decal(B,TOP,[[-s(.04),bodyY+s(.035)],[s(.04),bodyY+s(.035)],[0,bodyY-s(.02)],[0,bodyY-s(.02)]],topD,s(.004));}
        // pescoço fino e curto
        tube(B,[[0,SY+s(.0),-s(.002),s(.0165)],[0,neckY+s(.0),-s(.002),s(.015)]],12,()=>skin,{});
        // ---------------- saia longa até os joelhos (reta, rodada ou mais curta na frente), forro escuro por dentro
        const K0=pv('shinL'),y0=bodyY-s(tOut==='vestido'?.03:.025),yH=K0[1]-s(.02),[r0x,r0z]=trAt(y0),NU=48,NV=14,
            hemY=a=>sk==='curta'?yH+s(.09)*Math.max(0,Math.sin(a))-s(.025)*Math.max(0,-Math.sin(a)):yH,R1=sk==='rodada'?s(.2):sk==='curta'?s(.175):s(.165),nf=sk==='rodada'?9:7,
            sp=(u,v,ins)=>{const a=u*TAU,y=y0+(hemY(a)-y0)*v,w=Math.pow(v,.8),fold=1+(sk==='reta'?.025:.06)*Math.cos(nf*a)*w,k=ins?.965:1;
                return [Math.cos(a)*((r0x*1.08)*(1-w)+R1*w)*fold*k,y,Math.sin(a)*((r0z*1.15)*(1-w)+R1*.86*w)*fold*k-s(.008)*w];};
        for(let i=0;i<NU;i++)for(let j=0;j<NV;j++){const q=[sp(i/NU,j/NV),sp((i+1)/NU,j/NV),sp((i+1)/NU,(j+1)/NV),sp(i/NU,(j+1)/NV)],c=q.reduce((a,p)=>V3.add(a,V3.mul(p,.25)),[0,0,0]);
            face(P.skirt,[0,c[1],0],q,skC);face(P.skirt,[c[0]*3,c[1],c[2]*3],q.map((p,k)=>sp([i,i+1,i+1,i][k]/NU,[j,j,j+1,j+1][k]/NV,1)),skI);}
        for(let i=0;i<NU;i++)face(P.skirt,[0,s(5),0],[sp(i/NU,1),sp((i+1)/NU,1),sp((i+1)/NU,1,1),sp(i/NU,1,1)],shade(skC,-.15));
        if(band)lathe(Hp,[[y0-s(.004),r0x*1.1,r0z*1.17],[y0+s(.018),r0x*1.1,r0z*1.17]],24,()=>topD);
        lathe(Hp,[[hipY-s(.05),s(.05),s(.04)],[hipY,s(.062),s(.046)],[y0,r0x*1.05,r0z*1.1]],20,()=>skI);
        // ---------------- pernas finas, descalças
        [-1,1].forEach(e=>{const L=e>0?'L':'R',A=pv('leg'+L),K=pv('shin'+L),F=pv('foot'+L);
            tube(P['leg'+L],[[A[0],A[1]+s(.02),A[2],s(.036)],[(A[0]+K[0])/2,(A[1]+K[1])/2,(A[2]+K[2])/2,s(.03)],[K[0],K[1],K[2],s(.022)]],12,()=>skin,{});
            ell(P['shin'+L],K,s(.023),s(.023),s(.023),skin,0,{lat:6,lon:10});// joelho
            tube(P['shin'+L],[[K[0],K[1]+s(.01),K[2],s(.022)],[K[0],K[1]-s(.05),K[2]-s(.004),s(.021)],[F[0],F[1]+s(.03),F[2],s(.013)],[F[0],F[1],F[2],s(.012)]],12,()=>skin,{});
            tube(P['foot'+L],[[F[0],F[1]+s(.005),F[2],s(.012)],[F[0],s(.022),F[2]+s(.006),s(.016)]],10,()=>skin,{});// tornozelo até o pé
            ell(P['foot'+L],[F[0],s(.017),F[2]+s(.03)],s(.018),s(.016),s(.046),skin,0,{lat:6,lon:12});
            ell(P['foot'+L],[F[0]+e*s(.005),s(.011),F[2]+s(.07)],s(.012),s(.01),s(.014),skin,0,{lat:4,lon:8});});
        if(reb){const S=AR.L.S,E=AR.L.E,d=V3.norm(V3.sub(E,S)),u0=V3.norm(V3.cross(d,[0,0,1])),u1=V3.cross(d,u0),c=V3.add(S,V3.mul(V3.sub(E,S),.42)),rg=hex('#1d1a2e'),rr=s(.0255),ring=[];
            for(let k=0;k<=12;k++){const a=k/12*TAU;ring.push([...V3.add(c,V3.add(V3.mul(u0,Math.cos(a)*rr),V3.mul(u1,Math.sin(a)*rr))),s(.0075)]);}tube(P.armL,ring,6,()=>rg,{flat:.5});// braçadeira rebelde (pano escuro amarrado)
            const kn=V3.add(c,V3.mul(u0,rr));[[.035,-.05,.01],[.05,-.07,-.012]].forEach(([dx,dy,dz])=>tube(P.armL,[[kn[0],kn[1],kn[2],s(.006)],[kn[0]+s(dx)*.5,kn[1]+s(dy)*.5,kn[2]+s(dz),s(.005)],[kn[0]+s(dx),kn[1]+s(dy),kn[2]+s(dz)*1.5,s(.0025)]],5,()=>rg,{flat:.6}));}
        // ---------------- braços finos, nus; mãos de dedos longos
        [-1,1].forEach(sd=>{const L=sd>0?'L':'R',S=AR[L].S,E=AR[L].E,F=AR[L].F,d=V3.norm(V3.sub(F,E));
            ell(P['arm'+L],[S[0]-sd*s(.004),S[1]-s(.012),S[2]],s(.03),s(.028),s(.029),skin,0,{lat:8,lon:12});// ombro arredondado
            const M1=V3.add(S,V3.mul(V3.sub(E,S),.4));tube(P['arm'+L],[[S[0],S[1]-s(.01),S[2],s(.029)],[M1[0],M1[1],M1[2],s(.0225)],[E[0],E[1],E[2],s(.0185)]],12,()=>skin,{});
            ell(P['fore'+L],E,s(.0185),s(.0185),s(.0185),skin,0,{lat:6,lon:10});// cotovelo
            const M2=V3.add(E,V3.mul(V3.sub(F,E),.35));tube(P['fore'+L],[[E[0],E[1],E[2],s(.0185)],[M2[0],M2[1],M2[2],s(.0175)],[F[0],F[1],F[2],s(.0125)]],12,()=>skin,{});
            tube(P['fore'+L],[[F[0],F[1],F[2],s(.0125)],[F[0]+d[0]*s(.014),F[1]+d[1]*s(.014),F[2]+d[2]*s(.014),s(.011)]],10,()=>skin,{});// pulso até a mão
            const hc=V3.add(F,V3.mul(d,s(.028)));ell(P['fore'+L],hc,s(.0105),s(.021),s(.018),skin,0,{lat:6,lon:10});
            [-1,0,1].forEach(k=>tube(P['fore'+L],[[hc[0],hc[1]-s(.012),hc[2]+k*s(.009),s(.004)],[hc[0]+sd*s(.002),hc[1]-s(.04),hc[2]+k*s(.011),s(.0032)]],5,()=>skin,{}));
            tube(P['fore'+L],[[hc[0]+sd*s(.006),hc[1]+s(.004),hc[2]+s(.012),s(.004)],[hc[0]+sd*s(.008),hc[1]-s(.014),hc[2]+s(.022),s(.0032)]],5,()=>skin,{});});
        // ---------------- cabeça: rosto arredondado com queixo fino; olhos grandes e redondos
        const hy=neckY+s(.058),HPF=[[-.1,.003,.004],[-.097,.01,.016],[-.09,.022,.032],[-.078,.042,.05],[-.062,.058,.06],[-.035,.067,.068],[-.005,.071,.071],[.03,.074,.071],[.06,.067,.064],[.085,.048,.046],[.1,.02,.019],[.104,0,0]];
        const HS=lathe(Hm,HPF.map(([y,a,b])=>[hy+s(y),s(a),s(b)]),28,()=>skin);
        tube(Hm,[[0,neckY-s(.015),-s(.004),s(.015)],[0,hy-s(.055),-s(.004),s(.015)]],10,()=>skin,{});
        const ey=hy+s(.0);[-1,1].forEach(e=>{const ex=e*s(.03),z=HS.z(ex,ey);
            ell(Hm,[ex,ey,z-s(.003)],s(.019),s(.023),s(.007),hex('#ffffff'),.05,{lat:6,lon:14});
            ell(Hm,[ex+e*s(.002),ey-s(.002),z+s(.002)],s(.0085),s(.011),s(.004),eyeC,0,{lat:5,lon:12});
            ell(Hm,[ex+e*s(.004),ey+s(.003),z+s(.005)],s(.003),s(.003),s(.002),hex('#ffffff'),.4,{lat:3,lon:6});
            decal(Hm,HS,[[ex-s(.02),ey+s(.03)],[ex+s(.018),ey+s(.032)],[ex+s(.018),ey+s(.027)],[ex-s(.02),ey+s(.025)]],shade(hairC,-.2),s(.002));// sobrancelha
            if(frk)[[.012,-.034],[.022,-.03],[.017,-.042],[.03,-.038]].forEach(([fx,fy])=>{const x=ex+e*fx-e*s(.01)*0,xx=e*s(.03)+e*s(fx)-e*s(.016),yy=ey+s(fy);ell(Hm,[xx,yy,HS.z(xx,yy)+s(.001)],s(.0032),s(.0032),s(.0015),shade(skin,-.32),0,{lat:3,lon:6});});});
        decal(Hm,HS,[[-s(.009),hy-s(.055)],[s(.009),hy-s(.055)],[s(.006),hy-s(.061)],[-s(.006),hy-s(.061)]],shade(skin,-.45),s(.002));
        {// nariz triangular, levemente pontudo, da altura do olho
            const nz=y=>HS.z(0,y),T=[0,ey-s(.006),nz(ey-s(.006))-s(.001)],BL=[-s(.012),ey-s(.044),HS.z(-s(.012),ey-s(.044))-s(.001)],BR=[s(.012),ey-s(.044),HS.z(s(.012),ey-s(.044))-s(.001)],
              P=[0,ey-s(.041),nz(ey-s(.041))+s(.019)],Bc=[0,ey-s(.045),nz(ey-s(.045))-s(.001)],C=[0,hy,-s(.02)];
            face(Hm,C,[T,BL,P],shade(skin,.02));face(Hm,C,[T,P,BR],shade(skin,-.05));face(Hm,C,[BL,Bc,P],shade(skin,-.2));face(Hm,C,[Bc,BR,P],shade(skin,-.22));}
        // ---------------- cabelo curto: casca em volta da cabeça, aberta no rosto; o comprimento e a ponta mudam com o corte
        const VOL=(o.hairVol||(.98+R()*.26))*(hv==='bufante'?1.16:1),h0=Hm.data.length,cy=hy+s(.012),cz=-s(.008)-s(.01)*(VOL-1),RX=s(.09)*VOL,RY=s(.1)*(1+(VOL-1)*.7),RZ=s(.088)*VOL;
        const sm=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);},fd=ph=>Math.abs(Math.atan2(Math.sin(ph-Math.PI/2),Math.cos(ph-Math.PI/2)));
        const CUT={chanel:{f:.95,s:2.15,b:2.1,fl:.3,up:.55},cachos:{f:.92,s:2.0,b:2.05,fl:.3,up:.1},rabinho:{f:.98,s:1.95,b:2.0,fl:.05,up:0},repicado:{f:.9,s:2.05,b:2.15,fl:.12,up:.05,jag:.22},
            pixie:{f:.85,s:1.7,b:1.85,fl:.04,up:0,jag:.12},franja:{f:1.12,s:2.1,b:2.1,fl:.08,up:0},lateral:{f:.95,s:2.0,b:2.05,fl:.1,up:.15,side:.4},topete:{f:.7,s:1.75,b:1.95,fl:.05,up:0},bufante:{f:.9,s:2.1,b:2.15,fl:.35,up:.15},ondas:{f:.95,s:2.2,b:2.2,fl:.18,up:0,wave:.09},coque:{f:.85,s:1.75,b:1.85,fl:.05,up:0},
            chiquinhas:{f:.95,s:1.9,b:1.95,fl:.08,up:0},virado:{f:.9,s:2.0,b:2.05,fl:.4,up:1.0},mechas:{f:.9,s:2.1,b:2.2,fl:.3,up:.2,jag:.4},assimetrico:{f:.9,s:1.75,b:1.95,fl:.15,up:0,asym:.6},raspado:{f:.85,s:1.25,b:1.5,fl:0,up:0,top:1},cacheado:{f:.9,s:2.0,b:2.05,fl:.2,up:0,curl:1},
            meiopreso:{f:.95,s:2.05,b:2.0,fl:.1,up:0},faixa:{f:.95,s:2.05,b:2.1,fl:.15,up:.2},espigado:{f:.88,s:1.85,b:1.95,fl:.35,up:.6,jag:.3}}[hv];
        const Tm=ph=>{const f=fd(ph),bk=Math.max(0,-Math.sin(ph));const sa=Math.atan2(Math.sin(ph-Math.PI/2),Math.cos(ph-Math.PI/2)),tf=.2+{reta:1.0,lado:.7+.5*sm(-.9,.9,sa*hsd),repartida:.5+.55*sm(0,.75,f),curta:.74,mechas:.86+.2*(1-Math.abs(((sa*9/Math.PI)%2+2)%2-1)),aberta:.55}[frg];
            let t=tf+(CUT.s-tf)*sm(.55,1.25,f)+(CUT.b-CUT.s)*bk;if(CUT.jag)t+=CUT.jag*(Math.abs(((ph*7/Math.PI)%2+2)%2-1)-.5);
            if(CUT.side)t+=CUT.side*sm(.4,1.3,f)*(Math.cos(ph)*hsd>0?1:-.3);if(CUT.asym)t+=CUT.asym*sm(.3,1.4,f)*Math.cos(ph)*hsd;return t;};
        const NH=72,NVh=12,hp=(i,j,ins)=>{const ph=i/NH*TAU,T=Tm(ph),v=j/NVh,th=T*v,tip=sm(.72,1,v),fr=1-sm(.7,1.3,fd(ph)),fl=1+CUT.fl*tip*sm(.5,1.2,fd(ph)),k=(ins?.92+.065*sm(.6,1,v)*fr:1)*(1-.17*sm(.55,1,v)*fr*sm(.2,1.3,T*v))*(1.05+.05*Math.sin(Math.min(th,2.2)*1.3))*(1+(CUT.wave||0)*Math.sin(ph*8)*sm(.3,1,v))*(1+(CUT.curl?.07*Math.sin(ph*13)*Math.sin(th*9):0));
            const y=cy+Math.cos(th)*RY*k+CUT.up*tip*s(.03)*sm(.5,1.2,fd(ph));return [Math.cos(ph)*Math.sin(th)*RX*k*fl,y,cz+Math.sin(ph)*Math.sin(th)*RZ*k*fl];};
        for(let i=0;i<NH;i++)for(let j=0;j<NVh;j++){const q=[hp(i,j),hp(i+1,j),hp(i+1,j+1),hp(i,j+1)],cc=q.reduce((a,p)=>V3.add(a,V3.mul(p,.25)),[0,0,0]),C=[0,cy,cz];
            face(Hm,C,q,shade(hairC,.03*Math.sin(i*.9)));face(Hm,V3.add(cc,V3.mul(V3.sub(cc,C),3)),[0,1,2,3].map(k=>hp([i,i+1,i+1,i][k],[j,j,j+1,j+1][k],1)),shade(hairC,-.25));
            if(j===NVh-1)face(Hm,[0,cy+s(1),cz],[q[2],q[3],hp(i,j+1,1),hp(i+1,j+1,1)],shade(hairC,-.12));}
        if(hv==='cachos')[-1,1].forEach(e=>{// cachos em espiral virados para fora, na altura das bochechas
            const c=[e*s(.088),hy-s(.035),s(.005)],pts=[];for(let k=0;k<=22;k++){const a=k/22*TAU*1.25,r=s(.028)*(1-k/30);pts.push([c[0]+e*Math.cos(a)*r*.35,c[1]+Math.sin(a)*r,c[2]+Math.cos(a)*r,s(.012)*(1-k/34)]);}tube(Hm,pts,8,()=>hairC,{});});
        if(hv==='rabinho'){const b=[0,hy-s(.05),cz-s(.085)];ell(Hm,b,s(.014),s(.014),s(.012),shade(hairC,-.3),0,{lat:4,lon:8});
            tube(Hm,[[b[0],b[1],b[2]-s(.004),s(.02)],[b[0]+hsd*s(.008),b[1]-s(.03),b[2]-s(.025),s(.017)],[b[0]+hsd*s(.02),b[1]-s(.06),b[2]-s(.03),s(.004)]],10,()=>hairC,{});}
        if(hv==='raspado'){// laterais raspadas, volume no alto puxado para um lado
            for(let k=0;k<7;k++){const a=-.3+k/6*(Math.PI*.9);tube(Hm,[[0,cy+Math.sin(a)*RY*.9,cz+Math.cos(a)*RZ*.9,s(.04)],[hsd*s(.05),cy+Math.sin(a)*RY*1.12+s(.01),cz+Math.cos(a)*RZ*1.05,s(.03)],[hsd*s(.085),cy+Math.sin(a)*RY*.95,cz+Math.cos(a)*RZ*1.0,s(.006)]],10,()=>shade(hairC,.03*(k%2)),{});}}
        if(hv==='meiopreso'){const b=[0,cy+RY*.45,cz-RZ*.95];ell(Hm,b,s(.03),s(.028),s(.026),hairC,0,{lat:7,lon:10});ell(Hm,[b[0],b[1],b[2]+s(.016)],s(.02),s(.008),s(.012),hex(V.topD),0,{lat:3,lon:8});}
        if(hv==='faixa'){const pts=[];for(let k=0;k<=24;k++){const a=-.15+k/24*(Math.PI+.3);pts.push([Math.cos(a)*RX*.99,cy+RY*.55+Math.sin(a)*s(.004),cz+Math.sin(a)*RZ*.99,s(.0065)]);}tube(Hm,pts,6,()=>hex(V.topD),{});}
        if(hv==='coque'){const b=[0,cy+RY*.95,cz-RZ*.35];ell(Hm,b,s(.042),s(.038),s(.04),hairC,0,{lat:8,lon:12});ell(Hm,[b[0],b[1]-s(.03),b[2]+s(.004)],s(.03),s(.008),s(.03),shade(hairC,-.3),0,{lat:3,lon:10});}
        if(hv==='chiquinhas')[-1,1].forEach(e=>{const b=[e*RX*.92,hy-s(.01),cz-s(.03)];ell(Hm,b,s(.012),s(.012),s(.012),shade(hairC,-.3),0,{lat:4,lon:8});
            tube(Hm,[[b[0]+e*s(.004),b[1],b[2],s(.02)],[b[0]+e*s(.03),b[1]-s(.025),b[2]-s(.01),s(.018)],[b[0]+e*s(.04),b[1]-s(.06),b[2]-s(.012),s(.004)]],10,()=>hairC,{});});
        if(hv==='topete')tube(Hm,[[0,hy+s(.08),s(.05),s(.035)],[0,hy+s(.115),s(.045),s(.04)],[0,hy+s(.13),s(.0),s(.034)],[0,hy+s(.11),-s(.05),s(.02)]],14,()=>hairC,{});
        if(hv==='chanel'||hv==='lateral')tube(Hm,[[hsd*s(.03),hy+s(.095),s(.045),s(.012)],[hsd*s(.065),hy+s(.07),s(.055),s(.014)],[hsd*s(.085),hy+s(.03),s(.05),s(.008)]],8,()=>hairC,{});// mecha caindo na testa
        // ---------------- laço da frente única (fitas soltas atrás da nuca)
        if(tOut==='frente'){const b=[0,neckY+s(.005),-s(.022)];[-1,1].forEach(e=>ell(P.body,[b[0]+e*s(.016),b[1],b[2]],s(.016),s(.01),s(.006),top,0,{lat:4,lon:8}));
            tube(P.body,[[b[0],b[1],b[2]-s(.004),s(.005)],[b[0]+s(.04),b[1]-s(.03),b[2]-s(.05),s(.005)],[b[0]+s(.09),b[1]-s(.05),b[2]-s(.06),s(.004)]],5,()=>top,{});
            tube(P.body,[[b[0],b[1],b[2]-s(.004),s(.005)],[b[0]-s(.03),b[1]-s(.05),b[2]-s(.04),s(.005)],[b[0]-s(.05),b[1]-s(.1),b[2]-s(.05),s(.004)]],5,()=>top,{});}
        // ---------------- asas de água (só aparecem no voo): grandes lobos translúcidos, com gotas escorrendo e respingos
        const lobe=(mb,c,a,b,th,tilt,col,e)=>{const ct=Math.cos(tilt),st=Math.sin(tilt),pt=(u,v)=>{const x=a*Math.cos(u)*Math.cos(v),y=b*Math.sin(u)*Math.cos(v),z=th*Math.sin(v);return [c[0]+x*ct-y*st,c[1]+x*st+y*ct,c[2]+z];};
            const NU2=22,NV2=6;for(let i=0;i<NU2;i++)for(let j=0;j<NV2;j++){const u0=i/NU2*TAU,u1=(i+1)/NU2*TAU,v0=-Math.PI/2+j/NV2*Math.PI,v1=-Math.PI/2+(j+1)/NV2*Math.PI;face(mb,c,[pt(u0,v0),pt(u1,v0),pt(u1,v1),pt(u0,v1)],col,e);}};
        const WP={L:[s(.02),SY-s(.03),-s(.04)],R:[-s(.02),SY-s(.03),-s(.04)]},wc=hex('#b8f3f8'),wh=hex('#ffffff');
        // asa = uma única forma de água (contorno polar: lobo principal subindo para fora, pontas onduladas em cima, gotas escorrendo embaixo),
        // inflada como uma almofada translúcida, com reflexos brancos e respingos soltos
        const gs2=(x,m,w)=>Math.exp(-Math.pow((x-m)/w,2)),DR=[[-1.3,.38],[-1.78,.46],[-.85,.3],[-2.22,.24]],wr=th=>{const a=Math.atan2(Math.sin(th),Math.cos(th));let r=1/Math.sqrt(Math.pow(Math.cos(a-.55)/1,2)+Math.pow(Math.sin(a-.55)/.62,2));
            r+=.2*gs2(a,.95,.24)+.26*gs2(a,1.5,.24)+.16*gs2(a,.4,.22)+.12*gs2(a,2.1,.22);// pontas em cima (como dedos)
            DR.forEach(([m,h])=>r+=h*gs2(a,m,.13));// gotas escorrendo
            if(Math.abs(a)>2.5)r*=.55;return r;};
        [-1,1].forEach(sd=>{const L=sd>0?'L':'R',p=WP[L],m=P['wing'+L],c=[p[0]+sd*s(.2),p[1]+s(.1),p[2]-s(.04)],A=s(.2),TH=s(.022),NA=96,NRr=8;
            const wp=(i,f,bk)=>{const th=i/NA*TAU,r=wr(th)*A*Math.sin(f*Math.PI/2),x=Math.cos(th)*r,y=Math.sin(th)*r,z=TH*Math.sqrt(Math.max(0,1-f*f))*(bk?-1:1)-x*.18;return [c[0]+sd*x,c[1]+y,c[2]+z];};
            for(let i=0;i<NA;i++)for(let j=0;j<NRr;j++)[0,1].forEach(bk=>{const f0=j/NRr,f1=(j+1)/NRr,q=[wp(i,f0,bk),wp(i+1,f0,bk),wp(i+1,f1,bk),wp(i,f1,bk)];face(m,V3.add(c,[0,0,bk?s(1):-s(1)]),j===0?[q[1],q[2],q[3]]:q,wc,.3);});
            [[.22,.5,.3,.08,.55],[.62,.62,.13,.04,.9],[.42,-.08,.14,.04,-.2]].forEach(([fx,fy,a,b,t])=>{const cc=[c[0]+sd*fx*A,c[1]+fy*A,c[2]+TH*.95-fx*A*.18+s(.003)],ct=Math.cos(t),st=Math.sin(t),N=16,pts=[];
                for(let k=0;k<N;k++){const u=k/N*TAU,x=Math.cos(u)*a*A,y=Math.sin(u)*b*A;pts.push([cc[0]+sd*(x*ct-y*st),cc[1]+x*st+y*ct,cc[2]]);}for(let k=0;k<N;k++)face(m,V3.add(cc,[0,0,-s(1)]),[cc,pts[k],pts[(k+1)%N]],wh,.8);});
            DR.forEach(([th,h])=>{const r=wr(th)*A*.93,q=[c[0]+sd*Math.cos(th)*r,c[1]+Math.sin(th)*r,c[2]-Math.cos(th)*r*.18];ell(m,q,A*.075,A*.085,TH*.9,wc,.3,{lat:6,lon:10});});// bulbo na ponta de cada gota
            [[1.25,1.05,.05],[1.15,-.9,.035],[-.05,-1.0,.04]].forEach(([fx,fy,r])=>ell(m,[c[0]+sd*fx*A,c[1]+fy*A,c[2]-fx*A*.18],r*A,r*A,r*A,wc,.35,{lat:5,lon:9}));});
        // ---------------- pedra (gota em cabochão)
        const GT=LP_GEM,sd=R()<.5?-1:1,gemAt=GT.includes(o.gemAt)?o.gemAt:GT[Math.floor(R()*GT.length)%GT.length],so={stoneColor:V.gem},gs=s(.028),LS=sd>0?'L':'R',nrm=V3.norm;
        if(gemAt==='back'){const y=(SY+bodyY)/2;setStone(B,'lapis',so,[0,y,TS.z(0,y,true)-s(.004)],[0,0,-1],gs);}
        else if(gemAt==='shoulder'){const S=AR[LS].S,E=AR[LS].E,q=V3.add(S,V3.mul(V3.sub(E,S),.25));setStone(P['arm'+LS],'lapis',so,[q[0]+sd*s(.018),q[1],q[2]],[sd,.1,0],gs*.8);}
        else if(gemAt==='navel'){const y=tOut==='vestido'?bodyY-s(.01):bodyY+s(.01);setStone(tOut==='vestido'?Hp:B,'lapis',so,[0,y,TS.z(0,y)+s(tOut==='vestido'?.012:.004)],[0,0,1],gs*.75);}
        else if(gemAt==='chest'){const y=SY-s(.035);setStone(B,'lapis',so,[0,y,TOP.z(0,y)+s(.006)],[0,.1,1],gs*.75);}
        else if(gemAt==='forehead'){const y=hy+s(.06);setStone(Hm,'lapis',so,[0,y,HS.z(0,y)+s(.008)],nrm([0,.4,1]),gs*.55);}
        else if(gemAt==='cheek'){const x=sd*s(.045),y=hy-s(.03);setStone(Hm,'lapis',so,[x,y,HS.z(x,y)+s(.003)],nrm([sd*.5,0,1]),gs*.45);}
        else if(gemAt==='handback'){const E=AR[LS].E,F=AR[LS].F,d=nrm(V3.sub(F,E)),hc=V3.add(F,V3.mul(d,s(.026)));setStone(P['fore'+LS],'lapis',so,[hc[0]+sd*s(.01),hc[1],hc[2]],[sd,0,0],gs*.5);}
        else if(gemAt==='knee'){const K=pv('shin'+LS);setStone(P['shin'+LS],'lapis',so,[K[0],K[1]-s(.02),K[2]+s(.021)],[0,0,1],gs*.5);}
        else setStone(B,'lapis',so,[0,neckY+s(.015),-s(.016)],[0,.2,-1],gs*.55);// nuca
        Object.keys(P).forEach(k=>smoothNormals(P[k],/^wing/.test(k)?60:k==='hips'?55:40));
        ['head','foreL','foreR'].forEach(k=>{const d=P[k].data;for(let i=0;i<d.length;i+=10)if(Math.abs(d[i+6]-skin[0])+Math.abs(d[i+7]-skin[1])+Math.abs(d[i+8]-skin[2])<.02)d[i+9]=Math.max(d[i+9],.16);});
        const parts=RB.parts;Object.keys(parts).forEach(n=>{if(WPN.includes(n))return;if(!P[n])delete parts[n];else{parts[n].data=P[n].data;parts[n].stones=P[n].stones||[];}});
        ['L','R'].forEach(L=>{parts['wing'+L]={data:P['wing'+L].data,pivot:WP[L],parent:'body',stones:[],alpha:.55};});
        parts.skirt={data:P.skirt.data,pivot:[0,y0,0],parent:'hips',stones:[]};delete parts.bow;
        // ---------------- água moldada (habilidades): esfera, disco cortante e onda — peças soltas no espaço do modelo
        {const WD=[.2,.5,.95],WM=[.45,.75,1],WF=[.92,.97,1];
            const orb=mesh(),ro=s(.032);ell(orb,[0,0,0],ro,ro,ro,WM,.5,{lat:8,lon:12});ell(orb,[0,0,0],ro*.55,ro*.55,ro*.55,WF,.8,{lat:5,lon:8});ell(orb,[ro*.4,ro*.45,ro*.5],ro*.25,ro*.2,ro*.15,[1,1,1],1,{lat:3,lon:6});
            const dc=mesh(),Rd=s(.39),th=s(.012),N=36,dp=(i,r,y)=>{const a=i/N*TAU;return [Math.cos(a)*r,y,Math.sin(a)*r];};
            for(let i=0;i<N;i++){const ro2=Rd*(i%2?1:1.16),ro3=Rd*((i+1)%2?1:1.16),ri=Rd*.4;
                face(dc,[0,-s(1),0],[dp(i,ri,th),dp(i+1,ri,th),dp(i+1,ro3,0),dp(i,ro2,0)],i%2?WM:mix(WM,WF,.5),.5);
                face(dc,[0,s(1),0],[dp(i,ri,-th),dp(i+1,ri,-th),dp(i+1,ro3,0),dp(i,ro2,0)],shade(WM,-.08),.5);
                face(dc,[0,0,0],[dp(i,ri,th),dp(i+1,ri,th),dp(i+1,ri,-th),dp(i,ri,-th)],WD,.4);}
            ell(dc,[0,0,0],Rd*.4,th*.6,Rd*.4,[.85,.95,1],.9,{lat:3,lon:16});
            const wv=mesh(),PR=[[-.4,0],[-.3,.13],[-.2,.29],[-.1,.43],[0,.53],[.08,.565],[.15,.52],[.165,.43],[.12,.36],[.07,.33],[.06,.2],[.09,.0]],NX=16,WW=s(.75);
            const wp=(i,j)=>{const x=(i/NX*2-1),k=Math.pow(Math.max(.04,Math.cos(x*Math.PI/2)),.6),[z,y]=PR[j];return [x*WW,s(y)*1.4*k*(1+.07*Math.sin(x*9+j)),s(z)*1.35*(.55+.45*k)];};
            const wc=j=>{const v=j/(PR.length-1);return v<.45?mix(WD,WM,v/.45):v<.6?mix(WM,WF,(v-.45)/.15):mix(WF,WM,(v-.6)/.4);};
            for(let i=0;i<NX;i++)for(let j=0;j<PR.length;j++){const j2=(j+1)%PR.length,C=V3.mul(V3.add(wp(i,6),wp(i+1,6)),.5);C[1]=s(.27*1.4)*.5*(wp(i,4)[1]/s(.53*1.4)+wp(i+1,4)[1]/s(.53*1.4));C[2]=0;
                face(wv,[C[0],wp(i,0)[1]*0+C[1]*.9,-s(.02)],[wp(i,j),wp(i+1,j),wp(i+1,j2),wp(i,j2)],wc(j),.35);}
            for(let i=0;i<=NX;i+=2){const q=wp(i,5);ell(wv,[q[0],q[1]+s(.005),q[2]+s(.01)],s(.03),s(.018),s(.03),WF,.7,{lat:4,lon:8});}// espuma na crista
            parts.lpOrb={data:orb.data,pivot:[0,0,0],stones:[],alpha:.72};parts.lpDisc={data:dc.data,pivot:[0,0,0],stones:[],alpha:.8};parts.lpWave={data:wv.data,pivot:[0,0,0],stones:[],alpha:.62};}
        let GSP=null;['body','head','hips','armL','armR','foreL','foreR','legL','legR','shinL','shinR'].some(n=>{const st=parts[n]&&parts[n].stones[0];if(st){GSP=[n,st.p.slice(),st.n.slice()];return true;}return false;});
        const PTS=RB.pts;['W','W2','SH','WT'].forEach(k=>delete PTS[k]);delete PTS.BALL;PTS.H=['head',[0,hy,s(.1)]];PTS.C=['body',[0,SY-s(.04),s(.06)]];PTS.ORB=['lpOrb',[0,0,0]];PTS.DISC=['lpDisc',[0,0,0]];PTS.WV=['lpWave',[0,s(.38),s(.08)]];for(const k in PTS)if(!parts[PTS[k][0]])delete PTS[k];
        return Object.assign(RB,{caste:'lapis',lapis:true,rebel:reb,variantName:V.n+(reb?' rebelde':''),smoke:hex(V.skin),variant:vk,hairVar:hv,lPose,hairSide:hsd,
            hair:{chanel:'chanel com pontas viradas',cachos:'cachos em espiral',rabinho:'rabinho',repicado:'repicado',pixie:'pixie',franja:'franja reta',lateral:'de lado',topete:'topete',bufante:'chanel bufante',ondas:'ondulado',coque:'coque no alto',chiquinhas:'chiquinhas',virado:'pontas viradas para cima',mechas:'mechas desfiadas',assimetrico:'assimétrico',raspado:'laterais raspadas',cacheado:'cacheado',meiopreso:'meio preso',faixa:'com faixa',espigado:'espigado'}[hv]+' · '+{losango:'cropped de losangos',frente:'frente única',vestido:'vestido com cinta'}[tOut]+' · franja '+frg+' · saia '+sk+(frk?' · sardas':''),
            outfit:tOut,skirt:sk,fringe:frg,freckles:frk,gemAt,gemSide:sd,gemCol:hex(V.gem),gemSpot:GSP,pts:PTS,
            clips:RB.clips.filter(k=>!['powerup','summon','swingH','swingV','slam','chargeH','spindash','slide','stomp','leappunch','flykick','kick','runpunch','headbutt'].includes(k)).concat(['run','fly','flyMove','lpOrb','lpDisc','lpWave','lpFlyBack'])});}
    // Lápis: em pé, braços abertos e soltos, braços cruzados ou mão na cintura; ao voar, as asas de água surgem e batem devagar,
    // o corpo flutua com as pernas soltas (pés apontados, às vezes um joelho dobrado) e a saia balança
    // Habilidades de água das Lápis (Império e rebeldes): esfera (leve), disco cortante (poof em quem não se defende) e onda (arrasta e explode em estrutura)
    const LPC={lpOrb:{rel:.5,fl:.22},lpDisc:{rel:1.2,fl:.3},lpWave:{rel:1.0,fl:.45}},LP_WMAX=20,LP_WV=8;// onda: alcance máximo 20 m, avança a 8 m/s depois de chegar no alvo
    function lpPalm(rig){if(rig._lpPalm)return rig._lpPalm;rig._lpPalm=[0,rig.H*.7,rig.H*.25];const M=poseMatricesRaw(rig,'lpOrb',.45,{}),pt=rig.pts.R;if(pt&&M[pt[0]]){const q=xf(M[pt[0]],pt[1]);rig._lpPalm=[q[0],q[1]+rig.H*.03,q[2]+rig.H*.01];}return rig._lpPalm;}
    // posição das peças de água no tempo T do golpe (espaço do modelo, frente = +z); D = distância até o alvo (o.dash)
    function lpProj(rig,clip,T,o){const H=rig.H,D=o&&o.dash!=null?o.dash:H*2.2,C=LPC[clip],out={};if(!C)return out;const u=(T-C.rel)/C.fl;
        if(clip==='lpOrb'){const p0=lpPalm(rig);if(T>.1&&u<1.5&&!(o&&o.orbGone!=null&&T>=o.orbGone)){if(u<0)out.orb={p:[p0[0],p0[1]+H*.006*Math.sin(T*20),p0[2]],s:ez0((T-.1)/.3)*(1+.06*Math.sin(T*31))};
            else{const k=Math.min(1,u);out.orb={p:[p0[0]*(1-k),p0[1]+(H*.6-p0[1])*k,p0[2]+D*u],s:1};}}}
        if(clip==='lpDisc'){const gone=o&&o.discGone!=null&&T>=o.discGone;if(T>.25&&u<1.4&&!gone){const a=T*16;if(u<0)out.disc={p:[0,H*1.22,H*.01],s:ez0((T-.25)/.75),a,tilt:.15};
            else{const k=Math.min(1,u);out.disc={p:[0,H*1.18+(H*.6-H*1.18)*k,H*.08+D*u],s:1,a,tilt:.15-.15*k};}}}
        if(clip==='lpWave'){const zs=H*.72,Dw=Math.min(D,LP_WMAX),th=C.rel+C.fl,tEnd=th+(LP_WMAX-Dw)/LP_WV,ws0=o&&o.waveStop!=null?o.waveStop:null,ws=ws0!=null?Math.min(ws0,tEnd):tEnd,Te=Math.min(T,ws),ue=(Te-C.rel)/C.fl,
                z=ue<0?zs:ue<=1?zs+Dw*ue:zs+Dw+LP_WV*(Te-th),g=1+.25*Math.max(0,z-zs)/5;// a cada 5 m: +25% de altura e largura
            const rise=ez0((T-.5)/.5),fall=ez0((T-ws)/.3);if(T>.5&&fall<1)out.wave={z,g,s:.3+.7*rise,sy:(.15+.85*rise)*(1-fall*.97),spl:T>=ws,ws};}
        return out;}
    function lapisPose(rig,clip,t,o){o=o||{};const P=lapisPose0(rig,clip,t,o),skirtPhys=(P,lean,ax,az,w)=>{const h=P.hips||{};P.skirt={rx:-(h.rx||0)*.7+lean+ax*Math.sin(w*2+.6),rz:-(h.rz||0)*.7+az*Math.sin(w+.9),ry:-(h.ry||0)*.4};};
        if(LPC[clip]&&(!rig.clips||rig.clips.includes(clip))){const T=PT0(t,o.period||PER[clip]),N={armL:{rx:.1,rz:.42},foreL:{rx:-.3},armR:{rx:.1,rz:-.42},foreR:{rx:-.3},body:{},head:{}},
            m=(L,R)=>Object.assign({armL:L[0],foreL:L[1],armR:{rx:R[0].rx,rz:-(R[0].rz||0),ry:-(R[0].ry||0)},foreR:R[1]}),// R espelha o lado (rz/ry trocam de sinal)
            K={lpOrb:[[0,N],[.3,Object.assign({},N,{armR:{rx:-1.15,rz:-.25,ry:.35},foreR:{rx:-.8},body:{ry:.12}})],[.46,Object.assign({},N,{armR:{rx:-1.15,rz:-.25,ry:.35},foreR:{rx:-.8},body:{ry:.12}})],
                    [.53,Object.assign({},N,{armR:{rx:-1.62,rz:-.06},foreR:{rx:-.05},body:{ry:-.14,rx:.06}})],[.8,Object.assign({},N,{armR:{rx:-1.55,rz:-.08},foreR:{rx:-.1},body:{ry:-.1,rx:.04}})],[1.3,N]],
               lpDisc:[[0,N],[.42,Object.assign(m([{rx:-2.85,rz:.32},{rx:-.45}],[{rx:-2.85,rz:.32},{rx:-.45}]),{body:{rx:-.04},head:{rx:-.12}})],[1.12,Object.assign(m([{rx:-2.9,rz:.3},{rx:-.5}],[{rx:-2.9,rz:.3},{rx:-.5}]),{body:{rx:-.06},head:{rx:-.14}})],
                    [1.3,{armL:{rx:.3,rz:.5},foreL:{rx:-.4},armR:{rx:-1.4,rz:-.05},foreR:{rx:-.05},body:{rx:.14,ry:-.1},head:{rx:.05}}],[1.65,{armL:{rx:.25,rz:.48},foreL:{rx:-.4},armR:{rx:-1.3,rz:-.08},foreR:{rx:-.1},body:{rx:.1},head:{}}],[2.1,N]],
               lpWave:[[0,N],[.35,Object.assign(m([{rx:.55,rz:.3},{rx:-.2}],[{rx:.55,rz:.3},{rx:-.2}]),{body:{rx:.1},head:{rx:.05}})],[.9,Object.assign(m([{rx:-2.8,rz:.32},{rx:-.25}],[{rx:-2.8,rz:.32},{rx:-.25}]),{body:{rx:-.08},head:{rx:-.14}})],
                    [1.0,Object.assign(m([{rx:-2.8,rz:.32},{rx:-.25}],[{rx:-2.8,rz:.32},{rx:-.25}]),{body:{rx:-.08},head:{rx:-.14}})],[1.16,Object.assign(m([{rx:-1.45,rz:.14},{rx:-.05}],[{rx:-1.45,rz:.14},{rx:-.05}]),{body:{rx:.16},head:{rx:.04}})],
                    [1.85,Object.assign(m([{rx:-1.4,rz:.16},{rx:-.1}],[{rx:-1.4,rz:.16},{rx:-.1}]),{body:{rx:.12},head:{}})],[2.5,N]]}[clip];
            let i=0;while(i<K.length-2&&T>K[i+1][0])i++;const [ta,A]=K[i],[tb,B]=K[i+1],k=ez0((T-ta)/(tb-ta));
            ['armL','foreL','armR','foreR','body','head'].forEach(n=>{const a=A[n]||{},b=B[n]||{},q={};['rx','ry','rz'].forEach(c=>{q[c]=(a[c]||0)+((b[c]||0)-(a[c]||0))*k;});P[n]=Object.assign({},P[n]||{},q);});
            if(clip==='lpWave'){const st=ez0((T-1.0)/.16)*(1-ez0((T-1.9)/.5));P.legL=Object.assign({},P.legL,{rx:-.25*st});P.shinL=Object.assign({},P.shinL,{rx:.2*st});P.legR=Object.assign({},P.legR,{rx:.18*st});P.footR=Object.assign({},P.footR,{rx:-.18*st});P.hips=Object.assign({},P.hips,{t:[0,-rig.H*.015*st,rig.H*.02*st]});}
            const Wm=(p,s,ry,rx)=>{const c=Math.cos(ry||0),sn=Math.sin(ry||0),cx=Math.cos(rx||0),sx=Math.sin(rx||0);return [c*s,0,-sn*s,0, sn*sx*s,cx*s,c*sx*s,0, sn*cx*s,-sx*s,c*cx*s,0, p[0],p[1],p[2],1];};
            const J=lpProj(rig,clip,T,o);P.lpOrb=J.orb?{W:Wm(J.orb.p,Math.max(.001,J.orb.s),T*6)}:{s:.001};P.lpDisc=J.disc?{W:Wm(J.disc.p,Math.max(.001,J.disc.s),J.disc.a,J.disc.tilt)}:{s:.001};
            P.lpWave=J.wave?{W:[J.wave.s*J.wave.g,0,0,0, 0,J.wave.s*J.wave.sy*J.wave.g,0,0, 0,0,J.wave.s*(1+(J.wave.g-1)*.5),0, 0,0,J.wave.z,1]}:{s:.001};
            skirtPhys(P,0,.03,.03,t*3);}
        else{P.lpOrb={s:.001};P.lpDisc={s:.001};P.lpWave={s:.001};}
        return P;}
    function lapisPose0(rig,clip,t,o){o=o||{};if(LPC[clip])clip='idle';if(rig.clips&&!rig.clips.includes(clip)&&!['hurt','hurtHeavy','flinch','flinchHeavy'].includes(clip))clip='idle';
        // saia: fica na vertical (compensa a inclinação do quadril e do corpo), atrasa e balança com o passo/vento
        const skirtPhys=(P,lean,ax,az,w)=>{const h=P.hips||{},lx=(o.skirtLean!=null?o.skirtLean:lean);P.skirt={rx:-(h.rx||0)*.7+lx+ax*Math.sin(w*2+.6),rz:-(h.rz||0)*.7+az*Math.sin(w+.9),ry:-(h.ry||0)*.4};};
        const H=rig.H,fly=clip==='fly'||clip==='flyMove',hide=P=>{P.wingL={s:.001};P.wingR={s:.001};},Q=(P,k,v)=>{P[k]=Object.assign({},P[k]||{},v);};
        const arms=(P,k)=>{const w=Math.sin(t*1.3);
            if(rig.lPose==='cruzados'&&!fly){const c=o.cx||[0,-.2,-1.2,-1.6,.2,-.4,-1.2,-1.6];P.armL={rx:c[0],rz:c[1],ry:c[2]};P.foreL={rx:c[3]};P.armR={rx:c[4],rz:-c[5],ry:-c[6]};P.foreR={rx:c[7]};}
            else if(rig.lPose==='cintura'&&!fly){const h=o.hp||[.7,-.3,-1.5,-1.8];P.armL={rx:h[0],rz:h[1],ry:h[2]};P.foreL={rx:h[3]};P.armR={rx:.05+.03*w,rz:-.1};P.foreR={rx:-.25};}
            else{P.armL={rx:.1+.04*w*k,rz:.42+.05*w*k};P.foreL={rx:-.3,ry:-.3};P.armR={rx:.1+.04*w*k,rz:-(.42+.05*w*k)};P.foreR={rx:-.3,ry:.3};}};
        if(clip==='lpFlyBack'){const L=1.3,u=Math.max(0,Math.min(1,t/L)),ez=x=>x<0?0:x>1?1:x*x*(3-2*x),arc=Math.sin(Math.PI*ez((u-.08)/.84)),ws=Math.max(.001,Math.min(1,u/.14,(1-u)/.14)),ph=t*TAU*2.4,wf=Math.sin(ph),
                cr=Math.max(0,1-u/.1)*(u<.1?1:0)+Math.max(0,(u-.9)/.1),P=quartzPose(rig,'idle',t,o);/* agacha para o impulso e para o pouso */
            P.armL={rx:-.35-.25*arc,rz:.75+.2*wf*arc};P.foreL={rx:-.35};P.armR={rx:-.35-.25*arc,rz:-(.75+.2*wf*arc)};P.foreR={rx:-.35};
            P.legL={rx:-.35*arc-.6*cr};P.shinL={rx:.55*arc+1.1*cr};P.footL={rx:.55*arc-.5*cr};P.legR={rx:-.15*arc-.6*cr};P.shinR={rx:.85*arc+1.1*cr};P.footR={rx:.6*arc-.5*cr};
            P.hips={t:[0,H*.5*arc-H*.06*cr,0],rx:-.32*arc+.15*cr};P.body={rx:.18*arc};P.head={rx:.2*arc};
            P.wingL={s:ws,ry:.3+.45*wf,rz:.1*wf};P.wingR={s:ws,ry:-(.3+.45*wf),rz:-.1*wf};skirtPhys(P,-.3*arc,.06,.04,t*4);return P;}
        if(fly){const P=quartzPose(rig,'idle',t,o),f=clip==='flyMove'?1.1:.7,ph=t*TAU*f,bob=Math.sin(ph)*H*.02,lift=H*(o.lift!=null?o.lift:.14);
            arms(P,1);P.legL={rx:.12+.05*Math.sin(ph*.5)};P.shinL={rx:.25};P.footL={rx:.75};
            const bent=rig.hairSide>0;P.legR={rx:bent?-.45:.08};P.shinR={rx:bent?1.25:.3};P.footR={rx:.7};
            P.hips={t:[0,lift+bob,0],rx:clip==='flyMove'?.35:.04};P.body={rx:clip==='flyMove'?-.1:0};P.head={rx:clip==='flyMove'?-.25:-.05};
            const wf=Math.sin(ph*1.3);P.wingL={ry:.25+.22*wf,rz:.05*wf};P.wingR={ry:-(.25+.22*wf),rz:-.05*wf};skirtPhys(P,clip==='flyMove'?.22:.07,.05,.035,t*3.1);return P;}
        const P=quartzPose(rig,clip,t,o);hide(P);
        const fq=o.freq||(clip==='run'?1.4:1.05),gp=t*TAU*fq;
        if(clip==='idle'){arms(P,1);Q(P,'head',{rx:(P.head&&P.head.rx||0)-.04});skirtPhys(P,0,.008,.006,t*1.3);}
        else if(clip==='walk'||clip==='run'){const rn=clip==='run',lg={};['L','R'].forEach(sd=>{const a0=(P['leg'+sd]&&P['leg'+sd].rx)||0,k0=(P['shin'+sd]&&P['shin'+sd].rx)||0;
                const a=Math.max(rn?-.42:-.38,Math.min(rn?.2:.24,a0*(rn?.6:.7))),k=Math.max(0,Math.min(a>0?(rn?.35:.45):.6,k0*(rn?.5:.7)));lg[sd]=a;// rx>0 = perna para trás
                P['leg'+sd]=Object.assign({},P['leg'+sd],{rx:a});P['shin'+sd]=Object.assign({},P['shin'+sd],{rx:k});P['foot'+sd]=Object.assign({},P['foot'+sd],{rx:-(a+k)*.8});});
            if(!rn)arms(P,.3);skirtPhys(P,rn?.05:0,rn?.04:.03,rn?.035:.03,gp);P.skirt.rx+=(rn?.85:.6)*Math.max(0,lg.L,lg.R)+.5*Math.min(0,lg.L,lg.R);}// a barra é empurrada pela perna de trás
        else skirtPhys(P,0,.02,.02,t*2);
        return P;}
    // =====================================================================
    // PÉROLAS — esqueleto base da tela de customização. Um pouco mais altas que as Lápis e muito esguias:
    // membros longos e finos, pescoço comprido, cabeça oval com nariz longo e pontudo, tronco estreito com a
    // curva do quadril, dedos longos e pés pontudos de bailarina. Tudo pode ser escolhido na criação: cor,
    // cabelo e sua cor, roupa e suas cores, acessórios, personalidade (postura e jeito de andar) e o lugar da gem.
    // A primeira Pérola de uma Diamante tende a ter a gem no mesmo lugar que a dona (o.first + o.ownerGemPos).
    // =====================================================================
    const PEARL_VAR={
        branca:{n:'Pérola',skin:'#f4efe9',hair:'#f2c4d6',out:'#7fd3d8',out2:'#f6c35a',eye:'#5fa8b8',w:3},
        rosa:{n:'Pérola Rosa',skin:'#f6d3e1',hair:'#fbe8f0',out:'#e86a9a',out2:'#fbe3ee',eye:'#c24f7e',w:2},
        azul:{n:'Pérola Azul',skin:'#cfe2f5',hair:'#86b1e6',out:'#3d6fc4',out2:'#e9f2fb',eye:'#2a4f8f',w:2},
        amarela:{n:'Pérola Amarela',skin:'#f6ebb9',hair:'#f2cf55',out:'#e0a72a',out2:'#fff6d5',eye:'#a37612',w:2},
        lilas:{n:'Pérola Lilás',skin:'#e7dcf6',hair:'#b99be6',out:'#7a56c2',out2:'#f2ecfb',eye:'#5a3c99',w:1.5},
        menta:{n:'Pérola Menta',skin:'#d8f1e6',hair:'#86d6b8',out:'#2f9e7f',out2:'#eefaf5',eye:'#1f6e58',w:1.5}};
    // ---- catálogo de peças: cada encaixe tem as suas; cada peça tem cor principal (1) e de detalhe (2)
    const PEARL_HAIR={ponta:'curto repicado, pontas para fora',chanel:'chanel',coque:'coque alto',repicado_medio:'repicado médio',rente:'rente',longo:'longo liso',rabo:'rabo baixo',rabo_alto:'rabo alto',
        chiquinhas:'chiquinhas',coques_duplos:'dois coques',tranca:'trança',ondas:'chanel ondulado',cacheado:'cacheado',topete:'topete',assimetrico:'assimétrico',pixie:'pixie repicado',
        bufante:'bufante',coroa:'coroa trançada',meio_preso:'meio preso',laterais:'mechas laterais longas',longo_ondulado:'longo ondulado',nuvem:'nuvem',
        bob_curto:'bob curtinho',lob:'long bob',shag:'shag desfiado',mullet:'mullet',longuissimo:'longuíssimo (até o quadril)',longo_cacheado:'longo cacheado',afro:'afro volumoso',
        rabo_lateral:'rabo de lado sobre o ombro',coque_baixo:'coque baixo na nuca',trancas_duplas:'duas tranças',coque_banana:'coque banana',espetado:'espetado',ondas_retro:'ondas retrô',
        coque_baguncado:'coque bagunçado',chiquinhas_baixas:'chiquinhas baixas',raspado_lateral:'raspado de um lado',meio_coque_longo:'meio coque com ondas'};
    const PEARL_FRINGE={nenhuma:'sem franja',reta:'reta',reta_curta:'reta curta',reta_longa:'reta longa',lado_esq:'de lado (esquerda)',lado_dir:'de lado (direita)',
        repartida_meio:'repartida ao meio',repartida_lado:'repartida de lado',desfiada:'desfiada',cortininha:'cortininha',mecha_unica:'mecha única',topete_franja:'rolinho (pompadour)',
        cacheada:'cacheada',em_v:'em V',arredondada:'arredondada',assimetrica:'assimétrica',ondulada:'ondulada',picotada:'picotada',franjinha:'franjinha curtinha',
        espigada:'espetadinha',tufos:'três tufos',longa_lateral:'longa de lado',cachinho:'cachinho',
        cobre_olhos:'cobre os olhos',cobre_olho_esq:'cobre o olho esquerdo',cobre_olho_dir:'cobre o olho direito',emo:'emo (sobre o rosto)',cortina_longa:'cortina longa sobre o rosto',
        repartida_longa:'repartida longa (cobre as bochechas)',cascata:'cascata até o nariz',mechas_rosto:'mechas sobre o rosto',pontas_curvas:'pontas curvadas para dentro',
        degraus:'em degraus',zigue_zague:'zigue-zague',franjinha_lado:'franjinha de lado',duas_mechas:'duas mechas emoldurando o rosto',grossa:'reta grossa'};
    const PEARL_TORSO={collant:'collant decote canoa',collant_v:'collant decote V',collant_estrela:'collant com estrela',collant_losango:'collant com losango',tomara:'tomara que caia',
        frente_unica:'frente única',alcinhas:'alcinhas',gola_alta:'gola alta',um_ombro:'um ombro só',coracao:'decote coração',listrado:'listrado',corpete:'corpete amarrado',
        blusa_botoes:'blusa de botões',cropped:'cropped',cropped_frente:'cropped frente única',colete:'collant com colete',faixa_diagonal:'faixa diagonal',babados:'babado no decote',
        laco_peito:'laço no peito',tunica_cinto:'túnica com cinto',marinheira:'gola marinheira'};
    const PEARL_WAIST={nenhum:'nada',tutu:'tutu',tutu_duplo:'tutu duplo',saia_curta:'saia curta',saia_media:'saia no joelho',saia_longa:'saia longa',saia_rodada:'saia rodada',
        plissada:'saia plissada',assimetrica:'saia assimétrica',fenda:'saia longa com fenda',sino:'saia sino',babados:'saia de babados',envelope:'saia envelope',peplum:'peplum',
        faixa:'faixa com laço',cinto:'cinto com fivela',fita:'fita com laço na frente',cauda:'cauda de tule',pareo:'pareô amarrado',balone:'saia balonê',tule_longo:'tule longo'};
    const PEARL_SHOULDER={nenhum:'nada',bufantes:'mangas bufantes',bufantes_faixa:'bufantes com faixa',manguinha:'manguinha',manga_curta:'manga curta',manga_longa:'manga longa',
        manga_sino:'manga sino',ombreiras:'ombreiras com franja',ombreiras_losango:'ombreiras de losango',capa:'capa longa',capinha:'capinha',xale:'xale',babados:'babados nos ombros',
        lacos:'laços nos ombros',estrelas:'estrelas nos ombros',luvas:'luvas',luvas_longas:'luvas longas',braceletes:'braceletes',bufante_longa:'bufante com manga longa',
        gola_babado:'gola de babado',veu:'véu (manga morcego)'};
    const PEARL_LEGS={nua:'pernas nuas',meia_calca:'meia-calça',meias_3_4:'meias 3/4',meias_joelho:'meias no joelho',soquete:'soquete',listradas:'meias listradas',
        listradas_joelho:'listradas no joelho',legging:'legging',legging_faixa:'legging com faixa lateral',shorts:'shorts bufante',bermuda:'bermuda',calca_justa:'calça justa',
        calca_larga:'calça pantalona',calca_bufante:'calça bufante',polainas:'polainas',cinta_liga:'meias com cinta-liga',arlequim:'arlequim',bicolor:'meias de duas cores',
        capri:'calça capri',bloomers:'calçola de babado',tornozeleiras:'fitas no tornozelo'};
    const PEARL_SHOES={descalca:'descalça (pés pontudos)',sapatilha:'sapatilha',sapatilha_fitas:'sapatilha com fitas',ponta:'sapatilha de ponta',sapatilha_laco:'sapatilha com laço',
        botinha:'botinha',bota:'bota no joelho',bota_alta:'bota acima do joelho',salto:'salto',salto_tira:'salto com tira',sandalia:'sandália',gladiadora:'sandália gladiadora',
        boneca:'sapato boneca',bota_dobrada:'bota de cano dobrado',bico_curvo:'bico curvo',plataforma:'plataforma',pantufa:'pantufa',bota_cadarco:'bota de cadarço',
        estrela:'sapatilha com estrela',perolas:'tornozeleira de pérolas',bota_salto:'bota de salto'};
    // paletas da gem (a pedra da Pérola): cor principal e reflexo
    const PEARL_GEMPAL={classica:{n:'clássica',c:'#f3eee6'},rosa:{n:'rosa',c:'#f7c6d9'},pessego:{n:'pêssego',c:'#f8cdb0'},champanhe:{n:'champanhe',c:'#efdcb5'},dourada:{n:'dourada',c:'#f2cf6a'},
        amarela:{n:'amarela',c:'#f6e27a'},laranja:{n:'laranja',c:'#f59e5b'},vermelha:{n:'vermelha',c:'#e85a5a'},vinho:{n:'vinho',c:'#9b2c4f'},lavanda:{n:'lavanda',c:'#d9c8f2'},
        lilas:{n:'lilás',c:'#b58ce6'},violeta:{n:'violeta',c:'#7b4fc9'},celeste:{n:'celeste',c:'#bfe0f7'},azul:{n:'azul',c:'#5b8fe0'},turquesa:{n:'turquesa',c:'#5fd0cf'},
        menta:{n:'menta',c:'#b6ecd4'},jade:{n:'jade',c:'#4fae86'},prata:{n:'prata',c:'#cfd3da'},negra:{n:'negra (taitiana)',c:'#3d3b4a'},iris:{n:'íris',c:'#e6e0f5'}};
    const PEARL_SLOTS={hair:PEARL_HAIR,fringe:PEARL_FRINGE,torso:PEARL_TORSO,waist:PEARL_WAIST,shoulder:PEARL_SHOULDER,legs:PEARL_LEGS,shoes:PEARL_SHOES};
    const PEARL_PERS={serena:'serena (mãos juntas à frente)',formal:'formal (mãos para trás)',timida:'tímida (mão no peito)',orgulhosa:'orgulhosa (mãos na cintura)',alegre:'alegre (braços abertos)'};
    const PEARL_GEMS=['forehead','eye','nose','cheek','chest','navel','back','nape','shoulder','arm','palm','handback','hip','thigh','knee','shin','foot'];
    // roupas antigas (conjunto único) → peças
    const PEARL_OLD={collant:{torso:'collant'},tutu:{torso:'collant',waist:'tutu'},vestido:{torso:'coracao',waist:'saia_longa'},tunica:{torso:'tunica_cinto',waist:'saia_curta',shoulder:'bufantes'}};
    // posição da gem da Diamante (editor da fundadora: head, chest, belly, shoulder, hand ou custom:x,y) → lugar equivalente na Pérola
    function pearlGemFromOwner(pos){pos=String(pos||'');const m=/^custom:([\d.]+),([\d.]+)$/.exec(pos);
        if(m){const x=+m[1],y=+m[2],side=Math.abs(x-.5)>.12;return y<.27?'forehead':y<.33&&side?'shoulder':y<.44?(side?'arm':'chest'):y<.6?(side?'palm':'navel'):y<.75?'thigh':y<.86?'knee':'foot';}
        return {head:'forehead',chest:'chest',belly:'navel',shoulder:'shoulder',hand:'palm',neck:'nape',eyeL:'eye',eyeR:'eye'}[pos]||(PEARL_GEMS.includes(pos)?pos:'chest');}
    function pearlRig(o){const R=rng(seedOf(o.seed??0)*7+149);let H=o.height||heightOf('pearl',o.seed);R();
        const pk=(T,v,none,pn)=>{const L=Object.keys(T),x=R()*7919%1;if(T[v])return v;if(none&&x<pn)return none;const K=none?L.filter(k=>k!==none):L;return K[Math.floor((x*31.7%1)*K.length)%K.length];};
        const vk=PEARL_VAR[o.variant]?o.variant:pickVar(R,PEARL_VAR),V=PEARL_VAR[vk],lum=(R()-.5)*.05,old=PEARL_OLD[o.outfit]||{};
        const acc0=Array.isArray(o.acc)?o.acc:typeof o.acc==='string'?o.acc.split(/[+ ,]/):[];
        const hv=pk(PEARL_HAIR,{franja:'chanel',franja_lateral:'repicado_medio'}[o.hair]||o.hair),pers=pk(PEARL_PERS,o.personality),
            tv=pk(PEARL_TORSO,o.torso||old.torso),wv=pk(PEARL_WAIST,o.waist||old.waist||(acc0.includes('faixa')?'faixa':null),'nenhum',.25),
            shv=pk(PEARL_SHOULDER,o.shoulder||old.shoulder||(acc0.includes('mangas')?'bufantes':null),'nenhum',.35),lgv=pk(PEARL_LEGS,o.legs||(acc0.includes('meias')?'meia_calca':null),'nua',.4),
            sov=pk(PEARL_SHOES,o.shoes,'descalca',.3);
        // franja: sorteio próprio (não muda os outros sorteios de quem já existia); ~30% sem franja
        const fv=(()=>{const f0=o.fringe||{franja:'reta',franja_lateral:'lado_esq'}[o.hair];if(PEARL_FRINGE[f0])return f0;const R2=rng(seedOf(o.seed??0)*13+71);R2();const x=R2(),K=Object.keys(PEARL_FRINGE).filter(k=>k!=='nenhuma');return x<.3?'nenhuma':K[Math.floor(R2()*K.length)%K.length];})();
        // cores: a cor-tema (o.color, ex.: a cor da dona) gera a paleta; cada cor também pode vir sozinha da customização
        const base=o.color?hex(o.color):null,skin=o.skinColor?hex(o.skinColor):base?mix(base,[1,1,1],.62):shade(hex(V.skin),lum),
            hairC=o.hairColor?hex(o.hairColor):base?mix(base,[1,1,1],.3):hex(V.hair),oC=o.outColor?hex(o.outColor):base?shade(base,-.08):hex(V.out),
            oC2=o.outColor2?hex(o.outColor2):base?mix(base,[1,1,1],.82):hex(V.out2),eyeC=o.eyeColor?hex(o.eyeColor):base?shade(base,-.45):hex(V.eye);
        const gp=PEARL_GEMPAL[o.gemPal]?o.gemPal:null,gemC=o.gemColor?hex(o.gemColor):gp?hex(PEARL_GEMPAL[gp].c):mix(base||hex(V.out),[1,1,1],.55);
        // cor de cada peça: o[encaixe+'Color'] / o[encaixe+'Color2'] ou o.colors[encaixe]=[c1,c2]; senão, derivada da paleta
        const DEF={hair:[hairC,oC],fringe:[hairC,oC],torso:[oC,oC2],waist:[oC2,oC],shoulder:[shade(oC,.12),oC2],legs:[shade(oC,-.12),oC2],shoes:[oC,oC2]};
        const col=(k,i)=>{const v=o[k+'Color'+(i?'2':'')]||(o.colors&&o.colors[k]&&o.colors[k][i]);return v?hex(v):DEF[k][i];};
        const C={};Object.keys(DEF).forEach(k=>C[k]=[col(k,0),col(k,1)]);if(o.hairColor&&!o.colors)C.hair[0]=hairC;if(!o.fringeColor&&!(o.colors&&o.colors.fringe))C.fringe=C.hair.slice();
        const sd=o.gemSide===1||o.gemSide===-1?o.gemSide:R()<.5?-1:1,gemAt=o.gemAt&&PEARL_GEMS.includes(o.gemAt)?o.gemAt:o.first&&o.ownerGemPos!=null?pearlGemFromOwner(o.ownerGemPos):PEARL_GEMS[Math.floor(R()*PEARL_GEMS.length)%PEARL_GEMS.length];
        const RB=slimRig(quartzRig({caste:'quartz',seed:o.seed,height:H,weapon:'nenhuma',outfit:'macacao',marks:false}),.52);// ombros mais estreitos: o braço encosta na caixa torácica (sem tronco em T)
        // pernas mais longas: remapeia a altura das juntas (pés no chão, ombros e pescoço sobem um pouco)
        const YM=[[0,0],[.07,.07],[.245,.28],[.46,.515],[.5,.55],[.555,.6],[.71,.745],[.79,.79],[9,9]],ym=y=>{const u=y/H;for(let k=0;k<YM.length-1;k++)if(u<=YM[k+1][0]){const f=(u-YM[k][0])/(YM[k+1][0]-YM[k][0]);return H*(YM[k][1]+(YM[k+1][1]-YM[k][1])*f);}return y;},sy=p=>[p[0],ym(p[1]),p[2]];
        for(const n in RB.parts){const pp=RB.parts[n];if(pp.pivot)pp.pivot=sy(pp.pivot);}
        ['L','R'].forEach(k=>{const A=RB.armRest[k];for(const j in A)A[j]=sy(A[j]);});
        if(RB.fist)RB.fist={L:sy(RB.fist.L),R:sy(RB.fist.R)};if(RB.anch)RB.anch=RB.anch.map(([n,q])=>[n,sy(q)]);if(RB.summon)RB.summon=RB.summon.map(([n,q])=>[n,sy(q)]);if(RB.wG0)RB.wG0=sy(RB.wG0);
        for(const k in RB.pts){const [n,q]=RB.pts[k];RB.pts[k]=[n,sy(q)];}
        RB.LL={Lt:.235,Ls:.21,Fh:.07};RB.legLen=H*.445;
        const s=v=>v*H,pv=n=>RB.parts[n].pivot,hipY=pv('hips')[1],bodyY=pv('body')[1],neckY=pv('head')[1],AR=RB.armRest,SY=AR.L.S[1],sw=AR.L.S[0];
        const P={hips:mesh(),body:mesh(),head:mesh(),legL:mesh(),legR:mesh(),shinL:mesh(),shinR:mesh(),footL:mesh(),footR:mesh(),armL:mesh(),armR:mesh(),foreL:mesh(),foreR:mesh(),skirt:mesh(),top:mesh(),topH:mesh(),waistB:mesh()};
        Object.keys(P).forEach(k=>{P[k].solid=true;});const B=P.body,Hm=P.head,Hp=P.hips,TB=P.top,WB=P.waistB;
        // opacidade das roupas de tronco e de cintura (1 = opaca; abaixo disso a pele aparece por baixo do tecido)
        const opa=v=>v==null||v===''||!isFinite(+v)?1:Math.max(.15,Math.min(1,+v)),tAl=opa(o.torsoAlpha),wAl=opa(o.waistAlpha);
        const face=(mb,Cc,pts,c,e)=>{const m=pts.reduce((a,p)=>V3.add(a,V3.mul(p,1/pts.length)),[0,0,0]),n=V3.cross(V3.sub(pts[1],pts[0]),V3.sub(pts[2],pts[0])),out=V3.sub(m,Cc);
            const q=V3.dot3(n,out)>0?pts.slice().reverse():pts;q.length===3?mb.tri(q[0],q[1],q[2],c,e||0):mb.quad(q[0],q[1],q[2],q[3],c,e||0);};
        const bow=(mb,c,u,r,cl,tails)=>{// laço: duas alças, nó e (opcional) fitas caindo; u = direção "para fora" da superfície (+1 frente, -1 costas)
            [-1,1].forEach(e=>{ell(mb,[c[0]+e*r*1.05,c[1]+r*.15,c[2]+u*r*.15],r,r*.62,r*.45,cl,0,{lat:5,lon:10});
                if(tails)tube(mb,[[c[0]+e*r*.2,c[1]-r*.2,c[2]+u*r*.2,r*.22],[c[0]+e*r*.6,c[1]-r*1.6,c[2]+u*r*.35,r*.2],[c[0]+e*r*.95,c[1]-r*2.6,c[2]+u*r*.25,r*.12]],5,()=>shade(cl,-.06),{flat:.6});});
            ell(mb,[c[0],c[1],c[2]+u*r*.3],r*.38,r*.4,r*.35,shade(cl,-.12),0,{lat:4,lon:8});};
        // ---- ajudantes de roupa: amostra um membro (pontos [x,y,z,r]) e veste trechos dele
        const samp=(Cl,f)=>{let T=0;const d=[];for(let i=1;i<Cl.length;i++){const l=Math.hypot(Cl[i][0]-Cl[i-1][0],Cl[i][1]-Cl[i-1][1],Cl[i][2]-Cl[i-1][2]);d.push(l);T+=l;}
            let x=Math.max(0,Math.min(1,f))*T;for(let i=0;i<d.length;i++){if(x<=d[i]||i===d.length-1){const u=Math.min(1,x/(d[i]||1));return Cl[i].map((v,k)=>v+(Cl[i+1][k]-v)*u);}x-=d[i];}return Cl[Cl.length-1].slice();};
        const dirAt=(Cl,f)=>V3.norm(V3.sub(samp(Cl,Math.min(1,f+.02)),samp(Cl,Math.max(0,f-.02))));
        const wrap=(mb,Cl,f0,f1,add,cf,w)=>{w=w||{};const N=w.n||Math.max(3,Math.ceil(Math.abs(f1-f0)*12)),pts=[];for(let i=0;i<=N;i++){const u=i/N,p=samp(Cl,f0+(f1-f0)*u);pts.push([p[0],p[1],p[2],p[3]+s(add)+(w.fl?s(w.fl(u)):0)]);}
            return tube(mb,pts,w.seg||12,typeof cf==='function'?cf:()=>cf,{round0:!!w.r0,round1:!!w.r1,sub:2});};const wrap0=wrap;
        const ring=(mb,Cl,f,add,th,cl)=>{const p=samp(Cl,f),[u,v]=basis(dirAt(Cl,f)),r=p[3]+s(add),pts=[];for(let k=0;k<=16;k++){const a=k/16*TAU;pts.push([p[0]+(u[0]*Math.cos(a)+v[0]*Math.sin(a))*r,p[1]+(u[1]*Math.cos(a)+v[1]*Math.sin(a))*r,p[2]+(u[2]*Math.cos(a)+v[2]*Math.sin(a))*r,s(th)]);}tube(mb,pts,5,()=>cl,{});};
        const helix=(mb,Cl,f0,f1,turns,add,th,cl,ph)=>{const pts=[];for(let k=0;k<=40;k++){const f=f0+(f1-f0)*k/40,p=samp(Cl,f),[u,v]=basis(dirAt(Cl,f)),a=(ph||0)+k/40*turns*TAU,r=p[3]+s(add);
            pts.push([p[0]+(u[0]*Math.cos(a)+v[0]*Math.sin(a))*r,p[1]+(u[1]*Math.cos(a)+v[1]*Math.sin(a))*r,p[2]+(u[2]*Math.cos(a)+v[2]*Math.sin(a))*r,s(th)]);}tube(mb,pts,5,()=>cl,{});};
        const stripes=(c1,c2,w)=>p=>Math.floor(p[1]/s(w||.022))%2?c1:c2;
        // ---------------- tronco estreito (cintura fina, curva suave do peito) e quadril em gota
        const TR=[[bodyY-s(.04),s(.05),s(.038)],[bodyY,s(.041),s(.032)],[bodyY+s(.05),s(.045),s(.035)],[SY-s(.075),s(.053),s(.041)],[SY-s(.045),s(.06),s(.042)],[SY-s(.028),sw*.84,s(.04)],[SY-s(.016),sw*.9,s(.036)],[SY-s(.002),sw*.82,s(.031)],[SY+s(.01),sw*.66,s(.026)],[SY+s(.02),sw*.46,s(.021)],[SY+s(.029),sw*.27,s(.017)],[SY+s(.037),s(.017),s(.0135)],[SY+s(.046),s(.0128),s(.0118)]];// ombros: o trapézio desce em curva do pescoço até a ponta do ombro (sem prateleira reta)
        const TS=lathe(B,TR,24,()=>skin);
        const trAt=y=>{if(y<=TR[0][0])return [TR[0][1],TR[0][2]];for(let k=0;k<TR.length-1;k++)if(y<=TR[k+1][0]){const f=(y-TR[k][0])/(TR[k+1][0]-TR[k][0]);return [TR[k][1]+(TR[k+1][1]-TR[k][1])*f,TR[k][2]+(TR[k+1][2]-TR[k][2])*f];}const L=TR[TR.length-1];return [L[1],L[2]];};
        const HR=[[hipY-s(.065),s(.026),s(.024)],[hipY-s(.045),s(.047),s(.038)],[hipY-s(.012),s(.058),s(.043)],[hipY+s(.022),s(.054),s(.04)],[bodyY-s(.03),s(.05),s(.038)]];
        const hrAt=y=>{if(y>=bodyY-s(.03))return trAt(y);for(let k=HR.length-2;k>=0;k--)if(y>=HR[k][0]){const f=(y-HR[k][0])/(HR[k+1][0]-HR[k][0]);return [HR[k][1]+(HR[k+1][1]-HR[k][1])*f,HR[k][2]+(HR[k+1][2]-HR[k][2])*f];}return [HR[0][1],HR[0][2]];};
        // ---------------- TRONCO (peça): decote, comprimento e detalhe
        const TV={collant:{top:'canoa',bot:'body'},collant_v:{top:'v',bot:'body'},collant_estrela:{top:'canoa',bot:'body',det:'estrela'},collant_losango:{top:'canoa',bot:'body',det:'losango'},
            tomara:{top:'tomara',bot:'body'},frente_unica:{top:'frente',bot:'body'},alcinhas:{top:'alcas',bot:'body'},gola_alta:{top:'alta',bot:'body'},um_ombro:{top:'ombro',bot:'body'},
            coracao:{top:'coracao',bot:'body'},listrado:{top:'redondo',bot:'body',det:'listras'},corpete:{top:'coracao',bot:'cintura',det:'corpete'},blusa_botoes:{top:'redondo',bot:'cintura',det:'botoes'},
            cropped:{top:'canoa',bot:'crop'},cropped_frente:{top:'frente',bot:'crop'},colete:{top:'v',bot:'body',det:'colete'},faixa_diagonal:{top:'canoa',bot:'body',det:'faixa'},
            babados:{top:'canoa',bot:'body',det:'babado'},laco_peito:{top:'v',bot:'body',det:'laco'},tunica_cinto:{top:'redondo',bot:'cintura',det:'cinto'},marinheira:{top:'v',bot:'body',det:'marinheira'}}[tv];
        const [t1,t2]=C.torso,yTop=TV.top==='tomara'?SY-s(.032):TV.top==='redondo'||TV.top==='alta'?SY+s(.017):SY-s(.012),yBot=TV.bot==='crop'?SY-s(.085):bodyY-s(.04);
        const TY=[];for(let y=yBot;y<yTop-1e-6;y+=s(.012))TY.push(y);TY.push(yTop);
        const tcol=TV.det==='listras'?(k=>k%2?t1:t2):()=>t1,TOP=lathe(TB,TY.map((y,i)=>{const [a,b]=trAt(y),k=i===TY.length-1&&TV.top!=='redondo'&&TV.top!=='alta'?1.02:1.06;return [y,a*k+s(.0015),b*k+s(.0015)];}),24,tcol,{bottom:TV.bot!=='body'});
        const zT=(x,y,bk)=>y>=yBot&&y<=yTop?TOP.z(x,y,bk):TS.z(x,y,bk);
        if(TV.top==='v')decal(TB,TOP,[[-s(.03),yTop],[s(.03),yTop],[s(.003),yTop-s(.05)],[-s(.003),yTop-s(.05)]],skin,s(.002));
        if(TV.top==='canoa'&&!TV.det)decal(TB,TOP,[[-s(.03),yTop],[s(.03),yTop],[s(.012),yTop-s(.028)],[-s(.012),yTop-s(.028)]],skin,s(.002));
        if(TV.top==='coracao')[-1,1].forEach(e=>decal(TB,TOP,[[e*s(.002),yTop-s(.024)],[e*s(.002),yTop],[e*s(.034),yTop],[e*s(.03),yTop-s(.01)]],skin,s(.002)));
        if(TV.top==='alta'){tube(TB,[[0,SY+s(.008),-s(.002),s(.0175)],[0,SY+s(.03),-s(.003),s(.0145)],[0,SY+s(.042),-s(.003),s(.014)]],12,()=>t1,{});ring(TB,[[0,SY+s(.03),-s(.003),s(.0145)],[0,SY+s(.045),-s(.003),s(.014)]],.9,.001,.0035,t2);}
        if(TV.top==='alcas')[-1,1].forEach(e=>tube(TB,[[e*s(.032),yTop,zT(e*s(.032),yTop)-s(.002),s(.0035)],[e*s(.034),SY+s(.016),0,s(.0035)],[e*s(.032),yTop,zT(e*s(.032),yTop,true)+s(.002),s(.0035)]],5,()=>t2,{}));
        if(TV.top==='frente')[-1,1].forEach(e=>tube(TB,[[e*s(.03),yTop,zT(e*s(.03),yTop)-s(.002),s(.006)],[e*s(.018),SY+s(.018),s(.012),s(.0055)],[e*s(.008),SY+s(.03),-s(.012),s(.005)]],6,()=>t1,{}));
        if(TV.top==='ombro'){const e=-sd;tube(TB,[[-e*s(.035),yTop,zT(-e*s(.035),yTop)],[0,SY-s(.004),s(.034)],[e*s(.045),SY+s(.012),0],[0,SY-s(.004),-s(.034)],[-e*s(.035),yTop,zT(-e*s(.035),yTop,true)]].map(p=>[p[0],p[1],p[2],s(.008)]),8,()=>t1,{flat:.6});}
        if(TV.det==='estrela'&&gemAt!=='chest'){const cyS=SY-s(.045),r1=s(.017),r2=s(.007),zf=(x,y)=>TOP.z(x,y)+s(.0025),pt=k=>{const a=Math.PI/2+k*Math.PI/5,r=k%2?r2:r1;return [Math.cos(a)*r,cyS+Math.sin(a)*r];};
            const C0=[0,cyS,zf(0,cyS)];for(let k=0;k<10;k++){const a=pt(k),b=pt(k+1);face(TB,[0,cyS,0],[C0,[a[0],a[1],zf(a[0],a[1])],[b[0],b[1],zf(b[0],b[1])]],t2,.05);}}
        if(TV.det==='losango'){const y0=SY-s(.02),dy=s(.04);decal(TB,TOP,[[0,y0],[s(.028),y0-dy*.8],[0,y0-dy*1.7],[-s(.028),y0-dy*.8]],t2,s(.003));}
        if(TV.det==='corpete'){decal(TB,TOP,[[-s(.006),yTop-s(.02)],[s(.006),yTop-s(.02)],[s(.006),yBot+s(.01)],[-s(.006),yBot+s(.01)]],skin,s(.0025));
            for(let y=yBot+s(.016);y<yTop-s(.025);y+=s(.016))[-1,1].forEach(e=>tube(TB,[[-e*s(.008),y,TOP.z(-e*s(.008),y)+s(.003),s(.0018)],[e*s(.008),y+s(.012),TOP.z(e*s(.008),y+s(.012))+s(.003),s(.0018)]],4,()=>t2,{}));}
        if(TV.det==='botoes')for(let y=bodyY;y<yTop-s(.01);y+=s(.022))ell(TB,[0,y,TOP.z(0,y)+s(.003)],s(.0045),s(.0045),s(.002),t2,.1,{lat:3,lon:8});
        if(TV.det==='botoes'||TV.det==='marinheira'){const big=TV.det==='marinheira';// gola
            const gp=(a,r)=>[Math.cos(a)*r*1.15,SY+s(.014)-s(big?.012:.004)*Math.abs(Math.sin(a)),Math.sin(a)*r];for(let i=0;i<24;i++){const a0=i/24*TAU,a1=(i+1)/24*TAU,ri=s(.017),ro=s(big?.05:.03),dn=big&&Math.sin(a0)<0?s(.03):0;
                face(TB,[0,SY-s(.1),0],[gp(a0,ri),gp(a1,ri),[...gp(a1,ro)].map((v,k)=>k===1?v-s(.012)-(big&&Math.sin(a1)<0?s(.03):0):v),[...gp(a0,ro)].map((v,k)=>k===1?v-s(.012)-dn:v)],t2);}
            if(big)bow(TB,[0,SY-s(.03),TOP.z(0,SY-s(.03))+s(.006)],1,s(.011),shade(t1,-.2),true);}
        if(TV.det==='colete')[-1,1].forEach(e=>decal(TB,TOP,[[e*s(.006),yTop-s(.01)],[e*s(.05),yTop-s(.004)],[e*s(.046),yBot+s(.004)],[e*s(.01),yBot+s(.004)]],t2,s(.0035)));
        if(TV.det==='faixa'){const pts=[];for(let k=0;k<=10;k++){const u=k/10,x=(-sd*.05+sd*.1*u)*H,y=yTop-s(.01)-(yTop-yBot-s(.02))*u;pts.push([x,y,TOP.z(x,y)+s(.003),s(.006)]);}tube(TB,pts,6,()=>t2,{flat:.4});}
        if(TV.det==='babado'){const pts=[];for(let k=0;k<=40;k++){const a=k/40*TAU,[rx,rz]=trAt(yTop);pts.push([Math.cos(a)*rx*1.08,yTop-s(.004)+s(.004)*Math.sin(a*12),Math.sin(a)*rz*1.1,s(.006)]);}tube(TB,pts,6,()=>t2,{flat:.5});}
        if(TV.det==='laco')bow(TB,[0,yTop-s(.012),TOP.z(0,yTop-s(.012))+s(.006)],1,s(.013),t2,true);
        if(TV.det==='cinto'){lathe(TB,[[bodyY-s(.012),0,0],[bodyY+s(.012),0,0]].map(([y])=>[y,trAt(y)[0]*1.12,trAt(y)[1]*1.12]),24,()=>t2);ell(TB,[0,bodyY,trAt(bodyY)[1]*1.12+s(.002)],s(.009),s(.009),s(.003),shade(t2,.3),.15,{lat:3,lon:8});}
        // quadril: coberto pela calça/meia-calça, pelo collant ou (sem nenhum dos dois) por uma malha da cor do tronco
        const LG=lgv,hipLeg=['meia_calca','listradas','legging','legging_faixa','shorts','bermuda','calca_justa','calca_larga','calca_bufante','arlequim','capri','bloomers','bicolor'].includes(LG);
        const hipCol=hipLeg?C.legs[0]:t1;if(!hipLeg&&tAl<1){lathe(Hp,HR,24,()=>skin);lathe(P.topH,HR.map(([y,a,b])=>[y,a*1.04+s(.001),b*1.04+s(.001)]),24,()=>t1);}else lathe(Hp,HR,24,()=>hipCol);
        // ponta do ombro arredondada no tronco: cobre a junta e desce em curva suave até o braço
        const shSkin=TV.top==='redondo'||TV.top==='alta'?t1:skin;
        [-1,1].forEach(e=>{const S=AR[e>0?'L':'R'].S,oc2=TV.top==='ombro'&&e===-sd?t1:shSkin,sh2=(mb,c,k)=>{ell(mb,[S[0]-e*s(.009),S[1]-s(.009),S[2]],s(.021)*k,s(.017)*k,s(.02)*k,c,0,{lat:8,lon:12});
            tube(mb,[[e*s(.012),SY+s(.02),-s(.002),s(.01)*k],[e*s(.032),SY+s(.01),0,s(.014)*k],[S[0]-e*s(.012),S[1]-s(.004),S[2],s(.016)*k]],10,()=>c,{});};
            if(oc2!==skin&&tAl<1){sh2(B,skin,1);sh2(TB,oc2,1.08);}else sh2(B,oc2,1);});
        // pescoço longo e fino
        tube(B,[[0,SY+s(.0),-s(.002),s(.0125)],[0,neckY+s(.01),-s(.003),s(.011)]],10,()=>skin,{});
        // ---------------- CINTURA (peça): saias na peça "skirt" (pendurada no quadril); faixas e cintos no tronco
        const [w1,w2]=C.waist,y0=bodyY-s(.012),skirt=(q)=>{const NU=q.NU||44,NV=q.NV||10,yt=q.y0||y0,r0=hrAt(yt),r0x=r0[0]*1.1+s(.004),r0z=r0[1]*1.12+s(.004);
            const sp=(u,v,ins)=>{const a=u*TAU,yh=q.hem(a),y=yt+(yh-yt)*v,w=Math.pow(v,q.pw||.7),R1=q.R(a),tri=Math.abs(((u*q.nf*2)%2)-1)*2-1,fold=1+(q.fa??.05)*(q.sharp?tri:Math.cos(q.nf*a))*w,bul=q.bul?q.bul(v):0,k=ins?.965:1;
                return [Math.cos(a)*(r0x*(1-w)+R1*w)*(1+bul)*fold*k,y,Math.sin(a)*(r0z*(1-w)+R1*.86*w)*(1+bul)*fold*k];};
            const c1=q.c||w1,ci=shade(c1,-.22),ch=q.hc||shade(c1,.08);
            for(let i=0;i<NU;i++){if(q.skip&&q.skip((i+.5)/NU*TAU))continue;for(let j=0;j<NV;j++){const qd=[sp(i/NU,j/NV),sp((i+1)/NU,j/NV),sp((i+1)/NU,(j+1)/NV),sp(i/NU,(j+1)/NV)],cc=qd.reduce((a,p)=>V3.add(a,V3.mul(p,.25)),[0,0,0]),cl=q.band&&j>=NV-q.band?w2:c1;
                face(P.skirt,[0,cc[1],0],qd,cl);face(P.skirt,[cc[0]*3,cc[1],cc[2]*3],qd.map((p,k)=>sp([i,i+1,i+1,i][k]/NU,[j,j,j+1,j+1][k]/NV,1)),q.band&&j>=NV-q.band?shade(w2,-.2):ci);}
                face(P.skirt,[0,s(5),0],[sp(i/NU,1),sp((i+1)/NU,1),sp((i+1)/NU,1,1),sp(i/NU,1,1)],q.band?w2:ch);}};
        const tutu=(yt,Rout,layers)=>layers.forEach(([dy,cl,kr])=>{const NU=40,Rin=hrAt(yt)[0]*1.05;
            const tp=(i,f,up)=>{const a=i/NU*TAU,r=Rin+(Rout*kr-Rin)*f,w=1+.07*Math.sin(a*9)*f;return [Math.cos(a)*r*w,yt+dy-s(.03)*f*f+(up?s(.004):-s(.004))*(1-f*.5),Math.sin(a)*r*w*.9];};
            for(let i=0;i<NU;i++)for(let j=0;j<4;j++){const f0=j/4,f1=(j+1)/4;face(P.skirt,[0,yt+s(1),0],[tp(i,f0,1),tp(i+1,f0,1),tp(i+1,f1,1),tp(i,f1,1)],shade(cl,.02*Math.sin(i)),.05);
                face(P.skirt,[0,yt-s(1),0],[tp(i,f0,0),tp(i+1,f0,0),tp(i+1,f1,0),tp(i,f1,0)],shade(cl,-.12),0);}});
        const band=(yc,hh,cl,k)=>lathe(WB,[[yc-s(hh),0,0],[yc+s(hh),0,0]].map(([y])=>{const r=hrAt(y);return [y,r[0]*(k||1.13)+s(.002),r[1]*(k||1.13)+s(.002)];}),24,()=>cl);
        const yKnee=pv('shinL')[1],hipS=hipY+s(.02),cst=a=>a;
        switch(wv){
            case 'tutu':tutu(hipY+s(.005),s(.15),[[0,w1,1],[s(.012),w2,.86]]);break;
            case 'tutu_duplo':tutu(hipY+s(.005),s(.18),[[-s(.01),w2,1],[0,w1,.88],[s(.012),w2,.74]]);break;
            case 'saia_curta':skirt({y0:hipS,hem:()=>hipY-s(.1),R:()=>s(.085),nf:7});break;
            case 'saia_media':skirt({hem:()=>yKnee-s(.01),R:()=>s(.11),nf:8,pw:.65});break;
            case 'saia_longa':skirt({hem:()=>s(.13),R:()=>s(.17),nf:8,pw:.62,NV:14});break;
            case 'saia_rodada':skirt({hem:()=>yKnee+s(.02),R:()=>s(.16),nf:11,fa:.09,pw:.55});break;
            case 'plissada':skirt({y0:hipS,hem:()=>yKnee+s(.04),R:()=>s(.1),nf:16,fa:.07,sharp:1,NU:64,band:1});break;
            case 'assimetrica':skirt({hem:a=>yKnee-s(.1)+s(.16)*Math.max(0,Math.sin(a)),R:()=>s(.13),nf:8,pw:.62,NV:12});break;
            case 'fenda':skirt({hem:()=>s(.13),R:()=>s(.15),nf:8,pw:.62,NV:14,skip:a=>{const d=Math.atan2(Math.sin(a-Math.PI/2-sd*.35),Math.cos(a-Math.PI/2-sd*.35));return Math.abs(d)<.18;}});break;
            case 'sino':skirt({hem:()=>yKnee-s(.04),R:()=>s(.15),nf:6,fa:.03,pw:1.6});break;
            case 'babados':[0,1,2].forEach(k=>skirt({y0:y0-s(.06)*k,hem:()=>y0-s(.08)-s(.075)*k,R:()=>s(.085+.025*k),nf:10,fa:.08,c:k%2?w2:w1}));break;
            case 'envelope':skirt({hem:a=>yKnee+s(.02)+s(.05)*Math.max(0,Math.cos(a)*sd*Math.sin(a)+.2),R:()=>s(.1),nf:5,pw:.7});tube(WB,[[sd*s(.04),bodyY-s(.03),s(.04),s(.005)],[-sd*s(.02),hipY-s(.08),s(.075),s(.005)]],5,()=>w2,{});bow(WB,[sd*s(.045),bodyY-s(.02),trAt(bodyY-s(.02))[1]*1.13+s(.006)],1,s(.011),w2,true);break;
            case 'peplum':skirt({y0:bodyY+s(.01),hem:()=>hipY+s(.02),R:()=>s(.085),nf:9,fa:.12,pw:.6,NV:5});break;
            case 'faixa':band(bodyY,.012,w1);bow(WB,[0,bodyY+s(.002),-trAt(bodyY)[1]*1.13-s(.008)],-1,s(.016),w2,true);break;
            case 'cinto':band(bodyY-s(.01),.011,w1);ell(WB,[0,bodyY-s(.01),trAt(bodyY-s(.01))[1]*1.13+s(.004)],s(.012),s(.01),s(.004),w2,.2,{lat:3,lon:8});break;
            case 'fita':band(bodyY,.005,w1);bow(WB,[0,bodyY,trAt(bodyY)[1]*1.13+s(.006)],1,s(.012),w2,true);break;
            case 'cauda':band(bodyY-s(.008),.008,w2);skirt({hem:a=>s(.02)-s(.0)*Math.sin(a),R:a=>s(.12+.08*Math.max(0,-Math.sin(a))),nf:9,fa:.07,pw:.6,NV:14,skip:a=>Math.sin(a)>.15});break;
            case 'pareo':skirt({y0:hipS,hem:a=>hipY-s(.07)-s(.12)*Math.max(0,Math.cos(a)*-sd),R:()=>s(.085),nf:6,pw:.75});bow(WB,[sd*s(.058),hipY+s(.015),s(.01)],1,s(.012),w2,true);break;
            case 'balone':skirt({hem:()=>yKnee+s(.06),R:()=>s(.07),nf:9,fa:.06,pw:.5,bul:v=>.6*Math.sin(Math.min(1,v*1.1)*Math.PI)*(1-v*.3)});break;
            case 'tule_longo':skirt({hem:()=>s(.1),R:()=>s(.2),nf:14,fa:.1,pw:.55,NV:14});tutu(hipY+s(.01),s(.12),[[0,w2,1]]);break;}
        // ---------------- membros: controles (pontos [x,y,z,raio]) de cada lado
        const LIMB={};[-1,1].forEach(e=>{const L=e>0?'L':'R',A=pv('leg'+L),K=pv('shin'+L),F=pv('foot'+L),M1=V3.add(A,V3.mul(V3.sub(K,A),.45));
            LIMB[L]={TH:[[A[0],A[1]+s(.025),A[2],s(.034)],[M1[0],M1[1],M1[2]+s(.003),s(.027)],[K[0],K[1],K[2],s(.0185)]],
                SH:[[K[0],K[1]+s(.008),K[2],s(.0185)],[K[0],K[1]-s(.06),K[2]-s(.005),s(.0195)],[F[0],F[1]+s(.035),F[2],s(.01)],[F[0],F[1],F[2],s(.0092)]],
                FT:[[F[0],F[1]+s(.004),F[2],s(.0092)],[F[0],s(.026),F[2]+s(.016),s(.0125)],[F[0]+e*s(.002),s(.014),F[2]+s(.055),s(.0095)],[F[0]+e*s(.003),s(.0075),F[2]+s(.095),s(.0012)]],K,F};});
        // ---------------- PERNAS (peça) e SAPATOS (peça)
        const [l1,l2]=C.legs,[f1,f2]=C.shoes;
        [-1,1].forEach(e=>{const L=e>0?'L':'R',Lm=LIMB[L],th=P['leg'+L],sh=P['shin'+L],ft=P['foot'+L],lc=LG==='bicolor'?(e>0?l1:l2):l1,arl=e>0?[l1,l2]:[l2,l1];
            const bare=SO=>!['sapatilha','sapatilha_fitas','ponta','sapatilha_laco','botinha','bota','bota_alta','salto','salto_tira','boneca','bota_dobrada','bico_curvo','plataforma','pantufa','bota_cadarco','estrela','bota_salto'].includes(SO);
            // pele por baixo de tudo: onde uma peça cobre o membro, a pele assume a cor da peça (nada de pele "vazando" pela calça ao andar)
            const cov=[],wrap=(mb,Cl,f0,f1,add,cf,w)=>{cov.push([Cl,Math.min(f0,f1),Math.max(f0,f1),cf]);if(Cl===Lm.TH&&f0===0)w={...(w||{}),r0:1};return wrap0(mb,Cl,f0,f1,add,cf,w);};
            const under=Cl=>{const sm=[];for(let k=0;k<=40;k++)sm.push(samp(Cl,k/40));return p=>{let bi=0,bd=1e9;sm.forEach((q,k)=>{const d=(q[0]-p[0])**2+(q[1]-p[1])**2+(q[2]-p[2])**2;if(d<bd){bd=d;bi=k;}});const f=bi/40;
                for(let k=cov.length-1;k>=0;k--){const [C2,a,b,cf]=cov[k];if(C2===Cl&&f>=a-.01&&f<=b)return typeof cf==='function'?cf(p):cf;}return skin;};};
            const skinLimbs=()=>{const kc=under(Lm.TH)(samp(Lm.TH,1)),kc2=under(Lm.SH)(samp(Lm.SH,0));
                tube(th,Lm.TH,12,under(Lm.TH),{});ell(sh,Lm.K,s(.0185),s(.0185),s(.0185),kc!==skin?kc:kc2,0,{lat:6,lon:10});tube(sh,Lm.SH,12,under(Lm.SH),{});tube(ft,Lm.FT,10,under(Lm.FT),{});};
            const full=(cf,add,thF0,shF1,footToo)=>{wrap(th,Lm.TH,thF0??0,1,add,cf,{});ell(sh,Lm.K,s(.0185+add),s(.0185+add),s(.0185+add),typeof cf==='function'?cf(Lm.K):cf,0,{lat:6,lon:10});wrap(sh,Lm.SH,0,shF1??1,add,cf,{});if(footToo&&bare(sov))wrap(ft,Lm.FT,0,.97,add*.6,cf,{r1:1});};
            switch(LG){
                case 'meia_calca':full(lc,.0018,0,1,1);break;
                case 'meias_3_4':full(lc,.0018,.35,1,1);ring(th,Lm.TH,.36,.002,.0035,l2);break;
                case 'meias_joelho':wrap(sh,Lm.SH,0,1,.0018,lc,{});if(bare(sov))wrap(ft,Lm.FT,0,.97,.001,lc,{r1:1});ring(sh,Lm.SH,.03,.0022,.0035,l2);break;
                case 'soquete':wrap(sh,Lm.SH,.78,1,.0018,lc,{});if(bare(sov))wrap(ft,Lm.FT,0,.97,.001,lc,{r1:1});ring(sh,Lm.SH,.79,.0022,.003,l2);break;
                case 'listradas':full(stripes(l1,l2),.0018,0,1,1);break;
                case 'listradas_joelho':wrap(sh,Lm.SH,0,1,.0018,stripes(l1,l2),{});if(bare(sov))wrap(ft,Lm.FT,0,.97,.001,l1,{r1:1});break;
                case 'legging':full(lc,.0022,0,.92,0);break;
                case 'legging_faixa':full(lc,.0022,0,.92,0);[Lm.TH,Lm.SH].forEach((Cl,j)=>{const pts=[];for(let k=0;k<=8;k++){const p=samp(Cl,j?k/8*.9:k/8);pts.push([p[0]+e*(p[3]+s(.0025)),p[1],p[2],s(.0035)]);}tube(j?sh:th,pts,5,()=>l2,{});});break;
                case 'shorts':wrap(th,Lm.TH,0,.3,.007,lc,{fl:u=>.006*Math.sin(u*Math.PI)});ring(th,Lm.TH,.3,.004,.003,l2);break;
                case 'bermuda':wrap(th,Lm.TH,0,.98,.005,lc,{fl:u=>.004*u});ring(th,Lm.TH,.98,.009,.003,l2);break;
                case 'calca_justa':full(lc,.003,0,1,0);ring(sh,Lm.SH,.98,.004,.003,l2);break;
                case 'calca_larga':wrap(th,Lm.TH,0,1,.006,lc,{fl:u=>.004*u});ell(sh,Lm.K,s(.029),s(.026),s(.029),lc,0,{lat:6,lon:10});wrap(sh,Lm.SH,0,1,.011,lc,{fl:u=>.022*u*u});break;
                case 'calca_bufante':wrap(th,Lm.TH,0,1,.008,lc,{fl:u=>.004*Math.sin(u*Math.PI)});ell(sh,Lm.K,s(.028),s(.026),s(.028),lc,0,{lat:6,lon:10});wrap(sh,Lm.SH,0,.88,.008,lc,{fl:u=>.014*Math.sin(u*Math.PI*.95)});ring(sh,Lm.SH,.88,.002,.004,l2);break;
                case 'polainas':wrap(sh,Lm.SH,.3,.97,.006,lc,{fl:u=>.002*Math.sin(u*25)});ring(sh,Lm.SH,.31,.007,.004,l2);break;
                case 'cinta_liga':wrap(th,Lm.TH,.45,1,.0018,l1,{});ell(sh,Lm.K,s(.0203),s(.0203),s(.0203),l1,0,{lat:6,lon:10});wrap(sh,Lm.SH,0,1,.0018,l1,{});if(bare(sov))wrap(ft,Lm.FT,0,.97,.001,l1,{r1:1});ring(th,Lm.TH,.46,.003,.004,l2);
                    [-1,1].forEach(k=>{const p=samp(Lm.TH,.46),q=samp(Lm.TH,0);tube(th,[[p[0]+k*s(.012),p[1],p[2]+s(.02),s(.002)],[q[0]+k*s(.014),q[1]-s(.01),q[2]+s(.03),s(.002)]],4,()=>l2,{});});break;
                case 'arlequim':full(p=>Math.floor(p[1]/s(.045))%2?arl[0]:arl[1],.0018,0,1,1);break;
                case 'bicolor':full(lc,.0018,0,1,1);break;
                case 'capri':wrap(th,Lm.TH,0,1,.004,lc,{});ell(sh,Lm.K,s(.0225),s(.0225),s(.0225),lc,0,{lat:6,lon:10});wrap(sh,Lm.SH,0,.45,.004,lc,{});ring(sh,Lm.SH,.45,.005,.003,l2);break;
                case 'bloomers':wrap(th,Lm.TH,0,.42,.009,lc,{fl:u=>.008*Math.sin(u*Math.PI*.9)});{const p=samp(Lm.TH,.42),pts=[];for(let k=0;k<=30;k++){const a=k/30*TAU,r=p[3]+s(.013);pts.push([p[0]+Math.cos(a)*r,p[1]-s(.003)*Math.sin(a*8),p[2]+Math.sin(a)*r,s(.004)]);}tube(th,pts,5,()=>l2,{flat:.5});}break;
                case 'tornozeleiras':helix(sh,Lm.SH,.72,.97,2.2,.0015,.0018,l1);ring(sh,Lm.SH,.96,.0015,.002,l2);break;}
            // sapatos
            const shoe=(add,cl)=>wrap(ft,Lm.FT,0,1,add,cl,{r1:1,r0:1,n:12});
            switch(sov){
                case 'sapatilha':shoe(.0022,f1);break;
                case 'sapatilha_fitas':shoe(.0022,f1);helix(sh,Lm.SH,.55,.97,2.5,.0012,.0016,f2,0);helix(sh,Lm.SH,.55,.97,2.5,.0012,.0016,f2,Math.PI);break;
                case 'ponta':shoe(.0028,f1);{const p=samp(Lm.FT,.93);ell(ft,[p[0],p[1],p[2]],s(.006),s(.005),s(.005),shade(f1,-.1),0,{lat:4,lon:8});}helix(sh,Lm.SH,.75,.97,1.3,.0012,.0016,f2,.5);break;
                case 'sapatilha_laco':shoe(.0022,f1);{const p=samp(Lm.FT,.4);bow(ft,[p[0],p[1]+p[3]+s(.006),p[2]+s(.004)],1,s(.0095),f2,false);}break;
                case 'botinha':shoe(.0035,f1);wrap(sh,Lm.SH,.68,1,.0035,f1,{});ring(sh,Lm.SH,.69,.004,.003,f2);break;
                case 'bota':shoe(.0035,f1);wrap(sh,Lm.SH,.04,1,.0035,f1,{fl:u=>.001*(1-u)});ring(sh,Lm.SH,.05,.0045,.003,f2);break;
                case 'bota_alta':shoe(.0035,f1);wrap(sh,Lm.SH,0,1,.0035,f1,{});ell(sh,Lm.K,s(.022),s(.022),s(.022),f1,0,{lat:6,lon:10});wrap(th,Lm.TH,.55,1,.0035,f1,{});ring(th,Lm.TH,.56,.0045,.0035,f2);break;
                case 'salto':shoe(.0022,f1);tube(ft,[[Lm.F[0],s(.032),Lm.F[2]+s(.004),s(.0065)],[Lm.F[0],s(.0),Lm.F[2]+s(.001),s(.0045)]],8,()=>f2,{});break;
                case 'salto_tira':shoe(.0022,f1);ring(ft,Lm.FT,.06,.0015,.002,f2);tube(ft,[[Lm.F[0],s(.032),Lm.F[2]+s(.004),s(.0065)],[Lm.F[0],s(.0),Lm.F[2]+s(.001),s(.0045)]],8,()=>f2,{});break;
                case 'sandalia':[.35,.7].forEach(f=>ring(ft,Lm.FT,f,.001,.0017,f1));ring(ft,Lm.FT,.04,.001,.0017,f1);break;
                case 'gladiadora':[.35,.7].forEach(f=>ring(ft,Lm.FT,f,.001,.0018,f1));[.5,.6,.7,.8,.9].forEach(f=>ring(sh,Lm.SH,f,.0012,.0018,f1));{const pts=[];for(let k=0;k<=6;k++){const p=samp(Lm.SH,.5+k/6*.5);pts.push([p[0],p[1],p[2]+p[3]+s(.0015),s(.0018)]);}tube(sh,pts,4,()=>f2,{});}break;
                case 'boneca':shoe(.0024,f1);ring(ft,Lm.FT,.32,.0024,.0022,f2);{const p=samp(Lm.FT,.32);ell(ft,[p[0]+e*(p[3]+s(.003)),p[1],p[2]],s(.0028),s(.0028),s(.0015),f2,.2,{lat:3,lon:6});}break;
                case 'bota_dobrada':shoe(.0035,f1);wrap(sh,Lm.SH,.25,1,.0035,f1,{});wrap(sh,Lm.SH,.23,.36,.0075,f2,{fl:u=>.002*u});break;
                case 'bico_curvo':shoe(.0022,f1);{const p=samp(Lm.FT,1);tube(ft,[[p[0],p[1]+s(.002),p[2]-s(.008),s(.004)],[p[0],p[1]+s(.008),p[2]+s(.012),s(.0025)],[p[0],p[1]+s(.022),p[2]+s(.012),s(.0012)]],6,()=>f1,{});ell(ft,[p[0],p[1]+s(.024),p[2]+s(.01)],s(.0035),s(.0035),s(.0035),f2,.2,{lat:3,lon:6});}break;
                case 'plataforma':shoe(.0024,f1);tube(ft,[[Lm.F[0],s(.012),Lm.F[2]+s(.002),s(.011)],[Lm.F[0],s(.006),Lm.F[2]+s(.05),s(.011)],[Lm.F[0],s(.006),Lm.F[2]+s(.085),s(.007)]],10,()=>f2,{flat:.5});break;
                case 'pantufa':wrap(ft,Lm.FT,0,1,.009,f1,{r1:1,r0:1,fl:u=>.005*Math.sin(u*Math.PI)});{const p=samp(Lm.FT,.75);[-1,1].forEach(k=>ell(ft,[p[0]+k*s(.006),p[1]+s(.014),p[2]],s(.004),s(.009),s(.003),f2,0,{lat:3,lon:6}));}break;
                case 'bota_cadarco':shoe(.0035,f1);wrap(sh,Lm.SH,.4,1,.0035,f1,{});for(let k=0;k<6;k++){const p=samp(Lm.SH,.45+k*.09);tube(sh,[[p[0]-s(.006),p[1],p[2]+p[3]+s(.004),s(.0014)],[p[0]+s(.006),p[1]-s(.006),p[2]+p[3]+s(.004),s(.0014)]],4,()=>f2,{});}break;
                case 'estrela':shoe(.0022,f1);{const p=samp(Lm.FT,.42),cx=p[0],cy=p[1]+p[3]+s(.004),cz=p[2],pts=[];for(let k=0;k<10;k++){const a=k/10*TAU,r=k%2?s(.0065):s(.0155);pts.push([cx+Math.cos(a)*r,cy,cz+Math.sin(a)*r]);}for(let k=0;k<10;k++){face(ft,[cx,cy-s(1),cz],[[cx,cy+s(.003),cz],pts[k],pts[(k+1)%10]],f2,.15);face(ft,[cx,cy+s(1),cz],[[cx,cy-s(.001),cz],pts[k],pts[(k+1)%10]],shade(f2,-.2));}}break;
                case 'perolas':for(let k=0;k<12;k++){const p=samp(Lm.SH,.95),a=k/12*TAU,[u,v]=basis(dirAt(Lm.SH,.95)),r=p[3]+s(.003);ell(sh,[p[0]+(u[0]*Math.cos(a)+v[0]*Math.sin(a))*r,p[1]+(u[1]*Math.cos(a)+v[1]*Math.sin(a))*r,p[2]+(u[2]*Math.cos(a)+v[2]*Math.sin(a))*r],s(.0032),s(.0032),s(.0032),f1,.3,{lat:3,lon:6});}break;
                case 'bota_salto':shoe(.0035,f1);wrap(sh,Lm.SH,.3,1,.0035,f1,{});ring(sh,Lm.SH,.31,.0045,.003,f2);tube(ft,[[Lm.F[0],s(.032),Lm.F[2]+s(.002),s(.008)],[Lm.F[0],s(.0),Lm.F[2],s(.0055)]],8,()=>f2,{});break;}
            skinLimbs();});
        // ---------------- braços finos e longos; mãos de dedos compridos; OMBROS (peça)
        const [s1,s2]=C.shoulder,glv=shv==='luvas'||shv==='luvas_longas',handC=glv?s1:skin;
        [-1,1].forEach(e=>{const L=e>0?'L':'R',S=AR[L].S,E=AR[L].E,F=AR[L].F,d=V3.norm(V3.sub(F,E)),am=P['arm'+L],fm=P['fore'+L];
            // ombro: o deltoide sai da curva do tronco e afina para dentro do braço (sem bola solta)
            const da=V3.norm(V3.sub(E,S)),dS=(k)=>V3.add(S,V3.mul(da,s(k))),M1=V3.add(S,V3.mul(V3.sub(E,S),.45)),c0=[S[0]-e*s(.007),S[1]-s(.012),S[2]],
                UA=[[S[0]-e*s(.001),S[1]-s(.014),S[2],s(.0195)],[...dS(.03),s(.0205)],[...dS(.075),s(.0175)],[M1[0],M1[1],M1[2],s(.0155)],[E[0],E[1],E[2],s(.0128)]],
                M2=V3.add(E,V3.mul(V3.sub(F,E),.35)),FA=[[E[0],E[1],E[2],s(.0125)],[M2[0],M2[1],M2[2],s(.012)],[F[0],F[1],F[2],s(.0085)]];
            ell(am,[S[0]-e*s(.002),S[1]-s(.012),S[2]],s(.019),s(.018),s(.019),skin,0,{lat:7,lon:12});tube(am,[[c0[0],c0[1],c0[2],s(.014)]].concat(UA),14,()=>skin,{});
            ell(fm,E,s(.0125),s(.0125),s(.0125),skin,0,{lat:6,lon:10});tube(fm,FA,12,()=>skin,{});
            const hc=V3.add(F,V3.mul(d,s(.026)));tube(fm,[[F[0],F[1],F[2],s(.0085)],[hc[0],hc[1]+s(.008),hc[2],s(.0085)]],8,()=>handC,{});
            ell(fm,hc,s(.0075),s(.02),s(.015),handC,0,{lat:6,lon:10});
            [-1.5,-.5,.5,1.5].forEach(k=>{const ln=s(.05-.006*Math.abs(k));tube(fm,[[hc[0],hc[1]-s(.012),hc[2]+k*s(.0068),s(.0034)],[hc[0]+e*s(.004),hc[1]-s(.012)-ln*.55,hc[2]+k*s(.0078),s(.0029)],[hc[0]+e*s(.009),hc[1]-s(.012)-ln,hc[2]+k*s(.0085),s(.0018)]],5,()=>handC,{});});
            tube(fm,[[hc[0]+e*s(.004),hc[1]+s(.004),hc[2]+s(.013),s(.0035)],[hc[0]+e*s(.008),hc[1]-s(.016),hc[2]+s(.024),s(.0026)]],5,()=>handC,{});
            const puff=(r,cl)=>{const c=V3.add(S,V3.mul(V3.sub(E,S),.18));ell(am,[c[0]+e*s(.006),c[1],c[2]],s(r),s(r*.94),s(r*.97),cl,0,{lat:8,lon:12});};
            const cuff=(Cl,f,cl)=>ring(Cl===FA?fm:am,Cl,f,.003,.0028,cl);
            switch(shv){
                case 'bufantes':puff(.034,s1);cuff(UA,.4,s2);break;
                case 'bufantes_faixa':puff(.034,s1);[-.012,0,.012].forEach(dz=>{const c=V3.add(S,V3.mul(V3.sub(E,S),.18));tube(am,[[c[0]+e*s(.02),c[1]+s(.03),c[2]+dz*H,s(.0025)],[c[0]+e*s(.038),c[1],c[2]+dz*H*1.2,s(.0025)],[c[0]+e*s(.022),c[1]-s(.03),c[2]+dz*H,s(.0025)]],4,()=>s2,{});});cuff(UA,.4,s2);break;
                case 'manguinha':wrap(am,UA,0,.3,.003,s1,{fl:u=>.006*u});break;
                case 'manga_curta':wrap(am,UA,0,.62,.003,s1,{fl:u=>.003*u});cuff(UA,.62,s2);break;
                case 'manga_longa':wrap(am,UA,0,1,.0028,s1,{});ell(fm,E,s(.0155),s(.0155),s(.0155),s1,0,{lat:6,lon:10});wrap(fm,FA,0,.97,.0028,s1,{});cuff(FA,.96,s2);break;
                case 'manga_sino':wrap(am,UA,0,1,.0028,s1,{});ell(fm,E,s(.0155),s(.0155),s(.0155),s1,0,{lat:6,lon:10});wrap(fm,FA,0,1,.003,s1,{fl:u=>.02*Math.pow(u,2.2)});cuff(FA,.99,s2);break;
                case 'ombreiras':{const c=[S[0]+e*s(.004),S[1]+s(.004),S[2]];ell(am,c,s(.032),s(.012),s(.03),s1,0,{lat:5,lon:12});for(let k=0;k<11;k++){const a=-.9+k/10*1.8,p=[c[0]+e*Math.cos(a)*s(.03),c[1]-s(.004),c[2]+Math.sin(a)*s(.028)];tube(am,[[p[0],p[1],p[2],s(.0026)],[p[0]+e*s(.005),p[1]-s(.03),p[2],s(.0018)]],4,()=>s2,{});}}break;
                case 'ombreiras_losango':{const c=[S[0]+e*s(.008),S[1]+s(.002),S[2]],pts=[[0,.042,0],[.034,0,.04],[0,-.01,0],[.034,0,-.04]].map(([a,b,z])=>[c[0]+e*s(a),c[1]+s(b)-s(.012),c[2]+s(z)]);face(am,[c[0]-e*s(1),c[1]-s(.02),c[2]],[pts[0],pts[1],pts[2],pts[3]],s1,.05);face(am,[c[0]+e*s(1),c[1],c[2]],[pts[0],pts[1],pts[2],pts[3]],shade(s1,-.2));
                    ell(am,[c[0]+e*s(.012),c[1]+s(.0),c[2]],s(.005),s(.005),s(.005),s2,.2,{lat:3,lon:6});}break;
                case 'babados':for(let k=0;k<2;k++){const p=samp(UA,.08+k*.13),[u,v]=basis(dirAt(UA,.08+k*.13)),pts=[];for(let j=0;j<=28;j++){const a=j/28*TAU,r=p[3]+s(.012-.003*k)+s(.003)*Math.sin(a*7);pts.push([p[0]+(u[0]*Math.cos(a)+v[0]*Math.sin(a))*r,p[1]+(u[1]*Math.cos(a)+v[1]*Math.sin(a))*r,p[2]+(u[2]*Math.cos(a)+v[2]*Math.sin(a))*r,s(.005)]);}tube(am,pts,5,()=>k?s2:s1,{flat:.4});}break;
                case 'lacos':bow(am,[S[0]+e*s(.008),S[1]+s(.01),S[2]],1,s(.017),s1,true);break;
                case 'estrelas':{const c=[S[0]+e*s(.006),S[1]+s(.01),S[2]],pts=[];for(let k=0;k<10;k++){const a=k/10*TAU,r=k%2?s(.011):s(.027);pts.push([c[0]+Math.cos(a)*r*e,c[1],c[2]+Math.sin(a)*r]);}for(let k=0;k<10;k++){face(am,[c[0],c[1]-s(1),c[2]],[[c[0],c[1]+s(.006),c[2]],pts[k],pts[(k+1)%10]],s1,.1);face(am,[c[0],c[1]+s(1),c[2]],[[c[0],c[1]-s(.002),c[2]],pts[k],pts[(k+1)%10]],shade(s1,-.25));}ell(am,[c[0],c[1]+s(.004),c[2]],s(.004),s(.004),s(.004),s2,.2,{lat:3,lon:6});}break;
                case 'luvas':wrap(fm,FA,.45,1,.0018,s1,{});cuff(FA,.46,s2);break;
                case 'luvas_longas':wrap(am,UA,.55,1,.0018,s1,{});ell(fm,E,s(.0143),s(.0143),s(.0143),s1,0,{lat:6,lon:10});wrap(fm,FA,0,1,.0018,s1,{});cuff(UA,.56,s2);break;
                case 'braceletes':cuff(UA,.55,s1);ring(am,UA,.6,.003,.0028,s2);cuff(FA,.92,s1);break;
                case 'bufante_longa':puff(.03,s1);wrap(am,UA,.25,1,.0026,s2,{});ell(fm,E,s(.0151),s(.0151),s(.0151),s2,0,{lat:6,lon:10});wrap(fm,FA,0,.97,.0026,s2,{});cuff(FA,.96,s1);break;
                case 'veu':{// véu (manga morcego): pano fino do braço até a lateral do tronco
                    const N=8,out=k=>samp(UA,.08+.92*k/N),inn=k=>{const y=SY-s(.025)-(SY-s(.025)-bodyY)*k/N,[rx]=trAt(y);return [e*(rx+s(.004)),y,s(.002)];};
                    for(let k=0;k<N;k++){const q=[out(k),out(k+1),inn(k+1),inn(k)].map(p=>[p[0],p[1],p[2]]),cc=q.reduce((u,p)=>V3.add(u,V3.mul(p,.25)),[0,0,0]);[1,-1].forEach(z=>face(am,V3.add(cc,[0,0,z*s(1)]),q,z>0?shade(s1,-.15):s1,.12));}
                    cuff(FA,.95,s2);cuff(UA,.98,s2);}break;}});
        if(shv==='capa'||shv==='capinha'){const yb=shv==='capa'?s(.14):SY-s(.17),NU=20,NV=shv==='capa'?14:6,cp=(u,v,ins)=>{const a=-.15-u*(Math.PI+.3),w=v,R1=s(.07)+s(.12)*w,rx=sw*1.25*(1-w)+R1*w,rz=s(.04)*(1-w)+R1*.7*w,k=ins?.97:1;
                return [Math.cos(a)*rx*k*(1+.04*Math.sin(u*TAU*3)*w),SY+s(.016)+(yb-SY-s(.016))*v,Math.sin(a)*rz*k-s(.006)];};
            for(let i=0;i<NU;i++)for(let j=0;j<NV;j++){const q=[cp(i/NU,j/NV),cp((i+1)/NU,j/NV),cp((i+1)/NU,(j+1)/NV),cp(i/NU,(j+1)/NV)],cc=q.reduce((a,p)=>V3.add(a,V3.mul(p,.25)),[0,0,0]);
                face(B,[0,cc[1],s(.3)],q,s1);face(B,[0,cc[1],-s(1)],q.map((p,k)=>cp([i,i+1,i+1,i][k]/NU,[j,j,j+1,j+1][k]/NV,1)),s2);}
            [-1,1].forEach(e=>ell(B,[e*sw*1.05,SY+s(.012),s(.018)],s(.007),s(.007),s(.004),s2,.2,{lat:4,lon:8}));}
        if(shv==='xale'){const pts=[];for(let k=0;k<=36;k++){const a=k/36*TAU,fr=Math.max(0,Math.sin(a));pts.push([Math.cos(a)*sw*1.18,SY+s(.006)-s(.035)*Math.pow(fr,3),Math.sin(a)*s(.046)*(1+.25*fr),s(.011)]);}tube(B,pts,8,()=>s1,{flat:.55});
            [-1,1].forEach(e=>tube(B,[[e*s(.008),SY-s(.03),s(.052),s(.007)],[e*s(.02),SY-s(.08),s(.055),s(.006)],[e*s(.03),SY-s(.12),s(.05),s(.004)]],6,()=>s2,{flat:.5}));}
        if(shv==='gola_babado'){for(let k=0;k<2;k++){const pts=[];for(let j=0;j<=36;j++){const a=j/36*TAU;pts.push([Math.cos(a)*s(.022+.008*k),SY+s(.024)-s(.008)*k+s(.003)*Math.sin(a*9),Math.sin(a)*s(.02+.008*k)-s(.002),s(.006)]);}tube(B,pts,5,()=>k?s2:s1,{flat:.4});}}
        // ---------------- cabeça oval (mais larga em cima), nariz longo e pontudo
        const hy=s(.905),HK=1.13,HPF=[[-.086,.004,.004],[-.082,.016,.017],[-.074,.03,.032],[-.06,.042,.046],[-.04,.051,.056],[-.015,.057,.063],[.015,.061,.067],[.042,.061,.066],[.062,.055,.059],[.077,.042,.045],[.086,.022,.024],[.09,.003,.003]];
        const HS=lathe(Hm,HPF.map(([y,a,b])=>[hy+s(y*1.04),s(a*HK),s(b*HK)]),28,()=>skin);
        tube(Hm,[[0,neckY-s(.012),-s(.003),s(.011)],[0,hy-s(.072),-s(.006),s(.0105)]],10,()=>TV.top==='alta'&&tAl>=1?t1:skin,{});
        const ey=hy-s(.004);[-1,1].forEach(e=>{const ex=e*s(.03),z=HS.z(ex,ey);if(gemAt==='eye'&&e===sd)return;
            ell(Hm,[ex,ey,z-s(.002)],s(.0152),s(.019),s(.006),hex('#ffffff'),.05,{lat:6,lon:14});
            ell(Hm,[ex+e*s(.001),ey-s(.002),z+s(.002)],s(.0094),s(.0115),s(.004),eyeC,0,{lat:5,lon:12});
            ell(Hm,[ex+e*s(.001),ey-s(.003),z+s(.0045)],s(.0043),s(.005),s(.002),hex('#141018'),0,{lat:4,lon:8});
            ell(Hm,[ex+e*s(.003),ey+s(.004),z+s(.006)],s(.0024),s(.0024),s(.0015),hex('#ffffff'),.4,{lat:3,lon:6});
            const by=ey+s(.027);decal(Hm,HS,[[ex-e*s(.014),by-s(.002)],[ex+e*s(.016),by+s(.002)],[ex+e*s(.016),by-s(.001)],[ex-e*s(.014),by-s(.005)]],shade(C.hair[0],-.3),s(.0015));
            if(pers==='timida')ell(Hm,[e*s(.038),ey-s(.024),HS.z(e*s(.038),ey-s(.024))-s(.001)],s(.011),s(.006),s(.003),mix(skin,hex('#ff7fa8'),.45),0,{lat:3,lon:8});});
        const nY=ey-s(.022),nz=HS.z(0,nY),ND=V3.norm([0,-.22,1]),NL=s(.05);
        {// nariz: peça única de seção oval (mais larga que alta); a base nasce afundada no rosto e se abre em curva suave (sem emenda nem bolinha)
            const NV2=16,NA2=24,u=[1,0,0],v=V3.norm(V3.cross(ND,u)),nb=[0,nY+s(.012),nz-s(.012)],LT=NL+s(.012),rings=[];
            for(let k=0;k<=NV2;k++){const t=k/NV2,c=V3.add(nb,V3.mul(ND,LT*t)),fl=1+.22*Math.pow(Math.max(0,1-t/.25),2),w=s(.021)*Math.pow(1-t,.8)*fl+s(.0008),h=s(.0185)*Math.pow(1-t,.8)*fl+s(.0008),rg=[];
                for(let i=0;i<=NA2;i++){const a=i/NA2*TAU,cs=Math.cos(a),sn=Math.sin(a),dn=sn<0?.92:1;rg.push(V3.add(c,V3.add(V3.mul(u,cs*w),V3.mul(v,sn*h*dn))));}rings.push([c,rg]);}
            for(let k=0;k<NV2;k++)for(let i=0;i<NA2;i++){const [c0,r0]=rings[k],[c1,r1]=rings[k+1];face(Hm,V3.mul(V3.add(c0,c1),.5),[r0[i],r0[i+1],r1[i+1],r1[i]],shade(skin,-.02-.02*k/NV2));}
            const [ct,rt]=rings[NV2];for(let i=0;i<NA2;i++)face(Hm,V3.sub(ct,ND),[ct,rt[i],rt[i+1]],shade(skin,-.04));}
        {const my=ey-s(.052),cv=pers==='alegre'?.006:pers==='orgulhosa'||pers==='formal'?.0:.003;decal(Hm,HS,[[-s(.011),my+s(cv)],[s(.011),my+s(cv)],[s(.008),my],[-s(.008),my]],shade(skin,-.42),s(.0015));
            decal(Hm,HS,[[-s(.008),my],[s(.008),my],[s(.004),my-s(.002)],[-s(.004),my-s(.002)]],shade(skin,-.42),s(.0015));}
        // ---------------- CABELO (peça): o cabelo acompanha o crânio e, da parte mais larga da cabeça para baixo, cai na vertical (nada de casca esférica);
        // cada corte define a linha do cabelo, o comprimento dos lados e da nuca, volume, mechas pontudas nas pontas, ondas, cachos e extras (coque, rabo, trança...)
        const [h1,h2]=C.hair,hsd=-sd,sm=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);},fd=ph=>Math.abs(Math.atan2(Math.sin(ph-Math.PI/2),Math.cos(ph-Math.PI/2)));
        const HY=HPF.map(([y,a,b])=>[hy+s(y*1.04),s(a*HK),s(b*HK)]),yTopH=HY[HY.length-1][0],yW=hy+s(.03);
        const headRxz=y=>{if(y>=yTopH)return [0,0];if(y<=HY[0][0])return [HY[0][1],HY[0][2]];for(let k=0;k<HY.length-1;k++)if(y<=HY[k+1][0]){const f=(y-HY[k][0])/(HY[k+1][0]-HY[k][0]);return [HY[k][1]+(HY[k+1][1]-HY[k][1])*f,HY[k][2]+(HY[k+1][2]-HY[k][2])*f];}return [0,0];};
        const cumRxz=y=>{let [a,b]=headRxz(y);HY.forEach(([yy,ra,rb])=>{if(yy>=y){a=Math.max(a,ra);b=Math.max(b,rb);}});return [a,b];};
        const ellR=(ph,a,b)=>a<1e-6||b<1e-6?0:1/Math.sqrt((Math.cos(ph)/a)**2+(Math.sin(ph)/b)**2),headR=(ph,y)=>{const [a,b]=headRxz(y);return ellR(ph,a,b);};
        // s/b: altura da ponta nos lados/na nuca (relativa ao centro da cabeça); f: linha do cabelo na testa; hug: rente ao crânio (0..1); N/A: mechas nas pontas;
        // fl: pontas para fora; tk: pontas para dentro; wv/wf: ondas; cu: cachos; vol: volume; asym: um lado mais comprido; bw: largura do trecho longo das costas
        const LONG=[1.9,2.65],CUT={ponta:{s:-.045,b:-.075,N:9,A:.028,fl:.012},chanel:{s:-.085,b:-.08,N:16,A:.005,tk:.006},coque:{s:-.03,b:-.055,th:.5,hug:1,x:'bun'},
            repicado_medio:{s:-.115,b:-.13,N:10,A:.035,fl:.006,wv:.003,wf:2},rente:{s:-.005,b:-.05,th:.7,hug:.6,N:14,A:.008},longo:{s:-.13,b:-.33,N:12,A:.03,bw:LONG},
            rabo:{s:-.03,b:-.06,th:.55,hug:1,x:'tail'},rabo_alto:{s:-.03,b:-.06,th:.55,hug:1,x:'hightail'},chiquinhas:{s:-.02,b:-.06,th:.55,hug:1,x:'twintails'},
            coques_duplos:{s:-.02,b:-.06,th:.55,hug:1,x:'twinbuns'},tranca:{s:-.03,b:-.06,th:.55,hug:1,x:'braid'},ondas:{s:-.1,b:-.11,N:10,A:.012,wv:.007,wf:3},
            cacheado:{s:-.095,b:-.11,cu:.006,vol:1.15,N:13,A:.012},topete:{s:-.01,b:-.05,th:.7,hug:.6,f:.07,x:'quiff'},assimetrico:{s:-.06,asym:-.05,b:-.065,N:11,A:.015},
            pixie:{s:-.02,b:-.05,th:.8,hug:.4,N:11,A:.016,fl:.004},bufante:{s:-.08,b:-.08,vol:1.35,fl:.012,N:14,A:.006},coroa:{s:-.07,b:-.085,N:12,A:.01,x:'crown'},
            meio_preso:{s:-.13,b:-.3,N:12,A:.025,bw:LONG,x:'halfbun'},laterais:{s:-.03,b:-.065,th:.7,hug:.5,x:'locks'},longo_ondulado:{s:-.13,b:-.3,N:10,A:.03,wv:.008,wf:4,bw:LONG},
            nuvem:{s:-.085,b:-.095,vol:1.45,cu:.009,N:12,A:.01,puff:.012},
            bob_curto:{s:-.06,b:-.06,N:18,A:.004,tk:.008},lob:{s:-.13,b:-.14,N:12,A:.015,fl:.004},shag:{s:-.1,b:-.12,N:8,A:.04,fl:.01,vol:1.1},mullet:{s:-.03,b:-.2,N:10,A:.03,bw:[2,2.7]},
            longuissimo:{s:-.13,b:-.5,N:12,A:.03,bw:LONG},longo_cacheado:{s:-.13,b:-.3,N:12,A:.02,cu:.007,vol:1.15,bw:LONG},afro:{s:-.045,b:-.06,th:.9,cu:.006,N:14,A:.006,x:'afro'},
            rabo_lateral:{s:-.03,b:-.06,th:.55,hug:1,x:'sidetail'},coque_baixo:{s:-.03,b:-.05,th:.55,hug:1,x:'lowbun'},trancas_duplas:{s:-.03,b:-.06,th:.55,hug:1,x:'twinbraids'},
            coque_banana:{s:-.03,b:-.05,th:.55,hug:1,x:'twist'},espetado:{s:-.01,b:-.045,th:.7,hug:.6,N:12,A:.01,x:'spiky'},ondas_retro:{s:-.065,b:-.07,wv:.0035,wf:4,N:16,A:.004,cu:.003},
            coque_baguncado:{s:-.03,b:-.055,th:.6,hug:.9,x:'messybun'},chiquinhas_baixas:{s:-.03,b:-.06,th:.55,hug:1,x:'lowtwintails'},raspado_lateral:{s:-.07,asym:.065,b:-.07,N:11,A:.018},
            meio_coque_longo:{s:-.12,b:-.26,N:11,A:.025,bw:LONG,x:'halfbun',wv:.004,wf:3}}[hv];
        const VOL=CUT.vol||1,TH=s(.0085)*(CUT.th||1)*VOL,HUG=CUT.hug||0;
        const hemOf=ph=>{const f=fd(ph),cs=Math.cos(ph)*hsd,yF=hy+s(CUT.f??.062)-s(.026)*sm(.3,.95,f),yS=hy+s(CUT.s)+(CUT.asym?s(CUT.asym)*cs:0),yB=hy+s(CUT.b);
            const g=sm(.92,1.32,f),bk=sm(...(CUT.bw||[1.5,2.6]),f);let y=yF+((yS+(yB-yS)*bk)-yF)*g;
            if(CUT.N){const cl=Math.pow(1-Math.abs(Math.sin(ph*CUT.N/2+.7)),2.2);y-=s(CUT.A||.01)*cl*g*sm(yW,yW-s(.03),y);}return y;};
        // ponto do cabelo no ângulo ph (π/2 = frente) e altura y; ins = face de dentro
        const hpt=(ph,y,ins,hem)=>{hem=hem??hemOf(ph);const rh=headR(ph,y),hl=hem<yW?Math.max(0,Math.min(1,(yW-y)/(yW-hem))):0,tap=.4+.6*sm(0,s(.035),y-hem);
            const N=CUT.N||11,cu=CUT.cu?s(CUT.cu)*(.5+.5*Math.sin(ph*14))*(.5+.5*Math.sin(y/s(.016)+ph*3)):0,t=TH*tap+cu+(CUT.puff?s(CUT.puff)*(1-.35*hl)*sm(0,s(.03),y-hem)*(.2+.8*sm(.45,1.5,fd(ph))):0);
            if(y>=yW){const P=[Math.cos(ph)*rh,y,Math.sin(ph)*rh],d=V3.norm(V3.sub(P,[0,yW-s(.01),0]));return V3.add(P,V3.mul(d,ins?-s(.002):t));}
            const [ca,cb]=cumRxz(y),rc=ellR(ph,ca,cb),rb=rc+(Math.max(rh,s(.012))-rc)*HUG;
            let r=rb+t+s(.02)*(VOL-1)*sm(0,.4,hl)+s(CUT.fl||0)*sm(.65,1,hl)+s(.003)*Math.cos(ph*N)*hl+(CUT.wv?s(CUT.wv)*Math.sin(hl*(CUT.wf||3)*Math.PI+ph*3)*Math.sqrt(hl):0);
            if(CUT.tk)r=Math.max(rh+s(.003),r-s(CUT.tk)*sm(.55,1,hl));
            if(y<SY+s(.02)){const [tx,tz]=trAt(y),tg=ellR(ph,tx+s(.012),tz+s(.016));if(r>tg)r-=(r-tg)*.85*sm(SY+s(.02),SY-s(.05),y);}
            let ri=Math.max(r-s(.005),rh-s(.002));ri=Math.min(ri,r-s(.0015));const R1=ins?ri:r;return [Math.cos(ph)*R1,y,Math.sin(ph)*R1];};
        {const NH=80,NVh=22,rowY=(ph,j)=>{const hem=hemOf(ph),v=j/NVh;return [yTopH+s(.004)-(yTopH+s(.004)-hem)*(1-Math.cos(v*Math.PI/2)),hem];};
            const G=[];for(let i=0;i<=NH;i++){const ph=i/NH*TAU,o2=[],in2=[];for(let j=0;j<=NVh;j++){const [y,hem]=rowY(ph,j);o2.push(hpt(ph,y,0,hem));in2.push(hpt(ph,y,1,hem));}G.push([o2,in2,ph]);}
            for(let i=0;i<NH;i++)for(let j=0;j<NVh;j++){const q=[G[i][0][j],G[i+1][0][j],G[i+1][0][j+1],G[i][0][j+1]],qi=[G[i][1][j],G[i+1][1][j],G[i+1][1][j+1],G[i][1][j+1]],cc=q.reduce((a,p)=>V3.add(a,V3.mul(p,.25)),[0,0,0]);
                const ph=(i+.5)/NH*TAU,hem=hemOf(ph),hl=hem<yW?Math.max(0,Math.min(1,(yW-cc[1])/(yW-hem))):0;
                const cl=shade(h1,.045*Math.cos(ph*(CUT.N||11)+.5)+.07*Math.exp(-(((cc[1]-hy-s(.062))/s(.014))**2))-.07*hl);
                face(Hm,[0,Math.min(cc[1],yW-s(.02)),0],q,cl);face(Hm,V3.add(cc,V3.mul([cc[0],0,cc[2]],3)),qi,shade(h1,-.28));
                if(j===NVh-1)face(Hm,[cc[0]*.5,cc[1]+s(1),cc[2]*.5],[q[2],q[3],qi[3],qi[2]],shade(h1,-.14));}}
        // ponto na superfície de fora do cabelo (para prender extras), k = afastamento extra
        const onHair=(ph,y,k)=>{const p=hpt(ph,Math.min(y,yTopH-s(.004)),0),r=Math.hypot(p[0],p[2])+s(k||0);return [Math.cos(ph)*r,p[1],Math.sin(ph)*r];};
        const tie=(c,r)=>ell(Hm,c,s(r),s(r),s(r),h2,.05,{lat:4,lon:8});
        const lock=(pts,rs,cl)=>tube(Hm,pts.map((p,k)=>[p[0],p[1],p[2],s(rs[k])]),10,(p,f)=>shade(cl||h1,.04*Math.sin(f*9)),{});
        const BK=-Math.PI/2;
        switch(CUT.x){
            case 'bun':{const b=[0,hy+s(.088),-s(.042)];ell(Hm,b,s(.034),s(.03),s(.032),h1,0,{lat:8,lon:12});const sp=[];for(let k=0;k<=26;k++){const a=k/26*TAU*1.6,r=s(.03)*(1-k/40);sp.push([b[0]+Math.cos(a)*r,b[1]+s(.012)-s(.012)*k/26,b[2]+Math.sin(a)*r*.95,s(.006)]);}tube(Hm,sp,6,()=>shade(h1,-.07),{});
                ell(Hm,[b[0],b[1]-s(.02),b[2]+s(.004)],s(.027),s(.006),s(.027),h2,0,{lat:3,lon:10});}break;
            case 'tail':{const p=onHair(BK,hy-s(.045),.004);tie(p,.012);lock([[0,p[1]+s(.004),p[2]],[0,p[1]-s(.035),p[2]-s(.024)],[hsd*s(.006),p[1]-s(.1),p[2]-s(.026)],[hsd*s(.012),p[1]-s(.16),p[2]-s(.012)],[hsd*s(.014),p[1]-s(.2),p[2]-s(.004)]],[.016,.021,.019,.012,.002]);}break;
            case 'hightail':{const p=onHair(BK,hy+s(.07),.004);tie(p,.012);lock([[0,p[1],p[2]+s(.004)],[0,p[1]+s(.018),p[2]-s(.035)],[0,p[1]-s(.03),p[2]-s(.065)],[hsd*s(.008),p[1]-s(.11),p[2]-s(.06)],[hsd*s(.014),p[1]-s(.18),p[2]-s(.04)],[hsd*s(.016),p[1]-s(.22),p[2]-s(.03)]],[.016,.022,.022,.017,.009,.002]);}break;
            case 'twintails':[-1,1].forEach(e=>{const ph=e>0?-.3:Math.PI+.3,p=onHair(ph,hy+s(.035),.004);tie(p,.01);
                lock([[p[0]-e*s(.004),p[1],p[2]],[p[0]+e*s(.022),p[1]-s(.012),p[2]-s(.006)],[p[0]+e*s(.036),p[1]-s(.07),p[2]-s(.012)],[p[0]+e*s(.03),p[1]-s(.14),p[2]-s(.008)],[p[0]+e*s(.022),p[1]-s(.19),p[2]]],[.012,.018,.017,.01,.002]);});break;
            case 'twinbuns':[-1,1].forEach(e=>{const ph=e>0?-.45:Math.PI+.45,p=onHair(ph,hy+s(.075),.016);ell(Hm,p,s(.026),s(.025),s(.025),h1,0,{lat:7,lon:10});ell(Hm,[p[0]-e*s(.008),p[1]-s(.016),p[2]],s(.02),s(.005),s(.02),h2,0,{lat:3,lon:8});});break;
            case 'braid':{const p=onHair(BK,hy-s(.035),.002);tie(p,.011);for(let k=0;k<12;k++){const y=p[1]-s(.006)-s(.015)*k,x=(k%2?1:-1)*s(.0045),w=1-k*.03;ell(Hm,[x,y,p[2]-s(.012)-s(.0025)*k],s(.0125)*w,s(.011),s(.01)*w,shade(h1,k%2?.05:-.05),0,{lat:5,lon:8});}
                const e2=[0,p[1]-s(.19),p[2]-s(.04)];tie(e2,.008);lock([e2,[s(.002),e2[1]-s(.02),e2[2]-s(.002)],[s(.004),e2[1]-s(.035),e2[2]]],[.009,.008,.002]);}break;
            case 'quiff':{const p=onHair(Math.PI/2,hy+s(.062));tube(Hm,[[0,p[1]-s(.004),p[2]-s(.006),s(.022)],[0,p[1]+s(.03),p[2]+s(.006),s(.03)],[0,p[1]+s(.055),p[2]-s(.022),s(.028)],[0,p[1]+s(.05),p[2]-s(.06),s(.018)],[0,p[1]+s(.03),p[2]-s(.09),s(.004)]],14,(q,f)=>shade(h1,.05-.08*f),{flat:.85});}break;
            case 'crown':{const y=hy+s(.035);for(let k=0;k<=26;k++){const ph=Math.PI/2+1.3+k/26*(TAU-2.6),p=onHair(ph,y-s(.003)*Math.sin(k*1.3),.002);ell(Hm,p,s(.011),s(.009),s(.011),shade(h1,k%2?.07:-.06),0,{lat:4,lon:8});}}break;
            case 'halfbun':{const p=onHair(BK,hy+s(.05),.012);ell(Hm,p,s(.025),s(.023),s(.021),h1,0,{lat:7,lon:10});ell(Hm,[p[0],p[1]-s(.014),p[2]+s(.006)],s(.02),s(.005),s(.014),h2,0,{lat:3,lon:8});}break;
            case 'sidetail':{const ph=BK+hsd*.75,p=onHair(ph,hy-s(.045),.004),e=hsd;tie(p,.011);lock([[p[0],p[1],p[2]],[e*s(.075),p[1]-s(.02),p[2]+s(.02)],[e*s(.08),SY+s(.035),s(.012)],[e*s(.07),SY-s(.03),s(.045)],[e*s(.06),SY-s(.1),s(.05)],[e*s(.055),SY-s(.14),s(.048)]],[.014,.02,.019,.016,.009,.002]);}break;
            case 'afro':{let k=0;for(let r=0;r<7;r++){const y=hy+s(.095)-s(.024)*r,n=r===0?1:6+r*2;for(let i=0;i<n;i++,k++){const ph=i/n*TAU+r*.4,f=fd(ph);if(f<1.05&&y<hy+s(.07))continue;if(f<.75&&y<hy+s(.085))continue;
                const p=r===0?[0,yTopH+s(.012),-s(.006)]:onHair(ph,y,.012+.006*Math.sin(r*.9)),rr=s(.031+.006*Math.sin(k*2.3));ell(Hm,p,rr,rr*.95,rr,shade(h1,.06*Math.sin(k*1.7)-.02*r/6),0,{lat:6,lon:9});}}}break;
            case 'lowbun':{const p=onHair(BK,hy-s(.04),.018);ell(Hm,p,s(.032),s(.027),s(.025),h1,0,{lat:8,lon:12});const sp=[];for(let k=0;k<=24;k++){const a=k/24*TAU*1.5,r=s(.026)*(1-k/36);sp.push([p[0]+Math.cos(a)*r,p[1]+Math.sin(a)*r*.85,p[2]-s(.016),s(.006)]);}tube(Hm,sp,6,()=>shade(h1,-.07),{});tie([p[0],p[1]+s(.024),p[2]+s(.008)],.006);}break;
            case 'twinbraids':[-1,1].forEach(e=>{const p=onHair(BK+e*.55,hy-s(.04),.002);tie(p,.009);for(let k=0;k<11;k++){const y=p[1]-s(.006)-s(.014)*k,w=1-k*.035;ell(Hm,[p[0]+e*s(.004)*k/10+(k%2?1:-1)*s(.0035),y,p[2]-s(.008)-s(.0015)*k],s(.0105)*w,s(.0095),s(.0085)*w,shade(h1,k%2?.05:-.05),0,{lat:5,lon:8});}tie([p[0]+e*s(.004),p[1]-s(.165),p[2]-s(.026)],.007);});break;
            case 'twist':{const p=onHair(BK,hy+s(.0),.01);ell(Hm,p,s(.018),s(.052),s(.017),h1,0,{lat:10,lon:10});const sp=[];for(let k=0;k<=14;k++){const y=p[1]+s(.045)-s(.09)*k/14;sp.push([hsd*s(.006)*Math.sin(k/14*Math.PI),y,p[2]-s(.016)*Math.sin(Math.min(1,k/14*1.2)*Math.PI*.5)-s(.002),s(.003)]);}tube(Hm,sp,5,()=>shade(h1,-.12),{});}break;
            case 'spiky':for(let r=0;r<3;r++)for(let k=0;k<(r?9:5);k++){const ph=r?k/9*TAU+r*.35:Math.PI/2+(k-2)*.42,y=r===0?hy+s(.065):r===1?hy+s(.075):hy+s(.04),b=onHair(ph,y,-.004),L=Math.hypot(b[0],b[2])||1,n=V3.norm([b[0]/L*.55,r===2?.25:.6,b[2]/L*.55-.55]),ln=s(r===0?.026:.032);
                tube(Hm,[[b[0],b[1],b[2],s(.015)],[b[0]+n[0]*ln*.5,b[1]+n[1]*ln*.5,b[2]+n[2]*ln*.5,s(.009)],[b[0]+n[0]*ln,b[1]+n[1]*ln-s(.004),b[2]+n[2]*ln,s(.0008)]],8,()=>shade(h1,.03*Math.sin(k*2+r)),{});}break;
            case 'messybun':{const b=[0,hy+s(.085),-s(.04)];for(let k=0;k<6;k++){const a=k/6*TAU;ell(Hm,[b[0]+Math.cos(a)*s(.014),b[1]+Math.sin(a*2)*s(.006),b[2]+Math.sin(a)*s(.012)],s(.02),s(.017),s(.019),shade(h1,.04*Math.sin(k*1.7)),0,{lat:6,lon:9});}ell(Hm,[b[0],b[1]-s(.02),b[2]+s(.004)],s(.025),s(.006),s(.025),h2,0,{lat:3,lon:10});
                [[1,-.1],[-1,.2]].forEach(([e,z])=>{const p=onHair(Math.PI/2-e*1.0,hy+s(.04),.001);lock([[p[0],p[1],p[2]],[p[0]+e*s(.006),p[1]-s(.04),p[2]+s(.004)],[p[0]+e*s(.002),p[1]-s(.09),p[2]+s(.01)+s(z*.02)]],[.004,.0035,.0008]);});
                [0,1,2].forEach(k=>{const a=k*2.1;lock([[b[0]+Math.cos(a)*s(.02),b[1]+s(.01),b[2]+Math.sin(a)*s(.02)],[b[0]+Math.cos(a)*s(.035),b[1]+s(.025),b[2]+Math.sin(a)*s(.035)],[b[0]+Math.cos(a+.4)*s(.045),b[1]+s(.02),b[2]+Math.sin(a+.4)*s(.045)]],[.004,.003,.0006]);});}break;
            case 'lowtwintails':[-1,1].forEach(e=>{const p=onHair(BK+e*.65,hy-s(.045),.004);tie(p,.009);lock([[p[0],p[1],p[2]],[p[0]+e*s(.014),p[1]-s(.03),p[2]-s(.012)],[p[0]+e*s(.022),p[1]-s(.09),p[2]-s(.02)],[p[0]+e*s(.022),p[1]-s(.15),p[2]-s(.014)],[p[0]+e*s(.018),p[1]-s(.19),p[2]-s(.008)]],[.011,.016,.016,.01,.002]);});break;
            case 'locks':[-1,1].forEach(e=>{const ph=Math.PI/2-e*1.08,p=onHair(ph,hy+s(.03),.002);lock([[p[0],p[1]+s(.008),p[2]-s(.004)],[p[0]+e*s(.006),p[1]-s(.05),p[2]+s(.002)],[p[0]+e*s(.004),SY+s(.025),s(.03)],[p[0]-e*s(.002),SY-s(.03),s(.045)],[p[0]-e*s(.006),SY-s(.06),s(.048)]],[.009,.0095,.0085,.0065,.0015]);tie([p[0]+e*s(.004),SY+s(.03),s(.03)],.006);});break;}
        // ---------------- FRANJA (peça): mechas na testa, presas sob a linha do cabelo; nunca descem até os olhos (só a lateral longa passa ao lado do olho)
        const [fr1,fr2]=C.fringe,FR={reta:{D:()=>.05,N:14,A:.08},reta_curta:{D:()=>.033,N:14,A:.08},reta_longa:{D:()=>.062,N:16,A:.06},
            lado_esq:{D:x=>.02+.042*sm(-1,1,x),N:10,A:.12,sw:.22},lado_dir:{D:x=>.02+.042*sm(-1,1,-x),N:10,A:.12,sw:-.22},repartida_meio:{D:x=>.012+.05*sm(0,1,Math.abs(x)),N:10,A:.1,sw:'out'},
            repartida_lado:{D:x=>.012+.05*sm(0,1,Math.abs(x-hsd*.35)/1.35),N:10,A:.1},desfiada:{D:()=>.045,N:8,A:.38},cortininha:{D:x=>.008+.07*Math.pow(Math.abs(x),1.4),W:1.08,N:10,A:.08,sw:'out'},
            mecha_unica:{D:()=>0,x:'lock'},topete_franja:{D:()=>.02,N:14,A:.1,x:'roll'},cacheada:{D:()=>.034,N:12,A:.05,x:'curls'},em_v:{D:x=>.06-.036*Math.abs(x),N:12,A:.08},
            arredondada:{D:x=>.018+.036*Math.sqrt(Math.max(0,1-x*x)),N:14,A:.06},assimetrica:{D:x=>.015+.045*sm(-.8,.8,x*hsd),N:7,A:.25},ondulada:{D:x=>.045+.006*Math.sin(x*7),N:9,A:.08,wv:1},
            picotada:{D:()=>.042,N:10,A:.45},franjinha:{D:()=>.018,N:16,A:.1},espigada:{D:()=>.024,N:12,A:.1,x:'spikes'},tufos:{D:x=>.05*Math.pow(Math.abs(Math.cos(x*Math.PI*1.5)),.6),N:3,A:0},
            longa_lateral:{D:x=>.028+.075*sm(.35,1,x*hsd),W:1.15,N:9,A:.1,sw:hsd*.12,side:1},cachinho:{D:()=>.016,N:14,A:.1,x:'curl'},
            cobre_olhos:{D:()=>.118,N:14,A:.06,cover:1},cobre_olho_esq:{D:x=>.03+.095*sm(-.15,.65,x),N:10,A:.1,sw:.14,cover:1},cobre_olho_dir:{D:x=>.03+.095*sm(-.15,.65,-x),N:10,A:.1,sw:-.14,cover:1},
            emo:{D:x=>.025+.12*sm(-.6,.8,x*hsd),W:1.15,N:8,A:.2,sw:hsd*.2,cover:1},cortina_longa:{D:x=>.03+.115*sm(.12,.85,Math.abs(x)),W:1.15,N:10,A:.08,sw:'out',cover:1},
            repartida_longa:{D:x=>.02+.135*sm(.05,.6,Math.abs(x)),W:1.12,N:10,A:.08,sw:'out',cover:1},cascata:{D:x=>.07+.05*(1-Math.abs(x)),N:9,A:.22,cover:1},
            mechas_rosto:{D:()=>.03,N:12,A:.1,x:'facelocks',cover:1},pontas_curvas:{D:()=>.046,N:16,A:.04,x:'hemroll'},degraus:{D:x=>.02+.012*Math.round((1-Math.abs(x))*3),N:16,A:.05},
            zigue_zague:{D:()=>.042,N:12,A:.55},franjinha_lado:{D:x=>.012+.02*sm(-1,1,x*hsd),N:14,A:.08,sw:hsd*.15},duas_mechas:{D:()=>.02,N:12,A:.1,x:'twolocks'},grossa:{D:()=>.056,N:20,A:.03,thick:1}}[fv];
        if(FR){const W=FR.W||.92,NU=44,NVf=FR.cover?12:8,a2x=a=>-a/W,yR=a=>hy+s(.084)-s(.026)*sm(.3,.95,Math.abs(a)),eyeZ=a=>!FR.cover&&Math.abs(a)<.72&&!(FR.side&&a2x(a)*hsd>.45);
            const yH=a=>{const x=a2x(a),edge=sm(0,.2,W-Math.abs(a));let d=s(FR.D(x))*edge;if(FR.N&&FR.A)d*=1-FR.A+FR.A*2*Math.pow(1-Math.abs(Math.sin(a*FR.N*1.6/W)),2.2);let y=yR(a)-d;if(eyeZ(a))y=Math.max(y,hy+s(.019));if(FR.cover&&Math.abs(a)<.26)y=Math.max(y,ey+s(.012)+s(.03)*sm(.26,0,Math.abs(a)));return y;};// as franjas que cobrem o rosto se abrem em volta do nariz
            const fp=(a,v,ins)=>{const x=a2x(a),swp=FR.sw==='out'?Math.sign(x)*.18:FR.sw||0,a2=a-swp*v*v*W*.6,y=yR(a)+(yH(a)-yR(a))*v,rh=headR(Math.PI/2+a2,y)||s(.02);
                const cov=FR.cover?s(.009)*sm(hy+s(.035),hy+s(.005),y):0,r=rh+cov+(FR.thick&&!ins?s(.004):0)+(ins?s(.001):s(.0025)+s(.005)*Math.min(1,v*1.6)+(FR.wv?s(.003)*Math.sin(x*9):0)+s(.0012)*Math.cos(a*(FR.N||12)*1.6/W)*v),ph=Math.PI/2+a2;return [Math.cos(ph)*r,y,Math.sin(ph)*r];};
            const skip=(a,v)=>gemAt==='forehead'&&Math.abs(Math.sin(a))*s(.075)<s(.021)&&yR(a)+(yH(a)-yR(a))*v<hy+s(.07);
            if(FR.D(0)>0||FR.D(.6)>0||FR.D(-.6)>0)for(let i=0;i<NU;i++)for(let j=0;j<NVf;j++){const a0=-W+2*W*i/NU,a1=-W+2*W*(i+1)/NU;if(skip((a0+a1)/2,(j+.5)/NVf))continue;
                const q=[fp(a0,j/NVf),fp(a1,j/NVf),fp(a1,(j+1)/NVf),fp(a0,(j+1)/NVf)],qi=[fp(a0,j/NVf,1),fp(a1,j/NVf,1),fp(a1,(j+1)/NVf,1),fp(a0,(j+1)/NVf,1)],cc=q.reduce((u,p)=>V3.add(u,V3.mul(p,.25)),[0,0,0]);
                const cl=shade(fr1,.04*Math.cos((a0+a1)*(FR.N||12)*.8/W)-.05*j/NVf);face(Hm,[0,cc[1],0],q,cl);face(Hm,V3.mul(cc,3),qi,shade(fr1,-.26));
                if(j===NVf-1)face(Hm,[cc[0],cc[1]+s(1),cc[2]],[q[2],q[3],qi[3],qi[2]],shade(fr1,-.12));}
            const fl=(pts,rs,cl)=>tube(Hm,pts.map((p,k)=>[p[0],p[1],p[2],s(rs[k])]),8,(p,f)=>shade(cl||fr1,.05-.06*f),{});
            const fz=(x,y,k)=>{const ph=Math.atan2(s(.075),x),r=headR(Math.PI/2-Math.asin(Math.max(-1,Math.min(1,x/s(.07)))),y);return r*Math.sin(Math.PI/2-Math.asin(Math.max(-1,Math.min(1,x/s(.07)))))+s(k||0);};
            switch(FR.x){
                case 'lock':{const x0=hsd*s(.012);fl([[x0,hy+s(.075),fz(x0,hy+s(.075),.002)],[x0+hsd*s(.012),hy+s(.05),fz(x0+hsd*s(.012),hy+s(.05),.007)],[x0+hsd*s(.03),hy+s(.03),fz(x0+hsd*s(.03),hy+s(.03),.008)],[x0+hsd*s(.05),hy+s(.005),fz(x0+hsd*s(.05),hy+s(.005),.007)],[x0+hsd*s(.056),hy-s(.03),fz(x0+hsd*s(.056),hy-s(.03),.01)]],[.008,.011,.01,.007,.0015]);}break;
                case 'roll':{const pts=[];for(let k=0;k<=16;k++){const a=-.85+1.7*k/16,y=hy+s(.06)+s(.006)*Math.cos(a*2),ph=Math.PI/2+a,r=headR(ph,y)+s(.005)+s(.004)*Math.cos(a*.9);pts.push([Math.cos(ph)*r,y,Math.sin(ph)*r,s(.011)*(.45+.55*Math.cos(a*1.6))]);}tube(Hm,pts,10,(p,f)=>shade(fr1,.06*Math.cos(f*TAU*2)),{});}break;
                case 'curls':for(let k=0;k<11;k++){const a=-.8+1.6*k/10,y=yH(a)+s(.006)+s(.004)*(k%2),ph=Math.PI/2+a,r=headR(ph,y)+s(.009);ell(Hm,[Math.cos(ph)*r,y,Math.sin(ph)*r],s(.0115),s(.011),s(.008),shade(fr1,k%2?.05:-.03),0,{lat:5,lon:8});}break;
                case 'spikes':for(let k=0;k<6;k++){const a=-.7+1.4*k/5,y=yR(a)-s(.02),ph=Math.PI/2+a,r=headR(ph,y)+s(.006),b=[Math.cos(ph)*r,y,Math.sin(ph)*r],out=[Math.cos(ph),0,Math.sin(ph)],ln=s(.03-.006*Math.abs(k-2.5)/2.5);
                    fl([b,V3.add(b,[out[0]*s(.004)+a*s(.004),-ln*.5,out[2]*s(.004)]),V3.add(b,[out[0]*s(.003)+a*s(.008),-ln,out[2]*s(.003)])],[.0065,.0045,.0006]);}break;
                case 'facelocks':[-.42,-.14,.16,.44].forEach((a,k)=>{const ln=[.1,.075,.085,.11][k],pts=[];for(let j=0;j<=6;j++){const v=j/6,y=hy+s(.07)-s(ln)*v,a2=a+(a>0?.08:-.08)*v*v,ph=Math.PI/2+a2,r=headR(ph,y)+s(.004)+s(.01)*sm(hy+s(.035),hy+s(.0),y);pts.push([Math.cos(ph)*r,y,Math.sin(ph)*r]);}
                    fl(pts,[.008,.009,.009,.008,.007,.005,.001]);});break;
                case 'hemroll':{const pts=[];for(let k=0;k<=20;k++){const a=-W*.92+W*1.84*k/20,y=yH(a)+s(.004),ph=Math.PI/2+a,r=headR(ph,y)+s(.007);pts.push([Math.cos(ph)*r,y,Math.sin(ph)*r,s(.0055)*(.4+.6*Math.cos(a/W*1.4))]);}tube(Hm,pts,8,()=>shade(fr1,-.06),{});}break;
                case 'twolocks':[-1,1].forEach(e=>{const pts=[];for(let j=0;j<=7;j++){const v=j/7,y=hy+s(.06)-s(.15)*v,a=-e*(.55+.42*sm(0,.5,v)),ph=Math.PI/2+a,r=(headR(ph,Math.max(y,HY[0][0]+s(.01)))||s(.03))+s(.006)+s(.008)*v;pts.push([Math.cos(ph)*r,y,Math.sin(ph)*r]);}fl(pts,[.008,.0095,.0095,.009,.008,.007,.005,.001]);});break;
                case 'curl':{const c=[hsd*s(.01),hy+s(.04)],pts=[];for(let k=0;k<=30;k++){const a=k/30*TAU*1.5,r=s(.012)*(1-k/45),x=c[0]+Math.cos(a)*r*hsd,y=c[1]-s(.012)+Math.sin(a)*r-s(.004)*k/30;pts.push([x,y,fz(x,y,.007+.003*k/30),s(.006)*(1-k/45)]);}
                    tube(Hm,[[c[0]-hsd*s(.004),hy+s(.075),fz(c[0],hy+s(.075),.003),s(.006)],[c[0],hy+s(.055),fz(c[0],hy+s(.055),.006),s(.005)]].concat(pts),6,()=>fr1,{});}break;}}
        // ---------------- pedra: pérola em cabochão, em qualquer ponto do corpo
        const so={stoneColor:gemC},gs=s(.026),LS=sd>0?'L':'R',nrm=V3.norm;
        if(gemAt==='forehead'){const y=hy+s(.045);setStone(Hm,'pearl',so,[0,y,HS.z(0,y)+s(.008)],nrm([0,.35,1]),gs*.62);}
        else if(gemAt==='eye'){const ex=sd*s(.03);setStone(Hm,'pearl',so,[ex,ey,HS.z(ex,ey)+s(.004)],nrm([sd*.25,0,1]),gs*.62);}
        else if(gemAt==='nose'){const q=[0,nY+s(.012)+ND[1]*NL*.3+s(.009),nz-s(.012)+ND[2]*(NL+s(.012))*.3];q[1]+=s(.006);setStone(Hm,'pearl',so,q,nrm([0,1,.35]),gs*.34);}
        else if(gemAt==='cheek'){const x=sd*s(.04),y=hy-s(.03);setStone(Hm,'pearl',so,[x,y,HS.z(x,y)+s(.003)],nrm([sd*.55,0,1]),gs*.42);}
        else if(gemAt==='chest'){const y=SY-s(.04);setStone(B,'pearl',so,[0,y,zT(0,y)+s(.006)],[0,.1,1],gs*.72);}
        else if(gemAt==='navel'){const y=bodyY+s(.01);setStone(B,'pearl',so,[0,y,zT(0,y)+s(.004)],[0,0,1],gs*.62);}
        else if(gemAt==='back'){const y=(SY+bodyY)/2;setStone(B,'pearl',so,[0,y,zT(0,y,true)-s(.004)],[0,0,-1],gs*.85);}
        else if(gemAt==='nape')setStone(B,'pearl',so,[0,neckY+s(.006),-s(.013)],[0,.2,-1],gs*.48);
        else if(gemAt==='shoulder'){const S=AR[LS].S,E=AR[LS].E,q=V3.add(S,V3.mul(V3.sub(E,S),.12));setStone(P['arm'+LS],'pearl',so,[q[0]+sd*s(.017),q[1]+s(.006),q[2]],nrm([sd,.35,0]),gs*.6);}
        else if(gemAt==='arm'){const S=AR[LS].S,E=AR[LS].E,q=V3.add(S,V3.mul(V3.sub(E,S),.55));setStone(P['arm'+LS],'pearl',so,[q[0]+sd*s(.016),q[1],q[2]],[sd,0,0],gs*.48);}
        else if(gemAt==='palm'||gemAt==='handback'){const E=AR[LS].E,F=AR[LS].F,d=nrm(V3.sub(F,E)),hc=V3.add(F,V3.mul(d,s(.026))),k=gemAt==='palm'?-1:1;setStone(P['fore'+LS],'pearl',so,[hc[0]+k*sd*s(.008),hc[1],hc[2]],[k*sd,0,0],gs*.42);}
        else if(gemAt==='hip'){setStone(Hp,'pearl',so,[sd*s(.059),hipY-s(.005),s(.006)],nrm([sd,0,.25]),gs*.6);}
        else if(gemAt==='thigh'){const p=samp(LIMB[LS].TH,.4);setStone(P['leg'+LS],'pearl',so,[p[0],p[1],p[2]+p[3]+s(.006)],[0,0,1],gs*.55);}
        else if(gemAt==='knee'){const K=LIMB[LS].K;setStone(P['shin'+LS],'pearl',so,[K[0],K[1]-s(.004),K[2]+s(.022)],[0,0,1],gs*.46);}
        else if(gemAt==='shin'){const p=samp(LIMB[LS].SH,.4);setStone(P['shin'+LS],'pearl',so,[p[0],p[1],p[2]+p[3]+s(.005)],[0,0,1],gs*.42);}
        else{const p=samp(LIMB[LS].FT,.3);setStone(P['foot'+LS],'pearl',so,[p[0],p[1]+p[3]+s(.004),p[2]],nrm([0,1,.6]),gs*.38);}
        Object.keys(P).forEach(k=>smoothNormals(P[k],k==='hips'?55:40));
        Object.keys(P).forEach(k=>{const d=P[k].data;for(let i=0;i<d.length;i+=10)if(Math.abs(d[i+6]-skin[0])+Math.abs(d[i+7]-skin[1])+Math.abs(d[i+8]-skin[2])<.02)d[i+9]=Math.max(d[i+9],.14);});// a pele das Pérolas tem um brilho perolado
        const parts=RB.parts,WPN=RB.wpn||[];Object.keys(parts).forEach(n=>{if(WPN.includes(n))return;if(!P[n])delete parts[n];else{parts[n].data=P[n].data;parts[n].stones=P[n].stones||[];}});
        if(P.skirt.data.length)parts.skirt={data:P.skirt.data,pivot:[0,y0,0],parent:'hips',stones:[]};
        // roupas que podem ficar translúcidas ficam em partes próprias (o renderizador desenha partes com alpha depois, com mistura)
        [['top','body',tAl],['topH','hips',tAl],['waistB','body',wAl]].forEach(([k,par,al])=>{if(P[k].data.length){parts[k]={data:P[k].data,pivot:pv(par).slice(),parent:par,stones:[]};if(al<1)parts[k].alpha=al;}});
        if(parts.skirt&&wAl<1)parts.skirt.alpha=wAl;
        let GSP=null;['body','head','hips','armL','armR','foreL','foreR','legL','legR','shinL','shinR','footL','footR'].some(n=>{const st=parts[n]&&parts[n].stones[0];if(st){GSP=[n,st.p.slice(),st.n.slice()];return true;}return false;});
        const PTS=RB.pts;['W','W2','SH','WT','BALL'].forEach(k=>delete PTS[k]);PTS.H=['head',[0,hy,s(.07)]];PTS.C=['body',[0,SY-s(.05),s(.05)]];for(const k in PTS)if(!parts[PTS[k][0]])delete PTS[k];
        const toHex=c=>'#'+c.map(v=>Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join('');
        const pieces={hair:hv,fringe:fv,torso:tv,waist:wv,shoulder:shv,legs:lgv,shoes:sov},colors={};Object.keys(C).forEach(k=>colors[k]=C[k].map(toHex));
        return Object.assign(RB,{caste:'pearl',pearl:true,variant:vk,variantName:V.n,smoke:skin,hairVar:hv,hair:PEARL_HAIR[hv],pieces,pieceNames:Object.fromEntries(Object.entries(pieces).map(([k,v])=>[k,PEARL_SLOTS[k][v]])),
            outfit:tv,personality:pers,personalityName:PEARL_PERS[pers],gemAt,gemSide:sd,gemCol:gemC,gemPal:gp,gemSpot:GSP,pts:PTS,first:!!o.first,
            custom:Object.assign({variant:vk,torsoAlpha:tAl,waistAlpha:wAl,color:o.color||null,skinColor:toHex(skin),eyeColor:toHex(eyeC),gemColor:toHex(gemC),gemPal:gp,personality:pers,gemAt,gemSide:sd,colors},pieces),
            clips:RB.clips.filter(k=>!['powerup','summon','swingH','swingV','slam','chargeH','spindash','slide','stomp','leappunch','flykick','runpunch','headbutt'].includes(k)).concat(['run','pearlBow','pearlDance'])});}
    // Almofada onde a gem da Pérola repousa ao lado do trono (antes de ser despertada): banquinho de cristal, almofada fofa com debrum e borlas
    function pearlCushion(o){o=o||{};const mb=mesh(),c1=o.color?hex(o.color):hex('#7c5cc4'),c2=o.color2?hex(o.color2):shade(c1,.25),g=o.gold?hex(o.gold):[.92,.8,.52],SH=.5;
        mb.prism(0,0,0,.2,.26,SH*.12,8,shade(c2,-.1),.05,{rot:Math.PI/8});mb.prism(0,SH*.12,0,.12,.14,SH*.76,8,c2,.08,{rot:Math.PI/8});mb.prism(0,SH*.88,0,.27,.2,SH*.12,8,shade(c2,-.05),.05,{rot:Math.PI/8});
        const y0=SH+.06,sq=(a,r)=>{const c=Math.cos(a),sn=Math.sin(a),k=1/Math.pow(Math.pow(Math.abs(c),4)+Math.pow(Math.abs(sn),4),.25);return [c*r*k,sn*r*k];};
        const NU=40,NV=10,pt=(i,j)=>{const a=i/NU*Math.PI*2,v=j/NV,ph=v*Math.PI,rr=Math.sin(ph),[x,z]=sq(a,.3*Math.pow(rr,.55)),bul=1-.25*Math.pow(Math.abs(Math.sin(a*2)),2)*0;return [x,y0+Math.cos(ph)*.075*(1-.35*Math.pow(1-rr,2))*(.7+.3*Math.cos(a*4)*0)+(v>.5?0:0)-.0*(1-rr),z];};
        for(let i=0;i<NU;i++)for(let j=0;j<NV;j++){const q=[pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1)],cc=[0,y0,0];const m=q.reduce((u,p)=>[u[0]+p[0]/4,u[1]+p[1]/4,u[2]+p[2]/4],[0,0,0]),n=V3.cross(V3.sub(q[1],q[0]),V3.sub(q[2],q[0])),out=V3.sub(m,cc),Q=V3.dot3(n,out)>0?q.slice().reverse():q;mb.quad(Q[0],Q[1],Q[2],Q[3],shade(c1,.05*Math.cos(i*.5)-.06*Math.abs(j/NV-.5)),0);}
        const rim=[];for(let i=0;i<=NU;i++){const [x,z]=sq(i/NU*Math.PI*2,.3);rim.push([x,y0,z,.012]);}tube(mb,rim,6,()=>g,{e:.2});
        ell(mb,[0,y0+.068,0],.025,.012,.025,shade(c1,-.15),0,{lat:4,lon:8});
        [0,1,2,3].forEach(k=>{const a=Math.PI/4+k*Math.PI/2,[x,z]=sq(a,.3);tube(mb,[[x,y0,z,.01],[x*1.06,y0-.05,z*1.06,.008]],6,()=>g,{});ell(mb,[x*1.07,y0-.07,z*1.07],.018,.03,.018,g,.15,{lat:5,lon:8});});
        smoothNormals(mb,50);return mb;}
    // opções da tela de customização (o jogo monta a interface a partir daqui): encaixes de peças (cada uma com 2 cores), paletas da gem, personalidade e lugar da gem
    const PEARL_CUSTOM={variants:Object.fromEntries(Object.entries(PEARL_VAR).map(([k,v])=>[k,v.n])),slots:{hair:'cabelo',fringe:'franja',shoulder:'ombros',torso:'tronco',waist:'cintura',legs:'pernas',shoes:'sapatos'},
        alpha:{torsoAlpha:'opacidade da roupa de tronco',waistAlpha:'opacidade da roupa de cintura',min:.15,max:1},
        pieces:PEARL_SLOTS,gemPal:Object.fromEntries(Object.entries(PEARL_GEMPAL).map(([k,v])=>[k,{n:v.n,c:v.c}])),personality:PEARL_PERS,
        gemAt:{forehead:'testa',eye:'olho',nose:'nariz',cheek:'bochecha',chest:'peito',navel:'umbigo',back:'costas',nape:'nuca',shoulder:'ombro',arm:'braço',palm:'palma da mão',handback:'costas da mão',hip:'quadril',thigh:'coxa',knee:'joelho',shin:'canela',foot:'pé'},
        colors:['skinColor','eyeColor','gemColor','hairColor','hairColor2','fringeColor','fringeColor2','torsoColor','torsoColor2','waistColor','waistColor2','shoulderColor','shoulderColor2','legsColor','legsColor2','shoesColor','shoesColor2']};
    // Pérola: postura e jeito de andar vêm da personalidade; passos cruzados na ponta dos pés; reverência e pirueta
    function pearlPose(rig,clip,t,o){o=o||{};const H=rig.H,Q=(P,k,v)=>{P[k]=Object.assign({},P[k]||{},v);},ez=ez0,pers=rig.personality;
        if(rig.clips&&!rig.clips.includes(clip)&&!['hurt','hurtHeavy','flinch','flinchHeavy'].includes(clip))clip='idle';
        const skirt=(P,lean,ax,az,w)=>{if(!rig.parts.skirt)return;const h=P.hips||{};P.skirt={rx:-(h.rx||0)*.7+lean+ax*Math.sin(w*2+.6),rz:-(h.rz||0)*.7+az*Math.sin(w+.9),ry:-(h.ry||0)*.4};};
        const arm=(P,L,a,f)=>{const m=L==='R'?-1:1;P['arm'+L]={rx:a[0],rz:m*a[1],ry:m*(a[2]||0)};P['fore'+L]={rx:f[0],ry:m*(f[1]||0),rz:m*(f[2]||0)};};
        const stance=(P,k,w)=>{const b=Math.sin(t*1.3)*k;
            if(pers==='serena'){arm(P,'L',[-.13,-.23,-1.03],[-.47,.37]);arm(P,'R',[-.13,-.23,-1.03],[-.47,.37]);}
            else if(pers==='formal'){arm(P,'L',[.42,-.16,-.41],[-.71,-.99]);arm(P,'R',[.42,-.16,-.41],[-.71,-.99]);Q(P,'head',{rx:-.06});}
            else if(pers==='timida'){arm(P,'R',[-.2,-.22,-1.2],[-1.75,0]);arm(P,'L',[.05,.06+.02*b,0],[-.35,.3]);Q(P,'head',{rx:.16,rz:-.08});}
            else if(pers==='orgulhosa'){arm(P,'L',[.8,-.19,-1.37],[-1.52,-.1]);arm(P,'R',[.8,-.19,-1.37],[-1.52,-.1]);Q(P,'head',{rx:-.16});Q(P,'body',{rx:-.04});}
            else{arm(P,'L',[.05+.04*b,.5+.06*b,0],[-.35,.4]);arm(P,'R',[.05+.04*b,.5+.06*b,0],[-.35,.4]);Q(P,'head',{rz:.07*Math.sin(t*1.1)});}};
        if(clip==='pearlBow'){// reverência: um pé atrás, joelhos dobrados, tronco e cabeça inclinados, braços abertos para baixo
            const L=2.4,u=(t%L)/L,k=ez(u/.35)*(1-ez((u-.7)/.3)),P=quartzPose(rig,'idle',t,o);
            arm(P,'L',[.1-.3*k,.15+.35*k,0],[-.3,.3]);arm(P,'R',[.1-.3*k,.15+.35*k,0],[-.3,.3]);
            P.legL={rx:-.25*k};P.shinL={rx:.5*k};P.footL={rx:-.25*k};P.legR={rx:.35*k,ry:-.2*k};P.shinR={rx:.6*k};P.footR={rx:.5*k};
            P.hips={t:[0,-H*.04*k,0]};P.body={rx:.45*k};P.head={rx:.3*k};skirt(P,-.2*k,.02,.02,t*2);return P;}
        if(clip==='pearlDance'){// pirueta e arabesque: gira na ponta de um pé, a outra perna estendida para trás
            const L=4,u=(t%L)/L,sp=ez(u/.45),ar=ez((u-.5)/.15)*(1-ez((u-.88)/.12)),P=quartzPose(rig,'idle',t,o),up=Math.sin(Math.PI*Math.min(1,u/.45))*(1-ar);
            P.hips={t:[0,H*.03*(up+ar),0],ry:sp*TAU,rx:.0};
            arm(P,'L',[-2.6*up-1.45*ar,.25*up+.15*ar,0],[-.4*up,0]);arm(P,'R',[-2.6*up-.2*ar,.25*up+1.35*ar,0],[-.4*up-.2*ar,0]);
            P.legL={rx:-.04*up};P.shinL={};P.footL={rx:.95*(up+ar)};P.legR={rx:.25*up+1.15*ar,rz:-.05*up};P.shinR={rx:1.1*up+.05*ar};P.footR={rx:.9*(up+ar)};
            P.body={rx:-.05*up+.55*ar};P.head={rx:-.25*ar-.1*up};skirt(P,-.15*ar,.06,.06,t*5);return P;}
        const P=quartzPose(rig,clip,t,o),gp=t*TAU*(o.freq||(clip==='run'?1.4:1.05));
        if(clip==='idle'){stance(P,1);// peso numa perna, a outra cruzada à frente na ponta do pé
            const sw=Math.sin(t*1.1);P.legR=Object.assign({},P.legR,{rx:-.06,rz:-.07,ry:.12});P.shinR=Object.assign({},P.shinR,{rx:.1});P.footR=Object.assign({},P.footR,{rx:.25});
            P.legL=Object.assign({},P.legL,{rz:.02});Q(P,'hips',{rz:.03+.008*sw,ry:.06});Q(P,'body',{rz:-.04-.006*sw});skirt(P,0,.008,.006,t*1.3);}
        else if(clip==='walk'||clip==='run'){const rn=clip==='run',lg={};['L','R'].forEach((sd,i)=>{const a0=(P['leg'+sd]&&P['leg'+sd].rx)||0,k0=(P['shin'+sd]&&P['shin'+sd].rx)||0,m=sd==='L'?1:-1;
                const a=Math.max(rn?-.5:-.42,Math.min(rn?.28:.26,a0*(rn?.75:.75))),k=Math.max(0,Math.min(a>0?(rn?.6:.5):.5,k0*(rn?.7:.75)));lg[sd]=a;
                P['leg'+sd]=Object.assign({},P['leg'+sd],{rx:a,rz:-m*.05,ry:m*.06});P['shin'+sd]=Object.assign({},P['shin'+sd],{rx:k});// passos cruzados: o pé pousa na linha do meio
                P['foot'+sd]=Object.assign({},P['foot'+sd],{rx:a>0?-(a+k)*.4+.35:-(a+k)*.85+.12});});// ponta do pé esticada ao levantar
            Q(P,'hips',{rz:.05*Math.sin(gp),ry:.06*Math.sin(gp)});
            if(rn||pers==='alegre'){arm(P,'L',[-.35*Math.sin(gp)*(rn?1:.6),.22,0],[-.5,.3]);arm(P,'R',[.35*Math.sin(gp)*(rn?1:.6),.22,0],[-.5,.3]);}else stance(P,.3);
            Q(P,'head',{rx:(P.head&&P.head.rx||0)+(pers==='orgulhosa'?-.05:0)});skirt(P,rn?.05:0,rn?.04:.03,rn?.035:.03,gp);if(P.skirt)P.skirt.rx+=.5*Math.max(0,lg.L,lg.R)+.4*Math.min(0,lg.L,lg.R);}
        else skirt(P,0,.02,.02,t*2);
        return P;}
    // =====================================================================
    // OBSIDIANAS — soldadas do tamanho e largura das Topázio, corpo que lembra o das Bismutos:
    // peito e ombros largos, antebraço mais grosso que o braço, punhos grandes e pernas finas em botas altas.
    // Comuns: pele cinza, jubas variadas de vidro negro riscadas por linhas laranja vivas (lava).
    // Floco de Neve: penteados em forma de floco de neve (cristal claro) e manchas brancas pelo corpo.
    // =====================================================================
    const OB_VAR={
        grafite:{n:'Obsidiana',skin:'#8b8893',hair:'#17151b',suit:'#18171c',stripe:'#3b3842',lava:'#ff8a2a',w:3},
        fumaca:{n:'Obsidiana Fumaça',skin:'#9d99a5',hair:'#1d1a22',suit:'#1c1a21',stripe:'#46424e',lava:'#ffa53a',w:2},
        noite:{n:'Obsidiana Noturna',skin:'#76737f',hair:'#0f0e13',suit:'#121116',stripe:'#34313b',lava:'#ff6a2a',w:1.5},
        ardosia:{n:'Obsidiana Ardósia',skin:'#828899',hair:'#141720',suit:'#161922',stripe:'#383e4c',lava:'#ff9636',w:1.5}};
    const SF_VAR={
        neve:{n:'Obsidiana Floco de Neve',skin:'#8a8a94',spot:'#f5f5f8',hair:'#d4d2da',suit:'#2b313b',stripe:'#46505e',w:3},
        geada:{n:'Obsidiana Geada',skin:'#7f8695',spot:'#eef3fa',hair:'#d9e0ea',suit:'#28303d',stripe:'#43506a',w:2},
        cinza:{n:'Obsidiana Cinzenta',skin:'#97959e',spot:'#fbfbfb',hair:'#c9c7cf',suit:'#30323a',stripe:'#4c4f5a',w:1.5}};
    const OB_FORGE=['espada','machado','martelo','clava','escudo','chicote','manoplas','r_espada','r_lanca','r_machado','r_martelo','r_maca','r_escudo','r_arco'];
    const OB_HAIR=['nuvem','leao','chama','cascata','rolos','coroa'],SF_HAIR=['recorte','estrela','hexagono','dendrito','tiara','duplo'];
    const OB_OUT=['collant','ombreiras','top'],OB_FACE=['serio','sorriso','bravo'];
    function obsidianRig(o){const SF=o.caste==='snowflake_obsidian',R=rng(seedOf(o.seed??0)*7+(SF?89:83));let H=o.height||heightOf(o.caste,o.seed);R();
        const VT=SF?SF_VAR:OB_VAR,vk=VT[o.variant]?o.variant:pickVar(R,VT),V=VT[vk],lum=(R()-.5)*.06,HL=SF?SF_HAIR:OB_HAIR;
        const hv=HL.includes(o.hairVar)?o.hairVar:HL[Math.floor(R()*HL.length)%HL.length],ou=OB_OUT.includes(o.outfit)?o.outfit:SF?(R()<.6?'ombreiras':OB_OUT[Math.floor(R()*3)%3]):OB_OUT[Math.floor(R()*3)%3],
            fx=OB_FACE.includes(o.face)?o.face:SF?(R()<.6?'sorriso':'serio'):(R()<.55?'bravo':OB_FACE[Math.floor(R()*3)%3]);
        const skin=shade(o.color?hex(o.color):hex(V.skin),lum),hairC=hex(V.hair),suit=hex(V.suit),stripe=hex(V.stripe),lava=hex(V.lava||'#ff8a2a'),spot=hex(V.spot||'#ffffff'),ink=mix(skin,[.04,.04,.08],.85),dc=hex(o.diamondColor||'#f1f5f9');
        const reb=SAP_REB.includes(o.weapon),armed=OB_FORGE.includes(o.weapon),lavaW=armed&&!SF;// Forja incinerante: a Obsidiana comum molda qualquer arma em lava cristalizada
        const RB=slimRig(quartzRig({caste:'quartz',seed:o.seed,height:H,weapon:armed?o.weapon:'nenhuma',swordVar:o.swordVar,outfit:'macacao',marks:false}),1.24),WPN=RB.wpn;
        const s=v=>v*H,pv=n=>RB.parts[n].pivot,hipY=pv('hips')[1],bodyY=pv('body')[1],neckY=pv('head')[1],AR=RB.armRest,S0=AR.L.S,sw=S0[0],SY=S0[1],mid=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
        const P={hips:mesh(),body:mesh(),head:mesh(),legL:mesh(),legR:mesh(),shinL:mesh(),shinR:mesh(),footL:mesh(),footR:mesh(),armL:mesh(),armR:mesh(),foreL:mesh(),foreR:mesh()};Object.values(P).forEach(m=>m.solid=true);
        const B=P.body,Hm=P.head;
        const face=(mb,C,pts,col,e)=>{const c=pts.reduce((a,p)=>V3.add(a,V3.mul(p,1/pts.length)),[0,0,0]),n=V3.cross(V3.sub(pts[1],pts[0]),V3.sub(pts[2],pts[0])),out=V3.sub(c,C);
            const q=V3.dot3(n,out)>0?pts.slice().reverse():pts;q.length===3?mb.tri(q[0],q[1],q[2],col,e||0):mb.quad(q[0],q[1],q[2],q[3],col,e||0);};
        // ---------------- tronco: peito e ombros bem largos, cintura firme (roupa por cima)
        const mido=ou==='top',TR=[[bodyY-s(.035),s(.118),s(.086)],[bodyY+s(.02),s(.122),s(.088)],[(bodyY+SY)/2,s(.15),s(.1)],[SY-s(.045),s(.18),s(.108)],[SY+s(.005),s(.178),s(.098)],[SY+s(.026),s(.16),s(.09)],[SY+s(.043),s(.12),s(.078)],[SY+s(.055),s(.074),s(.06)],[SY+s(.062),s(.051),s(.049)],[SY+s(.066),s(.026),s(.026)]];// ombros largos que fecham em curva no pescoço
        const yTop=(bodyY+SY)/2-s(.01);// top: a barriga fica de fora
        const TS=lathe(B,TR,28,k=>mido&&k<2?skin:suit);
        lathe(P.hips,[[hipY-s(.07),s(.098),s(.076)],[hipY-s(.025),s(.124),s(.088)],[hipY+s(.02),s(.126),s(.09)],[bodyY-s(.02),s(.118),s(.086)]],28,k=>suit);
        if(mido)lathe(B,[[yTop-s(.016),s(.152),s(.103)],[yTop+s(.006),s(.156),s(.105)]],28,()=>shade(suit,-.25),{top:false,bottom:false});// barra do top
        // listras laterais escuras (brilho do vidro) e o losango da Diamante num recorte em V
        [-1,1].forEach(e=>{const x0=e*s(.085),x1=e*s(.105);decal(B,TS,[[x0,mido?yTop+s(.01):bodyY-s(.02)],[x1,mido?yTop+s(.01):bodyY-s(.02)],[e*s(.13),SY-s(.02)],[e*s(.11),SY-s(.02)]],stripe,s(.003));});
        {const vy=SY+s(.02);decal(B,TS,[[-s(.05),vy],[s(.05),vy],[s(.003),SY-s(.05)],[-s(.003),SY-s(.05)]],skin,s(.004));decal(B,TS,[[0,SY-s(.012)],[s(.016),SY-s(.032)],[0,SY-s(.054)],[-s(.016),SY-s(.032)]],dc,s(.006),.12);}
        // ombreiras bufantes (Floco de Neve gosta delas)
        if(ou==='ombreiras')[-1,1].forEach(e=>{const L=e>0?'L':'R',S=AR[L].S;ell(P['arm'+L],[S[0]+e*s(.012),S[1]+s(.012),S[2]],s(.085),s(.062),s(.08),suit,0,{lat:8,lon:16});
            ell(P['arm'+L],[S[0]+e*s(.03),S[1]-s(.03),S[2]],s(.05),s(.018),s(.07),shade(suit,-.3),0,{lat:4,lon:14});});// barra da ombreira
        // ---------------- pescoço curto e grosso; cabeça pequena e redonda
        tube(B,[[0,neckY-s(.02),0,s(.045)],[0,neckY+s(.04),0,s(.042)]],12,()=>skin,{});
        const hy=neckY+s(.075),HS=lathe(Hm,[[hy-s(.075),s(.02),s(.024)],[hy-s(.066),s(.048),s(.048)],[hy-s(.04),s(.064),s(.062)],[hy,s(.069),s(.067)],[hy+s(.04),s(.064),s(.063)],[hy+s(.066),s(.045),s(.046)],[hy+s(.078),s(.015),s(.016)],[hy+s(.08),0,0]],18,()=>skin);
        const ey=hy+s(.01);
        [-1,1].forEach(e=>{const ex=e*s(.026),z=HS.z(ex,ey),wink=fx==='sorriso'&&e<0&&R()<.5;
            if(wink)decal(Hm,HS,[[ex-s(.014),ey+s(.002)],[ex+s(.014),ey+s(.002)],[ex+s(.012),ey-s(.004)],[ex-s(.012),ey-s(.004)]],ink,s(.004));
            else{ell(Hm,[ex,ey,z-s(.004)],s(.013),s(.015),s(.008),mix(skin,[1,1,1],.88),0,{lat:4,lon:10});ell(Hm,[ex+e*s(.002),ey-s(.001),z+s(.002)],s(.006),s(.008),s(.004),ink,0,{lat:3,lon:8});}
            const tilt=fx==='bravo'?.009:fx==='serio'?.004:-.002;// sobrancelhas: franzidas (brava) ou soltas
            decal(Hm,HS,[[ex-e*s(.017),ey+s(.022)-tilt*s(1)*0-s(tilt)],[ex+e*s(.016),ey+s(.024)+s(tilt)],[ex+e*s(.016),ey+s(.017)+s(tilt)],[ex-e*s(.017),ey+s(.015)-s(tilt)]].map(p=>e>0?p:[p[0],p[1]]),ink,s(.006));});
        {const my=hy-s(.038),mw=s(.02);
            if(fx==='sorriso'){decal(Hm,HS,[[-mw*1.3,my+s(.008)],[mw*1.3,my+s(.01)],[mw*.7,my-s(.008)],[-mw*.8,my-s(.007)]],shade(ink,.08),s(.004));decal(Hm,HS,[[-mw*1.05,my+s(.007)],[mw*1.05,my+s(.009)],[mw*.8,my+s(.001)],[-mw*.85,my+s(.001)]],mix(skin,[1,1,1],.92),s(.0048));}
            else decal(Hm,HS,[[-mw,my-s(.004)],[0,my+s(.003)],[mw,my-s(.004)],[0,my]],ink,s(.004));}// boca fechada em arco (cara fechada)
        // ---------------- braços: ombro em bola, braço médio, antebraço mais grosso, punho grande; munhequeira escura
        [-1,1].forEach(e=>{const L=e>0?'L':'R',S=AR[L].S,E=AR[L].E,F=AR[L].F;
            if(ou!=='ombreiras')ell(P['arm'+L],[S[0]+e*s(.006),S[1]+s(.006),S[2]],s(.066),s(.06),s(.062),skin,0,{lat:10,lon:18});
            const b1=mid(S,E,.45);tube(P['arm'+L],[[S[0],S[1],S[2],s(.056)],[b1[0],b1[1],b1[2]+s(.006),s(.058)],[E[0],E[1],E[2],s(.05)]],20,()=>skin,{});
            const f1=mid(E,F,.45),f2=mid(E,F,.8);tube(P['fore'+L],[[E[0],E[1]-s(.01),E[2],s(.052)],[f1[0],f1[1],f1[2]+s(.004),s(.074)],[f2[0],f2[1],f2[2],s(.07)],[F[0],F[1]+s(.03),F[2],s(.055)]],22,()=>skin,{});
            tube(P['fore'+L],[[f2[0],f2[1]+s(.02),f2[2],s(.075)],[f2[0],f2[1]-s(.016),f2[2],s(.073)]],22,()=>suit,{round0:false,round1:false});// munhequeira
            const hc=[F[0],F[1]-s(.012),F[2]+s(.006)];ell(P['fore'+L],hc,s(.06),s(.064),s(.06),shade(skin,-.02),0,{lat:10,lon:16});
            [-1,0,1].forEach(k=>ell(P['fore'+L],[hc[0]-e*s(.01),hc[1]-s(.03),hc[2]+s(.04)+k*0,s(.016)].slice(0,3).map((v,i)=>i===2?hc[2]+s(.045):i===0?hc[0]+k*s(.022):v),s(.014),s(.016),s(.016),shade(skin,-.05),0,{lat:4,lon:8}));});// nós dos dedos
        // ---------------- pernas finas (coxa cinza) e botas altas até o joelho
        [-1,1].forEach(e=>{const L=e>0?'L':'R',Hp=pv('leg'+L),K=pv('shin'+L),A=pv('foot'+L),m1=mid(Hp,K,.4);
            tube(P['leg'+L],[[Hp[0],Hp[1]+s(.02),Hp[2],s(.07)],[m1[0],m1[1],m1[2],s(.06)],[K[0],K[1]+s(.01),K[2],s(.046)]],20,()=>skin,{});
            const k1=mid(K,A,.5);tube(P['shin'+L],[[K[0],K[1]+s(.012),K[2],s(.056)],[k1[0],k1[1],k1[2]+s(.004),s(.058)],[A[0],A[1]+s(.03),A[2],s(.054)],[A[0],A[1],A[2],s(.052)]],20,()=>suit,{});
            tube(P['shin'+L],[[K[0]+e*s(.018),K[1]-s(.005),K[2]+s(.046),s(.008)],[k1[0]+e*s(.018),k1[1],k1[2]+s(.05),s(.008)],[A[0]+e*s(.016),A[1]+s(.03),A[2]+s(.046),s(.006)]],6,()=>shade(stripe,.15),{});// brilho da bota
            ell(P['foot'+L],[A[0],A[1]-s(.028),A[2]+s(.03)],s(.056),s(.038),s(.092),suit,0,{lat:6,lon:12});});
        // ---------------- cabelo
        const HC=[0,hy+s(.012),-s(.012)];
        if(!SF){// jubas de vidro negro com linhas de lava (laranja vivo, brilhando)
            ell(Hm,[0,hy+s(.022),-s(.014)],s(.074),s(.072),s(.074),hairC,0,{lat:10,lon:16});// base rente
            const lobe=(c,r,lines)=>{ell(Hm,c,r[0],r[1],r[2],hairC,0,{lat:9,lon:14});if(!lines)return;const n=V3.norm(V3.add(V3.norm(V3.sub(c,HC)),[0,.15,1.1])),[u,v]=basis(n),tw=R()*TAU,turns=1.6+R()*.6,dir=R()<.5?1:-1;// espiral virada para a frente (visível)
                const pts=[];for(let i=0;i<=26;i++){const th=tw+dir*i/26*turns*TAU,rho=.15+.85*i/26*.92,d=V3.norm(V3.add(V3.mul(n,Math.cos(rho)),V3.add(V3.mul(u,Math.cos(th)*Math.sin(rho)),V3.mul(v,Math.sin(th)*Math.sin(rho)))));
                    pts.push([c[0]+d[0]*r[0]*1.012,c[1]+d[1]*r[1]*1.012,c[2]+d[2]*r[2]*1.012,s(.0062)]);}
                tube(Hm,pts,5,()=>lava,{sub:2,flat:.3,e:1});pts.slice(-1).forEach(q=>ell(Hm,q.slice(0,3),s(.006),s(.006),s(.006),lava,1,{lat:3,lon:6}));};
            const spike=(a,el,len,r0,curl)=>{const d=[Math.sin(a)*Math.cos(el),Math.sin(el),Math.cos(a)*Math.cos(el)],p0=V3.add(HC,V3.mul(d,s(.06))),p1=V3.add(p0,V3.mul(d,len*.5)),p2=V3.add(p0,V3.add(V3.mul(d,len),[0,-curl,0]));
                tube(Hm,[[...p0,r0],[...p1,r0*.8],[...p2,r0*.05]],10,()=>hairC,{});tube(Hm,[[...V3.add(p0,[0,r0*.8,0]),s(.006)],[...V3.add(p1,[0,r0*.66,0]),s(.0055)],[...V3.add(p2,[0,r0*.12,0]),s(.002)]],5,()=>lava,{sub:3,e:1});};
            const L=(x,y,z,r)=>lobe(V3.add(HC,[s(x*1.45),s(y*1.35),s(z*1.25)]),[s(r*1.45),s(r*1.38),s(r*1.4)],true);
            if(hv==='nuvem'){L(0,.1,-.03,.085);[-1,1].forEach(e=>{L(e*.1,.06,-.04,.08);L(e*.12,-.04,-.05,.074);L(e*.075,-.1,-.06,.066);});L(0,.02,-.1,.09);[-1,1].forEach(e=>L(e*.06,-.06,-.1,.07));}
            else if(hv==='leao'){for(let i=0;i<15;i++){const a=Math.PI*(-.68+1.36*i/14)+Math.PI,el=-.45+.9*((i*.618)%1);spike(a,el,s(.17+R()*.06),s(.05),s(.04));}
                for(let i=0;i<9;i++){const a=Math.PI*(-.6+1.2*i/8)+Math.PI;spike(a,.9+.25*Math.sin(i*2.1),s(.14),s(.045),s(.03));}L(0,.03,-.06,.07);}
            else if(hv==='chama'){[-1,0,1].forEach(e=>{const c=V3.add(HC,[s(e*.06),s(.05),-s(.04)]);tube(Hm,[[c[0],c[1],c[2],s(.06)],[c[0]+s(e*.02),c[1]+s(.08),c[2]-s(.02),s(.045)],[c[0]+s(e*.035),c[1]+s(.16+(e?0:.05)),c[2]-s(.035),s(.004)]],14,()=>hairC,{});
                    tube(Hm,[[c[0],c[1]+s(.02),c[2]+s(.055),s(.004)],[c[0]+s(e*.02),c[1]+s(.08),c[2]+s(.03),s(.004)],[c[0]+s(e*.035),c[1]+s(.15+(e?0:.05)),c[2]-s(.03),s(.002)]],5,()=>lava,{sub:3,e:1});});
                [-1,1].forEach(e=>{L(e*.1,0,-.04,.07);L(e*.08,-.08,-.07,.062);});L(0,-.02,-.1,.08);}
            else if(hv==='cascata'){L(0,.08,-.04,.08);[-1,1].forEach(e=>L(e*.095,.03,-.05,.072));for(let k=0;k<4;k++)[-1,1].forEach(e=>L(e*(.05+.015*k),-.05-k*.07,-.11-.012*k,.068-.006*k));}
            else if(hv==='rolos'){for(let k=0;k<3;k++){const y=.08-k*.075,rr=.075+.012*k,pts=[];for(let i=0;i<=16;i++){const a=Math.PI*(.25+1.5*i/16)+Math.PI*.0;pts.push([Math.sin(a+Math.PI)*s(rr)*-1,0,0]);}
                    const ring=[];for(let i=0;i<=18;i++){const a=Math.PI*(-.58+1.16*i/18);ring.push([HC[0]+Math.sin(a)*s(rr),HC[1]+s(y),HC[2]-Math.cos(a)*s(rr)*1.02,s(.04)]);}
                    tube(Hm,ring,12,()=>hairC,{});tube(Hm,ring.map(q=>[q[0]+(q[0]-HC[0])*.55,q[1]+s(.004),q[2]+(q[2]-HC[2])*.55,s(.006)]),5,()=>lava,{sub:2,e:1});}
                L(0,.1,-.02,.07);}
            else{// coroa: bloco alto arredondado com faixas de lava em degraus
                lobe(V3.add(HC,[0,s(.07),-s(.03)]),[s(.1),s(.11),s(.095)],false);[-1,1].forEach(e=>lobe(V3.add(HC,[e*s(.09),-s(.03),-s(.04)]),[s(.06),s(.08),s(.07)],true));
                for(let k=0;k<3;k++){const dy=.03+k*.05,f=Math.sqrt(Math.max(.15,1-Math.pow((dy-.07)/.11,2))),y=HC[1]+s(dy),ring=[];
                    for(let i=0;i<=20;i++){const a=Math.PI*(-.62+1.24*i/20);ring.push([HC[0]+Math.sin(a)*s(.1)*f*1.03,y+(i%5===0?s(.01):0),HC[2]-s(.03)-Math.cos(a)*s(.095)*f*1.03,s(.006)]);}
                    tube(Hm,ring,5,()=>lava,{sub:2,e:1});}}}
        else{// Floco de Neve: placa de cristal claro atrás da cabeça com o contorno de um floco de neve
            const z0=-s(.03),z1=-s(.005),hcF=[0,hy+s(.006)],Rf=s(.17),rim=shade(hairC,-.16),hi=mix(hairC,[1,1,1],.4);
            const plate=(rf,zA,zB,col,rot)=>{const N=144,pts=[];for(let i=0;i<N;i++){const a=i/N*TAU,r=rf(a+(rot||0));pts.push([hcF[0]+Math.cos(a)*r,hcF[1]+Math.sin(a)*r]);}
                const C0=[hcF[0],hcF[1],zA],C1=[hcF[0],hcF[1],zB];for(let i=0;i<N;i++){const p=pts[i],q=pts[(i+1)%N];
                    face(Hm,[hcF[0],hcF[1],zA-s(1)],[C1,[p[0],p[1],zB],[q[0],q[1],zB]],col,.05);face(Hm,[hcF[0],hcF[1],zB+s(1)],[C0,[p[0],p[1],zA],[q[0],q[1],zA]],shade(col,-.1),0);
                    const m=[(p[0]+q[0])/2-hcF[0],(p[1]+q[1])/2-hcF[1]];face(Hm,[hcF[0]-m[0],hcF[1]-m[1],(zA+zB)/2],[[p[0],p[1],zA],[q[0],q[1],zA],[q[0],q[1],zB],[p[0],p[1],zB]],rim,0);}};
            const arm6=(a,w)=>{const k=((a%(TAU/6))+TAU/6)%(TAU/6)-TAU/12;return Math.pow(Math.max(0,Math.cos(k*6*.5*1)),w);};
            const hexR=a=>{const k=((a%(TAU/6))+TAU/6)%(TAU/6)-TAU/12;return Math.cos(TAU/12)/Math.cos(k);};
            // volume: uma peça única de cristal. O contorno do floco (núcleo, braços e ramos fundidos) é inflado em almofada, abaulado na frente e atrás,
            // com as bordas curvadas para a frente (abraça a cabeça como as jubas); os frisos são relevo esculpido na própria superfície, não peças coladas.
            const RV=s(.205),cy=hy+s(.02),zc=-s(.035),sm=(e0,e1,x)=>{const t=Math.min(1,Math.max(0,(x-e0)/(e1-e0)));return t*t*(3-2*t);};
            const AX=k=>Math.PI/2+k*TAU/6,caps=[],cap=(a,f0,f1,w0,w1)=>caps.push([Math.cos(a)*f0,Math.sin(a)*f0,Math.cos(a)*f1,Math.sin(a)*f1,w0,w1]);
            const branch=(a,f,len,ang,w)=>{const bx=Math.cos(a)*f,by=Math.sin(a)*f,ba=a+ang;caps.push([bx,by,bx+Math.cos(ba)*len,by+Math.sin(ba)*len,w,w*.45]);};
            const inCaps=(x,y)=>caps.some(([x0,y0,x1,y1,w0,w1])=>{const dx=x1-x0,dy=y1-y0,t=Math.max(0,Math.min(1,((x-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy))),ex=x-x0-dx*t,ey=y-y0-dy*t,w=w0+(w1-w0)*t;return ex*ex+ey*ey<w*w;});
            const capsRf=core=>a=>{const c=core(a);for(let r=1.45;r>c;r-=.004)if(inCaps(Math.cos(a)*r,Math.sin(a)*r))return r;return c;};
            const axBump=(axes,w)=>(a,r)=>{let m=0;axes.forEach(b=>{const c=Math.cos(a-b);if(c<=0)return;const d=r*Math.abs(Math.sin(a-b));m=Math.max(m,Math.exp(-d*d/(w*w)));});return m;};
            let rf,bump=()=>0,DF=.08;
            if(hv==='recorte'){rf=a=>.9+.1*Math.abs(Math.cos(a*7));bump=(a,r)=>sm(.3,.7,r)*Math.pow(.5+.5*Math.cos(a*14),3)*.7;}
            else if(hv==='estrela'){for(let k=0;k<6;k++){cap(AX(k),0,1.05,.15,.05);[.58,.8].forEach(f=>[-1,1].forEach(g=>branch(AX(k),f,.22*(1.25-f),g*.9,.06)));}
                rf=capsRf(()=>.42);bump=axBump([0,1,2,3,4,5].map(AX),.045);DF=.085;}
            else if(hv==='hexagono'){rf=a=>.88*hexR(a);bump=(a,r)=>{const inner=.5*hexR(a+TAU/12);return Math.max(.75*(1-sm(inner-.04,inner+.03,r)),axBump([0,1,2,3,4,5].map(AX),.035)(a,r)*sm(.45,.55,r));};}
            else if(hv==='dendrito'){for(let k=0;k<6;k++){cap(AX(k),0,1.12,.09,.035);[.62,.86].forEach((f,j)=>[-1,1].forEach(g=>branch(AX(k),f,.3-.08*j,g*.75,.055)));}
                rf=capsRf(a=>.5*hexR(a));bump=axBump([0,1,2,3,4,5].map(AX),.04);DF=.085;}
            else if(hv==='tiara'){rf=a=>{const up=Math.sin(a);return up<-.1?.74:.74+.55*Math.max(0,up)*Math.pow(arm6(a,1),5);};bump=axBump([AX(-1),AX(0),AX(1)],.04);DF=.085;}
            else{rf=a=>Math.max(1.04*(.55+.5*Math.pow(arm6(a,1),8)),.86*(.6+.45*Math.pow(arm6(a+Math.PI/6,1),8)));
                bump=(a,r)=>Math.max(axBump([0,1,2,3,4,5].map(k=>AX(k)+TAU/12),.04)(a,r),.6*axBump([0,1,2,3,4,5].map(AX),.03)(a,r));}
            {const N=192,M=9,Df=s(DF),Db=s(.08),cup=s(.05),BZ=s(.016),colB=shade(hairC,-.12),R0=[];for(let i=0;i<N;i++)R0.push(rf(i/N*TAU));const RT=R0.map((v,i)=>(R0[(i+N-1)%N]+2*v+R0[(i+1)%N])/4);RT.push(RT[0]);
                const at=(j,i,fr)=>{const a=i/N*TAU,t=j/M,r=RT[i%N]*t,lo=.3+.7*sm(-.7,-.05,Math.sin(a)),th=Math.sqrt(Math.max(0,1-t*t)),zm=zc+cup*t*t*lo,bm=fr?bump(a,r)*(hv==='hexagono'?1:sm(.36,.5,r)):0;
                    return [[Math.cos(a)*r*RV,cy+Math.sin(a)*r*RV,zm+(fr?(Df+BZ*bm)*lo*th:-Db*th)],[Math.cos(a)*r*RV,cy+Math.sin(a)*r*RV,zm],bm];};
                [1,0].forEach(fr=>{for(let j=0;j<M;j++)for(let i=0;i<N;i++){
                    const [p00,m00,b0]=at(j,i,fr),[p01]=at(j,i+1,fr),[p10]=at(j+1,i,fr),[p11,m11,b1]=at(j+1,i+1,fr),Cm=V3.mul(V3.add(m00,m11),.5);
                    const cc=fr?mix(j<M-2?hairC:mix(hairC,colB,.5),hi,Math.min(1,(b0+b1)*.45)):shade(hairC,-.22);
                    if(j===0)face(Hm,Cm,[p00,p11,p10],cc,fr?.04:0);else face(Hm,Cm,[p00,p01,p11,p10],cc,fr?.04:0);}});}
}
        // ---------------- pedra
        const GT=['chest','shoulder','back','forearm','navel'],sd=R()<.5?-1:1,gemAt=GT.includes(o.gemAt)?o.gemAt:GT[Math.floor(R()*GT.length)%GT.length],gs=s(.034),LS=sd>0?'L':'R',so={};
        if(gemAt==='chest'){const y=SY-s(.04);setStone(B,o.caste,so,[sd*s(.075),y,TS.z(sd*s(.075),y)+s(.006)],V3.norm([sd*.25,.1,1]),gs*.8);}
        else if(gemAt==='navel'){const y=bodyY+s(.01);setStone(B,o.caste,so,[0,y,TS.z(0,y)+s(.006)],[0,0,1],gs*.75);}
        else if(gemAt==='back'){const y=SY-s(.07);setStone(B,o.caste,so,[0,y,TS.z(0,y,true)-s(.004)],[0,.1,-1],gs);}
        else if(gemAt==='shoulder'){const S=AR[LS].S;setStone(P['arm'+LS],o.caste,so,[S[0]+sd*s(.066),S[1]+s(.004),S[2]+s(.012)],V3.norm([sd,.25,.2]),gs*.75);}
        else{const q=mid(AR[LS].E,AR[LS].F,.42);setStone(P['fore'+LS],o.caste,so,[q[0]+sd*s(.072),q[1],q[2]+s(.01)],V3.norm([sd,0,.25]),gs*.75);}
        // manchas brancas pelo corpo (Floco de Neve): nuvens irregulares onde a pele aparece
        if(SF){const K=[];for(let i=0;i<5;i++){const th=R()*TAU,ph=Math.acos(2*R()-1);K.push([Math.sin(ph)*Math.cos(th),Math.cos(ph),Math.sin(ph)*Math.sin(th),R()*TAU]);}const f0=1/s(.055);
            const isSpot=p=>{let v=0;K.forEach(([a,b,c,d],i)=>{v+=Math.sin((a*p[0]+b*p[1]+c*p[2])*f0*(1+.27*i)+d);});return v>1.05;};
            ['armL','armR','foreL','foreR','legL','legR','body','head'].forEach(n=>{const d=P[n].data,keep=P[n].keep||[];for(let i=0;i<d.length;i+=30){const vi=i/10;if(keep.some(([a,b])=>vi>=a&&vi<b))continue;
                const c=[d[i+6],d[i+7],d[i+8]];if(Math.abs(c[0]-skin[0])+Math.abs(c[1]-skin[1])+Math.abs(c[2]-skin[2])>.03)continue;
                const ctr=[(d[i]+d[i+10]+d[i+20])/3,(d[i+1]+d[i+11]+d[i+21])/3,(d[i+2]+d[i+12]+d[i+22])/3];if(n==='head'&&(ctr[1]>hy+s(.04)||Math.abs(ctr[0])<s(.012)&&ctr[1]<hy-s(.02)))continue;
                if(n==='head'?isSpot(ctr)&&isSpot([ctr[0]*1.7,ctr[1]*1.7,ctr[2]*1.7]):isSpot(ctr))for(let k=0;k<3;k++){d[i+k*10+6]=spot[0];d[i+k*10+7]=spot[1];d[i+k*10+8]=spot[2];}}});}
        Object.values(P).forEach(m=>smoothNormals(m,38));
        const parts=RB.parts;Object.keys(parts).forEach(n=>{if(WPN.includes(n))return;if(!P[n])delete parts[n];else{parts[n].data=P[n].data;parts[n].stones=P[n].stones||[];}});
        let GSP=null;Object.keys(P).some(n=>{const st=parts[n]&&parts[n].stones[0];if(st){GSP=[n,st.p.slice(),st.n.slice()];return true;}return false;});
        const PTS=RB.pts;if(!armed){delete PTS.W;delete PTS.W2;delete PTS.SH;delete PTS.WT;}delete PTS.BALL;PTS.H=['head',[0,hy,s(.08)]];for(const k in PTS)if(!parts[PTS[k][0]])delete PTS[k];
        const HN=SF?{recorte:'floco recortado',estrela:'estrela de seis pontas',hexagono:'placa hexagonal',dendrito:'floco dendrítico',tiara:'tiara de cristal',duplo:'floco duplo'}:{nuvem:'juba em nuvem',leao:'juba de leão',chama:'juba em chamas',cascata:'juba em cascata',rolos:'juba em rolos',coroa:'juba alta'};
        // lava cristalizada: obsidiana preta com veios de lava escaldante (laranja que brilha sozinho)
        if(lavaW)WPN.forEach(n=>{const d=RB.parts[n]&&RB.parts[n].data;if(!d)return;const k=26/H;for(let i=0;i+29<d.length;i+=30){const cx=(d[i]+d[i+10]+d[i+20])/3,cy=(d[i+1]+d[i+11]+d[i+21])/3,cz=(d[i+2]+d[i+12]+d[i+22])/3,
            nz=Math.sin(cx*k*1.3+cy*k*.9)*Math.sin(cy*k*1.1-cz*k*1.4+cx*k*.4)+.35*Math.sin(cz*k*2.3+cx*k*1.7),v=Math.abs(nz),hot=v<.2,c=hot?mix([1,.85,.35],[1,.38,.05],v/.2):mix([.05,.04,.06],[.16,.12,.13],Math.min(1,(v-.2)*1.5)*.5);
            for(let q=0;q<3;q++){const j=i+q*10;d[j+6]=c[0];d[j+7]=c[1];d[j+8]=c[2];d[j+9]=hot?1:.02;}}});
        const CL=RB.clips.filter(k=>!(armed?(lavaW?[]:['summon']):['summon','swingH','swingV','slam','chargeH']).includes(k)).concat(['run'],SF?['runpunch','sfSpikes','sfWall','sfFist']:['heat','obErupt','summon']).filter((k,i,a)=>a.indexOf(k)===i);
        return Object.assign(RB,{caste:o.caste,obsidian:true,snowflake:SF,rebel:reb,opts:o,lavaForge:!SF,forged:lavaW?false:RB.forged,weaponName:lavaW?(RB.weaponName||'Arma').replace(' rebelde','')+' de lava':RB.weaponName,variantName:V.n+(reb?' rebelde':''),smoke:hex(V.skin),variant:vk,hairVar:hv,outfit:ou,face:fx,
            hair:HN[hv]+' · '+{collant:'collant',ombreiras:'ombreiras bufantes',top:'top e barriga de fora'}[ou]+' · '+{serio:'séria',sorriso:'sorridente',bravo:'brava'}[fx],gemAt,gemSide:sd,gemCol:hex(SF?'#3a3846':'#4a4760'),gemSpot:GSP,pts:PTS,
            clips:CL});}
    // =====================================================================
    // ZIRCÔNIAS — advogadas da Corte, do tamanho das Peridoto: corpo fino com paletó largo no busto (ombreiras quadradas,
    // lapelas), calça boca de sino em faixas de cor e sapatos pontudos; adornos chiques (gravata, laço, lenço ou colarinho;
    // monóculo, pincenê ou lente quadrada); cabeça alongada com nariz cilíndrico comprido e topetes formais.
    // =====================================================================
    const ZR_VAR={
        azul:{n:'Zircônia Azul',skin:'#4f7fd0',hair:'#7fd0e8',suit:'#62d6df',suit2:'#2f6aa5',pants:['#62d6df','#55c7d2'],shoe:'#62d6df',glove:'#3d63b0',w:3},
        verde:{n:'Zircônia Verde',skin:'#5fa356',hair:'#a9e15f',suit:'#8fd69c',suit2:'#4c9a5a',pants:['#8fd69c','#7cc78a'],shoe:'#8fd69c',glove:'#4f8f43',w:2.5},
        rosa:{n:'Zircônia Rosa',skin:'#f2a3c6',hair:'#f7b8d6',suit:'#d95b8d',suit2:'#7b1f3d',pants:['#f2a3c6','#e483ad','#cc4f80','#7b1f3d'],shoe:'#7b1f3d',w:2},
        branca:{n:'Zircônia Branca',skin:'#a7aad6',hair:'#f3f8fb',suit:'#d9f6df',suit2:'#fdf3c4',pants:['#ddf6e2','#f6fbff','#fbfbd9','#dbf2fb'],shoe:'#eef7fb',w:1.5}};
    const ZR_HAIR=['topete','onda','crista','elmo','cacho','risca','pompadour','coque','duplo','peruca'],ZR_CLIPS=['zrExplain','zrPresent','zrObject','zrPonder','zrShock','zrRead','zrPace','zrWalkRead','flee'],ZR_NECK=['gravata','laco','lenco','colarinho'],ZR_EYE=['monoculo','lente','pincenez','nenhum'],ZR_FACE=['cetica','presuncosa','preocupada','seria'],ZR_HANDS=['costas','dedos'];
    function zirconRig(o){const R=rng(seedOf(o.seed??0)*7+131);let H=o.height||heightOf('zircon',o.seed);R();
        const vk=ZR_VAR[o.variant]?o.variant:pickVar(R,ZR_VAR),V=ZR_VAR[vk],lum=(R()-.5)*.06,pk=(L,v)=>L.includes(v)?v:L[Math.floor(R()*L.length)%L.length];
        const hv=pk(ZR_HAIR,o.hairVar),nk=pk(ZR_NECK,o.neck),ey0=pk(ZR_EYE,o.eyewear),fx=pk(ZR_FACE,o.face),hands=pk(ZR_HANDS,o.hands),glove=!!V.glove&&R()<.7,belt=R()<.5,noseL=.06+.03*R();
        const skin=shade(o.color?hex(o.color):hex(V.skin),lum),hairC=hex(V.hair),suit=hex(V.suit),suit2=hex(V.suit2),PB=V.pants.map(hex),shoe=hex(V.shoe),gl=V.glove?hex(V.glove):skin,gold=hex('#e9c46a'),ink=mix(skin,[.04,.04,.1],.85),dc=hex(o.diamondColor||'#f1f5f9'),white=[.97,.98,1];
        const RB=slimRig(quartzRig({caste:'quartz',seed:o.seed,height:H,weapon:'nenhuma',outfit:'macacao',marks:false}),.86),WPN=RB.wpn;
        const s=v=>v*H,pv=n=>RB.parts[n].pivot,hipY=pv('hips')[1],bodyY=pv('body')[1],neckY=pv('head')[1],AR=RB.armRest,S0=AR.L.S,SY=S0[1],mid=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
        const P={hips:mesh(),body:mesh(),head:mesh(),legL:mesh(),legR:mesh(),shinL:mesh(),shinR:mesh(),footL:mesh(),footR:mesh(),armL:mesh(),armR:mesh(),foreL:mesh(),foreR:mesh()};Object.values(P).forEach(m=>m.solid=true);
        const B=P.body,Hm=P.head;
        // faixas da calça boca de sino: a cor muda com a altura (de cima para baixo)
        const yFoot=pv('footL')[1],band=y=>{const n=PB.length;if(n<3)return y<yFoot+s(.09)?PB[1]:PB[0];const f=(y-yFoot)/(hipY-yFoot);return f>.42?PB[0]:f>.28?PB[1]:f>.14?PB[2]:PB[3];};
        // ---------------- tronco: cintura fina, paletó largo no busto (ombros quadrados), curto até a cintura
        const jb=bodyY+s(.03),TR=[[bodyY-s(.035),s(.074),s(.06)],[bodyY+s(.02),s(.072),s(.058)],[jb,s(.09),s(.07)],[(jb+SY)/2,s(.145),s(.088)],[SY-s(.03),s(.16),s(.09)],[SY+s(.008),s(.158),s(.082)],[SY+s(.03),s(.09),s(.06)],[neckY+s(.03),s(.034),s(.032)]];
        const TS=lathe(B,TR,28,k=>k<2?band(hipY+s(.01)):suit);
        lathe(B,[[jb-s(.012),s(.095),s(.074)],[jb+s(.008),s(.104),s(.078)]],28,()=>shade(suit,-.12),{top:false,bottom:false});// barra do paletó
        lathe(P.hips,[[hipY-s(.07),s(.074),s(.062)],[hipY-s(.025),s(.086),s(.066)],[hipY+s(.02),s(.08),s(.062)],[bodyY-s(.02),s(.074),s(.06)]],24,()=>band(hipY));
        if(belt){lathe(P.hips,[[bodyY-s(.03),s(.077),s(.063)],[bodyY-s(.012),s(.076),s(.062)]],24,()=>suit2,{top:false,bottom:false});ell(P.hips,[0,bodyY-s(.021),s(.063)],s(.014),s(.011),s(.004),gold,.1,{lat:3,lon:8});}
        // lapelas escuras em V, camisa clara no meio e o losango da Diamante
        {const vy=SY+s(.022),by=jb+s(.03);decal(B,TS,[[-s(.032),vy],[s(.032),vy],[s(.006),by],[-s(.006),by]],nk==='colarinho'?white:mix(suit,white,.55),s(.003));
            [-1,1].forEach(e=>{decal(B,TS,[[e*s(.034),vy],[e*s(.07),SY-s(.005)],[e*s(.04),SY-s(.05)],[e*s(.008),by+s(.002)]],suit2,s(.0045));decal(B,TS,[[e*s(.07),SY-s(.005)],[e*s(.085),SY-s(.03)],[e*s(.055),SY-s(.04)],[e*s(.04),SY-s(.05)]],suit2,s(.0045));});
            const dy=(SY+jb)/2-s(.01),dx=s(.085);decal(B,TS,[[dx,dy+s(.018)],[dx+s(.012),dy],[dx,dy-s(.018)],[dx-s(.012),dy]],dc,s(.006),.12);}
        // ombreiras quadradas do paletó
        [-1,1].forEach(e=>{const L=e>0?'L':'R',S=AR[L].S;ell(P['arm'+L],[S[0]+e*s(.012),S[1]+s(.006),S[2]],s(.062),s(.045),s(.06),suit,0,{lat:6,lon:8});ell(P['arm'+L],[S[0]+e*s(.02),S[1]-s(.03),S[2]],s(.05),s(.014),s(.055),shade(suit,-.15),0,{lat:3,lon:8});});
        // ---------------- pescoço comprido e fino; cabeça alongada (ovo alto)
        tube(B,[[0,neckY-s(.03),0,s(.026)],[0,neckY+s(.06),0,s(.024)]],12,()=>skin,{});
        const hy=neckY+s(.125),HS=lathe(Hm,[[hy-s(.088),s(.016),s(.016)],[hy-s(.08),s(.04),s(.038)],[hy-s(.045),s(.054),s(.052)],[hy+s(.01),s(.057),s(.055)],[hy+s(.06),s(.053),s(.051)],[hy+s(.092),s(.038),s(.037)],[hy+s(.106),s(.012),s(.012)],[hy+s(.108),0,0]],18,()=>skin);
        tube(Hm,[[0,neckY-s(.005),0,s(.024)],[0,hy-s(.07),s(.004),s(.026)]],12,()=>skin,{});// pescoço preso à cabeça (gira junto)
        const ey=hy+s(.018),fz=(x,y)=>HS.z(x,y);
        [-1,1].forEach(e=>{const ex=e*s(.022),z=fz(ex,ey),lid=fx==='cetica'?(e>0?.55:.15):fx==='presuncosa'?.5:fx==='preocupada'?.05:.3;
            ell(Hm,[ex,ey,z-s(.003)],s(.012),s(.014),s(.007),mix(skin,[1,1,1],.9),0,{lat:4,lon:10});ell(Hm,[ex+e*s(.001),ey-s(.003),z+s(.002)],s(.0055),s(.0065),s(.004),ink,0,{lat:3,lon:8});
            if(lid>.1)ell(Hm,[ex,ey+s(.014)*(1-lid)+s(.003),z-s(.0015)],s(.0135),s(.012)*lid+s(.002),s(.0075),shade(skin,-.08),0,{lat:4,lon:10});// pálpebra baixa (ar de enfado)
            const up=fx==='cetica'&&e>0?.012:fx==='preocupada'?.006:0,tin=fx==='preocupada'?.006:fx==='seria'?-.002:0;
            decal(Hm,HS,[[ex-e*s(.015),ey+s(.022)+s(up)+s(tin)],[ex+e*s(.015),ey+s(.024)+s(up)-s(tin)],[ex+e*s(.015),ey+s(.018)+s(up)-s(tin)],[ex-e*s(.015),ey+s(.016)+s(up)+s(tin)]],ink,s(.006));});
        // nariz cilíndrico comprido, apontando para a frente
        {const ny=ey-s(.026),z0=fz(0,ny)-s(.004),d=V3.norm([0,-.12,1]),L=s(noseL),tip=[0,ny+d[1]*L,z0+d[2]*L];tube(Hm,[[0,ny,z0,s(.011)],[tip[0],tip[1],tip[2],s(.0105)]],12,()=>shade(skin,.03),{round1:true});
            const my=hy-s(.048),mw=s(.012);
            if(fx==='presuncosa')decal(Hm,HS,[[-mw*1.2,my+s(.006)],[mw*1.3,my+s(.009)],[mw*.8,my-s(.002)],[-mw*.6,my]],ink,s(.004));
            else if(fx==='preocupada')decal(Hm,HS,[[-mw,my-s(.005)],[0,my+s(.003)],[mw,my-s(.005)],[0,my-s(.001)]],ink,s(.004));
            else decal(Hm,HS,[[-mw*.8,my+s(.001)],[mw*.8,my+s(.002)],[mw*.8,my-s(.002)],[-mw*.8,my-s(.003)]],ink,s(.004));
            // óculos: monóculo dourado com corrente, lente quadrada escura ou pincenê no nariz
            const ex=s(.022)*(R()<.5?1:-1),ez=fz(ex,ey)+s(.006);
            if(ey0==='monoculo'){const ring=[];for(let i=0;i<=20;i++){const a=i/20*TAU;ring.push([ex+Math.cos(a)*s(.018),ey+Math.sin(a)*s(.019),ez,s(.0025)]);}tube(Hm,ring,6,()=>gold,{});
                ell(Hm,[ex,ey,ez-s(.001)],s(.017),s(.018),s(.0015),mix(white,hairC,.3),.15,{lat:2,lon:14});tube(Hm,[[ex+Math.sign(ex)*s(.012),ey-s(.014),ez,s(.0016)],[ex+Math.sign(ex)*s(.03),hy-s(.06),fz(0,hy-s(.06))*.5,s(.0016)],[ex*1.2,neckY+s(.02),s(.03),s(.0016)]],4,()=>gold,{});}
            else if(ey0==='lente'){const w=s(.019),h=s(.016),C=[[ex-w,ey-h],[ex+w,ey-h],[ex+w,ey+h],[ex-w,ey+h]];decal(Hm,HS,C,shade(white,-.25),s(.009),.05);decal(Hm,HS,C.map(([x,y])=>[ex+(x-ex)*.75,ey+(y-ey)*.75]),mix([.35,.37,.45],hairC,.2),s(.0105),.05);
                tube(Hm,[[ex+Math.sign(ex)*w,ey,fz(ex+Math.sign(ex)*w,ey)+s(.004),s(.002)],[Math.sign(ex)*s(.055),ey+s(.002),-s(.01),s(.002)]],4,()=>shade(white,-.25),{});}
            else if(ey0==='pincenez'){[-1,1].forEach(e=>{const cx=e*s(.016),cy=ny+s(.004),cz=z0+s(.012),ring=[];for(let i=0;i<=16;i++){const a=i/16*TAU;ring.push([cx+Math.cos(a)*s(.011),cy+Math.sin(a)*s(.008),cz,s(.0018)]);}tube(Hm,ring,5,()=>gold,{});
                    tube(Hm,[[cx+e*s(.01),cy-s(.004),cz,s(.0013)],[e*s(.05),hy-s(.07),s(.02),s(.0013)],[e*s(.03),neckY+s(.02),s(.03),s(.0013)]],4,()=>gold,{});});}}
        // ---------------- adorno do pescoço
        {const cy=neckY+s(.012),cz=s(.026);
            if(nk==='colarinho'){lathe(B,[[neckY-s(.01),s(.036),s(.034)],[neckY+s(.05),s(.04),s(.037)]],18,()=>white,{top:false,bottom:false});ell(B,[0,neckY+s(.0),cz+s(.012)],s(.01),s(.01),s(.006),gold,.15,{lat:3,lon:8});}
            else if(nk==='gravata'){tube(B,[[0,cy-s(.01),cz,s(.01)],[0,cy-s(.025),cz+s(.006),s(.011)]],8,()=>suit2,{});const t0=cy-s(.03),z1=TS.z(0,SY-s(.02))+s(.004);
                tube(B,[[0,t0,cz+s(.006),s(.008)],[0,SY-s(.02),z1,s(.014)],[0,jb+s(.04),TS.z(0,jb+s(.04))+s(.004),s(.016)],[0,jb+s(.015),TS.z(0,jb+s(.015))+s(.004),s(.002)]],8,()=>suit2,{flat:.35});}
            else if(nk==='laco'){const kz=cz+s(.018);ell(B,[0,cy-s(.018),kz],s(.012),s(.012),s(.01),white,0,{lat:5,lon:10});[-1,1].forEach(e=>{tube(B,[[e*s(.008),cy-s(.018),kz,s(.012)],[e*s(.05),cy-s(.008),kz-s(.006),s(.022)],[e*s(.062),cy-s(.03),kz-s(.01),s(.004)]],10,()=>mix(white,suit,.15),{flat:.45});
                tube(B,[[e*s(.006),cy-s(.024),kz,s(.008)],[e*s(.03),cy-s(.06),kz+s(.002),s(.014)],[e*s(.022),cy-s(.085),kz,s(.003)]],8,()=>mix(white,suit,.25),{flat:.4});});}
            else{tube(B,[[0,cy+s(.01),cz-s(.004),s(.014)],[0,cy-s(.02),cz+s(.014),s(.02)],[0,cy-s(.055),cz+s(.02),s(.011)]],12,()=>mix(white,hairC,.35),{});ell(B,[0,cy-s(.02),cz+s(.032)],s(.007),s(.007),s(.005),gold,.2,{lat:3,lon:8});}}
        // ---------------- braços finos e longos; mãos (com luva, às vezes)
        [-1,1].forEach(e=>{const L=e>0?'L':'R',S=AR[L].S,E=AR[L].E,F=AR[L].F;
            tube(P['arm'+L],[[S[0],S[1]-s(.01),S[2],s(.032)],[E[0],E[1],E[2],s(.026)]],14,()=>skin,{});
            tube(P['fore'+L],[[E[0],E[1],E[2],s(.025)],[F[0],F[1]+s(.025),F[2],s(.022)]],14,()=>glove?gl:skin,{});
            const hc=[F[0],F[1]-s(.006),F[2]+s(.004)];ell(P['fore'+L],hc,s(.024),s(.036),s(.02),glove?gl:skin,0,{lat:8,lon:12});
            ell(P['fore'+L],[hc[0]+e*s(.018),hc[1]+s(.004),hc[2]+s(.01)],s(.008),s(.016),s(.008),glove?gl:skin,0,{lat:4,lon:8});});// polegar
        // ---------------- pernas finas em calça boca de sino (faixas de cor) e sapatos pontudos
        [-1,1].forEach(e=>{const L=e>0?'L':'R',Hp=pv('leg'+L),K=pv('shin'+L),A=pv('foot'+L);
            tube(P['leg'+L],[[Hp[0],Hp[1]+s(.02),Hp[2],s(.048)],[K[0],K[1]+s(.01),K[2],s(.036)]],18,p=>band(p[1]),{sub:4});
            const k1=mid(K,A,.4);tube(P['shin'+L],[[K[0],K[1]+s(.012),K[2],s(.036)],[k1[0],k1[1],k1[2],s(.042)],[A[0],A[1]+s(.03),A[2]+s(.004),s(.07)],[A[0],A[1]-s(.016),A[2]+s(.006),s(.082)]],22,p=>band(p[1]),{sub:6,round1:false});
            const fz2=A[2]+s(.04);ell(P['foot'+L],[A[0],A[1]-s(.03),fz2],s(.036),s(.022),s(.075),shoe,0,{lat:6,lon:12});tube(P['foot'+L],[[A[0],A[1]-s(.032),fz2+s(.05),s(.02)],[A[0],A[1]-s(.036),fz2+s(.1),s(.002)]],8,()=>shoe,{});});
        // ---------------- cabelo: casco liso que emoldura o rosto + topete formal
        const HC=[0,hy+s(.012),-s(.014)];
        ell(Hm,[0,hy+s(.022),-s(.016)],s(.063),s(.094),s(.06),hairC,0,{lat:12,lon:18});
        const curl=(c,r,ax,turns,r0)=>{const [u,v]=basis(ax),pts=[];for(let i=0;i<=24;i++){const a=i/24*turns*TAU,rr=r*(1-.6*i/24);pts.push([c[0]+(u[0]*Math.cos(a)+v[0]*Math.sin(a))*rr,c[1]+(u[1]*Math.cos(a)+v[1]*Math.sin(a))*rr,c[2]+(u[2]*Math.cos(a)+v[2]*Math.sin(a))*rr,r0*(1-.7*i/24)]);}tube(Hm,pts,10,()=>hairC,{});};
        if(hv==='topete'){// topete alto que sobe da testa, curva para trás e termina num cacho (ref.: rosa)
            tube(Hm,[[0,hy+s(.07),s(.026),s(.048)],[0,hy+s(.115),s(.014),s(.042)],[0,hy+s(.155),-s(.006),s(.03)],[0,hy+s(.172),-s(.032),s(.019)]],16,()=>hairC,{});curl([0,hy+s(.16),-s(.05)],s(.024),[1,0,0],1.1,s(.019));}
        else if(hv==='onda'){// casco arredondado com um gancho na frente (ref.: azul)
            ell(Hm,[0,hy+s(.05),-s(.01)],s(.066),s(.08),s(.064),hairC,0,{lat:10,lon:16});tube(Hm,[[s(.02),hy+s(.08),s(.04),s(.02)],[s(.04),hy+s(.06),s(.06),s(.012)],[s(.03),hy+s(.04),s(.068),s(.006)],[s(.022),hy+s(.048),s(.07),s(.002)]],10,()=>hairC,{});}
        else if(hv==='crista'){// crista pontuda varrida para trás (ref.: verde)
            tube(Hm,[[0,hy+s(.06),s(.02),s(.054)],[0,hy+s(.12),-s(.014),s(.032)],[0,hy+s(.195),-s(.05),s(.002)]],16,()=>hairC,{flat:.7});}
        else if(hv==='elmo'){// capuz com ponta para trás e abas pontudas ao lado do rosto (ref.: branca)
            tube(Hm,[[0,hy+s(.05),-s(.03),s(.05)],[0,hy+s(.13),-s(.06),s(.03)],[0,hy+s(.2),-s(.05),s(.002)]],14,()=>hairC,{flat:.6});
            [-1,1].forEach(e=>tube(Hm,[[e*s(.05),hy,s(.0),s(.022)],[e*s(.058),hy-s(.05),s(.012),s(.014)],[e*s(.05),hy-s(.095),s(.02),s(.002)]],10,()=>hairC,{flat:.5}));}
        else if(hv==='risca'){// risca lateral lambida com uma onda grossa caindo sobre a têmpora
            tube(Hm,[[-s(.03),hy+s(.098),s(.03),s(.022)],[s(.015),hy+s(.106),s(.04),s(.03)],[s(.05),hy+s(.08),s(.045),s(.026)],[s(.064),hy+s(.04),s(.035),s(.016)],[s(.058),hy+s(.012),s(.03),s(.004)]],14,()=>hairC,{});
            tube(Hm,[[-s(.028),hy+s(.1),s(.028),s(.003)],[-s(.032),hy+s(.09),-s(.05),s(.003)]],4,()=>shade(hairC,-.25),{});}
        else if(hv==='pompadour'){// volume redondo alto na frente, laterais lisas
            ell(Hm,[0,hy+s(.1),s(.018)],s(.058),s(.046),s(.06),hairC,0,{lat:10,lon:16});ell(Hm,[0,hy+s(.085),-s(.03)],s(.06),s(.04),s(.05),shade(hairC,-.05),0,{lat:8,lon:14});
            tube(Hm,[[-s(.04),hy+s(.12),s(.05),s(.004)],[0,hy+s(.135),s(.06),s(.006)],[s(.04),hy+s(.12),s(.05),s(.004)]],4,()=>mix(hairC,[1,1,1],.35),{});}
        else if(hv==='coque'){// penteado lambido para trás com coque formal preso por uma faixa dourada
            ell(Hm,[0,hy+s(.05),-s(.078)],s(.036),s(.034),s(.03),hairC,0,{lat:8,lon:12});lathe(Hm,[[hy+s(.05)-s(.006),s(.03),s(.012)],[hy+s(.05)+s(.006),s(.03),s(.012)]],14,()=>gold,{top:false,bottom:false});}
        else if(hv==='duplo'){// duas pontas penteadas para trás, como chifres
            [-1,1].forEach(e=>tube(Hm,[[e*s(.028),hy+s(.075),s(.01),s(.032)],[e*s(.045),hy+s(.125),-s(.045),s(.02)],[e*s(.056),hy+s(.155),-s(.115),s(.002)]],12,()=>hairC,{flat:.5}));}
        else if(hv==='peruca'){// peruca de tribunal: topo liso e cachos enrolados empilhados dos lados, rabicho com laço atrás
            ell(Hm,[0,hy+s(.06),-s(.008)],s(.066),s(.06),s(.066),hairC,0,{lat:10,lon:16});
            [-1,1].forEach(e=>{for(let i=0;i<3;i++){const y=hy+s(.02)-i*s(.028),x=e*s(.066-i*.002),pts=[];for(let j=0;j<=8;j++){const z=s(.03)-j*s(.012);pts.push([x+e*Math.sin(j/8*Math.PI)*s(.008),y,z,s(.0145)]);}tube(Hm,pts,10,()=>shade(hairC,i*.03),{});}});
            tube(Hm,[[0,hy-s(.01),-s(.06),s(.016)],[0,hy-s(.07),-s(.07),s(.012)],[0,hy-s(.1),-s(.065),s(.003)]],8,()=>hairC,{});[-1,1].forEach(e=>ell(Hm,[e*s(.014),hy-s(.035),-s(.074)],s(.014),s(.009),s(.004),suit2,0,{lat:3,lon:8}));}
        else{// cacho: rolo horizontal na frente (topete dos anos 50) e casco liso
            const roll=[];for(let i=0;i<=14;i++){const x=-s(.05)+s(.1)*i/14;roll.push([x,hy+s(.088)-Math.pow(x/s(.05),2)*s(.012),s(.03)-Math.pow(x/s(.05),2)*s(.02),s(.034)]);}tube(Hm,roll,14,()=>hairC,{});curl([s(.05),hy+s(.09),s(.03)],s(.018),[0,0,1],1,s(.016));}
        // ---------------- pedra
        const GT=['chest','neck','forehead','handback'],sd=R()<.5?-1:1,gemAt=GT.includes(o.gemAt)?o.gemAt:GT[Math.floor(R()*GT.length)%GT.length],gs=s(.03),LS=sd>0?'L':'R',so={};
        if(gemAt==='chest'){const y=SY-s(.04),x=-s(.06);setStone(B,'zircon',so,[x,y,TS.z(x,y)+s(.006)],V3.norm([-.2,.1,1]),gs*.8);}
        else if(gemAt==='neck'){setStone(B,'zircon',so,[0,neckY+s(.02),s(.026)],[0,0,1],gs*.6);}
        else if(gemAt==='forehead'){const y=hy+s(.06);setStone(Hm,'zircon',so,[0,y,fz(0,y)+s(.004)],V3.norm([0,.25,1]),gs*.7);}
        else{const F=AR[LS].F;setStone(P['fore'+LS],'zircon',so,[F[0]+sd*s(.002),F[1]-s(.004),F[2]-s(.022)],[0,0,-1],gs*.6);}
        Object.values(P).forEach(m=>smoothNormals(m,38));
        const face=(mb,C,pts,col,e)=>{const c=pts.reduce((a,p)=>V3.add(a,V3.mul(p,1/pts.length)),[0,0,0]),n=V3.cross(V3.sub(pts[1],pts[0]),V3.sub(pts[2],pts[0])),out=V3.sub(c,C);
            const q=V3.dot3(n,out)>0?pts.slice().reverse():pts;q.length===3?mb.tri(q[0],q[1],q[2],col,e||0):mb.quad(q[0],q[1],q[2],q[3],col,e||0);};
        const DC=[0,SY+s(.05),s(.28)],glow=mix(mix(suit,hairC,.4),[.75,.95,1],.45),lineC=mix(glow,[1,1,1],.6),DOC={};
        [0,1,2].forEach(k=>{const m=mesh(),dz=s(.0018),hw=s(.062),hh=s(.085),X0=DC[0]-hw,X1=DC[0]+hw,Y0=DC[1]-hh,Y1=DC[1]+hh,bw=s(.005);
            const pane=(x0,y0,x1,y1,d,col,e)=>{[1,-1].forEach(f=>face(m,[DC[0],DC[1],DC[2]-f],[[x0,y0,DC[2]+f*d],[x1,y0,DC[2]+f*d],[x1,y1,DC[2]+f*d],[x0,y1,DC[2]+f*d]],col,e));};
            pane(X0,Y0,X1,Y1,0,glow,.7);pane(X0,Y1-bw,X1,Y1,dz,lineC,1);pane(X0,Y0,X1,Y0+bw,dz,lineC,1);pane(X0,Y0,X0+bw,Y1,dz,lineC,1);pane(X1-bw,Y0,X1,Y1,dz,lineC,1);
            pane(X0+s(.012),Y1-s(.026),X1-s(.03),Y1-s(.017),dz,lineC,1);// título
            if(k===1){pane(X0+s(.012),Y1-s(.07),X0+s(.052),Y1-s(.032),dz,mix(lineC,glow,.4),.9);for(let i=0;i<3;i++)pane(X0+s(.06),Y1-s(.04)-i*s(.012),X1-s(.012),Y1-s(.04)-i*s(.012)+bw*.55,dz,lineC,.9);}// ficha com retrato
            const n0=k===1?3:0;for(let i=n0;i<9;i++){const y=Y1-s(.04)-i*s(.012);if(y<Y0+s(.035))break;pane(X0+s(.012),y,X1-s(.012)-((i*29+k*13)%4)*s(.012),y+bw*.55,dz,lineC,.9);}// linhas de texto
            if(k===2)for(let i=0;i<4;i++){const x=X0+s(.014)+i*s(.016),hb=s(.012)+((i*37)%4)*s(.008);pane(x,Y0+s(.012),x+s(.01),Y0+s(.012)+hb,dz,lineC,.95);}// gráfico
            {const cx=X1-s(.022),cy=Y0+s(.024),r=s(.014);[1,-1].forEach(f=>face(m,[DC[0],DC[1],DC[2]-f],[[cx,cy+r,DC[2]+f*dz*1.5],[cx+r*.7,cy,DC[2]+f*dz*1.5],[cx,cy-r,DC[2]+f*dz*1.5],[cx-r*.7,cy,DC[2]+f*dz*1.5]],dc,1));}// selo da Diamante
            DOC['doc'+(k+1)]=m;});
        const parts=RB.parts;Object.keys(parts).forEach(n=>{if(WPN.includes(n)){delete parts[n];return;}if(!P[n])delete parts[n];else{parts[n].data=P[n].data;parts[n].stones=P[n].stones||[];}});
        for(const k in DOC)parts[k]={data:DOC[k].data,pivot:DC.slice(),parent:'body',stones:[],alpha:.7};
        let GSP=null;Object.keys(P).some(n=>{const st=parts[n]&&parts[n].stones&&parts[n].stones[0];if(st){GSP=[n,st.p.slice(),st.n.slice()];return true;}return false;});
        const PTS=RB.pts;delete PTS.W;delete PTS.W2;delete PTS.SH;delete PTS.WT;delete PTS.BALL;PTS.H=['head',[0,hy,s(.08)]];for(const k in PTS)if(!parts[PTS[k][0]])delete PTS[k];
        const HN={topete:'topete com cacho',onda:'casco com gancho',crista:'crista pontuda',elmo:'capuz com abas',cacho:'rolo dos anos 50',risca:'risca lateral',pompadour:'pompadour',coque:'coque formal',duplo:'duas pontas',peruca:'peruca de tribunal'},NN={gravata:'gravata',laco:'laço',lenco:'lenço',colarinho:'colarinho alto'},EN={monoculo:'monóculo',lente:'lente quadrada',pincenez:'pincenê',nenhum:''};
        return Object.assign(RB,{caste:'zircon',zircon:true,aristo:true,opts:o,variantName:V.n,smoke:hex(V.skin),variant:vk,hairVar:hv,neck:nk,eyewear:ey0,face:fx,hands,weapon:null,weaponName:null,forged:false,
            hair:[HN[hv],NN[nk],EN[ey0]].filter(Boolean).join(' · '),gemAt,gemSide:sd,gemCol:hex('#3f74d6'),gemSpot:GSP,pts:PTS,docC:DC,clips:['idle','walk','run','dodge','hurt','hurtHeavy','flinch','flinchHeavy','stun','bound','clash'].concat(ZR_CLIPS)});}
    // Zircônia: postura formal — mãos para trás ou dedos unidos na frente do peito (andando também)
    // poses-chave dos braços (lado esquerdo; o direito é espelhado): ombro rx,rz,ry e antebraço rx,rz,ry — ajustadas pela posição da mão
    const ZR_K={baixo:[-.01,-.04,.04,-.13,-.11,-.01],costas:[.36,-.33,-.09,.05,-.46,-.13],dedos:[-.36,-.28,-.14,-1.25,-.52,-.34],peito:[-.25,-.21,-.1,-1.42,-.47,-.38],palma:[-.61,-.12,-.04,-.62,-.07,-.04],abre:[-.38,.27,.24,-.86,.23,.04],alto:[-2.01,.16,.56,-1.05,-.38,-.18],aponta:[-1.52,-.17,-.16,-.02,.16,.02],quadril:[.1,.08,-.04,-.48,-.66,-.14],queixo:[-1.08,-.8,.06,-.22,-1.73,.65],cruza:[-.64,-.57,-.25,-.36,-.65,-.13],tela:[-.87,.24,.05,-1.03,.01,-.01],telaC:[-1.18,-.19,-.2,-.56,-.19,-.05],panico:[-2.63,-.03,.68,-.45,-.17,-.06],panico2:[.01,1.71,-.41,-.49,.85,.08],choque:[-.74,.26,.1,-1.75,-.18,-.22],ombro:[-.13,.14,.33,-1.02,-.02,-.02],conta:[-.36,-.23,-.01,-1.16,-.44,-.22],corre:[-.23,.03,.27,-1.35,-.17,-.12],fuga1:[-2.24,-.04,.36,-.8,-.41,-.12],fuga3:[-1.34,.41,.14,-1.05,-.31,-.16]};
    const ZR_ARMS={costas:ZR_K.costas,dedos:ZR_K.dedos};
    // Zircônia: postura formal (mãos para trás ou dedos unidos), gestos de tribunal com documentos holográficos flutuantes e a fuga correndo
    function zirPose(rig,clip,t,o){o=o||{};const ez=x=>x<0?0:x>1?1:x*x*(3-2*x),Q=(P,n,v)=>{P[n]=Object.assign({},P[n]||{},v);},H=rig.H;
        const key=k=>Array.isArray(k)?k:ZR_K[k]||ZR_K.baixo,lerp=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
        // trilha de poses-chave: [[tempo,pose],...] com transições suaves (cada pose fica até a próxima começar a chegar)
        const trk=(K,T,tr)=>{tr=tr||.35;let v=key(K[0][1]);for(let i=1;i<K.length;i++){const f=ez((T-K[i][0])/tr);if(f<=0)break;v=lerp(v,key(K[i][1]),f);}return v;};
        const arms=(P,A,B)=>{P.armL={rx:A[0],rz:A[1],ry:A[2]};P.foreL={rx:A[3],rz:A[4],ry:A[5]};P.armR={rx:B[0],rz:-B[1],ry:-B[2]};P.foreR={rx:B[3],rz:-B[4],ry:-B[5]};};
        const add=(A,i,v)=>{const B=A.slice();B[i]+=v;return B;};
        const docs=(P,D)=>{['doc1','doc2','doc3'].forEach((k,i)=>{const d=D&&D[i];P[k]=d&&d.s>.001?{s:d.s,t:d.t||[0,0,0],ry:d.ry||0,rx:d.rx||0,rz:d.rz||0}:{s:.001};});return P;};
        const DC=rig.docC||[0,H*.75,H*.28],at=(x,y,z)=>[x*H-DC[0],y*H-DC[1],z*H-DC[2]];
        const per=PER[clip]||4,T=((t%per)+per)%per;
        if(clip==='idle'||clip==='walk'){const P=quartzPose(rig,clip,t,o),A=o.zArms||ZR_ARMS[rig.hands]||ZR_ARMS.costas;arms(P,A,A);Q(P,'head',{rx:((P.head&&P.head.rx)||0)-.12});return docs(P);}
        // explicação: dedos unidos → oferece com a palma → abre os braços → conta nos dedos → indicador para o alto
        if(clip==='zrExplain'){const P=quartzPose(rig,'idle',t,o),b=Math.sin(T*5.2)*.05;
            const R=trk([[0,'dedos'],[.5,'palma'],[1.5,'abre'],[2.5,'conta'],[3.4,'alto'],[4.3,'dedos']],T),L=trk([[0,'dedos'],[.6,'peito'],[1.5,'abre'],[2.4,'conta'],[3.4,'quadril'],[4.3,'dedos']],T);
            const cnt=T>2.5&&T<3.3?Math.sin(T*14)*.12:0;arms(P,add(L,3,cnt*.5),add(add(R,3,b+cnt),0,b*.5));
            const sw=Math.sin(T/per*TAU);Q(P,'body',{ry:.12*sw,rx:.03+.02*Math.sin(T*2.6)});Q(P,'head',{rx:-.08+.06*Math.sin(T*4.1)*(T<3.4?1:0),ry:-.18*sw+.1*Math.sin(T*1.3),rz:.04*sw});return docs(P);}
        // apresentação: três documentos surgem um a um, gira o carrossel com a mão, puxa o central para a frente e o oferece ao júri
        if(clip==='zrPresent'){const P=quartzPose(rig,'idle',t,o),g=k=>ez((T-.25-k*.15)/.35)*(1-ez((T-5.7-k*.08)/.35));
            const R=trk([[0,'dedos'],[.2,'tela'],[.75,'tela'],[1.05,'telaC'],[1.6,'tela'],[1.9,'telaC'],[2.6,'aponta'],[3.9,'abre'],[5.5,'dedos']],T,.3),L=trk([[0,'dedos'],[.4,'peito'],[2.6,'quadril'],[3.9,'palma'],[5.5,'dedos']],T);
            arms(P,L,add(R,3,T>2.6&&T<3.8?Math.sin(T*9)*.05:0));
            const ph=.75*(ez((T-.75)/.45)+ez((T-1.6)/.45)),pull=ez((T-2.7)/.4)*(1-ez((T-5.3)/.4)),D=[];
            for(let k=0;k<3;k++){const a=(k-1)*.75+ph,aa=Math.atan2(Math.sin(a),Math.cos(a)),fr=Math.max(0,1-Math.abs(aa)/.5)*pull,Rr=.34+.08*fr,y=.72+.012*Math.sin(t*1.7+k*2)+.02*fr;
                D.push({s:Math.max(.001,g(k)*(1+.25*fr)),t:at(Math.sin(aa)*Rr,y,Math.cos(aa)*Rr),ry:aa*(1-.6*fr),rx:-.08});}
            Q(P,'body',{ry:-.1*pull+.08*ez((T-3.9)/.4)*(1-ez((T-5.3)/.4)),rx:.03});Q(P,'head',{rx:-.04-.06*pull,ry:-.25*ez((T-3.9)/.4)*(1-ez((T-5.3)/.4))});return docs(P,D);}
        // "Objeção!": prepara, inclina para a frente e aponta firme; a outra mão na cintura
        if(clip==='zrObject'){const P=quartzPose(rig,'idle',t,o),w=ez(T/.22)*(1-ez((T-.25)/.08)),k=ez((T-.25)/.12)*(1-ez((T-1.9)/.4)),sh=Math.exp(-Math.max(0,T-.3)*9)*Math.sin(T*60)*.05;
            const R=lerp(lerp(ZR_K.dedos,ZR_K.alto,w),ZR_K.aponta,k),L=lerp(ZR_K.dedos,ZR_K.quadril,Math.max(w,k));arms(P,L,add(R,0,sh));
            Q(P,'body',{rx:-.06*w+.16*k,ry:-.12*k,t:[0,0,H*.03*k]});Q(P,'head',{rx:.04*w-.1*k,ry:.08*k});Q(P,'hips',{t:[0,-H*.008*k,H*.02*k]});return docs(P);}
        // pensativa: mão no queixo, o outro braço cruzado; inclina a cabeça e tem a ideia ("Aha!")
        if(clip==='zrPonder'){const P=quartzPose(rig,'idle',t,o),ah=ez((T-3.7)/.25)*(1-ez((T-5)/.4)),th=ez(T/.5)*(1-ah)*(1-ez((T-5.1)/.4));
            const R=lerp(lerp(ZR_K.dedos,ZR_K.queixo,th),ZR_K.alto,ah),L=lerp(lerp(ZR_K.dedos,ZR_K.cruza,th),ZR_K.quadril,ah);arms(P,L,add(R,4,.06*Math.sin(T*3)*th));
            Q(P,'head',{rx:.1*th-.14*ah,rz:.13*th*Math.sin(T*.9+.6),ry:-.15*th+.1*ah});Q(P,'body',{rx:.04*th-.05*ah,rz:-.04*th});return docs(P);}
        // choque: recua com as mãos para cima, treme e leva as mãos ao peito
        if(clip==='zrShock'){const P=quartzPose(rig,'idle',t,o),k=ez(T/.12)*(1-ez((T-1)/.35)),c=ez((T-1)/.35)*(1-ez((T-1.8)/.35)),tr=Math.sin(T*55)*.04*k;
            const A=lerp(lerp(ZR_K.dedos,ZR_K.choque,k),ZR_K.peito,c);arms(P,add(A,0,tr),add(A,0,-tr));
            Q(P,'body',{rx:-.16*k-.04*c,t:[0,0,-H*.035*k]});Q(P,'head',{rx:-.22*k+.08*c,rz:tr});return docs(P);}
        // leitura: um documento flutua diante do rosto; a mão toca e desliza para trocar de página
        const readDoc=(T,per,walk)=>{const sw=ez((T-2)/.3),bk=1-ez((T-2.3)/.3),y=.86+(walk?.006*Math.sin(T*6):.004*Math.sin(t*1.5));
            return [{s:Math.max(.001,ez(T/.35)*bk*(1-ez((T-per+.3)/.25))),t:at(-.02-.3*sw,y,.22),ry:-.15-.6*sw,rx:-.32},{s:Math.max(.001,ez((T-2.1)/.3)*(1-ez((T-per+.3)/.25))),t:at(.25-.27*ez((T-2.1)/.4),y,.2),ry:.5-.65*ez((T-2.1)/.4),rx:-.32}];};
        if(clip==='zrRead'||clip==='zrWalkRead'){const wk=clip==='zrWalkRead',P=quartzPose(rig,wk?'walk':'idle',wk?t:t,o),tap=T<1.9||T>2.6?Math.max(0,Math.sin(T*7))*.08:0;
            const R=trk([[0,wk?'costas':'dedos'],[.3,'telaC'],[1.85,'tela'],[2.4,'telaC'],[per-.4,wk?'costas':'dedos']],T,.28),L=wk?ZR_K.costas:ZR_K.peito;arms(P,L,add(R,3,-tap));
            Q(P,'head',{rx:.16+.03*Math.sin(T*1.3),ry:-.05});Q(P,'body',{rx:.04});const D=readDoc(T,per,wk);return docs(P,[D[0],D[1]]);}
        // andando enquanto argumenta: uma mão para trás, a outra gesticula; a cabeça vira para o júri
        if(clip==='zrPace'){const P=quartzPose(rig,'walk',t,o),R=trk([[0,'palma'],[1,'abre'],[2,'alto'],[3,'conta'],[3.8,'palma']],T,.4),b=Math.sin(T*6)*.05;arms(P,ZR_K.costas,add(R,3,b));
            Q(P,'head',{ry:-.35*Math.sin(T/per*TAU),rx:-.1});Q(P,'body',{ry:-.08*Math.sin(T/per*TAU)});return docs(P);}
        // fuga: corrida desabalada, inclinada para a frente, braços se debatendo no alto e olhando para trás de tempos em tempos
        if(clip==='flee'){const P=quartzPose(rig,'run',t*1.2,o),ph=t*TAU*(o.freq||1.05)*1.2,s1=Math.sin(ph*2),lk=ez((Math.sin(t*1.6)-.55)/.3);
            const A=lerp(ZR_K.fuga1,ZR_K.fuga3,.5+.5*s1),B=lerp(ZR_K.fuga1,ZR_K.fuga3,.5-.5*s1),wb=Math.sin(ph*4);arms(P,add(add(A,0,.12*wb),3,.25*wb),add(add(B,0,-.12*wb),3,-.25*wb));
            Q(P,'body',{rx:((P.body&&P.body.rx)||0)+.14,ry:.25*lk});Q(P,'head',{ry:1.1*lk,rx:-.12-.05*s1});return docs(P);}
        const P=quartzPose(rig,clip==='run'?'run':clip,t,o);return docs(P);}
    function slimRig(RB,kx){const sx=p=>[p[0]*kx,p[1],p[2]],WPN=Object.keys(RB.parts).filter(n=>['weapon','shield','shieldF','bow','bstr','arrowN','quiver'].includes(n)||/^whip\d+$/.test(n));
        for(const n in RB.parts){const pp=RB.parts[n];if(pp.pivot){const q=sx(pp.pivot);if(WPN.includes(n)){const dx=q[0]-pp.pivot[0],d=pp.data;for(let i=0;i<d.length;i+=10)d[i]+=dx;}pp.pivot=q;}}
        ['L','R'].forEach(k=>{const A=RB.armRest[k];for(const j in A)A[j]=sx(A[j]);});
        if(RB.wG0)RB.wG0=sx(RB.wG0);if(RB.shieldC)RB.shieldC=sx(RB.shieldC);if(RB.summon)RB.summon=RB.summon.map(([n,q])=>[n,sx(q)]);
        if(RB.fist)RB.fist={L:sx(RB.fist.L),R:sx(RB.fist.R)};if(RB.anch)RB.anch=RB.anch.map(([n,q])=>[n,sx(q)]);
        for(const k in RB.pts){const [n,q]=RB.pts[k];RB.pts[k]=[n,sx(q)];}RB.wpn=WPN;return RB;}
    // =====================================================================
    // BISMUTO — altura das Quartzo, bem mais robustas (tronco em barril, braços e
    // antebraços enormes, punhos grandes), dreads multicoloridos (soltos, rabo alto
    // ou curtos e armados, às vezes com faixa), pedra embutida em terraços de
    // arco-íris dentro de uma moldura. Macacão/jardineira com o losango da Diamante.
    // =====================================================================
    const BIS_VAR={
        azul:{n:'Bismuto',skin:'#5b8fe6',w:3},
        pervinca:{n:'Bismuto Pervinca',skin:'#9fb6ea',w:2},
        petroleo:{n:'Bismuto Petróleo',skin:'#86b9b2',w:1.5},
        ardosia:{n:'Bismuto Ardósia',skin:'#7f95cc',w:2}};
    const BIS_OUT={
        teal:{n:'jardineira curta',suit:'#1f5c66',top:null,legs:'short',boots:'#2b2b36',w:2},
        noite:{n:'macacão longo',suit:'#2b2140',top:'#3d2c60',legs:'long',boots:'#1b1624',w:2},
        colete:{n:'colete e short',suit:'#6a3fa3',top:null,legs:'short',shorts:'#1c1a24',belt:'#0f0e14',boots:'#6a3fa3',w:1.5},
        vinho:{n:'avental-macacão',suit:'#6e1f35',top:'#3a2b44',legs:'long',pants:'#4a1828',boots:'#2a1a1d',w:1.5}};
    const BIS_HAIR=['soltos','rabo','curto'];
    // armas das Bismutos rebeldes: o braço se transforma (não é arma solta: se quebrar, ela forma de novo)
    const BIS_WORK=['workhammer','workscrew','worksaw'];
    const BIS_ARM={b_machado:{k:'machado',n:'Braço-machado',side:['R']},b_martelo:{k:'martelo',n:'Mãos-martelo',side:['L','R']},b_maca:{k:'maca',n:'Mãos-maça',side:['L','R']},b_barricada:{k:'barricada',n:'Braços-barricada',side:['L','R']}};
    const BIS_RAIN=['#ff5ea8','#ff9b4d','#ffe15c','#6fe0a0','#57c6ff','#8f8bff','#d27bff'];
    function bismuthRig(o){const R=rng(seedOf(o.seed??0)*7+53);let H=o.height||heightOf('bismuth',o.seed);R();
        const vk=BIS_VAR[o.variant]?o.variant:pickVar(R,BIS_VAR),V=BIS_VAR[vk],ok=BIS_OUT[o.outfitVar]?o.outfitVar:pickVar(R,BIS_OUT),OU=BIS_OUT[ok],lum=(R()-.5)*.08;
        const hv=BIS_HAIR.includes(o.hairVar)?o.hairVar:BIS_HAIR[Math.floor(R()*BIS_HAIR.length)%BIS_HAIR.length],band=o.band!=null?!!o.band:R()<.35;
        const skin=shade(o.color?hex(o.color):hex(V.skin),lum),suit=shade(hex(OU.suit),lum*.4),top=OU.top?shade(hex(OU.top),lum*.4):skin,boots=hex(OU.boots),
            pants=OU.legs==='long'?(OU.pants?hex(OU.pants):suit):skin,shorts=OU.shorts?hex(OU.shorts):suit,dc=hex(o.diamondColor||'#f1f5f9'),ink=mix(skin,[.03,.04,.1],.85),
            hairB=mix(skin,[.12,.08,.2],.7),off=R()*7|0,rain=i=>shade(hex(BIS_RAIN[(i+off)%BIS_RAIN.length]),(R()-.5)*.08),bandC=hex('#9aa0ab');
        const reb=SAP_REB.includes(o.weapon);
        const RB=slimRig(quartzRig({caste:'quartz',seed:o.seed,height:H,weapon:reb?o.weapon:'nenhuma',swordVar:o.swordVar,outfit:'macacao',marks:false}),1.16),WPN=RB.wpn;
        const s=v=>v*H,pv=n=>RB.parts[n].pivot,hipY=pv('hips')[1],bodyY=pv('body')[1],neckY=pv('head')[1],S0=pv('armL'),sw=S0[0],SY=S0[1];
        const P={hips:mesh(),body:mesh(),head:mesh(),legL:mesh(),legR:mesh(),shinL:mesh(),shinR:mesh(),footL:mesh(),footR:mesh(),armL:mesh(),armR:mesh(),foreL:mesh(),foreR:mesh()};Object.values(P).forEach(m=>m.solid=true);
        P.handL=mesh();P.handR=mesh();P.handL.solid=P.handR.solid=true;const B=P.body,Hm=P.head;
        const face=(mb,C,pts,col,e)=>{const c=pts.reduce((a,p)=>V3.add(a,V3.mul(p,1/pts.length)),[0,0,0]),n=V3.cross(V3.sub(pts[1],pts[0]),V3.sub(pts[2],pts[0])),out=V3.sub(c,C);
            const q=V3.dot3(n,out)>0?pts.slice().reverse():pts;q.length===3?mb.tri(q[0],q[1],q[2],col,e||0):mb.quad(q[0],q[1],q[2],q[3],col,e||0);};
        const faceN=(mb,pts,want,col,e)=>{const c=pts.reduce((a,p)=>V3.add(a,V3.mul(p,1/pts.length)),[0,0,0]);face(mb,V3.sub(c,want),pts,col,e);};
        // ---------------- tronco em barril e quadril largo
        const bibTop=SY-s(.05),TR=[[bodyY-s(.035),s(.122),s(.088)],[bodyY+s(.02),s(.128),s(.09)],[(bodyY+SY)/2,s(.148),s(.098)],[SY-s(.045),s(.172),s(.104)],[SY+s(.005),s(.168),s(.094)],[SY+s(.026),s(.153),s(.088)],[SY+s(.043),s(.116),s(.077)],[SY+s(.055),s(.074),s(.061)],[SY+s(.062),s(.057),s(.054)],[SY+s(.066),s(.03),s(.03)]];// ombros largos que fecham em curva no pescoço (sem cone até o queixo)
        const TS=lathe(B,TR,28,k=>k<2?suit:top);
        lathe(P.hips,[[hipY-s(.07),s(.1),s(.078)],[hipY-s(.025),s(.13),s(.092)],[hipY+s(.02),s(.134),s(.094)],[bodyY-s(.02),s(.124),s(.088)]],28,k=>OU.legs==='short'&&OU.shorts?shorts:suit);
        // peitilho e alças (frente e costas), botões; losango da Diamante no centro do peitilho
        const bw=s(.085);decal(B,TS,[[-bw*1.12,bodyY+s(.02)],[bw*1.12,bodyY+s(.02)],[bw,bibTop],[-bw,bibTop]],suit,s(.004));
        const bk=s(.07);decal(B,TS,[[-bk*1.3,bodyY+s(.02)],[bk*1.3,bodyY+s(.02)],[bk,bibTop-s(.02)],[-bk,bibTop-s(.02)]],suit,s(.004),0,true);
        [-1,1].forEach(sd=>{const sx0=sd*bw*.62,sx1=sd*sw*.72,st=s(.022);
            decal(B,TS,[[sx0-st,bibTop-s(.004)],[sx0+st,bibTop-s(.004)],[sx1+st*.8,SY+s(.03)],[sx1-st*.8,SY+s(.03)]],suit,s(.006));
            decal(B,TS,[[sd*bk*.6-st,bibTop-s(.024)],[sd*bk*.6+st,bibTop-s(.024)],[sx1+st*.8,SY+s(.03)],[sx1-st*.8,SY+s(.03)]],suit,s(.006),0,true);
            ell(B,[sx0,bibTop-s(.012),TS.z(sx0,bibTop-s(.012))+s(.008)],s(.011),s(.011),s(.006),mix(suit,[1,1,1],.55),.1,{lat:4,lon:8});});
        const gemAtChoices=['chest','shoulder','back','forearm','navel'],sd=R()<.5?-1:1,gemAt=gemAtChoices.includes(o.gemAt)?o.gemAt:gemAtChoices[Math.floor(R()*5)%5];
        const ly=(bodyY+bibTop)/2+s(.01);
        decal(B,TS,[[0,ly+s(.032)],[s(.022),ly],[0,ly-s(.032)],[-s(.022),ly]],dc,s(.009),.12);
        if(OU.belt){const by=bodyY-s(.03);lathe(B,[[by-s(.012),s(.127),s(.091)],[by+s(.012),s(.129),s(.092)]],28,()=>hex(OU.belt),{top:false,bottom:false});}
        // ---------------- pescoço grosso e cabeça de queixo largo
        tube(B,[[0,neckY-s(.02),0,s(.05)],[0,neckY+s(.05),0,s(.046)]],12,()=>skin,{});
        const hy=neckY+s(.095),HS=lathe(Hm,[[hy-s(.09),s(.03),s(.035)],[hy-s(.078),s(.058),s(.058)],[hy-s(.05),s(.074),s(.07)],[hy-s(.01),s(.08),s(.076)],[hy+s(.035),s(.078),s(.077)],[hy+s(.07),s(.062),s(.066)],[hy+s(.092),s(.03),s(.036)],[hy+s(.1),0,0]],16,()=>skin);
        const ey=hy+s(.012);
        [-1,1].forEach(sd=>{const ex=sd*s(.033),z=HS.z(ex,ey);
            ell(Hm,[ex,ey,z-s(.004)],s(.017),s(.012),s(.008),mix(skin,[1,1,1],.85),0,{lat:4,lon:10});
            ell(Hm,[ex+sd*s(.001),ey-s(.001),z+s(.002)],s(.0075),s(.0085),s(.004),ink,0,{lat:3,lon:8});
            decal(Hm,HS,[[ex-s(.022),ey+s(.026)-sd*s(.002)],[ex+s(.022),ey+s(.026)+sd*s(.002)],[ex+s(.022),ey+s(.018)+sd*s(.002)],[ex-s(.022),ey+s(.018)-sd*s(.002)]],ink,s(.008));});
        ell(Hm,[0,ey-s(.03),HS.z(0,ey-s(.03))+s(.002)],s(.012),s(.01),s(.01),shade(skin,-.06),0,{lat:4,lon:8});// nariz largo
        {const my=hy-s(.048),mw=s(.032);decal(Hm,HS,[[-mw,my+s(.006)],[mw,my+s(.006)],[mw*.6,my-s(.008)],[-mw*.6,my-s(.008)]],shade(ink,.06),s(.004));
            decal(Hm,HS,[[-mw*.8,my+s(.005)],[mw*.8,my+s(.005)],[mw*.7,my+s(.0005)],[-mw*.7,my+s(.0005)]],mix(skin,[1,1,1],.9),s(.0048));}// sorriso aberto
        // ---------------- pernas grossas: coxa, canela, botas pesadas (peças encaixadas com raios bem diferentes: junções limpas)
        [-1,1].forEach(sd=>{const L=sd>0?'L':'R',Hp=pv('leg'+L),K=pv('shin'+L),A=pv('foot'+L),sh=OU.legs==='short',shc=OU.shorts?shorts:suit,mid=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
            const m1=mid(Hp,K,.4);tube(P['leg'+L],[[Hp[0],Hp[1]+s(.02),Hp[2],s(.08)],[m1[0],m1[1],m1[2],s(.076)],[K[0],K[1]+s(.01),K[2],s(.062)]],22,(p,u)=>sh?(u<.42?shc:skin):pants,{});
            if(sh){const c0=mid(Hp,K,.3),c1=mid(Hp,K,.44);tube(P['leg'+L],[[c0[0],c0[1],c0[2],s(.084)],[c1[0],c1[1],c1[2],s(.08)]],22,()=>shade(shc,-.05),{round0:false,round1:false});}
            const mz=mid(K,A,.42),lw=OU.legs==='long'?pants:skin;
            tube(P['shin'+L],[[K[0],K[1]+s(.02),K[2],s(.054)],[mz[0],mz[1],mz[2]+s(.004),s(.054)],[A[0],A[1]+s(.03),A[2],s(.044)]],18,()=>lw,{});
            tube(P['shin'+L],[[mz[0],mz[1]-s(.005),mz[2],s(.064)],[A[0],(mz[1]+A[1])/2,A[2],s(.062)],[A[0],A[1]+s(.005),A[2],s(.06)]],18,()=>boots,{round0:false});
            tube(P['shin'+L],[[mz[0],mz[1]+s(.012),mz[2],s(.069)],[mz[0],mz[1]-s(.01),mz[2],s(.069)]],18,()=>shade(boots,.1),{});
            ell(P['foot'+L],[A[0],A[1]-s(.03),A[2]+s(.035)],s(.056),s(.04),s(.095),boots,0,{lat:6,lon:12});});
        // ---------------- braços enormes: ombro em bola, bíceps saltado, antebraço maior, punho grande
        const AR=RB.armRest;[-1,1].forEach(sd=>{const L=sd>0?'L':'R',S=AR[L].S,E=AR[L].E,F=AR[L].F,mid=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f),sl=OU.top?top:skin;
            ell(P['arm'+L],[S[0]+sd*s(.006),S[1]+s(.008),S[2]],s(.072),s(.066),s(.068),sl,0,{lat:10,lon:18});
            const b1=mid(S,E,.42),b2=mid(S,E,.75),fw=V3.norm([0,0,1]);
            tube(P['arm'+L],[[S[0],S[1],S[2],s(.064)],[b1[0],b1[1],b1[2]+s(.01),s(.074)],[b2[0],b2[1],b2[2]+s(.004),s(.066)],[E[0],E[1],E[2],s(.062)]],22,(p,u)=>OU.top&&u<.2?sl:skin,{round0:true});
            const f1=mid(E,F,.42);tube(P['fore'+L],[[E[0],E[1]-s(.01),E[2],s(.052)],[f1[0],f1[1],f1[2]+s(.004),s(.072)],[F[0],F[1]+s(.035),F[2],s(.05)]],22,()=>skin,{});
            ell(P['hand'+L],[F[0],F[1]-s(.008),F[2]+s(.004)],s(.064),s(.066),s(.062),shade(skin,-.02),0,{lat:10,lon:16});});
        // ---------------- dreads multicoloridos
        const HC=[0,hy+s(.02),-s(.006)],dread=(ctrl,ci,r)=>{const c0=rain(ci),c1=rain(ci+1);tube(Hm,ctrl.map(q=>[q[0],q[1],q[2],r*(q[3]??1)]),7,(p,u)=>mix(c0,c1,u*.8),{sub:4});};
        ell(Hm,[0,hy+s(.03),-s(.012)],s(.087),s(.082),s(.088),hairB,0,{lat:10,lon:18});// base rente (raízes)
        // raízes em volta da linha do cabelo: ponto na cúpula, a partir do ângulo (0 = frente)
        const root=(a,el)=>{const r=s(.086),ce=Math.cos(el);return [Math.sin(a)*r*ce,hy+s(.03)+Math.sin(el)*s(.082),-s(.012)+Math.cos(a)*r*ce*1.02];};
        if(hv==='soltos'){const N=20+(R()*5|0);for(let i=0;i<N;i++){const a=(-.78+1.56*((i+.5)/N))*Math.PI+Math.PI,el=.25+R()*.55,p0=root(a,el),ou=[Math.sin(a),0,Math.cos(a)],len=s(.2+R()*.12),tw=(R()-.5)*s(.04);
                const fr=Math.abs(Math.sin(a))>.8&&Math.cos(a)>-.2;// mechas da frente caem pelos ombros
                dread([[p0[0],p0[1],p0[2],1.1],[p0[0]+ou[0]*s(.04),p0[1]-s(.01),p0[2]+ou[2]*s(.04),1],[p0[0]+ou[0]*s(.06)+tw,p0[1]-len*.45,p0[2]+ou[2]*s(.06)-(fr?0:s(.02)),.95],[p0[0]+ou[0]*s(.065)+tw*1.4,p0[1]-len,p0[2]+ou[2]*s(.07)-s(.03),.8]],i,s(.016));}
            for(let i=0;i<7;i++){const a=Math.PI*(-.32+.64*i/6),p0=root(a+Math.PI,1.15),q=[Math.sin(a)*s(.03),0,-s(.04)];// topo: mechas por cima, para trás
                dread([[p0[0],p0[1],p0[2]],[p0[0]+q[0],p0[1]+s(.02),p0[2]+q[2]*.6],[p0[0]+q[0]*2,p0[1]-s(.04),p0[2]-s(.1)],[p0[0]+q[0]*2.6,p0[1]-s(.18),p0[2]-s(.13)]],i+3,s(.017));}}
        else if(hv==='rabo'){const T0=[0,hy+s(.108),-s(.05)];tube(Hm,[[T0[0],T0[1]-s(.012),T0[2]+s(.01),s(.03)],[T0[0],T0[1]+s(.012),T0[2]-s(.004),s(.032)]],12,()=>bandC,{});
            const N=16;for(let i=0;i<N;i++){const a=i/N*TAU,ox=Math.cos(a)*s(.018),oz=Math.sin(a)*s(.012),len=s(.24+R()*.08),sp=s(.05+R()*.03);
                dread([[T0[0]+ox,T0[1],T0[2]+oz],[T0[0]+ox*1.6,T0[1]+s(.05),T0[2]+oz-s(.02)],[T0[0]+ox*2+Math.cos(a)*sp*.5,T0[1]+s(.04),T0[2]-s(.09)],[T0[0]+ox*2.4+Math.cos(a)*sp,T0[1]-len*.5,T0[2]-s(.14)],[T0[0]+ox*2.6+Math.cos(a)*sp*1.2,T0[1]-len,T0[2]-s(.13)]],i,s(.016));}
            // mechas presas puxadas para o rabo (riscos coloridos na cúpula)
            for(let i=0;i<10;i++){const a=Math.PI*(-.75+1.5*i/9)+Math.PI,p0=root(a,.15),pm=[(p0[0]+T0[0])/2*1.05,(p0[1]+T0[1])/2+s(.03),(p0[2]+T0[2])/2+Math.cos(a)*s(.015)];
                const nn=V3.norm(V3.sub(pm,HC)),pm2=V3.add(HC,V3.mul(nn,s(.095)));dread([[p0[0]*1.02,p0[1],p0[2]*1.02,.8],[pm2[0],pm2[1],pm2[2],.8],[T0[0],T0[1],T0[2],.7]],i+2,s(.014));}
            for(const sx of[-1,1]){const p0=root(sx*Math.PI*.42,.55);dread([[p0[0],p0[1],p0[2]],[p0[0]+sx*s(.03),p0[1]-s(.05),p0[2]+s(.01)],[p0[0]+sx*s(.035),p0[1]-s(.13),p0[2]+s(.005)]],sx>0?1:4,s(.014));}}
        else{// curtos e armados: tufos grossos dobrando para baixo em volta da cabeça (sem cobrir o rosto)
            const Q=[];for(let el=.05;el<1.45;el+=.2){const n=Math.max(3,Math.round(16*Math.cos(el)));for(let j=0;j<n;j++)Q.push([(j+(el*7%1))/n*TAU,el]);}
            Q.forEach(([a,el],i)=>{if(Math.cos(a)>.35&&el<.9)return;const p0=root(a,el),nn=V3.norm(V3.sub(p0,[0,hy+s(.03),-s(.012)])),len=s(.03+R()*.02),dn=V3.norm([nn[0],nn[1]-.9,nn[2]]);
                dread([[p0[0]-nn[0]*s(.01),p0[1]-nn[1]*s(.01),p0[2]-nn[2]*s(.01)],[p0[0]+nn[0]*len,p0[1]+nn[1]*len,p0[2]+nn[2]*len],[p0[0]+nn[0]*len*1.2+dn[0]*len*.7,p0[1]+nn[1]*len*1.2+dn[1]*len*.7,p0[2]+nn[2]*len*1.2+dn[2]*len*.7,.85]],i,s(.021));});}
        if(band)lathe(Hm,[[hy+s(.045),s(.09),s(.089)],[hy+s(.062),s(.087),s(.087)]],20,()=>bandC,{top:false,bottom:false,rot:0});
        // ---------------- pedra embutida: moldura clara e terraços de arco-íris descendo para dentro
        const inset=(mb,p,n,sz)=>{const [u,v,w]=basis(n),k0=mb.count(),dep=sz*.42,at=(x,y,z)=>V3.add(p,V3.add(V3.mul(u,x),V3.add(V3.mul(v,y),V3.mul(w,z)))),fr=mix(hex('#e9e4f2'),skin,.15);
            const ring=(a0,a1,z,col,e)=>{const c=[[1,1],[-1,1],[-1,-1],[1,-1]];for(let i=0;i<4;i++){const A=c[i],Bq=c[(i+1)%4];faceN(mb,[at(A[0]*a0,A[1]*a0,z),at(Bq[0]*a0,Bq[1]*a0,z),at(Bq[0]*a1,Bq[1]*a1,z),at(A[0]*a1,A[1]*a1,z)],w,col,e);}};
            const wall=(a,z0,z1,col,e,outw)=>{const c=[[1,1],[-1,1],[-1,-1],[1,-1]];for(let i=0;i<4;i++){const A=c[i],Bq=c[(i+1)%4],nm=V3.norm(V3.add(V3.mul(u,(A[0]+Bq[0])*(outw?1:-1)),V3.mul(v,(A[1]+Bq[1])*(outw?1:-1))));faceN(mb,[at(A[0]*a,A[1]*a,z0),at(Bq[0]*a,Bq[1]*a,z0),at(Bq[0]*a,Bq[1]*a,z1),at(A[0]*a,A[1]*a,z1)],nm,col,e);}};
            wall(sz*1.3,-sz*.2,dep,shade(fr,-.12),0,true);ring(sz*1.3,sz,dep,fr,.05);
            const ST=4,TC=['#ff6fb5','#ffc24d','#7ee8a2','#5ab8ff','#a879ff'].map((c,i)=>shade(hex(BIS_RAIN[(i*2+off)%BIS_RAIN.length]),-.02*i));let a=sz,z=dep;
            for(let k=0;k<ST;k++){const a1=a*.72,z1=z-sz*.1;wall(a,z,z1,shade(TC[k],-.15),.25,false);ring(a,a1,z1,TC[k],.35);a=a1;z=z1;}
            ring(a,0,z,TC[ST]||TC[0],.4);
            (mb.keep=mb.keep||[]).push([k0,mb.count()]);(mb.stones=mb.stones||[]).push({caste:'bismuth',p:at(0,0,z).slice(),n:n.slice(),s:sz,color:'#c9a2e8'});};
        const gs=s(.03),Sd=sd>0?'L':'R',Ar=AR[Sd],mid=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
        if(gemAt==='chest'){const y=bibTop+s(.02);inset(B,[sd*s(.06),y,TS.z(sd*s(.06),y)],V3.norm([sd*.2,.1,1]),gs);}
        else if(gemAt==='navel'){const y=bodyY-s(.012);inset(B,[0,y,TS.z(0,y)+s(.004)],[0,0,1],gs*.9);}
        else if(gemAt==='back'){const y=SY-s(.07);inset(B,[0,y,TS.z(0,y,true)],[0,.1,-1],gs*1.1);}
        else if(gemAt==='shoulder'){const S=Ar.S;inset(P['arm'+Sd],[S[0]+sd*s(.07),S[1]-s(.01),S[2]],[sd,.15,0],gs*.95);}
        else{const q=mid(Ar.E,Ar.F,.45);inset(P['fore'+Sd],[q[0]+sd*s(.066),q[1],q[2]+s(.005)],V3.norm([sd,0,.15]),gs*.9);}
        Object.values(P).forEach(m=>smoothNormals(m,38));
        const parts=RB.parts;Object.keys(parts).forEach(n=>{if(WPN.includes(n))return;if(!P[n])delete parts[n];else{parts[n].data=P[n].data;parts[n].stones=P[n].stones||[];}});
        ['L','R'].forEach(L=>{parts['hand'+L]={data:P['hand'+L].data,pivot:AR[L].F.slice(),parent:'fore'+L,stones:[]};});
        let GSP=null;Object.keys(P).some(n=>{const st=parts[n]&&parts[n].stones[0];if(st){GSP=[n,st.p.slice(),st.n.slice()];return true;}return false;});
        const PTS=RB.pts;if(!reb){delete PTS.W;delete PTS.SH;delete PTS.WT;}delete PTS.BALL;for(const k in PTS)if(!parts[PTS[k][0]])delete PTS[k];
        // ---------------- braços que viram armas (rebeldes): o próprio braço se transforma, cristal da cor da pele com bordas iridescentes
        const BK=BIS_ARM[o.weapon]?o.weapon:null,BA=BK&&BIS_ARM[BK],SUM=[];
        // braços elásticos: gomos que preenchem o cotovelo quando o antebraço se estica (alcance de lança)
        const BDIR={},sr=BA&&BA.k==='martelo'?.086:.05;['L','R'].forEach(L=>{const E=AR[L].E,F=AR[L].F,d=V3.norm(V3.sub(F,E));BDIR[L]=d;for(let i=0;i<4;i++){const m=mesh();m.solid=true;tube(m,[[...V3.add(F,V3.mul(d,-s(.03))),s(sr)],[...V3.add(F,V3.mul(d,s(.09))),s(sr*1.04)],[...V3.add(F,V3.mul(d,s(.18))),s(sr)]],14,()=>BA&&BA.k==='martelo'?shade(skin,-.06):skin,{});smoothNormals(m,38);parts['st'+L+i]={data:m.data,pivot:F.slice(),parent:'fore'+L,stones:[]};}});
        {const metal=shade(skin,-.06),metalD=shade(skin,-.17),irid=i=>shade(skin,[.07,-.02,.03,-.1,.05,-.05,0][i%7]);
            const frame=L=>{const E=AR[L].E,F=AR[L].F,A=V3.norm(V3.sub(F,E)),z=[0,0,1],Bv=V3.norm(V3.sub(z,V3.mul(A,V3.dot3(A,z)))),N=V3.cross(A,Bv),at=(a,b,c)=>V3.add(F,V3.add(V3.mul(A,s(a)),V3.add(V3.mul(Bv,s(b)),V3.mul(N,s(c||0)))));return {E,F,A,Bv,N,at};};
            // lâmina facetada: o contorno fica afiado (espessura zero) e o miolo engrossa; faixa externa iridescente
            const blade=(mb,fr,poly,th)=>{const c=poly.reduce((q,p)=>[q[0]+p[0]/poly.length,q[1]+p[1]/poly.length],[0,0]),n=poly.length;
                for(let i=0;i<n;i++){const p0=poly[i],p1=poly[(i+1)%n],m0=[c[0]+(p0[0]-c[0])*.62,c[1]+(p0[1]-c[1])*.62],m1=[c[0]+(p1[0]-c[0])*.62,c[1]+(p1[1]-c[1])*.62];
                    [1,-1].forEach(sg=>{const C3=fr.at(c[0],c[1],-sg*th*3),cc=fr.at(c[0],c[1],sg*th),a0=fr.at(m0[0],m0[1],sg*th*.55),a1=fr.at(m1[0],m1[1],sg*th*.55);
                        face(mb,C3,[cc,a0,a1],sg>0?metal:metalD,.04);face(mb,C3,[a0,fr.at(p0[0],p0[1],0),fr.at(p1[0],p1[1],0),a1],irid(i),.25);});}};
            if(!BA);else if(BA.k==='machado'){const L='R',fr=frame(L),m=mesh();
                blade(m,fr,[[-.17,-.03],[-.05,-.05],[.12,-.045],[.21,-.02],[.27,.035],[.22,.115],[.12,.16],[0,.14],[-.09,.08],[-.17,.045]],.024);
                tube(m,[[...fr.at(-.12,0),s(.06)],[...fr.at(.02,0),s(.058)],[...fr.at(.1,-.01),s(.034)]],10,()=>metal,{});
                parts.formR={data:m.data,pivot:fr.F.slice(),parent:'foreR',stones:[]};SUM.push(['formR',fr.F.slice()]);PTS.W=['formR',fr.at(.2,.1)];}
            else if(BA.k==='martelo')['L','R'].forEach(L=>{const fr=frame(L),m=mesh(),C=fr.at(.1,0),mE=V3.add(fr.E,V3.mul(V3.sub(fr.F,fr.E),.1));
                tube(m,[[...mE,s(.066)],[...V3.add(fr.E,V3.mul(V3.sub(fr.F,fr.E),.55)),s(.088)],[...fr.at(.02,0),s(.092)],[...fr.at(.08,0),s(.085)]],12,()=>metal,{});// o antebraço engrossa até virar o cabo
                tube(m,[[...V3.add(C,V3.mul(fr.Bv,-s(.135))),s(.1)],[...V3.add(C,V3.mul(fr.Bv,s(.135))),s(.1)]],8,()=>metal,{round0:false,round1:false});
                [-1,1].forEach(e=>tube(m,[[...V3.add(C,V3.mul(fr.Bv,e*s(.135))),s(.108)],[...V3.add(C,V3.mul(fr.Bv,e*s(.165))),s(.102)]],8,()=>metalD,{round0:false,round1:false}));
                tube(m,[[...V3.add(C,V3.mul(fr.Bv,-s(.035))),s(.105)],[...V3.add(C,V3.mul(fr.Bv,s(.035))),s(.105)]],8,()=>irid(L==='L'?1:5),{round0:false,round1:false});
                parts['form'+L]={data:m.data,pivot:fr.F.slice(),parent:'fore'+L,stones:[]};SUM.push(['form'+L,C.slice()]);PTS['H'+L]=['form'+L,V3.add(C,V3.mul(fr.Bv,-s(.16)))];});
            else if(BA.k==='maca')['L','R'].forEach(L=>{const fr=frame(L),m=mesh(),C=fr.at(.04,0);ell(m,C,s(.078),s(.078),s(.078),metal,0,{lat:8,lon:12});
                const NS=16;for(let i=0;i<NS;i++){const y=1-2*(i+.5)/NS,r=Math.sqrt(1-y*y),a=i*2.39996,d=V3.norm(V3.add(V3.mul(fr.A,y),V3.add(V3.mul(fr.Bv,Math.cos(a)*r),V3.mul(fr.N,Math.sin(a)*r))));
                    if(V3.dot3(d,fr.A)<-.6)continue;tube(m,[[...V3.add(C,V3.mul(d,s(.06))),s(.026)],[...V3.add(C,V3.mul(d,s(.15))),0]],5,()=>irid(i),{round0:false,round1:false});}
                parts['form'+L]={data:m.data,pivot:fr.F.slice(),parent:'fore'+L,stones:[]};SUM.push(['form'+L,C.slice()]);PTS[L]=['form'+L,C.slice()];});
            else{// barricada: os dois braços juntos à frente viram uma parede de cristal em degraus (presa ao tronco)
                const m=mesh(),Wc=[0,SY-s(.15),s(.27)],box=(c,hx,hy,hz,col,e)=>{const v=(x,y,z)=>[c[0]+x*hx,c[1]+y*hy,c[2]+z*hz];[[[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]],[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]],[[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]],[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]],[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],[[-1,-1,-1],[-1,1,-1],[1,1,-1],[1,-1,-1]]].forEach(q=>face(m,c,q.map(p=>v(...p)),col,e));};
                box(Wc,s(.2),s(.21),s(.03),metal,0);let z=Wc[2]+s(.03);[[.175,.185,4],[.13,.14,2],[.085,.095,1],[.04,.05,6]].forEach(([hx,hy,ci],k)=>{box([Wc[0],Wc[1],z+s(.008)],s(hx),s(hy),s(.008),k?irid(ci):shade(metal,.06),k?.22:0);z+=s(.016);});
                [-1,1].forEach(e=>box([e*s(.2),Wc[1],Wc[2]],s(.02),s(.22),s(.04),irid(e>0?3:0),.2));
                parts.wall={data:m.data,pivot:[0,SY-s(.15),0],parent:'body',stones:[]};SUM.push(['wall',Wc.slice()]);PTS.SH=['wall',[0,Wc[1],z]];}
        // ferramentas de trabalho (Bismutos do império): a mão direita vira martelo, chave de fenda ou serrote; e o cenário (parede, cavalete com tábua)
        if(!BA&&!reb){const fr=frame('R'),boxM=(m,c,hx,hy,hz,col,e)=>{const v=(x,y,z)=>[c[0]+x*hx,c[1]+y*hy,c[2]+z*hz];[[[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]],[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]],[[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]],[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]],[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],[[-1,-1,-1],[-1,1,-1],[1,1,-1],[1,-1,-1]]].forEach(q=>face(m,c,q.map(p=>v(...p)),col,e));};
            const sleeve=m=>tube(m,[[...fr.at(-.06,0),s(.056)],[...fr.at(.03,0),s(.048)]],10,()=>metal,{});
            {const m=mesh(),C=fr.at(.07,0);sleeve(m);tube(m,[[...V3.add(C,V3.mul(fr.Bv,-s(.075))),s(.042)],[...V3.add(C,V3.mul(fr.Bv,s(.075))),s(.042)]],8,()=>metal,{round0:false,round1:false});
                tube(m,[[...V3.add(C,V3.mul(fr.Bv,-s(.075))),s(.046)],[...V3.add(C,V3.mul(fr.Bv,-s(.09))),s(.044)]],8,()=>metalD,{round0:false,round1:false});parts.toolHammer={data:m.data,pivot:fr.F.slice(),parent:'foreR',stones:[]};}
            {const m=mesh();sleeve(m);ell(m,fr.at(.035,0),s(.05),s(.05),s(.05),metal,0,{lat:6,lon:10});tube(m,[[...fr.at(.07,0),s(.013)],[...fr.at(.2,0),s(.011)],[...fr.at(.24,0),s(.003)]],6,()=>metalD,{flat:.4,round1:false});parts.toolScrew={data:m.data,pivot:fr.F.slice(),parent:'foreR',stones:[]};}
            {const m=mesh(),poly=[[.02,-.03]];for(let i=0;i<10;i++){const a=.04+i*.03;poly.push([a,-.03],[a+.015,-.045]);}poly.push([.35,-.03],[.35,.03],[.06,.075],[.0,.04]);sleeve(m);blade(m,fr,poly,.004);parts.toolSaw={data:m.data,pivot:fr.F.slice(),parent:'foreR',stones:[]};}
            {const m=mesh(),zW=s(.62),wc=[.62,.6,.52],wd=shade(hex('#8a7f73'),0);boxM(m,[0,s(.55),zW],s(.36),s(.55),s(.025),hex('#9c948a'),0);
                for(let r=0;r<7;r++)boxM(m,[0,s(.1+r*.15),zW-s(.026)],s(.36),s(.004),s(.003),shade(hex('#9c948a'),-.18),0);
                for(let r=0;r<7;r++)for(let c=0;c<3;c++)boxM(m,[s(-.24+c*.24+(r%2?.12:0)),s(.175+r*.15),zW-s(.026)],s(.003),s(.075),s(.003),shade(hex('#9c948a'),-.18),0);
                parts.propWall={data:m.data,pivot:[0,0,zW],parent:null,stones:[]};}
            {const m=mesh(),zB=s(.42),yB=s(.47),wood=hex('#b08455'),woodD=shade(wood,-.2);boxM(m,[0,yB,zB],s(.4),s(.014),s(.09),wood,0);
                [-1,1].forEach(e=>{boxM(m,[e*s(.28),yB-s(.03),zB],s(.012),s(.016),s(.11),woodD,0);[-1,1].forEach(f=>boxM(m,[e*s(.28),(yB-s(.04))/2,zB+f*s(.08)],s(.012),(yB-s(.04))/2,s(.012),woodD,0));});
                parts.propBoard={data:m.data,pivot:[0,0,zB],parent:null,stones:[]};}}
        }
        if(BA)return Object.assign(RB,{caste:'bismuth',rebel:true,opts:o,bisShift:true,bisDir:BDIR,bisArm:BA.k,bisSides:BA.side,weapon:'b'+BA.k,weaponKind:BK,weaponName:BA.n,forged:false,summon:SUM,boost:{fist:BA.k==='maca'?2.3:BA.k==='martelo'?1.4:1,foot:1,head:1},
            variantName:V.n+' rebelde',smoke:hex(V.skin),variant:vk,outfitVar:ok,hair:'dreads '+hv+(band?' · faixa':'')+' · '+OU.n,gemAt,gemSide:sd,gemCol:hex('#c9a2e8'),gemSpot:GSP,pts:PTS,
            clips:(BA.k==='barricada'?RB.clips.filter(k=>['idle','walk','kick','flykick','stomp','headbutt','dodge','hurt','hurtHeavy','bound','clash','stun'].includes(k)):RB.clips.filter(k=>!['powerup','summon','spindash','slide'].includes(k))).concat(['summon'],BA.k==='machado'?['bladeH','bladeV']:BA.k==='martelo'?['hammer3']:BA.k==='barricada'?['block','shieldbash']:[])});
        return Object.assign(RB,{caste:'bismuth',rebel:reb,opts:o,bisShift:true,bisWork:!reb,bisDir:BDIR,variantName:V.n+(reb?' rebelde':''),smoke:hex(V.skin),variant:vk,outfitVar:ok,hair:'dreads '+hv+(band?' · faixa':'')+' · '+OU.n,gemAt,gemSide:sd,gemCol:hex('#c9a2e8'),gemSpot:GSP,pts:PTS,
            clips:RB.clips.filter(k=>!(reb?['summon']:['powerup','summon','swingH','swingV','slam','chargeH']).includes(k)).concat(reb?[]:BIS_WORK)});}
    // =====================================================================
    // ÁGUA-MARINHA — menores que as Rubis, cabeça grande e redonda, cabelo chanel
    // (azul por padrão), vestidinho de saia em sino, olhos grandes. Quase não andam:
    // voam e flutuam com asas de água semitransparentes. O que mais muda entre elas
    // são os detalhes da roupa e o lugar da pedra.
    // =====================================================================
    const AQ_VAR={
        classica:{n:'Água-marinha',skin:'#9eeaf2',hair:'#1fb9c8',hairU:'#62e4d6',gem:'#6fd3ea',w:3},
        azul:{n:'Água-marinha Azul',skin:'#a9e4f7',hair:'#2a9fd8',hairU:'#6cd0f2',gem:'#5cbde8',w:2},
        palida:{n:'Água-marinha Pálida',skin:'#c4f2f6',hair:'#25c3c9',hairU:'#7ff0e2',gem:'#8fe3ef',w:1.5},
        marinha:{n:'Água-marinha Marinha',skin:'#8fd8ea',hair:'#1b86c4',hairU:'#4fc0e8',gem:'#3fa9dc',w:1}};
    const AQ_TOP=['gravata','laco','gola'],AQ_GEM=['cheek','undereye','mouth','forehead','nose','chin','eye','cheek','undereye','chest','neck','handback','back'];
    function aquaRig(o){const R=rng(seedOf(o.seed??0)*7+67);let H=o.height||heightOf('aquamarine',o.seed);R();
        const vk=AQ_VAR[o.variant]?o.variant:pickVar(R,AQ_VAR),V=AQ_VAR[vk],lum=(R()-.5)*.06;
        const topV=AQ_TOP.includes(o.topVar)?o.topVar:AQ_TOP[Math.floor(R()*3)%3],bootHi=R()<.55,glove=R()<.6,tuft=o.tuft!=null?!!o.tuft:R()<.45,hem=R()<.4,brow=R();
        const skin=shade(o.color?hex(o.color):hex(V.skin),lum),hairC=shade(hex(V.hair),lum*.5),hairU=hex(V.hairU),top=shade(hex(['#2f8fe0','#3a9ae6','#2b7fd6'][Math.floor(R()*3)%3]),lum*.3),
            skirt=hex(['#16399e','#1a3aa8','#21308c'][Math.floor(R()*3)%3]),dark=hex('#1b2f86'),legs=mix(skin,[1,1,1],.62),boots=hex('#1f44b0'),gl=glove?hex('#eef9ff'):skin,dc=hex(o.diamondColor||'#f1f5f9'),ink=hex('#16245e');
        // esqueleto das Quartzo encolhido: pernas curtas, tronco pequeno, braços curtos, espaço para a cabeça grande
        const reb=SAP_REB.includes(o.weapon),aw=reb?(o.weapon==='r_arco'?'r_arco':'r_espada'):'nenhuma',RB=quartzRig({caste:'quartz',seed:o.seed,height:H,weapon:aw,swordVar:'gladio',outfit:'macacao',marks:false}),kx=.62,kz=.75,KL=.56,AK=.62;
        const Y=y=>y<H*.5?y*KL:y<H*.79?H*.28+(y-H*.5)*(.27/.29):H*.55+(y-H*.79),G=q=>[q[0]*kx,Y(q[1]),q[2]*kz];
        const S0={L:RB.armRest.L.S.slice(),R:RB.armRest.R.S.slice()},AM=(sd,q)=>V3.add(G(S0[sd]),V3.mul(V3.sub(q,S0[sd]),AK)),TF=(n,q)=>/^(arm|fore)L$/.test(n)?AM('L',q):/^(arm|fore)R$/.test(n)?AM('R',q):G(q);
        // armas rebeldes: encolhem junto com a mão (escala uniforme, sem deformar); lança e martelo passam do tronco para a mão direita, com o cabo apontando à frente
        const WPN=Object.keys(RB.parts).filter(n=>['weapon','shield','shieldF','bow','bstr','arrowN','quiver'].includes(n)),FRn=AM('R',RB.armRest.R.F),g0=(RB.wG0||[0,0,0]).slice(),bodyW=!!(RB.parts.weapon&&RB.parts.weapon.parent==='body'),WX={};
        WPN.forEach(n=>{const q0=RB.parts[n].pivot.slice();WX[n]=n==='weapon'&&bodyW?{p:q=>{const d=V3.sub(q,g0);return V3.add(FRn,V3.mul([d[0],-d[2],d[1]],AK));},n:v=>[v[0],-v[2],v[1]]}:
            n==='quiver'?{p:q=>V3.add(G(q0),V3.mul(V3.sub(q,q0),AK))}:n==='weapon'?{p:q=>{const F0=q0;return AM('R',[q[0],q[1],F0[2]+(q[2]-F0[2])*.8]);}}:{p:q=>AM('L',q)};});
        WPN.forEach(n=>{const pp=RB.parts[n],X=WX[n],d=pp.data;for(let i=0;i<d.length;i+=10){const q=X.p([d[i],d[i+1],d[i+2]]),nn=X.n?X.n([d[i+3],d[i+4],d[i+5]]):null;for(let k=0;k<3;k++){d[i+k]=q[k];if(nn)d[i+3+k]=nn[k];}}
            pp.pivot=n==='weapon'&&bodyW?FRn.slice():X.p(pp.pivot);if(n==='weapon'&&bodyW)pp.parent='foreR';});
        for(const n in RB.parts){const pp=RB.parts[n];if(pp.pivot&&!WX[n])pp.pivot=TF(n,pp.pivot);}
        ['L','R'].forEach(sd=>{const A=RB.armRest[sd];RB.armRest[sd]={S:AM(sd,A.S),E:AM(sd,A.E),F:AM(sd,A.F)};});
        const TW=(n,q)=>WX[n]?WX[n].p(q):TF(n,q);
        if(RB.fist)RB.fist={L:AM('L',RB.fist.L),R:AM('R',RB.fist.R)};for(const k in RB.pts){const [n,q]=RB.pts[k];RB.pts[k]=[n,TW(n,q)];}if(RB.anch)RB.anch=RB.anch.map(([n,q])=>[n,TW(n,q)]);
        if(RB.summon)RB.summon=RB.summon.map(([n,q])=>[n,TW(n,q)]);if(RB.shieldC)RB.shieldC=TW('shield',RB.shieldC);RB.wG0=FRn.slice();
        if(RB.wpt)Object.keys(RB.wpt).forEach(k=>{if(RB.pts[k])RB.wpt[k]=RB.pts[k][1].slice();});
        RB.LL={Lt:.215*KL,Ls:.175*KL,Fh:.07*KL};RB.legLen=H*.45*KL;RB.armLen=(RB.armLen||H*.38)*AK;
        const s=v=>v*H,pv=n=>RB.parts[n].pivot,hipY=pv('hips')[1],bodyY=pv('body')[1],neckY=pv('head')[1],AR=RB.armRest,SY=AR.L.S[1],sw=AR.L.S[0];
        const P={hips:mesh(),body:mesh(),head:mesh(),legL:mesh(),legR:mesh(),shinL:mesh(),shinR:mesh(),footL:mesh(),footR:mesh(),armL:mesh(),armR:mesh(),foreL:mesh(),foreR:mesh(),wingL:mesh(),wingR:mesh()};
        Object.keys(P).forEach(k=>{if(!/^wing/.test(k))P[k].solid=true;});const B=P.body,Hm=P.head;
        const face=(mb,C,pts,col,e)=>{const c=pts.reduce((a,p)=>V3.add(a,V3.mul(p,1/pts.length)),[0,0,0]),n=V3.cross(V3.sub(pts[1],pts[0]),V3.sub(pts[2],pts[0])),out=V3.sub(c,C);
            const q=V3.dot3(n,out)>0?pts.slice().reverse():pts;q.length===3?mb.tri(q[0],q[1],q[2],col,e||0):mb.quad(q[0],q[1],q[2],q[3],col,e||0);};
        // casca de anéis (dupla face: fora e dentro), para saia e cabelo
        const shell=(mb,ring,NR,N,colO,colI,inset)=>{for(let r=0;r<NR;r++)for(let i=0;i<N;i++){const a=ring(r,i),b=ring(r,i+1),c=ring(r+1,i+1),d=ring(r+1,i),ax=[0,(a[1]+c[1])/2,0];
            face(mb,ax,[a,b,c,d],colO);if(colI){const q=[a,b,c,d].map(p=>{const v=V3.sub(p,[0,p[1],0]);return V3.sub(p,V3.mul(V3.norm(v),inset));}),cen=q.reduce((u,p)=>V3.add(u,V3.mul(p,.25)),[0,0,0]);face(mb,V3.add(cen,V3.mul(V3.sub(cen,ax),2)),q,colI);}}};
        // ---------------- tronco: blusinha azul-clara
        const TR=[[bodyY-s(.025),s(.066),s(.054)],[bodyY+s(.02),s(.062),s(.05)],[(bodyY+SY)/2,s(.07),s(.054)],[SY-s(.015),sw*.92,s(.056)],[SY+s(.012),sw*.75,s(.05)],[SY+s(.03),s(.04),s(.034)],[neckY+s(.01),s(.026),s(.024)]];
        const TS=lathe(B,TR,24,()=>top);
        if(topV==='gravata'){// gola em V escura descendo até a ponta na cintura (como gravata larga)
            decal(B,TS,[[-s(.03),SY+s(.025)],[s(.03),SY+s(.025)],[s(.004),bodyY+s(.0)],[-s(.004),bodyY+s(.0)]],dark,s(.004));}
        else if(topV==='laco'){const y=SY+s(.022),z=TS.z(0,y)+s(.008);[-1,1].forEach(e=>ell(B,[e*s(.022),y,z],s(.022),s(.014),s(.01),dark,0,{lat:5,lon:10}));ell(B,[0,y,z+s(.004)],s(.009),s(.01),s(.008),shade(dark,.1),0,{lat:4,lon:8});}
        else{lathe(B,[[SY+s(.012),s(.07),s(.058)],[SY+s(.028),s(.05),s(.045)],[SY+s(.034),s(.032),s(.032)]],24,()=>hex('#eef9ff'),{top:false});}
        // ponta do colete sobre a saia
        decal(B,TS,[[-s(.05),bodyY+s(.008)],[s(.05),bodyY+s(.008)],[0,bodyY-s(.03)],[0,bodyY-s(.03)]],top,s(.006));
        // ---------------- saia em sino (dupla face), forro mais claro, barra opcional
        const SKR=[[bodyY+s(.005),s(.068),s(.058)],[hipY+s(.02),s(.1),s(.085)],[hipY-s(.04),s(.15),s(.125)],[s(.16),s(.19),s(.16)],[s(.145),s(.195),s(.165)]],NS=36;
        const ringS=(r,i)=>{const [y,rx,rz]=SKR[r],a=i/NS*TAU,w=r>=3?1+.035*Math.sin(a*6):1;return [Math.cos(a)*rx*w,y,Math.sin(a)*rz*w];};
        shell(P.hips,ringS,SKR.length-1,NS,skirt,shade(skirt,.25),s(.006));
        if(hem){const HR=[[s(.175),s(.188),s(.158)],[s(.16),s(.191),s(.161)],[s(.145),s(.196),s(.166)]];shell(P.hips,(r,i)=>{const [y,rx,rz]=HR[r],a=i/NS*TAU,w=1+.035*Math.sin(a*6);return [Math.cos(a)*(rx+s(.003))*w,y,Math.sin(a)*(rz+s(.003))*w];},2,NS,hex('#5fb6f2'),null,0);}
        // ---------------- pernas finas e claras, botas altas ou sapatilhas
        [-1,1].forEach(sd=>{const L=sd>0?'L':'R',Hp=pv('leg'+L),K=pv('shin'+L),A=pv('foot'+L);
            tube(P['leg'+L],[[Hp[0],Hp[1]+s(.02),Hp[2],s(.034)],[K[0],K[1],K[2],s(.03)]],14,()=>legs,{});
            tube(P['shin'+L],[[K[0],K[1]+s(.005),K[2],s(.029)],[A[0],A[1]+s(.01),A[2],s(.025)]],14,()=>legs,{});
            if(bootHi)tube(P['shin'+L],[[K[0],K[1]-s(.025),K[2],s(.034)],[A[0],A[1]+s(.005),A[2],s(.031)]],14,()=>boots,{});
            ell(P['foot'+L],[A[0],A[1]-s(.016),A[2]+s(.018)],s(.028),s(.02),s(.045),boots,0,{lat:6,lon:10});});
        // ---------------- braços curtinhos, luvas brancas (ou mãos nuas)
        [-1,1].forEach(sd=>{const L=sd>0?'L':'R',S=AR[L].S,E=AR[L].E,F=AR[L].F;
            ell(P['arm'+L],S,s(.036),s(.036),s(.036),skin,0,{lat:8,lon:12});
            tube(P['arm'+L],[[S[0],S[1],S[2],s(.035)],[E[0],E[1],E[2],s(.031)]],14,()=>skin,{});
            tube(P['fore'+L],[[E[0],E[1],E[2],s(.031)],[F[0],F[1]+s(.012),F[2],s(.028)]],14,(p,u)=>glove&&u>.55?gl:skin,{});
            ell(P['fore'+L],[F[0],F[1]-s(.008),F[2]],s(.032),s(.036),s(.03),gl,0,{lat:8,lon:12});});
        // ---------------- cabeça grande e redonda, olhos enormes
        const hy=neckY+s(.128),HS=lathe(Hm,[[hy-s(.172),s(.02),s(.02)],[hy-s(.158),s(.085),s(.08)],[hy-s(.12),s(.145),s(.13)],[hy-s(.06),s(.176),s(.155)],[hy,s(.186),s(.164)],[hy+s(.06),s(.178),s(.158)],[hy+s(.12),s(.142),s(.128)],[hy+s(.16),s(.075),s(.07)],[hy+s(.176),0,0]],24,()=>skin);
        const sd=R()<.5?-1:1,gemAt=AQ_GEM.includes(o.gemAt)?o.gemAt:AQ_GEM[Math.floor(R()*AQ_GEM.length)%AQ_GEM.length];
        const ey=hy-s(.01),gSd=sd;[-1,1].forEach(e=>{const ex=e*s(.062),z=HS.z(ex,ey);if(gemAt==='eye'&&e===gSd){// a pedra ocupa o lugar do olho: só a sobrancelha fica
                const by=ey+s(.07),tl=brow<.5?e*s(.008):0;decal(Hm,HS,[[ex-s(.026),by-tl],[ex+s(.026),by+tl],[ex+s(.026),by+tl-s(.007)],[ex-s(.026),by-tl-s(.007)]],ink,s(.004));return;}const sd=e;
            ell(Hm,[ex,ey,z-s(.006)],s(.044),s(.05),s(.014),hex('#ffffff'),.05,{lat:6,lon:14});
            ell(Hm,[ex-sd*s(.004),ey-s(.006),z+s(.006)],s(.024),s(.028),s(.006),hex('#2453b8'),0,{lat:4,lon:12});
            ell(Hm,[ex-sd*s(.004),ey-s(.006),z+s(.0105)],s(.013),s(.015),s(.004),ink,0,{lat:3,lon:10});
            ell(Hm,[ex-sd*s(.012),ey+s(.006),z+s(.013)],s(.005),s(.006),s(.002),hex('#ffffff'),.4,{lat:3,lon:6});
            const by=ey+s(.07),tl=brow<.5?sd*s(.008):0;decal(Hm,HS,[[ex-s(.026),by-tl],[ex+s(.026),by+tl],[ex+s(.026),by+tl-s(.007)],[ex-s(.026),by-tl-s(.007)]],ink,s(.004));});
        {const my=hy-s(.088);decal(Hm,HS,[[-s(.018),my+s(.006)],[s(.018),my+s(.006)],[s(.012),my-s(.001)],[-s(.012),my-s(.001)]],ink,s(.003));}
        // ---------------- cabelo chanel: cúpula com franja reta, laterais descendo em ponta até as bochechas, nuca curta e um pouco armada
        const h0=Hm.data.length,HC=[0,hy,-s(.004)],NH=40,NV=14,cutY=a=>{const d=Math.abs(a);if(d<.56)return hy+s(.085);if(d<.82)return hy+s(.085)-s(.225)*Math.pow((d-.56)/.26,.75);return hy-s(.14)+s(.06)*Math.pow(Math.min(1,(d-.82)/2.3),.8);};
        const hp=(i,j)=>{const a=(i/NH-.5)*TAU,yc=cutY(a),top=hy+s(.198),v=j/NV,y=top+(yc-top)*v,rel=(y-hy)/s(.19),r=Math.sqrt(Math.max(0,1-Math.min(1,rel*rel)))*1+0,fl=1+.3*Math.max(0,Math.min(1,(hy-y)/s(.13)))+.08;
            const rx=s(.188)*Math.max(.05,r)*fl,rz=s(.168)*Math.max(.05,r)*fl;return [Math.sin(a)*rx,y,Math.cos(a)*rz+HC[2]];};
        for(let i=0;i<NH;i++)for(let j=0;j<NV;j++){const q=[hp(i,j),hp(i+1,j),hp(i+1,j+1),hp(i,j+1)];face(Hm,[0,(q[0][1]+q[2][1])/2,HC[2]],q,hairC);
            if(j===NV-1){const qi=q.map(p=>[p[0]*.93,p[1],(p[2]-HC[2])*.93+HC[2]]);face(Hm,[0,qi[0][1]+s(1),HC[2]],[q[2],q[3],qi[3],qi[2]],hairU);}
            if(j>=NV-4){const qi=q.map(p=>[p[0]*.93,p[1],(p[2]-HC[2])*.93+HC[2]]);const cc=qi.reduce((u,p)=>V3.add(u,V3.mul(p,.25)),[0,0,0]);face(Hm,V3.add(cc,V3.mul(V3.sub(cc,[0,cc[1],HC[2]]),3)),qi,hairU);}}
        if(tuft)[-1,0,1].forEach(e=>tube(Hm,[[e*s(.012),hy+s(.185),-s(.01),s(.02)],[e*s(.03),hy+s(.245),-s(.012),s(.018)],[e*s(.045),hy+s(.285),-s(.008),s(.004)]],8,()=>dark,{flat:.3}));
        // ---------------- asas de água: dois lobos de cada lado, translúcidas, com reflexo
        const lobe=(mb,c,a,b,th,tilt,col,e)=>{const ct=Math.cos(tilt),st=Math.sin(tilt),pt=(u,v)=>{const x=a*Math.cos(u)*Math.cos(v),y=b*Math.sin(u)*Math.cos(v),z=th*Math.sin(v);return [c[0]+x*ct-y*st,c[1]+x*st+y*ct,c[2]+z];};
            const NU=20,NVv=6;for(let i=0;i<NU;i++)for(let j=0;j<NVv;j++){const u0=i/NU*TAU,u1=(i+1)/NU*TAU,v0=-Math.PI/2+j/NVv*Math.PI,v1=-Math.PI/2+(j+1)/NVv*Math.PI;face(mb,c,[pt(u0,v0),pt(u1,v0),pt(u1,v1),pt(u0,v1)],col,e);}};
        const WP={L:[s(.025),SY-s(.025),-s(.045)],R:[-s(.025),SY-s(.025),-s(.045)]},wc=hex('#b4f1ff');
        [-1,1].forEach(sd=>{const L=sd>0?'L':'R',p=WP[L],m=P['wing'+L];
            lobe(m,[p[0]+sd*s(.15),p[1]+s(.09),p[2]-s(.03)],s(.15),s(.085),s(.012),sd*.5,wc,.35);
            lobe(m,[p[0]+sd*s(.11),p[1]-s(.075),p[2]-s(.03)],s(.095),s(.058),s(.011),-sd*.55,wc,.35);
            lobe(m,[p[0]+sd*s(.17),p[1]+s(.12),p[2]-s(.02)],s(.045),s(.018),s(.004),sd*.5,hex('#ffffff'),.8);
            ell(m,[p[0]+sd*s(.32),p[1]+s(.19),p[2]-s(.03)],s(.012),s(.016),s(.01),wc,.4,{lat:4,lon:8});});
        // ---------------- imperiais: o laço de cabelo é uma varinha disfarçada; projéteis de energia azulada
        const WM={};if(!reb){const bc=hex('#1b2f86'),bk=hex('#4fb4ff'),bx=-s(.178),by=hy+s(.095),bz=s(.035);WM.hairBow={m:mesh(),pv:[bx,by,bz],par:'head'};const hb=WM.hairBow.m;
            [-1,1].forEach(e=>ell(hb,[bx-s(.01),by+e*s(.006),bz+e*s(.036)],s(.014),s(.026),s(.036),bc,.06,{lat:6,lon:12}));ell(hb,[bx-s(.018),by,bz],s(.012),s(.015),s(.015),bk,.35,{lat:5,lon:10});
            [-1,1].forEach(e=>tube(hb,[[bx-s(.012),by,bz+e*s(.008),s(.007)],[bx-s(.01),by-s(.05),bz+e*s(.024),s(.005)]],6,()=>bc,{}));
            const F=AR.R.F;WM.wand={m:mesh(),pv:F.slice(),par:'foreR'};const wd=WM.wand.m,L=s(.2);
            tube(wd,[[F[0],F[1],F[2]-s(.03),s(.007)],[F[0],F[1],F[2]+L,s(.005)]],8,(p,u)=>u>.9?bk:hex('#eef9ff'),{});
            [-1,1].forEach(e=>ell(wd,[F[0]+e*s(.02),F[1],F[2]+L],s(.022),s(.015),s(.008),bc,.08,{lat:5,lon:10}));ell(wd,[F[0],F[1],F[2]+L+s(.006)],s(.012),s(.012),s(.012),bk,.7,{lat:5,lon:10});
            const S=AR.R.S,B0=[S[0],S[1],S[2]+Math.hypot(...V3.sub(F,S))+L];RB.boltP=B0;
            for(let i=0;i<8;i++){const m=mesh();ell(m,B0,s(.024),s(.024),s(.03),hex('#7fd4ff'),.9,{lat:5,lon:10});ell(m,[B0[0],B0[1],B0[2]+s(.006)],s(.013),s(.013),s(.016),hex('#ffffff'),1,{lat:4,lon:8});
                ell(m,[B0[0],B0[1],B0[2]-s(.04)],s(.013),s(.013),s(.03),hex('#4fb4ff'),.8,{lat:4,lon:8});ell(m,[B0[0],B0[1],B0[2]-s(.08)],s(.007),s(.007),s(.022),hex('#4fb4ff'),.7,{lat:3,lon:6});WM['bolt'+i]={m,pv:B0.slice(),par:'hips'};}}
        // ---------------- pedra (gota facetada): lugar sorteado
        const so={stoneColor:V.gem},gs=s(.03),Sd=sd>0?'L':'R',fg=(x,y,sc,nx,ny)=>setStone(Hm,'aquamarine',so,[x,y,HS.z(x,y)+s(.004)],V3.norm([nx||0,ny||0,1]),gs*sc);
        if(gemAt==='undereye')fg(sd*s(.064),ey-s(.058),.6,sd*.2,-.05);// logo abaixo do olho, como uma lágrima
        else if(gemAt==='mouth')fg(sd*s(.042),hy-s(.1),.45,sd*.3,-.2);// pinta no canto da boca
        else if(gemAt==='forehead')fg(0,hy+s(.058),.62,0,.25);// testa, logo abaixo da franja
        else if(gemAt==='nose')fg(0,hy-s(.046),.5,0,-.05);// ponta do nariz
        else if(gemAt==='chin')fg(0,hy-s(.128),.62,0,-.5);// queixo
        else if(gemAt==='eye')fg(sd*s(.062),ey-s(.004),1.05,sd*.15,0);// no lugar de um olho
        else if(gemAt==='cheek'){const x=sd*s(.075),y=ey-s(.068);setStone(Hm,'aquamarine',so,[x,y,HS.z(x,y)+s(.004)],V3.norm([sd*.35,-.1,1]),gs*.8);}
        else if(gemAt==='chest'){const y=topV==='laco'?SY-s(.005):SY-s(.03);setStone(B,'aquamarine',so,[0,y,TS.z(0,y)+s(.006)],[0,0,1],gs);}
        else if(gemAt==='neck')setStone(B,'aquamarine',so,[0,neckY+s(.02),s(.024)],[0,0,1],gs*.75);
        else if(gemAt==='back')setStone(B,'aquamarine',so,[0,(SY+bodyY)/2,TS.z(0,(SY+bodyY)/2,true)-s(.006)],[0,0,-1],gs);
        else{const F=AR[Sd].F;setStone(P['fore'+Sd],'aquamarine',so,[F[0]+sd*s(.026),F[1]-s(.006),F[2]],[sd,0,0],gs*.7);}
        Object.keys(P).forEach(k=>{if(!/^wing/.test(k))smoothNormals(P[k],38);else smoothNormals(P[k],60);});
        const parts=RB.parts;Object.keys(parts).forEach(n=>{if(WX[n])return;if(!P[n])delete parts[n];else{parts[n].data=P[n].data;parts[n].stones=P[n].stones||[];}});
        ['L','R'].forEach(L=>{parts['wing'+L]={data:P['wing'+L].data,pivot:WP[L],parent:'body',stones:[],alpha:.5};});
        for(const n in WM){smoothNormals(WM[n].m,40);parts[n]={data:WM[n].m.data,pivot:WM[n].pv,parent:WM[n].par,stones:[]};}
        let GSP=null;Object.keys(P).some(n=>{const st=parts[n]&&parts[n].stones[0];if(st){GSP=[n,st.p.slice(),st.n.slice()];return true;}return false;});
        const PTS=RB.pts;['W','W2','SH','WT','BALL'].forEach(k=>{if(!(PTS[k]&&WX[PTS[k][0]]))delete PTS[k];});PTS.H=['head',[0,hy,s(.16)]];PTS.C=['body',[0,SY-s(.04),s(.06)]];if(WM.bolt0)for(let i=0;i<8;i++)PTS['B'+i]=['bolt'+i,WM['bolt'+i].pv.slice()];for(const k in PTS)if(!parts[PTS[k][0]])delete PTS[k];
        return Object.assign(RB,{caste:'aquamarine',aqua:true,variantName:V.n,smoke:hex(V.skin),variant:vk,hair:'chanel'+(tuft?' · topete':'')+' · '+{gravata:'gola em V',laco:'laço',gola:'gola branca'}[topV]+(bootHi?' · botas':' · sapatilhas')+(hem?' · barra clara':''),
            gemAt,gemSide:sd,gemCol:hex(V.gem),gemSpot:GSP,pts:PTS,clips:RB.clips.filter(k=>!['leappunch','stomp','spindash','slide','powerup','summon','runpunch','slash1','chop1','stab1'].includes(k)).concat(['run','wave','land'],aw==='r_espada'?['aqDashSlash','aqDashStab','aqDiveCut']:aw==='r_arco'?['aqDashKick']:['aqWand']),wandOn:!reb,weaponName:reb?RB.weaponName:'Varinha (laço de cabelo)'});}
    // voo: sempre flutuando, pernas soltas, asas batendo; andar = voar inclinada para a frente
    // golpes armados (rebeldes) adaptados ao voo: giros no ar, mergulhos, cambalhota; e de vez em quando ela pousa com os pés no chão
    const AQ_HOLD=[0,0,0,0,-.55,-.15,-1.75,-1.25,.15,.6,-.4,0];// [quadril rx, quadril ry, subida, avanço, braçoD rx, braçoD rz, antebraçoD rx, inclinação da arma, braçoE rx, braçoE rz, antebraçoE rx, tronco rx]
    const AQ_KEYS={
        thrust:[[0,AQ_HOLD],[.28,[-.15,0,.06,-.05,-1.1,-.35,-1.3,0,-.6,.35,-.7,-.1]],[.45,[.55,0,.02,.32,-2.27,-.1,0,.02,.9,.35,-.2,.15]],[.64,[.55,0,.02,.32,-2.27,-.1,0,.02,.9,.35,-.2,.15]],[1.15,AQ_HOLD]],
        swingH:[[0,AQ_HOLD],[.2,[0,-.4,.05,0,-.35,-1.25,-.2,0,-.2,.9,-.3,0]],[.535,[0,6.2832+.6,.12,.1,-.35,-1.15,-.15,.05,-.2,.9,-.3,0]],[.75,[0,6.2832+1.1,.1,.1,-.45,-.7,-.3,.2,-.2,.9,-.3,0]],[1.35,[0,6.2832,0,0,-.55,-.15,-1.75,-1.25,.15,.6,-.4,0]]],
        swingV:[[0,AQ_HOLD],[.22,[-.25,0,.1,0,-2.75,-.2,-.5,-2,-2.3,.3,-.5,-.1]],[.55,[6.2832+.35,0,.06,.14,-1.35,-.1,-.15,.6,-1.2,.2,-.3,.1]],[.78,[6.2832+.35,0,.06,.14,-1.35,-.1,-.15,.6,-1.2,.2,-.3,.1]],[1.4,[6.2832,0,0,0,-.55,-.15,-1.75,-1.25,.15,.6,-.4,0]]],
        slam:[[0,AQ_HOLD],[.55,[-.3,0,.55,-.05,-2.9,-.15,-.3,-2.5,-2.7,.25,-.3,-.15]],[.8,[.3,0,.38,.08,-2.6,-.15,-.3,-1.6,-2.2,.25,-.3,0]],[.98,[.6,0,-.1,.2,-1.97,-.08,-.1,1.25,-1.5,.2,-.2,.2]],[1.35,[.55,0,-.1,.2,-1.97,-.08,-.1,1.25,-1.5,.2,-.2,.2]],[2.1,AQ_HOLD]],
        chargeH:[[0,AQ_HOLD],[.3,[.45,.35,.02,0,-.9,-1.3,-.2,0,.6,.4,-.3,.1]],[.71,[.45,-.55,.02,0,-1.6,-.35,-.1,.25,.6,.4,-.3,.1]],[1.0,[.45,-.7,.02,0,-1.5,-.2,-.2,.3,.6,.4,-.3,.1]],[1.6,AQ_HOLD]]};
    function aqKeys(K,T){let i=0;while(i<K.length-2&&T>K[i+1][0])i++;const [t0,a]=K[i],[t1,b]=K[i+1],u=ez0((T-t0)/(t1-t0));return a.map((v,k)=>v+(b[k]-v)*u);}
    function aquaPose(rig,clip,t,o){o=o||{};const H=rig.H,wk=o.noWeapon&&clip!=='summon'?'':rig.weapon||'',nw=o.noWeapon&&UNARMED.includes(clip);
        if(rig.clips&&!rig.clips.includes(clip)&&!nw&&!['hurt','hurtHeavy','flinch','flinchHeavy'].includes(clip))clip='idle';
        // pouso ocasional: fora dos duelos, o ócio às vezes vira pousar no chão por alguns segundos
        let land=-1;if(clip==='land')land=PT0(t,o.period||PER.land);else if(clip==='idle'&&o.noWeapon===undefined&&!o.noLand){const c=(t+(rig.H*997)%19)%19;if(c>12)land=(c-12)/7*PER.land;}
        const fly=['idle','walk','run','wave','aqWand'].includes(clip),T=PT0(t,o.period||PER[clip]||1.5),K=AQ_KEYS[clip]&&(wk==='lanca'||wk==='martelo')?aqKeys(AQ_KEYS[clip],T):null;
        const P=quartzPose(rig,fly||K||land>=0||(['aqDashSlash','aqDashStab','aqDiveCut','aqDashKick'].includes(clip)&&!nw)?'idle':clip,t,o),pul=(a,b,c,d)=>T<a?0:T<b?ez0((T-a)/(b-a)):T<c?1:T<d?1-ez0((T-c)/(d-c)):0;
        // g: quanto está pousada (0 = voando, 1 = pés no chão)
        const g=land>=0?ez0(land/.9)*(1-ez0((land-5.25)/.45)):['stun','bound'].includes(clip)?1:0;
        let lift=H*(.1+.018*Math.sin(t*2.4))*(1-g),f=clip==='run'?3.4:clip==='walk'?2.6:1.9,tilt=0;
        const legsDangle=(k,tl)=>{const sw=Math.sin(t*1.7);['L','R'].forEach((L,i)=>{const e=i?-1:1,q=P['leg'+L]||{},r=P['shin'+L]||{},u=P['foot'+L]||{},m=(x,y)=>(x||0)*(1-k)+y*k;
            P['leg'+L]={rx:m(q.rx,.1+i*.06+tl*.5+.06*sw*e),rz:(q.rz||0)*(1-k)};P['shin'+L]={rx:m(r.rx,.3+i*.06+tl*.4)};P['foot'+L]={rx:m(u.rx,.55)};});};
        const DS=['aqDashSlash','aqDashStab','aqDiveCut','aqDashKick'].includes(clip)&&!nw;
        if(DS){// investidas em voo: recua, dispara à frente como um risco d'água, golpeia e volta planando
            const D=o.dash!=null?o.dash:H*1.3,hT=HITS[clip](rig)[0][0],w0=clip==='aqDiveCut'?.45:hT-.25,go=ez0((T-w0)/(hT-w0)),ov=T<hT?0:Math.sin(Math.min(1,(T-hT)/.25)*Math.PI/2),back=ez0((T-(hT+.3))/(PER[clip]-hT-.35)),wu=ez0(T/w0)*(1-go);
            const z=-H*.1*wu+(D*go+H*.12*ov)*(1-back);P.hips=Object.assign({},P.hips);P.hips.t=[0,(P.hips.t||[0,0,0])[1],z];
            const fwd=go*(1-back);let hrx=-.2*wu+.6*fwd-.25*back*(1-back)*4*.3;
            if(clip==='aqDashSlash'){// corte horizontal de passagem: a lâmina vem cruzada no peito e abre para fora
                const sw=ez0((T-(hT-.12))/.2);P.armR={rx:-1.57-hrx*.9-.2*wu,rz:.75*(1-sw)-1.25*sw,ry:-.2};P.foreR={rx:-.25*(1-sw)};P.weapon={rx:1.35};P.armL={rx:.7*fwd,rz:.45};P.foreL={rx:-.3};}
            else if(clip==='aqDashStab'){// estocada-dardo: corpo deitado, espada à frente como a ponta de uma flecha
                hrx=-.25*wu+1.05*fwd;P.armR={rx:-1.1*wu-(1.57+hrx)*fwd,rz:-.15};P.foreR={rx:-1.3*wu*(1-fwd)};P.weapon={rx:1.2*wu+1.5*fwd};P.armL={rx:1.0*fwd-.3*wu,rz:.35};P.foreL={rx:-.2};}
            else if(clip==='aqDiveCut'){// sobe alto com a espada erguida e mergulha em diagonal cortando de cima
                const up=ez0(T/.45)*(1-ez0((T-.45)/.3));lift+=H*.35*up-H*.06*fwd;hrx=-.3*up+.7*fwd;const sw=ez0((T-.55)/.22);
                P.armR={rx:-2.8*(1-sw)-(1.2+hrx)*sw,rz:-.15};P.foreR={rx:-.4*(1-sw)};P.weapon={rx:-.3*(1-sw)+1.3*sw};P.armL={rx:-2.4*up+.8*fwd,rz:.3};P.foreL={rx:-.3};}
            else{// voadora com os dois pés à frente, arco na mão
                hrx=-.15*wu-.55*fwd;['L','R'].forEach((L,i)=>{P['leg'+L]={rx:.2*wu-1.25*fwd,rz:(i?-1:1)*.06};P['shin'+L]={rx:1.3*wu+.05*fwd};P['foot'+L]={rx:-.35*fwd};});P.armL={rx:-.28,rz:.35*fwd+.06};P.foreL={rx:-.6};P.armR={rx:.5*fwd,rz:-.4*fwd};P.foreR={rx:-.3};}
            P.hips.rx=hrx;P.body={rx:clip==='aqDashKick'?.2*fwd:.1*fwd};P.head={rx:-.45*Math.max(0,hrx)+.15*Math.max(0,-hrx)};tilt=Math.max(0,hrx);f=1.9+3*fwd;
            if(clip!=='aqDashKick')legsDangle(1,tilt);}
        else if(K){const [hrx,hry,lf,hz,arx,arz,frx,wp,alx,alz,flx,brx]=K;P.hips=Object.assign({},P.hips,{rx:hrx,ry:hry});P.hips.t=[0,(P.hips.t||[0,0,0])[1]+H*lf,H*hz+(clip==='chargeH'?(quartzPose(rig,clip,t,o).hips||{t:[0,0,0]}).t[2]:0)];
            P.body={rx:brx};P.head={rx:-.4*brx-.05*Math.max(0,hrx)};P.armR={rx:arx,rz:arz};P.foreR={rx:frx};P.armL={rx:alx,rz:alz};P.foreL={rx:flx};P.weapon={rx:wp-((clip==='swingV'?0:hrx)+brx+arx+frx)};
            tilt=Math.max(0,Math.min(.6,hrx%TAU));f=2.8;if(clip==='slam'&&T>.9&&T<1.6){const c=pul(.9,.98,1.3,1.6);lift-=H*.0;P.legL={rx:-.9*c+.3*(1-c)};P.shinL={rx:1.3*c+.3*(1-c)};P.footL={rx:-.4*c};P.legR={rx:-.7*c+.3*(1-c)};P.shinR={rx:1.1*c+.3*(1-c)};P.footR={rx:-.4*c};}
            else legsDangle(1,tilt);}
        else if(fly&&land<0){const tl=clip==='run'?.55:clip==='walk'?.28:0;tilt=tl;P.hips=Object.assign({},P.hips,{rx:(P.hips&&P.hips.rx||0)+tl});legsDangle(1,tl);P.body={rx:-tl*.3};P.head={rx:-tl*.4-.04};
            if(clip==='idle'||clip==='aqWand'){P.armL={rz:.6,rx:.15};P.foreL={rz:-1.7,rx:-.3};P.armR={rx:-.55,rz:-.15};P.foreR={rx:-1.75};}// mão na cintura e punho erguido
            else if(clip==='wave'){const w=Math.sin(t*9);P.armR={rz:-.6,rx:.15};P.foreR={rz:1.7,rx:-.3};P.armL={rz:1.95,rx:-.2};P.foreL={rz:.55+.45*w};P.head={rx:.05,rz:.08};}
            else{const k=clip==='run'?1:.6;P.armL={rx:.5*k,rz:.25};P.armR={rx:.5*k,rz:-.25};P.foreL={rx:-.2};P.foreR={rx:-.2};}}
        else if(land>=0){// pousada: pés no chão, asas recolhidas; espreguiça, depois mãos para trás olhando em volta; agacha e decola de novo
            legsDangle(1-g,0);const L=land,st=pul(1.3,1.8,2.3,2.8),bk=pul(2.8,3.2,4.7,5.1),cr=pul(5.0,5.2,5.3,5.5),hop=L>5.3?Math.sin(Math.min(1,(L-5.3)/.5)*Math.PI)*.06:0;
            P.hips=Object.assign({},P.hips);P.hips.t=(P.hips.t||[0,0,0]).slice();P.hips.t[1]+=-H*.04*cr+H*hop;if(L>1&&L<1.25){P.hips.t[1]-=H*.025*Math.sin((L-1)/.25*Math.PI);}
            if(cr>0&&g>.3)['L','R'].forEach(sd=>{P['leg'+sd]={rx:-.5*cr};P['shin'+sd]={rx:1*cr};P['foot'+sd]={rx:-.5*cr};});
            P.armL={rz:.6*(1-st)*(1-bk)+2.05*st+.25*bk,rx:.15*(1-st-bk)+.55*bk};P.foreL={rz:-1.7*(1-st)*(1-bk)+.5*st,rx:-.3*(1-st)-1.3*bk};
            P.armR={rx:-.55*(1-st)*(1-bk)+.55*bk,rz:-.15*(1-st-bk)-2.05*st-.25*bk};P.foreR={rx:-1.75*(1-st)*(1-bk)-1.3*bk,rz:-.5*st};
            P.body={rx:-.18*st+.04*Math.sin(L*3.3)*bk};P.head={rx:-.25*st+.05,ry:.6*Math.sin((L-2.8)*1.9)*bk,rz:.08*st};f=1.9+2.4*(1-g);}
        else{// golpes e reações em pé das Quartzo: no ar, sem passos — pernas soltas acompanhando
            if(clip==='slash1'){P.hips=Object.assign({},P.hips,{ry:(P.hips&&P.hips.ry||0)+TAU*ez0(T/.42)});lift+=H*.05*Math.sin(Math.min(1,T/.7)*Math.PI);}// giro no ar com a lâmina aberta
            else if(clip==='chop1'){const up=ez0(T/.33)*(1-ez0((T-.33)/.14)),dv=pul(.33,.47,.6,1.0);lift+=H*(.16*up-.05*dv);P.hips=Object.assign({},P.hips,{rx:(P.hips&&P.hips.rx||0)-.25*up+.4*dv});P.armR=Object.assign({},P.armR,{rx:(P.armR&&P.armR.rx||0)+.25*up-.4*dv});tilt=.4*dv;}// sobe e mergulha cortando
            else if(clip==='stab1'){const d=pul(.2,.38,.5,.85);P.hips=Object.assign({},P.hips,{rx:(P.hips&&P.hips.rx||0)+.5*d});P.hips.t=(P.hips.t||[0,0,0]).slice();P.hips.t[2]+=H*.18*d;P.armR=Object.assign({},P.armR,{rx:(P.armR&&P.armR.rx||0)-.5*d});P.armL={rx:.7*d,rz:.3};tilt=.5*d;}// estocada em mergulho, como um dardo
            else if(clip==='shieldbash'){tilt=.45*pul(.5,.75,1.05,1.5);P.hips=Object.assign({},P.hips,{rx:(P.hips&&P.hips.rx||0)+tilt});P.armL=Object.assign({},P.armL,{rx:(P.armL&&P.armL.rx||0)-tilt});f=3.4;}// investida voando atrás do escudo
            else if(clip==='block'){const k=Math.min(1,T/.2);['L','R'].forEach(sd=>{P['leg'+sd]={rx:-.9*k};P['shin'+sd]={rx:1.6*k};P['foot'+sd]={rx:.3*k};});P.wingL={ry:.9*k};P.wingR={ry:-.9*k};}// encolhida atrás do escudo, asas fechando à frente
            if(clip!=='block'&&!['stun','bound'].includes(clip))legsDangle(['kick'].includes(clip)?.35:1,tilt);}
        // segura lança/martelo na mão direita (o cabo sai da mão), fora dos golpes próprios
        if(!K&&(wk==='lanca'||wk==='martelo')&&!['hurt','hurtHeavy','stun','bound'].includes(clip)){P.armR={rx:-.55,rz:-.15};P.foreR={rx:-1.75};P.weapon={rx:.55};}
        else if(!K&&(wk==='lanca'||wk==='martelo'))P.weapon={rx:.3};
        if(ONEH.includes(wk)&&clip==='idle'&&land<0){P.armR={rx:-.35,rz:-.3};P.foreR={rx:-1.05};P.weapon={rx:.1};}// lâmina erguida ao lado, à frente do corpo
        if(wk==='escudo'&&(fly||land>=0)&&land<1){P.armL={rx:-.35,rz:.15};P.foreL={rx:-1.3};}
        if(wk==='arco'&&(fly||land>=0)&&land<1){P.armL={rx:-.28,rz:.06};P.foreL={rx:-.6};}
        if(rig.wandOn){const n=8;if(clip==='aqWand'){// tira o laço do cabelo, ele vira varinha; rajada de mini projéteis e guarda de volta
                const a=ez0(T/.3),pt=ez0((T-.38)/.3),bk=ez0((T-1.62)/.35),rl=ez0((T-2.05)/.4),hair=a*(1-pt)+bk*(1-rl),aim=pt*(1-bk),fl=T>.85&&T<1.55?Math.abs(Math.sin((T-.85)/.085*Math.PI))*.14:0;
                P.armR={rx:-.55*(1-hair-aim)-2.5*hair-1.5*aim,rz:-.15*(1-hair-aim)-.55*hair-.05*aim};P.foreR={rx:-1.75*(1-hair-aim)-1.9*hair-.05*aim-fl,rz:.3*hair};P.head=Object.assign({},P.head,{rz:-.12*hair});
                const ws=T<.3||T>2.1?.001:Math.max(.001,ez0((T-.3)/.12)*(1-ez0((T-1.98)/.12)));P.wand={s:ws,rx:1.55*aim+.2*hair};P.hairBow={s:T>.3&&T<2.1?.001:1};
                P.hips=Object.assign({},P.hips,{rx:(P.hips&&P.hips.rx||0)-.08*fl});const D=o.dash!=null?o.dash:H*2.2;
                for(let i=0;i<n;i++){const ti=.85+i*.085,u=(T-ti)/.3,sx=[.0,.12,-.1,.06,-.14,.1,-.05,.03][i],sy=[.06,-.04,.1,-.08,.02,.12,-.1,.0][i];
                    P['bolt'+i]=u<0||u>1?{s:.001}:{t:[H*sx*Math.sin(Math.PI*u),H*sy*Math.sin(Math.PI*u),D*u],s:1.2+.35*Math.sin(t*40+i)};}}
            else{P.wand={s:.001};P.hairBow={};for(let i=0;i<n;i++)P['bolt'+i]={s:.001};}}
        P.hips=Object.assign({},P.hips);P.hips.t=(P.hips.t||[0,0,0]).map((v,i)=>i===1?v+lift:v);
        const wf=Math.sin(t*TAU*f);if(!P.wingL)P.wingL={ry:(.3+.38*wf)*(1-g)+(1.05+.04*wf)*g};if(!P.wingR)P.wingR={ry:-((.3+.38*wf)*(1-g)+(1.05+.04*wf)*g)};
        return P;}
    // ---------------- Morganitas: nobres baixinhas (um pouco mais altas que as Rubis), quimono longo arrastando no chão,
    // mangas largas, cabelo liso e caído com franja reta e mechas presas; laços e fitas; olhar de pálpebra reta
    const MG_VAR={
        rosa:{n:'Morganita',skin:'#ff9dcf',hair:'#e8667f',kimono:'#e8538b',trim:'#f7a35c',obi:'#fbd0dc',inner:'#ffe4ec',eye:'#7a1c36',gem:'#f49ab8',w:3},
        carmim:{n:'Morganita Carmim',skin:'#fb8cc0',hair:'#c9365e',kimono:'#f7b394',trim:'#ef7f86',obi:'#f9c6ab',inner:'#ffdccf',eye:'#5e1427',gem:'#e86f96',w:2.5},
        nevada:{n:'Morganita Nevada',skin:'#ffb4dc',hair:'#f3ecf1',kimono:'#d9457c',trim:'#ffffff',obi:'#f7c3d7',inner:'#ffffff',eye:'#6d2a44',gem:'#f6b5cc',w:1.5},
        coral:{n:'Morganita Coral',skin:'#ff9db8',hair:'#ea7a72',kimono:'#c93a5a',trim:'#f3c47d',obi:'#fde1d3',inner:'#fff0e6',eye:'#6a1f2a',gem:'#f59aa6',w:1.5},
        petala:{n:'Morganita Pétala',skin:'#f096dc',hair:'#f39ab6',kimono:'#fbe3ec',trim:'#e8538b',obi:'#e8538b',inner:'#ffffff',eye:'#7a2a48',gem:'#f7b3c9',w:1}};
    const MG_REB=['r_lanca','r_espada','r_arco'],MG_HAIR=['hime','hime','solta','coques','fita','rabo','trancas','kanzashi','bob'],MG_GEM=['chest','chest','obi','cheek','handback'],MG_RIB=['#f0b44c','#ffffff','#b8174a','#ffd5e5','#7d1d3f'];
    function morgRig(o){const R=rng(seedOf(o.seed??0)*7+71);let H=o.height||heightOf('morganite',o.seed);R();
        const vk=MG_VAR[o.variant]?o.variant:pickVar(R,MG_VAR),V=MG_VAR[vk],lum=(R()-.5)*.06,hv=MG_HAIR.includes(o.hairVar)?o.hairVar:MG_HAIR[Math.floor(R()*MG_HAIR.length)%MG_HAIR.length];
        const skin=shade(o.color?hex(o.color):hex(V.skin),lum),hairC=shade(hex(V.hair),lum*.5),hairU=shade(hairC,-.2),kim=shade(hex(V.kimono),lum*.4),kimD=shade(kim,-.18),trim=hex(V.trim),obi=hex(V.obi),inner=hex(V.inner),
            ink=hex('#3a1020'),eyeC=hex(V.eye),blush=mix(skin,hex('#f05a86'),.45),gold=hex('#f0b44c'),goldD=hex('#c98a2c'),rib=hex(MG_RIB[Math.floor(R()*MG_RIB.length)%MG_RIB.length]),cuffs=hv==='bob'||hv==='kanzashi'?false:hv!=='solta'||R()<.3;
        // esqueleto das Quartzo: ombros estreitos, tronco curto e pernas um pouco mais curtas (somem sob o quimono)
        const reb=MG_REB.includes(o.weapon),RB=quartzRig({caste:'quartz',seed:o.seed,height:H,weapon:reb?o.weapon:'nenhuma',swordVar:o.swordVar,diamondColor:o.diamondColor,outfit:'macacao',marks:false}),kx=.8,kz=.85,KL=.9,AK=.82;
        const Y=y=>y<H*.5?y*KL:H*.5*KL+(y-H*.5)*(.24/.29),G=q=>[q[0]*kx,Y(q[1]),q[2]*kz];
        const S0={L:RB.armRest.L.S.slice(),R:RB.armRest.R.S.slice()},AM=(sd,q)=>V3.add(G(S0[sd]),V3.mul(V3.sub(q,S0[sd]),AK)),anc=n=>{let k=n,g=0;while(k&&g++<12){if(/^(arm|fore)[LR]$/.test(k))return k;k=RB.parts[k]&&RB.parts[k].parent;}return n;},TF=(n0,q)=>{const n=anc(n0);return /^(arm|fore)L$/.test(n)?AM('L',q):/^(arm|fore)R$/.test(n)?AM('R',q):G(q);};
        // armas da rebelde (naginata, katana ou arco): as malhas acompanham o braço que as segura, sem deformar
        const WPN=Object.keys(RB.parts).filter(n=>['weapon','shield','shieldF','bow','bstr','arrowN','quiver'].includes(n)||/^whip\d+$/.test(n));
        WPN.forEach(n=>{const pp=RB.parts[n],d=pp.data;for(let i=0;i<d.length;i+=10){const q=TF(n,[d[i],d[i+1],d[i+2]]);d[i]=q[0];d[i+1]=q[1];d[i+2]=q[2];}(pp.stones||[]).forEach(st=>st.p=TF(n,st.p));});
        if(RB.wG0)RB.wG0=TF('foreR',RB.wG0);if(RB.shieldC)RB.shieldC=TF('foreL',RB.shieldC);if(RB.summon)RB.summon=RB.summon.map(([n,q])=>[n,TF(n,q)]);
        for(const n in RB.parts){const pp=RB.parts[n];if(pp.pivot)pp.pivot=TF(n,pp.pivot);}
        ['L','R'].forEach(sd=>{const A=RB.armRest[sd];RB.armRest[sd]={S:AM(sd,A.S),E:AM(sd,A.E),F:AM(sd,A.F)};});
        if(RB.fist)RB.fist={L:AM('L',RB.fist.L),R:AM('R',RB.fist.R)};for(const k in RB.pts){const [n,q]=RB.pts[k];RB.pts[k]=[n,TF(n,q)];}if(RB.anch)RB.anch=RB.anch.map(([n,q])=>[n,TF(n,q)]);
        RB.LL={Lt:.215*KL,Ls:.175*KL,Fh:.07*KL};RB.legLen=H*.45*KL;RB.armLen=(RB.armLen||H*.38)*AK;
        const s=v=>v*H,pv=n=>RB.parts[n].pivot,hipY=pv('hips')[1],bodyY=pv('body')[1],neckY=pv('head')[1],AR=RB.armRest,SY=AR.L.S[1],sw=AR.L.S[0];
        const P={hips:mesh(),body:mesh(),head:mesh(),legL:mesh(),legR:mesh(),shinL:mesh(),shinR:mesh(),footL:mesh(),footR:mesh(),armL:mesh(),armR:mesh(),foreL:mesh(),foreR:mesh(),sleeveL:mesh(),sleeveR:mesh(),hairL:mesh(),hairR:mesh(),hairB:mesh()};
        Object.keys(P).forEach(k=>P[k].solid=true);const B=P.body,Hm=P.head,Hp=P.hips;
        const face=(mb,C,pts,col,e)=>{const c=pts.reduce((a,p)=>V3.add(a,V3.mul(p,1/pts.length)),[0,0,0]),n=V3.cross(V3.sub(pts[1],pts[0]),V3.sub(pts[2],pts[0])),out=V3.sub(c,C);
            const q=V3.dot3(n,out)>0?pts.slice().reverse():pts;q.length===3?mb.tri(q[0],q[1],q[2],col,e||0):mb.quad(q[0],q[1],q[2],q[3],col,e||0);};
        // ---------------- quimono: parte de baixo longa, alargando até o chão, com cauda arrastando atrás
        // saia: volume nos quadris e queda reta que alarga até o chão (barra reta de quimono); atrás, a mesma parede
        // se curva suavemente para fora e vira a cauda no chão — uma superfície só, sem emenda
        const PF=[[s(.0),s(.262)],[s(.07),s(.256)],[s(.15),s(.245)],[s(.23),s(.222)],[hipY-s(.02),s(.17)],[hipY+s(.04),s(.112)],[bodyY+s(.005),s(.088)]];
        const PZ=[.9,.9,.9,.9,.88,.86,.84],CR=(p0,p1,p2,p3,t)=>.5*(2*p1+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t);
        const prof=[];for(let k=0;k<PF.length-1;k++){const g=i=>PF[Math.max(0,Math.min(PF.length-1,i))],gz=i=>PZ[Math.max(0,Math.min(PZ.length-1,i))],D=4;
            for(let d=0;d<D;d++){const t=d/D;prof.push([CR(g(k-1)[0],g(k)[0],g(k+1)[0],g(k+2)[0],t),CR(g(k-1)[1],g(k)[1],g(k+1)[1],g(k+2)[1],t),CR(gz(k-1),gz(k),gz(k+1),gz(k+2),t)]);}}
        prof.push([PF[PF.length-1][0],PF[PF.length-1][1],PZ[PZ.length-1]]);
        const radAt=y=>{let k=0;while(k<prof.length-2&&y>prof[k+1][0])k++;const [y0,r0,z0]=prof[k],[y1,r1,z1]=prof[k+1],f=Math.max(0,Math.min(1,(y-y0)/((y1-y0)||1)));return [r0+(r1-r0)*f,z0+(z1-z0)*f];};
        const NA=48,ang=i=>Math.PI/2+i/NA*TAU,bk=a=>Math.max(0,-Math.sin(a)),Lt=s(.36),yTop=prof[prof.length-1][0],NB=14,NU=prof.length-1;
        // atrás, um volume extra que nasce suave nos quadris e cresce até o chão (cauda): a saia inteira se inclina, sem emenda
        const yS=hipY-s(.01),YS=[...new Set([.004,.014,.028,.048,.075,.11,.15,.2,.26,.33].map(v=>s(v)).filter(y=>y<yS-s(.03)).concat(prof.map(q=>q[0]).filter(y=>y>=s(.33))))].sort((x,y)=>x-y);
        const column=a=>{const w=Math.pow(bk(a),1.6),tr=y=>Lt*w*Math.pow(Math.max(0,1-y/yS),3),pts=[],r0=radAt(s(.004))[0]+tr(s(.004));
            [[s(.02)+s(.02)*w,s(.002)],[s(.008)+s(.01)*w,s(.003)]].forEach(([dr,y])=>pts.push([r0+dr,y,radAt(0)[1]+(1-radAt(0)[1])*w*.5,true]));
            YS.forEach((y,k)=>{const [r,kz]=radAt(y);pts.push([r+tr(y),y,kz+(1-kz)*w*.5*Math.pow(Math.max(0,1-y/yS),2),k===0]);});
            return pts.map(([r,y,kz,t])=>({p:[Math.cos(a)*r,y,Math.sin(a)*r*kz],tr:t}));};
        const cols=[];for(let i=0;i<=NA;i++)cols.push(column(ang(i)));
        for(let k=0;k<cols[0].length-1;k++)for(let i=0;i<NA;i++){const A=cols[i][k],Bq=cols[i+1][k],C=cols[i+1][k+1],D=cols[i][k+1];
            face(Hp,[0,(A.p[1]+C.p[1])/2-s(.15),0],[A.p,Bq.p,C.p,D.p],A.tr?trim:kim);}
        {const T=prof[prof.length-1];for(let i=0;i<NA;i++){const a0=ang(i),a1=ang(i+1);face(Hp,[0,T[0]-s(.1),0],[[0,T[0],0],[Math.cos(a0)*T[1],T[0],Math.sin(a0)*T[1]*T[2]],[Math.cos(a1)*T[1],T[0],Math.sin(a1)*T[1]*T[2]]],kim);}}
        const RS={z:(x,y)=>{const [r,kz]=radAt(y);return r*kz*Math.sqrt(Math.max(0,1-(x/r)*(x/r)))*Math.cos(Math.PI/NA);}};
        // aba da frente (sobreposição do quimono): faixa clara descendo da cintura até a barra
        decal(Hp,RS,[[s(.0),bodyY],[s(.018),bodyY],[s(.085),s(.03)],[s(.05),s(.03)]],trim,s(.005));
        // ---------------- tronco: gola cruzada em camadas, faixa obi larga com laço nas costas
        const TR=[[bodyY-s(.03),s(.088),s(.074)],[bodyY+s(.03),s(.088),s(.072)],[(bodyY+SY)/2,s(.098),s(.078)],[SY-s(.015),sw*.98,s(.08)],[SY+s(.012),sw*.72,s(.066)],[neckY+s(.005),s(.034),s(.03)]];
        const TS=lathe(B,TR,28,()=>kim);
        decal(B,TS,[[-s(.034),neckY],[s(.034),neckY],[s(.004),bodyY+s(.05)],[-s(.004),bodyY+s(.05)]],inner,s(.003));
        decal(B,TS,[[s(.026),neckY+s(.004)],[s(.046),neckY-s(.004)],[-s(.004),bodyY+s(.05)],[-s(.024),bodyY+s(.05)]],trim,s(.005));
        decal(B,TS,[[-s(.046),neckY-s(.004)],[-s(.026),neckY+s(.004)],[s(.024),bodyY+s(.05)],[s(.004),bodyY+s(.05)]],trim,s(.007));
        lathe(B,[[bodyY-s(.03),s(.094),s(.08)],[bodyY+s(.055),s(.097),s(.082)]],28,()=>obi);
        {const OB=[[bodyY-s(.03),s(.098),s(.084)],[bodyY+s(.055),s(.1),s(.086)]],OS=lathe(B,[[bodyY+s(.005),s(.099),s(.085)],[bodyY+s(.02),s(.1),s(.086)]],28,()=>trim);
            [-1,1].forEach(e=>{ell(B,[e*s(.05),bodyY+s(.03),-s(.1)],s(.05),s(.034),s(.022),obi,0,{lat:6,lon:12});tube(B,[[e*s(.012),bodyY+s(.015),-s(.1),s(.014)],[e*s(.03),bodyY-s(.06),-s(.11),s(.012)],[e*s(.04),bodyY-s(.12),-s(.11),s(.006)]],8,()=>obi,{});});
            ell(B,[0,bodyY+s(.025),-s(.105)],s(.02),s(.022),s(.018),trim,.05,{lat:5,lon:10});}
        // rebelde: tasuki (cordão que prende as mangas) cruzado nas costas e passando pelos ombros
        const cord=hex('#7d1d3f'),band=hex('#fff4f7'),bandR=hex('#c2185b');
        if(reb){[-1,1].forEach(e=>{const sx=e*sw*.78,yb=bodyY+s(.06);tube(B,[[sx,SY-s(.03),TS.z(sx,SY-s(.03))+s(.006),s(.008)],[sx*1.05,SY+s(.014),s(.0),s(.008)],[sx*.95,SY-s(.03),TS.z(sx,SY-s(.03),true)-s(.006),s(.008)],[-e*s(.05),yb+s(.02),TS.z(-e*s(.05),yb+s(.02),true)-s(.007),s(.008)],[-e*s(.085),yb,TS.z(-e*s(.085),yb,true)-s(.005),s(.008)]],6,()=>cord,{});});
            ell(B,[0,(SY+bodyY)/2+s(.01),TS.z(0,(SY+bodyY)/2+s(.01),true)-s(.012)],s(.014),s(.014),s(.01),cord,.05,{lat:4,lon:8});}
        // ---------------- braços: mangas largas (furisode) que caem como painéis; mãos finas
        [-1,1].forEach(sd=>{const L=sd>0?'L':'R',S=AR[L].S,E=AR[L].E,F=AR[L].F,M=V3.mul(V3.add(E,F),.5);
            ell(P['arm'+L],S,s(.05),s(.045),s(.05),kim,0,{lat:8,lon:12});
            tube(P['arm'+L],[[S[0],S[1],S[2],s(.047)],[E[0],E[1],E[2],s(.05)]],14,()=>kim,{});
            tube(P['fore'+L],[[E[0],E[1],E[2],s(.05)],[F[0],F[1]+s(.035),F[2],s(.075)],[F[0],F[1]+s(.016),F[2],s(.08)]],14,(p,u)=>u>.86?trim:kim,{});
            ell(P['fore'+L],[F[0],F[1]-s(.012),F[2]+s(.004)],s(.017),s(.03),s(.022),skin,0,{lat:6,lon:10});
            tube(P['fore'+L],[[F[0]+sd*s(.012),F[1]-s(.01),F[2]+s(.016),s(.006)],[F[0]+sd*s(.016),F[1]-s(.03),F[2]+s(.026),s(.004)]],6,()=>skin,{});
            const sl=P['sleeve'+L],sk=reb?.45:1;ell(sl,[M[0]+sd*s(.012),M[1]-s(.09)*sk,M[2]],s(.04),s(.13)*sk,s(.085)*(reb?.8:1),kim,0,{lat:10,lon:16});
            ell(sl,[M[0]+sd*s(.012),M[1]-s(.205)*sk+(reb?s(.012):0),M[2]],s(.036),s(.016),s(.07)*(reb?.8:1),trim,0,{lat:4,lon:12});
            const A=pv('foot'+L);ell(P['foot'+L],[A[0],s(.012),A[2]+s(.06)],s(.024),s(.014),s(.03),hex('#fff6f8'),0,{lat:5,lon:10});});
        // ---------------- cabeça: rosto largo e reto, bochechas coradas, olhos de pálpebra reta
        const hy=neckY+s(.098),HS=lathe(Hm,[[hy-s(.112),s(.03),s(.03)],[hy-s(.1),s(.095),s(.085)],[hy-s(.07),s(.122),s(.108)],[hy-s(.02),s(.13),s(.116)],[hy+s(.05),s(.128),s(.114)],[hy+s(.1),s(.1),s(.09)],[hy+s(.122),0,0]],24,()=>skin);
        const ey=hy-s(.005);[-1,1].forEach(e=>{const ex=e*s(.048);
            decal(Hm,HS,[[ex-s(.027),ey+s(.006)],[ex+s(.027),ey+s(.006)],[ex+s(.022),ey-s(.018)],[ex-s(.022),ey-s(.018)]],hex('#ffffff'),s(.002));
            decal(Hm,HS,[[ex-s(.012),ey+s(.006)],[ex+s(.012),ey+s(.006)],[ex+s(.01),ey-s(.016)],[ex-s(.01),ey-s(.016)]],eyeC,s(.003));
            decal(Hm,HS,[[ex-s(.004)-e*s(.004),ey+s(.004)],[ex+s(.004)-e*s(.004),ey+s(.004)],[ex+s(.004)-e*s(.004),ey-s(.002)],[ex-s(.004)-e*s(.004),ey-s(.002)]],hex('#ffffff'),s(.004),.3);
            decal(Hm,HS,[[ex-s(.032),ey+s(.013)],[ex+s(.032),ey+s(.013)],[ex+s(.032),ey+s(.004)],[ex-s(.032),ey+s(.004)]],ink,s(.004));// pálpebra reta, meio fechada
            decal(Hm,HS,[[ex-s(.03),ey+s(.016)],[ex+s(.03),ey+s(.016)],[ex+s(.03),ey+s(.012)],[ex-s(.03),ey+s(.012)]],skin,s(.0035));
            const bx=e*s(.076),by=hy-s(.042);ell(Hm,[bx,by,HS.z(bx,by)-s(.002)],s(.022),s(.017),s(.006),blush,.05,{lat:4,lon:12});});
        decal(Hm,HS,[[-s(.008),hy-s(.066)],[s(.008),hy-s(.066)],[s(.006),hy-s(.071)],[-s(.006),hy-s(.071)]],shade(ink,.25),s(.003));
        // ---------------- cabelo: cúpula lisa, franja reta, nuca; mechas laterais enormes (presas por argolas) e cortina nas costas
        const HC=[0,hy,-s(.006)],NH=48,NV=22,top=hy+s(.142),BKL={rabo:hy-s(.095),kanzashi:hy-s(.095),bob:hy-s(.13)}[hv],cutY=a=>{const d=Math.abs(a),lo=BKL??bodyY+s(.03);if(hv==='bob')return d<.62?hy+s(.04):d<.9?hy+s(.04)-s(.15)*ez0((d-.62)/.28):hy-s(.11)-s(.02)*Math.min(1,(d-.9)/1.2);return d<.62?hy+s(.04):d<1.35?hy-s(.02):d<1.8?hy-s(.02)+(lo-hy+s(.02))*ez0((d-1.35)/.45):lo;};
        const hp=(i,j)=>{const a=(i/NH-.5)*TAU,yc=cutY(a),y=top+(yc-top)*j/NV,rel=(y-hy)/s(.145),r=rel>0?Math.sqrt(Math.max(0,1-rel*rel)):1,fl=1.06+.04*Math.max(0,Math.min(1,(hy-y)/s(.1)))+.06*Math.max(0,Math.min(1,(hy-s(.1)-y)/s(.25)));
            return [Math.sin(a)*s(.146)*Math.max(.04,r)*fl,y,Math.cos(a)*s(.134)*Math.max(.04,r)*fl+HC[2]];};
        for(let i=0;i<NH;i++)for(let j=0;j<NV;j++){const q=[hp(i,j),hp(i+1,j),hp(i+1,j+1),hp(i,j+1)];face(Hm,[0,(q[0][1]+q[2][1])/2,HC[2]],q,hairC);
            const qi=q.map(p=>[p[0]*.95,p[1],(p[2]-HC[2])*.95+HC[2]]);if(j>=NV-5){const cc=qi.reduce((u,p)=>V3.add(u,V3.mul(p,.25)),[0,0,0]);face(Hm,V3.add(cc,V3.mul(V3.sub(cc,[0,cc[1],HC[2]]),3)),qi,hairU);}
            if(j===NV-1)face(Hm,[0,q[2][1]+s(1),HC[2]],[q[2],q[3],qi[3],qi[2]],hairU);}
        // mechas laterais (penduradas, presas por argolas douradas e abertas em leque na ponta)
        const side={coques:.62,solta:1.2,rabo:.7,kanzashi:.48,bob:.42}[hv]??1,HP={L:[s(.13),hy-s(.01),s(.02)],R:[-s(.13),hy-s(.01),s(.02)]};
        [-1,1].forEach(e=>{const L=e>0?'L':'R',m=P['hair'+L],x=v=>e*s(v),Ln=side;
            if(hv==='trancas'){// tranças: gomos alternados descendo até a cintura, laço e pincel na ponta
                tube(m,[[x(.12),hy+s(.02),s(.02),s(.05)],[x(.155),hy-s(.05),s(.03),s(.06)]],14,()=>hairC,{});const N=10;
                for(let k=0;k<N;k++){const f=k/(N-1),y=hy-s(.07)-f*s(.33),r=s(.05)-f*s(.016),w=(k%2?1:-1)*s(.012);
                    ell(m,[x(.158)+w,y,s(.032)-w*.4],r*.95,r*.8,r*.95,k%2?hairC:shade(hairC,-.06),0,{lat:6,lon:12,rot:k%2?.6:-.6});}
                const yb=hy-s(.43);[-1,1].forEach(k=>ell(m,[x(.158)+k*s(.028),yb+s(.004),s(.05)],s(.03),s(.018),s(.01),rib,.05,{lat:5,lon:10}));ell(m,[x(.158),yb,s(.052)],s(.012),s(.012),s(.01),shade(rib,-.15),.05,{lat:4,lon:8});
                tube(m,[[x(.158),yb-s(.005),s(.032),s(.026)],[x(.16),yb-s(.06),s(.032),s(.03)],[x(.162),yb-s(.1),s(.032),s(.004)]],10,()=>hairC,{});return;}
            if(hv==='bob')return;const rk={kanzashi:.5,rabo:.8}[hv]??1;
            tube(m,[[x(.12),hy+s(.02),s(.02),s(.05)*rk],[x(.16),hy-s(.06),s(.035),s(.085)*rk],[x(.17),hy-s(.2*Ln),s(.035),s(.098)*rk],[x(.165),hy-s(.32*Ln),s(.035),s(.075)*rk],[x(.16),hy-s(.37*Ln),s(.035),s(.055)*rk]],16,()=>hairC,{round1:!cuffs});
            if(cuffs){const cy=hy-s(.375*Ln);tube(m,[[x(.16),cy+s(.022),s(.035),s(.058)],[x(.16),cy-s(.022),s(.035),s(.058)]],16,(p,u)=>gold,{});
                [-1,1].forEach(k=>decal);for(let k=0;k<3;k++)tube(m,[[x(.16)+s(.0),cy+s(.012)-k*s(.013),s(.035)+s(.054),s(.004)],[x(.16)+e*s(.03),cy+s(.012)-k*s(.013),s(.035)+s(.045),s(.004)]],5,()=>goldD,{});
                for(let k=0;k<5;k++){const an=(k/4-.5)*1.5,dx=Math.sin(an)*s(.06),dz=Math.cos(an)*s(.03);tube(m,[[x(.16),cy-s(.02),s(.035),s(.045)],[x(.16)+e*dx*.5,cy-s(.07),s(.035)+dz*.5,s(.038)],[x(.16)+e*dx,cy-s(.11),s(.035)+dz-s(.01),s(.006)]],10,()=>hairC,{});}}
            else for(let k=0;k<3;k++)tube(m,[[x(.16)+(k-1)*e*s(.035)*rk,hy-s(.36*Ln),s(.035),s(.035)*rk],[x(.162)+(k-1)*e*s(.04)*rk,hy-s(.36*Ln)-s(.08)*rk,s(.035),s(.01)]],10,()=>hairC,{});
            if(hv==='solta'||hv==='fita'){const by=hy+s(.06);[-1,1].forEach(k=>ell(Hm,[x(.14),by+k*s(.006),s(.02)+k*s(.03)],s(.016),s(.022),s(.03),rib,.05,{lat:5,lon:10}));ell(Hm,[x(.148),by,s(.02)],s(.014),s(.014),s(.014),shade(rib,-.15),.05,{lat:4,lon:8});
                [-1,1].forEach(k=>tube(Hm,[[x(.15),by-s(.01),s(.02)+k*s(.006),s(.006)],[x(.165),by-s(.09),s(.025)+k*s(.02),s(.005)]],6,()=>rib,{}));}});
        // cortina lisa nas costas, até a cintura
        if(0){const m=P.hairB,NU=16,NW=10,yt=hy-s(.03),yb=bodyY+s(.01),cp=(u,v)=>{const y=yt+(yb-yt)*v,w=s(.13)+s(.03)*v,x=(u-.5)*2*w,z=-s(.1)-s(.03)*v-s(.03)*(1-Math.pow((u-.5)*2,2));return [x,y,z];};
            for(let i=0;i<NW;i++)for(let j=0;j<NU;j++){const q=[cp(i/NW,j/NU),cp((i+1)/NW,j/NU),cp((i+1)/NW,(j+1)/NU),cp(i/NW,(j+1)/NU)],c=q.reduce((u,p)=>V3.add(u,V3.mul(p,.25)),[0,0,0]);
                face(m,V3.add(c,[0,0,s(1)]),q.map(p=>V3.add(p,[0,0,s(.012)])),hairU);face(m,V3.add(c,[0,0,-s(1)]),q,hairC);}}
        // rebelde: hachimaki (faixa na testa) com as pontas soltas atrás
        if(reb){const yb=hy+s(.062),N=28,rr=a=>[Math.sin(a)*s(.147),yb,Math.cos(a)*s(.136)-s(.006)];for(let i=0;i<N;i++){const a0=i/N*TAU,a1=(i+1)/N*TAU,p0=rr(a0),p1=rr(a1),h=s(.014);
                face(Hm,[0,yb,-s(.006)],[[p0[0],p0[1]-h,p0[2]],[p1[0],p1[1]-h,p1[2]],[p1[0],p1[1]+h,p1[2]],[p0[0],p0[1]+h,p0[2]]],band);}
            ell(Hm,[0,yb,s(.136)],s(.016),s(.012),s(.006),bandR,.1,{lat:4,lon:10});
            [-1,1].forEach(e=>tube(Hm,[[e*s(.012),yb,-s(.142),s(.009)],[e*s(.04),yb-s(.06),-s(.16),s(.008)],[e*s(.055),yb-s(.13),-s(.165),s(.004)]],6,()=>band,{flat:.5}));}
        // enfeites: coques com fita, ou um laço grande no alto
        if(hv==='coques')[-1,1].forEach(e=>{const c=[e*s(.09),hy+s(.13),-s(.02)];ell(Hm,c,s(.06),s(.055),s(.055),hairC,0,{lat:8,lon:12});
            tube(Hm,[[c[0]-e*s(.02),c[1]-s(.04),c[2]+s(.02),s(.014)],[c[0]+e*s(.03),c[1]-s(.03),c[2]+s(.035),s(.014)]],8,()=>rib,{});ell(Hm,[c[0]+e*s(.035),c[1]-s(.035),c[2]+s(.04)],s(.022),s(.016),s(.012),rib,.05,{lat:4,lon:10});});
        if(hv==='rabo'){// rabo alto no topo de trás, caindo em curva até a cintura, com laço na base
            const b=[0,hy+s(.115),-s(.1)];tube(Hm,[[b[0],b[1],b[2]+s(.03),s(.042)],[0,b[1]+s(.005),b[2]-s(.045),s(.05)],[0,hy+s(.01),-s(.175),s(.06)],[0,hy-s(.17),-s(.165),s(.058)],[0,hy-s(.32),-s(.15),s(.042)],[0,hy-s(.41),-s(.14),s(.004)]],16,()=>hairC,{});
            tube(Hm,[[0,b[1]+s(.02),b[2]-s(.02),s(.05)],[0,b[1]-s(.015),b[2]-s(.045),s(.05)]],14,()=>rib,{});
            [-1,1].forEach(e=>{ell(Hm,[e*s(.055),b[1]+s(.02),b[2]-s(.05)],s(.05),s(.03),s(.018),rib,.05,{lat:6,lon:12});tube(Hm,[[e*s(.012),b[1]-s(.01),b[2]-s(.06),s(.009)],[e*s(.04),b[1]-s(.11),b[2]-s(.08),s(.007)],[e*s(.05),b[1]-s(.18),b[2]-s(.085),s(.004)]],6,()=>rib,{});});
            ell(Hm,[0,b[1]+s(.003),b[2]-s(.055)],s(.018),s(.02),s(.016),shade(rib,-.15),.05,{lat:5,lon:10});}
        if(hv==='kanzashi'){// coque alto (nihongami) com grampos dourados, flores e pingentes
            const c=[0,hy+s(.12),-s(.06)];ell(Hm,c,s(.1),s(.075),s(.085),hairC,0,{lat:10,lon:16});ell(Hm,[0,c[1]+s(.075),c[2]+s(.005)],s(.07),s(.045),s(.05),hairC,0,{lat:8,lon:14});
            [-1,1].forEach(e=>ell(Hm,[e*s(.095),c[1]+s(.03),c[2]+s(.02)],s(.045),s(.05),s(.05),shade(hairC,-.04),0,{lat:8,lon:12}));
            tube(Hm,[[0,c[1]-s(.03),c[2]-s(.05),s(.03)],[0,c[1]-s(.03),c[2]-s(.105),s(.03)]],12,()=>rib,{});
            [[1,.4],[-1,.7]].forEach(([e,tl],n)=>{const p0=[e*s(.03),c[1]+s(.03),c[2]-s(.05)],p1=[e*s(.17),c[1]+s(.05+.04*tl),c[2]+s(.02)];tube(Hm,[p0,p1].map(q=>[...q,s(.006)]),6,()=>gold,{});
                for(let k=0;k<5;k++){const an=k/5*TAU;ell(Hm,[p1[0]+Math.cos(an)*s(.02),p1[1]+Math.sin(an)*s(.02),p1[2]+s(.005)],s(.014),s(.014),s(.008),k%2?rib:mix(rib,hex('#ffffff'),.5),.08,{lat:4,lon:8});}
                ell(Hm,p1,s(.01),s(.01),s(.01),gold,.1,{lat:4,lon:8});
                for(let k=0;k<3;k++){const dx=(k-1)*s(.014),yb=p1[1]-s(.05+.015*(k%2));tube(Hm,[[p1[0]+dx,p1[1]-s(.015),p1[2]],[p1[0]+dx,yb,p1[2]]].map(q=>[...q,s(.0025)]),4,()=>goldD,{});ell(Hm,[p1[0]+dx,yb-s(.006),p1[2]],s(.008),s(.01),s(.008),n?gold:rib,.1,{lat:4,lon:6});}});}
        if(hv==='fita'||hv==='hime'&&R()<.5){const c=[0,hy+s(.15),-s(.07)];[-1,1].forEach(e=>ell(Hm,[e*s(.06),c[1]+s(.01),c[2]],s(.06),s(.035),s(.02),rib,.05,{lat:6,lon:12}));ell(Hm,c,s(.022),s(.024),s(.02),shade(rib,-.15),.05,{lat:5,lon:10});
            [-1,1].forEach(e=>tube(Hm,[[e*s(.01),c[1]-s(.01),c[2]-s(.01),s(.01)],[e*s(.04),c[1]-s(.12),c[2]-s(.04),s(.008)],[e*s(.05),c[1]-s(.2),c[2]-s(.05),s(.004)]],6,()=>rib,{}));}
        // ---------------- pedra: coração facetado, lugar sorteado
        const sd=R()<.5?-1:1,gemAt=MG_GEM.includes(o.gemAt)?o.gemAt:MG_GEM[Math.floor(R()*MG_GEM.length)%MG_GEM.length],so={stoneColor:V.gem},gs=s(.034),Sd=sd>0?'L':'R';
        if(gemAt==='chest'){const y=SY-s(.035);setStone(B,'morganite',so,[0,y,TS.z(0,y)+s(.01)],[0,0,1],gs);}
        else if(gemAt==='obi')setStone(B,'morganite',so,[0,bodyY+s(.012),s(.088)],[0,0,1],gs*.85);
        else if(gemAt==='cheek'){const x=sd*s(.078),y=hy-s(.044);setStone(Hm,'morganite',so,[x,y,HS.z(x,y)+s(.004)],V3.norm([sd*.3,0,1]),gs*.7);}
        else if(gemAt==='back')setStone(B,'morganite',so,[0,(SY+bodyY)/2+s(.02),TS.z(0,(SY+bodyY)/2+s(.02),true)-s(.006)],[0,0,-1],gs);
        else{const F=AR[Sd].F;setStone(P['fore'+Sd],'morganite',so,[F[0]+sd*s(.012),F[1]-s(.012),F[2]+s(.02)],V3.norm([sd*.4,0,1]),gs*.6);}
        // cabeça e cabelo maiores (proporção das referências), crescendo a partir do pescoço
        const HK=1.22,hk=q=>[q[0]*HK,neckY+(q[1]-neckY)*HK,q[2]*HK];['head','hairL','hairR'].forEach(k=>{const d=P[k].data;for(let i=0;i<d.length;i+=10){const q=hk([d[i],d[i+1],d[i+2]]);d[i]=q[0];d[i+1]=q[1];d[i+2]=q[2];}(P[k].stones||[]).forEach(st=>{st.p=hk(st.p);st.s*=HK;});});
        HP.L=hk(HP.L);HP.R=hk(HP.R);const hyK=hk([0,hy,0])[1];
        Object.keys(P).forEach(k=>smoothNormals(P[k],k==="hips"?89:40));
        // pele rosa-pastel com leve brilho próprio: a franja sombreia o rosto e o deixava acinzentado
        ['head','foreL','foreR'].forEach(k=>{const d=P[k].data;for(let i=0;i<d.length;i+=10)if(Math.abs(d[i+6]-skin[0])+Math.abs(d[i+7]-skin[1])+Math.abs(d[i+8]-skin[2])<.02)d[i+9]=Math.max(d[i+9],.3);});
        const parts=RB.parts;Object.keys(parts).forEach(n=>{if(WPN.includes(n))return;if(!P[n])delete parts[n];else{parts[n].data=P[n].data;parts[n].stones=P[n].stones||[];}});
        ['L','R'].forEach(L=>{const E=AR[L].E,F=AR[L].F;parts['sleeve'+L]={data:P['sleeve'+L].data,pivot:V3.mul(V3.add(E,F),.5),parent:'fore'+L,stones:[]};parts['hair'+L]={data:P['hair'+L].data,pivot:HP[L],parent:'head',stones:[]};});
        
        let GSP=null;['body','head','foreL','foreR'].some(n=>{const st=parts[n]&&parts[n].stones[0];if(st){GSP=[n,st.p.slice(),st.n.slice()];return true;}return false;});
        const PTS=RB.pts;(reb?['BALL']:['W','W2','SH','WT','BALL']).forEach(k=>delete PTS[k]);PTS.H=['head',[0,hyK,s(.16)]];PTS.C=['body',[0,SY-s(.04),s(.08)]];for(const k in PTS)if(!parts[PTS[k][0]])delete PTS[k];
        return Object.assign(RB,{caste:'morganite',morg:true,variantName:V.n,smoke:hex(V.skin),variant:vk,hair:{hime:'mechas presas (hime)',solta:'solto com laços',coques:'coques com fitas',fita:'laço grande nas costas',rabo:'rabo alto com laço',trancas:'tranças com laços',kanzashi:'coque com kanzashi',bob:'chanel reto (hime curto)'}[hv],hairVar:hv,
            gemAt,gemSide:sd,gemCol:hex(V.gem),gemSpot:GSP,pts:PTS,clips:reb?RB.clips.filter(k=>!['kick','flykick','leappunch','stomp','spindash','slide','powerup','summon','runpunch','headbutt'].includes(k)).concat(['run','mgSpin']):RB.clips.filter(k=>!['kick','flykick','leappunch','stomp','spindash','slide','powerup','summon','runpunch'].includes(k)).concat(['run','gesture','inspect','panic'])},
            reb?{rebel:true,morgReb:true,variantName:V.n+' rebelde',unarmed:['attack','dodge','mgSpin']}:{});}
    // Morganita: passinhos curtos, mãos unidas à frente; às vezes um gesto elegante; mangas e mechas sempre caindo
    // =====================================================================
    // PIROPO — aristocrata de baile (referências enviadas): paleta vermelho-rosada, um pouco mais alta que as Quartzo;
    // cabelo armado em bolhas redondas, visor semitransparente sobre olhos e testa, corpete com gola em V branca e
    // ombreiras bufantes, mangas em sino angulosas, peplum sextavado, saia enorme e bufante ABERTA na frente (forro com
    // losangos), coxas grossas e canelas finas com meias claras (ou escuras), sapatilhas pontudas; às vezes um leque
    const PY_VAR={
        carmesim:{n:'Piropo',skin:'#f27aa6',hair:'#c3164e',dress:'#e0245e',dressD:'#a3123f',band:'#ff5c95',lining:'#e8379b',liningL:'#f78fc8',collar:'#fde4ef',visor:'#ff8cc6',shoe:'#d6215a',gem:'#d61f4b',w:3},
        rubra:{n:'Piropo Rubra',skin:'#f0708a',hair:'#b3122e',dress:'#d81f3c',dressD:'#8f0f27',band:'#ff4f6e',lining:'#e0287a',liningL:'#f472b6',collar:'#ffe4ea',visor:'#ff8fa8',shoe:'#c81d3a',gem:'#c0182f',w:2.5},
        magenta:{n:'Piropo Magenta',skin:'#ef82c0',hair:'#a3125c',dress:'#c81d78',dressD:'#7f0f4c',band:'#f45bb4',lining:'#d63ad0',liningL:'#f0a1f2',collar:'#fbe4f6',visor:'#f58bdc',shoe:'#b81a6b',gem:'#c21a6e',w:1.5},
        vinho:{n:'Piropo Vinho',skin:'#ea6d9a',hair:'#7d0d33',dress:'#9d1747',dressD:'#5e0b29',band:'#e8457c',lining:'#c42a72',liningL:'#ea7ab0',collar:'#fbdfe9',visor:'#f57aa8',shoe:'#8a123c',gem:'#8f1238',w:1.5},
        coral:{n:'Piropo Coral',skin:'#f4878f',hair:'#d0263f',dress:'#ea4a5a',dressD:'#a8213a',band:'#ff7a8a',lining:'#f0478f',liningL:'#ff9ac4',collar:'#fff0ee',visor:'#ffa0b0',shoe:'#d9344a',gem:'#e0354a',w:1}};
    // HESSONITA — granada como a Piropo (mesmo esqueleto), mas general de elite: tons quentes laranja/amarelo, macacão com coxas
    // bufantes que terminam em pontas sobre botas altas, luvas longas, capa longa com losangos e capuz caído formando uma gola alta
    // e pontuda; sabre de guarda dourada; mão na cintura; comanda gems em massa
    const HS_VAR={
        ambar:{n:'Hessonita',skin:'#f2a23a',hair:'#fde68a',suit:'#d9452b',suitL:'#f0703f',suitD:'#a32d1d',cape:'#6e1414',capeIn:'#541010',dia:['#e8742c','#c22d2d','#f09a3c'],collar:'#f6c445',collarD:'#e0912a',glove:'#fdf3d0',boot:'#fdf3d0',gem:'#e0662c',w:3},
        fogo:{n:'Hessonita Fogo',skin:'#f39a3d',hair:'#ffd36b',suit:'#c93a22',suitL:'#ea6a3a',suitD:'#8f2416',cape:'#7a1a10',capeIn:'#5a120c',dia:['#f08a2c','#d9442a','#fbbf24'],collar:'#fbbf24',collarD:'#d97706',glove:'#fff7e0',boot:'#fff7e0',gem:'#ea580c',w:2},
        mel:{n:'Hessonita Mel',skin:'#f5b347',hair:'#fff1a8',suit:'#e0532f',suitL:'#f5844f',suitD:'#a8361f',cape:'#682012',capeIn:'#4d170d',dia:['#f4a340','#d14a2a','#fcd34d'],collar:'#fcd34d',collarD:'#e9a23b',glove:'#fffbe8',boot:'#fffbe8',gem:'#f97316',w:2},
        brasa:{n:'Hessonita Brasa',skin:'#ee8a2e',hair:'#fcd34d',suit:'#b8341e',suitL:'#df5a32',suitD:'#7a1f12',cape:'#5c120e',capeIn:'#420c09',dia:['#e0662c','#b91c1c','#f59e0b'],collar:'#f59e0b',collarD:'#c2410c',glove:'#fdf0cc',boot:'#7a1f12',gem:'#dc2626',w:1.5},
        cobre:{n:'Hessonita Cobre',skin:'#e48a4a',hair:'#f5e0b0',suit:'#7f1d1d',suitL:'#a8342a',suitD:'#4c1010',cape:'#6b1a12',capeIn:'#4d120c',dia:['#d97745','#a3241c','#f0b060'],collar:'#e8a04a',collarD:'#b86a2a',glove:'#fdf0d8',boot:'#4c1010',gem:'#c2410c',w:1}};
    const HS_GEM=['chest','chest','navel','shoulder','handback','palm','forehead','cheek','nose','thigh','knee','hip'];// pedra: costas ficam fora (a capa cobriria)
    const HS_HAIR=['nuvem','redondo','colmeia','duplo','lateral','coque'];
    // Demantoide: a técnica da família das granadas — verdes e aquas, macacão escuro sem adornos
    const DM_VAR={
        verde:{n:'Demantoide',skin:'#86d86a',hair:'#0f5a48',suit:'#173a2a',suitD:'#0d2419',acc:'#2fcf7a',accL:'#6ff0a8',gem:'#3be07a',w:3},
        aqua:{n:'Demantoide Aqua',skin:'#2fb8a6',hair:'#0b4f46',suit:'#0f3a3c',suitD:'#082526',acc:'#22d39a',accL:'#7dffcc',gem:'#3ff0b4',w:3},
        menta:{n:'Demantoide Menta',skin:'#9fe6b4',hair:'#14644f',suit:'#1b3d31',suitD:'#10271f',acc:'#38d88c',accL:'#9cf5c4',gem:'#5ef0a0',w:2},
        oceano:{n:'Demantoide Oceano',skin:'#43c7c2',hair:'#0a4652',suit:'#0d3040',suitD:'#071d27',acc:'#2dd4bf',accL:'#8ff5e8',gem:'#40e8d0',w:2},
        limo:{n:'Demantoide Limo',skin:'#b5dc5a',hair:'#1f5a2c',suit:'#1d3320',suitD:'#121f14',acc:'#4ade80',accL:'#bbf7d0',gem:'#7ae86a',w:2}};
    const DM_REB=['r_canhao','r_espada','r_lanca'],DM_HAIR=['afro','afro','nuvem','topete','topete','redondo'],DM_GEM=['forehead','forehead','chest','chest','navel','back','shoulder','handback','cheek','nose','thigh','knee'],DM_OUT=['anel','ombreiras'];
    const PY_REB=['r_espada','r_lanca','r_arco'],PY_HAIR=['colmeia','nuvem','redondo','coroa','torre','duplo','coque','lateral','cascata'],PY_GEM=['chest','chest','chest','navel','back'];
    // ESMERALDA — mesmo corpo das granadas (cintura fina, quadril largo), mas com coxas FINAS e um pouco mais alta que a Hessonita;
    // predominantemente verde, cabelo espetado (chama, selvagem, juba, chanel, crista) e a maior variedade de roupas: capa com tiras em X
    // e ombreiras quadradas com franja; gola de pelo com ombreiras bufantes e luvas longas; colarinho semicircular branco com punhos-caixa;
    // busto arlequim com barra prismática num ombro e botas até a coxa; botas, luvas, tiara e capa variam de forma independente
    const EM_VAR={
        esmeralda:{n:'Esmeralda',skin:'#5fd38d',hair:'#0f5c34',suit:'#1f9d5c',suitD:'#10301f',suitL:'#86e3a8',acc:'#22c55e',accL:'#bbf7d0',fur:'#f3f8f1',cape:'#e6f4ea',capeIn:'#bfe3cb',glove:'#12261b',gloveL:'#eaf7ee',boot:'#13281c',bootL:'#a7f0c2',dia:['#22c55e','#e6f7ec','#22d3ee'],gem:'#169a68',w:3},
        floresta:{n:'Esmeralda Floresta',skin:'#3fae6e',hair:'#063d24',suit:'#15803d',suitD:'#0a2318',suitL:'#4ade80',acc:'#10b981',accL:'#a7f3d0',fur:'#eef6ee',cape:'#d9efe0',capeIn:'#a8d8b8',glove:'#0b1f15',gloveL:'#e3f5e8',boot:'#0b1f15',bootL:'#34d399',dia:['#10b981','#e3f5e8','#5eead4'],gem:'#0e8a55',w:2.5},
        menta:{n:'Esmeralda Menta',skin:'#93e6b8',hair:'#0b6b48',suit:'#2bbf7f',suitD:'#123829',suitL:'#b6f5d2',acc:'#34d399',accL:'#d1fae5',fur:'#ffffff',cape:'#f0fbf4',capeIn:'#c8efd8',glove:'#163a2a',gloveL:'#f4fdf7',boot:'#2bbf7f',bootL:'#d1fae5',dia:['#34d399','#f0fbf4','#67e8f9'],gem:'#2fbf86',w:2},
        musgo:{n:'Esmeralda Musgo',skin:'#8ccf6a',hair:'#2c5216',suit:'#4d7c0f',suitD:'#1c2a10',suitL:'#bef264',acc:'#65a30d',accL:'#d9f99d',fur:'#f6f8ec',cape:'#eef3dc',capeIn:'#cfdcaa',glove:'#1c2a10',gloveL:'#f3f7e6',boot:'#1c2a10',bootL:'#bef264',dia:['#84cc16','#eef5dc','#2dd4bf'],gem:'#4f9a1e',w:1.5},
        salvia:{n:'Esmeralda Sálvia',skin:'#7fc79a',hair:'#1f4d36',suit:'#3f7d5c',suitD:'#162a20',suitL:'#a9d8b8',acc:'#4fae7c',accL:'#d4eedd',fur:'#f4f8f4',cape:'#eaf3ec',capeIn:'#c4dccb',glove:'#162a20',gloveL:'#eef6f0',boot:'#2f5d46',bootL:'#a9d8b8',dia:['#4fae7c','#e3f3e8','#2bb3a3'],gem:'#3c9a6c',w:1.5}};
    const EM_OUT=['capa','gola','colarinho','diamantes'],EM_HAIR=['chama','selvagem','juba','chanel','crista','varrido','rabo','cortina','curto'],EM_REB=['r_espada','r_lanca','r_arco'],
        EM_GEM=['eye','eye','forehead','forehead','chest','chest','arm','navel','handback','shoulder','back','thigh'];
    function pyroRig(o){const HSN=o.caste==='hessonite',DMT=o.caste==='demantoid',EMR=o.caste==='emerald',GN=HSN||DMT||EMR,R=rng(seedOf(o.seed??0)*7+(HSN?91:DMT?97:EMR?101:83));let H=o.height||heightOf(HSN?'hessonite':DMT?'demantoid':EMR?'emerald':'pyrope',o.seed);R();
        const VT=HSN?HS_VAR:DMT?DM_VAR:EMR?EM_VAR:PY_VAR,HL=HSN?HS_HAIR:DMT?DM_HAIR:EMR?EM_HAIR:PY_HAIR,vk=VT[o.variant]?o.variant:pickVar(R,VT),V0=VT[vk],lum=(R()-.5)*.06,hv=HL.includes(o.hairVar)?o.hairVar:HL[Math.floor(R()*HL.length)%HL.length];
        const V=HSN?Object.assign({dress:V0.suit,dressD:V0.suitD,band:V0.suitL,lining:V0.capeIn,liningL:V0.dia[0],visor:'#ffffff',shoe:V0.boot},V0):DMT?Object.assign({dress:V0.suit,dressD:V0.suitD,band:V0.acc,lining:V0.suitD,liningL:V0.acc,visor:'#ffffff',shoe:V0.acc,collar:V0.acc},V0):EMR?Object.assign({dress:V0.suitD,dressD:V0.suitD,band:V0.acc,lining:V0.capeIn,liningL:V0.acc,visor:'#ffffff',shoe:V0.boot,collar:V0.fur},V0):V0;
        const dOut=DMT?(DM_OUT.includes(o.outfit)?o.outfit:DM_OUT[Math.floor(R()*2)%2]):null,dBoot=DMT?(dOut==='anel'?'alta':R()<.3?'alta':'curta'):null,dArm=DMT&&!(PY_REB.includes(o.weapon)&&o.weapon!=='r_arco'&&DM_REB.includes(o.weapon))&&(o.techArm!=null?!!o.techArm:R()<.25),cS=DMT&&['r_espada','r_lanca'].includes(o.weapon)?'L':'R';
        const eOut=EMR?(EM_OUT.includes(o.outfit)?o.outfit:EM_OUT[Math.floor(R()*EM_OUT.length)%EM_OUT.length]):null;let eBoot=null,eGlove=null,eCape=false,eTiara=false,eBoth=false;
        if(EMR){const df={capa:['alta','escura'],gola:['salto','longa'],colarinho:['salto','caixa'],diamantes:['coxa','pulseira']}[eOut];
            eBoot=R()<.65?df[0]:['alta','salto','coxa'][Math.floor(R()*3)%3];eGlove=R()<.65?df[1]:['escura','longa','caixa','pulseira'][Math.floor(R()*4)%4];
            eCape=o.cape!=null?!!o.cape:(eOut==='capa'||(eOut!=='colarinho'&&R()<.2));eTiara=o.tiara!=null?!!o.tiara:R()<(eOut==='gola'||eOut==='diamantes'?.75:.3);eBoth=R()<.35;}
        const reb=DMT?DM_REB.includes(o.weapon):EMR?EM_REB.includes(o.weapon):!GN&&PY_REB.includes(o.weapon),darkLeg=o.darkLegs!=null?!!o.darkLegs:R()<.35,fan=!reb&&!GN&&(o.fan!=null?!!o.fan:R()<.6);
        const skin=shade(o.color?hex(o.color):hex(V.skin),lum),hairC=shade(hex(V.hair),lum*.5),dress=shade(hex(V.dress),lum*.4),dressD=hex(V.dressD),band=hex(V.band),lining=hex(V.lining),liningL=hex(V.liningL),
            collar=hex(V.collar),visorC=hex(V.visor),shoe=hex(V.shoe),leg=darkLeg?shade(dressD,-.35):hex('#fbe6ef'),shorts=shade(dressD,-.3),ink=hex('#3a0a1c'),cuff=shade(dressD,-.4),lip=mix(skin,hex('#b0124a'),.45);
        // esqueleto das Quartzo, um pouco reduzido (o cabelo armado completa a altura), com ombros mais estreitos
        const RB=quartzRig({caste:'quartz',seed:o.seed,height:H,weapon:HSN?'r_espada':reb&&o.weapon!=='r_canhao'?o.weapon:'nenhuma',swordVar:HSN?(o.swordVar||'sabre'):o.swordVar,diamondColor:o.diamondColor,outfit:'macacao',marks:false}),U=.86,kx=EMR?.68:.79,KL=1.16,yL0=RB.parts.legL.pivot[1],ly=y=>y<yL0?y*KL:y+yL0*(KL-1);
        const G=q=>[q[0]*kx*U,ly(q[1])*U,q[2]*U],S0={L:RB.armRest.L.S.slice(),R:RB.armRest.R.S.slice()},AM=(sd,q)=>V3.add(G(S0[sd]),V3.mul(V3.sub(q,S0[sd]),U)),anc=n=>{let k=n,g=0;while(k&&g++<12){if(/^(arm|fore)[LR]$/.test(k))return k;k=RB.parts[k]&&RB.parts[k].parent;}return n;},TF=(n0,q)=>{const n=anc(n0);return /^(arm|fore)L$/.test(n)?AM('L',q):/^(arm|fore)R$/.test(n)?AM('R',q):G(q);};
        // armas da rebelde (espada, lança ou arco): as malhas acompanham o braço que as segura
        const WPN=Object.keys(RB.parts).filter(n=>['weapon','shield','shieldF','bow','bstr','arrowN','quiver'].includes(n)||/^whip\d+$/.test(n));
        WPN.forEach(n=>{const pp=RB.parts[n],d=pp.data;for(let i=0;i<d.length;i+=10){const q=TF(n,[d[i],d[i+1],d[i+2]]);d[i]=q[0];d[i+1]=q[1];d[i+2]=q[2];}(pp.stones||[]).forEach(st=>st.p=TF(n,st.p));});
        if(RB.wG0)RB.wG0=TF('foreR',RB.wG0);if(RB.shieldC)RB.shieldC=TF('foreL',RB.shieldC);if(RB.summon)RB.summon=RB.summon.map(([n,q])=>[n,TF(n,q)]);
        for(const n in RB.parts){const pp=RB.parts[n];if(pp.pivot)pp.pivot=TF(n,pp.pivot);}
        ['L','R'].forEach(sd=>{const A=RB.armRest[sd];RB.armRest[sd]={S:AM(sd,A.S),E:AM(sd,A.E),F:AM(sd,A.F)};});
        if(RB.fist)RB.fist={L:AM('L',RB.fist.L),R:AM('R',RB.fist.R)};for(const k in RB.pts){const [n,q]=RB.pts[k];RB.pts[k]=[n,TF(n,q)];}if(RB.anch)RB.anch=RB.anch.map(([n,q])=>[n,TF(n,q)]);
        RB.LL={Lt:.215*U*KL,Ls:.175*U*KL,Fh:.07*U};RB.legLen=H*.45*U*KL;RB.armLen=(RB.armLen||H*.38)*U;
        const s=v=>v*H*U,pv=n=>RB.parts[n].pivot,hipY=pv('hips')[1],neckY=pv('head')[1],AR=RB.armRest,SY=AR.L.S[1],sw=AR.L.S[0];
        const P={hips:mesh(),body:mesh(),head:mesh(),legL:mesh(),legR:mesh(),shinL:mesh(),shinR:mesh(),footL:mesh(),footR:mesh(),armL:mesh(),armR:mesh(),foreL:mesh(),foreR:mesh(),visor:mesh(),fan:mesh(),cape:mesh(),cannon:mesh(),bolt:mesh(),scr1:mesh(),scr2:mesh(),scr3:mesh(),call:mesh()};
        Object.keys(P).forEach(k=>P[k].solid=k!=='visor');const B=P.body,Hm=P.head,Hp=P.hips;
        const face=(mb,C,pts,col,e)=>{const c=pts.reduce((a,p)=>V3.add(a,V3.mul(p,1/pts.length)),[0,0,0]),n=V3.cross(V3.sub(pts[1],pts[0]),V3.sub(pts[2],pts[0])),out=V3.sub(c,C);
            const q=V3.dot3(n,out)>0?pts.slice().reverse():pts;q.length===3?mb.tri(q[0],q[1],q[2],col,e||0):mb.quad(q[0],q[1],q[2],q[3],col,e||0);};
        // ---------------- Hessonita: macacão com coxas bufantes terminando em pontas sobre botas altas e pontudas
        if(HSN){const suit=dress,suitL=hex(V.suitL),boot=hex(V.boot),bootD=shade(boot,-.18);
            [-1,1].forEach(e=>{const L=e>0?'L':'R',A=pv('leg'+L),K=pv('shin'+L),F=pv('foot'+L),x=A[0],M=[(x+K[0])/2,(A[1]+K[1])/2,(A[2]+K[2])/2];
                tube(P['leg'+L],[[x*.85,A[1]+s(.035),A[2],s(.07)],[x*1.08,A[1]-s(.05),A[2]+s(.006),s(.088)],[M[0]*1.04,M[1]-s(.01),M[2]+s(.004),s(.078)],[K[0],K[1]+s(.045),K[2],s(.046)],[K[0],K[1]+s(.01),K[2],s(.032)]],16,()=>suit,{});
                // pontas do macacão caindo sobre a bota (frente e lado de fora)
                [[0,1],[e*.9,.4]].forEach(([dx,dz])=>{const l=Math.hypot(dx,dz),ux=dx/l,uz=dz/l,b=[K[0]+ux*s(.04),K[1]+s(.05),K[2]+uz*s(.04)];tube(P['leg'+L],[[b[0],b[1],b[2],s(.024)],[b[0]+ux*s(.006),b[1]-s(.035),b[2]+uz*s(.006),s(.012)],[b[0]+ux*s(.008),b[1]-s(.062),b[2]+uz*s(.008),s(.001)]],6,()=>suit,{});});
                // bota alta: sobe até o joelho com a borda pontuda subindo na frente
                tube(P['shin'+L],[[K[0],K[1]+s(.03),K[2],s(.036)],[K[0],K[1]-s(.03),K[2]-s(.003),s(.034)],[F[0],F[1]+s(.04),F[2],s(.023)],[F[0],F[1],F[2],s(.021)]],12,()=>boot,{});
                tube(P['shin'+L],[[K[0],K[1]+s(.02),K[2]+s(.028),s(.02)],[K[0],K[1]+s(.06),K[2]+s(.03),s(.01)],[K[0],K[1]+s(.085),K[2]+s(.028),s(.001)]],6,()=>boot,{});
                ell(P['foot'+L],[F[0],s(.03),F[2]+s(.02)],s(.026),s(.027),s(.05),boot,0,{lat:6,lon:12});
                tube(P['foot'+L],[[F[0],s(.028),F[2]+s(.05),s(.024)],[F[0],s(.016),F[2]+s(.105),s(.012)],[F[0],s(.01),F[2]+s(.13),s(.002)]],10,()=>boot,{});
                tube(P['foot'+L],[[F[0],s(.012),F[2]-s(.02),s(.01)],[F[0],s(.004),F[2]+s(.06),s(.008)]],6,()=>bootD,{});});
            lathe(Hp,[[hipY-s(.1),s(.115),s(.088)],[hipY-s(.06),s(.125),s(.094)],[hipY-s(.01),s(.11),s(.086)],[hipY+s(.04),s(.075),s(.062)]],24,()=>suit);}
        // ---------------- Demantoide: coxas grossas no macacão escuro; botas altas verdes de cano pontudo (com salto) ou sapatilhas pontudas
        if(DMT){const suit=dress,ac=hex(V.acc),acD=shade(ac,-.25);
            [-1,1].forEach(e=>{const L=e>0?'L':'R',A=pv('leg'+L),K=pv('shin'+L),F=pv('foot'+L),x=A[0],M=[(x+K[0])/2,(A[1]+K[1])/2,(A[2]+K[2])/2],tall=dBoot==='alta';
                tube(P['leg'+L],[[x*.85,A[1]+s(.035),A[2],s(.068)],[x*1.08,A[1]-s(.05),A[2]+s(.006),s(.086)],[M[0]*1.04,M[1]-s(.01),M[2]+s(.004),s(.072)],[K[0],K[1]+s(.04),K[2],s(.044)],[K[0],K[1]+s(.005),K[2],s(.036)]],16,()=>suit,{});
                if(tall){// cano largo acima do joelho, com duas pontas subindo (frente e fora)
                    tube(P['leg'+L],[[M[0]*1.04,M[1]-s(.005),M[2]+s(.004),s(.08)],[(M[0]+K[0])/2,(M[1]+K[1])/2,(M[2]+K[2])/2,s(.062)],[K[0],K[1]+s(.01),K[2],s(.044)]],16,()=>ac,{});
                    [[0,1],[e*.95,.3]].forEach(([dx,dz])=>{const l=Math.hypot(dx,dz),ux=dx/l,uz=dz/l,b=[M[0]*1.04+ux*s(.07),M[1]-s(.005),M[2]+uz*s(.07)];tube(P['leg'+L],[[b[0],b[1]-s(.01),b[2],s(.022)],[b[0]+ux*s(.012),b[1]+s(.03),b[2]+uz*s(.012),s(.011)],[b[0]+ux*s(.02),b[1]+s(.06),b[2]+uz*s(.02),s(.001)]],6,()=>ac,{});});}
                tube(P['shin'+L],[[K[0],K[1]+s(.02),K[2],s(.04)],[K[0],K[1]-s(.04),K[2]-s(.003),s(.036)],[F[0],F[1]+s(.04),F[2],s(.023)],[F[0],F[1],F[2],s(.021)]],12,()=>tall?ac:suit,{});
                if(tall)tube(P['shin'+L],[[K[0],K[1]-s(.02),K[2]+s(.03),s(.006)],[F[0],F[1]+s(.04),F[2]+s(.02),s(.004)]],5,()=>hex(V.accL),{});
                ell(P['foot'+L],[F[0],s(.03),F[2]+s(.02)],s(.026),s(.027),s(.05),ac,0,{lat:6,lon:12});
                tube(P['foot'+L],[[F[0],s(.028),F[2]+s(.05),s(.024)],[F[0],s(.016),F[2]+s(.105),s(.012)],[F[0],s(.01),F[2]+s(.13),s(.002)]],10,()=>ac,{});
                if(tall)tube(P['foot'+L],[[F[0],s(.03),F[2]-s(.025),s(.012)],[F[0],s(.0),F[2]-s(.03),s(.007)]],6,()=>acD,{});// salto
                else tube(P['foot'+L],[[F[0],s(.012),F[2]-s(.02),s(.01)],[F[0],s(.004),F[2]+s(.06),s(.008)]],6,()=>acD,{});});
            lathe(Hp,[[hipY-s(.1),s(.115),s(.088)],[hipY-s(.06),s(.125),s(.094)],[hipY-s(.01),s(.11),s(.086)],[hipY+s(.04),s(.075),s(.062)]],24,()=>suit);}
        // ---------------- Esmeralda: quadril de granada com coxas FINAS; botas altas de cano claro, de salto, ou até a coxa (cores do arlequim)
        let eLeg=null,eTor=null;
        if(EMR){const sL=hex(V.suitL),sD=hex(V.suitD),sM=hex(V.suit),ac=hex(V.acc),bt=hex(V.boot),btL=hex(V.bootL),DI=V.dia.map(hex);
            eLeg=eOut==='capa'?sL:sD;eTor=eOut==='gola'?sM:sD;
            [-1,1].forEach(e=>{const L=e>0?'L':'R',A=pv('leg'+L),K=pv('shin'+L),F=pv('foot'+L),x=A[0],M=[(x+K[0])/2,(A[1]+K[1])/2,(A[2]+K[2])/2],
                    bc=eBoot==='coxa'?DI[e>0?1:2]:eBoot==='salto'?ac:bt;
                tube(P['leg'+L],[[x*.85,A[1]+s(.035),A[2],s(.064)],[x*1.02,A[1]-s(.045),A[2]+s(.004),s(.068)],[M[0],M[1]-s(.01),M[2]+s(.003),s(.054)],[K[0],K[1]+s(.04),K[2],s(.039)],[K[0],K[1]+s(.005),K[2],s(.034)]],16,()=>eLeg,{});
                if(eOut==='colarinho')// faixas verdes na frente e do lado de fora da coxa
                    [[0,1],[e,0]].forEach(([dx,dz])=>tube(P['leg'+L],[[x+dx*s(.062),A[1]-s(.03),A[2]+dz*s(.064),s(.01)],[M[0]+dx*s(.053),M[1],M[2]+dz*s(.055),s(.01)],[K[0]+dx*s(.037),K[1]+s(.04),K[2]+dz*s(.039),s(.007)]],6,()=>ac,{}));
                if(eBoot==='coxa'){tube(P['leg'+L],[[M[0],M[1]+s(.012),M[2]+s(.003),s(.058)],[(M[0]+K[0])/2,(M[1]+K[1])/2,(M[2]+K[2])/2,s(.048)],[K[0],K[1]+s(.01),K[2],s(.038)]],16,()=>bc,{});
                    tube(P['leg'+L],[[M[0],M[1]+s(.016),M[2]+s(.003),s(.061)],[M[0],M[1]+s(.004),M[2]+s(.003),s(.06)]],16,()=>shade(bc,-.22),{});}
                else tube(P['leg'+L],[[K[0],K[1]+s(.05),K[2],s(.042)],[K[0],K[1]+s(.02),K[2],s(.04)]],14,()=>eBoot==='alta'?btL:shade(bc,-.2),{});
                tube(P['shin'+L],[[K[0],K[1]+s(.02),K[2],s(.038)],[K[0],K[1]-s(.04),K[2]-s(.003),s(.034)],[F[0],F[1]+s(.04),F[2],s(.022)],[F[0],F[1],F[2],s(.02)]],12,()=>bc,{});
                ell(P['foot'+L],[F[0],s(.03),F[2]+s(.02)],s(.025),s(.026),s(.05),bc,0,{lat:6,lon:12});
                tube(P['foot'+L],[[F[0],s(.028),F[2]+s(.05),s(.023)],[F[0],s(.016),F[2]+s(.105),s(.011)],[F[0],s(.01),F[2]+s(.13),s(.002)]],10,()=>bc,{});
                if(eBoot==='alta')tube(P['foot'+L],[[F[0],s(.012),F[2]-s(.02),s(.01)],[F[0],s(.004),F[2]+s(.06),s(.008)]],6,()=>shade(bc,-.3),{});
                else tube(P['foot'+L],[[F[0],s(.03),F[2]-s(.025),s(.012)],[F[0],s(.0),F[2]-s(.03),s(.006)]],6,()=>shade(bc,-.3),{});});// salto
            lathe(Hp,[[hipY-s(.1),s(.112),s(.086)],[hipY-s(.06),s(.122),s(.092)],[hipY-s(.01),s(.108),s(.084)],[hipY+s(.04),s(.075),s(.062)]],24,()=>eTor);}
        // ---------------- pernas: coxas bem grossas, canelas finas, sapatilhas pontudas
        if(!GN)[-1,1].forEach(e=>{const L=e>0?'L':'R',A=pv('leg'+L),K=pv('shin'+L),F=pv('foot'+L),x=A[0];
            tube(P['leg'+L],[[x*.9,A[1]+s(.03),A[2],s(.066)],[x*1.05,A[1]-s(.06),A[2]+s(.004),s(.08)],[(x+K[0])/2,(A[1]+K[1])/2-s(.02),(A[2]+K[2])/2,s(.066)],[K[0],K[1]+s(.02),K[2],s(.036)]],14,()=>leg,{});
            tube(P['shin'+L],[[K[0],K[1]+s(.01),K[2],s(.033)],[K[0],K[1]-s(.05),K[2]-s(.004),s(.032)],[F[0],F[1]+s(.03),F[2],s(.02)],[F[0],F[1]-s(.005),F[2],s(.019)]],12,()=>leg,{});
            ell(P['foot'+L],[F[0],s(.03),F[2]+s(.02)],s(.026),s(.026),s(.05),shoe,0,{lat:6,lon:12});
            tube(P['foot'+L],[[F[0],s(.028),F[2]+s(.05),s(.024)],[F[0],s(.018),F[2]+s(.1),s(.012)],[F[0],s(.012),F[2]+s(.125),s(.002)]],10,()=>shoe,{});
            tube(P['foot'+L],[[F[0],s(.03),F[2]-s(.02),s(.008)],[F[0],s(.004),F[2]-s(.024),s(.006)]],6,()=>shade(shoe,-.25),{});});
        if(!GN){
        // ---------------- shorts escuros (bufantes) no quadril
        lathe(Hp,[[hipY-s(.11),s(.118),s(.088)],[hipY-s(.07),s(.128),s(.094)],[hipY-s(.02),s(.115),s(.088)],[hipY+s(.03),s(.085),s(.07)]],24,()=>shorts);
        // ---------------- saia: sino enorme e bufante, aberta na frente; por dentro o forro com losangos
        const yT=hipY-s(.075),SKR=[[s(.0),s(.3)],[s(.05),s(.315)],[s(.13),s(.345)],[s(.21),s(.345)],[s(.28),s(.32)],[yT-s(.03),s(.27)],[yT,s(.225)]];
        const rAt=y=>{const v=Math.max(0,Math.min(1,y/yT)),w=Math.max(0,Math.min(1,(v-.62)/.38)),ws=w*w*(3-2*w),r=s(.3)+s(.05)*Math.sin(Math.PI*Math.min(1,v/.8));return r*(1-ws)+s(.225)*ws;};
        const NA=60,NV=24,opn=v=>.3+.17*(1-v),fold=a=>1+.02*Math.cos(10*(a-Math.PI/2));
        const sk=(u,v,ins)=>{const o=opn(v),a=Math.PI/2+o+u*(TAU-2*o),y=s(.006)+(yT-s(.006))*v,bk=Math.max(0,-Math.sin(a)),r=rAt(y)*fold(a)*(ins?.965:1),lean=s(.07)*Math.pow(bk,1.6)*Math.pow(1-v,2.2);
            return [Math.cos(a)*r,y-(1-v)*s(.004)*bk,Math.sin(a)*r*.92-lean];};
        for(let i=0;i<NA;i++)for(let j=0;j<NV;j++){const u0=i/NA,u1=(i+1)/NA,v0=j/NV,v1=(j+1)/NV,edge=i===0||i===NA-1;
            const q=[sk(u0,v0),sk(u1,v0),sk(u1,v1),sk(u0,v1)],ym=(q[0][1]+q[2][1])/2;face(Hp,[0,ym,0],q,j===0?dressD:edge?dressD:dress);
}
        {const NL=40,NW=16,inw=(p,k)=>{const l=Math.hypot(p[0],p[2])||1;return [p[0]-p[0]/l*k,p[1],p[2]-p[2]/l*k];};
            for(let i=0;i<NL;i++)for(let j=0;j<NW;j++){const qi=[sk(i/NL,j/NW,1),sk((i+1)/NL,j/NW,1),sk((i+1)/NL,(j+1)/NW,1),sk(i/NL,(j+1)/NW,1)],c=qi.reduce((a,p)=>V3.add(a,V3.mul(p,.25)),[0,0,0]);
                face(Hp,V3.add(c,V3.mul(V3.norm([c[0],0,c[2]]),s(1))),qi,lining,.08);}
            // losangos claros do forro, em fileiras alternadas
            const ND=26,MD=7;for(let i=0;i<ND;i++)for(let j=0;j<MD;j++){const u=(i+.5+(j%2)*.5)/ND,v=(j+.6)/(MD+.4);if(u>1)continue;const du=.34/ND,dv=.36/(MD+.4);
                const q=[[u,v-dv],[u+du,v],[u,v+dv],[u-du,v]].map(([a,b])=>inw(sk(Math.max(0,Math.min(1,a)),Math.max(0,Math.min(1,b)),1),s(.003))),c=q.reduce((a,p)=>V3.add(a,V3.mul(p,.25)),[0,0,0]);
                face(Hp,V3.add(c,V3.mul(V3.norm([c[0],0,c[2]]),s(1))),q,liningL,.12);}}
        // barra da saia (fecha a espessura entre tecido e forro) e as bordas da abertura
        for(let i=0;i<NA;i++){const a0=sk(i/NA,0),a1=sk((i+1)/NA,0),b0=sk(i/NA,0,1),b1=sk((i+1)/NA,0,1);face(Hp,[0,s(1),0],[a0,a1,b1,b0],dressD);}
        [0,1].forEach(u=>{for(let j=0;j<NV;j++){const a0=sk(u,j/NV),a1=sk(u,(j+1)/NV),b0=sk(u,j/NV,1),b1=sk(u,(j+1)/NV,1),C=[0,(a0[1]+a1[1])/2,-s(1)];face(Hp,C,[a0,a1,b1,b0],band);}});
        // ---------------- peplum sextavado (sobressaia angulosa), aberto na frente, com faixa rosa na barra
        {const o=.42,NS=6,yA=hipY+s(.035),yB=hipY-s(.07),yC=yB-s(.035),rA=s(.1),rB=s(.265),pt=(k,r,y)=>{const a=Math.PI/2+o+k/NS*(TAU-2*o);return [Math.cos(a)*r,y,Math.sin(a)*r*.86];};
            for(let k=0;k<NS;k++){const A=pt(k,rA,yA),Bq=pt(k+1,rA,yA),C=pt(k+1,rB,yB),D=pt(k,rB,yB),C2=pt(k+1,rB,yC),D2=pt(k,rB,yC);
                face(Hp,[0,yB-s(.2),0],[A,Bq,C,D],dressD);face(Hp,[0,yB+s(.3),0],[A,Bq,C,D].map(p=>[p[0]*.985,p[1]-s(.004),p[2]*.985]),shade(dressD,-.2));
                face(Hp,[0,yB,0],[D,C,C2,D2],band);face(Hp,[0,yB,0],[D,C,C2,D2].map(p=>[p[0]*.98,p[1],p[2]*.98]),shade(band,-.25));}
            [0,NS].forEach(k=>{const A=pt(k,rA,yA),D=pt(k,rB,yB),D2=pt(k,rB,yC);tube(Hp,[[A[0],A[1],A[2],s(.007)],[D[0],D[1],D[2],s(.007)],[D2[0],D2[1],D2[2],s(.007)]],6,()=>band,{});});}
        }
        // ---------------- corpete: cintura fina, gola em V branca, faixa rosa na cintura
        const TR=[[hipY-s(.01),s(.068),s(.056)],[hipY+s(.04),s(.054),s(.046)],[(hipY+SY)/2,s(.062),s(.05)],[SY-s(.035),sw*.66,s(.055)],[SY-s(.005),sw*.68,s(.05)],[SY+s(.018),sw*.6,s(.042)],[SY+s(.032),sw*.44,s(.034)],[SY+s(.04),sw*.25,s(.027)],[SY+s(.043),s(.019),s(.018)]];
        if(GN){TR[0]=[hipY-s(.01),s(.08),s(.064)];TR[1]=[hipY+s(.04),s(.06),s(.05)];TR[3]=[SY-s(.035),sw*.72,s(.062)];}
        if(EMR){TR[2][1]=s(.066);TR[3][1]=sw*.86;TR[4][1]=sw*.84;TR[5][1]=sw*.7;TR[6][1]=sw*.5;}// Esmeralda: tronco que alarga até os ombros (sem T)
        const TS=lathe(B,TR,28,()=>EMR?eTor:dress);
        if(HSN){const L2=hex(V.suitL);// V claro no peito (dos ombros até abaixo da pedra) e as faixas claras que descem para a cintura
            decal(B,TS,[[-sw*.5,SY+s(.008)],[sw*.5,SY+s(.008)],[s(.016),SY-s(.13)],[-s(.016),SY-s(.13)]],L2,s(.003));
            [-1,1].forEach(e=>decal(B,TS,[[e*s(.05),hipY+s(.09)],[e*s(.068),hipY+s(.11)],[e*s(.03),hipY+s(.045)],[e*s(.02),hipY+s(.04)]],L2,s(.003)));
            lathe(B,[[neckY-s(.02),s(.024),s(.023)],[neckY+s(.012),s(.02),s(.019)]],16,()=>dressD);}// gola alta escura do macacão
        else if(DMT){const ac=hex(V.acc),acL=hex(V.accL),y0=hipY+s(.07);
            if(dOut==='anel'){// chevrons verdes descendo para a cintura
                [[y0+s(.05),ac],[y0,shade(ac,-.2)]].forEach(([y,c])=>{decal(B,TS,[[-s(.062),y+s(.045)],[-s(.062),y+s(.02)],[0,y-s(.025)],[0,y]],c,s(.003));decal(B,TS,[[0,y],[0,y-s(.025)],[s(.062),y+s(.02)],[s(.062),y+s(.045)]],c,s(.003));});}
            else{// faixas diagonais verdes no peito e um pequeno V no esterno
                decal(B,TS,[[-sw*.6,SY+s(.008)],[-s(.005),SY+s(.008)],[-sw*.6,SY-s(.11)],[-sw*.6,SY-s(.11)]],ac,s(.003));
                decal(B,TS,[[s(.03),SY+s(.008)],[sw*.6,SY+s(.008)],[sw*.6,SY-s(.07)],[s(.03),SY+s(.008)]],shade(ac,-.15),s(.003));
                decal(B,TS,[[-s(.022),SY-s(.1)],[s(.022),SY-s(.1)],[0,SY-s(.128)],[0,SY-s(.128)]],acL,s(.003));}
            lathe(B,[[neckY-s(.02),s(.024),s(.023)],[neckY+s(.008),s(.02),s(.019)]],16,()=>dressD);}
        else if(EMR){const ac=hex(V.acc),acL=hex(V.accL),sL=hex(V.suitL),DI=V.dia.map(hex);
            if(eOut==='capa')// tiras claras em X cruzando o peito até o quadril
                [-1,1].forEach((e,k)=>{const w=s(.011),xa=e*sw*.62,ya=SY+s(.008),xb=-e*s(.05),yb=hipY+s(.035);decal(B,TS,[[xa-w*1.4,ya],[xa+w*1.4,ya],[xb+w,yb],[xb-w,yb]],k?shade(sL,-.08):sL,s(.003+k*.0012));});
            else if(eOut==='gola'){// corpete de dois tons com um losango claro no esterno
                decal(B,TS,[[0,SY+s(.01)],[sw*.7,SY+s(.01)],[s(.06),hipY+s(.02)],[0,hipY+s(.02)]],shade(hex(V.suit),-.25),s(.003));
                decal(B,TS,[[0,SY-s(.02)],[s(.034),SY-s(.075)],[0,SY-s(.13)],[-s(.034),SY-s(.075)]],acL,s(.004));
                lathe(B,[[hipY+s(.03),s(.062),s(.052)],[hipY+s(.05),s(.06),s(.05)]],28,()=>ac);}
            else if(eOut==='colarinho'){// painéis verdes dos lados e cinto
                [-1,1].forEach(e=>decal(B,TS,[[e*s(.045),SY-s(.02)],[e*sw*.7,SY-s(.01)],[e*s(.066),hipY+s(.02)],[e*s(.04),hipY+s(.02)]],ac,s(.003)));
                lathe(B,[[hipY+s(.03),s(.062),s(.052)],[hipY+s(.048),s(.06),s(.05)]],28,()=>acL);}
            else{// busto arlequim: losangos verdes, amarelos e ciano
                const dx=s(.034),dy=s(.032);for(let j=0;j<4;j++)for(let i=-3;i<=3;i++){const x=(i+(j%2)*.5)*dx,y=SY-s(.005)-j*dy;if(Math.abs(x)>sw*(.7-j*.06))continue;
                    decal(B,TS,[[x,y+dy*.55],[x+dx*.5,y],[x,y-dy*.55],[x-dx*.5,y]],DI[((i+j)%3+3)%3],s(.003+.0004*(j%2)));}}
            lathe(B,[[neckY-s(.02),s(.024),s(.023)],[neckY+s(.008),s(.02),s(.019)]],16,()=>eOut==='capa'?hex(V.suitL):eTor);}
        else{decal(B,TS,[[-sw*.55,SY+s(.008)],[sw*.55,SY+s(.008)],[s(.012),SY-s(.075)],[-s(.012),SY-s(.075)]],collar,s(.004));
        decal(B,TS,[[-s(.012),SY-s(.075)],[s(.012),SY-s(.075)],[s(.004),SY-s(.09)],[-s(.004),SY-s(.09)]],collar,s(.004));
        lathe(B,[[hipY+s(.03),s(.059),s(.05)],[hipY+s(.048),s(.057),s(.048)]],28,()=>band);
        lathe(B,[[neckY-s(.018),s(.02),s(.019)],[neckY-s(.009),s(.02),s(.019)]],16,()=>cuff);}
        // rebelde: faixa escura atravessada no peito (amarrada no quadril) — marca de quem largou a corte
        if(reb){const sc=shade(dressD,-.45),z=(x,y,bk)=>TS.z(x,y,bk)+(bk?-1:1)*s(.007),w=s(.009),xa=sw*.5,ya=SY+s(.01),xb=-s(.05),yb=hipY+s(.05);
            tube(B,[[xa,ya,z(xa,ya),w],[(xa+xb)/2,(ya+yb)/2,z((xa+xb)/2,(ya+yb)/2),w],[xb,yb,z(xb,yb),w]],10,()=>sc,{});
            tube(B,[[xa,ya,z(xa,ya,true),w],[(xa+xb)/2,(ya+yb)/2,z((xa+xb)/2,(ya+yb)/2,true),w],[xb,yb,z(xb,yb,true),w]],10,()=>sc,{});
            tube(B,[[xa,ya,z(xa,ya),w],[xa*1.12,ya+s(.012),0,w],[xa,ya,z(xa,ya,true),w]],6,()=>sc,{});
            tube(B,[[xb,yb,z(xb,yb),w],[xb-s(.02),yb-s(.03),z(xb,yb)+s(.01),w],[xb-s(.01),yb-s(.07),z(xb,yb)+s(.012),w]],6,()=>sc,{});}// gargantilha
        // ---------------- braços: ombreiras bufantes brancas, braço fino, manga em sino angulosa, punho escuro
        if(HSN){const gl=hex(V.glove),sh=dress;// braços com luvas longas claras; o ombro (do macacão) fica sob a gola
            [-1,1].forEach(sd=>{const L=sd>0?'L':'R',S=AR[L].S,E=AR[L].E,F=AR[L].F,d=V3.norm(V3.sub(F,E));
                ell(P['arm'+L],[S[0]+sd*s(.006),S[1]+s(.004),S[2]],s(.036),s(.034),s(.036),sh,0,{lat:8,lon:12});
                tube(P['arm'+L],[[S[0],S[1]-s(.02),S[2],s(.028)],[E[0],E[1],E[2],s(.024)]],10,()=>gl,{});
                tube(P['fore'+L],[[E[0],E[1],E[2],s(.024)],[F[0],F[1],F[2],s(.019)]],10,()=>gl,{});
                const hc=V3.add(F,V3.mul(d,s(.035)));ell(P['fore'+L],hc,s(.016),s(.032),s(.024),gl,0,{lat:6,lon:10});
                tube(P['fore'+L],[[hc[0]+sd*s(.014),hc[1]+s(.005),hc[2]+s(.012),s(.007)],[hc[0]+sd*s(.018),hc[1]-s(.016),hc[2]+s(.02),s(.005)]],6,()=>gl,{});});}
        else if(DMT){const ac=hex(V.acc);// braços nus; ombreiras angulosas ou o grande anel no pescoço; braço técnico opcional (canhão com dedos)
            [-1,1].forEach(sd=>{const L=sd>0?'L':'R',S=AR[L].S,E=AR[L].E,F=AR[L].F,d=V3.norm(V3.sub(F,E)),tech=dArm&&L==='R';
                ell(P['arm'+L],[S[0],S[1]-s(.004),S[2]],s(.03),s(.03),s(.03),dress,0,{lat:6,lon:10});
                if(dOut==='ombreiras'){ell(P['arm'+L],[S[0]+sd*s(.018),S[1]+s(.012),S[2]],s(.052),s(.036),s(.048),ac,0,{lat:3,lon:4});ell(P['arm'+L],[S[0]+sd*s(.02),S[1]+s(.003),S[2]],s(.05),s(.024),s(.046),shade(ac,-.3),0,{lat:3,lon:4});}
                tube(P['arm'+L],[[S[0],S[1]-s(.02),S[2],s(.024)],[E[0],E[1],E[2],s(.021)]],10,()=>skin,{});
                if(tech){const tip=V3.add(F,V3.mul(d,s(.09)));tube(P['fore'+L],[[E[0],E[1],E[2],s(.03)],[F[0],F[1],F[2],s(.045)],[tip[0],tip[1],tip[2],s(.058)]],14,()=>ac,{});
                    tube(P['fore'+L],[[tip[0]-d[0]*s(.004),tip[1]-d[1]*s(.004),tip[2]-d[2]*s(.004),s(.06)],[tip[0]+d[0]*s(.006),tip[1]+d[1]*s(.006),tip[2]+d[2]*s(.006),s(.06)]],14,()=>shade(ac,-.35),{});
                    [-1,0,1].forEach(k=>{const b=V3.add(tip,[k*s(.025),0,s(.02)]);tube(P['fore'+L],[[b[0],b[1],b[2],s(.009)],[b[0]+d[0]*s(.04),b[1]+d[1]*s(.04),b[2]+d[2]*s(.04)+s(.006),s(.008)],[b[0]+d[0]*s(.06),b[1]+d[1]*s(.06)-s(.01),b[2]+d[2]*s(.06)+s(.012),s(.007)]],6,()=>shade(ac,.1),{});});}
                else{tube(P['fore'+L],[[E[0],E[1],E[2],s(.021)],[F[0],F[1],F[2],s(.017)]],10,()=>skin,{});
                    const hc=V3.add(F,V3.mul(d,s(.033)));ell(P['fore'+L],hc,s(.018),s(.026),s(.024),skin,0,{lat:6,lon:10});
                    tube(P['fore'+L],[[hc[0]+sd*s(.014),hc[1]+s(.005),hc[2]+s(.012),s(.007)],[hc[0]+sd*s(.016),hc[1]-s(.012),hc[2]+s(.018),s(.006)]],6,()=>skin,{});}});
            if(dOut==='anel'){const N=40,ry=SY+s(.025),pts=[];for(let i=0;i<=N;i++){const a=i/N*TAU;pts.push([Math.cos(a)*sw*.82,ry+s(.008)*Math.cos(a),Math.sin(a)*sw*.66-s(.008),s(.036)]);}
                tube(B,pts,14,()=>ac,{});const p2=pts.map(q=>[q[0]*1.01,q[1]+s(.02),q[2]*1.01+s(.0),s(.01)]);tube(B,p2.slice(4,16),6,()=>hex(V.accL),{});}}
        else if(EMR){const ac=hex(V.acc),acL=hex(V.accL),fur=hex(V.fur),gD=hex(V.glove),gL=hex(V.gloveL),sl=eOut==='capa'?hex(V.suitL):eTor,DI=V.dia.map(hex),barS=sd0=>sd0>0;
            const furLump=(mb,c,r,i)=>ell(mb,c,r,r*.82,r*.95,shade(fur,((i%3)-1)*.035),0,{lat:5,lon:8});
            [-1,1].forEach(sd=>{const L=sd>0?'L':'R',S=AR[L].S,E=AR[L].E,F=AR[L].F,d=V3.norm(V3.sub(F,E)),A=P['arm'+L],Fo=P['fore'+L],at=t=>V3.add(E,V3.mul(V3.sub(F,E),t));
                ell(A,[S[0],S[1]-s(.004),S[2]],s(.03),s(.03),s(.03),sl,0,{lat:6,lon:10});
                // luvas: escuras, longas claras (acima do cotovelo), escuras com punho-caixa verde, ou braço do macacão com pulseiras
                const gc=eGlove==='longa'?gL:eGlove==='pulseira'?sl:gD,hand=eGlove==='pulseira'?skin:gc;
                tube(A,[[S[0],S[1]-s(.02),S[2],s(.024)],[E[0],E[1],E[2],s(.021)]],10,(p,u)=>eGlove==='longa'&&u>.45?gL:sl,{});
                tube(Fo,[[E[0],E[1],E[2],s(.021)],[F[0],F[1],F[2],s(.017)]],10,(p,u)=>eGlove==='escura'||eGlove==='caixa'?(u<.25?sl:gD):gc,{});
                if(eGlove==='caixa'){const c=at(.55);ell(Fo,c,s(.04),s(.05),s(.04),ac,0,{lat:2,lon:4,rot:Math.PI/4});ell(Fo,at(.55),s(.042),s(.012),s(.042),shade(ac,-.3),0,{lat:2,lon:4,rot:Math.PI/4});}
                if(eGlove==='pulseira')[.62,.8].forEach((t,k)=>{const c=at(t);tube(Fo,[[c[0]-d[0]*s(.006),c[1]-d[1]*s(.006),c[2]-d[2]*s(.006),s(.024)],[c[0]+d[0]*s(.006),c[1]+d[1]*s(.006),c[2]+d[2]*s(.006),s(.024)]],12,()=>DI[k+1],{});});
                const hc=V3.add(F,V3.mul(d,s(.033)));ell(Fo,hc,s(.018),s(.026),s(.024),hand,0,{lat:6,lon:10});
                tube(Fo,[[hc[0]+sd*s(.014),hc[1]+s(.005),hc[2]+s(.012),s(.007)],[hc[0]+sd*s(.016),hc[1]-s(.012),hc[2]+s(.018),s(.006)]],6,()=>hand,{});
                // ombros
                if(eOut==='capa'){const c=[S[0]+sd*s(.02),S[1]+s(.014),S[2]];ell(A,c,s(.058),s(.03),s(.052),ac,0,{lat:2,lon:4,rot:Math.PI/4});
                    ell(A,[c[0],c[1]+s(.012),c[2]],s(.05),s(.012),s(.045),shade(ac,.15),0,{lat:2,lon:4,rot:Math.PI/4});
                    for(let k=0;k<7;k++){const z=c[2]+(k-3)*s(.013),x=c[0]+sd*s(.045);tube(A,[[x,c[1]-s(.012),z,s(.0055)],[x+sd*s(.004),c[1]-s(.045),z,s(.0045)],[x+sd*s(.005),c[1]-s(.062),z,s(.002)]],5,()=>acL,{});}}
                else if(eOut==='gola'){ell(A,[S[0]+sd*s(.014),S[1]+s(.01),S[2]],s(.054),s(.046),s(.054),ac,0,{lat:8,lon:12});
                    tube(A,[[S[0]+sd*s(.012),S[1]-s(.03),S[2],s(.044)],[S[0]+sd*s(.012),S[1]-s(.038),S[2],s(.044)]],12,()=>shade(ac,-.3),{});}
                else if(eOut==='colarinho')ell(A,[S[0]+sd*s(.01),S[1]+s(.006),S[2]],s(.04),s(.034),s(.04),sl,0,{lat:6,lon:10});
                else if(barS(sd)){// barra prismática angulosa atravessando um ombro, apontando para cima e para fora
                    const a=[S[0]-sd*s(.07),S[1]+s(.0),S[2]-s(.005)],b=[S[0]+sd*s(.05),S[1]+s(.05),S[2]],c=[S[0]+sd*s(.13),S[1]+s(.12),S[2]+s(.005)];
                    tube(A,[[a[0],a[1],a[2],s(.028)],[b[0],b[1],b[2],s(.042)],[c[0],c[1],c[2],s(.022)]],4,(p,u)=>u>.7?acL:ac,{});
                    const t2=V3.add(c,V3.mul(V3.norm(V3.sub(c,b)),s(.05)));tube(A,[[c[0],c[1],c[2],s(.022)],[t2[0],t2[1],t2[2],s(.001)]],4,()=>acL,{round0:false});}
                else for(let k=0;k<7;k++){const a=k/7*TAU;furLump(A,[S[0]+sd*s(.012)+Math.cos(a)*s(.028),S[1]+s(.014)+Math.sin(k*2.1)*s(.006),S[2]+Math.sin(a)*s(.028)],s(.028),k);}});
            if(eOut==='gola')for(let i=0;i<18;i++){const a=i/18*TAU;ell(B,[Math.cos(a)*sw*.52,SY+s(.03)+s(.008)*Math.sin(i*2.3),Math.sin(a)*sw*.42-s(.008)],s(.034),s(.028),s(.032),shade(fur,((i%3)-1)*.035),0,{lat:5,lon:8});}
            if(eOut==='colarinho'){// colarinho branco semicircular erguido atrás da cabeça, com borda verde
                const N=34,r0=s(.06),r1=s(.27),yc=SY+s(.045),zc=-s(.065),tl=.3,pt=(a,r,dz)=>{const y=Math.sin(a)*r;return [Math.cos(a)*r,yc+y*Math.cos(tl),zc-y*Math.sin(tl)+dz];},A0=-.15,A1=Math.PI+.15;
                for(let i=0;i<N;i++){const a0=A0+(A1-A0)*i/N,a1=A0+(A1-A0)*(i+1)/N,F=[pt(a0,r0,0),pt(a1,r0,0),pt(a1,r1,0),pt(a0,r1,0)],Bk=F.map(q=>[q[0],q[1],q[2]-s(.008)]);
                    face(B,[0,yc,-s(2)],F,fur,.04);face(B,[0,yc,s(2)],Bk,shade(fur,-.04));face(B,[0,yc,zc],[F[2],F[3],Bk[3],Bk[2]],ac);}
                const rim=[];for(let i=0;i<=N;i++){const a=A0+(A1-A0)*i/N,q=pt(a,r1,-s(.004));rim.push([q[0],q[1],q[2],s(.008)]);}tube(B,rim,6,()=>ac,{});}}
        else [-1,1].forEach(sd=>{const L=sd>0?'L':'R',S=AR[L].S,E=AR[L].E,F=AR[L].F,d=V3.norm(V3.sub(F,E));
            ell(P['arm'+L],[S[0]+sd*s(.012),S[1]+s(.008),S[2]],s(.058),s(.05),s(.058),collar,0,{lat:8,lon:14});
            tube(P['arm'+L],[[S[0],S[1]-s(.02),S[2],s(.03)],[E[0],E[1],E[2],s(.028)]],10,()=>dress,{});
            tube(P['fore'+L],[[E[0],E[1],E[2],s(.03)],[E[0]+(F[0]-E[0])*.55,E[1]+(F[1]-E[1])*.55,E[2]+(F[2]-E[2])*.55,s(.052)],[F[0]-d[0]*s(.012),F[1]-d[1]*s(.012),F[2]-d[2]*s(.012),s(.07)]],6,(p,u)=>u>.8?dressD:dress,{round1:false});
            tube(P['fore'+L],[[F[0]-d[0]*s(.01),F[1]-d[1]*s(.01),F[2]-d[2]*s(.01),s(.02)],[F[0]+d[0]*s(.015),F[1]+d[1]*s(.015),F[2]+d[2]*s(.015),s(.02)]],10,()=>cuff,{});
            const hc=V3.add(F,V3.mul(d,s(.04)));ell(P['fore'+L],hc,s(.014),s(.03),s(.022),skin,0,{lat:6,lon:10});
            tube(P['fore'+L],[[hc[0]+sd*s(.012),hc[1],hc[2]+s(.012),s(.006)],[hc[0]+sd*s(.016),hc[1]-s(.02),hc[2]+s(.02),s(.004)]],6,()=>skin,{});});
        // ---------------- cabeça: rosto oval, boca pequena, olhos (vistos através do visor)
        const hy=neckY+s(.108),HS=lathe(Hm,(GN?[[hy-s(.1),s(.042),s(.026)],[hy-s(.095),s(.058),s(.04)],[hy-s(.08),s(.066),s(.054)]]:[[hy-s(.097),s(.026),s(.022)],[hy-s(.094),s(.05),s(.04)],[hy-s(.082),s(.064),s(.054)]]).concat([[hy-s(.05),s(.078),s(.07)],[hy,s(.085),s(.08)],[hy+s(.05),s(.08),s(.075)],[hy+s(.085),s(.05),s(.046)],[hy+s(.1),0,0]]),24,()=>skin);
        tube(Hm,[[0,SY+s(.03),-s(.004),s(.019)],[0,neckY-s(.02),-s(.004),s(.0175)],[0,hy-s(.06),s(.002),s(.019)]],12,()=>skin,{});
        const ey=hy+s(.005);[-1,1].forEach(e=>{const ex=e*s(.035);
            decal(Hm,HS,[[ex-s(.02),ey+s(.008)],[ex+s(.02),ey+s(.008)],[ex+s(.017),ey-s(.01)],[ex-s(.017),ey-s(.01)]],hex('#ffffff'),s(.002));
            decal(Hm,HS,[[ex-s(.008)+e*s(.004),ey+s(.007)],[ex+s(.008)+e*s(.004),ey+s(.007)],[ex+s(.007)+e*s(.004),ey-s(.009)],[ex-s(.007)+e*s(.004),ey-s(.009)]],(HSN?hex('#b8321a'):DMT?hex('#1f9d55'):EMR?hex('#0c7a42'):hex('#8a0f35')),s(.003));
            if(GN){const xi=ex-e*s(.022),xo=ex+e*s(.024);decal(Hm,HS,[[xi,ey+s(.006)],[xo,ey+s(.024)],[xo,ey+s(.017)],[xi,ey-s(.002)]].map(q=>e>0?q:[q[0],q[1]]),shade(hairC,-.55),s(.004));}
            else decal(Hm,HS,[[ex-s(.022)*(e>0?1:1.1),ey+s(.014)+(e>0?0:s(.002))],[ex+s(.022),ey+s(.014)+(e>0?s(.002):0)],[ex+s(.022),ey+s(.009)],[ex-s(.022),ey+s(.009)]],ink,s(.004));});
        decal(Hm,HS,[[-s(.016),hy-s(.05)],[s(.016),hy-s(.05)],[s(.012),hy-s(.058)],[-s(.012),hy-s(.058)]],lip,s(.003));
        decal(Hm,HS,[[-s(.004),hy-s(.022)],[s(.004),hy-s(.022)],[s(.003),hy-s(.03)],[-s(.003),hy-s(.03)]],shade(skin,-.12),s(.002));
        // ---------------- visor semitransparente: faixa curva cobrindo olhos e testa
        if(!GN){const NV2=16,cx=0,cz=-s(.004),rx=s(.094),rz=s(.088),a0=.95,yb=hy-s(.022),yt=hy+s(.065),vp=(t,y)=>{const a=Math.PI/2+(t*2-1)*a0,k=1+.04*(y-yb)/(yt-yb);return [Math.cos(a)*rx*k+cx,y,Math.sin(a)*rz*k+cz+s(.004)*(y-yb)/(yt-yb)];};
            for(let i=0;i<NV2;i++)for(let j=0;j<3;j++){const y0=yb+(yt-yb)*j/3,y1=yb+(yt-yb)*(j+1)/3,q=[vp(i/NV2,y0),vp((i+1)/NV2,y0),vp((i+1)/NV2,y1),vp(i/NV2,y1)];
                face(P.visor,[0,(y0+y1)/2,-s(.2)],q,visorC,.25);face(P.visor,[0,(y0+y1)/2,s(.4)],q.map(p=>[p[0]*.99,p[1],p[2]*.99]),visorC,.25);}
            if(reb)[[.62,.25,.7,.55],[.7,.55,.64,.9],[.7,.55,.8,.72]].forEach(([t0,f0,t1,f1])=>{const y0=yb+(yt-yb)*f0,y1=yb+(yt-yb)*f1;face(P.visor,[0,hy,-s(.2)],[vp(t0,y0),vp(t0+.008,y0),vp(t1+.008,y1),vp(t1,y1)].map(p=>[p[0]*1.014,p[1],p[2]*1.014]),hex('#3a0a1c'),0);});
            [[.3,.45],[.36,.52]].forEach(([t0,t1])=>{const y0=yb+(yt-yb)*.3,y1=yb+(yt-yb)*.85;face(P.visor,[0,hy,-s(.2)],[vp(t0,y0),vp(t0+.03,y0),vp(t1+.03,y1),vp(t1,y1)].map(p=>[p[0]*1.012,p[1],p[2]*1.012]),hex('#ffffff'),.4);});}
        const hair0=Hm.data.length;
        // ---------------- cabelo armado: bolhas redondas sobre um perfil (colmeia, nuvem, redondo ou coroa)
        const HPR={colmeia:[[-.06,.12],[0,.15],[.07,.165],[.12,.15],[.17,.155],[.22,.14],[.27,.115],[.31,.09],[.34,.05],[.355,0]],
            nuvem:[[-.06,.13],[0,.17],[.06,.2],[.1,.205],[.14,.185],[.18,.17],[.22,.15],[.26,.11],[.29,.05],[.3,0]],
            redondo:[[-.06,.125],[0,.16],[.07,.178],[.13,.172],[.19,.145],[.23,.1],[.255,.045],[.26,0]],
            coroa:[[-.06,.13],[0,.17],[.05,.175],[.09,.14],[.13,.16],[.18,.155],[.21,.115],[.25,.125],[.29,.085],[.32,.03],[.325,0]],
            torre:[[-.06,.12],[0,.145],[.07,.15],[.13,.135],[.2,.13],[.27,.125],[.34,.11],[.4,.085],[.44,.045],[.455,0]],
            duplo:[[-.06,.12],[0,.145],[.07,.15],[.12,.13],[.16,.08],[.175,0]],
            coque:[[-.06,.12],[0,.145],[.07,.148],[.12,.12],[.15,.07],[.16,0]],
            lateral:[[-.06,.12],[0,.15],[.07,.158],[.13,.135],[.17,.08],[.185,0]],
            afro:[[-.04,.12],[0,.15],[.06,.18],[.12,.19],[.18,.18],[.23,.15],[.27,.1],[.295,.045],[.3,0]],topete:[[-.06,.11],[0,.12],[.06,.11],[.1,.07],[.115,0]],
            cascata:[[-.06,.125],[0,.155],[.07,.17],[.13,.16],[.19,.125],[.23,.06],[.24,0]]}[hv]||[[-.06,.12],[0,.15],[.1,.12],[.15,0]];
        // Hessonita: volume liso e ondulado (sem bolhas facetadas)
        const lump=(c,r)=>{const NA=20,NB=11,ph=R()*TAU,pt=(i,j)=>{const a=i/NA*TAU,b=-Math.PI/2+j/NB*Math.PI,k=1+.035*Math.sin(4*a+ph)*Math.cos(2*b)+.015*Math.sin(7*a+3*b);return [c[0]+Math.cos(a)*Math.cos(b)*r*k,c[1]+Math.sin(b)*r*k,c[2]+Math.sin(a)*Math.cos(b)*r*k];};
            for(let i=0;i<NA;i++)for(let j=0;j<NB;j++)face(Hm,c,[pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1)],shade(hairC,.02*Math.sin(i*1.7+j)));};
        // tufo extra: bola de bolhas (coques duplos, coque no topo, volume de lado, cascata nas costas)
        const puff=(c,r)=>{if(GN){lump(c,r);return;}ell(Hm,c,r*.86,r*.86,r*.86,shade(hairC,-.08),0,{lat:7,lon:12});const nb=Math.max(6,Math.round(r/s(.024)));
            for(let i=0;i<nb;i++){const la=-1.1+2.5*(i/(nb-1));const rr=Math.cos(la),m=Math.max(1,Math.round(TAU*rr*r/s(.055)));for(let k=0;k<m;k++){const a=(k+(i%2)*.5)/m*TAU,b=s(.034+R()*.01);
                ell(Hm,[c[0]+Math.cos(a)*rr*r,c[1]+Math.sin(la)*r,c[2]+Math.sin(a)*rr*r],b,b*.95,b,shade(hairC,(R()-.5)*.08),0,{lat:5,lon:9});}}};
        if(hv==='duplo')[-1,1].forEach(e=>puff([e*s(.13),hy+s(.2),-s(.03)],s(.085)));
        if(hv==='coque'){puff([0,hy+s(.25),-s(.03)],s(.1));puff([0,hy+s(.355),-s(.04)],s(.06));}
        if(hv==='lateral'){puff([s(.15),hy+s(.15),-s(.03)],s(.11));puff([s(.2),hy+s(.04),-s(.04)],s(.07));}
        if(hv==='cascata')[[.14,.11,-.16],[.03,.085,-.2],[-.08,.07,-.21],[-.18,.055,-.2]].forEach(([y,r,z])=>puff([0,hy+s(y),s(z)],s(r)));
        if(hv==='torre')puff([0,hy+s(.47),-s(.02)],s(.055));
        const hc0=[0,hy,-s(.012)],hr=y=>{let k=0;while(k<HPR.length-2&&y>HPR[k+1][0])k++;const [y0,r0]=HPR[k],[y1,r1]=HPR[k+1],f=Math.max(0,Math.min(1,(y-y0)/((y1-y0)||1)));return r0+(r1-r0)*f;};
        if(!EMR){const core=HPR.filter(([y])=>y>=.06).map(([y,r])=>[hy+s(y),s(r)*.86,s(r)*.78]);core.unshift([hy+s(.06),s(.1),s(.06)]);const m=mesh();m.solid=true;lathe(m,core,20,()=>shade(hairC,-.08));const d=m.data;for(let i=0;i<d.length;i+=10)d[i+2]+=hc0[2]-s(.01);Hm.data.push(...d);
            ell(Hm,[0,hy+s(.01),-s(.05)],s(.12),s(.1),s(.08),shade(hairC,-.08),0,{lat:8,lon:14});}
        if(EMR){// cabelo espetado: casca sobre o crânio e pontas cônicas irradiando (chama, selvagem, juba, chanel ou crista); franja pontuda na testa
            const hD=shade(hairC,-.1),cz=-s(.022),cy=hy+s(.03);ell(Hm,[0,cy,cz],s(.09),s(.086),s(.087),hD,0,{lat:10,lon:16});
            // mechas suaves: base larga que se funde à massa, afinando aos poucos e curvando de leve para baixo e para trás na ponta
            const spk=(b,dir,len,r,col)=>{const d=V3.norm(dir),g=[0,-1,-.35],at=(f,k)=>V3.add(V3.add(b,V3.mul(d,len*f)),V3.mul(g,len*k)),m1=at(.35,.01),m2=at(.7,.05),t=at(1,.12);r*=1.15;tube(Hm,[[b[0],b[1],b[2],r],[m1[0],m1[1],m1[2],r*.78],[m2[0],m2[1],m2[2],r*.45],[t[0],t[1],t[2],r*.1]],8,()=>col,{});};
            const on=(th,ph,k)=>[Math.cos(ph)*Math.cos(th)*s(.084)*(k||1),cy+Math.sin(th)*s(.08)*(k||1),cz+Math.sin(ph)*Math.cos(th)*s(.083)*(k||1)],out=(th,ph)=>[Math.cos(ph)*Math.cos(th),Math.sin(th),Math.sin(ph)*Math.cos(th)];
            const face0=(th,ph)=>{const f=Math.abs(Math.atan2(Math.sin(ph-Math.PI/2),Math.cos(ph-Math.PI/2)));return f<1.15&&th<.62;};
            const col=()=>shade(hairC,(R()-.5)*.12);
            const ring=(th0,th1,step,fn)=>{let rr=0;for(let th=th0;th<=th1+1e-6;th+=step,rr++){const n=Math.max(1,Math.round(TAU*Math.cos(th)/ (step*1.15)));for(let k=0;k<n;k++){const ph=(k+(rr%2)*.5)/n*TAU+R()*.15;if(face0(th,ph))continue;fn(th,ph);}}};
            if(hv==='chama')ring(-.25,1.45,.3,(th,ph)=>{const o2=out(th,ph),up=Math.max(0,Math.sin(th)),L=s(.07+.12*up*up+R()*.03)*(Math.sin(ph)<0?1:.85);spk(on(th,ph,.92),[o2[0]*.5,1.4+o2[1]*.3,o2[2]*.4-.25],L,s(.034),col());});
            else if(hv==='selvagem')ring(-.45,1.45,.3,(th,ph)=>{const o2=out(th,ph);spk(on(th,ph,.92),[o2[0]+(R()-.5)*.5,o2[1]+.45,o2[2]+(R()-.5)*.4],s(.07+R()*.04),s(.033),col());});
            else if(hv==='juba')ring(-.8,1.45,.26,(th,ph)=>{const o2=out(th,ph),bk=Math.max(0,-Math.sin(ph));spk(on(th,ph,.9),[o2[0]*1.2+(R()-.5)*.3,o2[1]*.7+.25,o2[2]-.2*bk],s(.1+.05*Math.cos(th)+R()*.04),s(.042),col());});
            else if(hv==='chanel'){ring(.35,1.45,.32,(th,ph)=>{const o2=out(th,ph);spk(on(th,ph,.95),o2,s(.05+R()*.025),s(.03),col());});
                ring(-.7,.2,.24,(th,ph)=>{const o2=out(th,ph);spk(on(th,ph,.95),[o2[0]*.8,-1.1,o2[2]*.8],s(.075+R()*.03)*(th<-.4?.8:1),s(.034),col());});}
            else if(hv==='varrido'){const sx=R()<.5?-1:1;// tudo varrido para um lado
                ring(-.3,1.45,.3,(th,ph)=>{const o2=out(th,ph);spk(on(th,ph,.93),[o2[0]*.5+sx*.9,o2[1]*.5+.25,o2[2]*.4-.15],s(.07+R()*.035),s(.033),col());});}
            else if(hv==='rabo'){// mechas curtas no alto e um rabo espetado preso atrás
                ring(.2,1.45,.32,(th,ph)=>{const o2=out(th,ph);spk(on(th,ph,.95),[o2[0],o2[1]+.3,o2[2]-.2],s(.045+R()*.02),s(.03),col());});
                const tc=[0,cy+s(.045),cz-s(.085)];ell(Hm,tc,s(.022),s(.022),s(.02),hex(V.acc),.05,{lat:5,lon:8});
                for(let k=0;k<9;k++)spk(V3.add(tc,[(R()-.5)*s(.02),(R()-.5)*s(.02),-s(.01)]),[(R()-.5)*.7,.35+(R()-.5)*.6,-1],s(.1+R()*.05),s(.03),col());}
            else if(hv==='cortina'){// mechas pontudas e longas caindo pelas costas até os ombros
                ring(.3,1.45,.32,(th,ph)=>{const o2=out(th,ph);spk(on(th,ph,.95),[o2[0],o2[1]+.2,o2[2]],s(.05+R()*.02),s(.03),col());});
                ring(-.6,.25,.22,(th,ph)=>{if(Math.sin(ph)>.35)return;const o2=out(th,ph);spk(on(th,ph,.95),[o2[0]*.35,-1.2,o2[2]*.35-.2],s(.13+R()*.05),s(.036),col());});}
            else if(hv==='curto')ring(-.25,1.45,.27,(th,ph)=>{const o2=out(th,ph);spk(on(th,ph,.95),[o2[0],o2[1]+.15,o2[2]],s(.035+R()*.02),s(.028),col());});
            else{// crista: fileira alta de pontas no meio da cabeça, laterais curtas
                for(let k=0;k<9;k++){const a=-.25+k/8*(Math.PI+.5),th=Math.PI/2-Math.abs(a-Math.PI/2)*.0,o2=[0,Math.sin(a),Math.cos(a)];
                    spk([0,cy+Math.sin(a)*s(.078),cz+Math.cos(a)*s(.08)],[0,o2[1]+.35,o2[2]-.25],s(.07+.08*Math.sin(Math.min(Math.PI,Math.max(0,a)))),s(.038),col());}
                ring(-.35,.9,.32,(th,ph)=>{const o2=out(th,ph);if(Math.abs(Math.cos(ph))<.35)return;spk(on(th,ph,.95),[o2[0],o2[1]+.2,o2[2]],s(.05+R()*.03),s(.028),col());});}
            // franja: pontas na testa caindo para frente e para os lados
            [-.55,-.28,0,.28,.55].forEach((dp,k)=>{const ph=Math.PI/2+dp,th=.72-Math.abs(dp)*.25;spk(on(th,ph,.97),[Math.cos(ph)*1.4,-.55-Math.abs(dp)*.3,.6],s(.05+(k%2)*.015),s(.024),col());});
            if(eTiara){// tiara em zigue-zague sobre a testa
                const tc=hex(V.acc),pts=[],NZ=11;for(let i=0;i<=NZ;i++){const ph=Math.PI/2+(i/NZ-.5)*2.3,yy=hy+s(.058)+(i%2?s(.032)*(1-Math.abs(i/NZ-.5)):0),k=1.13+(i%2?.04:0);pts.push([Math.cos(ph)*s(.08)*k,yy,Math.sin(ph)*s(.074)*k-s(.004),s(.0075)]);}
                tube(Hm,pts,6,()=>tc,{sub:1});const b2=pts.filter((_,i)=>i%2===0).map(q=>[q[0],q[1],q[2],s(.006)]);tube(Hm,b2,6,()=>shade(tc,-.25),{});
                const c=pts[Math.round(NZ/2)];ell(Hm,[c[0],c[1]-s(.004),c[2]+s(.004)],s(.011),s(.014),s(.006),hex(V.accL),.15,{lat:2,lon:4});}}
        else if(DMT&&hv==='topete'){// topete: volume liso puxado para trás num grande rabo horizontal
            const hc2=shade(hairC,-.05);ell(Hm,[0,hy+s(.06),-s(.03)],s(.098),s(.08),s(.088),hc2,0,{lat:12,lon:18});ell(Hm,[0,hy+s(.01),-s(.06)],s(.092),s(.075),s(.07),hc2,0,{lat:10,lon:16});
            tube(Hm,[[0,hy+s(.07),s(.02),s(.075)],[0,hy+s(.13),-s(.04),s(.095)],[0,hy+s(.16),-s(.14),s(.09)],[0,hy+s(.165),-s(.26),s(.072)],[0,hy+s(.15),-s(.37),s(.048)],[0,hy+s(.13),-s(.44),s(.012)]],18,(q,u)=>shade(hairC,.05*Math.sin(u*6)),{});}
        else if(GN){const yTop=HPR[HPR.length-1][0];let ring=0;// cachos grandes e lisos (poucos, arredondados) em volta de um núcleo liso
            for(let y=-.045;y<yTop-.03;y+=.065,ring++){const r=hr(y),n=Math.max(1,Math.round(TAU*r/.1));
                for(let k=0;k<n;k++){const a=(k+(ring%2)*.5)/n*TAU+Math.PI/2,front=Math.abs(Math.atan2(Math.sin(a-Math.PI/2),Math.cos(a-Math.PI/2)));if(front<1.3&&y<.1)continue;
                    const rr=s(.07+R()*.014);lump([Math.cos(a)*(s(r)*.95-s(.012)),hy+s(y),Math.sin(a)*(s(r)*.86-s(.012))+hc0[2]],rr);}}
            lump([0,hy+s(yTop-.045),hc0[2]],s(.075));if(HSN||hv!=='afro')[-1,0,1].forEach(e=>lump([e*s(.055),hy+s(.095)-Math.abs(e)*s(.012),s(.045)-Math.abs(e)*s(.012)],s(.058)));}// franja: cachos sobre a testa escondem a borda do núcleo
        else{const yTop=HPR[HPR.length-1][0];let ring=0;for(let y=-.05;y<yTop-.01;y+=.04,ring++){const r=hr(y),n=Math.max(1,Math.round(TAU*r/.062));
            for(let k=0;k<n;k++){const a=(k+(ring%2)*.5)/n*TAU+Math.PI/2,front=Math.abs(Math.atan2(Math.sin(a-Math.PI/2),Math.cos(a-Math.PI/2)));if(front<.95&&y<.075)continue;
                const rr=s(.042+R()*.012),p=[Math.cos(a)*s(r)*.95,hy+s(y),Math.sin(a)*s(r)*.86+hc0[2]];ell(Hm,p,rr,rr*.95,rr,shade(hairC,(R()-.5)*.08),0,{lat:5,lon:9});}}
            ell(Hm,[0,hy+s(yTop-.015),hc0[2]],s(.045),s(.035),s(.045),hairC,0,{lat:5,lon:9});}
        // Hessonita: cabelo com metade do volume, encolhido em direção ao centro da cabeça
        if(HSN||(DMT&&hv!=='topete')){const k=HSN?.72:.8,c=[0,hy+s(.01),-s(.012)],d=Hm.data;for(let i=hair0;i<d.length;i+=10)for(let a=0;a<3;a++)d[i+a]=c[a]+(d[i+a]-c[a])*k;}
        // ---------------- Hessonita: capa longa (bordô com losangos) aberta na frente, pontas na barra; gola/capuz caído amarelo
        if(HSN||eCape){const C=P.cape,cO=hex(V.cape),cI=hex(V.capeIn),DI=HSN?V.dia.map(hex):[cO,shade(cO,-.18),cO],yT=SY+s(.012),NU=56,NV3=26,zc=-s(.018);
            const tri=x=>{const f=x-Math.floor(x);return 1-Math.abs(2*f-1);},yB=u=>s(.03)+s(.085)*(1-tri(u*5+.5)),opn=v=>1.25-.4*Math.pow(v,.7);
            const cp=(u,v,ins)=>{const o=opn(v),a=Math.PI/2+o+u*(TAU-2*o),y=yT+(yB(u)-yT)*v,w=Math.pow(v,.55),rx=sw*1.06*(1-w)+s(.27)*w,rz=s(.07)*(1-w)+s(.2)*w,bk=Math.max(0,-Math.sin(a)),
                k=(1+.025*Math.cos(9*(a-Math.PI/2))*v)*(ins?.97:1);return [Math.cos(a)*rx*k,y,Math.sin(a)*rz*k+zc-s(.06)*v*bk-s(.015)];};
            for(let i=0;i<NU;i++)for(let j=0;j<NV3;j++){const q=[cp(i/NU,j/NV3),cp((i+1)/NU,j/NV3),cp((i+1)/NU,(j+1)/NV3),cp(i/NU,(j+1)/NV3)],c=q.reduce((a,p)=>V3.add(a,V3.mul(p,.25)),[0,0,0]);
                face(C,[0,c[1],zc],q,cO);face(C,V3.add(c,V3.mul(V3.norm([c[0],0,c[2]-zc]),s(1))),q.map((p,k)=>cp([i,i+1,i+1,i][k]/NU,[j,j,j+1,j+1][k]/NV3,1)),cI);}
            // losangos (laranja/vermelho/âmbar) em fileiras alternadas, por fora
            if(HSN){const ND=22,MD=11,out=(p,k)=>{const l=Math.hypot(p[0],p[2]-zc)||1;return [p[0]+p[0]/l*k,p[1],p[2]+(p[2]-zc)/l*k];};
                for(let j=0;j<MD;j++)for(let i=0;i<ND;i++){const u=(i+.5+(j%2)*.5)/ND,v=(j+.75)/(MD+.6);if(u>1)continue;const du=.34/ND,dv=.4/(MD+.6);
                    const q=[[u,v-dv],[u+du,v],[u,v+dv],[u-du,v]].map(([a,b])=>out(cp(Math.max(0,Math.min(1,a)),Math.max(0,Math.min(1,b)),1),-s(.004))),c=q.reduce((a,p)=>V3.add(a,V3.mul(p,.25)),[0,0,0]);
                    face(C,V3.add(c,V3.mul(V3.norm([c[0],0,c[2]-zc]),s(1))),q,DI[(i+j)%3],.06);}}
            // barra e bordas (espessura)
            for(let i=0;i<NU;i++)face(C,[0,s(1),0],[cp(i/NU,1),cp((i+1)/NU,1),cp((i+1)/NU,1,1),cp(i/NU,1,1)],shade(cO,-.2));
            [0,1].forEach(u=>{for(let j=0;j<NV3;j++)face(C,[0,0,-s(1)],[cp(u,j/NV3),cp(u,(j+1)/NV3),cp(u,(j+1)/NV3,1),cp(u,j/NV3,1)],DI[1]);});
            // gola larga amarela: sobe atrás da cabeça e se abre em pontas sobre os ombros (o capuz caído)
            if(HSN){const cl=hex(V.collar),cD=hex(V.collarD),NC=64,NR=8,o2=.38;
            const gp=(u,v,ins)=>{const a=Math.PI/2+o2+u*(TAU-2*o2),sd=Math.abs(Math.cos(a)),bk=Math.max(0,-Math.sin(a)),fr=Math.max(0,Math.sin(a)),
                    rB=s(.045)+sw*.62*Math.pow(sd,.8)+s(.02)*bk,yB0=SY+s(.012)+s(.03)*bk-s(.02)*fr,
                    rT=s(.06)+sw*1.25*Math.pow(sd,9)+s(.2)*Math.pow(bk,1.5)+sw*.15*sd,yT0=SY+s(.025)+s(.13)*Math.pow(bk,1.8)-s(.05)*fr+s(.05)*Math.pow(sd,9),
                    r=(rB+(rT-rB)*v)*(1+.12*Math.sin(Math.PI*v))*(ins?.95:1),y=yB0+(yT0-yB0)*v;return [Math.cos(a)*r,y,Math.sin(a)*r*.82-s(.02)-s(.03)*bk*v];};
            for(let i=0;i<NC;i++)for(let j=0;j<NR;j++){const q=[gp(i/NC,j/NR),gp((i+1)/NC,j/NR),gp((i+1)/NC,(j+1)/NR),gp(i/NC,(j+1)/NR)],c=q.reduce((a,p)=>V3.add(a,V3.mul(p,.25)),[0,0,0]);
                face(B,[0,c[1]-s(.02),-s(.02)],q,j===NR-1?shade(cl,-.08):cl,.05);face(B,V3.add(c,V3.mul(V3.norm([c[0],0,c[2]+s(.02)]),s(1))),q.map((p,k)=>gp([i,i+1,i+1,i][k]/NC,[j,j,j+1,j+1][k]/NR,1)),cD);}
            for(let i=0;i<NC;i++)face(B,[0,-s(1),0],[gp(i/NC,1),gp((i+1)/NC,1),gp((i+1)/NC,1,1),gp(i/NC,1,1)],cD);}}
        // ---------------- Demantoide: canhão-prótese projetado sobre o antebraço, a carga (disparo) e as telas holográficas
        let dTip=null,dDir=null;
        if(DMT){const ac=hex(V.acc),acL=hex(V.accL),E=AR[cS].E,F=AR[cS].F,d=V3.norm(V3.sub(F,E)),tip=V3.add(F,V3.mul(d,s(.09)));dTip=tip;dDir=d;
            if(!(dArm&&cS==='R')){const C=P.cannon;tube(C,[[E[0]-d[0]*s(.01),E[1]-d[1]*s(.01),E[2]-d[2]*s(.01),s(.034)],[F[0],F[1],F[2],s(.05)],[tip[0],tip[1],tip[2],s(.06)]],14,()=>ac,{});
                tube(C,[[tip[0]-d[0]*s(.004),tip[1]-d[1]*s(.004),tip[2]-d[2]*s(.004),s(.063)],[tip[0]+d[0]*s(.008),tip[1]+d[1]*s(.008),tip[2]+d[2]*s(.008),s(.063)]],14,()=>shade(ac,-.4),{});
                [.35,.6].forEach(u=>{const q=V3.add(E,V3.mul(V3.sub(tip,E),u)),r=s(.036)+s(.024)*u;tube(C,[[q[0]-d[0]*s(.004),q[1]-d[1]*s(.004),q[2]-d[2]*s(.004),r+s(.003)],[q[0]+d[0]*s(.004),q[1]+d[1]*s(.004),q[2]+d[2]*s(.004),r+s(.003)]],14,()=>acL,{});});
                C.data.forEach((v,i)=>{if(i%10===9)C.data[i]=Math.max(v,.25);});}
            ell(P.bolt,tip,s(.032),s(.032),s(.032),acL,1,{lat:8,lon:12});ell(P.bolt,tip,s(.02),s(.02),s(.02),[1,1,1],1,{lat:6,lon:10});
            // telas: painel translúcido com moldura; conteúdo diferente em cada uma
            const glow=mix(ac,[.1,.3,.3],.35),lineC=mix(acL,[1,1,1],.5);
            const SCR=(mb,C,w,h,draw)=>{const yaw=Math.atan2(C[0],C[2]),ux=[Math.cos(yaw),0,-Math.sin(yaw)],n=[Math.sin(yaw),0,Math.cos(yaw)],at=(x,y,dz)=>[C[0]+ux[0]*x+n[0]*dz,C[1]+y,C[2]+ux[2]*x+n[2]*dz];
                const poly=(pts,dz,col,e)=>[1,-1].forEach(f=>face(mb,V3.add(C,V3.mul(n,-f*s(1))),pts.map(([x,y])=>at(x,y,f*dz)),col,e)),rc=(x0,y0,x1,y1,dz,col,e)=>poly([[x0,y0],[x1,y0],[x1,y1],[x0,y1]],dz,col,e);
                rc(-w,-h,w,h,0,glow,.7);const b=s(.005),dz=s(.002);rc(-w,h-b,w,h,dz,lineC,1);rc(-w,-h,w,-h+b,dz,lineC,1);rc(-w,-h,-w+b,h,dz,lineC,1);rc(w-b,-h,w,h,dz,lineC,1);rc(-w,h-s(.022),w,h-s(.022)+b*.6,dz,lineC,.9);
                draw(rc,poly,w,h,dz*1.5);};
            const W=s(.12),Hh=s(.08);
            SCR(P.scr1,[0,SY+s(.0),s(.3)],W,Hh,(rc,poly,w,h,dz)=>{for(let i=0;i<6;i++){const x=-w+s(.02)+i*s(.024),hb=s(.015)+((i*37)%5)*s(.011);rc(x,-h+s(.012),x+s(.014),-h+s(.012)+hb,dz,lineC,.95);}
                for(let i=0;i<4;i++){const y=h-s(.042)-i*s(.018);rc(s(.02),y,w-s(.015)-(i%2)*s(.03),y+s(.004),dz,lineC,.9);}});
            SCR(P.scr2,[-s(.27),SY+s(.03),s(.22)],W*.9,Hh,(rc,poly,w,h,dz)=>{let pr=null;for(let i=0;i<=16;i++){const x=-w+s(.012)+i*(2*w-s(.024))/16,y=-s(.01)+s(.03)*Math.sin(i*.9)*Math.cos(i*.31);if(pr)poly([[pr[0],pr[1]-s(.002)],[x,y-s(.002)],[x,y+s(.002)],[pr[0],pr[1]+s(.002)]],dz,lineC,1);pr=[x,y];}
                for(let i=0;i<3;i++)rc(-w+s(.015),h-s(.04)-i*s(.014),-w+s(.06),h-s(.036)-i*s(.014),dz,lineC,.9);});
            SCR(P.scr3,[s(.27),SY+s(.03),s(.22)],W*.9,Hh,(rc,poly,w,h,dz)=>{const N=14,r0=s(.04),r1=s(.046),cy=-s(.008);for(let i=0;i<N;i++){if(i%4===3)continue;const a0=i/N*TAU,a1=(i+.8)/N*TAU;poly([[Math.cos(a0)*r0,cy+Math.sin(a0)*r0],[Math.cos(a1)*r0,cy+Math.sin(a1)*r0],[Math.cos(a1)*r1,cy+Math.sin(a1)*r1],[Math.cos(a0)*r1,cy+Math.sin(a0)*r1]],dz,lineC,1);}
                poly([[0,cy+s(.026)],[s(.018),cy],[0,cy-s(.026)],[-s(.018),cy]],dz,acL,1);rc(-s(.06),cy-s(.0015),s(.06),cy+s(.0015),dz*.8,lineC,.8);rc(-s(.0015),cy-s(.06)*.8,s(.0015),cy+s(.06)*.8,dz*.8,lineC,.8);});
            // videochamada com uma Peridot: rosto verde-lima, cabelo triangular, visor azul
            SCR(P.call,[s(.01),neckY+s(.07),s(.34)],s(.13),s(.095),(rc,poly,w,h,dz)=>{const sk=hex('#a3e635'),hr=hex('#d9f99d'),vz=hex('#38e8d8'),cy=-s(.018),r=s(.034);
                poly([[-r*1.9,cy+r*.5],[r*1.9,cy+r*.5],[0,cy+r*2.6]],dz,hr,.9);
                const oct=[];for(let i=0;i<10;i++){const a=i/10*TAU;oct.push([Math.cos(a)*r*.82,cy+Math.sin(a)*r*(a>Math.PI?1.05:.9)]);}for(let i=0;i<10;i++)poly([[0,cy],oct[i],oct[(i+1)%10]],dz*1.3,sk,.85);
                rc(-r*.95,cy+r*.05,r*.95,cy+r*.38,dz*2,vz,1);rc(-r*.3,cy-r*.55,r*.3,cy-r*.48,dz*2,shade(sk,-.5),.6);
                rc(-w,-h,w,-h+s(.025),dz,shade(glow,-.3),.6);poly([[w-s(.02),h-s(.035)],[w-s(.01),h-s(.035)],[w-s(.01),h-s(.025)],[w-s(.02),h-s(.025)]],dz*2,hex('#ef4444'),1);
                for(let i=0;i<5;i++){const a=s(.004)+((i*7)%3)*s(.004);rc(-w+s(.015)+i*s(.008),-h+s(.008),-w+s(.019)+i*s(.008),-h+s(.008)+a,dz*2,lineC,1);}});}
        // ---------------- leque (opcional): varetas brancas com pontas coloridas, preso à mão esquerda
        let fanOn=false;if(fan){fanOn=true;const E=AR.L.E,F=AR.L.F,d=V3.norm(V3.sub(F,E)),hc=V3.add(F,V3.mul(d,s(.05))),up0=V3.norm(V3.sub([0,0,1],V3.mul(d,d[2]))),up=V3.norm(V3.cross(d,up0)),side=V3.mul(up0,-1),RF=s(.17),N=9;
            for(let k=0;k<N;k++){const t0=(k/N-.5)*2.4,t1=((k+1)/N-.5)*2.4,dir=t=>V3.add(V3.mul(up,Math.cos(t)),V3.mul(side,Math.sin(t))),p0=V3.add(hc,V3.mul(dir(t0),RF*.25)),p1=V3.add(hc,V3.mul(dir(t1),RF*.25)),q0=V3.add(hc,V3.mul(dir(t0),RF)),q1=V3.add(hc,V3.mul(dir(t1),RF));
                const qm0=V3.add(hc,V3.mul(dir(t0),RF*.82)),qm1=V3.add(hc,V3.mul(dir(t1),RF*.82)),off=V3.mul(d,s(.002)*(k%2?1:-1));
                [[p0,p1,qm1,qm0,k%3===1?hex('#cdeff4'):hex('#fff6fa')],[qm0,qm1,q1,q0,k%2?hex('#f9a8d4'):hex('#fbcfe8')]].forEach(([a,b,c,dd,col])=>{const Q=[a,b,c,dd].map(p=>V3.add(p,off));face(P.fan,V3.add(hc,V3.mul(d,-s(1))),Q,col);face(P.fan,V3.add(hc,V3.mul(d,s(1))),Q.map(p=>V3.add(p,V3.mul(d,s(.003)))),col);});}
            {const c2=V3.add(hc,V3.mul(up,s(.03)));ell(P.fan,c2,s(.02),s(.02),s(.02),band,.12,{lat:4,lon:10});tube(P.fan,[[c2[0],c2[1],c2[2],s(.004)],[c2[0]-up[0]*s(.07)+d[0]*s(.01),c2[1]-up[1]*s(.07)+d[1]*s(.01),c2[2]-up[2]*s(.07)+d[2]*s(.01),s(.003)]],5,()=>band,{});}}
        // cabeça (com cabelo e visor) um pouco maior, crescendo a partir do pescoço
        {const HK=.9,hk=q=>[q[0]*HK,neckY+(q[1]-neckY)*HK,q[2]*HK];['head','visor'].forEach(k=>{const d=P[k].data;for(let i=0;i<d.length;i+=10){const q=hk([d[i],d[i+1],d[i+2]]);d[i]=q[0];d[i+1]=q[1];d[i+2]=q[2];}});}
        // ---------------- pedra: retangular em degraus, no peito (como nas referências)
        const GC=EMR?'emerald':'pyrope',GT=HSN?HS_GEM:DMT?DM_GEM:EMR?EM_GEM:PY_GEM,sd=R()<.5?-1:1,gemAt=GT.includes(o.gemAt)?o.gemAt:GT[Math.floor(R()*GT.length)%GT.length],so={stoneColor:V.gem},gs=s(.036);
        const LS=sd>0?'L':'R',hk2=q=>[q[0]*.9,neckY+(q[1]-neckY)*.9,q[2]*.9],nrm=V3.norm;
        if(GN&&gemAt==='chest'){const y=SY-s(.075);setStone(B,GC,so,[0,y,TS.z(0,y)+s(.006)],[0,.15,1],gs);}// esterno, no V claro
        else if(gemAt==='eye'){const ex=sd*s(.035),y=ey;setStone(Hm,GC,so,hk2([ex,y,HS.z(ex,y)+s(.006)]),nrm([sd*.3,.05,1]),gs*.62);}// sobre um dos olhos
        else if(gemAt==='arm'){const S=AR[LS].S,E=AR[LS].E,q=V3.add(S,V3.mul(V3.sub(E,S),.55));setStone(P['arm'+LS],GC,so,[q[0]+sd*s(.021),q[1],q[2]],[sd,0,0],gs*.62);}
        else if(gemAt==='shoulder'){const S=AR[LS].S,E=AR[LS].E,q=V3.add(S,V3.mul(V3.sub(E,S),.3));setStone(P['arm'+LS],GC,so,[q[0]+sd*s(.027),q[1],q[2]],[sd,.15,0],gs*.75);}
        else if(gemAt==='handback'||gemAt==='palm'){const E=AR[LS].E,F=AR[LS].F,d=nrm(V3.sub(F,E)),hc=V3.add(F,V3.mul(d,s(.035))),k=gemAt==='palm'?-1:1;setStone(P['fore'+LS],GC,so,[hc[0]+k*sd*s(.017),hc[1],hc[2]],[k*sd,0,0],gs*.55);}
        else if(gemAt==='forehead'){const y=hy+s(DMT?.042:.03);setStone(Hm,GC,so,hk2([0,y,HS.z(0,y)+s(.004)]),nrm([0,.35,1]),gs*.55);}
        else if(gemAt==='cheek'){const x=sd*s(.052),y=hy-s(.025);setStone(Hm,GC,so,hk2([x,y,HS.z(x,y)+s(.003)]),nrm([sd*.6,0,1]),gs*.45);}
        else if(gemAt==='nose'){const y=hy-s(.018);setStone(Hm,GC,so,hk2([0,y,HS.z(0,y)+s(.008)]),nrm([0,-.1,1]),gs*.35);}
        else if(gemAt==='thigh'){const A=pv('leg'+LS),K=pv('shin'+LS),M=[(A[0]+K[0])/2*1.04,(A[1]+K[1])/2-s(.01),(A[2]+K[2])/2];setStone(P['leg'+LS],GC,so,[M[0]+sd*s(.03),M[1],M[2]+s(.074)],nrm([sd*.4,0,1]),gs*.8);}
        else if(gemAt==='knee'){const K=pv('shin'+LS);setStone(P['shin'+LS],GC,so,[K[0],K[1]-s(.012),K[2]+s(.036)],[0,0,1],gs*.5);}
        else if(gemAt==='hip'){const x=sd*s(.042),y=hipY+s(.075);setStone(B,GC,so,[x,y,TS.z(x,y)+s(.004)],nrm([sd*.5,0,1]),gs*.65);}// lado da cintura
        else if(gemAt==='chest'){const y=SY-s(.12);setStone(B,GC,so,[0,y,TS.z(0,y)+s(.006)],[0,0,1],gs);}
        else if(gemAt==='navel'){const y=hipY+s(.065);setStone(B,GC,so,[0,y,TS.z(0,y)+s(.004)],[0,0,1],gs*.8);}
        else{const y=(SY+hipY)/2+s(.03);setStone(B,GC,so,[0,y,TS.z(0,y,true)-s(.006)],[0,0,-1],gs);}
        Object.keys(P).forEach(k=>{if(/^(scr\d|call)$/.test(k))return;smoothNormals(P[k],k==='hips'?55:k==='visor'||k==='fan'?30:40);});
        ['head','foreL','foreR'].forEach(k=>{const d=P[k].data;for(let i=0;i<d.length;i+=10)if(Math.abs(d[i+6]-skin[0])+Math.abs(d[i+7]-skin[1])+Math.abs(d[i+8]-skin[2])<.02)d[i+9]=Math.max(d[i+9],.18);});
        const parts=RB.parts;Object.keys(parts).forEach(n=>{if(WPN.includes(n))return;if(!P[n])delete parts[n];else{parts[n].data=P[n].data;parts[n].stones=P[n].stones||[];}});
        if(!GN)parts.visor={data:P.visor.data,pivot:pv('head'),parent:'head',stones:[],alpha:.58};
        if(HSN||eCape)parts.cape={data:P.cape.data,pivot:[0,SY,-s(.03)],parent:'body',stones:[]};
        if(DMT){if(P.cannon.data.length)parts.cannon={data:P.cannon.data,pivot:AR[cS].E,parent:'fore'+cS,stones:[]};parts.bolt={data:P.bolt.data,pivot:dTip,parent:'fore'+cS,stones:[]};
            [['scr1',[0,SY,s(.3)]],['scr2',[-s(.27),SY+s(.03),s(.22)]],['scr3',[s(.27),SY+s(.03),s(.22)]],['call',[s(.01),neckY+s(.07),s(.34)]]].forEach(([k,c])=>parts[k]={data:P[k].data,pivot:c,parent:'body',stones:[],alpha:.72});}
        if(fanOn)parts.fan={data:P.fan.data,pivot:AR.L.F,parent:'foreL',stones:[]};
        let GSP=null;['body','head','hips','armL','armR','foreL','foreR','legL','legR','shinL','shinR'].some(n=>{const st=parts[n]&&parts[n].stones[0];if(st){GSP=[n,st.p.slice(),st.n.slice()];return true;}return false;});
        const PTS=RB.pts;if(DMT)PTS.BOLT=['bolt',dTip];(reb||HSN?['BALL']:DMT?['W','W2','SH','WT','BALL']:['W','W2','SH','WT','BALL']).forEach(k=>delete PTS[k]);PTS.H=['head',[0,hy,s(.1)]];PTS.C=['body',[0,SY-s(.06),s(.085)]];for(const k in PTS)if(!parts[PTS[k][0]])delete PTS[k];
        return Object.assign(RB,{caste:HSN?'hessonite':DMT?'demantoid':EMR?'emerald':'pyrope',pyro:true,hess:HSN,dem:DMT,emr:EMR,eOut,eBoot,eGlove,eCape,eTiara,bothHips:eBoth,dOut,dBoot,techArm:dArm,cSide:cS,boltDir:dDir,dmGun:DMT&&o.weapon==='r_canhao',variantName:V.n,smoke:hex(V.skin),variant:vk,hair:{afro:'afro redondo',topete:'topete para trás',colmeia:'colmeia armada',nuvem:'nuvem larga',redondo:'black power redondo',coroa:'coroa em camadas',torre:'torre alta',duplo:'coques duplos',coque:'coque empilhado',lateral:'volume de lado',cascata:'cascata de bolhas',chama:'chama espetada',selvagem:'selvagem espetado',juba:'juba de espinhos',chanel:'chanel espetado',crista:'crista de pontas',varrido:'espetado varrido',rabo:'rabo espetado',cortina:'cortina de pontas',curto:'curtinho espetado'}[hv]+(fanOn?' · leque':'')+(EMR?' · '+eOut+' · botas '+eBoot+' · luvas '+eGlove+(eCape?' · capa':'')+(eTiara?' · tiara':''):'')+(DMT?' · '+(dOut==='anel'?'anel':'ombreiras')+' · '+(dBoot==='alta'?'botas altas':'sapatilhas')+(dArm?' · braço técnico':''):'')+(darkLeg&&!GN?' · meias escuras':''),hairVar:hv,
            fan:fanOn,gemAt,gemSide:sd,gemCol:hex(V.gem),gemSpot:GSP,pts:PTS,
            clips:EMR?RB.clips.filter(k=>!['kick','flykick','leappunch','stomp','spindash','slide','powerup','summon','runpunch','headbutt'].includes(k)).concat(['run']):DMT?RB.clips.filter(k=>!['flykick','leappunch','stomp','spindash','slide','powerup','summon','runpunch','headbutt'].includes(k)).concat(['run','dmShot','dmCharge','dmBlast'],reb?[]:['dmScreens','dmCall']):HSN?RB.clips.filter(k=>!['kick','flykick','leappunch','stomp','spindash','slide','powerup','summon','runpunch','headbutt'].includes(k)).concat(['run','hsCut','hsRiposte','hsDash','hsLunge','hsCmd']).filter(k=>!['slash1','chop1','stab1'].includes(k)):reb?RB.clips.filter(k=>!['kick','flykick','leappunch','stomp','spindash','slide','powerup','summon','runpunch','headbutt'].includes(k)).concat(['run']):RB.clips.filter(k=>!['kick','flykick','leappunch','stomp','spindash','slide','powerup','summon','runpunch'].includes(k)).concat(['run','pyCmd'])},
            reb?(EMR?{rebel:true,variantName:V.n+' rebelde',hair:hv+' · rebelde'}:DMT?{rebel:true,demReb:true,variantName:V.n+' rebelde',hair:hv+' · rebelde · '+(o.weapon==='r_canhao'?'canhão':o.weapon==='r_espada'?'espada + canhão':'lança + canhão')}:{rebel:true,pyReb:true,variantName:V.n+' rebelde',hair:hv+' · rebelde',unarmed:['attack','dodge']}):{});}
    // quadros-chave dos golpes da Hessonita (tempo em s; ver canais em hessPose)
    const HS_RDY=[0,.04,0,.04,0,-.03,0,-.08,.18,0,-.25,.95];
    const HS_KEYS={
        hsCut:{T:1.05,k:[[0,HS_RDY],[.2,[.12,.18,-.08,.22,-.01,-.06,-.5,-2.35,-.55,.35,-.95,.5]],[.32,[.2,.12,-.3,.4,.06,.08,-.1,-1.5,.1,0,-.55,.5]],
            [.42,[.34,.12,-.55,.58,.13,.2,.5,-.75,.75,-.5,-.18,1.25]],[.58,[.34,.14,-.55,.58,.14,.18,.58,-.6,.85,-.6,-.2,1.35]],[1.05,HS_RDY]]},
        hsRiposte:{T:1.4,k:[[0,HS_RDY],[.18,[.1,.15,-.05,.2,0,-.05,-.45,-2.3,-.55,.35,-.95,.55]],[.36,[.28,.12,-.4,.5,.1,.15,.45,-.65,.65,-.35,-.2,.45]],
            [.56,[.2,.25,-.15,.35,.04,0,.15,-.3,-.12,0,-1.65,1.25]],[.76,[.55,.05,-.85,.75,.26,.2,.25,-1.45,.05,0,-.05,1.45]],[.95,[.55,.05,-.85,.75,.26,.18,.22,-1.4,.05,0,-.05,1.45]],[1.4,HS_RDY]]},
        hsLunge:{T:1.3,k:[[0,HS_RDY],[.28,[.1,.3,-.1,.3,-.03,-.06,-.2,-.3,-.12,0,-1.65,1.25]],[.46,[.6,.05,-.9,.78,.3,.22,.25,-1.45,.05,0,-.05,1.45]],
            [.72,[.6,.05,-.9,.78,.3,.2,.22,-1.42,.05,0,-.05,1.45]],[1.3,HS_RDY]]},
        // investida: corre com o sabre baixo atrás, corte de cima, corte diagonal de volta e estocada final; recua de costas para a guarda
        hsDash:{T:2.1,k:[[0,HS_RDY],[.14,[.35,.5,-.45,.25,.06,.15,-.25,.3,.25,0,-.3,1.1]],[.28,[-.5,.3,.4,.6,.22,.18,-.3,.35,.25,0,-.3,1.1]],[.42,[.4,.55,-.5,.3,.4,.15,-.35,-2.6,-.2,0,-1.25,.2]],
            [.6,[.4,.15,-.7,.65,.55,.25,.05,-.55,-.05,0,-.1,.95]],[.76,[.3,.3,-.6,.6,.6,.1,.35,-2.2,.6,-.35,-.9,.55]],[.9,[.45,.15,-.75,.7,.66,.2,-.45,-.7,-.55,.35,-.2,.5]],
            [1.06,[.3,.3,-.4,.5,.68,.05,-.2,-.3,-.12,0,-1.65,1.25]],[1.2,[.6,.05,-.95,.8,.82,.22,.25,-1.45,.05,0,-.05,1.45]],[1.36,[.6,.05,-.95,.8,.82,.2,.22,-1.42,.05,0,-.05,1.45]],
            [1.6,[-.25,.5,.2,.2,.6,0,.05,-.6,.1,0,-.6,1.0]],[1.82,[.2,.2,-.2,.5,.28,-.03,0,-.3,.15,0,-.4,.95]],[2.1,HS_RDY]]}};
    // amostra suave (Catmull-Rom) entre quadros-chave [tempo, vetor]
    function hsSample(K,T){let j=0;while(j<K.length-2&&T>=K[j+1][0])j++;const a=K[Math.max(0,j-1)][1],b=K[j][1],c=K[j+1][1],d=K[Math.min(K.length-1,j+2)][1],
        u=Math.max(0,Math.min(1,(T-K[j][0])/(K[j+1][0]-K[j][0]))),u2=u*u,u3=u2*u;
        return b.map((_,i)=>.5*((2*b[i])+(-a[i]+c[i])*u+(2*a[i]-5*b[i]+4*c[i]-d[i])*u2+(-a[i]+3*b[i]-3*c[i]+d[i])*u3));}
    // Demantoide: técnica — postura largada, um punho fechado diante do quadril; o braço técnico fica apontado para baixo
    function demPose(rig,clip,t,o){o=o||{};const H=rig.H,sd=rig.cSide||'R',ot=sd==='R'?'L':'R',ig=sd==='R'?1:-1,ez=ez0,LL=rig.LL,Lt=H*LL.Lt,Ls=H*LL.Ls,Fh=H*LL.Fh,ext=(a,k)=>Lt*Math.cos(a)+Ls*Math.cos(a+k)+Fh;
        const Q=(P,k,v)=>{P[k]=Object.assign({},P[k]||{},v);},hide=P=>{['cannon','bolt','scr1','scr2','scr3','call'].forEach(k=>{if(!P[k])P[k]={s:.001};});return P;};
        const stance=(P,aL,kL,aR,kR,z)=>{P.legL={rx:aL};P.shinL={rx:kL};P.footL={rx:-(aL+kL)};P.legR={rx:aR};P.shinR={rx:kR};P.footR={rx:-(aR+kR)};const h=P.hips||{};P.hips=Object.assign({},h,{t:[0,-(Lt+Ls+Fh-Math.max(ext(aL,kL),ext(aR,kR))),z||0]});};
        const aim=(P,k,up)=>{P['arm'+sd]={rx:-1.36*k+(up||0),rz:.1*(1-k),ry:ig*.24*k};P['fore'+sd]={rx:-.05*k-.15*(1-k)};},
            brace=(P,k)=>{P['arm'+ot]={rx:-1.0*k,rz:-.05*k,ry:-ig*.75*k};P['fore'+ot]={rx:-1.25*k};};
        const cannon=(P,g)=>{if(rig.parts.cannon)P.cannon={s:Math.max(.001,g)};},
            bolt=(P,T,tc,t0,t1,sz)=>{const d=rig.boltDir||[0,0,1];if(T<tc||T>t1){P.bolt={s:.001};return;}if(T<t0){const c=ez((T-tc)/(t0-tc));const o0=H*(.012+.02*sz*c);P.bolt={s:Math.max(.001,sz*(.25+.75*c)*(1+.08*Math.sin(T*50))),t:[d[0]*o0,d[1]*o0,d[2]*o0]};return;}
                const u=(T-t0)/(t1-t0),D=H*(.012+.02*sz)+u*H*3,q={s:sz*(1+.15*u),t:[d[0]*D,d[1]*D,d[2]*D]};
                // depois de sair, o tiro segue a direção do disparo (não acompanha o coice do braço)
                if(!o._nb){const tt=t-(T-t0),M0=poseMatricesRaw(rig,clip,tt,o,demPose(rig,clip,tt,Object.assign({},o,{_nb:1})));q.W=mul4(M0['fore'+sd],partLocal(rig.parts.bolt.pivot,q));}P.bolt=q;},
            kick=(T,ts,k)=>ts.reduce((a,t0)=>a+(T>=t0?Math.exp(-(T-t0)*k)*Math.min(1,(T-t0)*40):0),0);
        const isC=['dmShot','dmCharge','dmBlast'].includes(clip),reb=rig.demReb,armed=reb&&!rig.dmGun;
        if(isC){const per=o.period||PER[clip],T=PT0(t,per),P=quartzPose(rig,'idle',t,o);
            if(clip==='dmShot'){// dois disparos rápidos, carga leve
                const up=ez(T/.22)*(1-ez((T-1.05)/.25)),r=kick(T,[.3,.7],9);aim(P,up,-.35*r);brace(P,up*.35);cannon(P,ez(T/.18)*(1-ez((T-1.1)/.2)));
                bolt(P,T,.2,.3,.62,.8);if(T>.66)bolt(P,T,.6,.7,1.02,.8);stance(P,-.15*up,.2*up,.12*up,.15*up,-H*.02*r);Q(P,'body',{rx:-.05*r,ry:-ig*.25*up});Q(P,'head',{ry:ig*.2*up});return hide(P);}
            if(clip==='dmCharge'){// carga média: segura, a energia cresce na boca do canhão, dispara com coice
                const up=ez(T/.3)*(1-ez((T-1.85)/.35)),c=ez((T-.35)/1),r=kick(T,[1.35],6),tr=Math.sin(T*45)*.025*c*(T<1.35?1:0);aim(P,up,-.42*r+tr);brace(P,up*.8);cannon(P,ez(T/.25)*(1-ez((T-1.9)/.3)));
                bolt(P,T,.35,1.35,1.7,1.5);stance(P,-.22*up,.3*up,.18*up,.25*up,-H*.06*r);Q(P,'body',{rx:.06*c*(T<1.35?1:0)-.15*r,ry:-ig*.35*up});Q(P,'head',{ry:ig*.3*up,rx:.05*up});return hide(P);}
            {// carga máxima: base larga, a outra mão firma o braço, carga longa tremendo; o disparo empurra o corpo para trás
                const up=ez(T/.4)*(1-ez((T-2.75)/.45)),c=ez((T-.5)/1.6),r=kick(T,[2.1],3.5),tr=Math.sin(T*55)*.05*c*(T<2.1?1:0);aim(P,up,-.6*r+tr);brace(P,up);cannon(P,ez(T/.3)*(1-ez((T-2.8)/.4)));
                bolt(P,T,.5,2.1,2.5,2.3);stance(P,-.35*up,.45*up,.32*up,.35*up+.2*r,-H*.15*r);Q(P,'body',{rx:.1*c*(T<2.1?1:0)-.32*r+tr*.5,ry:-ig*.45*up});Q(P,'head',{ry:ig*.4*up,rx:.08*up-.1*r});return hide(P);}}
        if(clip==='dmScreens'){// telas holográficas: abre três painéis, digita no central, puxa dados do esquerdo e do direito
            const per=o.period||PER.dmScreens,T=PT0(t,per),P=quartzPose(rig,'idle',t,o),out=1-ez((T-5.4)/.5),g=k=>Math.max(.001,ez((T-.2-k*.18)/.4)*out);
            P.scr1={s:g(0)};P.scr2={s:g(1)};P.scr3={s:g(2)};const L=ez((T-2)/.4)*(1-ez((T-3.1)/.4)),Rr=ez((T-3.3)/.4)*(1-ez((T-4.4)/.4)),ty=ez((T-.3)/.4)*out,tap=Math.sin(T*16)*(1-L-Rr);
            P.armR={rx:-.95*ty+.1*Rr,rz:.05+.25*Rr-.1*L,ry:.35*ty+.4*L-.3*Rr};P.foreR={rx:-.95*ty+.08*tap+.35*L,tw:.2*Rr};
            P.armL={rx:-.95*ty+.1*L,rz:.05+.25*L-.1*Rr,ry:-.35*ty-.4*Rr+.3*L};P.foreL={rx:-.95*ty-.08*tap+.35*Rr,tw:-.2*L};
            Q(P,'body',{ry:.35*L-.35*Rr,rx:.06*ty});Q(P,'head',{ry:.45*L-.45*Rr,rx:.1*ty});return hide(P);}
        if(clip==='dmCall'){// videochamada com uma Peridot: a mão na cintura, a outra gesticula enquanto fala; aponta para a tela
            const per=o.period||PER.dmCall,T=PT0(t,per),P=quartzPose(rig,'idle',t,o),g=ez((T-.2)/.5)*(1-ez((T-5.5)/.45)),pt=ez((T-3)/.25)*(1-ez((T-3.9)/.3)),sp=Math.sin(T*3.3),nd=Math.sin(T*5.1);
            P.call={s:Math.max(.001,g)};P.armL={rx:.7*g,rz:.5*g,ry:-.6*g};P.foreL={rx:-1.9*g};
            P.armR={rx:(-.45+.12*sp)*g*(1-pt)-1.35*pt,rz:(.25+.08*nd)*g*(1-pt)+.05*pt,ry:.25*g*(1-pt)};P.foreR={rx:(-1.25+.3*sp)*g*(1-pt)-.1*pt,tw:.5*Math.sin(T*2.1)*g};
            Q(P,'head',{rx:(-.12+.06*nd)*g,ry:.05*sp*g});Q(P,'body',{rx:-.03*g,ry:.06*sp*g});return hide(P);}
        const P=quartzPose(rig,clip,t,o);
        if(rig.dmGun&&rig.parts.cannon&&!['hurt','hurtHeavy','bound','stun'].includes(clip))P.cannon={s:1};// rebelde do canhão: o canhão fica sempre projetado
        if(clip==='idle'&&!armed){const w=Math.sin(t*1.2);P.armL={rx:.02,rz:.1+.02*w};P.foreL={rx:-.12};
            if(rig.techArm||(reb&&rig.parts.cannon)){P.armR={rx:-.32,rz:.14};P.foreR={rx:-.7};}else{const h=o.dp||[-.12,.08,.8,-.85,0,0];P.armR={rx:h[0],rz:h[1],ry:h[2]};P.foreR={rx:h[3],ry:h[4],tw:h[5]};}
            const h=P.hips||{};P.hips=Object.assign({},h,{rz:(h.rz||0)+.05});P.body=Object.assign({},P.body,{rz:-.04,rx:(P.body&&P.body.rx||0)+.03});P.head=Object.assign({},P.head,{rx:-.05,ry:-.15});}
        else if(clip==='walk'&&!armed){const ph=t*TAU*(o.freq||1.05);Q(P,'body',{rx:(P.body&&P.body.rx||0)+.06});Q(P,'head',{rx:-.06});// passo decidido, um pouco curvada, punhos fechados
            P.armL={rx:.35*Math.sin(ph),rz:.12};P.foreL={rx:-.45-.15*Math.max(0,Math.sin(ph))};P.armR={rx:-.35*Math.sin(ph),rz:.12};P.foreR={rx:-.45-.15*Math.max(0,-Math.sin(ph))};}
        return hide(P);}
    // Hessonita: general de elite — postura altiva com a mão na cintura, mestre da espada; a capa reage ao movimento
    function hessPose(rig,clip,t,o){const ez=ez0,hip=P=>{const h=o.hp||[.7,.5,-.6,-1.9,0,0];P.armL={rx:h[0],rz:h[1],ry:h[2]};P.foreL={rx:h[3],ry:h[4],tw:h[5]};},
        cape=(P,k)=>{const b=P.body||{};P.cape={rx:k-(b.rx||0)*.6};},Q=(P,k,v)=>{P[k]=Object.assign({},P[k]||{},v);};
        if(clip==='hsCmd'){// comando em massa: ergue o sabre ao alto, segura, e desce apontando para a frente; a outra mão na cintura
            const T=PT0(t,o.period||PER.hsCmd),up=ez(T/.4)*(1-ez((T-.95)/.25)),pt=ez((T-.95)/.25)*(1-ez((T-2.2)/.5)),P=quartzPose(rig,'idle',t,o);hip(P);
            P.armR={rx:-.2*(1-up-pt)-2.85*up-1.5*pt,rz:.05-.1*up};P.foreR={rx:-.6*(1-up-pt)-.15*up-.05*pt};P.weapon={rx:.2*(1-up-pt)+.9*up+1.45*pt};
            const k=Math.max(up,pt);Q(P,'body',{rx:-.08*up+.1*pt,ry:-.15*pt});Q(P,'head',{rx:-.18*up-.05*pt,ry:.12*pt});
            const h=P.hips||{},ht=h.t||[0,0,0];P.hips=Object.assign({},h,{t:[ht[0],ht[1],ht[2]+rig.H*.04*pt]});cape(P,.08*k+.12*pt*Math.max(0,Math.sin((T-.95)*6)));return P;}
        // golpes de espada: quadros-chave interpolados por Catmull-Rom (movimento contínuo, sem trancos),
        // com pernas que dão o passo, quadril que avança e tronco que torce junto do corte; a mão livre fica na cintura
        // canais: [aL,kL,aR,kR, z(×H), tronco rx,ry, braço rx,rz,ry, antebraço rx, pulso rx]
        const HK=HS_KEYS[clip];if(HK){const per=o.period||PER[clip],T=PT0(t,per)/per*HK.T,v=hsSample(HK.k,T),vp=hsSample(HK.k,Math.max(0,T-.06));
            const P=quartzPose(rig,'idle',t,o),H=rig.H,LL=rig.LL,Lt=H*LL.Lt,Ls=H*LL.Ls,Fh=H*LL.Fh,ext=(a,k)=>Lt*Math.cos(a)+Ls*Math.cos(a+k)+Fh;
            const [aL,kL,aR,kR,z,brx,bry,arx,arz,ary,frx,wrx]=v;P.legL={rx:aL};P.shinL={rx:kL};P.footL={rx:-(aL+kL)};P.legR={rx:aR};P.shinR={rx:kR};P.footR={rx:-(aR+kR)};
            const dp=Lt+Ls+Fh-Math.max(ext(aL,kL),ext(aR,kR));P.hips={t:[0,-dp,z*H],ry:bry*.45,rz:(aR-aL)*.04};P.body={rx:brx,ry:bry*.55};P.head={rx:-brx*.6,ry:-bry*.7};
            P.armR={rx:arx,rz:arz,ry:ary};P.foreR={rx:frx};P.weapon={rx:wrx};hip(P);const sp=Math.max(0,(v[4]-vp[4])/.06);cape(P,.08+Math.min(.38,sp*.8)+Math.max(0,brx)*.3);return P;}
        const P=quartzPose(rig,clip,t,o);
        if(clip==='idle'){hip(P);const w=Math.sin(t*1.1);P.armR={rx:-.08+.03*w,rz:.18};P.foreR={rx:-.25};P.weapon={rx:.95};// sabre baixo, ponta à frente
            Q(P,'head',{rx:(P.head&&P.head.rx||0)-.06});Q(P,'body',{rx:(P.body&&P.body.rx||0)-.03});cape(P,.02*Math.sin(t*1.1));}
        else if(clip==='walk'){hip(P);const ph=t*TAU*(o.freq||1.05);Q(P,'body',{rx:(P.body&&P.body.rx||0)-.04});cape(P,.12+.05*Math.sin(ph*2));}
        else if(clip==='run'){const ph=t*TAU*(o.freq||1.4);P.armL={rx:-.2+.5*Math.sin(ph),rz:-.18};P.foreL={rx:-.9};cape(P,.55+.08*Math.sin(ph*2));}
        else cape(P,.1);
        return P;}
    // Esmeralda: altiva — mão na cintura em repouso (às vezes as duas), cabeça erguida; a capa acompanha; rebelde luta como as quartzo
    function emPose(rig,clip,t,o){const Q=(P,k,v)=>{P[k]=Object.assign({},P[k]||{},v);},hp=o.hp||[.6,0,-.9,-1.3],hipL=P=>{P.armL={rx:hp[0],rz:hp[1],ry:hp[2]};P.foreL={rx:hp[3]};},hipR=P=>{P.armR={rx:hp[0],rz:-hp[1],ry:-hp[2]};P.foreR={rx:hp[3]};},
            cape=(P,k)=>{if(!rig.eCape)return;const b=P.body||{};P.cape={rx:k-(b.rx||0)*.6};};
        const P=quartzPose(rig,clip,t,o);if(rig.rebel){cape(P,.15);return P;}
        if(clip==='idle'){hipL(P);if(rig.bothHips)hipR(P);else{const w=Math.sin(t*.9);P.armR={rx:-.05+.03*w,rz:.12};P.foreR={rx:-.2};}
            Q(P,'head',{rx:(P.head&&P.head.rx||0)-.08});Q(P,'body',{rx:(P.body&&P.body.rx||0)-.04});cape(P,.03*Math.sin(t*1.1));}
        else if(clip==='walk'){hipL(P);cape(P,.12+.05*Math.sin(t*TAU*(o.freq||1.05)*2));}
        else if(clip==='run')cape(P,.5+.08*Math.sin(t*TAU*(o.freq||1.4)*2));else cape(P,.1);
        return P;}
    // Piropo: postura de baile — uma mão erguida num gesto delicado, a outra segura o leque junto ao peito
    function pyroPose(rig,clip,t,o){o=o||{};if(rig.clips&&!rig.clips.includes(clip)&&!['hurt','hurtHeavy','flinch','flinchHeavy'].includes(clip))clip='idle';
        const damp=(P,k)=>['legL','legR','shinL','shinR','footL','footR'].forEach(n=>{if(P[n])P[n]=Object.assign({},P[n],{rx:(P[n].rx||0)*k});});
        if(rig.hess)return hessPose(rig,clip,t,o);
        if(rig.dem)return demPose(rig,clip,t,o);
        if(rig.emr)return emPose(rig,clip,t,o);
        // rebelde: golpes armados padrão das quartzo, passos contidos pela saia
        if(rig.pyReb){const P=quartzPose(rig,clip,t,o);if(clip==='walk'||clip==='run'||clip==='idle')damp(P,clip==='run'?.8:.6);return P;}
        const fanArm=(P,sp,amp)=>{// leque aberto junto ao rosto, abanando pelo pulso
            const f=Math.sin(t*sp);P.armL={rx:-.62,rz:-.1};P.foreL={rx:-1.5+.1*f,ry:-.5,tw:.15+amp*f};};
        if(clip==='pyCmd'){// ordena o ataque: ergue o leque acima da cabeça, desce apontando para a frente e sustenta; a outra mão na cintura
            const T=PT0(t,o.period||PER.pyCmd),ez=ez0,up=ez(T/.35)*(1-ez((T-.35)/.2)),pt=ez((T-.42)/.2)*(1-ez((T-1.75)/.4)),fl=pt*Math.sin(Math.max(0,T-.6)*14)*(T<1.3?1:0),P=quartzPose(rig,'idle',t,o);
            P.armL={rx:-.3*(1-up-pt)-2.45*up-1.55*pt,rz:-.15+.7*up+.05*pt};P.foreL={rx:-1.2*(1-up-pt)-.5*up-.05*pt,ry:-.3*(1-pt),tw:.2+.35*fl};
            P.armR={rx:.25,rz:.75};P.foreR={rx:-1.9,ry:.2,tw:-.4};
            const k=Math.max(up,pt);P.body=Object.assign({},P.body,{rx:(P.body&&P.body.rx||0)-.12*up+.1*pt,ry:.22*k});P.head=Object.assign({},P.head,{rx:-.14*k,ry:-.12*k});
            const h=P.hips||{},ht=h.t||[0,0,0];P.hips=Object.assign({},h,{t:[ht[0],ht[1],ht[2]+rig.H*.03*pt]});
            return P;}
        const P=quartzPose(rig,clip==='run'?'run':clip,t,o);
        if(clip==='idle'){const w=Math.sin(t*1.3),A=o.pa||[-.2,.7,-2.2,0,-1.5,-1.0,.1,-1.4,.4,1.6];P.armR={rx:A[0],rz:A[1]};P.foreR={rx:A[2],ry:A[3],tw:A[4]+w*.08};P.armL={rx:A[5],rz:A[6]};P.foreL={rx:A[7],ry:A[8],tw:A[9]+Math.sin(t*5)*.25*(o.pa?0:1)};
            P.head=Object.assign({},P.head,{rx:(P.head&&P.head.rx||0)-.04,ry:.08*w});}
        else if(clip==='walk'){// passo de baile: passos curtos, quadril balançando, abanando o leque; a outra mão solta, de pulso dobrado
            const ph=t*TAU*(o.freq||1.05);damp(P,.55);fanArm(P,7,.35);P.armR={rx:.15+.18*Math.sin(ph),rz:.32};P.foreR={rx:-.5,tw:-.9};
            const h=P.hips||{};P.hips=Object.assign({},h,{rz:(h.rz||0)*.4+.05*Math.sin(ph),ry:(h.ry||0)*.5});
            P.body=Object.assign({},P.body,{rx:(P.body&&P.body.rx||0)*.4-.04,rz:-.04*Math.sin(ph)});P.head=Object.assign({},P.head,{rx:-.06,ry:.1*Math.sin(ph*.5)});}
        else if(clip==='run'){// correndo: a mão livre levanta a saia, o leque abana rápido junto ao rosto
            damp(P,.8);fanArm(P,16,.5);P.armR={rx:.35,rz:.42};P.foreR={rx:-.35,tw:-.5};
            P.body=Object.assign({},P.body,{rx:(P.body&&P.body.rx||0)*.6});P.head=Object.assign({},P.head,{rx:-.05});}
        return P;}
    // Morganita rebelde: golpes armados das quartzo (naginata, katana, arco) com passos curtos sob o quimono; e o giro do quimono
    function morgRebPose(rig,clip,t,o){const H=rig.H;let P;
        if(clip==='mgSpin'){// gira uma volta inteira com a arma estendida (o quimono e as mangas abrem em leque) e termina numa estocada à frente
            const T=PT0(t,o.period||PER.mgSpin),ez=ez0,k=ez(T/.2)*(1-ez((T-1.3)/.3)),ang=ez((T-.12)/.85)*TAU,lg=ez((T-.95)/.18)*(1-ez((T-1.3)/.3));P=quartzPose(rig,'idle',t,o);
            const h=P.hips||{},ht=h.t||[0,0,0];P.hips=Object.assign({},h,{ry:(h.ry||0)+ang,t:[ht[0],ht[1]-H*.02*k,ht[2]+H*.12*lg]});
            if(rig.weapon!=='lanca'&&rig.weapon!=='arco'){P.armR={rx:-.25*k-1.2*lg,rz:-1.25*k*(1-lg)};P.foreR={rx:-.1*k};}
            P.body=Object.assign({},P.body,{rx:(P.body&&P.body.rx||0)+.08*k+.3*lg});P.head=Object.assign({},P.head,{rx:-.1*k-.2*lg});
            const fl=Math.sin(Math.min(1,Math.max(0,(T-.12)/.85))*Math.PI)*.9;P._flare=fl;}
        else{P=quartzPose(rig,clip==='run'?'run':clip,t,o);
            if(clip==='walk'||clip==='run'||clip==='idle')['legL','legR','shinL','shinR','footL','footR'].forEach(n=>{if(P[n])P[n]=Object.assign({},P[n],{rx:(P[n].rx||0)*(clip==='run'?.75:.5)});});
            if(clip==='walk'&&P.hips)P.hips=Object.assign({},P.hips,{ry:(P.hips.ry||0)*.4,rz:(P.hips.rz||0)*.4});}
        return morgHang(P,P._flare||0);}
    // mangas e mechas laterais sempre caindo (compensam a rotação do corpo); no giro abrem para fora
    function morgHang(P,fl){const ang=(n,k)=>((P[n]&&P[n][k])||0);
        ['L','R'].forEach(L=>{const e=L==='L'?1:-1;P['sleeve'+L]={rx:-(ang('hips','rx')+ang('body','rx')+ang('arm'+L,'rx')+ang('fore'+L,'rx'))*.9,rz:-(ang('hips','rz')+ang('body','rz')+ang('arm'+L,'rz')+ang('fore'+L,'rz'))*.9+e*.9*fl};
            P['hair'+L]={rx:-(ang('hips','rx')+ang('body','rx')+ang('head','rx'))*.85,rz:-(ang('hips','rz')+ang('body','rz')+ang('head','rz'))*.85+e*.7*fl};});
        delete P._flare;return P;}
    function morgPose(rig,clip,t,o){o=o||{};if(rig.morgReb){if(rig.clips&&!rig.clips.includes(clip)&&!['hurt','hurtHeavy','flinch','flinchHeavy'].includes(clip))clip='idle';return morgRebPose(rig,clip,t,o);}if(rig.clips&&!rig.clips.includes(clip)&&!['hurt','hurtHeavy','flinch','flinchHeavy'].includes(clip))clip='idle';
        const calm=['idle','walk','run','gesture','inspect','panic'].includes(clip),T=PT0(t,o.period||PER[clip]||1.5),P=quartzPose(rig,['gesture','inspect','panic'].includes(clip)?'idle':clip,t,o);
        if(calm){if(clip!=='idle'&&clip!=='gesture')['legL','legR','shinL','shinR','footL','footR'].forEach(n=>{if(P[n])P[n]=Object.assign({},P[n],{rx:(P[n].rx||0)*(clip==='run'?.7:.5)});});
            P.armL={rx:-.3,rz:-.4};P.foreL={rx:-1.0,ry:-.9};P.armR={rx:-.3,rz:.4};P.foreR={rx:-1.0,ry:.9};P.head=Object.assign({},P.head,{rx:(P.head&&P.head.rx||0)+.04});
            const g=clip==='gesture'?ez0(T/.5)*(1-ez0((T-2.4)/.5)):clip==='idle'&&o.noWeapon===undefined?(c=>c<3?ez0(c/.5)*(1-ez0((c-2.4)/.5)):0)((t+(rig.H*577)%15)%15):0;
            if(g>0){const w=Math.sin(t*2.2)*.08;P.armR={rx:-.3*(1-g)-.55*g,rz:.4*(1-g)-.75*g};P.foreR={rx:-1.0*(1-g)-1.5*g,ry:.9*(1-g)-.5*g,tw:-.9*g+w};P.head=Object.assign({},P.head,{ry:-.25*g,rz:.06*g});P.body=Object.assign({},P.body,{ry:-.12*g});}// apresenta com a mão aberta
            const mx=(a,b,k)=>{const r={};new Set([...Object.keys(a),...Object.keys(b)]).forEach(q=>r[q]=(a[q]||0)+((b[q]||0)-(a[q]||0))*k);return r;},ad=(n,q)=>{P[n]=Object.assign({},P[n]);for(const k in q)P[n][k]=(P[n][k]||0)+q[k];};
            if(clip==='walk'){// passinhos delicados: quase sem rebolar, tronco erguido, cabeça balançando de leve
                const ph=t*TAU*(o.freq||1.05),s1=Math.sin(ph);P.hips=Object.assign({},P.hips,{ry:(P.hips&&P.hips.ry||0)*.3,rz:(P.hips&&P.hips.rz||0)*.4});
                P.body=Object.assign({},P.body,{ry:.05*s1,rz:0,rx:-.02});P.head=Object.assign({},P.head,{ry:-.04*s1,rz:.045*s1,rx:.08});ad('foreL',{rx:.05*s1});ad('foreR',{rx:-.05*s1});}
            else if(clip==='run'){// fuga: inclina para a frente, uma mão ergue a barra do quimono, a outra no peito; a cada passo olha para trás
                const ph=t*TAU*(o.freq||1.3),s1=Math.sin(ph),bk=Math.pow(Math.max(0,Math.sin(t*1.9)),4);
                P.body=Object.assign({},P.body,{rx:.24-.1*bk,ry:(P.body&&P.body.ry||0)*.3+.2*bk,rz:0});P.head=Object.assign({},P.head,{rx:-.16,ry:.6*bk,rz:-.08*bk});
                P.armL={rx:.25+.12*s1,rz:-.42};P.foreL={rx:-.55,ry:-.3,tw:.4};P.armR={rx:-1.3+.06*s1,rz:.95};P.foreR={rx:-1.6,ry:1.1};}
            else if(clip==='panic'){// avistou uma rebelde: recua, mãos na boca, tremendo e olhando em volta
                const tr=Math.sin(t*47)*.02,lk=Math.sin(t*TAU/1.6)*.35;P.body=Object.assign({},P.body,{rx:-.16+tr,ry:lk*.3});P.head=Object.assign({},P.head,{rx:-.1+tr,ry:lk,rz:.06*Math.sin(t*3)});
                const PA=[-1.5+tr*2,-.9,-1.0,-1.2];// mangas erguidas escondendo a boca
                P.armL={rx:PA[0],rz:PA[1]};P.foreL={rx:PA[2],ry:PA[3]};P.armR={rx:PA[0],rz:-PA[1]};P.foreR={rx:PA[2],ry:-PA[3]};}
            else if(clip==='inspect'){// arquiteta analisando a estrutura: olha para cima, mão no queixo, depois aponta e mede com o dedo; inclina a cabeça pensando
                const ez=ez0,up=ez(T/.7)*(1-ez((T-7.3)/.7)),pt=ez((T-3)/.5)*(1-ez((T-5.4)/.5)),sw=Math.sin(t*.8),tl=Math.sin(t*1.3)*(1-pt);
                const R0={rx:-.3,rz:.4},F0={rx:-1.0,ry:.9},Rc={rx:-.95,rz:.55},Fc={rx:-1.95,ry:.25},Rp={rx:-2.15,rz:-.12},Fp={rx:-.3,ry:.2,tw:.3*Math.sin(t*3)};
                P.armR=mx(mx(R0,Rc,up),Rp,pt);P.foreR=mx(mx(F0,Fc,up),Fp,pt);P.armL=mx({rx:-.3,rz:-.4},{rx:-.45,rz:-.3},up);P.foreL=mx({rx:-1.0,ry:-.9},{rx:-1.35,ry:-1.3},up);
                P.body=Object.assign({},P.body,{rx:-.07*up,ry:.18*sw*up});P.head=Object.assign({},P.head,{rx:.04-.42*up+.08*pt,ry:.14*sw*up+.12*pt,rz:.13*tl*up});}}
        const ang=(n,k)=>((P[n]&&P[n][k])||0);
        ['L','R'].forEach(L=>{P['sleeve'+L]={rx:-(ang('hips','rx')+ang('body','rx')+ang('arm'+L,'rx')+ang('fore'+L,'rx'))*.9,rz:-(ang('hips','rz')+ang('body','rz')+ang('arm'+L,'rz')+ang('fore'+L,'rz'))*.9};
            P['hair'+L]={rx:-(ang('hips','rx')+ang('body','rx')+ang('head','rx'))*.85,rz:-(ang('hips','rz')+ang('body','rz')+ang('head','rz'))*.85};});
        return P;}
    // ---------------- poses das Bismutos com os braços transformados
    function bisPose(rig,clip,t,o){o=o||{};const H=rig.H,ez=ez0,T=PT0(t,o.period||PER[clip]||1.5),pul=(a,b,c,d)=>T<a?0:T<b?ez((T-a)/(b-a)):T<c?1:T<d?1-ez((T-c)/(d-c)):0;
        if(rig.bisWork&&BIS_WORK.includes(clip))return bisWorkPose(rig,clip,t,o);
        const P=rig.bisArm?bisPose0(rig,clip,t,o):quartzPose(rig,clip,t,o);
        if(rig.bisWork)['toolHammer','toolScrew','toolSaw','propWall','propBoard'].forEach(n=>P[n]={s:.001});
        // braços elásticos: no golpe o antebraço se estica (alcance de lança) e recolhe depois
        const St={L:0,R:0},K=rig.bisArm;
        if(K&&!(o.noWeapon&&clip!=='summon')){
            if(clip==='bladeH')St.R=.62*pul(.3,.55,.72,.98);else if(clip==='bladeV')St.R=.62*pul(.3,.44,.58,.88);
            else if(clip==='hammer3')[[.55,'R'],[1.2,'L'],[2,'R'],[2,'L']].forEach(([t0,sd])=>{St[sd]=Math.max(St[sd],.58*pul(t0-.16,t0-.02,t0+.12,t0+.42));});
            else if(clip==='attack'&&K==='maca'){St.L=.6*pul(.1,.26,.34,.52);St.R=.6*pul(.42,.58,.66,.88);}
            else if(clip==='shieldbash'){const l=.45*pul(.62,.88,1.0,1.5);St.L=St.R=l;P.wall=Object.assign({},P.wall,{t:[0,0,H*l]});}}
        bisStretch(rig,P,St);return P;}
    function bisStretch(rig,P,St){const H=rig.H;['L','R'].forEach(sd=>{const L=H*St[sd],d=rig.bisDir[sd],l=H*.18;
        if(L>H*.01)['form'+sd,'hand'+sd].forEach(n=>{if(rig.parts[n])P[n]=Object.assign({},P[n],{t:V3.mul(d,L)});});
        for(let i=0;i<4;i++){const o=Math.max(0,L-l)*i/3;P['st'+sd+i]=L>H*.02?{t:V3.mul(d,o)}:{s:.001};}});}
    // trabalho das Bismutos do império: a mão vira a ferramenta (com brilho) e trabalha num cenário simples
    function bisWorkPose(rig,clip,t,o){const H=rig.H,ez=ez0,T=PT0(t,o.period||PER[clip]),P=quartzPose(rig,'idle',t,o),g=ez((T-.25)/.35)*(1-ez((T-3.85)/.3)),k=ez((T-.05)/.4)*(1-ez((T-3.75)/.4));
        const set=(sd,rx,rz,frx,tw)=>{const a=P['arm'+sd]||{},f=P['fore'+sd]||{},m=sd==='L'?1:-1,L=(x,y)=>(x||0)+(y-(x||0))*k;P['arm'+sd]={rx:L(a.rx,rx),rz:L(a.rz,rz*m)};P['fore'+sd]={rx:L(f.rx,frx),tw:L(f.tw,(tw||0)*m)};};
        const add=(n,q)=>{P[n]=Object.assign({},P[n]);for(const kk in q)P[n][kk]=kk==='t'?(P[n].t||[0,0,0]).map((v,i)=>v+q.t[i]*k):(P[n][kk]||0)+q[kk]*k;};
        const tool={workhammer:'toolHammer',workscrew:'toolScrew',worksaw:'toolSaw'}[clip];['toolHammer','toolScrew','toolSaw'].forEach(n=>P[n]={s:n===tool?Math.max(.001,g):.001});P.handR={s:Math.max(.001,1-g)};
        P.propWall=clip==='worksaw'?{s:.001}:{t:[0,0,clip==='workhammer'?-H*.17:-H*.02]};P.propBoard={s:clip==='worksaw'?1:.001};
        const w=T<.75||T>3.55?0:1,lp=Math.min(1,Math.max(0,(T-.6)/.3))*(1-Math.min(1,Math.max(0,(T-3.4)/.3)));
        if(clip==='workhammer'){// martela a parede: mão esquerda apoiada, a direita bate em ritmo
            const u=((T-.75)*1.7)%1,r=T<.75?1:u<.7?ez(u/.7):1-Math.pow((u-.7)/.3,2),rr=1-(1-r)*lp;
            set('L',-1.35,.1,-.55);set('R',-1.3-.75*rr,-.12,-.2-1.0*rr);add('body',{rx:.08,ry:.12});add('head',{rx:.1});}
        else if(clip==='workscrew'){// aparafusa: braço à frente, o punho gira para lá e para cá
            const tw=Math.sin((T-.75)*8)*.9*lp;set('L',-1.35,.1,-.55);set('R',-1.42,-.18,-.12,tw);add('body',{rx:.06,ry:.1});add('head',{rx:.12});P.foreR.tw=(P.foreR.tw||0)+tw;}
        else{// serra a tábua no cavalete: inclinada, vai e vem
            const ph=Math.sin((T-.75)*TAU*1.3)*lp;set('L',-.9,.05,-.75);set('R',-.85-.3*ph,-.15,-.75+.45*ph);add('body',{rx:.32});add('hips',{t:[0,-H*.05,0]});add('head',{rx:.15});}
        bisStretch(rig,P,{L:0,R:0});return P;}
    function bisPose0(rig,clip,t,o){o=o||{};const K=rig.bisArm,nw=!!o.noWeapon&&clip!=='summon',ez=ez0,H=rig.H,own=['bladeH','bladeV','hammer3','block','shieldbash'].includes(clip),sum=clip==='summon';
        if(nw&&own)clip='idle';const P=quartzPose(rig,own||sum?'idle':clip,t,o),T=PT0(t,o.period||PER[clip]||1.5),pul=(a,b,c,d)=>T<a?0:T<b?ez((T-a)/(b-a)):T<c?1:T<d?1-ez((T-c)/(d-c)):0;
        const g=nw?0:sum?Math.min(1,Math.max(0,(T-1.12)/.3)):1;['L','R'].forEach(sd=>{if(rig.bisSides.includes(sd))P['hand'+sd]={s:Math.max(.001,1-g)};});
        const set=(sd,k,rx,rz,ry,frx,tw)=>{if(k<=0)return;const a=P['arm'+sd]||{},f=P['fore'+sd]||{},m=sd==='L'?1:-1,L=(x,y)=>(x||0)+(y-(x||0))*k;P['arm'+sd]={rx:L(a.rx,rx),rz:L(a.rz,rz*m),ry:L(a.ry,(ry||0)*m)};P['fore'+sd]={rx:L(f.rx,frx),tw:L(f.tw,(tw||0)*m)};};
        const add=(n,q)=>{P[n]=Object.assign({},P[n]);for(const k in q)P[n][k]=k==='t'?(P[n].t||[0,0,0]).map((v,i)=>v+q.t[i]):(P[n][k]||0)+q[k];};
        const stance=k=>{if(K==='machado')set('R',k,-.55,.3,0,-.4);else if(K==='martelo')['L','R'].forEach(sd=>set(sd,k,-.25,.28,0,-1.15));else if(K==='maca')['L','R'].forEach(sd=>set(sd,k,-.55,-.1,0,-1.5));else if(K==='barricada')['L','R'].forEach(sd=>set(sd,k,-1.3,-.36,0,-.5));};
        if(sum){// transformação: olha para os braços, eles brilham e mudam de forma; depois assume a guarda
            const k=pul(.15,.6,1.75,2.15),k2=T>1.75?ez((T-1.75)/.4):0;rig.bisSides.forEach(sd=>set(sd,k,K==='barricada'?-1.3:-.6,K==='barricada'?-.36:.2,0,K==='barricada'?-.5:-1.55));stance(k2);add('head',{rx:.3*k});add('body',{rx:.06*k});return P;}
        if(nw)return P;
        if(K==='barricada'){stance(1);
            if(clip==='block'){const b=pul(.08,.26,1.2,1.5);['L','R'].forEach(sd=>set(sd,b,-1.5,-.36,0,-.4));add('body',{rx:.1*b});add('hips',{t:[0,-H*.03*b,0]});}
            else if(clip==='shieldbash'){const w=pul(.2,.6,.62,.8),l=pul(.62,.9,1.15,1.7);add('body',{rx:-.12*w+.28*l});add('hips',{t:[0,-H*.02*(w+l),-H*.05*w+H*.24*l]});add('head',{rx:-.1*l});}
            return P;}
        if(clip==='bladeH'){// corte horizontal: braço esticado abre para fora e varre de fora para dentro, tronco gira junto
            const sw=T<.36?0:T<.8?ez((T-.36)/.44):1,back=T<.85?0:ez((T-.85)/.55),k=T<.36?ez(T/.36):1-back,ry=.95-1.9*sw;
            set('R',k,-1.45,.05,ry,-.08,1.57);add('body',{ry:(-.4+.8*sw)*k});add('hips',{ry:(-.12+.24*sw)*k});set('L',k,-.4,.25,0,-1.3);if(back>0)stance(back);return P;}
        if(clip==='bladeV'){// corte vertical: braço sobe acima da cabeça e desce esticado
            const sw=T<.36?0:T<.62?ez((T-.36)/.26):1,back=T<.75?0:ez((T-.85)/.55),k=T<.36?ez(T/.36):1-back,rx=-2.95+1.85*sw;
            set('R',k,rx,.08,0,-.45*(1-sw),3.14);add('body',{rx:(-.12+.35*sw)*k});set('L',k,-.3,.2,0,-1.2);if(back>0)stance(back);return P;}
        if(clip==='hammer3'){// marteladas: direita, esquerda e as duas juntas
            const strike=(t0,sd)=>{if(T<t0-.42||T>t0+.55)return;const DN=[-1.62,-.3,0,-.05];
                if(T<t0-.12)set(sd,ez((T-(t0-.42))/.3),-2.75,.12,0,-.75);else if(T<t0){const q=(T-(t0-.12))/.12;set(sd,1,-2.75+(2.75+DN[0])*q*q,.12+(DN[1]-.12)*q,0,-.75+(.75+DN[3])*q);}
                else if(T<t0+.16)set(sd,1,DN[0],DN[1],0,DN[3]);else{const a=P['arm'+sd],f=P['fore'+sd];set(sd,1,DN[0],DN[1],0,DN[3]);const k=ez((T-t0-.16)/.39);P['arm'+sd]={rx:P['arm'+sd].rx+(a.rx-P['arm'+sd].rx)*k,rz:P['arm'+sd].rz+((a.rz||0)-P['arm'+sd].rz)*k,ry:0};P['fore'+sd]={rx:P['fore'+sd].rx+(f.rx-P['fore'+sd].rx)*k,tw:0};}};
            stance(1);strike(.55,'R');strike(1.2,'L');strike(2,'R');strike(2,'L');
            const hit=x=>Math.max(0,1-Math.abs(T-x)/.3);add('body',{rx:.28*(hit(.55)+hit(1.2))+.4*hit(2),ry:.22*hit(.55)-.22*hit(1.2)});add('hips',{t:[0,-H*.05*hit(2),H*.12*Math.max(hit(.55),hit(1.2),hit(2))]});return P;}
        if(clip==='attack'&&K==='maca'){// socos esticados: esquerda e direita retas para a frente
            stance(1);[[.28,'L'],[.6,'R']].forEach(([t0,sd])=>set(sd,pul(t0-.2,t0-.04,t0+.08,t0+.3),-1.52,sd==='L'?-.5:-.8,0,-.04));return P;}
        if(['idle','walk','clash'].includes(clip))stance(1);
        return P;}
    // ---------------- poses próprias das Peridotos
    const PERI_Q={salute:[-.039,.16,-1.17,-1.693],screen:[-.899,-.035,.121,-.892],tap:[-1.493,-.654,0,.003],pull:[-.958,1.217,-.308,-.566]};// [rx,rz,ry,fore] do braço esquerdo
    const periArm=(P,sd,q,k,base)=>{const m=sd==='L'?1:-1,b=base||{},ba=P['arm'+sd]||{},bf=P['fore'+sd]||{},L=(x,y)=>(x||0)+((y||0)-(x||0))*k;
        P['arm'+sd]={rx:L(ba.rx,q[0]),rz:L(ba.rz,q[1]*m),ry:L(ba.ry,q[2]*m)};P['fore'+sd]={rx:L(bf.rx,q[3]),rz:L(bf.rz,0)};};
    function periPose(rig,clip,t,o){o=o||{};if(rig.clips&&!rig.clips.includes(clip)&&!['hurt','hurtHeavy','flinch','flinchHeavy'].includes(clip)&&!(o.noWeapon&&UNARMED.includes(clip)))clip='idle';const H=rig.H,ez=ez0,LL=rig.LL||{Lt:.215,Ls:.175,Fh:.07},Lt=H*LL.Lt,Ls=H*LL.Ls,Fh=H*LL.Fh,Hl=Lt+Ls+Fh;let P;
        const T=PT0(t,o.period||PER[clip]||1.5),armed=(rig.rebel||rig.armed)&&!o.noWeapon;
        if(clip==='salute'){// saudação Diamante: postura ereta, braços sobem e as mãos se unem à frente do peito formando o losango, cotovelos abertos
            P=quartzPose(rig,'idle',t,o);const k=ez(T/.55)*(1-ez((T-2.35)/.55));periArm(P,'L',PERI_Q.salute,k);periArm(P,'R',PERI_Q.salute,k);
            P.head=Object.assign({},P.head,{rx:((P.head&&P.head.rx)||0)-.12*k});P.body=Object.assign({},P.body,{rx:((P.body&&P.body.rx)||0)-.05*k});}
        else if(clip==='screen'){// projeta a tela digital: a mão direita abre a tela à frente, a esquerda digita nela, depois a tela se recolhe
            P=quartzPose(rig,'idle',t,o);const a=ez(T/.45)*(1-ez((T-3.75)/.45)),l=ez((T-.95)/.35)*(1-ez((T-3.25)/.35)),tap=Math.max(0,Math.sin((T-1.2)*9))*l;
            periArm(P,'R',PERI_Q.screen,a);periArm(P,'L',[PERI_Q.tap[0]+.06*tap,PERI_Q.tap[1],PERI_Q.tap[2],PERI_Q.tap[3]-.12*tap],l);
            P.head=Object.assign({},P.head,{rx:((P.head&&P.head.rx)||0)+.1*a,ry:-.12*a});P.body=Object.assign({},P.body,{rx:((P.body&&P.body.rx)||0)+.03*a});}
        else if(clip==='metalpull'){// ferrocinese: estende a mão, a arma de metal voa até ela girando, ela agarra e volta à guarda
            P=quartzPose(rig,'idle',t,o);const sd=rig.pullSide||'R',k=ez(T/.35)*(1-ez((T-1.3)/.55)),cat=T>1.15&&T<1.45?Math.sin((T-1.15)/.3*Math.PI):0;
            periArm(P,sd,[PERI_Q.pull[0]+.25*cat,PERI_Q.pull[1],PERI_Q.pull[2],PERI_Q.pull[3]-.3*cat],k);
            P.body=Object.assign({},P.body,{ry:((P.body&&P.body.ry)||0)+(sd==='R'?-.25:.25)*k,rx:((P.body&&P.body.rx)||0)-.05*k});P.head=Object.assign({},P.head,{ry:(sd==='R'?-.35:.35)*k*(1-ez((T-1)/.4))});}
        else if(clip==='walk'||clip==='run'){// andar ágil e ereto; correr inclinada, braços dobrados e passadas longas
            const run=clip==='run';if(!run){P=quartzPose(rig,'walk',t,Object.assign({},o,{freq:(o.freq||1.05)*1.12}));
                const ph=t*TAU*(o.freq||1.05)*1.12;P.head=Object.assign({},P.head,{rx:((P.head&&P.head.rx)||0)-.08});P.body=Object.assign({},P.body,{rx:((P.body&&P.body.rx)||0)-.03,ry:((P.body&&P.body.ry)||0)+.07*Math.sin(ph)});
                if(!armed){P.armL={rx:.34*Math.sin(ph),rz:.06};P.armR={rx:-.34*Math.sin(ph),rz:-.06};P.foreL={rx:-.22-.12*Math.max(0,-Math.sin(ph))};P.foreR={rx:-.22-.12*Math.max(0,Math.sin(ph))};}}
            else{const ph=t*TAU*(o.freq||1.45),ext=(a,k)=>Lt*Math.cos(a)+Ls*Math.cos(a+k)+Fh,th=p=>-.8*Math.sin(p),kn=p=>.25+1.45*Math.pow(Math.max(0,Math.cos(p)),1.5),
                aL=th(ph),kL=kn(ph),aR=th(ph+Math.PI),kR=kn(ph+Math.PI),drop=Hl-Math.max(ext(aL,kL),ext(aR,kR)),hop=H*.022*Math.abs(Math.sin(ph));
                P={ball:{s:.001},hips:{t:[0,-drop+hop,0],ry:.12*Math.sin(ph)},legL:{rx:aL},shinL:{rx:kL},footL:{rx:-(aL+kL)+.25},legR:{rx:aR},shinR:{rx:kR},footR:{rx:-(aR+kR)+.25},
                    body:{rx:.24,ry:-.18*Math.sin(ph)},head:{rx:-.2},armL:{rx:.75*Math.sin(ph),rz:.1},armR:{rx:-.75*Math.sin(ph),rz:-.1},foreL:{rx:-1.3},foreR:{rx:-1.3}};
                if(armed){const W=quartzPose(rig,'walk',t,o);for(const n in W)if(!['hips','legL','legR','shinL','shinR','footL','footR','body','head','ball'].includes(n))P[n]=W[n];}
                if(o.aim)aimApply(rig,P,o);if(o.rag&&o.rag.length)ragApply(rig,P,o);}}
        else P=quartzPose(rig,clip,t,o);
        if(clip!=='screen')P.screen={s:.001};
        else{const g=ez((T-.3)/.45)*(1-ez((T-3.45)/.4)),R=rig.armRest.R.F,C=rig.screenC;P.screen={s:Math.max(.001,g),t:[(R[0]-C[0])*(1-g)*.6,(R[1]+H*.25-C[1])*(1-g)*.6,(1-g)*-H*.1]};}
        return P;}
    // arma de metal voando até a mão (ferrocinese) e a tela ganhando forma
    function periMatrices(rig,clip,t,o,M){if(clip!=='metalpull'||!rig.summon)return;const H=rig.H,T=PT0(t,(o&&o.period)||PER.metalpull),ez=ez0,u=T<.35?0:T>1.2?1:(T-.35)/.85,e=1-Math.pow(1-u,2.2),sd=rig.pullSide==='L'?1:-1;
        if(u>=1)return;const off=[sd*H*(1.3*(1-e)),H*(.9*Math.sin(Math.PI*e)*.35-.55*(1-e)),H*(.9*(1-e))],sp=(1-e)*TAU*2.5,c=Math.cos(sp),s=Math.sin(sp),tr=[1,0,0,0,0,1,0,0,0,0,1,0,off[0],off[1],off[2],1];
        rig.summon.forEach(([n,a])=>{if(M[n]){const mid=xf(M[n],a);M[n]=mul4(tr,mul4([1,0,0,0,0,1,0,0,0,0,1,0,mid[0],mid[1],mid[2],1],mul4([c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1],mul4([1,0,0,0,0,1,0,0,0,0,1,0,-mid[0],-mid[1],-mid[2],1],M[n]))));}});}
    // =====================================================================
    // FAMÍLIA QUARTZO (Quartzo, Ametista, Jaspe, Ágata) — referências enviadas:
    // um só tipo de corpo (ombros largos, braços grossos, coxas fortes, cabeça
    // pequena), cores conforme o tipo da Gem. Traje de regata/macacão/short com o
    // losango da Diamante no decote; uma "janela" no traje quando a pedra fica
    // no tronco. Cabelo é o que mais varia: juba longa e armada, lisa, ondulada,
    // cachos, curta descabelada ou nuvem; às vezes a franja cobre os olhos.
    // Jaspes têm listras nos braços. A Ágata é maior, de quadril largo e mão na cintura.
    // =====================================================================
    const QZ_VAR={
        quartz:{
            rosa:{n:'Quartzo Rosa',skin:'#f2a6c8',hair:'#f9d3e6',gem:'#e86aa6',top:'#c2366f',pants:'#3a1426',boots:'#ece3ec',hs:{curta:2,nuvem:2,juba:1,cachos:1},w:2},
            fume:{n:'Quartzo Fumê',skin:'#b6a1a6',hair:'#d9c9ce',gem:'#7b6268',top:'#5b4a50',pants:'#2a2124',boots:'#8a7378',hs:{nuvem:3,cachos:1},w:2},
            citrino:{n:'Citrino',skin:'#f6df6a',hair:'#ffe34d',gem:'#f0b81a',top:'#dca21a',pants:'#3a2c10',boots:'#c9920f',hs:{curta:4,juba:1},w:2},
            arcoiris:{n:'Quartzo Arco-íris',skin:'#f6e6f0',hair:['#ffb3c6','#ffd6a5','#fdffb6','#caffbf','#9bf6ff','#bdb2ff'],gem:'#f0c8ff',top:'#f0c2ec',pants:'#9fbff5',boots:'#fff0a8',hs:{curta:2,nuvem:2,ondulada:1},w:1},
            azul:{n:'Quartzo Azul',skin:'#8fb4f0',hair:'#2b4fa8',gem:'#3c6fd8',top:'#22337a',pants:'#141c47',boots:'#4a64c8',hs:{lisa:2,ondulada:2},eyes:.7,w:1.5},
            cornalina:{n:'Cornalina',skin:'#e8746a',hair:'#b5222e',gem:'#d23a32',top:'#b8292f',pants:'#4a1015',boots:'#c23a3a',hs:{curta:2,juba:2},w:1.5},
            aventurina:{n:'Aventurina',skin:'#7fcf8a',hair:'#1f5e3a',gem:'#3da35a',top:'#2f7d47',pants:'#15391f',boots:'#3a8f56',hs:{cachos:3,nuvem:1},w:1.5},
            prasiolita:{n:'Prasiolita',skin:'#c8ec9a',hair:'#dcf3a6',gem:'#9fd46a',top:'#5f8f2f',pants:'#2b4015',boots:'#6e9e38',hs:{lisa:2,ondulada:2,juba:1},w:1},
            ametrino:{n:'Ametrino',skin:'#b48ef0',hair:['#f7d84a','#c08af2'],gem:'#c58af0',top:'#7b4ac4',pants:'#3a1f66',boots:'#f2b84a',hs:{curta:4},w:1}},
        amethyst:{
            ametista:{n:'Ametista',skin:'#b79cf0',hair:'#efe7ff',gem:'#9b59e8',top:'#4a2a85',pants:'#241443',boots:'#7c4fd0',hs:{juba:4,ondulada:1,lisa:1},w:4},
            profunda:{n:'Ametista Profunda',skin:'#8f63d6',hair:'#e2d4ff',gem:'#6d2fc2',top:'#2c1a52',pants:'#170d2d',boots:'#5b3aa8',hs:{juba:3,cachos:1},w:2},
            lavanda:{n:'Ametista Lavanda',skin:'#d6bdf6',hair:'#f4edff',gem:'#b583ee',top:'#9a3f86',pants:'#3c1534',boots:'#e0a1d2',hs:{juba:2,nuvem:1,curta:1},w:1.5}},
        jasper:{
            vermelho:{n:'Jaspe Vermelho',skin:'#d9463a',hair:'#8e1620',gem:'#b8251c',top:'#c23026',pants:'#3d0d12',boots:'#b8283a',hs:{juba:4,ondulada:1},w:3},
            listrado:{n:'Jaspe Listrado',skin:'#e97a4c',hair:'#fbeedc',mark:'#b9452a',gem:'#d8582c',top:'#8c2b1c',pants:'#3a110c',boots:'#a3322a',hs:{juba:4,ondulada:1},w:3},
            oceano:{n:'Jaspe Oceano',skin:'#6fb8b0',hair:'#eef4f2',mark:'#3d8079',gem:'#4aa198',top:'#2f5f6a',pants:'#17303a',boots:'#3c7680',hs:{juba:3,lisa:1},w:2},
            biggs:{n:'Jaspe Biggs',skin:'#a35a2c',hair:'#4d2412',mark:'#6e3415',gem:'#c06a2c',top:'#d27a34',pants:'#3a1a0c',boots:'#6e3415',hs:{cachos:4,juba:1},w:2},
            verde:{n:'Jaspe Verde',skin:'#6bbd7c',hair:'#1e4f32',mark:'#3c8b52',gem:'#2f7a45',top:'#24563a',pants:'#12301e',boots:'#2f7a4a',hs:{cachos:3,juba:1},w:1.5},
            areia:{n:'Jaspe Areia',skin:'#b88a5a',hair:'#f3ead8',gem:'#8a5a2c',top:'#c9a06a',pants:'#4a2f18',boots:'#efe2c4',hs:{juba:3,ondulada:1},w:1.5}},
        agate:{
            holly:{n:'Ágata Azul-Azevinho',skin:'#a9c3f5',hair:'#eef3ff',gem:'#3e5fc2',top:'#2c3f8c',pants:'#18224f',boots:'#6b86d8',hs:{nuvem:2,ondulada:1,lisa:1},w:3},
            rendada:{n:'Ágata Rendada',skin:'#8fd3cf',hair:'#f2fbfa',mark:'#5aa7a2',gem:'#3e9a94',top:'#1f4f55',pants:'#0f2a2e',boots:'#d8e6e6',hs:{lisa:2,juba:1},w:2},
            musgo:{n:'Ágata Musgo',skin:'#b8d6a6',hair:'#3f6b3a',gem:'#5f8f4a',top:'#34502c',pants:'#1a2a16',boots:'#7aa064',hs:{cachos:2,nuvem:1},w:1.5}},
        // Rubis: mesmo traje (top vinho com gola V preta e losango, short escuro, botas vinho); o que muda é o tom de vermelho e onde fica a pedra
        ruby:{
            carmim:{n:'Rubi Carmim',skin:'#e0313f',hair:'#3a0a12',gem:'#b3122a',top:'#7a1424',pants:'#2a0a10',boots:'#8a1a2a',hs:{quadrado:1},w:2},
            escarlate:{n:'Rubi Escarlate',skin:'#f0442e',hair:'#4a0e0a',gem:'#d0201a',top:'#8a1a1a',pants:'#2c0b0b',boots:'#9a2222',hs:{quadrado:1},w:2},
            cereja:{n:'Rubi Cereja',skin:'#c81e4a',hair:'#2e0714',gem:'#9a0f36',top:'#6a1030',pants:'#220610',boots:'#7d1534',hs:{quadrado:1},w:1.5},
            coral:{n:'Rubi Coral',skin:'#ff7a6e',hair:'#5a1612',gem:'#e8453c',top:'#9c2a2a',pants:'#311010',boots:'#a83232',hs:{quadrado:1},w:1.5},
            framboesa:{n:'Rubi Framboesa',skin:'#d9346f',hair:'#3d0a20',gem:'#b01858',top:'#701a3c',pants:'#260a16',boots:'#80204a',hs:{quadrado:1},w:1.5},
            grena:{n:'Rubi Grená',skin:'#a3192e',hair:'#24060c',gem:'#7a0c1e',top:'#5a0f1c',pants:'#1c0509',boots:'#6a1424',hs:{quadrado:1},w:1.5},
            pombo:{n:'Rubi Sangue-de-Pombo',skin:'#e3122d',hair:'#30060c',gem:'#c0001e',top:'#78101e',pants:'#26070b',boots:'#8c1626',hs:{quadrado:1},w:1},
            rosado:{n:'Rubi Rosado',skin:'#f5778c',hair:'#6a1a2c',gem:'#e0486a',top:'#a3324e',pants:'#3a1420',boots:'#b03a58',hs:{quadrado:1},w:1}}
    };
    const RB_GEMAT=['palm','handback','eye','navel','chest','shoulder','thigh','knee','forehead','cheek','back','arm'];
    const QZ_GEMAT=['forehead','eye','nose','cheek','chest','navel','back','shoulder','arm','forearm','handback','palm','thigh','knee'];
    const QZ_SHORT=['curta','topete','coque','chanel','moicano'],QZ_HAIR=['juba','lisa','ondulada','cachos','cachosLongos','curta','nuvem','rabo','moicano','dreads','repicada','chanel','coque','topete'];
    // Tubo suave por pontos de controle [x,y,z,raio] (Catmull-Rom), pontas arredondadas: membros sem emendas, mechas de cabelo.
    function tube(mb,ctrl,n,colF,o){o=o||{};const k=o.sub||4,C=ctrl.length,g=i=>ctrl[Math.max(0,Math.min(C-1,i))],P=[];
        for(let i=0;i<C-1;i++)for(let st=0;st<k;st++){const t=st/k,p0=g(i-1),p1=g(i),p2=g(i+1),p3=g(i+2),q=[];
            for(let a=0;a<4;a++)q.push(.5*(2*p1[a]+(-p0[a]+p2[a])*t+(2*p0[a]-5*p1[a]+4*p2[a]-p3[a])*t*t+(-p0[a]+3*p1[a]-3*p2[a]+p3[a])*t*t*t));q[3]=Math.max(q[3],0);P.push(q);}
        P.push(ctrl[C-1].slice());
        const cap=(a,b)=>{const d=V3.norm(V3.sub(a,b)),r=a[3];return [.6,1.05,1.4].map(t=>[a[0]+d[0]*r*Math.sin(t),a[1]+d[1]*r*Math.sin(t),a[2]+d[2]*r*Math.sin(t),r*Math.cos(t)]);};
        let pts=P;if(o.round0!==false&&P[0][3]>1e-4)pts=cap(P[0],P[1]).reverse().concat(pts);if(o.round1!==false&&P[P.length-1][3]>1e-4)pts=pts.concat(cap(P[P.length-1],P[P.length-2]));
        const m=pts.length,T=pts.map((p,i)=>V3.norm(V3.sub(pts[Math.min(m-1,i+1)],pts[Math.max(0,i-1)])));
        const U=[o.nrm?(()=>{const c=V3.cross(o.nrm,T[0]),l=Math.hypot(c[0],c[1],c[2]);return l>1e-6?V3.mul(c,1/l):basis(T[0])[0];})():basis(T[0])[0]];for(let i=1;i<m;i++){const u=U[i-1],t=T[i],d=u[0]*t[0]+u[1]*t[1]+u[2]*t[2];let w2=V3.sub(u,V3.mul(t,d));if(Math.hypot(w2[0],w2[1],w2[2])<1e-6)w2=basis(t)[0];U.push(V3.norm(w2));}
        const fl=o.flat||1,R=pts.map((p,i)=>{const t=T[i],u=U[i],v=V3.cross(t,u),r=Math.max(p[3],o.tip||0),out=[];for(let j=0;j<=n;j++){const a=j/n*TAU;out.push(V3.add(p,V3.add(V3.mul(u,Math.cos(a)*r),V3.mul(v,Math.sin(a)*r*fl))));}return out;});
        for(let i=0;i<m-1;i++){const c=colF(pts[i],i/(m-1));for(let j=0;j<n;j++)mb.quad(R[i][j],R[i][j+1],R[i+1][j+1],R[i+1][j],c,o.e||0);}
        const fan=(i,rev)=>{const c=pts[i],col=colF(c,i/(m-1));for(let j=0;j<n;j++)rev?mb.tri(c,R[i][j],R[i][j+1],col,o.e||0):mb.tri(c,R[i][j+1],R[i][j],col,o.e||0);};
        fan(0);fan(m-1,1);return pts;}
    // Tronco em anéis [y, raio x, profundidade da frente, profundidade das costas]; devolve z(x,y,costas) para decalques.
    function loft(mb,rings,n,colF){const P=(k,i)=>{const [y,rx,zf,zb]=rings[k],t=i/n*TAU,sz=Math.sin(t);return [Math.cos(t)*rx,y,sz*(sz>0?zf:zb)];};
        for(let k=0;k<rings.length-1;k++){const ym=(rings[k][0]+rings[k+1][0])/2;for(let i=0;i<n;i++){const a=P(k,i),b=P(k,i+1),ct=Math.abs(Math.cos((i+.5)/n*TAU));mb.quad(a,b,P(k+1,i+1),P(k+1,i),colF(ym,ct),0);}}
        const L=rings.length-1;for(let i=0;i<n;i++){mb.tri([0,rings[L][0],0],P(L,i+1),P(L,i),colF(rings[L][0]),0);mb.tri([0,rings[0][0],0],P(0,i),P(0,i+1),colF(rings[0][0]),0);}
        const z=(x,y,back)=>{let k=0;while(k<L-1&&y>rings[k+1][0])k++;const a=rings[k],b=rings[k+1],f=Math.max(0,Math.min(1,(y-a[0])/((b[0]-a[0])||1))),rx=a[1]+(b[1]-a[1])*f,rz=back?a[3]+(b[3]-a[3])*f:a[2]+(b[2]-a[2])*f,q=Math.sqrt(Math.max(0,1-(x/rx)**2));return back?-rz*q:rz*q;};
        return {z};}
    // Rubi: o corpo da quartzo reproporcionado — pernas curtas (y abaixo do quadril ×.72), tronco igual, cabeça grande (×1.45 a partir
    // do pescoço) e braços um pouco menores. Pedras e peças de cada articulação são movidas rígidas; pivôs e pontos acompanham.
    // Fusões de Rubi: Super (2), Mega (3), Giga (4) e Ultimate (5). Cada Rubi a mais dobra o tamanho; as pedras ficam onde
    // estavam em cada Rubi e mantêm o tamanho original.
    const FUSE_N={2:'Super Rubi',3:'Mega Rubi',4:'Giga Rubi',5:'Rubi Ultimate'},fusionScale=n=>Math.pow(1.6,n-1);// cada Rubi multiplica a altura pelo mesmo fator; a Ultimate (5) fica limitada a 2× a altura média de um Topázio (ver fusedH)
    let TOPAZ_AVG=null;const topazAvg=()=>TOPAZ_AVG||(TOPAZ_AVG=[...Array(40)].reduce((a,_,i)=>a+heightOf('topaz',i*7+1),0)/40);
    function fusedH(avg,n){const k=Math.pow(Math.min(fusionScale(5),2*topazAvg()/avg),1/4);return avg*Math.pow(k,n-1);}
    function fusedVar(TV,FU){const vs=FU.map(c=>TV[c.variant]||TV.carmim),avg=k=>{const c=vs.map(v=>hex(v[k])),m=[0,1,2].map(i=>c.reduce((a,x)=>a+x[i],0)/c.length);return '#'+m.map(v=>Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join('');};
        return Object.assign({},vs[0],{n:FUSE_N[FU.length],skin:avg('skin'),hair:avg('hair'),top:avg('top'),pants:avg('pants'),boots:avg('boots'),gem:vs[0].gem});}
    // Cena de fusão das Rubis (2 a 5): Super = de mãos dadas; Mega = pirâmide (duas embaixo, a terceira em pé nas mãos delas);
    // Giga = pirâmide + a quarta em pé nos ombros da terceira; Ultimate = pirâmide + duas ao lado da de cima, apoiadas na mão livre
    // das de baixo. Brilham, um clarão, e surge a fusão (que cresce até o tamanho final).
    function rubyFusion(C,FZ){const n=C.length,h=C.reduce((a,r)=>a+r.H,0)/n,hp=(r,sd)=>{const A=r.armRest[sd];return {x:A.S[0],y:2*A.S[1]-A.F[1],L:Math.hypot(A.F[0]-A.S[0],A.F[1]-A.S[1],A.F[2]-A.S[2]),S:A.S};};
        const ez=x=>x<0?0:x>1?1:x*x*(3-2*x),up=(P,sd,k,inw)=>{const a=sd==='L'?'armL':'armR',f=sd==='L'?'foreL':'foreR';P[a]={rx:-3.05*k,rz:(sd==='L'?-1:1)*(inw||0)*k};P[f]={rx:-.12*k};};
        const side=(P,sd,k)=>{const a=sd==='L'?'armL':'armR';P[a]={rx:-.25*k,rz:(sd==='L'?1:-1)*1.15*k};};
        const M=[];// cada membro: posição final {x,y,z}, posição no chão antes de subir, tempo do salto, braços
        const H0=hp(C[0],'L'),fx=h*.093;
        if(n===2){const b=Math.abs(H0.x)+H0.L*Math.sin(1.15)*.97;M.push({x:b,y:0,arms:(P,k)=>side(P,'R',k)},{x:-b,y:0,arms:(P,k)=>side(P,'L',k)});}
        else{const b=Math.abs(H0.x)+fx,top=H0.y+h*.015,bArms=(sds)=>(P,k)=>sds.forEach(s=>up(P,s,k));
            M.push({x:b,y:0,arms:bArms(n===5?['L','R']:['R'])},{x:-b,y:0,arms:bArms(n===5?['L','R']:['L'])});
            M.push({x:0,y:top,jump:[1.55,2.2],arms:(P,k)=>{if(n===4){up(P,'L',k,.25);up(P,'R',k,.25);}else{P.armL={rx:-2.6*k,rz:.45*k};P.armR={rx:-2.6*k,rz:-.45*k};}}});
            if(n===4){const S=hp(C[2],'L');M.push({x:0,y:top+S.S[1]+h*.04,jump:[2.35,3.05],legs:1,arms:(P,k)=>{P.armL={rx:-2.6*k,rz:.45*k};P.armR={rx:-2.6*k,rz:-.45*k};}});}
            if(n===5){const xs=b+Math.abs(H0.x);M.push({x:xs,y:top,jump:[2.0,2.7],arms:(P,k)=>{P.armL={rx:-2.6*k,rz:.45*k};P.armR={rx:-.3*k,rz:-.2*k};}},{x:-xs,y:top,jump:[2.05,2.75],arms:(P,k)=>{P.armR={rx:-2.6*k,rz:-.45*k};P.armL={rx:-.3*k,rz:.2*k};}});}}
        M.forEach((m,i)=>{m.g=[m.x*1.7+(i%2?-1:1)*h*.1,m.jump?-h*.75:0];});
        const TG=n===2?2.2:n===3?3.0:3.5,TF=TG+1.0,TE=TF+3.2,stackH=n===2?h:M.reduce((a,m)=>Math.max(a,m.y+h),0);
        const W=(x,y,z,k)=>[k,0,0,0,0,k,0,0,0,0,k,0,x,y,z,1],hr=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);},GC=FZ.gemCol||[1,.3,.3];
        function at(t){const items=[],puffs=[],T=Math.max(0,t);
            const glow=ez((T-(TG-.6))/1.2),flash=T>=TF?Math.max(0,1-(T-TF)/.5):0,show=T<TF;
            if(show)M.forEach((m,i)=>{const r=C[i];let x,y=0,z,clip='idle',tt=T+i*.37,wk=0;const j=m.jump;
                if(T<1.0){const f=ez(T/1.0);x=m.g[0]+(m.x-m.g[0])*(j?0:f);z=m.g[1];if(f<1&&!j){clip='walk';tt=T;}wk=0;}
                else{x=j?m.g[0]:m.x;z=j?m.g[1]:0;}
                if(j){if(T<1.0){x=m.g[0]+(m.x-m.g[0])*.6*ez(T);clip='walk';tt=T;}else if(T<j[0])x=m.g[0]+(m.x-m.g[0])*.6;
                    if(T>=j[0]){const f=Math.min(1,(T-j[0])/(j[1]-j[0])),x0=m.g[0]+(m.x-m.g[0])*.6;x=x0+(m.x-x0)*ez(f);z=m.g[1]*(1-ez(f));y=m.y*f+h*.45*4*f*(1-f)*(f<1?1:0);}}
                const ak=n===2?ez((T-1.0)/.5):j?ez((T-(j?j[1]:1.2))/.4):ez((T-1.1)/.5),tuck=j&&T>=j[0]&&T<j[1]?Math.sin(Math.PI*(T-j[0])/(j[1]-j[0])):0;
                const o={tint:[1,.55,.5].map((v,q)=>v*(.25*glow+.6*glow*glow)*(1+.1*Math.sin(T*18+i))),over:(P)=>{m.arms(P,ak);if(tuck){P.shinL={rx:1.3*tuck};P.shinR={rx:1.3*tuck};P.legL={rx:-.7*tuck};P.legR={rx:-.7*tuck};}
                    if(m.legs){P.legL=Object.assign(P.legL||{},{rz:.3});P.legR=Object.assign(P.legR||{},{rz:-.3});}}};
                items.push({k:i,clip,t:tt,o,W:W(x,y,z,1)});
                if(glow>0)for(let q=0;q<10;q++){const an=T*2.5+q/10*TAU+i,rr=h*(.35+.15*hr(q+i*9));puffs.push({add:1,p:[x+Math.cos(an)*rr,y+h*(.15+.75*hr(q+i)),z+Math.sin(an)*rr],r:h*.05,a:.55*glow,c:mix(GC,[1,1,1],.5),sd:q+i*10});}});
            if(glow>0&&show)puffs.push({add:1,p:[0,stackH*.5,0],r:stackH*(.6+.5*glow),a:.35*glow,c:mix(GC,[1,1,1],.35),sd:1});
            if(flash>0)puffs.push({add:1,p:[0,stackH*.5,0],r:stackH*(1.2+2*(1-flash))+FZ.H*.3*(1-flash),a:.95*flash,c:[1,.95,.9],sd:2});
            let fk=0;if(!show){const g=ez((T-TF)/.9);fk=stackH/FZ.H+(1-stackH/FZ.H)*g;const gl=Math.max(0,1-(T-TF)/1.6);
                items.push({k:-1,clip:'idle',t:T,o:{tint:[1,.55,.5].map(v=>v*.8*gl)},W:W(0,0,0,fk)});
                for(let q=0;q<24;q++){const life=.9,u=(T-TF)/life+hr(q),f=u-Math.floor(u);if(T-TF>2.2)break;puffs.push({add:1,p:[(hr(q+1)-.5)*FZ.H*fk*.6,FZ.H*fk*(.1+.9*f),(hr(q+2)-.5)*FZ.H*fk*.4],r:FZ.H*fk*.04,a:.5*gl*(1-f),c:mix(GC,[1,1,1],.5),sd:q});}}
            const camH=show?stackH:stackH+(FZ.H-stackH)*ez((T-TF)/.9);return {items,puffs,camH,phase:T<TG-.6?'formação':show?'brilho':'fusão',done:T>TE};}
        return {at,T:TE,stackH};}
    function rubyfy(rg,P){const H=rg.H,K=.33/.46,S=1.45,AK=.88,N0=[0,H*.79,0],N1=[0,H*.66,0];
        const Y=y=>y<H*.46?y*K:y-H*.13,ky=y=>y<H*.46?K:1;
        const G={p:q=>[q[0],Y(q[1]),q[2]],n:(n,q)=>V3.norm([n[0],n[1]/ky(q[1]),n[2]]),u:1},HD={p:q=>V3.add(N1,V3.mul(V3.sub(q,N0),S)),n:n=>n,u:S};
        const am=sd=>{const S0=rg.armRest[sd].S.slice(),S1=G.p(S0);return {p:q=>V3.add(S1,V3.mul(V3.sub(q,S0),AK)),n:n=>n,u:AK};},AL=am('L'),AR=am('R');
        const TF=n=>n==='head'?HD:n==='armL'||n==='foreL'?AL:n==='armR'||n==='foreR'?AR:G;
        Object.keys(rg.parts).forEach(n=>{if(n==='ball')return;const pt=rg.parts[n],T=TF(n),d=pt.data,cnt=d.length/10,inK=new Uint8Array(cnt);
            ((P[n]&&P[n].keep)||[]).forEach(([a,b])=>{if(b<=a)return;const c=[0,0,0];for(let i=a;i<b;i++){for(let k=0;k<3;k++)c[k]+=d[i*10+k]/(b-a);inK[i]=1;}const c1=T.p(c);
                for(let i=a;i<b;i++)for(let k=0;k<3;k++)d[i*10+k]=c1[k]+(d[i*10+k]-c[k])*T.u;});
            for(let i=0;i<cnt;i++){if(inK[i])continue;const o=i*10,q=[d[o],d[o+1],d[o+2]],p=T.p(q),nn=T.n([d[o+3],d[o+4],d[o+5]],q);for(let k=0;k<3;k++){d[o+k]=p[k];d[o+3+k]=nn[k];}}
            if(pt.pivot)pt.pivot=T.p(pt.pivot);pt.stones.forEach(st=>{st.n=V3.norm(T.n(st.n,st.p));st.p=T.p(st.p);st.s*=T.u;});});
        const mp=(n,q)=>TF(n).p(q);
        ['L','R'].forEach(sd=>{const A=rg.armRest[sd],T=sd==='L'?AL:AR;rg.armRest[sd]={S:T.p(A.S),E:T.p(A.E),F:T.p(A.F)};});
        rg.fist={L:AL.p(rg.fist.L),R:AR.p(rg.fist.R)};Object.keys(rg.pts).forEach(k=>{const [n,q]=rg.pts[k];rg.pts[k]=[n,mp(n,q)];});
        rg.anch=rg.anch.map(([n,q])=>[n,mp(n,q)]);if(rg.gemSpot){const [n,q,nn]=rg.gemSpot;rg.gemSpot=[n,mp(n,q),V3.norm(TF(n).n(nn,q))];}
        rg.summon=rg.summon.map(([n,q])=>[n,mp(n,q)]);rg.wG0=G.p(rg.wG0);rg.legLen=H*.33;rg.armLen*=AK;rg.LL={Lt:.215*K,Ls:.175*K,Fh:.07*K};return rg;}
    // ---------------- Off-colors: defeitos de corte no corpo (baixinha, magrinha, membros desproporcionais, cabeça fora de escala...)
    // o.offcolor: true (sorteia), ou o defeito do jogo ('size','color','gem','power'); o.offTraits força a lista de traços.
    const OFF_T={baixinha:{g:'alt',h:.7,lab:'baixinha',m:{str:-4,spd:2,dex:3}},grandalhona:{g:'alt',h:1.2,lab:'grandalhona',m:{str:4,spd:-3,dex:-2}},
        magrinha:{g:'lar',tw:.5,lab:'magrela',m:{str:-7,spd:5,res:-1}},larga:{g:'lar',tw:1.32,lab:'larga',m:{str:3,spd:-3}},
        pernasCurtas:{g:'per',kL:.6,lab:'pernas curtas',m:{spd:-4}},pernasLongas:{g:'per',kL:1.32,lab:'pernas compridas',m:{spd:4,dex:-2}},
        bracosLongos:{g:'bra',aL:1.32,aR:1.32,lab:'braços compridos',m:{cmb:2}},bracosCurtos:{g:'bra',aL:.7,aR:.7,lab:'braços curtinhos',m:{cmb:-3}},
        bracosDesiguais:{g:'bra',asym:1,lab:'braços desiguais',m:{dex:-3}},cabecona:{g:'cab',S:1.45,lab:'cabeçona',m:{cun:3}},cabecinha:{g:'cab',S:.66,lab:'cabeça miúda',m:{cun:-2}},
        corErrada:{g:'cor',lab:'cor errada'},gemaTorta:{g:'gem',lab:'gema fora do lugar',m:{res:-1}}};
    const OFF_TINT=['#a855f7','#64748b','#ec4899','#84cc16','#f97316','#14b8a6','#38bdf8','#f5f5f4'];
    function offOf(o,caste){if(!o||!o.offcolor||Array.isArray(o.fusion)&&o.fusion.length>1||o.fusedWith!=null)return null;
        const R=rng(seedOf(o.seed??0)*11+5),pk=a=>a[Math.floor(R()*a.length)%a.length],body=['alt','lar','per','bra','cab'],G={};
        Object.keys(OFF_T).forEach(k=>(G[OFF_T[k].g]=G[OFF_T[k].g]||[]).push(k));
        let L=Array.isArray(o.offTraits)?o.offTraits.filter(k=>OFF_T[k]):null;
        if(!L){L=[];const df=o.offcolor;
            if(df==='size')L.push(R()<.8?'baixinha':'grandalhona');else if(df==='color')L.push('corErrada');else if(df==='gem')L.push('gemaTorta');else if(df==='power')L.push('bracosDesiguais');
            const n=(df===true||!['size','color','gem','power'].includes(df)?2:1)+(R()<.4?1:0);
            for(let i=0;i<20&&L.length<n+(L.length&&df!==true?1:0);i++){const g=pk(body);if(L.some(k=>OFF_T[k].g===g))continue;L.push(g==='alt'&&R()<.75?'baixinha':pk(G[g]));}}
        if(caste==='topaz')L=L.map(k=>k==='larga'?'magrinha':k);// Topázio já é larga por natureza: o defeito dela é ser magrela
        const D={traits:L,h:1,tw:1,kL:1,S:1,aL:1,aR:1,m:{}};
        L.forEach(k=>{const t=OFF_T[k];['h','tw','kL','S','aL','aR'].forEach(q=>{if(t[q]!=null)D[q]*=t[q];});
            if(t.asym){const sd=R()<.5,a=1.28+R()*.12,b=.72-R()*.08;D.aL*=sd?a:b;D.aR*=sd?b:a;}
            Object.entries(t.m||{}).forEach(([q,v])=>D.m[q]=(D.m[q]||0)+v);});
        if(L.includes('corErrada'))D.color=pk(OFF_TINT);
        if(L.includes('gemaTorta'))D.gemAt=caste==='topaz'?pk(['ear','back','forehead']):pk(['eye','knee','palm','nose','cheek','thigh','handback']);
        return D;}
    // aplica as proporções no rig já montado: pernas (abaixo do quadril), largura do corpo, cabeça (em torno do pescoço) e cada braço (em torno do ombro)
    function offify(rg,P,D){if(!D)return rg;const hipY=(rg.parts.legL||rg.parts.skirt||rg.parts.body).pivot[1],kL=D.kL,tw=D.tw,N0=rg.parts.head.pivot.slice();
        const Yf=y=>y<hipY?y*kL:y-hipY*(1-kL),ky=y=>y<hipY?kL:1;
        const G={p:q=>[q[0]*tw,Yf(q[1]),q[2]*tw],n:(n,q)=>V3.norm([n[0]/tw,n[1]/ky(q[1]),n[2]/tw]),u:Math.cbrt(tw*tw*kL)};
        const N1=G.p(N0),HD={p:q=>V3.add(N1,V3.mul(V3.sub(q,N0),D.S)),n:n=>n,u:D.S};
        const am=(sd,a)=>{const S0=rg.armRest[sd].S.slice(),S1=G.p(S0),tx=tw;return {p:q=>[S1[0]+(q[0]-S0[0])*a*tx,S1[1]+(q[1]-S0[1])*a,S1[2]+(q[2]-S0[2])*a*tx],n:n=>V3.norm([n[0]/tx,n[1],n[2]/tx]),u:a};},AL=am('L',D.aL),AR=am('R',D.aR);
        const chain=n=>{const c=[];for(let k=n,i=0;k&&i<9;k=rg.parts[k]&&rg.parts[k].parent,i++)c.push(k);return c;};
        const RIGID=n=>/^(weapon|shield|whip\d|w[A-Z])/.test(n)&&rg.parts[n]&&rg.parts[n].pivot,rig1=(T,pv)=>{const d=V3.sub(T.p(pv),pv);return {p:q=>V3.add(q,d),n:n=>n,u:1};};// armas e acessórios: só acompanham a mão/corpo
        const TF0=n=>{const c=chain(n);return c.includes('head')?HD:c.some(k=>k==='armL'||k==='foreL')?AL:c.some(k=>k==='armR'||k==='foreR')?AR:G;};const RC={};const TF=n=>RC[n]||(RC[n]=RIGID(n)?rig1(TF0(n),rg.parts[n].pivot):TF0(n));
        Object.keys(rg.parts).forEach(n=>{if(n==='ball')return;const pt=rg.parts[n],T=TF(n),d=pt.data,cnt=d.length/10,inK=new Uint8Array(cnt);
            ((P[n]&&P[n].keep)||[]).forEach(([a,b])=>{if(b<=a)return;const c=[0,0,0];for(let i=a;i<b;i++){for(let k=0;k<3;k++)c[k]+=d[i*10+k]/(b-a);inK[i]=1;}const c1=T.p(c);
                for(let i=a;i<b;i++)for(let k=0;k<3;k++)d[i*10+k]=c1[k]+(d[i*10+k]-c[k])*T.u;});
            for(let i=0;i<cnt;i++){if(inK[i])continue;const o=i*10,q=[d[o],d[o+1],d[o+2]],p=T.p(q),nn=T.n([d[o+3],d[o+4],d[o+5]],q);for(let k=0;k<3;k++){d[o+k]=p[k];d[o+3+k]=nn[k];}}
            if(pt.pivot)pt.pivot=T.p(pt.pivot);(pt.stones||[]).forEach(st=>{st.n=V3.norm(T.n(st.n,st.p));st.p=T.p(st.p);st.s*=T.u;});});
        const mp=(n,q)=>TF(n).p(q);
        ['L','R'].forEach(sd=>{const A=rg.armRest[sd],T=sd==='L'?AL:AR;rg.armRest[sd]={S:T.p(A.S),E:T.p(A.E),F:T.p(A.F)};});
        if(rg.fist)rg.fist={L:AL.p(rg.fist.L),R:AR.p(rg.fist.R)};Object.keys(rg.pts).forEach(k=>{const [n,q]=rg.pts[k];rg.pts[k]=[n,mp(n,q)];});
        if(rg.wpt)Object.keys(rg.wpt).forEach(k=>{const pk={W:'W',SH:'SH',WT:'WT'}[k];if(pk&&rg.pts[pk])rg.wpt[k]=rg.pts[pk][1].slice();});
        if(rg.anch)rg.anch=rg.anch.map(([n,q])=>[n,mp(n,q)]);if(rg.gemSpot){const [n,q,nn]=rg.gemSpot;rg.gemSpot=[n,mp(n,q),V3.norm(TF(n).n(nn,q))];}
        if(rg.summon)rg.summon=rg.summon.map(([n,q])=>[n,mp(n,q)]);if(rg.wG0)rg.wG0=G.p(rg.wG0);if(rg.shieldC)rg.shieldC=mp('shield',rg.shieldC);
        if(rg.legLen)rg.legLen*=kL;const LL=rg.LL||{Lt:.215,Ls:.175,Fh:.07};if(rg.style==='quartz')rg.LL={Lt:LL.Lt*kL,Ls:LL.Ls*kL,Fh:LL.Fh*kL};rg.armLen*=(D.aL+D.aR)/2;
        let top=0;Object.keys(rg.parts).forEach(n=>{if(n==='ball'||/^(weapon|shield|whip)/.test(n))return;const d=rg.parts[n].data;for(let i=1;i<d.length;i+=10)if(d[i]>top)top=d[i];});rg.Hv=top;
        rg.wMap=G.p;rg.offcolor=true;rg.offTraits=D.traits.slice();rg.offMods=D.m;rg.offLabel=D.traits.map(k=>OFF_T[k].lab).join(', ');rg.variantName+=' off-color';return rg;}
    const ONEH=['espada1','machado1','maca1'];// armas forjadas de uma mão (menores e mais rápidas)
    function quartzRig(o){
        const cid=QZ_VAR[o.caste]?o.caste:'quartz',R=rng(seedOf(o.seed??0)*7+13),TV=QZ_VAR[cid];
        const OC=offOf(o,cid);if(OC&&(OC.color||OC.gemAt))o=Object.assign({},o,OC.color?{color:OC.color}:{},OC.gemAt?{gemAt:OC.gemAt}:{});
        let H=o.height||heightOf(cid,o.seed);R();if(o.overcooked)H*=.75;if(OC)H*=OC.h;const ag=cid==='agate',rb=cid==='ruby',FU=rb&&Array.isArray(o.fusion)&&o.fusion.length>1?o.fusion.slice(0,5):null;
        const cH=c=>c.H||heightOf('ruby',c.seed);if(FU)H=fusedH(FU.reduce((a,c)=>a+cH(c),0)/FU.length,FU.length);
        const vk=FU?(TV[FU[0].variant]?FU[0].variant:'carmim'):TV[o.variant]?o.variant:pickVar(R,TV),V=FU?fusedVar(TV,FU):TV[vk],w=(1+(R()-.5)*.12)*(rb?1.22:1),lum=(R()-.5)*.1;
        const skin=shade(o.color?hex(o.color):hex(V.skin),lum),skin2=shade(skin,-.06),top=hex(V.top),top2=shade(top,-.25),pants=hex(V.pants),boots=hex(V.boots);
        // marcas de pele: listras (braços/pernas/bochechas), manchas ou faixa no rosto. Jaspes marcados sempre têm listras.
        const mkT=['listras','manchas','rosto'].includes(o.marks)?o.marks:o.marks===false||(rb&&!o.marks)?null:V.mark?'listras':R()<.35?['listras','manchas','rosto'][Math.floor(R()*3)%3]:null;
        const mark=mkT?(V.mark?hex(V.mark):shade(skin,R()<.5?-.22:.2)):null,markB=mkT==='listras'?mark:null;
        const HC=(Array.isArray(V.hair)?V.hair:[V.hair]).map(hex),hairC=o.hairColor?[hex(o.hairColor)]:HC,hc=i=>hairC[((i%hairC.length)+hairC.length)%hairC.length];
        const ink=mix(skin,[.08,.04,.08],.82),dc=hex(o.diamondColor||'#f1f5f9'),ins=mix(dc,[1,1,1],.35),insB=shade(dc,-.35);
        const s=v=>v*H,X=v=>v*H*w,P={hips:mesh(),body:mesh(),head:mesh(),legL:mesh(),legR:mesh(),shinL:mesh(),shinR:mesh(),footL:mesh(),footR:mesh(),armL:mesh(),armR:mesh(),foreL:mesh(),foreR:mesh()};Object.values(P).forEach(m=>m.solid=true);
        const B=P.body,Hm=P.head;
        // ---------------- traje e tronco (cintura fina, peito e quadril cheios)
        const outfit=o.outfit||(rb?'short':['regata','macacao','short'][Math.floor(R()*3)%3]),suit=outfit==='macacao',legC=suit?shade(top,-.18):pants,belt=suit?top:top2;
        const hip=ag?.148:rb?.13:.13,wa=ag?.106:rb?.098:.11,sh=rb?.145:.18;// triângulo invertido: ombros/peito largos, quadril estreito
        // quadril (peça própria, gira e balança) e tronco (encaixa por dentro na cintura)
        const cF=(y,x)=>y>s(.79)?skin:y>s(.555)?(!rb&&y>s(.62)&&x>.86?skin:top):y>s(.525)?belt:legC;
        loft(P.hips,[[.39,.05,.04,.04],[.405,.095,.075,.085],[.43,hip*.97,.092,.108],[.46,hip,.098,.114],[.495,hip*.96,.098,.108],[.525,wa*1.08,.096,.1],[.545,wa*.96,.09,.092],[.57,wa*.82,.08,.08],[.585,.035,.03,.03]].map(([y,a,b,c])=>[s(y),X(a),s(b),s(c)]),28,cF);
        const rings=[[.515,.04,.03,.03],[.532,wa*1.0,.093,.094],[.555,wa*1.04,.097,.097],[.585,wa*1.06,.101,.095],[.62,sh*.84,.104,.098],[.66,sh*.93,.11,.102],[.7,sh*.99,.112,.104],[.728,sh,.108,.102],[.752,sh*(rb?.93:.94),.102,.097],[.77,sh*(rb?.84:.84),.094,.089],[.784,sh*(rb?.62:.58),.082,.078],[.797,.072,.062,.06],[.812,.05,.05,.05]].map(([y,a,b,c])=>[s(y),X(a),s(b),s(c)]);
        // regata com cava: perto do braço o tronco é pele (sem serrilhado onde o braço entra)
        const T=loft(B,rings,28,cF);
        if(rb){decal(B,T,[[-X(.078),s(.8)],[X(.078),s(.8)],[0,s(.71)],[0,s(.71)]],[.07,.04,.05],s(.003));decal(B,T,[[-X(.054),s(.8)],[X(.054),s(.8)],[0,s(.745)],[0,s(.745)]],skin,s(.0045));}
        else decal(B,T,[[-X(.07),s(.8)],[X(.07),s(.8)],[0,s(.738)],[0,s(.738)]],skin,s(.004));
        const cy=s(rb?.676:.726),lh=s(rb?.027:.03),lw=X(.036);
        decal(B,T,[[0,cy+lh*1.3],[lw*1.3,cy],[0,cy-lh*1.3],[-lw*1.3,cy]],insB,s(.006),.15);decal(B,T,[[0,cy+lh],[lw,cy],[0,cy-lh],[-lw,cy]],ins,s(.009),.25);
        // ---------------- pernas: coxa cheia → joelho → panturrilha, botas e pés (um tubo contínuo cada)
        const leg={};[-1,1].forEach(sd=>{const L=sd<0?P.legR:P.legL,Sn=sd<0?P.shinR:P.shinL,Ft=sd<0?P.footR:P.footL,x=v=>sd*X(v);
            const lc=p=>p[1]<s(.175)?boots:outfit==='short'&&p[1]<s(.335)?(markB&&((p[1]>s(.255)&&p[1]<s(.27))||(p[1]>s(.285)&&p[1]<s(.3)))?markB:skin):legC;
            // coxa (nasce dentro da pelve) → joelho → canela/bota → pé; cada trecho é uma peça articulada
            const ctl=[[x(.056),s(.475),0,s(.07)],[x(.064),s(.42),s(.006),s(.075)],[x(.07),s(.35),s(.008),s(.069)],[x(.074),s(.29),s(.01),s(.059)],[x(.076),s(.245),s(.012),s(.053)]];
            if(rb)ctl.forEach(p=>p[3]*=1.14);tube(L,ctl,16,lc,{sub:3});
            tube(Sn,[[x(.076),s(.25),s(.012),s(.05)],[x(.076),s(.2),s(.006),s(.054)],[x(.076),s(.15),s(.002),s(.056)],[x(.076),s(.1),0,s(.054)],[x(.076),s(.07),0,s(.05)]],16,lc,{sub:3});
            {// pé/bota: calcanhar, peito do pé e biqueira num só volume; sola plana; o tornozelo nasce dentro da canela
                const cx=x(.076),sec=[[-.05,.026,.034,.058],[-.032,.038,.044,.07],[0,.048,.05,.075],[.03,.052,.046,.062],[.06,.053,.038,.046],[.09,.05,.03,.033],[.112,.044,.022,.022],[.124,.038,.014,.014]],NS=18;
                const ring=(zi)=>{const [z,hw,hh,yt]=sec[zi];const pts=[];for(let j=0;j<=NS;j++){const a=j/NS*TAU,c=Math.cos(a),sn=Math.sin(a);const y=Math.max(0,s(yt)*.42+sn*s(yt)*.58);pts.push([cx+c*X(hw),y,s(z)+s(.008)]);}return pts;};
                const RG=sec.map((_,i)=>ring(i));for(let i=0;i<RG.length-1;i++)for(let j=0;j<NS;j++)Ft.quad(RG[i][j],RG[i][j+1],RG[i+1][j+1],RG[i+1][j],j>NS/2+1&&j<NS-1?shade(boots,-.28):boots,0);
                [[0,1],[RG.length-1,-1]].forEach(([i,dz])=>{const c=[cx,s(sec[i][3])*.42,s(sec[i][0])+s(.008)+dz*s(.006)];for(let j=0;j<NS;j++)dz>0?Ft.tri(c,RG[i][j+1],RG[i][j],boots,0):Ft.tri(c,RG[i][j],RG[i][j+1],boots,0);});
                tube(Ft,[[cx,s(.09),s(.004),s(.05)],[cx,s(.055),s(.01),s(.052)],[cx,s(.035),s(.016),s(.05)]],16,()=>boots,{round0:false,round1:false});}
            leg[sd]={mb:L,K:[x(.076),s(.245),s(.012)],A:[x(.076),s(.07),s(.005)]};});
        // ---------------- braços: deltoide → bíceps → cotovelo → antebraço → punho (Ágata: mão esquerda na cintura)
        const arm={};[-1,1].forEach(sd=>{const A=sd<0?P.armR:P.armL,Fo=sd<0?P.foreR:P.foreL,hipA=ag&&sd>0,x=v=>sd*X(v);
            // sem ombro marcado: o braço nasce do tronco, numa descida contínua desde o pescoço
            const ctl=hipA?[[x(.1),s(.715),0,s(.068)],[x(.16),s(.705),0,s(.07)],[x(.21),s(.66),-s(.02),s(.064)],[x(.255),s(.6),-s(.035),s(.06)],[x(.272),s(.565),-s(.04),s(.052)],[x(.245),s(.53),-s(.028),s(.052)],[x(.212),s(.512),-s(.01),s(.045)],[x(.196),s(.507),0,s(.04)]]
                :[[x(.1),s(.715),0,s(.068)],[x(.16),s(.705),0,s(.07)],[x(.195),s(.665),-s(.004),s(.066)],[x(.212),s(.615),-s(.008),s(.062)],[x(.22),s(.575),-s(.01),s(.052)],[x(.225),s(.53),0,s(.054)],[x(.228),s(.485),s(.01),s(.045)],[x(.229),s(.455),s(.015),s(.04)]];
            const aU=rb?s(.034):0,aO=rb?-X(.032):0;if(rb)ctl.forEach(p=>{p[0]+=sd*aO;p[1]+=aU;p[3]*=1.14;});
            const bands=[[.3,.35],[.42,.47],[.62,.67],[.74,.79]];
            // braço (até o cotovelo) e antebraço+punho são peças articuladas
            const bc=f=>markB&&bands.some(([a,b])=>f>a&&f<b)?markB:skin;tube(A,ctl.slice(0,5),16,(p,f)=>rb&&f<.2?top:bc(f*.57),{});tube(Fo,ctl.slice(4),16,(p,f)=>bc(.57+f*.43),{});
            const F=hipA?[x(.186),s(.503),0]:[x(.23)+sd*aO,s(.418)+aU,s(.02)];
            if(hipA){ell(Fo,F,X(.05),s(.058),s(.056),skin,0,{lat:8,lon:14});ell(Fo,[F[0]-sd*X(.03),F[1]+s(.012),F[2]+s(.035)],X(.018),s(.026),s(.02),skin2,0,{lat:5,lon:10});}
            else{// mão: palma com volume, quatro dedos de espessura variável em meia-curva e polegar à frente; o punho continua o antebraço
                const W0=ctl[ctl.length-1],pc=[W0[0]+sd*aO*0,W0[1]-s(.042),W0[2]+s(.004)],kz=[s(.024),s(.008),-s(.008),-s(.024)],fr=[.0125,.0132,.0126,.011],fl=[1,1.08,1.02,.86],tw=X(.006);
                tube(Fo,[[W0[0],W0[1]+s(.01),W0[2],s(.037)],[pc[0],pc[1]+s(.022),pc[2],s(.036)],[pc[0],pc[1],pc[2],s(.034)],[pc[0]-sd*X(.002),pc[1]-s(.02),pc[2],s(.032)]],14,()=>skin,{sub:3,flat:.78,nrm:[1,0,0],round0:false});
                kz.forEach((z,k)=>{const L=s(.028)*fl[k],r=s(fr[k]),x0=pc[0]+sd*tw*(k===0||k===3?-.4:.3),y0=pc[1]-s(.034);
                    tube(Fo,[[x0,y0+s(.012),pc[2]+z,r*1.08],[x0,y0-L*.35,pc[2]+z*1.05,r*1.02],[x0-sd*L*.28,y0-L*.82,pc[2]+z*1.06,r*.95],[x0-sd*L*.72,y0-L*.98,pc[2]+z*1.04,r*.86],[x0-sd*L*1.02,y0-L*.78,pc[2]+z,r*.78]],9,()=>skin,{sub:3});});
                tube(Fo,[[pc[0]-sd*X(.012),pc[1]+s(.012),pc[2]+s(.02),s(.014)],[pc[0]-sd*X(.024),pc[1]-s(.006),pc[2]+s(.034),s(.0135)],[pc[0]-sd*X(.03),pc[1]-s(.026),pc[2]+s(.04),s(.012)],[pc[0]-sd*X(.032),pc[1]-s(.042),pc[2]+s(.036),s(.0105)]],9,()=>skin2,{sub:3});}
            arm[sd]={S:[x(.16)+sd*aO,s(.71)+aU,0],E:ctl[4].slice(0,3),ctl,F,mb:A,fm:Fo};});
        // ---------------- cabeça com forma: crânio cheio atrás, mandíbula que afina, queixo à frente
        const hc0=[0,s(.905),s(.008)],hrx=X(.066),hry=s(.08),hrz=s(.075);
        const fxOf=dy=>dy<0?1-.13*Math.pow(-dy,1.5):1-.06*dy*dy,fzOf=(dy,dz)=>dz>=0?1+(dy<0?.1*(-dy):0)-(dy>.4?.08*(dy-.4):0):(dy>-.35?1.1:1.02);
        // queixo quadrado: a metade de baixo da cabeça puxa para uma forma de caixa (superelipse)
        const sqOf=d=>{if(d[1]>=0&&!rb)return 1;const b=rb?Math.min(1,.4+Math.max(0,-d[1])*1.6):Math.min(1,-d[1]*1.6),n4=Math.pow(d[0]**4+d[1]**4+d[2]**4,.25)||1;return 1+(1/n4-1)*b*.8;};
        const hp=(d,k,lift,zo)=>{const q=sqOf(d);return [hc0[0]+d[0]*hrx*fxOf(d[1])*k*q,hc0[1]+d[1]*hry*k*q+(lift||0),hc0[2]+d[2]*hrz*fzOf(d[1],d[2])*k*q+(zo||0)];};
        const headBlob=(k,col,skip,lift,zo,la,lo)=>{la=la||14;lo=lo||24;const D=(i,j)=>{const ph=-Math.PI/2+i/la*Math.PI,th=j/lo*TAU,cp=Math.cos(ph);return [Math.sin(th)*cp,Math.sin(ph),Math.cos(th)*cp];};
            for(let i=0;i<la;i++)for(let j=0;j<lo;j++){const a=D(i,j),b=D(i,j+1),c=D(i+1,j+1),d=D(i+1,j);if(skip&&skip([(a[0]+c[0])/2,(a[1]+c[1])/2,(a[2]+c[2])/2]))continue;
                const K=typeof k==='function'?k:()=>k,A=hp(a,K(a),lift,zo),Bq=hp(b,K(b),lift,zo),Cq=hp(c,K(c),lift,zo),Dq=hp(d,K(d),lift,zo);if(i===0)Hm.tri(A,Cq,Dq,col,0);else if(i===la-1)Hm.tri(A,Bq,Dq,col,0);else Hm.quad(A,Bq,Cq,Dq,col,0);}};
        const hz=(x,y)=>{let dx=x/hrx,dy=(y-hc0[1])/hry,p;for(let it=0;it<24;it++){const l=Math.hypot(dx,dy);if(l>.995){dx*=.995/l;dy*=.995/l;}p=hp([dx,dy,Math.sqrt(Math.max(0,1-dx*dx-dy*dy))],1);dx+=(x-p[0])/hrx*.7;dy+=(y-p[1])/hry*.7;}return p[2];};
        tube(Hm,[[0,s(.78),0,s(.047)],[0,s(.83),s(.002),s(.044)],[0,s(.865),s(.006),s(.04)]],14,()=>skin,{round0:false});
        headBlob(1,skin);if(!rb||(o.hairVar&&o.hairVar!=='quadrado'))[-1,1].forEach(sd=>ell(Hm,[sd*hrx*.97,s(.898),-s(.004)],X(.012),s(.021),s(.017),skin2,0,{lat:5,lon:10}));
        // ---------------- pedra: qualquer ponto do corpo, para qualquer tipo
        const sd=R()<.5?-1:1,GL=rb?RB_GEMAT:QZ_GEMAT,gemAt=GL.includes(o.gemAt)||(rb&&QZ_GEMAT.includes(o.gemAt))?o.gemAt:GL[Math.floor(R()*GL.length)%GL.length];
        const eyeY=s(.9),ex=X(.027),skipEyes=[];
        const placeGem=(gemAt,sd,so,gm)=>{const sc=s(.034),setStone=(mb,c,o2,p,n,z)=>setStoneB(mb,c,o2,p,n,z*gm),G=v=>v*gm;let skipEye=0;
        const outN=(a,i,k)=>{const c=a.ctl[i],n=V3.norm([sd,k||0,.35]);return [V3.add(c,V3.mul(n,c[3])),n];};
        switch(gemAt){
            case 'forehead':setStone(Hm,cid,so,[0,s(.946),hz(0,s(.946))],[0,.35,1],s(.024));break;
            case 'eye':skipEye=sd;setStone(Hm,cid,so,[sd*ex,eyeY,hz(sd*ex,eyeY)],[sd*.25,0,1],s(.022));break;
            case 'nose':setStone(Hm,cid,so,[0,s(.878),hz(0,s(.878))+s(.008)],[0,.05,1],s(.02));break;
            case 'cheek':{const x=sd*X(.04),y=s(.874);setStone(Hm,cid,so,[x,y,hz(x,y)],[sd*.55,0,1],s(.02));break;}
            case 'navel':{const wy=s(.59);decal(B,T,[[0,wy+G(s(.032))],[G(X(.04)),wy],[0,wy-G(s(.032))],[-G(X(.04)),wy]],skin,s(.004));setStone(B,cid,so,[0,wy,T.z(0,wy)+s(.006)],[0,0,1],s(.03));break;}
            case 'back':{const wy=s(.66);decal(B,T,[[-G(X(.065)),wy+G(s(.055))],[G(X(.065)),wy+G(s(.055))],[G(X(.065)),wy-G(s(.055))],[-G(X(.065)),wy-G(s(.055))]],skin,s(.004),0,1);setStone(B,cid,so,[0,wy,T.z(0,wy,1)-s(.004)],[0,0,-1],sc);break;}
            case 'chest':{const wy=s(rb?.6:.64);decal(B,T,[[0,wy+G(s(.038))],[G(X(.045)),wy],[0,wy-G(s(.038))],[-G(X(.045)),wy]],skin,s(.004));setStone(B,cid,so,[0,wy,T.z(0,wy)+s(.006)],[0,.05,1],sc);break;}
            case 'arm':{const [p,n]=outN(arm[sd],3);setStone(arm[sd].mb,cid,so,p,n,sc);break;}
            case 'forearm':{const [p,n]=outN(arm[sd],5);setStone(arm[sd].fm,cid,so,p,n,s(.03));break;}
            case 'handback':{const a=arm[sd],n=V3.norm([sd,0,.2]);setStone(a.fm,cid,so,V3.add(a.F,V3.mul(n,s(.05))),n,s(.026));break;}
            case 'palm':{const a=arm[sd],n=V3.norm([-sd*.45,0,.9]);setStone(a.fm,cid,so,V3.add(a.F,V3.mul(n,s(.054))),n,s(.024));break;}
            case 'thigh':{const L=leg[sd],n=V3.norm([sd*.3,0,1]);setStone(L.mb,cid,so,[sd*X(.07)+n[0]*s(.069),s(.35),s(.008)+n[2]*s(.069)],n,s(.03));break;}
            case 'knee':{const L=leg[sd];setStone(L.mb,cid,so,[L.K[0],L.K[1],L.K[2]+s(.052)],[0,0,1],s(.024));break;}
            default:{const c=arm[sd].ctl[1],n=V3.norm([sd*.7,.45,.5]);setStone(arm[sd].mb,cid,so,V3.add(c,V3.mul(n,c[3])),n,sc);}}
            if(skipEye&&gm>=1)skipEyes.push(skipEye);};
        if(FU){const used={};FU.forEach(c=>{let s2=c.gemSide||1;const sided=!['forehead','nose','navel','back','chest'].includes(c.gemAt);if(sided&&used[c.gemAt+s2])s2=-s2;used[c.gemAt+s2]=1;
            placeGem(RB_GEMAT.includes(c.gemAt)||QZ_GEMAT.includes(c.gemAt)?c.gemAt:'shoulder',s2,{stoneColor:(TV[c.variant]||V).gem},cH(c)/H);});}
        else placeGem(gemAt,sd,{stoneColor:V.gem},1);
        // ---------------- rosto
        [-1,1].forEach(e=>{const x=e*ex;if(!skipEyes.includes(e)){const z0=hz(x,eyeY);// olho branco, íris preta, brilho e pálpebra
                ell(Hm,[x,eyeY,z0-s(.004)],X(.013),s(.0155),s(.006),[.97,.97,.98],.12,{lat:5,lon:10});
                ell(Hm,[x+e*X(.001),eyeY-s(.001),z0+s(.0005)],X(.0075),s(.0095),s(.0035),[.04,.035,.05],0,{lat:4,lon:9});
                ell(Hm,[x+e*X(.003),eyeY+s(.004),z0+s(.0028)],X(.0024),s(.0029),s(.0012),[1,1,1],.5,{lat:3,lon:6});
                tube(Hm,[[x-X(.014),eyeY+s(.008),hz(x-X(.014),eyeY+s(.008))+s(.0006),s(.0022)],[x,eyeY+s(.0148),z0+s(.0006),s(.0027)],[x+X(.014),eyeY+s(.008),hz(x+X(.014),eyeY+s(.008))+s(.0006),s(.0022)]],5,()=>ink,{});}
            const by=s(.922),x0=x-X(.017),x1=x+X(.017),yi=by-e*0;Hm.quad([x0,by-s(.002)*e*-1,hz(x0,by)+s(.003)],[x1,by+s(.002)*e*-1,hz(x1,by)+s(.003)],[x1,by+s(.007),hz(x1,by)+s(.003)],[x0,by+s(.006),hz(x0,by)+s(.003)],shade(hairC[0],-.4),0);});
        if(gemAt!=='nose'||FU){if(rb)tube(Hm,[[0,s(.889),hz(0,s(.889))-s(.004),s(.005)],[0,s(.881),hz(0,s(.881))+s(.0015),s(.0065)],[0,s(.877),hz(0,s(.877)),s(.0055)]],8,()=>skin2,{});
            else tube(Hm,[[0,s(.902),hz(0,s(.902))-s(.004),s(.008)],[0,s(.882),hz(0,s(.882))+s(.008),s(.011)],[0,s(.874),hz(0,s(.874))+s(.004),s(.008)]],8,()=>skin2,{});}
        tube(Hm,[[-X(.02),s(.854),hz(-X(.02),s(.854))-s(.001),s(.0035)],[0,s(.852),hz(0,s(.852))+s(.0015),s(.0042)],[X(.02),s(.854),hz(X(.02),s(.854))-s(.001),s(.0035)]],6,()=>shade(skin,-.45),{});
        if(mkT==='rosto'||mkT==='listras'){const onF=(x,y,r)=>[x,y,hz(x,y)+s(.0008),r];
            if(mkT==='rosto')tube(Hm,[-.058,-.03,0,.03,.058].map(k=>onF(X(k),s(.884)+Math.abs(k)*s(.06),s(.006))),6,()=>mark,{});
            else[-1,1].forEach(e=>[.872,.86].forEach(y=>tube(Hm,[onF(e*X(.036),s(y),s(.0035)),onF(e*X(.05),s(y)-s(.002),s(.0045)),onF(e*X(.062),s(y)-s(.004),s(.003))],5,()=>mark,{})));}
        if(mkT==='manchas'){[-1,1].forEach(e=>{const a=arm[e];for(let i=0;i<7;i++){const c=a.ctl[1+Math.floor(R()*5)],an=(R()-.5)*2.2,n=V3.norm([e*Math.cos(an),(R()-.5)*.3,Math.sin(an)]),r=s(.009+.008*R());ell(a.mb,V3.add(c,V3.mul(n,c[3]-r*.7)),r,r,r,mark,0,{lat:5,lon:10});}});
            for(let i=0;i<5;i++){const x=(R()-.5)*X(.11),y=s(.86+.09*R());if(Math.abs(y-eyeY)<s(.02)&&Math.abs(x)<X(.045))continue;const r=s(.007+.005*R());ell(Hm,[x,y,hz(x,y)-r*.75],r,r,r,mark,0,{lat:5,lon:10});}}
        // ---------------- cabelo
        const hair0=Hm.data.length;
        const pick=Object.fromEntries(Object.entries(V.hs).map(([k,v])=>[k,{w:v}]));
        const hsK=QZ_HAIR.concat('quadrado').includes(o.hairVar)?o.hairVar:rb?'quadrado':ag?QZ_SHORT[Math.floor(R()*QZ_SHORT.length)%QZ_SHORT.length]:(R()<.65?pickVar(R,pick):QZ_HAIR[Math.floor(R()*QZ_HAIR.length)%QZ_HAIR.length]);
        const canCover=['juba','lisa','ondulada','repicada','chanel','cachosLongos','curta','nuvem','dreads'].includes(hsK);
        const cover=canCover&&(o.fringe!=null?!!o.fringe:R()<(V.eyes||.2)),long=s(.47+R()*.14);
        const HB=(c,rx,ry,rz,i,la)=>ell(Hm,c,rx,ry,rz,hc(i),0,{lat:la||6,lon:12});
        const hl=d=>.56-.3*Math.abs(d[0]),faceSkip=d=>(d[2]>.2&&d[1]<hl(d))||(d[1]<-.25&&d[2]>-.35)||d[1]<-.62;
        const capK=hsK==='moicano'?1.025:1.07,capC=hsK==='moicano'?mix(skin,hc(0),.4):hc(0);
        // a touca afina nas bordas (costeletas e nuca) para não formar uma "placa" solta sobre o rosto
        // linha do cabelo: a touca encosta na testa e só ganha volume aos poucos (sem degrau)
        const capKf=d=>{let e=Math.max(0,Math.min(1,(d[1]+.15)/.75));if(d[2]>0)e*=1-d[2]*.5;if(d[2]>.05)e*=Math.max(0,Math.min(1,(d[1]-hl(d))/.35))**1.5;return 1.004+(capK-1.004)*e;};
        headBlob(capKf,capC,faceSkip,0,0,22,36);
        const scalp=(th,el,k)=>hp([Math.sin(th)*Math.cos(el),Math.sin(el),Math.cos(th)*Math.cos(el)],k||1.06,s(.006),-s(.005));
        // a mecha nasce de dentro da cabeça (a raiz fica escondida; nada de ponta de tubo cortada na testa)
        // mecha (hair clump): nasce de dentro da cabeça, fica achatada rente ao couro cabeludo (fina na direção da normal),
        // engrossa um pouco depois da raiz e afila até a ponta; a cor escurece levemente na raiz
        const lock=(pts0,r0,col,op)=>{op=op||{};const pts=[V3.add(hc0,V3.mul(V3.sub(pts0[0],hc0),.8))].concat(pts0),m=pts.length,bl=op.blunt,nrm=op.nrm===false?null:op.nrm||V3.norm(V3.sub(pts0[0],hc0)),rootC=shade(col,-.1);
            tube(Hm,pts.map((p,i)=>{const f=i/(m-1);return [p[0],p[1],p[2],bl?r0*(1-.6*Math.pow(f,1.3))*(1+.12*Math.sin(Math.PI*Math.min(1,f*1.4))):r0*Math.pow(1-f,.85)*(1+.18*Math.sin(Math.PI*Math.min(1,f*1.25)))];}),op.n||6,(p,f)=>f<.25?mix(rootC,col,f*4):col,Object.assign({tip:s(.0018),round0:false,round1:!!bl,sub:3,flat:.62,nrm},op));};
        const hull=(rg,col,n)=>{n=n||20;const Pt=(k,i)=>{const [y,rx,rz,zc]=rg[k],t=i/n*TAU;return [Math.sin(t)*rx,y,zc+Math.cos(t)*rz];};
            for(let k=0;k<rg.length-1;k++)for(let i=0;i<n;i++)Hm.quad(Pt(k,i),Pt(k+1,i),Pt(k+1,i+1),Pt(k,i+1),col,0);
            const L=rg.length-1;for(let i=0;i<n;i++){Hm.tri([0,rg[L][0],rg[L][3]],Pt(L,i+1),Pt(L,i),col,0);Hm.tri([0,rg[0][0],rg[0][3]],Pt(0,i),Pt(0,i+1),col,0);}};
        const hullAt=(rg,y)=>{let k=0;while(k<rg.length-2&&rg[k+1][0]>y)k++;const a=rg[k],b=rg[k+1],u=Math.max(0,Math.min(1,(a[0]-y)/((a[0]-b[0])||1)));return [a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u,a[3]+(b[3]-a[3])*u];};
        const mkHull=(ys,base,yEnd)=>ys.map((y0,i)=>[y0>.95?s(y0):s(.95)-(s(.95)-yEnd)*(.95-y0)/(.95-ys[ys.length-1]),X(base[i][0]),s(base[i][1]),s(base[i][2])]);
        const onHull=(rg,th,y,k)=>{const [rx,rz,zc]=hullAt(rg,y);return [Math.sin(th)*rx*(k||1),y,zc+Math.cos(th)*rz*(k||1)];};
        const bangs=(n,yE,spread)=>{for(let i=0;i<n;i++){const k=n>1?i/(n-1)*2-1:0,th=k*(spread||.55),r=scalp(th,.5),e=[r[0]*1.15+k*s(.01),yE,hz(r[0]*1.1,yE)+s(.012)];lock([r,[(r[0]+e[0])/2,(r[1]+e[1])/2+s(.006),Math.max(r[2],e[2])+s(.01)],e],s(.022),hc(i),{flat:.55});}};
        if(hsK==='quadrado'){// cabelo em bloco: caixa arredondada (superelipse) em volta da cabeça, franja reta na testa, laterais até a bochecha e nuca reta
            // superelipsoide (expoente alto = faces retas e quinas arredondadas) que envolve a cabeça: bem armado em cima e nas laterais
            const SE=12,sg=(v,e)=>Math.sign(v)*Math.pow(Math.abs(v),2/e),bc=[0,hc0[1]+hry*.3,hc0[2]-hrz*.36],ba=[hrx*1.76,hry*1.42,hrz*1.4];
            // malha uniforme em cada face do cubo, projetada na superelipsoide; só a janela do rosto (frente) e a base ficam abertas
            const fh=gemAt==='forehead'||FU&&FU.some(c=>c.gemAt==='forehead')?.82:.55,NQ=36,snap=v=>-1+2*Math.round((1+v)/2*NQ)/NQ,wy1=snap((fh-.3)/1.42),wx=-snap(-.585);
            const CB=(a,sn,u,v,k)=>{const c=[0,0,0];c[a]=sn;c[(a+1)%3]=u;c[(a+2)%3]=v;const n=Math.pow(Math.abs(c[0])**SE+Math.abs(c[1])**SE+Math.abs(c[2])**SE,1/SE);return [bc[0]+ba[0]*k*c[0]/n,bc[1]+ba[1]*k*c[1]/n,bc[2]+ba[2]*k*c[2]/n];};
            const sbox=(k,col,inv)=>{for(let a=0;a<3;a++)[1,-1].forEach(sn=>{if(a===1&&sn<0)return;for(let i=0;i<NQ;i++)for(let j=0;j<NQ;j++){const u0=-1+2*i/NQ,u1=-1+2*(i+1)/NQ,v0=-1+2*j/NQ,v1=-1+2*(j+1)/NQ;
                if(a===2&&sn>0){const x=(u0+u1)/2,y=(v0+v1)/2;if(Math.abs(x)<wx&&y<wy1)continue;}// a=2: u→x, v→y
                let A=CB(a,sn,u0,v0,k),B=CB(a,sn,u1,v0,k),C=CB(a,sn,u1,v1,k),D=CB(a,sn,u0,v1,k);if((sn<0)!==!!inv)Hm.quad(D,C,B,A,col,0);else Hm.quad(A,B,C,D,col,0);}});};
            sbox(1,hc(0));sbox(.965,shade(hc(0),-.3),1);
            // preenche o vão entre a borda da janela e o rosto: parede de cabelo que desce da moldura até a pele (franja em cima, laterais junto às bochechas)
            const wal=[];[[-wx,-1],[-wx,wy1],[wx,wy1],[wx,-1]].forEach((q,i,A)=>{if(!i)return;const p0=A[i-1];for(let k=i===1?0:1;k<=14;k++){const f=k/14;wal.push(CB(2,1,p0[0]+(q[0]-p0[0])*f,p0[1]+(q[1]-p0[1])*f,1));}});
            const onSkin=q=>{const d=V3.norm([(q[0]-hc0[0])/hrx,(q[1]-hc0[1])/hry,(q[2]-hc0[2])/hrz]);return hp(d,.985);};
            const WC=[0,hc0[1]-hry*.3,bc[2]+ba[2]];for(let k=0;k<wal.length-1;k++){const a=wal[k],b=wal[k+1],c=onSkin(b),d=onSkin(a),n=V3.cross(V3.sub(b,a),V3.sub(c,a)),m=V3.mul(V3.add(V3.add(a,b),V3.add(c,d)),.25),tc=V3.sub(WC,m);tc[2]=0;(n[0]*tc[0]+n[1]*tc[1]+n[2]*tc[2])>0?Hm.quad(a,b,c,d,hc(0),0):Hm.quad(d,c,b,a,hc(0),0);}
            const acc=['viseira','faixa'].includes(o.acc)?o.acc:o.acc===''||FU?'':R()<.15&&gemAt!=='eye'?'viseira':R()<.18?'faixa':'';
            if(acc==='faixa'){const ty=(hc0[1]+hry*.68-bc[1])/ba[1],kk=Math.pow(1-Math.pow(Math.abs(ty),SE),1/SE)*1.004,pts=[];for(let i=0;i<=56;i++){const th=i/56*TAU;pts.push([bc[0]+ba[0]*kk*sg(Math.sin(th),SE),hc0[1]+hry*.68,bc[2]+ba[2]*kk*sg(Math.cos(th),SE),s(.009)]);}
                tube(Hm,pts,8,()=>shade(top,.12),{round0:false,round1:false,flat:.6});}
            if(acc==='viseira'){// viseira amarela: faixa curva na altura dos olhos, com aro mais escuro
                const yc=hex('#facc15'),yd=shade(yc,-.35),vp=(th,y,k)=>{const d=[Math.sin(th),y,Math.cos(th)],l=Math.hypot(...d);return hp(d.map(v=>v/l),k);},NS=24;
                for(let i=0;i<NS;i++){const a=(i/NS-.5)*2.6,b=((i+1)/NS-.5)*2.6;[[1.12,1],[1.1,-1]].forEach(([k,f])=>{const q=[vp(a,-.24,k),vp(b,-.24,k),vp(b,.2,k),vp(a,.2,k)];f>0?Hm.quad(...q,yc,.25):Hm.quad(q[3],q[2],q[1],q[0],yc,.1);});}
                [-.24,.2].forEach(y=>tube(Hm,Array.from({length:NS+1},(_,i)=>[...vp((i/NS-.5)*2.6,y,1.11),s(.005)]),6,()=>yd,{}));}
            HB.acc=acc;}
        else if(hsK==='juba'){// juba longa e armada: volume que se abre nas costas + mechas grossas de pontas irregulares
            const rg=mkHull([1.03,1.015,.985,.95,.9,.84,.76,.66,.58,.52],[[.02,.02,-.02],[.08,.07,-.02],[.13,.1,-.025],[.16,.105,-.035],[.195,.105,-.06],[.23,.1,-.1],[.26,.09,-.14],[.27,.085,-.155],[.235,.075,-.155],[.15,.05,-.15]],long);rg.push([long-s(.07),X(.045),s(.02),s(-.14)]);
            hull(rg.map(([y,rx,rz,zc])=>[y,rx*.95,rz*.95,zc]),shade(hc(0),-.2),24);
            for(let i=0;i<34;i++){const th=Math.PI*.44+i/33*Math.PI*1.12+(R()-.5)*.08,r=scalp(th,.25+R()*.65),ym=s(.82)-R()*s(.1),cB=(1+Math.cos(th-Math.PI))/2,ye=long+s(.05)+(1-cB)*s(.1)-cB*s(.07)-R()*s(.04);
                const m=onHull(rg,th,ym,1.08),e=onHull(rg,th+(R()-.5)*.25,ye,1.04+R()*.1);e[0]*=1-.35*cB;lock([r,onHull(rg,th,(r[1]+ym)/2,1.12),m,e],s(.05+.022*R()),hc(i),{sub:3,n:8,flat:.7,blunt:1});}
            }
        else if(hsK==='lisa'||hsK==='ondulada'||hsK==='cachosLongos'){// longas: lisa (reta), ondulada (ondas) ou cachos longos (espirais)
            const wav=hsK==='ondulada',cl=hsK==='cachosLongos',ys=[1.02,1.0,.95,.9,.84,.78,.72,.66,.6,.54,.5],base=[[.03,.03,-.01],[.09,.08,-.015],[.118,.092,-.03],[.125,.09,-.05],[.13,.07,-.1],[.135,.06,-.125],[.14,.055,-.13],[.14,.05,-.13],[.13,.048,-.13],[.11,.042,-.125],[.08,.032,-.12]];
            const rg=mkHull(ys,base.map((b,i)=>wav&&ys[i]<.9?[b[0]+Math.sin(i*1.9)*.02,b[1]+.008,b[2]]:cl?[b[0]*.9,b[1]*.85,b[2]]:b),long);rg.push([long-s(.07),X(.028),s(.014),s(-.115)]);hull(rg.map(([y,rx,rz,zc])=>[y,rx*.95,rz*.95,zc]),shade(hc(0),-.2),20);// casca só por baixo, mais escura (preenche os vãos)
            // mechas em duas camadas: a de baixo nasce mais baixa no couro, a de cima nasce no alto e cobre a raiz das outras
            const nl=cl?24:36;for(let i=0;i<nl;i++){const ly=i%2,th=Math.PI*.44+(i+(ly?.5:0))/(nl-1)*Math.PI*1.12+(R()-.5)*.05,pts=[scalp(th,ly?.75:.42)],cB=(1+Math.cos(th-Math.PI))/2,yEnd=long+(1-cB)*s(.13)-cB*s(.06);
                // cauda: as mechas das costas descem mais e todas convergem para o meio (ponta em V)
                for(let k=1;k<=10;k++){const f=k/10,y=s(.92)-(s(.92)-yEnd)*f,p=onHull(rg,th,y,1.04);p[0]*=1-.4*f*f;const tg=[Math.cos(th),0,-Math.sin(th)],nm=[Math.sin(th),0,Math.cos(th)];if(ly){const g=s(.006)*(1-f);p[0]+=nm[0]*g;p[2]+=nm[2]*g;}
                    if(wav){const wv=Math.sin(f*Math.PI*3.2+i*.7)*s(.02);p[0]+=tg[0]*wv;p[2]+=tg[2]*wv;}
                    if(cl){const a=f*TAU*4+i,rr=s(.03);p[0]+=(tg[0]*Math.cos(a)+nm[0]*(1+Math.sin(a)))*rr;p[2]+=(tg[2]*Math.cos(a)+nm[2]*(1+Math.sin(a)))*rr;}pts.push(p);}
                lock(pts,s((cl?.02:wav?.03:.027)*(.85+.3*R())),hc(i),{sub:cl?4:2,n:7,flat:.7});}
            }
        else if(hsK==='cachos'){// cachos: nuvem de cachos bem armada
            const RR=s(.125+.035*R()),c=[0,s(.945),hc0[2]-s(.035)],N=95;
            for(let i=0;i<N;i++){const yy=1-2*(i+.5)/N,rr=Math.sqrt(1-yy*yy),ph=i*2.39996,dx=Math.cos(ph)*rr,dz=Math.sin(ph)*rr;
                if(dz>.3&&yy<.5)continue;const k=RR*(.94+.1*R()),p=[c[0]+dx*k*1.12,c[1]+yy*k*.95,c[2]+dz*k];if(p[1]<s(.81)&&p[2]>-s(.02))continue;const r=s(.028+.016*R());ell(Hm,p,r,r,r,hc(i),0,{lat:5,lon:8});}
            ell(Hm,[c[0],c[1]+s(.01),c[2]-s(.03)],RR*.95,RR*.86,RR*.82,shade(hc(0),-.1),0,{lat:7,lon:14});
            for(let i=0;i<6;i++){const k=i/5*2-1,r=s(.026);HB([k*hrx*.9,s(.968)+Math.abs(k)*s(.01),hz(k*hrx*.9,s(.955))+s(.002)],r,r,r,i,5);}}
        else if(hsK==='nuvem'){// nuvem: tufos fofos, curto
            const N=14;for(let i=0;i<N;i++){const a=i/N*TAU+.3,el=.2+.8*Math.abs(Math.sin(i*1.7)),dx=Math.sin(a),dz=Math.cos(a);if(dz>.5&&el<.6)continue;
                const r=s(.052+.024*R()),p=[dx*s(.085)*(1-el*.4),hc0[1]+s(.025)+el*s(.06),hc0[2]-s(.02)+dz*s(.075)*(1-el*.4)];HB(p,r*1.1,r,r,i,7);}
            for(let i=0;i<5;i++){const r=s(.048+.02*R());HB([(i-2)*s(.04),s(.84+.02*R()),-s(.07)],r,r,r,i+2,6);}
            [-.55,0,.55].forEach((k,i)=>{const r=s(.032);HB([k*hrx,s(.97),hz(k*hrx,s(.96))-s(.004)],r*1.2,r,r,i,6);});}
        else if(hsK==='rabo'){// rabo de cavalo alto, preso no topo
            const e=long+s(.14);tube(Hm,[[0,s(.995),-s(.035),s(.03)],[0,s(1.03),-s(.1),s(.048)],[0,s(.975),-s(.175),s(.056)],[0,s(.87),-s(.2),s(.05)],[0,(s(.87)+e)/2,-s(.19),s(.038)],[0,e,-s(.16),s(.003)]],12,()=>hc(0),{tip:s(.002),round1:false});
            tube(Hm,[[0,s(1.0),-s(.055),s(.03)],[0,s(1.015),-s(.085),s(.03)]],12,()=>top,{});
            [-1,1].forEach((k,i)=>{const r=scalp(k*1.35,.25);lock([r,[r[0]*1.06,s(.88),r[2]],[r[0]*1.04,s(.85),r[2]]],s(.013),hc(i),{n:6,blunt:1});});}
        else if(hsK==='moicano'){// moicano: laterais raspadas, crista no meio
            for(let i=0;i<10;i++){const el=.45+i/9*2.1,d=[0,Math.sin(el),Math.cos(el)],r=hp(d,1.04,s(.006),-s(.005)),o2=V3.norm([0,d[1]+.5,d[2]-.3]);
                lock([r,V3.add(r,V3.mul(o2,s(.05))),V3.add(r,V3.add(V3.mul(o2,s(.1)),[0,0,-s(.03)]))],s(.034),hc(i),{flat:.6});}}
        else if(hsK==='dreads'){// dreads: cordões grossos que caem até as costas
            for(let i=0;i<24;i++){const th=Math.PI*.3+i/23*Math.PI*1.4,el=.15+(i%3)*.25,r=scalp(th,el),ye=long+s(.06)+R()*s(.06),xo=Math.sin(th)*s(.15),zo=Math.min(Math.cos(th)*s(.1),-s(.05))-s(.07);
                tube(Hm,[[r[0],r[1],r[2],s(.02)],[r[0]*1.25,r[1]-s(.03),r[2]-s(.01),s(.02)],[xo,s(.8),zo,s(.019)],[xo*1.05,ye,zo-s(.01),s(.017)]],6,()=>hc(i),{});
                ell(Hm,[xo*1.04,ye+s(.03),zo-s(.005)],s(.021),s(.012),s(.021),top,0,{lat:4,lon:8});}}
        else if(hsK==='repicada'||hsK==='chanel'){// repicada (camadas na altura do ombro) ou chanel (bob reto com franja)
            const ch=hsK==='chanel',ye=ch?s(.845):s(.79),rg=mkHull(ch?[1.02,1.0,.96,.92,.88,.855,.84]:[1.02,1.0,.95,.9,.86,.83],ch?[[.03,.03,-.01],[.09,.08,-.015],[.122,.094,-.022],[.132,.098,-.026],[.138,.098,-.03],[.134,.09,-.032],[.1,.07,-.035]]:[[.03,.03,-.01],[.09,.08,-.015],[.125,.095,-.025],[.132,.095,-.03],[.135,.09,-.035],[.13,.08,-.04]],ye);
            hull(rg,hc(0),26);
            if(!ch)for(let i=0;i<20;i++){const th=Math.PI*.42+i/19*Math.PI*1.16,r=scalp(th,.3+R()*.5),e=onHull(rg,th,ye-R()*s(.04),1.08+R()*.08);lock([r,onHull(rg,th,(r[1]+e[1])/2,1.06),e],s(.048),hc(i),{n:7,flat:.65});}
            
            }
        else if(hsK==='coque'){// coque alto
            ell(Hm,[0,s(1.0),-s(.045)],X(.055),s(.05),s(.055),hc(0),0,{lat:7,lon:14});tube(Hm,[[-X(.04),s(.975),-s(.03),s(.012)],[0,s(.98),-s(.005),s(.013)],[X(.04),s(.975),-s(.03),s(.012)]],8,()=>top,{});
            [-1,1].forEach((k,i)=>{const r=scalp(k*1.35,.3);lock([r,[r[0]*1.06,s(.89),r[2]],[r[0]*1.04,s(.86),r[2]]],s(.012),hc(i),{n:6,blunt:1});});}
        else if(hsK==='topete'){// topete: volume arredondado varrido para cima e para frente
            ell(Hm,[0,s(.985),-s(.0)],X(.07),s(.05),s(.085),hc(0),0,{lat:7,lon:16});
            for(let i=0;i<7;i++){const k=i/6*2-1,r=scalp(Math.PI-k*.9,.35);lock([r,[k*s(.055),s(1.005),-s(.04)],[k*s(.05),s(1.03),s(.03)],[k*s(.035),s(1.0),s(.09)]],s(.045),hc(i),{sub:3});}
            [-1,1].forEach((k,i)=>{const r=scalp(k*1.4,.2);lock([r,[r[0]*1.05,s(.885),r[2]],[r[0]*1.03,s(.865),r[2]]],s(.016),hc(i),{n:6,blunt:1});});}
        else{// curta descabelada: tufos largos e curvos, varridos para trás e para cima, sobrepostos em camadas (sem espinhos retos)
            const sw=V3.norm([(R()-.5)*.5,.55,-1]);
            for(let i=0;i<40;i++){const th=R()*TAU,el=.12+R()*1.3;if(Math.cos(th)>.5&&el<.6)continue;const r=scalp(th,el,1.05),nm=V3.norm(V3.sub(r,hc0)),
                sw2=V3.norm([sw[0]*.5,.1+.65*Math.sin(el),-1]),d=V3.norm(V3.add(V3.mul(nm,.28+R()*.2),V3.mul(sw2,.8+R()*.3))),L=s(.06+.06*R())*(.55+.45*Math.sin(el)),cu=V3.norm(V3.sub(V3.mul(nm,1),V3.mul(d,.3)));
                const p1=V3.add(r,V3.add(V3.mul(d,L*.42),V3.mul(nm,s(.008)))),p2=V3.add(r,V3.add(V3.mul(d,L*.8),V3.mul(cu,-s(.006)))),p3=V3.add(r,V3.add(V3.mul(d,L),V3.mul(cu,-s(.018)+(R()-.5)*s(.01))));
                lock([r,p1,p2,p3],s(.025+.01*R()),hc(i),{nrm:nm,n:7,flat:.55});}
            }
        // franjas: reta, lateral, cortina (repartida), desfiada ou cobrindo os olhos
        const FR=['nenhuma','reta','lateral','cortina','desfiada'];
        const fr=FR.concat('olhos').includes(o.fringeType)?o.fringeType:rb?'nenhuma':cover?'olhos':hsK==='moicano'?'nenhuma':['coque','topete','rabo'].includes(hsK)?(R()<.55?'nenhuma':'lateral'):FR[Math.floor(R()*FR.length)%FR.length];
        const fl=(r,mid,e,rad,i)=>lock([r,mid,e],rad,hc(i),{flat:.55,n:6});
        if(fr==='reta')for(let i=0;i<11;i++){const k=i/10*2-1,r=scalp(k*.72,.62),yE=s(.93)-Math.abs(k)*s(.004),x1=r[0]*1.06,ym=(r[1]+yE)/2;lock([r,[(r[0]+x1)/2,ym,hz((r[0]+x1)/2,ym)+s(.016)],[x1,yE,hz(x1,yE)+s(.012)]],s(.02),hc(i),{flat:.5,n:6,blunt:1});}
        else if(fr==='lateral'){const e2=R()<.5?-1:1;for(let i=0;i<7;i++){const k=i/6,r=scalp(e2*(.6-k*.3),.72),x1=-e2*X(.015+.055*k),yE=s(.932-.03*k),xm=(r[0]+x1)/2;fl(r,[xm,s(.957),hz(xm,s(.957))+s(.017)],[x1,yE,hz(x1,yE)+s(.012)],s(.024),i);}}
        else if(fr==='cortina')[-1,1].forEach(e2=>{for(let i=0;i<4;i++){const k=i/3,r=scalp(e2*(.06+.16*k),.64),x1=e2*X(.05+.025*k),yE=s(.9-.012*k),xm=e2*X(.022+.03*k);fl(r,[xm,s(.946),hz(xm,s(.946))+s(.016)],[x1,yE,hz(x1,yE)+s(.012)],s(.02),i+e2);}});
        else if(fr==='desfiada')[-.6,-.3,0,.3,.6].forEach((k,i)=>{const r=scalp(k*.7,.58),x1=r[0]*1.1+k*s(.01),yE=s(.912+.012*Math.abs(k)),xm=(r[0]+x1)/2;lock([r,[xm,s(.946),hz(xm,s(.946))+s(.015)],[x1,yE,hz(x1,yE)+s(.012)]],s(.024),hc(i),{flat:.55});});
        else if(fr==='olhos'){const side=R()<.5?0:(R()<.5?-1:1);for(let i=0;i<9;i++){const k=i/8*2-1;if(side&&k*side<-.25)continue;const r=scalp(k*.7,.58),y1=s(.872+.012*Math.abs(k)),x1=r[0]*1.12;
                lock([r,[(r[0]+x1)/2,s(.93),hz(x1*.95,s(.93))+s(.016)],[x1,y1,hz(x1,y1)+s(.015)]],s(.024),hc(i),{flat:.55});}}
        // ---------------- armas e equipamentos (sempre na paleta de cor da gem)
        const WRN=rng(seedOf(o.seed??0)*31+5),WK=['manoplas','socoingles','capacete','botas','machado','martelo','clava','espada','escudo','chicote'];
        // armas rebeldes (forjadas com minerais roubados: ferro, madeira e couro — não são invocadas da gema)
        const REB={r_espada:'espada1',r_lanca:'lanca',r_machado:'machado1',r_martelo:'martelo',r_maca:'maca1',r_escudo:'escudo',r_arco:'arco'},wkR=REB[o.weapon]?o.weapon:null;
        const wk=wkR?REB[wkR]:o.weapon==='nenhuma'?'':WK.includes(o.weapon)?o.weapon:rb?'':ag?'chicote':(()=>{const L=['','','manoplas','socoingles','capacete','botas','machado','martelo','clava','espada','escudo'];return L[Math.floor(WRN()*L.length)%L.length];})();
        const GC=hex(V.gem),met=mix(shade(GC,-.3),[.62,.65,.72],.35),metD=shade(met,-.35),dk=shade(GC,-.66),trim=mix(GC,[1,1,1],.15),glw=mix(GC,[1,1,1],.3);
        const WG0=[0,s(.6),s(.2)],SHA=arm[1].ctl[5].slice(0,3),WPIV={},WPAR={},WPT={};let SHC=null;
        const box=(mb,c,hx,hy,hz,col,e)=>{const v=(a,b,d)=>[c[0]+a*hx,c[1]+b*hy,c[2]+d*hz];[[[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]],[[-1,-1,1],[-1,1,1],[-1,1,-1],[-1,-1,-1]],[[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]],[[-1,-1,1],[-1,-1,-1],[1,-1,-1],[1,-1,1]],[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],[[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]]].forEach(q=>mb.quad(...q.map(p=>v(...p)),col,e||0));};
        // placa recortada: polígono no plano x-y (espessura em z), leque a partir do centro
        const slab=(mb,pts,cz,th,col,e)=>{const n=pts.length,cx=pts.reduce((a,p)=>a+p[0],0)/n,cy=pts.reduce((a,p)=>a+p[1],0)/n,f=[cx,cy,cz+th/2],b=[cx,cy,cz-th/2];
            for(let i=0;i<n;i++){const p=pts[i],q=pts[(i+1)%n],pf=[p[0],p[1],cz+th/2],qf=[q[0],q[1],cz+th/2],pb=[p[0],p[1],cz-th/2],qb=[q[0],q[1],cz-th/2];mb.tri(f,pf,qf,col,e||0);mb.tri(b,qb,pb,col,e||0);mb.quad(pf,pb,qb,qf,col,e||0);}};
        const TWO=['machado','martelo','clava','espada'].includes(wk),ONE=ONEH.includes(wk);let WGX=WG0;
        const SWV=['reta','gladio','sabre','cimitarra','falcata','estoque','cutelo'],swv=wkR==='r_espada'?(SWV.includes(o.swordVar)?o.swordVar:SWV[Math.floor(WRN()*SWV.length)%SWV.length]):null;
        if(TWO&&!wkR){const W=P.weapon=mesh();W.solid=true;const wy=v=>WG0[1]+s(v),z0=WG0[2],xy=a=>a.map(([x,y])=>[s(x),wy(y)]);
            const hd=(y0,y1,r,c)=>tube(W,[[0,wy(y0),z0,s(r)],[0,wy(y1),z0,s(r)]],10,()=>c,{});
            const grip=(y0,y1)=>{for(let y=y0;y<y1-.001;y+=.042)tube(W,[[0,wy(y),z0,s(.02)],[0,wy(Math.min(y1,y+.03)),z0,s(.02)]],10,()=>dk,{});};
            const gemS=(c,r)=>[1,-1].forEach(k=>ell(W,[c[0],c[1],c[2]+k*r],s(.014),s(.014),s(.007),GC,.4,{lat:4,lon:8}));
            if(wk==='machado'){hd(-.13,.68,.016,shade(GC,-.45));grip(-.1,.22);ell(W,[0,wy(-.14),z0],s(.025),s(.025),s(.025),met,0,{lat:5,lon:10});
                slab(W,xy([[.012,.47],[.06,.45],[.13,.4],[.19,.385],[.215,.47],[.225,.545],[.215,.62],[.19,.705],[.13,.69],[.06,.64],[.012,.62]]),z0,s(.022),met);
                tube(W,[[.19,.385],[.215,.47],[.225,.545],[.215,.62],[.19,.705]].map(([x,y])=>[s(x)+s(.004),wy(y),z0,s(.007)]),8,()=>mix(met,[1,1,1],.5),{flat:.5});
                slab(W,xy([[-.012,.5],[-.11,.54],[-.012,.59]]),z0,s(.02),metD);box(W,[0,wy(.545),z0],s(.026),s(.09),s(.026),trim);gemS([0,wy(.545),z0],s(.026));WPT.W=[s(.2),wy(.545),z0];}
            else if(wk==='martelo'){hd(-.13,.62,.017,shade(GC,-.45));grip(-.1,.22);ell(W,[0,wy(-.14),z0],s(.025),s(.025),s(.025),met,0,{lat:5,lon:10});
                box(W,[0,wy(.6),z0],s(.16),s(.075),s(.075),met);[-1,1].forEach(k=>box(W,[k*s(.165),wy(.6),z0],s(.014),s(.085),s(.085),metD));box(W,[0,wy(.6),z0],s(.035),s(.082),s(.082),trim);
                tube(W,[[0,wy(.675),z0,s(.022)],[0,wy(.75),z0,s(.003)]],8,()=>metD,{});gemS([0,wy(.6),z0],s(.082));WPT.W=[s(.17),wy(.6),z0];}
            else if(wk==='clava'){hd(-.13,.56,.012,shade(GC,-.45));grip(-.1,.2);ell(W,[0,wy(-.14),z0],s(.022),s(.022),s(.022),met,0,{lat:5,lon:10});
                tube(W,[[0,wy(.2),z0,s(.017)],[0,wy(.215),z0,s(.017)]],10,()=>trim,{});tube(W,[[0,wy(.5),z0,s(.013)],[0,wy(.56),z0,s(.03)]],10,()=>metD,{});
                const bc=[0,wy(.635),z0],br=s(.075);ell(W,bc,br,br,br,shade(GC,-.12),0,{lat:10,lon:16});
                tube(W,Array.from({length:25},(_,i)=>{const a=i/24*TAU;return[bc[0]+Math.cos(a)*br*1.005,bc[1],bc[2]+Math.sin(a)*br*1.005,s(.009)];}),8,()=>trim,{round0:false,round1:false});
                const NS=26;for(let i=0;i<NS;i++){const yy=1-2*(i+.5)/NS,rr=Math.sqrt(1-yy*yy),a=i*2.39996,n=[Math.cos(a)*rr,yy,Math.sin(a)*rr];if(n[1]<-.8)continue;
                    const p=[bc[0]+n[0]*br*.92,bc[1]+n[1]*br*.92,bc[2]+n[2]*br*.92],L=s(.055);tube(W,[[...p,s(.017)],[p[0]+n[0]*L,p[1]+n[1]*L,p[2]+n[2]*L,s(.0015)]],6,()=>mix(met,[1,1,1],.15),{round1:false});}
                gemS([0,wy(.635),z0],br);WPT.W=[0,wy(.635),z0];}
            else{hd(-.12,.12,.018,dk);grip(-.1,.1);ell(W,[0,wy(-.135),z0],s(.026),s(.026),s(.026),met,0,{lat:5,lon:10});box(W,[0,wy(.115),z0],s(.12),s(.016),s(.028),met);[-1,1].forEach(k=>ell(W,[k*s(.125),wy(.115),z0],s(.02),s(.02),s(.02),trim,0,{lat:4,lon:8}));gemS([0,wy(.115),z0],s(.028));
                slab(W,xy([[-.036,.13],[.036,.13],[.032,.78],[0,.88],[-.032,.78]]),z0,s(.016),met);slab(W,xy([[-.009,.17],[.009,.17],[.007,.7],[-.007,.7]]),z0,s(.021),metD);WPT.W=[0,wy(.8),z0];}}
        if(wkR){// ---------------- armas rebeldes forjadas
            const iron=[.5,.52,.56],ironD=[.32,.33,.37],edge=[.8,.82,.86],wood=hex('#7a5232'),woodD=hex('#5a3a22'),lea=hex('#5b3a24'),leaD=hex('#3e2716'),cord=hex('#b8a27a'),rag=hex('#c25b7a'),fth=hex('#e2dccb');
            const WR=rng(seedOf(o.seed??0)*17+3),wv=c=>shade(c,(WR()-.5)*.12);
            if(TWO||ONE||wk==='lanca'){const W=P.weapon=mesh();W.solid=true;const wy=v=>WG0[1]+s(v),z0=WG0[2],xy=a=>a.map(([x,y])=>[s(x),wy(y)]);
                const hd=(y0,y1,r,c)=>tube(W,[[0,wy(y0),z0,s(r)],[0,wy(y1),z0,s(r)]],10,()=>c,{});
                const wrap=(y0,y1,r,c1,c2)=>{let k=0;for(let y=y0;y<y1-.001;y+=.026,k++)tube(W,[[0,wy(y),z0,s(r)],[0,wy(Math.min(y1,y+.022)),z0,s(r)]],10,()=>k%2?c2:c1,{});};
                const ribbon=y=>{tube(W,[[0,wy(y),z0,s(.021)],[0,wy(y+.02),z0,s(.021)]],10,()=>rag,{});[[.03,-.07],[-.025,-.09]].forEach(([dx,dy])=>tube(W,[[0,wy(y+.01),z0+s(.02),s(.007)],[s(dx),wy(y+dy),z0+s(.028),s(.004)]],6,()=>rag,{flat:.5}));};// fita: marca das rebeldes
                const rivet=(x,y,sz)=>[1,-1].forEach(k=>ell(W,[s(x),wy(y),z0+k*s(sz)],s(.008),s(.008),s(.005),edge,0,{lat:3,lon:6}));
                // aleta radial (maça): placa no plano que contém o cabo, girada em torno dele
                const fin=(pts,a,th,col)=>{const m=mesh();slab(m,pts.map(([x,y])=>[s(x),wy(y)]),0,s(th),col);const d=m.data,c=Math.cos(a),sn=Math.sin(a);for(let i=0;i<d.length;i+=10){const x=d[i],z=d[i+2],nx=d[i+3],nz=d[i+5];W.data.push(x*c-z*sn,d[i+1],z0+x*sn+z*c,nx*c-nz*sn,d[i+4],nx*sn+nz*c,d[i+6],d[i+7],d[i+8],d[i+9]);}};
                if(wkR==='r_espada'){// espada de uma mão, forjada; variantes de lâmina e guarda
                    const blade=(pts,col)=>slab(W,xy(pts),z0,s(.011),col||wv(iron)),fuller=(y0,y1,w)=>slab(W,xy([[-w,y0],[w,y0],[w*.8,y1],[-w*.8,y1]]),z0,s(.015),ironD);
                    const grip=(y0,y1,r)=>wrap(y0,y1,r||.017,lea,leaD),pommel=(y,r)=>ell(W,[0,wy(y),z0],s(r||.021),s((r||.021)*.85),s(r||.021),iron,0,{lat:5,lon:10}),guard=(w,h)=>{box(W,[0,wy(.085),z0],s(w),s(h||.012),s(.02),wv(iron));[-1,1].forEach(k=>ell(W,[k*s(w),wy(.082),z0],s(.014),s(.014),s(.014),ironD,0,{lat:4,lon:8}));};
                    const edgeL=pts=>tube(W,pts.map(([x,y])=>[s(x),wy(y),z0,s(.0028)]),5,()=>edge,{flat:.4});
                    if(swv==='reta'){pommel(-.105);grip(-.09,.07);guard(.09);blade([[-.028,.095],[.028,.095],[.024,.5],[0,.57],[-.024,.5]]);fuller(.11,.42,.006);edgeL([[.028,.1],[.024,.5],[0,.57]]);edgeL([[-.028,.1],[-.024,.5],[0,.57]]);WPT.W=[0,wy(.55),z0];}
                    else if(swv==='gladio'){pommel(-.1,.026);grip(-.085,.06,.019);box(W,[0,wy(.075),z0],s(.045),s(.016),s(.024),wv(iron));blade([[-.03,.09],[.03,.09],[.034,.22],[.03,.34],[0,.42],[-.03,.34],[-.034,.22]]);fuller(.1,.3,.005);WPT.W=[0,wy(.41),z0];}
                    else if(swv==='sabre'){pommel(-.1,.017);grip(-.085,.065);tube(W,[[s(.0),wy(.085),z0,s(.008)],[s(.05),wy(.06),z0,s(.007)],[s(.065),wy(-.02),z0,s(.007)],[s(.04),wy(-.095),z0,s(.007)],[0,wy(-.1),z0,s(.007)]],6,()=>ironD,{});guard(.04);
                        const C=[];for(let k=0;k<=10;k++){const u=k/10,y=.095+u*.5,bx=-.06*u*u;C.push([bx,y]);}blade(C.map(([x,y],k)=>[x+.024-.004*k/10,y]).concat(C.slice().reverse().map(([x,y],k)=>[x-.016+(k===0?.03:0),y])).concat([[-.004,.6]]));edgeL(C.map(([x,y])=>[x+.025,y]));WPT.W=[s(-.05),wy(.58),z0];}
                    else if(swv==='cimitarra'){pommel(-.1,.019);grip(-.085,.065);guard(.065,.014);const C=[];for(let k=0;k<=10;k++){const u=k/10;C.push([-.07*u*u,.095+u*.48,.022+.022*Math.sin(u*Math.PI*.9)]);}
                        blade(C.map(([x,y,w])=>[x+w,y]).concat([[-.09,.6]]).concat(C.slice().reverse().map(([x,y])=>[x-.016,y])));edgeL(C.map(([x,y,w])=>[x+w+.002,y]));WPT.W=[s(-.08),wy(.58),z0];}
                    else if(swv==='falcata'){tube(W,[[0,wy(.08),z0,s(.01)],[s(-.03),wy(.02),z0,s(.012)],[s(-.045),wy(-.08),z0,s(.012)],[s(-.02),wy(-.125),z0,s(.014)]],6,()=>wv(iron),{});grip(-.085,.06,.018);
                        blade([[-.02,.085],[.024,.085],[.045,.25],[.05,.4],[.03,.5],[-.01,.55],[-.004,.42],[-.012,.25]]);edgeL([[.024,.09],[.045,.25],[.05,.4],[.03,.5],[-.01,.55]]);WPT.W=[s(.0),wy(.53),z0];}
                    else if(swv==='estoque'){pommel(-.105,.019);grip(-.09,.06,.015);tube(W,Array.from({length:13},(_,k)=>{const a=k/12*TAU;return [s(.045)*Math.cos(a),wy(.075),z0+s(.045)*Math.sin(a),s(.005)];}),6,()=>ironD,{round0:false,round1:false});
                        tube(W,[[s(-.05),wy(.08),z0,s(.006)],[s(.055),wy(.08),z0,s(.006)]],6,()=>iron,{});tube(W,[[0,wy(.075),z0,s(.006)],[s(.045),wy(.02),z0,s(.005)],[s(.03),wy(-.085),z0,s(.005)]],6,()=>iron,{});
                        tube(W,[[0,wy(.085),z0,s(.011)],[0,wy(.45),z0,s(.007)],[0,wy(.68),z0,s(.002)]],6,()=>wv(edge),{round1:false});WPT.W=[0,wy(.67),z0];}
                    else{pommel(-.1,.02);grip(-.085,.06,.019);guard(.05);blade([[-.03,.09],[.03,.09],[.05,.46],[.05,.5],[-.03,.5],[-.03,.3]]);tube(W,[[s(-.012),wy(.48),z0,s(.009)],[s(-.012),wy(.48),z0+s(.001),s(.009)]],6,()=>ironD,{});edgeL([[.03,.09],[.05,.46],[.05,.5]]);WPT.W=[s(.01),wy(.49),z0];}
                    ribbon(.03);}
                else if(wkR==='r_lanca'){hd(-.5,.98,.013,wv(wood));tube(W,[[0,wy(-.53),z0,s(.004)],[0,wy(-.47),z0,s(.016)],[0,wy(-.44),z0,s(.015)]],8,()=>ironD,{});wrap(-.08,.16,.017,cord,shade(cord,-.2));wrap(.86,.95,.016,cord,shade(cord,-.2));
                    tube(W,[[0,wy(.94),z0,s(.019)],[0,wy(1.02),z0,s(.013)]],10,()=>ironD,{});rivet(0,.98,.019);
                    slab(W,xy([[0,1.0],[.042,1.08],[.034,1.18],[0,1.29],[-.034,1.18],[-.042,1.08]]),z0,s(.011),wv(iron));slab(W,xy([[0,1.02],[.008,1.1],[0,1.25],[-.008,1.1]]),z0,s(.016),ironD);ribbon(.8);WPT.W=[0,wy(1.28),z0];WPT.W2=[0,wy(.62),z0];}
                else if(wkR==='r_machado'){hd(-.14,.63,.016,wv(wood));ell(W,[0,wy(-.15),z0],s(.02),s(.02),s(.02),woodD,0,{lat:5,lon:10});wrap(-.12,.2,.019,lea,leaD);
                    slab(W,xy([[.012,.44],[.07,.45],[.12,.41],[.17,.35],[.2,.42],[.207,.53],[.19,.63],[.12,.6],[.06,.58],[.012,.58]]),z0,s(.02),wv(iron));
                    tube(W,[[.17,.35],[.2,.42],[.207,.53],[.19,.63]].map(([x,y])=>[s(x)+s(.004),wy(y),z0,s(.006)]),8,()=>edge,{flat:.5});box(W,[0,wy(.51),z0],s(.024),s(.075),s(.024),ironD);box(W,[-s(.04),wy(.51),z0],s(.02),s(.045),s(.02),ironD);rivet(.05,.51,.011);ribbon(.3);WPT.W=[s(.2),wy(.5),z0];}
                else if(wkR==='r_martelo'){hd(-.14,.64,.017,wv(wood));ell(W,[0,wy(-.15),z0],s(.021),s(.021),s(.021),woodD,0,{lat:5,lon:10});wrap(-.12,.2,.02,lea,leaD);[-1,1].forEach(k=>box(W,[0,wy(.47),z0+k*s(.018)],s(.009),s(.09),s(.004),ironD));
                    box(W,[0,wy(.6),z0],s(.11),s(.055),s(.055),wv(iron));box(W,[s(.12),wy(.6),z0],s(.02),s(.066),s(.066),ironD);tube(W,[[-s(.1),wy(.6),z0,s(.032)],[-s(.25),wy(.57),z0,s(.003)]],8,()=>iron,{round1:false});
                    tube(W,[[0,wy(.65),z0,s(.016)],[0,wy(.74),z0,s(.002)]],8,()=>ironD,{round1:false});rivet(.05,.6,.056);rivet(-.05,.6,.056);ribbon(.3);WPT.W=[s(.14),wy(.6),z0];}
                else{hd(-.12,.5,.016,wv(wood));ell(W,[0,wy(-.13),z0],s(.02),s(.02),s(.02),woodD,0,{lat:5,lon:10});wrap(-.1,.18,.019,lea,leaD);
                    ell(W,[0,wy(.57),z0],s(.042),s(.06),s(.042),wv(iron),0,{lat:8,lon:12});for(let k=0;k<6;k++)fin([[.03,.5],[.068,.52],[.078,.58],[.066,.64],[.03,.655]],k/6*TAU,.012,k%2?iron:ironD);
                    tube(W,[[0,wy(.62),z0,s(.018)],[0,wy(.68),z0,s(.004)]],8,()=>ironD,{round1:false});tube(W,[[0,wy(.46),z0,s(.02)],[0,wy(.49),z0,s(.02)]],10,()=>ironD,{});ribbon(.27);WPT.W=[0,wy(.6),z0];}
                if(ONE){// uma mão: encolhe (machado e maça) e passa a arma para o referencial da mão direita (lâmina para a frente, ao longo de +z)
                    const k=wk==='espada1'?1:.74,F=arm[-1].F,d=W.data,mp=v=>{const rx=v[0]*k,ry=(v[1]-WG0[1])*k,rz=(v[2]-z0)*k;return [F[0]+rx,F[1]-rz,F[2]+ry];};
                    for(let i=0;i<d.length;i+=10){const q=mp([d[i],d[i+1],d[i+2]]),nx=d[i+3],ny=d[i+4],nz=d[i+5];d[i]=q[0];d[i+1]=q[1];d[i+2]=q[2];d[i+3]=nx;d[i+4]=-nz;d[i+5]=ny;}
                    WPT.W=mp(WPT.W);WGX=F.slice();WPIV.weapon=F.slice();WPAR.weapon='foreR';}}
            else if(wkR==='r_escudo'){// escudo redondo de tábuas, aro e umbo de ferro, rebites e alças de couro
                const S=P.shield=mesh(),SF=P.shieldF=mesh();S.solid=SF.solid=true;WPIV.shieldF=SHA;WPAR.shieldF='shield';SHC=[SHA[0]+X(.06),SHA[1],SHA[2]];
                const r=s(.23),th=s(.022),dep=s(.018),NR=6,NA=40,dome=rr=>dep*(1-(rr/r)**2),pt=(a,rr,sd)=>[SHC[0]+dome(rr)+sd*th/2,SHC[1]+Math.cos(a)*rr,SHC[2]+Math.sin(a)*rr];
                const pw=r/2.6,plank=q=>{const k=Math.floor((q[2]-SHC[2]+r)/pw);return shade(k%2?wood:woodD,((k*37)%7-3)*.02);};
                for(let i=0;i<NR;i++)for(let j=0;j<NA;j++){const r0=r*i/NR,r1=r*(i+1)/NR,a0=j/NA*TAU,a1=(j+1)/NA*TAU,q=pt((a0+a1)/2,(r0+r1)/2,1),fc=plank(q);
                    S.quad(pt(a0,r0,1),pt(a0,r1,1),pt(a1,r1,1),pt(a1,r0,1),fc,0);S.quad(pt(a0,r0,-1),pt(a1,r0,-1),pt(a1,r1,-1),pt(a0,r1,-1),shade(fc,-.15),0);}
                for(let k=1;k<5.5;k++){const z=SHC[2]-r+k*pw,h=Math.sqrt(Math.max(0,r*r-(z-SHC[2])**2))*.97;if(h<s(.01))continue;tube(SF,[[SHC[0]+th/2+dep*.5,SHC[1]-h,z,s(.003)],[SHC[0]+th/2+dep,SHC[1],z,s(.003)],[SHC[0]+th/2+dep*.5,SHC[1]+h,z,s(.003)]],5,()=>shade(woodD,-.35),{});}
                tube(SF,Array.from({length:NA+1},(_,i)=>[...pt(i/NA*TAU,r,0),s(.016)]),8,()=>ironD,{round0:false,round1:false,sub:2});
                for(let i=0;i<12;i++){const a=i/12*TAU;ell(SF,pt(a,r*.86,1).map((v,k)=>k?v:v+s(.003)),s(.006),s(.009),s(.009),edge,0,{lat:3,lon:6});}
                ell(SF,[SHC[0]+dep+th/2,SHC[1],SHC[2]],s(.04),s(.06),s(.06),iron,0,{lat:7,lon:12});tube(SF,Array.from({length:25},(_,i)=>{const a=i/24*TAU;return [SHC[0]+dep+th/2,SHC[1]+Math.cos(a)*s(.065),SHC[2]+Math.sin(a)*s(.065),s(.007)];}),6,()=>ironD,{round0:false,round1:false});
                tube(SF,[[SHC[0]+th/2+dep*.6,SHC[1]+r*.55,SHC[2]+r*.2,s(.012)],[SHC[0]+th/2+dep*.8,SHC[1]+r*.35,SHC[2]+r*.42,s(.012)]],6,()=>rag,{flat:.6});// pano rosa amarrado: marca rebelde
                [-1,1].forEach(k=>{const y=SHA[1]+k*s(.04);tube(SF,Array.from({length:17},(_,i)=>{const a=i/16*TAU;return[SHA[0]+Math.cos(a)*X(.06),y,SHA[2]+Math.sin(a)*s(.058),s(.009)];}),6,()=>lea,{round0:false,round1:false});box(SF,[(SHA[0]+SHC[0])/2+X(.01),y,SHA[2]],X(.04),s(.012),s(.026),leaD);});
                WPT.SH=[SHC[0]+dep+th/2+s(.04),SHC[1],SHC[2]];}
            else if(wkR==='r_arco'){// arco na mão esquerda (de lado em repouso, em pé ao atirar), aljava nas costas e flecha encaixada no disparo
                const F=arm[1].F,B=P.bow=mesh(),AN=P.arrowN=mesh(),Q=P.quiver=mesh();B.solid=AN.solid=Q.solid=true;WPIV.bow=F.slice();WPAR.bow='foreL';WPIV.arrowN=F.slice();WPAR.arrowN='foreL';
                const L=s(.4),c=s(.1),bx=F[0]+X(.005),lim=u=>{const a=Math.abs(u);return [bx,F[1]+c*u*u-(a>.82?s(.05)*((a-.82)/.18)**2:0),F[2]+u*L];};
                const U=Array.from({length:21},(_,i)=>i/10-1);tube(B,U.map(u=>[...lim(u),s(.016)*(1-.55*Math.abs(u))+s(.004)]),8,(p,f)=>Math.abs(f-.5)<.08?lea:wv(wood),{sub:2});
                [-1,1].forEach(k=>{const tp=lim(k);ell(B,tp,s(.01),s(.01),s(.01),edge,0,{lat:3,lon:6});});ribbon2:{tube(B,[[bx,F[1]-s(.01),F[2]+s(.07),s(.019)],[bx,F[1],F[2]+s(.085),s(.019)]],8,()=>rag,{});}
                const ty=lim(1)[1],SC=hex('#eae3cf'),BS=P.bstr=mesh();WPIV.bstr=F.slice();WPAR.bstr='foreL';tube(BS,[[bx,ty,lim(-1)[2],s(.0028)],[bx,ty,lim(1)[2],s(.0028)]],5,()=>SC,{});
                const arrow=(m,a,b,r)=>{const d=V3.norm(V3.sub(b,a)),side=V3.norm(V3.cross(d,[1,0,0]));tube(m,[[...a,r],[...V3.add(b,V3.mul(d,-s(.035))),r]],6,()=>wv(wood),{});
                    tube(m,[[...V3.add(b,V3.mul(d,-s(.04))),r*2.6],[...b,r*.3]],6,()=>iron,{round1:false});
                    [0,1,2].forEach(k=>{const an=k/3*TAU,o2=V3.add(V3.mul([1,0,0],Math.cos(an)*s(.016)),V3.mul(side,Math.sin(an)*s(.016)));const p0=V3.add(a,V3.mul(d,s(.015))),p1=V3.add(a,V3.mul(d,s(.07)));m.quad(p0,p1,V3.add(p1,o2),V3.add(p0,V3.add(o2,V3.mul(d,s(-.01)))),k?fth:rag,0);m.quad(V3.add(p0,V3.add(o2,V3.mul(d,s(-.01)))),V3.add(p1,o2),p1,p0,k?fth:rag,0);});};
                const tail=[bx,F[1]+s(.27),F[2]-s(.09)];arrow(AN,tail,[bx,F[1]-s(.3),F[2]],s(.0055));[-1,1].forEach(k=>tube(AN,[[bx,ty,lim(k)[2],s(.0028)],[...tail,s(.0028)]],5,()=>SC,{}));// corda puxada até o queixo
                // aljava de couro presa às costas, na diagonal, com flechas saindo por cima
                const q0=[-X(.07),s(.52),-s(.13)],q1=[X(.08),s(.79),-s(.13)];tube(Q,[[...q0,s(.036)],[...q1,s(.04)]],12,(p,f)=>f>.9||f<.06?leaD:lea,{});
                tube(Q,[[...q1,s(.042)],[...V3.add(q1,V3.mul(V3.norm(V3.sub(q1,q0)),s(.012))),s(.042)]],12,()=>leaD,{});const qd=V3.norm(V3.sub(q1,q0));
                [[-.012,0],[.012,.01],[0,-.014],[.006,.016]].forEach(([dx,dz],i)=>{const a=V3.add(q1,[s(dx),0,s(dz)]),b=V3.add(a,V3.mul(qd,s(.09+.02*(i%2))));const m=mesh();arrow(m,b,V3.add(b,V3.mul(qd,-s(.2))),s(.005));Q.data.push(...m.data);});
                tube(Q,[[...V3.add(q0,[0,s(.03),s(.03)]),s(.008)],[X(.02),s(.66),s(.11),s(.008)],[...V3.add(q1,[-X(.02),-s(.02),s(.03)]),s(.008)]],6,()=>leaD,{});
                WPIV.quiver=[0,s(.66),-s(.1)];WPAR.quiver='body';WPT.W=[bx,F[1]-s(.3),F[2]];}}
        if(wk==='escudo'&&!wkR){// escudo grande, levemente côncavo (abraça a gem) e translúcido; preso no antebraço
            const S=P.shield=mesh(),SF=P.shieldF=mesh();SF.solid=true;WPIV.shieldF=SHA;WPAR.shieldF='shield';SHC=[SHA[0]+X(.06),SHA[1],SHA[2]];
            const r=s(.25),th=s(.014),dep=s(.05),NR=7,NA=40,dome=rr=>dep*(1-(rr/r)**2),pt=(a,rr,sd)=>[SHC[0]+dome(rr)+sd*th/2,SHC[1]+Math.cos(a)*rr,SHC[2]+Math.sin(a)*rr];
            const fc=mix(GC,[1,1,1],.22),bc=shade(GC,-.12);
            for(let i=0;i<NR;i++)for(let j=0;j<NA;j++){const r0=r*i/NR,r1=r*(i+1)/NR,a0=j/NA*TAU,a1=(j+1)/NA*TAU;
                S.quad(pt(a0,r0,1),pt(a0,r1,1),pt(a1,r1,1),pt(a1,r0,1),fc,.12);S.quad(pt(a0,r0,-1),pt(a1,r0,-1),pt(a1,r1,-1),pt(a0,r1,-1),bc,.05);}
            const ring=(rr,sd,rad,col,e)=>tube(SF,Array.from({length:NA+1},(_,i)=>[...pt(i/NA*TAU,rr,sd),rad]),8,()=>col,{round0:false,round1:false,sub:2});
            ring(r,0,s(.016),met);ring(r*.97,1,s(.006),trim);ring(r*.6,1,s(.005),trim);
            // emblema: estrela de 4 pontas seguindo a curva da face
            const SP=[];for(let i=0;i<8;i++){const a=i/8*TAU,rr=(i%2?.16:.5)*r;SP.push([a,rr]);}
            for(let i=0;i<8;i++){const [a0,r0]=SP[i],[a1,r1]=SP[(i+1)%8];SF.tri(pt(0,0,1).map((v,k)=>k?v:v+s(.004)),pt(a0,r0,1).map((v,k)=>k?v:v+s(.004)),pt(a1,r1,1).map((v,k)=>k?v:v+s(.004)),glw,.45);}
            ell(SF,[SHC[0]+dep+th/2+s(.008),SHC[1],SHC[2]],s(.02),s(.035),s(.035),met,0,{lat:5,lon:12});ell(SF,[SHC[0]+dep+th/2+s(.024),SHC[1],SHC[2]],s(.009),s(.015),s(.015),GC,.45,{lat:4,lon:8});
            // braçadeiras que prendem o escudo no antebraço
            [-1,1].forEach(k=>{const y=SHA[1]+k*s(.04);tube(SF,Array.from({length:17},(_,i)=>{const a=i/16*TAU;return[SHA[0]+Math.cos(a)*X(.06),y,SHA[2]+Math.sin(a)*s(.058),s(.008)];}),6,()=>dk,{round0:false,round1:false});
                box(SF,[(SHA[0]+SHC[0]+dep*.3)/2+X(.01),y,SHA[2]],X(.04),s(.012),s(.03),metD);});
            WPT.SH=[SHC[0]+dep+th/2+s(.024),SHC[1],SHC[2]];}
        if(wk==='chicote'){const F=arm[-1].F,N=WN,l=s(.9/WN),z1=F[2]+s(.12),rope=shade(GC,-.35),rope2=shade(GC,-.15);P.whip0=mesh();P.whip0.solid=true;
            tube(P.whip0,[[F[0],F[1],F[2]-s(.04),s(.018)],[F[0],F[1],F[2]+s(.13),s(.015)]],10,()=>dk,{});ell(P.whip0,[F[0],F[1],F[2]-s(.05)],s(.022),s(.022),s(.022),met,0,{lat:5,lon:10});
            [s(.07),s(.125)].forEach(dz=>tube(P.whip0,[[F[0],F[1],F[2]+dz-s(.006),s(.02)],[F[0],F[1],F[2]+dz+s(.006),s(.02)]],10,()=>trim,{}));ell(P.whip0,[F[0],F[1]+s(.019),F[2]+s(.1)],s(.008),s(.006),s(.012),GC,.4,{lat:4,lon:8});
            WPIV.whip0=F.slice();WPAR.whip0='foreR';
            for(let i=1;i<=N;i++){const m=P['whip'+i]=mesh();m.solid=true;const z=z1+(i-1)*l,r0=s(.013)*(1-.7*(i-1)/N),r1=s(.013)*(1-.7*i/N);
                tube(m,[[F[0],F[1],z,r0],[F[0],F[1],z+l+s(.008),r1]],8,(p)=>Math.floor((p[2]-z1)/s(.017))%2?rope:rope2,{sub:3});
                if(i===N){ell(m,[F[0],F[1],z+l+s(.02)],s(.008),s(.008),s(.022),glw,.2,{lat:4,lon:8});WPT.WT=[F[0],F[1],z+l+s(.02)];}
                WPIV['whip'+i]=[F[0],F[1],z];WPAR['whip'+i]=i===1?'whip0':'whip'+(i-1);}}
        const wear=(n,par,pv)=>{const m=P[n]=mesh();WPIV[n]=pv;WPAR[n]=par;return m;};
        if(wk==='manoplas')[-1,1].forEach(sd=>{const a=arm[sd],c=a.ctl,F=a.F,fm=wear(sd<0?'wFR':'wFL',sd<0?'foreR':'foreL',a.E);tube(fm,c.slice(4).map(p=>[p[0],p[1],p[2],p[3]+s(.014)]),14,(p,f)=>f<.15||f>.82?trim:met,{});
            ell(fm,F,X(.05)*1.28,s(.058)*1.2,s(.056)*1.28,met,0,{lat:8,lon:14});tube(fm,[[F[0]-X(.045),F[1]+s(.01),F[2]+s(.062),s(.014)],[F[0]+X(.045),F[1]+s(.01),F[2]+s(.062),s(.014)]],8,()=>trim,{});
            [-1,0,1].forEach(k=>tube(fm,[[F[0]+k*X(.03),F[1]+s(.012),F[2]+s(.07),s(.011)],[F[0]+k*X(.03),F[1]+s(.014),F[2]+s(.1),s(.002)]],6,()=>metD,{round1:false}));
            ell(fm,[F[0]+sd*X(.06),F[1]+s(.01),F[2]],s(.012),s(.014),s(.014),GC,.4,{lat:4,lon:8});});
        if(wk==='socoingles')[-1,1].forEach(sd=>{const F=arm[sd].F,fm=wear(sd<0?'wFR':'wFL',sd<0?'foreR':'foreL',arm[sd].E),zb=F[2]+s(.058);tube(fm,[[F[0]-X(.045),F[1]+s(.006),zb,s(.011)],[F[0]+X(.045),F[1]+s(.006),zb,s(.011)]],8,()=>met,{});
            [-1.5,-.5,.5,1.5].forEach(k=>{ell(fm,[F[0]+k*X(.025),F[1]+s(.006),zb],X(.013),s(.017),s(.017),metD,0,{lat:4,lon:8});tube(fm,[[F[0]+k*X(.025),F[1]+s(.006),zb+s(.012),s(.008)],[F[0]+k*X(.025),F[1]+s(.006),zb+s(.035),s(.0015)]],6,()=>met,{round1:false});});
            ell(fm,[F[0],F[1]-s(.016),zb],X(.012),s(.009),s(.009),GC,.4,{lat:4,lon:8});});
        if(wk==='botas')[-1,1].forEach(sd=>{const x=v=>sd*X(v),Sn=wear(sd<0?'wSR':'wSL',sd<0?'shinR':'shinL',[x(.076),s(.25),0]),Ft=wear(sd<0?'wFtR':'wFtL',sd<0?'footR':'footL',[x(.076),s(.07),0]);
            ell(Sn,[x(.076),s(.165),s(.04)],X(.05),s(.075),s(.024),met,0,{lat:6,lon:12});ell(Sn,[x(.076),s(.248),s(.048)],X(.036),s(.034),s(.028),metD,0,{lat:5,lon:10});ell(Sn,[x(.076),s(.248),s(.075)],s(.011),s(.011),s(.006),GC,.4,{lat:4,lon:8});
            tube(Sn,[[x(.076),s(.1),0,s(.06)],[x(.076),s(.115),0,s(.06)]],14,()=>trim,{});ell(Ft,[x(.076),s(.042),s(.085)],X(.058),s(.042),s(.05),met,0,{lat:6,lon:12});ell(Ft,[x(.076),s(.022),s(.026)],X(.06),s(.024),s(.094),dk,0,{lat:5,lon:12});});
        if(wk==='capacete'){const HW=wear('wHd','head',[0,s(.79),0]);const hc=[hc0[0],hc0[1]+s(.008),hc0[2]-s(.004)],HR=[hrx*1.28,hry*1.2,hrz*1.3],fm=th=>-.23+.355*Math.cos(th),hp2=(th,ph,k)=>[hc[0]+HR[0]*k*Math.cos(ph)*Math.sin(th),hc[1]+HR[1]*k*Math.sin(ph),hc[2]+HR[2]*k*Math.cos(ph)*Math.cos(th)];
            // o cabelo de cima é empurrado para dentro do capacete; o que sai por baixo continua igual
            const D=Hm.data;for(let k=hair0;k<D.length;k+=10){const q=[(D[k]-hc[0])/HR[0],(D[k+1]-hc[1])/HR[1],(D[k+2]-hc[2])/HR[2]],r=Math.hypot(...q);if(r<.94)continue;const th=Math.atan2(q[0],q[2]),ph=Math.asin(Math.max(-1,Math.min(1,q[1]/r)));if(ph<fm(th)-.1)continue;
                const g=.94/r;D[k]=hc[0]+q[0]*g*HR[0];D[k+1]=hc[1]+q[1]*g*HR[1];D[k+2]=hc[2]+q[2]*g*HR[2];}
            const NT=32,NP=8;for(let j=0;j<NT;j++)for(let i=0;i<NP;i++){const t0=j/NT*TAU,t1=(j+1)/NT*TAU,p=(t,ii)=>{const a=fm(t);return a+(Math.PI/2-a)*ii/NP;};HW.quad(hp2(t0,p(t0,i),1),hp2(t1,p(t1,i),1),hp2(t1,p(t1,i+1),1),hp2(t0,p(t0,i+1),1),met,0);}
            tube(HW,Array.from({length:NT+1},(_,j)=>{const t=j/NT*TAU;return [...hp2(t,fm(t),1),s(.008)];}),8,()=>trim,{round0:false,round1:false,sub:1});
            tube(HW,Array.from({length:13},(_,i)=>{const a=fm(0)+.12+(Math.PI-2*(fm(0)+.12)+ .5)*i/12,th=a>Math.PI/2?Math.PI:0,ph=a>Math.PI/2?Math.PI-a:a;return [...hp2(th,ph,1.04),s(.011)];}),8,()=>GC,{});
            const ny=s(.9);box(HW,[0,ny,hz(0,ny)+s(.014)],s(.007),s(.026),s(.006),met);[-1,1].forEach(k=>box(HW,[k*hrx*1.14,s(.885),hc0[2]+s(.012)],s(.006),s(.032),s(.03),metD));
            const gp=hp2(0,fm(0)+.2,1.01);ell(HW,gp,s(.012),s(.012),s(.006),GC,.4,{lat:4,lon:8});}
        const WNAME={r_espada:'Espada rebelde',r_lanca:'Lança rebelde',r_machado:'Machado rebelde',r_martelo:'Martelo de guerra rebelde',r_maca:'Maça rebelde',r_escudo:'Escudo rebelde',r_arco:'Arco e flechas',manoplas:'Manoplas de batalha',socoingles:'Soco inglês duplo',capacete:'Capacete de batalha',botas:'Botas de combate',machado:'Machado de guerra',martelo:'Martelo de guerra',clava:'Clava de guerra',espada:'Espada de duas mãos',escudo:'Escudo',chicote:'Chicote'};
        Object.values(P).forEach(m=>smoothNormals(m,m===Hm?70:48));
        // Spin dash: a quartzo se enrola numa bola da cor do cabelo, com a espiral desenhada nas laterais
        const bR=s(.27),ball=mesh();ball.solid=true;{const NU=40,NV=56,bc=[0,bR,0],ink=c=>shade(c,-.5);
            const BP=(i,j)=>{const u=i/NU*Math.PI,v=j/NV*TAU,su=Math.sin(u);return [bc[0]+Math.cos(u)*bR*.93,bc[1]+su*Math.cos(v)*bR,bc[2]+su*Math.sin(v)*bR];};
            // cor por vértice (linhas contínuas): espiral nas laterais, estrias na faixa de rolagem
            const BC=(i,j)=>{const u=i/NU*Math.PI,v=j/NV,sd=u<Math.PI/2?1:-1,rr=(sd>0?u:Math.PI-u)/(Math.PI/2),arm=rr*1.8+sd*v,k=Math.floor(arm),fr=arm-k,base=hc(k);
                const ln=x=>Math.max(0,1-Math.abs(x)/.12);let d=ln(fr-.5)*(1-Math.max(0,rr-.82)/.18);if(rr<.12)d=Math.max(d,1-rr/.12);
                const st=rr>.85?Math.max(0,1-Math.abs(((v*12+rr*1.5)%1)-.5)/.07)*.5:0;return mix(shade(base,.1*Math.sin(fr*Math.PI)),ink(base),Math.max(d,st));};
            const vt=(a,b,c,ca,cb,cc)=>{ball.tri(a,b,c,ca,.06);const D=ball.data,n=D.length;[ca,cb,cc].forEach((q,r)=>{D[n-24+r*10]=q[0];D[n-23+r*10]=q[1];D[n-22+r*10]=q[2];});};
            for(let i=0;i<NU;i++)for(let j=0;j<NV;j++){const a=BP(i,j),b=BP(i,j+1),c=BP(i+1,j+1),d=BP(i+1,j),ca=BC(i,j),cb=BC(i,j+1),cc=BC(i+1,j+1),cd=BC(i+1,j);
                if(i<NU-1)vt(a,c,d,ca,cc,cd);if(i>0)vt(a,b,c,ca,cb,cc);}
            smoothNormals(ball,80);P.ball=ball;}
        const piv={foreL:arm[1].E,foreR:arm[-1].E,weapon:WG0,shield:SHA,...WPIV,hips:[0,s(.5),0],body:[0,s(.555),0],head:[0,s(.79),0],legL:[X(.062),s(.46),0],legR:[-X(.062),s(.46),0],shinL:leg[1].K,shinR:leg[-1].K,footL:leg[1].A,footR:leg[-1].A,armL:arm[1].S.slice(),armR:arm[-1].S.slice(),ball:[0,bR,0]};
        const par={foreL:'armL',foreR:'armR',weapon:'body',shield:'foreL',...WPAR,hips:null,body:'hips',head:'body',legL:'hips',legR:'hips',shinL:'legL',shinR:'legR',footL:'shinL',footR:'shinR',armL:'body',armR:'body',ball:null};
        const parts={};Object.keys(P).forEach(n=>parts[n]={data:P[n].data,pivot:piv[n],parent:par[n],stones:P[n].stones||[]});
        // invocação: peças da arma e o ponto (em repouso) de onde cada uma se forma
        const SUM=[];if(P.weapon)SUM.push(['weapon',WGX]);if(P.shield){SUM.push(['shield',SHC]);SUM.push(['shieldF',SHC]);}
        if(P.bow){SUM.push(['bow',arm[1].F]);SUM.push(['bstr',arm[1].F]);SUM.push(['arrowN',arm[1].F]);}if(P.whip0)Object.keys(P).filter(n=>/^whip\d+$/.test(n)).forEach(n=>SUM.push([n,arm[-1].F]));
        [['wFL',arm[1].F],['wFR',arm[-1].F],['wSL',[X(.076),s(.17),s(.04)]],['wSR',[-X(.076),s(.17),s(.04)]],['wFtL',[X(.076),s(.04),s(.06)]],['wFtR',[-X(.076),s(.04),s(.06)]],['wHd',hc0]].forEach(([n,a])=>{if(P[n])SUM.push([n,a]);});
        let GSP=null;Object.keys(parts).some(n=>{const st=parts[n].stones[0];if(st){GSP=[n,st.p.slice(),st.n.slice()];return true;}return false;});
        if(parts.shield){parts.shield.alpha=.5;const c4=arm[1].ctl[4],c6=arm[1].ctl[6],d=[c6[0]-c4[0],c6[1]-c4[1],c6[2]-c4[2]],l=Math.hypot(...d);parts.shield.axis=d.map(v=>v/l);}
        const RG={caste:cid,style:'quartz',hip:ag,smoke:hex(V.skin),H,variant:vk,variantName:V.n,hair:hsK+(fr!=='nenhuma'?' · franja '+fr:'')+(mkT?' · '+mkT:''),outfit,weapon:wk,weaponName:(WNAME[wkR||wk]||'')+(swv?' · '+{reta:'reta',gladio:'gládio',sabre:'sabre',cimitarra:'cimitarra',falcata:'falcata',estoque:'estoque',cutelo:'cutelo'}[swv]:''),forged:!!wkR,weaponKind:wkR||wk,wReach:wkR==='r_lanca'?1.12:1,swordVar:swv,wG0:WGX,shieldC:SHC,summon:SUM,gemSpot:GSP,wpt:WPT,armRest:{L:{S:arm[1].S,E:arm[1].E,F:arm[1].F},R:{S:arm[-1].S,E:arm[-1].E,F:arm[-1].F}},boost:{fist:wk==='manoplas'?1.6:wk==='socoingles'?1.45:1,foot:wk==='botas'?1.6:1,head:wk==='capacete'?1.6:1},gemAt,gemSide:sd,legLen:s(.45),armLen:s(.38),parts,ball:{R:bR,col:hairC.slice()},fist:{L:arm[1].F.slice(),R:arm[-1].F.slice()},gemCol:hex(V.gem),pts:{L:['foreL',arm[1].F.slice()],R:['foreR',arm[-1].F.slice()],W:['weapon',WPT.W||WG0],...(WPT.W2?{W2:['weapon',WPT.W2]}:{}),SH:['shield',WPT.SH||SHA],WT:['whip'+WN,WPT.WT||arm[-1].F],FL:['footL',[X(.076),s(.03),s(.11)]],FR:['footR',[-X(.076),s(.03),s(.11)]],H:['head',[0,s(.895),s(.085)]],C:['body',[0,s(.66),s(.1)]],BALL:['ball',[0,bR,0]]},anch:[['body',[0,s(.68),0]],['body',[0,s(.6),0]],['hips',[0,s(.48),0]],['head',[0,s(.9),0]],['armL',arm[1].ctl[3].slice(0,3)],['armR',arm[-1].ctl[3].slice(0,3)],['foreL',arm[1].F.slice()],['foreR',arm[-1].F.slice()],['legL',[X(.07),s(.35),0]],['legR',[-X(.07),s(.35),0]],['shinL',[X(.076),s(.16),0]],['shinR',[-X(.076),s(.16),0]]],clips:(ONE?['idle','walk','slash1','chop1'].concat(wk==='espada1'?['stab1']:[],['kick','stomp','headbutt','dodge','powerup']):wk==='lanca'?['idle','walk','thrust','kick','stomp','headbutt','dodge','powerup']:TWO?['idle','walk','swingH','swingV','slam','chargeH','kick','headbutt','dodge','powerup']:wk==='escudo'?['idle','walk','block','shieldbash','shieldthrow','attack','kick','leappunch','stomp','dodge','powerup']:wk==='chicote'?['idle','walk','whipH','whipV','whipBind','kick','leappunch','stomp','dodge','powerup']:wk==='arco'?['idle','walk','shoot','attack','kick','stomp','dodge','powerup']:['idle','walk','attack','runpunch','leappunch','kick','flykick','stomp','headbutt','dodge','slide','powerup'].concat(ag?[]:['spindash'])).concat(wk&&!wkR?['summon']:[],['hurt','hurtHeavy','bound','clash','stun'])};
        if(HB.acc)RG.hair+=' · '+HB.acc;if(rb&&!wk)RG.clips=FU?['idle','walk','megapunch','runpunch','megastomp','heat','dodge','slide','hurt','hurtHeavy','bound','clash','stun']:['idle','walk','attack','runpunch','flykick','grab','heat','dodge','slide','hurt','hurtHeavy','bound','clash','stun'];
        if(FU){RG.variantName=FUSE_N[FU.length];RG.fusion=FU.length;RG.fuseSrc=FU.map((c,j)=>({caste:'ruby',seed:c.seed??(seedOf(o.seed??0)*7+j*13+1),variant:c.variant,gemAt:c.gemAt,gemSide:c.gemSide,height:c.H,diamondColor:o.diamondColor}));RG.hair='quadrado · fusão de '+FU.length;}if(OC)RG.off=OC;return offify(rb?rubyfy(RG,P):RG,P,OC);
    }
    // Pose de um rig num instante: {parte:{rx,ry,rz,t:[dx,dy,dz]}} (rotações em torno do pivô da parte).
    // Golpes do Topázio (pesado e lento, mas aguenta pancada): soco, pancada dupla, investida de ombro e abraço que prende.
    const TZP={
        tzpunch(P,t,o,{pul,PT,H,place}){const T=PT(t,PER.tzpunch),k=pul(T,.12,.4,.55,1.05);place(P,0,(o.dash||H)*.5*k);P.armR={rx:-1.55*k,rz:-.1*k};P.armL={rx:-.35*k,rz:.1*k};P.body={rx:.14*k,ry:-.3*k};P.head={ry:.2*k};P.legL={rx:-.25*k};P.legR={rx:.15*k};},
        tzsmash(P,t,o,{ez,L,H,place,PT}){const T=PT(t,PER.tzsmash);let a,ln;if(T<.5){const e=ez(T/.5);a=-2.9*e;ln=-.15*e;}else if(T<.66){const e=(T-.5)/.16;a=-2.9+2.4*e*e;ln=-.15+.55*e;}else if(T<1.3){a=-.5;ln=.4;}else{const e=ez((T-1.3)/.6);a=-.5*(1-e);ln=.4*(1-e);}
            const st=T<1.3?ez(T/.4):1-ez((T-1.3)/.6),dip=-L*(1-Math.cos(.4*st))*.9;P.armR={rx:a,rz:-.32*st};P.armL={rx:a,rz:.32*st};P.body={rx:ln,t:[0,dip,0]};P.head={rx:-ln*.4};P.legL={rx:-.35*st};P.legR={rx:.28*st};place(P,0,(o.dash||H)*ez((T-.3)/.3)*(T<1.3?1:1-ez((T-1.3)/.6)));},
        tzcharge(P,t,o,{ez,L,H,place,PT}){const T=PT(t,PER.tzcharge),run=ez((T-.15)/.5),back=T>1.2?ez((T-1.2)/.8):0,k=Math.min(ez(T/.2),1-back),sw=Math.sin(T*16)*.55*k*(T<.8?1:0);
            P.body={rx:.45*k,ry:.45*k};P.head={rx:-.3*k};P.armR={rx:-.2*k};P.armL={rx:.35*k,rz:.15*k};P.legL={rx:sw-.2*k};P.legR={rx:-sw+.1*k};place(P,-L*.06*k,(o.dash||H)*run*(1-back));},
        tzhug(P,t,o,{ez,L,H,place,PT}){const T=PT(t,PER.tzhug),op=ez(T/.3)*(T<.5?1:0),cl=T>=.5?ez((T-.5)/.12):0,back=T>1.9?ez((T-1.9)/.6):0,k=Math.max(op,cl)*(1-back),lu=ez((T-.2)/.3)*(1-back),sq=T>.6&&T<1.9?Math.sin(T*22)*.05:0;
            P.armR={rx:-1.35*k,rz:(-.9*op+.35*cl)*(1-back)+sq};P.armL={rx:-1.35*k,rz:(.9*op-.35*cl)*(1-back)-sq};P.body={rx:.2*k-.15*cl*(1-back)};P.head={rx:-.15*k};P.legL={rx:-.3*lu};P.legR={rx:.2*lu};place(P,L*.03*cl*(1-back),(o.dash||H)*.55*lu);},
        hurt(P,t,o,{pul}){const k=pul(t,0,.12,.3,1);P.body={rx:-.25*k};P.head={rx:-.25*k};P.armL={rx:.3*k,rz:.2*k};P.armR={rx:.3*k,rz:-.2*k};},
        hurtHeavy(P,t,o,{pul}){const k=pul(t,0,.15,.5,1.4);P.body={rx:-.5*k};P.head={rx:-.35*k};P.armL={rx:.6*k,rz:.45*k};P.armR={rx:.6*k,rz:-.45*k};P.legL={rx:-.3*k};},
        stun(P,t){const w=Math.sin(t*3.1);P.body={rz:w*.09,rx:.12};P.head={rx:.35,rz:-w*.15};P.armL={rx:.15,rz:.05};P.armR={rx:.15,rz:-.05};},
        bound(P,t){const w=Math.sin(t*14)*.06;P.body={rz:w,rx:-.05};P.armL={rz:-.08};P.armR={rz:.08};P.head={rz:-w*1.5};},
        clash(P,t,o,{pul}){const k=pul(t,0,.1,.25,.8);P.armR={rx:.4*k};P.body={rx:-.15*k};}};
    TZP.flinch=TZP.hurt;TZP.flinchHeavy=TZP.hurtHeavy;
    // ---- peso nos golpes (todas as gems): a partir dos instantes de acerto (HITS) cada golpe ganha preparação (o quadril gira
    // para trás e o tronco recua), rotação da cintura que puxa o braço, passo à frente, joelhos que cedem no impacto e o tronco que
    // segue o movimento e volta como mola (o quadril lidera, o tronco vem atrás, a cabeça segura o alvo).
    // o.loco={clip,t,freq,w}: golpe em movimento — as pernas (e o balanço do quadril) vêm do ciclo de corrida/caminhada.
    const NOWEIGHT=new Set(['zrExplain','zrPresent','zrObject','zrPonder','zrShock','zrRead','zrPace','zrWalkRead','flee','lpOrb','lpDisc','lpWave','lpFlyBack','idle','walk','run','hurt','hurtHeavy','bound','clash','stun','dodge','block','flinch','flinchHeavy','panic','inspect','gesture','wave','land','pyCmd','hsCmd','dmShot','dmCharge','dmBlast','dmScreens','dmCall','hsLunge','hsCut','hsRiposte','hsDash','salute','screen','powerup','summon','heat','metalpull','icewall','vision','dance','ball','grace','bow','workhammer','workscrew','worksaw']);
    // mistura de poses (transição): números são interpolados; matrizes prontas (W/L/aim) ficam com a pose nova
    function blendPose(A,B,k){if(k>=1)return B;const Q={};for(const n of new Set(Object.keys(A).concat(Object.keys(B)))){const a=A[n]||{},b=B[n]||{};if(b.W||b.L||b.aim||a.W||a.L||a.aim){Q[n]=b;continue;}const q={};
            for(const kk of new Set(Object.keys(a).concat(Object.keys(b)))){const d0=kk==='s'?1:0,va=a[kk],vb=b[kk];if(kk==='t'){const ta=va||[0,0,0],tb=vb||[0,0,0];q.t=[0,1,2].map(i=>ta[i]+(tb[i]-ta[i])*k);}
                else if(typeof (vb??va)==='number'){const x=va==null?d0:va,y=vb==null?d0:vb;q[kk]=x+(y-x)*k;}else q[kk]=vb!==undefined?vb:va;}Q[n]=q;}return Q;}
    // Losango da autoridade Diamante (saudação e posição de baile): as mãos se unem diante do peito formando o losango, cotovelos abertos.
    // Vale para qualquer gem com braço (armL/armR, com ou sem antebraço): cinemática inversa de dois ossos no espaço de repouso do rig,
    // com o comprimento real do braço e do antebraço (até a ponta da mão); o resultado vira 'aim' das partes, misturado por k (0..1).
    function diamondArms(rig){if(rig._dA!==undefined)return rig._dA;let R=null;try{const P=rig.parts,H=rig.H||1.8,sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],len=v=>Math.hypot(v[0],v[1],v[2]),nrm=v=>{const l=len(v)||1;return v.map(x=>x/l);},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
        const far=(n,from)=>{const d=P[n]&&P[n].data;let best=null,bd=-1;if(!d)return null;for(let i=0;i<d.length;i+=10){const q=[d[i],d[i+1],d[i+2]],l=len(sub(q,from));if(l>bd){bd=l;best=q;}}return best;};
        R={};['L','R'].forEach(sd=>{const A=P['arm'+sd];if(!A)return;const Sh=A.pivot,sg=Math.sign(Sh[0])||(sd==='L'?1:-1),F=P['fore'+sd];
            const T=[sg*.035*H,Sh[1]-.1*H,Sh[2]+.17*H];
            if(!F){const tip=far('arm'+sd,Sh);if(!tip)return;R[sd]={u:{ax:nrm(sub(tip,Sh)),n:nrm(sub(T,Sh))}};return;}
            const E0=F.pivot,tip=far('fore'+sd,E0);if(!tip)return;const a=len(sub(E0,Sh)),f=len(sub(tip,E0))*.9;
            const D=sub(T,Sh),d=Math.min(len(D),(a+f)*.985),u=nrm(D),ca=Math.max(-1,Math.min(1,(a*a+d*d-f*f)/(2*a*d))),sa=Math.sqrt(1-ca*ca);
            let pl=[sg,-.35,-.1];const pu=dot(pl,u);pl=nrm([pl[0]-pu*u[0],pl[1]-pu*u[1],pl[2]-pu*u[2]]);
            const E=[Sh[0]+u[0]*a*ca+pl[0]*a*sa,Sh[1]+u[1]*a*ca+pl[1]*a*sa,Sh[2]+u[2]*a*ca+pl[2]*a*sa],Tt=[Sh[0]+u[0]*d,Sh[1]+u[1]*d,Sh[2]+u[2]*d];
            R[sd]={u:{ax:nrm(sub(E0,Sh)),n:nrm(sub(E,Sh))},f:{ax:nrm(sub(tip,E0)),n:nrm(sub(Tt,E))}};});}catch(e){R=null;}
        Object.defineProperty(rig,'_dA',{value:R,enumerable:false,configurable:true});return R;}
    function applyDiamondArms(rig,P,k){const R=diamondArms(rig);if(!R||!(k>0))return P;P=Object.assign({},P);
        for(const sd in R){const r=R[sd];P["arm"+sd]=Object.assign({},P["arm"+sd]||{},{W:null,dir:{ax:r.u.ax,n:r.u.n,k}});if(r.f)P["fore"+sd]=Object.assign({},P["fore"+sd]||{},{W:null,dir:{ax:r.f.ax,n:r.f.n,k}});}return P;}
    function poseOf(rig,clip,t,o){o=o||{};if(o.dArms>0){const o2=Object.assign({},o);delete o2.dArms;return applyDiamondArms(rig,poseOf(rig,clip,t,o2),Math.min(1,o.dArms));}
        if(o.xfrom&&o.xk<1){const o2=Object.assign({},o);delete o2.xfrom;return blendPose(o.xfrom,poseOf(rig,clip,t,o2),o.xk);}let P=poseOfBase(rig,clip,t,o);if(o.rawPose||o.noWeight)return P;
        const lo=o.loco,qz=!!(rig.parts&&rig.parts.shinL&&rig.parts.hips);
        if(!NOWEIGHT.has(clip)&&HITS[clip]&&(o.period||PER[clip]))P=weightLayer(rig,clip,t,o,P,qz);
        if(lo&&lo.w>0&&qz&&clip!==lo.clip&&!/^(walk|run|idle)$/.test(clip))P=locoBlend(rig,P,poseOfBase(rig,lo.clip,lo.t,{freq:lo.freq}),Math.min(1,lo.w));
        return P;}
    function weightLayer(rig,clip,t,o,P,qz){let L;const HC=rig._hitsC||(Object.defineProperty(rig,'_hitsC',{value:{},enumerable:false}),rig._hitsC);if(!(clip in HC)){HC[clip]=[];try{HC[clip]=HITS[clip](rig)||[];}catch(e){HC[clip]=[];}}L=HC[clip];if(!L.length)return P;const per=o.period||PER[clip],T=PT0(t,per),H=rig.H;
        const f=u=>u<-.36?0:u<-.08?-ez0((u+.36)/.28):u<.08?-1+2*ez0((u+.08)/.16):Math.exp(-(u-.08)/.24),imp=u=>Math.exp(-Math.pow((u-.03)/.13,2)),stp=u=>ez0((u+.22)/.24)*Math.exp(-Math.max(0,u-.12)/.45);
        let tw=0,twB=0,lean=0,cr=0,st=0,sx=0;const seen=[];
        L.forEach(h=>{const th=h[0];if(seen.some(x=>Math.abs(x-th)<.12))return;seen.push(th);const u=T-th,v=u-per*Math.round(u/per),k=String(h[1]||''),sd=/L/.test(k)&&!/R/.test(k)?1:-1,kick=/F|foot/i.test(k);
            const fd=1-ez0((Math.abs(v)-(per*.5-.24))/.22),a=Math.min(1.3,h[2]||1)*fd;/* some antes da virada do ciclo (sem salto) */tw+=sd*f(v)*(kick?.4:1)*a;twB+=sd*f(v-.05)*(kick?.4:1)*a;lean+=.9*imp(v)*a-(v<0&&v>-.36?.45*ez0((v+.36)/.28):0);cr+=imp(v)*a+.35*stp(v)*fd;st+=stp(v)*a;sx+=sd*stp(v)*fd;});
        tw=Math.max(-1.4,Math.min(1.4,tw));twB=Math.max(-1.4,Math.min(1.4,twB));lean=Math.max(-.6,Math.min(1.2,lean));cr=Math.min(1.3,cr);st=Math.min(1.2,st);
        const add=(n,k,v)=>{const q=P[n]=Object.assign({},P[n]||{});q[k]=(q[k]||0)+v;};
        if(qz){add('hips','ry',.2*tw);add('body','ry',.16*twB);add('head','ry',-.14*twB);add('body','rx',.13*lean);add('head','rx',-.07*lean);add('body','rz',-.04*tw);
            const q=.16*cr;['L','R'].forEach(sd=>{add('leg'+sd,'rx',-q);add('shin'+sd,'rx',2*q);add('foot'+sd,'rx',-q);});
            const lr=ez0(.5+sx*1.5);/* perna da frente: troca suave de lado (sem estalo quando o lado do golpe muda) */add('legR','rx',st*(-.16*lr+.1*(1-lr)));add('footR','rx',st*(.16*lr-.1*(1-lr)));add('legL','rx',st*(-.16*(1-lr)+.1*lr));add('footL','rx',st*(.16*(1-lr)-.1*lr));
            const h=P.hips=Object.assign({},P.hips||{}),t0=(h.t||[0,0,0]).slice(),LL=rig.LL||{Lt:.215,Ls:.175};t0[1]-=H*(LL.Lt+LL.Ls)*(1-Math.cos(q))*.9+H*.008*st;t0[2]+=H*.045*st;t0[0]+=H*.012*(2*lr-1)*st;h.t=t0;}
        else{// esqueleto simples (Topázio): tronco gira e afunda, pernas abrem num passo
            add('body','ry',.18*tw);add('head','ry',-.12*tw);const b=P.body=Object.assign({},P.body||{}),t0=(b.t||[0,0,0]).slice();t0[1]-=H*.02*cr;t0[2]+=H*.03*st;b.t=t0;add('legL','rx',-.18*st);add('legR','rx',.12*st);}
        return P;}
    function locoBlend(rig,P,L,w){const lerp=(a,b)=>a+(b-a)*w;
        ['legL','legR','shinL','shinR','footL','footR'].forEach(n=>{if(!L[n])return;const a=P[n]||{},b=L[n],q=Object.assign({},a);['rx','ry','rz'].forEach(k=>{if(a[k]!=null||b[k]!=null)q[k]=lerp(a[k]||0,b[k]||0);});P[n]=q;});
        const ha=P.hips||{},hb=L.hips||{},ta=ha.t||[0,0,0],tb=hb.t||[0,0,0];P.hips=Object.assign({},ha,{t:[lerp(ta[0],tb[0]),lerp(ta[1],tb[1]),ta[2]],rz:(ha.rz||0)+(hb.rz||0)*w,ry:(ha.ry||0)+(hb.ry||0)*.5*w,rx:(ha.rx||0)+(hb.rx||0)*.6*w});
        if(L.body)P.body=Object.assign({},P.body||{},{rx:((P.body&&P.body.rx)||0)+(L.body.rx||0)*.5*w});return P;}
    // Obsidianas: erupção (comum), estacas, muralha e punho gelado (Floco de Neve) — quadros-chave sobre a base de quartzo
    const OBK=(()=>{const N={armL:{rx:.1,rz:.42},foreL:{rx:-.3},armR:{rx:.1,rz:-.42},foreR:{rx:-.3},body:{},head:{}},m=(L,R,x)=>Object.assign({armL:L[0],foreL:L[1],armR:{rx:R[0].rx,rz:-(R[0].rz||0),ry:-(R[0].ry||0)},foreR:R[1]},x||{});
        const up=m([{rx:-2.7,rz:.55},{rx:-.15}],[{rx:-2.7,rz:.55},{rx:-.15}],{body:{rx:-.18},head:{rx:-.3},dy:-.01}),
            slam={armR:{rx:-.55,rz:-.1},foreR:{rx:-.1},armL:{rx:.3,rz:.6},foreL:{rx:-.6},body:{rx:.55,ry:-.1},head:{rx:-.25},dy:.12},
            open=m([{rx:-1.5,rz:.95},{rx:-.1}],[{rx:-1.5,rz:.95},{rx:-.1}],{body:{rx:-.08},head:{rx:-.1}});
        return {obErupt:[[0,N],[.45,m([{rx:.5,rz:.25},{rx:-.9}],[{rx:.5,rz:.25},{rx:-.9}],{body:{rx:.32},head:{rx:.15},dy:.07})],[.62,up],[1.5,up],[2.2,N]],
            sfSpikes:[[0,N],[.35,{armR:{rx:-2.5,rz:-.3},foreR:{rx:-.4},armL:{rx:.2,rz:.5},foreL:{rx:-.5},body:{rx:-.1,ry:.25},head:{rx:-.1},dy:.02}],[.52,slam],[1.3,slam],[2.1,N]],
            sfWall:[[0,N],[.4,m([{rx:-.6,rz:-.6},{rx:-1.6}],[{rx:-.6,rz:-.6},{rx:-1.6}],{body:{rx:.2},dy:.05})],[.7,open],[1.3,open],[1.8,N]]};})();
    function obsPose(rig,clip,t,o){o=o||{};if(clip==='sfFist')return quartzPose(rig,'runpunch',t,o);if(!OBK[clip])return quartzPose(rig,clip,t,o);
        const P=quartzPose(rig,'idle',t,o),K=OBK[clip],T=PT0(t,o.period||PER[clip]),H=rig.H;let i=0;while(i<K.length-2&&T>K[i+1][0])i++;const [ta,A]=K[i],[tb,B]=K[i+1],k=ez0((T-ta)/(tb-ta));
        ['armL','foreL','armR','foreR','body','head'].forEach(n=>{const a=A[n]||{},b=B[n]||{},q={};['rx','ry','rz'].forEach(c=>{q[c]=(a[c]||0)+((b[c]||0)-(a[c]||0))*k;});P[n]=Object.assign({},P[n]||{},q);});
        const dy=(A.dy||0)+((B.dy||0)-(A.dy||0))*k;if(dy>0){P.legL=Object.assign({},P.legL,{rx:-3*dy});P.legR=Object.assign({},P.legR,{rx:-3*dy});P.shinL=Object.assign({},P.shinL,{rx:6*dy});P.shinR=Object.assign({},P.shinR,{rx:6*dy});P.footL=Object.assign({},P.footL,{rx:-3*dy});P.footR=Object.assign({},P.footR,{rx:-3*dy});}
        const h=P.hips||{},t0=h.t||[0,0,0];P.hips=Object.assign({},h,{t:[t0[0],t0[1]-H*Math.max(-.02,dy)*.55,t0[2]]});return P;}
    // inércia nas trocas de fase: as animações são montadas em fases (corrida → derrapagem → volta...) e algumas
    // grandezas mudam de repente na fronteira (pé ou mão "teleporta" num quadro). Os instantes de salto de cada animação
    // são achados uma vez (amostragem a 240 Hz) e, logo depois de cada um, a diferença é somada à pose e se dissolve em 0,18 s.
    const JLOOP=new Set(['idle','walk','run','flee','stun','bound','fly','flyMove','heat','block','dance','ball','vision','spindash']),JWIN=.18,JF=['rx','ry','rz','tw'];
    function jumpsOf(rig,clip){const C=rig._jmp||(Object.defineProperty(rig,'_jmp',{value:{},enumerable:false}),rig._jmp);if(C[clip])return C[clip];C[clip]=[];
        const per=PER[clip]||clipLen(clip),dt=1/240,J=[],m=[];let prev=null;
        // métrica por amostra: maior mudança de ângulo (rad) ou de deslocamento (em alturas×5) entre amostras vizinhas
        try{for(let t=0;t<per;t+=dt){const P=poseOfBase0(rig,clip,t,{duel:1,_nj:1});let mx=0;if(prev){for(const n in P){const a=P[n],b=prev[n];if(!a||!b||a.W||b.W||a.aim||a.L||b.L)continue;
                for(const k of JF)mx=Math.max(mx,Math.abs((a[k]||0)-(b[k]||0)));if(a.t||b.t){const ta=a.t||[0,0,0],tb=b.t||[0,0,0];mx=Math.max(mx,Math.hypot(ta[0]-tb[0],ta[1]-tb[1],ta[2]-tb[2])/rig.H*5);}}}
            m.push([t,mx]);prev=P;}}catch(e){}
        // salto = pico isolado: bem maior que o movimento logo antes e logo depois (movimento rápido de verdade não é pico)
        for(let i=2;i<m.length-2;i++){const v=m[i][1],nb=Math.max(m[i-2][1],m[i-1][1],m[i+1][1],m[i+2][1]);if(v>.04&&v>nb*4&&(!J.length||m[i][0]-J[J.length-1]>.03))J.push(m[i][0]-dt/2);}
        return C[clip]=J;}
    function poseOfBase(rig,clip,t,o){o=o||{};const P=poseOfBase0(rig,clip,t,o);if(o.rawPose||o._nj||JLOOP.has(clip)||!rig.parts||!rig.parts.hips)return P;
        const J=jumpsOf(rig,clip);if(!J.length)return P;const per0=PER[clip]||clipLen(clip),per=o.period||per0,k=per/per0,tm=((t%per)+per)%per;let Q=null;
        for(const tj of J){const u=tm-tj*k;if(u<0||u>=JWIN)continue;const o2=Object.assign({},o,{_nj:1}),A=poseOfBase0(rig,clip,t-u-.003*k,o2),B=poseOfBase0(rig,clip,t-u+.003*k,o2),f=1-ez0(u/JWIN);
            Q=Q||Object.assign({},P);for(const n in A){const a=A[n],b=B[n];if(!a||!b||a.W||b.W||a.aim||a.L||b.L)continue;const q=Q[n]=Object.assign({},Q[n]||{});
                for(const kk of JF){const d=(a[kk]||0)-(b[kk]||0);if(d)q[kk]=(q[kk]||0)+d*f;}
                if(a.t||b.t){const ta=a.t||[0,0,0],tb=b.t||[0,0,0],t0=q.t||[0,0,0];q.t=[t0[0]+(ta[0]-tb[0])*f,t0[1]+(ta[1]-tb[1])*f,t0[2]+(ta[2]-tb[2])*f];}}}
        return Q||P;}
    function poseOfBase0(rig,clip,t,o){o=o||{};if(o.rawPose)return o.rawPose;if(rig.dia3d)return diaPose(rig,clip,t,o);if(rig.diaUni){const q=diaUniPose(rig,clip,t,o);if(q)return q;}if(rig.bisDir)return bisPose(rig,clip,t,o);if(rig.aqua)return aquaPose(rig,clip,t,o);if(rig.lapis)return lapisPose(rig,clip,t,o);if(rig.pearl)return pearlPose(rig,clip,t,o);if(rig.morg)return morgPose(rig,clip,t,o);if(rig.pyro)return pyroPose(rig,clip,t,o);if(rig.peri)return periPose(rig,clip,t,o);if(rig.sapReb)return sapRebPose(rig,clip,t,o);if(rig.zircon)return zirPose(rig,clip,t,o);if(rig.obsidian)return obsPose(rig,clip,t,o);if(rig.style==='quartz')return quartzPose(rig,clip,t,o);if(rig.style==='sapphire')return sapPose(rig,clip,t,o);if(rig.style==='jade')return jadePose(rig,clip,t,o);const P={},L=rig.legLen||rig.H*.3,H=rig.H;
        const ez=x=>x<0?0:x>1?1:x*x*(3-2*x),PT=(t,per)=>((t%per)+per)%per,pul=(T,a,b,c,d)=>T<a?0:T<b?1-Math.pow(1-(T-a)/(b-a),2):T<c?1:T<d?1-ez((T-c)/(d-c)):0;
        const place=(P,y,z)=>['body','legL','legR'].forEach(n=>{const q=P[n]=P[n]||{},t0=q.t||[0,0,0];q.t=[t0[0],t0[1]+y,t0[2]+z];});
        if(clip==='walk'){const f=o.freq||1.05,ph=t*TAU*f,a=Math.sin(ph)*.42,dip=-L*(1-Math.cos(Math.abs(a)))*.92;
            P.legL={rx:a};P.legR={rx:-a};P.armL={rx:-a*(rig.hip?.12:.85),rz:-.04};P.armR={rx:rig.style==='quartz'?a*.85:a*.18,rz:rig.style==='quartz'?.04:0};P.body={rz:Math.sin(ph)*.035,rx:.05,t:[0,dip,0]};P.head={ry:-Math.sin(ph)*.05};P.root={t:[0,0,0]};}
        else if(clip==='attack'){// golpe de cima para baixo: prepara (0–.38), desce (.38–.52), segura, volta
            const per=o.period||1.5,ph=((t%per)+per)%per/per,ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
            let a,lean;if(ph<.38){const e=ease(ph/.38);a=-2.5*e;lean=-.12*e;}else if(ph<.52){const e=(ph-.38)/.14;a=-2.5+2.15*e*e;lean=-.12+.32*e;}else if(ph<.72){a=-.35;lean=.2;}else{const e=ease((ph-.72)/.28);a=-.35*(1-e);lean=.2*(1-e);}
            const st=ph<.72?ease(ph/.3):1-ease((ph-.72)/.28),dip=-L*(1-Math.cos(.32*st))*.9;
            P.armR={rx:a,rz:-.12*Math.min(1,-a)};P.weapon={rx:ph<.38?1.9*ease(ph/.38):ph<.72?1.9-.25*Math.min(1,(ph-.38)/.14):1.65*(1-ease((ph-.72)/.28))};P.armL={rx:.25*st-lean*.8,rz:.15*st};P.body={rx:lean,ry:-.18*st,t:[0,dip,0]};P.head={rx:-lean*.5,ry:.15*st};P.legL={rx:-.32*st};P.legR={rx:.22*st};}
        else if(TZP[clip]){TZP[clip](P,t,o,{L,H,ez,pul,place,PT});['body','head'].forEach(n=>{if(P[n]&&P[n].rx)P[n].rx=-P[n].rx;});}
        else{const b=Math.sin(t*1.7),look=Math.sin(t*.37)*Math.max(0,Math.sin(t*.13))*.45;
            P.body={t:[0,b*H*.004,0],rx:b*.008};P.armL={rx:b*.025};P.armR={rx:-b*.01};P.head={ry:look,rx:b*.01};}
        if(o.aim&&o.aim.w&&o.aim.dy&&clip!=='walk'&&rig.caste==='topaz'){const dy=o.aim.dy*o.aim.w,l=dy<0?Math.min(.95,Math.acos(Math.max(-1,1+dy/(H*.42)))):-Math.min(.3,dy/(H*.9));P.body=P.body||{};P.body.rx=(P.body.rx||0)-l;P.head=P.head||{};P.head.rx=(P.head.rx||0)+l*.5;}// no rig do topázio rx>0 inclina para trás: os golpes usam rx>0 = para a frente
        return P;}

    // ---------------------------------------------------------------------------------------------
    // Poses das quartzos: quadril → tronco/cabeça/braços e quadril → coxa → canela → pé.
    // Joelho dobra (canela rx ≥ 0), o pé fica sempre paralelo ao chão e a altura do quadril é calculada
    // para a perna de apoio tocar o chão. O quadril gira (ry), inclina (rz) e balança de lado ao andar.
    // ---- utilidades de armas: rotações 4x4, braço com cotovelo apontado para um alvo (IK de 2 ossos)
    const rX=a=>{const c=Math.cos(a),s=Math.sin(a);return [1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1];},rY=a=>{const c=Math.cos(a),s=Math.sin(a);return [c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1];},rZ=a=>{const c=Math.cos(a),s=Math.sin(a);return [c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1];},tM=p=>[1,0,0,0,0,1,0,0,0,0,1,0,p[0],p[1],p[2],1];
    const about=(p,R)=>mul4(tM(p),mul4(R,tM([-p[0],-p[1],-p[2]])));
    // Aponta o braço (lado 'L'/'R') para T (espaço do tronco em repouso): dobra o cotovelo até a distância bater e gira o ombro (rx, rz).
    function reach(rig,P,sd,T){const A=rig.armRest[sd],S=A.S,E=A.E,F=A.F,d=Math.hypot(T[0]-S[0],T[1]-S[1],T[2]-S[2]);
        const fp=b=>{const v=[F[0]-E[0],F[1]-E[1],F[2]-E[2]],c=Math.cos(-b),sn=Math.sin(-b);return [E[0]+v[0],E[1]+c*v[1]-sn*v[2],E[2]+sn*v[1]+c*v[2]];},len=b=>{const q=fp(b);return Math.hypot(q[0]-S[0],q[1]-S[1],q[2]-S[2]);};
        let lo=0,hi=2.5;if(d>=len(0))hi=0;else for(let i=0;i<22;i++){const m=(lo+hi)/2;if(len(m)>d)lo=m;else hi=m;}const b=hi,Fq=fp(b);
        let a=Fq[0]-S[0],bb=Fq[1]-S[1],c=Fq[2]-S[2];const l0=Math.hypot(a,bb,c);a/=l0;bb/=l0;c/=l0;let dx=(T[0]-S[0])/(d||1),dy=(T[1]-S[1])/(d||1),dz=(T[2]-S[2])/(d||1);
        const Rr=Math.hypot(a,bb)||1e-6,phi=Math.atan2(bb,a),ac=Math.acos(Math.max(-1,Math.min(1,dx/Rr))),wrap=x=>Math.atan2(Math.sin(x),Math.cos(x)),r1=wrap(ac-phi),r2=wrap(-ac-phi),rz=Math.abs(r1)<Math.abs(r2)?r1:r2;
        const yp=a*Math.sin(rz)+bb*Math.cos(rz),rx=Math.atan2(dz,dy)-Math.atan2(c,yp);P[sd==='L'?'armL':'armR']={rx:wrap(rx),rz};P[sd==='L'?'foreL':'foreR']={rx:-b};}
    const wDir=(rx,ry,rz)=>{const sx=Math.sin(rx),cx=Math.cos(rx),sy=Math.sin(ry),cy=Math.cos(ry),sz=Math.sin(rz),cz=Math.cos(rz);return [-cy*sz+sy*sx*cz,cx*cz,sy*sz+cy*sx*cz];};
    // Arma de duas mãos: empunhadura em G (em unidades de altura, espaço do tronco) e rotação; as duas mãos seguram o cabo.
    function wield(rig,P,G,q){const H=rig.H,G0=rig.wG0,g0=[G[0]*H,G[1]*H,G[2]*H],g=rig.wMap?rig.wMap(g0):g0,d=wDir(q.rx||0,q.ry||0,q.rz||0);P.weapon=Object.assign({},q,{t:[g[0]-G0[0],g[1]-G0[1],g[2]-G0[2]]});
        reach(rig,P,'R',[g[0]+d[0]*H*.035,g[1]+d[1]*H*.035,g[2]+d[2]*H*.035]);reach(rig,P,'L',[g[0]-d[0]*H*.07,g[1]-d[1]*H*.07,g[2]-d[2]*H*.07]);}
    const READY={G:[-.04,.52,.22],q:{rx:.42,rz:.8}},LREADY={G:[-.03,.5,.14],rx:1.2};
    // Chicote: dobra que corre do cabo até a ponta (u 0→1); 'ax' = eixo da dobra
    const WN=16;
    function whipFold(P,u,ax,amp){const N=WN,j=u*N;for(let i=1;i<=N;i++){const d=i-j,a=(amp||Math.PI*.92)*Math.max(0,1-Math.abs(d)/1.8)*.6;P['whip'+i]={[ax]:a};}}
    function whipCoil(P,k){P.whip0={rx:1.25*k};for(let i=1;i<=WN;i++)P['whip'+i]={rx:.4*k,ry:.03*k};}
    function quartzPose(rig,clip,t,o){o=o||{};
        if(clip==='hurt'||clip==='hurtHeavy'){const hv=clip==='hurtHeavy',T=PT0(t,PER[clip]),P=quartzPose(rig,'idle',t,Object.assign({},o,{rag:(o.rag||[]).concat([{t:0,back:1,side:.3,s:hv?2.2:1,tw:.5,hi:.7}]),now:T}));
            if(hv&&P.hips&&P.hips.t)P.hips.t[2]-=rig.H*.16*(1-Math.exp(-6*T))*(T<.9?1:Math.max(0,1-(T-.9)/.45));return P;}
        const nw=o.noWeapon&&clip!=='summon',wk=nw?'':rig.weapon;if(rig.clips&&!rig.clips.includes(clip)&&!(nw&&UNARMED.includes(clip))&&!(clip==='run'&&rig.parts.shinL))clip='idle';const P=quartzPose0(rig,clip==='megastomp'?'stomp':clip,t,o);
        if(o.over)o.over(P,rig);
        if(['machado','martelo','clava','espada'].includes(wk)&&!['swingH','swingV','slam','chargeH'].includes(clip)){const b=clip==='walk'?Math.sin(t*TAU*(o.freq||1.05)*2)*.006:clip==='run'?Math.sin(t*TAU*(o.freq||1.4)*2)*.012:0,c=P._clash||0,hu=clip==='hurt'||clip==='hurtHeavy'?.5:clip==='stun'?.8:0;wield(rig,P,[READY.G[0],READY.G[1]+b+.14*c,READY.G[2]-.12*c-.05*hu],{rx:READY.q.rx-.9*c-.3*hu,rz:READY.q.rz});}
        if(wk==='lanca'&&clip!=='thrust'){const b=clip==='walk'?Math.sin(t*TAU*(o.freq||1.05)*2)*.006:0,c=P._clash||0,hu=clip==='hurt'||clip==='hurtHeavy'?.5:clip==='stun'?.8:0;wield(rig,P,[LREADY.G[0],LREADY.G[1]+b+.1*c,LREADY.G[2]-.12*c-.05*hu],{rx:LREADY.rx-.8*c-.4*hu});}
        if(ONEH.includes(wk)&&(clip==='idle'||clip==='walk'||clip==='clash')){if(clip==='walk'||!0){}const c=P._clash||0;P.armR={rx:-.25-.5*c,rz:-.08};P.foreR={rx:-.75-.5*c};P.weapon={rx:.15-.4*c};}
        if(wk==='chicote'&&!['whipH','whipV','whipBind'].includes(clip))whipCoil(P,1);
        if(wk==='arco'){if(clip==='idle'||clip==='walk'||clip==='run'){P.armL={rx:-.28,rz:.06};P.foreL={rx:-.6};}
            else if(clip==='shoot'){// tiro com arco: pega a flecha na aljava, encaixa, puxa a corda até o queixo, solta
                const ez=x=>x<0?0:x>1?1:x*x*(3-2*x),T=PT0(t,o.period||PER.shoot),k=T<.2?ez(T/.2):T>1.15?1-ez((T-1.15)/.3):1,q=T<.05?0:T<.22?ez((T-.05)/.17):T<.42?1-ez((T-.22)/.2):0,
                    d=T<.42?0:T<.88?ez((T-.42)/.46):Math.max(0,1-(T-.88)/.07),fol=T>.88?Math.sin(Math.min(1,(T-.88)/.3)*Math.PI)*.35:0;
                P.armL={rx:-1.52*k,rz:-.1*k,ry:.1*k};P.foreL={rx:-.04*k};
                P.armR={rx:(-1.45*k)*(1-q)-2.75*q,rz:(.3*k+.22*d)*(1-q)+.15*q,ry:-.1*d};P.foreR={rx:(-.25*k-1.95*d)*(1-q)-1.3*q+fol};
                P.body=Object.assign(P.body||{},{ry:.25*k});P.head=Object.assign(P.head||{},{ry:-.22*k,rx:.04*k});}}
        if(o.maxZ!=null&&P.hips&&P.hips.t&&P.hips.t[2]>o.maxZ)P.hips.t[2]=o.maxZ;
        if(o.aim)aimApply(rig,P,o);
        if(o.rag&&o.rag.length)ragApply(rig,P,o);
        return P;}
    // Ragdoll leve: cada impacto {t,back,side,s,tw} vira molas amortecidas nas articulações — o tronco cede para trás,
    // a cabeça chicoteia com atraso, os braços balançam por inércia e o quadril é empurrado e volta.
    // Trava de alvo → postura: o.aim={dy,w}: dy = quanto o alvo está acima (+) ou abaixo (−) da altura de golpe.
    // Alvo menor: dobra os joelhos (o quadril desce com os pés no chão) e inclina a cintura para a frente.
    // Alvo maior: inclina a cintura para trás e ergue os braços.
    const ez0=x=>x<0?0:x>1?1:x*x*(3-2*x);
    function aimApply(rig,P,o){const a=o.aim;if(!a||!a.w||!a.dy)return;const H=rig.H,LL=rig.LL||{Lt:.215,Ls:.175},Lt=H*LL.Lt,Ls=H*LL.Ls,dy=a.dy*a.w;
        const add=(n,k,v)=>{P[n]=P[n]||{};P[n][k]=(P[n][k]||0)+v;};
        if(dy<0){const c=Math.min(-dy,H*.34),c1=Math.min(c*.5,(Lt+Ls)*.3),q=Math.acos(1-c1/(Lt+Ls));
            ['L','R'].forEach(sd=>{add('leg'+sd,'rx',-q);add('shin'+sd,'rx',2*q);add('foot'+sd,'rx',-q);});
            P.hips=P.hips||{};P.hips.t=(P.hips.t||[0,0,0]).slice();P.hips.t[1]-=c1*.97;
            const l=Math.min(.85,Math.acos(Math.max(-1,1-(c-c1)/(H*.3))));add('body','rx',l);add('head','rx',-l*.55);add('armL','rx',-l*.35);add('armR','rx',-l*.35);}
        else{const l=Math.min(.32,dy/(H*.9));add('body','rx',-l);add('head','rx',l*.5);add('armL','rx',-l*.9);add('armR','rx',-l*.9);}}
    function ragApply(rig,P,o){const H=rig.H,now=o.now;if(now==null)return;
        const add=(n,k,v)=>{P[n]=P[n]||{};P[n][k]=(P[n][k]||0)+v;},osc=(u,w,z)=>u<0?0:2*Math.exp(-z*u)*Math.sin(w*u);
        o.rag.forEach(I=>{const u=now-I.t;if(u<0||u>2)return;const s=Math.min(1.8,I.s)*.6,b=I.back*s,sd=I.side*s,hi=I.hi==null?.6:I.hi;
            add('hips','rx',-.16*b*osc(u,9,5));P.hips=P.hips||{};P.hips.t=(P.hips.t||[0,0,0]).slice();P.hips.t[2]-=H*.07*b*(1-Math.exp(-9*u))*Math.exp(-2.4*u);P.hips.t[0]+=H*.03*sd*(1-Math.exp(-9*u))*Math.exp(-2.4*u);
            add('body','rx',-.36*b*(.6+.6*hi)*osc(u-.02,8,4.2));add('body','rz',-.3*sd*osc(u-.02,8,4.2));add('body','ry',.3*(I.tw||0)*s*osc(u-.02,7,3.6));
            add('head','rx',-.4*b*(.4+.8*hi)*osc(u-.07,10,3.8));add('head','rz',-.36*sd*osc(u-.07,10,3.8));add('head','ry',-.2*(I.tw||0)*s*osc(u-.07,9,3.5));
            const fl=osc(u-.05,7,3.3);add('armL','rx',-.38*b*fl);add('armR','rx',-.38*b*fl);add('armL','rz',.3*s*fl);add('armR','rz',-.3*s*fl);
            const fo=osc(u-.09,9,4);add('foreL','rx',-.32*s*fo);add('foreR','rx',-.32*s*fo);});}
    const UNARMED=['attack','kick','headbutt','runpunch','leappunch','stomp','dodge'];
    function quartzPose0(rig,clip,t,o){o=o||{};const P={},H=rig.H,LL=rig.LL||{Lt:.215,Ls:.175,Fh:.07},Lt=H*LL.Lt,Ls=H*LL.Ls,Fh=H*LL.Fh,Hl=Lt+Ls+Fh;
        const ez=x=>x<0?0:x>1?1:x*x*(3-2*x),PT=(t,per)=>((t%per)+per)%per,pul=(T,a,b,c,d)=>T<a?0:T<b?1-Math.pow(1-(T-a)/(b-a),2):T<c?1:T<d?1-ez((T-c)/(d-c)):0;
        const ext=(a,k)=>Lt*Math.cos(a)+Ls*Math.cos(a+k)+Fh,fz=(a,k)=>-Lt*Math.sin(a)-Ls*Math.sin(a+k);
        // legs: ângulos de coxa (a<0 = para a frente) e joelho (k); devolve quanto o quadril desce para a perna mais esticada tocar o chão
        const legs=(aL,kL,aR,kR,hx,sup)=>{hx=hx||0;P.legL={rx:aL};P.shinL={rx:kL};P.footL={rx:-(aL+kL+hx)};P.legR={rx:aR};P.shinR={rx:kR};P.footR={rx:-(aR+kR+hx)};return Hl-(sup==='L'?ext(aL,kL):sup==='R'?ext(aR,kR):Math.max(ext(aL,kL),ext(aR,kR)));};
        const runZ=(T,V)=>T<.25?V*T*T/.5:V*.125+V*(T-.25),runLeg=(ph,w)=>{const th=p=>-.78*Math.sin(p)*w,kn=p=>w*(.25+1.4*Math.pow(Math.max(0,Math.cos(p)),1.5));return [th(ph),kn(ph),th(ph+Math.PI),kn(ph+Math.PI)];};
        // volta ao ponto de partida andando de costas (f 0→1, a partir de z1)
        const backTo=(f,z1)=>{const z=z1*(1-ez(f)),bk=Math.sin(Math.PI*f),ph=-(z-z1)/(H*.45)*TAU,th=p=>-.3*Math.sin(p)*bk,kn=p=>bk*(.1+.7*Math.pow(Math.max(0,-Math.cos(p)),2));return {z,ph,bk,L:[th(ph),kn(ph),th(ph+Math.PI),kn(ph+Math.PI)]};};
        const hips=(x,y,z,r)=>{P.hips=Object.assign({},r||{},{t:[x,y,z]});};
        P.ball={s:.001};
        if(clip==='run'){// corrida: passadas longas com fase de voo, joelho alto na frente, calcanhar sobe atrás, tronco inclinado, braços bombeando
            const f=o.freq||1.4,ph=t*TAU*f,sL=Math.sin(ph),cL=Math.cos(ph),th=p=>-.72*Math.sin(p)+.1,kn=p=>.3+1.35*Math.pow(Math.max(0,Math.cos(p+.35)),1.4)+.25*Math.max(0,Math.sin(p));
            const dp=legs(th(ph),kn(ph),th(ph+Math.PI),kn(ph+Math.PI),.18),fly=H*.028*Math.max(0,Math.cos(2*ph+.5));
            hips(H*.01*cL,-dp+fly-H*.012,0,{ry:-.2*sL,rz:.04*cL,rx:.18});
            P.body={ry:.3*sL,rz:-.03*cL,rx:.16};P.head={ry:-.12*sL,rx:-.22};
            P.armL=rig.hip?{rx:.1*sL,rz:-.1}:{rx:.95*sL-.15,rz:-.12};P.armR={rx:-.95*sL-.15,rz:.12};P.foreL={rx:-1.35+.25*sL};P.foreR={rx:-1.35-.25*sL};return P;}
        if(clip==='walk'){const f=o.freq||1.05,ph=t*TAU*f,sL=Math.sin(ph),cL=Math.cos(ph);
            const th=p=>-.44*Math.sin(p),kn=p=>.08+.95*Math.pow(Math.max(0,Math.cos(p)),2)+.12*Math.max(0,-Math.cos(p))*Math.max(0,-Math.sin(p));
            const dp=legs(th(ph),kn(ph),th(ph+Math.PI),kn(ph+Math.PI),.04);
            hips(H*.014*cL,-dp,0,{ry:-.14*sL,rz:.05*Math.sin(2*ph+.6)*0+.045*cL,rx:.04});
            P.body={ry:.22*sL,rz:-.04*cL,rx:.05};P.head={ry:-.08*sL,rz:.02*cL};
            P.armL=rig.hip?{rx:.06*sL}:{rx:.55*sL,rz:-.05};P.armR={rx:-.55*sL,rz:.05};return P;}
        if(clip==='attack'){// parada: guarda, jab (esquerda) e direto (direita) puxados pelo quadril; a Ágata soca só com a direita
            const T=PT(t,o.period||PER.attack),st=T<.18?ez(T/.18):T>1.1?1-ez((T-1.1)/.25):1,jab=pul(T,.2,.28,.34,.48),cr=pul(T,.5,.6,.72,.95),hp=rig.hip;
            const aL=-.32*st-.08*cr,kL=.45*st+.1*cr,aR=.3*st+.12*cr,kR=.32*st-.1*cr,dp=legs(aL,kL,aR,kR);
            const hy=(hp?-.12:.14)*jab-.34*cr;hips(0,-dp,(fz(aL,kL)+fz(aR,kR))*-.5+H*.035*cr,{ry:hy,rz:-.04*cr});
            P.body={rx:.06*st+.12*cr,ry:.5*hy};P.head={ry:-hy*1.2};
            P.armL=hp?{}:{rx:-.55*st-1.05*jab+.15*cr,rz:.1*st};P.foreL=hp?{}:{rx:-1.15*st*(1-jab)};const pr=Math.max(cr,hp?jab:0);P.armR={rx:-.55*st-1.05*pr,rz:-.08*st};P.foreR={rx:-1.15*st*(1-pr)};return P;}
        if(clip==='runpunch'){// corre, soca sem parar de correr, derrapa e volta de costas
            const T=PT(t,o.period||PER.runpunch),D=o.dash||H*1.8,V=D/1.025,z0=o.center?-D*.5:0,Zs=D+V*.125,str=H*.78;let z,w=0,ph=0,sk=0,bk=0;
            if(T<1.15){z=T<.25?V*T*T/.5:V*.125+V*(T-.25);w=Math.min(1,T/.25);ph=z/str*TAU;}
            else if(T<1.4){const u=T-1.15;z=D+V*(u-u*u/.5);sk=ez(u/.12);}
            else{const f=Math.min(1,(T-1.4)/.8);z=Zs*(1-ez(f));sk=1-ez(Math.min(1,f*3));bk=Math.sin(Math.PI*f);ph=-(z-Zs)/(H*.45)*TAU;}
            const cp=pul(T,.55,.64,.8,1.0),sL=Math.sin(ph);
            const th=p=>-.78*Math.sin(p)*w-.3*Math.sin(p)*bk,kn=p=>w*(.25+1.4*Math.pow(Math.max(0,Math.cos(p)),1.5))+bk*(.1+.7*Math.pow(Math.max(0,-Math.cos(p)),2));
            const aL=th(ph)-.5*sk,kL=kn(ph)+.25*sk,aR=th(ph+Math.PI)+.45*sk,kR=kn(ph+Math.PI)+.7*sk,dp=legs(aL,kL,aR,kR,.1*w);
            hips(H*.01*Math.cos(ph)*w,-dp+w*H*.035*Math.abs(Math.cos(ph))-H*.04*sk,z+z0,{ry:-.2*sL*w-.3*cp,rx:.1*w});
            P.body={rx:.22*w+.08*cp-.22*sk,ry:.3*sL*w*(1-cp)-.12*cp};P.head={rx:-.2*w+.15*sk,ry:.35*cp};
            P.armL=rig.hip?{rx:-.1*w}:{rx:(.85*sL*w+.4*sL*bk)*(1-cp)+.35*cp,rz:-.06};P.armR={rx:(-.85*sL*w-.4*sL*bk)*(1-cp)-1.62*cp,rz:.06};return P;}
        if(clip==='leappunch'){// agacha, salta, gira o braço por trás (moinho) e soca no ar com tudo; aterrissa agachada e volta
            const T=PT(t,o.period||PER.leappunch),D=o.dash||H*1.8,z0=o.center?-D*.5:0,h=H*.5;let y=0,z=0,ar=0,al=0,alz=0,brx=0,a=0,k=0,a2,k2,air=0;
            if(T<.38){const c=ez(T/.38);a=-.8*c;k=1.45*c;brx=.35*c;ar=1.0*c;al=-.7*c;}
            else if(T<.98){const f=(T-.38)/.6;air=1;z=D*(f<.5?2*f*f:1-2*(1-f)*(1-f))*.98;y=4*h*f*(1-f);
                ar=f<.5?1.0+1.85*ez(f/.5):f<.78?2.85+1.9*ez((f-.5)/.28):4.75;al=-.7-.1*f;alz=.6*ez(f);brx=f<.5?.35-.55*ez(f/.5):-.2+.6*ez((f-.5)/.5);
                const tk=Math.sin(Math.PI*Math.min(1,f*1.15));a=-.8-.5*tk+.3*ez((f-.75)/.25);k=1.45*(1-ez(f/.25))+1.5*tk*.9;a2=a+.25*tk;k2=k*.85;}
            else if(T<1.7){const g=T<1.3?0:ez((T-1.3)/.4),im=Math.min(1,(T-.98)/.07);z=D*.98;a=-.7*(1-g)*im;k=1.3*(1-g)*im;ar=4.75+(TAU-4.75)*g;al=-.1*(1-g);alz=.6*(1-g);brx=.45*(1-g);}
            else{const f=Math.min(1,(T-1.7)/.7),q=Math.sin(Math.PI*f);z=D*.98*(1-ez(f));y=H*.14*q;a=-.3*q;k=.6*q;brx=-.05*q;}
            if(a2==null){a2=a;k2=k;}
            const dp=legs(a,k,a2,k2,0),fzz=air?0:(fz(a,k)+fz(a2,k2))*.5;hips(0,air?y-dp*.3:y-dp,z+z0-fzz,{ry:T>.38&&T<1.7?-.25*Math.min(1,(T-.38)/.3)*(T<1.3?1:1-ez((T-1.3)/.4)):0,rx:.0});
            P.body={rx:brx};P.head={rx:-brx*.5};P.armR={rx:ar,rz:-.05};P.armL=rig.hip&&T>1.7?{}:{rx:al,rz:alz};return P;}

        if(clip==='kick'){// chute frontal com a direita: arma o joelho, estica, segura, recolhe
            const T=PT(t,o.period||PER.kick),st=T<.15?ez(T/.15):T>1.05?1-ez((T-1.05)/.25):1;let c=0,x=0;
            if(T<.15);else if(T<.32)c=ez((T-.15)/.17);else if(T<.42){c=1;x=1-Math.pow(1-(T-.32)/.1,2);}else if(T<.58){c=1;x=1;}else if(T<.75){c=1;x=1-ez((T-.58)/.17);}else if(T<1.0)c=1-ez((T-.75)/.25);
            const aL=-.08*st,kL=.32*st,aR=-1.2*c-.35*x+.26*st*(1-c),kR=c*(1.95*(1-x)+.06*x)+.3*st*(1-c),dp=legs(aL,kL,aR,kR,0,'L');P.footR.rx+=(.9+aR+kR)*x*.6;
            hips(0,-dp,-fz(aL,kL),{rx:-.12*x,ry:.12*c});P.body={rx:-.18*x+.05*st,ry:-.1*c};P.head={rx:.15*x};
            P.armL=rig.hip?{}:{rx:-.95*st+.2*x,rz:.1*st};P.armR={rx:-.95*st+.9*x,rz:-.1*st-.2*x};return P;}
        if(clip==='flykick'){// corre e salta com a perna da frente esticada (voadora), aterrissa e volta
            const T=PT(t,o.period||PER.flykick),D=o.dash||H*1.8,z0=o.center?-D*.5:0,V=D/1.0,zt=runZ(.65,V);let z,y=0,L4,brx=0,ry=0,arL=0,arR=0;
            if(T<.65){z=runZ(T,V);const w=Math.min(1,T/.25);L4=runLeg(z/(H*.78)*TAU,w);brx=.22*w;arL=.8*Math.sin(z/(H*.78)*TAU)*w;arR=-arL;y=-legs(...L4,.1*w)+w*H*.03;}
            else if(T<1.2){const f=(T-.65)/.55,e=ez(f/.3);z=zt+(D*1.15-zt)*f;y=H*.42*4*f*(1-f);L4=[-.3-.6*e,1.0+.9*e,-.4-1.05*e,.8-.72*e];legs(...L4);brx=-.3*e;ry=-.45*e;arL=-1.1*e;arR=.6*e;}
            else if(T<1.45){const g=(T-1.2)/.25,im=1-ez(g);z=D*1.15;L4=[-.6*im,1.1*im,-.4*im,.8*im];y=-legs(...L4);brx=.25*im;}
            else{const B=backTo(Math.min(1,(T-1.45)/.85),D*1.15);z=B.z;L4=B.L;y=-legs(...L4);}
            hips(0,y,z+z0,{ry});P.body={rx:brx};P.head={rx:-brx*.4,ry:-ry*.8};P.armL=rig.hip&&T<.65?{}:{rx:arL,rz:-.05};P.armR={rx:arR,rz:.05};
            if(T>.65&&T<1.2)P.footR.rx+=.5;return P;}
        if(clip==='stomp'){// agacha, salta alto com o joelho armado e desce num pisão que racha o chão
            const T=PT(t,o.period||PER.stomp),h=H*.75,zj=H*.45;let y=0,z=0,aL=0,kL=0,aR=0,kR=0,brx=0,arz=0,air=0;
            if(T<.3){const c=ez(T/.3);aL=aR=-.75*c;kL=kR=1.35*c;brx=.3*c;}
            else if(T<.85){const f=(T-.3)/.55,e=ez(f/.6);air=1;y=h*(1-Math.pow(1-f,2));z=zj*f;aL=-.2;kL=.5+.3*e;aR=-1.55*e;kR=1.95*e;brx=.3-.4*e;arz=.5*e;}
            else if(T<1.0){const g=(T-.85)/.15;air=1;y=h*(1-g*g);z=zj;aR=-1.55*(1-g);kR=1.95*(1-g)+.05;aL=.2*g;kL=.8+.3*g;brx=-.1+.45*g;arz=.5+.3*g;}
            else if(T<1.45){const r=T<1.15?0:ez((T-1.15)/.3);z=zj;aR=-.4*(1-r);kR=.8*(1-r);aL=.35*(1-r);kL=.7*(1-r);brx=.35*(1-r);arz=.8*(1-r);}
            else{const B=backTo(Math.min(1,(T-1.45)/.8),zj);z=B.z;[aL,kL,aR,kR]=B.L;}
            const dp=legs(aL,kL,aR,kR,0,T>=.85&&T<1.45?'R':undefined);hips(0,air?y:-dp,z,{rx:0});
            P.body={rx:brx};P.head={rx:-brx*.3};P.armL=rig.hip?{}:{rx:-.3*arz,rz:arz};P.armR={rx:-.3*arz,rz:-arz};return P;}
        if(clip==='headbutt'){// recua o tronco e joga a cabeça para frente com o corpo todo
            const T=PT(t,o.period||PER.headbutt),st=T<.15?ez(T/.15):T>1.1?1-ez((T-1.1)/.3):1;let w=0,k=0;
            if(T<.15);else if(T<.38)w=ez((T-.15)/.23);else if(T<.47){w=1;k=1-Math.pow(1-(T-.38)/.09,2);}else if(T<.66){w=1;k=1;}else if(T<1.0){w=1-ez((T-.66)/.34);k=1-ez((T-.66)/.34);}
            const aL=-.3*st-.25*k,kL=.4*st+.15*k,aR=.3*st+.15*k,kR=.3*st,dp=legs(aL,kL,aR,kR);
            hips(0,-dp,(fz(aL,kL)+fz(aR,kR))*-.5+H*.07*k-H*.03*w*(1-k),{rx:-.1*w*(1-k)+.12*k});P.body={rx:-.4*w*(1-k)+.42*k};P.head={rx:-.3*w*(1-k)+.22*k};
            P.armL=rig.hip?{}:{rx:-.6*st+.7*w*(1-k)+.4*k,rz:.15};P.armR={rx:-.6*st+.7*w*(1-k)+.4*k,rz:-.15};return P;}
        if(clip==='dodge'){// esquiva: pulo para a esquerda, abaixa (agacha e se inclina) e pulo para a direita
            const T=PT(t,o.period||PER.dodge),sL=pul(T,.1,.2,.38,.6),du=pul(T,.72,.82,1.02,1.22),sR=pul(T,1.34,1.44,1.62,1.84),sx=sL-sR,hop=H*.06*(Math.sin(Math.PI*Math.min(1,Math.max(0,(T-.1)/.12)))*(T<.22)+Math.sin(Math.PI*Math.min(1,Math.max(0,(T-1.34)/.12)))*(T>1.34&&T<1.46));
            const g=Math.abs(sx),aL=-.15*g-.6*du,kL=(sx>0?.6:.15)*g+1.3*du,aR=-.15*g-.6*du,kR=(sx<0?.6:.15)*g+1.3*du,dp=legs(aL,kL,aR,kR);
            hips(sx*H*.34,-dp+hop,-(fz(aL,kL)+fz(aR,kR))*.5,{rz:-sx*.12});P.legL.rz=.18*g;P.legR.rz=-.18*g;P.body={rz:-sx*.25,rx:.55*du};P.head={rz:sx*.2,rx:-.3*du};
            P.armL=rig.hip?{}:{rx:-1.0*(g+du),rz:.15};P.armR={rx:-1.0*(g+du),rz:-.15};return P;}
        if(clip==='slide'){// corre e desliza no chão com a perna da frente esticada, levanta e volta
            const T=PT(t,o.period||PER.slide),D=o.dash||H*1.8,z0=o.center?-D*.5:0,V=D/.9,zr=runZ(.45,V);let z,y,L4,brx=0,aL2=0,aR2=0,arz=0,sl=0;
            if(T<.45){z=runZ(T,V);const w=Math.min(1,T/.25),ph=z/(H*.78)*TAU;L4=runLeg(ph,w);y=-legs(...L4,.1*w)+w*H*.03;brx=.22*w;aL2=.8*Math.sin(ph)*w;aR2=-aL2;}
            else if(T<1.45){const u=Math.min(T-.45,.7);z=zr+V*u-V*u*u/1.4;sl=T<1.15?ez((T-.45)/.12):1-ez((T-1.15)/.3);L4=[-.55*sl,1.7*sl,-1.45*sl,.08*sl];legs(...L4);y=-H*.33*sl;brx=-.5*sl;aL2=.75*sl;arz=.5*sl;aR2=-.7*sl;}
            else{const B=backTo(Math.min(1,(T-1.45)/.85),zr+V*.35);z=B.z;L4=B.L;y=-legs(...L4);}
            hips(0,y,z+z0,{});P.body={rx:brx};P.head={rx:-brx*.5};P.armL=rig.hip&&!sl?{}:{rx:aL2,rz:arz};P.armR={rx:aR2,rz:-.05};return P;}
        if(clip==='megapunch'){// fusão de Rubis: puxa o braço lá atrás girando o tronco e solta um soco reto com o corpo todo (onda de choque)
            const T=PT(t,o.period||PER.megapunch),w=T<.55?ez(T/.55):T<.62?1-ez((T-.55)/.07):0,p=T<.55?0:T<.64?ez((T-.55)/.09):T<1.15?1:1-ez((T-1.15)/.5),st=T<.2?ez(T/.2):T>1.4?1-ez((T-1.4)/.4):1;
            const aL=-.35*st-.25*p,kL=.5*st+.15*p,aR=.35*st+.2*p,kR=.35*st,dp=legs(aL,kL,aR,kR);hips(0,-dp,(fz(aL,kL)+fz(aR,kR))*-.5+H*.08*p-H*.04*w,{ry:.55*w-.45*p});
            P.body={rx:-.08*w+.22*p,ry:.35*w-.3*p};P.head={ry:-.5*w+.35*p,rx:-.1*p};P.armR={rx:.85*w-1.62*p,rz:-.1*st};P.foreR={rx:-1.6*w*(1-p)};P.armL={rx:-.7*st+.5*p,rz:.15*st};P.foreL={rx:-1.2*st};return P;}
        if(clip==='grab'){// Rubi: corre e mergulha na horizontal com os braços estendidos, agarra o alvo (abraço firme), segura se debatendo, solta e volta
            const T=PT(t,o.period||PER.grab),D=o.dash||H*1.8,z0=o.center?-D*.5:0,V=D/.85,zr=runZ(.5,V),yh=H*.42;let z,y=0,brx=0,hrx=0,brz=0,pit=0,aL={},aR={},fL=0,fR=0,lg=null;
            if(T<.5){z=runZ(T,V);const w=Math.min(1,T/.25),ph=z/(H*.78)*TAU,L4=runLeg(ph,w);y=-legs(...L4,.1*w)+w*H*.03;brx=.3*w;aL={rx:.8*Math.sin(ph)*w,rz:-.05};aR={rx:-.8*Math.sin(ph)*w,rz:.05};
                if(T>.4){const c=ez((T-.4)/.1);y-=H*.06*c;brx+=.15*c;aL={rx:aL.rx*(1-c)+.6*c,rz:-.05};aR={rx:aR.rx*(1-c)+.6*c,rz:.05};}}
            else if(T<.9){const f=(T-.5)/.4,e=ez(Math.min(1,f*2.2));z=zr+(D-zr)*ez(f);pit=1.45*e;y=-H*.06*(1-e)+yh*ez(f)+Math.max(H*.12,D*.1)*4*f*(1-f);// salto mais alto quando o mergulho é longo
                aL={rx:.6*(1-e)-3.0*e,rz:.12*e};aR={rx:.6*(1-e)-3.0*e,rz:-.12*e};lg=[.15*e,.12*e,.1*e,.15*e];hrx=-1.25*e;}
            else if(T<2.6){const u=T-.9,sh=Math.sin(u*21),s2=Math.sin(u*13+1),k=ez(Math.min(1,u/.12));z=D+H*.01*s2;y=yh+H*.008*sh;pit=1.45-.25*k;
                aL={rx:-3.0+.55*k+.05*s2,rz:.12-.7*k};aR={rx:-3.0+.55*k-.05*s2,rz:-.12+.7*k};fL=fR=-1.3*k;lg=[.15+.35*k+.25*sh,.12+.8*k-.3*sh,.1+.35*k-.25*sh,.15+.8*k+.3*sh];hrx=-1.25+.4*k;brz=.06*sh;}
            else if(T<2.85){const g=(T-2.6)/.25,c=Math.sin(Math.PI*g),q=1-ez(g);z=D;pit=1.2*q;y=yh*q-H*.08*c;aL={rx:-2.45*q,rz:-.58*q};aR={rx:-2.45*q,rz:.58*q};fL=fR=-1.3*q;lg=[.5*q-.5*c,.92*q+1.0*c,.45*q-.5*c,.95*q+1.0*c];hrx=-.7*q;}
            else{const B=backTo(Math.min(1,(T-2.85)/.75),D);z=B.z;y=-legs(...B.L);}
            if(lg){P.legL={rx:lg[0]};P.shinL={rx:lg[1]};P.legR={rx:lg[2]};P.shinR={rx:lg[3]};P.footL={rx:.5*Math.min(1,pit)};P.footR={rx:.5*Math.min(1,pit)};}
            hips(0,y,z+z0,{rx:pit});P.body={rx:brx,rz:brz};P.head={rx:hrx};P.armL=aL;P.armR=aR;if(fL)P.foreL={rx:fL};if(fR)P.foreR={rx:fR};return P;}
        if(clip==='heat'){// Rubi: liberação de calor — se contrai tremendo, punhos cerrados, e solta o calor erguendo o peito; a pele fica em brasa
            const T=PT(t,o.period||PER.heat),c=T<.55?ez(T/.55):T<.75?1-ez((T-.55)/.2):0,e=T<.55?0:T<1.6?ez((T-.55)/.15):1-ez((T-1.6)/.6),tr=Math.sin(T*65)*c;
            const aa=-.3*c-.12*e,kk=.55*c+.2*e,dp=legs(aa,kk,aa*.7,kk*.8);hips(H*.003*tr,-dp,0,{});
            P.body={rx:.3*c-.16*e,rz:.02*tr};P.head={rx:.25*c-.3*e,rz:.03*tr};P.armL={rx:.15*c-.1*e,rz:.18*c+.55*e};P.armR={rx:.15*c-.1*e,rz:-.18*c-.55*e};P.foreL={rx:-1.2*c-.3*e};P.foreR={rx:-1.2*c-.3*e};return P;}
        if(clip==='powerup'){// liberação de energia: se concentra encolhida e explode a aura abrindo os braços
            const T=PT(t,o.period||PER.powerup),c=ez(T/.5),e=T<.6?0:T<1.6?ez((T-.6)/.12):1-ez((T-1.6)/.4),g=c*(1-e)*(T<1.6?1:0)+(T>=1.6?c*0:0),q=T<.6?c:0;
            const aa=-.35*q-.15*e,kk=.6*q+.25*e,dp=legs(aa,kk,aa*.4,kk*.6);hips(0,-dp+Math.sin(T*70)*H*.003*q,0,{});
            P.body={rx:.28*q-.18*e};P.head={rx:.3*q-.3*e};P.armL=rig.hip&&e<.01?{rz:.1*q}:{rx:.3*q-.3*e,rz:.4*q+.9*e};P.armR={rx:.3*q-.3*e,rz:-.4*q-.9*e};return P;}

        // ---------------- armas de duas mãos: golpe horizontal, vertical e salto com super golpe no chão
        const blendW=(G,q,m)=>{const r=READY;return [[r.G[0]+(G[0]-r.G[0])*m,r.G[1]+(G[1]-r.G[1])*m,r.G[2]+(G[2]-r.G[2])*m],{rx:r.q.rx+((q.rx||0)-r.q.rx)*m,ry:(q.ry||0)*m,rz:r.q.rz+((q.rz||0)-r.q.rz)*m,tw:(q.tw||0)*m}];};
        const fast=u=>u<.5?2*u*u:1-2*(1-u)*(1-u),vArc=a=>[0,.62+.16*Math.cos(a),.05+.16*Math.sin(a)];
        if(clip==='swingH'){const T=PT(t,o.period||PER.swingH),st=T<.12?ez(T/.12):T>1.25?1-ez((T-1.25)/.3):1;let th=0,m=0;
            if(T<.12);else if(T<.45){th=-1.9*ez((T-.12)/.33);m=ez((T-.12)/.2);}else if(T<.62){th=-1.9+3.6*fast((T-.45)/.17);m=1;}else if(T<.85){th=1.7;m=1;}else{const u=ez((T-.85)/.4);th=1.7*(1-u);m=1-u;}
            const tr=th*.62,[G,q]=blendW([Math.sin(tr)*.24,.64,Math.cos(tr)*.24],{rx:Math.PI/2-.12,ry:tr},m);
            const aL=-.3*st,kL=.42*st,aR=.28*st,kR=.32*st,dp=legs(aL,kL,aR,kR);hips(0,-dp,-(fz(aL,kL)+fz(aR,kR))*.5,{ry:th*.12});P.body={ry:th*.26,rx:.06*st};P.head={ry:-th*.3};wield(rig,P,G,q);return P;}
        // avanço com golpe (duas mãos): corre segurando a arma, prepara no caminho e solta o golpe horizontal chegando; derrapa e volta
        if(clip==='chargeH'){const T=PT(t,o.period||PER.chargeH),D=o.dash||H*1.8,z0=o.center?-D*.5:0,V=D/.655,str=H*.8;let z,w=0,ph=0,sk=0,th=0,m=0,bk=0;
            if(T<.78){z=runZ(T,V);w=Math.min(1,T/.25)*(1-ez((T-.6)/.18));ph=z/str*TAU;}else if(T<1.0){const u=T-.78;z=D+V*(u-u*u/.44);sk=ez(u/.1);}else if(T<1.4){z=D+V*.11;sk=1-ez((T-1.0)/.4)*.4;}
            else{const B=backTo(Math.min(1,(T-1.4)/.9),D+V*.11);z=B.z;bk=1;ph=B.ph;sk=.6*(1-Math.min(1,(T-1.4)/.3));}
            if(T<.3)m=ez(T/.3)*.3;else if(T<.62){const e=ez((T-.3)/.32);th=-1.9*e;m=.3+.7*e;}else if(T<.8){th=-1.9+3.6*fast((T-.62)/.18);m=1;}else if(T<1.05){th=1.7;m=1;}else{const u=ez(Math.min(1,(T-1.05)/.45));th=1.7*(1-u);m=1-u;}
            const L4=T>=1.4?backTo(Math.min(1,(T-1.4)/.9),D+V*.11).L:runLeg(ph,w),aL=L4[0]-.5*sk,kL=L4[1]+.3*sk,aR=L4[2]+.4*sk,kR=L4[3]+.5*sk,dp=legs(aL,kL,aR,kR,.1*w);
            hips(0,-dp+w*H*.03*Math.abs(Math.cos(ph))-H*.04*sk,z+z0,{ry:th*.12,rx:.1*w});P.body={ry:th*.26,rx:.18*w+.06*m};P.head={ry:-th*.3,rx:-.15*w};
            const tr=th*.62,[G,q]=blendW([Math.sin(tr)*.24,.64,Math.cos(tr)*.24],{rx:Math.PI/2-.12,ry:tr},m);wield(rig,P,G,q);return P;}
        if(clip==='swingV'){const T=PT(t,o.period||PER.swingV),st=T<.12?ez(T/.12):T>1.25?1-ez((T-1.25)/.3):1;let a=READY.q.rx,m=0,lean=0;
            if(T<.12);else if(T<.45){const e=ez((T-.12)/.33);a=.3-1.2*e;m=ez((T-.12)/.15);lean=-.15*e;}else if(T<.6){const u=fast((T-.45)/.15);a=-.9+2.9*u;m=1;lean=-.15+.5*u;}else if(T<.85){a=2;m=1;lean=.35;}else{const u=ez((T-.85)/.4);a=2-1.7*u;m=1-u;lean=.35*(1-u);}
            const [G,q]=blendW(vArc(a),{rx:a,tw:Math.PI/2},m),k=Math.max(0,lean)/.35;
            const aL=-.3*st-.2*k,kL=.42*st+.2*k,aR=.28*st+.1*k,kR=.32*st,dp=legs(aL,kL,aR,kR);hips(0,-dp,-(fz(aL,kL)+fz(aR,kR))*.5+H*.04*k,{rx:.08*k});P.body={rx:lean};P.head={rx:-lean*.5};wield(rig,P,G,q);return P;}
        if(clip==='slam'){const T=PT(t,o.period||PER.slam),h=H*.55,zj=H*.5;let a=READY.q.rx,m=0,y=0,z=0,aL=0,kL=0,aR=0,kR=0,lean=0,air=0;
            if(T<.3){const c=ez(T/.3);a=.3-1.3*c;m=c;aL=aR=-.7*c;kL=kR=1.3*c;lean=.2*c;}
            else if(T<.98){const f=(T-.3)/.68;air=1;y=4*h*f*(1-f);z=zj*f;m=1;a=f<.76?-1-.3*ez(f/.5):-1.3+3.65*fast((f-.76)/.24);const tk=Math.sin(Math.PI*f);aL=-.5-.5*tk;kL=.6+.9*tk;aR=-.3-.6*tk;kR=.5+.9*tk;lean=-.15+.6*ez((f-.6)/.4);}
            else if(T<1.75){const g=T<1.4?0:ez((T-1.4)/.35);z=zj;a=2.35-(2.35-.3)*g;m=1-g;aL=-.85*(1-g);kL=1.5*(1-g);aR=-.5*(1-g);kR=1.2*(1-g);lean=.55*(1-g);}
            else{const B=backTo(Math.min(1,(T-1.75)/.7),zj);z=B.z;[aL,kL,aR,kR]=B.L;}
            const dp=legs(aL,kL,aR,kR),fzz=air?0:(fz(aL,kL)+fz(aR,kR))*.5;hips(0,air?y:-dp,z-fzz,{});P.body={rx:lean};P.head={rx:-lean*.5};const [G,q]=blendW(vArc(a),{rx:a,tw:Math.PI/2},m);wield(rig,P,G,q);return P;}
        // ---------------- lança: estocada perfurante (recolhe, avança o corpo e crava a ponta)
        if(clip==='thrust'){const T=PT(t,o.period||PER.thrust),zp=.36;let z=.14,rx=LREADY.rx,lean=0,lz=0,g=0;
            if(T<.3){const e=ez(T/.3);z=.14-.2*e;lean=-.1*e;rx=-lean+LREADY.rx+.15*e;g=e;}
            else if(T<.45){const u=fast((T-.3)/.15);z=-.06+(zp+.06)*u;lean=-.1+.35*u;rx=-lean+LREADY.rx+.15+.15*u;lz=u;g=1;}
            else if(T<.75){z=zp;lean=.25;rx=-lean+LREADY.rx+.3;lz=1;g=1;}
            else{const u=ez((T-.75)/.6);z=zp+(.14-zp)*u;lean=.25*(1-u);rx=-lean+LREADY.rx+.3*(1-u);lz=1-u;g=1-u;}
            const aL=-.3*g-.3*lz,kL=.42*g+.15*lz,aR=.28*g+.2*lz,kR=.32*g,dp=legs(aL,kL,aR,kR);hips(0,-dp,-(fz(aL,kL)+fz(aR,kR))*.5+H*.1*lz,{ry:-.15*lz});
            P.body={rx:lean,ry:-.2*lz};P.head={rx:-lean*.6,ry:.2*lz};wield(rig,P,[-.02,.5+.02*lz,z],{rx,ry:.35*lz});return P;}
        // ---------------- armas forjadas de uma mão: cortes rápidos (diagonal, de cima) e estocada; o pulso é P.weapon.rx
        const ONEK={slash1:[[0,[-.25,-.08,0],-.75,.15,0,0],[.3,[-2.3,-.6,.35],-.95,.55,-.3,0],[.45,[-.7,.6,-.35],-.15,.45,.32,.12],[.6,[-.7,.6,-.35],-.15,.45,.32,.12],[.95,[-.25,-.08,0],-.75,.15,0,0]],
            chop1:[[0,[-.25,-.08,0],-.75,.15,0,0],[.35,[-2.75,-.15,0],-1.3,.15,-.05,-.1],[.5,[-.55,-.05,0],-.1,.95,0,.28],[.65,[-.55,-.05,0],-.1,.95,0,.28],[1.05,[-.25,-.08,0],-.75,.15,0,0]],
            stab1:[[0,[-.25,-.08,0],-.75,.15,0,0],[.25,[-.3,-.12,0],-1.65,1.25,-.2,0],[.38,[-1.45,.05,0],-.05,1.45,.12,.12],[.52,[-1.45,.05,0],-.05,1.45,.12,.12],[.9,[-.25,-.08,0],-.75,.15,0,0]]};
        if(ONEK[clip]){const K=ONEK[clip],T=PT(t,o.period||PER[clip]);let j=0;while(j<K.length-2&&T>=K[j+1][0])j++;const A=K[j],B=K[j+1],u0=Math.min(1,Math.max(0,(T-A[0])/(B[0]-A[0]))),u=j===1?fast(u0):ez(u0),L=(a,b)=>a+(b-a)*u;
            const st=T<.1?ez(T/.1):T>K[K.length-2][0]?1-ez((T-K[K.length-2][0])/(K[K.length-1][0]-K[K.length-2][0])):1,lz=Math.max(0,L(A[5],B[5]))/.28;
            const aL=-.25*st-.2*lz,kL=.35*st+.1*lz,aR=.22*st+.1*lz,kR=.3*st,dp=legs(aL,kL,aR,kR);hips(0,-dp,-(fz(aL,kL)+fz(aR,kR))*.5+H*.06*lz,{ry:L(A[4],B[4])*.4});
            P.body={ry:L(A[4],B[4]),rx:L(A[5],B[5])};P.head={ry:-L(A[4],B[4])*.8,rx:-L(A[5],B[5])*.5};P.armR={rx:L(A[1][0],B[1][0]),rz:L(A[1][1],B[1][1]),ry:L(A[1][2],B[1][2])};P.foreR={rx:L(A[2],B[2])};P.weapon={rx:L(A[3],B[3])};
            P.armL={rx:.15*st,rz:.25*st};P.foreL={rx:-.5*st};return P;}
        // ---------------- escudo: defender, investida e lançar
        // guarda: antebraço erguido na frente do peito; o escudo, preso no antebraço, vira para a frente
        const guard=b=>{P.armL={rx:-1.05*b,rz:-.42*b};P.foreL={rx:-1.25*b};P.shield={aim:{k:b,n:[0,0,1]}};P.armR={rx:-.5*b,rz:-.05};P.foreR={rx:-1.2*b};};
        if(clip==='block'){const T=PT(t,o.period||PER.block),b=pul(T,.08,.26,1.2,1.5),im=T>.6&&T<.8?Math.sin(Math.PI*(T-.6)/.2):0;
            const aL=-.32*b,kL=.5*b,aR=.3*b,kR=.38*b,dp=legs(aL,kL,aR,kR);hips(0,-dp,-(fz(aL,kL)+fz(aR,kR))*.5-H*.04*im,{});P.body={rx:.12*b-.1*im};P.head={rx:.08*b};guard(b);P.armL.rx+=.08*im;return P;}
        if(clip==='shieldbash'){const T=PT(t,o.period||PER.shieldbash),D=o.dash||H*1.6,z0=o.center?-D*.5:0,V=D/.6;let z=0,L4=[0,0,0,0],b=1,lean=0,y=0,sh=0;
            if(T<.25){b=ez(T/.25);const c=b;L4=[-.3*c,.5*c,.3*c,.38*c];y=-legs(...L4);}
            else if(T<.9){const u=T-.25;z=Math.min(D,u<.2?V*u*u/.4:V*.1+V*(u-.2));const ph=z/(H*.7)*TAU;L4=runLeg(ph,1).map((v,i)=>v*.85);y=-legs(...L4)+H*.02*Math.abs(Math.cos(ph));lean=.25;}
            else if(T<1.3){const g=(T-.9)/.4;sh=Math.sin(Math.PI*Math.min(1,g*2.5));z=D-H*.18*ez(g);L4=[-.45,.6,.35,.5];y=-legs(...L4);lean=.25-.35*sh;}
            else{const f=Math.min(1,(T-1.3)/.9),B=backTo(f,D-H*.18);z=B.z;L4=B.L;y=-legs(...L4);b=1-ez(Math.min(1,f*1.4));}
            legs(...L4);hips(0,y,z+z0,{});P.body={rx:lean};P.head={rx:-lean*.4};guard(b);if(sh){P.armL.rx-=.4*sh;P.foreL.rx+=.35*sh;}return P;}
        // lançar escudo como um frisbee: braço cruza o peito com o escudo deitado, o tronco torce e o braço abre de revés;
        // o escudo voa girando na horizontal, faz uma curva e volta para ser apanhado
        if(clip==='shieldthrow'){const T=PT(t,o.period||PER.shieldthrow),D=o.dash||H*1.8,st=T<.12?ez(T/.12):T>1.9?1-ez((T-1.9)/.3):1;
            let rxU=0,ryU=0,rzU=0,rxF=0,by=0,k=0,n=[0,1,0],up=null;const R0=.38,R1=.5,C0=1.42,C1=1.6;
            if(T<R0){const w=ez(T/R0);rxU=-1.3*w;ryU=-.75*w;rzU=-.3*w;rxF=-1.75*w;by=-.6*w;k=w;}
            else if(T<R1){const u=fast((T-R0)/(R1-R0));rxU=-1.3+.05*u;ryU=-.75+1.95*u;rzU=-.3+.3*u;rxF=-1.75*(1-u)-.1;by=-.6+1.05*u;k=1;}
            else if(T<C0){const u=ez((T-R1)/.35);rxU=-1.25+.5*u;ryU=1.2-1.2*u;rxF=-.1-.2*u;by=.45*(1-u);
                const v=ez((T-1.1)/(C0-1.1));rxU-=.55*v;rxF-=.35*v;}
            else if(T<C1){rxU=-1.3;rxF=-.55;k=1;n=[0,.35,1];}
            else{const u=ez((T-C1)/.4);rxU=-1.3*(1-u);rxF=-.55*(1-u);k=1-u;n=[0,.35,1];}
            const aL=-.3*st,kL=.45*st,aR=.3*st,kR=.35*st,dp=legs(aL,kL,aR,kR);hips(0,-dp,-(fz(aL,kL)+fz(aR,kR))*.5,{ry:by*.4});P.body={ry:by*.6};P.head={ry:-by*.5};
            P.armL={rx:rxU,ry:ryU,rz:rzU};P.foreL={rx:rxF};P.armR={rx:-.4*st,rz:-.05};P.foreR={rx:-1.1*st};
            if(T>=R1-.02&&T<C0){const u=(T-(R1-.02))/(C0-R1+.02),C=rig.shieldC,s1=Math.sin(Math.PI*u),
                    p=[H*.3*Math.cos(Math.PI*u)*0+H*.34*Math.sin(Math.PI*u)*Math.cos(Math.PI*u)+H*.22*(1-u)+H*.12*u,H*.6+H*.07*s1,H*.28+D*s1],tilt=.18*Math.cos(Math.PI*u);
                P.shield={W:mul4(tM(p),mul4(rZ(tilt),mul4(rX(.12),mul4(rY(u*34),mul4(rZ(Math.PI/2),tM([-C[0],-C[1],-C[2]]))))))};}
            else P.shield={aim:{k,n,up}};return P;}
        // ---------------- invocação da arma: a pedra acende, a luz corre até a mão e a arma se forma
        if(clip==='summon'){const T=PT(t,o.period||PER.summon),st=pul(T,0,.3,2.05,2.4),g=pul(T,.15,.45,.95,1.25),b=pul(T,.4,.8,1.95,2.35),wk=rig.weapon;
            const aL=-.16*st,kL=.3*st,aR=.16*st,kR=.32*st,dp=legs(aL,kL,aR,kR);hips(0,-dp,-(fz(aL,kL)+fz(aR,kR))*.5,{rx:-.04*g});P.body={rx:-.12*g};P.head={rx:.32*g-.08*b};
            if(wk==='escudo')guard(b);
            else if(wk==='chicote'){P.armR={rx:-1.05*b,rz:-.35*b};P.foreR={rx:-.35*b};P.armL={rx:-.2*g,rz:.15*g};}
            else if(wk==='manoplas'||wk==='socoingles'){const bump=pul(T,1.6,1.7,1.78,1.95);P.armL={rx:-1.15*b,rz:-.28*b-.12*bump};P.armR={rx:-1.15*b,rz:.28*b+.12*bump};P.foreL={rx:-.75*b};P.foreR={rx:-.75*b};}
            else if(wk==='capacete'){P.armL={rx:-2.3*b,rz:.35*b};P.armR={rx:-2.3*b,rz:-.35*b};P.foreL={rx:-1.25*b};P.foreR={rx:-1.25*b};}
            else if(wk==='botas'){P.armL={rz:.35*b};P.armR={rz:-.35*b};const lift=pul(T,1.55,1.7,1.75,1.95);const a2=aL-.5*lift,k2=kL+.9*lift;legs(a2,k2,aR,kR,0,'R');}
            else{P.armL={rx:-.3*g,rz:.2*g};P.armR={rx:-.3*g,rz:-.2*g};}
            return P;}
        // ---------------- levando dano
        if(clip==='hurt'){const T=PT(t,o.period||PER.hurt),h=pul(T,0,.07,.16,.72);
            const aL=.18*h,kL=.35*h,aR=-.1*h,kR=.3*h,dp=legs(aL,kL,aR,kR);hips(0,-dp,-H*.09*h,{rx:-.12*h,rz:.05*h});
            P.body={rx:-.38*h,rz:.08*h,ry:.12*h};P.head={rx:-.34*h,rz:-.1*h};P.armL={rx:.3*h,rz:.55*h};P.armR={rx:.25*h,rz:-.5*h};P.foreL={rx:-.45*h};P.foreR={rx:-.5*h};return P;}
        if(clip==='hurtHeavy'){const T=PT(t,o.period||PER.hurtHeavy),a=pul(T,0,.09,.3,.55),b=pul(T,.28,.5,.85,1.35),D=H*.42,z=T<.3?-D*ez(T/.3):T<.8||o.knock?-D:-D*(1-ez((T-.8)/.6));
            const aL=-.2*a+.05*b,kL=.4*a+.95*b,aR=.3*a-.35*b,kR=.3*a+1.0*b,dp=legs(aL,kL,aR,kR);hips(0,-dp,z,{rx:-.2*a+.18*b});
            P.body={rx:-.55*a+.4*b,rz:.06*Math.sin(T*9)*b};P.head={rx:-.4*a+.22*b};P.armL={rx:-.7*a+.25*b,rz:.65*a+.1*b};P.armR={rx:-.7*a+.25*b,rz:-.65*a-.1*b};P.foreL={rx:-.4*a-.4*b};P.foreR={rx:-.4*a-.4*b};return P;}
        if(clip==='bound'){const T=PT(t,o.period||PER.bound),e=pul(T,0,.12,1.75,2.1),s1=Math.sin(T*14)*e,s2=Math.sin(T*9.3)*e;
            const aL=.06*s1,kL=.2*e,aR=-.06*s1,kR=.2*e,dp=legs(aL,kL,aR,kR);hips(0,-dp+H*.012*Math.abs(Math.sin(T*7))*e,0,{rz:.05*s1});
            P.body={rz:.12*s1,ry:.16*s2,rx:.05*e};P.head={rz:-.12*s1,rx:-.12*e};P.armL={rz:-.1*e,rx:.05*s2};P.armR={rz:.1*e,rx:-.05*s2};P.foreL={rx:-.12*e};P.foreR={rx:-.12*e};return P;}
        // atordoada (vida zerada): joelhos cedem, tronco caído, cabeça rodando, braços pendurados
        if(clip==='stun'){const T=PT(t,o.period||PER.stun),w=Math.sin(T/PER.stun*TAU),w2=Math.cos(T/PER.stun*TAU),e=o.stunIn==null?1:Math.min(1,o.stunIn/.35);
            const aL=-.1*e+.06*w,kL=.55*e,aR=.08*e-.06*w,kR=.6*e,dp=legs(aL,kL,aR,kR);hips(H*.015*w*e,-dp,0,{rz:.06*w*e,rx:.05*e});
            P.body={rx:.32*e,rz:.1*w*e,ry:.08*w2*e};P.head={rx:.25*e+.12*w2*e,rz:.22*w*e};P.armL={rx:-.25*e+.08*w,rz:.06*e};P.armR={rx:-.25*e-.08*w,rz:-.06*e};P.foreL={rx:-.25*e};P.foreR={rx:-.25*e};return P;}
        if(clip==='clash'){const T=PT(t,o.period||PER.clash),c=pul(T,0,.06,.18,.8),wk=rig.weapon;
            const aL=.2*c,kL=.3*c,aR=-.15*c,kR=.35*c,dp=legs(aL,kL,aR,kR);hips(0,-dp,-H*.13*c,{rx:-.08*c});P.body={rx:-.28*c};P.head={rx:-.18*c};
            if(wk==='escudo'){guard(1-.3*c);P.armL.rx+=.4*c;}
            else if(wk==='chicote'){P.armR={rx:-.6*c,rz:-.4*c};P.foreR={rx:-.6*c};}
            else{P.armL={rx:-.5*c,rz:.35*c};P.armR={rx:-.9*c,rz:-.3*c};P.foreL={rx:-.6*c};P.foreR={rx:-.8*c};}
            P._clash=c;return P;}
        // ---------------- chicote (Ágatas): horizontal, vertical e amarração
        const grace=(st,sw)=>{const aL=-.22*st,kL=.25*st,aR=.18*st,kR=.4*st,dp=legs(aL,kL,aR,kR);hips(0,-dp,-(fz(aL,kL)+fz(aR,kR))*.5,{rz:.05*st,ry:sw*.15});P.body={ry:sw*.35,rz:-.04*st};P.head={ry:-sw*.3,rx:-.05*st};};
        if(clip==='whipH'){const T=PT(t,o.period||PER.whipH),st=T<.15?ez(T/.15):T>1.3?1-ez((T-1.3)/.35):1;let sw=0,rz=0,u=0,k=1,w=0;
            if(T<.4){w=ez(T/.4);sw=-.65*w;rz=-.75*w;k=1-w;}else if(T<.75){const e=fast((T-.4)/.35);w=1;sw=-.65+1.3*e;rz=-.75+1.35*e;u=e;k=0;}else if(T<1.1){w=1;sw=.65;rz=.6;u=1;k=0;}else{const e=ez((T-1.1)/.5);w=1-e;sw=.65*(1-e);rz=.6*(1-e);u=1;k=e;}
            grace(st,sw);P.armR={rx:-1.35*w,rz};P.foreR={rx:-.15*w};P.armL={};whipCoil(P,k);P._wk=k;P.whip0={rx:1.25*k+1.5*w*(1-k)};if(k<1)whipFold(P,u,'ry',Math.PI*.92*(1-k));return P;}
        if(clip==='whipV'){const T=PT(t,o.period||PER.whipV),st=T<.15?ez(T/.15):T>1.3?1-ez((T-1.3)/.35):1;let ax=0,u=0,k=1,w=0,lean=0;
            if(T<.4){w=ez(T/.4);ax=-2.7*w;k=1-w;lean=-.12*w;}else if(T<.75){const e=fast((T-.4)/.35);w=1;ax=-2.7+1.65*e;u=e;k=0;lean=-.12+.4*e;}else if(T<1.1){w=1;ax=-1.05;u=1;k=0;lean=.28;}else{const e=ez((T-1.1)/.5);w=1-e;ax=-1.05*(1-e);u=1;k=e;lean=.28*(1-e);}
            grace(st,0);P.body.rx=lean;P.armR={rx:ax,rz:-.1*w};P.foreR={rx:-.2*w};P.armL={};whipCoil(P,k);P._wk=k;P.whip0={rx:1.25*k+1.5*w*(1-k)};if(k<1)whipFold(P,u,'rx',Math.PI*.92*(1-k));return P;}
        if(clip==='whipBind'){const T=PT(t,o.period||PER.whipBind),st=T<.15?ez(T/.15):T>1.95?1-ez((T-1.95)/.35):1;let ax=0,u=0,k=1,w=0,wr=0,tug=0;
            if(T<.45){const e=ez(T/.45);w=e;ax=-1.45*e;u=e;k=1-e;}else if(T<.6){w=1;ax=-1.45;u=1;k=0;wr=ez((T-.45)/.15);}else if(T<1.5){w=1;u=1;k=0;wr=1;tug=Math.sin(Math.PI*Math.min(1,(T-.6)/.5))*.8+.2;ax=-1.45+.3*tug;}else if(T<1.7){w=1;u=1;k=0;wr=1-ez((T-1.5)/.2);ax=-1.15;}else{const e=ez((T-1.7)/.55);w=1-e;ax=-1.15*(1-e);u=1;k=e;}
            grace(st,.2*w);P.body.rx=-.18*tug;P.hips.t[2]-=H*.05*tug;P.armR={rx:ax,rz:.05};P.foreR={rx:-.25*tug};P.armL={};whipCoil(P,k);P._wk=k;P.whip0={rx:1.25*k+1.5*w*(1-k)};
            if(k<1){whipFold(P,u,'rx',Math.PI*.92*(1-k));for(let i=10;i<=WN;i++)P['whip'+i].ry=(P['whip'+i].ry||0)+.8*wr;}return P;}
        if(clip==='spindash'&&rig.ball){// enrola (agacha, encolhe pernas e braços) e vira bola
            const S=spinState(rig,t,o),R=rig.ball.R,e=S.curl,sb=Math.max(.001,1-e),pv=rig.parts.hips.pivot[1],crch=Math.min(1,e*2.2);
            const dp=legs(-.8*crch,1.5*crch,-.8*crch,1.5*crch);
            hips(0,(R-pv)*e+S.hop-dp*(1-e),S.z,{s:sb,rx:.4*e});P.body={rx:.6*crch};P.head={rx:.4*crch};P.armL={rx:-1.1*crch};P.armR={rx:-1.1*crch};
            P.ball={s:Math.max(.001,e),rx:S.ang,t:[S.jx,S.y-R+S.hop,S.z]};return P;}
        // parada: respiração e troca de peso entre as pernas
        const b=Math.sin(t*1.7),sw=Math.sin(t*.45),look=Math.sin(t*.37)*Math.max(0,Math.sin(t*.13))*.45;
        const dp=legs(-.05+.03*sw,.1-.04*sw,.05+.03*sw,.1+.04*sw);hips(H*.008*sw,-dp+b*H*.003,0,{rz:.03*sw});
        P.body={rz:-.035*sw,rx:b*.008};P.armL={rx:b*.025};P.armR={rx:-b*.01};P.head={ry:look,rx:b*.01,rz:.01*sw};return P;}
    // Linha do tempo do spin dash: enrola (pulinho), carrega girando no lugar, dispara, bate no alvo, quica,
    // volta rolando e se desenrola. Distância até o alvo: o.dash (padrão 1.8×altura); o.center centraliza o trajeto.
    const SD={curl:.28,rev:.95,hit:1.22,bounce:1.55,back:2.2,un:2.5,per:2.85,W:46};
    function spinState(rig,t,o){o=o||{};const H=rig.H,R=rig.ball.R,D=o.dash||H*1.8,z0=o.center?-D*.5:0,per=o.period||SD.per,T=((t%per)+per)%per,ez=x=>x<0?0:x>1?1:x*x*(3-2*x);
        const out={curl:0,z:0,y:R,ang:0,jx:0,hop:0,phase:'idle',T,D,z0,hit:0,speed:0};const tb=SD.rev-SD.curl,wb=-R*.35,Ab=SD.W*tb/2,tc=SD.hit-SD.rev,Ac=Ab+SD.W*tc+(D-wb)/R,bz=H*.35,tbn=SD.bounce-SD.hit,Abn=Ac+SD.W*.25*tbn;
        if(T<SD.curl){const f=T/SD.curl;out.curl=ez(f*1.15);out.hop=H*.12*Math.sin(Math.PI*f);out.phase='curl';out.ang=f*2;}
        else if(T<SD.rev){const f=(T-SD.curl)/tb,ta=T-SD.curl;out.curl=1;out.z=wb*ez(f);out.ang=2+SD.W*ta*ta/(2*tb);out.jx=Math.sin(T*90)*R*.03*f;out.phase='rev';out.speed=f;}
        else if(T<SD.hit){const f=(T-SD.rev)/tc;out.curl=1;out.z=wb+(D-wb)*Math.pow(f,1.5);out.ang=2+Ab+SD.W*(T-SD.rev)+(out.z-wb)/R;out.phase='dash';out.speed=1;}
        else if(T<SD.bounce){const f=(T-SD.hit)/tbn;out.curl=1;out.z=D-bz*(1-Math.pow(1-f,2));out.y=R+H*.28*Math.sin(Math.PI*f);out.ang=2+Ac+SD.W*.25*(T-SD.hit);out.phase='bounce';out.hit=1-f;out.speed=.4;}
        else if(T<SD.back){const f=ez((T-SD.bounce)/(SD.back-SD.bounce));out.curl=1;out.z=(D-bz)*(1-f);out.ang=2+Abn-(D-bz)*f/R;out.phase='back';out.speed=.25;}
        else if(T<SD.un){const f=(T-SD.back)/(SD.un-SD.back);out.curl=1-ez(f);out.hop=H*.1*Math.sin(Math.PI*f);out.ang=2+Abn-(D-bz)/R;out.phase='uncurl';}
        if(T>=SD.hit)out.hitAge=T-SD.hit;out.z+=z0;return out;}
    // Efeitos (fumaça) de um clipe, em coordenadas do modelo: [{p,r,a,c,sd}] — mesmo formato dos puffs do poof.
    const PER={zrExplain:4.8,zrPresent:6.4,zrObject:2.4,zrPonder:5.6,zrShock:2.2,zrRead:4.6,zrPace:4.2,zrWalkRead:4.2,obErupt:2.2,sfSpikes:2.1,sfWall:1.8,sfFist:2.4,lpOrb:1.3,lpDisc:2.1,lpWave:4.4,lpFlyBack:1.3,fly:4,flyMove:2,pyCmd:2.4,hsCmd:2.8,hsLunge:1.3,dmShot:1.3,dmCharge:2.2,dmBlast:3.2,dmScreens:6,dmCall:6,hsCut:1.05,hsRiposte:1.4,hsDash:2.1,gesture:3.2,inspect:8,mgSpin:1.6,wave:2.4,land:6,aqWand:2.5,aqDashSlash:1.4,aqDashStab:1.3,aqDiveCut:1.8,aqDashKick:1.3,workhammer:4.2,workscrew:4.2,worksaw:4.2,bladeH:1.5,bladeV:1.5,hammer3:2.7,gearspin:1.6,panic:1.6,salute:3.2,screen:4.4,metalpull:2.2,icewall:1.5,chargeH:2.3,spindash:SD.per,thrust:1.45,slash1:.95,chop1:1.05,stab1:.9,shoot:1.5,tzpunch:1.3,tzsmash:2.2,tzcharge:2.1,tzhug:2.6,grab:3.6,heat:2.2,megapunch:1.9,megastomp:2.3,attack:1.4,runpunch:2.4,leappunch:2.5,kick:1.35,flykick:2.4,stomp:2.3,headbutt:1.45,dodge:2.0,slide:2.35,powerup:2.1,swingH:1.7,swingV:1.7,slam:2.5,block:1.7,shieldbash:2.3,shieldthrow:2.2,whipH:1.8,whipV:1.8,whipBind:2.3,summon:2.4,hurt:1.4,hurtHeavy:1.6,flinch:.45,flinchHeavy:.95,bound:2.1,clash:.8,stun:2.4};
    const clipLen=c=>c==='spindash'?SD.un:PER[c]||1.5;
    // Momentos de impacto de cada golpe: [tempo, lado do punho, força]
    const HITS={sfFist:()=>[[.64,'R',1.2]],lpOrb:()=>[[.72,'ORB',.45]],lpDisc:()=>[[1.5,'DISC',2]],lpWave:()=>[[1.45,'WV',.8]],dmShot:()=>[[.44,'BOLT',.5],[.84,'BOLT',.5]],dmCharge:()=>[[1.5,'BOLT',1.1]],dmBlast:()=>[[2.27,'BOLT',2.4]],hsLunge:()=>[[.46,'W',.9]],hsCut:()=>[[.4,'W',.8]],hsRiposte:()=>[[.36,'W',.7],[.76,'W',.8]],hsDash:()=>[[.62,'W',.85],[.9,'W',.85],[1.2,'W',1.1]],mgSpin:r=>{const k=r.pts.W?'W':r.pts.SH?'SH':'R';return [[.5,k,1],[1.1,k,1.15]];},aqWand:()=>[0,1,2,3,4,5,6,7].map(i=>[.85+i*.085+.3,'B'+i,.32]),aqDashSlash:()=>[[.55,'W',.95]],aqDashStab:()=>[[.5,'W',.85]],aqDiveCut:()=>[[.75,'W',1.3]],aqDashKick:()=>[[.5,'FR',.9]],bladeH:()=>[[.63,'W',1.4]],bladeV:()=>[[.5,'W',1.6]],hammer3:()=>[[.55,'HR',1.3],[1.2,'HL',1.3],[2,'HR',1.7],[2,'HL',1.7]],gearspin:r=>{const k=r.pts.W?'W':r.pts.SH?'SH':'R';return [[.55,k,1],[.9,k,1.1]];},chargeH:()=>[[.71,'W',1.4]],spindash:r=>r.ball&&r.pts.BALL?[[SD.hit,'BALL',1.0]]:[],thrust:()=>[[.45,'W',1.25]],slash1:()=>[[.42,'W',.8]],chop1:()=>[[.47,'W',1]],stab1:()=>[[.38,'W',.72]],tzpunch:()=>[[.4,'R',.9]],tzsmash:()=>[[.62,'S',2.2]],tzcharge:()=>[[.62,'SHD',.9]],tzhug:()=>[[.56,'C',.7]],grab:()=>[[.9,'C',.4]],megapunch:()=>[[.62,'R',3]],megastomp:()=>[[1.0,'FR',3,1]],attack:r=>[[.28,r.hip?'R':'L',.5],[.6,'R',.8]],runpunch:()=>[[.64,'R',1]],leappunch:()=>[[.88,'R',2.6]],kick:()=>[[.41,'FR',1]],flykick:()=>[[.98,'FR',1.6]],stomp:()=>[[1.0,'FR',2.2]],headbutt:()=>[[.46,'H',1.2]],powerup:()=>[[.62,'C',2.4]],swingH:()=>[[.535,'W',1.3]],swingV:()=>[[.55,'W',1.5]],slam:()=>[[.98,'W',2.6,1]],block:()=>[[.66,'SH',.6]],shieldbash:()=>[[.92,'SH',1.6]],shieldthrow:()=>[[.985,'SH',1.2]],whipH:r=>[[r.weapon==='chicote'?whipSim(r,'whipH').crack:.72,'WT',.7]],whipV:r=>[[r.weapon==='chicote'?whipSim(r,'whipV').crack:.72,'WT',.8]],whipBind:()=>[[.52,'WT',.6]]};
    const xf=(M,p)=>[M[0]*p[0]+M[4]*p[1]+M[8]*p[2]+M[12],M[1]*p[0]+M[5]*p[1]+M[9]*p[2]+M[13],M[2]*p[0]+M[6]*p[1]+M[10]*p[2]+M[14]];
    function fistAt(rig,clip,t,o,sd){const pt=rig.pts[sd];if(!pt)return [0,rig.H*.5,0];const M=poseMatrices(rig,clip,t,o)[pt[0]],p=pt[1];if(!M)return [0,rig.H*.5,0];return [M[0]*p[0]+M[4]*p[1]+M[8]*p[2]+M[12],M[1]*p[0]+M[5]*p[1]+M[9]*p[2]+M[13],M[2]*p[0]+M[6]*p[1]+M[10]*p[2]+M[14]];}
    // Efeitos de um clipe + energia liberada (o.power): aura flamejante da cor da gem, brilho no corpo
    // e uma pequena explosão em cada golpe.
    function fxOf(rig,clip,t,o){o=o||{};const r=rig.pts&&(HITS[clip]||['runpunch','slide','flykick'].includes(clip))?punchFx(rig,clip,t,o):fxSpin(rig,clip,t,o),pw=rig.gemCol&&(o.power||clip==='powerup');
        if(pw){const H=rig.H,G=rig.gemCol,M=poseMatrices(rig,clip,t,o),A=rig.anch,hr=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);};
            const T=clip==='powerup'?((t%PER.powerup)+PER.powerup)%PER.powerup:9,I=clip==='powerup'?(T<.5?.15:T<.62?.15+.85*(T-.5)/.12:T<1.6?1:Math.max(o.power?1:0,1-(T-1.6)/.4)):1;
            if(I>0){for(let i=0;i<96;i++){const life=.42+.3*hr(i),u=t/life+hr(i+7),cyc=Math.floor(u),f=u-cyc,a=A[i%A.length],w=xf(M[a[0]],a[1]),q=cyc*13.7+i;
                const d=[(hr(q)-.5),(hr(q+1)-.5),(hr(q+2)-.5)],sp=H*(.09+.05*hr(i+3)),core=i%3===0;
                // chamas: sobem do corpo, encolhem e esfriam (miolo claro → cor da gem); luz somada (additive)
                r.puffs.push({add:1,p:[w[0]+d[0]*sp*2,w[1]+d[1]*sp+H*(.02+.32*f*f+.08*f),w[2]+d[2]*sp*2],r:H*(core?.06:.085+.03*hr(i+5))*(1-.7*f)*(.6+.4*I),a:(core?.45:.38)*I*Math.min(1,f*6)*(1-f),c:mix(G,[1,1,.9],core?.6*(1-f):.15*(1-f)),sd:hr(q+3)*40});}
                // brilho difuso em volta do corpo
                [['body',[0,H*.62,0],.42],['hips',[0,H*.4,0],.34],['head',[0,H*.9,0],.2]].forEach(([n,p,k],j)=>r.puffs.push({add:1,p:xf(M[n],p),r:H*k*(1+.05*Math.sin(t*9+j)),a:.13*I,c:G,sd:j}));
                r.glow=G.map(v=>v*.22*I);}}
        // calor (Rubi): pele em brasa (tom laranja pulsante) e ar quente subindo do corpo
        const hI=Math.max(o.heat||0,clip==='heat'?(()=>{const T=PT0(t,PER.heat);return T<.55?.25*T/.55:T<.7?.25+.75*(T-.55)/.15:1;})():0);
        if(hI>0&&rig.anch){const H=rig.H,M=poseMatrices(rig,clip,t,o),A=rig.anch,hr=i=>{const x=Math.sin(i*157.3+71.1)*43758.5453;return x-Math.floor(x);},pl=.82+.18*Math.sin(t*7.3)+.06*Math.sin(t*23);
            for(let i=0;i<40;i++){const life=.6+.4*hr(i),u=t/life+hr(i+3),cy=Math.floor(u),f=u-cy,a=A[(i+cy)%A.length],w=xf(M[a[0]],a[1]),q=cy*7.1+i;
                r.puffs.push({add:1,p:[w[0]+(hr(q)-.5)*H*.16,w[1]+H*(.03+.3*f),w[2]+(hr(q+1)-.5)*H*.16],r:H*(.035+.03*hr(i+5))*(1-.5*f),a:.28*hI*Math.min(1,f*5)*(1-f),c:mix([1,.42,.08],[1,.85,.4],.5*(1-f)),sd:hr(q+2)*40});}
            r.puffs.push({add:1,p:xf(M.body,[0,H*.55,0]),r:H*.45*pl,a:.1*hI,c:[1,.45,.1],sd:9});
            if(rig.obsidian){const AR=H*1.3;for(let i=0;i<48;i++){const life=.7+.5*hr(i+50),u=t/life+hr(i+61),cy=Math.floor(u),f=u-cy,an=(i+hr(cy*3.3+i))/48*TAU+t*.35;
                r.puffs.push({add:1,p:[Math.cos(an)*AR*(.92+.1*hr(i+cy)),H*(.03+.32*f),Math.sin(an)*AR*(.92+.1*hr(i+cy))],r:H*(.07+.04*hr(i+7))*(1-.5*f),a:.85*hI*Math.min(1,f*4)*(1-f),c:mix([1,.32,.04],[1,.88,.45],.6*(1-f)),sd:i});}
                r.puffs.push({add:1,p:[0,H*.08,0],r:AR*1.05,a:.1*hI*pl,c:[1,.4,.08],sd:11});}
            const g=[.26,.07,0].map(v=>v*hI*pl);r.glow=r.glow?r.glow.map((v,i)=>v+g[i]):g;}
        if(o.tint)r.glow=(r.glow||[0,0,0]).map((v,i)=>v+o.tint[i]);
        const xfx=extraFx(rig,clip,t,o);if(xfx.puffs.length)r.puffs=r.puffs.concat(xfx.puffs);if(xfx.glow)r.glow=r.glow?r.glow.map((v,i)=>v+xfx.glow[i]):xfx.glow;
        return r;}
    function extraFx(rig,clip,t,o){const out=[],H=rig.H,G=rig.gemCol||[1,1,1];let glow=null;
        if(rig.obsidian&&(clip==='sfFist'||clip==='sfSpikes'||clip==='sfWall'||clip==='obErupt')){const T=PT0(t,(o&&o.period)||PER[clip]),hr=i=>{const x=Math.sin(i*61.7+3.1)*43758.5453;return x-Math.floor(x);},M=poseMatrices(rig,clip,t,o),pR=rig.pts.R,pL=rig.pts.L;
            const hands=[pR&&M[pR[0]]?xf(M[pR[0]],pR[1]):null,pL&&M[pL[0]]?xf(M[pL[0]],pL[1]):null].filter(Boolean),I=clip==='sfFist'?ez0(T/.3)*(1-ez0((T-1.1)/.4)):clip==='sfSpikes'?ez0((T-.2)/.2)*(1-ez0((T-1.2)/.4)):clip==='sfWall'?ez0((T-.25)/.3)*(1-ez0((T-1)/.4)):ez0((T-.25)/.2)*(1-ez0((T-.75)/.25));
            if(I>0)(clip==='sfFist'||clip==='sfSpikes'?hands.slice(0,1):hands).forEach((p,j)=>{const fire=clip==='obErupt',c0=fire?[1,.4,.06]:[.55,.8,1],c1=fire?[1,.85,.4]:[.95,.99,1];
                out.push({add:1,p,r:H*(fire?.09:.075)*I,a:.55*I,c:c0,sd:j});
                for(let i=0;i<10;i++){const k=(t*(fire?2.4:1.6)+hr(i+j*13))%1,an=hr(i+5)*TAU,rr=H*.06*(fire?1:.6+k);out.push({add:fire?1:0,p:[p[0]+Math.cos(an)*rr,p[1]+(fire?H*.2*k:-H*.04*k),p[2]+Math.sin(an)*rr],r:H*.016*(1-k)*I,a:.8*(1-k)*I,c:mix(c0,c1,1-k),sd:i});}});
            if(!glow&&I>0)glow=clip==='obErupt'?[.25*I,.08*I,0]:[0,.06*I,.12*I];}
        if(rig.lapis&&LPC[clip]&&rig.clips.includes(clip)){const T=PT0(t,(o&&o.period)||PER[clip]),J=lpProj(rig,clip,T,o||{}),hr=i=>{const x=Math.sin(i*57.3+11.9)*43758.5453;return x-Math.floor(x);},W=[.45,.75,1],Fm=[.9,.97,1];
            if(J.orb){const p=J.orb.p;for(let i=0;i<6;i++){const k=(t*3+hr(i))%1;out.push({p:[p[0]+(hr(i+1)-.5)*H*.03,p[1]+(hr(i+2)-.5)*H*.03-H*.02*k,p[2]-(T>LPC.lpOrb.rel?H*.25*k:0)],r:H*.012*(1-k)*J.orb.s,a:.6*(1-k),c:mix(W,Fm,hr(i+3)),sd:i});}}
            if(J.disc){const p=J.disc.p;for(let i=0;i<10;i++){const an=J.disc.a+i/10*TAU,k=(t*4+hr(i))%1,r=H*(.1+.05*k)*J.disc.s;out.push({p:[p[0]+Math.cos(an)*r,p[1]-H*.03*k,p[2]+Math.sin(an)*r-(T>LPC.lpDisc.rel?H*.3*k:0)],r:H*.012*(1-k),a:.65*(1-k),c:Fm,sd:i});}}
            if(J.wave){const z=J.wave.z,sy=J.wave.sy*J.wave.s*J.wave.g;for(let i=0;i<22;i++){const x=(hr(i)*2-1)*H*.55*J.wave.s*J.wave.g,k=(t*1.6+hr(i+4))%1,h=H*.54*sy*Math.pow(Math.max(.05,Math.cos(x/(H*.6)*Math.PI/2)),.6);
                out.push({p:[x,h+H*.12*k-H*.2*k*k,z+H*.08+H*.12*k],r:H*(.02+.025*hr(i+2))*(1-.5*k),a:.55*(1-k),c:mix(W,Fm,.6),sd:i});}
                for(let i=0;i<8;i++){const x=(hr(i+30)*2-1)*H*.6*J.wave.s,k=(t*2+hr(i+31))%1;out.push({p:[x,H*.02,z-H*.3-H*.25*k],r:H*(.05+.05*k),a:.3*(1-k)*sy,c:W,sd:i+20});}// rastro molhado no chão
                if(J.wave.spl){const a=T-J.wave.ws;for(let i=0;i<24;i++){const life=.5+.4*hr(i+50);if(a>life)continue;const f=a/life,an=hr(i+51)*Math.PI,sp=H*(.5+hr(i+52)),vy=H*(1.2+1.5*hr(i+53));
                    out.push({p:[Math.cos(an)*sp*a*1.6,Math.max(0,H*.3+vy*a-H*4.5*a*a),z+H*.1+Math.sin(an)*sp*a],r:H*(.025+.03*hr(i+54)),a:.75*(1-f),c:mix(W,Fm,hr(i+55)),sd:i+40});}}}}
        if(rig.bisWork&&BIS_WORK.includes(clip)){const T=PT0(t,(o&&o.period)||PER[clip]),M=poseMatrices(rig,clip,t,o),I=Math.max(T<.2?0:T<.4?(T-.2)/.2:T<.7?1:Math.max(0,1-(T-.7)/.3),T<3.6?0:T<3.8?(T-3.6)/.2:Math.max(0,1-(T-3.8)/.3)),A=rig.armRest.R;
            if(I>0)for(let i=0;i<8;i++){const u=i/7,w=xf(M.foreR,V3.add(A.E,V3.mul(V3.sub(A.F,A.E),.3+.85*u)));out.push({add:1,p:w,r:H*(.04+.025*u)*(.8+.2*Math.sin(t*20+i)),a:.7*I,c:mix(rig.smoke||[.6,.7,1],[1,1,1],.5),sd:300+i});}}
        if(rig.bisArm&&clip==='summon'){const T=PT0(t,(o&&o.period)||PER.summon),M=poseMatrices(rig,clip,t,o),I=T<.45?0:T<.95?(T-.45)/.5:T<1.45?1:Math.max(0,1-(T-1.45)/.45),hr=i=>{const x=Math.sin(i*91.7+13.1)*43758.5453;return x-Math.floor(x);};
            if(I>0)rig.bisSides.forEach((sd,si)=>{const A=rig.armRest[sd];for(let i=0;i<14;i++){const u=i/13,q=u<.45?V3.add(A.S,V3.mul(V3.sub(A.E,A.S),u/.45)):V3.add(A.E,V3.mul(V3.sub(A.F,A.E),(u-.45)/.55)),pn=u<.45?'arm'+sd:'fore'+sd,w=xf(M[pn],q),c=mix(rig.smoke||[.6,.7,1],[1,1,1],.45+.3*hr(i+(t*10|0)));
                out.push({add:1,p:[w[0]+(hr(i+t*30|0)-.5)*H*.03,w[1]+(hr(i+7+(t*30|0))-.5)*H*.03,w[2]],r:H*(.06+.035*u)*(.8+.2*Math.sin(t*20+i)),a:.8*I*(.5+.5*u),c,sd:200+i+si*20});}});
            if(I>0)glow=[.18*I,.14*I,.22*I];}
        if(clip==='metalpull'&&rig.summon){const T=PT0(t,(o&&o.period)||PER.metalpull),M=poseMatrices(rig,clip,t,o),hand=fistAt(rig,clip,t,o,rig.pullSide||'R'),k=T<.2?T/.2:T<1.3?1:Math.max(0,1-(T-1.3)/.4),gc=mix(G,[1,1,1],.35);
            out.push({add:1,p:hand,r:H*(.05+.015*Math.sin(t*25)),a:.55*k,c:gc,sd:1});
            const seen={};rig.summon.forEach(([n,a],i)=>{if(seen[n]||!M[n]||n==='shieldF')return;seen[n]=1;const w=xf(M[n],a);if(T<1.3)for(let j=0;j<6;j++){const an=t*7+j/6*TAU+i;out.push({add:1,p:[w[0]+Math.cos(an)*H*.07,w[1]+Math.sin(an*1.3)*H*.05,w[2]+Math.sin(an)*H*.07],r:H*.02,a:.55*k,c:gc,sd:j+5+i*7});}
                out.push({add:1,p:w,r:H*.1,a:.25*k,c:G,sd:40+i});});
            if(T>1.15)out.push(...sparkPuffs(hand,T-1.15,H,17,mix(G,[1,1,1],.6)));return {puffs:out};}
        if(!['summon','hurt','hurtHeavy','bound','clash','stun'].includes(clip))return {puffs:out};
        const per=o.period||PER[clip],T=PT0(t,per),hr=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);},M=poseMatrices(rig,clip,t,o),rot=(m,v)=>[m[0]*v[0]+m[4]*v[1]+m[8]*v[2],m[1]*v[0]+m[5]*v[1]+m[9]*v[2],m[2]*v[0]+m[6]*v[1]+m[10]*v[2]];
        if(clip==='summon'&&rig.summon&&rig.summon.length){
            const gs=rig.gemSpot||['body',[0,H*.62,H*.1],[0,0,1]],gp=xf(M[gs[0]],gs[1]),gn=rot(M[gs[0]],gs[2]),pul=(a,b,c,d)=>T<a?0:T<b?(T-a)/(b-a):T<c?1:T<d?1-(T-c)/(d-c):0;
            // a pedra acende
            const ig=pul(.12,.45,1.0,1.35);if(ig>0){out.push({add:1,p:[gp[0]+gn[0]*H*.02,gp[1]+gn[1]*H*.02,gp[2]+gn[2]*H*.02],r:H*(.05+.07*ig)*(1+.08*Math.sin(t*30)),a:.75*ig,c:mix(G,[1,1,1],.45),sd:1});
                out.push({add:1,p:gp,r:H*.2*ig,a:.22*ig,c:G,sd:2});
                for(let i=0;i<8;i++){const an=i/8*TAU+t*2,d=H*(.05+.06*hr(i+Math.floor(t*12)));out.push({add:1,p:[gp[0]+Math.cos(an)*d,gp[1]+Math.sin(an)*d,gp[2]+gn[2]*H*.03],r:H*.018,a:.6*ig,c:mix(G,[1,1,1],.6),sd:i+3});}}
            // feixes de luz da pedra até onde a arma se forma
            const seen={},tg=[];rig.summon.forEach(([n,a])=>{const k=n==='shieldF'?'shield':/^whip/.test(n)?'whip':n;if(seen[k])return;seen[k]=1;tg.push([/^whip/.test(n)?'whip0':n,a]);});
            tg.forEach(([n,a],ti)=>{const B=M[n]?xf(M[n],a):gp,mid=[(gp[0]+B[0])/2+gn[0]*H*.22,(gp[1]+B[1])/2+H*.12,(gp[2]+B[2])/2+gn[2]*H*.22],bz=u=>{const v=1-u;return [v*v*gp[0]+2*v*u*mid[0]+u*u*B[0],v*v*gp[1]+2*v*u*mid[1]+u*u*B[1],v*v*gp[2]+2*v*u*mid[2]+u*u*B[2]];};
                const u0=(T-.45-ti*.04)/.62;if(u0>-.05&&u0<1.45)for(let k=0;k<18;k++){const u=u0-k*.045;if(u<0||u>1)continue;const fade=(1-k/18)*(u0>1?Math.max(0,1-(u0-1)/.4):1),w=bz(u);
                    out.push({add:1,p:[w[0]+(hr(k+ti*30+Math.floor(t*20))-.5)*H*.02,w[1]+(hr(k+7)-.5)*H*.02,w[2]],r:H*(k===0?.05:.03*(1-k/22)),a:(k===0?.9:.6)*fade,c:mix(G,[1,1,1],k===0?.6:.2),sd:k+ti*20});}
                // a arma se forma: clarão, faíscas e brilho ao longo da peça
                const fm=pul(1.1,1.2,1.35,1.8);if(fm>0){out.push({add:1,p:B,r:H*(.08+.16*fm),a:.6*fm,c:mix(G,[1,1,1],.5),sd:40+ti});
                    for(let i=0;i<14;i++){const an=i/14*TAU+hr(i+ti)*.5,el=(hr(i+50)-.5)*2,d=H*(.04+.22*Math.min(1,(T-1.1)/.6));out.push({add:1,p:[B[0]+Math.cos(an)*d,B[1]+el*d*.6,B[2]+Math.sin(an)*d],r:H*.016,a:.8*fm,c:mix(G,[1,1,1],.7),sd:i+60});}
                    const tip=n==='weapon'&&rig.wpt.W?xf(M.weapon,rig.wpt.W):n==='whip0'&&rig.wpt.WT?xf(M['whip'+WN],rig.wpt.WT):null;
                    if(tip)for(let i=1;i<=8;i++){const u=i/8,q=[B[0]+(tip[0]-B[0])*u,B[1]+(tip[1]-B[1])*u,B[2]+(tip[2]-B[2])*u];out.push({add:1,p:q,r:H*.05,a:.45*fm,c:mix(G,[1,1,1],.35),sd:70+i});}}});
            const gf=pul(1.12,1.25,1.4,1.85);glow=G.map(v=>v*(.12*ig+.25*gf));}
        if(clip==='hurt'||clip==='hurtHeavy'){const d=clip==='hurt'?.22:.3;if(T<d){const k=1-T/d;glow=[.5*k,.42*k,.42*k];}}
        if(clip==='stun'){const hp=xf(M.head,[0,H*1.0,0]);for(let i=0;i<5;i++){const an=t*3.2+i/5*TAU,tw=.6+.4*Math.sin(t*9+i*2);out.push({add:1,p:[hp[0]+Math.cos(an)*H*.11,hp[1]+Math.sin(an*2)*H*.015,hp[2]+Math.sin(an)*H*.11],r:H*.028*tw,a:.85,c:i%2?[1,.92,.45]:mix(G,[1,1,1],.5),sd:i});}}
        if(clip==='bound'){const c=xf(M.body,[0,H*.6,0]),bc=o.bindCol||[1,.85,.55],I=Math.min(1,T/.12)*Math.min(1,(PER.bound-T)/.3);
            [0,1].forEach(j=>{const y=c[1]+(j?-H*.04:H*.05);for(let i=0;i<18;i++){const an=i/18*TAU+t*(j?-3:3);out.push({add:1,p:[c[0]+Math.cos(an)*H*.2,y+Math.sin(an*3+t*4)*H*.008,c[2]+Math.sin(an)*H*.16],r:H*.022,a:.6*I,c:mix(bc,[1,1,1],.35*(i%2)),sd:i+j*20});}});
            out.push({add:1,p:c,r:H*.3,a:.12*I,c:bc,sd:5});}
        if(clip==='clash'&&!o.duel&&T<.4){const pk=rig.pts.W?'W':rig.pts.WT&&rig.weapon==='chicote'?'R':rig.weapon==='escudo'?'SH':'R',P0=fistAt(rig,clip,0,o,pk),p0=[P0[0],P0[1],P0[2]+H*.08];out.push(...sparkPuffs(p0,T,H,13,[1,.85,.45]));}
        return {puffs:out,glow};}
    // faíscas: pontos quentes que voam para fora e caem (T = idade em segundos)
    function sparkPuffs(p,T,H,seed,col){const out=[],hr=i=>{const x=Math.sin(i*127.1+seed*311.7)*43758.5453;return x-Math.floor(x);};if(T<0||T>.6)return out;
        if(T<.12)out.push({add:1,p,r:H*(.08+.5*T),a:.95*(1-T/.12),c:[1,1,.9],sd:seed});
        for(let i=0;i<26;i++){const life=.25+.35*hr(i+3);if(T>life)continue;const f=T/life,v=[hr(i)-.5,hr(i+1)-.2,hr(i+2)-.5],l=Math.hypot(...v)||1,sp=H*(1.2+1.8*hr(i+4));
            for(let k=0;k<3;k++){const tt=Math.max(0,T-k*.012);out.push({add:1,p:[p[0]+v[0]/l*sp*tt,p[1]+v[1]/l*sp*tt-2.5*H*tt*tt,p[2]+v[2]/l*sp*tt],r:H*.012*(1-k*.25),a:.95*(1-f)*(1-k*.3),c:mix(col,[1,1,1],.5*(1-f)),sd:i+k});}}
        return out;}
    function fxSpin(rig,clip,t,o){if(clip!=='spindash'||!rig.ball)return {puffs:[],hit:0};const S=spinState(rig,t,o),H=rig.H,R=rig.ball.R,C=rig.ball.col,T=S.T,out=[];
        const hr=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);},dust=mix(C[0],[.74,.7,.76],.6);
        // poeira levantada enquanto carrega e enquanto corre
        for(let i=0;i<46;i++){const ts=SD.curl+.05+i*.028;if(ts>SD.hit)break;const age=T-ts,life=.5+.35*hr(i);if(age<0||age>life)continue;const f=age/life;
            const st=spinState(rig,ts,o),back=st.phase==='rev'?1:.4,p=[(hr(i+9)-.5)*R*1.4,R*.25+H*.12*f*(.6+hr(i+3)),st.z-R*.5-H*.28*f*back*(.5+hr(i+5))];
            out.push({p,r:R*(.45+.9*Math.sqrt(f))*(.7+.5*hr(i+7)),a:.55*(f<.12?f/.12:1)*Math.pow(1-f,1.5),c:shade(dust,(hr(i+11)-.5)*.2),sd:hr(i+13)*40});}
        // rastro da cor do cabelo durante a investida (imagens fantasma da bola)
        if(S.phase==='dash'||S.phase==='bounce'&&S.hitAge<.12)for(let k=1;k<=6;k++){const st=spinState(rig,T-k*.022,o);if(st.phase!=='dash'&&st.phase!=='rev')continue;
            out.push({p:[0,st.y,st.z],r:R*(1-.06*k),a:.32*(1-k/7),c:C[k%C.length],sd:k*7});}
        // impacto no alvo: clarão branco + anel de fumaça
        if(S.hitAge!=null&&S.hitAge<.7){const a=S.hitAge,cz=S.D+R+S.z0,f=a/.7;out.push({p:[0,R*1.1,cz],r:R*(1.2+2.6*Math.sqrt(f)),a:.85*Math.pow(1-f,2),c:mix(C[0],[1,1,1],.8),sd:5});
            for(let i=0;i<10;i++){const an=i/10*TAU+hr(i+50),d=R*(.6+2.4*Math.sqrt(f));out.push({p:[Math.cos(an)*d,Math.max(R*.3,R*1.1+Math.sin(an)*d*.8),cz-R*.3],r:R*(.4+.6*f),a:.5*Math.pow(1-f,1.4),c:i%2?dust:shade(C[i%C.length],.2),sd:hr(i+60)*40});}}
        return {puffs:out,hit:S.hitAge!=null&&S.hitAge<.6?1-S.hitAge/.6:0,contact:S.D+R+S.z0};}
    function punchFx(rig,clip,t,o){const H=rig.H,per=o.period||PER[clip],T=((t%per)+per)%per,out=[],hr=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);},C=(rig.ball&&rig.ball.col)||[[.8,.8,.8]],dust=mix(C[0],[.74,.7,.76],.6),G=rig.gemCol||[1,1,1],pw=o.power||clip==='powerup';
        const bo=rig.boost||{},bk=sd=>sd==='L'||sd==='R'?bo.fist||1:sd==='FL'||sd==='FR'?bo.foot||1:sd==='H'?bo.head||1:1;
        (HITS[clip]?HITS[clip](rig):[]).forEach(([th,sd,k0,gr],j)=>{const k=k0*bk(sd);const a=T-th,life=(.22+.2*k)*(pw?1.4:1);if(a<0||a>life)return;const f=a/life,P0=fistAt(rig,clip,th,o,sd),fw=[P0[0],P0[1],P0[2]+(sd==='C'||sd==='W'||sd==='WT'?0:H*.04)];
            if(gr){// dano em área: anel de choque largo no chão + rachaduras de poeira
                for(let i=0;i<22;i++){const an=i/22*TAU+hr(i+70),d=H*(.15+1.15*Math.sqrt(f));out.push({p:[fw[0]+Math.cos(an)*d,H*.05+H*.08*f,fw[2]+Math.sin(an)*d],r:H*(.09+.12*Math.sqrt(f)),a:.55*Math.pow(1-f,1.3),c:shade(dust,(hr(i+71)-.5)*.2),sd:hr(i+72)*40});}
                out.push({add:1,p:[fw[0],H*.06,fw[2]],r:H*(.3+1.1*Math.sqrt(f)),a:.35*Math.pow(1-f,2),c:mix(G,[1,1,1],.5),sd:9});}
            out.push({p:fw,r:H*(.05+.1*k)*(.5+1.2*Math.sqrt(f)),a:.9*Math.pow(1-f,2),c:[1,1,1],sd:j});
            const n=k>1?16:7;for(let i=0;i<n;i++){const an=i/n*TAU+hr(i+j*20),d=H*(.05+.22*k)*Math.sqrt(f);out.push({p:[fw[0]+Math.cos(an)*d,fw[1]+Math.sin(an)*d,fw[2]+H*.03*k*f],r:H*(.025+.025*k)*(1-f*.5),a:.6*Math.pow(1-f,1.5),c:i%2?mix(C[i%C.length],[1,1,1],.5):[1,1,1],sd:hr(i+40)*40});}
            if(pw){// explosão de energia da cor da gem
                out.push({add:1,p:fw,r:H*(.12+.12*k)*(.4+1.1*Math.sqrt(f)),a:.85*Math.pow(1-f,1.6),c:mix(G,[1,1,.9],.45*(1-f)),sd:7+j});
                for(let i=0;i<12;i++){const u=[hr(i+90)-.5,hr(i+91)-.5,hr(i+92)-.5],l=Math.hypot(...u)||1,d=H*(.1+.28*k)*Math.sqrt(f);out.push({add:1,p:[fw[0]+u[0]/l*d,fw[1]+u[1]/l*d,fw[2]+u[2]/l*d],r:H*(.04+.03*k)*(1-f*.6),a:.7*Math.pow(1-f,1.3),c:mix(G,[1,1,1],.3*hr(i)),sd:hr(i+95)*40});}}});
        // chicote amarrando: laço brilhante da cor da gem em volta do alvo enquanto segura
        if(clip==='whipBind'&&T>.5&&T<1.6&&rig.pts.WT){const c=whipSim(rig,clip,o).bind||fistAt(rig,clip,t,o,'WT'),I=Math.min(1,(T-.5)/.1)*Math.min(1,(1.6-T)/.15);
            for(let i=0;i<14;i++){const an=i/14*TAU+t*5;out.push({add:1,p:[c[0]+Math.cos(an)*H*.05,c[1]+Math.sin(an*2)*H*.015,c[2]+Math.sin(an)*H*.05],r:H*.03,a:.55*I,c:mix(G,[1,1,1],.4*(i%2)),sd:i});}
            out.push({add:1,p:c,r:H*.12,a:.3*I,c:G,sd:3});}
        // escudo voando: rastro da cor da gem
        if(clip==='shieldthrow'&&T>.52&&T<1.4)for(let k=1;k<=5;k++){const tt=t-k*.03,M=poseMatrices(rig,clip,tt,o),C=rig.shieldC;if(!M.shield)continue;out.push({add:1,p:xf(M.shield,C),r:H*.1*(1-k*.12),a:.22*(1-k/6),c:G,sd:k});}
        let r_shake=0;
        // fusão: onda de choque do mega soco (anéis de ar que avançam e crescem) e tremor do pisão
        if(clip==='megapunch'){const a=T-.62;if(a>=0&&a<.75){const f=a/.75,P0=fistAt(rig,clip,.62,o,'R');for(let k=0;k<3;k++){const g=f-k*.12;if(g<0)continue;const R0=H*(.08+.5*g),zc=P0[2]+H*(.1+1.4*g);
                for(let i=0;i<20;i++){const an=i/20*TAU;out.push({add:1,p:[P0[0]+Math.cos(an)*R0,P0[1]+Math.sin(an)*R0,zc],r:H*(.035+.03*g),a:.55*(1-g)*(1-k*.25),c:mix([1,.6,.45],[1,1,1],.6*(1-g)),sd:i+k*20});}}
            if(a<.15)out.push({add:1,p:[P0[0],P0[1],P0[2]+H*.06],r:H*(.15+1.2*a),a:.9*(1-a/.15),c:[1,.95,.85],sd:3});}}
        if(clip==='megastomp'){const a=T-1.0;if(a>=0&&a<1.1){const f=a/1.1;for(let k=0;k<2;k++){const g=f-k*.18;if(g<0)continue;for(let i=0;i<28;i++){const an=i/28*TAU,d=H*(.2+1.6*Math.sqrt(g));out.push({p:[Math.cos(an)*d,H*.03+H*.05*g,H*.45+Math.sin(an)*d],r:H*(.08+.1*g),a:.55*Math.pow(1-g,1.3),c:shade(dust,(hr(i+k*9)-.5)*.25),sd:hr(i+k*31)*40});}}
            r_shake=H*.05*Math.max(0,1-a/.8);}}
        // poeira dos pés ao correr / no deslize
        const run={runpunch:[.12,1.4],flykick:[.12,.65],slide:[.12,1.2]}[clip];
        if(run)for(let i=0;i<40;i++){const ts=run[0]+i*.03;if(ts>run[1])break;const age=T-ts,life=clip==='slide'&&ts>.45?.7:.45;if(age<0||age>life)continue;const f=age/life,st=poseOf(rig,clip,ts,o),z=st.hips.t[2],big=clip==='slide'&&ts>.45?1.8:1;
            out.push({p:[(hr(i)-.5)*H*.12*big,H*.03+H*.08*f,z-H*.08-H*.12*f+(big>1?H*.25:0)],r:H*(.05+.1*Math.sqrt(f))*big,a:.45*Math.pow(1-f,1.5),c:shade(dust,(hr(i+3)-.5)*.2),sd:hr(i+5)*40});}
        // anéis de poeira no chão (decolagem/aterrissagem)
        const D=o.dash||H*1.8,z0=o.center?-D*.5:0,rings={leappunch:[[.38,z0,.6],[.98,z0+D*.98,1]],stomp:[[.3,0,.5],[1.0,H*.45,1.5]],megastomp:[[.3,0,.7],[1.0,H*.45,2.4]],flykick:[[1.2,z0+D*1.15,.7]]}[clip];
        if(rings)rings.forEach(([th,zz,k],j)=>{const a=T-th,life=.8;if(a<0||a>life)return;const f=a/life;
            for(let i=0;i<14;i++){const an=i/14*TAU+hr(i+j*30),d=H*(.12+.55*k*Math.sqrt(f));out.push({p:[Math.cos(an)*d,H*.04+H*.06*f,zz+Math.sin(an)*d],r:H*(.07+.1*Math.sqrt(f))*k,a:.5*Math.pow(1-f,1.4),c:shade(dust,(hr(i+7)-.5)*.2),sd:hr(i+9)*40});}});
        return {puffs:out,hit:0,shake:r_shake};}
    // Alvo de treino (poste com disco), frente do disco em z=0, para demonstrar ataques.
    function dummyMesh(H){const mb=mesh(),wd=[.45,.32,.22],r=H*.2;mb.prism(0,0,r*.25+H*.02,H*.035,H*.03,H*.62,8,wd,0);
        [[1,[.85,.2,.22]],[.75,[.95,.93,.9]],[.5,[.85,.2,.22]],[.25,[.95,.93,.9]]].forEach(([k,c],i)=>ell(mb,[0,H*.42,r*.12-i*.006*H],r*k,r*k,r*.12,c,0,{lat:6,lon:22}));return smoothNormals(mb,60);}
    // Matrizes (coluna) de cada parte relativas à origem do modelo, já com a hierarquia.
    function mul4(a,b){const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;}return o;}
    function partLocal(p,q){q=q||{};const [px,py,pz]=p,t=q.t||[0,0,0],cx=Math.cos(q.rx||0),sx=Math.sin(q.rx||0),cy=Math.cos(q.ry||0),sy=Math.sin(q.ry||0),cz=Math.cos(q.rz||0),sz=Math.sin(q.rz||0);
        const Ry=[cy,0,-sy,0,0,1,0,0,sy,0,cy,0,0,0,0,1],Rx=[1,0,0,0,0,cx,sx,0,0,-sx,cx,0,0,0,0,1],Rz=[cz,sz,0,0,-sz,cz,0,0,0,0,1,0,0,0,0,1];
        const k=q.s==null?1:q.s,ct=Math.cos(q.tw||0),st=Math.sin(q.tw||0),Rm=mul4(Ry,mul4(Rx,mul4(Rz,mul4([ct,0,-st,0,0,1,0,0,st,0,ct,0,0,0,0,1],[k,0,0,0,0,k,0,0,0,0,k,0,0,0,0,1]))));return mul4([1,0,0,0,0,1,0,0,0,0,1,0,px+t[0],py+t[1],pz+t[2],1],mul4(Rm,[1,0,0,0,0,1,0,0,0,0,1,0,-px,-py,-pz,1]));}
    // orienta uma peça (escudo) para que a normal local +x aponte para n, com o eixo y local ao longo de 'up' (ou do antebraço)
    // gira a parte em torno do próprio pivô (rotação mínima) para que a direção de repouso 'ax' aponte para 'n' (espaço do modelo); k mistura
    function dirM(R0,piv,ax,n,k){const A=xf(R0,piv),d0=[R0[0]*ax[0]+R0[4]*ax[1]+R0[8]*ax[2],R0[1]*ax[0]+R0[5]*ax[1]+R0[9]*ax[2],R0[2]*ax[0]+R0[6]*ax[1]+R0[10]*ax[2]],dl=Math.hypot(...d0)||1,d=d0.map(v=>v/dl),nl=Math.hypot(...n)||1,N=n.map(v=>v/nl);
        let a=[d[1]*N[2]-d[2]*N[1],d[2]*N[0]-d[0]*N[2],d[0]*N[1]-d[1]*N[0]];const sn=Math.hypot(...a),cs=d[0]*N[0]+d[1]*N[1]+d[2]*N[2];if(sn<1e-6)return R0;a=a.map(v=>v/sn);
        const th=Math.atan2(sn,cs)*k,c=Math.cos(th),s=Math.sin(th),t=1-c,[x,y,z]=a;
        const Q=[t*x*x+c,t*x*y+s*z,t*x*z-s*y,0, t*x*y-s*z,t*y*y+c,t*y*z+s*x,0, t*x*z+s*y,t*y*z-s*x,t*z*z+c,0, 0,0,0,1];
        return mul4(tM(A),mul4(Q,mul4(tM([-A[0],-A[1],-A[2]]),R0)));}
    function aimM(Mp,A,piv,ax,n,up){const nl=Math.hypot(...n),N=n.map(v=>v/nl),d=up||[Mp[0]*ax[0]+Mp[4]*ax[1]+Mp[8]*ax[2],Mp[1]*ax[0]+Mp[5]*ax[1]+Mp[9]*ax[2],Mp[2]*ax[0]+Mp[6]*ax[1]+Mp[10]*ax[2]];
        const dn=d[0]*N[0]+d[1]*N[1]+d[2]*N[2];let U=[d[0]-dn*N[0],d[1]-dn*N[1],d[2]-dn*N[2]];let ul=Math.hypot(...U);if(ul<1e-4){U=Math.abs(N[1])<.9?[0,1,0]:[0,0,1];ul=1;}U=U.map(v=>v/ul);
        const Z=[N[1]*U[2]-N[2]*U[1],N[2]*U[0]-N[0]*U[2],N[0]*U[1]-N[1]*U[0]];return mul4(tM(A),mul4([N[0],N[1],N[2],0,U[0],U[1],U[2],0,Z[0],Z[1],Z[2],0,0,0,0,1],tM([-piv[0],-piv[1],-piv[2]])));}
    function poseMatricesRaw(rig,clip,t,o,P){P=P||poseOf(rig,clip,t,o);const M={};const get=n=>{if(M[n])return M[n];const pt=rig.parts[n],q=P[n];if(q&&q.W)return M[n]=q.W;if(q&&q.dir){const Mp=pt.parent?get(pt.parent):null,R0=Mp?mul4(Mp,q.L||partLocal(pt.pivot,q)):(q.L||partLocal(pt.pivot,q));return M[n]=dirM(R0,pt.pivot,q.dir.ax,q.dir.n,q.dir.k==null?1:q.dir.k);}if(q&&q.aim){const Mp=get(pt.parent),R0=mul4(Mp,q.L||partLocal(pt.pivot,q)),A=xf(Mp,pt.pivot),W=aimM(Mp,A,pt.pivot,q.aim.ax||pt.axis||[0,-1,0],q.aim.n||[0,0,1],q.aim.up),k=q.aim.k==null?1:q.aim.k;return M[n]=R0.map((v,i)=>v+(W[i]-v)*k);}const loc=q&&q.L?q.L:partLocal(pt.pivot,q);return M[n]=pt.parent?mul4(get(pt.parent),loc):loc;};Object.keys(rig.parts).forEach(get);return M;}
    // ---------------- física do chicote (Verlet): o cabo segue a mão; a corda tem inércia, gravidade,
    // comprimento fixo e rigidez que diminui até a ponta. A ponta acelera quando a mão freia (o estalo).
    // A simulação de cada golpe é feita uma vez (de 0 até o período) e guardada no rig.
    const WHIPC={whipH:1,whipV:1,whipBind:1};
    function whipSim(rig,clip,o){const per=(o&&o.period)||PER[clip],key=clip+'|'+per;rig._ws=rig._ws||{};if(rig._ws[key])return rig._ws[key];
        const N=WN,H=rig.H,pv=i=>rig.parts['whip'+i].pivot,l=Math.hypot(...[0,1,2].map(k=>pv(2)[k]-pv(1)[k])),F=rig.parts.whip0.pivot,
            end=i=>{const a=pv(i);return [a[0],a[1],a[2]+l];},dt=1/240,ns=Math.ceil(per/dt),g=-9.8*H/1.6,fr=[],kk=[];
        let pos=null,prv=null,bindC=null,tipV=[],tipPrev=null;
        for(let s=0;s<=ns;s++){const tt=s*dt,P=poseOf(rig,clip,tt,o),M=poseMatricesRaw(rig,clip,tt,o,P),k=P._wk==null?1:P._wk,
                kin=[xf(M.whip1,pv(1))];for(let i=1;i<=N;i++)kin.push(xf(M['whip'+i],end(i)));
            const Mh=M.whip0,hd=[Mh[8],Mh[9],Mh[10]],hl=Math.hypot(...hd)||1;hd[0]/=hl;hd[1]/=hl;hd[2]/=hl;
            if(!pos){pos=kin.map(p=>p.slice());prv=kin.map(p=>p.slice());}
            else{pos[0]=kin[0];for(let i=1;i<=N;i++){const p=pos[i],q=prv[i],dm=.992-.006*i/N,n=[p[0]+(p[0]-q[0])*dm,p[1]+(p[1]-q[1])*dm+g*dt*dt,p[2]+(p[2]-q[2])*dm];prv[i]=p;pos[i]=n;}}
            // amarração: a ponta se enrola num laço em volta do alvo
            let wb=0;if(clip==='whipBind'){const T=tt,ez=x=>x<0?0:x>1?1:x*x*(3-2*x);wb=T<.5?0:T<.62?ez((T-.5)/.12):T<1.5?1:T<1.72?1-ez((T-1.5)/.22):0;if(wb>0&&!bindC)bindC=pos[N].slice();if(wb<=0&&tt>1.8)bindC=null;}
            for(let it=0;it<14;it++){
                // rigidez do cabo e da corda (maior perto da mão)
                for(let i=1;i<=N;i++){const a=pos[i-1],dir=i===1?hd:(()=>{const b=pos[i-2],d=[a[0]-b[0],a[1]-b[1],a[2]-b[2]],m=Math.hypot(...d)||1;return d.map(v=>v/m);})(),
                    st=i===1?.6:.05*Math.pow(1-(i-1)/N,2)+.004,tg=[a[0]+dir[0]*l,a[1]+dir[1]*l,a[2]+dir[2]*l];for(let c=0;c<3;c++)pos[i][c]+=(tg[c]-pos[i][c])*st;}
                if(bindC&&wb>0)for(let j=N-5;j<=N;j++){const an=(j-(N-5))/5*TAU*.95,r=H*.045,tg=[bindC[0]+Math.cos(an)*r,bindC[1]+Math.sin(an*.5)*H*.01,bindC[2]+Math.sin(an)*r],w=wb*(j===N-5?.5:.9);for(let c=0;c<3;c++)pos[j][c]+=(tg[c]-pos[j][c])*w;}
                // comprimento fixo (a mão não cede)
                for(let i=1;i<=N;i++){const a=pos[i-1],b=pos[i],d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],m=Math.hypot(...d)||1e-6,f=(m-l)/m;
                    if(i===1)for(let c=0;c<3;c++)b[c]-=d[c]*f;else{const wa=bindC&&wb>.5&&i>N-5?.5:.25;for(let c=0;c<3;c++){a[c]+=d[c]*f*wa;b[c]-=d[c]*f*(1-wa);}}}
                pos[0]=kin[0];
                // não atravessa o chão
                for(let i=1;i<=N;i++)if(pos[i][1]<H*.01)pos[i][1]=H*.01;}
            // enrolado na cintura/mão: segue a pose (sem inércia)
            if(k>0){for(let i=1;i<=N;i++)for(let c=0;c<3;c++){const v=pos[i][c]+(kin[i][c]-pos[i][c])*k;prv[i][c]+=v-pos[i][c];pos[i][c]=v;}}
            const tp=pos[N];if(tipPrev)tipV.push(Math.hypot(tp[0]-tipPrev[0],tp[1]-tipPrev[1],tp[2]-tipPrev[2])/dt);else tipV.push(0);tipPrev=tp.slice();
            if(s%2===0){fr.push(pos.map(p=>p.slice()));kk.push(k);}}
        // instante do estalo: maior velocidade da ponta com o chicote solto
        let cs=0,cv=0;tipV.forEach((v,s)=>{if(s%2===0&&kk[s/2]<.05&&v>cv){cv=v;cs=s;}});
        return rig._ws[key]={per,dtF:dt*2,fr,kk,crack:cs*dt,crackV:cv,bind:bindC};}
    function whipApply(rig,clip,t,o,M){const S=whipSim(rig,clip,o),T=((t%S.per)+S.per)%S.per,f=Math.min(S.fr.length-1.001,T/S.dtF),i0=Math.floor(f),u=f-i0,A=S.fr[i0],B=S.fr[i0+1]||A,k=S.kk[i0];
        if(k>=.999)return M;const N=WN,pts=A.map((p,i)=>[p[0]+(B[i][0]-p[0])*u,p[1]+(B[i][1]-p[1])*u,p[2]+(B[i][2]-p[2])*u]);
        let X=[M.whip0[0],M.whip0[1],M.whip0[2]];
        for(let i=1;i<=N;i++){const a=pts[i-1],b=pts[i],d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],m=Math.hypot(...d)||1e-6,Z=d.map(v=>v/m);
            const xd=X[0]*Z[0]+X[1]*Z[1]+X[2]*Z[2];let Xn=[X[0]-xd*Z[0],X[1]-xd*Z[1],X[2]-xd*Z[2]],xl=Math.hypot(...Xn);if(xl<1e-4){Xn=Math.abs(Z[1])<.9?[Z[2],0,-Z[0]]:[1,0,0];xl=Math.hypot(...Xn);}Xn=Xn.map(v=>v/xl);
            const Y=[Z[1]*Xn[2]-Z[2]*Xn[1],Z[2]*Xn[0]-Z[0]*Xn[2],Z[0]*Xn[1]-Z[1]*Xn[0]],pv=rig.parts['whip'+i].pivot;X=Xn;
            M['whip'+i]=mul4([Xn[0],Xn[1],Xn[2],0,Y[0],Y[1],Y[2],0,Z[0],Z[1],Z[2],0,a[0],a[1],a[2],1],tM([-pv[0],-pv[1],-pv[2]]));}
        return M;}
    function poseMatrices(rig,clip,t,o){const P=poseOf(rig,clip,t,o),M=poseMatricesRaw(rig,clip,t,o,P);if(rig.peri)periMatrices(rig,clip,t,o,M);if(rig.jadeReb&&clip==='gearspin'){const P=poseOf(rig,clip,t,o),a=gearAng(PT0(t,(o&&o.period)||PER.gearspin)),c=Math.cos(a),sn=Math.sin(a),Ry=[c,0,-sn,0,0,1,0,0,sn,0,c,0,0,0,0,1];for(const n in M)if(P[n]&&P[n].W)M[n]=mul4(Ry,M[n]);}if(M.arrowN){const T=PT0(t,(o&&o.period)||PER.shoot),drawn=clip==='shoot'&&T>=.66&&T<.885,Z=[.001,0,0,0,0,.001,0,0,0,0,.001,0,0,0,0,1];if(!drawn)M.arrowN=mul4(M.arrowN,about(rig.parts.arrowN.pivot,Z));else if(M.bstr)M.bstr=mul4(M.bstr,about(rig.parts.bstr.pivot,Z));}if(rig.weapon==='chicote'&&WHIPC[clip])whipApply(rig,clip,t,o,M);if(o&&o.noWeapon&&clip!=='summon'&&rig.summon)rig.summon.forEach(([n,a])=>{if(M[n])M[n]=mul4(M[n],about(a,[.001,0,0,0,0,.001,0,0,0,0,.001,0,0,0,0,1]));});
        else if(clip==='summon'&&rig.summon){const f=summonScale(PT0(t,(o&&o.period)||PER.summon));if(f<.999)rig.summon.forEach(([n,a])=>{if(M[n])M[n]=mul4(M[n],about(a,[f,0,0,0,0,f,0,0,0,0,f,0,0,0,0,1]));});}return M;}
    const PT0=(t,per)=>((t%per)+per)%per;
    // escala da arma durante a invocação: invisível até a luz chegar, cresce com um leve exagero e assenta
    const SUMF=1.12,summonScale=T=>T<1.12?.002:T<1.42?Math.max(.002,SUMF*(1-Math.pow(1-(T-1.12)/.3,3))):T<1.6?SUMF+(1-SUMF)*((T-1.42)/.18):1;

    // =====================================================================
    // POOF (padrão para todas as Gems): clarão, a forma explode numa nuvem de
    // fumaça da cor da Gem e a pedra cai do ponto do corpo onde estava, quica
    // e fica no chão brilhando. Depois de `reformAt` segundos ela se reforma.
    //   info = poofInfo(o)            → pedras (posição/normal/tamanho), altura, cor da fumaça
    //   st   = poofAt(info, t)        → {body:{show,scale,flash}, puffs:[{p,r,a,c}], stones:[mat4], done}
    //   stoneMesh(stoneInfo), puffMesh() → malhas para desenhar
    // =====================================================================
    function poofInfo(o){o=o||{};let stones=[],H,smoke;
        const rg=RIG[o.caste]&&!o.generic?RIG[o.caste](o):null;
        if(rg){H=rg.H;smoke=rg.smoke;Object.keys(rg.parts).forEach(n=>(rg.parts[n].stones||[]).forEach(st=>stones.push(st)));}
        else{const mb=mesh();gem(mb,o);H=mb.H||1.7;smoke=mb.baseColor||[.8,.7,.9];stones=mb.stones||[];}
        const R=rng(seedOf(o.seed??0)*3+101);
        return {H,smoke:mix(smoke,[1,1,1],.12),stones,seed:R,rnd:Array.from({length:120},R),reformAt:o.reformAt||0,shatter:!!o.shatter};}
    function stoneMesh(st,state){const mb=mesh();if(state==='shattered'){stone(mb,{caste:st.caste,color:st.color,alt:st.alt,state:'shattered',seed:7});const d=mb.data;for(let i=0;i<d.length;i+=10){d[i]*=st.s;d[i+1]*=st.s;d[i+2]*=st.s;}return mb;}
        cutStone(mb,{caste:st.caste,color:st.color,alt:st.alt,emit:.3},null,xform({s:st.s}));return mb;}
    // Shader da fumaça (sprite): borda suave, ruído de valor em duas oitavas e leve sombreamento de volume.
    const SMOKE_VS='attribute vec2 aQ;uniform mat4 uVP;uniform vec3 uC;uniform float uS;uniform vec3 uRt;uniform vec3 uUp;varying vec2 vQ;void main(){vQ=aQ;gl_Position=uVP*vec4(uC+(uRt*aQ.x+uUp*aQ.y)*uS,1.0);}';
    const SMOKE_FS='precision mediump float;varying vec2 vQ;uniform vec3 uCol;uniform float uA;uniform float uSeed;'+
        'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}'+
        'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h(i),h(i+vec2(1.0,0.0)),f.x),mix(h(i+vec2(0.0,1.0)),h(i+vec2(1.0,1.0)),f.x),f.y);}'+
        'void main(){float d=length(vQ);if(d>1.0)discard;vec2 q=vQ*1.8+vec2(uSeed,uSeed*.7);float z=n(q)*.62+n(q*2.7+5.0)*.38;'+
        'float a=smoothstep(1.0,0.25,d+(z-.5)*.45)*uA;float t=smoothstep(-0.75,0.8,vQ.y+(z-.5)*.5);float l=dot(uCol,vec3(.3,.59,.11));vec3 sh=mix(vec3(l),uCol,1.3)*vec3(.72,.66,.98);vec3 c=mix(sh*.82,uCol*1.06+.04,t)*(.9+.2*z);gl_FragColor=vec4(min(c,vec3(1.0)),a);}';
    function puffMesh(){const mb=mesh();ell(mb,[0,0,0],1,1,1,[1,1,1],0,{lat:9,lon:14});return smoothNormals(mb,80);}
    const m4={T:(x,y,z)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1],S:k=>[k,0,0,0,0,k,0,0,0,0,k,0,0,0,0,1]};
    function basisMat(n,up){const [u,v,w]=basis(n);return [u[0],u[1],u[2],0,w[0],w[1],w[2],0,v[0],v[1],v[2],0,0,0,0,1];}// eixo y da pedra = normal
    // reforma: matriz de uma parte do corpo enquanto a forma de luz se espalha a partir da gema (null = parte inteira)
    function reformMat(PS,rig,PMn,n){const S=PS&&PS.body&&PS.body.spread,pt=rig&&rig.parts[n];if(!S||!pt||!PMn)return null;
        if(!pt._c){const d=pt.data,c=[0,0,0];let k=0;for(let i=0;i<d.length;i+=10*7){c[0]+=d[i];c[1]+=d[i+1];c[2]+=d[i+2];k++;}pt._c=k?c.map(v=>v/k):(pt.pivot||[0,0,0]).slice();}
        const q=[0,1,2].map(i=>PMn[i]*pt._c[0]+PMn[4+i]*pt._c[1]+PMn[8+i]*pt._c[2]+PMn[12+i]),o=S.o,dd=Math.hypot(q[0]-o[0],q[1]-o[1],q[2]-o[2]);
        let k=(S.r-dd)/S.band;if(k>=1)return null;k=k<=0?.0005:k*k*(3-2*k);return [k,0,0,0,0,k,0,0,0,0,k,0,o[0]*(1-k),o[1]*(1-k),o[2]*(1-k),1];}
    function poofAt(I,t){const H=I.H,r=I.rnd,out={body:{show:true,scale:1,flash:0},puffs:[],stones:[],done:false,phase:'poof'};
        const T0=.24;// clarão e a forma some
        if(t<T0){const f=t/T0;out.body.scale=1+.1*f*f;out.body.flash=.7*f;return out;}
        const R=I.reformAt;
        if(R&&t>R){const u=t-R,ez=x=>x<=0?0:x>=1?1:x*x*(3-2*x),TF=1.4,TB=1.2,TC=.6;out.phase='reform';
            // 1) a gema flutua do chão até o lugar dela no corpo, girando devagar e brilhando (pulsos de luz)
            // 2) a luz toma a forma do corpo, crescendo a partir da gema, toda branca
            // 3) o brilho se desfaz e revela as cores
            const lift=ez(u/TF),bob=Math.sin(u*4.2)*H*.012*(u<TF+TB?1:0),spin=u*1.6,glow=.5+.5*Math.sin(u*9);
            const fb=ez((u-TF)/TB),fc=ez((u-TF-TB)/TC);
            out.body.show=u>TF;out.body.scale=.08+.92*(1-Math.pow(1-fb,2.2));out.body.flash=u<TF+TB?1:1-fc;out.done=u>=TF+TB+TC;
            // a forma de luz é projetada da pedra e se espalha: cada parte nasce na gema e cresce para fora, as mais distantes por último
            if(I.stones.length&&u>TF&&fb<1){const o=I.stones[0].p,band=H*.35;out.body.anchor=o.slice();out.body.spread={o:o.slice(),r:-band*.2+(H*1.15+band)*Math.pow(fb,1.15),band};}
            if(fb<.85)I.stones.forEach((st,i)=>{const y0=st.s*.6,p=[st.p[0],y0+(st.p[1]-y0)*lift+bob,st.p[2]],c=Math.cos(spin*(1-fb)),sn=Math.sin(spin*(1-fb));
                out.stones.push(mul4(m4.T(p[0],p[1],p[2]),mul4([c,0,-sn,0,0,1,0,0,sn,0,c,0,0,0,0,1],basisMat(st.n))));
                const wh=mix(I.smoke,[1,1,1],.8);// halo de luz em volta da gema
                out.puffs.push({p,r:H*(.07+.05*lift+.03*glow)*(1+fb*1.5),a:(.25+.35*lift*(.6+.4*glow))*(1-fb*.5),c:wh,sd:7+i});
                if(u>.3)out.puffs.push({p,r:H*(.16+.06*glow)*lift*(1+fb*2),a:.18*lift*(1-fb),c:wh,sd:11+i});});
            // clarão da forma de luz se fechando
            if(u>TF&&fc<1)out.puffs.push({p:[0,H*.5,0],r:H*(.25+.3*fb),a:.35*(1-fc)*(.4+.6*fb),c:mix(I.smoke,[1,1,1],.85),sd:5});
            return out;}
        out.body.show=false;
        // fumaça: sprites macios que nascem pelo volume do corpo, se expandem, sobem e se desfazem
        const N=30;for(let i=0;i<N;i++){const t0=T0-.03+i*.008,life=1.0+r[i]*.9,f=(t-t0)/life;if(f<0||f>1)continue;
            const a=r[i+30]*TAU,d=H*(.04+.13*r[i+60]),y=H*(.08+.85*r[i+90]),ex=1+f*1.1,ease=1-Math.pow(1-f,2);
            const p=[Math.cos(a)*d*ex,y+H*(.12+.18*r[i+5])*ease,Math.sin(a)*d*ex],rad=H*(.11+.08*r[i+15])*(.55+1.25*Math.sqrt(f));
            const al=(f<.1?f/.1:1)*.62*Math.pow(1-f,1.6),lt=(r[i+45]-.5)*.22;out.puffs.push({p,r:rad,a:al,c:shade(I.smoke,lt),sd:r[i+75]*40});}
        // clarão central no instante do poof
        const fc=(t-T0)/.32;if(fc<1)out.puffs.push({p:[0,H*.5,0],r:H*(.3+.35*fc),a:.7*(1-fc)*(1-fc),c:mix(I.smoke,[1,1,1],.75),sd:3});
        // pedras: caem do ponto do corpo, quicam uma vez e ficam deitadas
        I.stones.forEach((st,i)=>{const g=11,y0=st.p[1],yG=st.s*.55,tf=Math.sqrt(2*Math.max(.01,y0-yG)/g),dt=t-T0;
            const drift=[st.n[0]*.25*H*.2,0,st.n[2]*.25*H*.2+(st.n[2]<0?-.02:.02)];let y,k;
            if(dt<tf){y=y0-.5*g*dt*dt;k=dt/tf;}else{const tb=dt-tf,vb=Math.sqrt(2*g*Math.max(.01,y0-yG))*.25,hb=Math.max(0,vb*tb-.5*g*tb*tb);y=yG+hb;k=1;}
            const kk=Math.min(1,k),x=st.p[0]+drift[0]*kk,z=st.p[2]+drift[2]*kk;
            const tilt=.45+r[i+7]*.2,spin=r[i+9]*TAU,Rend=mul4([Math.cos(spin),0,-Math.sin(spin),0,0,1,0,0,Math.sin(spin),0,Math.cos(spin),0,0,0,0,1],[1,0,0,0,0,Math.cos(tilt),Math.sin(tilt),0,0,-Math.sin(tilt),Math.cos(tilt),0,0,0,0,1]);
            const Rs=basisMat(st.n),e=Math.min(1,dt/Math.max(tf,.05)),Rm=Rs.map((v,j)=>v*(1-e)+Rend[j]*e);
            // re-ortonormaliza (Gram-Schmidt) as colunas da rotação misturada
            const c0=V3.norm([Rm[0],Rm[1],Rm[2]]),c1t=[Rm[4],Rm[5],Rm[6]],d01=c0[0]*c1t[0]+c0[1]*c1t[1]+c0[2]*c1t[2],c1=V3.norm(V3.sub(c1t,V3.mul(c0,d01))),c2=V3.cross(c0,c1);
            out.stones.push([c0[0],c0[1],c0[2],0,c1[0],c1[1],c1[2],0,c2[0],c2[1],c2[2],0,x,y,z,1]);
            // estilhaçada (morte): ao assentar no chão, a pedra se parte em pedaços
            if(I.shatter&&dt>tf+.3){out.stones[out.stones.length-1]=null;(out.shards=out.shards||[]).push({i,M:m4.T(x,0,z)});}});
        out.done=t>T0+2;return out;}
    // ---------------- Diamantes 3D: a silhueta escolhida no criador vira volume.
    // A frente é a própria silhueta (contorno e tons das faces); a profundidade vem da distância até a borda
    // (perfil circular limitado), e cada região de tom ganha um leve relevo, como as facetas do desenho.
    // Partes: root > body > upper > head, e body > hem (barra do vestido). A versão sentada é dobrada no quadril e
    // nos joelhos uma vez só, na montagem, e vem com o trono.
    const DIA_H=6.2,DIA_CACHE=new Map();
    function diaBodies(){try{if(typeof window!=='undefined'&&window.GempireDiamondBodies)return window.GempireDiamondBodies;if(typeof GempireDiamondBodies!=='undefined')return GempireDiamondBodies;}catch(e){}return null;}
    function diaStyles(){const B=diaBodies();return B?Object.keys(B):[];}
    function edt1(f,n,d,v,z){let k=0;v[0]=0;z[0]=-1e20;z[1]=1e20;const S=(q,p)=>((f[q]+q*q)-(f[p]+p*p))/(2*q-2*p);
        for(let q=1;q<n;q++){let s=S(q,v[k]);while(s<=z[k]){k--;s=S(q,v[k]);}k++;v[k]=q;z[k]=s;z[k+1]=1e20;}
        k=0;for(let q=0;q<n;q++){while(z[k+1]<q)k++;d[q]=(q-v[k])*(q-v[k])+f[v[k]];}}
    // distância euclidiana (em pixels) de cada pixel até o pixel mais próximo com alvo=false
    function edt(tgt,w,h){const INF=1e12,g=new Float64Array(w*h),n=Math.max(w,h),f=new Float64Array(n),d=new Float64Array(n),v=new Int32Array(n),z=new Float64Array(n+1);
        for(let i=0;i<w*h;i++)g[i]=tgt[i]?INF:0;
        for(let x=0;x<w;x++){for(let y=0;y<h;y++)f[y]=g[y*w+x];edt1(f,h,d,v,z);for(let y=0;y<h;y++)g[y*w+x]=d[y];}
        for(let y=0;y<h;y++){for(let x=0;x<w;x++)f[x]=g[y*w+x];edt1(f,w,d,v,z);for(let x=0;x<w;x++)g[y*w+x]=Math.sqrt(d[x]);}return g;}
    function diaGrid(style){const B=diaBodies();if(!B)return null;const s=B[style]||B.regal;if(!s)return null;if(s._g)return s._g;
        const bin=typeof atob==='function'?atob(s.rle):Buffer.from(s.rle,'base64').toString('binary'),w=s.w,h=s.h,code=new Uint8Array(w*h);let k=0;
        for(let i=0;i<bin.length;i+=2){const c=bin.charCodeAt(i),n=bin.charCodeAt(i+1);code.fill(c,k,k+n);k+=n;}
        const ins=code.map(c=>c?1:0),out=ins.map(c=>1-c),dIn=edt(ins,w,h),dOut=edt(out,w,h),sd=new Float32Array(w*h);
        for(let i=0;i<w*h;i++)sd[i]=ins[i]?dIn[i]-.5:-(dOut[i]-.5);
        let top=h,bot=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(code[y*w+x]){if(y<top)top=y;if(y>bot)bot=y;}
        return s._g={w,h,code,sd,top,bot:bot+1,anchors:s.anchors||{},label:s.label};}
    function diaMesh(o){const style=o.style||o.bodySilhouette||'regal',G=diaGrid(style);if(!G)return null;
        const cols=[o.color,o.color2,o.color3].map((c,i)=>hex(c||o.color||'#f1f5f9')),seated=!!o.seated;
        const K=[style,cols.map(c=>c.map(v=>v.toFixed(3)).join(',')).join('|'),seated?1:0,o.gemPos||'chest',o.gemSize||'medium'].join('#');if(DIA_CACHE.has(K))return DIA_CACHE.get(K);
        const {w,h,code,sd,top,bot,anchors}=G,ST=o.st||4,NX=Math.floor((w-1)/ST)+1,NY=Math.floor((h-1)/ST)+1,H=DIA_H,KP=H/(bot-top);
        const sdAt=(u,v)=>{const x=Math.max(0,Math.min(w-1.001,u-.5)),y=Math.max(0,Math.min(h-1.001,v-.5)),x0=Math.floor(x),y0=Math.floor(y),fx=x-x0,fy=y-y0,i=y0*w+x0;
            return sd[i]*(1-fx)*(1-fy)+sd[i+1]*fx*(1-fy)+sd[i+w]*(1-fx)*fy+sd[i+w+1]*fx*fy;};
        const codeAt=(u,v)=>{const x=Math.max(0,Math.min(w-1,Math.floor(u))),y=Math.max(0,Math.min(h-1,Math.floor(v)));return code[y*w+x];};
        const NV=NX*NY,vs=new Float32Array(NV),inc=new Uint8Array((NX-1)*(NY-1)),used=new Uint8Array(NV);
        for(let i=0;i<NY;i++)for(let j=0;j<NX;j++)vs[i*NX+j]=sdAt(j*ST+.5,i*ST+.5);
        for(let i=0;i<NY-1;i++)for(let j=0;j<NX-1;j++){const a=i*NX+j;if(vs[a]>0||vs[a+1]>0||vs[a+NX]>0||vs[a+NX+1]>0){inc[i*(NX-1)+j]=1;used[a]=used[a+1]=used[a+NX]=used[a+NX+1]=1;}}
        // cortes transversais: cada trecho contínuo de uma linha do desenho é uma elipse (largura do desenho, profundidade
        // proporcional). Braços, pescoço e cabeça viram cilindros redondos; tronco e vestido, volumes ovais e cones.
        // Em cima e embaixo só um chanfro curto (o topo do ombro e a barra não "estufam" como almofada).
        const FH=bot-top,capPx=.1*FH,rowRun=(u,v)=>{const y=Math.max(0,Math.min(h-1,Math.floor(v))),x=Math.max(0,Math.min(w-1,Math.floor(u))),r=y*w;if(!code[r+x])return null;let l=x,rr=x;while(l>0&&code[r+l-1])l--;while(rr<w-1&&code[r+rr+1])rr++;return [l,rr+1];};
        const colRun=(u,v)=>{const y=Math.max(0,Math.min(h-1,Math.floor(v))),x=Math.max(0,Math.min(w-1,Math.floor(u)));if(!code[y*w+x])return null;let t=y,b=y;while(t>0&&code[(t-1)*w+x])t--;while(b<h-1&&code[(b+1)*w+x])b++;return [t,b+1];};
        const kOf=hw=>.6+.32*Math.exp(-hw/(.045*FH));
        // tom de cada vértice e distância (em vértices) até outro tom: relevo das facetas
        const vc=new Uint8Array(NV);for(let i=0;i<NY;i++)for(let j=0;j<NX;j++){let c=codeAt(j*ST+.5,i*ST+.5);if(!c&&used[i*NX+j]){for(let r=1;r<=3&&!c;r++)for(let di=-r;di<=r&&!c;di++)for(let dj=-r;dj<=r&&!c;dj++)c=codeAt(j*ST+.5+dj,i*ST+.5+di);}vc[i*NX+j]=c||8;}
        const shOf=c=>{const lum=(c-1)/14*255;return Math.max(.25,Math.min(1.42,1+((lum-128)/128)*.86));},vsh=new Float32Array(NV);
        for(let i=0;i<NY;i++)for(let j=0;j<NX;j++){let s=0,n=0;for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){const c=codeAt(j*ST+.5+dj,i*ST+.5+di);if(c){s+=shOf(c)*(di||dj?1:2);n+=di||dj?1:2;}}vsh[i*NX+j]=n?s/n:shOf(vc[i*NX+j]);}
        const td=new Uint8Array(NV).fill(3);for(let i=0;i<NY;i++)for(let j=0;j<NX;j++){const a=i*NX+j;if(vs[a]<=0){td[a]=0;continue;}
            for(let r=1;r<3;r++){let hit=false;for(let di=-r;di<=r&&!hit;di++)for(let dj=-r;dj<=r;dj++){const ii=i+di,jj=j+dj;if(ii<0||jj<0||ii>=NY||jj>=NX)continue;const b=ii*NX+jj;if(vs[b]>0&&Math.abs(vc[b]-vc[a])>1){hit=true;break;}}if(hit){td[a]=r;break;}}}
        const anc=(k)=>{const m=/^custom:([\d.]+),([\d.]+)$/.exec(String(k||''));if(m)return [Number(m[1]),Number(m[2])];return anchors[k]||anchors.chest||[.5,.38];};
        const AH=anc('head'),AC=anchors.chest||[.5,.38],AB=anchors.belly||[.5,.52],cxPx=AC[0]*w;
        const X=u=>(u-cxPx)*KP,Y=v=>(bot-v)*KP;
        // posições: vértices de fora encostam no contorno (gradiente da distância), com z=0
        const P=new Float32Array(NV*3),Z=new Float32Array(NV);
        for(let i=0;i<NY;i++)for(let j=0;j<NX;j++){const a=i*NX+j;if(!used[a])continue;let u=j*ST+.5,v=i*ST+.5,s=vs[a];
            if(s<=0){const gx=sdAt(u+1,v)-sdAt(u-1,v),gy=sdAt(u,v+1)-sdAt(u,v-1),gl=Math.hypot(gx,gy)||1,mv=Math.max(-ST*1.5,s);u-=gx/gl*mv;v-=gy/gl*mv;Z[a]=0;}
            else{const rr=rowRun(u,v),cr=colRun(u,v);let z=0;if(rr&&cr){const hw=(rr[1]-rr[0])/2,xn=(u-(rr[0]+hw))/hw,zr=Math.min(hw*kOf(hw),capPx)*Math.sqrt(Math.max(0,1-xn*xn));
                    const hv=(cr[1]-cr[0])/2,r0=Math.min(hv,.035*FH),dv=Math.min(v-cr[0],cr[1]-v),q=1-Math.min(dv,r0)/r0,zc=dv>=r0?1e9:r0*kOf(r0)*Math.sqrt(Math.max(0,1-q*q))*(hv<=.035*FH?1:Math.max(1,zr/(r0*kOf(r0))));
                    z=Math.min(zr,zc);}Z[a]=z*KP;}
            P[a*3]=X(u);P[a*3+1]=Y(v);P[a*3+2]=0;}
        // suaviza o volume (tira os degraus da grade); a borda fica em z=0. Depois entra o relevo das facetas.
        {const T=new Float32Array(NV);for(let it=0;it<3;it++){T.set(Z);for(let i=1;i<NY-1;i++)for(let j=1;j<NX-1;j++){const a=i*NX+j;if(vs[a]<=0)continue;
                Z[a]=T[a]*.4+(T[a-1]+T[a+1]+T[a-NX]+T[a+NX])*.15;}}
            const rl=new Float32Array(NV);for(let a=0;a<NV;a++)if(vs[a]>0)rl[a]=H*.0045*(td[a]/3)*(.55+.9*vc[a]/15);
            for(let i=1;i<NY-1;i++)for(let j=1;j<NX-1;j++){const a=i*NX+j;if(vs[a]>0)Z[a]+=rl[a]*.5+(rl[a-1]+rl[a+1]+rl[a-NX]+rl[a+NX])*.125;}}
        // cor: degradê vertical das três cores (como o vitral do criador) vezes o tom do desenho
        const colOf=(a,back)=>{const i=Math.floor(a/NX),yf=Math.min(1,Math.max(0,i*ST/h)),seg=yf<.5?0:1,l=yf<.5?yf*2:(yf-.5)*2,base=cols[seg].map((c,k)=>c+(cols[seg+1][k]-c)*l);
            const sh=vsh[a]*(back?.82:1);return base.map(c=>Math.min(1,c*sh));};
        // juntas (em coordenadas da imagem) e partes por célula
        const vNeck=(AH[1]+(AC[1]-AH[1])*.55)*h,vWaist=AB[1]*h,vHip=vWaist+.045*h,vKnee=vHip+(bot-vHip)*.46;
        const lab=new Uint8Array((NX-1)*(NY-1));// 0 body 1 upper 2 head 3 hem
        {const ci=Math.min(NY-2,Math.floor(AH[1]*h/ST)),cj=Math.min(NX-2,Math.floor(AH[0]*w/ST)),st=[];let best=-1,bd=1e9;
            for(let i=0;i<NY-1;i++)for(let j=0;j<NX-1;j++)if(inc[i*(NX-1)+j]&&(i+.5)*ST<vNeck){const d=(i-ci)**2+(j-cj)**2;if(d<bd){bd=d;best=i*(NX-1)+j;}}
            if(best>=0){lab[best]=2;st.push(best);while(st.length){const c=st.pop(),i=Math.floor(c/(NX-1)),j=c%(NX-1);[[1,0],[-1,0],[0,1],[0,-1]].forEach(([di,dj])=>{const ii=i+di,jj=j+dj;if(ii<0||jj<0||ii>=NY-1||jj>=NX-1)return;const b=ii*(NX-1)+jj;if(inc[b]&&!lab[b]&&(ii+.5)*ST<vNeck){lab[b]=2;st.push(b);}});}}}
        for(let i=0;i<NY-1;i++)for(let j=0;j<NX-1;j++){const c=i*(NX-1)+j;if(!inc[c]||lab[c]===2)continue;const v=(i+.5)*ST;lab[c]=v<vWaist?1:v>vKnee&&!seated?3:0;}
        // normais suaves por lado (frente z>0, costas z<0)
        const NF=new Float32Array(NV*3),NB=new Float32Array(NV*3),pos=(a,sg)=>[P[a*3],P[a*3+1],Z[a]*sg];
        const tris=[];for(let i=0;i<NY-1;i++)for(let j=0;j<NX-1;j++){const c=i*(NX-1)+j;if(!inc[c])continue;const a=i*NX+j,b=a+1,d=a+NX,cc=d+1;tris.push([a,d,cc,lab[c]],[a,cc,b,lab[c]]);
            // emendas: a célula da junta também entra na parte vizinha (sem fresta quando as partes giram)
            const ex=new Set();[[1,0],[-1,0],[0,1],[0,-1]].forEach(([di,dj])=>{const ii=i+di,jj=j+dj;if(ii<0||jj<0||ii>=NY-1||jj>=NX-1)return;const b2=ii*(NX-1)+jj;if(inc[b2]&&lab[b2]!==lab[c])ex.add(lab[b2]);});
            ex.forEach(L=>tris.push([a,d,cc,L,1],[a,cc,b,L,1]));}
        const acc=(N,t,sg)=>{const A=pos(t[0],sg),B=pos(t[1],sg),C=pos(t[2],sg),u=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],v=[C[0]-A[0],C[1]-A[1],C[2]-A[2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
            for(let k=0;k<3;k++){const q=t[k]*3;N[q]+=n[0]*sg;N[q+1]+=n[1]*sg;N[q+2]+=n[2]*sg;}};
        tris.forEach(t=>{if(t[4])return;acc(NF,t,1);acc(NB,t,-1);});
        // dobra para sentar: quadril e joelhos, só na faixa central (asas e capas apenas encolhem)
        const yH=Y(vHip),yK=Y(vKnee),drop=yH-yK,bnd=H*.035,sm=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
        let hw=0;{const r=Math.floor(vHip);let x0=Math.floor(cxPx),x1=x0;while(x0>0&&code[r*w+x0-1])x0--;while(x1<w-1&&code[r*w+x1+1])x1++;hw=Math.max(.06*(bot-top),(x1-x0)/2)*KP;}
        const rotYZ=(p,cy,cz,al)=>{const y=p[1]-cy,z=p[2]-cz,c=Math.cos(al),s=Math.sin(al);return [p[0],cy+y*c-z*s,cz+y*s+z*c];};
        const seatX=(p,n)=>{if(!seated)return [p,n];const y=p[1];if(y>=yH+bnd)return [[p[0],y-drop,p[2]],n];
            const a2=Math.PI/2*sm((yK+bnd-y)/(2*bnd)),s1=sm((yH+bnd-y)/(2*bnd)),a1=-Math.PI/2*s1,kz=1-.5*s1,p2=[p[0],y,p[2]*kz],nl=Math.hypot(n[0],n[1],n[2]/kz)||1,n2=[n[0]/nl,n[1]/nl,n[2]/kz/nl];
            let q=rotYZ(p2,yK,0,a2);q=rotYZ(q,yH,0,a1);q[1]-=drop;let m=rotYZ(n2,0,0,a2);m=rotYZ(m,0,0,a1);
            const wx=1-sm((Math.abs(p[0])-hw*1.1)/(H*.08));if(wx>=1)return [q,m];
            const c=[p[0],y>=yH?y-drop:y*(yH-drop)/yH,p[2]];return [[c[0]+(q[0]-c[0])*wx,c[1]+(q[1]-c[1])*wx,c[2]+(q[2]-c[2])*wx],[n[0]+(m[0]-n[0])*wx,n[1]+(m[1]-n[1])*wx,n[2]+(m[2]-n[2])*wx]];};
        const zOff=seated?-drop*.42:0;
        const PARTS=['body','upper','head','hem'],D={body:[],upper:[],head:[],hem:[]},E=.05;
        const emit=(arr,a,sg)=>{const N=sg>0?NF:NB,q=a*3,l=Math.hypot(N[q],N[q+1],N[q+2])||1,[p,n]=seatX(pos(a,sg),[N[q]/l,N[q+1]/l,N[q+2]/l]),c=colOf(a,sg<0);arr.push(p[0],p[1],p[2]+zOff,n[0],n[1],n[2],c[0],c[1],c[2],E);};
        tris.forEach(t=>{const arr=D[PARTS[t[3]]];[0,1,2].forEach(k=>emit(arr,t[k],1));[0,2,1].forEach(k=>emit(arr,t[k],-1));});
        // acabamento lapidado: normal da face (como as outras gems), com um pouco da normal suave para não ficar ruidoso
        if(o.smooth!==true)PARTS.forEach(k=>{const d=D[k];for(let i=0;i<d.length;i+=30){const ux=d[i+10]-d[i],uy=d[i+11]-d[i+1],uz=d[i+12]-d[i+2],vx=d[i+20]-d[i],vy=d[i+21]-d[i+1],vz=d[i+22]-d[i+2];
            let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz);if(!(l>1e-12))continue;nx/=l;ny/=l;nz/=l;
            for(let j=i;j<i+30;j+=10){const a=d[j+3]*.25+nx*.75,b=d[j+4]*.25+ny*.75,c=d[j+5]*.25+nz*.75,m=Math.hypot(a,b,c)||1;d[j+3]=a/m;d[j+4]=b/m;d[j+5]=c/m;}}});
        const J=(u,v)=>{const p=seatX([X(u),Y(v),0],[0,0,1])[0];return [p[0],p[1],p[2]+zOff];};
        const pv={root:[0,0,0],body:J(cxPx,vHip),upper:J(cxPx,vWaist),head:J(AH[0]*w,vNeck),hem:J(cxPx,vKnee)};
        const parts={root:{data:[],pivot:pv.root,parent:null}};
        parts.body={data:D.body,pivot:pv.body,parent:'root'};parts.upper={data:D.upper,pivot:pv.upper,parent:'body'};parts.head={data:D.head,pivot:pv.head,parent:'upper'};
        if(D.hem.length)parts.hem={data:D.hem,pivot:pv.hem,parent:'body'};
        // gema de identidade, encravada na frente
        {const ga=anc(o.gemPos||'chest'),gu=ga[0]*w,gv=ga[1]*h,j=Math.max(0,Math.min(NX-1,Math.round((gu-.5)/ST))),i=Math.max(0,Math.min(NY-1,Math.round((gv-.5)/ST))),a=i*NX+j;
            const ci=Math.min(NY-2,i),cj=Math.min(NX-2,j),lb=inc[ci*(NX-1)+cj]?lab[ci*(NX-1)+cj]:1,pn=PARTS[lb]||'upper';
            const [p,n]=seatX([X(gu),Y(gv),Math.max(Z[a],H*.01)],[0,0,1]),SZ={mini:.36,tiny:.5,small:.64,medium:.8,large:1}[o.gemSize]||.8;
            const mb=mesh();setStone0(mb,'diamond',{color:o.color},[p[0],p[1],p[2]+zOff],n,H*.034*SZ);parts[pn].data=parts[pn].data.concat(mb.data);parts[pn].stones=[{caste:'diamond',p:[p[0],p[1],p[2]+zOff],n,s:H*.034*SZ,color:o.color}];}
        // trono (só sentada): encosto alto e assento facetados na cor da Diamante
        if(seated){let zb=0;for(let a=0;a<NV;a++)if(used[a]&&P[a*3+1]>yH)zb=Math.max(zb,Z[a]);const mb=mesh(),c0=cols[0],c1=c0.map(v=>v*.5+.06),c2=c0.map(v=>v*.34+.04),gold=mix(c0,[1,.96,.86],.62),glass=mix(c0,[1,1,1],.4);
            const zB=-zb-.1+zOff,W=Math.max(hw*1.5,H*.17),ys=yK-H*.02,top=Math.max(H*.92,Y(AH[1]*h)-drop+H*.1),dz=drop*.9;
            // encosto: painel com friso, moldura dourada e arco de pontas de cristal
            mb.box(-W,0,zB-.3,W,top,zB,c2,.03,{col2:c1});mb.box(-W*.72,ys+H*.06,zB-.02,W*.72,top-H*.07,zB+.03,c1,.06,{col2:c2});
            [-1,1].forEach(sg=>mb.box(sg*W-.12,0,zB-.34,sg*W+.12,top+.05,zB+.06,gold,.1));mb.box(-W-.12,top-.06,zB-.34,W+.12,top+.1,zB+.06,gold,.1);
            mb.crystal(0,top+.1,zB-.14,W*.3,H*.16,0,4,glass,.14,{rot:Math.PI/4,col2:gold});[-1,1].forEach(sg=>{mb.crystal(sg*W*.55,top+.1,zB-.14,W*.15,H*.09,0,4,glass,.12,{rot:Math.PI/4,col2:gold});mb.crystal(sg*W,top+.1,zB-.14,W*.1,H*.06,0,4,gold,.12,{rot:Math.PI/4});});
            // assento e braços
            mb.box(-W*.95,0,zB,W*.95,ys,zB+dz,c1,.03,{col2:c2});mb.box(-W*.98,ys-.08,zB,W*.98,ys+.02,zB+dz+.05,gold,.08);
            [-1,1].forEach(sg=>{mb.box(sg*W*.95-.16*sg,0,zB,sg*W*.95+.16*sg,ys+H*.12,zB+dz*.85,c2,.04,{col2:c1});mb.box(sg*W*.95-.2*sg,ys+H*.12,zB,sg*W*.95+.2*sg,ys+H*.13+.08,zB+dz*.9,gold,.1);
                mb.crystal(sg*W*.95,ys+H*.13+.08,zB+dz*.85,.13,.32,0,4,glass,.14,{rot:Math.PI/4});});
            parts.throne={data:mb.data,pivot:[0,0,0],parent:'root'};}
        const r={caste:'diamond',style:'diamond3d',dia3d:true,diaStyle:style,seated,H:seated?(()=>{let m=H*.6;for(let i=1;i<D.head.length;i+=10)if(D.head[i]>m)m=D.head[i];return m;})():H,
            parts,clips:['idle','walk','bow'],legLen:H*.3,smoke:cols[0],gemCol:mix(cols[0],[1,1,1],.35),gemAt:o.gemPos||'chest',variant:style,variantName:G.label};
        DIA_CACHE.set(K,r);if(DIA_CACHE.size>24)DIA_CACHE.delete(DIA_CACHE.keys().next().value);return r;}
    // ---------------- Diamante esculpida: anatomia modelada + vestido torneado na largura exata da silhueta +
    // ornamentos (coroa, auréola, gola, ombreiras, asas, cabelo) recortados do desenho como placas de cristal.
    // braços como no desenho: cotovelo e mão (coordenadas da imagem) do lado esquerdo e direito da figura na tela; null = sob o manto
    const DIA_ARMS={regal:[[.2,.47],[.06,.48],[.8,.47],[.94,.48]],slender:[[.2,.5],[.14,.61],[.66,.42],[.81,.27]],broad:null,radiant:[[.27,.55],[.27,.66],[.85,.43],[.68,.47]],
        'regal-angular':null,calice:[[.18,.43],[.1,.57],[.82,.43],[.89,.57]],veu:null,pinaculo:[[.19,.15],[.12,.05],[.81,.15],[.87,.05]],asas:[[.34,.45],[.31,.58],[.66,.45],[.69,.58]]};
    // poses da Diamante esculpida: passos lentos (o vestido balança, os braços acompanham), reverência, respiração
    function diaSculptPose(rig,clip,t,o){o=o||{};const P={},f=o.freq||.5,ph=t*f*Math.PI*2,br=Math.sin(t*.9),bow=clip==='bow'?Math.sin(Math.min(1,(t%3)/2.4)*Math.PI):0;
        P.head={ry:.1*Math.sin(t*.21)*(rig.seated?1.6:1),rx:.025*Math.sin(t*.33)+.16*bow};P.body={rx:.012*br+.2*bow,rz:.006*Math.sin(t*.4)};
        if(!rig.seated&&(clip==='walk'||clip==='run')){const sn=Math.sin(ph),c=Math.cos(ph);P.hips={t:[0,Math.abs(c)*rig.H*.005,0],rz:sn*.012};P.skirt={rx:-c*.05,rz:sn*.03};P.body.ry=-sn*.035;P.body.rx+=.03;
            P.armL={rx:sn*.07};P.armR={rx:-sn*.07};P.head.ry=sn*.03;}
        else if(!rig.seated)P.skirt={rz:.008*Math.sin(t*.5)};
        return P;}
    function diaThrone(mb,cols,H,hw,zB,ys,top,dz){const c0=cols[0],c1=c0.map(v=>v*.5+.06),c2=c0.map(v=>v*.34+.04),gold=mix(c0,[1,.96,.86],.62),glass=mix(c0,[1,1,1],.4),W=Math.max(hw*1.5,H*.17);
        mb.box(-W,0,zB-.3,W,top,zB,c2,.03,{col2:c1});mb.box(-W*.72,ys+H*.06,zB-.02,W*.72,top-H*.07,zB+.03,c1,.06,{col2:c2});
        [-1,1].forEach(sg=>mb.box(sg*W-.12,0,zB-.34,sg*W+.12,top+.05,zB+.06,gold,.1));mb.box(-W-.12,top-.06,zB-.34,W+.12,top+.1,zB+.06,gold,.1);
        mb.crystal(0,top+.1,zB-.14,W*.3,H*.16,0,4,glass,.14,{rot:Math.PI/4,col2:gold});[-1,1].forEach(sg=>{mb.crystal(sg*W*.55,top+.1,zB-.14,W*.15,H*.09,0,4,glass,.12,{rot:Math.PI/4,col2:gold});mb.crystal(sg*W,top+.1,zB-.14,W*.1,H*.06,0,4,gold,.12,{rot:Math.PI/4});});
        mb.box(-W*.95,0,zB,W*.95,ys,zB+dz,c1,.03,{col2:c2});mb.box(-W*.98,ys-.08,zB,W*.98,ys+.02,zB+dz+.05,gold,.08);
        [-1,1].forEach(sg=>{mb.box(sg*W*.95-.16*sg,0,zB,sg*W*.95+.16*sg,ys+H*.12,zB+dz*.85,c2,.04,{col2:c1});mb.box(sg*W*.95-.2*sg,ys+H*.12,zB,sg*W*.95+.2*sg,ys+H*.13+.08,zB+dz*.9,gold,.1);
            mb.crystal(sg*W*.95,ys+H*.13+.08,zB+dz*.85,.13,.32,0,4,glass,.14,{rot:Math.PI/4});});return mb;}
    function diaSculpt(o){const style=o.style,G=diaGrid(style);if(!G)return null;
        const cols=[o.color,o.color2,o.color3].map(c=>hex(c||o.color||'#f1f5f9')),seated=!!o.seated;
        const KEY=['S',style,cols.map(c=>c.map(v=>v.toFixed(3)).join(',')).join('|'),seated?1:0,o.gemPos||'chest',o.gemSize||'medium'].join('#');if(DIA_CACHE.has(KEY))return DIA_CACHE.get(KEY);
        const {w,h,code,sd,top,bot,anchors}=G,FH=bot-top,H=DIA_H,KP=H/FH,A=k=>anchors[k];
        const AH=A('head')||[.5,.2],AC=A('chest')||[.5,.38],AB=A('belly')||[.5,.52],AS=A('shoulder')||[.33,.32],cxPx=AC[0]*w;
        const X=u=>(u-cxPx)*KP,Y=v=>(bot-v)*KP,U=x=>x/KP+cxPx,V=y=>bot-y/KP;
        const cAt=(u,v)=>{const x=Math.floor(u),y=Math.floor(v);return x<0||y<0||x>=w||y>=h?0:code[y*w+x];};
        const shOf=c=>{const lum=(c-1)/14*255;return Math.max(.25,Math.min(1.42,1+((lum-128)/128)*.86));};
        const toneAt=(u,v)=>{let s=0,n=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const c=cAt(u+dx,v+dy);if(c){s+=shOf(c);n++;}}if(n)return s/n;for(let r=2;r<8;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const c=cAt(u+dx,v+dy);if(c)return shOf(c);}return 1;};
        const colAt=(x,y,back)=>{const u=U(x),v=V(y),yf=Math.min(1,Math.max(0,v/h)),seg=yf<.5?0:1,l=yf<.5?yf*2:(yf-.5)*2,b=cols[seg].map((c,k)=>c+(cols[seg+1][k]-c)*l),s=toneAt(u,v)*(back?.8:1);return b.map(c=>Math.min(1,c*s));};
        // marcos do corpo
        const yHeadC=Y(AH[1]*h)-.012*H,rH=.05*H,xHead=X(AH[0]*w)*.6,yNeck=yHeadC-rH*1.05,yShould=yNeck-.03*H,yWaist=Math.min(Y(AB[1]*h),yShould-.17*H),yHip=yWaist-.06*H;
        const ws=Math.max(.075*H,Math.min(.115*H,Math.abs(AS[0]*w-cxPx)*KP*1.12)),ww=.052*H,wc=.075*H;
        // vestido: meia-largura e centro por linha (trecho que contém o centro), filtrados
        const run=v=>{const y=Math.max(0,Math.min(h-1,Math.floor(v)));let x=Math.floor(cxPx);if(!code[y*w+x]){let f=-1;for(let d=1;d<20&&f<0;d++){if(code[y*w+x+d])f=x+d;else if(code[y*w+x-d])f=x-d;}if(f<0)return null;x=f;}let l=x,r=x;while(l>0&&code[y*w+l-1])l--;while(r<w-1&&code[y*w+r+1])r++;return [l,r+1];};
        const vTop=V(yWaist+.02*H),gr=[];for(let v=vTop;v<=bot;v+=1.5){const R=run(Math.min(bot-.5,v));gr.push(R?[(R[1]-R[0])/2*KP,((R[0]+R[1])/2-cxPx)*KP]:[ww,0]);}
        const med=(a,i,k,j)=>{const s=[];for(let d=-k;d<=k;d++)s.push(a[Math.max(0,Math.min(a.length-1,i+d))][j]);s.sort((p,q)=>p-q);return s[k];};
        let GW=gr.map((_,i)=>[med(gr,i,5,0),med(gr,i,5,1)]);GW=GW.map((g,i)=>{let a=0,b=0,n=0;for(let d=-3;d<=3;d++){const q=GW[Math.max(0,Math.min(GW.length-1,i+d))];a+=q[0];b+=q[1];n++;}return [a/n,b/n];});
        GW.forEach((g,i)=>{const t=Math.min(1,i/14);g[0]=Math.max(ww*.9,ww+(g[0]-ww)*t);if(i)g[0]=Math.max(GW[i-1][0]-1.5*KP*.7,Math.min(g[0],GW[i-1][0]+1.5*KP*.45));});
        // malhas por parte
        const PB={hips:mesh(),body:mesh(),head:mesh(),armL:mesh(),armR:mesh(),foreL:mesh(),foreR:mesh(),skirt:mesh()};
        // quadrilátero com cor por vértice (os tons do desenho seguem o vestido sem blocos) e normal da face (lapidado)
        const vq=(mb,a,b,c,d,E)=>{for(const T of [[a,b,c],[a,c,d]]){const [p,q,r]=T,ux=q[0]-p[0],uy=q[1]-p[1],uz=q[2]-p[2],vx=r[0]-p[0],vy=r[1]-p[1],vz=r[2]-p[2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
            for(const P of T){const c=colAt(P[0],P[1],P[2]<-.02);mb.data.push(P[0],P[1],P[2],nx,ny,nz,c[0],c[1],c[2],E);}}};
        // anel elíptico: lista de [y,cx,cz,rx,rz]
        const loft=(mb,R,n,E,capT,capB)=>{const ring=(r,i)=>{const a=i/n*Math.PI*2;return [r[1]+Math.sin(a)*r[3],r[0],r[2]+Math.cos(a)*r[4]];};
            for(let k=0;k<R.length-1;k++)for(let i=0;i<n;i++){const a=ring(R[k],i),b=ring(R[k],i+1),c=ring(R[k+1],i+1),d=ring(R[k+1],i);vq(mb,a,b,c,d,E);}
            if(capB){const r=R[0];for(let i=0;i<n;i++)mb.tri([r[1],r[0],r[2]],ring(r,i+1),ring(r,i),colAt(r[1],r[0],0),E);}
            if(capT){const r=R[R.length-1];for(let i=0;i<n;i++)mb.tri([r[1],r[0],r[2]],ring(r,i),ring(r,i+1),colAt(r[1],r[0],0),E);}};
        // tronco (do quadril ao pescoço) e pescoço
        const TR=[[yHip,0,0,ww*1.18,ww*.8],[yWaist,0,0,ww,ww*.68],[(yWaist*2+yShould)/3,0,.004*H,wc*.92,wc*.62],[(yWaist+yShould*2)/3,0,.006*H,wc,wc*.66],[yShould-.012*H,0,0,ws*.96,wc*.6],[yShould+.006*H,0,0,ws*.62,wc*.5],[yNeck-.008*H,xHead*.3,0,.026*H,.024*H],[yNeck+.03*H,xHead*.5,0,.024*H,.022*H]];
        loft(PB.body,TR,14,.04,true,true);
        // cabeça
        {const mb=PB.head,c=[xHead,yHeadC,0];ell(mb,c,rH*.86,rH*1.06,rH*.92,colAt(xHead,yHeadC,0),.05,{lat:6,lon:12});
            const ey=yHeadC+rH*.12,ec=cols[0].map(v=>v*.25);[-1,1].forEach(s=>ell(mb,[xHead+s*rH*.34,ey,rH*.82],rH*.15,rH*.09,rH*.06,ec,.25,{lat:3,lon:6}));}
        // vestido
        {const R=GW.map((g,i)=>{const y=yWaist+.02*H-i*1.5*KP;return [Math.max(0,y),g[1],-Math.max(0,g[0]-ww)*.08,g[0],Math.min(g[0]*.8,.17*H)];});loft(PB.skirt,R,22,.04,false,true);}
        // braços: posados como no desenho (cotovelo e mão medidos na silhueta); sob o manto ficam recolhidos e invisíveis
        const AR=DIA_ARMS[style],sh={L:[ws-.018*H,yShould-.012*H,0],R:[-(ws-.018*H),yShould-.012*H,0]},ar=.017*H,el={},hd={};
        const seg=(mb,P,Q,r0,r1)=>{const R=[];for(let k=0;k<=4;k++){const t=k/4;R.push([P[1]+(Q[1]-P[1])*t,P[0]+(Q[0]-P[0])*t,P[2]+(Q[2]-P[2])*t,r0+(r1-r0)*t,r0+(r1-r0)*t]);}
            const up=Q[1]>P[1];loft(mb,up?R:R.reverse(),8,.05,true,true);};
        ['L','R'].forEach(sd=>{const S=sh[sd];let E,F;if(AR){const q=sd==='L'?AR.slice(2):AR.slice(0,2);E=[X(q[0][0]*w),Y(q[0][1]*h),.02*H];F=[X(q[1][0]*w),Y(q[1][1]*h),.04*H];
                if(Math.sign(E[0])!==Math.sign(S[0])&&Math.abs(E[0])>.02*H)S[0]=-S[0];}
            else{E=[S[0]*.85,S[1]-.18*H,-.02*H];F=[S[0]*.7,S[1]-.34*H,.01*H];}
            el[sd]=E;hd[sd]=F;if(!AR)return;seg(PB['arm'+sd],S,E,ar*1.05,ar*.85);seg(PB['fore'+sd],E,F,ar*.85,ar*.55);
            const d=[F[0]-E[0],F[1]-E[1],F[2]-E[2]],l=Math.hypot(...d)||1,Hc=[F[0]+d[0]/l*.03*H,F[1]+d[1]/l*.03*H,F[2]+d[2]/l*.03*H];
            {const T=[F[0]+d[0]/l*.07*H,F[1]+d[1]/l*.07*H,F[2]+d[2]/l*.07*H],R=[[0,ar*.55,ar*.5],[.25,ar*.95,ar*.42],[.6,ar*.85,ar*.36],[1,ar*.2,ar*.15]].map(([t,rx,rz])=>[F[1]+(T[1]-F[1])*t,F[0]+(T[0]-F[0])*t,F[2]+(T[2]-F[2])*t,rx,rz]);loft(PB['fore'+sd],T[1]>F[1]?R:R.reverse(),6,.05,true,true);}ell(PB['arm'+sd],S,ar*1.3,ar*1.25,ar*1.2,colAt(S[0],S[1],0),.04,{lat:4,lon:8});hd[sd]=Hc;});
        const LA=Math.hypot(el.L[0]-sh.L[0],el.L[1]-sh.L[1]),LF=Math.hypot(hd.L[0]-el.L[0],hd.L[1]-el.L[1]);
        // cobertura do corpo modelado (em pixels) para recortar os ornamentos
        const covered=(u,v)=>{const x=X(u),y=Y(v);if((x-xHead)**2/(rH*.95)**2+(y-yHeadC)**2/(rH*1.15)**2<1)return true;
            if(y<=yWaist+.02*H&&y>=0){const i=Math.round((yWaist+.02*H-y)/(1.5*KP));const g=GW[Math.max(0,Math.min(GW.length-1,i))];if(Math.abs(x-g[1])<g[0]*1.02)return true;}
            if(y>=yHip&&y<=yNeck+.03*H){for(let k=0;k<TR.length-1;k++){const a=TR[k],b=TR[k+1];if(y>=a[0]&&y<=b[0]){const t=(y-a[0])/(b[0]-a[0]||1),rx=a[3]+(b[3]-a[3])*t,cx=a[1]+(b[1]-a[1])*t;if(Math.abs(x-cx)<rx*1.05)return true;}}}
            if(AR)for(const sd of ['L','R']){const cap=(P,Q,r)=>{const dx=Q[0]-P[0],dy=Q[1]-P[1],t=Math.max(0,Math.min(1,((x-P[0])*dx+(y-P[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-P[0]-dx*t,y-P[1]-dy*t)<r;};
                if(cap(sh[sd],el[sd],.045*H)||cap(el[sd],hd[sd],.04*H)||Math.hypot(x-hd[sd][0],y-hd[sd][1])<.06*H)return true;}
            return false;};
        // ornamentos: o que sobra do desenho. Peças finas fora da cabeça entre ombro e quadril são os braços desenhados (já modelados).
        const om=new Uint8Array(w*h);let nOrn=0;for(let v=0;v<h;v++)for(let u=0;u<w;u++){const i=v*w+u;if(!code[i]||covered(u+.5,v+.5))continue;om[i]=1;nOrn++;}
        if(nOrn){const oIn=edt(om,w,h),oOut=edt(om.map(v=>1-v),w,h),F=new Float32Array(w*h);for(let i=0;i<w*h;i++)F[i]=om[i]?oIn[i]-.5:-(oOut[i]-.5);
            const ST=2,NX=Math.floor((w-1)/ST)+1,NY=Math.floor((h-1)/ST)+1,sdO=(u,v)=>{const x=Math.max(0,Math.min(w-1.001,u-.5)),y=Math.max(0,Math.min(h-1.001,v-.5)),x0=Math.floor(x),y0=Math.floor(y),fx=x-x0,fy=y-y0,i=y0*w+x0;return F[i]*(1-fx)*(1-fy)+F[i+1]*fx*(1-fy)+F[i+w]*(1-fx)*fy+F[i+w+1]*fx*fy;};
            const vs=new Float32Array(NX*NY);for(let i=0;i<NY;i++)for(let j=0;j<NX;j++)vs[i*NX+j]=sdO(j*ST+.5,i*ST+.5);
            const pos=(i,j,sg)=>{const a=i*NX+j,s=vs[a];let u=j*ST+.5,v=i*ST+.5;if(s<=0){const gx=sdO(u+1,v)-sdO(u-1,v),gy=sdO(u,v+1)-sdO(u,v-1),gl=Math.hypot(gx,gy)||1,mv=Math.max(-ST*1.5,s);u-=gx/gl*mv;v-=gy/gl*mv;}const x=X(u),y=Y(v),head=y>yNeck,tc=(head?.024:.011)*H/KP,dd=Math.max(0,Math.min(s,tc)),q=1-dd/tc,z=s>0?tc*Math.sqrt(Math.max(0,1-q*q))*KP:0,zo=head&&Math.hypot(x-xHead,y-yHeadC)>rH*.8?-rH*.45:0;return [x,y,zo+sg*z];};
            for(let i=0;i<NY-1;i++)for(let j=0;j<NX-1;j++){const a=i*NX+j;if(!(vs[a]>0||vs[a+1]>0||vs[a+NX]>0||vs[a+NX+1]>0))continue;const vC=(i+.5)*ST,yC=Y(vC),pn=yC>yNeck?'head':yC>yWaist?'body':'skirt';
                for(const sg of [1,-1]){const P=[pos(i,j,sg),pos(i,j+1,sg),pos(i+1,j+1,sg),pos(i+1,j,sg)];if(sg>0)vq(PB[pn],P[0],P[3],P[2],P[1],.07);else vq(PB[pn],P[0],P[1],P[2],P[3],.07);}}}
        // gema
        {const ga=(()=>{const m=/^custom:([\d.]+),([\d.]+)$/.exec(String(o.gemPos||''));return m?[+m[1],+m[2]]:anchors[o.gemPos||'chest']||AC;})(),gx=X(ga[0]*w),gy=Y(ga[1]*h);
            let p=[gx,gy,.07*H],pn='body';if(gy>yNeck){p=[xHead+(gx-xHead)*.4,Math.max(gy,yHeadC+rH*.4),rH*.86];pn='head';}else if(gy<yWaist){const i=Math.round((yWaist+.02*H-gy)/(1.5*KP)),g=GW[Math.max(0,Math.min(GW.length-1,i))];p=[gx,gy,Math.min(g[0]*.8,.17*H)*Math.sqrt(Math.max(.05,1-((gx-g[1])/g[0])**2))];pn='skirt';}
            else p=[gx*.7,gy,wc*.64];const SZ={mini:.36,tiny:.5,small:.64,medium:.8,large:1}[o.gemSize]||.8;setStone0(PB[pn],'diamond',{color:o.color},p,[0,0,1],H*.03*SZ);}
        // sentada: o vestido dobra no quadril (coxas para a frente) e nos joelhos; o resto desce junto; vem o trono
        let drop=0,zOff=0;if(seated){const yH=yHip,yK=Math.max(.2*H,yHip-.22*H),bnd=H*.035,sm=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};drop=yH-yK;zOff=-drop*.45;
            const hw=(GW[Math.round(.06*H/(1.5*KP))]||GW[0])[0],rot=(p,cy,cz,al)=>{const y=p[1]-cy,z=p[2]-cz,c=Math.cos(al),sn=Math.sin(al);return [p[0],cy+y*c-z*sn,cz+y*sn+z*c];};
            const seatX=(p,n)=>{const y=p[1];if(y>=yH+bnd)return [[p[0],y-drop,p[2]],n];const a2=Math.PI/2*sm((yK+bnd-y)/(2*bnd)),s1=sm((yH+bnd-y)/(2*bnd)),a1=-Math.PI/2*s1,kz=1-.45*s1,p2=[p[0],y,p[2]*kz];
                let q=rot(p2,yK,0,a2);q=rot(q,yH,0,a1);q[1]-=drop;let m=rot([n[0],n[1],n[2]/kz],0,0,a2);m=rot(m,0,0,a1);const ml=Math.hypot(...m)||1;m=m.map(v=>v/ml);
                const wx=1-sm((Math.abs(p[0])-hw*1.15)/(H*.08));if(wx>=1)return [q,m];const c=[p[0],y>=yH?y-drop:y*(yH-drop)/yH,p[2]];return [[c[0]+(q[0]-c[0])*wx,c[1]+(q[1]-c[1])*wx,c[2]+(q[2]-c[2])*wx],n];};
            for(const k in PB){const d=PB[k].data;for(let i=0;i<d.length;i+=10){if(k==='skirt'){const [q,m]=seatX([d[i],d[i+1],d[i+2]],[d[i+3],d[i+4],d[i+5]]);d[i]=q[0];d[i+1]=q[1];d[i+2]=q[2]+zOff;d[i+3]=m[0];d[i+4]=m[1];d[i+5]=m[2];}else{d[i+1]-=drop;d[i+2]+=zOff;}}}
            [sh.L,sh.R,el.L,el.R].forEach(q=>{q[1]-=drop;q[2]+=zOff;});
            const tb=mesh();diaThrone(tb,cols,H,hw,-wc*.7-.1+zOff,yK-H*.02,Math.max(H*.9,yHeadC-drop+H*.12),drop*.9);PB.throne=tb;}
        const parts={hips:{data:PB.hips.data,pivot:[0,yHip-drop,zOff],parent:null},skirt:{data:PB.skirt.data,pivot:[0,yHip-drop,zOff],parent:'hips'},body:{data:PB.body.data,pivot:[0,yWaist-drop,zOff],parent:'hips'},
            head:{data:PB.head.data,pivot:[xHead*.4,yNeck-drop,zOff],parent:'body'},armL:{data:PB.armL.data,pivot:sh.L,parent:'body'},armR:{data:PB.armR.data,pivot:sh.R,parent:'body'},
            foreL:{data:PB.foreL.data,pivot:el.L,parent:'armL'},foreR:{data:PB.foreR.data,pivot:el.R,parent:'armR'}};
        if(PB.throne)parts.throne={data:PB.throne.data,pivot:[0,0,0],parent:null};
        const r={caste:'diamond',style:'diamond3d',dia3d:true,sculpt:true,diaStyle:style,seated,H:H-drop,parts,clips:['idle','walk','bow'],legLen:H*.3,armLen:LA+LF,smoke:cols[0],gemCol:mix(cols[0],[1,1,1],.35),gemAt:o.gemPos||'chest',variant:style,variantName:G.label};
        DIA_CACHE.set(KEY,r);if(DIA_CACHE.size>24)DIA_CACHE.delete(DIA_CACHE.keys().next().value);return r;}
    // Marching cubes (tabela de triângulos de Paul Bourke, via three.js, MIT): suaviza malhas facetadas.
    // Cada sólido fechado é preenchido em voxels por paridade de raios ao longo de Z; a casca também é marcada
    // (peças finas não somem). O volume é borrado (gaussiana separável) e a superfície iso 0,5 é extraída com
    // normais do gradiente e cores interpoladas dos voxels.
    const MC_TRI=',083,019,183981,12a,08312a,92a029,2832a8a98,3b2,0b28b0,19023b,1b219b98b,3a1ba3,0a108a8ba,3903b9ba9,98aa8b,478,430734,019847,419471731,12a847,34730412a,92a902847,2a9297273794,8473b2,b47b24204,90184723b,47b94b9b2921,3a13ba784,1ba14b1047b4,47890b9bab03,47b4b99ba,954,954083,054150,854835315,12a954,30812a495,52a542402,2a5325354348,95423b,0b208b495,05401523b,21525828b485,a3ba13954,4950818a18ba,54050b5bab03,54858aa8b,978579,930953573,078017157,153357,978957a12,a12950530573,802825857a52,2a5253357,7957893b2,95797292027b,23b018178157,b21b17715,958857a13a3b,5705097b010aba0,ba0b03a50807570,ba57b5,a65,0835a6,9015a6,1831985a6,165261,165126308,965906026,598582526328,23ba65,b08b20a65,01923b5a6,5a61929b298b,63b653513,08b0b50515b6,3b6036065059,65969bb98,5a6478,43047365a,1905a6847,a65197173794,612651478,125526304347,847905065026,739794329596269,3b2784a65,5a647242027b,01947823b5a6,9219b294b7b45a6,8473b53515b6,51b5b610b7b404b,059065036b63847,65969b4797b9,a4964a,4a649a083,a01a60640,83181686461a,149124264,308129249264,024426,832824426,a49a64b23,08228b49a4a6,3b201606461a,64161a48121b8b1,964936913b63,8b1810b61914641,3b6360064,648b68,7a678a89a,0730a709a67a,a671a7178180,a67a71173,126168189867,269291679093739,780706602,732672,23ba68a89867,20727b09767a9a7,1801781a767a23b,b21b17a61671,896867916b63136,091b67,7807063b0b60,7b6,76b,308b76,019b76,819831b76,a126b7,12a3086b7,2902a96b7,6b72a3a83a98,723627,708760620,276237019,162186198876,a76a17137,a7617a187108,03707a0a96a7,76a7a88a9,684b86,36b306046,86b846901,946963931b36,6846b82a1,12a30b06b046,4b846b0292a9,a93a32943b36463,823842462,042462,190234246438,194142246,8138618466a1,a10a06604,4634386a3039a93,a946a4,49576b,083495b76,50154076b,b76834354315,954a1276b,6b712a083495,76b54a42a402,348354325a52b76,723762549,954086062687,362376150540,628687218485158,954a16176137,16a176107870954,40a4a503a6a737a,76a7a854a48a,6956b9b89,36b063056095,0b805b01556b,6b3635531,12a95b9b8b56,0b306b09656912a,b85b56805a52025,6b36352a3a53,589528562382,956960062,158180568382628,156216,13616a386569896,a10a06950560,03856a,a56,b5a75b,b5ab75830,5b75ab190,a75ab7981831,b12b71751,08312717572b,9759279022b7,75272b592328982,25a235375,820852875a25,9015a35373a2,982921872a25752,135375,087071175,903935537,987597,5845a8ab8,5045b05abb30,01984a8aba45,ab4a45b34941314,2512852b8458,04b0b345b2b151b,0250592b5458b85,9452b3,25a352345384,5a2524420,3a235a385458019,5a2524192942,845853351,045105,845853905035,945,4b749b9ab,0834979b79ab,1ab1b414074b,3143481a474bab4,4b79b492b912,9749b791b2b1083,b74b42240,b74b42834324,29a279237749,9a7974a27870207,37a3a274a1a040a,1a2874,491417713,491417081871,403743,487,9a8ab8,30939bb9a,01a0a88ab,31ab3a,12b1b99b8,30939b1292b9,02b80b,32b,23828aa89,9a2092,23828a0181a8,1a2,138918,091,038,'.split(',').map(c=>[...c].map(ch=>parseInt(ch,16)));
    const MC_C=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]],MC_E=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
    // distância de um ponto a um triângulo (Ericson, Real-Time Collision Detection 5.1.5); devolve [dist², ...]
    function ptTri2(p,a,b,c){const ab=V3.sub(b,a),ac=V3.sub(c,a),ap=V3.sub(p,a),D=V3.dot3,d1=D(ab,ap),d2=D(ac,ap);let q;
        if(d1<=0&&d2<=0)q=a;else{const bp=V3.sub(p,b),d3=D(ab,bp),d4=D(ac,bp);if(d3>=0&&d4<=d3)q=b;else{const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)q=V3.add(a,V3.mul(ab,d1/(d1-d3)));
        else{const cp=V3.sub(p,c),d5=D(ab,cp),d6=D(ac,cp);if(d6>=0&&d5<=d6)q=c;else{const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)q=V3.add(a,V3.mul(ac,d2/(d2-d6)));
        else{const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0)q=V3.add(b,V3.mul(V3.sub(c,b),(d4-d3)/((d4-d3)+(d5-d6))));else{const dn=1/(va+vb+vc);q=V3.add(a,V3.add(V3.mul(ab,vb*dn),V3.mul(ac,vc*dn)));}}}}}}
        const d=V3.sub(p,q);return d[0]*d[0]+d[1]*d[1]+d[2]*d[2];}
    // Campo de distância com sinal: dentro/fora pela paridade de raios em Z (sólidos fechados), distância exata
    // aos triângulos numa faixa estreita; borrado de leve e extraído um pouco para fora (peças finas continuam lá).
    function marchSmooth(solids,h0,o){o=o||{};const out=[];let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
        solids.forEach(s=>s.tris.forEach(t=>t.forEach(p=>{for(let a=0;a<3;a++){if(p[a]<mn[a])mn[a]=p[a];if(p[a]>mx[a])mx[a]=p[a];}})));if(mn[0]>mx[0])return out;
        // voxel adaptado ao tamanho da parte: partes pequenas (cabeça, braços) ganham grade mais fina
        const vol=(mx[0]-mn[0]+.2)*(mx[1]-mn[1]+.2)*(mx[2]-mn[2]+.2),h=Math.max(h0*.55,Math.min(h0*1.25,Math.cbrt(vol/(o.cells||420000))));
        const pad=4*h,O=mn.map(v=>v-pad),NX=Math.ceil((mx[0]-mn[0]+2*pad)/h)+1,NY=Math.ceil((mx[1]-mn[1]+2*pad)/h)+1,NZ=Math.ceil((mx[2]-mn[2]+2*pad)/h)+1,NXY=NX*NY,N=NXY*NZ;
        const BAND=2.5*h,F=new Float32Array(N).fill(BAND*BAND),CD=new Float32Array(N).fill(1e9),C=new Float32Array(N*4),IN=new Uint8Array(N),id=(i,j,k)=>k*NXY+j*NX+i,clipOK=(s,i,j,k)=>!s.clip||s.clip([O[0]+i*h,O[1]+j*h,O[2]+k*h]);
        // dentro/fora por paridade de raios nos três eixos; vale a maioria (2 de 3), o que apaga riscos de raios rasantes
        const NN=[NX,NY,NZ],ST=[1,NX,NXY];
        for(const s of solids){const VT=new Uint8Array(N);
            for(const ax of [2,1,0]){const ua=(ax+1)%3,va=(ax+2)%3,hits=new Map();
                for(const T of s.tris){const [a,b,c]=T,u0=Math.max(0,Math.ceil((Math.min(a[ua],b[ua],c[ua])-O[ua])/h)),u1=Math.min(NN[ua]-1,Math.floor((Math.max(a[ua],b[ua],c[ua])-O[ua])/h)),
                        v0=Math.max(0,Math.ceil((Math.min(a[va],b[va],c[va])-O[va])/h)),v1=Math.min(NN[va]-1,Math.floor((Math.max(a[va],b[va],c[va])-O[va])/h)),
                        d=(b[ua]-a[ua])*(c[va]-a[va])-(c[ua]-a[ua])*(b[va]-a[va]);if(Math.abs(d)<1e-12)continue;
                    for(let jv=v0;jv<=v1;jv++)for(let iu=u0;iu<=u1;iu++){const x=O[ua]+iu*h+1.3e-5,y=O[va]+jv*h+2.7e-5,u=((b[ua]-x)*(c[va]-y)-(c[ua]-x)*(b[va]-y))/d,v=((c[ua]-x)*(a[va]-y)-(a[ua]-x)*(c[va]-y))/d,w=1-u-v;
                        if(u<0||v<0||w<0)continue;const z=u*a[ax]+v*b[ax]+w*c[ax],key=jv*NN[ua]+iu;let L=hits.get(key);if(!L)hits.set(key,L=[]);L.push(z);}}
                hits.forEach((L,key)=>{if(L.length<2)return;L.sort((p,q)=>p-q);const iu=key%NN[ua],jv=(key-iu)/NN[ua],base=iu*ST[ua]+jv*ST[va];
                    for(let p=0;p+1<L.length;p+=2){const k0=Math.max(0,Math.ceil((L[p]-O[ax])/h)),k1=Math.min(NN[ax]-1,Math.floor((L[p+1]-O[ax])/h));for(let k=k0;k<=k1;k++)VT[base+k*ST[ax]]++;}});}
            for(let k=0;k<NZ;k++)for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){const v=id(i,j,k);if(VT[v]>=2&&clipOK(s,i,j,k))IN[v]=1;}
            // faixa: distância exata ao triângulo mais próximo, que também dá a cor do voxel
            for(const [a,b,c] of s.tris){const lo=[0,1,2].map(q=>Math.max(0,Math.floor((Math.min(a[q],b[q],c[q])-BAND-O[q])/h))),hi=[0,1,2].map((q,r)=>Math.min([NX,NY,NZ][r]-1,Math.ceil((Math.max(a[q],b[q],c[q])+BAND-O[q])/h)));
                for(let k=lo[2];k<=hi[2];k++)for(let j=lo[1];j<=hi[1];j++)for(let i=lo[0];i<=hi[0];i++){const v=id(i,j,k),P=[O[0]+i*h,O[1]+j*h,O[2]+k*h],d2=ptTri2(P,a,b,c),cd=Math.sqrt(d2)-(s.bias||0)*h;if(d2>=F[v]&&cd>=CD[v])continue;
                    if(s.clip&&!s.clip(P))continue;if(d2<F[v])F[v]=d2;if(cd>=CD[v])continue;CD[v]=cd;const q=v*4;C[q]=s.col[0];C[q+1]=s.col[1];C[q+2]=s.col[2];C[q+3]=s.e||0;}}}
        const rmin=(o.thin??.65)*h;for(let v=0;v<N;v++){const d=Math.sqrt(F[v]);F[v]=(IN[v]?-d:d)-rmin;}// peças finas viram casca de espessura mínima
        // um corte (o cotovelo) também é borda: fora do lado da parte, o campo sobe
        // borra: gaussiana separável
        const K=[.06,.24,.4,.24,.06],T=new Float32Array(N);for(let it=0;it<(o.blur??1);it++)for(const [st,nn] of [[1,NX],[NX,NY],[NXY,NZ]]){T.set(F);
            for(let v=0;v<N;v++){const pos=Math.floor(v/st)%nn;let s=0;for(let r=-2;r<=2;r++){const p=Math.max(0,Math.min(nn-1,pos+r));s+=K[r+2]*T[v+(p-pos)*st];}F[v]=s;}}
        const iso=(o.grow??.3)*h,G=(i,j,k,a)=>{const v=id(i,j,k),st=a===0?1:a===1?NX:NXY,p=a===0?i:a===1?j:k,nn=a===0?NX:a===1?NY:NZ;return (p+1<nn?F[v+st]:F[v])-(p>0?F[v-st]:F[v]);};
        // marching cubes com vértices soldados (um por aresta da grade), depois suavização de Taubin (λ/μ, não encolhe)
        const VI=new Map(),P=[],CO=[],TR=[],f=new Float32Array(8),ax=[0,0,0];
        const vert=(i,j,k,e)=>{const [p0,p1]=MC_E[e],A=MC_C[p0],B=MC_C[p1];let a=0;if(A[1]!==B[1])a=1;else if(A[2]!==B[2])a=2;
            const lo=[i+Math.min(A[0],B[0]),j+Math.min(A[1],B[1]),k+Math.min(A[2],B[2])],key=id(lo[0],lo[1],lo[2])*3+a;let r=VI.get(key);if(r!==undefined)return r;
            const t=Math.max(0,Math.min(1,(iso-f[p0])/((f[p1]-f[p0])||1e-9))),va=id(i+A[0],j+A[1],k+A[2]),vb=id(i+B[0],j+B[1],k+B[2]);
            P.push(O[0]+(i+A[0]+(B[0]-A[0])*t)*h,O[1]+(j+A[1]+(B[1]-A[1])*t)*h,O[2]+(k+A[2]+(B[2]-A[2])*t)*h);
            const qa=va*4,qb=vb*4,ha=C[qa]+C[qa+1]+C[qa+2]>0,hb=C[qb]+C[qb+1]+C[qb+2]>0,wa=ha?1-t:0,wb=hb?t:0,ws=wa+wb||1;for(let c=0;c<4;c++)CO.push((C[qa+c]*wa+C[qb+c]*wb)/ws);
            r=P.length/3-1;VI.set(key,r);return r;};
        for(let k=0;k<NZ-1;k++)for(let j=0;j<NY-1;j++)for(let i=0;i<NX-1;i++){let ci=0;for(let n=0;n<8;n++){const c=MC_C[n],x=F[id(i+c[0],j+c[1],k+c[2])];f[n]=x;if(x<iso)ci|=1<<n;}
            const L=MC_TRI[ci];if(!L.length)continue;for(let q=0;q<L.length;q+=3){const a=vert(i,j,k,L[q]),b=vert(i,j,k,L[q+1]),c=vert(i,j,k,L[q+2]);if(a!==b&&b!==c&&a!==c)TR.push(a,b,c);}}
        const NV=P.length/3,deg=new Uint16Array(NV),nb=[];for(let v=0;v<NV;v++)nb.push([]);
        for(let t=0;t<TR.length;t+=3)for(let e=0;e<3;e++){const a=TR[t+e],b=TR[t+(e+1)%3];if(!nb[a].includes(b)){nb[a].push(b);nb[b].push(a);}}
        const Q=new Float32Array(NV*3);for(let it=0;it<(o.smoothIt??40)*2;it++){const lam=it%2?(o.mu||-.63):.6;
            for(let v=0;v<NV;v++){const N0=nb[v];if(!N0.length){Q[v*3]=P[v*3];Q[v*3+1]=P[v*3+1];Q[v*3+2]=P[v*3+2];continue;}let x=0,y=0,z=0;for(const u of N0){x+=P[u*3];y+=P[u*3+1];z+=P[u*3+2];}const n=N0.length;
                Q[v*3]=P[v*3]+lam*(x/n-P[v*3]);Q[v*3+1]=P[v*3+1]+lam*(y/n-P[v*3+1]);Q[v*3+2]=P[v*3+2]+lam*(z/n-P[v*3+2]);}
            for(let q=0;q<NV*3;q++)P[q]=Q[q];}
        const NO=new Float32Array(NV*3);for(let t=0;t<TR.length;t+=3){const a=TR[t]*3,b=TR[t+1]*3,c=TR[t+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];
            const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;for(const q of [a,b,c]){NO[q]+=nx;NO[q+1]+=ny;NO[q+2]+=nz;}}
        // a orientação da tabela é a mesma em todo o volume; o gradiente do campo diz qual lado é fora
        let sgn=0;for(let v=0;v<NV&&v<400;v++){const i=Math.round((P[v*3]-O[0])/h),j=Math.round((P[v*3+1]-O[1])/h),k=Math.round((P[v*3+2]-O[2])/h);if(i<1||j<1||k<1||i>=NX-1||j>=NY-1||k>=NZ-1)continue;
            const g=[F[id(i+1,j,k)]-F[id(i-1,j,k)],F[id(i,j+1,k)]-F[id(i,j-1,k)],F[id(i,j,k+1)]-F[id(i,j,k-1)]];sgn+=g[0]*NO[v*3]+g[1]*NO[v*3+1]+g[2]*NO[v*3+2];}const fl=sgn<0?-1:1;
        for(let v=0;v<NV;v++){const l=Math.hypot(NO[v*3],NO[v*3+1],NO[v*3+2])||1;NO[v*3]*=fl/l;NO[v*3+1]*=fl/l;NO[v*3+2]*=fl/l;}
        for(let t=0;t<TR.length;t++){const v=TR[t];out.push(P[v*3],P[v*3+1],P[v*3+2],NO[v*3],NO[v*3+1],NO[v*3+2],CO[v*4],CO[v*4+1],CO[v*4+2],CO[v*4+3]);}
        return out;}
    // Diamantes geométricas: modelos low-poly facetados (assets/diamond-models, ~1,80 m) em escala de Diamante.
    // Cada grupo do .obj vira uma parte do esqueleto (saia, corpo, cabeça, braços divididos no cotovelo) e ganha um papel de cor.
    const diaModels=()=>(typeof window!=='undefined'&&window.GempireDiamondModels)||(typeof globalThis!=='undefined'&&globalThis.GempireDiamondModels)||null;
    const DGEO_PART=[[/Cabeca|Cabelo|Coroa|Elmo|Capuz|Halo|Orbita/,'head'],[/Bracos|Bracadeira/,'arm'],[/Vestido|Painel|Paineis|Tunica|Manto|Capa|Cauda|Saia/,'skirt']];
    const DGEO_ROLE=[[/^Cabeca|^Bracos/,'skin'],[/Capuz|Capa|Manto|Cauda/,'cape'],[/Cabelo|Elmo|Escuro/,'hair'],[/Coroa|Broche|Halo|Orbita|Raios/,'crystal'],[/Asas/,'wing'],
        [/Painel|Paineis|Corpete|Gola|Ombreira|Bracadeira|Cinto|Bufos/,'accent']];
    function diaGeo(o){const MD=diaModels(),style=o.style,D=MD&&MD[style];if(!D)return null;
        const cols=[o.color,o.color2,o.color3].map(c=>hex(c||o.color||'#f1f5f9')),seated=!!o.seated;
        const KEY=['G',style,cols.map(c=>c.map(v=>v.toFixed(3)).join(',')).join('|'),seated?1:0,o.gemPos||'chest',o.gemSize||'medium',o.smooth===false?0:1,o.blur,o.thin,o.cells,o.smoothIt].join('#');if(DIA_CACHE.has(KEY))return DIA_CACHE.get(KEY);
        const smooth=o.smooth!==false,H=DIA_H,K=H/1.8,V=[];for(let i=0;i<D.v.length;i+=3)V.push([D.v[i]/1e3*K,D.v[i+1]/1e3*K,D.v[i+2]/1e3*K]);
        const c0=cols[0],gl=cols[1],W=[1,1,1],dk=(c,k)=>c.map(v=>v*k);
        const ROLE={main:c0,skin:mix(c0,W,.5),cape:dk(c0,.66),hair:dk(c0,.5),crystal:mix(gl,W,.35),wing:mix(gl,W,.2),accent:mix(mix(c0,gl,.45),W,.22)},EMI={crystal:.3,wing:.16,skin:.05};
        const partOf=n=>{for(const [re,p] of DGEO_PART)if(re.test(n))return p;return 'body';},roleOf=n=>{for(const [re,r] of DGEO_ROLE)if(re.test(n))return r;return 'main';};
        const yMin=(re,f)=>{let m=f;D.g.forEach(([n,F])=>{if(re.test(n))F.forEach(fc=>fc.forEach(i=>{m=Math.min(m,V[i][1]);}));});return m;};
        const yTorso=yMin(/^Torso/,1e9),yWaist=yTorso<1e8?yTorso:.55*H,yHip=yWaist-.06*H,yNeck=yMin(/^Cabeca/,.79*H);
        // braços: centro das tampas (leque) de cada tubo; ombro = o mais interno, mão = o mais distante; cotovelo no anel do meio
        const arms={};{const fanC=new Map();D.g.forEach(([n,F])=>{if(!/Bracos/.test(n))return;F.forEach(fc=>{if(fc.length===3){fanC.set(fc[0],(fanC.get(fc[0])||0)+1);}});});
            for(const s of [1,-1]){const C=[...fanC].filter(([i,c])=>c>=4&&V[i][0]*s>0).map(([i])=>V[i]);if(!C.length)continue;
                const S=C.reduce((a,b)=>Math.abs(b[0])<Math.abs(a[0])?b:a),Hd=C.reduce((a,b)=>Math.hypot(...V3.sub(b,S))>Math.hypot(...V3.sub(a,S))?b:a),ax=V3.sub(Hd,S),L2=ax[0]**2+ax[1]**2+ax[2]**2||1;
                const tOf=p=>((p[0]-S[0])*ax[0]+(p[1]-S[1])*ax[1]+(p[2]-S[2])*ax[2])/L2,ts=[];D.g.forEach(([n,F])=>{if(!/Bracos|Bracadeira/.test(n))return;F.forEach(fc=>fc.forEach(i=>{if(V[i][0]*s>0)ts.push(tOf(V[i]));}));});
                ts.sort((a,b)=>a-b);const cl=[];ts.forEach(t=>{const c=cl[cl.length-1];if(c&&t-c[1]<.02){c[1]=t;c[2]+=t;c[3]++;}else cl.push([t,t,t,1]);});
                const cm=cl.map(c=>c[2]/c[3]).filter(t=>t>.2&&t<.8);const tE=cm.length?cm.reduce((a,b)=>Math.abs(b-.5)<Math.abs(a-.5)?b:a):.5;
                let E=[0,0,0],ne=0;D.g.forEach(([n,F])=>{if(!/Bracos/.test(n))return;const seen=new Set();F.forEach(fc=>fc.forEach(i=>{if(seen.has(i)||V[i][0]*s<=0)return;seen.add(i);if(Math.abs(tOf(V[i])-tE)<.02){E=V3.add(E,V[i]);ne++;}}));});
                E=ne?V3.mul(E,1/ne):V3.add(S,V3.mul(ax,tE));arms[s>0?'L':'R']={S:S.slice(),E,Hd,tOf,tE};}}
        const PB={hips:mesh(),body:mesh(),head:mesh(),armL:mesh(),armR:mesh(),foreL:mesh(),foreR:mesh(),skirt:mesh()};
        // vizinhança por componente (para a normal apontar para fora) e cor levemente variada por face, como pedra lapidada
        const RN=rng(seedOf(style)*31+7),dropE=seated?yHip-Math.max(.2*H,yHip-.22*H):0;
        // sentada, as asas encolhem para cima para não atravessar o chão
        let wMin=1e9;D.g.forEach(([n,F])=>{if(/Asas/.test(n))F.forEach(fc=>fc.forEach(i=>{wMin=Math.min(wMin,V[i][1]);}));});const wTop=yWaist+.2*H,wK=seated&&wMin<1e8?Math.min(1,(wTop-dropE-.02*H)/(wTop-wMin)):1;
        const WP=p=>wK<1&&p[1]<wTop?[p[0],wTop-(wTop-p[1])*wK,p[2]]:p;
        const SOL={};D.g.forEach(([n,F])=>{const pt=partOf(n),role=roleOf(n),col=ROLE[role],E=EMI[role]||.03,sol=new Map();
            const par=new Int32Array(V.length).fill(-1),fd=i=>{while(par[i]!==i&&par[i]>=0){par[i]=par[par[i]]>=0?par[par[i]]:par[i];i=par[i];}return i;};
            F.forEach(fc=>fc.forEach(i=>{if(par[i]<0)par[i]=i;}));F.forEach(fc=>{const r=fd(fc[0]);fc.forEach(i=>{const q=fd(i);if(q!==r)par[q]=r;});});
            const cen=new Map();F.forEach(fc=>fc.forEach(i=>{const r=fd(i);let c=cen.get(r);if(!c)cen.set(r,c=[0,0,0,0,new Set()]);if(!c[4].has(i)){c[4].add(i);c[0]+=V[i][0];c[1]+=V[i][1];c[2]+=V[i][2];c[3]++;}}));
            F.forEach(fc=>{let tg=pt;if(pt==='arm'){const cx=fc.reduce((a,i)=>a+V[i][0],0);const sd=cx>0?'L':'R',A=arms[sd];if(!A)tg='body';else{const mt=Math.min(...fc.map(i=>A.tOf(V[i])));tg=(mt>=A.tE-.01?'fore':'arm')+sd;}}
                const c=cen.get(fd(fc[0])),cc=[c[0]/c[3],c[1]/c[3],c[2]/c[3]],sh=.93+RN()*.12,fcol=col.map(v=>Math.min(1,v*sh));
                const wf=role==='wing'?WP:(p=>p);for(let k=1;k<fc.length-1;k++){let a=wf(V[fc[0]]),b=wf(V[fc[k]]),d=wf(V[fc[k+1]]);const nn=V3.cross(V3.sub(b,a),V3.sub(d,a)),m=V3.mul(V3.add(V3.add(a,b),d),1/3);
                    if(nn[0]*(m[0]-cc[0])+nn[1]*(m[1]-cc[1])+nn[2]*(m[2]-cc[2])<0){const t=b;b=d;d=t;}PB[tg].tri(a,b,d,fcol,E);
                    const st=pt==='arm'&&arms[tg.slice(-1)]?'arm'+tg.slice(-1):tg,sk=st+'|'+fd(fc[0]);let S0=sol.get(sk);if(!S0)sol.set(sk,S0={tg:st,tris:[],col,e:E,bias:role==='main'||role==='cape'?0:.8});S0.tris.push([a,b,d]);}});
            // cada sólido vai para a sua parte; o braço inteiro vai para braço e antebraço, cortado no cotovelo
            sol.forEach(S0=>{if(pt==='arm'&&/^arm/.test(S0.tg)){const sd=S0.tg.slice(-1),A=arms[sd];(SOL['arm'+sd]=SOL['arm'+sd]||[]).push(Object.assign({},S0,{clip:p=>A.tOf(p)<A.tE}));(SOL['fore'+sd]=SOL['fore'+sd]||[]).push(Object.assign({},S0,{clip:p=>A.tOf(p)>=A.tE}));}
                else (SOL[S0.tg]=SOL[S0.tg]||[]).push(S0);});});
        let GEM=null;
        // gema: raio vindo da frente no ponto do criador (âncora da silhueta levada à altura do modelo)
        {const G=diaGrid(style),an=G?G.anchors:{},ga=(()=>{const m=/^custom:([\d.]+),([\d.]+)$/.exec(String(o.gemPos||''));return m?[+m[1],+m[2]]:an[o.gemPos||'chest']||an.chest||[.5,.38];})();
            const top=G?G.top/G.h:0,bot=G?G.bot/G.h:1,gy=(bot-ga[1])/(bot-top)*1.8*K*.97,gx=G?(ga[0]-(an.chest||[.5])[0])*G.w/((G.bot-G.top)||1)*1.8*K:0;
            let best=null;for(const k of ['head','body','skirt','foreL','foreR','armL','armR']){const d=PB[k].data;for(let i=0;i<d.length;i+=30){const A=[d[i],d[i+1],d[i+2]],B=[d[i+10],d[i+11],d[i+12]],C=[d[i+20],d[i+21],d[i+22]];
                    const e1=V3.sub(B,A),e2=V3.sub(C,A),det=e1[0]*e2[1]-e1[1]*e2[0];if(Math.abs(det)<1e-9)continue;const u=((gx-A[0])*e2[1]-(gy-A[1])*e2[0])/det,v=(e1[0]*(gy-A[1])-e1[1]*(gx-A[0]))/det;
                    if(u<0||v<0||u+v>1)continue;const z=A[2]+e1[2]*u+e2[2]*v;if(!best||z>best.z)best={z,k,n:[d[i+3],d[i+4],d[i+5]]};}}
            const SZ={mini:.36,tiny:.5,small:.64,medium:.8,large:1}[o.gemSize]||.8;if(best){const n=best.n[2]<0?V3.mul(best.n,-1):best.n;GEM={k:best.k,p:[gx,gy,best.z],n,s:H*.03*SZ};}}
        // suaviza cada parte com marching cubes (a pedra e o trono continuam lapidados)
        if(smooth)for(const k in SOL){const m=mesh(),d=marchSmooth(SOL[k],H*(o.voxel||.009),{blur:o.blur??0,grow:0,cells:o.cells||140000,thin:o.thin??.5,smoothIt:o.smoothIt});for(let i=0;i<d.length;i++)m.data.push(d[i]);PB[k]=m;}
        // sentada: o vestido (subdividido para dobrar) gira no quadril e no joelho; o resto desce junto; vem o trono
        let drop=0,zOff=0;const sh={L:arms.L?arms.L.S:[.1*H,yWaist+.1*H,0],R:arms.R?arms.R.S:[-.1*H,yWaist+.1*H,0]},el={L:arms.L?arms.L.E:sh.L.slice(),R:arms.R?arms.R.E:sh.R.slice()};
        let seatP=p=>p.slice();
        if(seated){const d0=PB.skirt.data;let hw=0;for(let i=0;i<d0.length;i+=10)if(Math.abs(d0[i+1]-yHip)<.15*H&&d0[i+2]>-.05*H)hw=Math.max(hw,Math.abs(d0[i]));hw=Math.min(hw||.12*H,.16*H);
            const yH=yHip,yK=Math.max(.2*H,yHip-.22*H),bnd=H*.035,sm=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};drop=yH-yK;zOff=-drop*.45;
            const rot=(p,cy,cz,al)=>{const y=p[1]-cy,z=p[2]-cz,c=Math.cos(al),sn=Math.sin(al);return [p[0],cy+y*c-z*sn,cz+y*sn+z*c];};
            const seatX=p=>{const y=p[1];if(y>=yH+bnd)return [p[0],y-drop,p[2]];const s1=sm((yH+bnd-y)/(2*bnd)),a2=Math.PI/2*sm((yK+bnd-y)/(2*bnd)),a1=-Math.PI/2*s1,p2=[p[0],y,p[2]*(1-.45*s1)];
                let q=rot(p2,yK,0,a2);q=rot(q,yH,0,a1);q[1]-=drop;const wx=1-sm((Math.abs(p[0])-hw*1.1)/(H*.08));if(wx>=1)return q;const c=[p[0],y>=yH?y-drop:y*(yH-drop)/yH,p[2]];return [c[0]+(q[0]-c[0])*wx,c[1]+(q[1]-c[1])*wx,c[2]+(q[2]-c[2])*wx];};
            // subdivide os triângulos do vestido até lado < L para que a dobra fique lisa por facetas pequenas
            if(smooth){for(let i=0;i<d0.length;i+=10){const p=[d0[i],d0[i+1],d0[i+2]],q=seatX(p),e=seatX([p[0]+d0[i+3]*.02,p[1]+d0[i+4]*.02,p[2]+d0[i+5]*.02]),nn=V3.norm(V3.sub(e,q));d0[i]=q[0];d0[i+1]=q[1];d0[i+2]=q[2]+zOff;d0[i+3]=nn[0];d0[i+4]=nn[1];d0[i+5]=nn[2];}}else{
            const L=.09*H,out=[],put=(a,b,c,s)=>{const l=Math.max(Math.hypot(...V3.sub(a,b)),Math.hypot(...V3.sub(b,c)),Math.hypot(...V3.sub(c,a)));
                if(l>L&&Math.min(a[1],b[1],c[1])<yH+bnd*2){const ab=V3.mul(V3.add(a,b),.5),bc=V3.mul(V3.add(b,c),.5),ca=V3.mul(V3.add(c,a),.5);put(a,ab,ca,s);put(ab,b,bc,s);put(ca,bc,c,s);put(ab,bc,ca,s);return;}out.push([a,b,c,s]);};
            for(let i=0;i<d0.length;i+=30)put([d0[i],d0[i+1],d0[i+2]],[d0[i+10],d0[i+11],d0[i+12]],[d0[i+20],d0[i+21],d0[i+22]],[d0[i+3],d0[i+4],d0[i+5],d0[i+6],d0[i+7],d0[i+8],d0[i+9]]);
            const sk=mesh();out.forEach(([a,b,c,s])=>{const A=seatX(a),B=seatX(b),C=seatX(c);[A,B,C].forEach(p=>p[2]+=zOff);const n0=V3.cross(V3.sub(B,A),V3.sub(C,A));const fl=n0[0]*s[0]+n0[1]*s[1]+n0[2]*s[2];
                const nb=V3.cross(V3.sub(b,a),V3.sub(c,a)),or=nb[0]*s[0]+nb[1]*s[1]+nb[2]*s[2];(fl*or>=0?sk.tri(A,B,C,[s[3],s[4],s[5]],s[6]):sk.tri(A,C,B,[s[3],s[4],s[5]],s[6]));});PB.skirt=sk;}
            seatP=p=>{const q=seatX(p);q[2]+=zOff;return q;};
            for(const k in PB){if(k==='skirt')continue;const d=PB[k].data;for(let i=0;i<d.length;i+=10){d[i+1]-=drop;d[i+2]+=zOff;}}
            [sh.L,sh.R,el.L,el.R].forEach(q=>{q[1]-=drop;q[2]+=zOff;});if(GEM&&GEM.k!=='skirt'){GEM.p[1]-=drop;GEM.p[2]+=zOff;}else if(GEM)GEM.p=seatP(GEM.p);
            let zB=0;for(const k of ['body','skirt']){const d=PB[k].data;for(let i=0;i<d.length;i+=10)if(d[i+1]>yK)zB=Math.min(zB,d[i+2]);}
            const tb=mesh();diaThrone(tb,cols,H,hw,Math.max(zB,-.3*H)-.06,yK-H*.02,Math.max(H*.92,yNeck-drop+H*.2),drop*.9+(-zOff)*.3);PB.throne=tb;}
        if(GEM)setStone0(PB[GEM.k],'diamond',{color:o.color},V3.add(GEM.p,V3.mul(GEM.n,smooth?H*.006:0)),GEM.n,GEM.s);
        const parts={hips:{data:PB.hips.data,pivot:[0,yHip-drop,zOff],parent:null},skirt:{data:PB.skirt.data,pivot:[0,yHip-drop,zOff],parent:'hips'},body:{data:PB.body.data,pivot:[0,yWaist-drop,zOff],parent:'hips'},
            head:{data:PB.head.data,pivot:[0,yNeck-drop,zOff],parent:'body'},armL:{data:PB.armL.data,pivot:sh.L,parent:'body'},armR:{data:PB.armR.data,pivot:sh.R,parent:'body'},
            foreL:{data:PB.foreL.data,pivot:el.L,parent:'armL'},foreR:{data:PB.foreR.data,pivot:el.R,parent:'armR'}};
        if(PB.throne)parts.throne={data:PB.throne.data,pivot:[0,0,0],parent:null};
        if(smooth)for(const k in parts)parts[k].data=Float32Array.from(parts[k].data);// malhas grandes: guarda em float32
        const B=diaBodies(),r={caste:'diamond',style:'diamond3d',dia3d:true,sculpt:true,geo:true,diaStyle:style,seated,H:H-drop,parts,clips:['idle','walk','bow'],legLen:H*.3,armLen:arms.L?Math.hypot(...V3.sub(arms.L.Hd,arms.L.S)):H*.3,
            smoke:cols[0],gemCol:mix(cols[0],[1,1,1],.35),gemAt:o.gemPos||'chest',variant:style,variantName:(B&&B[style]&&B[style].label)||style};
        DIA_CACHE.set(KEY,r);if(DIA_CACHE.size>24)DIA_CACHE.delete(DIA_CACHE.keys().next().value);return r;}
    // Diamantes geométricas no rig universal: o modelo .obj (Cálice, Véu, Pináculo, Asas…) continua o mesmo por fora, mas passa
    // a ter o esqueleto universal: braços levados a uma pose de repouso pendente (giro rígido no ombro e no cotovelo), pernas do
    // rig universal escondidas sob o vestido, e o contrato das Quartzo — anima com as poses completas (andar, golpes, esquiva…).
    const DIA_UNI=new Set(['calice','veu','pinaculo','asas']);
    function diaUni(o){const g=diaGeo(Object.assign({},o,{seated:false}));if(!g)return null;const H=g.H,G=g.parts;
        const cp=d=>{const a=new Float32Array(d.length);a.set(d);return a;},PD={};for(const k in G)PD[k]=cp(G[k].data);
        const rotFT=(a,b)=>{const v=V3.cross(a,b),c=a[0]*b[0]+a[1]*b[1]+a[2]*b[2],s=Math.hypot(v[0],v[1],v[2]);if(s<1e-8)return [1,0,0,0,1,0,0,0,1];const k=V3.mul(v,1/s),K=[0,-k[2],k[1],k[2],0,-k[0],-k[1],k[0],0],t=1-c;
            return [0,1,2,3,4,5,6,7,8].map(i=>(i%4===0?1:0)+s*K[i]+t*(K[Math.floor(i/3)*3]*K[i%3]+K[Math.floor(i/3)*3+1]*K[3+i%3]+K[Math.floor(i/3)*3+2]*K[6+i%3]));};
        const ap=(M,p)=>[M[0]*p[0]+M[1]*p[1]+M[2]*p[2],M[3]*p[0]+M[4]*p[1]+M[5]*p[2],M[6]*p[0]+M[7]*p[1]+M[8]*p[2]];
        const rotD=(d,c,M)=>{for(let i=0;i<d.length;i+=10){const q=ap(M,[d[i]-c[0],d[i+1]-c[1],d[i+2]-c[2]]),n=ap(M,[d[i+3],d[i+4],d[i+5]]);d[i]=q[0]+c[0];d[i+1]=q[1]+c[1];d[i+2]=q[2]+c[2];d[i+3]=n[0];d[i+4]=n[1];d[i+5]=n[2];}};
        const far=(d,from)=>{let b=null,bd=-1;for(let i=0;i<d.length;i+=10){const l=Math.hypot(d[i]-from[0],d[i+1]-from[1],d[i+2]-from[2]);if(l>bd){bd=l;b=[d[i],d[i+1],d[i+2]];}}return b;};
        // braços: repouso pendente (o modelo pode vir com os braços abertos ou erguidos)
        const arm={};[1,-1].forEach(e=>{const L=e>0?'L':'R',S=G['arm'+L].pivot.slice(),E0=G['fore'+L].pivot.slice(),tip0=far(PD['fore'+L],E0)||E0,a=Math.hypot(...V3.sub(E0,S)),f=Math.hypot(...V3.sub(tip0,E0));
            const dU=V3.norm([e*Math.sin(.13),-Math.cos(.13),-.03]),dF=V3.norm([e*.05,-1,.07]),R1=rotFT(V3.norm(V3.sub(E0,S)),dU);rotD(PD['arm'+L],S,R1);rotD(PD['fore'+L],S,R1);
            const E=V3.add(S,V3.mul(dU,a)),tip1=V3.add(S,ap(R1,V3.sub(tip0,S))),R2=rotFT(V3.norm(V3.sub(tip1,E)),dF);rotD(PD['fore'+L],E,R2);
            arm[e]={S,E,F:V3.add(E,V3.mul(dF,f*.8)),tip:V3.add(E,V3.mul(dF,f))};});
        // pernas do rig universal sob o vestido (quadril na altura do pivô do quadril do modelo)
        const yH=G.hips.pivot[1],dk=shade(g.smoke,-.45),U=uniRig({height:H,body:{leg:(yH-.02*H)/H,hipX:.045,thigh:.05,knee:.035,calf:.038,ankle:.022,foot:.11,mus:.2},color:'#000',suit:'#000',boots:'#000',hair:'nenhum',head:()=>{},gemAt:'nenhum',
            paint:{legs:dk},clips:[]});
        const tint=(d,c)=>{for(let i=0;i<d.length;i+=10){d[i+6]=c[0];d[i+7]=c[1];d[i+8]=c[2];}return d;};
        const parts={};['hips','skirt','body','head','armL','armR','foreL','foreR'].forEach(k=>{if(G[k])parts[k]={data:PD[k],pivot:G[k].pivot.slice(),parent:G[k].parent,stones:[]};});
        ['L','R'].forEach(L=>{const e=L==='L'?1:-1;parts['arm'+L].pivot=arm[e].S;parts['fore'+L].pivot=arm[e].E;
            ['leg','shin','foot'].forEach(n=>{const q=U.parts[n+L];parts[n+L]={data:tint(cp(q.data),n==='foot'?shade(dk,-.2):dk),pivot:q.pivot.slice(),parent:q.parent,stones:[]};});});
        const hp=parts.head.pivot,cy=parts.body.pivot[1]+(hp[1]-parts.body.pivot[1])*.62,mid=(a,b,t)=>V3.add(a,V3.mul(V3.sub(b,a),t));
        const r=Object.assign({},U,{caste:'diamond',style:'quartz',uni:true,diaUni:true,geo:true,diaStyle:g.diaStyle,variant:g.variant,variantName:g.variantName,seated:false,H,parts,smoke:g.smoke,gemCol:g.gemCol,gemAt:g.gemAt,
            hair:'',outfit:'vestido',armRest:{L:{S:arm[1].S,E:arm[1].E,F:arm[1].F},R:{S:arm[-1].S,E:arm[-1].E,F:arm[-1].F}},fist:{L:arm[1].F.slice(),R:arm[-1].F.slice()},
            armLen:Math.hypot(...V3.sub(arm[1].tip,arm[1].S)),ball:{R:H*.3,col:[g.smoke,dk]},
            pts:Object.assign({},U.pts,{L:['foreL',arm[1].F.slice()],R:['foreR',arm[-1].F.slice()],H:['head',[0,hp[1]+H*.06,H*.05]],C:['body',[0,cy,H*.08]]}),
            anch:[['body',[0,cy,0]],['body',[0,parts.body.pivot[1]+H*.02,0]],['hips',[0,yH,0]],['head',[0,hp[1]+H*.06,0]],['armL',mid(arm[1].S,arm[1].E,.5)],['armR',mid(arm[-1].S,arm[-1].E,.5)],
                ['foreL',arm[1].F.slice()],['foreR',arm[-1].F.slice()]].concat(U.anch.slice(8)),
            clips:['idle','walk','bow','attack','runpunch','dodge','powerup','hurt','hurtHeavy','stun'],sculptSkip:{face:true,neck:true,hair:true}});
        return r;}
    function diaUniPose(rig,clip,t,o){if(clip!=='bow')return null;const P=quartzPose(rig,'idle',t,o||{}),k=Math.sin(Math.min(1,(t%3)/2.4)*Math.PI);
        P.body=Object.assign({},P.body||{},{rx:((P.body&&P.body.rx)||0)+.2*k});P.head=Object.assign({},P.head||{},{rx:((P.head&&P.head.rx)||0)+.16*k});return P;}
    // Diamantes modeladas: corpo articulado (o mesmo esqueleto elegante da Pérola, em escala de Diamante) vestido com o
    // "kit" de cada silhueta do criador. A versão de relevo (diaMesh) fica para o modo o.relief.
    const DIA_KIT={regal:{hair:'coque',torso:'collant_losango',waist:'saia_longa',shoulder:'capa',acc:['halo']},
        slender:{hair:'longo_ondulado',torso:'tomara',waist:'fenda',shoulder:'luvas_longas',acc:['halo']},
        broad:{hair:'espetado',torso:'gola_alta',waist:'sino',shoulder:'ombreiras_losango',acc:['crown']},
        radiant:{hair:'rabo_alto',torso:'um_ombro',waist:'cauda',shoulder:'nenhum',acc:['crown','halo']},
        'regal-angular':{hair:'nuvem',torso:'corpete',waist:'saia_rodada',shoulder:'bufantes',acc:['orbit']},
        calice:{hair:'rente',torso:'gola_alta',waist:'sino',shoulder:'ombreiras_losango',acc:['crown']},
        veu:{hair:'longo',torso:'gola_alta',waist:'saia_longa',shoulder:'capa',acc:['hood']},
        pinaculo:{hair:'coque',torso:'collant_v',waist:'fenda',shoulder:'capa',acc:['crown']},
        asas:{hair:'rente',torso:'collant_v',waist:'saia_longa',shoulder:'nenhum',acc:['wings','helmet']}};
    function diamondRig(o){o=o||{};let style=o.style||o.bodySilhouette;const B=diaBodies(),ks=B?Object.keys(B):Object.keys(DIA_KIT);
        if(!style||!DIA_KIT[style])style=ks[seedOf(o.seed??0)%ks.length];
        if(o.relief)return B?diaMesh(Object.assign({},o,{style})):null;
        if(!o.kit&&!o.sculpt&&!o.seated&&o.uni!==false&&DIA_UNI.has(style)){const u=diaUni(Object.assign({},o,{style}));if(u)return u;}
        if(!o.kit&&!o.sculpt){const g=diaGeo(Object.assign({},o,{style}));if(g)return g;}
        if(B&&!o.kit)return diaSculpt(Object.assign({},o,{style}));
        const K=DIA_KIT[style],c=o.color||'#e2e8f0';
        const r=pearlRig({seed:'dia|'+(o.seed??style),height:DIA_H*.86,color:c,hair:K.hair,fringe:'nenhuma',torso:K.torso,waist:K.waist,shoulder:K.shoulder,legs:'meia_calca',shoes:'salto',
            skinColor:o.color2?mix(hex(o.color2),[1,1,1],.35):undefined,gemAt:'chest'});
        r.caste='diamond';r.diaStyle=style;r.variant=style;r.variantName=(B&&B[style]&&B[style].label)||style;delete r.pearl;r.clips=r.clips.filter(c=>!/^pearl/.test(c));
        return r;}
    // poses: passos pesados e lentos (a barra do vestido balança), reverência e respiração; sentada só respira e olha em volta
    function diaPose(rig,clip,t,o){if(rig.sculpt)return diaSculptPose(rig,clip,t,o);o=o||{};const P={},f=o.freq||.55,ph=t*f*Math.PI*2,br=Math.sin(t*.9);
        if(rig.seated){P.upper={rx:.012*br,rz:.008*Math.sin(t*.41)};P.head={ry:.16*Math.sin(t*.21),rx:.03*Math.sin(t*.33)};if(clip==='bow'){const k=Math.sin(Math.min(1,(t%3)/2.4)*Math.PI);P.upper.rx+=.12*k;P.head.rx+=.18*k;}return P;}
        if(clip==='walk'||clip==='run'){const s=Math.sin(ph),c=Math.cos(ph);P.root={t:[0,Math.abs(c)*rig.H*.005,0]};P.body={rz:s*.016,ry:s*.025};P.upper={rx:.025,ry:-s*.035,rz:-s*.01};P.head={ry:s*.03,rx:-.02};P.hem={rx:-c*.06,rz:s*.025};return P;}
        if(clip==='bow'){const k=Math.sin(Math.min(1,(t%3)/2.4)*Math.PI);P.upper={rx:.2*k};P.head={rx:.16*k};P.hem={rx:-.03*k};return P;}
        P.upper={rx:.01*br,rz:.006*Math.sin(t*.37)};P.head={ry:.08*Math.sin(t*.19),rx:.02*Math.sin(t*.29)};P.hem={rz:.01*Math.sin(t*.5)};return P;}
    // =====================================================================
    // RIG UNIVERSAL — esqueleto e corpo-base paramétricos para os modelos novos (Diamantes e as castas que vierem).
    // Um só esqueleto (hips → body → head; armL/R → foreL/R; legL/R → shinL/R → footL/R) montado a partir de
    // proporções em frações da altura, já com as lições da modelagem: tronco que alarga em caixa torácica até os
    // ombros, trapézio em curva até um pescoço visível com gola limpa, deltoide cobrindo a junta, mãos com dedos,
    // pés com sola plana. Devolve o mesmo contrato dos rigs antigos (pivôs, armRest, LL, pts, anch, fist, clips),
    // então anima com as poses das Quartzo, passa pelas juntas contínuas (joints) e pela escultura (sculpt).
    //   uniRig({body:'padrao'|'esguia'|'robusta'|'atletica'|'pequena'|'diamante' ou {…proporções}, height, color,
    //           hairColor, suit, boots, gloves, stone, gemAt, hair:'curto'|'nenhum'|fn(U), head:fn(U), dress:fn(U)})
    // Os modelos novos vestem o corpo com dress(U): U traz as malhas (U.P), as medidas (U.K), os pontos do esqueleto
    // (U.J), as superfícies para decalques (U.torso, U.head) e os ajudantes (U.s, tube, ell, lathe, loft, decal…).
    // =====================================================================
    const UNI_BODY={
        //        cabeça  pescoço      ombro  peito [larg,frente,costas]  cintura           quadril           perna  coxa  joelho panturr. tornoz. pé    braço  (ante)  braço/antebraço/punho  mão   busto músc.
        padrao:  {n:'padrão',  H:1.9, head:.165,neckL:.026,neckR:.03, shW:.168,chest:[.128,.078,.07],waist:[.098,.068,.064],hip:[.118,.078,.084],leg:.46,hipX:.064,thigh:.064,knee:.045,calf:.05,ankle:.029,foot:.13,arm:.3,upF:.5,armR:.038,foreR:.033,wrist:.022,hand:.095,bust:.006,mus:.5},
        esguia:  {n:'esguia',  H:1.7, head:.15, neckL:.05, neckR:.022,shW:.13, chest:[.098,.062,.058],waist:[.07,.052,.05],  hip:[.092,.064,.07], leg:.5, hipX:.052,thigh:.05, knee:.034,calf:.038,ankle:.022,foot:.12,arm:.32,upF:.5,armR:.028,foreR:.024,wrist:.017,hand:.09, bust:.008,mus:.25},
        robusta: {n:'robusta', H:2.0, head:.15, neckL:.03, neckR:.045,shW:.2,  chest:[.17,.1,.092],  waist:[.14,.09,.086],  hip:[.142,.09,.096], leg:.42,hipX:.075,thigh:.08, knee:.058,calf:.064,ankle:.04, foot:.14,arm:.29,upF:.5,armR:.056,foreR:.052,wrist:.034,hand:.11, bust:.004,mus:.8},
        atletica:{n:'atlética',H:1.95,head:.15, neckL:.04, neckR:.032,shW:.172,chest:[.13,.08,.072], waist:[.092,.064,.062],hip:[.112,.074,.082],leg:.48,hipX:.062,thigh:.062,knee:.043,calf:.05,ankle:.028,foot:.13,arm:.31,upF:.5,armR:.038,foreR:.033,wrist:.021,hand:.095,bust:.006,mus:.75},
        pequena: {n:'pequena', H:1.2, head:.22, neckL:.025,neckR:.034,shW:.17, chest:[.13,.085,.078], waist:[.11,.078,.074], hip:[.124,.082,.088],leg:.38,hipX:.066,thigh:.07, knee:.05, calf:.055,ankle:.034,foot:.15,arm:.27,upF:.5,armR:.042,foreR:.038,wrist:.026,hand:.1,  bust:.004,mus:.35},
        diamante:{n:'diamante',H:7.5, head:.12, neckL:.05, neckR:.024,shW:.15, chest:[.112,.07,.064],waist:[.074,.056,.054],hip:[.104,.07,.078], leg:.54,hipX:.056,thigh:.054,knee:.036,calf:.04,ankle:.022,foot:.11,arm:.33,upF:.5,armR:.03, foreR:.026,wrist:.018,hand:.085,bust:.008,mus:.35}};
    function uniRig(o){o=o||{};const R=rng(seedOf(o.seed??0)*7+211);
        const K=Object.assign({},UNI_BODY.padrao,typeof o.body==='object'&&o.body?o.body:UNI_BODY[o.body]||{}),H=o.height||K.H,s=v=>v*H;
        const skin=hex(o.color||'#c9b7f0'),hairC=hex(o.hairColor||'#3b2d5c'),suit=o.suit?hex(o.suit):mix(skin,[.12,.1,.22],.62),boots=o.boots?hex(o.boots):shade(suit,-.3),glove=o.gloves?hex(o.gloves):null;
        const ink=mix(skin,[.06,.04,.08],.82),P={hips:mesh(),body:mesh(),head:mesh(),legL:mesh(),legR:mesh(),shinL:mesh(),shinR:mesh(),footL:mesh(),footR:mesh(),armL:mesh(),armR:mesh(),foreL:mesh(),foreR:mesh()};
        Object.values(P).forEach(m=>m.solid=true);const B=P.body,Hm=P.head,lerp=(a,b,t)=>a+(b-a)*t;
        // ---------------- esqueleto (alturas em frações de H)
        const chin=1-K.head,hp=chin-.008,shY=hp-K.neckL-.045,legY=K.leg,hipsY=legY+.04,bodyY=legY+.095,wY=bodyY+.03,cY=shY-.075,ankY=.06,knY=ankY+(legY-ankY)*.49;
        const sw=K.shW,kx=K.hipX*1.08,up=K.arm*K.upF,fo=K.arm-up,a0=.1+K.mus*.04;
        const arm={};[-1,1].forEach(e=>{const S=[e*s(sw),s(shY),0],E=V3.add(S,[e*Math.sin(a0)*s(up),-Math.cos(a0)*s(up),-s(.008)]),F=V3.add(E,[e*Math.sin(.05)*s(fo),-Math.cos(.05)*s(fo),s(.018)]);arm[e]={S,E,F};});
        const leg={};[-1,1].forEach(e=>{leg[e]={T:[e*s(K.hipX),s(legY),0],K:[e*s(kx),s(knY),s(.008)],A:[e*s(kx),s(ankY),0]};});
        // ---------------- quadril (peça "hips") e tronco em anéis [y, larg., frente, costas]
        const [cw,cf,cb]=K.chest,[ww,wf,wb]=K.waist,[hw,hf,hb]=K.hip,nr=K.neckR;
        const paint=o.paint||{},cTor=paint.torso||suit,cHip=paint.hips||suit,cLeg=paint.legs||suit,cArm=paint.arms||skin;
        const HR=[[legY-.07,.03,.026,.028],[legY-.045,hw*.8,hf*.78,hb*.8],[legY-.01,hw,hf,hb],[legY+.035,lerp(hw,ww,.45),lerp(hf,wf,.45),lerp(hb,wb,.45)],[wY-.01,ww*1.02,wf*1.02,wb*1.02]].map(([y,a,b,c])=>[s(y),s(a),s(b),s(c)]);
        const hipS=loft(P.hips,HR,28,()=>cHip);
        const TR=[[wY-.03,ww*1.01,wf,wb],[wY,ww,wf,wb],[lerp(wY,cY,.5),lerp(ww,cw,.6),lerp(wf,cf,.55),lerp(wb,cb,.6)],[cY,cw,cf+K.bust,cb],[shY-.03,lerp(cw,sw,.72),cf*.95,cb*.97],
            [shY-.008,sw*.97,cf*.88,cb*.92],[shY+.012,sw*.93,cf*.8,cb*.85],[shY+.026,sw*.78,cf*.7,cb*.76],[shY+.036,sw*.54,cf*.6,cb*.64],[shY+.043,nr+(sw-nr)*.22,nr*1.6,nr*1.7],[shY+.048,nr*1.28,nr*1.25,nr*1.3],[shY+.052,nr*1.1,nr*1.08,nr*1.1],[shY+.055,nr*.5,nr*.5,nr*.5]]
            .map(([y,a,b,c])=>[s(y),s(a),s(b),s(c)]);
        const nTop=s(shY+.04),arH=s(shY-.016),torso=loft(B,TR,32,(y,ct)=>y>nTop||(ct>.82&&y>arH&&paint.sleeve!=='cava')?(paint.neckline==='alta'&&y>nTop?cTor:cArm):cTor);// cava: perto do braço o tronco tem a cor do braço
        // pescoço (no tronco) e sua continuação dentro da cabeça
        tube(B,[[0,s(shY+.03),-s(.003),s(nr)],[0,s(hp+.012),s(.002),s(nr*.96)]],14,()=>skin,{});
        tube(Hm,[[0,s(hp-.014),0,s(nr*.96)],[0,s(chin+.03),s(.004),s(nr*.9)]],14,()=>skin,{});
        // ---------------- cabeça: crânio com mandíbula, olhos, sobrancelhas, nariz e boca (a escultura refina)
        const hh=K.head,hwd=hh*.43,hdp=hh*.46,HP=[[0,.16],[.05,.46],[.16,.72],[.32,.88],[.5,.97],[.66,1],[.8,.94],[.9,.78],[.96,.54],[.99,.26],[1,.03]];
        const hcz=s(hh*.03),HD=HP.map(([t,r])=>[s(chin+t*hh),s(hwd*r*(t<.3?.92:1)),s(hdp*r*(t<.4?1.04:1))+hcz,s(hdp*r*1.02)-hcz]);
        const head=loft(Hm,HD,32,()=>skin),U={};
        const hz=(x,y)=>head.z(x,y);
        const faceDefault=()=>{const ey=s(chin+hh*.47),ex=s(hwd*.38),er=s(hh*.085),iris=hex(o.eyeColor||shade(skin,-.45));
            [-1,1].forEach(e=>{const x=e*ex,z=hz(x,ey);ell(Hm,[x,ey,z-er*.25],er*.78,er,er*.55,[.97,.97,.99],0,{lat:6,lon:10});ell(Hm,[x,ey-er*.08,z+er*.12],er*.46,er*.58,er*.3,iris,.05,{lat:5,lon:8});
                ell(Hm,[x,ey-er*.08,z+er*.3],er*.22,er*.28,er*.14,[.04,.03,.06],0,{lat:4,lon:8});
                const by=ey+er*1.35;tube(Hm,[[x-e*er*.9,by-er*.1,hz(x-e*er*.9,by)+s(.002),s(hh*.012)],[x+e*er*.1,by+er*.18,hz(x+e*er*.1,by)+s(.002),s(hh*.014)],[x+e*er*.95,by,hz(x+e*er*.95,by)+s(.002),s(hh*.01)]],6,()=>ink,{});});
            const ny=s(chin+hh*.3);ell(Hm,[0,ny,hz(0,ny)+s(hh*.005)],s(hh*.04),s(hh*.05),s(hh*.045),shade(skin,-.05),0,{lat:5,lon:8});
            const my=s(chin+hh*.16),mw=s(hwd*.32);tube(Hm,[[-mw,my+s(hh*.006),hz(-mw,my)],[0,my-s(hh*.004),hz(0,my)+s(.001)],[mw,my+s(hh*.006),hz(mw,my)]].map(p=>[p[0],p[1],p[2],s(hh*.011)]),6,()=>mix(skin,[.35,.08,.12],.55),{});};
        // ---------------- braços: deltoide → bíceps → cotovelo → antebraço → punho → mão com dedos
        [-1,1].forEach(e=>{const L=e>0?'L':'R',{S,E,F}=arm[e],A=P['arm'+L],Fo=P['fore'+L],da=V3.norm(V3.sub(E,S)),d=V3.norm(V3.sub(F,E)),at=(a,b,t)=>V3.add(a,V3.mul(V3.sub(b,a),t)),hc=glove||skin,m=K.mus;
            ell(A,[S[0]-e*s(K.armR*.15),S[1]-s(K.armR*.1),S[2]],s(K.armR*(1.12+m*.14)),s(K.armR*(1.1+m*.1)),s(K.armR*(1.14+m*.12)),cArm,0,{lat:8,lon:12});// deltoide (cobre a junta)
            const u1=at(S,E,.3),u2=at(S,E,.62);tube(A,[[S[0],S[1]-s(.006),S[2],s(K.armR*1.08)],[u1[0],u1[1],u1[2]+s(.002),s(K.armR*(1.02+m*.12))],[u2[0],u2[1],u2[2],s(K.armR*.92)],[E[0],E[1],E[2],s(K.foreR*1.02)]],14,()=>cArm,{});
            ell(Fo,E,s(K.foreR*1.02),s(K.foreR*1.02),s(K.foreR*1.02),cArm,0,{lat:6,lon:10});
            const f1=at(E,F,.3);tube(Fo,[[E[0],E[1],E[2],s(K.foreR*1.02)],[f1[0],f1[1],f1[2],s(K.foreR*(1+m*.1))],[F[0],F[1],F[2],s(K.wrist)]],14,(p,t)=>glove&&t>.55?glove:cArm,{});
            // mão: palma achatada (de frente para o corpo), quatro dedos em meia-curva e o polegar à frente
            const hd=K.hand,pw=s(hd*.21),pl=s(hd*.5),W=V3.add(F,V3.mul(d,s(hd*.06)));
            tube(Fo,[[F[0],F[1],F[2],s(K.wrist)],[W[0],W[1],W[2],pw*.85],[...V3.add(F,V3.mul(d,pl*.75)),pw],[...V3.add(F,V3.mul(d,pl)),pw*.92]],12,()=>hc,{flat:.5,nrm:[1,0,0]});
            [.7,.24,-.24,-.7].forEach((z,i)=>{const ln=s(hd*[.4,.46,.43,.34][i]),b0=V3.add(V3.add(F,V3.mul(d,pl*.98)),[0,0,z*pw]),c1=V3.add(V3.add(b0,V3.mul(d,ln*.55)),[-e*ln*.12,0,0]),c2=V3.add(V3.add(b0,V3.mul(d,ln)),[-e*ln*.32,0,0]);
                tube(Fo,[[...b0,s(hd*.058)],[...c1,s(hd*.052)],[...c2,s(hd*.044)]],6,()=>hc,{});});
            const t0=V3.add(V3.add(F,V3.mul(d,pl*.35)),[-e*pw*.3,0,pw*.75]),t1=V3.add(t0,V3.add(V3.mul(d,s(hd*.2)),[-e*s(hd*.06),0,s(hd*.1)])),t2=V3.add(t1,V3.add(V3.mul(d,s(hd*.14)),[-e*s(hd*.08),0,s(hd*.02)]));
            tube(Fo,[[...t0,s(hd*.07)],[...t1,s(hd*.058)],[...t2,s(hd*.048)]],6,()=>hc,{});});
        // ---------------- pernas: coxa (nasce dentro da pelve) → joelho → panturrilha → tornozelo; pé de sola plana
        [-1,1].forEach(e=>{const L=e>0?'L':'R',{T,K:Kn,A}=leg[e],x=Kn[0],m=K.mus;
            tube(P['leg'+L],[[T[0]*.92,T[1]+s(.03),0,s(K.thigh*.95)],[lerp(T[0],x,.3),T[1]-s(.05),s(.006),s(K.thigh*(1+m*.05))],[lerp(T[0],x,.65),lerp(T[1],Kn[1],.6),s(.008),s(K.thigh*.88)],[x,Kn[1]+s(.025),s(.008),s(K.knee*1.05)],[x,Kn[1],Kn[2],s(K.knee)]],16,()=>cLeg,{});
            tube(P['shin'+L],[[x,Kn[1]+s(.01),Kn[2],s(K.knee)],[x,Kn[1]-s(.055),-s(.004),s(K.calf*(1+m*.06))],[x,lerp(Kn[1],A[1],.55),-s(.002),s(K.calf*.82)],[x,A[1]+s(.025),0,s(K.ankle)],[x,A[1],0,s(K.ankle*.95)]],16,p=>p[1]<s(ankY+.045)?boots:cLeg,{});
            const fl=.62,fr=[[-.026,1.05],[.004,1.18],[.04,1.2],[.075,1.08],[K.foot-.045,.8]].map(([z,k])=>[z,K.ankle*k]),Ft=P['foot'+L];
            tube(Ft,fr.map(([z,r])=>[x,s(r)*fl,s(z),s(r)]),14,()=>boots,{flat:fl,nrm:[0,1,0]});
            tube(Ft,[[x,s(ankY+.012),0,s(K.ankle*.95)],[x,s(K.ankle*.9),s(.008),s(K.ankle*1.08)]],14,()=>boots,{});});
        // ---------------- cabelo padrão (curto, rente ao crânio) — os modelos trocam por fn(U)
        Object.assign(U,{P,K,H,s,J:{chin:s(chin),hp:s(hp),shY:s(shY),cY:s(cY),wY:s(wY),bodyY:s(bodyY),hipsY:s(hipsY),legY:s(legY),knY:s(knY),ankY:s(ankY),arm,leg,crown:H},
            torso,hips:hipS,head,hz,skin,suit,boots,hairC,ink,R,tube,ell,lathe,loft,decal,seg,tri:(mb,a,b,c,col)=>mb.tri(a,b,c,col,0),shade,mix,setStone,face:faceDefault});
        if(typeof o.head==='function')o.head(U);else faceDefault();
        if(typeof o.hair==='function')o.hair(U);else if(o.hair!=='nenhum'){const HC=HD.filter(r=>r[0]>s(chin+hh*.62)).map(([y,a,b,c])=>[y,a*1.045+s(.002),b*1.04+s(.002),c*1.07+s(.002)]);
            HC.unshift([s(chin+hh*.3),HD[4][1]*1.05,HD[4][2]*.2,HD[4][3]*1.08]);HC.unshift([s(chin+hh*.28),HD[4][1]*.97,HD[4][2]*.15,HD[4][3]*.97]);loft(Hm,HC,32,()=>hairC);}
        // ---------------- pedra
        const stone=o.stone||'quartz',gemAt=o.gemAt||'chest',so={color:o.color,stoneColor:o.stoneColor};
        if(gemAt==='chest'){const y=s(cY+.01);setStone(B,stone,so,[0,y,torso.z(0,y)+s(.004)],[0,0,1],s(.028));}
        else if(gemAt==='forehead'){const y=s(chin+hh*.68);setStone(Hm,stone,so,[0,y,hz(0,y)+s(.002)],[0,.3,1],s(.022));}
        else if(gemAt==='navel'){const y=s(wY+.005);setStone(B,stone,so,[0,y,torso.z(0,y)+s(.003)],[0,0,1],s(.022));}
        if(typeof o.dress==='function')o.dress(U);
        Object.keys(P).forEach(k=>smoothNormals(P[k],k==='hips'?55:42));
        // ---------------- contrato do rig (o mesmo das Quartzo: poses, juntas, poof e câmeras funcionam sem mudança)
        const piv={hips:[0,s(hipsY),0],body:[0,s(bodyY),0],head:[0,s(hp),0],legL:leg[1].T,legR:leg[-1].T,shinL:leg[1].K,shinR:leg[-1].K,footL:leg[1].A,footR:leg[-1].A,armL:arm[1].S.slice(),armR:arm[-1].S.slice(),foreL:arm[1].E,foreR:arm[-1].E};
        const par={hips:null,body:'hips',head:'body',legL:'hips',legR:'hips',shinL:'legL',shinR:'legR',footL:'shinL',footR:'shinR',armL:'body',armR:'body',foreL:'armL',foreR:'armR'};
        const parts={};Object.keys(P).forEach(n=>parts[n]={data:P[n].data,pivot:piv[n]||[0,0,0],parent:par[n]===undefined?'body':par[n],stones:P[n].stones||[]});
        let GSP=null;Object.keys(parts).some(n=>{const st=parts[n].stones[0];if(st){GSP=[n,st.p.slice(),st.n.slice()];return true;}return false;});
        const LL={Lt:(legY-knY),Ls:(knY-ankY),Fh:ankY},ft=e=>[e*s(kx),s(.03),s(K.foot*.75)];
        return {caste:o.caste||'universal',style:'quartz',uni:true,sculptSkip:{face:!o.head,neck:true},body:typeof o.body==='object'&&o.body?'custom':K.n,hip:false,smoke:skin,H,variant:o.body&&typeof o.body==='string'?o.body:'padrao',variantName:'Rig universal · '+(K.n||'custom'),hair:typeof o.hair==='string'?o.hair:'curto',outfit:'base',
            weapon:'',weaponName:'',forged:false,weaponKind:'',wReach:1,summon:[],wpt:{},gemSpot:GSP,gemAt,gemSide:1,LL,legLen:s(legY),armLen:s(K.arm+K.hand),parts,
            armRest:{L:{S:arm[1].S,E:arm[1].E,F:arm[1].F},R:{S:arm[-1].S,E:arm[-1].E,F:arm[-1].F}},boost:{fist:1,foot:1,head:1},fist:{L:arm[1].F.slice(),R:arm[-1].F.slice()},gemCol:hex(o.stoneColor||o.color||'#c9b7f0'),
            ball:{R:s(.3),col:[skin,hairC]},pts:{L:['foreL',arm[1].F.slice()],R:['foreR',arm[-1].F.slice()],FL:['footL',ft(1)],FR:['footR',ft(-1)],H:['head',[0,s(chin+hh*.45),s(hdp+.01)]],C:['body',[0,s(cY),s(cf+.02)]]},
            anch:[['body',[0,s(cY+.02),0]],['body',[0,s(wY+.02),0]],['hips',[0,s(legY+.02),0]],['head',[0,s(chin+hh*.5),0]],['armL',V3.add(arm[1].S,V3.mul(V3.sub(arm[1].E,arm[1].S),.5))],['armR',V3.add(arm[-1].S,V3.mul(V3.sub(arm[-1].E,arm[-1].S),.5))],
                ['foreL',arm[1].F.slice()],['foreR',arm[-1].F.slice()],['legL',[s(kx),s(lerp(legY,knY,.5)),0]],['legR',[-s(kx),s(lerp(legY,knY,.5)),0]],['shinL',[s(kx),s(lerp(knY,ankY,.5)),0]],['shinR',[-s(kx),s(lerp(knY,ankY,.5)),0]]],
            clips:o.clips||['idle','walk','attack','runpunch','kick','stomp','headbutt','dodge','powerup','hurt','hurtHeavy','stun']};}
    UNI_BODY.lista=()=>Object.keys(UNI_BODY).filter(k=>k!=='lista');
    const RIG={zircon:zirconRig,obsidian:obsidianRig,snowflake_obsidian:obsidianRig,lapis:lapisRig,pearl:pearlRig,emerald:pyroRig,nephrite:peridotRig,pyrope:pyroRig,hessonite:pyroRig,demantoid:pyroRig,morganite:morgRig,aquamarine:aquaRig,bismuth:bismuthRig,peridot:peridotRig,jade:jadeRig,sapphire:sapphireRig,topaz:topazRig,quartz:quartzRig,amethyst:quartzRig,jasper:quartzRig,agate:quartzRig,ruby:quartzRig};
    // off-color para as castas que não montam o defeito sozinhas: altura, cor e gema entram nas opções; as proporções são aplicadas no rig pronto
    const OFF_GEMS=['eye','knee','palm','nose','cheek','thigh','handback','forehead','back','neck','chest'];
    function offWrap(f,caste){return function(o){o=o||{};const OC=offOf(o,caste);if(!OC)return f(o);
        const base=Object.assign({},o,{offcolor:false,offTraits:undefined,height:(o.height||heightOf(caste,o.seed))*OC.h},OC.color?{color:OC.color}:{});
        let r=null;if(OC.gemAt){const L=[OC.gemAt].concat(OFF_GEMS.filter(g=>g!==OC.gemAt));for(const g of L){const t=f(Object.assign({},base,{gemAt:g}));if(!r)r=t;if(t.gemAt===g){r=t;OC.gemAt=g;break;}}}else r=f(base);
        if(r.offcolor)return r;r.off=OC;r.opts=o;offify(r,{},OC);if(r.wMap){if(r.docC)r.docC=r.wMap(r.docC);if(r.screenC)r.screenC=r.wMap(r.screenC);}return r;};}
    Object.keys(RIG).forEach(k=>{if(RIG[k]!==quartzRig&&RIG[k]!==topazRig&&k!=='topaz')RIG[k]=offWrap(RIG[k],k);});
    RIG.diamond=diamondRig;RIG.universal=uniRig;
    function topazBody(mb,o){const r=(RIG[o.caste]||quartzRig)(o);Object.values(r.parts).forEach(p=>{for(const v of p.data)mb.data.push(v);});return mb;}
    const BODY={pearl:topazBody,zircon:topazBody,obsidian:topazBody,snowflake_obsidian:topazBody,lapis:topazBody,emerald:topazBody,nephrite:topazBody,pyrope:topazBody,hessonite:topazBody,demantoid:topazBody,morganite:topazBody,aquamarine:topazBody,bismuth:topazBody,peridot:topazBody,jade:topazBody,sapphire:topazBody,topaz:topazBody,quartz:topazBody,amethyst:topazBody,jasper:topazBody,agate:topazBody,ruby:topazBody};

    // Suaviza o sombreamento: junta as normais de vértices na mesma posição quando o ângulo entre
    // as faces é menor que `crease` (quinas de verdade continuam marcadas). Trechos em mb.keep (a pedra) ficam facetados.
    function smoothNormals(mb,crease){const d=mb.data,n=d.length/10,c=Math.cos(crease*Math.PI/180),keep=mb.keep||[],q=v=>Math.round(v*4000),G=new Map();
        for(let i=0;i<n;i++){if(keep.some(([a,b])=>i>=a&&i<b))continue;const o=i*10,k=q(d[o])+','+q(d[o+1])+','+q(d[o+2]);let g=G.get(k);if(!g)G.set(k,g=[]);g.push(i);}
        const out=new Float32Array(n*3);
        G.forEach(g=>g.forEach(i=>{const o=i*10;let x=0,y=0,z=0;for(const j of g){const p=j*10,dt=d[o+3]*d[p+3]+d[o+4]*d[p+4]+d[o+5]*d[p+5];if(Math.abs(dt)>=c){const sg=dt<0?-1:1;x+=d[p+3]*sg;y+=d[p+4]*sg;z+=d[p+5]*sg;}}
            const l=Math.hypot(x,y,z)||1;out[i*3]=x/l;out[i*3+1]=y/l;out[i*3+2]=z/l;}));
        G.forEach(g=>g.forEach(i=>{d[i*10+3]=out[i*3];d[i*10+4]=out[i*3+1];d[i*10+5]=out[i*3+2];}));return mb;}
    function gem(mb,o){
        o=o||{};mb.solid=o.faceted?false:true;gemRaw(mb,o);if(!o.faceted&&!(BODY[o.caste]&&!o.generic))smoothNormals(mb,62);return mb;}
    function gemRaw(mb,o){
        o=o||{};const cid=CASTE[o.caste]?o.caste:'quartz',K=CASTE[cid],R=rng(seedOf(o.seed??0)*7+13);
        if(BODY[cid]&&!o.generic)return BODY[cid](mb,o);
        let H=o.height||heightOf(cid,o.seed);R();// (mesmo sorteio de heightOf)
        let hd=K.hd,bk=K.bk;if(o.overcooked){H*=.75;bk*=.85;hd=Math.max(3,hd-1);}
        const S=SIL[K.sil],wj=1+(R()-.5)*.1,sh=S.sh*H*wj,wa=S.wa*H*wj,hp=S.hp*H*(1+(R()-.5)*.1),asy=o.offcolor?(R()-.5)*.2:0;
        // cores: pele (±15% de luz pela seed), traje, cabelo, insígnia
        const base=o.color?hex(o.color):hex(K.color),lum=(R()-.5)*.24;mb.baseColor=base;mb.H=H;
        const skin=shade(base,lum),skin2=shade(skin,-.08),suit=shade(base,-.5),suit2=shade(base,-.38),boot=shade(base,-.7);
        const hairC=o.hairColor?hex(o.hairColor):K.hairC?hex(K.hairC):shade(base,-.25),hair2=shade(hairC,.12);
        const dc=hex(o.diamondColor||(cid==='diamond'?o.color:null)||'#f1f5f9'),ins=mix(dc,[1,1,1],.12),insB=shade(dc,-.35);
        const lumB=base[0]*.3+base[1]*.59+base[2]*.11,eyeC=lumB<.35?[.92,.9,.98]:shade(base,-.78);
        // medidas verticais
        const hh=H/hd,ry=hh*.5,rx=hh*(K.headW||.38)*(hd<5?1.1:1),rz=rx*1.04;
        const neck=hh*(K.neck??Math.max(.06,.3-.24*bk)),below=H-hh-neck,torso=below*(.37+Math.max(0,8-hd)*.03),legs=below-torso;
        const yHip=legs,yWaist=legs+torso*.36,ySh=legs+torso*.84,yTop=legs+torso,hy=yTop+neck+ry;
        const dep=.6+bk*.18,armR=H*(.015+.028*bk),legR=H*(.019+.04*bk),big=K.big?1.35:1;
        const rings=[[yHip,hp],[yWaist,wa],[ySh,sh],[yTop,Math.max(sh*.48,neck>0?armR*1.6:sh*.6)]];
        const rAt=y=>{if(y<=rings[0][0])return rings[0][1];for(let i=0;i<3;i++){const [y0,r0]=rings[i],[y1,r1]=rings[i+1];if(y<=y1)return r0+(r1-r0)*(y-y0)/(y1-y0);}return rings[3][1];};
        // z da frente do tronco (octógono achatado) num ponto (x,y)
        const surfZ=(x,y)=>{const r=rAt(y),pts=[];for(let k=0;k<=8;k++){const a=Math.PI/8+k*Math.PI/4;pts.push([Math.cos(a)*r,Math.sin(a)*r*dep]);}
            for(let k=0;k<8;k++){const [x0,z0]=pts[k],[x1,z1]=pts[k+1];if(z0<0&&z1<0)continue;const lo=Math.min(x0,x1),hi=Math.max(x0,x1);if(x>=lo&&x<=hi&&hi>lo)return z0+(z1-z0)*(x-x0)/(x1-x0);}return 0;};
        // --- pernas / saia
        const skirt=o.skirt??K.skirt;
        if(skirt){mb.prism(0,0,0,hp*(cid==='diamond'?1.9:K.sil==='triBase'?1.25:1.55),hp*1.02,yHip+torso*.04,10,suit2,0,{col2:shade(suit2,.08),rot:Math.PI/10,sz:.8});}
        else[-1,1].forEach(sd=>{const x=sd*hp*.5;seg(mb,[x,yHip+legR*.3,0],[x,legs*.5,legR*.15],legR,legR*.82,6,suit,0);seg(mb,[x,legs*.5,legR*.15],[x,legs*.07,0],legR*.82,legR*.62,6,suit,0);
            ell(mb,[x,legs*.05,legR*.55*big],legR*.85*big,Math.max(legs*.05,legR*.5),legR*1.5*big,boot,0,{lat:3,lon:6});});
        // --- tronco (traje)
        for(let i=0;i<3;i++)mb.prism(0,rings[i][0],0,rings[i][1],rings[i+1][1],rings[i+1][0]-rings[i][0],8,i===0?suit2:suit,0,{rot:Math.PI/8,sz:dep,col2:shade(i===0?suit2:suit,.06),cap:i===2,bottom:i===0});
        // cinto
        mb.prism(0,yWaist-torso*.03,0,wa*1.04,wa*1.04,torso*.06,8,suit2,0,{rot:Math.PI/8,sz:dep*1.02});
        // --- losango no peito (cor da Diamante dona): borda escura + losango, projetados na frente do tronco
        const cy=yWaist+(ySh-yWaist)*.56,lh=(ySh-yWaist)*.4,lw=Math.min(sh*.5,lh*.75);
        const rhomb=(k,col,off)=>{const T=[0,cy+lh*k],Rr=[lw*k,cy],B=[0,cy-lh*k],Lf=[-lw*k,cy],N=4;
            const at=(u,v)=>{const x=T[0]+(Rr[0]-T[0])*u+(Lf[0]-T[0])*v,y=T[1]+(Rr[1]-T[1])*u+(Lf[1]-T[1])*v;return [x,y,surfZ(x,y)+off];};
            for(let i=0;i<N;i++)for(let j=0;j<N;j++)mb.quad(at(i/N,j/N),at((i+1)/N,j/N),at((i+1)/N,(j+1)/N),at(i/N,(j+1)/N),col,.22);};
        rhomb(1.18,insB,H*.004);rhomb(1,ins,H*.007);
        // --- braços
        const wristY=Math.max(legs*.52,yHip-torso*.05),shX=sh*.95+armR*.4;
        const arms={};[-1,1].forEach(sd=>{const k=1+sd*asy,A=[sd*shX*k,ySh-armR*.3,0],E=[sd*(shX+armR*.7)*k,(ySh+wristY)/2,-armR*.3],W=[sd*(shX+armR*.9)*k,wristY,armR*.6];
            seg(mb,A,E,armR,armR*.9,6,skin,0);seg(mb,E,W,armR*.9*(K.fore||1),armR*.7*(K.fore||1),6,skin2,0);
            ell(mb,A,armR*1.5,armR*1.25,armR*1.4,suit,0,{lat:3,lon:6});// ombro do traje
            const hr=armR*1.15*big;const Hc=[W[0],W[1]-hr*.9,W[2]];ell(mb,Hc,hr*.75,hr*1.15,hr*.9,skin,0,{lat:3,lon:6});
            if(K.pads)spike(mb,[A[0],A[1]+armR*.6,A[2]],[sd*1,.55,0],armR*2.2*K.pads,armR*1.1,4,suit2,0);
            arms[sd]={A,E,W,Hc,hr};});
        // --- pescoço e cabeça
        seg(mb,[0,yTop-neck*.2-torso*.02,0],[0,hy-ry*.4,0],Math.max(armR*.85,H*.012),Math.max(armR*.8,H*.011),6,skin2,0);
        if(K.head==='square')mb.prism(0,hy-ry,0,rx*1.3,rx*1.25,ry*2,4,skin,0,{rot:Math.PI/4,sz:rz/rx});
        else ell(mb,[0,hy,0],rx,ry,rz,skin,0,{lat:4,lon:8,rot:Math.PI/8,col2:skin2});
        // z da face na frente (face plana do octógono)
        const faceZ=dy=>K.head==='square'?rz*.92:.924*rz*(1-.293*Math.min(1,Math.abs(dy)/(.707*ry)));
        // --- pedra: ponto do corpo pela seed (primárias 80%, secundárias 20%)
        const sdS=R()<.5?-1:1,gemAt=o.gemAt||pickWeighted(R,K.p,K.s),sS=H*(cid==='diamond'?.03:.026);
        const eyeY=hy+ry*.06,eyeX=rx*.34;
        // olhos
        const eye=(x,big2)=>ell(mb,[x,eyeY,faceZ(.06*ry)+rz*.02],rx*(big2?.24:.13),ry*(big2?.2:.15),rz*.06,eyeC,.05,{lat:3,lon:6});
        if(K.eyes===1){if(gemAt!=='cyclops'){ell(mb,[0,eyeY,faceZ(.06*ry)+rz*.02],rx*.3,ry*.24,rz*.06,[.95,.95,1],.1,{lat:3,lon:8});eye(0,0);}}
        else[-1,1].forEach(sd=>{if(gemAt==='eye'&&sd===sdS)return;eye(sd*eyeX);});
        const A=arms[sdS];let P,Nn,sc=sS;
        switch(gemAt){
            case 'forehead':P=[0,hy+ry*.3,faceZ(.3*ry)];Nn=[0,.4,1];sc*=.85;break;
            case 'eye':P=[sdS*eyeX,eyeY,faceZ(.06*ry)];Nn=[0,0,1];sc*=.85;break;
            case 'cyclops':P=[0,eyeY,faceZ(.06*ry)];Nn=[0,0,1];sc*=1.05;break;
            case 'cheek':P=[sdS*rx*.52,hy-ry*.3,rz*.72];Nn=[sdS*.5,-.1,.9];sc*=.75;break;
            case 'ear':P=[sdS*rx*(K.head==='square'?1.2:1),hy,0];Nn=[sdS,0,0];sc*=.85;break;
            case 'nape':P=[0,hy-ry*.75,-rz*.75];Nn=[0,.2,-1];break;
            case 'neck':{const y=yTop+neck*.5;P=[0,y,Math.max(armR*.85,H*.012)];Nn=[0,0,1];sc*=.7;break;}
            case 'chest':P=[0,cy,surfZ(0,cy)+H*.007];Nn=[0,.05,1];sc*=.8;break;
            case 'navel':{const y=yWaist+torso*.07;P=[0,y,surfZ(0,y)];Nn=[0,0,1];break;}
            case 'back':{const y=(yWaist+ySh)/2;P=[0,y,-surfZ(0,y)];Nn=[0,0,-1];break;}
            case 'shoulder':P=[A.A[0],A.A[1]+armR*1.2,A.A[2]];Nn=[sdS*.5,1,0];break;
            case 'arm':{const m=V3.mul(V3.add(A.A,A.E),.5);P=[m[0]+sdS*armR,m[1],m[2]];Nn=[sdS,0,.2];sc*=.8;break;}
            case 'forearm':{const m=V3.mul(V3.add(A.E,A.W),.5);P=[m[0]+sdS*armR*.9*(K.fore||1),m[1],m[2]];Nn=[sdS,0,.3];sc*=.8;break;}
            case 'handback':P=[A.Hc[0]+sdS*A.hr*.7,A.Hc[1],A.Hc[2]];Nn=[sdS,0,.15];sc*=.7;break;
            case 'palm':P=[A.Hc[0],A.Hc[1],A.Hc[2]+A.hr*.85];Nn=[0,-.1,1];sc*=.7;break;
            case 'thigh':P=[sdS*hp*.5,legs*.72,legR];Nn=[0,0,1];sc*=.85;break;
            case 'knee':P=[sdS*hp*.5,legs*.5,legR*1.05];Nn=[0,0,1];sc*=.75;break;
            default:P=[0,cy,surfZ(0,cy)];Nn=[0,0,1];}
        sc=Math.min(sc,H*.05);// diâmetro da pedra ≤ 10% da Gem
        const alt=K.cut==='var'?(R()<.5?1:0):0;
        setStone(mb,cid,{color:o.color,alt},P,Nn,sc);
        // --- manchas cristalizadas (Obsidiana Floco de Neve)
        if(K.spots)for(let i=0;i<10;i++){const sd=R()<.5?-1:1,a=arms[sd],t=R(),p=V3.add(V3.mul(a.A,1-t),V3.mul(a.W,t));ell(mb,[p[0]+sd*armR*.8,p[1],p[2]+(R()-.5)*armR],armR*.35,armR*.45,armR*.35,[.9,.9,.95],.05,{lat:2,lon:4});}
        // --- cabelo
        const hv=o.hairVar||K.vars[Math.floor(R()*K.vars.length)%K.vars.length];
        HAIR[K.hair]&&HAIR[K.hair](mb,{hy,rx,ry,rz,c:hairC,c2:hair2,R,H,sh,dep,yWaist,ySh,yTop,v:hv,skinZ:faceZ,sq:K.head==='square'});
        return mb;
    }
    // Cabelos por arquétipo (o principal diferenciador entre Gems da mesma casta).
    const cap=(mb,h,k,up)=>ell(mb,[0,h.hy+h.ry*(.33+(up||0)),-h.rz*.33],h.rx*1.13*(k||1),h.ry*.82*(k||1),h.rz*1.15*(k||1),h.c,0,{lat:4,lon:10,col2:h.c2});
    const bob=(mb,h,len,w)=>ell(mb,[0,h.hy-h.ry*(len-1)*.5,-h.rz*.42],h.rx*1.24*(w||1),h.ry*(1.1+(len-1)*.5),h.rz*1.24,h.c,0,{lat:4,lon:10,col2:h.c2});
    // Franja: cortina de mechas pontudas na testa, curvada com a cabeça (d = quanto desce, em raios).
    const bangs=(mb,h,w,d)=>{const top=h.hy+h.ry*.86,bot=h.hy+h.ry*(.42-(d||.18)),n=5,X=w*h.rx;
        const zf=(x,y)=>h.skinZ(y-h.hy)*Math.sqrt(Math.max(.05,1-(x/(h.rx*1.12))**2))+h.rz*.1;const P=(x,y)=>[x,y,zf(x,y)];
        for(let i=0;i<n;i++){const x0=-X+2*X*i/n,x1=-X+2*X*(i+1)/n,xm=(x0+x1)/2,sh=bot+h.ry*.16,tip=bot-h.ry*(.04+h.R()*.1);
            mb.quad(P(x0,top),P(x1,top),P(x1,sh),P(x0,sh),i%2?h.c2:h.c,0);mb.tri(P(x0,sh),P(x1,sh),P(xm,tip),i%2?h.c2:h.c,0);}};
    const backFall=(mb,h,yB,w)=>{const top=h.hy+h.ry*.3,zc=-Math.max(h.rz*.55,h.sh*h.dep*.85);mb.prism(0,yB,zc,h.rx*1.05*(w||1),h.rx*1.15,top-yB,6,h.c,0,{sz:.45,col2:h.c2});};
    // leque de pontas em volta da cabeça: de ângulo a0 a a1 (0 = para cima, ±π = para baixo), tz = inclinação para trás
    const fan=(mb,h,n,a0,a1,len,r,tz,col)=>{for(let i=0;i<n;i++){const t=n>1?a0+(a1-a0)*i/(n-1):a0,j=1+(h.R()-.5)*.3;
        const b=[Math.sin(t)*h.rx*.7,h.hy+h.ry*.2+Math.cos(t)*h.ry*.65,-h.rz*.3];spike(mb,b,[Math.sin(t),Math.cos(t),tz],h.rx*len*j,h.rx*r,5,i%2?h.c2:(col||h.c),0);}};
    const HAIR={
        pixie(mb,h){cap(mb,h,.97,-.04);
            if(h.v==='ponta')spike(mb,[0,h.hy+h.ry*.95,h.rz*.1],[0,.5,1],h.rx*.9,h.rx*.35,5,h.c,0);
            else if(h.v==='chanel'){bob(mb,h,1.05,.96);bangs(mb,h,.75);}
            else if(h.v==='coque'){ell(mb,[0,h.hy+h.ry*1.25,-h.rz*.2],h.rx*.45,h.ry*.38,h.rx*.45,h.c2,0,{lat:3,lon:8});}
            else if(h.v==='franja')spike(mb,[h.rx*.5,h.hy+h.ry*.8,h.rz*.45],[-1,-.35,.4],h.rx*1.1,h.rx*.3,4,h.c2,0);},
        helm(mb,h){cap(mb,h,1.02,-.02);spike(mb,[0,h.hy+h.ry*.8,-h.rz*.2],[0,.3,-1],h.rx*1.5,h.rx*.45,4,h.c2,0);
            if(h.v==='elmo')[-1,1].forEach(s=>spike(mb,[s*h.rx*.8,h.hy+h.ry*.3,-h.rz*.1],[s*.3,.1,-1],h.rx*1.1,h.rx*.4,4,h.c,0));
            if(h.v==='tempora')[-1,1].forEach(s=>spike(mb,[s*h.rx*.95,h.hy+h.ry*.15,h.rz*.2],[s*.6,.5,.2],h.rx*.6,h.rx*.25,3,h.c2,0));},
        mane(mb,h){cap(mb,h,1.08);const v=h.v;
            if(v==='rabo'){fan(mb,h,5,-1.2,1.2,.7,.4,-.4);seg(mb,[0,h.hy+h.ry*.6,-h.rz*.9],[0,h.hy-h.ry*2.2,-h.rz*1.8],h.rx*.55,h.rx*.15,6,h.c2,0);}
            else if(v==='media')fan(mb,h,9,-2,2,.9,.42,-.35);
            else if(v==='camadas'){fan(mb,h,9,-2.3,2.3,1.1,.45,-.4);fan(mb,h,6,-1.4,1.4,.75,.4,-.1,h.c2);}
            else{fan(mb,h,13,-2.6,2.6,1.45,.48,-.3);spike(mb,[-h.rx*.15,h.hy+h.ry*.7,h.rz*.55],[-.25,-1,.35],h.ry*1.15,h.rx*.32,4,h.c,0);}},
        flame(mb,h){cap(mb,h,1.05);const n=h.v==='camadas'?11:8;fan(mb,h,n,-1.9,1.9,h.v==='chama'?1.7:1.35,.42,-1.1);if(h.v==='chama')spike(mb,[0,h.hy+h.ry*.9,0],[0,1,-.5],h.rx*1.7,h.rx*.5,5,h.c2,0);},
        block(mb,h){const v=h.v,w=h.rx*(h.sq?1.02:1.25),y0=h.hy+h.ry*.3,top=h.hy+h.ry*(v==='espetado'?1.15:1.35),z0=-h.rz*1.2,z1=h.rz*.95;
            if(v==='chanfro')mb.prism(0,y0,-h.rz*.12,w*1.15,w*.92,top-y0,8,h.c,0,{rot:Math.PI/8,sz:1.02,col2:h.c2});
            else if(v==='redondo')ell(mb,[0,y0+h.ry*.2,-h.rz*.15],w,h.ry*.95,h.rz*1.15,h.c,0,{lat:4,lon:8,rot:Math.PI/8,col2:h.c2});
            else mb.box(-w,y0,z0,w,top,z1,h.c,0,{col2:h.c2});
            mb.box(-w*.98,h.hy-h.ry*.4,-h.rz*1.18,w*.98,y0+.001,-h.rz*.15,h.c,0,{col2:h.c2});// nuca
            if(v==='franja')mb.box(-w,h.hy+h.ry*.18,z1-h.rz*.3,w*.1,y0+h.ry*.2,z1+h.rz*.06,h.c2,0);
            if(v==='faixa')mb.box(-w*1.02,h.hy+h.ry*.25,-h.rz*1.22,w*1.02,h.hy+h.ry*.45,z1+h.rz*.08,[.95,.92,.85],0);
            if(v==='espetado')for(let i=-2;i<=2;i++)spike(mb,[i*w*.4,top,0],[i*.15,1,-.2],h.ry*.45,h.rx*.22,4,h.c2,0);},
        buns(mb,h){const v=h.v;cap(mb,h,1);
            if(v==='coques')[-1,1].forEach(s=>ell(mb,[s*h.rx*.9,h.hy+h.ry*.95,-h.rz*.15],h.rx*.45,h.rx*.45,h.rx*.45,h.c2,0,{lat:4,lon:8}));
            else if(v==='bob'){bob(mb,h,1.1);bangs(mb,h,.85);}
            else if(v==='nuca')ell(mb,[0,h.hy-h.ry*.1,-h.rz*1.2],h.rx*.5,h.rx*.5,h.rx*.5,h.c2,0,{lat:4,lon:8});
            else[-1,1].forEach(s=>seg(mb,[s*h.rx*.8,h.hy+h.ry*.4,h.rz*.4],[s*h.rx*.95,h.hy-h.ry*.85,h.rz*.4],h.rx*.22,h.rx*.1,5,h.c2,0));},
        curls(mb,h){const v=h.v;cap(mb,h,1.05);
            if(v==='coques')[-1,1].forEach(s=>ell(mb,[s*h.rx*.95,h.hy-h.ry*.25,-h.rz*.6],h.rx*.42,h.rx*.42,h.rx*.42,h.c2,0,{lat:4,lon:8}));
            else if(v==='bob'){bob(mb,h,1.1);[-1,1].forEach(s=>ell(mb,[s*h.rx*1.05,h.hy-h.ry*.75,0],h.rx*.25,h.rx*.25,h.rx*.25,h.c2,0,{lat:3,lon:6}));}
            else{const n=v==='espiral'?6:9;for(let i=0;i<n;i++){const t=-2.2+4.4*i/(n-1);ell(mb,[Math.sin(t)*h.rx*.95,h.hy+h.ry*.25+Math.cos(t)*h.ry*.85,-h.rz*.3],h.rx*.36,h.rx*.36,h.rx*.36,i%2?h.c2:h.c,0,{lat:3,lon:7});}
                if(v==='espiral')spike(mb,[0,h.hy+h.ry*.9,h.rz*.5],[.6,-.6,.5],h.rx*.7,h.rx*.28,5,h.c2,0);}},
        agate(mb,h){cap(mb,h,1);const v=h.v;
            if(v==='cones')[-1,1].forEach(s=>spike(mb,[s*h.rx*.75,h.hy+h.ry*.85,-h.rz*.2],[s*.5,1,-.1],h.ry*1.1,h.rx*.42,6,h.c2,0));
            else if(v==='alto')spike(mb,[0,h.hy+h.ry*1.05,-h.rz*.3],[0,1,-.2],h.ry*1.2,h.rx*.5,6,h.c2,0);
            else for(let i=-1;i<=1;i++)spike(mb,[i*h.rx*.5,h.hy+h.ry*.6,-h.rz*.7],[i*.3,.2,-1],h.rx*1.4,h.rx*.32,4,h.c2,0);},
        long(mb,h){const v=h.v;cap(mb,h,1.06);backFall(mb,h,v==='ondas'?h.yWaist:(h.ySh+h.yWaist)/2,v==='ondas'?1.25:1.05);
            [-1,1].forEach(s=>seg(mb,[s*h.rx*.95,h.hy+h.ry*.3,h.rz*.05],[s*h.rx*1.05,v==='enrolado'?h.ySh:h.ySh-h.ry*.6,h.rz*.1],h.rx*.3,h.rx*.18,5,h.c,0));
            if(v==='enrolado')[-1,1].forEach(s=>ell(mb,[s*h.rx*1.05,h.ySh-h.ry*.15,h.rz*.1],h.rx*.28,h.rx*.28,h.rx*.28,h.c2,0,{lat:3,lon:6}));
            if(v==='olho'||v==='ondas')bangs(mb,h,1.05,.95);else if(v==='central')[-1,1].forEach(s=>spike(mb,[0,h.hy+h.ry*.95,h.rz*.4],[s,-.55,.35],h.rx*1.1,h.rx*.3,4,h.c2,0));},
        longMid(mb,h){const v=h.v;cap(mb,h,1.04);backFall(mb,h,v==='liso'?h.yWaist:h.ySh-h.ry*.3,1);
            if(v==='repicado')for(let i=-2;i<=2;i++)spike(mb,[i*h.rx*.4,h.ySh,-h.sh*h.dep*.9],[i*.2,-1,-.2],h.ry*.5,h.rx*.25,4,h.c2,0);
            if(v==='v')[-1,1].forEach(s=>spike(mb,[0,h.hy+h.ry*.95,h.rz*.4],[s*.8,-.7,.3],h.rx*.9,h.rx*.28,4,h.c2,0));
            if(v==='gota')[-1,1].forEach(s=>ell(mb,[s*h.rx*1.05,h.hy-h.ry*.95,h.rz*.05],h.rx*.22,h.ry*.38,h.rx*.22,h.c2,0,{lat:4,lon:6}));},
        theatre(mb,h){cap(mb,h,1.08);const v=h.v;
            if(v==='topete'){spike(mb,[h.rx*.2,h.hy+h.ry*.95,h.rz*.2],[.35,1,.45],h.ry*1.6,h.rx*.6,6,h.c2,0);fan(mb,h,6,-1.9,-.4,1.1,.4,-.4);}
            else if(v==='cachos'){for(let i=0;i<7;i++){const t=-1.5+3*i/6;ell(mb,[Math.sin(t)*h.rx*1.1,h.hy+h.ry*(.9+Math.cos(t)*.75),-h.rz*.35],h.rx*.42,h.rx*.5,h.rx*.42,i%2?h.c2:h.c,0,{lat:4,lon:6});}}
            else fan(mb,h,11,-2.4,2.4,1.8,.5,-.55);},
        royal(mb,h){const v=h.v;cap(mb,h,1.08);
            if(v==='coroa')for(let i=0;i<7;i++){const t=i/7*TAU;spike(mb,[Math.cos(t)*h.rx*.75,h.hy+h.ry*1.05,Math.sin(t)*h.rz*.6-h.rz*.3],[Math.cos(t)*.25,1,Math.sin(t)*.25],h.ry*.75,h.rx*.25,4,i%2?h.c2:h.c,0);}
            else if(v==='ondas'){backFall(mb,h,h.ySh-h.ry*.2,1.4);[-1,1].forEach(s=>ell(mb,[s*h.rx*1.15,h.ySh+h.ry*.2,-h.rz*.2],h.rx*.5,h.ry*.6,h.rx*.5,h.c2,0,{lat:4,lon:6}));}
            else{ell(mb,[0,h.hy+h.ry*1.1,-h.rz*.3],h.rx*1.05,h.ry*.85,h.rz*.95,h.c,0,{lat:4,lon:9,col2:h.c2});bangs(mb,h,.9,.12);}},
        tri(mb,h){const v=h.v,w=h.rx*(v==='pontas'?2.6:2.1),top=h.hy+h.ry*1.75,bot=h.hy+h.ry*.05,z0=-h.rz*1.05,z1=h.rz*.45;cap(mb,h,1.02);
            const tl=[-w,top],tr=[w,top],b=[0,bot];
            if(v==='redondo')ell(mb,[0,h.hy+h.ry*1.05,-h.rz*.3],w*.9,h.ry*.85,h.rz*.95,h.c,0,{lat:4,lon:8,col2:h.c2});
            else{const F=[[tl,tr,b]];F.forEach(([p,q,r])=>{mb.tri([p[0],p[1],z1],[q[0],q[1],z1],[r[0],r[1],z1],h.c2,0);mb.tri([p[0],p[1],z0],[r[0],r[1],z0],[q[0],q[1],z0],h.c,0);
                [[p,q],[q,r],[r,p]].forEach(([a,c])=>mb.quad([a[0],a[1],z0],[c[0],c[1],z0],[c[0],c[1],z1],[a[0],a[1],z1],h.c,0));});
                if(v==='estrela'){spike(mb,[0,top-h.ry*.1,-h.rz*.3],[0,1,0],h.ry*.7,h.rx*.4,4,h.c2,0);[-1,1].forEach(s=>spike(mb,[s*w*.6,h.hy+h.ry*1.1,-h.rz*.3],[s,-.3,0],h.rx*.9,h.rx*.35,4,h.c2,0));}
                if(v==='pontas')[-1,1].forEach(s=>spike(mb,[s*w*.95,top,-h.rz*.3],[s,.3,0],h.rx*.8,h.rx*.3,4,h.c2,0));}},
        braids(mb,h){const v=h.v;cap(mb,h,1.05);
            if(v==='moicano'){for(let i=0;i<5;i++)seg(mb,[0,h.hy+h.ry*(1+.1*Math.sin(i)),h.rz*(.5-i*.35)],[0,h.hy+h.ry*1.55,h.rz*(.4-i*.4)],h.rx*.28,h.rx*.2,5,i%2?h.c2:h.c,0);return;}
            const n=v==='tranca'?4:7,len=v==='soltos'?1.2:v==='tranca'?.85:1;
            for(let i=0;i<n;i++){const t=-1.9+3.8*i/(n-1),b=[Math.sin(t)*h.rx*.9,h.hy+h.ry*.35,-h.rz*.35+Math.cos(t)*-h.rz*.4];
                const e=v==='dreads'?[Math.sin(t)*h.rx*.5,h.hy-h.ry*1.6*len,-h.rz*1.35]:[Math.sin(t)*h.rx*1.4,h.yTop-h.ry*.4*len,Math.cos(t)*-h.rz*.9];
                seg(mb,b,e,h.rx*.2,h.rx*.15,5,i%2?h.c2:h.c,0);ell(mb,e,h.rx*.17,h.rx*.17,h.rx*.17,[.85,.75,.4],0,{lat:2,lon:5});}},
        swept(mb,h){cap(mb,h,1.02,-.03);const v=h.v;
            if(v==='rabo'){seg(mb,[0,h.hy+h.ry*.5,-h.rz*.9],[0,h.hy-h.ry*.4,-h.rz*1.9],h.rx*.4,h.rx*.12,6,h.c2,0);fan(mb,h,3,-.6,.6,.8,.35,-1.6);}
            else if(v==='repicado')fan(mb,h,9,-2,2,.9,.38,-.8);
            else for(let i=-2;i<=2;i++)spike(mb,[i*h.rx*.35,h.hy+h.ry*(.85-Math.abs(i)*.12),-h.rz*.1],[i*.2,.35,-1],h.rx*(1.4-Math.abs(i)*.15),h.rx*.32,4,i%2?h.c2:h.c,0);},
        angular(mb,h){const v=h.v;cap(mb,h,1.02);
            if(v==='assimetrico'){const z=h.skinZ(.4*h.ry);mb.tri([-h.rx*1.1,h.hy+h.ry*1.0,z+h.rz*.12],[h.rx*.25,h.hy+h.ry*1.05,z+h.rz*.12],[-h.rx*1.1,h.hy+h.ry*.15,z+h.rz*.12],h.c2,0);spike(mb,[h.rx*.5,h.hy+h.ry*.8,-h.rz*.3],[.4,.3,-1],h.rx*1.2,h.rx*.35,4,h.c,0);}
            else if(v==='prisma')mb.prism(0,h.hy+h.ry*.55,-h.rz*.25,h.rx*.95,h.rx*.15,h.ry*1.6,6,h.c,0,{col2:h.c2});
            else fan(mb,h,7,-1.6,1.6,1.25,.36,-1.2);},
        bob(mb,h){const v=h.v;bob(mb,h,1.05);bangs(mb,h,.9,.14);
            if(v==='fora')[-1,1].forEach(s=>spike(mb,[s*h.rx*1.1,h.hy-h.ry*.85,-h.rz*.2],[s,.2,0],h.rx*.55,h.rx*.25,4,h.c2,0));
            if(v==='laco')[-1,1].forEach(s=>spike(mb,[0,h.hy+h.ry*1.18,-h.rz*.1],[s,.35,0],h.rx*.55,h.rx*.25,4,[.98,.72,.86],0));},
        heavy(mb,h){const v=h.v;
            if(v==='liso'){cap(mb,h,1.04,-.05);spike(mb,[0,h.hy+h.ry*.3,-h.rz*.9],[0,-.2,-1],h.rx*.5,h.rx*.5,6,h.c2,0);}
            else{bob(mb,h,1.12,1.04);bangs(mb,h,1.0,v==='franja'?.32:.12);}},
        crystal(mb,h){cap(mb,h,1.04);const v=h.v,n=v==='mechas'?9:7;
            for(let i=0;i<n;i++){const t=-1.8+3.6*i/(n-1);spike(mb,[Math.sin(t)*h.rx*.75,h.hy+h.ry*.3+Math.cos(t)*h.ry*.6,-h.rz*.25],[Math.sin(t)*1.2,Math.cos(t),-.4],h.rx*(.7+h.R()*.4),h.rx*.38,4,i%2?h.c2:[.15,.14,.2],0);}
            if(v==='franja')bangs(mb,h,.95,.2);},
        diamond(mb,h){const v=h.v;cap(mb,h,1.06);
            if(v==='crista')spike(mb,[0,h.hy+h.ry*.9,-h.rz*.3],[0,1,-.35],h.ry*1.5,h.rx*.65,6,h.c2,0);
            else if(v==='chamas')fan(mb,h,9,-1.7,1.7,1.2,.38,-.6);
            else for(let i=-2;i<=2;i++)spike(mb,[i*h.rx*.42,h.hy+h.ry*1.02,-h.rz*.15],[i*.28,1,-.15],h.ry*(1.1-Math.abs(i)*.25),h.rx*.26,4,i%2?h.c:h.c2,0);}
    };

    // ------------------------------------------------------------ pedras
    // Aglomerado de cristais para a decoração (determinístico pela semente).
    function crystal(mb,o){
        o=o||{};let seed=(o.seed||1)*9301+49297;const rnd=()=>((seed=(seed*9301+49297)%233280)/233280);
        const col=o.color?hex(o.color):[.78,.6,.98],n=o.count||5,sz=o.size||1;
        for(let i=0;i<n;i++){const a=rnd()*Math.PI*2,d=i?rnd()*.55*sz:0,r=(.12+rnd()*.14)*sz*(i?1:1.35),h=(.6+rnd()*1.1)*sz*(i?1:1.5);
            mb.crystal(Math.cos(a)*d,0,Math.sin(a)*d,r,h,0,6,shade(col,rnd()*.25-.05),o.emit??.18,{tx:Math.cos(a)*d*.5,tz:Math.sin(a)*d*.5,col2:shade(col,.25),mid:h*.55});}
        return mb;
    }

    // =====================================================================
    // PEDRAS (a gema física de cada casta) — lapidação por casta, conforme a
    // referência do sistema de castas do Homeworld. Estados:
    //   'intact'    a pedra sozinha, centrada na origem (mesa para cima)
    //   'poofed'    caída no chão depois de "poofar": apoiada em y=0, um pouco
    //               inclinada, brilhando mais (está regenerando a forma)
    //   'bubbled'   flutuando no centro de uma bolha (a bolha vem à parte, em
    //               GempireModels.bubble(), porque é transparente)
    //   'shattered' estilhaçada: cunhas da própria pedra espalhadas no chão,
    //               com as faces de fratura à mostra, e farpas menores
    // Tamanho: raio do contorno (cintura) = 1. Quem usa escala como quiser.
    // =====================================================================
    // Contornos vistos de cima (eixo x = largura, z = comprimento). Cada um devolve N pontos em sentido anti-horário.
    const TAU=Math.PI*2;
    const OUT={
        round:(n)=>Array.from({length:n},(_,i)=>{const a=i/n*TAU;return [Math.cos(a),Math.sin(a)];}),
        oval:(n,ax,az)=>Array.from({length:n},(_,i)=>{const a=i/n*TAU;return [Math.cos(a)*ax,Math.sin(a)*az];}),
        // Gota: ponta em -z
        teardrop:(n)=>Array.from({length:n},(_,i)=>{const t=i/n*TAU;return [Math.sin(t)*Math.sin(t/2)*.92,-Math.cos(t)*1.05+.12];}),
        // Coração (Morganita): lóbulos em +z, ponta em -z
        heart:(n)=>Array.from({length:n},(_,i)=>{const t=i/n*TAU;const x=16*Math.pow(Math.sin(t),3),z=13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t);return [x/17,(z+2)/17];}),
        poly:(k,rot,bev)=>{const pts=[];for(let i=0;i<k;i++){const a=rot+i/k*TAU,b=rot+(i+1)/k*TAU;const A=[Math.cos(a),Math.sin(a)],B=[Math.cos(b),Math.sin(b)];
            pts.push([A[0]+(B[0]-A[0])*bev,A[1]+(B[1]-A[1])*bev],[A[0]+(B[0]-A[0])*(1-bev),A[1]+(B[1]-A[1])*(1-bev)]);}return pts;},
        // Retângulo com cantos chanfrados (lapidação esmeralda / degraus)
        rect:(w,h,c)=>[[w-c,-h],[w,-h+c],[w,h-c],[w-c,h],[-w+c,h],[-w,h-c],[-w,-h+c],[-w+c,-h]],
        // Almofada: quadrado de cantos arredondados (superelipse)
        cushion:(n,w,h)=>Array.from({length:n},(_,i)=>{const a=i/n*TAU,c=Math.cos(a),s=Math.sin(a);return [Math.sign(c)*Math.pow(Math.abs(c),.5)*w,Math.sign(s)*Math.pow(Math.abs(s),.5)*h];}),
        // Losango alongado (Diamantes Amarela/Azul)
        lozenge:()=>[[0,-1.15],[.62,0],[0,1.15],[-.62,0]].flatMap((p,i,a)=>{const q=a[(i+1)%4];return [p,[p[0]*.75+q[0]*.25,p[1]*.75+q[1]*.25],[p[0]*.25+q[0]*.75,p[1]*.25+q[1]*.75]];}),
        // Escudo (Diamante Branca): topo reto, ponta embaixo
        shield:()=>[[-.95,.7],[-.55,.95],[.55,.95],[.95,.7],[.75,-.1],[.38,-.65],[0,-1.05],[-.38,-.65],[-.75,-.1]].reverse()
    };
    // Perfis: anéis [escala do contorno, altura, giro em meia-faceta]. O primeiro anel é a mesa (tampa), o último a culaça.
    const PROF={
        brilliant:[[.56,.36,0],[.82,.26,.5],[1,.06,0],[1,0,0],[.62,-.3,.5],[0,-.78,0]],
        faceted:[[.6,.3,0],[1,.06,.5],[1,0,.5],[.45,-.38,0],[0,-.66,0]],
        step:[[.64,.26,0],[.82,.18,0],[1,.06,0],[1,0,0],[.76,-.18,0],[.5,-.34,0],[.16,-.48,0]],
        cabochon:[[.0,.52,0],[.42,.48,0],[.72,.38,0],[.9,.22,0],[1,.05,0],[1,0,0],[.9,-.1,0]],
        pearl:[[0,.86,0],[.5,.74,0],[.82,.48,0],[.98,.16,0],[.98,-.16,0],[.82,-.48,0],[.5,-.74,0],[0,-.86,0]],
        // Hopper do Bismuto: terraços que descem para dentro
        hopper:[[.18,-.08,0],[.18,.04,0],[.38,.04,0],[.38,.12,0],[.58,.12,0],[.58,.2,0],[.8,.2,0],[.8,.27,0],[1,.27,0],[1,0,0],[.78,-.26,0],[.2,-.42,0]]
    };
    // Catálogo por casta: contorno, perfil, cores (base e faceta clara), acabamento.
    // Só as castas que existem no jogo. Fonte: referência de castas do Homeworld enviada.
    const STONES={
        diamond:{name:'Diamante',out:()=>OUT.round(16),prof:'brilliant',color:'#eef2ff',color2:'#ffffff',glow:.22,note:'brilhante; varia pela cor da Diamante (losango, pentágono, escudo)'},
        quartz:{name:'Quartzo',out:()=>OUT.round(10),prof:'faceted',color:'#d9c6f5',color2:'#f1e8ff',note:'redondo facetado (família do Quartzo/Ametista)'},
        agate:{name:'Ágata',out:()=>OUT.oval(16,.78,1),prof:'cabochon',color:'#6f86d6',color2:'#c3cdf5',bands:1,note:'oval em cabochão com faixas (ágata rendada)'},
        peridot:{name:'Peridoto',out:()=>OUT.poly(3,Math.PI/2,.16),prof:'faceted',color:'#8ccf3f',color2:'#c8ef8a',note:'triângulo facetado, ponta para baixo'},
        bismuth:{name:'Bismuto',out:()=>OUT.poly(4,Math.PI/4,.04),prof:'hopper',color:'#c9a2e8',color2:'#8fd6e8',rainbow:1,note:'cristal hopper quadrado, terraços iridescentes'},
        lapis:{name:'Lápis-Lazúli',out:()=>OUT.teardrop(18),prof:'cabochon',color:'#2b55c4',color2:'#5b84e6',flecks:'#e8c66a',note:'gota em cabochão com pintas de pirita'},
        obsidian:{name:'Obsidiana',out:()=>OUT.oval(14,.72,1),prof:'faceted',color:'#24222e',color2:'#4a4760',sheen:1,note:'oval facetada, vidro negro'},
        snowflake_obsidian:{name:'Obsidiana Floco de Neve',out:()=>OUT.round(16),prof:'cabochon',color:'#1d1c24',color2:'#3a3846',flecks:'#e7e7ee',note:'redonda em cabochão com flocos brancos'},
        sapphire:{name:'Safira',out:()=>OUT.teardrop(18),prof:'brilliant',color:'#2f63d8',color2:'#7aa2f2',note:'gota lapidada em brilhante'},
        ruby:{name:'Rubi',out:()=>OUT.cushion(16,.92,.92),prof:'brilliant',color:'#c8243b',color2:'#f0657b',note:'almofada quadrada facetada'},
        pearl:{name:'Pérola',out:()=>OUT.round(16),prof:'pearl',color:'#f3eee6',color2:'#ffffff',smooth:1,note:'pérola redonda, lustro suave'},
        demantoid:{name:'Demantoide',out:()=>OUT.rect(.72,1,.2),prof:'step',color:'#2f9e55',color2:'#7fd89b',note:'granada: retângulo em degraus'},
        hessonite:{name:'Hessonita',out:()=>OUT.rect(.6,1.05,.18),prof:'step',color:'#c4502a',color2:'#ee9064',note:'granada: retângulo alongado em degraus'},
        pyrope:{name:'Piropo',out:()=>OUT.rect(.8,1,.22),prof:'step',color:'#a51d2d',color2:'#e0566a',note:'granada: retângulo em degraus, mais quadrado'},
        nephrite:{name:'Nefrita',out:()=>OUT.oval(16,.85,1),prof:'cabochon',color:'#3f8f52',color2:'#86c995',note:'oval em cabochão'},
        jade:{name:'Jade',out:()=>OUT.oval(16,.74,1),prof:'cabochon',color:'#5fbf86',color2:'#a7e6c0',note:'oval em cabochão, verde leitoso'},
        morganite:{name:'Morganita',out:()=>OUT.heart(22),prof:'faceted',color:'#ef9fbf',color2:'#ffd3e4',note:'berilo: coração facetado'},
        aquamarine:{name:'Água-marinha',out:()=>OUT.teardrop(18),prof:'faceted',color:'#79cfe3',color2:'#c8f0f8',note:'berilo: gota facetada'},
        emerald:{name:'Esmeralda',out:()=>OUT.rect(.7,1,.24),prof:'step',color:'#169a68',color2:'#5fd6a4',note:'berilo: lapidação esmeralda (retângulo chanfrado)'},
        topaz:{name:'Topázio',out:()=>OUT.rect(.9,.9,.14),prof:'step',color:'#e9b52f',color2:'#fbe08a',note:'quadrado em degraus'},
        zircon:{name:'Zircônia',out:()=>OUT.rect(.55,1.05,.12),prof:'step',color:'#3f74d6',color2:'#8fb3f2',note:'retângulo longo em degraus'}
    };
    // Material de joia (para quem desenhar as pedras): opacidade, intensidade do brilho especular,
    // borda luminosa (fresnel) e "fogo" (cintilação das facetas). Facetadas são as mais transparentes;
    // cabochões são leitosos; pérola e obsidianas quase opacas, com lustro.
    const MAT={
        brilliant:{alpha:.66,spec:1.2,rim:.5,fire:.9},faceted:{alpha:.7,spec:1.1,rim:.45,fire:.75},step:{alpha:.68,spec:1.05,rim:.45,fire:.6},
        cabochon:{alpha:.84,spec:.75,rim:.35,fire:.15},pearl:{alpha:1,spec:.55,rim:.55,fire:0},hopper:{alpha:.9,spec:1.1,rim:.35,fire:.4}};
    const MAT_OVR={obsidian:{alpha:.86,spec:1.3},snowflake_obsidian:{alpha:.95},lapis:{alpha:.93},jade:{alpha:.8},nephrite:{alpha:.84},diamond:{alpha:.6,fire:1.1,spec:1.35}};
    function materialOf(caste){const d=STONES[caste]||STONES.quartz;return Object.assign({},MAT[d.prof]||MAT.faceted,MAT_OVR[caste]||{});}
    // A lapidação de uma Diamante depende da cor dela (como na referência): amarela/azul = losango, rosa = pentágono, branca = escudo.
    function diamondCut(hexColor){
        const c=hex(hexColor||'#ffffff'),mx=Math.max(...c),mn=Math.min(...c),s=mx-mn;if(s<.12)return OUT.shield();
        let h=0;const d=s;if(mx===c[0])h=((c[1]-c[2])/d+6)%6;else if(mx===c[1])h=(c[2]-c[0])/d+2;else h=(c[0]-c[1])/d+4;h*=60;
        if(h>=290||h<20)return OUT.poly(5,Math.PI/2,.08);// rosa / vermelha: pentágono
        return OUT.lozenge();// amarela, azul, verde...: losango
    }
    // Corte variável (elite): a seed alterna para uma lapidação vizinha da mesma família.
    const ALT={jade:{out:()=>OUT.round(16)},emerald:{out:()=>OUT.poly(8,Math.PI/8,.0)},morganite:{out:()=>OUT.teardrop(18)},demantoid:{out:()=>OUT.poly(6,0,.0),prof:'brilliant'},pyrope:{out:()=>OUT.oval(14,.8,1),prof:'faceted'}};
    function stoneDef(o){const d=STONES[o.caste]||STONES.quartz;return o.alt&&ALT[o.caste]?Object.assign({},d,ALT[o.caste]):d;}
    // Gera a pedra (inteira ou uma cunha de índices [i0,i1)) com tampa de fratura nas bordas da cunha.
    function cutStone(mb,o,wedge,xf){
        const d=stoneDef(o),pts=(o.caste==='diamond'&&o.color)?diamondCut(o.color):d.out(),N=pts.length,prof=PROF[d.prof];
        const base=o.color&&o.caste!=='diamond'?hex(o.color):hex(d.color),hi=o.color&&o.caste!=='diamond'?shade(hex(o.color),.4):hex(d.color2);
        const tint=o.caste==='diamond'&&o.color?hex(o.color):null;const B=tint?mix(tint,[1,1,1],.35):base,Hc=tint?mix(tint,[1,1,1],.7):hi;
        const em=(d.glow||.12)+(o.emit||0);let seed=(o.seed||3)*7919+11;const rnd=()=>((seed=(seed*9301+49297)%233280)/233280);
        const P=(ring,i)=>{const [s,y,tw]=prof[ring];const k=((i%N)+N)%N,k2=(k+1)%N;let x=pts[k][0],z=pts[k][1];if(tw){x=(pts[k][0]+pts[k2][0])/2;z=(pts[k][1]+pts[k2][1])/2;}return xf([x*s,y,z*s]);};
        const R=prof.length,i0=wedge?wedge[0]:0,i1=wedge?wedge[1]:N;
        const colorAt=(r,i)=>{
            if(d.rainbow){const rb=[[.86,.62,.95],[.55,.8,.95],[.6,.92,.7],[.98,.86,.5],[.95,.6,.7]];return rb[(r+i)%rb.length];}
            if(d.bands)return (r%2)?hi:base;
            if(d.flecks&&r>0&&rnd()<.07)return hex(d.flecks);
            if(d.prof==='cabochon'){const y=prof[r][1];return mix(base,hi,Math.max(0,Math.min(1,.15+y*1.1))+(rnd()-.5)*.06);}
            if(d.smooth)return mix(base,hi,.3+.4*Math.max(0,prof[r][1]));
            return (r+i)%2?base:hi;};
        // tampa de cima (mesa) — só se o primeiro anel tiver escala
        const top=xf([0,prof[0][1],0]);
        for(let i=i0;i<i1;i++){
            if(prof[0][0]>0)mb.tri(top,P(0,i),P(0,i+1),d.smooth?hi:B,em);
            for(let r=0;r<R-1;r++){const a=P(r,i),b=P(r,i+1),c=P(r+1,i+1),e=P(r+1,i);const col=tint?((r+i)%2?B:Hc):colorAt(r,i);
                if(prof[r+1][0]===0)mb.tri(a,b,c,col,em);else if(prof[r][0]===0)mb.tri(a,c,e,col,em);else mb.quad(a,b,c,e,col,em);}
            if(prof[R-1][0]>0)mb.tri(xf([0,prof[R-1][1],0]),P(R-1,i+1),P(R-1,i),tint?B:base,em);
        }
        // faces de fratura (cunha): leque do eixo central até o perfil na borda
        if(wedge){const frac=mix(B,[1,1,1],.55);[i0,i1].forEach(i=>{const ax=prof.map(p=>xf([0,p[1],0])),edge=prof.map((_,r)=>P(r,i));
            for(let r=0;r<R-1;r++)mb.quad(ax[r],edge[r],edge[r+1],ax[r+1],frac,em*.6);});}
        return mb;
    }
    // Transformação: escala, rotação (x depois y) e translação.
    function xform(o){const s=o.s||1,ry=o.ry||0,rx=o.rx||0,rz=o.rz||0,t=o.t||[0,0,0];const cy=Math.cos(ry),sy=Math.sin(ry),cx=Math.cos(rx),sx=Math.sin(rx),cz=Math.cos(rz),sz=Math.sin(rz);
        return p=>{let [x,y,z]=[p[0]*s,p[1]*s,p[2]*s];[y,z]=[y*cx-z*sx,y*sx+z*cx];[x,y]=[x*cz-y*sz,x*sz+y*cz];[x,z]=[x*cy+z*sy,-x*sy+z*cy];return [x+t[0],y+t[1],z+t[2]];};}
    function stone(mb,o){
        o=o||{};const st=o.state||'intact',d=stoneDef(o),prof=PROF[d.prof],depth=-prof[prof.length-1][1],height=Math.max(...prof.map(p=>p[1]));
        let seed=(o.seed||5)*104729+7;const rnd=()=>((seed=(seed*9301+49297)%233280)/233280);
        if(st==='intact')return cutStone(mb,o,null,xform({}));
        if(st==='bubbled')return cutStone(mb,o,null,xform({t:[0,BUBBLE_R,0],rx:.35,ry:.6,rz:.15}));
        if(st==='poofed'){// caída no chão, tombada sobre a culaça, brilho de regeneração
            const tilt=.42+rnd()*.25;return cutStone(mb,Object.assign({},o,{emit:.28}),null,xform({rx:tilt,ry:rnd()*TAU,t:[0,depth*.72+Math.sin(tilt)*.55,0]}));}
        // estilhaçada: 3 a 5 cunhas desiguais afastadas do centro e caídas, mais farpas
        const pts=(o.caste==='diamond'&&o.color)?diamondCut(o.color):d.out(),N=pts.length,k=3+Math.floor(rnd()*3);
        const cuts=[0];for(let i=1;i<k;i++)cuts.push(Math.round(i*N/k+(rnd()-.5)*N/k*.5));cuts.push(N);
        // Cada cunha cai deitada, afastada do centro e um pouco tombada para fora (a fratura fica à vista).
        for(let w=0;w<k;w++){const a=cuts[w],b=Math.max(a+1,cuts[w+1]);const mid=(a+b)/2/N*TAU,c=Math.cos(mid),sn=Math.sin(mid),push=.28+rnd()*.32,tip=.25+rnd()*.35;
            const f0=xform({rx:0,ry:0}),base=[c*push,depth*.62,sn*push];
            // inclina a cunha em torno do eixo tangente (borda de fora desce), depois um giro leve no chão
            const tilt=p=>{const ca=Math.cos(tip),sa=Math.sin(tip);const r=p[0]*c+p[2]*sn,tg=-p[0]*sn+p[2]*c;const r2=r*ca-p[1]*sa,y2=r*sa+p[1]*ca;return [r2*c-tg*sn,y2,r2*sn+tg*c];};
            const spin=(rnd()-.5)*.5,cs=Math.cos(spin),ss=Math.sin(spin);
            cutStone(mb,Object.assign({},o,{emit:-.05}),[a,b],p=>{const q=tilt(f0(p));return [q[0]*cs+q[2]*ss+base[0],q[1]+base[1],-q[0]*ss+q[2]*cs+base[2]];});}
        const col=o.color&&o.caste!=='diamond'?hex(o.color):hex(d.color);
        for(let i=0;i<8;i++){const a=rnd()*TAU,r=1.05+rnd()*.6;mb.crystal(Math.cos(a)*r,.04,Math.sin(a)*r,.04+rnd()*.05,.06+rnd()*.08,.04,4,mix(col,[1,1,1],.2),.04,{tx:Math.cos(a)*1.6,tz:Math.sin(a)*1.6,rot:rnd()*3});}
        return mb;
    }
    // Bolha: esfera geodésica translúcida (desenhe com transparência), centrada na pedra embolhada.
    const BUBBLE_R=1.7;
    function bubble(mb,o){
        o=o||{};const col=o.color?hex(o.color):[.98,.72,.88],r=o.r||BUBBLE_R,cy=o.r||BUBBLE_R;
        const t=(1+Math.sqrt(5))/2;let V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(v=>{const l=Math.hypot(...v);return v.map(c=>c/l);});
        let F=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
        for(let s=0;s<2;s++){const nf=[],cache={};const mid=(a,b)=>{const k=a<b?a+'_'+b:b+'_'+a;if(cache[k]!=null)return cache[k];const v=V[a].map((c,i)=>(c+V[b][i])/2),l=Math.hypot(...v);V.push(v.map(c=>c/l));return cache[k]=V.length-1;};
            F.forEach(([a,b,c])=>{const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);nf.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]);});F=nf;}
        F.forEach(([a,b,c])=>{const p=i=>[V[i][0]*r,V[i][1]*r+cy,V[i][2]*r];const up=(V[a][1]+V[b][1]+V[c][1])/3;mb.tri(p(a),p(b),p(c),mix(col,[1,1,1],.35+.3*Math.max(0,up)),.25);});
        return mb;
    }

    // Shader de fragmento de joia (WebGL 1), para quem desenhar as pedras. Varyings: vN, vC, vW, vE.
    // Uniforms: uEye, uA (opacidade), uSpec, uRim, uFire (do material), uInner (1 = passe das facetas internas).
    // Uso: 1) passe interno com uInner=1, opacidade ~.55, sem escrever profundidade; 2) superfície com uA=mat.alpha.
    const JEWEL_FS='precision mediump float;varying vec3 vN;varying vec3 vC;varying vec3 vW;varying float vE;uniform vec3 uEye;uniform float uA;uniform float uSpec;uniform float uRim;uniform float uFire;uniform float uInner;'+
 'void main(){vec3 n=normalize(vN);vec3 V=normalize(uEye-vW);float fd=dot(n,V);if(fd<0.0){n=-n;fd=-fd;}'+
 'vec3 L1=normalize(vec3(-.5,.85,.55)),L2=normalize(vec3(.7,.4,-.3));float d=max(dot(n,L1),0.0)*.75+max(dot(n,L2),0.0)*.35;'+
 'vec3 H1=normalize(L1+V),H2=normalize(L2+V);float sp=pow(max(dot(n,H1),0.0),70.0)*1.3+pow(max(dot(n,H2),0.0),45.0)*.6+pow(max(dot(n,H1),0.0),12.0)*.12;'+
 'float rim=pow(1.0-fd,2.5);'+
 'float h=fract(sin(dot(floor(n*7.0),vec3(12.9898,78.233,37.719)))*43758.5453);vec3 fire=0.5+0.5*cos(6.2831*(h+vec3(0.0,0.33,0.67)));'+
 'vec3 c=vC*(0.42+0.7*d);c+=vC*rim*uRim*0.9+vec3(rim*uRim*0.25);'+
 'float k=clamp(sp*uSpec,0.0,0.72);c=mix(c,mix(vec3(1.0),fire*0.4+vC*0.6+0.35,0.3*uFire+0.15),k);c+=fire*vC*pow(max(dot(n,H2),0.0),8.0)*0.18*uFire;'+
 'c=mix(c,vC*1.15+0.08,vE);if(uInner>0.5)c=vC*(0.55+0.5*d)+sp*0.25;'+
 'float a=uInner>0.5?uA:clamp(uA+rim*0.25+sp*0.4,0.0,1.0);gl_FragColor=vec4(min(c,vec3(1.0)),a);}';
    // ---------------- articulações contínuas (skinning de junta)
    // Cada parte de carne (tronco, membros, cabeça) é desenhada com a sua matriz, mas os vértices perto de uma
    // junta misturam a matriz da parte com a da vizinha (pai ou filha). Assim cotovelo, joelho, ombro, quadril,
    // tornozelo, cintura e pescoço dobram como superfície contínua, sem "peças encaixadas", e o trecho do membro
    // que nasce dentro do tronco acompanha o tronco (não fura a pele quando o braço sobe).
    // joints(rig) → {parte:{nb:[nomes até 4], J:Float32Array(2 por vértice: índice do vizinho, peso)}} ou null.
    const FLESH=new Set(['hips','body','head','legL','legR','shinL','shinR','footL','footR','armL','armR','foreL','foreR','handL','handR']);
    const SKIN={on:new Set(['quartz','ruby','agate','amethyst','jasper']),all:true};
    // Costura da junta: deixa a superfície contínua onde duas partes se encontram (sem "linha de encaixe").
    // 1) mede o raio de cada lado no plano da junta; 2) iguala os raios ali (a do pai só se for um tubo em volta do eixo);
    // 3) recolhe para dentro o trecho de cada parte que passa para o lado da outra (fica escondido); 4) as normais perto do
    // plano viram radiais ao eixo nos dois lados, então a luz não marca a emenda; 5) no pescoço, o alto do tronco sobe num
    // filete que abraça o pescoço (trapézio), em vez de um cilindro espetado num plano.
    function seam(P,c,pn,j,a,r,H){const sm=(x0,x1,x)=>{const t=Math.max(0,Math.min(1,(x-x0)/(x1-x0)));return t*t*(3-2*t);};
        const geo=d=>{const N=d.length/10,out=[];for(let i=0;i<N;i++){const k=i*10,vx=d[k]-j[0],vy=d[k+1]-j[1],vz=d[k+2]-j[2],t=vx*a[0]+vy*a[1]+vz*a[2],px=vx-t*a[0],py=vy-t*a[1],pz=vz-t*a[2],pp=Math.hypot(px,py,pz);out.push([t,pp,px,py,pz]);}return out;};
        const med=(G,f)=>{const v=G.filter(f).map(g=>g[1]).sort((x,y)=>x-y);return v.length>=6?{m:v[Math.floor(v.length*.5)],cv:(v[Math.floor(v.length*.85)]-v[Math.floor(v.length*.15)])/(v[Math.floor(v.length*.5)]||1),n:v.length}:null;};
        const dc=P[c].data,dp=P[pn].data,GC=geo(dc),GP=geo(dp);
        const rc=med(GC,g=>g[0]>=0&&g[0]<.45*r&&g[1]<2.2*r);if(!rc)return;
        const rp=med(GP,g=>g[0]<=0&&g[0]>-.45*r&&g[1]<2.2*r&&g[1]>.25*r),tub=rp&&rp.cv<.45&&rp.m>rc.m*.6&&rp.m<rc.m*1.7,R0=tub?(rc.m+rp.m)/2:rc.m;
        const fix=(d,G,rr,side,normals,neck)=>{const T=neck?.7*r:1.3*r,PX=neck?1.2*rr:1.75*rr;for(let i=0;i<G.length;i++){const [t,pp,px,py,pz]=G[i];if(Math.abs(t)>T||pp<.5*rr||pp>PX)continue;const k=i*10;if((d[k+3]*px+d[k+4]*py+d[k+5]*pz)/pp<.55)continue;const g=(1-sm(0,T,Math.abs(t)))*(neck?1-sm(1.05*rr,1.2*rr,pp):1);
            let f=1+(R0/rr-1)*g;const away=side*t;if(away>0)f*=1-.1*sm(0,.9*r,away);
            const ux=px/pp,uy=py/pp,uz=pz/pp,np=pp*f;d[k]=j[0]+a[0]*t+ux*np;d[k+1]=j[1]+a[1]*t+uy*np;d[k+2]=j[2]+a[2]*t+uz*np;
            if(normals){const gn=(1-sm(.15*r,T*.85,Math.abs(t)))*.92*(neck?1-sm(1.05*rr,1.2*rr,pp):1),nx=d[k+3]+(ux-d[k+3])*gn,ny=d[k+4]+(uy-d[k+4])*gn,nz=d[k+5]+(uz-d[k+5])*gn,l=Math.hypot(nx,ny,nz)||1;d[k+3]=nx/l;d[k+4]=ny/l;d[k+5]=nz/l;}}};
        fix(dc,GC,rc.m,-1,true,c==='head');if(tub)fix(dp,GP,rp.m,1,true);
        if(c==='head'&&!tub){// filete do pescoço: o alto do tronco em volta do pescoço sobe e se curva até ele
            for(let i=0;i<GP.length;i++){const [t,pp]=GP[i];if(t<-1.6*r||t>.6*r||pp<rc.m*.9||pp>rc.m*2.6)continue;const k=i*10,w=(1-sm(rc.m*.95,rc.m*2.6,pp))*(1-sm(-1.6*r,-.2*r,-t)),lift=w*r*.55;
                dp[k]+=a[0]*lift;dp[k+1]+=a[1]*lift;dp[k+2]+=a[2]*lift;const ux=GP[i][2]/pp,uy=GP[i][3]/pp,uz=GP[i][4]/pp,tw=w*.55,nx=dp[k+3]*(1-tw)+(ux*.6+a[0]*.8)*tw,ny=dp[k+4]*(1-tw)+(uy*.6+a[1]*.8)*tw,nz=dp[k+5]*(1-tw)+(uz*.6+a[2]*.8)*tw,l=Math.hypot(nx,ny,nz)||1;dp[k+3]=nx/l;dp[k+4]=ny/l;dp[k+5]=nz/l;}}}
    // Cabelo e rosto (todas as castas):
    // · mechas que caem abaixo do queixo (cabelo longo, partes "hair*") seguem em parte o tronco: quando a cabeça vira ou
    //   inclina, o comprimento fica para trás como cabelo de verdade (inércia sem simulação, o mesmo em todo quadro);
    // · olhos, boca, sobrancelhas, nariz e marcas (peças pequenas sobre a cabeça) passam a ter a normal da superfície da
    //   cabeça na borda e meio-termo no centro: a luz os trata como pintados/esculpidos no rosto, não como adesivos colados.
    function hairAndFace(rig,best,put,H,sm){const P=rig.parts,hd=P.head;if(!hd||!hd.data||!hd.data.length||!hd.pivot||!P.body)return;
        const d=hd.data,N=d.length/10,pv=hd.pivot;let top=-1e9;for(let i=0;i<N;i++)top=Math.max(top,d[i*10+1]);const span=top-pv[1];if(!(span>0))return;
        const chin=pv[1]+span*.28,ctr=[pv[0],pv[1]+span*.45,pv[2]+span*.05];
        let rn=H*.04;{const v=[];for(let i=0;i<N;i++){const y=d[i*10+1];if(y>pv[1]&&y<chin)v.push(Math.hypot(d[i*10]-pv[0],d[i*10+2]-pv[2]));}v.sort((x,y)=>x-y);if(v.length>8)rn=v[Math.floor(v.length*.25)];}
        const hang=(n,dd)=>{const M=dd.length/10;for(let i=0;i<M;i++){const x=dd[i*10],y=dd[i*10+1],z=dd[i*10+2];if(y>chin)continue;const pp=Math.hypot(x-pv[0],z-pv[2]);if(pp<rn*1.7&&y>pv[1]-span*.1)continue;
            put(n,i,'body',.6*sm(chin,chin-H*.24,y)*sm(rn*1.2,rn*2.2,pp+Math.max(0,pv[1]-y)));}};
        if(best.head)hang('head',d);
        // peças pequenas do rosto: componentes conectados pequenos perto da superfície da cabeça
        const q=v=>Math.round(v*5000),key=i=>q(d[i*10])+','+q(d[i*10+1])+','+q(d[i*10+2]),par=new Int32Array(N).map((_,i)=>i),find=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i];}return i;},first=new Map();
        for(let i=0;i<N;i++){const k=key(i),f=first.get(k);if(f===undefined)first.set(k,i);else par[find(i)]=find(f);}
        for(let t=0;t<N/3;t++){const a=find(t*3),b=find(t*3+1),c=find(t*3+2);par[b]=a;par[find(c)]=a;}
        const C=new Map();for(let i=0;i<N;i++){const r=find(i);let c=C.get(r);if(!c){c={n:0,mn:[1e9,1e9,1e9],mx:[-1e9,-1e9,-1e9]};C.set(r,c);}c.n++;for(let k=0;k<3;k++){c.mn[k]=Math.min(c.mn[k],d[i*10+k]);c.mx[k]=Math.max(c.mx[k],d[i*10+k]);}}
        const small=new Set();C.forEach((c,r)=>{const dg=Math.hypot(c.mx[0]-c.mn[0],c.mx[1]-c.mn[1],c.mx[2]-c.mn[2]),cz=(c.mn[2]+c.mx[2])/2,cy=(c.mn[1]+c.mx[1])/2;if(c.n<900&&dg<H*.07&&cz>ctr[2]&&cy>chin-span*.05&&cy<pv[1]+span*.8)small.add(r);});
        // (as peças do rosto seguem a superfície pela escultura; aqui não se mexe mais nas normais delas)
        // partes de cabelo separadas (hairL, hairR, …): o trecho que cai abaixo do queixo também segue o tronco
        for(const n in P){if(!/^hair/i.test(n)||P[n].parent!=='head'||!P[n].data||!P[n].data.length)continue;const M=P[n].data.length/10;best[n]=best[n]||{k:new Int16Array(M).fill(-1),w:new Float32Array(M),nb:[]};
            // vizinho 0 = a própria cabeça (para a mistura), vizinho 1 = tronco
            hang(n,P[n].data);}}
    // ------------------------------------------------------------ escultura (todas as castas, no rig pronto)
    // Uma passada de campos suaves sobre a malha já montada, igual para qualquer casta:
    //  · cabelo: as cascas de cabelo (cabelo longo, chanel, juba…) viram mechas — sulcos que descem do alto da cabeça,
    //    mechas arredondadas com fios menores por cima, pontas que se separam na barra, sombra nos sulcos;
    //  · rosto: arco das sobrancelhas, maçãs, leve afundamento abaixo delas, focinho/boca e queixo, mandíbula afinando;
    //  · pescoço→ombros: trapézio subindo até o pescoço, clavículas e a fossa entre elas.
    // Como os campos dependem só da posição, vértices repetidos andam juntos (sem rachar a malha), e as peças coladas
    // (olhos, boca, nariz, joias) acompanham a superfície. As normais são corrigidas pela jacobiana do campo.
    function warpData(d,F,colF,W){const N=d.length/10,e=1e-4;for(let i=0;i<N;i++){const k=i*10,x=d[k],y=d[k+1],z=d[k+2],w=W?W[i]:1;if(!(w>0))continue;let f0=F(x,y,z);if(!f0)continue;
        const sc=v=>v?[v[0]*w,v[1]*w,v[2]*w]:[0,0,0];f0=sc(f0);const fx=sc(F(x+e,y,z)),fy=sc(F(x,y+e,z)),fz=sc(F(x,y,z+e));
        // J = I + dF/dp ; n' = J^{-T} n (via cofatores)
        const a=1+(fx[0]-f0[0])/e,b=(fy[0]-f0[0])/e,c=(fz[0]-f0[0])/e,dd=(fx[1]-f0[1])/e,ee=1+(fy[1]-f0[1])/e,ff=(fz[1]-f0[1])/e,g=(fx[2]-f0[2])/e,h=(fy[2]-f0[2])/e,ii=1+(fz[2]-f0[2])/e;
        const C=[ee*ii-ff*h,-(dd*ii-ff*g),dd*h-ee*g,-(b*ii-c*h),a*ii-c*g,-(a*h-b*g),b*ff-c*ee,-(a*ff-c*dd),a*ee-b*dd],nx=d[k+3],ny=d[k+4],nz=d[k+5];
        let mx=C[0]*nx+C[3]*ny+C[6]*nz,my=C[1]*nx+C[4]*ny+C[7]*nz,mz=C[2]*nx+C[5]*ny+C[8]*nz;const l=Math.hypot(mx,my,mz);
        d[k]=x+f0[0];d[k+1]=y+f0[1];d[k+2]=z+f0[2];if(l>1e-9){d[k+3]=mx/l;d[k+4]=my/l;d[k+5]=mz/l;}if(colF)colF(d,k,x,y,z);}}
    const pkey=(x,y,z)=>{const a=Math.round(x*5000),b=Math.round(y*5000),c=Math.round(z*5000);return (a*73856093)^(b*19349663)^(c*83492791)^((a+b*7+c*13)*2654435761);};
    function compsOf(d){const N=d.length/10,par=new Int32Array(N).map((_,i)=>i),find=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i];}return i;},first=new Map();
        for(let i=0;i<N;i++){const kk=pkey(d[i*10],d[i*10+1],d[i*10+2]),f=first.get(kk);if(f===undefined)first.set(kk,i);else par[find(i)]=find(f);}
        for(let t=0;t<N/3;t++){const a=find(t*3);par[find(t*3+1)]=a;par[find(t*3+2)]=a;}
        const C=new Map(),id=new Int32Array(N);for(let i=0;i<N;i++){const r=find(i);id[i]=r;let c=C.get(r);if(!c){c={n:0,mn:[1e9,1e9,1e9],mx:[-1e9,-1e9,-1e9],col:[0,0,0],r};C.set(r,c);}c.n++;for(let k=0;k<3;k++){c.mn[k]=Math.min(c.mn[k],d[i*10+k]);c.mx[k]=Math.max(c.mx[k],d[i*10+k]);c.col[k]+=d[i*10+6+k];}}
        C.forEach(c=>{c.col=c.col.map(v=>v/c.n);c.dg=Math.hypot(c.mx[0]-c.mn[0],c.mx[1]-c.mn[1],c.mx[2]-c.mn[2]);});return {id,C};}
    // a cor c é da "família" de h (h clareado ou escurecido)?
    function hsv(c){const mx=Math.max(c[0],c[1],c[2]),mn=Math.min(c[0],c[1],c[2]),dl=mx-mn;let h=0;if(dl>1e-6){if(mx===c[0])h=((c[1]-c[2])/dl)%6;else if(mx===c[1])h=(c[2]-c[0])/dl+2;else h=(c[0]-c[1])/dl+4;h/=6;if(h<0)h+=1;}return [h,mx>0?dl/mx:0,mx];}
    function famOf(c,h){const A=hsv(c),B=hsv(h);if(A[1]<.14||B[1]<.14)return A[1]<.14&&B[1]<.14?Math.abs(A[2]-B[2])*.25:1;let dh=Math.abs(A[0]-B[0]);dh=Math.min(dh,1-dh);return dh*1.1+Math.abs(A[1]-B[1])*.25;}
    const SCULPT={hair:true,face:true,neck:true},GEOMN=new Set(['topaz','peridot','zircon','diamond','snowflake_obsidian']);
    function sculpt(rig){if(rig._sculpted||!rig.parts)return;const P=rig.parts,hd=P.head;if(!hd||!hd.data||hd.data.length<300||!hd.pivot||rig.caste==='diamond')return;
        Object.defineProperty(rig,'_sculpted',{value:1,enumerable:false});
        const sm=(x0,x1,x)=>{const t=Math.max(0,Math.min(1,(x-x0)/(x1-x0)));return t*t*(3-2*t);},G=(v,r)=>Math.exp(-(v*v)/(r*r));
        const d=hd.data,N=d.length/10,pv=hd.pivot;let top=-1e9,zs=0;for(let i=0;i<N;i++){top=Math.max(top,d[i*10+1]);zs+=d[i*10+2];}const span=top-pv[1];if(!(span>0))return;
        const {id,C}=compsOf(d);
        // cor do cabelo: a cor que mais cobre o alto da cabeça
        const SK0=Array.isArray(rig.smoke)?rig.smoke:null,tally=new Map();for(let t=0;t<N/3;t++){if(SK0&&famOf([d[t*30+6],d[t*30+7],d[t*30+8]],SK0)<.05)continue;const k=t*30,cy=(d[k+1]+d[k+11]+d[k+21])/3;if(cy<pv[1]+span*.78)continue;const ax=d[k+10]-d[k],ay=d[k+11]-d[k+1],az=d[k+12]-d[k+2],bx=d[k+20]-d[k],by=d[k+21]-d[k+1],bz=d[k+22]-d[k+2],A=Math.hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx);
            const key=Math.round(d[k+6]*12)*169+Math.round(d[k+7]*12)*13+Math.round(d[k+8]*12);const v=tally.get(key)||{a:0,c:[d[k+6],d[k+7],d[k+8]]};v.a+=A;tally.set(key,v);}
        let hc=null,ba=0;tally.forEach(v=>{if(v.a>ba){ba=v.a;hc=v.c;}});
        // pele: a cor mais comum na frente do rosto, à meia altura
        const t2=new Map();for(let i=0;i<N;i++){const k=i*10,y=d[k+1];if(y<pv[1]+span*.25||y>pv[1]+span*.6||d[k+5]<.5)continue;const key=Math.round(d[k+6]*12)*169+Math.round(d[k+7]*12)*13+Math.round(d[k+8]*12);const v=t2.get(key)||{n:0,c:[d[k+6],d[k+7],d[k+8]]};v.n++;t2.set(key,v);}
        let skin=null,bn=0;t2.forEach(v=>{if(v.n>bn&&!(hc&&famOf(v.c,hc)<.05)&&Math.min(v.c[0],v.c[1],v.c[2])<.93){bn=v.n;skin=v.c;}});if(Array.isArray(rig.smoke)&&!(hc&&famOf(rig.smoke,hc)<.05))skin=rig.smoke;
        const hairSet=new Set();if(hc&&!(skin&&famOf(skin,hc)<.04&&famOf(hc,skin)<.04))C.forEach(c=>{if(c.n>=24&&famOf(c.col,hc)<.07&&!(skin&&famOf(c.col,skin)<.035))hairSet.add(c.r);});
        // centro e raio da cabeça (pela pele)
        let cx=0,cy=0,cz=0,cn=0;for(let i=0;i<N;i++){if(hairSet.has(id[i]))continue;const k=i*10;if(d[k+1]<pv[1]+span*.2)continue;cx+=d[k];cy+=d[k+1];cz+=d[k+2];cn++;}
        if(cn<30){cx=pv[0];cy=pv[1]+span*.5;cz=zs/N;}else{cx/=cn;cy/=cn;cz/=cn;}
        let R=0;{const v=[];for(let i=0;i<N;i++){if(hairSet.has(id[i]))continue;const k=i*10;if(d[k+1]<cy-span*.1)continue;v.push(Math.hypot(d[k]-cx,d[k+1]-cy,d[k+2]-cz));}v.sort((a,b)=>a-b);R=v.length?v[Math.floor(v.length*.8)]:span*.4;}
        const H=rig.H||1.4;const DBG={hc,skin,hair:hairSet.size,comps:C.size,R,span};Object.defineProperty(rig,'_sc',{value:DBG,enumerable:false});
        const KA=(CASTE[rig.caste]||{}).hair,GEOM=/^(block|tri|helm|crystal|diamond)$/.test(KA||'')||rig.caste==='nephrite'||rig.caste==='diamond';
        const CVC=new Map(),cover=(dd,ids,r)=>{let m=CVC.get(dd);if(!m){m=new Map();for(let i=0;i<ids.length;i++){const x=dd[i*10]-cx,z=dd[i*10+2]-cz;if(x*x+z*z<=R*R*.5625)continue;const b=Math.floor((Math.atan2(x,z)+Math.PI)/(Math.PI/6))%12;let v=m.get(ids[i]);if(!v)m.set(ids[i],v=new Set());v.add(b);}CVC.set(dd,m);}const v=m.get(r);return v?v.size:0;};
        const HVC=new Map(),hairV=i=>{const k=i*10,ck=Math.round(d[k+6]*255)*65536+Math.round(d[k+7]*255)*256+Math.round(d[k+8]*255);let v=HVC.get(ck);if(v===undefined){const c=[d[k+6],d[k+7],d[k+8]];v=!!hc&&famOf(c,hc)<.08&&!(skin&&famOf(c,skin)<.05);HVC.set(ck,v);}return v;};
        // vértices que a escultura do rosto/pescoço pode mover: tudo menos o cabelo das cascas; onde cabelo e pele dividem a mesma posição, os dois andam juntos
        const movable=()=>{const ex=i=>shellSet.has(id[i])&&hairV(i),sk=new Set();for(let i=0;i<N;i++)if(!ex(i))sk.add(pkey(d[i*10],d[i*10+1],d[i*10+2]));const out=[];for(let i=0;i<N;i++)if(!ex(i)||sk.has(pkey(d[i*10],d[i*10+1],d[i*10+2])))out.push(i);return out;};
        const shells0=hairSet.size&&!GEOM?[...hairSet].map(r=>C.get(r)).filter(c=>c.n>=260&&c.dg>R*.9&&cover(d,id,c.r)>=5):[],shellSet=new Set(shells0.map(c=>c.r));
        // ---- rosto
        const SK=rig.sculptSkip||{};if(SCULPT.face&&!SK.face){const feats=[];C.forEach(c=>{if(hairSet.has(c.r))return;const mz=(c.mn[2]+c.mx[2])/2,my=(c.mn[1]+c.mx[1])/2,mx=(c.mn[0]+c.mx[0])/2;if(c.n<900&&c.dg<R*.75&&mz>cz+R*.35&&my>cy-R*1.1&&my<cy+R*.9)feats.push([mx,my,mz,c.dg]);});
            let eyeY=null,mouthY=null,ex=R*.38;if(feats.length>=2){const ys=feats.map(f=>f[1]).sort((a,b)=>a-b),med=ys[Math.floor(ys.length/2)],up=feats.filter(f=>f[1]>=med&&Math.abs(f[0])>R*.12),lo=feats.filter(f=>Math.abs(f[0])<R*.35);
                if(up.length){eyeY=up.reduce((a,f)=>a+f[1],0)/up.length;ex=Math.max(R*.22,Math.min(R*.6,up.reduce((a,f)=>a+Math.abs(f[0]),0)/up.length));}
                if(lo.length){const m=lo.reduce((a,f)=>f[1]<a[1]?f:a);mouthY=m[1];}}
            DBG.feats=feats.length;DBG.eye=eyeY;DBG.mouth=mouthY;DBG.cy=cy;if(eyeY==null)eyeY=cy+R*.05;if(mouthY==null||eyeY-mouthY<R*.25)mouthY=eyeY-R*.55;const Fu=Math.min(R*.9,eyeY-mouthY),neckTop=pv[1]+span*.05;
            const Ff=(x,y,z)=>{if(y<neckTop)return null;const rx=x-cx,ry=y-cy,rz=z-cz,rl=Math.hypot(rx,ry,rz)||1,wF=sm(cz-R*.05,cz+R*.55,z);if(wF<=0)return null;const ax=Math.abs(rx);
                let m=.090*Fu*G(y-(eyeY+.34*Fu),.17*Fu)*G(rx,1.6*ex)// sobrancelha
                    +.117*Fu*G(Math.hypot(ax-1.05*ex,y-(eyeY-.4*Fu)),.32*Fu)// maçãs
                    -.015*Fu*G(Math.hypot(ax-1.2*ex,y-(mouthY+.06*Fu)),.26*Fu)// abaixo das maçãs
                    +.054*Fu*G(Math.hypot(rx,y-mouthY),.42*Fu)// boca
                    +.081*Fu*G(Math.hypot(rx,y-(mouthY-.44*Fu)),.24*Fu)// queixo
                    -.008*Fu*G(Math.hypot(ax-.55*ex,y-(eyeY+.02*Fu)),.2*Fu);// fundo dos olhos
                m*=wF;const jaw=-.126*Fu*sm(mouthY+.15*Fu,mouthY-.55*Fu,y)*sm(.25*ex,1.7*ex,ax)*sm(cz-R*.6,cz+R*.2,z)*sm(neckTop,neckTop+.15*Fu,y);
                return [rx/rl*m+Math.sign(rx)*jaw,ry/rl*m,rz/rl*m];};
            const tmp=movable();
            // aplica só fora do cabelo
            const sub=new Float32Array(tmp.length*10);tmp.forEach((i,j)=>{for(let q=0;q<10;q++)sub[j*10+q]=d[i*10+q];});warpData(sub,Ff);tmp.forEach((i,j)=>{for(let q=0;q<10;q++)d[i*10+q]=sub[j*10+q];});}
        // ---- cabelo
        if(SCULPT.hair&&!SK.hair&&shells0.length){const shells=shells0;
            const parts=[{d,ids:id,set:new Set(shells.map(c=>c.r)),own:hd}];
            for(const n in P){if(!/^hair/i.test(n)||!P[n].data||P[n].data.length<3000)continue;const cc=compsOf(P[n].data),st=new Set();cc.C.forEach(c=>{if(c.n>=260&&c.dg>R*.9&&(!hc||famOf(c.col,hc)<.09)&&cover(P[n].data,cc.id,c.r)>=3)st.add(c.r);});if(st.size)parts.push({d:P[n].data,ids:cc.id,set:st,own:P[n]});}
            DBG.shells=shells.map(c=>c.n);const K=Math.max(9,Math.min(15,Math.round(R/H*120))),A=R*.085,tgt=2*Math.PI*R/(K*5);
            parts.forEach(pp=>{{// subdivide as cascas até as arestas ficarem menores que um quinto de mecha
                    const src=pp.d,T=src.length/30,keep=[],sh=[];let el=0,ne=0;for(let t=0;t<T;t++){if(pp.set.has(pp.ids[t*3])){sh.push(t);for(let a=0;a<3;a++){const i=t*30+a*10,j=t*30+((a+1)%3)*10;el+=Math.hypot(src[i]-src[j],src[i+1]-src[j+1],src[i+2]-src[j+2]);ne++;}}else keep.push(t);}
                    let lv=0,me=ne?el/ne:0,nv=sh.length*3;while(me>tgt&&lv<2&&nv*4<=36000){me/=2;lv++;nv*=4;}
                    if(lv){let tri=sh.map(t=>[0,1,2].map(a=>Array.from(src.subarray?src.subarray(t*30+a*10,t*30+a*10+10):src.slice(t*30+a*10,t*30+a*10+10))));
                        const mid=(a,b)=>{const m=a.map((v,q)=>(v+b[q])/2),l=Math.hypot(m[3],m[4],m[5])||1;m[3]/=l;m[4]/=l;m[5]/=l;return m;};
                        for(let L=0;L<lv;L++){const nt=[];tri.forEach(([a,b,c])=>{const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);nt.push([a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]);});tri=nt;}
                        const out=[],ids=[];keep.forEach(t=>{for(let q=0;q<30;q++)out.push(src[t*30+q]);ids.push(-1,-1,-1);});const tag=[...pp.set][0];tri.forEach(T3=>T3.forEach(v=>{for(let q=0;q<10;q++)out.push(v[q]);ids.push(tag);}));
                        pp.d=out;pp.ids=Int32Array.from(ids);pp.set=new Set([tag]);pp.own.data=out;}}
                const dd=pp.d,M=dd.length/10;
                // barra do cabelo por ângulo (para as pontas)
                const NB=72,yb=new Float32Array(NB).fill(1e9),ph=(x,z)=>Math.atan2(x-cx,z-cz),bin=f=>((Math.floor((f+Math.PI)/(2*Math.PI)*NB)%NB)+NB)%NB;
                for(let i=0;i<M;i++){if(!pp.set.has(pp.ids[i]))continue;const k=i*10;const b=bin(ph(dd[k],dd[k+2]));yb[b]=Math.min(yb[b],dd[k+1]);}
                for(let b=0;b<NB;b++)if(yb[b]>1e8){let j=1;while(j<NB&&yb[(b+j)%NB]>1e8&&yb[(b-j+NB)%NB]>1e8)j++;yb[b]=Math.min(yb[(b+j)%NB],yb[(b-j+NB)%NB]);}
                const ybAt=f=>{const u=(f+Math.PI)/(2*Math.PI)*NB-.5,i0=Math.floor(u),t=u-i0,a=yb[((i0%NB)+NB)%NB],b=yb[(((i0+1)%NB)+NB)%NB];return a+(b-a)*t;};
                const prof=u=>{const s1=Math.abs(Math.sin(u/2));return Math.sqrt(s1);};
                const Fh=(x,y,z)=>{const rx=x-cx,ry=y-cy,rz=z-cz,f=Math.atan2(rx,rz),rl=Math.hypot(rx,ry,rz)||1,hr=Math.hypot(rx,rz),crown=sm(.2*R,.7*R,hr)*(1-(1-sm(.5,1.1,Math.abs(f)))*(1-sm(.15*R,.45*R,ry)));
                    const u=K*f+1.1*Math.sin(ry/R*1.6+f*2),u2=(2*K+1)*f+1.6*Math.sin(ry/R*2.1+f);
                    const h=prof(u),h2=prof(u2),m=(A*h+A*.18*h2)*crown*(1+.7*sm(0,-2*R,ry));
                    const yb0=ybAt(f),band=R*.55,tb=(y-yb0)/band,tip=(tb<1?(1-sm(0,1,tb)):0)*sm(.3*R,.8*R,hr)*sm(.9,1.5,Math.abs(f));
                    const lift=tip*R*.3*(1-h)*(1-h)*(.6+.4*Math.abs(Math.sin(f*7.3)));// mechas pontudas na barra
                    const pull=tip*R*.06*h;// as pontas se juntam para dentro
                    return [rx/rl*(m-pull),ry/rl*(m-pull)+lift,rz/rl*(m-pull)];};
                const colF=(D,k,x,y,z)=>{const rx=x-cx,ry=y-cy,rz=z-cz,f=Math.atan2(rx,rz),u=K*f+1.1*Math.sin(ry/R*1.6+f*2),h=prof(u),cl=Math.floor((u+Math.PI*40)/(2*Math.PI)),j=Math.sin(cl*12.9898)*43758.5453,jr=(j-Math.floor(j))-.5;
                    const cw=sm(.2*R,.7*R,Math.hypot(rx,rz)),kk=1+((.7+.3*h)*(1+.1*jr)-1)*cw;for(let q=6;q<9;q++)D[k+q]=Math.max(0,Math.min(1,D[k+q]*kk));};
                const idx=[];for(let i=0;i<M;i++)if(pp.set.has(pp.ids[i]))idx.push(i);const sub=new Float32Array(idx.length*10);idx.forEach((i,j)=>{for(let q=0;q<10;q++)sub[j*10+q]=dd[i*10+q];});
                // só os vértices com cor de cabelo; onde encostam na pele (mesma posição) ficam parados, para não rachar
                const CF=new Map(),isH=j=>{const ck=Math.round(sub[j*10+6]*255)*65536+Math.round(sub[j*10+7]*255)*256+Math.round(sub[j*10+8]*255);let v=CF.get(ck);if(v===undefined){const c=[sub[j*10+6],sub[j*10+7],sub[j*10+8]];v=famOf(c,hc)<.08&&!(skin&&famOf(c,skin)<.05)?1:0;CF.set(ck,v);}return v;},KW=new Map(),Wt=new Float32Array(idx.length),KK=new Float64Array(idx.length);
                for(let j=0;j<idx.length;j++){const kk=pkey(sub[j*10],sub[j*10+1],sub[j*10+2]);KK[j]=kk;const hv=isH(j);KW.set(kk,Math.min(KW.has(kk)?KW.get(kk):1,hv));}
                for(let j=0;j<idx.length;j++)Wt[j]=KW.get(KK[j]);
                DBG.hw=(DBG.hw||[]).concat([Wt.reduce((a,v)=>a+(v>0),0)+'/'+Wt.length]);const colW=(D,k,x,y,z)=>{if(Wt[k/10]>0)colF(D,k,x,y,z);};warpData(sub,Fh,colW,Wt);idx.forEach((i,j)=>{for(let q=0;q<10;q++)dd[i*10+q]=sub[j*10+q];});});}
        // ---- pescoço → ombros: o tronco sobe em curva até o pescoço (trapézio, mais alto atrás que na frente), o ombro desce
        // até o braço em vez de ficar reto, e o pescoço se alarga na base, afina sob o queixo e ganha os dois músculos da frente.
        const B=P.body;if(SCULPT.neck&&!SK.neck&&B&&B.data&&B.data.length>300&&P.armL&&P.armR&&P.armL.pivot&&P.armR.pivot&&!GEOMN.has(rig.caste)){const bd=B.data,BN=bd.length/10,sw=Math.abs(P.armL.pivot[0]-P.armR.pivot[0])/2,bx=(P.armL.pivot[0]+P.armR.pivot[0])/2;
            let topY=-1e9,bz0=0,bzn=0;for(let i=0;i<BN;i++){const k=i*10;if(Math.abs(bd[k]-bx)<sw*.8){topY=Math.max(topY,bd[k+1]);bz0+=bd[k+2];bzn++;}}const bzc=bzn?bz0/bzn:pv[2];
            // raio do pescoço: o raio mais comum logo acima do pivô da cabeça (descontando o cabelo que cai por fora)
            let rn=sw*.3,hasNeck=false;{const v=[],lim=Math.min(sw*.45,H*.05);for(let i=0;i<N;i++){if(hairV(i))continue;const k=i*10,y=d[k+1];if(y<pv[1]||y>pv[1]+H*.03)continue;const r0=Math.hypot(d[k]-pv[0],d[k+2]-pv[2]);if(r0<H*.006||r0>lim)continue;v.push(r0);}
                v.sort((a,b)=>a-b);if(v.length>=12){rn=v[Math.floor(v.length*.5)];hasNeck=true;}}
            rn=Math.max(H*.01,Math.min(rn,sw*.45));DBG.neck={rn:rn/H,sw:sw/H,top:topY/H,hasNeck};
            const NL=Math.max(rn*.5,(DBG.mouth!=null?DBG.mouth:pv[1]+span*.3)-rn*1.1-topY);DBG.neck.nl=NL/H;
            if(sw>rn*1.6&&topY>-1e8){const band=Math.max(rn*1.7,(sw-rn)*.45),Fb=(x,y,z)=>{const wy=sm(topY-band,topY,y);if(wy<=0)return null;const ax=Math.abs(x-pv[0]),dz=z-pv[2],dn=Math.hypot(ax,dz*1.1);
                    const t=Math.max(0,Math.min(1,(dn-rn*.85)/(sw*.88-rn*.85))),back=1-sm(bzc-rn*.6,bzc+rn*.8,z),SL=Math.min(sw-rn,rn*4),Lm=Math.min(SL*.2,NL*.3)*(.4+.6*back);
                    const lift=Lm*(1-t*t)*sm(rn*.4,rn*.95,dn)*wy;// trapézio: curva cheia (convexa) do pescoço ao ombro, sem virar cone
                    const drop=-SL*.1*sm(sw*.45,sw*.95,ax)*wy;// ombro descendo até o braço
                    const fr=1-back,clav=rn*.16*G(y-(topY-rn*.55),rn*.22)*sm(rn*.7,rn*1.3,ax)*(1-sm(sw*.5,sw*.8,ax))*fr,notch=-rn*.14*G(Math.hypot(ax,y-(topY-rn*.25)),rn*.32)*fr;
                    return [0,lift+drop,clav+notch];};
                warpData(bd,Fb);if(!hasNeck)return;
                // pescoço (na peça da cabeça): base mais larga encontrando o trapézio, cintura sob o queixo, esternocleidomastoides
                const FL=Math.max(.12,Math.min(.3,.14*sw/rn-.4));
                const chin=Math.max(topY+rn*1.2,(DBG.mouth!=null?DBG.mouth:pv[1]+span*.3)-rn*1.1),Fn=(x,y,z)=>{if(y>chin+rn*.4||y<topY-rn*1.5)return null;const rx=x-pv[0],rz=z-pv[2],rad=Math.hypot(rx,rz);if(rad>rn*1.55||rad<1e-6)return null;
                    const w=(1-sm(rn*1.2,rn*1.55,rad))*(1-sm(chin-rn*.2,chin+rn*.4,y)),u=Math.max(0,Math.min(1,(y-topY)/Math.max(rn,chin-topY)));
                    const th=Math.atan2(rx,rz),thL=.3+1.0*u,scm=.09*(G(th-thL,.32)+G(th+thL,.32))*(1-u*.4);
                    const k=(FL*(1-sm(0,.5,u))-.05*sm(.45,1,u)+scm)*w;// alarga na base, afina no alto
                    return [rx*k,0,rz*k+rn*.06*u*w];};// leve inclinação para a frente
                const tmp=movable();const sub=new Float32Array(tmp.length*10);tmp.forEach((i,j)=>{for(let q=0;q<10;q++)sub[j*10+q]=d[i*10+q];});warpData(sub,Fn);tmp.forEach((i,j)=>{for(let q=0;q<10;q++)d[i*10+q]=sub[j*10+q];});}}}
    function joints(rig){if(!rig||!rig.parts)return null;if(rig._jw!==undefined)return rig._jw;const cs=rig.caste||(rig.desc&&rig.desc.caste);
        const def=v=>Object.defineProperty(rig,'_jw',{value:v,enumerable:false,configurable:true});
        if(!(SKIN.all||SKIN.on.has(cs)||SKIN.on.has(rig.desc&&rig.desc.caste))){def(null);return null;}
        const P=rig.parts,H=rig.H||1.6,sm=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
        const nv=n=>P[n]&&P[n].data?P[n].data.length/10:0,cen=n=>{const d=P[n].data,N=nv(n);let x=0,y=0,z=0;for(let i=0;i<N;i++){x+=d[i*10];y+=d[i*10+1];z+=d[i*10+2];}return N?[x/N,y/N,z/N]:[0,0,0];};
        const best={};Object.keys(P).forEach(n=>{if(FLESH.has(n)&&nv(n))best[n]={k:new Int16Array(nv(n)).fill(-1),w:new Float32Array(nv(n)),nb:[]};});
        const slot=(n,m)=>{const B=best[n];let i=B.nb.indexOf(m);if(i<0){if(B.nb.length>=4)return -1;B.nb.push(m);i=B.nb.length-1;}return i;};
        const put=(n,i,m,w)=>{const B=best[n];if(w<=B.w[i]||w<.004)return;const k=slot(n,m);if(k<0)return;B.k[i]=k;B.w[i]=w;};
        for(const c in best){const pn=P[c].parent;if(!pn||!best[pn])continue;const j=P[c].pivot;if(!j)continue;
            const cc=cen(c);let a=[cc[0]-j[0],cc[1]-j[1],cc[2]-j[2]];let l=Math.hypot(...a);if(l<1e-6){a=[0,-1,0];l=1;}a=a.map(v=>v/l);
            const d=P[c].data,N=nv(c),pr=[];for(let i=0;i<N;i++){const v=[d[i*10]-j[0],d[i*10+1]-j[1],d[i*10+2]-j[2]],t=v[0]*a[0]+v[1]*a[1]+v[2]*a[2];if(t<0||t>H*.12)continue;pr.push(Math.hypot(v[0]-t*a[0],v[1]-t*a[1],v[2]-t*a[2]));}
            pr.sort((x,y)=>x-y);const r=Math.max(H*.022,Math.min(H*.09,pr.length?pr[Math.floor(pr.length*.3)]:H*.05)),bw=r*1.15;
            const tOf=(x,y,z)=>(x-j[0])*a[0]+(y-j[1])*a[1]+(z-j[2])*a[2];
            seam(P,c,pn,j,a,r,H);
            for(let i=0;i<N;i++){const x=d[i*10],y=d[i*10+1],z=d[i*10+2],t=tOf(x,y,z),px=x-j[0]-t*a[0],py=y-j[1]-t*a[1],pz=z-j[2]-t*a[2],pp=Math.hypot(px,py,pz);
                put(c,i,pn,(1-sm(-bw,bw,t))*(1-sm(1.7*r,2.8*r,pp)));}
            const pc=cen(pn),out=[j[0]-pc[0],j[1]-pc[1],j[2]-pc[2]],ol=Math.hypot(...out)||1,o=out.map(v=>v/ol),D=P[pn].data,M=nv(pn);
            for(let i=0;i<M;i++){const x=D[i*10],y=D[i*10+1],z=D[i*10+2],t=tOf(x,y,z),dd=Math.hypot(x-j[0],y-j[1],z-j[2]);if(dd>2.6*r)continue;
                const be=(x-j[0])*o[0]+(y-j[1])*o[1]+(z-j[2])*o[2];put(pn,i,c,.5*sm(-bw,bw,t)*(1-sm(1.3*r,2.5*r,dd))*sm(-.35*r,.7*r,be));}}
        try{hairAndFace(rig,best,put,H,sm);}catch(e){}
        const out={};for(const n in best){const B=best[n];if(!B.nb.length)continue;const J=new Float32Array(B.k.length*2);for(let i=0;i<B.k.length;i++){J[i*2]=Math.max(0,B.k[i]);J[i*2+1]=B.k[i]<0?0:B.w[i];}out[n]={nb:B.nb,J};}
        def(Object.keys(out).length?out:null);return rig._jw;}
    // Monta as 4 matrizes vizinhas (Float32Array de 64) para desenhar a parte n: M(nome) dá a matriz final de cada parte.
    function jointMats(jw,n,M){const e=jw&&jw[n];if(!e)return null;const F=new Float32Array(64);e.nb.forEach((m,k)=>{const q=M(m);if(q)F.set(q,k*16);});return F;}
    // GLSL do vértice: mistura uM com a matriz vizinha conforme aJ (índice, peso)
    const SKIN_VS='attribute vec2 aJ;uniform mat4 uJ[4];mat4 gSkin(mat4 m){if(aJ.y<0.001)return m;int k=int(aJ.x+0.5);mat4 N=uJ[0];if(k==1)N=uJ[1];else if(k==2)N=uJ[2];else if(k==3)N=uJ[3];return m*(1.0-aJ.y)+N*aJ.y;}';
    const REG={gem,crystal,stone,bubble};
    // ================= combate: hitbox (golpe), hurtbox (corpo), dano e choque de armas =================
    // hitboxes(rig,clip,t,o) → esferas de golpe ativas agora (modelo); hurtbox(...) → cápsula do corpo.
    // duel(rigA,rigB,op) → luta entre duas gems: step(agora) resolve colisões; poseOf(i,agora) e fx(agora) para desenhar.
    const HBR={ORB:.06,DISC:.36,WV:.5,B0:.1,B1:.1,B2:.1,B3:.1,B4:.1,B5:.1,B6:.1,B7:.1,HR:.12,HL:.12,BALL:.27,S:.2,SHD:.2,L:.075,R:.075,FL:.085,FR:.085,H:.085,C:.55,W:.14,SH:.2,WT:.09},HIT_PRE=.09,HIT_POST=.05,HWIN={lpOrb:[.06,.05],lpDisc:[.08,.06],lpWave:[.35,2.9],aqWand:[.05,.05],chargeH:[.09,.09],aqDashSlash:[.09,.08],aqDashStab:[.08,.06],aqDiveCut:[.09,.07],aqDashKick:[.08,.06]};// avanço com golpe: vale o arco inteiro
    function hitboxes(rig,clip,t,o){o=o||{};const L=rig.pts&&HITS[clip]?HITS[clip](rig):[];if(!L.length)return [];const per=o.period||PER[clip],T=PT0(t,per),bo=o.noWeapon?{}:rig.boost||{},out=[];
        L.forEach(([th,pk,k,gr],j)=>{const hw=HWIN[clip];if(T<th-(hw?hw[0]:HIT_PRE)||T>th+(hw?hw[1]:HIT_POST))return;const bk=pk==='L'||pk==='R'?bo.fist||1:pk==='FL'||pk==='FR'?bo.foot||1:pk==='H'?bo.head||1:1,p=fistAt(rig,clip,t,o,pk);
            if(clip==='megapunch'){p[2]+=rig.H*.25;}const p2=PIERCE[clip]&&pk==='W'&&rig.pts.W2&&!o.noWeapon?fistAt(rig,clip,t,o,'W2'):null;// lança: a haste inteira (da ponta para trás) atravessa
            out.push({p2,id:clip+j,p:gr?[p[0],rig.H*.1,p[2]]:p,r:rig.H*(gr?(clip==='megastomp'?.9:.62):clip==='megapunch'?.3:clip==='chargeH'?.2:HBR[pk]||.08)*(pk==='WV'?((lpProj(rig,clip,T,o).wave||{g:1}).g):1),str:k*bk,weapon:!o.noWeapon&&(['W','SH','WT','HR','HL'].includes(pk)||bk>1),heavy:!!HEAVY[clip],insta:clip==='lpDisc',surge:clip==='lpWave',ground:!!gr,bind:clip==='whipBind'||clip==='tzhug',grab:clip==='grab',wave:clip==='megapunch',quake:clip==='megastomp',pk});});return out;}
    function hurtbox(rig,clip,t,o){const M=poseMatrices(rig,clip,t,o),c=xf(M.body,rig.parts.body.pivot),h=xf(M.head,rig.parts.head.pivot);return {a:[c[0],rig.H*.1,c[2]],b:[h[0],h[1]+rig.H*.06,h[2]],r:rig.H*.17};}
    const segD=(p,a,b)=>{const ab=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l2=ab[0]**2+ab[1]**2+ab[2]**2||1e-9,u=Math.max(0,Math.min(1,((p[0]-a[0])*ab[0]+(p[1]-a[1])*ab[1]+(p[2]-a[2])*ab[2])/l2));return Math.hypot(p[0]-a[0]-ab[0]*u,p[1]-a[1]-ab[1]*u,p[2]-a[2]-ab[2]*u);};
    // Regras do duelo (lutas cuidadosas):
    //  · golpe PESADO (machado/martelo/clava/espada, salto com soco, pisão, voadora) que pega em cheio no corpo → poof na hora;
    //  · golpe pesado que pega no braço/mão/arma, ou que interrompe o golpe da outra → a arma dela quebra e vira luz (ela pode recriar);
    //  · golpe LEVE (socos, chutes simples, cabeçada, investidas, chicote) tira vida; vida 0 → atordoada; atordoada leva pesado → poof;
    //  · dois golpes de arma ao mesmo tempo: pesado×pesado ou leve×leve se chocam (faíscas, ninguém leva); pesado×leve quebra a arma do leve;
    //  · trava de alvo: as duas sempre se encaram e só andam para a frente/para trás para acertar a distância.
    // Regras das Rubis (somam por quantidade): cada Rubi agarrada deixa o alvo mais lento; cada Rubi em brasa encostando causa mais dano por segundo.
    const slowRate=n=>1/(1+.55*n),heatDps=n=>7*n;
    // Atributos → desempenho no duelo. A ficha vem de rig.stats (a Gem do jogo, rolada em gempire-attributes.js);
    // sem ficha, usa o meio da faixa da casta (de GempireAttributes, se carregado, ou a cópia abaixo).
    //  Força: dano e o golpe que atravessa a resistência · Velocidade: andar · Destreza: rapidez dos golpes
    //  Resistência: dano recebido, golpes pesados que aguenta sem poof e tempo atordoada
    //  Combate: leitura de luta (esquiva/contra-golpe) e ritmo de ataque · Astúcia: perceber o golpe que vem
    const ATTR_MID={quartz:{str:37,spd:24,dex:19,cun:7.5,cmb:22,res:4},amethyst:{str:39,spd:26,dex:19,cun:7.5,cmb:23,res:4},jasper:{str:42,spd:21,dex:16,cun:6.5,cmb:27,res:4},
        agate:{str:34,spd:21,dex:26,cun:24,cmb:36,res:4},ruby:{str:26,spd:27,dex:21,cun:7.5,cmb:17,res:2},topaz:{str:44,spd:10.5,dex:10.5,cun:5,cmb:24,res:5}};
    const QV_ATTR={rosa:'rose',citrino:'citrine',cornalina:'carnelian'};
    function attrOf(rig){if(rig.stats&&!rig.offMods)return rig.stats;const A=typeof window!=='undefined'&&window.GempireAttributes,c=rig.caste;let s=rig.stats||ATTR_MID[c]||ATTR_MID.quartz;
        if(A&&!rig.stats){const r=(c==='amethyst'||c==='jasper')?A.QUARTZ_VARIANT[c]:(c==='quartz'&&A.QUARTZ_VARIANT[QV_ATTR[rig.variant]])||A.RANGE[c];if(r){const m=x=>(x[0]+x[1])/2;s={str:m(r.str),spd:m(r.spd),dex:m(r.dex),cun:m(r.cun),cmb:m(r.cmb),res:r.res};}}
        const n=rig.fusion||(rig.fused?2:1);if(n>1)s={fus:n,str:s.str*(1+.38*(n-1)),spd:s.spd*(1-.06*(n-1)),dex:s.dex,cun:s.cun,cmb:s.cmb+3*(n-1),res:Math.min(5,s.res+n-1)};// fusão: mais forte e resistente, um pouco mais lenta
        if(rig.offMods){s=Object.assign({},s);Object.entries(rig.offMods).forEach(([k,v])=>{if(s[k]!=null)s[k]=k==='res'?Math.max(0,Math.min(5,s[k]+v)):Math.max(1,s[k]+v);});}// off-color: o corpo fora do padrão muda o jeito de lutar
        return s;}
    // arma forjada: o ferro corta mesmo nas mãos de quem tem pouca força; visão do futuro (Safira): lê quase tudo
    const DMG_CASTE={hessonite:1.3,pyrope:1.15,emerald:1.3,aquamarine:1.25,demantoid:1.2,morganite:1.2};// ajuste fino: castas que perdiam por bater fraco demais
    function forgeK(rig,k){k.dmg*=DMG_CASTE[rig.caste]||1;k.dmg0=k.dmg;if(rig.forged)k.dmg=Math.max(k.dmg,.55);if(rig.caste==='sapphire')k.read=.97;return k;}
    function combatK(s){const d0=Math.pow(s.str/37,1.1)*(1+(s.cmb-22)/90);/* castas fracas: curva comprimida, ainda batem menos mas não ficam inofensivas */return {dmg:d0<1?.35+.65*d0:d0,take:1.4-s.res*.1,absorb:110-s.res*22,stunK:1.15-.05*s.res,walk:.55+s.spd/45,rate:.8+s.dex/95,skill:.5+s.cmb/40,read:Math.min(.85,.2+s.cun/45)};}
    // tempo de recarga (s) das habilidades no duelo, contado do início do golpe
    const COOL={obErupt:9,sfSpikes:8,sfWall:16,sfFist:4,lpOrb:1.5,lpDisc:10,lpWave:7,lpFlyBack:4,aqWand:12,aqDiveCut:3.2,icewall:14,chargeH:3.2,spindash:6,shoot:1.7,grab:6,heat:10,megastomp:7,megapunch:4,flykick:3,leappunch:3.5,stomp:4,slam:3,whipBind:6,shieldthrow:5,tzhug:12,tzcharge:7,tzsmash:5,dodge:2.5};
    const PIERCE={thrust:1,stab1:1,hsLunge:1};
    const HEAVY={lpDisc:1,aqDiveCut:1,bladeV:1,hammer3:1,chargeH:1,tzsmash:1,megapunch:1,swingH:1,swingV:1,slam:1,leappunch:1,stomp:1,flykick:1};
    // ---- arma forjada caída: geometria (centro e eixos principais) de cada grupo de peças externas
    const DROPG=[['weapon'],['shield','shieldF'],['bow','bstr'],['quiver']],dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    function dropGeo(rig){if(rig._dg)return rig._dg;const out=[];
        DROPG.forEach(g=>{const ns=g.filter(n=>rig.parts[n]);if(!ns.length)return;const pts=[];ns.forEach(n=>{const d=rig.parts[n].data;for(let i=0;i<d.length;i+=30)pts.push([d[i],d[i+1],d[i+2]]);});if(pts.length<4)return;
            const c=[0,1,2].map(k=>pts.reduce((a,p)=>a+p[k],0)/pts.length),C=[[0,0,0],[0,0,0],[0,0,0]];pts.forEach(p=>{const q=V3.sub(p,c);for(let a=0;a<3;a++)for(let b=0;b<3;b++)C[a][b]+=q[a]*q[b];});
            const ap=(C,v)=>[dot3(C[0],v),dot3(C[1],v),dot3(C[2],v)],pw=(C,v)=>{for(let k=0;k<50;k++)v=V3.norm(ap(C,v));return v;};
            const e1=pw(C,[.31,.83,.47]),l1=dot3(e1,ap(C,e1)),C2=C.map((r,a)=>r.map((x,b)=>x-l1*e1[a]*e1[b]));let e2=pw(C2,[.71,-.23,.66]);e2=V3.norm(V3.sub(e2,V3.mul(e1,dot3(e1,e2))));const e3=V3.cross(e1,e2);
            let lo=1e9,hi=-1e9;pts.forEach(p=>{const t=dot3(V3.sub(p,c),e3);lo=Math.min(lo,t);hi=Math.max(hi,t);});out.push({ns,c,e1,e2,e3,lo,hi});});
        return rig._dg=out;}
    const m3q=m=>{const[a,b,c,d,e,f,g,h,i]=m,t=a+e+i;let q;if(t>0){const S=Math.sqrt(t+1)*2;q=[(h-f)/S,(c-g)/S,(d-b)/S,S/4];}else if(a>e&&a>i){const S=Math.sqrt(1+a-e-i)*2;q=[S/4,(b+d)/S,(c+g)/S,(h-f)/S];}else if(e>i){const S=Math.sqrt(1+e-a-i)*2;q=[(b+d)/S,S/4,(f+h)/S,(c-g)/S];}else{const S=Math.sqrt(1+i-a-e)*2;q=[(c+g)/S,(f+h)/S,S/4,(d-b)/S];}return q;},// m: linhas r00..r22
        qm3=([x,y,z,w])=>[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)],
        slerp=(a,b,u)=>{let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];if(d<0){b=b.map(v=>-v);d=-d;}if(d>.9995){const r=a.map((v,i)=>v+(b[i]-v)*u),l=Math.hypot(...r);return r.map(v=>v/l);}const th=Math.acos(d),s0=Math.sin((1-u)*th)/Math.sin(th),s1=Math.sin(u*th)/Math.sin(th);return a.map((v,i)=>v*s0+b[i]*s1);};
    function duel(rA,rB,op){const ARV=11,ARG0=3.5,DMIN=.9,DMAX=3.6,DMXc=c=>c==='lpWave'?LP_WMAX-H*.8:H*DMAX,DMN={shieldbash:.5};/* investida: só com espaço de verdade para correr */const wpn=r=>r.style==='quartz'&&!!r.weapon;op=op||{};const H=Math.max(rA.H,rB.H),gap0=op.gap||H*(op.gapH||4),ARG=H*ARG0;/* começam afastadas: campo aberto */let sd=op.seed||1;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;};
        const AR=[];// flechas em voo
        const F=[],mkF=(rig,team)=>{const f={rig,i:F.length,team,tg:null,gone:false,rag:[],slide:null,heatUntil:0,grabbers:[],grabbing:null,grabRef:null,burnT:0,pos:[0,(team?1:-1)*gap0/2],yaw:team?Math.PI:0,clip:'idle',t0:0,hp:100,state:'ok',stunEnd:0,poofT:0,broken:wpn(rig)&&!rig.forged,cd:{},st:attrOf(rig),k:forgeK(rig,combatK(attrOf(rig))),next:0,done:{},plan:null,move:0,wph:0,wins:0,o:{center:false,duel:1,dash:H}};F.push(f);f.pref=()=>{const cm=calmT(f)>3;if(f.rig.lapis&&!cm)return H*2.3;if(f.broken||!wpn(f.rig)||f.rig.lapis)return meleeD(f);const w=f.rig.weapon;if(f.rig.bisArm&&f.rig.bisArm!=='barricada'){const R=reach(f,{machado:'bladeH',martelo:'hammer3',maca:'attack'}[f.rig.bisArm]);if(R)return Math.max(H*.72,R.a-H*.15);}if(w==='lanca'||ONEH.includes(w)){const R=reach(f,w==='lanca'?'thrust':'slash1');if(R)return Math.max(H*.7,R.a2!=null?(R.a+R.a2)/2:R.a-H*.12);}return w==='arco'?H*2.8:w==='chicote'?H*1.45:['machado','martelo','clava','espada'].includes(w)?H*1.05*(f.rig.wReach||1):w==='escudo'?H*.85:meleeD(f);};return f;};
        mkF(rA,0);mkF(rB,1);(op.teamA||[]).forEach(r=>mkF(r,0));(op.teamB||[]).forEach(r=>mkF(r,1));const NB=F.length;// equipes: lado A e lado B podem ter várias gems
        const lineUp=()=>[0,1].forEach(t=>{const T=F.filter(f=>f.team===t);T.forEach((f,j)=>{const x=(j-(T.length-1)/2)*H*.9*(t?-1:1);f.pos=[x,(t?1:-1)*(gap0/2+(T.length>1?H*.15:0))];f.yaw=t?Math.PI:0;});});lineUp();
        // alvo: a inimiga viva mais próxima (troca só se outra estiver bem mais perto)
        const alive=f=>f.state!=='poof',dF=(a,b)=>Math.hypot(b.pos[0]-a.pos[0],b.pos[1]-a.pos[1]);
        function foe(f){let o=F[f.tg];const E=F.filter(x=>x.team!==f.team&&alive(x));if(!E.length)return o&&o.team!==f.team?o:F.find(x=>x.team!==f.team);
            const n=E.reduce((a,x)=>dF(f,x)<dF(f,a)?x:a);if(!o||!alive(o)||o.team===f.team||dF(f,n)<dF(f,o)*.7)o=n;f.tg=o.i;return o;}
        const fx=[],ev=[],WL=[],SK=[],LV=[],OBX={obErupt:1,sfSpikes:1,sfWall:1,lpFlyBack:1},SK_L0=(CASTE.ruby.h[0]+CASTE.ruby.h[1])/2;let started=false,last=0,roundEnd=0,qHp=-1,qT=0;
        const fwd=f=>[Math.sin(f.yaw),Math.cos(f.yaw)],Wm=f=>mul4(tM([f.pos[0],0,f.pos[1]]),rY(f.yaw));
        const len=f=>clipLen(f.clip),Tc=(f,now)=>now-f.t0,noW=f=>(f.broken||UNARMED.includes(f.clip)&&f.rig.clips&&!f.rig.clips.includes(f.clip))&&f.clip!=='summon'/* golpe desarmado que ainda está em curso quando a arma volta */,opt=f=>Object.assign(f.o,{aim:aimOf(f),noWeapon:noW(f),stunIn:f.clip==='stun'?last-f.t0:null,rag:f.rag,now:last,heat:last<f.heatUntil?Math.min(1,(f.heatUntil-last)/.8):0});
        const AIMX={stomp:1,megastomp:1,heat:1,stun:1,summon:1,bound:1,clash:1,flinch:1,flinchHeavy:1,dodge:1,slide:1,hurt:1,hurtHeavy:1};
        const aimOf=f=>{const o=foe(f);if(!o||o.state==='poof'||AIMX[f.clip])return null;const dy=(o.rig.H-f.rig.H)*.55,T=Tc(f,last),L=len(f);
            const w=HITS[f.clip]?.3+.7*Math.min(ez0(T/.3),1-ez0((T-(L-.4))/.4)):.3;return {dy,w};};
        const RA=op.arena||H*(op.arenaH||10),wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a)),
            // de onde vem a atacante, no referencial de quem apanha: 1 = de frente, 0 = de lado, −1 = pelas costas
            view=(o,f)=>{const dx=f.pos[0]-o.pos[0],dz=f.pos[1]-o.pos[1],l=Math.hypot(dx,dz)||1,v=fwd(o);return (dx*v[0]+dz*v[1])/l;},
            facing=f=>{const o=foe(f);return Math.abs(wrapA(Math.atan2(o.pos[0]-f.pos[0],o.pos[1]-f.pos[1])-f.yaw))<.5;},
            bodyR=f=>f.rig.H*.17,atkOrMove=c=>HITS[c]||c==='dodge'||c==='slide'||c==='heat'||c==='block',toW=(f,p)=>xf(Wm(f),p),atk=c=>HITS[c]&&c!=='powerup';
        function avail(f){const L=f.broken?(f.rig.unarmed||UNARMED):f.rig.clips;return L.filter(c=>!(c==='lpWave'&&op.indoor)&&(atk(c)||c==='dodge'||c==='block'||c==='heat'||c==='icewall'||OBX[c])&&!(c==='attack'&&f.rig.caste==='topaz')&&!(f.cd[c]>last));}
        const cool=(f,c,now)=>{if(COOL[c])f.cd[c]=now+COOL[c];};
        // alcance de cada golpe (para frente, no instante do acerto); golpes com investida ajustam a distância
        const RC=new Map();function reach(f,c){const k=f.i+'|'+c+'|'+f.broken+'|'+(f.rig.weapon||'');if(RC.has(k))return RC.get(k);const L=HITS[c]?HITS[c](f.rig):[];if(!L.length){RC.set(k,null);return null;}
            const [th,pk,,gr]=L[0],z=d=>fistAt(f.rig,c,th,{dash:d,center:false,noWeapon:f.broken},pk)[2],a=z(H*.5),b=(z(H*1.5)-a)/H,r=H*(gr?.62:HBR[pk]||.08);
            const R={a2:PIERCE[c]&&pk==='W'&&f.rig.pts.W2&&!f.broken?fistAt(f.rig,c,th,{dash:H,center:false},'W2')[2]:null,th,x:gr?0:fistAt(f.rig,c,th,{dash:H,center:false,noWeapon:f.broken},pk)[0],a:a-b*H*.5+(c==='megapunch'?f.rig.H*.25:0),b,dashy:Math.abs(b)>.2,r:c==='megapunch'?f.rig.H*.3:r};RC.set(k,R);return R;}
        function fits(f,c,d){const R=reach(f,c),o=foe(f),tr=bodyR(o);if(!R)return c==='dodge'||c==='block';if(R.a2!=null)return d>=Math.max(R.a2-tr,(bodyR(f)+tr)*1.3)&&d<=R.a+R.r+tr*1.1;if(R.dashy){const dd=(d-tr*.7-R.a)/R.b;return dd>=(DMN[c]||DMIN)*H&&dd<=DMXc(c);}const zh=R.a+R.b*f.o.dash;return zh+R.r>=d-tr*1.2&&d>=(bodyR(f)+tr)*1.3&&zh-R.r<=d+H*.1;}
        // distância de soco: onde os golpes sem investida da própria gem alcançam (gems pequenas não param longe demais)
        function meleeD(f){const o=foe(f);if(!o)return H*.72;const tr=bodyR(o),lo=(bodyR(f)+tr)*1.3;let best=0;for(const c of (f.broken?(f.rig.unarmed||UNARMED):f.rig.clips||[])){if(!atk(c))continue;const R=reach(f,c);if(!R||R.dashy||R.a2!=null)continue;const zh=R.a+R.b*f.o.dash,l2=Math.max(lo,zh-R.r-H*.1),hi=zh+R.r+tr*1.2;if(hi>l2)best=Math.max(best,l2+(hi-l2)*.55);}return best?Math.min(H*.72,best):H*.72;}
        // tempo sem nenhuma das duas atacar: passa de ~3 s e as duas partem para cima (acaba com o 'só andar')
        // janela de distância (a mais próxima da atual) em que algum golpe disponível sai; usada quando a luta empaca
        function winOf(f,c){const o=foe(f),R=reach(f,c);if(!o||!R)return null;const tr=bodyR(o),lo0=(bodyR(f)+tr)*1.3;let lo,hi;
            if(R.a2!=null){lo=Math.max(R.a2-tr,lo0);hi=R.a+R.r+tr*1.1;}else if(R.dashy){lo=tr*.7+R.a+R.b*(DMN[c]||DMIN)*H;hi=tr*.7+R.a+R.b*DMXc(c);}else{const zh=R.a+R.b*f.o.dash;lo=Math.max(lo0,zh-R.r-H*.1);hi=zh+R.r+tr*1.2;}return [lo,hi];}
        function fitWin(f,d){let w=null,wd=1e9;for(const c of avail(f)){if(!atk(c))continue;const W=winOf(f,c);if(!W)continue;const [lo,hi]=W;
            if(hi-lo<H*.04)continue;const m=(lo+hi)/2,dd=d<lo?lo-d:d>hi?d-hi:0;if(dd<wd||dd===wd&&w&&Math.abs(m-d)<Math.abs((w[0]+w[1])/2-d)){wd=dd;w=[lo,hi];}}return w;}
        function calmT(f){const o=foe(f);return last-Math.max(f.lastAtk||0,o&&o.lastAtk||0,f.calm0||0);}
        function start(f,c,now){if(atk(c)){f.lastAtk=now;const o2=foe(f);f.finOn=o2&&o2.state==='stun'&&!o2.iced?o2.i:null;}const o=foe(f),d=dF(f,o),R=reach(f,c);cool(f,c,now);f.clip=c;f.o.waveStop=null;f.o.discGone=null;f.o.orbGone=null;f.o.waterOff=null;f.cast=null;f.carry=null;if(c==='dodge')f.sideDir=rnd()<.5?-1:1;f.t0=now;f.done={};f.move=0;f.o.knock=false;f.o.bindCol=null;if(R&&R.dashy)f.o.dash=Math.max(H*(DMN[c]||DMIN),Math.min(DMXc(c),(d-bodyR(o)*.7-R.a)/R.b));
            const vw=view(o,f);if(foe(o)!==f&&rnd()<.6)return;/* ocupada com outra: muitas vezes nem percebe */if(vw<-.35||vw<.3&&rnd()<.5)return;if(R&&o.state==='ok'&&(o.clip==='idle'||o.clip==='walk')&&!o.plan&&!o.broken||R&&o.state==='ok'&&(o.clip==='idle'||o.clip==='walk')&&!o.plan&&!o.rig.weapon){react(o,f,c,now,R);}}
        // reação da outra: esquiva, defesa ou contragolpe no mesmo instante (choque)
        function react(o,f,c,now,R){const hitAt=now+R.th/f.k.rate,hv=HEAVY[c],u=rnd()/o.k.skill,L=avail(o),has=x=>L.includes(x);
            const armd=wpn(o.rig)&&!o.broken,big=o.rig.H>f.rig.H*1.15;
            if(c==='lpDisc'&&((wpn(o.rig)&&!o.broken)||punchKill(o,now))&&rnd()<.25+.45*o.k.skill){const X=L.filter(x=>atk(x)&&reach(o,x)&&!reach(o,x).dashy&&HITS[x](o.rig).some(h=>['W','SH','WT','HR','HL','L','R'].includes(h[1])));// rebate o disco no tempo certo
                if(X.length){const x=X[Math.floor(rnd()*X.length)],Rx=reach(o,x),early=Math.max(0,Rx.a-bodyR(o)*.7)/Math.max(H*.5,f.o.dash/(LPC.lpDisc.fl/f.k.rate)),at=hitAt-early-Rx.th/o.k.rate;// o golpe encontra o disco antes dele chegar no corpo
if(at>=now-.02){o.plan={c:x,at:Math.max(now,at),stop:1};ev.push({type:'discParry',who:o.i});return;}}}
            if(c==='lpDisc'){if(has('dodge')&&rnd()<.25+o.k.read){o.plan={c:'dodge',at:Math.max(now,hitAt-.35)};return;}if(has('block')&&rnd()<.3+.3*o.k.skill){o.plan={c:'block',at:Math.max(now,hitAt-.5)};return;}}// o disco carregado é visível: dá para sair da frente ou erguer a guarda
            if(R.dashy&&c!=='shieldbash'&&!LPC[c]&&(armd||big)&&rnd()<.55+.4*o.k.read){// golpe de parada: a arma (ou o braço da gigante) alcança antes do punho de quem vem correndo
                const C=L.filter(x=>atk(x)&&reach(o,x)&&!reach(o,x).dashy&&(armd?HITS[x](o.rig).some(h=>['W','SH','WT'].includes(h[1])):!HITS[x](o.rig).some(h=>h[3])));if(C.length){const x=C[Math.floor(rnd()*C.length)];o.plan={c:x,at:Math.max(now,hitAt-reach(o,x).th/o.k.rate-.08),stop:1};ev.push({type:'stopPlan',who:o.i});return;}}
            if(hv&&has('dodge')&&rnd()<o.k.read){o.plan={c:'dodge',at:Math.max(now,hitAt-.35)};return;}// astúcia: lê o golpe pesado e sai da frente
            if(o.rig.caste==='sapphire'&&has('dodge')&&rnd()<.5){o.plan={c:'dodge',at:Math.max(now,hitAt-.3)};return;}// visão do futuro: a safira já viu o golpe
            if(u<(hv?.2:.3)&&has('dodge'))o.plan={c:'dodge',at:Math.max(now,hitAt-.35)};
            else if(!hv&&u<.6&&has('block')&&!o.broken)o.plan={c:'block',at:Math.max(now,hitAt-.4)};
            else if(u<(hv?.8:.55)){const C=L.filter(x=>atk(x)&&!!HEAVY[x]===!!hv&&reach(o,x)&&!(R.dashy&&reach(o,x).dashy)&&fits(o,x,dF(o,foe(o))));const x=C[Math.floor(rnd()*C.length)];if(x){const at=hitAt-reach(o,x).th/o.k.rate;if(at>=now-.02)o.plan={c:x,at:Math.max(now,at)};}}}
        // congelada: fica presa no gelo na pose em que estava (atordoada: um golpe pesado a finaliza); ao fim, o gelo estilhaça
        // presa na muralha: imóvel dentro do gelo, protegida por ele; sai quando a muralha derrete (no máximo ~4,5 s)
        function iceTrap(e,w,now){const snap=e.clip==='walk'?{clip:'walk',t:e.wph}:{clip:e.clip,t:Math.max(0,Tc(e,now))};e.frz=Object.assign(snap,{hp:e.hp,t0:now});e.iced=w;e.state='stun';e.stunEnd=Math.min(w.until-.1,now+4.5);e.plan=null;e.slide=null;e.chg=null;
            e.grabbers.forEach(g=>{if(F[g])F[g].grabbing=null;});e.grabbers=[];e.clip='stun';e.t0=now;e.done={};e.next=e.stunEnd;const p=[e.pos[0],e.rig.H*.5,e.pos[1]];fx.push({k:'frost',p,t:now,s:1.6});ev.push({type:'iceTrap',who:e.i,by:w.by,p});}
        function freeze(o,f,now,p){if(o.state==='poof')return;const snap=o.frz?{clip:o.frz.clip,t:o.frz.t}:o.clip==='walk'?{clip:'walk',t:o.wph}:{clip:o.state==='stun'?'stun':o.clip,t:Math.max(0,Tc(o,now))};o.hp=Math.max(1,o.hp-8*f.k.dmg*o.k.take);
            o.frz=Object.assign(snap,{hp:o.hp,t0:now});o.state='stun';o.stunEnd=now+4.2*o.k.stunK;o.plan=null;o.slide=null;o.grabbers=[];o.clip='stun';o.t0=now;o.done={};o.next=o.stunEnd;fx.push({k:'frost',p,t:now,s:1.4});ev.push({type:'freeze',who:o.i,by:f.i,p});}
        function meltW(w,until){WL.forEach(x=>{if(x===w||w.grp&&x.grp===w.grp)x.until=Math.min(x.until,until);});}
        // Forja incinerante: a Obsidiana molda (e troca) a arma em lava cristalizada — o corpo é o mesmo, só a arma muda
        const OBF_FAR=['r_arco','r_lanca','chicote'],OBF_NEAR=['espada','machado','martelo','clava','escudo','manoplas','r_espada','r_machado','r_martelo','r_maca','r_escudo'];
        function forgeRig(r0,w){const base=r0.forgeBase||r0;base._forge=base._forge||{};if(!base._forge[w]){const v=RIG[base.caste](Object.assign({},base.opts,{weapon:w}));v.forgeBase=base;v.desc=Object.assign({},base.desc||base.opts,{weapon:w});v.variantName=base.variantName;v.stats=base.stats;base._forge[w]=v;}return base._forge[w];}
        function pickForge(f,d){const cur=f.rig.weapon?f.rig.opts.weapon:null,L=(d>H*2.6?OBF_FAR:d<H*1.3?OBF_NEAR:OBF_FAR.concat(OBF_NEAR)).filter(w=>w!==cur);return L[Math.floor(rnd()*L.length)];}
        // Bismuto rebelde: molda os braços em machado, martelo, maça ou barricada e troca de forma quando quer (a arma é o próprio corpo)
        const BIS_FORMS=['b_machado','b_martelo','b_maca','b_barricada'];
        function bisRanged(o){return o.rig.weapon==='arco'&&!o.broken||!!o.rig.lapis||o.rig.caste==='demantoid'||o.rig.caste==='aquamarine'||!!o.rig.lavaForge||!!o.rig.snowflake;}
        function pickBis(f,o,d){const cur=f.rig.bisArm?'b_'+f.rig.bisArm:null,W={b_machado:d>H*1.2?3:1.5,b_martelo:d<H*1.6?2.5:1.2,b_maca:d<H*1.2?2.5:1,b_barricada:(bisRanged(o)?2.2:.3)+(f.hp<40?1.5:0)+(o.clip&&HEAVY[o.clip]?1:0)};
            const L=BIS_FORMS.filter(w=>w!==cur);let t=L.reduce((a,w)=>a+W[w],0)*rnd();for(const w of L){t-=W[w];if(t<=0)return w;}return L[0];}
        function bisMorph(f,w,now){f.rig=forgeRig(f.rig,w);f.broken=true;f.clip='summon';f.t0=now;f.done={};f.plan=null;f.chg=null;f.move=0;f.next=now+PER.summon+.2;f.cd.bisMorph=now+5+rnd()*3;ev.push({type:'bisMorph',who:f.i,w});}
        function forgeStart(f,w,now){f.rig=forgeRig(f.rig,w);f.broken=true;f.clip='summon';f.t0=now;f.done={};f.plan=null;f.move=0;f.next=now+PER.summon+.3;fx.push({k:'lava',p:toW(f,[0,f.rig.H*.55,f.rig.H*.15]),t:now,s:.45});ev.push({type:'forge',who:f.i,w});}
        function setClip(f,c,now){if(f.clip==='sfFist'&&!f.done.frz&&c!=='sfFist'){f.cd.sfFist=Math.max(f.cd.sfFist||0,now+16);ev.push({type:'frostMiss',who:f.i});}/* punho gelado que não congelou: recarga longa */f.clip=c;f.t0=now;f.done={};f.plan=null;f.move=0;}
        // arma externa (forjada, não feita de luz): quando a rebelde vira poof ou é desarmada, a arma cai e fica no chão até a rodada acabar
        function dropArms(f,now){if(!f.rig.forged||f.drops)return;const R=f.rig,M=poseMatrices(R,f.clip==='walk'?'walk':f.clip,f.clip==='walk'?f.wph:Tc(f,now),Object.assign({},opt(f),{noWeapon:false})),W=Wm(f),g=H*7;
            f.drops=dropGeo(R).filter(G=>M[G.ns[0]]).map(G=>{const M0=mul4(W,M[G.ns[0]]),cx=[0,1,2].map(k=>V3.norm([M0[k*4],M0[k*4+1],M0[k*4+2]])),Rr=v=>[cx[0][0]*v[0]+cx[1][0]*v[1]+cx[2][0]*v[2],cx[0][1]*v[0]+cx[1][1]*v[1]+cx[2][1]*v[2],cx[0][2]*v[0]+cx[1][2]*v[1]+cx[2][2]*v[2]];
                const q0=m3q([cx[0][0],cx[1][0],cx[2][0],cx[0][1],cx[1][1],cx[2][1],cx[0][2],cx[1][2],cx[2][2]]),p0=xf(M0,G.c);
                const fl=Rr(G.e3)[1]<0,e2=fl?V3.mul(G.e2,-1):G.e2,e3=fl?V3.mul(G.e3,-1):G.e3,h1=Rr(G.e1);let h=[h1[0],0,h1[2]];h=Math.hypot(h[0],h[2])<1e-3?[1,0,0]:V3.norm(h);const up=[0,1,0],k=V3.cross(up,h);
                const A=[h,k,up],B=[G.e1,e2,e3],Rf=[0,1,2].map(r=>[0,1,2].map(c=>A[0][r]*B[0][c]+A[1][r]*B[1][c]+A[2][r]*B[2][c])),qf=m3q([...Rf[0],...Rf[1],...Rf[2]]);
                const yf=(fl?G.hi:-G.lo)+H*.002,ang=rnd()*TAU,pf=[p0[0]+Math.sin(ang)*H*.12,yf,p0[2]+Math.cos(ang)*H*.12],tl=Math.max(.22,Math.sqrt(2*Math.max(0,p0[1]-yf)/g));
                return {ns:G.ns,c:G.c,q0,qf,p0,pf,t:now,tl,g};});
            ev.push({type:'drop',who:f.i,n:f.drops.length});}
        function dropsAt(now){const out=[];F.forEach((f,i)=>{if(!f.drops)return;f.drops.forEach(D=>{const a=Math.max(0,now-D.t),u=Math.min(1,a/D.tl),ez=x=>x*x*(3-2*x);
            let y=a<D.tl?D.p0[1]+(D.pf[1]-D.p0[1])*(u*u):D.pf[1];const b=a-D.tl;if(b>0&&b<.3)y+=H*.035*Math.sin(Math.PI*b/.3)*(1-b/.3);// quique
            const r=qm3(slerp(D.q0,D.qf,ez(u))),p=[D.p0[0]+(D.pf[0]-D.p0[0])*ez(u),y,D.p0[2]+(D.pf[2]-D.p0[2])*ez(u)];
            const Rm=[r[0],r[3],r[6],0,r[1],r[4],r[7],0,r[2],r[5],r[8],0,0,0,0,1],c=D.c,rc=[Rm[0]*c[0]+Rm[4]*c[1]+Rm[8]*c[2],Rm[1]*c[0]+Rm[5]*c[1]+Rm[9]*c[2],Rm[2]*c[0]+Rm[6]*c[1]+Rm[10]*c[2]];
            Rm[12]=p[0]-rc[0];Rm[13]=p[1]-rc[1];Rm[14]=p[2]-rc[2];D.ns.forEach(n=>out.push({i,part:n,M:Rm}));});});return out;}
        function breakWeapon(f,now,p){if(f.broken||!wpn(f.rig))return false;f.lostW=1;if(f.rig.forged){f.k.dmg=f.k.dmg0;dropArms(f,now);f.broken=true;fx.push({k:'clash',p:p||toW(f,[0,H*.5,0]),t:now});ev.push({type:'disarm',who:f.i,p});f.next=now+.9+rnd()*.8;return true;}f.broken=true;const R=f.rig,M=poseMatrices(R,f.clip,Tc(f,now),f.o),pk=M.weapon?'W':M.shield?'SH':M.whip1?'WT':'R';
            const q=p||toW(f,xf(M[R.pts[pk][0]],R.pts[pk][1]));fx.push({k:'break',p:q,t:now,c:R.gemCol||[1,1,1]});ev.push({type:'break',who:f.i,p:q});f.next=now+.9+rnd()*.8;return true;}
        // Fusão com vida 0 (ou golpe que a desfaria em poof): desfunde e solta as Gems que a compõem, atordoadas
        function unfuse(f,now){const src=f.rig.fuseSrc;if(!src||!src.length)return false;f.state='poof';f.gone=true;f.plan=null;f.poofT=now;f.grabbers=[];
            const p=toW(f,[0,f.rig.H*.5,0]);fx.push({k:'hit',p,t:now,c:[1,.85,.8],s:4});ev.push({type:'unfuse',who:f.i,n:src.length,p});
            src.forEach((c,j)=>{const r=RIG[c.caste](c);r.desc=c;const nf=mkF(r,f.team),a=f.yaw+(j-(src.length-1)/2)*1.25,rr=f.rig.H*.22+r.H*.2;nf.pos=[f.pos[0]+Math.sin(a)*rr,f.pos[1]+Math.cos(a)*rr];nf.yaw=f.yaw;
                nf.hp=nf.maxHp=100;nf.wake=60;nf.spawned=1;nf.state='stun';nf.stunEnd=now+3*nf.k.stunK;setClip(nf,'stun',now);nf.next=nf.stunEnd;nf.rag=[{t:now,back:1,side:(j-(src.length-1)/2)*.6,s:1.6,tw:0,hi:.6}];});
            checkRound(now);return true;}
        function down(o,now){if(unfuse(o,now))return;o.state='stun';o.finD=0;o.finN=0;o.stunEnd=now+4.5*o.k.stunK;setClip(o,'stun',now);ev.push({type:'stun',who:o.i});}
        function checkRound(now){if(roundEnd)return;[0,1].forEach(t=>{if(!F.some(x=>x.team===t&&alive(x))){roundEnd=now+6.2;F[1-t].wins++;ev.push({type:'round',win:1-t});}});}
        function poof(f,by,now,p){if(f.frz){fx.push({k:'shatter',p,t:now});f.frz=null;}fx.push({k:'hit',p,t:now,c:F[by].rig.gemCol||[1,1,1],s:3});F[by].plan=null;if(unfuse(f,now))return;dropArms(f,now);f.state='poof';f.poofT=now;f.plan=null;ev.push({type:'poof',who:f.i,by,p});checkRound(now);}
        function limbs(o,now){const R=o.rig,M=poseMatrices(R,o.clip,Tc(o,now),opt(o)),A=R.armRest,S=[[M.armL,A.L.S,M.foreL||M.armL,A.L.E,A.L.F],[M.armR,A.R.S,M.foreR||M.armR,A.R.E,A.R.F]],out=[];
            S.forEach(([Ma,s0,Mf,e0,f0])=>{const s=toW(o,xf(Ma,s0)),e=toW(o,xf(Mf,e0)),h=toW(o,xf(Mf,f0));out.push([s,e],[e,h]);});
            if(!noW(o)){if(R.pts.W&&M.weapon)out.push([toW(o,xf(M.weapon,R.wG0)),toW(o,xf(M.weapon,R.pts.W[1]))]);if(M.shield){const c=toW(o,xf(M.shield,R.pts.SH[1]));out.push([c,c,H*.24]);}}
            return out;}
        const QZF=['quartz','amethyst','jasper','agate'],punchKill=(o,now)=>o.rig.caste==='ruby'&&now<o.heatUntil||QZF.includes(o.rig.caste)&&(o.o.power||op.power);// Rubi escaldante / quartzo com aura de energia
        if(op.power)F.forEach(f=>{if(QZF.includes(f.rig.caste))f.o.power=true;});
        function wallCross(a,b,w){const n=w.n,tg=[n[1],-n[0]],da=(a[0]-w.c[0])*n[0]+(a[1]-w.c[1])*n[1],db=(b[0]-w.c[0])*n[0]+(b[1]-w.c[1])*n[1];if(da*db>0&&Math.abs(db)>w.th)return false;const u=Math.abs(da-db)<1e-9?1:da/(da-db),px=a[0]+(b[0]-a[0])*u,pz=a[1]+(b[1]-a[1])*u;return Math.abs((px-w.c[0])*tg[0]+(pz-w.c[1])*tg[1])<w.w;}
        function iceBetween(a,b){return WL.some(w=>{const n=w.n,tg=[n[1],-n[0]],da=(a[0]-w.c[0])*n[0]+(a[1]-w.c[1])*n[1],db=(b[0]-w.c[0])*n[0]+(b[1]-w.c[1])*n[1];if(da*db>0)return false;const u=da/((da-db)||1e-9),px=a[0]+(b[0]-a[0])*u,pz=a[1]+(b[1]-a[1])*u;return Math.abs((px-w.c[0])*tg[0]+(pz-w.c[1])*tg[1])<w.w;});}
        function hurt(f,o,h,now,i){if(h.surge&&f.done[h.id+'@'+o.i])return;const wm=h.weapon&&f.rig.forged?.85:1;if(f.team!==o.team&&iceBetween(f.pos,o.pos)){f.done[h.id]=1;fx.push({k:'block',p:h.p,t:now,c:[.7,.9,1]});ev.push({type:'block',who:o.i,p:h.p,ice:1});return;}// a parede de gelo segura o golpe
            if(o.iced){f.done[h.id]=1;fx.push({k:'block',p:h.p,t:now,c:[.7,.9,1]});ev.push({type:'block',who:o.i,p:h.p,ice:1});return;}// presa dentro da muralha: o gelo a protege
            if(o.state==='stun'){poof(o,i,now,h.p);return;}// atordoada: qualquer golpe a desfaz
            if(h.p2){const To0=Tc(o,now),hb0=hurtbox(o.rig,o.clip,To0,opt(o)),A0=toW(o,hb0.a),B0=toW(o,hb0.b);let bp=h.p,bd=1e9;for(let u=0;u<=6;u++){const q=V3.add(h.p,V3.mul(V3.sub(h.p2,h.p),u/6)),dd=segD(q,A0,B0);if(dd<bd){bd=dd;bp=q;}}h=Object.assign({},h,{p:bp});}// ferro forjado bate um pouco mais fraco que arma de gema
            // f acerta o com h
            const To=Tc(o,now),hb=hurtbox(o.rig,o.clip,To,opt(o)),A=toW(o,hb.a),B=toW(o,hb.b),dB=segD(h.p,A,B)-hb.r,LM=limbs(o,now),dL=Math.min(...LM.map(([a,b,r])=>segD(h.p,a,b)-(r||H*.055)));
            if(Math.min(dB,dL)>h.r*(1+.45*Math.max(0,f.rig.H/o.rig.H-1)))return;f.done[h.surge?h.id+'@'+o.i:h.id]=1;
            const vw=view(o,f),back=vw<-.35,flank=!back&&vw<.3,am=back?1.5:flank?1.2:1;if(back||flank)ev.push({type:back?'back':'flank',who:o.i,by:f.i});// golpe pelas costas/de lado
            if(o.clip==='dodge'&&To>.1&&To<1.2){ev.push({type:'miss',who:o.i});if(h.heavy)f.exposed=now+1.1;o.next=Math.min(o.next,now+.1);o.tac={k:'approach',until:now+1};return;}// esquivou do pesado: a atacante fica exposta
            const blocking=!back&&!noW(o)&&(o.rig.weapon==='escudo'||o.rig.weapon==='bbarricada')&&(o.clip==='block'&&To>.12&&To<1.35||o.clip==='shieldbash'&&To<.9);
            // Obsidiana Floco de Neve — punho gelado: se o soco entra (sem guarda), a gem fica congelada por inteiro e pode ser finalizada
            if(f.clip==='sfFist'&&h.pk==='R'&&!blocking&&!(o.clip==='block'&&!back&&To>.05&&To<1.4)){f.done.frz=1;freeze(o,f,now,h.p);return;}
            // Lápis — disco cortante: quem não se defende (guarda erguida ou escudo) vira poof na hora; a defesa desfaz o disco em água
            if(h.insta){if(blocking||!back&&o.clip==='block'&&To>.05&&To<1.4){impact(o,f,h,.6,now);fx.push({k:'splash',p:h.p,t:now,s:.8});fx.push({k:'block',p:h.p,t:now,c:[.7,.9,1]});ev.push({type:'block',who:o.i,p:h.p,disc:1});return;}
                ev.push({type:'disc',who:o.i,by:f.i,p:h.p});fx.push({k:'splash',p:h.p,t:now,s:1});poof(o,i,now,h.p);return;}
            // Lápis — onda: arrasta quem está na frente para longe (leva pouco dano; o choque contra estrutura é que machuca)
            if(h.surge){const fv=fwd(f),dmg=(blocking?0:6)*f.k.dmg*o.k.take;o.hp=Math.max(0,o.hp-dmg);fx.push({k:'splash',p:h.p,t:now,s:1.2});ev.push({type:'wave',who:o.i,by:f.i,p:h.p});
                if(o.state==='stun'){if(o.hp<=0)poof(o,i,now,h.p);return;}hitReact(o,f,'hurtHeavy',now,Object.assign({},h,{str:1.2}));if(o.state==='ok'||o.state==='stun')o.slide={t:now,v:H*(blocking?3.5:7),dir:fv,carry:f.i};if(!blocking&&o.state==='ok')f.carry=o.i;return;}
            if(h.quake){impact(o,f,h,1.6,now);fx.push({k:'quake',p:h.p,t:now,s:f.rig.H});ev.push({type:'quake',who:o.i,by:f.i,p:h.p});
                if(o.state==='ok'){o.state='stun';o.stunEnd=now+1.8*o.k.stunK*(1+.15*((f.st.fus||1)-1));setClip(o,'stun',now);ev.push({type:'stun',who:o.i});}return;}
            // agarrão da Rubi: gruda no alvo e o deixa lento (cada Rubi agarrada soma lentidão)
            if(h.grab&&!blocking){if(!o.grabbers.includes(f.i))o.grabbers.push(f.i);f.grabbing=o.i;f.grabRef=o.pos.slice();o.hp=Math.max(0,o.hp-6*f.k.dmg*wm*o.k.take);impact(o,f,h,.5,now);
                fx.push({k:'hit',p:h.p,t:now,c:[1,.55,.35],s:.5});ev.push({type:'grab',who:o.i,by:f.i,n:o.grabbers.length,p:h.p});if(o.hp<=0&&o.state==='ok')down(o,now);return;}
            if(!h.heavy&&!back&&o.state==='ok'&&rnd()<Math.max(0,Math.min(.3,(o.st.spd+o.st.dex+o.st.cmb-f.st.spd-f.st.dex-f.st.cmb)/150))){ev.push({type:'miss',who:o.i,slip:1});return;}// escapou por pouco
            const oAtk=atk(o.clip)&&HITS[o.clip](o.rig).some(([th])=>To<th+.06);
            if(h.heavy){
                if(o.state==='stun'&&o.wake!=null){o.hp=Math.max(0,o.hp-45*f.k.dmg*wm*o.k.take*am);if(o.hp<=0)poof(o,i,now,h.p);else{impact(o,f,h,1,now);fx.push({k:'hit',p:h.p,t:now,c:f.rig.gemCol||[1,1,1],s:1});}return;}// recém-desfundida: tonta, mas com HP próprio
                if(o.state==='stun'||o.clip==='bound'&&(o.bindBy===f.i||o.hp<45)){poof(o,i,now,h.p);return;}// combo: quem prendeu finaliza (ou a presa já está fraca)
                if(o.clip==='bound'){o.hp=Math.max(0,o.hp-45*f.k.dmg*wm*o.k.take*am);o.firmUntil=0;hitReact(o,f,'hurtHeavy',now,h);o.firmUntil=Math.max(o.firmUntil||0,now+.8);return;}// pancada de outra gem solta a presa
                if(blocking||dL<dB||oAtk&&!noW(o)){if(breakWeapon(o,now)){impact(o,f,h,1.2,now);setClip(o,'clash',now);o.next=Math.max(o.next,now+len(o));fx.push({k:'clash',p:h.p,t:now});return;}
                    if(dL<dB){o.hp=Math.max(0,o.hp-45*f.k.dmg*wm*o.k.take*am);hitReact(o,f,'hurtHeavy',now,h);return;}}
                {const dd=45*f.k.dmg*wm*o.k.take*am;if(!(o.exposed>now)&&o.hp>o.k.absorb+(f.st.str-o.st.str)*.8+(back?25:0)&&o.hp-dd>0){o.hp-=dd;hitReact(o,f,'hurtHeavy',now,h);ev.push({type:'absorb',who:o.i});return;}}// resistência: aguenta o golpe em cheio
                poof(o,i,now,h.p);return;}
            if(blocking&&PIERCE[f.clip]){o.hp=Math.max(0,o.hp-Math.max(6,h.str*13)*.55*f.k.dmg*wm*o.k.take);fx.push({k:'block',p:h.p,t:now,c:o.rig.gemCol||[1,1,1]});ev.push({type:'pierce',who:o.i,by:f.i,p:h.p});hitReact(o,f,'hurt',now,h);return;}// perfurante: atravessa a guarda com parte do dano
            if(blocking){impact(o,f,h,.45,now);fx.push({k:'block',p:h.p,t:now,c:o.rig.gemCol||[1,1,1]});ev.push({type:'block',who:o.i,p:h.p});return;}
            if(o.state==='stun'){if(o.wake!=null){o.hp=Math.max(0,o.hp-Math.max(8,h.str*13)*f.k.dmg*wm*o.k.take*am);if(o.hp<=0){poof(o,i,now,h.p);return;}}
                else if(!o.frz&&o.hp>0){o.hp=Math.max(0,o.hp-Math.max(8,h.str*13)*f.k.dmg*wm*o.k.take*am);if(o.keepHp!=null)o.keepHp=o.hp;o.finD=0;}/* tonta mas de pé por dentro: perde vida normalmente */
                else if(!o.frz&&o.hp<=0&&f.finOn!==o.i){o.finD=(o.finD||0)+Math.max(8,h.str*13)*Math.max(.6,f.k.dmg)*wm*o.k.take*am;if(o.finD>=24){poof(o,i,now,h.p);return;}}/* caída: golpes leves somam até finalizar */impact(o,f,h,.7,now);fx.push({k:'hit',p:h.p,t:now,c:f.rig.gemCol||[1,1,1],s:.6});return;}
            o.hp=Math.max(0,o.hp-Math.max(8,h.str*13)*f.k.dmg*wm*o.k.take*am);hitReact(o,f,h.bind?'bound':h.str>=1.5?'hurtHeavy':'hurt',now,h);}
        // impacto físico (ragdoll) na direção do golpe, no referencial de quem apanha
        function impact(o,f,h,s,now){const dx=o.pos[0]-f.pos[0],dz=o.pos[1]-f.pos[1],l=Math.hypot(dx,dz)||1,v=fwd(o),rt=[v[1],-v[0]],d=[dx/l,dz/l],back=-(d[0]*v[0]+d[1]*v[1]),side=d[0]*rt[0]+d[1]*rt[1];
            const hb=hurtbox(o.rig,'idle',0,{}),hi=Math.max(0,Math.min(1,(h.p[1]-o.rig.H*.35)/(o.rig.H*.6))),lp=h.p,c=toW(o,[0,0,0]),lat=((lp[0]-c[0])*rt[0]+(lp[2]-c[2])*rt[1])/(o.rig.H*.2);
            o.rag=o.rag.filter(I=>now-I.t<2).concat([{t:now,back,side:side+(rnd()-.5)*.3,s,tw:Math.max(-1,Math.min(1,lat)),hi}]);}
        // limite de acúmulo de atordoamento: cada reação enche a barra de tontura (que esvazia com o tempo);
        // ao encher, a gem fica FIRME por um tempo — ainda leva dano, mas não cambaleia nem é presa (sai do "travamento").
        function hitReact(o,f,c,now,h){const firm=o.firmUntil>now||o.clip==='summon';impact(o,f,h,firm?.25:c==='hurtHeavy'?2.1:c==='bound'?.6:Math.min(1.4,.6+.4*(h.str||1)),now);
            if(o.hp<=0){down(o,now);return;}
            if(firm){fx.push({k:'block',p:h.p,t:now,c:[1,.9,.5]});ev.push({type:'hit',who:o.i,by:f.i,clip:c,p:h.p,firm:1});return;}
            o.stg=Math.max(0,(o.stg||0)-(now-(o.stgT||now))*.7)+(c==='hurtHeavy'?1.5:c==='bound'?1.3:1);o.stgT=now;
            if(o.stg>=3.2){o.stg=0;o.firmUntil=now+2.4;ev.push({type:'firm',who:o.i,p:h.p});}
            {const cc=c==='hurt'?'flinch':c==='hurtHeavy'?'flinchHeavy':c;setClip(o,cc,now);if(c==='hurtHeavy')o.slide={t:now,v:H*1.5};if(c==='bound'){o.o.bindCol=f.rig.gemCol;o.bindBy=f.i;}}
            o.next=Math.max(o.next,now+len(o)+.3+rnd()*.4);fx.push({k:'hit',p:h.p,t:now,c:f.rig.gemCol||[1,1,1],s:h.str});ev.push({type:'hit',who:o.i,by:f.i,clip:c,p:h.p});}
        // Intenção tática (muda a cada 0,6–2,5 s): aproximar, rodear, flanquear (buscar as costas) ou recuar.
        // Astúcia → flanquear · Combate → rodear e recuar na hora certa · pouca vida / golpes pesados recarregando → recuar
        function pickTac(f,o,now,fin){const sk=f.k.skill,u=rnd(),busyO=o.state!=='ok'||!!HITS[o.clip]||o.clip==='summon';if(fin)return {k:'approach',until:now+.6};
            const hv=(f.rig.clips||[]).filter(c=>HEAVY[c]),allCd=hv.length&&hv.every(c=>f.cd[c]>now),pR=((f.hp<40?.3:.04)+(allCd?.12:0))*sk,pF=.08+f.st.cun/90+(busyO?.15:0),pC=.2*sk,dir=rnd()<.5?-1:1;
            if(u<pR)return {k:'retreat',until:now+1.2+rnd(),dir};if(u<pR+pF)return {k:'flank',until:now+2.5,dir};if(u<pR+pF+pC)return {k:'circle',until:now+.8+rnd()*1.2,dir};return {k:'approach',until:now+.6+rnd()*.8};}
        function think(f,now){
            if(f.rig.style==='sapphire'||f.rig.style==='jade'||f.rig.aristo){// Safira do Império (e Jades aristocratas): não luta; fica atrás da sua guarda, longe de quem ataca
                const en=F.filter(x=>x.team!==f.team&&alive(x)),al=F.filter(x=>x!==f&&x.team===f.team&&alive(x));let mx=0,mz=0;
                if(en.length&&(al.length||f.rig.zircon)){const o=en.reduce((a,b)=>dF(f,a)<dF(f,b)?a:b),d=dF(f,o)||1;if(d<H*4){mx-=(o.pos[0]-f.pos[0])/d;mz-=(o.pos[1]-f.pos[1])/d;}
                    if(al.length){const cx=al.reduce((s,a)=>s+a.pos[0],0)/al.length,cz=al.reduce((s,a)=>s+a.pos[1],0)/al.length,ex=o.pos[0]-cx,ez=o.pos[1]-cz,el=Math.hypot(ex,ez)||1,vx=cx-ex/el*H*1.3-f.pos[0],vz=cz-ez/el*H*1.3-f.pos[1],vl=Math.hypot(vx,vz);if(vl>H*.3){mx+=vx/vl*1.5;mz+=vz/vl*1.5;}}}
                const rr=Math.hypot(f.pos[0],f.pos[1]);if(rr>RA*.8){const w=(rr-RA*.8)/(RA*.2)*1.5;mx-=f.pos[0]/rr*w;mz-=f.pos[1]/rr*w;}
                const ml=Math.hypot(mx,mz);f.mv=ml>.15?[mx/ml,mz/ml]:[0,0];const nE=f.rig.zircon&&en.length?Math.min(...en.map(x=>dF(f,x))):1e9;
                // fuga com fôlego: depois de ~3,5 s correndo ela para, ofegante, por 1,8 s (quem persegue consegue alcançá-la)
                const want=nE<H*3.4&&ml>.15&&!(f.restT>last);if(want){f.fleeT=(f.fleeT||0)+(last-(f.fleeL||last));if(f.fleeT>3.5){f.restT=last+1.8;f.fleeT=0;}}else if(!(f.restT>last))f.fleeT=Math.max(0,(f.fleeT||0)-(last-(f.fleeL||last))*.5);f.fleeL=last;
                f.flee=want&&!(f.restT>last);if(f.restT>last||f.rig.zircon&&!al.length&&!f.flee){f.mv=[0,0];f.run=null;f.move=0;f.flee=false;f.clip='idle';return;}/* sozinha, só se afasta quando foge */
                f.run=f.flee?Math.atan2(f.mv[0],f.mv[1]):null;f.move=ml>.15?1:0;f.clip=f.move?'walk':'idle';return;}
            const o=foe(f),d=dF(f,o);
            if(f.broken&&f.rig.weapon&&!f.rig.forged&&now>=f.next){if(f.rig.lavaForge&&f.lostW){f.lostW=0;const w=pickForge(f,d);if(w){forgeStart(f,w,now);return;}}setClip(f,'summon',now);f.next=now+len(f)+.3;return;}
            if(f.plan){if(now>=f.plan.at){const c=f.plan.c;f.plan=null;if(avail(f).includes(c))start(f,c,now);}return;}
            const L=avail(f),vuln=o.state==='stun'&&!o.iced||o.clip==='bound'||o.exposed>now;
            // tomar distância para investir: escolhe uma investida, recua/espera até a distância de corrida e dispara
            if(f.chg&&(now>f.chg.until||!L.includes(f.chg.c)||vuln))f.chg=null;
            if(!f.chg&&!vuln&&now>=f.next&&rnd()<.35){const DS=L.filter(c=>atk(c)&&reach(f,c)&&reach(f,c).dashy);if(DS.length){const c=DS[Math.floor(rnd()*DS.length)],R=reach(f,c);f.chg={c,t0:now,until:now+3.5,at:R.a+bodyR(o)*.7+R.b*H*(1.4+rnd()*1.2)};}}
            // arqueira: atira de longe (recua para manter distância); colada no alvo, briga com socos e chutes
            if(f.rig.weapon==='arco'&&!f.broken&&now>=f.next&&o.state!=='poof'&&!(f.cd.shoot>now)&&d>H*1.1&&facing(f)){f.cd.shoot=now+COOL.shoot;setClip(f,'shoot',now);f.next=now+len(f)/f.k.rate+.2+rnd()*.5;return;}
            // Água-marinha imperial: rajada da varinha de longe (recarga longa) e depois foge, mantendo distância
            if(L.includes('aqWand')&&now>=f.next&&o.state!=='poof'&&!(f.cd.aqWand>now)&&d>H*1.1&&d<H*3.8&&facing(f)){start(f,'aqWand',now);f.fleeUntil=now+PER.aqWand/f.k.rate+3.5;f.next=now+len(f)/f.k.rate+.3;return;}
            if(f.fleeUntil>now&&!vuln&&d>bodyR(f)+bodyR(o)+H*.15)return;
            if(now>=f.next&&o.state!=='poof'){
                if(f.rig.bisShift&&!vuln&&!(f.cd.bisMorph>now)){const cur=f.rig.bisArm,rg=bisRanged(o),u=rnd();
                    if(!cur&&u<.85||cur==='barricada'&&!rg&&f.hp>40&&u<.35||cur!=='barricada'&&rg&&d>H*1.8&&u<.25||u<.07){bisMorph(f,pickBis(f,o,d),now);return;}}
                // Lápis: perto demais da inimiga, abre as asas e recua voando (depois volta a atirar de longe)
                if(L.includes('lpFlyBack')&&!vuln&&d<(bodyR(f)+bodyR(o))*1.5+H*.3&&rnd()<.6){start(f,'lpFlyBack',now);f.next=now+PER.lpFlyBack+.15;return;}
                // Obsidiana comum: forja (ou troca) a arma de lava conforme a distância
                if(f.rig.lavaForge&&!(f.cd.obForge>now)&&!vuln&&(f.rig.weapon?rnd()<.1:rnd()<.45)){const w=pickForge(f,d);if(w){f.cd.obForge=now+8;forgeStart(f,w,now);return;}}
                // Floco de Neve: muralha maciça curvada (uma por vez), estacas de gelo em linha até o alvo
                if(L.includes('sfWall')&&!vuln&&facing(f)&&d>bodyR(f)+bodyR(o)+H*.6&&d<H*4.5&&rnd()<.22&&!WL.some(w=>w.by===f.i)){start(f,'sfWall',now);f.next=now+len(f)/f.k.rate+.3+rnd()*.6;return;}
                if(L.includes('sfSpikes')&&facing(f)&&d>H*.9&&d<H*2.6&&rnd()<(vuln?.5:.35)){start(f,'sfSpikes',now);f.next=now+len(f)/f.k.rate+.3+rnd()*.5;return;}
                // Obsidiana comum: erupção de lava (de média a longa distância)
                if(L.includes('obErupt')&&d>H*1.3&&d<H*7&&rnd()<.3){start(f,'obErupt',now);f.next=now+len(f)/f.k.rate+.3+rnd()*.5;return;}
                // Safira: parede de gelo espinhosa entre ela e quem se aproxima (não repete enquanto a dela estiver de pé)
                if(L.includes('icewall')&&!vuln&&facing(f)&&d>bodyR(f)+bodyR(o)+H*.2&&d<H*3.2&&rnd()<.3&&!WL.some(w=>w.by===f.i)){start(f,'icewall',now);f.next=now+len(f)/f.k.rate+.3+rnd()*.6;return;}
                // atordoada ou presa: vai para a finalização com golpe pesado
                if(L.includes('heat')&&now>f.heatUntil-.5&&!vuln&&rnd()<.3){cool(f,'heat',now);setClip(f,'heat',now);f.next=now+len(f)+.2;return;}
                const fc=facing(f),oDash=!!(reach(o,o.clip)&&reach(o,o.clip).dashy),C=L.filter(c=>atk(c)&&fc&&fits(f,c,d)&&!(oDash&&reach(f,c)&&reach(f,c).dashy)),hv=C.filter(c=>HEAVY[c]),lt=C.filter(c=>!HEAVY[c]);
                if(f.chg&&fc&&!(reach(o,o.clip)&&reach(o,o.clip).dashy)&&fits(f,f.chg.c,d)&&(Math.abs(d-f.chg.at)<H*.6||now>f.chg.t0+1.2||calmT(f)>3)){const c=f.chg.c;f.chg=null;start(f,c,now);f.next=now+len(f)/f.k.rate+(.45+rnd()*1.1)*(1.5-.5*f.k.skill);return;}
                const oR=reach(o,o.clip),oMv=!!(oR&&oR.dashy),far=oMv?[]:C.filter(c=>reach(f,c)&&reach(f,c).dashy);if(!vuln&&far.length&&d>H*1.6&&rnd()<.75){start(f,far[Math.floor(rnd()*far.length)],now);f.next=now+len(f)/f.k.rate+(.45+rnd()*1.1)*(1.5-.5*f.k.skill);return;}// de longe: abre com investida
                if(calmT(f)>3&&C.length){start(f,C[Math.floor(rnd()*C.length)],now);f.chg=null;f.next=now+len(f)/f.k.rate+(.45+rnd()*1.1)*(1.5-.5*f.k.skill);return;}
                {const own=f.rig.bisArm&&!vuln?C.filter(c=>c==='bladeH'||c==='bladeV'||c==='hammer3'||c==='shieldbash'):[];if(own.length&&rnd()<.65){start(f,own[Math.floor(rnd()*own.length)],now);f.next=now+len(f)/f.k.rate+(.45+rnd()*1.1)*(1.5-.5*f.k.skill);return;}}// Bismuto: prefere os golpes da forma que moldou
                let pick=null;if(f.chg&&d>H*.75&&calmT(f)<=3){f.next=now+.15;}else if(vuln&&hv.length)pick=hv[Math.floor(rnd()*hv.length)];else if(vuln&&o.state==='stun'&&C.length)pick=C[Math.floor(rnd()*C.length)];/* sem golpe pesado: finaliza no braço mesmo */else if(!vuln){const u=rnd();pick=u<.2&&hv.length?hv[Math.floor(rnd()*hv.length)]:lt.length&&u<.85?lt[Math.floor(rnd()*lt.length)]:null;}
                if(pick){start(f,pick,now);f.next=now+len(f)/f.k.rate+(.45+rnd()*1.1)*(1.5-.5*f.k.skill);return;}
                if(!vuln)f.next=now+.25+rnd()*.5;}
            // trava de alvo + distância: anda para a frente/para trás até a distância boa
            const finH=vuln&&o.state!=='stun'&&L.some(c=>HEAVY[c]),fin=finH||vuln&&o.state==='stun',pref=finH?(L.filter(c=>HEAVY[c]).map(c=>reach(f,c)).filter(R=>R&&!R.dashy).map(R=>Math.max((bodyR(f)+bodyR(o))*1.5,R.a+R.b*f.o.dash))[0]||H*.8):fin?(()=>{const w=fitWin(f,d);return w?(w[0]+w[1])/2:meleeD(f);})():f.chg?f.chg.at:f.pref();
            // movimento livre pela arena
            const ux=(o.pos[0]-f.pos[0])/(d||1),uz=(o.pos[1]-f.pos[1])/(d||1),sx=uz,sz=-ux;let rad=f.fleeUntil>now&&f.clip!=='aqWand'?-1:d>pref+H*.1?1:d<(f.chg?pref-H*.35:f.rig.weapon==='arco'&&!f.broken&&!fin?pref-H*.9:f.rig.lapis&&!fin?pref-H*.75:f.rig.weapon==='lanca'&&!f.broken&&!fin?pref-H*.3:Math.min(pref-H*.14,H*.62))?-1:0;// lanceira mantém a distância da ponta
            if(!f.tac||now>=f.tac.until||(fin||calmT(f)>3)&&f.tac.k!=='approach')f.tac=pickTac(f,o,now,fin||calmT(f)>3);
            if(fin&&!finH){const w=fitWin(f,d);if(w){const m=(w[0]+w[1])/2,tol=Math.min(H*.06,(w[1]-w[0])*.3);rad=d>m+tol?1:d<m-tol?-1:0;}}/* finalizar sem golpe pesado: vai para a distância de um golpe que alcance *//* sem ação há 3 s: ninguém foge mais da briga; só ajusta para caber o golpe */if(calmT(f)>3&&!fin&&!(f.fleeUntil>now)){const w=fitWin(f,d);if(w){const m=(w[0]+w[1])/2,tol=Math.min(H*.06,(w[1]-w[0])*.3);rad=d>m+tol?1:d<m-tol?-1:0;}else rad=d>pref+H*.04?1:d<(bodyR(f)+bodyR(o))*1.34?-1:0;}/* 5 s: se a outra vem chegando, quem recuava segura a posição (sem perseguição infinita) */if(calmT(f)>5&&rad<0&&d>(bodyR(f)+bodyR(o))*1.3&&o.move&&o.mv&&-(o.mv[0]*ux+o.mv[1]*uz)>.5)rad=0;
            const T=f.tac;let mx=ux*rad,mz=uz*rad,run=rad>0&&d>pref+H*1.2;/* campo aberto: corre para encurtar */
            if(T.k==='retreat'){mx=-ux+sx*T.dir*.4;mz=-uz+sz*T.dir*.4;if(d>pref+H*1.6)T.until=now;}
            else if(T.k==='circle'){mx=sx*T.dir+ux*rad*.6;mz=sz*T.dir+uz*rad*.6;}
            else if(T.k==='flank'){if(view(o,f)<-.25){f.tac={k:'approach',until:now+1};}// já está nas costas: ataca
                else{const Rr=Math.max(pref,bodyR(f)+bodyR(o)+H*.3),th=Math.atan2(f.pos[0]-o.pos[0],f.pos[1]-o.pos[1]),tb=Math.atan2(-Math.sin(o.yaw),-Math.cos(o.yaw)),dl=wrapA(tb-th),tn=th+(Math.sign(dl)||T.dir)*Math.min(Math.abs(dl),.9);
                    mx=o.pos[0]+Math.sin(tn)*Rr-f.pos[0];mz=o.pos[1]+Math.cos(tn)*Rr-f.pos[1];run=d>pref+H*.4;}}
            const rr=Math.hypot(f.pos[0],f.pos[1]);if(rr>RA*.8){const w=(rr-RA*.8)/(RA*.2)*1.5;mx-=f.pos[0]/rr*w;mz-=f.pos[1]/rr*w;}// parede da arena
            const ml=Math.hypot(mx,mz);f.mv=ml>.15?[mx/ml,mz/ml]:[0,0];f.run=run&&ml>.15?Math.atan2(f.mv[0],f.mv[1]):null;f.move=ml>.15?1:0;f.clip=f.move?'walk':'idle';}
        function resetRound(now){F.length=NB;AR.length=0;WL.length=0;SK.length=0;LV.length=0;lineUp();F.forEach((f,i)=>{f.gone=false;f.frz=null;f.iced=null;f.keepHp=null;f.lastAtk=now;f.lostW=0;f.drops=null;f.chg=null;f.firmUntil=0;f.stg=0;f.tg=null;f.rag=[];f.plan=null;f.slide=null;f.hp=f.maxHp=100*(1+.3*((f.st.fus||1)-1));f.state='ok';f.broken=wpn(f.rig)&&!f.rig.forged;if(f.rig.forged)f.k.dmg=Math.max(f.k.dmg0,.55);f.cd={};f.heatUntil=0;f.grabbers=[];f.grabbing=null;setClip(f,f.rig.metalPull?'metalpull':'idle',now);f.next=now+.3+i*.25+rnd()*.3+(f.rig.metalPull?PER.metalpull:f.rig.forged?PER.summon*.9:0);f.o.knock=false;});roundEnd=0;}// arma forjada: a gem se prepara enquanto a outra invoca
        function step(now){if(!started){started=true;last=now;resetRound(now);}const dt=Math.min(.1,Math.max(0,now-last));last=now;ev.length=0;F.forEach(f=>{f.pp=f.pos.slice();});
            // empate: só restam gems que não lutam (Safiras, Jades, Zircônias...) e ninguém se fere há 12 s
            {const hs=F.reduce((a,x)=>a+x.hp,0);if(hs!==qHp){qHp=hs;qT=now;}const nonC=x=>x.rig.style==='sapphire'&&!x.rig.sapReb||x.rig.style==='jade'||x.rig.aristo;
                if(!roundEnd&&now-qT>12&&F.filter(alive).every(nonC)){roundEnd=now+4;ev.push({type:'round',win:-1,draw:1});}}
            if(roundEnd&&now>=roundEnd)resetRound(now);
            F.forEach(f=>{if(f.state==='poof')return;
                // lentidão por agarrão: o tempo dos golpes e das decisões dela corre mais devagar
                const rt=slowRate(f.grabbers.length);if(rt<1){const lag=dt*(1-rt);if(f.clip!=='idle'&&f.clip!=='walk'&&f.state==='ok')f.t0+=lag;f.next+=lag;if(f.plan)f.plan.at+=lag;}
                if(f.state==='ok'&&atkOrMove(f.clip))f.t0-=dt*(f.k.rate-1);
                if(f.clip==='heat'&&!f.done.heatOn&&Tc(f,now)>.6){f.done.heatOn=1;f.heatUntil=now+7;ev.push({type:'heat',who:f.i});}
                if(f.state==='stun'){if(now>=f.stunEnd){f.state='ok';f.hp=f.frz?f.frz.hp:f.keepHp!=null?f.keepHp:(f.wake??30);if(f.frz){fx.push({k:'shatter',p:toW(f,[0,f.rig.H*.5,0]),t:now});ev.push({type:'thaw',who:f.i});f.frz=null;}f.keepHp=null;f.wake=null;if(f.iced){f.iced=null;ev.push({type:'iceFree',who:f.i});}f.firmUntil=now+2;f.stg=0;setClip(f,'idle',now);f.next=now+.4;}else if(Tc(f,now)>=PER.stun)f.t0+=PER.stun;return;}
                if(f.clip!=='idle'&&f.clip!=='walk'&&Tc(f,now)>=len(f)){if(f.clip==='summon')f.broken=false;setClip(f,'idle',now);}
                if(f.clip==='idle'||f.clip==='walk')think(f,now);
                // finalização: golpe mirado numa gem caída acerta no chão se ela estiver ao alcance (o corpo caído fica abaixo da altura do golpe)
                if(f.finOn!=null&&f.state==='ok'&&HITS[f.clip]&&!f.done.fin){const hs=HITS[f.clip](f.rig);if(hs.length&&Tc(f,now)>=hs[0][0]){f.done.fin=1;const o=F[f.finOn],W=winOf(f,f.clip);
                    if(o&&o.state==='stun'&&!o.iced&&W&&dF(f,o)<=W[1]+H*.35&&!iceBetween(f.pos,o.pos)){const p=toW(o,[0,o.rig.H*.2,0]);poof(o,f.i,now,p);}else if(0){o.finD=(o.finD||0)+Math.max(8,hs[0][2]*13)*Math.max(.6,f.k.dmg)*o.k.take*(HEAVY[f.clip]?3:1);o.finN=(o.finN||0)+1;
                        if(o.finD>=24||o.finN>=2||hs[0][2]>=1.2)poof(o,f.i,now,p);else{fx.push({k:'hit',p,t:now,c:f.rig.gemCol||[1,1,1],s:.7});ev.push({type:'hit',who:o.i,by:f.i,p});}}}}
                if(f.clip==='shoot'&&f.shotT!==f.t0&&Tc(f,now)>=.88&&f.state==='ok'){f.shotT=f.t0;shootArrow(f,now);}
                if(f.clip==='icewall'&&!f.done.wall&&Tc(f,now)>=.55&&f.state==='ok'){f.done.wall=1;const v=fwd(f),WH=Math.max(1.7,f.rig.H*2.4),dd=bodyR(f)+WH*.14;/* mais alta que uma quartzo (1,3–1,5) */WL.push({by:f.i,team:f.team,c:[f.pos[0]+v[0]*dd,f.pos[1]+v[1]*dd],n:v.slice(),w:WH*.72,th:WH*.07,h:WH,t:now,until:now+10,hitT:{}});ev.push({type:'icewall',who:f.i});}
                if(f.clip==='sfWall'&&!f.done.wall&&Tc(f,now)>=.7&&f.state==='ok'){f.done.wall=1;sfWall(f,now);}
                if(f.clip==='sfSpikes'&&f.state==='ok'){const T=Tc(f,now);for(let k=0;k<4;k++)if(T>=.55+k*.2&&!f.done['sk'+k]){f.done['sk'+k]=1;spike(f,k,now);}}
                if(f.clip==='obErupt'&&f.state==='ok'&&!f.done.erupt&&Tc(f,now)>=.66){f.done.erupt=1;erupt(f,now);}
                if(f.clip==='lpWave'&&f.state==='ok'&&!f.done.boom){const T=Tc(f,now);if(T>1.0&&T<2.2){const p=toW(f,fistAt(f.rig,'lpWave',T,opt(f),'WV')),hw=WL.find(w=>w.team!==f.team&&wallCross(f.pos,[p[0],p[2]],w));
                    if(hw||Math.hypot(p[0],p[2])>RA){f.done.boom=1;f.o.waveStop=T;if(hw)meltW(hw,now+.9);fx.push({k:'splash',p:[p[0],H*.35,p[2]],t:now,s:2.6});ev.push({type:'waveBoom',who:f.i,p,ice:!!hw});
                        F.forEach(e=>{if(e.team===f.team||!alive(e)||e.gone)return;if(Math.hypot(e.pos[0]-p[0],e.pos[1]-p[2])>H*1.1)return;e.hp=Math.max(0,e.hp-14*f.k.dmg*e.k.take);
                            if(e.iced)return;if(e.state==='stun')poof(e,f.i,now,p);else hitReact(e,f,'hurtHeavy',now,{p,str:1.5});});}
                    // onda: quem foi pega vai junto na crista, empurrada para longe até a onda estourar ou se desfazer
                    if(f.carry!=null&&!f.done.boom){const e=F[f.carry],fv=fwd(f);if(e&&e.state==='ok'&&!e.gone){const rx=e.pos[0]-p[0],rz=e.pos[1]-p[2],sF=rx*fv[0]+rz*fv[1],sL=Math.abs(rx*fv[1]-rz*fv[0]),m=bodyR(e)*.9;
                        if(sL<H*.8&&sF<m){const q0=e.pos.slice();e.pos[0]+=fv[0]*(m-sF);e.pos[1]+=fv[1]*(m-sF);if(WL.some(w=>wallCross(q0,e.pos,w)))e.pos=q0;/* parede de gelo segura a presa; a onda estoura nela */e.slide=null;e.plan=null;e.next=Math.max(e.next,now+.35);if(e.clip==='idle'||e.clip==='walk'||(e.clip==='flinchHeavy'&&Tc(e,now)>len(e)*.7))setClip(e,'flinchHeavy',now);}}else f.carry=null;}}
                    else if(f.carry!=null&&T>=2.2){const e=F[f.carry];if(e&&e.state==='ok')e.slide={t:now,v:H*3,dir:fwd(f)};f.carry=null;}}
                if(f.slide){const u=now-f.slide.t,v=f.slide.dir?[-f.slide.dir[0],-f.slide.dir[1]]:fwd(f),sp=f.slide.v*Math.exp(-5*u),p0=f.pos.slice();f.pos[0]-=v[0]*sp*dt;f.pos[1]-=v[1]*sp*dt;
                    if(f.slide.carry!=null&&!f.slide.slam&&sp>H*.8&&(Math.hypot(f.pos[0],f.pos[1])>RA*.97||WL.some(w=>wallCross(p0,f.pos,w)))){f.slide.slam=1;const by=F[f.slide.carry],p=toW(f,[0,f.rig.H*.5,0]);// arrastada contra a borda/parede: a água explode
                        f.hp=Math.max(0,f.hp-12*by.k.dmg*f.k.take);fx.push({k:'splash',p,t:now,s:1.8});ev.push({type:'waveSlam',who:f.i,by:by.i,p});f.slide.v=0;if(f.hp<=0&&f.state==='ok')down(f,now);}
                    if(u>1.2)f.slide=null;}
                if(f.clip==='walk'&&f.mv){const v=fwd(f),sp=H*.75*f.k.walk*slowRate(f.grabbers.length)*(f.run!=null?(f.flee?1.45:1.8):1),fw=f.mv[0]*v[0]+f.mv[1]*v[1];f.pos[0]+=f.mv[0]*sp*dt;f.pos[1]+=f.mv[1]*sp*dt;f.wph+=dt*(fw<-.3?-1:1);}});
            // esquiva: passo lateral em relação à outra (sai da linha do golpe e fica de lado para ela)
            F.forEach(f=>{if(f.clip!=='lpFlyBack'||f.state!=='ok')return;const T=Tc(f,now),L=PER.lpFlyBack;if(T>L)return;const o=foe(f);if(!o)return;const d=dF(f,o)||1,ux=(o.pos[0]-f.pos[0])/d,uz=(o.pos[1]-f.pos[1])/d,v=H*2.4*Math.PI/(2*L)*Math.sin(Math.PI*T/L)*dt;f.pos[0]-=ux*v;f.pos[1]-=uz*v;});// Lápis: recua voando ~2,4 alturas
            F.forEach(f=>{if(f.clip!=='dodge'||f.state!=='ok')return;const T=Tc(f,now);if(T>.55)return;const o=foe(f),d=dF(f,o)||1,ux=(o.pos[0]-f.pos[0])/d,uz=(o.pos[1]-f.pos[1])/d,v=f.rig.H*2.6*f.k.walk*(1-T/.55)*dt,sd=f.sideDir||1;f.pos[0]+=(uz*sd+ux*.45)*v;f.pos[1]+=(-ux*sd+uz*.45)*v;});// passo lateral e um pouco para a frente: passa pelo ombro da atacante
            // arena: ninguém sai do círculo; corpos não se sobrepõem
            F.forEach(f=>{const r=Math.hypot(f.pos[0],f.pos[1]);if(r>RA){f.pos[0]*=RA/r;f.pos[1]*=RA/r;}});
            for(let a=0;a<F.length;a++)for(let b=a+1;b<F.length;b++){const A=F[a],B=F[b];if(!alive(A)||!alive(B))continue;const d=dF(A,B),m=(bodyR(A)+bodyR(B))*1.05;if(d<m&&d>1e-6){const k=(m-d)/2/d,dx=(B.pos[0]-A.pos[0])*k,dz=(B.pos[1]-A.pos[1])*k;A.pos[0]-=dx;A.pos[1]-=dz;B.pos[0]+=dx;B.pos[1]+=dz;}}
            // parede de gelo: inimigas não atravessam; quem encosta leva espinhos, é empurrada e escorrega para a ponta da parede
            for(let k=WL.length-1;k>=0;k--){const w=WL[k];if(now>w.until){WL.splice(k,1);F.forEach(e=>{if(e.iced===w)e.stunEnd=now;});continue;}const n=w.n,tg=[n[1],-n[0]],gr=Math.min(1,(now-w.t)/.35);
                // erguida bem em cima de uma inimiga: ela fica presa dentro do gelo
                if(!w.trapChk){w.trapChk=1;F.forEach(e=>{if(e.team===w.team||e.state!=='ok'||e.gone||e.iced)return;const rx=e.pos[0]-w.c[0],rz=e.pos[1]-w.c[1],dn=rx*n[0]+rz*n[1],du=rx*tg[0]+rz*tg[1];if(Math.abs(dn)<w.th+bodyR(e)*.35&&Math.abs(du)<w.w)iceTrap(e,w,now);});}
                if(gr<.5)continue;
                F.forEach(e=>{if(!alive(e)||e.gone||e.iced)return;const r=bodyR(e);
                    // colisão contínua: se o passo cruzou a muralha (corrida, investida, empurrão), volta para o lado de onde veio
                    if(e.pp&&wallCross(e.pp,e.pos,w)){const d0=(e.pp[0]-w.c[0])*n[0]+(e.pp[1]-w.c[1])*n[1],du0=(e.pos[0]-w.c[0])*tg[0]+(e.pos[1]-w.c[1])*tg[1];if(Math.abs(du0)<w.w){const sd=d0>=0?1:-1,dn1=(e.pos[0]-w.c[0])*n[0]+(e.pos[1]-w.c[1])*n[1],pu=sd*(w.th+r)-dn1;e.pos[0]+=n[0]*pu;e.pos[1]+=n[1]*pu;if(e.slide)e.slide.v=0;}}
                    const rx=e.pos[0]-w.c[0],rz=e.pos[1]-w.c[1],dn=rx*n[0]+rz*n[1],du=rx*tg[0]+rz*tg[1];
                    if(Math.abs(du)>w.w+r*.6||Math.abs(dn)>w.th+r)return;const sd0=e.pp?((e.pp[0]-w.c[0])*n[0]+(e.pp[1]-w.c[1])*n[1]):dn,sd=(Math.abs(sd0)>w.th*.5?sd0:dn)>=0?1:-1,push=sd*(w.th+r)-dn;
                    e.pos[0]+=n[0]*push;e.pos[1]+=n[1]*push;if(e.team===w.team)return;/* a dona e aliadas só esbarram */const su=Math.sign(du)||1;e.pos[0]+=tg[0]*su*H*.7*dt;e.pos[1]+=tg[1]*su*H*.7*dt;
                    if(!roundEnd&&e.state==='ok'&&!(w.hitT[e.i]>now)){w.hitT[e.i]=now+1.6;const p=[w.c[0]+tg[0]*du,H*(.25+.3*rnd()),w.c[1]+tg[1]*du];e.hp=Math.max(0,e.hp-5*e.k.take);fx.push({k:'block',p,t:now,c:[.7,.9,1]});ev.push({type:'iceSpike',who:e.i,by:w.by,p});
                        if(e.hp<=0)down(e,now);else if(!['flinch','flinchHeavy','bound','clash','summon','stun'].includes(e.clip)){hitReact(e,F[w.by],'flinch',now,{p,str:.8});e.slide={t:now,v:H*2.2};}}});}
            // agarrões: soltam quando a Rubi sai do abraço (ou apanha); quem agarra acompanha o alvo
            F.forEach(o=>{o.grabbers=o.grabbers.filter(g=>{const r=F[g];return o.state!=='poof'&&r.state==='ok'&&r.clip==='grab'&&Tc(r,now)<2.6;});});
            F.forEach(f=>{if(f.grabbing==null)return;const o=F[f.grabbing];if(!o.grabbers.includes(f.i)){f.grabbing=null;return;}f.pos[0]+=o.pos[0]-f.grabRef[0];f.pos[1]+=o.pos[1]-f.grabRef[1];f.grabRef=o.pos.slice();});
            // calor: quem encosta (ou está agarrado) numa Rubi em brasa perde vida; cada Rubi quente soma dano
            if(!roundEnd)F.forEach(o=>{if(o.state==='poof')return;const hot=F.filter(f=>f.team!==o.team&&f.state==='ok'&&now<f.heatUntil&&(o.grabbers.includes(f.i)||Math.hypot(f.pos[0]-o.pos[0],f.pos[1]-o.pos[1])<(f.rig.obsidian?f.rig.H*1.3:H*.7)));if(!hot.length)return;
                if(o.state==='ok'){o.hp=Math.max(0,o.hp-heatDps(hot.length)*dt*o.k.take);if(o.hp<=0)down(o,now);}
                o.burnT+=dt;if(o.burnT>.28){o.burnT=0;fx.push({k:'burn',p:toW(o,[(rnd()-.5)*o.rig.H*.2,o.rig.H*(.35+.35*rnd()),o.rig.H*.08]),t:now});}});
            // trava de alvo: sempre de frente uma para a outra
            F.forEach(f=>{const o=foe(f);if(!o||f.state==='poof'||f.state==='stun'||['bound','flinch','flinchHeavy','clash'].includes(f.clip))return;let ty=f.clip==='walk'&&f.run!=null?f.run:Math.atan2(o.pos[0]-f.pos[0],o.pos[1]-f.pos[1]);
                // no golpe, gira um pouco o corpo para o punho/pé (que sai do lado) chegar no centro do alvo
                if(f.state==='ok'&&HITS[f.clip]){const Rr=reach(f,f.clip);if(Rr&&Rr.x){const zh=Math.max(f.rig.H*.25,Rr.a+Rr.b*f.o.dash);ty-=Math.atan2(Rr.x,zh)*Math.min(1,Tc(f,now)/.25);}}
                let dy=ty-f.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));const tr=(HITS[f.clip]||f.clip==='heat'?.7:2+f.st.spd/12)*slowRate(f.grabbers.length)*(view(f,o)<-.35?Math.min(1,.35+f.st.cun/60):1)*dt;/* quem sumiu de vista demora a ser reencontrada */f.yaw+=Math.max(-tr,Math.min(tr,dy*Math.min(1,dt*10)));});
            // corpos não se atravessam: se as duas avançam juntas, cada uma para antes de encostar
            {const zr=F.map(f=>{if(f.state==='poof'||f.clip==='walk')return 0;const o=Object.assign({},opt(f),{maxZ:null}),P=poseOf(f.rig,f.clip,Tc(f,now),o);return Math.max(0,P.hips&&P.hips.t?P.hips.t[2]:0);});
                F.forEach((f,i)=>{const o=foe(f);if(!o){f.o.maxZ=null;return;}const lim=Math.max(0,dF(f,o)-(bodyR(f)+bodyR(o))*1.2),s=zr[i]+(foe(o)===f?zr[o.i]:0);f.o.maxZ=s>lim&&s>0?zr[i]*lim/s:null;});}
            // investida persegue: durante a corrida (antes do golpe) ajusta a distância para onde o alvo está agora, com limite de correção
            F.forEach(f=>{if(f.state!=='ok'||f.o.dash==null)return;const R=reach(f,f.clip);if(!R||!R.dashy)return;const T=Tc(f,now);if(T>R.th-.08)return;const o=foe(f);if(!o||o.state==='poof')return;
                const want=Math.max(H*(DMN[f.clip]||DMIN),Math.min(DMXc(f.clip),(dF(f,o)-bodyR(o)*.7-R.a)/R.b)),mx=H*.8*dt;if(f.dash0==null||f.dashT0!==f.t0){f.dash0=f.o.dash;f.dashT0=f.t0;}f.o.dash=Math.max(f.dash0-H*.35,Math.min(f.dash0+H*.35,f.o.dash+Math.max(-mx,Math.min(mx,want-f.o.dash))));});// correção pequena: no máximo 0,35 altura
            if(!roundEnd){const busy=f=>f.state!=='ok'||['flinch','flinchHeavy','bound','clash','summon'].includes(f.clip);
                const HB=F.map(f=>busy(f)?[]:hitboxes(f.rig,f.clip,Tc(f,now),opt(f)).filter(h=>!f.done[h.id]&&!(f.o.waterOff&&f.o.waterOff[h.pk])).map(h=>Object.assign(h,{p:toW(f,h.p),p2:h.p2&&toW(f,h.p2)})));
                // disco da Lápis anulado: um golpe de arma (ou o soco de uma Rubi escaldante / de uma quartzo com aura de energia) que encontra o disco em voo desfaz o disco em água
                F.forEach(f=>{if(f.clip!=='lpDisc'||f.state!=='ok'||f.done.lpDisc0)return;const T=Tc(f,now);if(T<LPC.lpDisc.rel)return;const dp1=toW(f,fistAt(f.rig,'lpDisc',T,opt(f),'DISC')),dp0=toW(f,fistAt(f.rig,'lpDisc',Math.max(LPC.lpDisc.rel,T-.12),opt(f),'DISC')),dr=f.rig.H*HBR.DISC,
                        near=q=>{const ab=V3.sub(dp1,dp0),l2=V3.dot3(ab,ab)||1e-9,u=Math.max(0,Math.min(1,V3.dot3(V3.sub(q,dp0),ab)/l2));return V3.add(dp0,V3.mul(ab,u));};let dp=dp1;// trecho percorrido no último instante

                    for(const o of F){if(o.team===f.team||!alive(o)||o.gone||o.state!=='ok')continue;const h=HB[o.i].find(h=>(h.weapon||(['L','R','FL','FR'].includes(h.pk)&&punchKill(o,now)))&&(dp=near([o.pos[0],dp1[1],o.pos[1]]),Math.hypot(o.pos[0]-dp[0],o.pos[1]-dp[2])<(reach(o,o.clip)?reach(o,o.clip).a+reach(o,o.clip).r:H*.7)+dr&&dp[1]<o.rig.H*1.35));// golpe no ar na hora em que o disco entra no alcance dela
// disco largo e achatado: o golpe precisa cruzar a faixa dele

                        if(h){f.done.lpDisc0=1;f.o.discGone=T;o.done[h.id]=1;fx.push({k:'splash',p:dp,t:now,s:1.6});fx.push({k:'clash',p:h.p,t:now});ev.push({type:'discBreak',who:f.i,by:o.i,p:dp});return;}}});
                // golpes simultâneos de arma
                const solved={};F.forEach((P0,i)=>{const Q=foe(P0);if(!Q||foe(Q)!==P0||Q.i<i||!HB[i].length||!HB[Q.i].length)return;const a=HB[i].find(h=>h.weapon),b=HB[Q.i].find(h=>h.weapon);
                    if(a&&b&&Math.hypot(a.p[0]-b.p[0],a.p[1]-b.p[1],a.p[2]-b.p[2])<a.r+b.r+H*.7){solved[i]=solved[Q.i]=1;const m=[(a.p[0]+b.p[0])/2,(a.p[1]+b.p[1])/2,(a.p[2]+b.p[2])/2];P0.done[a.id]=Q.done[b.id]=1;
                        const fg=P0.rig.forged!==Q.rig.forged?(P0.rig.forged?P0:Q):null;// ferro forjado contra arma de gema: às vezes o ferro racha
                        if(a.heavy===b.heavy){if(fg&&rnd()<.4){breakWeapon(fg,now,m);ev.push({type:'clash',p:m});}[P0,Q].forEach(f=>{setClip(f,'clash',now);f.next=now+len(f)+.3+rnd()*.5;});fx.push({k:'clash',p:m,t:now});ev.push({type:'clash',p:m});}
                        else{const L=a.heavy?Q:P0,W=a.heavy?P0:Q;breakWeapon(L,now,m);setClip(L,'clash',now);setClip(W,'clash',now);fx.push({k:'clash',p:m,t:now});L.next=now+len(L)+.6;W.next=now+len(W)+.3;}}});
                F.forEach((f,i)=>{if(solved[i])return;HB[i].forEach(h=>{if(f.done[h.id]||f.state==='poof')return;const tg=foe(f),E=[tg].concat(F.filter(x=>x!==tg&&x.team!==f.team));for(const o of E){if(!o||o.state==='poof'||f.done[h.id])continue;hurt(f,o,h,now,i);}});});
                checkRound(now);}
            // estacas de gelo: acertam quem está em cima enquanto sobem; jogam para trás
            if(!roundEnd)SK.forEach(S=>{const age=now-S.t;if(age<0||age>.3||S.melt)return;const g=Math.min(1,age/.22),tip=[S.base[0]+S.ax[0]*S.L*g,S.ax[1]*S.L*g,S.base[2]+S.ax[2]*S.L*g],f=F[S.by];
                F.forEach(e=>{if(e.team===S.team||!alive(e)||e.gone||S.cast.hit[e.i])return;const To=Tc(e,now),hb=hurtbox(e.rig,e.clip==='walk'?'walk':e.clip,e.clip==='walk'?e.wph:To,opt(e)),A=toW(e,hb.a),B=toW(e,hb.b);
                    let md=1e9;for(let u=0;u<=6;u++){const q=V3.add(S.base,V3.mul(V3.sub(tip,S.base),u/6));md=Math.min(md,segD(q,A,B));}if(md>hb.r+S.L*.17)return;S.cast.hit[e.i]=1;stakeHit(f,e,S,now,tip);});});
            for(let k=SK.length-1;k>=0;k--)if(now>SK[k].until)SK.splice(k,1);
            // fragmentos de lava: caem e explodem no chão (dano em área; derretem gelo)
            for(let k=LV.length-1;k>=0;k--){const r=LV[k];r.v[1]-=r.G*dt;r.p=V3.add(r.p,V3.mul(r.v,dt));if(r.p[1]>0)continue;LV.splice(k,1);const p=[r.p[0],0,r.p[2]],f=F[r.by];fx.push({k:'lava',p,t:now,s:1});ev.push({type:'lavaBoom',who:r.by,p});
                WL.forEach(w=>{const rx=p[0]-w.c[0],rz=p[2]-w.c[1],dn=rx*w.n[0]+rz*w.n[1],du=rx*w.n[1]-rz*w.n[0];if(Math.abs(dn)<w.th+H*.5&&Math.abs(du)<w.w+H*.3)meltW(w,now+.8);});
                SK.forEach(S=>{if(Math.hypot(S.base[0]-p[0],S.base[2]-p[2])<H*.6+S.L*.3){S.until=Math.min(S.until,now+.4);S.melt=1;}});
                if(roundEnd)continue;F.forEach(e=>{if(e.team===r.team||!alive(e)||e.gone)return;const dd=Math.hypot(e.pos[0]-p[0],e.pos[1]-p[2]),R0=H*.55;if(dd>R0)return;const To=Tc(e,now);if(e.clip==='dodge'&&To>.1&&To<1.2)return;
                    const dmg=15*f.k.dmg*e.k.take*(1-.45*dd/R0),q=[e.pos[0],e.rig.H*.3,e.pos[1]];if(e.iced||iceBetween(f.pos,e.pos))return;if(e.state==='stun'){poof(e,f.i,now,q);return;}
                    e.hp=Math.max(0,e.hp-dmg);fx.push({k:'burn',p:q,t:now});ev.push({type:'lavaHit',who:e.i,by:f.i,p:q});hitReact(e,f,dd<H*.3?'hurtHeavy':'hurt',now,{p:q,str:dd<H*.3?1.6:.9});});}
            // aura incinerante (Obsidiana comum): derrete gelo e evapora a água que entra nela — menos a onda no tamanho máximo, que apaga a aura e a deixa atordoada
            {const hotOb=F.filter(x=>x.rig.obsidian&&!x.rig.snowflake&&x.state==='ok'&&!x.gone&&now<x.heatUntil),aR=x=>x.rig.H*1.3;
            if(hotOb.length){
                WL.forEach(w=>{if(w.melting)return;if(hotOb.some(x=>{if(x.team===w.team)return false;const rx=x.pos[0]-w.c[0],rz=x.pos[1]-w.c[1],dn=rx*w.n[0]+rz*w.n[1],du=rx*w.n[1]-rz*w.n[0];return Math.abs(dn)<w.th+aR(x)&&Math.abs(du)<w.w+aR(x)*.5;})){
                    meltW(w,now+.8);WL.forEach(x=>{if(x===w||w.grp&&x.grp===w.grp)x.melting=1;});fx.push({k:'steam',p:[w.c[0],w.h*.4,w.c[1]],t:now,s:1.5});ev.push({type:'melt',who:w.by});}});
                SK.forEach(S=>{if(S.melt)return;if(hotOb.some(x=>x.team!==S.team&&Math.hypot(x.pos[0]-S.base[0],x.pos[1]-S.base[2])<aR(x)+S.L*.35)){S.melt=1;S.until=Math.min(S.until,now+.4);fx.push({k:'steam',p:[S.base[0],S.L*.3,S.base[2]],t:now,s:.6});ev.push({type:'melt',who:S.by,stake:1});}});
                F.forEach(f=>{if(!f.rig.lapis||f.state!=='ok'||!LPC[f.clip])return;const E=hotOb.filter(x=>x.team!==f.team);if(!E.length)return;const T=Tc(f,now),c=f.clip,pk=c==='lpOrb'?'ORB':c==='lpDisc'?'DISC':'WV';if(f.o.waterOff&&f.o.waterOff[pk])return;
                    if(T<LPC[c].rel)return;if(c==='lpWave'&&(f.done.boom||T>2.2))return;if(c==='lpDisc'&&f.done.lpDisc0)return;const p=toW(f,fistAt(f.rig,c,T,opt(f),pk)),g=c==='lpWave'?((lpProj(f.rig,c,T,opt(f)).wave||{g:1}).g):1;
                    const x=E.find(x=>Math.hypot(x.pos[0]-p[0],x.pos[1]-p[2])<aR(x)+(c==='lpWave'?H*.3*g:0)&&p[1]<x.rig.H*1.7);if(!x)return;
                    if(c==='lpWave'&&Math.min(f.o.dash||0,LP_WMAX)>=LP_WMAX*.8){f.done.boom=1;f.o.waveStop=T;x.heatUntil=now;x.keepHp=x.hp;x.state='stun';x.stunEnd=now+3.5*x.k.stunK;x.plan=null;setClip(x,'stun',now);fx.push({k:'splash',p:[x.pos[0],H*.5,x.pos[1]],t:now,s:2.4});fx.push({k:'steam',p:[x.pos[0],H*.6,x.pos[1]],t:now,s:1.6});ev.push({type:'auraOut',who:x.i,by:f.i});return;}
                    f.o.waterOff=Object.assign(f.o.waterOff||{},{[pk]:1});if(c==='lpOrb')f.o.orbGone=T;if(c==='lpDisc'){f.o.discGone=T;f.done.lpDisc0=1;}if(c==='lpWave'){f.done.boom=1;f.o.waveStop=T;}
                    fx.push({k:'steam',p,t:now,s:c==='lpWave'?2*g:.9});ev.push({type:'evaporate',who:x.i,by:f.i,what:c,g});});}}
            // flechas em voo: gravidade leve; acertam a primeira inimiga cujo corpo cruzarem
            for(let k=AR.length-1;k>=0;k--){const a=AR[k];if(a.stuck){if(now-a.stuck>4)AR.splice(k,1);continue;}a.v[1]-=ARG*dt;const q=V3.add(a.p,V3.mul(a.v,dt));let hit=null;
                if(!roundEnd)for(const e of F){if(e.team===a.team||e.state==='poof'||e.gone)continue;const hb=hurtbox(e.rig,e.clip==='walk'?'walk':e.clip,e.clip==='walk'?e.wph:Tc(e,now),opt(e)),A=toW(e,hb.a),B=toW(e,hb.b);
                    let md=1e9;for(let u=0;u<=4;u++){const pp=V3.add(a.p,V3.mul(V3.sub(q,a.p),u/4));md=Math.min(md,ptSeg(pp,A,B));}if(md<hb.r+H*.015){hit=e;break;}}
                if(!hit&&WL.some(w=>{if(q[1]>w.h)return false;const n=w.n,da=(a.p[0]-w.c[0])*n[0]+(a.p[2]-w.c[1])*n[1],db=(q[0]-w.c[0])*n[0]+(q[2]-w.c[1])*n[1];if(da*db>0&&Math.abs(db)>w.th)return false;return Math.abs((q[0]-w.c[0])*n[1]-(q[2]-w.c[1])*n[0])<w.w;})){a.stuck=now;fx.push({k:'block',p:q.slice(),t:now,c:[.7,.9,1]});ev.push({type:'block',arrow:1,ice:1,p:q.slice()});continue;}// flecha crava no gelo
                if(hit){AR.splice(k,1);arrowHit(F[a.by],hit,q,now,a);continue;}
                if(q[1]<=0){const u=a.p[1]/Math.max(1e-6,a.p[1]-q[1]),dd=V3.norm(a.v);a.p=V3.add(V3.add(a.p,V3.mul(V3.sub(q,a.p),u)),V3.mul(dd,H*.05));a.stuck=now;ev.push({type:'arrowGround',p:a.p.slice()});continue;}// cai e fica cravada no chão
                a.p=q;if(now-a.t>3||Math.hypot(q[0],q[2])>RA*1.6)AR.splice(k,1);}
            while(fx.length&&now-fx[0].t>1.6)fx.shift();return ev;}
        // Muralha de gelo (Floco de Neve): arco maciço côncavo para quem a ergueu — três trechos de colisão, um só desenho
        function sfWall(f,now){const v=fwd(f),WH=Math.max(3.2,f.rig.H*2.6),th=WH*.16,W=WH*1.05,Rr=WH*1.35,dd=bodyR(f)+th+H*.35,c=[f.pos[0]+v[0]*dd,f.pos[1]+v[1]*dd],C0=[c[0]-v[0]*Rr,c[1]-v[1]*Rr],tg=[v[1],-v[0]],fm=W/Rr,grp={};
            [-1,0,1].forEach(j=>{const fc=j*2*fm/3,rad=[v[0]*Math.cos(fc)+tg[0]*Math.sin(fc),v[1]*Math.cos(fc)+tg[1]*Math.sin(fc)];WL.push({by:f.i,team:f.team,c:[C0[0]+rad[0]*Rr,C0[1]+rad[1]*Rr],n:rad,w:fm/3*Rr*1.08,th,h:WH,t:now,until:now+12,hitT:{},kind:'sf',hidden:j!==0,grp,W0:W,Rr});});
            fx.push({k:'frost',p:[c[0],H*.2,c[1]],t:now,s:2});ev.push({type:'sfWall',who:f.i});}
        // Estacas de gelo: 4 em linha até o alvo, inclinadas para ele; a 1ª do tamanho de uma Rubi, cada uma 50% maior
        function spike(f,k,now){if(k===0){const o=foe(f),dx=o.pos[0]-f.pos[0],dz=o.pos[1]-f.pos[1],l=Math.hypot(dx,dz)||1;f.cast={dir:[dx/l,dz/l],hit:{},s:bodyR(f)+H*.25};}const C=f.cast;if(!C)return;
            const L=SK_L0*Math.pow(1.5,k);C.s+=L*(k?.5:.15);const th=.62,ax=[C.dir[0]*Math.sin(th),Math.cos(th),C.dir[1]*Math.sin(th)],base=[f.pos[0]+C.dir[0]*C.s,0,f.pos[1]+C.dir[1]*C.s];
            SK.push({base,ax,L,k,t:now,until:now+3.2,team:f.team,by:f.i,cast:C,dir:C.dir});fx.push({k:'frost',p:[base[0],H*.05,base[2]],t:now,s:.6+.3*k});fx.push({k:'shatter',p:[base[0]+C.dir[0]*L*.3,L*.35,base[2]+C.dir[1]*L*.3],t:now+.05,s:.5+.25*k});C.s+=L*.4;ev.push({type:'spike',who:f.i,k});}
        function stakeHit(f,e,S,now,tip){const p=[(S.base[0]+tip[0])/2,Math.min(e.rig.H*.5,Math.max(H*.1,tip[1]*.6)),(S.base[2]+tip[2])/2],To=Tc(e,now);if(e.iced||iceBetween([S.base[0],S.base[2]],e.pos))return;
            if(e.clip==='dodge'&&To>.1&&To<1.2){ev.push({type:'miss',who:e.i});return;}
            const dmg=18*Math.pow(1.12,S.k||0)*f.k.dmg*e.k.take;// estacas: antes 26·1.15^k (forte demais)
            if(e.state==='stun'){e.hp=Math.max(0,e.hp-dmg);ev.push({type:'spikeHit',who:e.i,by:f.i,p,fin:1});poof(e,f.i,now,p);return;}// atordoada ou congelada: a estaca finaliza
            const blk=e.state==='ok'&&(e.clip==='block'&&To>.05&&To<1.4||(e.rig.weapon==='escudo'||e.rig.weapon==='bbarricada')&&!e.broken&&rnd()<.4);
            e.hp=Math.max(0,e.hp-dmg*(blk?.35:1));ev.push({type:'spikeHit',who:e.i,by:f.i,p,blk});
            if(blk){impact(e,f,{p},.8,now);fx.push({k:'block',p,t:now,c:[.7,.9,1]});e.slide={t:now,v:H*2.5,dir:S.dir};if(e.hp<=0)down(e,now);return;}
            hitReact(e,f,'hurtHeavy',now,{p,str:2});if(e.state==='ok')e.slide={t:now,v:H*(3.5+.6*S.k),dir:S.dir};}
        // Erupção: fragmentos de lava lançados para o alto, caindo em volta do alvo
        function erupt(f,now){const o=foe(f),p0=toW(f,[0,f.rig.H*1.15,0]);for(let i=0;i<6;i++){const a=rnd()*TAU,r=i===0?0:H*(.3+.9*rnd()),L=[o.pos[0]+Math.cos(a)*r,o.pos[1]+Math.sin(a)*r],tf=.95+.45*rnd()+i*.06,G=H*5.5,v=[(L[0]-p0[0])/tf,(-p0[1]+.5*G*tf*tf)/tf,(L[1]-p0[2])/tf];
                LV.push({p:p0.slice(),v,G,t:now,by:f.i,team:f.team,sd:i});}fx.push({k:'lava',p:p0,t:now,s:.7});ev.push({type:'erupt',who:f.i});}
        function ptSeg(p,a,b){const ab=V3.sub(b,a),l2=ab[0]*ab[0]+ab[1]*ab[1]+ab[2]*ab[2]||1e-9,u=Math.max(0,Math.min(1,((p[0]-a[0])*ab[0]+(p[1]-a[1])*ab[1]+(p[2]-a[2])*ab[2])/l2));return Math.hypot(p[0]-a[0]-ab[0]*u,p[1]-a[1]-ab[1]*u,p[2]-a[2]-ab[2]*u);}
        function shootArrow(f,now){const o=foe(f);if(!o)return;const M=poseMatrices(f.rig,'shoot',Tc(f,now),opt(f)),pl=f.rig.pts.L,p=toW(f,xf(M[pl[0]],pl[1])),tg=[o.pos[0],o.rig.H*(.42+.22*rnd()),o.pos[1]];
            const sk=1-Math.min(.9,f.st.dex/45),err=.05+sk*.16,dist=Math.hypot(tg[0]-p[0],tg[2]-p[2]),sp=H*ARV,tf=dist/sp,
                gEst=ARG*(1+(rnd()-.5)*(.15+sk*.9)*Math.min(2,dist/(H*3))),// queda da flecha: compensa mirando acima, mas erra a estimativa (pior com pouca destreza e muita distância)
                aim=[tg[0],tg[1]+gEst*tf*tf/2,tg[2]],d=V3.norm(V3.sub(aim,p));d[0]+=(rnd()-.5)*err;d[1]+=(rnd()-.5)*err*.5;d[2]+=(rnd()-.5)*err;
            AR.push({p,v:V3.mul(V3.norm(d),sp),t:now,by:f.i,team:f.team});ev.push({type:'shoot',who:f.i,p});
            if(o.state==='ok'&&(o.clip==='idle'||o.clip==='walk')&&rnd()<o.k.read*.6&&avail(o).includes('dodge')){start(o,'dodge',now);o.next=Math.max(o.next,now+len(o)*.8);}}// quem lê o disparo sai da linha da flecha
        function arrowHit(f,e,p,now,a){const fe=fwd(e),dl=Math.hypot(a.v[0],a.v[2])||1,dx=a.v[0]/dl,dz=a.v[2]/dl,dot=fe[0]*dx+fe[1]*dz,facingA=dot<-.3,back=dot>.5;
            if(e.clip==='dodge'&&Tc(e,now)<.55){ev.push({type:'miss',who:e.i,arrow:1});return;}
            if(facingA&&(e.clip==='block'||(e.rig.weapon==='escudo'||e.rig.weapon==='bbarricada')&&!e.broken&&e.state==='ok'&&rnd()<.35)){fx.push({k:'block',p,t:now,c:[.9,.8,.6]});ev.push({type:'block',who:e.i,p,arrow:1});return;}
            if(e.iced){fx.push({k:'block',p,t:now,c:[.7,.9,1]});ev.push({type:'block',who:e.i,p,arrow:1,ice:1});return;}if(e.state==='stun'){poof(e,f.i,now,p);return;}
            const dmg=(8+f.st.dex*.2)*(.6+.4*f.k.dmg)*e.k.take*(back?1.4:1);e.hp=Math.max(0,e.hp-dmg);
            if(e.state==='stun'){if(e.hp<=0)poof(e,f.i,now,p);else fx.push({k:'hit',p,t:now,c:[1,1,1],s:.5});return;}
            hitReact(e,f,'hurt',now,{p,str:.7});ev.push({type:'arrow',who:e.i,by:f.i,p,back});}
        // transição suave entre animações (só visual): na troca de animação — ou quando a mesma recomeça —, a pose anterior
        // se dissolve na nova em ~0,15 s (reações a golpe em 0,09 s, para continuarem secas)
        const XFQ=new Set(['flinch','flinchHeavy','hurt','hurtHeavy','clash']);
        function poseAt(i,now){const r=poseAt0(i,now),f=F[i];if(!r||op.noXF)return r;if(r.poof||f.state==='poof'){f._pc=null;f._xf=null;return r;}
            const ch=f._pc!=null&&(f._pc!==r.clip||r.t<f._pt-.05);
            if(ch&&now-(f._pn||0)<.2){try{const P0=f._xf&&now-f._xf.t<f._xf.d?blendPose(f._xf.P,poseOf(f.rig,f._pc,f._pt,f._po),ez0((now-f._xf.t)/f._xf.d)):poseOf(f.rig,f._pc,f._pt,f._po);f._xf={P:P0,t:now,d:XFQ.has(r.clip)?.09:.15};}catch(e){f._xf=null;}}
            f._pc=r.clip;f._pt=r.t;f._pn=now;f._po=Object.assign({},r.o);
            if(f._xf&&now-f._xf.t<f._xf.d)r.o=Object.assign({},r.o,{xfrom:f._xf.P,xk:ez0((now-f._xf.t)/f._xf.d)});return r;}
        function poseAt0(i,now){const f=F[i];f.o.now=now;f.o.rag=f.rag;if(f.gone)return null;const hide=f.drops?f.drops.flatMap(D=>D.ns).concat(f.rig.parts.arrowN?['arrowN']:[]):null;if(f.state==='poof')return {clip:'hurt',t:.12,o:opt(f),W:Wm(f),poof:now-f.poofT,hide};
            if(f.frz&&f.state==='stun')return {clip:f.frz.clip,t:f.frz.t,o:Object.assign({},opt(f),{tint:[.08,.2,.32],stunIn:null}),W:Wm(f),hide};// congelada: imóvel dentro do gelo
            if(f.clip==='walk')return {clip:f.flee&&f.run!=null?'flee':'walk',t:f.wph,o:opt(f),W:Wm(f),hide};return {clip:f.clip,t:Math.max(0,Tc(f,now)),o:opt(f),W:Wm(f),hide};}
        function puffs(now){const out=[];fx.forEach(e=>{const a=now-e.t;if(e.k==='clash')out.push(...sparkPuffs(e.p,a,H,7+e.t*13%11,[1,.85,.4]));
            else if(e.k==='block')out.push(...sparkPuffs(e.p,a*1.4,H*.6,3+e.t*7%5,mix(e.c,[1,1,1],.4)));
            else if(e.k==='quake'){}
            else if(e.k==='lava'){const hr=i=>{const x=Math.sin(i*41.3+e.t*19.7)*43758.5453;return x-Math.floor(x);},S=e.s||1;// lava explodindo: clarão, brasas que voam e fumaça escura
                if(a<.3)out.push({add:1,p:[e.p[0],e.p[1]+H*.1*S,e.p[2]],r:H*.3*S*(.4+2*a),a:.85*(1-a/.3),c:[1,.55,.15],sd:1});
                for(let i=0;i<Math.round(16*S);i++){const life=.5+.6*hr(i);if(a>life)continue;const f=a/life,an=hr(i+1)*TAU,sp=H*(.5+1.3*hr(i+2))*S*.7,vy=H*(1.2+1.8*hr(i+3))*Math.sqrt(S);
                    out.push({add:1,p:[e.p[0]+Math.cos(an)*sp*a,Math.max(0,e.p[1]+vy*a-H*5*a*a),e.p[2]+Math.sin(an)*sp*a],r:H*(.02+.025*hr(i+4))*(1-.5*f),a:.9*(1-f),c:mix([1,.9,.5],[.9,.25,.03],f),sd:i});}
                for(let i=0;i<5;i++){const L=1.4;if(a>L)continue;const f=a/L,an=hr(i+30)*TAU;out.push({p:[e.p[0]+Math.cos(an)*H*.15*S,e.p[1]+H*(.1+.5*f)*S,e.p[2]+Math.sin(an)*H*.15*S],r:H*(.1+.15*f)*S,a:.35*(1-f)*Math.min(1,a*6),c:[.2,.16,.15],sd:i+40});}}
            else if(e.k==='steam'){const hr=i=>{const x=Math.sin(i*29.1+e.t*7.7)*43758.5453;return x-Math.floor(x);},S=e.s||1;// vapor: água/gelo que evapora no calor
                for(let i=0;i<12;i++){const life=.9+.6*hr(i);if(a>life)continue;const f=a/life,an=hr(i+1)*TAU,rr=H*.2*S*hr(i+2);out.push({p:[e.p[0]+Math.cos(an)*rr,e.p[1]+H*.7*a*S,e.p[2]+Math.sin(an)*rr],r:H*(.06+.14*f)*S,a:.45*(1-f),c:[.93,.95,1],sd:i});}}
            else if(e.k==='frost'){const hr=i=>{const x=Math.sin(i*33.7+e.t*5.3)*43758.5453;return x-Math.floor(x);},S=e.s||1;// gelo surgindo: névoa fria e cristais
                if(a<.5)out.push({p:e.p,r:H*.2*S*(.5+a),a:.35*(1-a/.5),c:[.85,.95,1],sd:2});out.push(...sparkPuffs(e.p,a*1.2,H*.7*S,5+e.t*3%7,[.75,.92,1]));
                for(let i=0;i<10;i++){const life=.6+.5*hr(i);if(a>life)continue;const f=a/life,an=hr(i+1)*TAU,sp=H*.5*S*hr(i+2);out.push({p:[e.p[0]+Math.cos(an)*sp*a,e.p[1]+H*.3*a,e.p[2]+Math.sin(an)*sp*a],r:H*.02*(1-f),a:.8*(1-f),c:[.95,.99,1],sd:i});}}
            else if(e.k==='shatter'){const hr=i=>{const x=Math.sin(i*77.7+e.t*3.9)*43758.5453;return x-Math.floor(x);};// o gelo estilhaça
                if(a<.15)out.push({add:1,p:e.p,r:H*(.2+.8*a),a:.5*(1-a/.15),c:[.85,.95,1],sd:2});
                for(let i=0;i<30;i++){const life=.6+.6*hr(i);if(a>life)continue;const f=a/life,v=[hr(i+1)-.5,hr(i+2)*.9,hr(i+3)-.5],l=Math.hypot(...v)||1,sp=H*(.6+1.2*hr(i+4));
                    out.push({p:[e.p[0]+v[0]/l*sp*a,Math.max(0,e.p[1]+v[1]/l*sp*a-H*3*a*a),e.p[2]+v[2]/l*sp*a],r:H*(.015+.025*hr(i+5)),a:.85*(1-f),c:mix([.6,.85,1],[1,1,1],hr(i+6)),sd:i});}}
            else if(e.k==='splash'){const hr=i=>{const x=Math.sin(i*73.1+e.t*17.3)*43758.5453;return x-Math.floor(x);},S=e.s||1;// água explodindo: gotas que sobem e caem, névoa
                if(a<.25)out.push({p:e.p,r:H*.18*S*(.5+2*a),a:.5*(1-a/.25),c:[.8,.93,1],sd:4});
                for(let i=0;i<Math.round(18*S);i++){const life=.5+.5*hr(i);if(a>life)continue;const f=a/life,an=hr(i+1)*TAU,sp=H*(.6+1.2*hr(i+2))*S*.6,vy=H*(1+1.6*hr(i+3));
                    out.push({p:[e.p[0]+Math.cos(an)*sp*a,Math.max(0,e.p[1]+vy*a-H*4.5*a*a),e.p[2]+Math.sin(an)*sp*a],r:H*(.02+.03*hr(i+4))*(1-.4*f),a:.75*(1-f),c:mix([.35,.65,1],[.9,.97,1],hr(i+5)),sd:i});}}
            else if(e.k==='burn'){if(a<.7){const f=a/.7;for(let i=0;i<4;i++){const an=i*1.9+e.t*7;out.push({add:1,p:[e.p[0]+Math.cos(an)*H*.04*f,e.p[1]+H*.22*f,e.p[2]+Math.sin(an)*H*.04*f],r:H*(.03+.04*f),a:.5*(1-f),c:mix([1,.4,.05],[1,.9,.5],1-f),sd:i+3});}}}
            else if(e.k==='break'){// a arma se desfaz em luz: estilhaços luminosos que sobem e somem
                const hr=i=>{const x=Math.sin(i*91.7+e.t*13.1)*43758.5453;return x-Math.floor(x);};if(a<.18)out.push({add:1,p:e.p,r:H*(.12+.6*a),a:.9*(1-a/.18),c:mix(e.c,[1,1,1],.6),sd:2});
                for(let i=0;i<40;i++){const life=.7+.8*hr(i);if(a>life)continue;const f=a/life,v=[hr(i+1)-.5,hr(i+2)*.8-.1,hr(i+3)-.5],l=Math.hypot(...v)||1,sp=H*(.5+1.1*hr(i+4))*(1-.5*f);
                    out.push({add:1,p:[e.p[0]+v[0]/l*sp*a,e.p[1]+v[1]/l*sp*a+H*.35*a*a,e.p[2]+v[2]/l*sp*a],r:H*(.012+.03*hr(i+5))*(1-.6*f),a:.9*(1-f),c:mix(e.c,[1,1,1],.5*(1-f)),sd:i});}}
            else if(a<.35){const f=a/.35;out.push({add:1,p:e.p,r:H*(.06+.16*(e.s||1)*.5)*(.5+f),a:.8*(1-f),c:mix(e.c,[1,1,1],.5*(1-f)),sd:3});out.push({p:e.p,r:H*.1*(.5+1.4*f),a:.5*(1-f)*(1-f),c:[1,1,1],sd:5});}});
            // fragmentos de lava no ar: rocha escura com brilho e rastro de fogo
            LV.forEach((r,j)=>{out.push({p:r.p,r:H*.05,a:1,c:[.14,.08,.06],sd:j});out.push({add:1,p:r.p,r:H*.09,a:.65,c:[1,.45,.08],sd:j+1});const vl=Math.hypot(...r.v)||1;
                for(let k=1;k<6;k++)out.push({add:1,p:V3.sub(r.p,V3.mul(r.v,H*.035*k/vl)),r:H*(.06-.008*k),a:.5*(1-k/6),c:mix([1,.8,.3],[.9,.25,.03],k/6),sd:j+k});});
            return out;}
        const shake=now=>fx.reduce((a,e)=>e.k==='quake'&&now>=e.t&&now-e.t<.9?Math.max(a,(e.s||H)*.06*(1-(now-e.t)/.9)):a,0);
        // estacas de gelo e blocos de gelo das congeladas (matriz no mundo; malha de propMesh)
        function props(now){const out=[];SK.forEach(S=>{const age=now-S.t;if(age<0)return;const u=Math.min(1,age/.2),gg=Math.max(0,Math.min(1.08,1-Math.pow(1-u,3)+.08*Math.sin(Math.PI*u))),m=Math.min(1,Math.max(0,(S.until-now)/.4)),sc=Math.max(.01,S.L*gg*m),Z=[S.dir[0],0,S.dir[1]],X=[S.dir[1],0,-S.dir[0]];
                out.push({k:'stake'+(S.k%4),a:.92,M:[X[0]*sc,0,X[2]*sc,0,0,sc,0,0,Z[0]*sc,0,Z[2]*sc,0,S.base[0],0,S.base[2],1]});});
            F.forEach(f=>{if(!f.frz||f.state!=='stun'||f.gone)return;const h=f.rig.H,c=Math.cos(f.yaw),s=Math.sin(f.yaw),g=Math.min(1,(now-f.frz.t0)/.25);out.push({k:'iceblock',a:.5,M:[c*h,0,-s*h,0,0,h*g,0,0,s*h,0,c*h,0,f.pos[0],0,f.pos[1],1]});});return out;}
        return {F,step,poseAt,puffs,shake,props,walls:now=>WL.filter(w=>!w.hidden).map(w=>({p:[w.c[0],0,w.c[1]],yaw:Math.atan2(w.n[0],w.n[1]),grow:Math.min(1,(now-w.t)/.35),melt:Math.max(0,(now-(w.until-.8))/.8),by:w.by,WH:w.h,W:w.kind==='sf'?w.W0:w.w,kind:w.kind||'',Rr:w.Rr})),drops:now=>dropsAt(now),arrows:()=>AR.map(a=>({p:a.p.slice(),d:V3.norm(a.v),stuck:!!a.stuck})),reach:(i,c)=>reach(F[i],c),hurtW:(i,now)=>{const f=F[i],hb=hurtbox(f.rig,f.clip==='walk'?'walk':f.clip,f.clip==='walk'?f.wph:Tc(f,now),opt(f));return {a:toW(f,hb.a),b:toW(f,hb.b),r:hb.r};},
            hitW:(i,now)=>{const f=F[i];if(f.clip==='walk'||f.state!=='ok')return [];return hitboxes(f.rig,f.clip,Tc(f,now),opt(f)).map(h=>Object.assign(h,{p:toW(f,h.p)}));},
            limbsW:(i,now)=>limbs(F[i],now)};}
    window.GempireModels={
        version:'anatomia-1',
        mesh,hex,mix,shade,CASTE,casteOf,heightOf,seedOf,TOPAZ_VAR,QZ_VAR,
        // Modelos articulados: rig(o) → partes com pivô; poseMatrices(rig,'idle'|'walk',t) → matriz por parte.
        iceWallMesh,propMesh,rig(o){o=o||{};const f=RIG[o.caste];const r=f&&!o.generic?f(o):null;if(r&&!o.noSculpt)try{sculpt(r);}catch(e){if(typeof console!=='undefined')console.warn('sculpt',o.caste,e);}return r;},hasRig:c=>!!RIG[c],poseMatrices,poseOf,
        // Articulações contínuas: joints(rig), jointMats(jw,n,M), SKIN_VS; SKIN.on = castas ligadas (SKIN.all liga todas)
        joints,jointMats,SKIN_VS,SKIN,SCULPT,sculpt,
        // Rig universal: uniRig(o) (ou rig({caste:'universal',body})) e os corpos-base UNI_BODY para os modelos novos
        uniRig,UNI_BODY,
        // Poof (todas as Gems): poofInfo(o) → poofAt(info,t) a cada quadro; stoneMesh/puffMesh para desenhar.
        poofInfo,poofAt,reformMat,pearlCustom:PEARL_CUSTOM,pearlGemFromOwner,pearlCushion,stoneMesh,puffMesh,SMOKE_VS,SMOKE_FS,fxOf,spinState,dummyMesh,clipLen,hitboxes,hurtbox,duel,rubyRules:{slowRate,heatDps,fusionScale},rubyFusion,
        build(kind,o){const fn=REG[kind];const mb=mesh();if(fn)fn(mb,o||{});return mb;},
        register(kind,fn){if(typeof fn==='function'){REG[kind]=fn;try{window.dispatchEvent(new CustomEvent('gempire-models',{detail:kind}));}catch(e){}}},
        has:k=>!!REG[k],
        // Pedras: catálogo de lapidação por casta e atalho que devolve a parte sólida e a bolha (se embolhada).
        STONES,BUBBLE_R,JEWEL_FS,materialOf:c=>materialOf(c),
        gemstone(o){o=o||{};const solid=this.build('stone',o);const glass=o.state==='bubbled'?this.build('bubble',{color:o.bubbleColor}):null;return {solid,glass,cut:STONES[o.caste]||STONES.quartz,mat:materialOf(o.caste)};}
    };
})();

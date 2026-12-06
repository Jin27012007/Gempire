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
                o=o||{};const rot=o.rot||0,sx=o.sx||1,sz=o.sz||1,top=o.cap!==false,bot=o.bottom!==false,col2=o.col2||col;
                const P=(r,y,i)=>{const t=rot+i/n*Math.PI*2;return [x+Math.cos(t)*r*sx,y,z+Math.sin(t)*r*sz];};
                for(let i=0;i<n;i++){const a=P(r0,y0,i),b=P(r0,y0,i+1),c=P(r1,y0+h,i+1),dd=P(r1,y0+h,i);m.quad(a,dd,c,b,i%2?col:col2,e);
                    if(top&&r1>0)m.tri([x,y0+h,z],c,dd,col,e);if(bot&&r0>0)m.tri([x,y0,z],a,b,col,e);}
                return m;},
            // Cristal bipiramidal: corpo em `n` lados com pontas em cima e embaixo, eixo inclinável.
            crystal(x,y,z,r,hUp,hDown,n,col,e,o){
                o=o||{};const rot=o.rot||0,tx=o.tx||0,tz=o.tz||0,col2=o.col2||col,mid=o.mid||0;
                const tip=[x+tx*hUp,y+hUp,z+tz*hUp],base=[x-tx*hDown,y-hDown,z-tz*hDown];
                const ring=(yy,i)=>{const t=rot+i/n*Math.PI*2;return [x+Math.cos(t)*r+tx*(yy-y),yy,z+Math.sin(t)*r+tz*(yy-y)];};
                for(let i=0;i<n;i++){
                    if(mid>0){const a=ring(y,i),b=ring(y,i+1),c=ring(y+mid,i+1),dd=ring(y+mid,i);m.quad(a,dd,c,b,i%2?col:col2,e);
                        m.tri(tip,ring(y+mid,i),ring(y+mid,i+1),i%2?col2:col,e);}
                    else m.tri(tip,ring(y,i),ring(y,i+1),i%2?col2:col,e);
                    if(hDown>0)m.tri(base,ring(y,i+1),ring(y,i),i%2?col:col2,e);}
                return m;},
            box(x0,y0,z0,x1,y1,z1,col,e,o){
                o=o||{};const c2=o.col2||col;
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
    // Proporções provisórias por casta (altura, largura, cabelo, saia, posição da gema).
    const CASTE={
        quartz:{h:1.9,w:1.25,hair:'puff',skirt:false,gem:'chest',color:'#f9a8d4'},
        amethyst:{h:1.9,w:1.25,hair:'puff',skirt:false,gem:'chest',color:'#c084fc'},
        jasper:{h:2.0,w:1.3,hair:'puff',skirt:false,gem:'head',color:'#f97316'},
        agate:{h:2.0,w:1.25,hair:'flat',skirt:false,gem:'chest',color:'#a78bfa'},
        ruby:{h:1.05,w:1.15,hair:'flat',skirt:false,gem:'hand',color:'#ef4444'},
        sapphire:{h:1.35,w:1.0,hair:'bun',skirt:true,gem:'hand',color:'#60a5fa'},
        pearl:{h:1.65,w:.8,hair:'bun',skirt:false,gem:'head',color:'#f5f3ff'},
        peridot:{h:1.3,w:.85,hair:'spike',skirt:false,gem:'head',color:'#a3e635'},
        lapis:{h:1.55,w:.9,hair:'flat',skirt:true,gem:'chest',color:'#3b82f6'},
        bismuth:{h:1.8,w:1.2,hair:'puff',skirt:false,gem:'chest',color:'#e879f9'},
        jade:{h:1.7,w:.95,hair:'bun',skirt:true,gem:'chest',color:'#34d399'},
        emerald:{h:1.8,w:1.0,hair:'spike',skirt:true,gem:'chest',color:'#10b981'},
        zircon:{h:1.6,w:.9,hair:'flat',skirt:true,gem:'head',color:'#22d3ee'},
        nephrite:{h:1.6,w:.95,hair:'flat',skirt:false,gem:'head',color:'#4ade80'},
        topaz:{h:2.0,w:1.3,hair:'puff',skirt:false,gem:'chest',color:'#facc15'},
        diamond:{h:5.6,w:1.1,hair:'spike',skirt:true,gem:'chest',color:'#e2e8f0'}
    };
    function casteOf(id){return CASTE[id]||{h:1.7,w:1,hair:'flat',skirt:false,gem:'chest',color:'#c4b5fd'};}

    // ------------------------------------------------------------ Gem provisória
    // Silhueta facetada: pernas, tronco, braços, cabeça, cabelo e a gema brilhando.
    function gem(mb,o){
        o=o||{};const K=casteOf(o.caste),H=o.height||K.h,W=(o.width||K.w)*H/1.7;
        const body=o.color?hex(o.color):hex(K.color),skin=shade(body,.18),dark=shade(body,-.35),hair=o.hairColor?hex(o.hairColor):shade(body,-.15);
        const gemC=shade(body,.45),s=H/1.7;
        const legH=.72*s,torsoH=.62*s,headR=.16*s*(o.caste==='diamond'?.85:1),neck=.06*s;
        // Pernas ou saia
        if(o.skirt??K.skirt){mb.prism(0,0,0,.36*W,.17*W,legH+.04*s,8,dark,0,{col2:shade(dark,.1)});}
        else{mb.prism(-.1*W,0,0,.07*W,.1*W,legH,5,dark,0);mb.prism(.1*W,0,0,.07*W,.1*W,legH,5,dark,0);}
        // Tronco: ombros largos, cintura fina
        mb.prism(0,legH,0,.15*W,.27*W,torsoH,6,body,0,{rot:Math.PI/6,sz:.62,col2:shade(body,-.08)});
        // Braços
        const sh=legH+torsoH*.9;
        [-1,1].forEach(side=>{mb.prism(side*.3*W,sh-.55*s,0,.045*W,.06*W,.55*s,5,skin,0);});
        // Pescoço e cabeça
        mb.prism(0,legH+torsoH,0,.05*s,.05*s,neck,5,skin,0);
        const hy=legH+torsoH+neck+headR;
        mb.crystal(0,hy,0,headR,headR*1.05,headR*1.1,7,skin,0,{mid:0,col2:shade(skin,-.06)});
        // Cabelo
        if(K.hair==='puff')mb.crystal(0,hy+headR*.35,-.02*s,headR*1.75,headR*1.4,headR*1.2,9,hair,0,{col2:shade(hair,-.1)});
        else if(K.hair==='bun'){mb.crystal(0,hy+headR*.55,-.03*s,headR*1.05,headR*.6,headR*.6,8,hair,0);mb.crystal(0,hy+headR*1.25,-.06*s,headR*.45,headR*.4,headR*.3,6,hair,0);}
        else if(K.hair==='spike')mb.crystal(0,hy+headR*.4,-.02*s,headR*1.15,headR*(o.caste==='diamond'?1.6:1.6),headR*.7,6,hair,0,{col2:shade(hair,.12)});
        else mb.crystal(0,hy+headR*.45,-.02*s,headR*1.12,headR*.75,headR*.55,8,hair,0);
        // A gema (brilha sozinha)
        const g=K.gem==='head'?[0,hy+headR*.15,headR*.95]:K.gem==='hand'?[.3*W,sh-.55*s,.05*s]:[0,legH+torsoH*.6,.17*W*.62+.02];
        mb.crystal(g[0],g[1],g[2],.045*s,.06*s,.06*s,4,gemC,.9);
        return mb;
    }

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
    function stoneDef(o){const d=STONES[o.caste]||STONES.quartz;return d;}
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
    const REG={gem,crystal,stone,bubble};
    window.GempireModels={
        version:'provisorio-1',
        mesh,hex,mix,shade,CASTE,casteOf,
        build(kind,o){const fn=REG[kind];const mb=mesh();if(fn)fn(mb,o||{});return mb;},
        register(kind,fn){if(typeof fn==='function'){REG[kind]=fn;try{window.dispatchEvent(new CustomEvent('gempire-models',{detail:kind}));}catch(e){}}},
        has:k=>!!REG[k],
        // Pedras: catálogo de lapidação por casta e atalho que devolve a parte sólida e a bolha (se embolhada).
        STONES,BUBBLE_R,JEWEL_FS,materialOf:c=>materialOf(c),
        gemstone(o){o=o||{};const solid=this.build('stone',o);const glass=o.state==='bubbled'?this.build('bubble',{color:o.bubbleColor}):null;return {solid,glass,cut:STONES[o.caste]||STONES.quartz,mat:materialOf(o.caste)};}
    };
})();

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

    const REG={gem,crystal};
    window.GempireModels={
        version:'provisorio-1',
        mesh,hex,mix,shade,CASTE,casteOf,
        build(kind,o){const fn=REG[kind];const mb=mesh();if(fn)fn(mb,o||{});return mb;},
        register(kind,fn){if(typeof fn==='function'){REG[kind]=fn;try{window.dispatchEvent(new CustomEvent('gempire-models',{detail:kind}));}catch(e){}}},
        has:k=>!!REG[k]
    };
})();

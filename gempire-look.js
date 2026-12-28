/* =========================================================================
 * GEMPIRE · Linguagem visual comum dos cenários 3D
 *
 * Um pedaço de GLSL compartilhado pelos shaders (salão do trono, cenários das
 * colônias, criação da Pérola, globo, fumaça) para que tudo pareça a mesma animação:
 *  · sombras coloridas (a sombra é a cor local mais saturada e puxada para uma
 *    tonalidade da cena, nunca preto ou cinza);
 *  · luz principal em faixa suave (meio-tom estreito, leitura de volume clara);
 *  · contorno de luz atmosférica nas bordas (rim);
 *  · cristais e lava iluminam o que está perto (até 4 luzes tiradas da própria
 *    geometria emissiva, sem luzes dinâmicas caras);
 *  · color grading leve: um pouco mais de saturação e um ombro suave nos
 *    claros no lugar do corte seco.
 * ========================================================================= */
(function(){
    'use strict';
    const GLSL=
        'vec3 gSat(vec3 c,float s){float l=dot(c,vec3(0.299,0.587,0.114));return mix(vec3(l),c,s);}'+
        // sombra colorida: satura a cor local e a puxa para a tonalidade de sombra da cena
        'vec3 gShadow(vec3 c,vec3 tint){return gSat(c,1.3)*mix(vec3(1.0),tint,0.72);}'+
        // gK: quanto a superfície está do lado da luz (transição curta, para a sombra colorida);
        // gD: luz direta com uma leve faixa, mas na mesma intensidade média da luz física
        'float gK(float ndl){return smoothstep(-0.05,0.45,ndl);}float gD(float ndl){return max(ndl,0.0)*0.62+gK(ndl)*0.3;}'+
        // ambiente: na sombra vira a cor de sombra (colorida), na luz fica a cor local
        'vec3 gLit(vec3 c,vec3 amb,vec3 key,float ndl,vec3 tint){return mix(gShadow(c,tint)*amb,c*amb,gK(ndl))+c*key*gD(ndl);}'+
        // grading: saturação leve, contraste suave e ombro nos claros
        'vec3 gGrade(vec3 c){c=gSat(c,1.08);c=mix(c,c*c*(3.0-2.0*c),0.22);vec3 o=max(c-0.82,0.0);return min(c-o+o/(1.0+o*2.6),vec3(1.0));}'+
        // emissivo facetado: cada face plana do cristal tem um valor de luz próprio e a borda brilha um pouco mais
        'vec3 gEmit(vec3 c,vec3 n,vec3 V){float h=fract(sin(dot(floor(n*4.0+0.5),vec3(12.9898,78.233,37.719)))*43758.5453);float r=1.0-max(dot(n,V),0.0);return c*(1.04+0.22*(h-0.5))+0.06+c*r*r*0.25;}'+
        // neblina atmosférica: mais densa perto do chão, rala no alto, e tingida pela luz do sol quando se olha para ele
        'vec3 gFog(vec3 col,vec3 fog,vec3 sun,vec3 sunDir,vec3 eye,vec3 w,float dens){vec3 d=w-eye;float L=length(d);float f=1.0-exp(-L*dens);f*=mix(1.0,0.6,smoothstep(4.0,45.0,w.y));float s=pow(max(dot(d/max(L,1e-3),sunDir),0.0),6.0);return mix(col,mix(fog,fog+sun*0.25,s),f);}'+
        // luzes dos emissivos (xyz = posição, w = alcance)
        'uniform vec4 uPL[4];uniform vec3 uPC[4];'+
        'vec3 gPoint(vec3 n,vec3 w){vec3 s=vec3(0.0);for(int i=0;i<4;i++){vec3 d=uPL[i].xyz-w;float r=uPL[i].w;if(r<=0.0)continue;float l=length(d);float a=clamp(1.0-l/r,0.0,1.0);s+=uPC[i]*a*a*(0.35+0.65*max(dot(n,d/max(l,1e-3)),0.0));}return s;}'+
        // contorno atmosférico
        'vec3 gRim(vec3 n,vec3 V,vec3 rim,float hemi){float k=1.0-max(dot(n,V),0.0);return rim*k*k*k*(0.35+0.65*hemi);}';
    // Agrupa a geometria emissiva (malhas de passo 10: pos, normal, cor, emissão) em até 4 luzes.
    function lights(meshes,o){o=o||{};const cell=o.cell||7,map=new Map();
        (meshes||[]).forEach(d=>{if(!d||!d.length)return;for(let i=0;i+9<d.length;i+=10){const e=d[i+9];if(e<.45||e>1.5)continue;
            const x=d[i],y=d[i+1],z=d[i+2];if(o.skip&&o.skip(x,y,z))continue;const k=Math.floor(x/cell)+','+Math.floor(y/cell)+','+Math.floor(z/cell);let c=map.get(k);if(!c){c={n:0,x:0,y:0,z:0,r:0,g:0,b:0};map.set(k,c);}
            c.n++;c.x+=x;c.y+=y;c.z+=z;c.r+=d[i+6]*e;c.g+=d[i+7]*e;c.b+=d[i+8]*e;}});
        const L=[...map.values()].sort((a,b)=>b.n-a.n),out=[];
        for(const c of L){if(out.length>=4)break;const p=[c.x/c.n,c.y/c.n,c.z/c.n];if(out.some(q=>Math.hypot(q.p[0]-p[0],q.p[1]-p[1],q.p[2]-p[2])<cell*1.6))continue;if(c.n<(o.min||9))break;
            let col=[c.r/c.n,c.g/c.n,c.b/c.n];const av=(col[0]+col[1]+col[2])/3;col=col.map(v=>Math.max(0,av+(v-av)*(o.sat||1.8)));const m=Math.max(col[0],col[1],col[2],1e-3),k=(o.gain||.5)/m;out.push({p,c:col.map(v=>v*k),r:(o.radius||11)+Math.min(10,Math.sqrt(c.n)*.6)});}
        const PL=new Float32Array(16),PC=new Float32Array(12);out.forEach((l,i)=>{PL.set([l.p[0],l.p[1],l.p[2],l.r],i*4);PC.set(l.c,i*3);});return {PL,PC,list:out};}
    function setLights(gl,prog,L){const u=prog.u||prog;const pl=u['uPL[0]']||u.uPL,pc=u['uPC[0]']||u.uPC;if(pl)gl.uniform4fv(pl,L?L.PL:new Float32Array(16));if(pc)gl.uniform3fv(pc,L?L.PC:new Float32Array(12));}
    // tonalidade de sombra a partir de uma cor da cena: mais fria, mais saturada, clara o bastante para não escurecer demais
    function shadowTint(c){const [r,g,b]=c,mx=Math.max(r,g,b,1e-3),n=[r/mx,g/mx,b/mx],cool=[.58,.5,1];return [0,1,2].map(i=>.3+.7*(n[i]*.45+cool[i]*.55));}
    window.GempireLook={GLSL,lights,setLights,shadowTint};
})();

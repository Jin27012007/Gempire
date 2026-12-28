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
    // ---------------------------------------------------------------- pós-processamento
    // A cena é desenhada numa textura; depois: oclusão de ambiente moderada (pela profundidade),
    // bloom só nos emissivos (a máscara vem do alfa: opacos escrevem 1 - 0,6·emissão) e anti-aliasing (FXAA).
    // Se algo faltar (framebuffer ou textura de profundidade), cai para o desenho direto ou desliga só a oclusão.
    const EMIT_ALPHA='float gA(float a,float e){return a<0.999?a:1.0-0.6*clamp(e,0.0,1.0);}';
    const QVS='attribute vec2 aQ;varying vec2 vU;void main(){vU=aQ*0.5+0.5;gl_Position=vec4(aQ,0.0,1.0);}';
    const BRIGHT='precision mediump float;varying vec2 vU;uniform sampler2D uS;uniform vec2 uPx;'+
        'vec3 t(vec2 o){vec4 c=texture2D(uS,vU+o*uPx);float m=clamp((1.0-c.a)/0.6,0.0,1.0);return c.rgb*m*m;}'+
        'void main(){vec3 c=t(vec2(-1.0,-1.0))+t(vec2(1.0,-1.0))+t(vec2(-1.0,1.0))+t(vec2(1.0,1.0));gl_FragColor=vec4(c*0.25,1.0);}';
    const BLUR='precision mediump float;varying vec2 vU;uniform sampler2D uS;uniform vec2 uD;'+
        'void main(){vec3 c=texture2D(uS,vU).rgb*0.227;c+=(texture2D(uS,vU+uD*1.385).rgb+texture2D(uS,vU-uD*1.385).rgb)*0.316;c+=(texture2D(uS,vU+uD*3.231).rgb+texture2D(uS,vU-uD*3.231).rgb)*0.07;gl_FragColor=vec4(c,1.0);}';
    const COMP='precision mediump float;varying vec2 vU;uniform sampler2D uS;uniform sampler2D uD;uniform sampler2D uB;uniform sampler2D uB2;uniform vec2 uPx;'+
        'uniform float uNear;uniform float uFar;uniform float uAO;uniform float uAOR;uniform float uAOW;uniform vec3 uTint;uniform float uBloom;uniform float uHasD;'+
        'float lin(float d){float z=d*2.0-1.0;return 2.0*uNear*uFar/(uFar+uNear-z*(uFar-uNear));}'+
        'float lum(vec3 c){return dot(c,vec3(0.299,0.587,0.114));}'+
        // FXAA simplificado (5 amostras)
        'vec3 fxaa(){vec3 cM=texture2D(uS,vU).rgb;vec3 cNW=texture2D(uS,vU+vec2(-1.0,-1.0)*uPx).rgb,cNE=texture2D(uS,vU+vec2(1.0,-1.0)*uPx).rgb,cSW=texture2D(uS,vU+vec2(-1.0,1.0)*uPx).rgb,cSE=texture2D(uS,vU+vec2(1.0,1.0)*uPx).rgb;'+
        'float lNW=lum(cNW),lNE=lum(cNE),lSW=lum(cSW),lSE=lum(cSE),lM=lum(cM);float mn=min(lM,min(min(lNW,lNE),min(lSW,lSE))),mx=max(lM,max(max(lNW,lNE),max(lSW,lSE)));'+
        'if(mx-mn<max(0.04,mx*0.12))return cM;vec2 d=vec2(-((lNW+lNE)-(lSW+lSE)),((lNW+lSW)-(lNE+lSE)));float r=1.0/(min(abs(d.x),abs(d.y))+max((lNW+lNE+lSW+lSE)*0.03,0.008));d=clamp(d*r,-6.0,6.0)*uPx;'+
        'vec3 a=0.5*(texture2D(uS,vU-d*0.167).rgb+texture2D(uS,vU+d*0.167).rgb);vec3 b=a*0.5+0.25*(texture2D(uS,vU-d*0.5).rgb+texture2D(uS,vU+d*0.5).rgb);float lb=lum(b);return (lb<mn||lb>mx)?a:b;}'+
        'void main(){vec3 c=fxaa();'+
        'if(uHasD>0.5&&uAO>0.0){float d0=texture2D(uD,vU).r;if(d0<0.9999){float z=lin(d0);float rp=clamp(uAOR/z,2.0,34.0);float occ=0.0;'+
        'for(int i=0;i<10;i++){float fi=float(i);float a=fi*2.39996;float rr=rp*(0.3+0.7*fract(fi*0.618));vec2 o=vec2(cos(a),sin(a))*rr*uPx;float dz=z-lin(texture2D(uD,vU+o).r);'+
        'occ+=smoothstep(uAOW*0.04,uAOW*0.3,dz)*(1.0-smoothstep(uAOW,uAOW*2.5,dz));}'+
        'occ=occ/10.0*(1.0-smoothstep(uFar*0.03,uFar*0.08,z));c*=mix(vec3(1.0),uTint,clamp(occ*uAO,0.0,0.6));}}'+
        'c+=(texture2D(uB,vU).rgb*0.6+texture2D(uB2,vU).rgb*0.55)*uBloom;'+
        'gl_FragColor=vec4(min(c,vec3(1.0)),1.0);}';
    function post(gl){
        let P=null;try{
            const dt=gl.getExtension('WEBGL_depth_texture');
            const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o;};
            const prog=fs=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,QVS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.bindAttribLocation(p,0,'aQ');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
                const u={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const k=gl.getActiveUniform(p,i).name;u[k]=gl.getUniformLocation(p,k);}return {p,u};};
            const pB=prog(BRIGHT),pL=prog(BLUR),pC=prog(COMP);
            const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
            const tex=(w,h)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
                [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(k=>gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;};
            const target=(w,h,depth)=>{const f=gl.createFramebuffer(),t=tex(w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);let d=null,rb=null;
                if(depth){if(dt){d=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,d);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_STENCIL,w,h,0,gl.DEPTH_STENCIL,dt.UNSIGNED_INT_24_8_WEBGL,null);
                        [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(k=>gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
                        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.TEXTURE_2D,d,0);}
                    if(!d||gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){if(d){gl.deleteTexture(d);d=null;}rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_STENCIL,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.RENDERBUFFER,rb);}}
                const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);
                return {f,t,d,rb,w,h,ok,free(){gl.deleteFramebuffer(f);gl.deleteTexture(t);if(d)gl.deleteTexture(d);if(rb)gl.deleteRenderbuffer(rb);}};};
            let S=null;
            const ensure=(w,h)=>{if(S&&S.w===w&&S.h===h)return S.ok;if(S)S.list.forEach(x=>x.free());const m=target(w,h,true),q=[0,1].map(()=>target(Math.max(1,w>>2),Math.max(1,h>>2))),e=[0,1].map(()=>target(Math.max(1,w>>3),Math.max(1,h>>3)));
                S={w,h,m,q,e,list:[m,...q,...e],ok:[m,...q,...e].every(x=>x.ok)};return S.ok;};
            const draw=(p,dst)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,dst?dst.f:null);gl.viewport(0,0,dst?dst.w:S.w,dst?dst.h:S.h);gl.useProgram(p.p);gl.bindBuffer(gl.ARRAY_BUFFER,quad);
                for(let i=1;i<8;i++)gl.disableVertexAttribArray(i);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,8,0);gl.drawArrays(gl.TRIANGLES,0,6);};
            const bind=(unit,t,loc)=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);if(loc)gl.uniform1i(loc,unit);};
            P={on:true,
                // devolve true se a cena deve ser desenhada no framebuffer da pós (e então chamar end)
                begin(w,h){if(!P.on)return false;if(!ensure(w,h)){P.on=false;return false;}gl.bindFramebuffer(gl.FRAMEBUFFER,S.m.f);gl.viewport(0,0,w,h);return true;},
                end(o){o=o||{};const st={dt:gl.isEnabled(gl.DEPTH_TEST),bl:gl.isEnabled(gl.BLEND),cu:gl.isEnabled(gl.CULL_FACE)};gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.depthMask(true);
                    // bloom: brilho → 1/4 → desfoque; 1/4 → 1/8 → desfoque largo
                    gl.useProgram(pB.p);bind(0,S.m.t,pB.u.uS);gl.uniform2f(pB.u.uPx,1/S.w,1/S.h);draw(pB,S.q[0]);
                    gl.useProgram(pL.p);bind(0,S.q[0].t,pL.u.uS);gl.uniform2f(pL.u.uD,1/S.q[0].w,0);draw(pL,S.q[1]);
                    bind(0,S.q[1].t,pL.u.uS);gl.uniform2f(pL.u.uD,0,1/S.q[0].h);draw(pL,S.q[0]);
                    bind(0,S.q[0].t,pL.u.uS);gl.uniform2f(pL.u.uD,2/S.e[0].w,0);draw(pL,S.e[1]);
                    bind(0,S.e[1].t,pL.u.uS);gl.uniform2f(pL.u.uD,0,2/S.e[0].h);draw(pL,S.e[0]);
                    gl.useProgram(pC.p);const u=pC.u;bind(0,S.m.t,u.uS);bind(1,S.m.d||S.m.t,u.uD);bind(2,S.q[0].t,u.uB);bind(3,S.e[0].t,u.uB2);
                    gl.uniform2f(u.uPx,1/S.w,1/S.h);gl.uniform1f(u.uNear,o.near||.1);gl.uniform1f(u.uFar,o.far||1000);gl.uniform1f(u.uHasD,S.m.d?1:0);
                    gl.uniform1f(u.uAO,o.ao==null?.9:o.ao);gl.uniform1f(u.uAOW,o.aoWorld||.8);gl.uniform1f(u.uAOR,(o.aoWorld||.8)*S.h*.5/Math.tan((o.fov||1)/2));
                    gl.uniform3fv(u.uTint,o.tint||[.55,.5,.75]);gl.uniform1f(u.uBloom,o.bloom==null?.8:o.bloom);draw(pC,null);
                    gl.activeTexture(gl.TEXTURE0);if(st.dt)gl.enable(gl.DEPTH_TEST);if(st.bl)gl.enable(gl.BLEND);if(st.cu)gl.enable(gl.CULL_FACE);},
                free(){if(S)S.list.forEach(x=>x.free());S=null;}};
        }catch(e){try{console.warn('pós-processamento desligado:',e&&e.message);}catch(_){}P=null;}
        return P;}
    window.GempireLook={GLSL,EMIT_ALPHA,lights,setLights,shadowTint,post};
})();

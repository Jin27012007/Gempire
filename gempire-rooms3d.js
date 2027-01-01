/* =========================================================================
 * GEMPIRE · Salas 3D — Fase 1/2: Salão do Trono
 *
 * Camada de APRESENTAÇÃO. Nada de regra de jogo aqui: a cena lê o estado
 * (Diamantes na Corte, nobres, guardas, Pérola, petição ativa, frota) e as
 * interações chamam as funções que já existem:
 *   Diamante ........ GempireCourt.focus + openDiamondCourt()
 *   Nobre ........... Governo › Aristocracia
 *   Visitante ....... resolvePetition(i) (a mesma da carta de Conferência)
 *   Pérola .......... painel, Governo › Pérola
 *   Console ......... toggleDrawer() (o painel vira um holograma)
 *   Janela .......... o vácuo do espaço e o sol distante (abre o Mapa Estelar)
 *   Hangar .......... Mapa Estelar (switchScreen('starmap'))
 * Só o salão do Homeworld e só depois da primeira Gem (antes disso a tela
 * do trono mostra o planeta primitivo). Sem WebGL, ou na "Vista clássica",
 * o jogo usa a cena 2D da Autoridade Diamante, com as mesmas funções.
 * Os modelos de Gems e de cristais vêm de GempireModels (provisórios).
 * Preferências salvas: state.roomPrefs = {mode, sens, calm} (opcional).
 * ========================================================================= */
(function(){
    'use strict';
    const M=()=>window.GempireModels;
    let canvas=null,gl=null,ui=null,ok=null,prog=null,tprog=null,raf=0,last=0,built=false;
    const S={yaw:0,pitch:-.2,fov:62,tyaw:0,tpitch:-.2,drag:null,hover:null,sel:null,ents:[],stamp:0,visitor:null,petKey:null,dlg:null,tex:{},vp:null,eye:[0,5.1,2.4],w:1,h:1,keys:{}};
    const prefs=()=>{state.roomPrefs=state.roomPrefs||{};const p=state.roomPrefs;if(!p.mode)p.mode='3d';if(!(p.sens>0))p.sens=1;return p;};
    const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const isMobile=()=>window.matchMedia&&window.matchMedia('(max-width: 760px)').matches;

    // ------------------------------------------------------------ matemática
    const persp=(fy,a,n,f)=>{const t=1/Math.tan(fy/2),nf=1/(n-f);return [t/a,0,0,0, 0,t,0,0, 0,0,(f+n)*nf,-1, 0,0,2*f*n*nf,0];};
    const mul=(a,b)=>{const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;}return o;};
    function view(eye,yaw,pitch){
        const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
        const f=[-sy*cp,sp,-cy*cp];const r=[cy,0,-sy];const u=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]];
        const d=v=>-(v[0]*eye[0]+v[1]*eye[1]+v[2]*eye[2]);
        return [r[0],u[0],-f[0],0, r[1],u[1],-f[1],0, r[2],u[2],-f[2],0, d(r),d(u),-d(f),1];
    }
    const model=(x,y,z,yaw,s)=>{const c=Math.cos(yaw)*s,n=Math.sin(yaw)*s;return [c,0,-n,0, 0,s,0,0, n,0,c,0, x,y,z,1];};
    const I4=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],MIR=[1,0,0,0,0,-1,0,0,0,0,1,0,0,0,0,1];
    function project(p){const m=S.vp;if(!m)return null;const x=p[0],y=p[1],z=p[2];
        const cx=m[0]*x+m[4]*y+m[8]*z+m[12],cy=m[1]*x+m[5]*y+m[9]*z+m[13],cw=m[3]*x+m[7]*y+m[11]*z+m[15];
        if(cw<=.1)return null;return {x:(cx/cw*.5+.5)*S.w,y:(1-(cy/cw*.5+.5))*S.h,d:cw};}

    // ------------------------------------------------------------ shaders
    const VS='attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;attribute float aE;uniform mat4 uVP;uniform mat4 uM;uniform mat4 uR;'+
        'varying vec3 vN;varying vec3 vC;varying vec3 vW;varying float vE;'+
        window.GempireModels.SKIN_VS+'void main(){mat4 Mx=gSkin(uM);vec4 w=uR*(Mx*vec4(aP,1.0));vW=w.xyz;vN=mat3(uR)*mat3(Mx)*aN;vC=aC;vE=aE;gl_Position=uVP*w;}';
    const FS='precision mediump float;varying vec3 vN;varying vec3 vC;varying vec3 vW;varying float vE;'+window.GempireLook.GLSL+window.GempireLook.EMIT_ALPHA+
        'uniform vec3 uShTint;uniform vec3 uRim;uniform vec3 uEye;uniform vec3 uFog;uniform vec3 uAmb0;uniform vec3 uAmb1;uniform vec3 uKey;uniform vec3 uFill;uniform vec3 uLamp;uniform float uAlpha;uniform float uDim;uniform vec3 uTint;uniform float uMirror;uniform float uTime;'+
        'void main(){if(uMirror>0.5&&vW.y>0.02)discard;vec3 n=normalize(vN);vec3 V=normalize(uEye-vW);if(dot(n,V)<0.0)n=-n;'+
        'float hemi=0.5+0.5*n.y;vec3 amb=mix(uAmb0,uAmb1,hemi);'+
        'vec3 L1=normalize(vec3(-0.7,0.5,0.15));vec3 L2=normalize(vec3(0.15,0.35,-1.0));'+
        'float ndl=dot(n,L1),b=gK(ndl);vec3 col=gLit(vC,amb,uKey*0.8,ndl,uShTint)+vC*max(dot(n,L2),0.0)*uFill*0.42;'+
        'vec3 H=normalize(L1+V);col+=smoothstep(0.3,0.75,pow(max(dot(n,H),0.0),30.0))*0.3*uKey*b+pow(max(dot(n,V),0.0),6.0)*0.05*uKey;col+=vC*gPoint(n,vW)+gRim(n,V,uRim,hemi)*0.12;'+
        'vec3 pl=vec3(0.0,10.0,6.5)-vW;float pd=length(pl);col+=vC*max(dot(n,pl/pd),0.0)*uLamp*11.0/(pd*pd+16.0);'+
        'col=mix(col,gEmit(vC,n,V)*1.04,vE);col=min(gGrade(col),vec3(0.97));'+
        'float f=1.0-exp(-length(uEye-vW)*0.011);col=mix(col,uFog,f*0.45);'+
        'gl_FragColor=vec4(col*uDim+uTint,gA(uAlpha,vE));}';
    const TVS='attribute vec3 aP;attribute vec2 aT;uniform mat4 uVP;uniform mat4 uR;varying vec2 vT;varying float vY;void main(){vec4 w=uR*vec4(aP,1.0);vY=w.y;vT=aT;gl_Position=uVP*w;}';
    const TFS='precision mediump float;varying vec2 vT;varying float vY;uniform sampler2D uS;uniform float uDim;uniform float uMirror;void main(){if(uMirror>0.5&&vY>0.02)discard;vec4 c=texture2D(uS,vT);gl_FragColor=vec4(c.rgb*uDim,1.0);}';
    function compile(vs,fs){
        const sh=(t,src)=>{const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
        const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,vs));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);
        if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
        const u={},a={};const nu=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS),na=gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);
        for(let i=0;i<nu;i++){const n=gl.getActiveUniform(p,i).name;u[n]=gl.getUniformLocation(p,n);}
        for(let i=0;i<na;i++){const n=gl.getActiveAttrib(p,i).name;a[n]=gl.getAttribLocation(p,n);}
        return {p,u,a};
    }
    function upload(data){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);return {b,n:data.length/10};}
    // SKM: enquanto as partes de uma Gem são desenhadas, devolve a matriz final de outra parte (juntas contínuas)
    let SKM=null;const JF=new Float32Array(64);
    function joint(m){const a=prog.a;if(a.aJ===undefined)return;if(m.J&&SKM){gl.bindBuffer(gl.ARRAY_BUFFER,m.J.b);gl.enableVertexAttribArray(a.aJ);gl.vertexAttribPointer(a.aJ,2,gl.FLOAT,false,8,0);JF.fill(0);m.J.nb.forEach((nm,k)=>{const q=SKM(nm);if(q)JF.set(q,k*16);});gl.uniformMatrix4fv(prog.u['uJ[0]'],false,JF);}else{gl.disableVertexAttribArray(a.aJ);gl.vertexAttrib2f(a.aJ,0,0);}}
    function attachJ(rig,b){let jw=null;try{jw=M().joints&&M().joints(rig);}catch(e){}if(!jw)return;for(const n in jw)if(b[n]){const bb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bb);gl.bufferData(gl.ARRAY_BUFFER,jw[n].J,gl.STATIC_DRAW);b[n].J={b:bb,nb:jw[n].nb};}}
    function bindMesh(m){const a=prog.a;joint(m);gl.bindBuffer(gl.ARRAY_BUFFER,m.b);
        gl.enableVertexAttribArray(a.aP);gl.vertexAttribPointer(a.aP,3,gl.FLOAT,false,40,0);
        gl.enableVertexAttribArray(a.aN);gl.vertexAttribPointer(a.aN,3,gl.FLOAT,false,40,12);
        gl.enableVertexAttribArray(a.aC);gl.vertexAttribPointer(a.aC,3,gl.FLOAT,false,40,24);
        gl.enableVertexAttribArray(a.aE);gl.vertexAttribPointer(a.aE,1,gl.FLOAT,false,40,36);}

    // ------------------------------------------------------------ o salão (estático)
    // Unidades: uma Gem comum mede ~1,7. Chão em y=0; o trono fica em z≈+2 olhando para -z (portão).
    const PGPOS=[-2.05,0,-4.4,.4,1.45]; // à frente-esquerda do trono, fora da sombra do braço
    const HALL={x:16,zf:-62,zb:8,wall:22,ridge:31,window:{z0:-40,z1:-14,y0:3,y1:19},hangar:{z0:-36,z1:-20,y1:13},gate:{w:5,h:15},aud:-13};
    // ------------------------------------------------------------ paleta da Diamante governante
    // O salão inteiro herda o matiz da Diamante que governa este palácio. Para não estourar: a saturação
    // tem teto (Diamantes muito vivas ficam em tons nobres, não neon) e cada peça tem luminosidade fixa.
    // Diamantes brancas/claras dão um salão perolado quase neutro.
    function rgbOf(h){const c=M().hex(h);return c;}
    function toHsl([r,g,b]){const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;let h=0,s=0;if(mx!==mn){const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h/=6;}return [h,s,l];}
    function hsl(h,s,l){h=((h%1)+1)%1;s=Math.max(0,Math.min(1,s));l=Math.max(0,Math.min(1,l));const q=l<.5?l*(1+s):l+s-l*s,p=2*l-q;const f=t=>{t=((t%1)+1)%1;return t<1/6?p+(q-p)*6*t:t<.5?q:t<2/3?p+(q-p)*(2/3-t)*6:p;};return [f(h+1/3),f(h),f(h-1/3)];}
    function rulerColor(){const W=window.GempireRooms3D&&GempireRooms3D._ruler;if(W)return W;return (state&&state.firstDiamond&&state.firstDiamond.colorHex)||'#f8fafc';}
    function makePalette(hex){
        let [h,s,l]=toHsl(rgbOf(hex));
        // Teto de saturação: nada de cor estourada. Quase sem cor (branca/cinza) vira perolado suave.
        const pale=s<.12||l>.9;const S=pale?.07:Math.min(s,.62)*.82;if(pale)h=.72;
        const k=(m,L,dh)=>hsl(h+(dh||0),S*m,L);
        return {key:hex,h,S,
            wall:k(.5,.34),wall2:k(.5,.39),ceil:k(.45,.24),rib:k(.55,.62),
            pillar:k(.38,.76),pillar2:k(.28,.86),dais:k(.45,.54),dais2:k(.4,.64),
            banner:k(.75,.42,-.04),carpet:k(.65,.38),crystal:k(.5,.8),crystal2:k(.34,.89),
            floor:k(.4,.5),fog:k(.45,.24),deck:k(.4,.46),deck2:k(.4,.52),
            glow:k(.32,.92),glow2:k(.22,.95),gold:[.9,.78,.52],gold2:[.96,.88,.66],
            throne:k(.45,.6),throne2:k(.38,.72),throneB:k(.45,.52),
            amb0:k(.5,.24),amb1:k(.38,.56),key:k(.25,.86,.04),fill:k(.3,.82,-.05),lamp:k(.35,.8),
            css:{h:Math.round(h*360),s:Math.round(S*100)}};
    }
    let C=makePalette('#c4b5fd');
    function buildHall(){
        const mb=M().mesh(),H=HALL,W=H.window,G=H.gate,HG=H.hangar;
        // Paredes laterais em painéis (com a janela à esquerda e o arco do hangar à direita)
        const wallPanel=(side,z0,z1,y0,y1,col)=>{const x=side*H.x;mb.quad([x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1],col,0);};
        const zs=[];for(let z=H.zb;z>H.zf;z-=2.5)zs.push(z);zs.push(H.zf);
        for(let i=0;i<zs.length-1;i++){const z0=zs[i],z1=zs[i+1],c=i%2?C.wall:C.wall2;
            // esquerda
            if(z1<W.z1&&z0>W.z0){wallPanel(-1,z0,z1,0,W.y0,c);wallPanel(-1,z0,z1,W.y1,H.wall,c);}else wallPanel(-1,z0,z1,0,H.wall,c);
            // direita
            if(z1<HG.z1&&z0>HG.z0)wallPanel(1,z0,z1,HG.y1,H.wall,c);else wallPanel(1,z0,z1,0,H.wall,c);}
        // Moldura da janela (cristal dourado) e caixilhos
        const wx=-H.x+.05;
        mb.box(wx-.3,W.y0-.4,W.z0,wx+.35,W.y0,W.z1,C.gold,.25);mb.box(wx-.3,W.y1,W.z0,wx+.35,W.y1+.4,W.z1,C.gold,.25);
        for(let k=0;k<=4;k++){const z=W.z0+(W.z1-W.z0)*k/4;mb.box(wx-.2,W.y0,z-.18,wx+.25,W.y1,z+.18,C.pillar2,.12);}
        mb.box(wx-.2,(W.y0+W.y1)/2-.12,W.z0,wx+.22,(W.y0+W.y1)/2+.12,W.z1,C.pillar2,.12);
        // Arco do hangar: plataforma que sai do salão
        mb.box(H.x-.4,-.01,HG.z0,H.x+16,.05,HG.z1,C.deck,0,{col2:C.deck2});
        for(let k=0;k<6;k++){const x=H.x+1+k*2.6;mb.box(x,.06,(HG.z0+HG.z1)/2-.1,x+1.2,.08,(HG.z0+HG.z1)/2+.1,C.glow,.7);}
        mb.box(H.x-.3,HG.y1-.5,HG.z0,H.x+.4,HG.y1,HG.z1,C.gold,.25);
        [HG.z0,HG.z1].forEach(z=>mb.prism(H.x,0,z,.9,.8,HG.y1,6,C.pillar,.05,{col2:C.pillar2}));
        // Parede do fundo (portão) com arco ogival
        const zf=H.zf,gw=G.w,gh=G.h;
        mb.quad([-H.x,0,zf],[-gw,0,zf],[-gw,gh,zf],[-H.x,H.wall,zf],C.wall,0);
        mb.quad([gw,0,zf],[H.x,0,zf],[H.x,H.wall,zf],[gw,gh,zf],C.wall,0);
        mb.tri([-H.x,H.wall,zf],[-gw,gh,zf],[0,gh+5,zf],C.wall,0);mb.tri([H.x,H.wall,zf],[0,gh+5,zf],[gw,gh,zf],C.wall,0);
        mb.tri([-H.x,H.wall,zf],[0,gh+5,zf],[0,H.ridge,zf],C.wall2,0);mb.tri([H.x,H.wall,zf],[0,H.ridge,zf],[0,gh+5,zf],C.wall2,0);
        // Luz do lado de fora do portão
        mb.quad([-gw,0,zf-.4],[gw,0,zf-.4],[gw,gh,zf-.4],[-gw,gh,zf-.4],C.glow,.85);mb.tri([-gw,gh,zf-.4],[gw,gh,zf-.4],[0,gh+5,zf-.4],C.glow2,.85);
        // Moldura do portão
        [[-gw,0,-gw,gh],[gw,0,gw,gh]].forEach(([x])=>mb.prism(x,0,zf+.3,.75,.6,gh,6,C.pillar2,.2,{col2:C.gold}));
        mb.crystal(0,gh+5.6,zf+.4,1.1,2.2,1.4,4,C.gold,.5,{col2:C.gold2});
        // Parede atrás do trono com o grande cristal
        mb.quad([-H.x,0,H.zb],[-H.x,H.wall,H.zb],[H.x,H.wall,H.zb],[H.x,0,H.zb],C.wall,0);
        mb.tri([-H.x,H.wall,H.zb],[0,H.ridge,H.zb],[H.x,H.wall,H.zb],C.wall2,0);
        // Teto em ogiva com nervuras
        mb.quad([-H.x,H.wall,H.zb],[-H.x,H.wall,H.zf],[0,H.ridge,H.zf],[0,H.ridge,H.zb],C.ceil,0);
        mb.quad([H.x,H.wall,H.zb],[0,H.ridge,H.zb],[0,H.ridge,H.zf],[H.x,H.wall,H.zf],C.ceil,0);
        // Pilares, capitéis de cristal, nervuras e estandartes
        for(let z=-6;z>H.zf+2;z-=10){
            [-1,1].forEach(s=>{const x=s*(H.x-3.2);
                mb.prism(x,0,z,1.5,1.3,1.2,6,C.dais,0,{col2:C.dais2});
                mb.prism(x,1.2,z,1.05,.95,H.wall-3.6,6,C.pillar,.04,{col2:C.pillar2});
                mb.crystal(x,H.wall-2.4,z,1.25,1.2,1.2,6,C.crystal2,.3);
                // nervura do pilar até o topo
                mb.quad([x-.25,H.wall-1.4,z],[x+.25,H.wall-1.4,z],[s*.25,H.ridge-.3,z],[-s*.25,H.ridge-.3,z],C.rib,.2);
                // estandarte na parede
                const bx=s*(H.x-.08),bz=z-5,inWin=s<0&&bz<W.z1&&bz>W.z0,inHg=s>0&&bz<HG.z1&&bz>HG.z0;
                if(!inWin&&!inHg){mb.quad([bx,7,bz-1.3],[bx,H.wall-2,bz-1.3],[bx,H.wall-2,bz+1.3],[bx,7,bz+1.3],C.banner,.08);
                    mb.tri([bx,7,bz-1.3],[bx,7,bz+1.3],[bx,5.6,bz],C.banner,.08);
                    mb.quad([bx-s*.04,12.5,bz],[bx-s*.04,14.4,bz-.8],[bx-s*.04,16.3,bz],[bx-s*.04,14.4,bz+.8],C.gold,.7);}
            });
        }
        // Tapete central e motivos no chão (pouco acima do espelho)
        mb.quad([-2.2,.012,-1],[2.2,.012,-1],[2.2,.012,H.zf+1],[-2.2,.012,H.zf+1],C.carpet,.06);
        [-2.35,2.35].forEach(x=>mb.quad([x-.08,.016,-1],[x+.08,.016,-1],[x+.08,.016,H.zf+1],[x-.08,.016,H.zf+1],C.gold,.55));
        // Marca da audiência: losango dourado
        const az=H.aud,lz=(x0,z0,x1,z1)=>{const dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz),nx=-dz/l*.09,nz=dx/l*.09;mb.quad([x0-nx,.02,z0-nz],[x1-nx,.02,z1-nz],[x1+nx,.02,z1+nz],[x0+nx,.02,z0+nz],C.gold,.85);};
        [[0,az-3.2,3.2,az],[3.2,az,0,az+3.2],[0,az+3.2,-3.2,az],[-3.2,az,0,az-3.2]].forEach(a=>lz(...a));
        [[0,az-1.8,1.8,az],[1.8,az,0,az+1.8],[0,az+1.8,-1.8,az],[-1.8,az,0,az-1.8]].forEach(a=>lz(...a));
        // Estrado do trono com degraus
        for(let k=0;k<4;k++){const r=7.2-k*1.05,y=k*.26;mb.prism(0,y,3.4,r,r-.15,.26,8,k%2?C.dais:C.dais2,.03,{rot:Math.PI/8,sz:.62,col2:C.dais2});}
        // Trono: braços de cristal (vistos ao olhar para baixo) e o encosto atrás
        const ty=1.04;
        [-1,1].forEach(s=>{mb.box(s*1.25-.42,ty,0.6,s*1.25+.42,ty+2.55,3.9,C.throne,.05,{col2:C.throne2});
            mb.crystal(s*1.25,ty+2.55,1.1,.5,.65,.35,6,C.crystal2,.25,{tz:-.1});});
        mb.box(-1.9,ty,1.6,1.9,ty+1.6,4.6,C.throneB,.04);
        mb.crystal(0,ty+2,5.3,2.2,9,1.6,6,C.crystal,.24,{mid:3,col2:C.crystal2});
        // Grande cristal atrás do trono e aglomerados na base das paredes
        const cl=(x,z,seed,sz,col)=>{const sub=M().build('crystal',{seed,size:sz,count:6,color:col||C.crystal});const d=sub.data;for(let i=0;i<d.length;i+=10){d[i]+=x;d[i+2]+=z;}for(const v of d)mb.data.push(v);};
        [[-12.8,4,1,2.2],[12.8,4,2,2.2],[-14,-58,3,1.8],[14,-58,4,1.8],[-6.5,-60,5,1.3],[6.5,-60,6,1.3],[-14,-11,7,1.2],[14,-42,8,1.4],[-14,-44,9,1.2]].forEach(a=>cl(a[0],a[1],a[2],a[3]));
        // Estrados das Diamantes da Corte
        DIAMOND_SLOTS.forEach(([x,z])=>mb.prism(x,0,z,1.7,1.5,.55,8,C.dais,.05,{rot:Math.PI/8,col2:C.dais2}));
        return mb.data;
    }
    const GEM_SCALE=1;// os modelos já vêm na altura do guia de anatomia
    // Cor do losango no peito: a Diamante dona (no Homeworld, a governante).
    const ownerHex=()=>{try{return (state.firstDiamond&&state.firstDiamond.colorHex)||'#f1f5f9';}catch(e){return '#f1f5f9';}};
    const gemOpt=(caste,seed,extra)=>Object.assign({caste,seed:String(seed),diamondColor:ownerHex()},extra||{});
    const gemTop=(caste,seed)=>{try{return M().heightOf(caste,String(seed))+.25;}catch(e){return 2;}};
    // Diamantes 3D: o corpo vem da silhueta do criador (a da Corte recebe uma, fixa, na primeira vez que aparece)
    function diaStyleOf(m){const B=window.GempireDiamondBodies,ks=B?Object.keys(B):[];if(m&&m.bodySilhouette&&B&&B[m.bodySilhouette])return m.bodySilhouette;if(!ks.length)return 'regal';
        let h=7;String(m&&m.id||'x').split('').forEach(c=>h=(h*31+c.charCodeAt(0))>>>0);const s=ks[h%ks.length];try{if(m)m.bodySilhouette=s;}catch(e){}return s;}
    function diaOpt(m,seated){m=m||{};const c=m.colorHex||'#e2e8f0';return {caste:'diamond',style:diaStyleOf(m),seated:!!seated,color:c,color2:m.glowHex||c,color3:c,gemPos:m.gemPos||'chest',seed:String(m.id||'d')};}
    const topOf=e=>(e.top||0)*(e.mesh&&e.kind!=='diamond'&&e.mesh.caste!=='diamond'?GEM_SCALE:1);
    const DIAMOND_SLOTS=[[-6.8,-6.5],[6.8,-6.5],[-8.8,-12.5],[8.8,-12.5],[-9.4,-19],[9.4,-19]];// corredor central largo, para o baile das Jades
    // Chão espelhado (desenhado translúcido sobre o reflexo)
    function buildFloor(){const mb=M().mesh(),H=HALL;mb.quad([-H.x,0,H.zb],[H.x,0,H.zb],[H.x,0,H.zf],[-H.x,0,H.zf],C.floor,0);return mb.data;}

    // ------------------------------------------------------------ texturas (janela e hangar)
    function texQuad(pts){const d=[];const uv=[[0,1],[1,1],[1,0],[0,0]];[0,1,2,0,2,3].forEach(i=>d.push(pts[i][0],pts[i][1],pts[i][2],uv[i][0],uv[i][1]));const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);return b;}
    function stars(c,w,h,seed){let s=seed||7;const r=()=>((s=(s*9301+49297)%233280)/233280);const g=c.createLinearGradient(0,0,0,h),hh=C.css.h,ss=Math.min(45,C.css.s);g.addColorStop(0,'hsl('+hh+','+ss+'%,6%)');g.addColorStop(1,'hsl('+hh+','+ss+'%,15%)');c.fillStyle=g;c.fillRect(0,0,w,h);
        for(let i=0;i<260;i++){c.fillStyle='rgba(255,255,255,'+(.25+r()*.7)+')';const z=r()<.08?2:1;c.fillRect(r()*w,r()*h,z,z);}
        const n=c.createRadialGradient(w*.7,h*.3,10,w*.7,h*.3,w*.5);n.addColorStop(0,'hsla('+hh+','+ss+'%,55%,.22)');n.addColorStop(1,'hsla('+hh+','+ss+'%,55%,0)');c.fillStyle=n;c.fillRect(0,0,w,h);}
    function makeTex(id,w,h,paint){
        let t=S.tex[id];const cv=t&&t.cv||document.createElement('canvas');cv.width=w;cv.height=h;const c=cv.getContext('2d');paint(c,w,h);
        if(!t){t=S.tex[id]={cv,t:gl.createTexture()};}
        gl.bindTexture(gl.TEXTURE_2D,t.t);
        try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv);}
        catch(e){// canvas contaminado (file://): só o céu
            stars(c,w,h,3);try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv);}catch(e2){}}
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        return t;
    }
    // A janela mostra o vácuo: o palácio está NO Homeworld, então lá fora só há estrelas e o sol distante.
    function paintWindow(c,w,h){
        let sd=17;const r=()=>((sd=(sd*9301+49297)%233280)/233280);
        c.fillStyle='#04030a';c.fillRect(0,0,w,h);
        // poeira fria muito sutil no tom da Diamante
        const hh=C.css.h,neb=c.createRadialGradient(w*.25,h*.7,10,w*.25,h*.7,w*.7);neb.addColorStop(0,'hsla('+hh+',30%,40%,.10)');neb.addColorStop(1,'hsla('+hh+',30%,40%,0)');c.fillStyle=neb;c.fillRect(0,0,w,h);
        for(let i=0;i<420;i++){const a=.2+r()*.75,z=r()<.06?2:1,t=r();c.fillStyle=t<.15?'rgba(200,215,255,'+a+')':t<.25?'rgba(255,235,210,'+a+')':'rgba(255,255,255,'+a+')';c.fillRect(r()*w,r()*h,z,z);}
        // estrela distante: brilho suave e raios finos
        const sx=w*.36,sy=h*.36,g=c.createRadialGradient(sx,sy,0,sx,sy,h*.2);g.addColorStop(0,'rgba(255,252,240,1)');g.addColorStop(.08,'rgba(255,242,220,.75)');g.addColorStop(.3,'rgba(255,228,195,.2)');g.addColorStop(1,'rgba(255,220,180,0)');
        c.fillStyle=g;c.beginPath();c.arc(sx,sy,h*.2,0,Math.PI*2);c.fill();
        c.strokeStyle='rgba(255,245,225,.5)';c.lineWidth=1.5;[[1,0],[0,1]].forEach(([dx,dy])=>{c.beginPath();c.moveTo(sx-dx*h*.13,sy-dy*h*.13);c.lineTo(sx+dx*h*.13,sy+dy*h*.13);c.stroke();});
        c.fillStyle='#fffdf6';c.beginPath();c.arc(sx,sy,4,0,Math.PI*2);c.fill();
    }
    function paintHangar(c,w,h){stars(c,w,h,29);const g=c.createLinearGradient(0,h*.7,0,h);g.addColorStop(0,'hsla('+C.css.h+','+Math.min(45,C.css.s)+'%,45%,0)');g.addColorStop(1,'hsla('+C.css.h+','+Math.min(45,C.css.s)+'%,55%,.35)');c.fillStyle=g;c.fillRect(0,0,w,h);}

    // ------------------------------------------------------------ malhas das Gems (cache)
    const meshCache=new Map();
    // Modelos articulados (rig): uma malha por parte, animadas por GempireModels.poseMatrices.
    function gemRig(o){if(!M().hasRig||!M().hasRig(o.caste))return null;const k='rig|'+JSON.stringify(o);let r=meshCache.get(k);if(!r){const rig=M().rig(o);if(!rig)return null;try{M().joints&&M().joints(rig);}catch(e){}const b={};Object.keys(rig.parts).forEach(n=>b[n]=upload(rig.parts[n].data));attachJ(rig,b);r={rig,b,n:0};meshCache.set(k,r);}return r;}
    function gemMesh(o){const k=JSON.stringify(o);let m=meshCache.get(k);if(!m){m=upload(M().build('gem',o).data);meshCache.set(k,m);}return m;}
    function shipMesh(){const K='ship|'+C.key;let m=meshCache.get(K);if(!m){const mb=M().mesh();mb.crystal(0,0,0,.9,4.5,2.2,6,C.pillar,.1,{col2:C.pillar2});mb.box(-2.4,-.15,-.6,2.4,.15,.6,C.dais,.05);mb.crystal(0,.1,-2,.3,.4,.4,4,C.glow,.7);
        // girar para ficar deitada (eixo z)
        const d=mb.data;for(let i=0;i<d.length;i+=10){const y=d[i+1],z=d[i+2];d[i+1]=-z*.3;d[i+2]=y;const ny=d[i+4],nz=d[i+5];d[i+4]=-nz;d[i+5]=ny;}
        m=upload(d);meshCache.set(K,m);}return m;}
    function holoMesh(){const K='holo|'+C.key,hc=hsl(C.h,Math.min(.45,C.S),.62),hl=hsl(C.h,Math.min(.3,C.S),.9);let m=meshCache.get(K);if(!m){const mb=M().mesh();mb.quad([-.9,0,0],[.9,0,0],[.9,1.15,0],[-.9,1.15,0],hc,.6);
        for(let k=1;k<5;k++)mb.quad([-.72,k*.21,.01],[.72-k*.14,k*.21,.01],[.72-k*.14,k*.21+.05,.01],[-.72,k*.21+.05,.01],hl,1);
        mb.prism(0,-1.3,0,.08,.08,1.3,5,hc,.5);m=upload(mb.data);meshCache.set(K,m);}return m;}
    window.addEventListener('gempire-models',()=>{meshCache.forEach(m=>{try{if(m.rig)Object.values(m.b).forEach(x=>gl&&gl.deleteBuffer(x.b));else gl&&gl.deleteBuffer(m.b);}catch(e){}});meshCache.clear();if(gl)built=false;});

    // ------------------------------------------------------------ entidades a partir do estado
    const CASTE_WORDS=[['peridot','Peridot'],['ruby','Rubi'],['sapphire','Safira'],['pearl','Pérola'],['lapis','Lápis'],['bismuth','Bismuto'],['jade','Jade'],['emerald','Esmeralda'],['zircon','Zircônia'],['quartz','Quartzo'],['agate','Ágata'],['jasper','Jaspe'],['topaz','Topázio'],['nephrite','Nefrita'],['amethyst','Ametista']];
    const casteFromText=t=>{t=String(t||'');const f=CASTE_WORDS.find(([,w])=>t.includes(w));return f?f[0]:'peridot';};
    const casteLabel=id=>{const f=CASTE_WORDS.find(([k])=>k===id);return f?f[1]:id;};
    function homeCensus(){try{return typeof getPlanetCensus==='function'?getPlanetCensus('homeworld'):state.census||{};}catch(e){return state.census||{};}}
    function petition(){if(state.prologue&&state.prologue.active)return null;return state.activePetition||null;}
    function rebuild(){
        const E=[],T=window.GempireAristocracy&&GempireAristocracy._trial;
        // Diamantes presentes na Corte (as que governam longe ou estão isoladas não aparecem)
        let ds=[];try{ds=T&&T.presentDiamonds?T.presentDiamonds():(state.matriarchs||[]);}catch(e){ds=state.matriarchs||[];}
        ds.slice(0,DIAMOND_SLOTS.length).forEach((m,i)=>{const [x,z]=DIAMOND_SLOTS[i];E.push({id:'d:'+m.id,kind:'diamond',x,y:.55,z,yaw:Math.atan2(-x,-(z-HALL.aud)*.4)+(x<0?0:0),mesh:diaOpt(m,true),name:m.name,sub:'Diamante · '+(m.personalityName||'Corte'),r:1.4,top:5.6,
            act:()=>{try{if(window.GempireCourt)GempireCourt.focus(m.id);}catch(e){}openDiamondCourt();}});});
        // Pérola do trono (se existir no sistema)
        // Pérola ainda não formada: a gem repousa numa almofada perto do trono; tocar desperta a Pérola (gem flutua e brilha → criação)
        try{if(window.GempirePearl&&GempirePearl.needsForm&&GempirePearl.needsForm()){const P=S.pgPos||PGPOS;E.push({id:'pearlgem',kind:'pgem',pgem:1,x:P[0],y:P[1],z:P[2],yaw:P[3],sc:P[4]||1,name:'Gem da Pérola',sub:S.pAw?'Despertando…':'Tocar: despertar a sua Pérola',r:.55,top:1.05,act:()=>pearlAwaken()});}}catch(e){}
                try{if(window.GempirePearl&&GempirePearl.has()&&!(GempirePearl.needsForm&&GempirePearl.needsForm()))E.push({id:'pearl',kind:'pearl',x:-2.9,y:1.04,z:-.9,yaw:.55,mesh:gemOpt('pearl','pearl',GempirePearl.look?GempirePearl.look():{color:GempirePearl.color()}),name:GempirePearl.name(),sub:'Pérola da Primeira Diamante',r:.7,top:gemTop('pearl','pearl'),bob:1,act:()=>pearlTalk()});}catch(e){}
        // Nobres na Corte
        let nobles=[];try{nobles=T&&T.activeNobles?T.activeNobles().filter(n=>n.status==='court'):[];}catch(e){}
        nobles.slice(0,12).forEach((n,i)=>{const s=i%2?1:-1,row=Math.floor(i/2),x=s*(9.6-(row%2)*1.1),z=-23-row*3.2;
            E.push({id:'n:'+n.id,kind:'noble',x,y:0,z,yaw:s>0?-Math.PI/2:Math.PI/2,mesh:gemOpt(n.caste,n.id),name:n.name,sub:casteLabel(n.caste)+' · nobre da Corte',r:.7,top:gemTop(n.caste,n.id),act:()=>{switchScreen('governance');switchGovernanceSection('aristocracy');}});});
        // Guardas do Palácio: 6 postos. As Quartzos guardam o palácio até haver Topázios; cada Topázio criada entra pelo portão,
        // assume um posto (primeiro os do trono) e a Quartzo que estava ali deixa o salão. Topázios além dos 6 postos patrulham o corredor.
        const cz=homeCensus(),tz=Math.floor(Number(cz.topaz)||0),q=Math.min(6,Math.floor(Number(cz.quartz)||0));
        const GS=GUARD_POSTS,nt=Math.min(6,tz),tzPosts=TZ_ORDER.slice(0,nt);
        S.gsw=S.gsw||{};if(S.tzSeen==null)S.tzSeen=nt;
        if(nt>S.tzSeen){TZ_ORDER.slice(S.tzSeen,nt).forEach((gi,k)=>{const [px]=GS[gi],had=!!(S.prevQ&&S.prevQ.has(gi));
            S.gsw[gi]={x:Math.sign(px)*.9,z:GATE_Z+k*1.6,yaw:0,arr:false,q:had?{x:GS[gi][0],z:GS[gi][1],yaw:Math.PI,go:false}:null};});}
        S.tzSeen=nt;Object.keys(S.gsw).forEach(k=>{if(!tzPosts.includes(+k))delete S.gsw[k];});
        tzPosts.forEach((gi,k)=>{const sd='tz'+k,[x,z]=GS[gi],W=S.gsw[gi],mv=W&&!W.arr;
            E.push({id:'t:'+gi,kind:'guard',x:mv?W.x:x,y:0,z:mv?W.z:z,yaw:mv?W.yaw:guardYaw(gi),walk:mv,run:mv,speed:3,phase:gi*1.7,mesh:gemOpt('topaz',sd),name:'Topázio',sub:mv?'Guarda Palaciana · assumindo o posto':'Guarda Palaciana · tocar: demonstrar golpe',r:.8,top:gemTop('topaz',sd)+.3,act:()=>{S.atk=S.atk||{};S.atk['t:'+gi]=performance.now()/1000;}});
            const Q=W&&W.q;if(Q)E.push({id:'gq:'+gi,kind:'noble',x:Q.x,y:0,z:Q.z,yaw:Q.yaw,walk:Q.go,speed:1.4,phase:gi*.5,mesh:gemOpt('quartz','guard'+gi),name:'Quartzo',sub:Q.go?'Quartzo · deixando o posto para a Topázio':'Quartzo · aguardando a rendição',r:.7,top:gemTop('quartz','guard'+gi)});});
        if(tz>6){if(!S.patrol)S.patrol={z:-30,dir:-1};const pz=S.patrol;E.push({id:'patrol',kind:'guard',x:2.1,y:0,z:pz.z,yaw:pz.dir<0?Math.PI:0,walk:true,speed:1.15,phase:.4,mesh:gemOpt('topaz','tz6'),name:'Topázio',sub:'Guarda Palaciana · patrulha',r:.8,top:gemTop('topaz','tz6')+.3});}else S.patrol=null;
        S.prevQ=new Set();for(let i=0,k=0;i<6&&k<q;i++){if(tzPosts.includes(i))continue;k++;S.prevQ.add(i);const [x,z]=GS[i];E.push({id:'g:'+i,kind:'guard',x,y:0,z,yaw:guardYaw(i),mesh:gemOpt('quartz','guard'+i),name:'Guarda',sub:'Quartzo do Homeworld · Guarda do Palácio · tocar: golpes',r:.7,top:gemTop('quartz','guard'+i),act:()=>{S.atk=S.atk||{};S.atkC=S.atkC||{};const id='g:'+i;const rg=gemRig(gemOpt('quartz','guard'+i)),CY=((rg&&rg.rig.clips)||['attack']).filter(c=>!['idle','walk','hurt','hurtHeavy','bound','clash'].includes(c));S.atkC[id]=CY[(CY.indexOf(S.atkC[id])+1)%CY.length];if(S.atkC[id]==='powerup'){S.pow=S.pow||{};S.pow[id]=performance.now()/1000+12;}S.atk[id]=performance.now()/1000;}});}
        // Safiras do Império (até 3): passeiam pelo salão e às vezes param à espera de uma visão; não lutam,
        // cada uma anda sempre com a sua guarda de Rubis (até 5 por Safira, enquanto houver Rubis no censo)
        {const ns=Math.min(3,Math.floor(Number(cz.sapphire)||0));let rl=Math.floor(Number(cz.ruby)||0);S.saph=S.saph||{};
            Object.keys(S.saph).forEach(k=>{if(+k.split(':')[1]>=ns)delete S.saph[k];});
            for(let i=0;i<ns;i++){const id='sp:'+i;let P=S.saph[id];if(!P)P=S.saph[id]={x:(i-1)*3.2,z:-30-i*7,yaw:Math.PI*(i%2),mode:'walk',until:0,tx:null,tz:null,rb:[]};
                const nr=Math.min(5,rl);rl-=nr;while(P.rb.length<nr){const o=sapSlot(P,P.rb.length,0);P.rb.push({x:o[0],z:o[1],yaw:P.yaw,walk:false,run:false});}P.rb.length=nr;
                const so='imp'+i;E.push({id,kind:'sapphire',x:P.x,y:0,z:P.z,yaw:P.yaw,walk:P.mode==='walk'||P.mode==='flee',run:P.mode==='flee',speed:P.mode==='flee'?2.6:.9,clip:P.mode==='vision'?'vision':null,vision:P.mode==='vision',mesh:gemOpt('sapphire',so),name:'Safira',sub:sapSub(P),r:.6,top:gemTop('sapphire',so),act:()=>sapTalk(P)});
                P.rb.forEach((r,k)=>{const rs='escort'+i+'_'+k;E.push({id:id+':r'+k,kind:'guard',x:r.x,y:0,z:r.z,yaw:r.yaw,walk:r.walk,run:r.run,speed:r.run?3:1.4,phase:k*.7,mesh:gemOpt('ruby',rs),name:'Rubi',sub:'Guarda da Safira',r:.55,top:gemTop('ruby',rs)});});}}
        // Jades (até 60): aristocratas espalhadas pelo salão, em pares do mesmo tipo conversando; às vezes passeiam perto do seu lugar
        {const nj=Math.min(60,Math.floor(Number(cz.jade)||0));S.jades=S.jades||{};
            Object.keys(S.jades).forEach(k=>{if(+k.split(':')[1]>=nj)delete S.jades[k];});if(S.ball&&(S.ball.ids.some(k=>!S.jades[k])||S.ball.nj!==nj))endBall();
            for(let i=0;i<nj;i++){const id='jd:'+i,[hx,hz]=jadeSpot(i),fy=jadeFace(i);let P=S.jades[id];if(!P)P=S.jades[id]={hx,hz,x:hx,z:hz,yaw:fy,mode:'idle',until:performance.now()/1000+6+Math.random()*10,tx:null,tz:null};
                P.hx=hx;P.hz=hz;const K=jadeKind(i,nj);P.kind=K.v;E.push({id,kind:'noble',x:P.x,y:0,z:P.z,yaw:P.yaw,walk:P.mode==='walk'||P.mode==='flee',run:P.mode==='flee',clip:P.mode==='recoil'||P.mode==='cower'?'panic':null,phase:i*.37,speed:P.mode==='flee'?3.2:.7,mesh:jadeMesh(i,nj),name:K.n,sub:jadeSub(P),r:.6,top:gemTop('jade','jade'+i),act:()=>jadeTalk(K.n)});}}
        // Água-marinhas do Império (até 4): flutuam perto do trono; a varinha é o laço de cabelo — atiram uma rajada nas rebeldes e fogem para trás da guarda
        {const na=Math.min(4,Math.floor(Number(cz.aquamarine)||0));S.aquas=S.aquas||{};Object.keys(S.aquas).forEach(k=>{if(+k.split(':')[1]>=na)delete S.aquas[k];});
            for(let i=0;i<na;i++){const id='aq:'+i,[hx,hz]=aquaSpot(i);let P=S.aquas[id];if(!P)P=S.aquas[id]={hx,hz,x:hx,z:hz,yaw:Math.PI,mode:'idle',until:performance.now()/1000+4+Math.random()*8,tx:null,tz:null,cd:0};
                const fl=P.mode==='flee'||P.mode==='walk';E.push({id,kind:'noble',x:P.x,y:0,z:P.z,yaw:P.yaw,walk:fl,run:P.mode==='flee',speed:P.mode==='flee'?3.4:.8,phase:i*.61,dash:P.dash,mesh:gemOpt('aquamarine','aq'+i),name:'Água-marinha',sub:aquaSub(P),r:.5,top:gemTop('aquamarine','aq'+i)});}}
        // Morganitas do Império (até 4): arquitetas da corte; passeiam e param diante dos pilares, da janela e do portão analisando a estrutura;
        // ao avistar uma rebelde recuam escondendo a boca nas mangas e fogem para trás da guarda, como as outras aristocratas
        // cada uma tem a sua guarda particular de Rubis (até 2, das Rubis que sobraram depois das guardas das Safiras)
        {const nm=Math.max(0,Math.min(4,Math.floor(Number(cz.morganite)||0)-(offOn('mg')?1:0)));S.morgs=S.morgs||{};Object.keys(S.morgs).forEach(k=>{if(+k.split(':')[1]>=nm)delete S.morgs[k];});
            let rl=Math.max(0,Math.floor(Number(cz.ruby)||0)-Object.values(S.saph||{}).reduce((a,Q)=>a+(Q.rb?Q.rb.length:0),0));
            for(let i=0;i<nm;i++){const id='mg:'+i,[hx,hz]=morgSpot(i);let P=S.morgs[id];if(!P)P=S.morgs[id]={hx,hz,x:hx,z:hz,yaw:Math.PI,mode:'idle',until:performance.now()/1000+2+Math.random()*6,tx:null,tz:null};
                P.rb=P.rb||[];const nr=Math.min(2,rl);rl-=nr;while(P.rb.length<nr){const o=morgSlot(P,P.rb.length);P.rb.push({x:o[0],z:o[1],yaw:P.yaw,walk:false,run:false});}P.rb.length=nr;
                P.rb.forEach((r,k)=>{const rs='mgguard'+i+'_'+k;E.push({id:id+':r'+k,kind:'guard',x:r.x,y:0,z:r.z,yaw:r.yaw,walk:r.walk,run:r.run,speed:r.run?3:1.4,phase:k*.7+i,mesh:gemOpt('ruby',rs),name:'Rubi',sub:'Guarda particular da Morganita',r:.55,top:gemTop('ruby',rs)});});
                const mv=P.mode==='walk'||P.mode==='flee';E.push({id,kind:'noble',x:P.x,y:0,z:P.z,yaw:P.yaw,walk:mv,run:P.mode==='flee',speed:P.mode==='flee'?3:.7,clip:morgClip(P),phase:i*.83,mesh:gemOpt('morganite','mg'+i),name:'Morganita',sub:morgSub(P),r:.6,top:gemTop('morganite','mg'+i)});}}
        // Piropos do Império (até 4): damas de baile com guarda particular de Rubis (até 2, das que sobraram); passeiam abanando o leque.
        // Ao avistar uma rebelde, erguem o leque e ORDENAM O ATAQUE: a guarda dispara contra a invasora, acelerada pela ordem (+30% de velocidade)
        {const np=Math.min(4,Math.floor(Number(cz.pyrope)||0));S.pyros=S.pyros||{};Object.keys(S.pyros).forEach(k=>{if(+k.split(':')[1]>=np)delete S.pyros[k];});
            let rl=Math.max(0,Math.floor(Number(cz.ruby)||0)-[S.saph,S.morgs].reduce((a,G)=>a+Object.values(G||{}).reduce((b,Q)=>b+(Q.rb?Q.rb.length:0),0),0));
            for(let i=0;i<np;i++){const id='py:'+i,[hx,hz]=pyroSpot(i);let P=S.pyros[id];if(!P)P=S.pyros[id]={hx,hz,x:hx,z:hz,yaw:Math.PI,mode:'idle',until:performance.now()/1000+2+Math.random()*6,tx:null,tz:null,cd:0};
                P.rb=P.rb||[];const nr=Math.min(2,rl);rl-=nr;while(P.rb.length<nr){const o=morgSlot(P,P.rb.length);P.rb.push({x:o[0],z:o[1],yaw:P.yaw,walk:false,run:false});}P.rb.length=nr;
                P.rb.forEach((r,k)=>{const rs='pyguard'+i+'_'+k;E.push({id:id+':r'+k,kind:'guard',x:r.x,y:0,z:r.z,yaw:r.yaw,walk:r.walk,run:r.run,speed:r.sp||1.4,phase:k*.7+i,mesh:gemOpt('ruby',rs),name:'Rubi',sub:pyGSub(r),r:.55,top:gemTop('ruby',rs),hide:!!r.hid});});
                const mv=P.mode==='walk'||P.mode==='flee';E.push({id,kind:'noble',x:P.x,y:0,z:P.z,yaw:P.yaw,walk:mv,run:P.mode==='flee',speed:P.mode==='flee'?3:.7,phase:i*.71,mesh:gemOpt('pyrope','py'+i),name:'Piropo',sub:pyroSub(P),r:.6,top:gemTop('pyrope','py'+i)});}}
        // Supervisoras (Hessonita, Demantoide, Morganita): ficam no salão com a sua Pérola e guarda de Rubis (se sobrarem);
        // tocar numa delas → ela caminha até o trono (Pérola e guarda acompanham) e abre a aba dela
        {S.offs=S.offs||{};const L=OFFS.filter(o=>offOn(o.k));Object.keys(S.offs).forEach(k=>{if(!L.some(o=>o.k===k))delete S.offs[k];});
            let rl=Math.max(0,Math.floor(Number(cz.ruby)||0)-[S.saph,S.morgs,S.pyros].reduce((a,G)=>a+Object.values(G||{}).reduce((b,Q)=>b+(Q.rb?Q.rb.length:0),0),0));
            L.forEach((o,i)=>{let P=S.offs[o.k];if(!P)P=S.offs[o.k]={hx:o.x,hz:o.z,x:o.x,z:o.z,yaw:o.yaw,mode:'idle'};const id='of:'+o.k;
                if(!P.pl){const q=offSlot(P,OF_PL);P.pl={x:q[0],z:q[1],yaw:P.yaw,walk:false,run:false};}
                P.rb=P.rb||[];const nr=Math.min(2,rl);rl-=nr;while(P.rb.length<nr){const q=offSlot(P,OF_RB[P.rb.length]);P.rb.push({x:q[0],z:q[1],yaw:P.yaw,walk:false,run:false});}P.rb.length=nr;
                const po=offPearlOpt(o),ps=po.seed;
                E.push({id:id+':p',kind:'noble',x:P.pl.x,y:0,z:P.pl.z,yaw:P.pl.yaw,walk:P.pl.walk,run:P.pl.run,speed:P.pl.run?3:1.4,phase:i*.7+.3,mesh:po,name:'Pérola da '+o.n,sub:'Assistente da '+o.n+' · tocar: chamar a '+o.n,r:.5,top:gemTop('pearl',ps),act:()=>offCall(o.k)});
                P.rb.forEach((r,k)=>{const rs='ofguard_'+o.k+k;E.push({id:id+':r'+k,kind:'guard',x:r.x,y:0,z:r.z,yaw:r.yaw,walk:r.walk,run:r.run,speed:r.run?3.2:1.4,phase:k*.7+i,mesh:gemOpt('ruby',rs),name:'Rubi',sub:'Guarda particular da '+o.n,r:.55,top:gemTop('ruby',rs)});});
                const os='of_'+o.c;E.push({id,kind:'noble',x:P.x,y:0,z:P.z,yaw:P.yaw,walk:offMoving(P),speed:P.sp||.9,phase:i*.9,mesh:gemOpt(o.c,os),name:o.n,sub:offSub(o,P),r:.65,top:gemTop(o.c,os),act:()=>offCall(o.k)});});}
        // Nefritas (até 10): grupos de até 5 em naves de patrulha, a Capitã no centro; armeiros nas paredes
        {const nn=Math.min(10,Math.floor(Number(cz.nephrite)||0)),ns=Math.ceil(nn/5);S.nfs=S.nfs||[];if(S.nfs.length>ns)S.nfs.length=ns;
            if(ns)SCN.racks.forEach(([x,z,y],j)=>E.push({id:'nfr:'+j,kind:'rack',x,y:0,z,yaw:y,rack:1,name:'Armeiro',sub:'Armas ao alcance das Nefritas',r:1.3,top:2.4}));
            for(let k=0;k<ns;k++){let sh=S.nfs[k];if(!sh)sh=S.nfs[k]=nfNew(k);const nc=Math.min(5,nn-k*5);while(sh.crew.length<nc)sh.crew.push(nfCrew(sh,sh.crew.length));sh.crew.length=nc;const off=sh.mode==='dock';
                E.push({id:'nfs:'+k,kind:'nship',x:sh.x,y:sh.y,z:sh.z,yaw:sh.yaw,nship:sh,name:'Nave das Nefritas',sub:nfShipSub(sh),r:3,top:1.6,hide:off});
                sh.crew.forEach(c=>{const mo=nfOpt(k,c.i,c.w);E.push({id:'nf:'+k+':'+c.i,kind:'noble',x:c.x,y:c.y,z:c.z,yaw:c.yaw,walk:!!c.walk,run:!!c.run,speed:c.sp||1,clip:c.clip,phase:c.i*.9+k,mesh:mo,name:c.i===0?'Nefrita Capitã':'Nefrita',sub:nfSub(sh,c),r:.55,top:gemTop('nephrite',mo.seed),hide:off});});}}
        if(S.rf&&S.rf.mode==='form')E.push({id:'rf',kind:'guard',x:S.rf.x,y:0,z:S.rf.z,yaw:S.rf.yaw,fus:S.rf,mesh:S.rf.fopt,name:'Rubis se fundindo',sub:'Formação de fusão · vulneráveis!',r:1,top:3});
        if(S.rf&&S.rf.mode==='fused')E.push(fusEnt(S.rf));
        // rebeldes invadindo o salão
        if(S.raid)S.raid.reb.forEach(r=>{if(r.mode==='gone')return;const mo=gemOpt(r.caste,r.seed,{weapon:r.w});E.push({id:r.id,kind:'rebel',x:r.x,y:0,z:r.z,yaw:r.yaw,walk:r.mode!=='menace',run:r.mode!=='menace',speed:3,mesh:mo,name:'Rebelde',sub:'Invasora armada',r:.7,top:gemTop(r.caste,r.seed)});});
        // Console holográfico (abre o painel)
        E.push({id:'holo',kind:'holo',x:4.6,y:3.6,z:-3.2,yaw:-.5,holo:1,name:'Painel holográfico',sub:'Abrir ou fechar o painel',r:1.1,top:1.7,act:()=>{toggleDrawer();}});
        // Pontos do cenário
        E.push({id:'win',kind:'spot',x:-HALL.x+.3,y:11,z:(HALL.window.z0+HALL.window.z1)/2,name:'Janela do Palácio',sub:'O espaço · abrir o Mapa Estelar',r:5,top:0,act:()=>switchScreen('starmap')});
        E.push({id:'hangar',kind:'spot',x:HALL.x+1,y:6,z:(HALL.hangar.z0+HALL.hangar.z1)/2,name:'Hangar',sub:'Naves e Mapa Estelar',r:4.5,top:0,act:()=>switchScreen('starmap')});
        E.push({id:'gate',kind:'spot',x:0,y:7,z:HALL.zf+.5,name:'Portão do Palácio',sub:petition()?'Há uma visita no salão':'Nenhuma visita esperando',r:4,top:0,act:()=>gateTalk()});
        // Naves na plataforma do hangar (frota real no Homeworld)
        const fleet=(state.shipFleet||[]).filter(s=>s.planetId==='homeworld'&&s.status==='orbital');
        fleet.slice(0,3).forEach((s,i)=>E.push({id:'s:'+i,kind:'ship',x:HALL.x+6+i*4.5,y:2.2+i*.6,z:-28+(i%2?3.5:-3.5),yaw:Math.PI/2,name:s.name,sub:'Nave · '+(s.type||''),r:2.2,top:1,ship:1,act:()=>switchScreen('starmap')}));
        // Visitante da petição
        syncVisitor(E);
        galaEnts(E);S.ents=E;S.stamp=performance.now();
        // A Diamante governante mudou de cor: reconstrói o salão com a nova paleta.
        if(built&&rulerColor()!==C.key){built=false;}
    }
    function syncVisitor(E){if(S.gala)return;// durante o baile as petições esperam lá fora
        const p=petition(),key=p?(p.speaker||'')+'|'+(p.text||'').slice(0,40):null;
        if(key&&key!==S.petKey){S.petKey=key;S.visitor={state:'arriving',z:HALL.zf+1,caste:casteFromText(p.speaker),name:p.speaker||'Visitante',announced:false};}
        if(!key&&S.visitor&&S.visitor.state!=='leaving'){S.visitor.state='leaving';S.petKey=null;}
        const v=S.visitor;if(!v)return;
        E.push({id:'visitor',kind:'visitor',x:0,y:0,z:v.z,yaw:v.state==='leaving'?Math.PI:0,mesh:gemOpt(v.caste,v.name),name:v.name,sub:v.state==='waiting'?'Pede audiência':v.state==='leaving'?'Saindo':'Chegando',r:.8,top:gemTop(v.caste,v.name),walk:v.state!=='waiting',act:()=>audience()});
    }
    // ------------------------------------------------------------ Safiras e as suas Rubis
    const SAP_SLOTS=[[-.85,.75],[.85,.75],[-1.15,-.3],[1.15,-.3],[0,-1.15]];// lugares das Rubis em volta da Safira (x para o lado, z para a frente)
    function sapSlot(P,k,out){const [lx,lz]=SAP_SLOTS[k%5],c=Math.cos(P.yaw),s=Math.sin(P.yaw);return [P.x+lx*c+lz*s,P.z-lx*s+lz*c];}
    function sapSub(P){const n=P.rb.length;return P.mode==='vision'?'Esperando uma visão…':'Safira do Império · '+(n?n+' Rubi'+(n>1?'s':'')+' de guarda':'sem guarda');}
    const SAP_LINES=['Eu já vi isso acontecer… e também vi não acontecer.','Uma frota vai chegar. Ou não. As linhas ainda não se decidiram.','Minhas Rubis estarão aqui. Elas sempre estão.','A Diamante vai tomar uma decisão difícil hoje. Eu vi as duas versões.','Não se preocupe. Ainda não é a hora de se preocupar.','Alguém neste salão vai mudar de ideia. Não vou dizer quem.'];
    function sapTalk(P){say({who:'Safira',text:esc(SAP_LINES[Math.floor(Math.random()*SAP_LINES.length)])+(P.rb.length?'<small>'+P.rb.length+' Rubi'+(P.rb.length>1?'s':'')+' de guarda. Safiras do Império não lutam: dependem só da guarda.</small>':'<small>Está sem guarda: Safiras do Império não lutam.</small>'),btns:[['Fechar',closeDlg]]});}
    function stepSaph(dt){if(!S.saph)return;const now=performance.now()/1000,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),turn=(a,b,k)=>a+wrap(b-a)*Math.min(1,k);
        for(const id in S.saph){const P=S.saph[id];
            if(!FEAR.includes(P.mode)){const r=seesRebel(P.x,P.z,P.yaw)||frightNear(P);if(r)startFear(P,r,now);}
            if(FEAR.includes(P.mode)&&!fearStep(P,dt,now,2.6)){P.mode='walk';P.tx=null;}
            if(P.mode==='vision'){if(now>P.until){P.mode='walk';P.tx=null;}}
            if(P.mode==='walk'){if(P.tx==null){for(let k=0;k<8;k++){P.tx=-6+Math.random()*12;P.tz=-54+Math.random()*36;if(Math.hypot(P.tx-P.x,P.tz-P.z)>4)break;}}
                const dx=P.tx-P.x,dz=P.tz-P.z,d=Math.hypot(dx,dz);
                if(d<.3){if(Math.random()<.45){P.mode='vision';P.until=now+5+Math.random()*4;}P.tx=null;}
                else{const lag=P.rb.reduce((m,r,k)=>{const o=sapSlot(P,k);return Math.max(m,Math.hypot(o[0]-r.x,o[1]-r.z));},0),sp=.9*(lag>2.5?.4:1);// espera a guarda alcançar
                    P.yaw=turn(P.yaw,Math.atan2(dx,dz),dt*2.5);const f=Math.max(0,Math.cos(wrap(Math.atan2(dx,dz)-P.yaw)));P.x+=Math.sin(P.yaw)*sp*f*dt;P.z+=Math.cos(P.yaw)*sp*f*dt;}}
            P.rb.forEach((r,k)=>{const o=sapSlot(P,k),dx=o[0]-r.x,dz=o[1]-r.z,d=Math.hypot(dx,dz);
                if(d>.12){const sp=Math.min(d*2.5,d>2.5?3:1.4);r.x+=dx/d*Math.min(d,sp*dt);r.z+=dz/d*Math.min(d,sp*dt);r.walk=true;r.run=d>2.5;r.yaw=turn(r.yaw,Math.atan2(dx,dz),dt*6);}
                else{r.walk=false;r.run=false;const lk=SAP_SLOTS[k%5],out=P.mode==='vision'?P.yaw+Math.atan2(lk[0],lk[1]):P.yaw;r.yaw=turn(r.yaw,out,dt*3);}});// parada: viradas para fora, vigiando
            const e=S.ents.find(x=>x.id===id);if(e){const fl=P.mode==='flee';e.x=P.x;e.z=P.z;e.yaw=P.yaw;e.walk=P.mode==='walk'||fl;e.run=fl;e.speed=fl?2.6:.9;e.vision=P.mode==='vision';e.clip=e.vision?'vision':null;e.sub=fl?'Safira · fugindo para a guarda!':P.mode==='recoil'?'Safira · recuando':P.mode==='cower'?'Safira · protegida pela guarda':sapSub(P);}
            P.rb.forEach((r,k)=>{const g=S.ents.find(x=>x.id===id+':r'+k);if(g){g.x=r.x;g.z=r.z;g.yaw=r.yaw;g.walk=r.walk;g.run=r.run;g.speed=r.run?3:1.4;}});}}
    // ------------------------------------------------------------ Jades da Corte
    // lugares no salão: pares (i, i^1) dos dois lados, em duas colunas e várias filas
    function jadeSpot(i){const p=i>>1,sd=p%2?1:-1,k=p>>1,col=k%2,row=k>>1,x=sd*(6-col*2.5),z=-34-row*3.5-(col?2:0);return i%2?[x-sd*1.2,z-1.7]:[x,z];}
    const jadeFace=i=>{const [ax,az]=jadeSpot(i),[bx,bz]=jadeSpot(i^1);return Math.atan2(bx-ax,bz-az);};// cada par fica virado uma para a outra
    // tipos: primeiro as padrão (Cone, Estrela, Engrenagem), depois as coloridas; cada tipo tem uma saia só, para encaixar no baile
    const JADE_TYPES=[['cone','Jade Cone','cone'],['estrela','Jade Estrela','estrela'],['engrenagem','Jade Engrenagem','engrenagem'],['verde','Jade Verde','coluna'],['rosa','Jade Rosa','sino'],['ambar','Jade Âmbar','estrela'],['limao','Jade Limão','sino'],['celeste','Jade Celeste','estrela'],['lavanda','Jade Lavanda','sino'],['menta','Jade Menta','coluna'],['oliva','Jade Oliva','cone']];
    // os pares são distribuídos em rodízio entre os tipos; os grupos crescem primeiro (até 10, duas fileiras de 5) e só então entra um tipo novo
    function jadeKind(i,n){const K=Math.min(JADE_TYPES.length,Math.max(3,Math.ceil(n/10))),pairs=Math.ceil(n/2),p=i>>1,g=p%K;const [v,nm,sh]=JADE_TYPES[g];return {v,n:nm,shape:sh,g,K,pairs};}
    const jadeMesh=(i,n)=>{const K=jadeKind(i,n);return gemOpt('jade','jade'+i,{variant:K.v,shape:K.shape});};
    function jadeSub(P,Q,talk){const both=Q&&(Q.mode==='idle'||Q.mode==='chat')&&Math.hypot(Q.x-P.x,Q.z-P.z)<3;
        return P.mode==='walk'?(P.pair?'Jade · passeando com a amiga pelo salão':'Jade · passeando pelo salão'):both&&(P.mode==='idle'||P.mode==='chat')?(talk?'Jade · contando as novidades da Corte':'Jade · ouvindo a amiga, muito interessada'):'Jade · aristocrata da Corte';}
    // conversa: as duas da dupla se revezam falando (gesto gracioso com os braços) enquanto a outra escuta
    function jadeTalking(P,Q,i,now){if(!(P.mode==='idle'||P.mode==='chat')||!Q||!(Q.mode==='idle'||Q.mode==='chat')||Math.hypot(Q.x-P.x,Q.z-P.z)>3){P.tk=null;return false;}
        const p=i>>1,turn=Math.floor((now+p*1.7)/4.2)%2===(i&1);if(turn&&P.tk==null)P.tk=now;if(!turn)P.tk=null;return turn;}
    // destino de um passeio da dupla: outro canto do salão do mesmo lado (longe do tapete), e o deslocamento da parceira ao lado
    function jadeStroll(P){const sd=P.hx<0?-1:1,x=sd*(3.6+Math.random()*7.5),z=-12-Math.random()*40,a=Math.random()*Math.PI*2;return [x,z,Math.sin(a)*1.25,Math.cos(a)*1.25];}
    const JADE_LINES=['Que salão adorável hoje. Quase digno de mim.','Você reparou na minha saia? Claro que reparou.','Uma Jade nunca se apressa. As coisas é que se apressam até ela.','Ouvi dizer que uma Pérola derrubou um vaso. Que horror delicioso.','Ah, a Corte… tanta gente, tão pouca elegância.','Se a Diamante perguntar, eu estava aqui o tempo todo. Graciosamente.','Lutar? Querida, eu tenho Quartzos para isso.'];
    function jadeTalk(n){const nj=Object.keys(S.jades||{}).length,bl=S.ball;
        say({who:n,text:esc(bl?'Shh! Estamos no meio do baile, querida. Olhe as saias girando.':JADE_LINES[Math.floor(Math.random()*JADE_LINES.length)])+'<small>Aristocrata da Corte: leve, pomposa e nada interessada em lutar.'+(nj<2?' Para um baile são precisas ao menos duas Jades.':'')+'</small>',
            btns:(!bl&&!S.gala?[['Pedir um baile',()=>{closeDlg();startGala();}]]:[]).concat([['Fechar',closeDlg]])});}
    // ------------------------------------------------------------ Baile das Jades
    // As saias são engrenagens: em fila, cada Jade encosta a saia na da vizinha e gira no sentido contrário dela,
    // com os dentes (Estrela, Engrenagem) encaixados nos vãos.
    // Coreografia (cada tipo só com as suas, em duas fileiras de até 5), em ciclos de 6,8 s — o mesmo ciclo da pose 'ball':
    //  0–2,2 s  braços sobem com graça e as fileiras se afastam um pouco;
    //  2,2–4,2  braços descem e cada uma volta a encostar a saia na parceira da outra fileira;
    //  4,2–6,8  as fileiras rolam uma sobre a outra como engrenagens: a da frente anda para a direita delas (−x) e a de trás
    //           para a esquerda (+x), cada uma ocupando o lugar da anterior; na ponta direita a primeira da frente desce
    //           para a fileira de trás e na ponta esquerda a primeira de trás sobe para a frente — e o loop fecha.
    // Rolando sem escorregar, todas giram o mesmo ângulo (passo/raio); o passo é 3 dentes, então os dentes das duas
    // fileiras seguem encaixados entre si o tempo todo.
    const BALL_CYC=6.8,BALL_NC=6,ez=x=>x<0?0:x>1?1:x*x*(3-2*x);
    // os grupos se alinham diante do trono, no corredor central entre os estrados das Diamantes da Corte: 3 lado a lado na linha da frente e 3 na de trás
    const BALL_Z=-9.4,BALL_DX=4,BALL_DZ=4.2;
    function ballCen(g,K){const L=Math.floor(g/3),c=Math.min(3,K-3*L),j=g-3*L;return [(j-(c-1)/2)*BALL_DX,BALL_Z-L*BALL_DZ];}
    function jadeGear(i,n){const g=gemRig(jadeMesh(i,n));return (g&&g.rig.gear)||{Rp:.25,Rt:.26,n:0,off:0};}
    function startBall(){const all=Object.keys(S.jades||{}).sort((a,b)=>+a.split(':')[1]-+b.split(':')[1]),nj=all.length;if(nj<2||S.ball)return;
        const B=makeBall(all.map(id=>[id,+id.split(':')[1]]),nj,null);if(!B)return;S.ball=B;B.ids.forEach((id,k)=>{const P=S.jades[id],w=ballPos(k,0,0);P.mode='ball';P.tx=w[0];P.tz=w[1];P.pause=0;});}
    // monta o baile das Jades: L = [[id, índice da Jade]], cenFn(g,K) = centro do grupo (padrão: diante do trono); src = objetos com x,z,yaw
    function makeBall(L,nj,cenFn,src){
        const grp={};L.forEach(([id,i])=>{const g=jadeKind(i,nj).g;(grp[g]=grp[g]||[]).push([id,i]);});
        const GK=Object.keys(grp).filter(g=>grp[g].length>=2).sort((a,b)=>a-b),B={ids:[],gr:[],r0:[],groups:[],nj,stage:'gather',t0:performance.now()/1000,src};
        GK.forEach((g,gi)=>{const ids=grp[g].slice(0,10).map(x=>x[0]),G=jadeGear(grp[g][0][1],nj),p=Math.PI/4,n=ids.length,nA=Math.ceil(n/2);
            const R=G.n?G.Rp:G.Rt,d=G.n?2*G.Rp:2*G.Rt+.012,gs=G.n?3*G.Rp*p:2*G.Rt*1.05;
            // ângulo comum: com a parceira logo atrás (contato em −z), o encaixe pede 2y ≡ π−2·off−p/2 (mod p)
            let ys=0;if(G.n){const c=Math.PI-2*G.off-p/2;ys=c/2;ys-=Math.round(ys/(p/2))*(p/2);}
            const GR={n,nA,L:2*nA,R,d,gs,ys,g:+g};GR.cen=cenFn?cenFn(gi,GK.length,GR):ballCen(gi,GK.length);B.groups.push(GR);
            ids.forEach((id,k)=>{B.ids.push(id);B.gr.push(GR);B.r0.push(k<nA?k:nA+(k-nA));});});
        return B.ids.length?B:null;}
    // posição na esteira: r = lugar no loop (frente: da direita do salão +x para −x; trás: de −x para +x); sp = quanto se afastaram
    function ringXZ(G,r,sp){r=((r%G.L)+G.L)%G.L;const gs=G.gs*(1+.12*sp),h=G.d/2*(1+.6*sp),c=(G.nA-1)/2;
        return r<G.nA?[G.cen[0]+(c-r)*gs,G.cen[1]+h]:[G.cen[0]+(-c+(r-G.nA))*gs,G.cen[1]-h];}
    function ballPos(k,step,sp,B){B=B||S.ball;const G=B.gr[k],r=B.r0[k]+Math.floor(step),u=step-Math.floor(step),a=ringXZ(G,r,sp);if(!u)return a;
        const b=ringXZ(G,r+1,sp),rr=((r%G.L)+G.L)%G.L,x=a[0]+(b[0]-a[0])*u,z=a[1]+(b[1]-a[1])*u,bul=Math.sin(Math.PI*u)*G.gs*.55;
        // troca de fileira nas pontas: contorna por fora, num arco
        return rr===G.nA-1?[x-bul,z]:rr===G.L-1?[x+bul,z]:[x,z];}
    function stepBall(dt,now,B){B=B||S.ball;if(!B)return;const SRC=B.src||S.jades;const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),turn=(a,b,k)=>a+wrap(b-a)*Math.min(1,k),T=now-B.t0;
        if(B.ids.some(id=>!SRC[id])){if(B.src)B.done=true;else endBall();return;}
        const Ps=B.ids.map(id=>SRC[id]);
        if(B.stage==='gather'){let ok=true;Ps.forEach((P,k)=>{const w=ballPos(k,0,0,B),dx=w[0]-P.x,dz=w[1]-P.z,d=Math.hypot(dx,dz);
                if(d>.04){ok=false;P.walk=true;const st=Math.min(d,1.8*dt);P.yaw=turn(P.yaw,Math.atan2(dx,dz),dt*3);P.x+=dx/d*st;P.z+=dz/d*st;}else{P.walk=false;P.x=w[0];P.z=w[1];P.yaw=turn(P.yaw,0,dt*2);}});
            if(ok&&Ps.every(P=>Math.abs(wrap(P.yaw))<.05)||T>30){Ps.forEach((P,k)=>{const w=ballPos(k,0,0,B);P.x=w[0];P.z=w[1];P.walk=false;P.yaw=0;});B.stage='bow';B.t0=now;}}
        else if(B.stage==='bow'){if(T>3.1){B.stage='set';B.t0=now;}}
        else if(B.stage==='set'){const e=ez(T/1);Ps.forEach((P,i)=>{P.yaw=B.gr[i].ys*e;});if(T>=1){B.stage='chor';B.t0=now;}}
        else if(B.stage==='chor'){const c=Math.floor(T/BALL_CYC),Tc=T-c*BALL_CYC,sp=Tc<2.2?ez(Tc/1.5):Tc<4.2?1-ez((Tc-2.2)/1.6):0,u=Tc>4.2?ez((Tc-4.2)/2.6):0;
            if(c>=BALL_NC){Ps.forEach((P,i)=>{const w=ballPos(i,BALL_NC,0,B);P.x=w[0];P.z=w[1];});B.stage='bow2';B.t0=now;return;}
            Ps.forEach((P,i)=>{const G=B.gr[i],w=ballPos(i,c+u,sp,B);P.x=w[0];P.z=w[1];P.yaw=G.ys-(G.gs/G.R)*(c+u);});}
        else if(B.stage==='bow2'){if(T>3.1){if(B.src){B.stage='done';B.done=true;}else endBall();}}}
    function endBall(){const B=S.ball;S.ball=null;S.ballNext=performance.now()/1000+60+Math.random()*40;if(!B)return;
        B.ids.forEach(id=>{const P=S.jades[id];if(!P)return;P.mode='walk';P.back=true;P.tx=P.hx;P.tz=P.hz;P.pause=performance.now()/1000+.8+Math.random()*1.5;});}
    // ------------------------------------------------------------ Grande Baile da Corte
    // Pedido de baile → as convidadas chegam em procissão pelo tapete, saúdam o trono no losango da autoridade Diamante e a Diamante
    // aceita ou recusa a presença de cada uma: Jades (em duplas), Quartzos, Ágatas, Safiras (no meio das suas Rubis), Piropos, Hessonita,
    // Demantoide, Água-marinhas, Morganitas e Esmeraldas. As Pérolas (menos as das Diamantes) se alinham junto à parede, ao lado do portão.
    // Depois, as Diamantes convidadas: a Pérola de cada uma surge no portão e a anuncia; ela atravessa a passarela, saúda a Diamante e se
    // senta no seu trono (silhueta 2D até existir o modelo). Resolvidas todas (comparecendo ou faltando), o baile começa: à esquerda da passarela
    // as Operárias (Rubis, Quartzos, Ágatas), à direita as aristocratas, cada casta no seu grupo. As Jades fazem a dança das engrenagens;
    // as demais, o passo padrão (frente, direita, trás, esquerda), sempre com os braços no losango.
    const GALA={head:[0,-6.6],qd:2.9,gateZ:-61.5,doorZ:-60.2,spd:1.6,step:.42,cx:3.9,col:1.0,row:1.25,z0:-9.6,maxQ:16};
    const GALA_CATS=[// k, nome, lado (−1 esquerda = Operárias, +1 direita = aristocratas), chega em duplas
        ['jade','Jades',1,1],['quartz','Quartzos',-1,1],['agate','Ágatas',-1,1],['sapphire','Safira',1,0],['pyrope','Piropo',1,0],['hessonite','Hessonita',1,0],
        ['demantoid','Demantoide',1,0],['aquamarine','Água-marinhas',1,1],['morganite','Morganita',1,0],['emerald','Esmeraldas',1,1]];
    const GALA_CAP={quartz:12,agate:8,sapphire:6,pyrope:6,hessonite:4,demantoid:4,aquamarine:6,morganite:6,emerald:8,ruby:18,pearl:6};// limites do baile por casta (além das Jades, até 60)
    const GALA_LEFT=['ruby','quartz','agate'],GALA_RIGHT=['jade','sapphire','pyrope','hessonite','demantoid','aquamarine','morganite','emerald'];
    const GALA_ESC=[[-.95,.35],[.95,.35],[-.95,-.7],[.95,-.7],[0,-1.15]],GALA_HIDE=/^(jd|sp|py|mg|aq|of|d):/;
    const GALA_LINES={jade:['Ó Diamante radiante! O nosso baile só brilha porque a senhora brilha primeiro.','Viemos em dupla, Diamante: uma Jade sozinha não daria conta de tanta admiração.','Que honra pisar no seu salão! As nossas saias vão girar em sua homenagem.','Diamante, a senhora está deslumbrante. Nós estamos apenas… muito bem.'],
        quartz:['Quartzos do Homeworld, às ordens da Diamante! Dançaremos como marchamos: com disciplina!','Pela Diamante! Nunca dançamos, mas aprendemos rápido.'],
        agate:['As Ágatas se apresentam, Diamante. A ordem no salão está garantida, e o compasso também.','Viemos assegurar que ninguém erre o passo, Diamante.'],
        sapphire:['Eu já sabia que a senhora me convidaria, Diamante. Esta noite será lembrada.','As minhas Rubis e eu saudamos a Diamante. O futuro diz que dançaremos bem.'],
        pyrope:['A Piropo e a sua guarda saúdam a Diamante! Nenhum leque abana mais alto que a sua glória.'],
        hessonite:['A Hessonita se apresenta, Diamante. Os exércitos esperam; esta noite, a pista de dança também.'],
        demantoid:['Demantoide, Supervisora Científica. Calculei: este será o baile mais elegante do século, Diamante.'],
        aquamarine:['Água-marinhas, Diamante! Viemos voando só para vê-la de perto.'],
        morganite:['A Morganita saúda a Diamante. Projetei cada passo desta noite, e todos levam à senhora.'],
        emerald:['As Esmeraldas saúdam a Diamante. As naves ficaram lá fora, mas o nosso brilho veio inteiro.']};
    const gpick=L=>L[Math.floor(Math.random()*L.length)];
    function galaCandidates(){let ms=[];try{ms=(state.matriarchs||[]).slice(0,DIAMOND_SLOTS.length);}catch(e){}return ms;}
    function galaPresentIds(){try{const T=window.GempireAristocracy&&GempireAristocracy._trial;return new Set((T&&T.presentDiamonds?T.presentDiamonds():state.matriarchs||[]).map(m=>m.id));}catch(e){return new Set();}}
    // pedido de baile: escolher as Diamantes convidadas (se houver), depois começa a chegada
    function startGala(){if(S.gala||S.raid)return false;if(S.ball)endBall();const ms=galaCandidates();
        if(!ms.length){galaBegin([]);return true;}
        say({who:pearlName()||'Arauto do Palácio',wide:1,text:'Um baile na Corte! Quais Diamantes a senhora deseja convidar?<div class="r3-gala-inv" style="display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:8px">'+ms.map(m=>'<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-gid="'+esc(String(m.id))+'" checked><span style="color:'+esc(m.colorHex||'#e2e8f0')+'">◆</span> '+esc(m.name||'Diamante')+'</label>').join('')+'</div><small>As Diamantes que governam longe podem não comparecer.</small>',
            btns:[['Começar o baile',()=>{const ids=[...document.querySelectorAll('.r3-gala-inv input:checked')].map(x=>x.dataset.gid);closeDlg();galaBegin(ms.filter(m=>ids.includes(String(m.id))));}],['Cancelar',closeDlg]]});return true;}
    function galaBegin(invited){if(S.gala||S.raid)return;rebuild();const cz=homeCensus(),A={},groups=[],door=[];let n=0;const now=performance.now()/1000;
        const mk=o=>{const id='a'+(n++);return A[id]=Object.assign({id,x:0,z:0,yaw:0,walk:false,run:false,hidden:false,dA:0,dT:0,clip:null,tx:null,tz:null},o);};
        const ent=id=>S.ents.find(e=>e.id===id);
        const res=(eid,caste,o)=>{const e=ent(eid);if(!e||!e.mesh)return null;return mk(Object.assign({res:eid,caste,x:e.x,z:e.z,yaw:e.yaw||0,sx:e.x,sz:e.z,syaw:e.yaw||0,opt:e.mesh,name:e.name},o));};
        const guest=(caste,seed,o)=>mk(Object.assign({guest:true,caste,x:(Math.random()-.5)*1.6,z:GALA.gateZ,yaw:0,hidden:true,opt:gemOpt(caste,seed,{weapon:'nenhuma'}),name:casteLabel(caste)},o));
        const pairUp=(cat,list)=>{for(let i=0;i<list.length;i+=2){const mem=list.slice(i,i+2).filter(Boolean);if(mem.length)groups.push({cat,mem,esc:[],name:mem.length>1?GALA_CATS.find(c=>c[0]===cat)[1]:mem[0].name});}};
        const lady=(cat,eid)=>{const L=res(eid,cat);if(!L)return;const es=[];for(let k=0;k<5;k++){const r=res(eid+':r'+k,'ruby');if(r)es.push(r);}groups.push({cat,mem:[L],esc:es,name:L.name});};
        // Jades: todas as do salão (até 60, em até 6 tipos de 10); entram em duplas só para a apresentação, saindo do seu lugar no salão
        const nj=Object.keys(S.jades||{}).length;pairUp('jade',Object.keys(S.jades||{}).map(k=>+k.split(':')[1]).sort((a,b)=>a-b).slice(0,60).map(i=>res('jd:'+i,'jade',{jade:i})).filter(Boolean));
        // as que moram no salão vêm primeiro; as demais do censo do Homeworld chegam de fora pelo portão (até o limite de cada casta);
        // cada dama convidada de fora traz a sua guarda de Rubis, enquanto houver Rubis livres
        const cnt=k=>Math.max(0,Math.floor(Number(cz[k])||0)),want=k=>Math.min(GALA_CAP[k],cnt(k)),nOf=c=>groups.filter(g=>g.cat===c).reduce((a,g)=>a+g.mem.length,0);
        let rubyPool=Math.max(0,Math.min(GALA_CAP.ruby,cnt('ruby')-[S.saph,S.pyros,S.morgs,S.offs].reduce((a,Gr)=>a+Object.values(Gr||{}).reduce((b,Q)=>b+(Q.rb?Q.rb.length:0),0),0)));
        const gLady=(cat,nEsc)=>{const k=nOf(cat),L=guest(cat,'gala_'+cat+k),es=[];for(let j=0;j<nEsc&&rubyPool>0;j++,rubyPool--)es.push(guest('ruby','gala_r_'+cat+k+'_'+j));groups.push({cat,mem:[L],esc:es,name:L.name});};
        const gPairs=cat=>{const n=Math.max(0,want(cat)-nOf(cat));pairUp(cat,Array.from({length:n},(_,k)=>guest(cat,'gala_'+cat+k)));};
        const gLadies=(cat,ne)=>{while(nOf(cat)<want(cat))gLady(cat,ne);};
        gPairs('quartz');gPairs('agate');
        Object.keys(S.saph||{}).forEach(id=>lady('sapphire',id));gLadies('sapphire',3);
        Object.keys(S.pyros||{}).forEach(id=>lady('pyrope',id));gLadies('pyrope',2);
        if(S.offs&&S.offs.hs)lady('hessonite','of:hs');gLadies('hessonite',2);
        if(S.offs&&S.offs.dm)lady('demantoid','of:dm');gLadies('demantoid',2);
        pairUp('aquamarine',Object.keys(S.aquas||{}).map(id=>res(id,'aquamarine')).filter(Boolean));gPairs('aquamarine');
        if(S.offs&&S.offs.mg)lady('morganite','of:mg');Object.keys(S.morgs||{}).forEach(id=>lady('morganite',id));gLadies('morganite',2);
        gPairs('emerald');
        // Pérolas das supervisoras e outras Pérolas do Homeworld: junto à parede, ao lado do portão
        Object.keys(S.offs||{}).forEach(k=>{const p=res('of:'+k+':p','pearl');if(p)door.push(p);});
        const np=Math.min(GALA_CAP.pearl,Math.max(0,Math.floor(Number(cz.pearl)||0)-(window.GempirePearl&&GempirePearl.has()?1:0)));for(let k=0;k<np;k++)door.push(guest('pearl','gala_p'+k,{opt:gemOpt('pearl','gala_p'+k)}));
        door.forEach((p,k)=>{const sd=k%2?1:-1,j=k>>1;p.tx=sd*(3.4+j*.95);p.tz=GALA.doorZ;p.fy=0;p.door=true;p.hidden=false;});
        if(!groups.length&&!invited.length){say({who:pearlName()||'Arauto do Palácio',text:'Não há gems no Homeworld para um baile ainda.',btns:[['Fechar',closeDlg]]});return;}
        groups.forEach((g,i)=>{g.i=i;g.st='wait';g.lines=GALA_LINES[g.cat]||['Saudações, Diamante!'];});
        const pres=galaPresentIds(),dia=invited.map(m=>({m,slot:Math.max(0,(state.matriarchs||[]).indexOf(m)),come:pres.has(m.id)||Math.random()<.55}));
        S.gala={A,groups,door,dia,nj,stage:'proc',t0:now,auto:false,blocks:galaLayout(groups)};
        if(S.ball)endBall();rebuild();
        say({who:pearlName()||'Arauto do Palácio',text:'As convidadas estão chegando, Diamante! Cada uma vai se apresentar diante do trono; a senhora aceita ou recusa a presença dela no baile.',btns:[['Ver a chegada',closeDlg]]});}
    // blocos de dança: um por casta (as Jades, um por tipo), em fileiras dos dois lados da passarela, a partir do trono
    function galaLayout(groups){const cnt={},jt={};groups.forEach(g=>{g.mem.concat(g.esc).forEach(a=>{const k=a.caste;cnt[k]=(cnt[k]||0)+1;if(k==='jade'){const t=jadeKind(a.jade,S.gala?S.gala.nj:Object.keys(S.jades||{}).length).g;jt[t]=(jt[t]||0)+1;}});});
        const B={},put=(side,keys)=>{let z=GALA.z0;keys.forEach(k=>{if(k==='jade'){Object.keys(jt).sort((a,b)=>a-b).forEach(t=>{B['jade'+t]={side,cx:side*GALA.cx,cz:z-.7,n:jt[t],jade:true};z-=3.2;});return;}
            const c=cnt[k]||0;if(!c)return;const cols=Math.min(z>-21?4:6,c),rows=Math.ceil(c/cols);B[k]={side,cx:side*(2.4+(cols-1)/2*GALA.col),z0:z,cols,n:c,used:0};z-=rows*GALA.row+.9;});};
        put(-1,GALA_LEFT);put(1,GALA_RIGHT);return B;}
    function galaSlot(a){const G=S.gala,bk=a.caste==='jade'?G.blocks['jade'+jadeKind(a.jade,G.nj).g]:G.blocks[a.caste];if(!bk)return [a.sx||0,a.sz||-20];
        if(bk.jade){bk.used=(bk.used||0)+1;const k=bk.used-1,nA=Math.ceil(bk.n/2),r=k%nA,f=k<nA?1:-1;return [bk.cx+(r-(nA-1)/2)*.62,bk.cz+f*.45];}
        const k=bk.used++,c=k%bk.cols,r=Math.floor(k/bk.cols);return [bk.cx+(c-(bk.cols-1)/2)*GALA.col,bk.z0-r*GALA.row];}
    // um passo de caminhada; devolve true ao chegar
    function gMove(a,dt){if(a.tx==null)return true;const dx=a.tx-a.x,dz=a.tz-a.z,d=Math.hypot(dx,dz);
        if(d<.05){a.x=a.tx;a.z=a.tz;a.walk=false;a.run=false;a.yaw=turnA(a.yaw,a.fy==null?0:a.fy,dt*3);return true;}
        const far=d>6&&!a.big,v=(a.sp||GALA.spd)*(far?1.9:1);a.walk=true;a.run=far;a.v=v;const st=Math.min(d,v*dt);a.x+=dx/d*st;a.z+=dz/d*st;a.yaw=turnA(a.yaw,Math.atan2(dx,dz),dt*6);return false;}
    const gMem=g=>g.mem.concat(g.esc);
    function galaPlace(g,ax,az){g.mem.forEach((a,k)=>{const ox=g.mem.length>1?(k?.6:-.6):0;a.tx=ax+ox;a.tz=az;a.fy=0;});g.esc.forEach((a,k)=>{const o=GALA_ESC[k%5];a.tx=ax+o[0];a.tz=az+o[1];a.fy=0;});}
    function galaAsk(g){const G=S.gala;g.st='ask';g.asked=performance.now()/1000;if(G.auto){g.autoAt=g.asked+1.1;return;}
        const who=g.mem.length>1?g.name+' · '+g.mem.map(a=>a.name).join(' e '):g.name;
        g.dlg={who:esc(who),text:esc(gpick(g.lines))+'<small>Aceitar a presença '+(g.mem.length>1?'delas':'dela')+(g.esc.length?' e da sua guarda':'')+' no baile?</small>',
            btns:[['Aceitar',()=>galaDecide(g,true)],['Recusar',()=>galaDecide(g,false)],['Aceitar todas',()=>{G.auto=true;galaDecide(g,true);}]]};say(g.dlg);}
    function galaDecide(g,ok){const G=S.gala;if(!G||g.st!=='ask')return;if(S.dlg===g.dlg)closeDlg();g.st=ok?'acc':'ref';
        gMem(g).forEach(a=>{a.dT=0;if(ok){const s=galaSlot(a);a.tx=s[0];a.tz=s[1];a.fy=0;a.acc=true;}else galaLeave(a);});}
    function galaLeave(a){a.acc=false;a.fy=null;if(a.guest||a.dia||a.dpearl){a.tx=(a.x<0?-1:1)*.9;a.tz=GALA.gateZ;a.leaving=true;}else{a.tx=a.sx;a.tz=a.sz;a.fy=a.syaw;}}
    function galaSay(o,ms){say(o);if(ms)setTimeout(()=>{if(S.dlg===o)closeDlg();},ms);}
    // silhueta 2D da Diamante (recorte plano em pé ou sentada no trono), sempre virada para a câmera
    function silMesh(hex,seated){const K='sil|'+hex+'|'+(seated?1:0);let m=meshCache.get(K);if(m)return m;
        const h=hex.replace('#',''),c=[0,2,4].map(i=>parseInt(h.substr(i,2),16)/255||.9),dk=c.map(v=>v*.72),hair=c.map(v=>v*.86),gem=c.map(v=>Math.min(1,v*.5+.55)),D=[];
        const tri=(a,b,cc,col,e,z)=>{[[a,b,cc,1],[a,cc,b,-1]].forEach(([p,q,r,sg])=>{[p,q,r].forEach(v=>D.push(v[0],v[1],z,0,0,sg,col[0],col[1],col[2],e));});};
        const poly=(P,col,e,z)=>{for(let i=1;i<P.length-1;i++)tri(P[0],P[i],P[i+1],col,e,z||0);};
        const ell=(cx,cy,rx,ry,col,e,z)=>{const P=[];for(let i=0;i<24;i++){const a=i/24*Math.PI*2;P.push([cx+Math.cos(a)*rx,cy+Math.sin(a)*ry]);}poly(P,col,e,z);};
        const dy=seated?-1.25:0;
        if(seated){poly([[-1.55,0],[1.55,0],[1.55,4.7],[-1.55,4.7]],[.3,.3,.38],.02,-.03);poly([[-1.55,4.7],[1.55,4.7],[0,5.9]],[.36,.36,.44],.04,-.03);
            poly([[-1.25,0],[1.25,0],[1.05,1.45],[-1.05,1.45]],c,.22);poly([[-1.08,1.2],[1.08,1.2],[1.0,1.7],[-1.0,1.7]],dk,.22,.005);}
        else poly([[-1.25,0],[1.25,0],[.5,2.55],[-.5,2.55]],c,.22);
        poly([[-.44,2.45+dy],[.44,2.45+dy],[.6,3.85+dy],[-.6,3.85+dy]],c,.24,.004);
        [-1,1].forEach(s=>{poly([[s*.8,3.82+dy],[s*1.08,3.68+dy],[s*.9,2.45+dy],[s*.66,2.55+dy]],dk,.2,.002);ell(s*.8,3.86+dy,.44,.3,c,.24,.006);});
        poly([[-.13,3.78+dy],[.13,3.78+dy],[.13,4.18+dy],[-.13,4.18+dy]],dk,.2,.003);ell(0,4.78+dy,.64,.64,hair,.2,-.01);ell(0,4.47+dy,.3,.36,c,.24,.008);
        poly([[0,3.58+dy],[.13,3.36+dy],[0,3.14+dy],[-.13,3.36+dy]],gem,.9,.012);
        m=upload(D);meshCache.set(K,m);return m;}
    // diamantes: a Pérola surge no portão e anuncia; a Diamante atravessa a passarela, saúda e se senta no seu trono
    function galaDiaStep(dt,now){const G=S.gala,d=G.dia.find(x=>!x.done);if(!d){G.stage='arrange';G.t0=now;return;}
        if(!d.st){d.st='pearl';d.p=galaActor({dpearl:true,caste:'pearl',opt:gemOpt('pearl','dpearl_'+d.m.id,{color:d.m.colorHex||'#e2e8f0'}),name:'Pérola de '+(d.m.name||'Diamante'),x:0,z:GALA.gateZ,tx:0,tz:-55.5,fy:0});}
        const P=d.p;
        if(d.st==='pearl'&&gMove(P,dt)&&Math.abs(wrapA(P.yaw))<.1){d.st='ann';const nm=esc(d.m.name||'Diamante');d.dlg={who:esc(P.name),text:d.come?'Apresento a senhora '+nm+'! A '+nm+' chega para o baile da Corte.':'A '+nm+' envia os seus cumprimentos, Diamante, e lamenta não poder comparecer ao baile.',btns:[['Continuar',()=>{if(S.dlg===d.dlg)closeDlg();d.go=1;}]]};galaSay(d.dlg,0);d.t=now;}
        else if(d.st==='ann'&&(d.go||now-d.t>(G.auto?2.6:9))){if(S.dlg===d.dlg)closeDlg();if(d.come){d.st='walk';d.D=galaActor({dia:true,m:d.m,opt:diaOpt(d.m,false),big:true,sp:3,name:d.m.name||'Diamante',x:0,z:GALA.gateZ,tx:0,tz:-10.5,fy:0});P.big=true;P.sp=3;P.tx=1.6;P.tz=-12.5;}else{d.st='out';galaLeave(P);P.dpearl=true;}}
        else if(d.st==='walk'){gMove(P,dt);if(gMove(d.D,dt)){d.st='salute';d.t=now;d.D.clip='bow';d.D.ph=-(now%3);galaSay({who:esc(d.D.name),text:'Saúdo a Diamante. Que o seu baile seja digno do seu trono.',btns:[]},2400);}}
        else if(d.st==='salute'&&now-d.t>2.5){d.st='seat';d.D.clip=null;const [sx,sz]=DIAMOND_SLOTS[d.slot]||DIAMOND_SLOTS[0];d.D.tx=sx;d.D.tz=sz;P.tx=sx+(sx<0?1.9:-1.9);P.tz=sz+.6;P.fy=0;}
        else if(d.st==='seat'){gMove(P,dt);if(gMove(d.D,dt)){d.D.opt=diaOpt(d.m,true);d.D.y=.55;d.done=true;}}
        else if(d.st==='out'){if(gMove(P,dt)){P.hidden=true;P.gone=true;d.done=true;}}}
    function galaActor(o){const G=S.gala,id='a'+Object.keys(G.A).length+'_'+Math.floor(Math.random()*1e4);G.A[id]=Object.assign({id,x:0,z:0,yaw:0,walk:false,run:false,hidden:false,dA:0,dT:0},o);rebuild();return G.A[id];}
    function stepGala(dt){const G=S.gala;if(!G)return;dt*=S.gTS||1;const now=performance.now()/1000,T=now-G.t0,A=G.A;
        if(G.stage==='proc'){const und=G.groups.filter(g=>g.st==='wait'||g.st==='ask');
            und.forEach((g,p)=>{if(p>GALA.maxQ){gMem(g).forEach(a=>{if(!a.guest)a.tx=null;});return;}galaPlace(g,GALA.head[0],GALA.head[1]-p*GALA.qd);gMem(g).forEach(a=>{a.hidden=false;});});
            const h=und[0];if(h&&h.st==='wait'&&gMem(h).every(a=>Math.hypot(a.tx-a.x,a.tz-a.z)<.08&&Math.abs(wrapA(a.yaw))<.15)){if(!h.sal)h.sal=now;gMem(h).forEach(a=>a.dT=1);if(now-h.sal>.9)galaAsk(h);}
            if(h&&h.st==='ask'){if(h.autoAt&&now>h.autoAt)galaDecide(h,true);else if(!G.auto&&!S.dlg&&now-h.asked>1)say(h.dlg);}
            if(!und.length){G.stage=G.dia.length?'dia':'arrange';G.t0=now;}}
        else if(G.stage==='dia')galaDiaStep(dt,now);
        else if(G.stage==='arrange'){const acc=Object.values(A).filter(a=>a.acc);
            if(acc.every(a=>a.tx==null||Math.hypot(a.tx-a.x,a.tz-a.z)<.08)||T>40){
                const jl=acc.filter(a=>a.caste==='jade').map(a=>[a.id,a.jade]);G.jb=jl.length>=2?makeBall(jl,G.nj,(gi,K,GR)=>{const bk=G.blocks['jade'+GR.g];return bk?[bk.cx,bk.cz]:[GALA.cx,GALA.z0];},A):null;
                const inB=new Set(G.jb?G.jb.ids:[]);acc.forEach(a=>{a.inB=inB.has(a.id);a.bx=a.x;a.bz=a.z;a.fy=0;});G.stage='dance';G.t0=now;
                galaSay({who:pearlName()||'Arauto do Palácio',text:'Que comece o baile!',btns:[]},2200);}}
        else if(G.stage==='dance'){const JB=G.jb;if(JB)stepBall(dt,now,JB);
            const st=JB?JB.stage:T<3.1?'bow':T<4.1?'set':T<4.1+BALL_NC*BALL_CYC?'chor':T<7.2+BALL_NC*BALL_CYC?'bow2':'done',t0=JB?JB.t0:G.t0+(st==='set'?3.1:st==='chor'?4.1:st==='bow2'?4.1+BALL_NC*BALL_CYC:0),Tc=now-t0;
            Object.values(A).forEach(a=>{if(!a.acc||a.inB)return;a.dT=1;if(st==='chor'){const c=Tc%BALL_CYC,s=Math.floor(c/1.7),u=c-s*1.7,pr=ez(Math.min(1,u/1.05)),L=GALA.step,D=[[0,L],[-L,0],[0,-L],[L,0]];let ox=0,oz=0;for(let j=0;j<s;j++){ox+=D[j][0];oz+=D[j][1];}ox+=D[s][0]*pr;oz+=D[s][1]*pr;a.x=a.bx+ox;a.z=a.bz+oz;a.walk=u<1.05;a.v=.5;a.yaw=turnA(a.yaw,0,dt*4);}else{const k=Math.min(1,dt*4);a.x+=(a.bx-a.x)*k;a.z+=(a.bz-a.z)*k;a.walk=false;a.yaw=turnA(a.yaw,0,dt*3);}});
            if(st==='done'||(JB&&JB.done)){G.stage='farewell';G.t0=now;galaSay({who:pearlName()||'Arauto do Palácio',text:'O baile terminou! As convidadas se despedem da Diamante.',btns:[]},3000);
                Object.values(A).forEach(a=>{a.dT=0;if(a.dia){a.opt=diaOpt(a.m,false);a.y=0;a.big=true;}if(a.acc||a.door||a.dia||a.dpearl)galaLeave(a);});}}
        else if(G.stage==='farewell'){if(T>2)Object.values(A).forEach(a=>{if(a.gone)return;if(gMove(a,dt)&&a.leaving){a.hidden=true;a.gone=true;}});if(Object.values(A).every(a=>a.gone||a.tx==null||Math.hypot(a.tx-a.x,a.tz-a.z)<.08)||T>60){endGala();return;}}
        if(G.stage!=='farewell'&&G.stage!=='dance')Object.values(A).forEach(a=>{if(a.gone||(G.stage==='dia'&&(a.dia||a.dpearl)))return;if(gMove(a,dt)&&a.leaving){a.hidden=true;a.gone=true;}});
        if(G.stage==='dance')Object.values(A).forEach(a=>{if(!a.acc&&!a.gone&&gMove(a,dt)&&a.leaving){a.hidden=true;a.gone=true;}});
        // braços no losango: sobe/desce suave; sincroniza as entidades
        const JB=G.stage==='dance'&&G.jb;Object.values(A).forEach(a=>{a.dA+=(a.dT-a.dA)*Math.min(1,dt*4);const e=S.ents.find(x=>x.id==='ga:'+a.id);if(!e)return;
            e.x=a.x;e.z=a.z;e.y=a.y||0;e.hide=!!(a.hidden||a.gone);e.walk=a.walk;e.run=a.run;e.speed=a.walk?(a.v||GALA.spd):1;e.dArms=a.inB?0:a.dA;
            if(a.sil){const ey=S.eye;e.yaw=Math.atan2(ey[0]-a.x,ey[2]-a.z);e.sil=a.sil;}else e.yaw=a.yaw;
            if(a.inB&&JB){const s=JB.stage;e.clip=s==='bow'||s==='bow2'?'bow':s==='chor'?'ball':s==='set'?'dance':null;e.phase=s==='bow'||s==='bow2'||s==='chor'?-JB.t0:0;}else{e.clip=a.clip||null;e.phase=a.ph||0;}});}
    function galaEnts(E){const G=S.gala;if(!G)return;E.forEach(e=>{if(GALA_HIDE.test(e.id))e.hide=true;});
        Object.values(G.A).forEach(a=>{const e={id:'ga:'+a.id,kind:'gala',x:a.x,y:a.y||0,z:a.z,yaw:a.yaw,walk:a.walk,run:a.run,speed:a.v||GALA.spd,hide:!!(a.hidden||a.gone),dArms:a.dA,name:a.name,sub:a.dia?'Diamante convidada':a.door?'Pérola · aguardando junto ao portão':a.acc?'No baile da Corte':'Convidada do baile',r:a.dia?1.4:.6,top:a.dia?6:gemTop(a.caste||'quartz',a.opt?a.opt.seed:'x'),clip:a.clip||undefined,phase:a.ph||0};
            if(a.sil){e.sil=a.sil;e.top=6;}else e.mesh=a.opt;E.push(e);});}
    function endGala(abort){const G=S.gala;S.gala=null;if(G&&G.jb)G.jb=null;if(S.dlg&&!abort)closeDlg();rebuild();}
    // ------------------------------------------------------------ ataque rebelde no salão
    // Rebeldes armadas entram pelo portão, avançam e ameaçam; a guarda se vira para elas e, passado o tempo, elas recuam e somem.
    // As aristocratas (Jades e Safiras) reagem ao que VEEM: ao avistar uma rebelde (ou perceber uma vizinha apavorada),
    // recuam, depois fogem para trás da guarda mais próxima; sem rebelde à vista por alguns segundos, voltam ao seu lugar.
    const RAID_GEMS=[['quartz','r_espada'],['demantoid','r_canhao'],['nephrite','r_arco'],['jasper','r_lanca'],['amethyst','r_machado'],['ruby','r_maca'],['peridot','r_martelo'],['jade','r_espada'],['jade','r_lanca'],['quartz','r_escudo'],['agate','r_maca'],['bismuth','b_martelo'],['bismuth','b_machado'],['bismuth','b_maca'],['bismuth','b_barricada'],['aquamarine','r_arco'],['aquamarine','r_espada'],['morganite','r_lanca'],['morganite','r_espada'],['morganite','r_arco'],['pyrope','r_espada'],['pyrope','r_lanca'],['pyrope','r_arco']];
    const FEAR=['recoil','flee','cower'];
    function startRaid(o){o=o||{};const now=performance.now()/1000;if(S.raid)return false;if(S.gala)endGala(true);const n=o.n||3+Math.floor(Math.random()*3),seed=Math.floor(Math.random()*1e6);
        S.raid={t0:now,until:now+(o.dur||22),reb:[]};S.fcnt={};
        for(let k=0;k<n;k++){const [c,w]=RAID_GEMS[(seed+k)%RAID_GEMS.length],x=(k-(n-1)/2)*1.6;S.raid.reb.push({id:'rb:'+k,caste:c,w,seed:'reb'+seed+'_'+k,x,z:HALL.zf+.5,yaw:0,tx:x*1.5+(Math.random()-.5),tz:-50+Math.random()*4,mode:'enter',next:now+4+Math.random()*3});}
        S.stamp=0;return true;}
    const wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a)),turnA=(a,b,k)=>a+wrapA(b-a)*Math.min(1,k);
    // rebelde à vista: perto (ouve) ou dentro do campo de visão, até 22 m
    function seesRebel(x,z,yaw){const R=S.raid;if(!R)return null;let best=null,bd=1e9;for(const r of R.reb){if(r.mode==='gone')continue;const dx=r.x-x,dz=r.z-z,d=Math.hypot(dx,dz);if(d>22)continue;if(d<6||Math.abs(wrapA(Math.atan2(dx,dz)-yaw))<1.75){if(d<bd){bd=d;best=r;}}}return best;}
    // pânico contagia: uma vizinha (até 5 m) recuando ou fugindo
    function frightNear(P){const L=[].concat(Object.values(S.jades||{}),Object.values(S.saph||{}),Object.values(S.morgs||{}),Object.values(S.pyros||{}));for(const Q of L){if(Q===P||!Q.thr||(Q.mode!=='recoil'&&Q.mode!=='flee'))continue;if(Math.hypot(Q.x-P.x,Q.z-P.z)<5)return {x:Q.thr[0],z:Q.thr[1]};}return null;}
    function startFear(P,r,now){P.mode='recoil';P.thr=[r.x,r.z];P.seen=now;P.until=now+.6+Math.random()*.6;}
    // a guarda parada mais próxima que não esteja mais perto da ameaça do que a própria aristocrata; lugar em fileiras atrás dela
    function fleeSpot(P,A){const G=S.ents.filter(e=>e.kind==='guard'&&e.id!=='patrol'&&!e.walk),dA=Math.hypot(P.x-A[0],P.z-A[1]);let g=null,bs=1e9;
        G.forEach(e=>{const d=Math.hypot(e.x-P.x,e.z-P.z),sc=d+2.5*Math.max(0,dA-Math.hypot(e.x-A[0],e.z-A[1]));if(sc<bs){bs=sc;g=e;}});
        const gx=g?g.x:0,gz=g?g.z:1.5,key=g?g.id:'throne';S.fcnt=S.fcnt||{};const k=S.fcnt[key]=(S.fcnt[key]||0)+1,row=Math.floor((k-1)/5),col=(k-1)%5-2;
        let ux=gx-A[0],uz=gz-A[1];const l=Math.hypot(ux,uz)||1;ux/=l;uz/=l;const back=1.2+row*.95,side=col*.85+(row%2?.42:0);
        return [Math.max(-HALL.x+1,Math.min(HALL.x-1,gx+ux*back-uz*side)),Math.max(HALL.zf+1,Math.min(HALL.zb-1,gz+uz*back+ux*side))];}
    // um passo do medo; devolve false quando a aristocrata se acalmou (sem rebelde à vista há 4 s)
    function fearStep(P,dt,now,sp){const r=seesRebel(P.x,P.z,P.yaw);if(r){P.thr=[r.x,r.z];P.seen=now;}const ty=Math.atan2(P.thr[0]-P.x,P.thr[1]-P.z),cl=(v,a,b)=>Math.max(a,Math.min(b,v));
        if(P.mode==='recoil'){P.yaw=turnA(P.yaw,ty,dt*5);P.x=cl(P.x-Math.sin(ty)*.9*dt,-HALL.x+1,HALL.x-1);P.z=cl(P.z-Math.cos(ty)*.9*dt,HALL.zf+1,HALL.zb-1);if(now>P.until){const w=fleeSpot(P,P.thr);P.tx=w[0];P.tz=w[1];P.mode='flee';}}
        else if(P.mode==='flee'){const dx=P.tx-P.x,dz=P.tz-P.z,d=Math.hypot(dx,dz);if(d<.2)P.mode='cower';else{P.yaw=turnA(P.yaw,Math.atan2(dx,dz),dt*6);const f=Math.max(0,Math.cos(wrapA(Math.atan2(dx,dz)-P.yaw))),v=Math.min(sp,d*4);P.x+=Math.sin(P.yaw)*v*f*dt;P.z+=Math.cos(P.yaw)*v*f*dt;}}
        else{P.yaw=turnA(P.yaw,ty,dt*2.5);if(now-(P.seen||0)>4)return false;}
        return true;}
    function stepRaid(dt){const R=S.raid;if(!R)return;const now=performance.now()/1000;
        R.reb.forEach(r=>{if(r.mode==='gone')return;const go=(sp)=>{const dx=r.tx-r.x,dz=r.tz-r.z,d=Math.hypot(dx,dz);if(d<.25)return true;r.yaw=turnA(r.yaw,Math.atan2(dx,dz),dt*6);r.x+=dx/d*Math.min(d,sp*dt);r.z+=dz/d*Math.min(d,sp*dt);return false;};
            if(r.mode==='enter'){if(go(3))r.mode='menace';}
            else if(r.mode==='menace'){r.yaw=turnA(r.yaw,0,dt*3);if(now>r.next){const rg=gemRig(gemOpt(r.caste,r.seed,{weapon:r.w})),CY=((rg&&rg.rig.clips)||['attack']).filter(c=>!['idle','walk','run','hurt','hurtHeavy','bound','clash','stun','dodge','metalpull','flinch','flinchHeavy','screen','salute'].includes(c));
                    S.atk=S.atk||{};S.atkC=S.atkC||{};S.atkC[r.id]=CY[Math.floor(Math.random()*CY.length)]||'attack';S.atk[r.id]=now;r.next=now+3+Math.random()*3;}
                if(now>R.until){r.mode='leave';r.tx=r.x;r.tz=HALL.zf+.3;}}
            else if(r.mode==='leave'){if(go(3.4))r.mode='gone';}
            const e=S.ents.find(x=>x.id===r.id);if(e){e.x=r.x;e.z=r.z;e.yaw=r.yaw;e.walk=r.mode!=='menace'||now-(r.rush||-9)<.15;e.run=e.walk;e.speed=3;}});
        if(R.reb.every(r=>r.mode==='gone')){S.raid=null;S.stamp=0;}
        // a guarda parada vira para a rebelde mais próxima (e volta à posição quando elas somem)
        S.gy=S.gy||{};S.ents.forEach(e=>{if(e.kind!=='guard'||e.id==='patrol'||e.walk)return;let tg=null,bd=26;if(S.raid)S.raid.reb.forEach(r=>{if(r.mode==='gone')return;const d=Math.hypot(r.x-e.x,r.z-e.z);if(d<bd){bd=d;tg=r;}});
            const cur=S.gy[e.id]!=null?S.gy[e.id]:e.yaw,to=tg?Math.atan2(tg.x-e.x,tg.z-e.z):e.yaw,ny=turnA(cur,to,dt*4);if(!tg&&Math.abs(wrapA(ny-e.yaw))<.02)delete S.gy[e.id];else{S.gy[e.id]=ny;e.yaw=ny;}});}
    function aquaSpot(i){const sd=i%2?1:-1,k=i>>1;return [sd*(3.6+k*1.6),-24-k*3.2];}
    function aquaSub(P){return P.mode==='wand'?'Água-marinha · varinha em punho!':P.mode==='flee'?'Água-marinha · fugindo para a guarda!':P.mode==='recoil'?'Água-marinha · recuando':P.mode==='cower'?'Água-marinha · escondida atrás da guarda':'Água-marinha · Corte Imperial';}
    function stepAquas(dt){if(!S.aquas)return;const now=performance.now()/1000;
        for(const id in S.aquas){const P=S.aquas[id],e=S.ents.find(x=>x.id===id);
            const near=()=>{const R=S.raid;if(!R)return null;let b=null,bd=30;for(const q of R.reb){if(q.mode==='gone')continue;const d=Math.hypot(q.x-P.x,q.z-P.z);if(d<bd){bd=d;b=q;}}return b;};// não entra no pânico das outras: procura a rebelde mais próxima (até 30 m)
            if(P.mode!=='wand'){const r=near(),fr=r;
                if(r&&!(P.cd>now)&&P.mode!=='flee'){// ataca primeiro: rajada da varinha, depois foge como as outras aristocratas
                    P.mode='wand';P.thr=[r.x,r.z];P.seen=now;P.until=now+2.5;P.cd=now+16;S.atk=S.atk||{};S.atkC=S.atkC||{};S.atk[id]=now;S.atkC[id]='aqWand';P.dash=Math.max(1,Math.min(30,Math.hypot(r.x-P.x,r.z-P.z)-.4));}
                else if(fr&&!FEAR.includes(P.mode))startFear(P,fr,now);}
            if(P.mode==='wand'){const r=near();if(r)P.thr=[r.x,r.z];P.yaw=turnA(P.yaw,Math.atan2(P.thr[0]-P.x,P.thr[1]-P.z),dt*8);if(now>P.until)startFear(P,{x:P.thr[0],z:P.thr[1]},now);}
            else if(FEAR.includes(P.mode)){if(!fearStep(P,dt,now,3.4)){P.mode='walk';P.tx=P.hx;P.tz=P.hz;}}
            else if(P.mode==='idle'){P.yaw=turnA(P.yaw,Math.PI,dt*1.5);if(now>P.until){const a=Math.random()*Math.PI*2,rr=.8+Math.random()*1.6;P.tx=P.hx+Math.sin(a)*rr;P.tz=P.hz+Math.cos(a)*rr;P.mode='walk';}}
            else if(P.mode==='walk'){const dx=P.tx-P.x,dz=P.tz-P.z,d=Math.hypot(dx,dz);if(d<.15){P.mode='idle';P.until=now+5+Math.random()*9;}else{P.yaw=turnA(P.yaw,Math.atan2(dx,dz),dt*3);const f=Math.max(0,Math.cos(wrapA(Math.atan2(dx,dz)-P.yaw)));P.x+=Math.sin(P.yaw)*.8*f*dt;P.z+=Math.cos(P.yaw)*.8*f*dt;}}
            if(e){const fl=P.mode==='flee'||P.mode==='walk';e.x=P.x;e.z=P.z;e.yaw=P.yaw;e.walk=fl;e.run=P.mode==='flee';e.speed=P.mode==='flee'?3.4:.8;e.sub=aquaSub(P);e.dash=P.dash;}}}
    const MG_SLOTS=[[-.95,-.8],[.95,-.8]];
    function morgSlot(P,k){const [lx,lz]=MG_SLOTS[k%2],c=Math.cos(P.yaw),s=Math.sin(P.yaw);return [P.x+lx*c+lz*s,P.z-lx*s+lz*c];}
    function morgSpot(i){const sd=i%2?1:-1,k=i>>1;return [sd*(7.5+k*.8),-11-k*9];}
    // estruturas que as arquitetas analisam: pilares (ficam a ~2,6 m olhando para ele), a janela e o portão
    function morgSights(){const L=[];for(let z=-6;z>HALL.zf+2;z-=10)[-1,1].forEach(s=>{const x=s*(HALL.x-3.2);L.push({x:x-s*2.6,z:z+1.2,lx:x,lz:z,n:'o pilar'});});
        [-34,-27,-20].forEach(z=>L.push({x:-HALL.x+3.4,z,lx:-HALL.x,lz:z,n:'a janela'}));L.push({x:1.5,z:HALL.zf+6,lx:0,lz:HALL.zf,n:'o portão'});return L;}
    function morgClip(P){return P.mode==='inspect'?'inspect':P.mode==='recoil'||P.mode==='cower'?'panic':null;}
    function morgSub(P){return P.mode==='inspect'?'Morganita · analisando '+(P.sight||'a estrutura'):P.mode==='flee'?'Morganita · fugindo para a guarda!':P.mode==='recoil'?'Morganita · recuando, apavorada':P.mode==='cower'?'Morganita · escondida atrás da guarda':P.mode==='walk'?'Morganita · Arquiteta da Corte · caminhando'+mgG(P):'Morganita · Arquiteta da Corte'+mgG(P);}
    function mgG(P){const n=(P.rb||[]).length;return n?' · '+n+' Rubi'+(n>1?'s':'')+' de guarda':'';}
    function stepMorgs(dt){if(!S.morgs)return;const now=performance.now()/1000;
        for(const id in S.morgs){const P=S.morgs[id],e=S.ents.find(x=>x.id===id);
            if(!FEAR.includes(P.mode)){const r=seesRebel(P.x,P.z,P.yaw)||frightNear(P);if(r)startFear(P,r,now);}
            if(FEAR.includes(P.mode)){if(!fearStep(P,dt,now,3)){P.mode='walk';P.next=null;P.tx=P.hx;P.tz=P.hz;}}
            else if(P.mode==='idle'){P.yaw=turnA(P.yaw,Math.PI,dt*1.5);if(now>P.until){const r=Math.random();
                if(r<.6){const L=morgSights(),q=L[Math.floor(Math.random()*L.length)];P.tx=q.x+(Math.random()-.5)*.8;P.tz=q.z+(Math.random()-.5)*.8;P.next={lx:q.lx,lz:q.lz,n:q.n};}
                else{const a=Math.random()*Math.PI*2,rr=1+Math.random()*2;P.tx=P.hx+Math.sin(a)*rr;P.tz=P.hz+Math.cos(a)*rr;P.next=null;}P.mode='walk';}}
            else if(P.mode==='walk'){const dx=P.tx-P.x,dz=P.tz-P.z,d=Math.hypot(dx,dz);
                if(d<.15){if(P.next){P.mode='inspect';P.look=P.next;P.sight=P.next.n;P.next=null;P.until=now+8+Math.random()*8;P.t0=now;}else if(Math.hypot(P.x-P.hx,P.z-P.hz)>3.5){P.tx=P.hx;P.tz=P.hz;}else{P.mode='idle';P.until=now+4+Math.random()*8;}}
                else{const lag=(P.rb||[]).reduce((m,r,k)=>{const o=morgSlot(P,k);return Math.max(m,Math.hypot(o[0]-r.x,o[1]-r.z));},0),sp=.7*(lag>2.5?.4:1);// espera a guarda alcançar
                    P.yaw=turnA(P.yaw,Math.atan2(dx,dz),dt*3);const f=Math.max(0,Math.cos(wrapA(Math.atan2(dx,dz)-P.yaw)));P.x+=Math.sin(P.yaw)*sp*f*dt;P.z+=Math.cos(P.yaw)*sp*f*dt;}}
            else if(P.mode==='inspect'){const L=P.look;P.yaw=turnA(P.yaw,Math.atan2(L.lx-P.x,L.lz-P.z),dt*3);if(now>P.until){P.mode='walk';P.tx=P.hx;P.tz=P.hz;}}
            (P.rb||[]).forEach((r,k)=>{const o=morgSlot(P,k),dx=o[0]-r.x,dz=o[1]-r.z,d=Math.hypot(dx,dz);
                if(d>.12){const sp=Math.min(d*2.5,d>2.5?3.2:1.4);r.x+=dx/d*Math.min(d,sp*dt);r.z+=dz/d*Math.min(d,sp*dt);r.walk=true;r.run=d>2.5;r.yaw=turnA(r.yaw,Math.atan2(dx,dz),dt*6);}
                else{r.walk=false;r.run=false;const lk=MG_SLOTS[k%2],out=P.mode==='inspect'||FEAR.includes(P.mode)?P.yaw+Math.PI+Math.atan2(lk[0],-lk[1])*.6:P.yaw;r.yaw=turnA(r.yaw,out,dt*3);}// parada: vigiando para trás e para os lados
                const g=S.ents.find(x=>x.id===id+':r'+k);if(g){g.x=r.x;g.z=r.z;g.yaw=r.yaw;g.walk=r.walk;g.run=r.run;g.speed=r.run?3.2:1.4;}});
            if(e){const mv=P.mode==='walk'||P.mode==='flee';e.x=P.x;e.z=P.z;e.yaw=P.yaw;e.walk=mv;e.run=P.mode==='flee';e.speed=P.mode==='flee'?3:.7;e.clip=morgClip(P);e.phase=P.mode==='inspect'?-(P.t0||0):(+id.split(':')[1])*.83;e.sub=morgSub(P);}}}
    // ---- Guarda do Palácio: postos e rendição das Quartzos pelas Topázios ----
    const GUARD_POSTS=[[-4.2,-58],[4.2,-58],[-3.3,-4.6],[3.3,-4.6],[-7.4,-40],[7.4,-40]],TZ_ORDER=[2,3,0,1,4,5],GATE_Z=-60.5;
    const guardYaw=i=>{const [x,z]=GUARD_POSTS[i];return z>-6?Math.PI:Math.PI*(x<0?.15:-.15);};
    function stepGuardSwap(dt){const G=S.gsw;if(!G)return;
        for(const k in G){const W=G[k],gi=+k,[px,pz]=GUARD_POSTS[gi],e=S.ents.find(x=>x.id==='t:'+gi);
            if(!W.arr){const dx=px-W.x,dz=pz-W.z,d=Math.hypot(dx,dz);
                if(d<.15){W.arr=true;W.x=px;W.z=pz;}else{W.yaw=turnA(W.yaw,Math.atan2(dx,dz),dt*6);const st=Math.min(d,3*dt);W.x+=dx/d*st;W.z+=dz/d*st;}
                if(e){e.x=W.arr?px:W.x;e.z=W.arr?pz:W.z;e.yaw=W.arr?guardYaw(gi):W.yaw;e.walk=e.run=!W.arr;e.sub=W.arr?'Guarda Palaciana · tocar: demonstrar golpe':'Guarda Palaciana · assumindo o posto';}}
            else if(e)e.yaw=turnA(e.yaw,guardYaw(gi),dt*3);
            const Q=W.q,qe=S.ents.find(x=>x.id==='gq:'+gi);
            if(Q){if(!Q.go){const dt2=Math.hypot(W.x-Q.x,W.z-Q.z);Q.yaw=turnA(Q.yaw,Math.atan2(W.x-Q.x,W.z-Q.z),dt*2);if(W.arr||dt2<3.2)Q.go=true;}
                else{const tx=Q.x<0?-2.6:2.6,dx=tx-Q.x,dz=GATE_Z-1.5-Q.z,d=Math.hypot(dx,dz);if(d<.3){W.q=null;}else{Q.yaw=turnA(Q.yaw,Math.atan2(dx,dz),dt*4);const st=Math.min(d,1.4*dt);Q.x+=dx/d*st;Q.z+=dz/d*st;}}
                if(qe){if(!W.q)qe.hide=true;else{qe.x=Q.x;qe.z=Q.z;qe.yaw=Q.yaw;qe.walk=Q.go;qe.sub=Q.go?'Quartzo · deixando o posto para a Topázio':'Quartzo · aguardando a rendição';}}}
            if(W.arr&&!W.q)delete G[k];}}
    // ---- Supervisoras no salão real ----
    const OFFS=[
        {k:'hs',c:'hessonite',n:'Hessonita',role:'General dos Exércitos',sec:'hessonite',x:-4.8,z:-9,yaw:Math.PI/2,tx:-1.3,pc:'#f3b38c',on:()=>!!(window.isHessoniteCommandActive&&window.isHessoniteCommandActive())},
        {k:'dm',c:'demantoid',n:'Demantoide',role:'Supervisora Científica',sec:'demantoid',x:4.8,z:-9,yaw:-Math.PI/2,tx:1.3,pc:'#a7e5bb',on:()=>typeof isInjectorManagerActive==='function'&&isInjectorManagerActive()},
        {k:'mg',c:'morganite',n:'Morganita',role:'Arquiteta-chefe',sec:'morganite',x:-5.4,z:-13.4,yaw:Math.PI/2,tx:0,pc:'#f6bfd0',on:()=>typeof empireMorganites==='function'&&empireMorganites()>=1}];
    const OF_PL=[-.85,-.25],OF_RB=[[.9,-.85],[-.9,-1.35]],OF_TZ=-5.9;
    // Pérola de cada supervisora: visual completo do sistema de customização (penteado, franja, roupas), sorteado uma vez por império
    // e guardado no save; a paleta inteira (pele, cabelo, roupas, gem) nasce da cor da dona, como o tom "Cor da dona" da Pérola da Diamante
    const toHex=c=>'#'+c.map(v=>Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join('');
    function offOwnerHex(o){S.ofHex=S.ofHex||{};if(!S.ofHex[o.k]){let h='#ffffff';try{h=toHex(M().rig(gemOpt(o.c,'of_'+o.c)).gemCol);}catch(e){}S.ofHex[o.k]=h;}return S.ofHex[o.k];}
    function offPearlOpt(o){const own=offOwnerHex(o),all=state.officialPearls=state.officialPearls&&typeof state.officialPearls==='object'?state.officialPearls:{};let L=all[o.k];
        if(!L||!L.look||L.own!==own){const seed=L&&L.seed!=null?L.seed:Math.floor(Math.random()*1e6);let look={color:own,gemColor:own};
            try{const r=M().rig({caste:'pearl',seed:String(seed),color:own,gemColor:own});look=Object.assign(JSON.parse(JSON.stringify(r.custom||{})),{color:own,gemColor:own});}catch(e){}
            L=all[o.k]={seed,own,look};}
        return gemOpt('pearl','plo_'+o.k+'_'+L.seed,L.look);}
    function offOn(k){const o=OFFS.find(x=>x.k===k);try{return !!(o&&o.on());}catch(e){return false;}}
    function offSlot(P,l){const c=Math.cos(P.yaw),s=Math.sin(P.yaw);return [P.x+l[0]*c+l[1]*s,P.z-l[0]*s+l[1]*c];}
    const offMoving=P=>P.mode==='go'||P.mode==='back';
    function offSub(o,P){const n=(P.rb||[]).length,g=n?' · '+n+' Rubi'+(n>1?'s':'')+' de guarda':'';
        return P.mode==='go'?o.n+' · a caminho do trono':P.mode==='arrive'||P.mode==='audience'?o.n+' · diante do trono':P.mode==='back'?o.n+' · voltando ao posto':o.role+' · com a sua Pérola'+g+' · tocar: chamar ao trono';}
    function offOpen(o){try{switchScreen('governance');switchGovernanceSection(o.sec);}catch(e){console.error(e);}}
    function offCall(k){const P=S.offs&&S.offs[k],o=OFFS.find(x=>x.k===k);if(!P||!o)return;try{if(S.dlg)closeDlg();}catch(e){}
        if(P.mode==='arrive'||P.mode==='audience'){P.mode='audience';P.until=performance.now()/1000+2.5;offOpen(o);return;}
        P.mode='go';P.tx=o.tx;P.tz=OF_TZ;}
    function stepOffs(dt){if(!S.offs)return;const now=performance.now()/1000;
        for(const k in S.offs){const P=S.offs[k],o=OFFS.find(x=>x.k===k);if(!o)continue;const id='of:'+k;
            const fol=[P.pl].concat(P.rb||[]),sl=[OF_PL].concat(OF_RB);
            if(offMoving(P)){const dx=P.tx-P.x,dz=P.tz-P.z,d=Math.hypot(dx,dz);
                if(d<.12){if(P.mode==='go'){P.mode='arrive';P.until=now+1;}else P.mode='idle';P.sp=0;}
                else{const lag=fol.reduce((m,r,j)=>{if(!r)return m;const q=offSlot(P,sl[j]);return Math.max(m,Math.hypot(q[0]-r.x,q[1]-r.z));},0),sp=(P.mode==='go'?1.5:.9)*(lag>2.5?.5:1);
                    P.yaw=turnA(P.yaw,Math.atan2(dx,dz),dt*4);const f=Math.max(0,Math.cos(wrapA(Math.atan2(dx,dz)-P.yaw))),st=Math.min(d,sp*f*dt);P.x+=Math.sin(P.yaw)*st;P.z+=Math.cos(P.yaw)*st;P.sp=sp;}}
            else if(P.mode==='arrive'){P.yaw=turnA(P.yaw,0,dt*4);if(now>P.until){P.mode='audience';P.until=now+2.5;offOpen(o);}}
            else if(P.mode==='audience'){P.yaw=turnA(P.yaw,0,dt*4);if(now>P.until){P.mode='back';P.tx=P.hx;P.tz=P.hz;}}
            else P.yaw=turnA(P.yaw,o.yaw,dt*2);
            fol.forEach((r,j)=>{if(!r)return;const q=offSlot(P,sl[j]),dx=q[0]-r.x,dz=q[1]-r.z,d=Math.hypot(dx,dz);
                if(d>.12){const sp=Math.min(d*2.5,d>2.5?3.2:1.6);r.x+=dx/d*Math.min(d,sp*dt);r.z+=dz/d*Math.min(d,sp*dt);r.walk=true;r.run=d>2.5;r.yaw=turnA(r.yaw,Math.atan2(dx,dz),dt*6);}
                else{r.walk=false;r.run=false;r.yaw=turnA(r.yaw,P.yaw,dt*3);}
                const g=S.ents.find(x=>x.id===(j?id+':r'+(j-1):id+':p'));if(g){g.x=r.x;g.z=r.z;g.yaw=r.yaw;g.walk=r.walk;g.run=r.run;g.speed=r.run?3.2:1.4;}});
            const e=S.ents.find(x=>x.id===id);if(e){e.x=P.x;e.z=P.z;e.yaw=P.yaw;e.walk=offMoving(P);e.speed=P.sp||.9;e.sub=offSub(o,P);}}}
    function pyroSpot(i){const sd=i%2?1:-1,k=i>>1;return [sd*(4.8+k*1.2),-16-k*7];}
    function pyroSub(P){const n=(P.rb||[]).length,g=n?' · '+n+' Rubi'+(n>1?'s':'')+' de guarda':'';return P.mode==='command'?'Piropo · ordenando o ataque!':P.mode==='watch'?'Piropo · assistindo à guarda lutar':P.mode==='flee'?'Piropo · fugindo para a guarda!':P.mode==='recoil'?'Piropo · recuando':P.mode==='cower'?'Piropo · escondida atrás da guarda':'Piropo · Dama da Corte'+g;}
    function pyGSub(r){return r.mode==='rally'?'Guarda da Piropo · correndo para se fundir (+30% de velocidade)':r.mode==='charge'||r.mode==='fight'?'Guarda da Piropo · atacando sob ordens (+30% de velocidade)':'Guarda particular da Piropo';}
    const PY_BUFF=1.3;
    const RB_SKIP=['idle','walk','run','hurt','hurtHeavy','bound','clash','stun','dodge','metalpull','flinch','flinchHeavy','screen','salute'];
    function rubyStrike(eid,opt,now){const rg=gemRig(opt),CY=((rg&&rg.rig.clips)||['attack']).filter(c=>!RB_SKIP.includes(c));S.atk=S.atk||{};S.atkC=S.atkC||{};S.atkC[eid]=CY[Math.floor(Math.random()*CY.length)]||'attack';S.atk[eid]=now;}
    const rbOf=m=>S.pyros&&S.pyros[m.pid]&&S.pyros[m.pid].rb[m.k],rbOpt=m=>gemOpt('ruby','pyguard'+m.pid.split(':')[1]+'_'+m.k);
    // ordem da Piropo: as Rubis dela vão se fundir (juntam-se ao grupo que já estiver se reunindo, até 5); uma Rubi só luta sozinha
    function pyOrder(P,id,r,now){P.rb.forEach(g=>{g.buff=now+15;g.tg=r.id;g.wait=0;});
        const G=S.rf;if(G&&G.mode==='gather'&&G.mem.length+P.rb.length<=5){P.rb.forEach((g,k)=>{g.mode='rally';G.mem.push({pid:id,k});});G.last=now;return;}
        if(G||P.rb.length<2){P.rb.forEach(g=>g.mode='charge');return;}
        const tx=r.mode==='enter'&&r.tx!=null?r.tx:r.x,tz=r.mode==='enter'&&r.tz!=null?r.tz:r.z,ux=P.x-tx,uz=P.z-tz,l=Math.hypot(ux,uz)||1,d=Math.min(7,l*.6);// encontro entre a Piropo e onde a rebelde vai parar
        S.rf={mode:'gather',mem:P.rb.map((g,k)=>({pid:id,k})),x:tx+ux/l*d,z:tz+uz/l*d,yaw:Math.atan2(-ux,-uz),tg:r.id,t0:now,last:now,tries:0,buff:now+15};P.rb.forEach(g=>g.mode='rally');}
    // o grupo de fusão: reunião → formação (vulnerável) → fusão que ataca → desfaz quando as rebeldes somem
    function stepRubyFuse(dt,now){const G=S.rf;if(!G)return;const live=q=>q&&q.mode!=='gone'&&q.mode!=='leave';
        G.mem=G.mem.filter(m=>rbOf(m));if(G.mem.length<2&&G.mode==='gather'){G.mem.forEach(m=>{const r=rbOf(m);r.mode='charge';});S.rf=null;return;}
        const foes=()=>S.raid?S.raid.reb.filter(live):[];
        if(G.mode==='gather'){const rs=G.mem.map(rbOf);if(!foes().length){rs.forEach(r=>{r.mode=null;});S.rf=null;return;}
            const nOk=rs.filter(r=>r.ok).length;if(nOk&&!G.fOk)G.fOk=now;if(rs.every(r=>r.ok)||nOk>=2&&now-G.fOk>4&&now-G.last>3){const M_=M(),mem=G.mem.filter(m=>rbOf(m).ok);G.mem.filter(m=>!rbOf(m).ok).forEach(m=>rbOf(m).mode='charge');G.mem=mem;
                G.opts=mem.map(rbOpt);const rigs=G.opts.map(o=>gemRig(o).rig);
                G.fopt=gemOpt('ruby','rfz'+mem.map(m=>m.pid+m.k).join(''),{fusion:rigs.map((rr,i)=>({H:rr.H,variant:rr.variant,gemAt:rr.gemAt,gemSide:rr.gemSide,seed:G.opts[i].seed}))});
                const fr=gemRig(G.fopt);G.scene=M_.rubyFusion(rigs,fr.rig);G.TF=G.scene.T-3.2;G.mode='form';G.t0=now;G.x=mem.reduce((a,m)=>a+rbOf(m).x,0)/mem.length;G.z=mem.reduce((a,m)=>a+rbOf(m).z,0)/mem.length;
                mem.forEach(m=>{const r=rbOf(m);r.mode='fz';r.hid=true;});
                // vulnerável: cada rebelde a até 9 m parte para cima da formação; algumas acertam e desmancham a pirâmide
                G.atk=foes().filter(q=>Math.hypot(q.x-G.x,q.z-G.z)<14).map(q=>({q,hit:Math.random()<.45,done:false,at:0}));
                putEnt({id:'rf',kind:'guard',x:G.x,y:0,z:G.z,yaw:G.yaw,fus:G,mesh:G.fopt,name:'Rubis se fundindo',sub:'Formação de fusão · vulneráveis!',r:1,top:3});}}
        else if(G.mode==='form'){const T=now-G.t0;
            (G.atk||[]).forEach(a=>{const q=a.q;if(!live(q))return;const dx=G.x-q.x,dz=G.z-q.z,d=Math.hypot(dx,dz);q.yaw=Math.atan2(dx,dz);
                if(!a.done&&d>1.6&&T<G.TF){if(q.mode==='enter'){q.mode='menace';q.next=now+4;}const v=3.4*dt;q.x+=dx/d*Math.min(d-1.5,v);q.z+=dz/d*Math.min(d-1.5,v);q.rush=now;}// a rebelde aproveita a brecha e corre para a formação
                else if(!a.done&&d<=1.6){a.done=true;a.at=now+.45;S.atk=S.atk||{};S.atkC=S.atkC||{};const rg=gemRig(gemOpt(q.caste,q.seed,{weapon:q.w})),CY=((rg&&rg.rig.clips)||['attack']).filter(c=>!RB_SKIP.includes(c));S.atkC[q.id]=CY[0]||'attack';S.atk[q.id]=now;}
                if(a.hit&&a.done&&now>a.at&&T<G.TF&&G.mode==='form'&&S.rf===G){breakForm(G,now,q);}});
            if(S.rf===G&&T>=G.scene.T){G.mode='fused';G.hp=now;dropEnt('rf');putEnt(fusEnt(G));}}
        else if(G.mode==='fused'){const e=S.ents.find(x=>x.id==='rf'),bf=G.buff>now?PY_BUFF:1,fr=gemRig(G.fopt).rig;let tg=foes().find(q=>q.id===G.tg);if(!tg){let bd=40;foes().forEach(q=>{const d=Math.hypot(q.x-G.x,q.z-G.z);if(d<bd){bd=d;tg=q;}});if(tg)G.tg=tg.id;}
            if(!tg){// sem rebeldes: a fusão se desfaz e cada Rubi volta para a sua Piropo
                dropEnt('rf');G.mem.forEach((m,i)=>{const r=rbOf(m);r.mode=null;r.hid=false;r.x=G.x+(i-(G.mem.length-1)/2)*.9;r.z=G.z;});S.rf=null;S.stamp=0;return;}
            const dx=tg.x-G.x,dz=tg.z-G.z,d=Math.hypot(dx,dz),reach=Math.max(1.4,fr.H*.42);G.yaw=turnA(G.yaw,Math.atan2(dx,dz),dt*5);let mv=false;
            if(d>reach){const v=3.2*bf;G.x+=dx/d*Math.min(d-reach,v*dt);G.z+=dz/d*Math.min(d-reach,v*dt);mv=true;}
            else if(!(G.nx>now)){rubyStrike('rf',G.fopt,now);G.nx=now+1.8/bf+Math.random()*.6;}
            if(e){e.x=G.x;e.z=G.z;e.yaw=G.yaw;e.walk=mv;e.run=mv;e.speed=3.2*bf;e.sub=fusSub(G,now);}}}
    // golpe durante a formação: as Rubis caem, separadas e atordoadas; depois tentam de novo (até 3 vezes)
    function breakForm(G,now,q){dropEnt('rf');G.tries++;const n=G.mem.length;
        G.mem.forEach((m,i)=>{const r=rbOf(m);r.hid=false;r.x=G.x+Math.cos(G.yaw)*(i-(n-1)/2)*1.2;r.z=G.z-Math.sin(G.yaw)*(i-(n-1)/2)*1.2;r.walk=false;r.run=false;r.ok=false;r.wait=now+2.4;r.mode=G.tries>=3?'charge':'rally';
            S.atk=S.atk||{};S.atkC=S.atkC||{};S.atkC[m.pid+':r'+m.k]='hurtHeavy';S.atk[m.pid+':r'+m.k]=now;});
        if(G.tries>=3){S.rf=null;}else{G.mode='gather';G.last=now+2.4;G.atk=null;G.x+=(G.x-q.x)*.25;G.z+=(G.z-q.z)*.25;}S.stamp=0;}
    const FUS_NM={2:'Super Rubi',3:'Mega Rubi',4:'Giga Rubi',5:'Rubi Ultimate'};
    function fusSub(G,now){return 'Fusão de '+G.mem.length+' Rubis · sob ordens da Piropo'+(G.buff>now?' (+30% de velocidade)':'');}
    function fusEnt(G){return {id:'rf',kind:'guard',x:G.x,y:0,z:G.z,yaw:G.yaw,walk:false,mesh:G.fopt,name:FUS_NM[G.mem.length]||'Fusão de Rubis',sub:fusSub(G,performance.now()/1000),r:1.2,top:gemTop('ruby','x')*1.6};}
    function putEnt(o){if(!S.ents)return;const i=S.ents.findIndex(x=>x.id===o.id);if(i>=0)S.ents[i]=o;else S.ents.push(o);}
    function dropEnt(id){if(S.ents)S.ents=S.ents.filter(x=>x.id!==id);}
    function stepPyros(dt){if(!S.pyros)return;const now=performance.now()/1000;
        const near=(x,z,R0)=>{const Rr=S.raid;if(!Rr)return null;let b=null,bd=R0;for(const q of Rr.reb){if(q.mode==='gone')continue;const d=Math.hypot(q.x-x,q.z-z);if(d<bd){bd=d;b=q;}}return b;};
        for(const id in S.pyros){const P=S.pyros[id],e=S.ents.find(x=>x.id===id);
            // ordem de ataque: só com guarda e fora do medo
            if(!FEAR.includes(P.mode)&&P.mode!=='command'&&P.mode!=='watch'){const r=seesRebel(P.x,P.z,P.yaw);
                if(r&&(P.rb||[]).length&&!(P.cd>now)){P.mode='command';P.thr=[r.x,r.z];P.seen=now;P.until=now+(M().clipLen?M().clipLen('pyCmd'):2.4);P.cd=now+20;S.atk=S.atk||{};S.atkC=S.atkC||{};S.atk[id]=now;S.atkC[id]='pyCmd';
                    pyOrder(P,id,r,now);}
                else if(r||frightNear(P))startFear(P,r||frightNear(P),now);}
            if(P.mode==='command'||P.mode==='watch'){const r=near(P.x,P.z,30);if(r){P.thr=[r.x,r.z];P.seen=now;}P.yaw=turnA(P.yaw,Math.atan2(P.thr[0]-P.x,P.thr[1]-P.z),dt*5);
                if(P.mode==='command'&&now>P.until)P.mode='watch';
                if(P.mode==='watch'){const c=near(P.x,P.z,3.5);if(c)startFear(P,c,now);else if(now-P.seen>4){P.mode='walk';P.tx=P.hx;P.tz=P.hz;}}}
            else if(FEAR.includes(P.mode)){if(!fearStep(P,dt,now,3)){P.mode='walk';P.tx=P.hx;P.tz=P.hz;}}
            else if(P.mode==='idle'){P.yaw=turnA(P.yaw,Math.PI,dt*1.5);if(now>P.until){const a=Math.random()*Math.PI*2,rr=1+Math.random()*2.5;P.tx=P.hx+Math.sin(a)*rr;P.tz=P.hz+Math.cos(a)*rr;P.mode='walk';}}
            else if(P.mode==='walk'){const dx=P.tx-P.x,dz=P.tz-P.z,d=Math.hypot(dx,dz);
                if(d<.15){if(Math.hypot(P.x-P.hx,P.z-P.hz)>3.5){P.tx=P.hx;P.tz=P.hz;}else{P.mode='idle';P.until=now+4+Math.random()*8;}}
                else{const lag=(P.rb||[]).reduce((m,r,k)=>r.mode?m:Math.max(m,Math.hypot(morgSlot(P,k)[0]-r.x,morgSlot(P,k)[1]-r.z)),0),sp=.7*(lag>2.5?.4:1);
                    P.yaw=turnA(P.yaw,Math.atan2(dx,dz),dt*3);const f=Math.max(0,Math.cos(wrapA(Math.atan2(dx,dz)-P.yaw)));P.x+=Math.sin(P.yaw)*sp*f*dt;P.z+=Math.cos(P.yaw)*sp*f*dt;}}
            // a guarda: ao receber a ordem, as Rubis correm (aceleradas) para se FUNDIR — reúnem-se, montam a formação (mãos dadas
            // ou pirâmide) e brilham; enquanto se formam ficam expostas: uma rebelde por perto pode golpeá-las e desmanchar a formação.
            // Sozinha (só uma Rubi) ela luta sem fundir. Sem ordem, a guarda fica ao lado da Piropo.
            (P.rb||[]).forEach((r,k)=>{const gid=id+':r'+k,bf=r.buff>now?PY_BUFF:1;
                if(r.mode==='fz'){const G=S.rf;if(!G||G.mode==='gather'){r.mode=null;r.hid=false;}}
                else if(r.mode==='rally'){const G=S.rf;if(!G||G.mode!=='gather'){r.mode=G&&G.mode!=='gather'?'charge':null;}
                    else if(!(r.wait>now)){const j=G.mem.findIndex(m=>m.pid===id&&m.k===k),n=G.mem.length,off=(j-(n-1)/2)*1.1,ax=G.x+Math.cos(G.yaw)*off,az=G.z-Math.sin(G.yaw)*off,dx=ax-r.x,dz=az-r.z,d=Math.hypot(dx,dz);
                        if(d>.15){const v=3*bf;r.x+=dx/d*Math.min(d,v*dt);r.z+=dz/d*Math.min(d,v*dt);r.walk=true;r.run=true;r.sp=v;r.yaw=turnA(r.yaw,Math.atan2(dx,dz),dt*8);r.ok=false;}
                        else{r.walk=false;r.run=false;r.ok=true;r.yaw=turnA(r.yaw,G.yaw,dt*6);}}
                    else{r.walk=false;r.run=false;}}
                if(r.mode==='charge'||r.mode==='fight'){let tg=S.raid&&S.raid.reb.find(q=>q.id===r.tg&&q.mode!=='gone'&&q.mode!=='leave');if(!tg){tg=near(r.x,r.z,30);if(tg&&tg.mode==='leave')tg=null;if(tg)r.tg=tg.id;}
                    if(!tg){r.mode=null;}
                    else{const ux=tg.x-P.x,uz=tg.z-P.z,ul=Math.hypot(ux,uz)||1,sd=(k?1:-1)*.75,ax=tg.x-uz/ul*sd,az=tg.z+ux/ul*sd,dx=ax-r.x,dz=az-r.z,d=Math.hypot(dx,dz)+.95,ty=Math.atan2(tg.x-r.x,tg.z-r.z);r.yaw=turnA(r.yaw,ty,dt*8);
                        if(d>1.3){const v=3*bf,dl=d-.95;r.x+=dx/dl*Math.min(d-1.2,v*dt);r.z+=dz/dl*Math.min(d-1.2,v*dt);r.walk=true;r.run=true;r.sp=v;r.mode='charge';}
                        else{r.walk=false;r.run=false;r.mode='fight';if(!(r.nx>now)){rubyStrike(gid,gemOpt('ruby','pyguard'+id.split(':')[1]+'_'+k),now);r.nx=now+1.4/bf+Math.random()*.6;}}}}
                if(!r.mode){const o=morgSlot(P,k),dx=o[0]-r.x,dz=o[1]-r.z,d=Math.hypot(dx,dz);r.hid=false;
                    if(d>.12){const sp=Math.min(d*2.5,d>2.5?3.2:1.4);r.x+=dx/d*Math.min(d,sp*dt);r.z+=dz/d*Math.min(d,sp*dt);r.walk=true;r.run=d>2.5;r.sp=sp;r.yaw=turnA(r.yaw,Math.atan2(dx,dz),dt*6);}
                    else{r.walk=false;r.run=false;r.yaw=turnA(r.yaw,P.yaw,dt*3);}}
                const g=S.ents.find(x=>x.id===gid);if(g){g.x=r.x;g.z=r.z;g.yaw=r.yaw;g.walk=r.walk;g.run=r.run;g.speed=r.walk?(r.sp||1.4):1.4;g.sub=pyGSub(r);g.hide=!!r.hid;}});
            if(e){const mv=P.mode==='walk'||P.mode==='flee';e.x=P.x;e.z=P.z;e.yaw=P.yaw;e.walk=mv;e.run=P.mode==='flee';e.speed=P.mode==='flee'?3:.7;e.sub=pyroSub(P);}}
        stepRubyFuse(dt,now);}
    function stepJades(dt){if(!S.jades)return;const now=performance.now()/1000,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),turn=(a,b,k)=>a+wrap(b-a)*Math.min(1,k);
        const nj=Object.keys(S.jades).length;// sem baile automático: no salão as Jades só passeiam e conversam (o baile acontece quando a Diamante pede)
        
        stepBall(dt,now);const B=S.ball;
        for(const id in S.jades){const P=S.jades[id],i=+id.split(':')[1];
            if(!FEAR.includes(P.mode)){const r=seesRebel(P.x,P.z,P.yaw)||frightNear(P);if(r){if(P.mode==='ball')endBall();startFear(P,r,now);}}
            if(FEAR.includes(P.mode)){if(!fearStep(P,dt,now,3.2)){P.mode='walk';P.back=true;P.tx=P.hx;P.tz=P.hz;P.pause=now+.4+Math.random()*1.4;}
                else{const e=S.ents.find(x=>x.id===id);if(e){const fl=P.mode==='flee';e.x=P.x;e.z=P.z;e.yaw=P.yaw;e.walk=fl;e.run=fl;e.speed=fl?3.2:.7;e.clip=fl?null:'panic';e.phase=i*.37;e.sub=fl?'Jade · fugindo para a guarda!':P.mode==='recoil'?'Jade · recuando, apavorada':'Jade · escondida atrás da guarda';}continue;}}
            if(P.mode==='ball'){const e=S.ents.find(x=>x.id===id);if(e){e.x=P.x;e.z=P.z;e.yaw=P.yaw;const st=B&&B.stage;e.walk=st==='gather'&&P.walk;e.run=false;e.speed=1.8;e.clip=st==='bow'||st==='bow2'?'bow':st==='chor'?'ball':st==='set'?'dance':null;e.phase=st==='bow'||st==='bow2'||st==='chor'?-B.t0:0;e.sub='Jade · dançando no baile';}continue;}
            const Q=S.jades['jd:'+(i^1)],lead=!(i&1)&&Q;
            // a dupla passeia junta até outro canto do salão, para e conversa um tempo, e depois volta ao seu lugar
            if(P.mode==='idle'&&now>P.until&&(!Q||!(i&1))){if(lead&&Q.mode==='idle'&&Math.random()<.65){const D=jadeStroll(P);
                    P.tx=D[0];P.tz=D[1];Q.tx=D[0]+D[2];Q.tz=D[1]+D[3];[P,Q].forEach(J=>{J.mode='walk';J.back=false;J.pair=true;J.pause=0;});}
                else if(!Q&&Math.random()<.5){const a=Math.random()*(Math.PI*2),r=1.2+Math.random()*1.6;P.tx=P.hx+Math.sin(a)*r;P.tz=P.hz+Math.cos(a)*r;P.mode='walk';P.back=false;P.pair=false;}
                else P.until=now+6+Math.random()*10;}
            if(P.mode==='chat'&&now>P.until){P.mode='walk';P.back=true;P.tx=P.hx;P.tz=P.hz;P.pair=false;P.pause=now+Math.random()*.8;}
            if(P.mode==='walk'){const dx=P.tx-P.x,dz=P.tz-P.z,d=Math.hypot(dx,dz);
                if(d<.15){if(!P.back&&P.pair){P.mode='chat';P.until=Q&&Q.mode==='chat'?Q.until:now+12+Math.random()*10;}else if(!P.back){P.back=true;P.tx=P.hx;P.tz=P.hz;P.pause=now+2+Math.random()*3;}else{P.mode='idle';P.until=now+8+Math.random()*12;}}
                else if(!(P.pause>now)){P.yaw=turn(P.yaw,Math.atan2(dx,dz),dt*2);const f=Math.max(0,Math.cos(wrap(Math.atan2(dx,dz)-P.yaw)));P.x+=Math.sin(P.yaw)*.7*f*dt;P.z+=Math.cos(P.yaw)*.7*f*dt;}}
            if(P.mode==='idle'||P.mode==='chat'){const near=Q&&(Q.mode==='idle'||Q.mode==='chat')&&Math.hypot(Q.x-P.x,Q.z-P.z)<3,ty=near?Math.atan2(Q.x-P.x,Q.z-P.z):jadeFace(i);P.yaw=turn(P.yaw,ty,dt*1.5);}
            const talk=jadeTalking(P,Q,i,now),e=S.ents.find(x=>x.id===id);if(e){e.x=P.x;e.z=P.z;e.yaw=P.yaw;e.walk=P.mode==='walk'&&!(P.pause>now);e.run=false;e.speed=.7;e.clip=talk?'grace':null;e.phase=talk?-P.tk:0;e.sub=jadeSub(P,Q,talk);}}}
    // ------------------------------------------------------------ Nefritas: pilotas em naves de patrulha
    // Andam em grupos de até 5 numa nave maior; a Capitã vai no assento central (à frente) pilotando pelo painel.
    // A nave entra pelo hangar, faz a ronda sobre o salão, pousa e a tripulação desce para esticar as pernas.
    // Ao avistar rebeldes, EVITAM o confronto: correm de volta para a nave e fogem pelo alto. Só lutam se houver uma arma
    // ao alcance: uma Nefrita a pé perto de um armeiro pega a arma que estiver lá (espada, lança, machado, martelo, maça,
    // escudo ou arco) e enfrenta a rebelde; uma nave armada (canhão de proa) ataca de longe em vez de fugir.
    const NF_SEATS=[[0,.45],[-.66,-.05],[.66,-.05],[-1.25,-.5],[1.25,-.5]],NF_DECK=-.42,NF_LAND=.98,NF_REACH=7.5;
    const NF_WPN=['r_espada','r_lanca','r_machado','r_martelo','r_maca','r_escudo','r_arco'],NF_WN={r_espada:'uma espada',r_lanca:'uma lança',r_machado:'um machado',r_martelo:'um martelo',r_maca:'uma maça',r_escudo:'um escudo',r_arco:'um arco'};
    // O comportamento NÃO depende do salão: tudo o que as Nefritas usam do lugar vem do descritor do cenário (SCN).
    // O Salão do Trono é só o primeiro cenário (o de testes); templos, colônias e campos de batalha
    // só precisam descrever o próprio chão, o espaço aéreo, a entrada das naves, onde pousar e onde há armas.
    const SCENES={salao:{nome:'Salão do Trono',
        ground:{x0:-15.4,x1:15.4,z0:HALL.zf+1,z1:HALL.zb-1},// área caminhável
        air:{cx:0,cz:-36,rx:8.5,rz:15,alt:9,low:7.5,high:14,x0:-10,x1:10,z0:-58,z1:-18},// ronda (elipse), alturas e limites do voo
        dock:[HALL.x+10,7,-28,-Math.PI/2],entry:[HALL.x-5,-28],// onde a nave fica fora de cena e por onde entra
        pads:[[-10.4,-50,0],[10.4,-50,0]],// pontos de pouso [x,z,rumo]
        high:[[-9,-20],[9,-20],[-9,-36],[9,-36],[0,-28]],// refúgios altos para fugir
        racks:[[-14.6,-41,Math.PI/2],[14.6,-41,-Math.PI/2],[-14.6,-21,Math.PI/2]]}};// armas ao alcance [x,z,rumo]
    let SCN=SCENES.salao;
    const nfOpt=(k,i,w)=>gemOpt('nephrite','nf'+k+'_'+i,w?{weapon:w,loyal:true}:null);
    function nfNew(k){const now=performance.now()/1000;return {k,mode:'dock',x:SCN.dock[0],y:SCN.dock[1],z:SCN.dock[2],yaw:SCN.dock[3],th:k*Math.PI,next:now+3+k*14,until:0,ph:0,gun:Math.random()<.5,laps:0,crew:[],cd:0,seen:0};}
    function nfCrew(sh,i){return {i,mode:'seat',x:sh.x,z:sh.z,y:sh.y+NF_DECK,yaw:sh.yaw,w:null,until:0,seen:0};}
    function nfSeat(sh,i){const [lx,lz]=NF_SEATS[i],c=Math.cos(sh.yaw),s=Math.sin(sh.yaw);return [sh.x+lx*c+lz*s,sh.z-lx*s+lz*c];}
    function nfExit(sh,i){const sd=i===0?-1:NF_SEATS[i][0]<0?-1:1,lz=NF_SEATS[i][1]+(i===0?1.2:0),lx=sd*2.7,c=Math.cos(sh.yaw),s=Math.sin(sh.yaw);return [sh.x+lx*c+lz*s,sh.z-lx*s+lz*c];}
    const nfInHull=(sh,x,z)=>{const dx=x-sh.x,dz=z-sh.z,c=Math.cos(sh.yaw),s=Math.sin(sh.yaw),lx=dx*c-dz*s,lz=dx*s+dz*c;return Math.abs(lx)<2.3&&lz>-4.4&&lz<4.6;};
    function nfNearReb(x,z,R0){const R=S.raid;if(!R)return null;let b=null,bd=R0;for(const q of R.reb){if(q.mode==='gone')continue;const d=Math.hypot(q.x-x,q.z-z);if(d<bd){bd=d;b=q;}}return b;}
    function nfRack(c){let b=null,bd=NF_REACH;SCN.racks.forEach((r,j)=>{const p=nfRackSpot(j),d=Math.hypot(p[0]-c.x,p[1]-c.z);if(d<bd){bd=d;b=j;}});return b;}
    function nfRackSpot(j){const [x,z,y]=SCN.racks[j];return [x+Math.sin(y)*1.1,z+Math.cos(y)*1.1];}
    function nfSub(sh,c){const cap=c.i===0,who=cap?'Nefrita · Capitã':'Nefrita · tripulante',m=c.mode;
        if(m==='seat')return who+(sh.mode==='attack'?' · nave atacando!':sh.mode==='evade'?' · fugindo das rebeldes':cap&&sh.mode!=='land'?' · pilotando':' · a bordo');
        if(m==='flee')return who+' · correndo para a nave!';if(m==='arm')return who+' · indo ao armeiro!';if(m==='fight')return who+' · lutando com '+(NF_WN[c.w]||'uma arma');
        if(m==='stow')return who+' · devolvendo a arma';if(m==='board'||m==='hop')return who+' · embarcando';return who+(cap?' · conferindo a rota':' · em terra');}
    function nfShipSub(sh){const n=sh.crew.length,m=sh.mode;return 'Nave das Nefritas · '+n+' a bordo'+(sh.gun?' · canhão de proa':' · desarmada')+(m==='attack'?' · atacando!':m==='evade'?' · evitando as rebeldes':m==='land'?' · pousada':m==='cruise'?' · patrulhando':'');}
    // um passo de voo: vira o nariz para o alvo, avança e ajusta a altura; true quando chegou
    function nfTh(sh){const o=S.nfs.find(q=>q!==sh&&q.mode==='cruise');const A=SCN.air;return o?o.th+Math.PI:Math.atan2((sh.x-A.cx)/A.rx,(sh.z-A.cz)/A.rz);}
    function nfFly(sh,tx,ty,tz,sp,dt){const dx=tx-sh.x,dz=tz-sh.z,d=Math.hypot(dx,dz);if(d>.25){const a=Math.atan2(dx,dz);sh.yaw=turnA(sh.yaw,a,dt*1.6);const f=Math.max(.2,Math.cos(wrapA(a-sh.yaw))),v=Math.min(sp,d*1.3+.2)*f;sh.x+=Math.sin(sh.yaw)*Math.min(d,v*dt);sh.z+=Math.cos(sh.yaw)*Math.min(d,v*dt);}
        sh.y+=(ty-sh.y)*Math.min(1,dt*1.3);return d<.6&&Math.abs(ty-sh.y)<.25;}
    function nfFire(sh,r,now){const c=Math.cos(sh.yaw),s=Math.sin(sh.yaw),lz=4.4;S.nfb=S.nfb||[];S.nfb.push({x:sh.x+lz*s,y:sh.y-.4,z:sh.z+lz*c,tg:r.id,t0:now});}
    function stepNeph(dt){if(!S.nfs||!S.nfs.length)return;const now=performance.now()/1000,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),A=SCN.air,Gd=SCN.ground;
        S.nfs.forEach(sh=>{const k=sh.k,[hx,hz,hy]=SCN.pads[k%SCN.pads.length],fly=['enter','cruise','takeoff','leave','descend','attack','evade'].includes(sh.mode),R=S.raid;
            const reb=fly||sh.mode==='land'?nfNearReb(sh.x,sh.z,30):null;if(reb)sh.seen=now;
            const allIn=sh.crew.every(c=>c.mode==='seat');
            if(reb&&['enter','cruise','descend','leave'].includes(sh.mode))sh.mode=sh.gun?'attack':'evade';// avistou rebeldes no ar
            // ----- nave
            if(sh.mode==='dock'){const D=SCN.dock;sh.x=D[0];sh.y=D[1];sh.z=D[2];sh.yaw=D[3];if(now>sh.next&&!R&&sh.crew.length){sh.mode='enter';sh.ph=0;}}
            else if(sh.mode==='enter'){if(nfFly(sh,SCN.entry[0],A.alt+k*1.5,SCN.entry[1],4,dt)){sh.mode='cruise';sh.until=now+30+Math.random()*12;sh.th=nfTh(sh);}}
            else if(sh.mode==='cruise'){sh.th+=dt*4/((A.rx+A.rz)/2);const a=sh.th+.45;nfFly(sh,A.cx+Math.sin(a)*A.rx,A.alt+k*1.5,A.cz+Math.cos(a)*A.rz,4,dt);
                if(now>sh.until){if(sh.laps++%2===0){sh.mode='descend';sh.ph=0;}else sh.mode='leave';}}
            else if(sh.mode==='descend'){if(sh.ph===0){if(nfFly(sh,hx,8,hz-6,3.5,dt))sh.ph=1;}else if(sh.ph===1){if(nfFly(sh,hx,6,hz,2,dt))sh.ph=2;}
                else{sh.yaw=turnA(sh.yaw,hy,dt*1.2);if(Math.abs(wrapA(sh.yaw-hy))<.05){sh.y=Math.max(NF_LAND,sh.y-dt*1.6);if(sh.y<=NF_LAND){sh.mode='land';sh.until=now+35+Math.random()*15;sh.crew.forEach((c,j)=>{c.mode='hop';c.dir=1;c.u=0;c.t0=now+j*.5;});}}}}
            else if(sh.mode==='land'){sh.y=NF_LAND;
                if(!reb&&now>sh.until)sh.crew.forEach(c=>{if(['idle','walk'].includes(c.mode)){c.mode='board';}});
                if(allIn&&(reb||now>sh.until))sh.mode='takeoff';}
            else if(sh.mode==='takeoff'){if(sh.y<5){sh.y+=dt*2.2;}else if(reb)sh.mode=sh.gun?'attack':'evade';else{sh.mode='cruise';sh.until=now+22+Math.random()*10;sh.th=nfTh(sh);}}
            else if(sh.mode==='leave'){if(nfFly(sh,SCN.dock[0],SCN.dock[1],SCN.dock[2],4,dt)){sh.mode='dock';sh.next=now+25+Math.random()*25;}}
            else if(sh.mode==='attack'){if(!reb){if(now-sh.seen>5){sh.mode='cruise';sh.until=now+18;sh.th=nfTh(sh);}else nfFly(sh,sh.x,A.low,sh.z,3,dt);}
                else{// fica a ~11 m da rebelde, do lado em que já está, de frente para ela, e dispara o canhão de proa
                    let ux=sh.x-reb.x,uz=sh.z-reb.z;const l=Math.hypot(ux,uz)||1;ux/=l;uz/=l;const tx=cl(reb.x+ux*11,A.x0,A.x1),tz=cl(reb.z+uz*11,A.z0,A.z1),d=Math.hypot(tx-sh.x,tz-sh.z);
                    if(d>1.2)nfFly(sh,tx,A.low,tz,5,dt);else sh.y+=(A.low-sh.y)*Math.min(1,dt);const fa=Math.atan2(reb.x-sh.x,reb.z-sh.z);if(d<=1.2||Math.hypot(reb.x-sh.x,reb.z-sh.z)<14)sh.yaw=turnA(sh.yaw,fa,dt*2.2);
                    if(Math.abs(wrapA(fa-sh.yaw))<.22&&!(sh.cd>now)){nfFire(sh,reb,now);sh.cd=now+1.1+Math.random()*.4;}}}
            else if(sh.mode==='evade'){if(!reb&&now-sh.seen>5){sh.mode='cruise';sh.until=now+18;sh.th=nfTh(sh);}
                else{// o ponto alto do salão mais longe de todas as rebeldes
                    if(!(sh.ev>now)){const P=SCN.high;let b=P[0],bs=-1;P.forEach(p=>{let m=1e9;(R?R.reb:[]).forEach(q=>{if(q.mode!=='gone')m=Math.min(m,Math.hypot(q.x-p[0],q.z-p[1]));});if(m>bs){bs=m;b=p;}});sh.evp=b;sh.ev=now+2;}
                    nfFly(sh,sh.evp[0],A.high,sh.evp[1],6,dt);}}
            // ----- tripulação
            sh.crew.forEach(c=>{const eid='nf:'+k+':'+c.i,ex=nfExit(sh,c.i),seat=nfSeat(sh,c.i);
                const go=(tx,tz,sp)=>{const dx=tx-c.x,dz=tz-c.z,d=Math.hypot(dx,dz);if(d<.2)return true;const a=Math.atan2(dx,dz);c.yaw=turnA(c.yaw,a,dt*7);const f=Math.max(0,Math.cos(wrapA(a-c.yaw)));c.x+=Math.sin(c.yaw)*Math.min(d,sp*dt)*f;c.z+=Math.cos(c.yaw)*Math.min(d,sp*dt)*f;c.sp=sp;return false;};
                c.walk=false;c.run=false;
                if(c.mode==='seat'){c.x=seat[0];c.z=seat[1];c.y=sh.y+NF_DECK;c.yaw=sh.yaw;c.clip=c.i===0&&(fly||sh.mode==='dock')?'screen':null;return;}
                if(c.mode==='hop'){if(now<c.t0){c.x=seat[0];c.z=seat[1];c.y=sh.y+NF_DECK;c.yaw=sh.yaw;return;}c.u=Math.min(1,c.u+dt/.9);const u=c.dir>0?c.u:1-c.u,e=u*u*(3-2*u);
                    c.x=seat[0]+(ex[0]-seat[0])*e;c.z=seat[1]+(ex[1]-seat[1])*e;c.y=(sh.y+NF_DECK)*(1-e)+Math.sin(Math.PI*u)*.7;c.yaw=sh.yaw;c.clip=null;
                    if(c.u>=1){if(c.dir>0){c.mode='idle';c.y=0;c.until=now+1+Math.random()*3;}else c.mode='seat';}return;}
                c.y=0;c.clip=null;
                // rebelde à vista: só enfrenta com uma arma ao alcance; sem arma, corre para a nave
                let r=seesRebel(c.x,c.z,c.yaw)||nfNearReb(c.x,c.z,6);if(r)sh.alarm=now;else if(now-(sh.alarm||-9)<2)r=nfNearReb(c.x,c.z,40);// quem vê avisa as outras
                if(r)c.seen=now;
                if(r&&['idle','walk','board'].includes(c.mode)){if(c.w)c.mode='fight';else{const j=nfRack(c);if(j!=null){c.mode='arm';c.rk=j;}else c.mode='flee';}}
                if(c.mode==='idle'){if(c.i===0){c.yaw=turnA(c.yaw,sh.yaw,dt*2);c.clip='screen';}if(now>c.until){let p=null;for(let tr=0;tr<8&&!p;tr++){const a=Math.random()*Math.PI*2,rr=c.i===0?3+Math.random()*1.5:3+Math.random()*6,q=[cl(sh.x+Math.sin(a)*rr,Gd.x0,Gd.x1),cl(sh.z+Math.cos(a)*rr,Gd.z0,Gd.z1)];if(!nfInHull(sh,q[0],q[1]))p=q;}
                        if(c.i===0){const c0=Math.cos(sh.yaw),s0=Math.sin(sh.yaw);p=[sh.x+s0*5.6+(Math.random()-.5)*1.5*c0,sh.z+c0*5.6-(Math.random()-.5)*1.5*s0];}
                        if(p){c.tx=p[0];c.tz=p[1];c.mode='walk';}c.until=now+5+Math.random()*7;}}
                else if(c.mode==='walk'){c.walk=true;if(go(c.tx,c.tz,.9)){c.mode='idle';c.until=now+4+Math.random()*7;}}
                else if(c.mode==='board'||c.mode==='flee'){c.walk=true;c.run=c.mode==='flee';if(go(ex[0],ex[1],c.mode==='flee'?3.4:1.1)){c.mode='hop';c.dir=-1;c.u=0;c.t0=now;}}
                else if(c.mode==='arm'){c.walk=true;c.run=true;const p=nfRackSpot(c.rk);if(go(p[0],p[1],3.4)){c.w=NF_WPN[(Math.floor(Math.random()*NF_WPN.length)+c.i*3+k*5+(c.grabs=(c.grabs||0)+1))%NF_WPN.length];c.mode='fight';S.stamp=0;}}
                else if(c.mode==='fight'){const tg=nfNearReb(c.x,c.z,30);
                    if(!tg||tg.mode==='leave'){if(now-(c.fs||0)>3)c.mode='stow';}
                    else{c.fs=now;const want=c.w==='r_arco'?6.5:1.25,dx=tg.x-c.x,dz=tg.z-c.z,d=Math.hypot(dx,dz),a=Math.atan2(dx,dz);c.yaw=turnA(c.yaw,a,dt*8);
                        if(d>want+.35){c.walk=true;c.run=true;const st=Math.min(d-want,3.2*dt);c.x+=dx/d*st;c.z+=dz/d*st;c.sp=3.2;}
                        else if(!(c.nx>now)){rubyStrike(eid,nfOpt(k,c.i,c.w),now);c.nx=now+1.5+Math.random()*.7;c.hit=now+.45;c.htg=tg.id;}}
                    if(c.hit&&now>c.hit){c.hit=0;const q=R&&R.reb.find(x=>x.id===c.htg);if(q&&q.mode!=='gone'){const at=S.atk&&S.atk[q.id];if(at==null||now-at>1.6){S.atk=S.atk||{};S.atkC=S.atkC||{};S.atk[q.id]=now;S.atkC[q.id]='hurt';}}}}
                else if(c.mode==='stow'){c.walk=true;const p=nfRackSpot(nfRack(c)??c.rk??0);if(go(p[0],p[1],1.4)){c.w=null;S.stamp=0;c.mode=sh.mode==='land'?'walk':'board';c.tx=sh.x+Math.sin(sh.yaw+1.6)*4;c.tz=sh.z+Math.cos(sh.yaw+1.6)*4;}}
                c.x=cl(c.x,Gd.x0,Gd.x1);c.z=cl(c.z,Gd.z0,Gd.z1);});
            // se a nave está no ar, quem ficou em terra (lutando) volta a bordo quando ela pousar de novo; ninguém fica para trás
            if(fly)sh.crew.forEach(c=>{if(!['seat','hop','fight','arm','stow'].includes(c.mode))c.mode='seat';});});
        // disparos do canhão de proa
        if(S.nfb){S.nfb=S.nfb.filter(b=>{const q=S.raid&&S.raid.reb.find(x=>x.id===b.tg);if(!q||q.mode==='gone'||now-b.t0>3)return false;const dx=q.x-b.x,dy=1-b.y,dz=q.z-b.z,d=Math.hypot(dx,dy,dz),st=24*dt;
            b.yaw=Math.atan2(dx,dz);if(d<=st+.3){const at=S.atk&&S.atk[q.id];if(at==null||now-at>1.6){S.atk=S.atk||{};S.atkC=S.atkC||{};S.atk[q.id]=now;S.atkC[q.id]='hurt';}return false;}b.x+=dx/d*st;b.y+=dy/d*st;b.z+=dz/d*st;return true;});}}
    // nave das Nefritas: casco verde comprido, cabine aberta com 5 lugares (o da Capitã à frente), asas, leme e motores acesos
    function nfShipMesh(gun){const K='nfship|'+(gun?1:0);let m=meshCache.get(K);if(m)return m;const mb=M().mesh(),hx=h=>M().hex(h),G=hx('#2f8a4c'),Gd=hx('#14361f'),Gl=hx('#5dffa0'),Mt=hx('#22302a'),Ck=hx('#0a1a10');
        const RG=[[-3.7,.55,.18,.4],[-3.1,1.3,.3,.78],[-1.6,1.7,.36,.95],[0,1.76,.37,.96],[1.5,1.62,.35,.86],[2.8,1.12,.3,.62],[3.7,.52,.2,.34],[4.25,.06,.08,.1]],N=24;
        const P=(r,i)=>{const [z,rx,yt,yb]=RG[r],a=i/N*Math.PI*2,sn=Math.sin(a);return [Math.cos(a)*rx,sn>0?yt*sn:yb*sn,z];};
        for(let r=0;r<RG.length-1;r++)for(let i=0;i<N;i++){const a=(i+.5)/N*Math.PI*2,sn=Math.sin(a),band=Math.abs(sn)<.14;mb.quad(P(r,i),P(r,i+1),P(r+1,i+1),P(r+1,i),band?Gl:sn>0?G:Gd,band?.7:0);}
        for(let i=0;i<N;i++)mb.tri([0,0,RG[0][0]-.05],P(0,i+1),P(0,i),Gd,0);
        mb.quad([-1.5,.385,-1.05],[1.5,.385,-1.05],[1.5,.385,1.15],[-1.5,.385,1.15],Ck,0);// cabine aberta
        [[-1.5,-1.05,1.5,-.95],[-1.5,1.05,1.5,1.15],[-1.5,-1.05,-1.4,1.15],[1.4,-1.05,1.5,1.15]].forEach(([x0,z0,x1,z1])=>mb.box(x0,.36,z0,x1,.47,z1,Gl,.6));
        [-1,1].forEach(sd=>{const w=[[sd*1.55,0,-.4],[sd*3.3,-.15,-2.9],[sd*3.1,-.12,-3.4],[sd*1.4,0,-2.6]];mb.quad(w[0],w[1],w[2],w[3],G,0);mb.quad(w[3],w[2],w[1],w[0],Gd,0);
            mb.box(sd*3.1-.12,-.2,-3.45,sd*3.3+.12,-.05,-2.85,Gl,.9);mb.box(sd*.75-.28,-.45,-3.95,sd*.75+.28,.05,-3.6,Mt,0);mb.box(sd*.75-.2,-.38,-4.02,sd*.75+.2,-.02,-3.94,hx('#9dffd0'),1);});
        mb.tri([0,.3,-2.4],[0,1.5,-3.7],[0,.25,-3.7],G,0);mb.tri([0,.25,-3.7],[0,1.5,-3.7],[0,.3,-2.4],Gd,0);mb.box(-.05,1.3,-3.75,.05,1.55,-3.4,Gl,.9);
        mb.box(-.06,.33,1.3,.06,.39,2.5,Gl,.6);// friso do nariz
        if(gun){mb.box(-.16,-.62,1.9,.16,-.3,4.35,Mt,0);mb.box(-.11,-.57,4.35,.11,-.35,4.5,hx('#7dffb0'),1);[-1,1].forEach(sd=>mb.box(sd*.3-.06,-.55,2.2,sd*.3+.06,-.4,2.9,Mt,0));}
        m=upload(mb.data);meshCache.set(K,m);return m;}
    // armeiro: suporte com armas de vários tipos, encostado na parede
    function nfRackMesh(){const K='nfrack';let m=meshCache.get(K);if(m)return m;const mb=M().mesh(),hx=h=>M().hex(h),W=hx('#5b4632'),Mt=hx('#aab4bf'),Dk=hx('#3a3f47'),Gl=hx('#7dffb0');
        mb.box(-1.6,0,-.35,1.6,.12,.15,Dk,0);mb.box(-1.6,0,-.35,-1.45,2.3,-.2,Dk,0);mb.box(1.45,0,-.35,1.6,2.3,-.2,Dk,0);mb.box(-1.6,1.55,-.35,1.6,1.66,-.2,Dk,0);mb.box(-1.6,2.2,-.35,1.6,2.3,-.2,Gl,.6);
        mb.box(-1.2,.12,-.1,-1.13,1.9,-.03,Mt,.05);mb.box(-1.3,.55,-.1,-1.03,.6,-.03,Dk,0);// espada
        mb.box(-.78,.12,-.1,-.73,2.15,-.05,W,0);mb.crystal(-.755,2.15,-.075,.07,.25,.02,4,Mt,.05);// lança
        mb.box(-.4,.12,-.1,-.35,1.5,-.05,W,0);mb.box(-.58,1.25,-.1,-.35,1.5,-.05,Mt,.05);// machado
        mb.box(.02,.12,-.1,.07,1.4,-.05,W,0);mb.box(-.12,1.32,-.15,.21,1.5,.0,Dk,0);// martelo
        mb.box(.42,.12,-.1,.47,1.25,-.05,W,0);mb.crystal(.445,1.32,-.075,.11,.08,.08,6,Mt,.05);// maça
        mb.prism(1.02,.2,-.05,.32,.32,.95,6,Mt,.05,{sz:.12});// escudo
        for(let i=0;i<8;i++){const a0=-1.1+i*.275,a1=a0+.275;mb.box(1.25+Math.cos(a0)*.05,1.15+Math.sin(a0)*.75,-.1,1.25+Math.cos(a1)*.05+.05,1.15+Math.sin(a1)*.75,-.05,W,0);}// arco
        m=upload(mb.data);meshCache.set(K,m);return m;}
    function nfBoltMesh(){const K='nfbolt';let m=meshCache.get(K);if(m)return m;const mb=M().mesh();mb.box(-.14,-.14,-.7,.14,.14,.7,M().hex('#b6ffd2'),1);mb.box(-.26,-.26,-.3,.26,.26,.3,M().hex('#4dff90'),1);m=upload(mb.data);meshCache.set(K,m);return m;}
    function nfSync(){if(!S.nfs)return;S.nfs.forEach(sh=>{const off=sh.mode==='dock',e=S.ents.find(x=>x.id==='nfs:'+sh.k);if(e){e.x=sh.x;e.y=sh.y;e.z=sh.z;e.yaw=sh.yaw;e.sub=nfShipSub(sh);e.hide=off;}
        sh.crew.forEach(c=>{const g=S.ents.find(x=>x.id==='nf:'+sh.k+':'+c.i);if(!g)return;g.x=c.x;g.y=c.y;g.z=c.z;g.yaw=c.yaw;g.walk=!!c.walk;g.run=!!c.run;g.speed=c.sp||1;g.clip=c.clip;g.sub=nfSub(sh,c);g.hide=off;});});}
    function stepPatrol(dt){const p=S.patrol,e=S.ents.find(x=>x.id==='patrol');if(!p||!e)return;p.z+=p.dir*(e.speed||1.1)*dt;if(p.z<-52){p.z=-52;p.dir=1;}if(p.z>-14){p.z=-14;p.dir=-1;}e.z=p.z;e.yaw=p.dir<0?Math.PI:0;}
    function stepVisitor(dt){
        const v=S.visitor;if(!v||S.gala)return;const sp=prefs().calm?14:6.5;
        if(v.state==='arriving'){v.z=Math.min(HALL.aud,v.z+sp*dt);if(v.z>=HALL.aud){v.state='waiting';if(!v.announced){v.announced=true;announce();}}}
        else if(v.state==='leaving'){v.z-=sp*dt;if(v.z<HALL.zf+.5){S.visitor=null;}}
        const e=S.ents.find(x=>x.id==='visitor');if(e&&S.visitor){e.z=v.z;e.yaw=v.state==='leaving'?Math.PI:0;e.walk=v.state!=='waiting';e.sub=v.state==='waiting'?'Pede audiência':v.state==='leaving'?'Saindo':'Chegando';}
        else if(e&&!S.visitor)S.ents=S.ents.filter(x=>x!==e);
    }

    // ------------------------------------------------------------ diálogo no salão
    function pearlName(){try{return window.GempirePearl&&GempirePearl.has()?GempirePearl.name():null;}catch(e){return null;}}
    function say(o){S.dlg=o;renderDlg();}
    function closeDlg(){S.dlg=null;renderDlg();}
    function announce(){const p=petition();if(!p||S.gala)return;const pn=pearlName();
        say({who:pn||'Arauto do Palácio',text:(pn?'Outra delegação se aproxima, Diamante. ':'')+esc(p.speaker||'Uma Gem')+' pede audiência'+(p.arcTag?' · <b>'+esc(p.arcTag)+'</b>':'')+'. Deseja conceder?',
            btns:[['Conceder audiência',()=>audience()],['Ver no painel',()=>{switchDrawerTab('context');closeDlg();}],['Depois',closeDlg]]});}
    function audience(){
        const p=petition();if(!p){const r=state.lastPetitionResult;if(r&&S.visitor&&S.visitor.state==='leaving')say({who:'Desfecho',text:esc(r.text),btns:[['Fechar',closeDlg]]});else gateTalk();return;}
        say({who:esc(p.speaker||'Visitante'),text:esc(p.text||'')+(p.consequenceHint?'<small>'+esc(p.consequenceHint)+'</small>':''),
            btns:(p.choices||[]).map((c,i)=>[c.label,()=>{const before=state.lastPetitionResult;try{resolvePetition(i);}catch(e){console.error(e);}
                const r=state.lastPetitionResult;rebuild();say(r&&r!==before?{who:'Desfecho',text:esc(r.text),btns:[['Fechar',closeDlg]]}:{who:pearlName()||'Corte',text:'Decisão registrada.',btns:[['Fechar',closeDlg]]});}]).concat([['Depois',closeDlg]]),wide:1});
    }
    function gateTalk(){const p=petition(),pn=pearlName();say({who:pn||'Portão do Palácio',text:p?esc(p.speaker||'Uma Gem')+' aguarda no ponto de audiência.':'Ninguém aguarda no portão agora. Pedidos, petições e delegações entram por aqui quando chegam.',btns:p?[['Conceder audiência',()=>audience()],['Fechar',closeDlg]]:[['Fechar',closeDlg]]});}
    function pearlTalk(){
        const pn=pearlName()||'Pérola',p=petition(),cz=homeCensus(),P=(typeof PLANETS!=='undefined'&&PLANETS.homeworld)||{};
        let pend=0;try{pend=GempireAristocracy._trial.A().cases.filter(c=>c.status==='pending').length;}catch(e){}
        const lines=[];if(p)lines.push('Há uma visita aguardando: '+esc(p.speaker||'uma Gem')+'.');if(pend)lines.push(pend+' processo'+(pend>1?'s aguardam':' aguarda')+' o Tribunal.');
        const d=Math.round(Number(P.dissent)||0);if(d>=20)lines.push('A dissidência no Homeworld está em '+d+'%.');
        const tot=Object.entries(cz).filter(([k])=>k!=='prime'&&k!=='offcolor').reduce((a,[,v])=>a+(Number(v)||0),0);lines.push('O Homeworld tem '+tot.toLocaleString('pt-BR')+' Gems.');
        say({who:esc(pn),text:'Minha Diamante. '+lines.join(' '),btns:[p?['Receber a visita',()=>audience()]:null,['Abrir o painel',()=>{toggleDrawer(true);closeDlg();}],['Governo da Pérola',()=>{switchScreen('governance');switchGovernanceSection('pearl');closeDlg();}],['Fechar',closeDlg]].filter(Boolean)});
    }
    function renderDlg(){
        if(!ui)return;const el=ui.querySelector('.r3-dlg');const d=S.dlg;
        if(!d){el.classList.add('hidden');el.innerHTML='';return;}
        el.classList.remove('hidden');el.classList.toggle('wide',!!d.wide);
        el.innerHTML='<div class="r3-who">◆ '+d.who+'</div><div class="r3-text">'+d.text+'</div><div class="r3-btns">'+d.btns.map((b,i)=>'<button class="btn" data-i="'+i+'">'+esc(b[0])+'</button>').join('')+'</div>';
        el.querySelectorAll('button').forEach(b=>b.onclick=()=>{const f=d.btns[+b.dataset.i][1];f&&f();});
    }

    // ------------------------------------------------------------ interface
    function ensureDom(){
        if(canvas)return true;const vp=document.getElementById('viewport');if(!vp)return false;
        canvas=document.createElement('canvas');canvas.id='room3d';canvas.className='hidden';canvas.setAttribute('aria-label','Salão do Trono em 3D. Arraste para olhar em volta.');vp.insertBefore(canvas,vp.children[1]||null);
        ui=document.createElement('div');ui.id='room3d-ui';ui.className='hidden';
        ui.innerHTML='<div class="r3-tag hidden"></div><div class="r3-dlg hidden"></div>'+
            '<div class="r3-bar"><button class="btn r3-panel" title="Painel holográfico">◈ <span>Painel</span></button><button class="btn r3-pearl" title="Falar com a Pérola">🦪</button><button class="btn r3-center" title="Olhar para o salão">⟲</button><button class="btn r3-kcast" title="Lançar a sua cinese na Gem mirada (Q)">✦</button><button class="btn r3-gear" title="Opções do salão">⚙</button></div>'+
            '<div class="r3-opts hidden"><b>Salão do Trono</b><label>Sensibilidade <input type="range" min="0.3" max="2.5" step="0.1" class="r3-sens"></label><label><input type="checkbox" class="r3-calm"> Reduzir movimento</label><label><input type="checkbox" class="r3-arms"> Braços em primeira pessoa</label><button class="btn r3-2d">Usar a vista clássica (2D)</button><small>Arraste para olhar. Toque numa Gem, na janela, no hangar ou no portão para interagir. Setas/A-D também giram. Q lança a sua cinese na Gem mirada.</small></div><div class="r3-kin hidden"></div>'+
            '<button class="btn r3-back3d hidden">◆ Voltar ao Salão 3D</button>';
        vp.appendChild(ui);
        const q=s=>ui.querySelector(s);
        q('.r3-panel').onclick=()=>toggleDrawer();
        q('.r3-pearl').onclick=()=>{const e=S.ents.find(x=>x.id==='pearl');if(S.ents.some(x=>x.pgem))pearlAwaken();else if(e)pearlTalk();else{say({who:'Console do trono',text:'Não há uma Pérola designada para a Primeira Diamante. O painel continua acessível pelo console.',btns:[['Abrir o painel',()=>{toggleDrawer(true);closeDlg();}],['Fechar',closeDlg]]});}};
        q('.r3-center').onclick=()=>{S.tyaw=0;S.tpitch=-.2;S.fov=62;};
        q('.r3-gear').onclick=()=>{const o=q('.r3-opts');o.classList.toggle('hidden');q('.r3-sens').value=prefs().sens;q('.r3-calm').checked=!!prefs().calm;q('.r3-arms').checked=prefs().arms!==false;};
        q('.r3-arms').onchange=e=>{prefs().arms=!!e.target.checked;};q('.r3-kcast').onclick=()=>fpCast();
        q('.r3-sens').oninput=e=>{prefs().sens=+e.target.value;};
        q('.r3-calm').onchange=e=>{prefs().calm=!!e.target.checked;};
        q('.r3-2d').onclick=()=>{prefs().mode='2d';q('.r3-opts').classList.add('hidden');sync();};
        q('.r3-back3d').onclick=()=>{prefs().mode='3d';sync();};
        // Olhar em volta: arrastar (mouse ou toque); toque curto seleciona
        canvas.addEventListener('pointerdown',e=>{S.drag={x:e.clientX,y:e.clientY,yaw:S.tyaw,pitch:S.tpitch,moved:false,id:e.pointerId};try{canvas.setPointerCapture(e.pointerId);}catch(_){}});
        canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();
            if(S.drag&&S.drag.id===e.pointerId&&(e.buttons||e.pointerType==='touch')){const dx=e.clientX-S.drag.x,dy=e.clientY-S.drag.y;if(Math.hypot(dx,dy)>6)S.drag.moved=true;
                if(S.drag.moved){const k=.0042*prefs().sens*(S.fov/62);S.tyaw=clampYaw(S.drag.yaw+dx*k);S.tpitch=Math.max(-.95,Math.min(.55,S.drag.pitch+dy*k));}}
            else{const h=pick(e.clientX-r.left,e.clientY-r.top);S.hover=h?h.id:null;canvas.style.cursor=h&&h.act?'pointer':'grab';}});
        const up=e=>{const d=S.drag;S.drag=null;if(!d||d.moved)return;const r=canvas.getBoundingClientRect();const h=pick(e.clientX-r.left,e.clientY-r.top);
            if(h){S.sel=h.id;if(h.act)h.act();}else if(S.dlg&&!S.dlg.wide)closeDlg();};
        canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',()=>{S.drag=null;});
        canvas.addEventListener('pointerleave',()=>{S.hover=null;});
        canvas.addEventListener('wheel',e=>{e.preventDefault();S.fov=Math.max(38,Math.min(80,S.fov+(e.deltaY>0?3:-3)));},{passive:false});
        window.addEventListener('keydown',e=>{if(!active())return;const t=e.target;if(t&&(/INPUT|TEXTAREA|SELECT/.test(t.tagName)||t.isContentEditable))return;
            const k=e.key;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','a','d','w','s','A','D','W','S'].includes(k)){S.keys[k.toLowerCase()]=1;}
            if((k==='q'||k==='Q')&&!e.repeat)fpCast();if(k==='Escape'&&S.dlg)closeDlg();});
        window.addEventListener('keyup',e=>{delete S.keys[e.key.toLowerCase()];});
        window.addEventListener('resize',()=>{S.resize=true;});
        return true;
    }
    const clampYaw=y=>Math.max(-2.3,Math.min(2.3,y));
    function pick(px,py){
        let best=null,bd=1e9;
        for(const e of S.ents){if(!e.act)continue;const top=topOf(e);const a=project([e.x,e.y+top*.55,e.z]);if(!a)continue;
            const b=project([e.x,e.y+top+.6,e.z]);const rpx=Math.max(26,Math.abs((b?b.y:a.y)-a.y)*1.1,(e.r||1)*S.h/a.d*1.1);
            const d=Math.hypot(px-a.x,py-a.y);if(d<rpx&&a.d<bd){bd=a.d;best=e;}}
        return best;
    }

    // ------------------------------------------------------------ estado da sala
    function wanted(){return !!(state&&state.currentScreen==='throne'&&state.firstGameStarted&&state.founding&&state.founding.firstGemCreated&&!state.activeDiamondColonyOwnerId&&!window.GEMPIRE_CUTSCENE&&!window.GEMPIRE_LOADING);}
    function active(){return ok!==false&&wanted()&&prefs().mode!=='2d'&&!!gl;}
    function init(){
        if(ok!==null)return ok;if(!ensureDom()||!M())return false;
        try{gl=canvas.getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:false})||canvas.getContext('experimental-webgl');}catch(e){gl=null;}
        if(!gl){ok=false;return false;}
        try{prog=compile(VS,FS);tprog=compile(TVS,TFS);}catch(e){console.warn('Salão 3D indisponível:',e);ok=false;gl=null;return false;}
        canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();built=false;});
        canvas.addEventListener('webglcontextrestored',()=>{try{prog=compile(VS,FS);tprog=compile(TVS,TFS);meshCache.clear();S.tex={};built=false;}catch(e){ok=false;}});
        ok=true;return true;
    }
    function applyPalette(){const hex=rulerColor();if(C.key===hex&&C._ok)return false;C=makePalette(hex);C._ok=1;
        const el=document.body,v=C.css;el.style.setProperty('--r3-h',v.h);el.style.setProperty('--r3-s',Math.min(55,v.s)+'%');return true;}
    function build(){
        applyPalette();
        [S.hall,S.floor].forEach(m=>{if(m)try{gl.deleteBuffer(m.b);}catch(e){}});[S.winQ,S.hgQ].forEach(b=>{if(b)try{gl.deleteBuffer(b);}catch(e){}});
        const HD=buildHall();S.hall=upload(HD);S.lights=GempireLook.lights([HD],{radius:9,gain:.42});S.floor=upload(buildFloor());
        const W=HALL.window,x=-HALL.x-.3;S.winQ=texQuad([[x,W.y0,W.z1],[x,W.y0,W.z0],[x,W.y1,W.z0],[x,W.y1,W.z1]]);
        const HG=HALL.hangar,hx=HALL.x+17;S.hgQ=texQuad([[hx,-6,HG.z0-14],[hx,-6,HG.z1+14],[hx,HG.y1+14,HG.z1+14],[hx,HG.y1+14,HG.z0-14]]);
        makeTex('win',512,512,paintWindow);makeTex('hg',256,256,paintHangar);S.winAt=performance.now();built=true;
    }
    // Mostra/esconde a sala conforme a tela; liga o laço de desenho só quando visível.
    function sync(){
        const want=wanted(),mode=prefs().mode;
        if(want&&mode!=='2d')init();
        const on=active();
        if(canvas){canvas.classList.toggle('hidden',!on);}
        if(ui){ui.classList.toggle('hidden',!want);ui.classList.toggle('r3-off',!on);const b=ui.querySelector('.r3-back3d');if(b)b.classList.toggle('hidden',!(want&&mode==='2d'&&ok!==false));}
        document.body.classList.toggle('room3d-on',on);
        if(on&&!S.entered){S.entered=true;rebuild();if(isMobile()&&state.drawerOpen)toggleDrawer(false);}
        if(!on){S.entered=false;if(S.dlg)closeDlg();}
        if(on&&!raf){last=performance.now();raf=requestAnimationFrame(frame);}
    }

    // ------------------------------------------------------------ desenho
    function resize(){const r=canvas.getBoundingClientRect();const dpr=Math.min(window.devicePixelRatio||1,isMobile()?1.5:1.75);
        const w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}S.w=r.width;S.h=r.height;}
    function drawMesh(m,M4,dim,tint,alpha){const u=prog.u;if(S.cur!==prog.p){gl.useProgram(prog.p);S.cur=prog.p;}bindMesh(m);gl.uniformMatrix4fv(u.uM,false,M4);gl.uniform1f(u.uDim,dim);gl.uniform3fv(u.uTint,tint||[0,0,0]);gl.uniform1f(u.uAlpha,(alpha==null?1:alpha)*(S.ga||1));gl.drawArrays(gl.TRIANGLES,0,m.n);}
    function drawTex(buf,tex,R,dim,mir){gl.useProgram(tprog.p);S.cur=tprog.p;const u=tprog.u,a=tprog.a;gl.uniformMatrix4fv(u.uVP,false,S.vp);gl.uniformMatrix4fv(u.uR,false,R);gl.uniform1f(u.uDim,dim);gl.uniform1f(u.uMirror,mir);
        gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(a.aP);gl.vertexAttribPointer(a.aP,3,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(a.aT);gl.vertexAttribPointer(a.aT,2,gl.FLOAT,false,20,12);
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex.t);gl.uniform1i(u.uS,0);gl.drawArrays(gl.TRIANGLES,0,6);gl.disableVertexAttribArray(a.aT);}
    function entMatrix(e,t){
        let y=e.y,yaw=e.yaw||0,s=1;const calm=prefs().calm;
        if(e.bob&&!calm)y+=Math.sin(t*1.6)*.03;
        if(e.walk&&!calm&&!(e.mesh&&M().hasRig&&M().hasRig(e.mesh.caste)))y+=Math.abs(Math.sin(t*7))*.06;
        if(e.holo)y+=calm?0:Math.sin(t*1.3)*.08;
        if(e.ship&&!calm)y+=Math.sin(t*.8+e.x)*.25;
        if(e.mesh&&e.kind!=='diamond'&&e.mesh.caste!=='diamond')s=GEM_SCALE;
        if(e.sc)s=e.sc;
        if(S.kfx&&S.kfx[e.id]){const o=kfxOff(e,t);return model(e.x+o[0],y+o[1],e.z+o[2],yaw+o[3],s);}
        return model(e.x,y,e.z,yaw,s);
    }
    // Desenha uma entidade (corpo); BS = escala extra (poof) e flash = clarão branco.
    function drawEnt(e,t,mir,dim,BS,flash,PSr){let m=null;if(e.fus){drawFusing(e,t,dim);return;}const hov=!mir&&(S.hover===e.id||S.sel===e.id&&S.dlg);const EM=BS?mul(entMatrix(e,t),BS):entMatrix(e,t);
        if(e.mesh){const rg=gemRig(e.mesh);if(rg){const calm=prefs().calm,L=rg.rig.legLen||.6;let hovG=null;
                const sp=e.speed||6.5,ck=atkClip(e,t),pw=S.pow&&S.pow[e.id]>t,canRun=e.run&&rg.rig.clips&&(rg.rig.clips.includes('run')||!!rg.rig.parts.shinL),lc=canRun?'run':'walk',PO={freq:canRun?Math.min(2.3,sp/(L*2.5)):Math.min(2.6,sp/(4*L*.41)),dash:e.dash!=null?e.dash:rg.rig.H*1.3,power:pw},cl=ck?ck.c:e.clip&&rg.rig.clips&&rg.rig.clips.includes(e.clip)?e.clip:e.walk?lc:'idle',ct=ck?ck.dt:calm?0:t+(e.phase||0);if(ck&&e.walk&&!calm)PO.loco={clip:lc,t:t+(e.phase||0),freq:PO.freq,w:1};if(e.dArms>0)PO.dArms=e.dArms;// golpe em movimento: pernas da corrida, tronco e braços do golpe
                const KX=kfxAnim(e,rg.rig,t,cl,ct);if(KX&&KX.dim)dim*=KX.dim;const PM=KX?M().poseMatrices(rg.rig,KX.clip,KX.t,{}):M().poseMatrices(rg.rig,cl,ct,PO);
                if(pw&&!flash&&M().fxOf){const F=M().fxOf(rg.rig,cl,ct,PO);if(F.glow)flash=null,hovG=F.glow;}
                const tnt=flash?[flash,flash,flash]:KX&&KX.tint?KX.tint:hovG||(hov?[.09,.07,.14]:e.vision&&!calm?(k=>[.04*k,.08*k,.18*k])(.5+.5*Math.sin(t*2.2)):null),AP=[];SKM=PSr?null:(nm=>PM[nm]&&mul(EM,PM[nm]));for(const n in rg.b){const al=rg.rig.parts[n].alpha;if(al)AP.push([n,al]);else{const RM=PSr&&M().reformMat?M().reformMat(PSr,rg.rig,PM[n],n):null;drawMesh(rg.b[n],mul(EM,RM?mul(RM,PM[n]):PM[n]),dim,tnt,1);}}
                if(AP.length){gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);AP.forEach(([n,al])=>drawMesh(rg.b[n],mul(EM,PM[n]),dim,tnt,al));gl.depthMask(true);gl.disable(gl.BLEND);}SKM=null;return;}
            m=gemMesh(e.mesh);}else if(e.pgem){drawPearlGem(e,t,mir,dim,hov);return;}else if(e.holo){if(!mir)return;m=holoMesh();}else if(e.ship)m=shipMesh();else if(e.nship)m=nfShipMesh(e.nship.gun);else if(e.rack)m=nfRackMesh();else if(e.sil)m=silMesh(e.sil.c,e.sil.seated);if(!m)return;
        const tint=hov?[.09,.07,.14]:e.holo?[0,.02,.05]:null;drawMesh(m,EM,dim,flash?[flash,flash,flash]:tint,e.holo?.82:1);}
    // ------------------------------------------------------------ gem da Pérola na almofada
    function pgemInfo(){let key='';try{key=JSON.stringify(GempirePearl.look());}catch(e){}if(S.pgK===key&&S.pgC)return S.pgC;S.pgK=key;let col=[.97,.93,.9];
        try{const r=M().rig(Object.assign({caste:'pearl',seed:String(GempirePearl.seed())},GempirePearl.look()));if(r&&r.gemCol)col=r.gemCol;}catch(e){console.warn('Pérola (gem):',e);}S.pgC=col;return col;}
    function cushionMesh(){const K='cushion|'+C.key;let m=meshCache.get(K);if(!m){const rgb=a=>'#'+a.map(v=>Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join('');m=upload(M().pearlCushion({color:rgb(C.banner),color2:rgb(C.throne2),gold:rgb(C.gold)}).data);meshCache.set(K,m);}return m;}
    function pgemMesh(){const col=pgemInfo(),K='pgem|'+col.join(',');let m=meshCache.get(K);if(!m){m=upload(M().stoneMesh({caste:'pearl',color:col,s:.11}).data);meshCache.set(K,m);}return m;}
    // altura (acima da almofada) e giro da gem; aw = 0..1 do despertar
    function pgemPose(t){const A=S.pAw,aw=A?Math.min(1,(t-A.t0)/2.4):0,ez=aw*aw*(3-2*aw),calm=prefs().calm;return {aw,lift:.06+ez*.85+(calm?0:Math.sin(t*1.8)*(.012+ez*.04)),spin:calm?0:(t*.4+(A?Math.pow(Math.max(0,t-A.t0),2)*1.6:0))};}
    function drawPearlGem(e,t,mir,dim,hov){const EM=entMatrix(e,t);drawMesh(cushionMesh(),EM,dim,hov?[.06,.05,.1]:null,1);
        const P=pgemPose(t),G=mul(EM,model(0,.56+P.lift,0,P.spin,1)),gl0=.08+.07*Math.sin(t*2.4),k=P.aw;drawMesh(pgemMesh(),G,dim,[gl0+k*.35,gl0+k*.32,gl0+k*.3+.02],1);}
    function pearlAwaken(){if(S.pAw)return;S.pAw={t0:performance.now()/1000};closeDlg&&S.dlg&&closeDlg();
        setTimeout(()=>{try{if(window.GempirePearlCreator)GempirePearlCreator.open({onClose:()=>{S.pAw=null;rebuild();}});else S.pAw=null;}catch(e){console.error(e);S.pAw=null;}},2600);}
    // formação de fusão das Rubis (cena do GempireModels.rubyFusion: caminhada, pirâmide, brilho, clarão e a fusão crescendo)
    function drawFusing(e,t,dim){const G=e.fus;if(!G.scene)return;const sc=G.scene.at(t-G.t0),EM=entMatrix(e,t);e._fs=sc;
        sc.items.forEach(it=>{const rg=gemRig(it.k<0?G.fopt:G.opts[it.k]);if(!rg)return;const PM=M().poseMatrices(rg.rig,it.clip,it.t,it.o||{}),WM=mul(EM,it.W),tn=it.o&&it.o.tint;
            SKM=nm=>PM[nm]&&mul(WM,PM[nm]);for(const n in rg.b){if(rg.rig.parts[n].alpha)continue;drawMesh(rg.b[n],mul(WM,PM[n]),dim,tn,1);}SKM=null;});}
    // Ataque de demonstração em andamento: {c:clipe, dt:tempo desde o toque} ou null
    function atkClip(e,t){const at=S.atk&&S.atk[e.id];if(at==null)return null;const c=(S.atkC&&S.atkC[e.id])||'attack',dur=M().clipLen?M().clipLen(c):1.5;return t-at<dur?{c,dt:t-at}:null;}
    function scene(t,mir){
        const u=prog.u,dim=mir?.55:1;gl.useProgram(prog.p);S.cur=prog.p;gl.uniform1f(u.uMirror,mir?1:0);gl.uniformMatrix4fv(u.uR,false,mir?MIR:I4);
        drawMesh(S.hall,I4,dim);
        const L=poofList(t),busy=new Set(L.map(P=>P.src));
        for(const e of S.ents){if(busy.has(e.id)||e.hide)continue;drawEnt(e,t,mir,dim);}
        kfxDrawSolid(t,dim);kfxGhosts(t,mir,dim,busy);
        if(S.nfb)S.nfb.forEach(b=>drawMesh(nfBoltMesh(),model(b.x,b.y,b.z,b.yaw||0,1),dim,null,1));
        // Gems poofando: desenhadas pela "foto" tirada no instante do poof (a entidade pode já ter saído do censo)
        for(const P of L){const e=P.ent,st=P.st,EM0=entMatrix(e,t);
            st.stones.forEach((SM,i)=>{if(SM)drawMesh(stoneBuf(P,i),mul(EM0,SM),dim,null,1);});
            (st.shards||[]).forEach(sh=>drawMesh(stoneBuf(P,sh.i,'shattered'),mul(EM0,sh.M),dim,null,1));
            if(st.body.show){const sp=st.body.spread&&M().reformMat&&gemRig(e.mesh),k=sp?1:st.body.scale,h=P.info.H*.5;drawEnt(e,t,mir,dim,[k,0,0,0,0,k,0,0,0,0,k,0,0,h*(1-k),0,1],st.body.flash,sp?st:null);}}
        drawTex(S.winQ,S.tex.win,mir?MIR:I4,mir?.4:1.08,mir?1:0);drawTex(S.hgQ,S.tex.hg,mir?MIR:I4,mir?.4:1,mir?1:0);
    }
    // Poof: S.poofs[chave] = {t0, info, ent (foto), src}. Poof de teste (API) se reforma em REFORM s; poof vindo do
    // jogo (Gem derrotada, ferida ou estilhaçada) deixa a pedra no chão por STAY s — a Gem saiu do censo.
    const REFORM=7,STAY=25;
    function poofEnt(id,opts){opts=opts||{};const e=typeof id==='object'?id:S.ents.find(x=>x.id===id);if(!e||!e.mesh||!M().poofInfo)return false;S.poofs=S.poofs||{};
        if(Object.values(S.poofs).some(P=>P.src===e.id))return false;const key=e.id+'#'+Math.round(performance.now()*1000)%1e9;
        S.poofs[key]={t0:performance.now()/1000,src:e.id,ent:Object.assign({},e,{walk:false}),stay:opts.stay||0,info:M().poofInfo(Object.assign({},e.mesh,{reformAt:opts.stay?0:REFORM,shatter:!!opts.shatter}))};return true;}
    function poofList(t){if(!S.poofs)return [];const out=[];for(const k in S.poofs){const P=S.poofs[k],dt=t-P.t0;P.st=M().poofAt(P.info,dt);
            if((P.st.phase==='reform'&&P.st.done)||(P.stay&&dt>P.stay)){if(P.sb&&gl)Object.values(P.sb).forEach(b=>{try{gl.deleteBuffer(b.b);}catch(e){}});delete S.poofs[k];continue;}
            out.push(P);}return out;}
    function stoneBuf(P,i,state){const k=(state||'s')+i;P.sb=P.sb||{};if(!P.sb[k])P.sb[k]=upload(M().stoneMesh(P.info.stones[i],state).data);return P.sb[k];}
    // Fumaça: sprites virados para a câmera, borda suave e textura de ruído (shader próprio).
    let sprog=null,squad=null;
    function drawSmoke(t){const L=poofList(t).map(P=>({EM:entMatrix(P.ent,t),puffs:P.st.puffs}));if(!M().SMOKE_VS)return;
        if((S.atkC||S.pow)&&M().fxOf)for(const e of S.ents){const ck=atkClip(e,t),pw=S.pow&&S.pow[e.id]>t;if(!ck&&!pw)continue;const rg=gemRig(e.mesh);if(!rg)continue;const F=M().fxOf(rg.rig,ck?ck.c:e.walk?'walk':'idle',ck?ck.dt:t+(e.phase||0),{dash:rg.rig.H*1.3,power:pw});if(F.puffs.length)L.push({EM:entMatrix(e,t),puffs:F.puffs});}
        for(const e of S.ents)if(e.fus&&e._fs&&e._fs.puffs.length)L.push({EM:entMatrix(e,t),puffs:e._fs.puffs});
        {const e=S.ents.find(x=>x.pgem);if(e&&!prefs().calm){const P=pgemPose(t),EM=entMatrix(e,t),c=[EM[12],EM[13]+(.56+P.lift)*(e.sc||1),EM[14]],k=P.aw,pf=[{p:c,r:.22+.1*Math.sin(t*2.4)+k*.9,c:[1,.95,.9],a:.16+k*.5,add:true,sd:1}];
            if(k>0)for(let i=0;i<8;i++){const a=t*1.4+i*.785,rr=.25+.35*k;pf.push({p:[c[0]+Math.cos(a)*rr,c[1]+Math.sin(t*3+i)*.15*k,c[2]+Math.sin(a)*rr],r:.07+.05*k,c:[1,.97,.92],a:.5*k,add:true,sd:i+2});}
            L.push({EM:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],puffs:pf});}}
        if(FP.puffW&&FP.puffW.length)L.push({EM:I4,puffs:FP.puffW});
        if(!L.length)return;
        if(!sprog){sprog=compile(M().SMOKE_VS,M().SMOKE_FS);squad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,squad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),gl.STATIC_DRAW);}
        const V=S.view,u=sprog.u,a=sprog.a;gl.useProgram(sprog.p);S.cur=sprog.p;gl.uniformMatrix4fv(u.uVP,false,S.vp);gl.uniform3fv(u.uRt,[V[0],V[4],V[8]]);gl.uniform3fv(u.uUp,[V[1],V[5],V[9]]);
        gl.bindBuffer(gl.ARRAY_BUFFER,squad);gl.enableVertexAttribArray(a.aQ);gl.vertexAttribPointer(a.aQ,2,gl.FLOAT,false,8,0);
        for(const pass of [0,1]){if(pass)gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ZERO,gl.ONE);for(const P of L){const EM=P.EM;for(const p of P.puffs){if(!p.add!==!pass)continue;const q=p.p,w=[EM[0]*q[0]+EM[4]*q[1]+EM[8]*q[2]+EM[12],EM[1]*q[0]+EM[5]*q[1]+EM[9]*q[2]+EM[13],EM[2]*q[0]+EM[6]*q[1]+EM[10]*q[2]+EM[14]];
            gl.uniform3fv(u.uC,w);gl.uniform1f(u.uS,p.r);gl.uniform3fv(u.uCol,p.c);gl.uniform1f(u.uA,p.a);gl.uniform1f(u.uSeed,p.sd||0);gl.drawArrays(gl.TRIANGLES,0,6);}}}
        gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.disableVertexAttribArray(a.aQ);}
    // Gems que o jogo poofa ou estilhaça no Homeworld: a Gem certa do salão faz o poof.
    window.addEventListener('gempire-gem-fate',ev=>{try{const d=ev.detail||{};if(d.planet!=='homeworld'||!active())return;
        let n=Math.max(1,Math.min(4,d.n|0));const cand=S.ents.filter(e=>e.mesh&&e.mesh.caste===d.caste).reverse();
        for(const e of cand){if(n<=0)break;if(poofEnt(e,{stay:STAY,shatter:d.kind==='shatter'}))n--;}
    }catch(e){}});
    function frame(now){
        raf=0;if(!active()){sync();return;}
        const dt=Math.min(.05,(now-last)/1000);last=now;const t=now/1000;
        if(!built)build();
        resize();
        // Teclado e suavização do olhar
        const ks=S.keys,kv=1.6*dt*prefs().sens;if(ks.arrowleft||ks.a)S.tyaw=clampYaw(S.tyaw+kv);if(ks.arrowright||ks.d)S.tyaw=clampYaw(S.tyaw-kv);
        if(ks.arrowup||ks.w)S.tpitch=Math.min(.55,S.tpitch+kv*.7);if(ks.arrowdown||ks.s)S.tpitch=Math.max(-.95,S.tpitch-kv*.7);
        const sm=prefs().calm?1:Math.min(1,dt*12);S.yaw+=(S.tyaw-S.yaw)*sm;S.pitch+=(S.tpitch-S.pitch)*sm;
        // Respiração sutil da câmera (desligável)
        const br=prefs().calm?0:Math.sin(t*.7)*.012;
        if(now-S.stamp>1000)rebuild();stepVisitor(dt);stepPatrol(dt);stepRaid(dt);if(S.gala)stepGala(dt);else{stepSaph(dt);stepJades(dt);stepAquas(dt);stepMorgs(dt);stepPyros(dt);stepOffs(dt);}stepGuardSwap(dt);stepNeph(dt);nfSync();
        
        const aspect=S.w/S.h,fy=(S.fov*(aspect<.8?1.22:1))*Math.PI/180;
        S.view=view(S.eye,S.yaw,S.pitch+br);S.vp=mul(persp(fy,aspect,.1,240),S.view);try{fpFrameStep(t,dt);}catch(err){FP.P=null;console.warn('primeira pessoa:',err);}
        if(S.post===undefined)S.post=GempireLook.post(gl);const PP=S.post,usePost=!!(PP&&PP.begin(canvas.width,canvas.height));
        gl.viewport(0,0,canvas.width,canvas.height);
        const fog=C.fog;gl.clearColor(fog[0],fog[1],fog[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
        gl.useProgram(prog.p);S.cur=prog.p;const u=prog.u;gl.uniformMatrix4fv(u.uVP,false,S.vp);gl.uniform3fv(u.uEye,S.eye);gl.uniform3fv(u.uFog,fog);gl.uniform3fv(u.uAmb0,C.amb0);gl.uniform3fv(u.uAmb1,C.amb1);gl.uniform3fv(u.uKey,C.key);gl.uniform3fv(u.uFill,C.fill);if(!C.shTint){C.shTint=GempireLook.shadowTint(C.amb1);C.rim=C.amb1.map(v=>Math.min(1,v*.7+.25));}gl.uniform3fv(u.uShTint,C.shTint);gl.uniform3fv(u.uRim,C.rim);GempireLook.setLights(gl,prog,S.lights);gl.uniform3fv(u.uLamp,C.lamp);gl.uniform1f(u.uTime,t);
        // 1) reflexo no piso; 2) piso translúcido; 3) salão
        scene(t,true);
        gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);
        gl.useProgram(prog.p);S.cur=prog.p;gl.uniform1f(u.uMirror,0);gl.uniformMatrix4fv(u.uR,false,I4);drawMesh(S.floor,I4,1,null,.66);
        gl.depthMask(true);gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT);
        // o piso volta a escrever profundidade para o resto da cena
        gl.colorMask(false,false,false,false);drawMesh(S.floor,I4,1,null,1);gl.colorMask(true,true,true,true);
        scene(t,false);
        gl.enable(gl.BLEND);gl.depthMask(false);drawSmoke(t);gl.useProgram(prog.p);S.cur=prog.p;const e=S.ents.find(x=>x.holo);if(e)drawMesh(holoMesh(),entMatrix(e,t),1,S.hover==='holo'?[.08,.12,.16]:[0,.03,.06],.5);kfxDrawGlass(t);gl.depthMask(true);gl.disable(gl.BLEND);
        if(usePost)PP.end({near:.1,far:240,fov:fy,aoWorld:.55,ao:.8,tint:C.shTint,bloom:.55});
        // braços em primeira pessoa: depois do pós-processamento (a oclusão de tela não entende um objeto tão perto)
        if(FP.P){gl.viewport(0,0,canvas.width,canvas.height);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);fpDraw(t);}
        tagUpdate();
        raf=requestAnimationFrame(frame);
    }
    // ------------------------------------------------------------ primeira pessoa: os braços da Diamante do jogador
    // A câmera do salão é o olhar da Suprema no trono, e só os braços dela aparecem, desenhados por cima da cena.
    // Parada, as mãos respiram e fazem gestos pequenos (olhar a palma, uma faísca entre os dedos, tamborilar, girar o
    // pulso). Com Q (ou o botão ✦) ela lança a própria cinese na Gem mirada: cada cinese tem o seu gesto, o seu efeito
    // no ar e o seu efeito na Gem. É só apresentação: nenhuma regra do jogo muda, e quem é poofada se reforma.
    const FP={key:'',A:null,busy:false,idle:null,nextIdle:0,cast:null,cd:0,P:null,vt:0,ts:1};// vt: relógio próprio (ts = escala, para testes)
    const fv={sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
        cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len:a=>Math.hypot(a[0],a[1],a[2]),nrm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l];},
        lerp:(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k]};
    // s: gesto (proj = disparo de uma mão, beam = feixe das duas, lift = erguer, mind = pulso mental, earth = brota do chão)
    // c: cor (null = brilho da Diamante, 'iri' = iridescente) · re: reação da Gem · poof: a Gem é poofada no fim
    const KIN={
        'Pirocinese':{s:'proj',c:[1,.5,.14],c2:[1,.86,.4],re:'burn',poof:1},
        'Eletrocinese':{s:'beam',c:[.62,.86,1],c2:[1,1,1],re:'shock',poof:1,zig:1},
        'Manipulação de Energia':{s:'beam',c:null,re:'blast',poof:1},
        'Criocinese':{s:'proj',c:[.72,.92,1],c2:[1,1,1],re:'freeze'},
        'Cinese Gravitacional':{s:'lift',c:[.5,.32,.92],re:'slam'},
        'Possessão':{s:'mind',c:[.86,.3,.92],re:'obey'},
        'Apatia':{s:'mind',c:[.62,.66,.76],re:'apathy'},
        'Telecinese':{s:'lift',c:null,re:'float'},
        'Ilusão':{s:'mind',c:'iri',re:'ghost'},
        'Ressonância':{s:'mind',c:[1,.84,.44],re:'shake'},
        'Hidrocinese':{s:'beam',c:[.32,.64,1],c2:[.8,.93,1],re:'push'},
        'Aerocinese':{s:'lift',c:[.86,1,.95],re:'spin'},
        'Geocinese':{s:'earth',c:[.78,.52,.3],re:'rock'},
        'Cristalocinese':{s:'proj',c:null,re:'encase',shard:1},
        'Magnetocinese':{s:'lift',c:[1,.36,.36],c2:[.4,.55,1],re:'pull'},
        'Fotocinese':{s:'beam',c:[1,.97,.8],c2:[1,1,1],re:'blind'},
        'Umbracinese':{s:'earth',c:[.22,.1,.32],re:'shadow',dark:1},
        'Cronocinese':{s:'mind',c:[.95,.85,.42],re:'slow'},
        'Fitocinese':{s:'earth',c:[.42,.9,.36],re:'vines'},
        'Empatia':{s:'mind',c:[1,.56,.76],re:'calm'},
        'Precognição':{s:'mind',c:[.7,.86,1],re:'foresee'}};
    // duração do gesto e instante do efeito, por estilo
    const KSTY={proj:{D:1.5,hit:.62},beam:{D:2.1,hit:.6},lift:{D:2.7,hit:.62},mind:{D:2.2,hit:.78},earth:{D:2,hit:.95}};
    const fpEz=x=>x<=0?0:x>=1?1:x*x*(3-2*x),fpEnv=(u,a,b,D)=>fpEz(u/a)*fpEz((D-u)/b);
    function fpKin(){const fd=state&&state.firstDiamond;if(!fd)return null;let k=null;try{k=typeof ensureDiamondKinesis==='function'?ensureDiamondKinesis(fd):fd.kinesis;}catch(e){k=fd.kinesis;}return k&&k.name?k:null;}
    function fpCfg(){const k=fpKin(),n=k&&KIN[k.name]?k.name:'Manipulação de Energia';return Object.assign({name:n},KIN[n]);}
    // cores dos efeitos: saem da paleta da Diamante (cor e brilho), com só um toque da cor própria de cada cinese
    function fpPal(){const fd=state&&state.firstDiamond||{},k=(fd.colorHex||'')+'|'+(fd.glowHex||'');if(FP.palK!==k){const h=rgbOf(fd.colorHex||'#e2e8f0'),g=rgbOf(fd.glowHex||fd.colorHex||'#38bdf8');FP.palK=k;FP.pal={h,g,l:h.map(v=>v*.45+.55),gl:g.map(v=>v*.7+.3)};}return FP.pal;}
    function fpCol(cfg,t,alt){const P=fpPal(),mx=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k),cl=c=>c.map(v=>Math.max(0,Math.min(1,v)));
        if(cfg.c==='iri')return cl(mx(alt?P.l:P.gl,mx(P.gl,P.l,.5+.5*Math.sin(t*2.6)),.8));
        if(cfg.dark)return cl(mx(alt?P.h:P.g,[0,0,0],alt?.55:.7));
        const w=.5+.5*Math.sin(t*1.7+(alt?2:0));// pulsa entre a cor e o brilho dela
        if(alt)return cl(mx(cfg.c2||[1,1,1],mx(P.l,P.gl,w*.5),.62));
        return cl(mx(cfg.c||P.gl,mx(P.gl,P.l,w*.35),cfg.c?.62:.5));}
    // braços próprios da primeira pessoa: malha em partes (braço, antebraço, palma, três falanges por dedo e o polegar),
    // para a mão ter dedos que dobram. Repouso: braço pendurado ao longo de −Y, palma virada para −X, polegar em +Z
    // (mão esquerda; a direita é o espelho em X). Pele clara da cor da Diamante, bracelete facetado e unhas no brilho dela.
    const FPD={a:1.12,f:.92,hs:.88};
    function fpPush(D,p,n,c,e){D.push(p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2],e);}
    // tubo ao longo de pts [x,y,z,rx,rz] (rx no eixo X, rz no eixo perpendicular), tampas arredondadas opcionais
    function fpTube(D,pts,n,col,e,o){o=o||{};const R=[];for(let k=0;k<pts.length;k++){const p=pts[k],q0=pts[Math.max(0,k-1)],q1=pts[Math.min(pts.length-1,k+1)],T=fv.nrm(fv.sub(q1,q0));
            let U=fv.sub([1,0,0],fv.mul(T,T[0]));if(fv.len(U)<.2)U=fv.sub([0,0,1],fv.mul(T,T[2]));U=fv.nrm(U);const W=fv.cross(T,U),ring=[];
            for(let i=0;i<=n;i++){const a=i/n*Math.PI*2+(o.rot||0),c=Math.cos(a),s=Math.sin(a);ring.push({p:fv.add(p,fv.add(fv.mul(U,c*p[3]),fv.mul(W,s*(p[4]??p[3])))),n:o.flat?null:fv.nrm(fv.add(fv.mul(U,c/p[3]),fv.mul(W,s/(p[4]??p[3]))))});}R.push({ring,T,p});}
        const tri=(A,B,C)=>{if(o.flat){const nn=fv.nrm(fv.cross(fv.sub(B.p,A.p),fv.sub(C.p,A.p)));fpPush(D,A.p,nn,col,e);fpPush(D,B.p,nn,col,e);fpPush(D,C.p,nn,col,e);}else{fpPush(D,A.p,A.n,col,e);fpPush(D,B.p,B.n,col,e);fpPush(D,C.p,C.n,col,e);}};
        for(let k=0;k<R.length-1;k++)for(let i=0;i<n;i++){const a=R[k].ring[i],b=R[k].ring[i+1],c=R[k+1].ring[i+1],d=R[k+1].ring[i];tri(a,b,c);tri(a,c,d);}
        [[0,-1],[R.length-1,1]].forEach(([k,sg])=>{const r=R[k],tip={p:fv.add(r.p,fv.mul(r.T,sg*(o.cap??.5)*Math.min(r.p[3],r.p[4]??r.p[3]))),n:fv.mul(r.T,sg)};for(let i=0;i<n;i++)sg>0?tri(r.ring[i],tip,r.ring[i+1]):tri(r.ring[i+1],tip,r.ring[i]);});}
    function fpBall(D,c,r,col,e){const la=6,lo=10;for(let i=0;i<la;i++)for(let j=0;j<lo;j++){const P=(a,b)=>{const t=Math.PI*a/la,f=Math.PI*2*b/lo,n=[Math.sin(t)*Math.cos(f),Math.cos(t),Math.sin(t)*Math.sin(f)];return {p:[c[0]+n[0]*r[0],c[1]+n[1]*r[1],c[2]+n[2]*r[2]],n};};
        const A=P(i,j),B=P(i+1,j),C=P(i+1,j+1),Dd=P(i,j+1);[[A,B,C],[A,C,Dd]].forEach(q=>q.forEach(v=>fpPush(D,v.p,v.n,col,e)));}}
    // dedos: [z da junta, comprimento, raio]; as juntas ficam em y = −palma
    const FPF=[[.105,.37,.042],[.035,.41,.044],[-.035,.38,.041],[-.1,.3,.036]],FPPH=[.46,.3,.24];
    function fpBuild(){const fd=state&&state.firstDiamond||{},c=rgbOf(fd.colorHex||'#e2e8f0'),gw=rgbOf(fd.glowHex||fd.colorHex||'#e2e8f0'),skin=c.map(v=>Math.min(1,v*.5+.5)),skin2=skin.map(v=>v*.93);
        const accent=gw.map(v=>Math.min(1,v*.7+.3)),nail=gw.map(v=>Math.min(1,v*.55+.45)),{a,f,hs}=FPD,W0=[0,-(a+f),0],hp=.34*hs;
        const side=mx=>{const X=p=>[p[0]*mx,p[1],p[2]],up=[],fo=[],pa=[],P={};
            fpTube(up,[[0,.04,0,.16,.15],[0,-.18*a,0,.165,.17],[0,-.45*a,.012,.145,.16],[0,-.78*a,0,.12,.125],[0,-a,0,.108,.112]].map(p=>X(p).concat(p.slice(3))),14,skin,.03);
            fpBall(up,X([0,-a,0]),[.11,.11,.11],skin,.03);
            fpTube(fo,[[0,-a,0,.112,.115],[0,-a-.2*f,-.01,.118,.132],[0,-a-.55*f,0,.092,.108],[0,-a-.92*f,0,.066,.088],[0,-a-f,0,.064,.086]].map(p=>X(p).concat(p.slice(3))),14,skin,.03);
            // bracelete facetado
            fpTube(fo,[[0,-a-.8*f,0,.084,.102],[0,-a-.84*f,0,.094,.112],[0,-a-.9*f,0,.091,.109],[0,-a-.93*f,0,.078,.096]].map(p=>X(p).concat(p.slice(3))),8,accent,.32,{flat:true,rot:Math.PI/8});
            // palma (chata: fina em X, larga em Z) e pulso
            const py=W0[1];fpBall(pa,X([0,py,0]),[.07,.07,.085],skin,.03);
            fpTube(pa,[[-.005,py+.02,0,.055,.085],[-.01,py-.1*hs,0,.06,.125],[-.01,py-.26*hs,0,.056,.14],[-.006,py-hp,0,.048,.13]].map(p=>X(p).concat(p.slice(3))),12,skin,.03,{cap:.3});
            P.pa=pa;P.up=up;P.fo=fo;P.fg=[];
            // dedos: três falanges cada, com a junta como pivô
            FPF.forEach(([z,L,r],i)=>{const segs=[];let y=py-hp+.02*hs;const J=[];for(let k=0;k<3;k++){const l=L*hs*FPPH[k],r0=r*hs*(1-.13*k),r1=r0*.86,D=[];J.push(X([0,y,z*hs]));
                    fpTube(D,[[0,y,z*hs,r0,r0*1.04],[0,y-l,z*hs,r1,r1*1.04]].map(p=>X(p).concat(p.slice(3))),9,k?skin:skin2,.03,{cap:.6});
                    if(k===2)fpBall(D,X([.018*hs,y-l*.7,z*hs]),[r1*.45,l*.32,r1*.75],nail,.35);segs.push(D);y-=l;}
                P.fg.push({segs,J,ax:[0,0,-1]});});
            // polegar: sai da base da palma para a frente e para baixo, dobra na direção do centro da palma
            {const dir=fv.nrm([-.34,-.86,.38]),ax=fv.nrm(fv.cross(dir,[-.25,-.1,-1])),base=[-.03,py-.08*hs,.095*hs],L=[.15,.13,.1],segs=[],J=[];let p=base;
                for(let k=0;k<3;k++){const l=L[k]*hs,q=fv.add(p,fv.mul(dir,l)),r0=.05*hs*(1-.15*k),D=[];J.push(X(p));fpTube(D,[p.concat([r0,r0]),q.concat([r0*.85,r0*.85])].map(v=>X(v).concat(v.slice(3))),9,skin,.03,{cap:.6});
                    if(k===2)fpBall(D,X(fv.add(fv.lerp(p,q,.7),fv.mul(fv.nrm(fv.cross(ax,dir)),-.014*hs))),[r0*.4,r0*.4,r0*.4],nail,.35);segs.push(D);p=q;}
                P.fg.push({segs,J,ax:X(ax),th:1});}
            // a pedra dela, se estiver na mão (costas da mão direita)
            if(mx<0&&fd.gemPos==="hand"&&M().stoneMesh){try{const sm=M().stoneMesh({caste:"diamond",color:gw,s:.1*hs}).data,o=X([.068,py-.17*hs,0]);for(let i=0;i<sm.length;i+=10){pa.push(mx*sm[i+2]+o[0],sm[i+1]+o[1],-mx*sm[i]+o[2],mx*sm[i+5],sm[i+4],-mx*sm[i+3],sm[i+6],sm[i+7],sm[i+8],sm[i+9]);}}catch(e){}}
            const U=d=>upload(d);return {a,f,hs,S0:[0,0,0],E0:[0,-a,0],tip0:W0,W0,n0:[-1,0,0],mx,bu:U(up),bf:U(fo),bp:U(pa),fg:P.fg.map(g=>({J:g.J,ax:g.ax,th:g.th,b:g.segs.map(U)})),palm0:X([-.09,py-.2*hs,0])};};
        const A={L:side(1),R:side(-1)};A.Ls=a+f+.62*hs;return A;}
    function fpArms(){const fd=state&&state.firstDiamond||{},K=[fd.colorHex,fd.glowHex,fd.gemPos].join('|');if(FP.key!==K){FP.key=K;try{FP.A=fpBuild();}catch(e){console.warn('braços em primeira pessoa:',e);FP.A=null;}}return FP.A;}
    // rotação (4×4) em torno de um eixo que passa por P
    function fpRA(P,ax,an){const c=Math.cos(an),s=Math.sin(an),t=1-c,[x,y,z]=ax,R=[t*x*x+c,t*x*y+s*z,t*x*z-s*y,0, t*x*y-s*z,t*y*y+c,t*y*z+s*x,0, t*x*z+s*y,t*y*z-s*x,t*z*z+c,0, 0,0,0,1];
        const q=[R[0]*P[0]+R[4]*P[1]+R[8]*P[2],R[1]*P[0]+R[5]*P[1]+R[9]*P[2],R[2]*P[0]+R[6]*P[1]+R[10]*P[2]];R[12]=P[0]-q[0];R[13]=P[1]-q[1];R[14]=P[2]-q[2];return R;}
    const fpAp=(M4,p)=>[M4[0]*p[0]+M4[4]*p[1]+M4[8]*p[2]+M4[12],M4[1]*p[0]+M4[5]*p[1]+M4[9]*p[2]+M4[13],M4[2]*p[0]+M4[6]*p[1]+M4[10]*p[2]+M4[14]];
    // formas da mão: dobra de cada dedo (indicador…mínimo), polegar e abertura
    const HAND={relax:{c:[.32,.42,.52,.62],th:.22,sp:.06,w:.12},open:{c:[.04,.04,.07,.1],th:-.1,sp:.24,w:-.05},claw:{c:[.72,.78,.84,.9],th:.5,sp:.2,w:.2},
        point:{c:[.02,1.3,1.38,1.45],th:.85,sp:0,w:.05},fist:{c:[1.4,1.48,1.5,1.52],th:1.05,sp:0,w:.15},cup:{c:[.18,.2,.24,.3],th:.12,sp:.1,w:-.25},push:{c:[.06,.06,.1,.14],th:0,sp:.16,w:-.9}};
    const handMix=(A,B,k)=>({c:A.c.map((v,i)=>v+(B.c[i]-v)*k),th:A.th+(B.th-A.th)*k,sp:A.sp+(B.sp-A.sp)*k,w:A.w+(B.w-A.w)*k,fo:(A.fo||B.fo)?[0,1,2,3,4].map(i=>((A.fo||[])[i]||0)*(1-k)+((B.fo||[])[i]||0)*k):null});
    // quadro [d, p, d×p] e rotação que leva o quadro de repouso (espaço do modelo) ao alvo (espaço da câmera)
    function fpFrame(d,p){d=fv.nrm(d);let q=fv.sub(p,fv.mul(d,fv.dot(p,d)));if(fv.len(q)<1e-6){q=Math.abs(d[1])<.9?[0,1,0]:[1,0,0];q=fv.sub(q,fv.mul(d,fv.dot(q,d)));}q=fv.nrm(q);return [d,q,fv.cross(d,q)];}
    function fpMat(F0,F1,P0,P1){const R=[0,0,0,0,0,0,0,0,0];for(let i=0;i<3;i++)for(let j=0;j<3;j++){let s=0;for(let k=0;k<3;k++)s+=F1[k][i]*F0[k][j];R[i*3+j]=s;}
        const rp=[R[0]*P0[0]+R[1]*P0[1]+R[2]*P0[2],R[3]*P0[0]+R[4]*P0[1]+R[5]*P0[2],R[6]*P0[0]+R[7]*P0[1]+R[8]*P0[2]];
        return [R[0],R[3],R[6],0, R[1],R[4],R[7],0, R[2],R[5],R[8],0, P1[0]-rp[0],P1[1]-rp[1],P1[2]-rp[2],1];}
    const fpRot=(v,ax,a)=>{const c=Math.cos(a),s=Math.sin(a),k=fv.dot(ax,v),x=fv.cross(ax,v);return [v[0]*c+x[0]*s+ax[0]*k*(1-c),v[1]*c+x[1]*s+ax[1]*k*(1-c),v[2]*c+x[2]*s+ax[2]*k*(1-c)];};
    // braço de dois ossos: ombro S, alvo do pulso T, dica do cotovelo; roll gira a palma no eixo do antebraço; hd = forma da mão
    function fpSolve(A,S,T,hint,roll,hd){const a=A.a,f=A.f,D=fv.sub(T,S),dl=Math.max(a*.3,Math.min(fv.len(D),(a+f)*.992)),u=fv.nrm(D),ca=Math.max(-1,Math.min(1,(a*a+dl*dl-f*f)/(2*a*dl))),sa=Math.sqrt(1-ca*ca);
        let pl=fv.sub(hint,fv.mul(u,fv.dot(hint,u)));pl=fv.nrm(pl);const E=fv.add(S,fv.add(fv.mul(u,a*ca),fv.mul(pl,a*sa))),Tt=fv.add(S,fv.mul(u,dl));
        let n=fv.cross(fv.sub(E,S),fv.sub(Tt,E));if(fv.len(n)<1e-6)n=fv.cross(fv.sub(E,S),pl);n=fv.nrm(n);
        const Mu=fpMat(fpFrame(fv.sub(A.E0,A.S0),A.n0),fpFrame(fv.sub(E,S),n),A.S0,S),df=fv.sub(Tt,E),nf=fpRot(n,fv.nrm(df),roll);
        const Mf=fpMat(fpFrame(fv.sub(A.tip0,A.E0),A.n0),fpFrame(df,nf),A.E0,E),mx=A.mx,Mh=mul(Mf,fpRA(A.W0,[0,0,-1],hd.w*mx));
        const spr=[1.2,.4,-.4,-1.2],FM=A.fg.map((g,i)=>{const out=[];let Mc=Mh;const ex=(hd.fo&&hd.fo[i])||0;
            if(!g.th)Mc=mul(Mc,fpRA(g.J[0],[mx,0,0],-hd.sp*spr[i]*mx));
            for(let k=0;k<3;k++){const cv=g.th?hd.th*[.45,.8,.7][k]+ex*.6:(hd.c[i]+ex)*[.9,1.12,.8][k];Mc=mul(Mc,fpRA(g.J[k],g.ax,cv*mx));out.push(Mc);}return out;});
        return {Mu,Mf,Mh,FM,S,E,T:Tt,palm:fpAp(Mh,A.palm0)};}
    // câmera → mundo (a partir da matriz de vista)
    function fpCW(){const V=S.view,e=S.eye;return [V[0],V[4],V[8],0, V[1],V[5],V[9],0, V[2],V[6],V[10],0, e[0],e[1],e[2],1];}
    const fpW=(CW,p)=>[CW[0]*p[0]+CW[4]*p[1]+CW[8]*p[2]+CW[12],CW[1]*p[0]+CW[5]*p[1]+CW[9]*p[2]+CW[13],CW[2]*p[0]+CW[6]*p[1]+CW[10]*p[2]+CW[14]];
    const fpC=p=>{const V=S.view;return [V[0]*p[0]+V[4]*p[1]+V[8]*p[2]+V[12],V[1]*p[0]+V[5]*p[1]+V[9]*p[2]+V[13],V[2]*p[0]+V[6]*p[1]+V[10]*p[2]+V[14]];};
    // a Gem que ela mira: a apontada pelo cursor ou a mais perto do centro da tela
    function fpOk(e){return e&&e.mesh&&!e.hide&&!e.fus&&e.kind!=='diamond'&&e.mesh.caste!=='diamond'&&!(S.poofs&&Object.values(S.poofs).some(P=>P.src===e.id))&&!!gemRig(e.mesh);}
    function fpTarget(){const h=S.hover&&S.ents.find(x=>x.id===S.hover);if(fpOk(h))return h;let best=null,bd=Math.max(90,S.w*.3);
        for(const e of S.ents){if(!fpOk(e))continue;const H=gemRig(e.mesh).rig.H||1.8,p=project([e.x,e.y+H*.55,e.z]);if(!p||p.x<0||p.x>S.w||p.y<0||p.y>S.h)continue;const d=Math.hypot(p.x-S.w/2,p.y-S.h/2)+p.d*9;if(d<bd){bd=d;best=e;}}return best;}
    function fpAim(C,t){const e=C.id&&S.ents.find(x=>x.id===C.id);if(e&&!e.hide){const g=gemRig(e.mesh),H=(g&&g.rig.H)||1.8,o=kfxOff(e,t);C.H=H;C.aim=[e.x+o[0],e.y+o[1]+H*.55,e.z+o[2]];}return C.aim;}
    function fpCast(){const t=FP.vt;if(!active()||!FP.A||prefs().arms===false||FP.cast||t<FP.cd)return false;const cfg=fpCfg(),tg=fpTarget(),ST=KSTY[cfg.s];
        const C={t0:t,cfg,st:ST,id:tg&&tg.id,H:1.8,hitDone:false};if(!tg){const CW=fpCW();C.aim=fpW(CW,[0,-2,-22]);}else fpAim(C,t);
        FP.cast=C;FP.idle=null;FP.cd=t+ST.D+.35;fpHud(cfg.name+(tg?' em '+(tg.name||'uma Gem'):' no ar'));return true;}
    function fpHud(txt){const el=ui&&ui.querySelector('.r3-kin');if(!el)return;const cfg=fpCfg();el.classList.toggle('hidden',!FP.A||prefs().arms===false);const h='✦ '+esc(txt||cfg.name)+' <small>Q</small>';if(el._h!==h){el.innerHTML=h;el._h=h;}}
    // pose dos dois braços neste instante (espaço da câmera)
    function fpPose(t,dt){const A=FP.A;if(!A)return null;const Ls=A.Ls,calm=prefs().calm,sh=e=>[e*.4*Ls,-.37*Ls,.1*Ls],H=k=>Object.assign({},HAND[k]);
        const rest=e=>({T:[e*.24*Ls,-.3*Ls,-.62*Ls],h:[e,-.9,.3],r:FP.rr!=null?FP.rr:-1.1,hd:H('relax')});
        const P={L:rest(-1),R:rest(1)};if(FP.noIdle)FP.nextIdle=t+99;
        if(!calm){const b=Math.sin(t*1.15)*.011*Ls;P.L.T[1]+=b;P.R.T[1]+=b*.9;P.L.T[0]+=Math.sin(t*.55)*.007*Ls;P.R.T[0]+=Math.sin(t*.6+1)*.007*Ls;P.L.r+=.07*Math.sin(t*.8);P.R.r-=.07*Math.sin(t*.75+1.3);
            // os dedos nunca ficam parados de todo
            ['L','R'].forEach((s,j)=>{P[s].hd.fo=[0,1,2,3,4].map(i=>.06*Math.sin(t*.9+i*.7+j*2));});}
        const blend=(p,q,k)=>{if(k<=0)return;p.T=fv.lerp(p.T,q.T,k);p.h=fv.lerp(p.h,q.h||p.h,k);p.r+=((q.r??p.r)-p.r)*k;if(q.hd)p.hd=handMix(p.hd,q.hd,k);};
        // gestos de espera
        if(!FP.cast&&!calm){if(!FP.idle&&t>FP.nextIdle){const L=['olhar','estalo','tamborilar','pulso','punho','onda'],k=L[Math.floor(Math.random()*L.length)];FP.idle={k,t0:t,D:{olhar:3.4,estalo:2.4,tamborilar:2.6,pulso:2.6,punho:2.4,onda:2.8}[k]};}
            const I=FP.idle;if(I){const u=t-I.t0,w=fpEnv(u,.55,.6,I.D);
                if(I.k==='olhar'){// vira a palma para si e os dedos se fecham um a um, como quem sente o poder
                    const hd=H('cup');hd.fo=[0,1,2,3,4].map(i=>.7*Math.max(0,Math.sin(u*2.2-i*.45)));blend(P.R,{T:[.08*Ls,-.2*Ls,-.56*Ls],h:[1,-.6,.5],r:-1.9+.12*Math.sin(u*2),hd},w);}
                else if(I.k==='estalo'){// estalo de dedos: médio no polegar e solta
                    const hd=H('relax'),sn=u<1.1?fpEz((u-.5)/.5):1-fpEz((u-1.1)/.08);hd.c=[.6,.2+.9*sn,1.2,1.3];hd.th=.55+.35*sn;hd.fo=[0,0,0,0,0];blend(P.R,{T:[.16*Ls,-.22*Ls,-.6*Ls],h:[1,-.8,.3],r:-.4,hd},w);}
                else if(I.k==='tamborilar'){const hd=H('relax');hd.fo=[0,1,2,3,4].map(i=>i<4?.55*Math.max(0,Math.sin(u*11-(3-i)*.9)):0);hd.w=.35;blend(P.L,{T:fv.add(P.L.T,[0,-.02*Ls,0]),r:-1.3,hd},w);}
                else if(I.k==='pulso'){blend(P.R,{T:[.26*Ls,-.28*Ls,-.62*Ls],h:[1,-.9,.3],r:1.1*Math.sin(u*3.2),hd:Object.assign(H('open'),{w:.5*Math.sin(u*2.4)})},w);}
                else if(I.k==='punho'){const k=fpEz((u-.5)/.4)-fpEz((u-1.6)/.3);blend(P.L,{T:fv.add(P.L.T,[.02*Ls,.03*Ls,0]),hd:handMix(H('relax'),H('fist'),Math.max(0,k))},w);}
                else if(I.k==='onda'){const hd=H('open');hd.fo=[0,1,2,3,4].map(i=>.5*Math.max(0,Math.sin(u*5-i*.7)));blend(P.L,{T:[-.2*Ls,-.24*Ls,-.6*Ls],r:-1.5,hd},w);}
                if(u>I.D){FP.idle=null;FP.nextIdle=t+4+Math.random()*5;}}}
        // gesto da cinese
        const C=FP.cast;if(C){const u=t-C.t0,D=C.st.D,cfg=C.cfg,aimW=fpAim(C,t)||C.aim,aimC=fpC(aimW),g=fpEz(u/.4),back=fpEz((D-u)/.45);
            const aim=(e,k,o)=>{o=o||[e*.1*Ls,-.12*Ls,0];const d=fv.nrm(fv.sub(aimC,o));return fv.add(o,fv.mul(d,(k||.62)*Ls));};
            const gat={L:{T:[-.13*Ls,-.2*Ls,-.56*Ls],h:[-1,-.8,.3],r:-.2,hd:H('claw')},R:{T:[.13*Ls,-.2*Ls,-.56*Ls],h:[1,-.8,.3],r:-.2,hd:H('claw')}};
            const K={L:Object.assign({},P.L,{T:P.L.T.slice()}),R:Object.assign({},P.R,{T:P.R.T.slice()})};blend(K.L,gat.L,g);blend(K.R,gat.R,g);
            const rel=fpEz((u-.36)/.16),k=rel*back;
            if(cfg.s==='proj'){blend(K.R,{T:aim(1,.66),h:[1,-.5,.2],r:-.2,hd:H('push')},k);blend(K.L,{T:[-.36*Ls,-.4*Ls,-.5*Ls],h:[-1,-.9,.4],r:-1.2,hd:H('fist')},k);}
            else if(cfg.s==='beam'){const j=calm?0:.008*Ls;['L','R'].forEach(s=>{const e=s==='L'?-1:1,T=aim(e,.5,[e*.34*Ls,-.36*Ls,-.05*Ls]);T[0]+=Math.sin(t*37+e)*j;T[1]+=Math.cos(t*41)*j;blend(K[s],{T,h:[e,-.6,.2],r:-.2,hd:H('push')},k);});}
            else if(cfg.s==='lift'){const up=fpEz((u-.7)/.9),dn=cfg.re==='slam'?fpEz((u-1.75)/.15):0,T=aim(1,.56);T[1]+=(-.14+.32*up-.42*dn)*Ls;T[2]+=.1*Ls;
                blend(K.R,{T,h:[1,-.9,.2],r:-2.1+.5*dn,hd:dn>0?handMix(H('claw'),H('fist'),dn):handMix(H('cup'),H('claw'),up*.6)},k);blend(K.L,{T:[-.28*Ls,-.3*Ls,-.6*Ls],h:[-1,-.9,.3],r:-1.2,hd:H('open')},k*.7);}
            else if(cfg.s==='mind'){const T=aim(1,.6),w=calm?0:.025*Ls;T[0]+=Math.cos(u*5)*w;T[1]+=Math.sin(u*5)*w;const hd=H('open');hd.fo=[0,1,2,3,4].map(i=>.35*Math.max(0,Math.sin(u*6-i*.8)));
                blend(K.R,{T,h:[1,-.7,.2],r:-.2,hd:Object.assign(hd,{w:-.55})},k);blend(K.L,{T:[-.14*Ls,-.26*Ls,-.52*Ls],h:[-1,-.8,.3],r:-1.5,hd:H('point')},k);}
            else{const pr=fpEz((u-.4)/.25),up=fpEz((u-.8)/.18);['L','R'].forEach(s=>{const e=s==='L'?-1:1;blend(K[s],{T:[e*.22*Ls,(-.36-.08*pr+.24*up)*Ls,-.62*Ls],h:[e,-.8,.4],r:.6-2.6*up,hd:up>0?handMix(H('claw'),H('fist'),up):H('claw')},k);});}
            P.L=K.L;P.R=K.R;
            if(!C.hitDone&&u>=C.st.hit+(cfg.s==='proj'?fv.len(fv.sub(aimW,S.eye))/34:0)){C.hitDone=true;C.hitT=t;if(C.id)kfxStart(C.id,cfg,t);}
            if(u>D){FP.cast=null;fpHud();}}
        const out={};['L','R'].forEach(s=>{const e=s==='L'?-1:1,p=P[s];out[s]=fpSolve(FP.A[s],sh(e),p.T,p.h,p.r*e,p.hd);});return out;}
    // ---- reações das Gems
    const pickClip=(rig,L)=>{const c=rig.clips||[];for(const k of L)if(c.includes(k))return k;return 'idle';};
    const KRE={burn:{D:1.6},shock:{D:2},blast:{D:1.5},freeze:{D:4},slam:{D:2.9},obey:{D:3.6},apathy:{D:4},float:{D:3.6},ghost:{D:3},shake:{D:2.4},push:{D:2.8},
        spin:{D:2.6},rock:{D:3.2},encase:{D:4.2},pull:{D:2.6},blind:{D:2.6},shadow:{D:3.2},slow:{D:4.2},vines:{D:3.8},calm:{D:3.6},foresee:{D:2.6}};
    function kfxStart(id,cfg,t){const e=S.ents.find(x=>x.id===id);if(!e)return;const rt=performance.now()/1000;const g=gemRig(e.mesh),dx=e.x-S.eye[0],dz=e.z-S.eye[2],dl=Math.hypot(dx,dz)||1;S.kfx=S.kfx||{};
        S.kfx[id]={t0:t,cfg,re:cfg.re,D:(KRE[cfg.re]||{D:2.5}).D,dir:[dx/dl,dz/dl],H:(g&&g.rig.H)||1.8,ph:(e.phase||0)+rt};}
    // deslocamento visual da Gem afetada (não mexe em e.x/e.z: a lógica do salão segue igual)
    function kfxOff(e){const t=FP.vt,K=S.kfx&&S.kfx[e.id];if(!K)return [0,0,0,0];const u=t-K.t0,D=K.D,H=K.H,w=fpEnv(u,.35,.5,D),calm=prefs().calm;let x=0,y=0,z=0,yw=0;
        switch(K.re){case 'slam':y=u<1.45?H*.3*fpEz(u/1.1):H*.3*(1-fpEz((u-1.45)/.14));break;
            case 'float':y=H*.26*w+(calm?0:Math.sin(u*2.2)*H*.015*w);yw=.5*Math.sin(u*1.3)*w;break;
            case 'shake':if(!calm){x=Math.sin(u*63)*H*.025*w;z=Math.cos(u*57)*H*.025*w;}break;
            case 'push':{const k=H*.45*(fpEz(u/.35)-fpEz((u-1.6)/1))*1;x=K.dir[0]*k;z=K.dir[1]*k;}break;
            case 'spin':y=H*.12*w;yw=(calm?1:9)*fpEz(u/D)*Math.PI*w;break;
            case 'rock':y=H*.1*fpEnv(u-.15,.2,.6,D-.15);break;
            case 'pull':{const k=-H*.3*w;x=K.dir[0]*k+(calm?0:Math.sin(u*50)*H*.012*w);z=K.dir[1]*k;}break;
            case 'blast':{const k=H*.18*fpEz(u/.25);x=K.dir[0]*k;z=K.dir[1]*k;}break;
            case 'foresee':{const k=H*.22*fpEnv(u-.1,.15,.6,D-.2);x=-K.dir[1]*k;z=K.dir[0]*k;}break;}
        return [x,y,z,yw];}
    // pose, cor e luz da Gem afetada; null = sem efeito
    function kfxAnim(e,rig,rt,cl,ct){const t=FP.vt,K=S.kfx&&S.kfx[e.id];if(!K)return null;const u=t-K.t0,D=K.D,w=fpEnv(u,.25,.5,D),c=fpCol(K.cfg,t),r={clip:cl,t:ct};const tn=k=>c.map(v=>v*k);
        switch(K.re){case 'burn':case 'blast':r.clip=pickClip(rig,['hurtHeavy','hurt']);r.t=u;r.tint=tn(.22*w);break;
            case 'shock':r.clip=pickClip(rig,['stun','hurtHeavy','hurt']);r.t=u;r.tint=tn((.15+.25*(Math.sin(u*47)>0?1:0))*w);break;
            case 'freeze':r.clip=pickClip(rig,['hurt','flinch']);r.t=Math.min(u,.18)+Math.max(0,u-3.5);r.tint=[.1*w,.2*w,.34*w];r.dim=1-.15*w;break;
            case 'slam':r.clip=u<1.45?pickClip(rig,['bound','stun']):pickClip(rig,['hurtHeavy','hurt']);r.t=u<1.45?u:u-1.45;r.tint=tn(.12*w);break;
            case 'obey':r.clip=pickClip(rig,['bow','pearlBow','salute','grace','stun']);r.t=u*.8;r.tint=tn((.1+.08*Math.sin(u*4))*w);break;
            case 'apathy':r.clip=pickClip(rig,['stun','flinch']);r.t=u*.3;r.dim=1-.42*w;break;
            case 'float':r.clip=pickClip(rig,['bound','stun']);r.t=u;r.tint=tn(.12*w);break;
            case 'ghost':r.clip=pickClip(rig,['panic','flinch','dodge','hurt']);r.t=u;r.ghost=w;break;
            case 'shake':r.clip=pickClip(rig,['hurt','flinch']);r.t=u*1.4%1.2;r.tint=tn(.1*w);break;
            case 'push':r.clip=pickClip(rig,['hurtHeavy','hurt']);r.t=u;r.tint=tn(.08*w);break;
            case 'spin':r.clip=pickClip(rig,['stun','hurt']);r.t=u;break;
            case 'rock':r.clip=pickClip(rig,['hurtHeavy','hurt']);r.t=Math.max(0,u-.15);break;
            case 'encase':r.clip=pickClip(rig,['hurt','flinch']);r.t=Math.min(u,.15)+Math.max(0,u-3.7);r.tint=tn(.1*w);break;
            case 'pull':r.clip=pickClip(rig,['stun','hurt']);r.t=u;r.tint=u%.3<.15?tn(.14*w):fpCol(K.cfg,t,1).map(v=>v*.14*w);break;
            case 'blind':r.clip=pickClip(rig,['flinchHeavy','flinch','stun']);r.t=u;r.tint=[1,1,1].map(v=>v*.7*Math.exp(-u*2.2));break;
            case 'shadow':r.clip=pickClip(rig,['panic','flinchHeavy','hurtHeavy']);r.t=u;r.dim=1-.55*w;break;
            case 'slow':r.t=K.ph+u*.1;r.tint=tn((.08+.06*Math.sin(u*3))*w);break;
            case 'vines':r.clip=pickClip(rig,['bound','stun']);r.t=u;break;
            case 'calm':r.clip=pickClip(rig,['bow','pearlBow','grace','salute','idle']);r.t=u*.8;r.tint=tn(.12*w);break;
            case 'foresee':r.clip=pickClip(rig,['dodge','flinch']);r.t=u;r.ghost=w*.8;r.ahead=1;break;}
        return r;}
    function kfxStep(t){if(!S.kfx)return;for(const id in S.kfx){const K=S.kfx[id],u=t-K.t0,e=S.ents.find(x=>x.id===id);
        if(!e||e.hide){delete S.kfx[id];continue;}
        if(K.cfg.poof&&u>1.05&&!K.poofed){K.poofed=true;delete S.kfx[id];poofEnt(e);continue;}
        if(u>K.D)delete S.kfx[id];}}
    // ---- malhas dos efeitos (pedras, cristal, vinhas), em escala unitária
    function fxMesh(kind,col){const K='kfx|'+kind+'|'+col.map(v=>v.toFixed(2)).join(',');let m=meshCache.get(K);if(m)return m;const mb=M().mesh(),sh=(c,k)=>c.map(v=>Math.max(0,Math.min(1,v*k)));
        if(kind==='rock')for(let i=0;i<8;i++){const a=i/8*Math.PI*2+.3,r=.85+(i%3)*.12;mb.crystal(Math.cos(a)*r,0,Math.sin(a)*r,.2+(i%2)*.07,.95+(i%3)*.25,.2,5,sh(col,.75+(i%2)*.2),.02,{tx:Math.cos(a)*.35,tz:Math.sin(a)*.35,col2:sh(col,.55),rot:a});}
        else if(kind==='encase')mb.crystal(0,-.05,0,1,1.25,.12,6,col,.3,{mid:.95,col2:sh(col,.85)});
        else if(kind==='vines')for(let i=0;i<7;i++){const a=i/7*Math.PI*2,r=.75;mb.crystal(Math.cos(a)*r,0,Math.sin(a)*r,.07,1.1+(i%3)*.15,.05,4,sh(col,.7+(i%2)*.25),.05,{tx:-Math.cos(a)*.5,tz:-Math.sin(a)*.5,col2:sh(col,.5),rot:a});}
        else if(kind==='shard')mb.crystal(0,0,0,.18,.5,.5,4,col,.4,{col2:sh(col,.8)});
        m=upload(mb.data);meshCache.set(K,m);return m;}
    const fpSc=(x,y,z,sx,sy,sz,yaw)=>{const c=Math.cos(yaw||0),s=Math.sin(yaw||0);return [c*sx,0,-s*sx,0, 0,sy,0,0, s*sz,0,c*sz,0, x,y,z,1];};
    // opacos: pedras e vinhas em volta da Gem, estilhaços de cristal em voo
    function kfxDrawSolid(rt,dim){const t=FP.vt;if(S.kfx)for(const id in S.kfx){const K=S.kfx[id],e=S.ents.find(x=>x.id===id);if(!e)continue;const u=t-K.t0,H=K.H;
            if(K.re==='rock'){const k=fpEz(u/.22)*fpEz((K.D-u)/.6);if(k>0)drawMesh(fxMesh('rock',fpCol(K.cfg,t)),fpSc(e.x,e.y-H*.05,e.z,H*.3,H*.34*k,H*.3,id.length),dim,null,1);}
            if(K.re==='vines'){const k=fpEz(u/.5)*fpEz((K.D-u)/.6);if(k>0)drawMesh(fxMesh('vines',fpCol(K.cfg,t)),fpSc(e.x,e.y,e.z,H*.32,H*.62*k,H*.32,u*.4),dim,null,1);}}
        const C=FP.cast;if(C&&C.cfg.shard&&FP.P){const u=t-C.t0,t0=.5,t1=C.st.hit+fv.len(fv.sub(C.aim,S.eye))/34;if(u>t0&&u<t1){const k=(u-t0)/(t1-t0),CW=fpCW(),a=fpW(CW,FP.P.R.palm),col=fpCol(C.cfg,t);
            for(let i=0;i<5;i++){const kk=Math.max(0,k-i*.06),p=fv.lerp(a,C.aim,kk),s=C.H*(.12-i*.012);drawMesh(fxMesh('shard',col),fpSc(p[0]+Math.sin(i*2.1)*s*.8,p[1]+Math.cos(i*1.7)*s*.6,p[2],s,s,s,t*9+i),dim,col.map(v=>v*.2),1);}}}}
    // translúcido: cristal que prende a Gem
    function kfxDrawGlass(rt){const t=FP.vt;if(!S.kfx)return;for(const id in S.kfx){const K=S.kfx[id];if(K.re!=='encase')continue;const e=S.ents.find(x=>x.id===id);if(!e)continue;const u=t-K.t0,H=K.H,k=fpEz(u/.3),o=u>3.7?1-fpEz((u-3.7)/.3):1;
        if(o>0)drawMesh(fxMesh('encase',fpCol(K.cfg,t)),fpSc(e.x,e.y,e.z,H*.3*k,H*.5*k,H*.3*k,.4),1,fpCol(K.cfg,t).map(v=>v*.12),.42*o);}}
    // Ilusão e Precognição: cópias translúcidas da Gem (as ilusões ao lado, o futuro um passo adiante)
    function kfxGhosts(rt,mir,dim,busy){if(!S.kfx)return;const t=FP.vt;for(const id in S.kfx){const K=S.kfx[id];if(K.re!=='ghost'&&K.re!=='foresee')continue;const e=S.ents.find(x=>x.id===id);if(!e||busy.has(id)||e.hide)continue;
        const u=t-K.t0,w=fpEnv(u,.25,.5,K.D);if(w<=0)continue;gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);S.ga=(mir?.18:.34)*w;
        (K.re==='ghost'?[-1,1]:[1]).forEach(sg=>{const k=K.re==='ghost'?K.H*.3*w*sg:K.H*.45*w;drawEnt(Object.assign({},e,{id:id+'~',x:e.x-K.dir[1]*k,z:e.z+K.dir[0]*k}),rt+(K.re==='foresee'?.45:0),mir,dim);});
        S.ga=0;gl.depthMask(true);gl.disable(gl.BLEND);}}
    // ---- partículas (sprites da fumaça): no mundo e junto às mãos
    function fpPuffs(t){const W=[],N=[];const C=FP.cast,P=FP.P;let CW=null;const calm=prefs().calm;
        if(P){CW=fpCW();const cfg=C?C.cfg:fpCfg(),col=fpCol(cfg,t),col2=fpCol(cfg,t,1),add=!cfg.dark;let sd=1;
            const pw={L:fpW(CW,P.L.palm),R:fpW(CW,P.R.palm)},Ls=FP.A.Ls;
            // brilho constante e fraco nas palmas; gestos de espera
            ['L','R'].forEach(s=>N.push({p:pw[s],r:.05*Ls,c:col,a:.18+(calm?0:.06*Math.sin(t*2.3+(s==='L'?0:2))),add:true,sd:sd++}));
            const I=FP.idle;if(I&&!C){const u=t-I.t0,w=fpEnv(u,.6,.6,I.D);
                if(I.k==='olhar')for(let i=0;i<5;i++){const a=t*2.2+i*1.26,r=.05*Ls*w;N.push({p:fv.add(pw.R,[Math.cos(a)*r,Math.sin(a*1.3)*r*.6+.03*Ls*w,Math.sin(a)*r]),r:.022*Ls,c:i%2?col2:col,a:.55*w,add,sd:sd++});}
                if(I.k==='faisca'){const m=fv.lerp(pw.L,pw.R,.5);N.push({p:m,r:(.04+.02*Math.sin(t*18))*Ls*w,c:col2,a:.7*w,add:true,sd:sd++});for(let i=0;i<4;i++){const a=t*7+i*1.57;N.push({p:fv.add(m,[Math.cos(a)*.05*Ls,Math.sin(a*1.7)*.03*Ls,Math.sin(a)*.05*Ls]),r:.014*Ls,c:col,a:.6*w,add:true,sd:sd++});}}}
            if(C){const u=t-C.t0,aim=C.aim,g=fpEz(u/.4)*(1-fpEz((u-.5)/.12)),mid=fv.lerp(pw.L,pw.R,.5),ST=C.st,rel=.48;
                // energia juntando entre as mãos
                if(g>0){N.push({p:mid,r:(.03+.06*g)*Ls,c:col,a:.75*g,add,sd:sd++});N.push({p:mid,r:.03*g*Ls,c:[1,1,1],a:.8*g,add:true,sd:sd++});
                    for(let i=0;i<6;i++){const a=i*1.05+t*5,r=(.16-.12*g)*Ls;N.push({p:fv.add(mid,[Math.cos(a)*r,Math.sin(a*.7)*r*.5,Math.sin(a)*r]),r:.016*Ls,c:col2,a:.6*g,add,sd:sd++});}}
                const hitAt=ST.hit+(cfg.s==='proj'?fv.len(fv.sub(aim,S.eye))/34:0);
                if(cfg.s==='proj'&&u>rel&&u<hitAt&&!cfg.shard){const k=(u-rel)/(hitAt-rel);for(let i=0;i<7;i++){const kk=Math.max(0,k-i*.035),p=fv.lerp(pw.R,aim,kk);W.push({p,r:Math.max(.32,C.H*.18)*(1-i*.1),c:i?col:col2,a:.95-i*.1,add,sd:sd++});}}
                if(cfg.s==='beam'&&u>rel&&u<ST.D-.35){const k=fpEz((u-rel)/.1)*fpEz((ST.D-.35-u)/.2),n=26;['L','R'].forEach(s=>{const a=pw[s];let rs=Math.floor(t*24)+(s==='L'?7:0);const rn=()=>((rs=(rs*9301+49297)%233280)/233280-.5);
                        for(let i=0;i<=n;i++){const q=i/n,p=fv.lerp(a,aim,q);if(cfg.zig&&i>0&&i<n){const j=C.H*.12*Math.sin(q*Math.PI);p[0]+=rn()*j;p[1]+=rn()*j;p[2]+=rn()*j;}
                            W.push({p,r:Math.max(.2,C.H*.1)*(1+.35*Math.sin(t*30+i))*k,c:i%3?col:col2,a:.8*k,add,sd:sd++});}});}
                if(cfg.s==='mind'&&u>rel&&u<ST.D-.3)for(let w=0;w<3;w++){const q=((u-rel)*1.4+w/3)%1,p=fv.lerp(pw.R,aim,q),r=C.H*(.06+.12*q);for(let i=0;i<6;i++){const a=i*1.047+t;W.push({p:[p[0]+Math.cos(a)*r,p[1]+Math.sin(a)*r,p[2]],r:C.H*.03,c:fpCol(cfg,t+w),a:.6*(1-q*.5),add,sd:sd++});}}
                if(cfg.s==='lift'&&u>rel&&u<ST.D-.3){const k=fpEz((u-rel)/.2)*fpEz((ST.D-.3-u)/.3);for(let i=0;i<10;i++){const q=((t*.8+i/10)%1),p=fv.lerp(pw.R,aim,q);W.push({p,r:C.H*.035*k,c:i%2?col:col2,a:.45*k,add,sd:sd++});}}
                if(cfg.s==='earth'&&u>.7&&u<1.2&&aim){const k=(u-.7)/.5,base=[aim[0],aim[1]-C.H*.55,aim[2]],s0=fv.add(S.eye,[0,-S.eye[1],0]);for(let i=0;i<8;i++){const q=Math.min(1,k*1.2-i*.05);if(q<=0)continue;const p=fv.lerp(fv.lerp(s0,base,.35),base,q);W.push({p:[p[0],.2,p[2]],r:C.H*.12,c:col,a:.5,add,sd:sd++});}}}}
        // em volta das Gems afetadas
        if(S.kfx)for(const id in S.kfx){const K=S.kfx[id],e=S.ents.find(x=>x.id===id);if(!e)continue;const u=t-K.t0,D=K.D,H=K.H,o=kfxOff(e,t),c0=[e.x+o[0],e.y+o[1],e.z+o[2]],w=fpEnv(u,.25,.5,D),col=fpCol(K.cfg,t),col2=fpCol(K.cfg,t,1),add=!K.cfg.dark;let sd=50;
            const aura=(n,r,y0,y1,sp,sz,a,cc)=>{for(let i=0;i<n;i++){const an=i/n*Math.PI*2+t*sp,q=((t*.6+i/n)%1),yy=y0+(y1-y0)*q;W.push({p:[c0[0]+Math.cos(an)*r*H,c0[1]+yy*H,c0[2]+Math.sin(an)*r*H],r:sz*H,c:cc||(i%2?col:col2),a:a*w*(1-q*.6),add,sd:sd++});}};
            if(u<.35)W.push({p:[c0[0],c0[1]+H*.55,c0[2]],r:H*(.15+.5*u),c:col2,a:.8*(1-u/.35),add:true,sd:sd++});
            switch(K.re){case 'burn':aura(10,.2,.05,1,2,.09,.8);break;case 'shock':aura(8,.22,.1,.95,6,.04,.9);break;case 'blast':aura(8,.24,.2,.9,3,.08,.6);break;
                case 'freeze':aura(8,.24,0,.8,.6,.08,.35);break;case 'slam':aura(10,.32,-.02,.05,1.5,.07,.6);break;case 'obey':aura(6,.16,.8,1,3,.04,.7);break;
                case 'apathy':aura(6,.25,0,.9,.4,.1,.25);break;case 'float':aura(8,.26,-.05,.9,1,.05,.5);break;case 'ghost':aura(6,.3,.1,.9,1.5,.06,.4);break;
                case 'shake':for(let r=0;r<3;r++){const q=(u*1.5+r/3)%1;aura(8,.15+.35*q,.5,.5,0,.03,.6*(1-q));}break;case 'push':aura(10,.25,0,.6,4,.08,.55);break;
                case 'spin':aura(12,.3,0,1,8,.05,.55);break;case 'rock':aura(8,.35,0,.15,.5,.12,.4);break;case 'encase':aura(6,.3,.2,1,1,.03,.7,[1,1,1]);break;
                case 'pull':aura(8,.22,.2,.8,-3,.04,.6);break;case 'blind':W.push({p:[c0[0],c0[1]+H*.6,c0[2]],r:H*.7,c:[1,1,1],a:.9*Math.exp(-u*2),add:true,sd:sd++});aura(8,.25,.3,.9,2,.05,.5);break;
                case 'shadow':aura(12,.28,0,.9,.7,.12,.7);break;case 'slow':aura(12,.34,.5,.5,.5,.03,.7);break;case 'vines':aura(8,.3,.1,1,1,.04,.6);break;
                case 'calm':aura(6,.2,.6,1.2,1,.045,.8);break;case 'foresee':aura(6,.2,.9,1.05,2,.03,.6);break;}}
        return {W,N};}
    function puffDraw(L,vp){if(!L.length||!M().SMOKE_VS)return;
        if(!sprog){sprog=compile(M().SMOKE_VS,M().SMOKE_FS);squad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,squad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),gl.STATIC_DRAW);}
        const V=S.view,u=sprog.u,a=sprog.a;gl.useProgram(sprog.p);S.cur=sprog.p;gl.uniformMatrix4fv(u.uVP,false,vp||S.vp);gl.uniform3fv(u.uRt,[V[0],V[4],V[8]]);gl.uniform3fv(u.uUp,[V[1],V[5],V[9]]);
        gl.bindBuffer(gl.ARRAY_BUFFER,squad);gl.enableVertexAttribArray(a.aQ);gl.vertexAttribPointer(a.aQ,2,gl.FLOAT,false,8,0);
        for(const pass of [0,1]){gl.blendFuncSeparate(gl.SRC_ALPHA,pass?gl.ONE:gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);for(const p of L){if(!p.add!==!pass)continue;gl.uniform3fv(u.uC,p.p);gl.uniform1f(u.uS,p.r);gl.uniform3fv(u.uCol,p.c);gl.uniform1f(u.uA,p.a);gl.uniform1f(u.uSeed,p.sd||0);gl.drawArrays(gl.TRIANGLES,0,6);}}
        gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.disableVertexAttribArray(a.aQ);}
    // desenha os braços por cima da cena (profundidade limpa) e as partículas das mãos
    function fpDraw(rt){const t=FP.vt,P=FP.P,A=FP.A;if(!P||!A)return;const u=prog.u,CW=fpCW(),C=FP.cast;gl.useProgram(prog.p);S.cur=prog.p;gl.uniform1f(u.uMirror,0);gl.uniformMatrix4fv(u.uR,false,I4);
        let tn=null;if(C){const k=fpEz((t-C.t0)/.4)*fpEz((C.st.D-(t-C.t0))/.5);tn=fpCol(C.cfg,t).map(v=>v*.1*k);}
        ['L','R'].forEach(s=>{const a=A[s],q=P[s];drawMesh(a.bu,mul(CW,q.Mu),1,tn,1);drawMesh(a.bf,mul(CW,q.Mf),1,tn,1);drawMesh(a.bp,mul(CW,q.Mh),1,tn,1);a.fg.forEach((g,i)=>g.b.forEach((b,k)=>drawMesh(b,mul(CW,q.FM[i][k]),1,tn,1)));});
        if(FP.puffN&&FP.puffN.length){gl.enable(gl.BLEND);gl.depthMask(false);puffDraw(FP.puffN);gl.depthMask(true);gl.disable(gl.BLEND);gl.useProgram(prog.p);S.cur=prog.p;}}
    function fpFrameStep(rt,dt){FP.vt+=dt*FP.ts;const t=FP.vt;kfxStep(t);const on=prefs().arms!==false;const A=on?fpArms():null;if(!A){FP.P=null;FP.puffW=FP.puffN=null;FP.cast=null;fpHud();return;}if(!FP.nextIdle)FP.nextIdle=t+3;
        FP.P=fpPose(t,dt);const Q=fpPuffs(t);FP.puffW=Q.W;FP.puffN=Q.N;if(!FP.cast)fpHud();}
    // Etiqueta com nome sobre a entidade apontada (ou a visita, sempre)
    function tagUpdate(){
        const el=ui&&ui.querySelector('.r3-tag');if(!el)return;
        const id=S.hover||(S.visitor&&S.visitor.state==='waiting'&&!S.dlg?'visitor':null);const e=id&&S.ents.find(x=>x.id===id);
        if(!e){el.classList.add('hidden');return;}
        const p=project([e.x,e.y+topOf(e)+.45,e.z]);if(!p||p.x<0||p.x>S.w||p.y<0||p.y>S.h){el.classList.add('hidden');return;}
        el.classList.remove('hidden');const html='<b>'+esc(e.name)+'</b><small>'+esc(e.sub||'')+'</small>';if(el._h!==html){el.innerHTML=html;el._h=html;}
        el.style.transform='translate('+Math.round(p.x)+'px,'+Math.round(p.y)+'px) translate(-50%,-100%)';
    }

    // ------------------------------------------------------------ ganchos
    // A cena 2D da Autoridade não precisa ser desenhada enquanto o salão cobre a tela.
    function hook(){
        const orig=window.drawDiamondAuthorityScene;if(typeof orig==='function'&&!orig._r3){const f=function(){if(active())return;return orig.apply(this,arguments);};f._r3=1;window.drawDiamondAuthorityScene=f;}
        const sw=window.switchScreen;if(typeof sw==='function'&&!sw._r3){const f=function(){const r=sw.apply(this,arguments);try{sync();}catch(e){}return r;};f._r3=1;window.switchScreen=f;}
    }
    window.addEventListener('gempire-rebel-attack',ev=>{try{const d=ev.detail||{};if(d.planet==='homeworld')startRaid({});}catch(e){}});
    hook();
    setInterval(()=>{try{hook();sync();}catch(e){}},700);
    window.GempireRooms3D={cast:fpCast,_FP:FP,pearlAwaken,offCall,gala:startGala,_ball:startBall,galaBegin,endGala,_stepGuard:stepGuardSwap,scenes:SCENES,scene:d=>{if(d)SCN=typeof d==='string'?(SCENES[d]||SCN):d;return SCN;},poof:poofEnt,palette:()=>C,makePalette,sync,active,wanted,rebuild,_S:S,_pick:pick,_project:project,audience,pearlTalk,gateTalk,closeDlg,HALL,raid:startRaid,jadeAlarm:startRaid};
})();

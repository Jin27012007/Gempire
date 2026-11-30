/* =========================================================================
 * GEMPIRE · Globo 3D da Crosta (WebGL)
 *
 * O planeta é um corpo 3D maciço com a textura equirretangular da arte
 * procedural (continentes, cobertura das Gems, áreas rebeldes).
 *  - Corrosão: as fissuras de cada estágio afundam a crosta (escuras, sem luz
 *    de núcleo); buracos de extração viram poços de rocha.
 *  - Fragmentação: num mundo estilhaçado cada placa tectônica vira um bloco
 *    com espessura (face de cima, paredes de rocha em camadas e face de baixo).
 *    Algumas placas mal se mexem, outras se descolam e se inclinam, e as
 *    arrancadas flutuam ao redor. Por baixo aparece rocha sólida: o planeta
 *    não é oco e o núcleo não aparece.
 *  - Destroços em órbita são pedras 3D.
 *  - Desgaste: conforme a colônia consome o planeta, as cores se apagam e ele
 *    fica mais sombrio (uGloom).
 * Luz suave com faixas de cel-shading, nuvens próprias e brilho na borda.
 * A câmera gira em dois eixos. Renderiza num canvas WebGL próprio e copia o
 * quadro para o canvas 2D do jogo. Sem WebGL, draw() devolve false e o jogo
 * usa o desenho 2D.
 * ========================================================================= */
(function(){
    'use strict';
    // Atributos intercalados (14 floats): posição, UV, normal, centro da placa, elevação/profundidade, sorte, tipo.
    const STRIDE=14;
    const VS='attribute vec3 aPos;attribute vec2 aUV;attribute vec3 aNrm;attribute vec3 aCent;attribute float aLift;attribute float aRand;attribute float aKind;'+
        'uniform mat3 uRot;uniform float uExplode;uniform float uView;uniform float uSink;'+
        'varying vec2 vUV;varying vec3 vN;varying float vKind;varying float vRad;varying float vDepth;'+
        'vec3 rotAx(vec3 v,vec3 a,float t){float c=cos(t),s=sin(t);return v*c+cross(a,v)*s+a*dot(a,v)*(1.0-c);}'+
        'void main(){vec3 p=aPos;vec3 n=aNrm;vRad=length(aPos);vKind=aKind;vUV=aUV;vDepth=0.0;'+
        'if(aKind<0.5&&uSink>0.0){p*=1.0-aLift*uSink;vDepth=aLift;}'+
        'if(uExplode>0.0&&aKind<2.5){float L=aLift*uExplode;vec3 ax=normalize(cross(aCent,vec3(0.31,0.94,0.17))+vec3(0.0001));float ang=L*(aRand-0.5)*1.5;'+
        'vec3 c=aCent*0.93;p=rotAx(p-c,ax,ang)+c;n=rotAx(n,ax,ang);p+=aCent*L*0.6;}'+
        // Da convenção da textura (linha 0 = sul) para a vista, sem espelhar.
        'vec3 q=uRot*vec3(p.x,-p.y,-p.z);vN=uRot*vec3(n.x,-n.y,-n.z);'+
        'gl_Position=vec4(q.xy*uView,-q.z*0.2,1.0);}';
    const FS='precision mediump float;uniform sampler2D uTex;uniform sampler2D uClouds;uniform float uCloudShift;uniform float uHasClouds;uniform float uGloom;uniform float uRimK;'+
        'uniform vec3 uRim;uniform vec3 uCloudCol;uniform vec3 uShadow;uniform vec3 uRock;'+
        'varying vec2 vUV;varying vec3 vN;varying float vKind;varying float vRad;varying float vDepth;'+
        'vec3 gloom(vec3 c){float l=dot(c,vec3(0.3,0.59,0.11));return mix(c,vec3(l)*vec3(0.86,0.84,0.95),uGloom*0.85)*(1.0-uGloom*0.38);}'+
        'void main(){vec3 n=normalize(vN);if(n.z<0.0)n=-n;vec3 col;'+
        'if(vKind>3.5){vec4 t=texture2D(uTex,vUV);float l=dot(t.rgb,vec3(0.3,0.59,0.11));col=mix(uRock*0.5,uRock*1.0,l);}'+          // corpo maciço
        'else if(vKind>2.5){col=uRock*0.95;}'+                                                                                          // pedra em órbita
        'else if(vKind>1.5){float t=clamp((vRad-0.86)/0.14,0.0,1.0);col=mix(uRock*0.5,uRock*0.95,t);'+                              // parede: camadas
        'col*=0.88+0.12*step(0.5,fract(vRad*42.0));if(t>0.8)col=mix(col,uShadow*1.2+uRock*0.35,0.45);}'+
        'else if(vKind>0.5){col=uRock*0.42;}'+                                                                                          // face de baixo
        'else{vec4 c=texture2D(uTex,vUV);if(c.a<0.5){col=c.rgb*0.55+uRock*0.15;}else{col=c.rgb;'+
        'if(uHasClouds>0.5){float cl=texture2D(uClouds,vec2(vUV.x+uCloudShift,vUV.y)).r;col=mix(col,uCloudCol,cl*0.8*(1.0-uGloom*0.6));}}'+
        'col=mix(col,uRock*0.3,vDepth*0.55);}'+
        'col=gloom(col);'+
        'vec3 L=normalize(vec3(-0.55,0.55,0.65));float d=dot(n,L);float lit=smoothstep(-0.25,0.5,d);float band=floor(lit*3.0+0.5)/3.0;lit=mix(lit,band,0.3);'+
        'vec3 shaded=mix(col*0.24+uShadow*0.12,col,lit);'+
        'if(vKind<0.5){shaded+=vec3(pow(max(dot(reflect(-L,n),vec3(0.0,0.0,1.0)),0.0),24.0)*0.16*(1.0-uGloom));'+
        'float rim=pow(1.0-max(n.z,0.0),2.6);shaded=mix(shaded,uRim,rim*0.55*uRimK);}'+
        'gl_FragColor=vec4(shaded,1.0);}';
    const LAT=64,LON=128,SLAT=80,SLON=160,RIN=0.86,BODY=0.85;
    let gl=null,canvas=null,prog=null,ok=null,loc={},blackTex=null;
    let sphere=null,body=null,rockBuf=null,rockBase=null;
    const texCache=new Map(),geoCache=new Map();
    const unit=(lat,lon)=>{const cl=Math.cos(lat);return [cl*Math.sin(lon),Math.sin(lat),cl*Math.cos(lon)];};
    const latOf=v=>-Math.PI/2+v*Math.PI,lonOf=u=>-Math.PI+u*Math.PI*2;
    function push(a,p,uv,nr,cent,lift,rand,kind){a.push(p[0],p[1],p[2],uv[0],uv[1],nr[0],nr[1],nr[2],cent[0],cent[1],cent[2],lift,rand,kind);}
    function upload(arr){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,arr instanceof Float32Array?arr:new Float32Array(arr),gl.STATIC_DRAW);return {buf:b,count:arr.length/STRIDE};}
    // Esfera simples (tipo 0 ou corpo maciço tipo 4) na convenção da textura: v=0 no sul, u=0 em −180°.
    function sphereData(r,kind,depthAt){
        const a=[],Z=[0,0,0];
        const V=(i,j)=>{const v=i/LAT,u=j/LON,p=unit(latOf(v),lonOf(u));return {p:[p[0]*r,p[1]*r,p[2]*r],n:p,uv:[u,v]};};
        for(let i=0;i<LAT;i++)for(let j=0;j<LON;j++){const A=V(i,j),B=V(i+1,j),C=V(i+1,j+1),D=V(i,j+1);
            [A,B,C,A,C,D].forEach(x=>push(a,x.p,x.uv,x.n,Z,depthAt?depthAt(x.uv[0],x.uv[1]):0,0,kind));}
        return a;
    }
    function init(){
        if(ok!==null)return ok;
        try{
            canvas=document.createElement('canvas');
            gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:true})||canvas.getContext('experimental-webgl');
            if(!gl){ok=false;return ok;}
            const sh=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
            prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);
            if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog));
            gl.useProgram(prog);
            ['aPos','aUV','aNrm','aCent','aLift','aRand','aKind'].forEach(k=>loc[k]=gl.getAttribLocation(prog,k));
            ['uRot','uTex','uClouds','uCloudShift','uHasClouds','uGloom','uRimK','uRim','uCloudCol','uShadow','uRock','uExplode','uView','uSink'].forEach(k=>loc[k]=gl.getUniformLocation(prog,k));
            sphere=upload(sphereData(1,0,null));body=upload(sphereData(BODY,4,null));
            rockBase=buildRock();rockBuf=gl.createBuffer();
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
    // Superfície (alfa 0 = fenda/buraco, desenhado como rocha funda) e nuvens.
    function textures(tex){
        let e=texCache.get(tex);if(e)return e;
        const W=tex.W,H=tex.H,N=W*H,src=tex.rgba,flags=tex.flags,rgba=new Uint8Array(N*4);
        for(let i=0;i<N;i++){const f=flags?flags[i]:0;rgba[i*4]=src[i*4];rgba[i*4+1]=src[i*4+1];rgba[i*4+2]=src[i*4+2];rgba[i*4+3]=(f===4)?0:255;}
        e={surface:makeTex(W,H,gl.RGBA,rgba),clouds:tex.clouds?makeTex(W,H,gl.LUMINANCE,new Uint8Array(tex.clouds)):null};
        texCache.set(tex,e);
        if(texCache.size>8){const [k,v]=texCache.entries().next().value;gl.deleteTexture(v.surface);if(v.clouds)gl.deleteTexture(v.clouds);texCache.delete(k);}
        return e;
    }
    const texel=(tex,u,v)=>Math.min(tex.H-1,Math.max(0,Math.floor(v*tex.H)))*tex.W+Math.min(tex.W-1,Math.max(0,Math.floor(u*tex.W)));
    const hash=k=>{let h=Math.imul(k+1,2654435761)>>>0;h^=h>>>15;return (h%1000)/1000;};
    // Geometria por variante: crosta corroída (afundada nas fissuras) ou placas espessas do mundo estilhaçado.
    function geometry(tex){
        let g=geoCache.get(tex);if(g)return g;
        if(tex.shattered&&tex.megaIdx){
            const a=[],idx=tex.megaIdx,cent=tex.megaCent||[],flags=tex.flags;
            // Agrupa as placas em poucos blocos grandes e contínuos (sementes espalhadas pelo globo).
            const K=Math.min(9,cent.length),seeds=[0];
            while(seeds.length<K){let best=-1,bd=-1;cent.forEach((c,ci)=>{const d=Math.min(...seeds.map(si=>1-(c[0]*cent[si][0]+c[1]*cent[si][1]+c[2]*cent[si][2])));if(d>bd){bd=d;best=ci;}});if(best<0)break;seeds.push(best);}
            const chunkOf=cent.map(c=>{let b=0,bv=-9;seeds.forEach((si,k)=>{const v=c[0]*cent[si][0]+c[1]*cent[si][1]+c[2]*cent[si][2];if(v>bv){bv=v;b=k;}});return b;});
            const ccent=seeds.map((_,k)=>{const m=[0,0,0];cent.forEach((c,ci)=>{if(chunkOf[ci]===k){m[0]+=c[0];m[1]+=c[1];m[2]+=c[2];}});const l=Math.hypot(...m)||1;return m.map(x=>x/l);});
            // Placas arrancadas voam sozinhas (cada uma é seu próprio pedaço).
            const plate=(i,j)=>{const u=(j+.5)/SLON,v=(i+.5)/SLAT,t=texel(tex,u,v),pi=idx[t],miss=!!(flags&&flags[t]===3);return miss?{p:1000+pi,c:cent[pi]||[0,0,0],miss:true}:{p:chunkOf[pi]||0,c:ccent[chunkOf[pi]||0]||[0,0,0],miss:false};};
            const P=[];for(let i=0;i<SLAT;i++){P.push([]);for(let j=0;j<SLON;j++)P[i].push(plate(i,j));}
            const liftOf=q=>{const r=hash(q.p*7+3);return q.miss?1.5+r:(r<.4?.015+r*.05:.12+(r-.4)*.75);};
            const C=(i,j)=>{const u=j/SLON,v=i/SLAT;return {u,v,p:unit(latOf(v),lonOf(u))};};
            const sc=(p,k)=>[p[0]*k,p[1]*k,p[2]*k];
            for(let i=0;i<SLAT;i++)for(let j=0;j<SLON;j++){
                const q=P[i][j],c=q.c,r=hash(q.p),L=liftOf(q);
                const A=C(i,j),B=C(i+1,j),Cc=C(i+1,j+1),D=C(i,j+1),uvc=[(j+.5)/SLON,(i+.5)/SLAT];
                // Face de cima (textura) e face de baixo (rocha).
                [A,B,Cc,A,Cc,D].forEach(x=>push(a,x.p,[x.u,x.v],x.p,c,L,r,0));
                [A,Cc,B,A,D,Cc].forEach(x=>push(a,sc(x.p,RIN),uvc,sc(x.p,-1),c,L,r,1));
                // Paredes onde a placa vizinha é outra: cada bloco ganha sua própria parede de rocha.
                const wall=(e0,e1,other)=>{const mid=[(e0.p[0]+e1.p[0])/2,(e0.p[1]+e1.p[1])/2,(e0.p[2]+e1.p[2])/2],dir=[e1.p[0]-e0.p[0],e1.p[1]-e0.p[1],e1.p[2]-e0.p[2]];
                    let n=[dir[1]*mid[2]-dir[2]*mid[1],dir[2]*mid[0]-dir[0]*mid[2],dir[0]*mid[1]-dir[1]*mid[0]];const m=Math.hypot(n[0],n[1],n[2])||1;n=n.map(x=>x/m);
                    const oc=other,toward=[oc[0]-mid[0],oc[1]-mid[1],oc[2]-mid[2]];if(n[0]*toward[0]+n[1]*toward[1]+n[2]*toward[2]<0)n=n.map(x=>-x);
                    const v0=sc(e0.p,RIN),v1=e0.p,v2=e1.p,v3=sc(e1.p,RIN);
                    [v0,v1,v2,v0,v2,v3].forEach(p=>push(a,p,uvc,n,c,L,r,2));};
                const ctr=(ii,jj)=>unit(latOf((ii+.5)/SLAT),lonOf((jj+.5)/SLON));
                const jE=(j+1)%SLON;if(P[i][jE].p!==q.p){wall(D,Cc,ctr(i,jE));}
                const jW=(j-1+SLON)%SLON;if(P[i][jW].p!==q.p){wall(A,B,ctr(i,jW));}
                if(i+1<SLAT&&P[i+1][j].p!==q.p){wall(B,Cc,ctr(i+1,j));}
                if(i>0&&P[i-1][j].p!==q.p){wall(A,D,ctr(i-1,j));}
            }
            g={mesh:upload(a),shattered:true};
        }else if(tex.crackD){
            const D=tex.crackD;g={mesh:upload(sphereData(1,0,(u,v)=>{const d=D[texel(tex,u,v)];return d<1?1-d:0;})),shattered:false};
        }else g={mesh:sphere,shattered:false,shared:true};
        geoCache.set(tex,g);
        if(geoCache.size>6){const [k,v]=geoCache.entries().next().value;if(!v.shared)gl.deleteBuffer(v.mesh.buf);geoCache.delete(k);}
        return g;
    }
    // Pedra irregular (icosaedro subdividido e deformado) para os destroços em órbita.
    function buildRock(){
        const t=(1+Math.sqrt(5))/2;let V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(v=>{const m=Math.hypot(...v);return v.map(x=>x/m);});
        let F=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
        const tris=[];F.forEach(f=>{const [a,b,c]=f.map(i=>V[i]);const mid=(p,q)=>{const m=[(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2],l=Math.hypot(...m);return m.map(x=>x/l);};const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);tris.push([a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]);});
        return tris;
    }
    function rocks(n,time,seed){
        if(!n)return 0;const a=[],Z=[0,0,0];
        for(let k=0;k<n;k++){
            const r=hash(seed+k*7),r2=hash(seed+k*13+1),r3=hash(seed+k*29+2);
            const orbit=1.2+r*.42,inc=(r2-.5)*.9,ang=time*(.00004+r3*.00004)+k*2.399,size=.05+r2*.07,spin=time*.0004*(r-.5);
            const cp=[Math.cos(ang)*orbit,Math.sin(ang)*orbit*Math.sin(inc),Math.sin(ang)*orbit*Math.cos(inc)];
            const cs=Math.cos(spin),ss=Math.sin(spin);
            const deform=v=>{const h=hash(seed+k*31+Math.round((v[0]+2)*7)*97+Math.round((v[1]+2)*7)*13+Math.round((v[2]+2)*7));const s=size*(.7+h*.6);return [v[0]*s*1.3,v[1]*s*.8,v[2]*s];};
            const rot=v=>[v[0]*cs-v[2]*ss,v[1],v[0]*ss+v[2]*cs];
            rockBase.forEach(tri=>{const P=tri.map(v=>rot(deform(v)));const e1=[P[1][0]-P[0][0],P[1][1]-P[0][1],P[1][2]-P[0][2]],e2=[P[2][0]-P[0][0],P[2][1]-P[0][1],P[2][2]-P[0][2]];
                let nr=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];const m=Math.hypot(...nr)||1;nr=nr.map(x=>x/m);
                const mid=[(P[0][0]+P[1][0]+P[2][0])/3,(P[0][1]+P[1][1]+P[2][1])/3,(P[0][2]+P[1][2]+P[2][2])/3];if(nr[0]*mid[0]+nr[1]*mid[1]+nr[2]*mid[2]<0)nr=nr.map(x=>-x);
                P.forEach(p=>push(a,[p[0]+cp[0],p[1]+cp[1],p[2]+cp[2]],[.5,.5],nr,Z,0,0,3));});
        }
        gl.bindBuffer(gl.ARRAY_BUFFER,rockBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.DYNAMIC_DRAW);
        return a.length/STRIDE;
    }
    function bind(buf){
        gl.bindBuffer(gl.ARRAY_BUFFER,buf);const B=STRIDE*4;
        [['aPos',3,0],['aUV',2,3],['aNrm',3,5],['aCent',3,8],['aLift',1,11],['aRand',1,12],['aKind',1,13]].forEach(([k,n,o])=>{gl.enableVertexAttribArray(loc[k]);gl.vertexAttribPointer(loc[k],n,gl.FLOAT,false,B,o*4);});
    }
    const norm=c=>(Array.isArray(c)?c:[201,166,255]).map(v=>Math.max(0,Math.min(1,v/255)));
    // Desenha o globo no contexto 2D; devolve false se não houver WebGL.
    // o: {cx,cy,radius,tex,yaw,pitch,time,rim,stage,shatter(0–1),gloom(0–1),debris(nº de pedras)}
    function draw(ctx,o){
        if(!o||!o.tex||!init())return false;
        const shatter=o.tex.shattered?Math.max(.05,Math.min(1,Number(o.shatter)||1)):0,debris=Math.max(0,Math.floor(Number(o.debris)||0))+(shatter?10:0);
        const k=(shatter||debris)?1.75:1;
        const dpr=Math.max(1,Math.min(2,window.devicePixelRatio||1)),size=Math.max(64,Math.min(2048,Math.round(o.radius*2*k*dpr)));
        if(canvas.width!==size||canvas.height!==size){canvas.width=size;canvas.height=size;}
        gl.viewport(0,0,size,size);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.useProgram(prog);
        const t=textures(o.tex),g=geometry(o.tex);
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t.surface);
        gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,t.clouds||blackTex);
        const y=Number(o.yaw)||0,p=Math.max(-1.25,Math.min(1.25,Number(o.pitch)||0)),cy=Math.cos(y),sy=Math.sin(y),cp=Math.cos(p),sp=Math.sin(p);
        gl.uniformMatrix3fv(loc.uRot,false,new Float32Array([cy,sp*sy,-cp*sy, 0,cp,sp, sy,-sp*cy,cp*cy]));
        const stage=Math.max(0,Math.min(4,Number(o.stage)||0)),time=Number(o.time)||0,gloom=Math.max(0,Math.min(1,Number(o.gloom)||0));
        const sh=norm(o.tex.shadow||[30,16,50]),rock=[sh[0]*.3+.5,sh[1]*.3+.48,sh[2]*.3+.55];
        gl.uniform1f(loc.uCloudShift,(time*.0000045)%1);gl.uniform1f(loc.uHasClouds,t.clouds&&!shatter?1:0);
        gl.uniform1f(loc.uGloom,gloom);gl.uniform1f(loc.uRimK,shatter?0:1);
        gl.uniform3fv(loc.uRim,norm(o.rim));gl.uniform3fv(loc.uCloudCol,norm(o.tex.cloudColor||[255,255,255]));gl.uniform3fv(loc.uShadow,sh);gl.uniform3fv(loc.uRock,rock);
        gl.uniform1f(loc.uView,1/k);
        // Corpo maciço por baixo das placas (só aparece onde elas se afastaram).
        if(g.shattered){bind(body.buf);gl.uniform1f(loc.uExplode,0);gl.uniform1f(loc.uSink,0);gl.drawArrays(gl.TRIANGLES,0,body.count);}
        bind(g.mesh.buf);
        const ease=1-Math.pow(1-shatter,3);
        gl.uniform1f(loc.uExplode,g.shattered?.15+ease*.85:0);gl.uniform1f(loc.uSink,g.shattered?0:(.012+stage*.01));
        gl.drawArrays(gl.TRIANGLES,0,g.mesh.count);
        // Pedras em órbita.
        const nr=rocks(debris,time,(o.tex.seed||7)*13);if(nr){bind(rockBuf);gl.uniform1f(loc.uExplode,0);gl.uniform1f(loc.uSink,0);gl.drawArrays(gl.TRIANGLES,0,nr);}
        const R=o.radius*k;ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(canvas,o.cx-R,o.cy-R,R*2,R*2);ctx.restore();
        return true;
    }
    window.GempireGlobe3D={draw,available:()=>init()};
})();

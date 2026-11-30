/* =========================================================================
 * GEMPIRE · Globo 3D da Crosta (WebGL)
 *
 * O planeta é uma esfera 3D com a textura equirretangular da arte procedural
 * (continentes, cobertura das Gems, áreas rebeldes), e o dano também é 3D:
 *  - Corrosão: as fissuras de cada estágio afundam a crosta e brilham com a
 *    luz do núcleo, mais forte quanto mais destruído o planeta; buracos de
 *    extração (Jardins de Infância) mostram o núcleo.
 *  - Fragmentação: num mundo estilhaçado, cada placa tectônica vira um
 *    fragmento que se afasta do centro girando; o lado de dentro mostra o
 *    manto, e um núcleo 3D incandescente fica exposto no meio.
 * Luz suave com faixas de cel-shading, nuvens próprias e brilho na borda.
 * A câmera gira em dois eixos. Renderiza num canvas WebGL próprio e copia o
 * quadro para o canvas 2D do jogo. Sem WebGL, draw() devolve false e o jogo
 * usa o desenho 2D.
 * ========================================================================= */
(function(){
    'use strict';
    const VS='attribute vec3 aPos;attribute vec2 aUV;attribute vec3 aCent;attribute float aRand;attribute float aDepth;'+
        'uniform mat3 uRot;uniform float uExplode;uniform float uView;uniform float uSink;uniform float uScale;'+
        'varying vec2 vUV;varying vec3 vN;varying float vDepth;'+
        'vec3 rotAx(vec3 v,vec3 a,float t){float c=cos(t),s=sin(t);return v*c+cross(a,v)*s+a*dot(a,v)*(1.0-c);}'+
        'void main(){vec3 p=aPos*uScale*(1.0-aDepth*uSink);vec3 n=aPos;'+
        'if(uExplode>0.0){vec3 ax=normalize(cross(aCent,vec3(0.31,0.94,0.17))+vec3(0.0001));float ang=uExplode*(aRand-0.5)*1.1;'+
        'vec3 c=aCent*uScale;p=rotAx(p-c,ax,ang)+c;n=rotAx(n,ax,ang);p+=aCent*uExplode*(0.18+aRand*0.5);}'+
        // Converte da convenção da textura (linha 0 = sul) para a vista, sem espelhar.
        'vec3 q=uRot*vec3(p.x,-p.y,-p.z);vec3 qn=uRot*vec3(n.x,-n.y,-n.z);vN=qn;vUV=aUV;vDepth=aDepth;'+
        'gl_Position=vec4(q.xy*uView,-q.z*0.25,1.0);}';
    const FS='precision mediump float;uniform sampler2D uTex;uniform sampler2D uClouds;uniform sampler2D uGlow;'+
        'uniform float uCloudShift;uniform float uHasClouds;uniform float uGlowK;uniform float uShattered;uniform float uCoreMode;uniform float uInside;'+
        'uniform vec3 uRim;uniform vec3 uCore;uniform vec3 uCloudCol;uniform vec3 uShadow;uniform float uTime;varying vec2 vUV;varying vec3 vN;varying float vDepth;'+
        'void main(){vec3 n=normalize(vN);float pulse=0.82+0.18*sin(uTime*0.004);'+
        // Núcleo exposto: esfera incandescente com borda ainda mais clara.
        'if(uCoreMode>0.5){float f=pow(1.0-abs(n.z),1.4);vec3 hot=min(uCore*1.35,vec3(1.0));gl_FragColor=vec4(mix(hot*pulse,vec3(1.0),0.12+0.5*pow(1.0-f,3.0)),1.0);return;}'+
        'vec4 c=texture2D(uTex,vUV);'+
        'if(c.a<0.5){if(uShattered>0.5)discard;float p=0.75+0.25*sin(uTime*0.003+vUV.x*40.0);gl_FragColor=vec4(uCore*p,1.0);return;}'+
        // Lado de dentro da casca: manto escuro iluminado pelo núcleo.
        'bool inside=(uInside>0.5)?gl_FrontFacing:!gl_FrontFacing;'+
        'if(inside){float e=pow(1.0-abs(n.z),2.0);gl_FragColor=vec4(mix(vec3(0.09,0.05,0.11),uCore,0.10+0.18*e*pulse),1.0);return;}'+
        'vec3 col=c.rgb;if(uHasClouds>0.5&&uShattered<0.5){float cl=texture2D(uClouds,vec2(vUV.x+uCloudShift,vUV.y)).r;col=mix(col,uCloudCol,cl*0.8);}'+
        'vec3 L=normalize(vec3(-0.55,0.55,0.65));float d=dot(n,L);float lit=smoothstep(-0.2,0.45,d);float band=floor(lit*3.0+0.5)/3.0;lit=mix(lit,band,0.3);'+
        'vec3 shaded=mix(col*0.22+uShadow*0.18,col,lit);'+
        'float spec=pow(max(dot(reflect(-L,n),vec3(0.0,0.0,1.0)),0.0),24.0)*0.18;shaded+=vec3(spec);'+
        'float rim=pow(1.0-max(n.z,0.0),2.6);shaded=mix(shaded,uRim,rim*0.55*(1.0-uShattered));'+
        // Corrosão: as fissuras brilham com a luz do núcleo, pulsando.
        'float g=texture2D(uGlow,vUV).r*uGlowK;shaded+=uCore*g*(0.65+0.35*sin(uTime*0.005+vUV.x*30.0+vUV.y*17.0));'+
        'gl_FragColor=vec4(shaded,1.0);}';
    const LAT=64,LON=128;
    let gl=null,canvas=null,prog=null,ok=null,loc={},count=0,posBuf=null,zeroBuf=null,blackTex=null,inside=0;
    const texCache=new Map(),attrCache=new Map();
    let baseVerts=null; // [x,y,z,u,v] por vértice (sem índices: um vértice por canto de triângulo)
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
            ['aPos','aUV','aCent','aRand','aDepth'].forEach(k=>loc[k]=gl.getAttribLocation(prog,k));
            ['uRot','uTex','uClouds','uGlow','uCloudShift','uHasClouds','uGlowK','uShattered','uCoreMode','uInside','uRim','uCore','uCloudCol','uShadow','uTime','uExplode','uView','uSink','uScale'].forEach(k=>loc[k]=gl.getUniformLocation(prog,k));
            // Esfera na mesma convenção da textura: v=0 no sul (lat −90°), u=0 em −180°.
            const vtx=(i,j)=>{const v=i/LAT,u=j/LON,lat=-Math.PI/2+v*Math.PI,lon=-Math.PI+u*Math.PI*2,cl=Math.cos(lat);return [cl*Math.sin(lon),Math.sin(lat),cl*Math.cos(lon),u,v];};
            const data=[];
            for(let i=0;i<LAT;i++)for(let j=0;j<LON;j++){const a=vtx(i,j),b=vtx(i+1,j),c=vtx(i+1,j+1),d=vtx(i,j+1);data.push(...a,...b,...c,...a,...c,...d);}
            baseVerts=new Float32Array(data);count=data.length/5;
            posBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,posBuf);gl.bufferData(gl.ARRAY_BUFFER,baseVerts,gl.STATIC_DRAW);
            zeroBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,zeroBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(count*5),gl.STATIC_DRAW);
            gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
            gl.uniform1i(loc.uTex,0);gl.uniform1i(loc.uClouds,1);gl.uniform1i(loc.uGlow,2);
            blackTex=makeTex(1,1,gl.LUMINANCE,new Uint8Array([0]));
            inside=detectInside();
            ok=true;
        }catch(e){console.warn('Globo 3D indisponível:',e);ok=false;}
        return ok;
    }
    // Descobre se as faces externas da malha chegam como "frente" ou "verso" no WebGL.
    function detectInside(){
        // Usa o triângulo mais voltado para a câmera (centro com maior z na vista inicial).
        let best=0,bz=-9;for(let t=0;t<count;t+=3){const z=-(baseVerts[t*5+2]+baseVerts[(t+1)*5+2]+baseVerts[(t+2)*5+2])/3;if(z>bz){bz=z;best=t;}}
        const P=k=>[baseVerts[(best+k)*5],-baseVerts[(best+k)*5+1]];
        const p0=P(0),p1=P(1),p2=P(2),cross=(p1[0]-p0[0])*(p2[1]-p0[1])-(p1[1]-p0[1])*(p2[0]-p0[0]);
        // Externo voltado para a câmera: anti-horário = frente → o verso é o lado de dentro.
        return cross>0?0:1;
    }
    function makeTex(w,h,format,data){
        const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
        gl.texImage2D(gl.TEXTURE_2D,0,format,w,h,0,format,gl.UNSIGNED_BYTE,data);
        const pot=(w&(w-1))===0&&(h&(h-1))===0;
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,pot?gl.REPEAT:gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        return t;
    }
    // Texturas por variante: superfície (buracos no alfa), nuvens e mapa de brilho das fissuras.
    function textures(tex){
        let e=texCache.get(tex);if(e)return e;
        const W=tex.W,H=tex.H,N=W*H,src=tex.rgba,flags=tex.flags,rgba=new Uint8Array(N*4);
        for(let i=0;i<N;i++){const f=flags?flags[i]:0;rgba[i*4]=src[i*4];rgba[i*4+1]=src[i*4+1];rgba[i*4+2]=src[i*4+2];rgba[i*4+3]=(f===4||(f===3&&tex.shattered)||src[i*4+3]===0)?0:255;}
        let glow=null;
        if(tex.crackD){glow=new Uint8Array(N);const D=tex.crackD;for(let i=0;i<N;i++){const d=D[i];if(d<1.15)glow[i]=Math.round(255*Math.max(0,Math.min(1,(1.15-d)/1.15))*Math.max(0,Math.min(1,(1-d)*1.4+.15)));}}
        e={surface:makeTex(W,H,gl.RGBA,rgba),clouds:tex.clouds?makeTex(W,H,gl.LUMINANCE,new Uint8Array(tex.clouds)):null,glow:glow?makeTex(W,H,gl.LUMINANCE,glow):null};
        texCache.set(tex,e);
        if(texCache.size>8){const [k,v]=texCache.entries().next().value;gl.deleteTexture(v.surface);if(v.clouds)gl.deleteTexture(v.clouds);if(v.glow)gl.deleteTexture(v.glow);texCache.delete(k);}
        return e;
    }
    // Atributos por variante: placa de cada triângulo (centro e sorte) e profundidade das fissuras em cada vértice.
    function attributes(tex){
        if(!tex.megaIdx&&!tex.crackD)return null;
        let b=attrCache.get(tex);if(b)return b;
        const W=tex.W,H=tex.H,idx=tex.megaIdx,cent=tex.megaCent||[],D=tex.crackD,out=new Float32Array(count*5);
        const texel=(u,v)=>Math.min(H-1,Math.max(0,Math.floor(v*H)))*W+Math.min(W-1,Math.max(0,Math.floor(u*W)));
        const hash=k=>{let h=Math.imul(k+1,2654435761)>>>0;h^=h>>>15;return (h%1000)/1000;};
        for(let t=0;t<count;t+=3){
            let cu=0,cv=0;for(let k=0;k<3;k++){cu+=baseVerts[(t+k)*5+3];cv+=baseVerts[(t+k)*5+4];}
            const ti=texel(cu/3,cv/3),pi=idx?idx[ti]:0,c=cent[pi]||[0,0,0],r=hash(pi);
            for(let k=0;k<3;k++){const o=(t+k)*5,vi=texel(baseVerts[o+3],baseVerts[o+4]);out[o]=c[0];out[o+1]=c[1];out[o+2]=c[2];out[o+3]=r;out[o+4]=D?Math.max(0,1-D[vi]):0;}
        }
        b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,out,gl.STATIC_DRAW);
        attrCache.set(tex,b);if(attrCache.size>8){const [k,v]=attrCache.entries().next().value;gl.deleteBuffer(v);attrCache.delete(k);}
        return b;
    }
    const norm=c=>(Array.isArray(c)?c:[201,166,255]).map(v=>Math.max(0,Math.min(1,v/255)));
    function bindMesh(attr){
        gl.bindBuffer(gl.ARRAY_BUFFER,posBuf);
        gl.enableVertexAttribArray(loc.aPos);gl.vertexAttribPointer(loc.aPos,3,gl.FLOAT,false,20,0);
        gl.enableVertexAttribArray(loc.aUV);gl.vertexAttribPointer(loc.aUV,2,gl.FLOAT,false,20,12);
        gl.bindBuffer(gl.ARRAY_BUFFER,attr||zeroBuf);
        gl.enableVertexAttribArray(loc.aCent);gl.vertexAttribPointer(loc.aCent,3,gl.FLOAT,false,20,0);
        gl.enableVertexAttribArray(loc.aRand);gl.vertexAttribPointer(loc.aRand,1,gl.FLOAT,false,20,12);
        gl.enableVertexAttribArray(loc.aDepth);gl.vertexAttribPointer(loc.aDepth,1,gl.FLOAT,false,20,16);
    }
    // Desenha o globo no contexto 2D; devolve false se não houver WebGL.
    // o: {cx,cy,radius,tex,yaw,pitch,time,rim,core,stage,shatter(0–1)}
    function draw(ctx,o){
        if(!o||!o.tex||!init())return false;
        const shatter=Math.max(0,Math.min(1,Number(o.shatter)||0)),k=shatter?1.75:1; // estilhaçado: área maior para os fragmentos
        const dpr=Math.max(1,Math.min(2,window.devicePixelRatio||1)),size=Math.max(64,Math.min(2048,Math.round(o.radius*2*k*dpr)));
        if(canvas.width!==size||canvas.height!==size){canvas.width=size;canvas.height=size;}
        gl.viewport(0,0,size,size);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.useProgram(prog);
        const t=textures(o.tex),attr=attributes(o.tex);
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t.surface);
        gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,t.clouds||blackTex);
        gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,t.glow||blackTex);
        const y=Number(o.yaw)||0,p=Math.max(-1.25,Math.min(1.25,Number(o.pitch)||0)),cy=Math.cos(y),sy=Math.sin(y),cp=Math.cos(p),sp=Math.sin(p);
        gl.uniformMatrix3fv(loc.uRot,false,new Float32Array([cy,sp*sy,-cp*sy, 0,cp,sp, sy,-sp*cy,cp*cy]));
        const stage=Math.max(0,Math.min(4,Number(o.stage)||0)),time=Number(o.time)||0;
        gl.uniform1f(loc.uCloudShift,(time*.0000045)%1);gl.uniform1f(loc.uHasClouds,t.clouds?1:0);
        gl.uniform1f(loc.uGlowK,t.glow?(shatter?.9:.12+stage*.2):0);
        gl.uniform1f(loc.uShattered,shatter?1:0);gl.uniform1f(loc.uInside,inside);
        gl.uniform3fv(loc.uRim,norm(o.rim));gl.uniform3fv(loc.uCore,norm(o.core||[255,233,194]));
        gl.uniform3fv(loc.uCloudCol,norm(o.tex.cloudColor||[255,255,255]));gl.uniform3fv(loc.uShadow,norm(o.tex.shadow||[30,16,50]));
        gl.uniform1f(loc.uTime,time);gl.uniform1f(loc.uView,1/k);
        // Núcleo exposto (só quando a crosta se abriu).
        if(shatter){bindMesh(null);gl.uniform1f(loc.uCoreMode,1);gl.uniform1f(loc.uScale,.42+.04*Math.sin(time*.002));gl.uniform1f(loc.uExplode,0);gl.uniform1f(loc.uSink,0);gl.drawArrays(gl.TRIANGLES,0,count);}
        // Crosta: afunda nas fissuras conforme o estágio; estilhaçada, as placas se afastam.
        bindMesh(attr);gl.uniform1f(loc.uCoreMode,0);gl.uniform1f(loc.uScale,1);
        const ease=1-Math.pow(1-shatter,3);
        gl.uniform1f(loc.uExplode,shatter?.04+ease*.5:0);gl.uniform1f(loc.uSink,attr?(.012+stage*.009+(shatter?.03:0)):0);
        gl.drawArrays(gl.TRIANGLES,0,count);
        const R=o.radius*k;ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(canvas,o.cx-R,o.cy-R,R*2,R*2);ctx.restore();
        return true;
    }
    window.GempireGlobe3D={draw,available:()=>init()};
})();

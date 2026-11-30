/* =========================================================================
 * GEMPIRE · Globo 3D da Crosta (WebGL)
 *
 * Desenha o planeta como uma esfera 3D de verdade, com a mesma textura
 * equirretangular gerada pela arte procedural (continentes, cobertura das Gems,
 * áreas rebeldes, dano e fissuras), luz suave com faixas de cel-shading,
 * nuvens que giram num ritmo próprio e brilho atmosférico na borda.
 * A câmera gira em dois eixos (horizontal e inclinação).
 *
 * Renderiza num canvas WebGL próprio e copia o quadro para o canvas 2D do jogo,
 * então os halos, naves e painéis continuam sendo desenhados por cima.
 * Sem WebGL, draw() devolve false e o jogo usa o desenho 2D de antes.
 * ========================================================================= */
(function(){
    'use strict';
    const VS='attribute vec3 aPos;attribute vec2 aUV;uniform mat3 uRot;varying vec2 vUV;varying vec3 vN;'+
        'void main(){vec3 p=uRot*aPos;vN=p;vUV=aUV;gl_Position=vec4(p.x,p.y,-p.z*0.5,1.0);}';
    const FS='precision mediump float;uniform sampler2D uTex;uniform sampler2D uClouds;uniform float uCloudShift;uniform float uHasClouds;'+
        'uniform vec3 uRim;uniform vec3 uCore;uniform vec3 uCloudCol;uniform vec3 uShadow;uniform float uTime;varying vec2 vUV;varying vec3 vN;'+
        'void main(){vec3 n=normalize(vN);vec4 c=texture2D(uTex,vUV);'+
        // Buracos do jardim de infância e fissuras abertas mostram o núcleo brilhando.
        'if(c.a<0.5){float p=0.75+0.25*sin(uTime*0.003+vUV.x*40.0);gl_FragColor=vec4(uCore*p,1.0);return;}'+
        'vec3 col=c.rgb;if(uHasClouds>0.5){float cl=texture2D(uClouds,vec2(vUV.x+uCloudShift,vUV.y)).r;col=mix(col,uCloudCol,cl*0.8);}'+
        'vec3 L=normalize(vec3(-0.55,0.55,0.65));float d=dot(n,L);float lit=smoothstep(-0.2,0.45,d);float band=floor(lit*3.0+0.5)/3.0;lit=mix(lit,band,0.3);'+
        'vec3 shaded=mix(col*0.22+uShadow*0.18,col,lit);'+
        'float spec=pow(max(dot(reflect(-L,n),vec3(0.0,0.0,1.0)),0.0),24.0)*0.18;shaded+=vec3(spec);'+
        'float rim=pow(1.0-max(n.z,0.0),2.6);shaded=mix(shaded,uRim,rim*0.55);'+
        'gl_FragColor=vec4(shaded,1.0);}';
    let gl=null,canvas=null,prog=null,buf=null,ok=null,loc={},count=0;
    const texCache=new Map();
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
            ['aPos','aUV'].forEach(k=>loc[k]=gl.getAttribLocation(prog,k));
            ['uRot','uTex','uClouds','uCloudShift','uHasClouds','uRim','uCore','uCloudCol','uShadow','uTime'].forEach(k=>loc[k]=gl.getUniformLocation(prog,k));
            // Esfera: faixas de latitude e longitude com UV equirretangular (u=0 em -180°, v=0 no polo norte).
            const LAT=64,LON=128,data=[];
            const vtx=(i,j)=>{const v=i/LAT,u=j/LON,lat=Math.PI/2-v*Math.PI,lon=-Math.PI+u*Math.PI*2;const cl=Math.cos(lat);return [cl*Math.sin(lon),Math.sin(lat),cl*Math.cos(lon),u,v];};
            for(let i=0;i<LAT;i++)for(let j=0;j<LON;j++){const a=vtx(i,j),b=vtx(i+1,j),c=vtx(i+1,j+1),d=vtx(i,j+1);data.push(...a,...b,...c,...a,...c,...d);}
            count=data.length/5;buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
            gl.enableVertexAttribArray(loc.aPos);gl.vertexAttribPointer(loc.aPos,3,gl.FLOAT,false,20,0);
            gl.enableVertexAttribArray(loc.aUV);gl.vertexAttribPointer(loc.aUV,2,gl.FLOAT,false,20,12);
            gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
            gl.uniform1i(loc.uTex,0);gl.uniform1i(loc.uClouds,1);
            ok=true;
        }catch(e){console.warn('Globo 3D indisponível:',e);ok=false;}
        return ok;
    }
    function makeTex(w,h,format,data){
        const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
        gl.texImage2D(gl.TEXTURE_2D,0,format,w,h,0,format,gl.UNSIGNED_BYTE,data);
        const pot=(w&(w-1))===0&&(h&(h-1))===0;
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,pot?gl.REPEAT:gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        return t;
    }
    // Sobe a textura do planeta (com buracos marcados no alfa) e as nuvens; guarda as últimas usadas.
    function textures(tex){
        let e=texCache.get(tex);if(e)return e;
        const W=tex.W,H=tex.H,src=tex.rgba,flags=tex.flags,rgba=new Uint8Array(W*H*4);
        for(let i=0,n=W*H;i<n;i++){const f=flags?flags[i]:0;rgba[i*4]=src[i*4];rgba[i*4+1]=src[i*4+1];rgba[i*4+2]=src[i*4+2];rgba[i*4+3]=(f===4||(f===3&&tex.shattered))?0:255;}
        e={surface:makeTex(W,H,gl.RGBA,rgba),clouds:tex.clouds?makeTex(W,H,gl.LUMINANCE,new Uint8Array(tex.clouds)):null};
        texCache.set(tex,e);
        if(texCache.size>6){const [k,v]=texCache.entries().next().value;gl.deleteTexture(v.surface);if(v.clouds)gl.deleteTexture(v.clouds);texCache.delete(k);}
        return e;
    }
    const norm=c=>(Array.isArray(c)?c:[201,166,255]).map(v=>Math.max(0,Math.min(1,v/255)));
    // Desenha o globo no contexto 2D; devolve false se não houver WebGL.
    function draw(ctx,o){
        if(!o||!o.tex||!init())return false;
        const dpr=Math.max(1,Math.min(2,window.devicePixelRatio||1)),size=Math.max(64,Math.min(2048,Math.round(o.radius*2*dpr)));
        if(canvas.width!==size||canvas.height!==size){canvas.width=size;canvas.height=size;}
        gl.viewport(0,0,size,size);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.useProgram(prog);
        const t=textures(o.tex);
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t.surface);
        gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,t.clouds||t.surface);
        // Rotação: guinada (eixo vertical) e inclinação (eixo horizontal).
        const y=Number(o.yaw)||0,p=Math.max(-1.25,Math.min(1.25,Number(o.pitch)||0)),cy=Math.cos(y),sy=Math.sin(y),cp=Math.cos(p),sp=Math.sin(p);
        // R = Rx(p)·Ry(y), em ordem de colunas para o WebGL.
        const m=[cy,sp*sy,-cp*sy, 0,cp,sp, sy,-sp*cy,cp*cy];
        gl.uniformMatrix3fv(loc.uRot,false,new Float32Array(m));
        gl.uniform1f(loc.uCloudShift,((Number(o.time)||0)*.0000045)%1);
        gl.uniform1f(loc.uHasClouds,t.clouds?1:0);
        gl.uniform3fv(loc.uRim,norm(o.rim));gl.uniform3fv(loc.uCore,norm(o.core||[255,233,194]));
        gl.uniform3fv(loc.uCloudCol,norm(o.tex.cloudColor||[255,255,255]));gl.uniform3fv(loc.uShadow,norm(o.tex.shadow||[30,16,50]));
        gl.uniform1f(loc.uTime,Number(o.time)||0);
        gl.drawArrays(gl.TRIANGLES,0,count);
        ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(canvas,o.cx-o.radius,o.cy-o.radius,o.radius*2,o.radius*2);ctx.restore();
        return true;
    }
    window.GempireGlobe3D={draw,available:()=>init()};
})();

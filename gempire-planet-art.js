/* =========================================================================
 * GEMPIRE · Arte procedural de planetas, espaço e naves
 *
 * Planetas: cada mundo recebe uma textura equirretangular estilizada
 * (continentes com contorno, falésias, terraços de relevo, águas rasas,
 * espuma, cristais, vegetação, lava ou gelo) gerada a partir da mesma
 * semente/topologia já salva no jogo. A cada quadro a textura é projetada em
 * uma esfera com sombreamento cel-shading, nuvens e atmosfera.
 *
 * O módulo não depende do estado do jogo: recebe o contexto 2D e os dados do
 * planeta como parâmetros, por isso pode ser carregado antes do script principal.
 * ========================================================================= */
(function(){
    'use strict';
    const TAU=Math.PI*2;
    // Qualidade visual: resolução das texturas e limite de detalhe da esfera desenhada.
    const QUALITY={low:{w:256,h:128,max:224},medium:{w:512,h:256,max:352},high:{w:1024,h:512,max:640}};
    let QUALITY_KEY='medium',TEX_W=512,TEX_H=256,MAX_RES=352;

    // ------------------------------------------------------------------
    // Ruído determinístico
    // ------------------------------------------------------------------
    function hash3(x,y,z,seed){
        let h=(seed|0)^Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(z|0,1440662683);
        h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;
        return (h>>>0)/4294967295;
    }
    function fade(t){return t*t*(3-2*t);}
    function noise3(x,y,z,seed){
        const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z);
        const xf=fade(x-xi),yf=fade(y-yi),zf=fade(z-zi);
        const c000=hash3(xi,yi,zi,seed),c100=hash3(xi+1,yi,zi,seed),c010=hash3(xi,yi+1,zi,seed),c110=hash3(xi+1,yi+1,zi,seed);
        const c001=hash3(xi,yi,zi+1,seed),c101=hash3(xi+1,yi,zi+1,seed),c011=hash3(xi,yi+1,zi+1,seed),c111=hash3(xi+1,yi+1,zi+1,seed);
        const x00=c000+(c100-c000)*xf,x10=c010+(c110-c010)*xf,x01=c001+(c101-c001)*xf,x11=c011+(c111-c011)*xf;
        const y0=x00+(x10-x00)*yf,y1=x01+(x11-x01)*yf;
        return y0+(y1-y0)*zf;
    }
    function fbm(x,y,z,seed,oct){
        let amp=.5,freq=1,sum=0,norm=0;
        for(let i=0;i<oct;i++){sum+=amp*noise3(x*freq,y*freq,z*freq,seed+i*1013);norm+=amp;amp*=.5;freq*=2.07;}
        return sum/norm;
    }
    // Voronoi 3D na superfície da esfera: devolve distância até a borda da placa e id da célula.
    function plates(x,y,z,scale,seed){
        x*=scale;y*=scale;z*=scale;
        const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z);
        let f1=9,f2=9,id=0;
        for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){
            const cx=xi+dx,cy=yi+dy,cz=zi+dz;
            const px=cx+hash3(cx,cy,cz,seed),py=cy+hash3(cx,cy,cz,seed+1),pz=cz+hash3(cx,cy,cz,seed+2);
            const d=(px-x)*(px-x)+(py-y)*(py-y)+(pz-z)*(pz-z);
            if(d<f1){f2=f1;f1=d;id=hash3(cx,cy,cz,seed+3);}else if(d<f2)f2=d;
        }
        return {edge:Math.sqrt(f2)-Math.sqrt(f1),id};
    }
    function rng(seed){
        let v=seed>>>0;
        return function(){v+=0x6D2B79F5;let t=v;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};
    }
    function hex(c){
        const s=String(c||'#000').replace('#','');
        const n=s.length===3?s.split('').map(ch=>ch+ch).join(''):s.padEnd(6,'0');
        return [parseInt(n.slice(0,2),16),parseInt(n.slice(2,4),16),parseInt(n.slice(4,6),16)];
    }
    function mix(a,b,t){return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];}
    const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};

    // ------------------------------------------------------------------
    // Paletas de bioma (direção de arte: tons saturados, contorno escuro).
    // Todas compartilham sombras violetas e contorno de tinta para que os
    // mundos conversem entre si: rocha lilás com luz pêssego, oceanos
    // turquesa em faixas, gelo azul-claro, vulcões ameixa com lava laranja,
    // orgânicos verdes com flores rosa. land: rampa de 4 patamares (baixo → alto).
    // ------------------------------------------------------------------
    const BIOMES={
        rocky:{deep:'#3e2a5c',shallow:'#5e4580',foam:null,land:['#7a5a9c','#9a78b6','#bf9dcc','#e9cfd8'],cliff:'#5a3d7a',cliffDark:'#3b2756',ink:'#24143a',
            rocks:true,detail:'crystal',crystal:['#fbeaff','#d6b0ff','#9d6cf0'],shadow:'#2a1650',light:'#ffe6dc',cloud:'#f6ecff',cloudAmount:.18,relief:['plateau','craters','mountains','plains']},
        oceanic:{deep:'#1a54a0',mid:'#2592cc',shallow:'#4fd3e4',foam:'#e8fdff',land:['#5db463','#7fca67','#a9dc78','#d8eea0'],cliff:'#8b6a8f',cliffDark:'#5d4569',ink:'#1b2d58',
            beach:'#f4e4b0',cap:'#f4fbff',detail:'reef',crystal:['#ffe0f6','#bfe9ff','#f4a8e4'],shadow:'#1a1f5a',light:'#fffbe0',cloud:'#ffffff',cloudAmount:.42,fluid:true,relief:['plains','mountains','plateau','canyons']},
        icy:{deep:'#2a5bb0',mid:'#4b86d8',shallow:'#8cc2f0',foam:'#f6fcff',land:['#8fb6e6','#b3d2f4','#dbebfd','#ffffff'],plates:{scale:5,crack:'#5b84c6',width:.055,bevel:.16},cliff:'#8bb3e2',cliffDark:'#5c83bf',ink:'#24396b',
            cap:'#ffffff',detail:'ice',crystal:['#ffffff','#b6e2ff','#6fb7f0'],shadow:'#26326e',light:'#ffffff',cloud:'#ffffff',cloudAmount:.34,fluid:true,relief:['mountains','plateau','canyons']},
        volcanic:{deep:'#5e1a2c',mid:'#a8321f',shallow:'#ff7a2a',foam:'#ffe066',land:['#3f2550','#55325f','#6c416f','#87597e'],plates:{scale:5.4,crack:'#ff6a2c',core:'#ffe27a',width:.06,bevel:.14,emissive:true},cliff:'#2c1a3a',cliffDark:'#1c1028',ink:'#170a24',
            detail:'lava',crystal:['#ffd38a','#ff8a3d','#ff5a3d'],shadow:'#1a0b2a',light:'#ffc9a0',cloud:'#c9a2c4',cloudAmount:.2,fluid:true,emissive:true,relief:['volcanoes','mountains','craters']},
        organic:{deep:'#1d5fae',mid:'#2b9ad0',shallow:'#56d0e0',foam:'#e6fcff',land:['#4c9a4b','#67bb56','#90d167','#c1e689'],cliff:'#9a7091',cliffDark:'#6b4b6d',ink:'#1d3548',
            beach:'#f5e6b2',cap:'#f6fbff',detail:'trees',crystal:['#ffd2ef','#f4a8e4','#d9a6ff'],shadow:'#1d1f55',light:'#fffbe0',cloud:'#ffffff',cloudAmount:.4,fluid:true,relief:['plains','mountains','plateau','canyons']},
        // Variações só visuais: o bioma do jogo (minérios, temperatura, vida) continua o mesmo.
        desert:{deep:'#7a4a6e',shallow:'#a86f78',land:['#cf8f68','#e2a977','#f1c88f','#fde3b8'],cliff:'#a8606a',cliffDark:'#6e3f5c',ink:'#3a1838',
            detail:'dunes',crystal:['#fff0d8','#ffb38a','#e98d7a'],shadow:'#43204e',light:'#fff1d6',cloud:'#fff1e6',cloudAmount:.12,relief:['canyons','plateau','craters']},
        crystalline:{deep:'#3b2760',shallow:'#5d4485',land:['#6a4b96','#8d6cba','#b696d6','#e4cbf2'],plates:{scale:6,crack:'#341f58',width:.045,bevel:.16},cliff:'#53377a',cliffDark:'#33204f',ink:'#21113a',
            detail:'crystalfield',crystal:['#fff2ff','#f6b6ec','#c58cf0'],shadow:'#2a1452',light:'#ffe4f6',cloud:'#fbeaff',cloudAmount:.16,relief:['plateau','mountains','craters']},
        exotic:{deep:'#33379a',mid:'#3f86d0',shallow:'#5fd6d0',foam:'#f4fff9',land:['#7a4cae','#a968c6','#e08cc6','#ffc4dc'],cliff:'#5b3a8a',cliffDark:'#3a2462',ink:'#1e1240',
            beach:'#ffe3f1',cap:'#f3ecff',detail:'crystalfield',crystal:['#ffffff','#8ff0e0','#ff9ad8'],shadow:'#24145a',light:'#fff0fb',cloud:'#ffe9fb',cloudAmount:.3,fluid:true,relief:['mountains','plateau','canyons']}
    };
    // Rochas do mundo rochoso: cada planeta sorteia algumas e elas formam regiões
    // geológicas de bordas suaves (sem rachaduras), cada uma com sua textura.
    const ROCKS={
        lilac:{base:'#9a78b6',alt:'#c2a2d6',pattern:'smooth'},
        granite:{base:'#b98ba6',alt:'#ecd2de',dark:'#6e4a6e',pattern:'speckle'},
        basalt:{base:'#5f5482',alt:'#7c71a2',pattern:'smooth'},
        sandstone:{base:'#d6a07f',alt:'#f0c8a0',pattern:'strata'},
        marble:{base:'#e6dbef',alt:'#b9a3d4',pattern:'veins'},
        slate:{base:'#7283ab',alt:'#93a3c7',pattern:'strata'},
        ochre:{base:'#c68b62',alt:'#e3b07e',dark:'#8a5848',pattern:'speckle'},
        jasper:{base:'#a65b72',alt:'#cd8296',pattern:'veins'},
        serpentine:{base:'#7e9c8c',alt:'#a8c2ae',pattern:'smooth'},
        limestone:{base:'#d9cdb8',alt:'#f2e9d6',pattern:'strata'}
    };
    function rockSet(seed,id){
        const R=rng((seed^0x2b7e1516)>>>0),keys=Object.keys(ROCKS).filter(k=>k!=='lilac');
        for(let i=keys.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[keys[i],keys[j]]=[keys[j],keys[i]];}
        // O mundo natal mantém o lilás como rocha principal.
        const n=3+Math.floor(R()*2),pick=id==='homeworld'?['lilac','granite','lilac','marble']:(R()<.35?['lilac']:[]).concat(keys).slice(0,n);
        // Todas puxam um pouco para o lilás para conversar com o resto do jogo.
        const L=hex('#9a78b6'),H=(c,k)=>mix(hex(c),L,k);
        return pick.map(k=>{const r=ROCKS[k];return {base:H(r.base,.18),alt:H(r.alt,.12),dark:H(r.dark||r.base,.2),pattern:r.pattern};});
    }
    const LOOK_LABEL={rocky:'Rochoso',oceanic:'Oceânico',icy:'Gélido',volcanic:'Vulcânico',organic:'Orgânico',desert:'Desértico',crystalline:'Cristalino',exotic:'Exótico'};
    const PATTERN_LABEL={supercontinent:'Supercontinente',multiple:'Múltiplos continentes',fragmented:'Fragmentado',ring:'Continente em anel',polar:'Polar',cratered:'Craterado'};
    const RELIEF_LABEL={plains:'Planícies',plateau:'Planaltos',mountains:'Montanhas',craters:'Crateras',canyons:'Cânions',volcanoes:'Vulcões'};

    // Estilo visual derivado da semente: variação de bioma, padrão dos continentes e relevo.
    // Determinístico (o mesmo mundo sempre tem a mesma cara) e não muda nada do jogo.
    function styleOf(o){
        const seed=(o.seed>>>0)||1,R=rng(seed^0x51ed270b),r1=R(),r2=R(),r3=R(),r4=R(),r5=R();
        const id=String(o.id||''),moon=/_moon/.test(id)||o.topology==='cratered',special=id==='homeworld'||moon;
        let look=BIOMES[o.biome]?o.biome:'rocky';
        if(look==='rocky'&&!special)look=r1<.32?'desert':r1<.52?'crystalline':'rocky';
        if(!special&&(look==='oceanic'||look==='organic')&&r2<.08)look='exotic';
        let pattern={archipelago:'fragmented',oceanic:'fragmented',fragmented:'fragmented',polar:'polar',superterrestrial:'supercontinent',terrestrial:'supercontinent',continental:'multiple',cratered:'cratered'}[o.topology]||'multiple';
        if(!special&&(o.topology==='continental'||o.topology==='terrestrial')&&r3<.2)pattern='ring';
        const pool=BIOMES[look].relief,relief=new Set();
        if(moon)relief.add('craters');
        else{relief.add(pool[Math.floor(r4*pool.length)]);if(r5<.75)relief.add(pool[Math.floor(R()*pool.length)]);if(look==='volcanic')relief.add('volcanoes');if(id==='homeworld'){relief.add('plateau');relief.add('craters');}}
        return {look,pattern,relief,moon};
    }
    function describe(o){const s=styleOf(o);return {look:s.look,lookLabel:LOOK_LABEL[s.look],pattern:s.pattern,patternLabel:PATTERN_LABEL[s.pattern],relief:[...s.relief],reliefLabel:[...s.relief].map(k=>RELIEF_LABEL[k]).join(', ')};}

    // ------------------------------------------------------------------
    // Textura equirretangular do planeta, gerada em camadas:
    //  1. forma (continentes e oceanos, com o padrão do mundo);
    //  2. bioma base (rampa de cor em patamares, cel-shading);
    //  3. relevo (planaltos, montanhas, crateras, cânions/rios, vulcões) que
    //     ganha luz e sombra pelo gradiente, como nas referências;
    //  4. detalhes (placas chanfradas, rachaduras, cáusticas, espuma);
    //  5. elementos vivos (árvores, flores, cristais, lava, gelo, dunas).
    // ------------------------------------------------------------------
    const TEXTURE_CACHE=new Map();
    function buildTexture(key,opts){
        const W=TEX_W,H=TEX_H,N=W*H,seed=(opts.seed>>>0)||1,px1=W/512;
        const st=styleOf(opts),biome=BIOMES[st.look]||BIOMES.rocky,relief=st.relief;
        const features=Array.isArray(opts.features)?opts.features:[];
        const coverage=Math.max(.03,Math.min(.985,Number(opts.landCoverage)||.45));
        const hasFluid=opts.waterKind&&opts.waterKind!=='none';
        const fluidKind=opts.waterKind==='lava'||st.look==='volcanic'?'lava':opts.waterKind==='ice'?'ice':'water';
        const heights=new Float32Array(N),rowArea=new Float32Array(H),P=new Float32Array(N*3);
        const ridge=relief.has('mountains')?new Float32Array(N):null,canyon=relief.has('canyons')?new Float32Array(N):null;
        const rockTypes=biome.rocks?rockSet(seed,String(opts.id||'')):null;
        const plateCfg=biome.plates,plateEdge=plateCfg?new Float32Array(N):null,plateId=plateCfg?new Float32Array(N):null;
        const RA=rng(seed^0x2545f491);
        let ax=[RA()-.5,.8+RA()*.4,RA()-.5];{const m=Math.hypot(...ax);ax=ax.map(v=>v/m);}
        let minH=Infinity,maxH=-Infinity;
        for(let y=0;y<H;y++){
            const lat=-Math.PI/2+(y+.5)/H*Math.PI,cl=Math.cos(lat),sl=Math.sin(lat);
            rowArea[y]=cl;
            for(let x=0;x<W;x++){
                const i=y*W+x,lon=-Math.PI+(x+.5)/W*TAU;
                const px=cl*Math.sin(lon),py=sl,pz=cl*Math.cos(lon);
                P[i*3]=px;P[i*3+1]=py;P[i*3+2]=pz;
                let score=features.length?-3:0;
                for(const f of features){
                    const dot=sl*Math.sin(f.lat)+cl*Math.cos(f.lat)*Math.cos(lon-f.lon);
                    score=Math.max(score,f.radius-Math.acos(Math.max(-1,Math.min(1,dot))));
                }
                // Distorção de domínio cria litorais orgânicos sem perder a topologia salva.
                const wx=fbm(px*1.6+3.1,py*1.6,pz*1.6,seed+11,2)-.5,wy=fbm(px*1.6,py*1.6+7.7,pz*1.6,seed+23,2)-.5;
                if(st.pattern==='ring'){const d=Math.abs(Math.asin(Math.max(-1,Math.min(1,px*ax[0]+py*ax[1]+pz*ax[2]))))+wx*.35;score=Math.max(.34-d,score-.7);}
                const n=fbm(px*2.3+wx*1.4,py*2.3+wy*1.4,pz*2.3,seed,5)-.5;
                const h=(features.length||st.pattern==='ring'?Math.min(score,1.1)*.85:0)+n*1.05;
                heights[i]=h;
                if(ridge){const r=1-Math.abs(2*fbm(px*3.6+wx,py*3.6+wy,pz*3.6,seed+313,3)-1);ridge[i]=r*r*r;}
                if(canyon)canyon[i]=Math.abs(fbm(px*2.6+wx*1.8,py*2.6+wy*1.8,pz*2.6,seed+515,3)-.5);
                if(plateCfg){const pl=plates(px+wx*.25,py+wy*.25,pz,plateCfg.scale,seed+404);plateEdge[i]=pl.edge;plateId[i]=pl.id;}
                if(h<minH)minH=h;if(h>maxH)maxH=h;
            }
        }
        // Limiar escolhido por área para respeitar a porcentagem de terra do save.
        const order=Array.from(heights.keys()).sort((a,b)=>heights[b]-heights[a]);
        let total=0;for(let y=0;y<H;y++)total+=rowArea[y]*W;
        let acc=0,thr=maxH;
        for(const i of order){acc+=rowArea[(i/W)|0];if(acc>=total*coverage){thr=heights[i];break;}}
        const land=new Uint8Array(N);
        for(let i=0;i<N;i++)land[i]=heights[i]>=thr?1:0;
        const landAt=(x,y)=>{if(y<0||y>=H)return 1;return land[y*W+((x%W)+W)%W];};
        const elev=i=>(heights[i]-thr)/Math.max(.001,maxH-thr);

        // Crateras e vulcões: centros na esfera (só em terra firme).
        const RC=rng(seed^0x6c8e9cf5),spots=[];
        const addSpots=(kind,count,rMin,rMax)=>{for(let k=0,tries=0;k<count&&tries<count*30;tries++){const lon=(RC()*2-1)*Math.PI,lat=(RC()-.5)*Math.PI*.72,cl=Math.cos(lat);
            const x=((lon+Math.PI)/TAU*W)|0,y=((lat+Math.PI/2)/Math.PI*H)|0;if(!land[y*W+x]&&!st.moon)continue;if(kind==='volcano'&&elev(y*W+x)<.15)continue;
            spots.push({kind,x:cl*Math.sin(lon),y:Math.sin(lat),z:cl*Math.cos(lon),r:rMin+RC()*(rMax-rMin),tx:x,ty:y});k++;}};
        if(relief.has('craters'))addSpots('crater',st.moon?24:9,.04,st.moon?.2:.14);
        if(relief.has('volcanoes'))addSpots('volcano',4+((seed>>>3)%3),.07,.12);

        // Campo de elevação para o sombreamento (só o que deve ganhar luz/sombra).
        const E=new Float32Array(N),mark=new Uint8Array(N); // mark: 1 neve, 2 canyon, 3 rio, 4 boca de vulcão, 5 piso de cratera
        const plateau=relief.has('plateau');
        for(let i=0;i<N;i++){
            const x=i%W;let e=0;
            const isLand=land[i]||!hasFluid;
            if(isLand){
                const el=land[i]?elev(i):0;
                if(plateau){const lv=rockTypes?3:5;e+=Math.floor(el*lv)/lv*(rockTypes?1.2:1.6);}
                if(ridge){const m=smooth(.18,.6,el)*ridge[i];e+=m*(rockTypes?1.7:3.2);if(m>.5&&st.look!=='desert'&&st.look!=='volcanic')mark[i]=1;}
                if(canyon&&land[i]&&el>.06&&el<.85){const c=canyon[i];if(c<.02){e-=(1-c/.02)*1.4;mark[i]=hasFluid&&fluidKind==='water'&&c<.011?3:2;}}
                if(plateCfg){const pe=plateEdge[i];e+=smooth(plateCfg.width,plateCfg.width+plateCfg.bevel,pe)*.9;}
            }
            if(spots.length){
                const px=P[i*3],py=P[i*3+1],pz=P[i*3+2];
                for(const s of spots){
                    const d2=2*(1-(px*s.x+py*s.y+pz*s.z));if(d2>s.r*s.r*2.2)continue;
                    const t=Math.sqrt(d2)/s.r;
                    if(s.kind==='crater'){
                        // Perfil de cratera: piso afundado, parede e borda levantada.
                        if(t<.8){e-=1.6*(1-t/.8)*.6+.4;if(t<.55)mark[i]=5;}else if(t<1.15)e+=.9*(1-Math.abs(t-1)/.15);
                    }else{
                        // Cone vulcânico com boca no topo.
                        if(t<1.4)e+=2.6*(1-t/1.4);
                        if(t<.24){e-=1.2*(1-t/.24);mark[i]=4;}
                    }
                }
            }
            E[i]=e;
        }

        const rgba=new Uint8ClampedArray(N*4),flags=new Uint8Array(N); // flag 1 = fluido, 2 = emissivo
        const deep=hex(biome.deep),mid=hex(biome.mid||biome.shallow),shallow=hex(biome.shallow),foam=biome.foam?hex(biome.foam):null;
        const lands=biome.land.map(hex),cliff=hex(biome.cliff),cliffDark=hex(biome.cliffDark),ink=hex(biome.ink);
        const beach=biome.beach?hex(biome.beach):null,cap=biome.cap?hex(biome.cap):null,shadowC=hex(biome.shadow),lightC=hex(biome.light||'#ffffff');
        const lavaHot=hex('#ffd86a'),lavaMid=hex('#ff6a2c'),water=hex('#3fb6e0'),white=[255,255,255];
        const coastWide=st.look==='oceanic'?.06:.03;
        for(let y=0;y<H;y++){
            const lat=-Math.PI/2+(y+.5)/H*Math.PI,absLat=Math.abs(lat),stretch=1/Math.max(.25,Math.cos(lat));
            for(let x=0;x<W;x++){
                const i=y*W+x,h=heights[i];let c;
                const px=P[i*3],py=P[i*3+1],pz=P[i*3+2];
                if(!land[i]&&hasFluid){
                    const depth=(thr-h)/Math.max(.001,thr-minH);
                    // Faixas de profundidade (cel-shading) com transições curtas.
                    c=mix(mix(shallow,mid,smooth(.1,.14,depth)),deep,smooth(.4,.46,depth));
                    flags[i]=biome.emissive||fluidKind==='lava'?2:1;
                    if(fluidKind==='lava'){
                        // Mar de lava com crostas escuras à deriva.
                        const pl=plates(px*1.1,py*1.1,pz*1.1,6,seed+77);
                        if(pl.id>.42&&pl.edge>.06){c=mix(lands[pl.id>.75?1:0],ink,.25);flags[i]=0;}
                        else c=mix(c,lavaHot,(smooth(.55,.7,fbm(px*6,py*6,pz*6,seed+5,3))*.5+(1-smooth(.06,.12,pl.edge))*.4)*(1-depth*.5));
                    }else if(fluidKind==='ice'){
                        // Mar congelado: placas de gelo com fissuras claras.
                        const pl=plates(px,py,pz,7,seed+78);
                        c=mix(c,white,.35+pl.id*.12);if(pl.edge<.05)c=mix(c,hex(biome.deep),.35*(1-pl.edge/.05));
                    }else if(depth<.4){
                        // Cáusticas: rede de luz nas águas rasas.
                        const pl=plates(px+fbm(px*3,py*3,pz*3,seed+9,2)*.15,py,pz,8,seed+66);
                        c=mix(c,foam||white,(1-smooth(0,.08,pl.edge))*.5*(1-depth/.4));
                    }
                    if(foam&&depth<.022)c=mix(c,foam,.9);
                    else if(foam&&fluidKind==='water'&&depth>.04&&depth<.055&&fbm(px*9,py*9,pz*9,seed+31,2)>.42)c=mix(c,foam,.55);
                    // Contorno de tinta logo abaixo da costa.
                    if(landAt(x,y-1)&&!foam)c=mix(c,ink,.55);
                }else{
                    const el=land[i]?elev(i):0;
                    // Rampa de cor em patamares.
                    c=mix(mix(mix(lands[0],lands[1],smooth(.14,.2,el)),lands[2],smooth(.42,.48,el)),lands[3],smooth(.74,.8,el)*.85);
                    const tint=fbm(px*9,py*9,pz*9,seed+77,2)-.5;
                    if(rockTypes){
                        // Regiões geológicas: ruído deformado quantizado em faixas com transição suave.
                        const wx=fbm(px*1.1+5,py*1.1,pz*1.1,seed+611,2)-.5,n=fbm(px*1.25+wx*1.1,py*1.25+wx*.8,pz*1.25,seed+613,3);
                        const K=rockTypes.length,q=Math.max(0,Math.min(.9999,(n-.32)/.36))*K,bi=Math.floor(q),fr=q-bi;
                        const tone=(r,j)=>{let col=r.base;
                            if(r.pattern==='strata'){const b=Math.sin(py*46+fbm(px*3,py*3,pz*3,seed+620+j,2)*7);col=mix(col,r.alt,b>.45?.3:.08);}
                            else if(r.pattern==='speckle'){const h1=hash3(x,y,j,seed+630);col=mix(col,h1>.93?r.alt:h1<.05?r.dark:col,.35);}
                            else if(r.pattern==='veins'){const v=Math.abs(fbm(px*5,py*5,pz*5,seed+640+j,3)-.5);col=mix(col,r.alt,.45*(1-smooth(.006,.02,v)));}
                            else col=mix(col,r.alt,smooth(.45,.7,fbm(px*4,py*4,pz*4,seed+650+j,2))*.3);
                            return col;};
                        let rc=tone(rockTypes[bi],bi);const bw=.14;
                        if(fr>1-bw&&bi+1<K)rc=mix(rc,tone(rockTypes[bi+1],bi+1),smooth(1-bw,1,fr)*.5);
                        else if(fr<bw&&bi>0)rc=mix(rc,tone(rockTypes[bi-1],bi-1),(1-smooth(0,bw,fr))*.5);
                        // Altitude clareia as rochas; vales ficam mais escuros.
                        c=mix(rc,el>.5?lightC:shadowC,el>.5?(el-.5)*.35:(.5-el)*.3);
                    }
                    c=mix(c,tint>0?lightC:shadowC,Math.abs(tint)*(rockTypes?.1:.2));
                    if(!land[i])c=mix(hex(biome.shallow),hex(biome.deep),smooth(0,.5,(thr-h)/Math.max(.001,thr-minH))); // bacias de mundos secos
                    if(st.look==='desert'){const du=Math.sin((px*34+py*12+fbm(px*3,py*3,pz*3,seed+41,2)*9)*1.0);c=mix(c,du>.55?lightC:shadowC,du>.55?.18:du<-.7?.12:0);}
                    if(biome.detail==='trees'){const sp=hash3(x,y,7,seed);if(sp>.93)c=mix(c,lands[0],.5);else if(sp<.05)c=mix(c,lands[3],.4);}
                    if(beach&&land[i]&&h-thr<(maxH-thr)*coastWide&&fbm(px*12,py*12,pz*12,seed+31,2)>.38)c=mix(beach,c,smooth(.6,1,(h-thr)/((maxH-thr)*coastWide)));
                    // Relevo marcado.
                    const mk=mark[i];
                    if(mk===1&&!cap)c=mix(c,lands[3],rockTypes?.22:.5);
                    if(mk===1&&cap)c=mix(c,white,.85);
                    if(mk===2)c=mix(c,cliffDark,.55);
                    if(mk===3)c=mix(water,hex(biome.mid||'#2f95cf'),.3);
                    if(mk===5)c=mix(c,shadowC,.25);
                    if(mk===4){c=mix(lavaMid,lavaHot,.6);flags[i]=2;}
                    if(plateCfg){
                        // Placas com leve variação de tom e rachaduras suaves (sem serrilhado).
                        const pid=plateId[i];c=mix(c,pid>.5?lightC:shadowC,Math.abs(pid-.5)*.22);
                        const e=plateEdge[i],w=plateCfg.width,k=1-smooth(w*.45,w,e);
                        if(k>0){
                            if(plateCfg.emissive){c=mix(c,mix(hex(plateCfg.crack),hex(plateCfg.core),smooth(.6,1,k)),k);if(k>.4)flags[i]=2;}
                            else c=mix(c,hex(plateCfg.crack),.85*k);
                        }
                    }
                    // Luz e sombra do relevo pelo gradiente (luz vinda de cima à esquerda), em três patamares.
                    const xl=(x-1+W)%W,xr=(x+1)%W,yu=Math.max(0,y-1),yd=Math.min(H-1,y+1);
                    const gx=(E[y*W+xr]-E[y*W+xl])/stretch,gy=E[yd*W+x]-E[yu*W+x];
                    const lit=(gx+gy)*.7;
                    if(lit>0)c=mix(c,lightC,.42*smooth(.05,.13,lit)+.18*smooth(.35,.5,lit));
                    else c=mix(c,shadowC,.4*smooth(.05,.13,-lit)+.22*smooth(.35,.5,-lit));
                    if(land[i]&&hasFluid){
                        // Falésia sobre a água (placas flutuantes) e contorno de tinta.
                        let dropRow=0;for(let k=1;k<=4;k++){if(!landAt(x,y+k)){dropRow=k;break;}}
                        if(dropRow){c=dropRow===1?mix(cliffDark,ink,.35):dropRow===2?cliffDark:mix(cliff,cliffDark,dropRow===3?.2:0);}
                        if(!landAt(x,y-1)||!landAt(x-1,y)||!landAt(x+1,y))c=mix(c,ink,.7);
                    }
                }
                if(cap&&absLat>1.16+fbm(px*4,py*4,pz*4,seed+3,2)*.24){c=mix(cap,hex(biome.shallow),.08);if(absLat<1.24)c=mix(cap,hex(biome.cliff),.3);flags[i]=0;}
                const o=i*4;rgba[o]=c[0];rgba[o+1]=c[1];rgba[o+2]=c[2];rgba[o+3]=255;
            }
        }

        // Camada de elementos vivos desenhada com Canvas 2D.
        const tex=document.createElement('canvas');tex.width=W;tex.height=H;
        const t=tex.getContext('2d',{willReadFrequently:true});
        t.putImageData(new ImageData(rgba,W,H),0,0);
        const R=rng(seed^0x9e3779b9);
        const pickLand=(minE=0,maxE=1)=>{for(let n=0;n<40;n++){const x=(R()*W)|0,y=(H*.18+R()*H*.64)|0,i=y*W+x;if((land[i]||!hasFluid)&&landAt(x,y+3*px1)&&landAt(x,y-2*px1)&&!mark[i]){const e=land[i]?elev(i):0;if(e>=minE&&e<=maxE)return{x,y};}}return null;};
        const drawWrapped=(x,fn)=>{fn(x);if(x<16*px1)fn(x+W);if(x>W-16*px1)fn(x-W);};
        const inkC=biome.ink;
        const crystal=(x,y,s,cols,glow)=>drawWrapped(x,xx=>{
            if(glow){const g=t.createRadialGradient(xx,y-s*.6,0,xx,y-s*.6,s*1.6);g.addColorStop(0,cols[1]+'88');g.addColorStop(1,cols[1]+'00');t.fillStyle=g;t.beginPath();t.arc(xx,y-s*.6,s*1.6,0,TAU);t.fill();}
            const parts=[[0,0,1],[-.55*s,.22*s,.62],[.5*s,.28*s,.55],[.95*s,.4*s,.36]];
            parts.forEach(([dx,dy,k])=>{
                const cx=xx+dx,cy=y+dy,w=s*.36*k,hgt=s*1.35*k;
                t.beginPath();t.moveTo(cx,cy-hgt);t.lineTo(cx+w,cy-hgt*.4);t.lineTo(cx+w*.8,cy);t.lineTo(cx-w*.8,cy);t.lineTo(cx-w,cy-hgt*.4);t.closePath();
                t.fillStyle=cols[2];t.fill();t.lineWidth=.6*px1;t.strokeStyle=inkC;t.stroke();
                t.beginPath();t.moveTo(cx,cy-hgt);t.lineTo(cx-w,cy-hgt*.4);t.lineTo(cx-w*.8,cy);t.lineTo(cx,cy);t.closePath();t.fillStyle=cols[0];t.fill();
                t.beginPath();t.moveTo(cx,cy-hgt);t.lineTo(cx+w,cy-hgt*.4);t.lineTo(cx+w*.2,cy-hgt*.3);t.closePath();t.fillStyle=cols[1];t.fill();
            });
        });
        const tree=(x,y,s)=>drawWrapped(x,xx=>{
            // Árvore de copa larga (guarda-chuva), como nas referências.
            t.fillStyle='rgba(20,30,60,.35)';t.beginPath();t.ellipse(xx+s*.25,y+s*.45,s*1.05,s*.4,0,0,TAU);t.fill();
            t.fillStyle='#6b4a5e';t.fillRect(xx-s*.12,y-s*.2,s*.24,s*.7);
            t.fillStyle=inkC;t.beginPath();t.ellipse(xx,y-s*.25,s*1.08,s*.62,0,0,TAU);t.fill();
            t.fillStyle='#3e8f4a';t.beginPath();t.ellipse(xx,y-s*.28,s*.98,s*.52,0,0,TAU);t.fill();
            t.fillStyle='#6cc25a';t.beginPath();t.ellipse(xx-s*.22,y-s*.45,s*.6,s*.3,0,0,TAU);t.fill();
            t.fillStyle='#a6e27a';t.beginPath();t.ellipse(xx-s*.38,y-s*.55,s*.26,s*.13,0,0,TAU);t.fill();
        });
        const bush=(x,y,s)=>drawWrapped(x,xx=>{t.fillStyle=inkC;t.beginPath();t.arc(xx,y,s*.75,0,TAU);t.fill();t.fillStyle='#4f9e4c';t.beginPath();t.arc(xx,y,s*.62,0,TAU);t.fill();t.fillStyle='#86cf62';t.beginPath();t.arc(xx-s*.2,y-s*.2,s*.3,0,TAU);t.fill();});
        const flower=(x,y,s)=>{const col=R()>.4?'#ff9fd8':R()>.5?'#fff1fb':'#c9a6ff';t.fillStyle=col;for(let k=0;k<5;k++){const a=k/5*TAU;t.beginPath();t.arc(x+Math.cos(a)*s*.5,y+Math.sin(a)*s*.5,s*.42,0,TAU);t.fill();}t.fillStyle='#ffe27a';t.beginPath();t.arc(x,y,s*.3,0,TAU);t.fill();};
        const boulder=(x,y,s)=>drawWrapped(x,xx=>{t.fillStyle=inkC;t.beginPath();t.ellipse(xx,y,s*1.05,s*.72,0,0,TAU);t.fill();t.fillStyle=biome.land[1];t.beginPath();t.ellipse(xx,y-s*.05,s*.9,s*.58,0,0,TAU);t.fill();t.fillStyle=biome.land[3];t.beginPath();t.ellipse(xx-s*.3,y-s*.25,s*.35,s*.18,0,0,TAU);t.fill();});
        const crack=(x,y,s,outer,inner)=>drawWrapped(x,xx=>{
            t.lineCap='round';t.lineJoin='round';
            const pts=[[xx-s,y-s*.2],[xx-s*.35,y+s*.15],[xx+s*.1,y-s*.25],[xx+s*.55,y+s*.2],[xx+s,y]];
            [[outer,2.2*px1],[inner,.9*px1]].forEach(([col,w])=>{t.strokeStyle=col;t.lineWidth=w;t.beginPath();t.moveTo(pts[0][0],pts[0][1]);for(let k=1;k<pts.length;k++)t.lineTo(pts[k][0],pts[k][1]);t.stroke();});
        });
        const lavaFlow=(x,y,len)=>{
            // Rio de lava descendo a encosta do vulcão.
            const pts=[[x,y]];let a=Math.PI/2+(R()-.5)*1.6,cx=x,cy=y;
            for(let k=0;k<7;k++){a+=(R()-.5)*.8;cx+=Math.cos(a)*len/7;cy+=Math.sin(a)*len/7*.7;pts.push([cx,cy]);}
            drawWrapped(x,()=>{t.lineCap='round';t.lineJoin='round';[['rgba(255,90,40,.35)',4.2*px1],['#ff6a2c',2.2*px1],['#ffd86a',.9*px1]].forEach(([col,w])=>{t.strokeStyle=col;t.lineWidth=w;t.beginPath();t.moveTo(pts[0][0],pts[0][1]);pts.slice(1).forEach(p=>t.lineTo(p[0],p[1]));t.stroke();});});
        };
        const S=px1;
        const det=biome.detail,count={trees:170,crystal:30,crystalfield:46,lava:40,ice:34,reef:26,dunes:14}[det]||22;
        for(let n=0;n<count;n++){
            const p=pickLand(det==='trees'?0:.06);if(!p)continue;
            if(det==='trees'){const r=R();if(r>.45)tree(p.x,p.y,(1.8+R()*1.8)*S);else if(r>.12)bush(p.x,p.y,(1.2+R())*S);else crystal(p.x,p.y,(3+R()*2)*S,biome.crystal,true);
                for(let f=0;f<3;f++)if(R()>.45)flower(p.x+(R()-.5)*10*S,p.y+(R()-.3)*6*S,(1+R()*.5)*S);}
            else if(det==='crystal'){const r=R();if(r>.5)crystal(p.x,p.y,(3+R()*3.5)*S,biome.crystal,R()>.6);else boulder(p.x,p.y,(1.6+R()*1.4)*S);}
            else if(det==='crystalfield'){if(R()>.3)crystal(p.x,p.y,(3.5+R()*4.5)*S,biome.crystal,true);else boulder(p.x,p.y,(1.6+R()*1.2)*S);}
            else if(det==='lava'){if(R()>.3)crack(p.x,p.y,(5+R()*6)*S,'#ff6a2c','#ffd86a');else crystal(p.x,p.y,(2.5+R()*2)*S,biome.crystal,true);}
            else if(det==='ice'){if(R()>.45)crystal(p.x,p.y,(3.5+R()*4)*S,biome.crystal,R()>.5);else crack(p.x,p.y,(4+R()*4)*S,'#7fa8dc','#ffffff');}
            else if(det==='dunes'){if(R()>.5)boulder(p.x,p.y,(1.6+R()*1.6)*S);else crystal(p.x,p.y,(2.5+R()*2)*S,biome.crystal,false);}
            else{if(R()>.4)crystal(p.x,p.y,(2.5+R()*2)*S,biome.crystal,true);else bush(p.x,p.y,(1.2+R())*S);}
        }
        // Flores nos campos dos mundos orgânicos; lava escorrendo dos vulcões.
        if(det==='trees')for(let n=0;n<220;n++){const p=pickLand(0,.5);if(p)flower(p.x,p.y,(.8+R()*.6)*S);}
        spots.filter(s=>s.kind==='volcano').forEach(s=>{for(let k=0;k<3;k++)lavaFlow(s.tx,s.ty,(14+R()*16)*S);});
        const finalData=t.getImageData(0,0,W,H).data;
        // Lava desenhada sobre a terra também brilha no lado noturno.
        if(biome.emissive||spots.some(s=>s.kind==='volcano')){for(let i=0;i<N;i++){const o=i*4;if(finalData[o]>220&&finalData[o+1]>90&&finalData[o+2]<120)flags[i]=2;}}

        // Nuvens estilizadas: blocos fofos com borda macia.
        const clouds=new Uint8Array(N);
        const amount=hasFluid?biome.cloudAmount:biome.cloudAmount*.6;
        for(let y=0;y<H;y++){
            const lat=-Math.PI/2+(y+.5)/H*Math.PI,cl=Math.cos(lat),sl=Math.sin(lat);
            for(let x=0;x<W;x++){
                const lon=-Math.PI+(x+.5)/W*TAU,cx=cl*Math.sin(lon),cz=cl*Math.cos(lon);
                const n=fbm(cx*2.2,sl*3.4,cz*2.2,seed+901,4)*.75+fbm(cx*7,sl*7,cz*7,seed+907,2)*.25;
                const cut=1-amount*.62;
                clouds[y*W+x]=Math.round(smooth(cut,cut+.035,n)*255);
            }
        }
        const result={key,W,H,seed,rgba:finalData,flags,clouds,elev:E,land,mark,biome,style:st,land,spots:spots.map(q=>({kind:q.kind,u:(q.tx+.5)/W,v:(q.ty+.5)/H,r:q.r})),cloudColor:hex(biome.cloud),shadow:hex(biome.shadow)};
        TEXTURE_CACHE.set(key,result);
        return result;
    }
    const PENDING=new Map();let pendingTimer=null;
    function textureKey(p){return ['v3',p.id,p.seed,p.topology,p.biome,p.landCoverage,p.waterKind,TEX_W].join(':');}
    function getTexture(planetLike,deferred){
        const key=textureKey(planetLike);
        if(TEXTURE_CACHE.has(key))return TEXTURE_CACHE.get(key);
        if(!deferred)return buildTexture(key,planetLike);
        // Miniaturas: gera uma textura por vez fora do quadro atual.
        if(!PENDING.has(key))PENDING.set(key,planetLike);
        if(!pendingTimer)pendingTimer=setTimeout(function step(){
            const [k,p]=PENDING.entries().next().value||[];
            if(k){PENDING.delete(k);if(!TEXTURE_CACHE.has(k))buildTexture(k,p);}
            pendingTimer=PENDING.size?setTimeout(step,30):null;
        },16);
        return null;
    }

    // ------------------------------------------------------------------
    // Cobertura de gems: manchas da cor de cada casta que vivem no planeta
    // ------------------------------------------------------------------
    // cover: {key, coverage (0–1 da superfície), parts:[{id, color, share}]}
    // Cada casta cresce a partir de um ponto próprio do globo; quanto maior a
    // fatia da população, mais território ela toma das vizinhas. Com poucas
    // gems surge só uma mancha pequena; com muitas, a cor domina o planeta.
    const GEM_COVER_CACHE=new Map(),GEM_COVER_LAST=new Map();
    function ensureGemCoverField(root){
        if(root.gcPos)return;
        const W=root.W,H=root.H,N=W*H,pos=new Float32Array(N*3),warp=new Float32Array(N),area=new Float32Array(H);
        for(let y=0;y<H;y++){
            const lat=-Math.PI/2+(y+.5)/H*Math.PI,cl=Math.cos(lat),sl=Math.sin(lat);area[y]=cl;
            for(let x=0;x<W;x++){
                const lon=-Math.PI+(x+.5)/W*TAU,i=y*W+x,px=cl*Math.sin(lon),pz=cl*Math.cos(lon);
                // Posição distorcida por ruído: bordas orgânicas mesmo para manchas pequenas.
                const qx=px+(fbm(px*2.2+1.7,sl*2.2,pz*2.2,root.seed+4451,3)-.5)*.9+(fbm(px*7,sl*7,pz*7,root.seed+4454,2)-.5)*.22;
                const qy=sl+(fbm(px*2.2,sl*2.2+4.3,pz*2.2,root.seed+4452,3)-.5)*.9+(fbm(px*7+3,sl*7,pz*7,root.seed+4455,2)-.5)*.22;
                const qz=pz+(fbm(px*2.2,sl*2.2,pz*2.2+8.9,root.seed+4453,3)-.5)*.9+(fbm(px*7,sl*7+5,pz*7,root.seed+4456,2)-.5)*.22;
                const qm=Math.hypot(qx,qy,qz)||1;
                pos[i*3]=qx/qm;pos[i*3+1]=qy/qm;pos[i*3+2]=qz/qm;
                warp[i]=fbm(px*2.8+9.1,sl*2.8,pz*2.8,root.seed+4441,4)-.5+(fbm(px*9,sl*9,pz*9,root.seed+4442,2)-.5)*.35;
            }
        }
        root.gcPos=pos;root.gcWarp=warp;root.gcArea=area;
    }
    function strHash(str){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
    function getGemCoverTexture(base,cover){
        const parts=(cover&&cover.parts||[]).filter(p=>p&&p.share>0);
        if(!parts.length||!(cover.coverage>0))return base;
        const key=base.key+'|gc|'+(cover.key||JSON.stringify(cover));
        if(GEM_COVER_CACHE.has(key))return GEM_COVER_CACHE.get(key);
        // A população muda o tempo todo: refaz a cobertura no máximo a cada 12 s por planeta e,
        // enquanto isso, mostra a versão anterior (evita travadas em velocidade alta).
        const prev=GEM_COVER_LAST.get(base.key);
        if(prev&&performance.now()-prev.at<12000)return prev.tex;
        const root=base.root||base;ensureGemCoverField(root);
        const W=base.W,H=base.H,N=W*H,pos=root.gcPos,warp=root.gcWarp,area=root.gcArea;
        // Ponto de origem de cada casta (estável por planeta + casta).
        const anchors=parts.map((p,k)=>{
            const h=strHash(String(p.id)+':'+root.seed);
            // Origem fixa por casta: quando uma casta sai, as outras não mudam de lugar.
            const lon=(h%3600)/3600*TAU-Math.PI,lat=(((h>>>12)%1000)/1000-.5)*1.4;
            const cl=Math.cos(lat);
            return [cl*Math.sin(lon),Math.sin(lat),cl*Math.cos(lon),1/(Math.sqrt(p.share)+.08)];
        });
        const score=new Float32Array(N),owner=new Uint8Array(N),margin=new Float32Array(N);
        const BINS=2048;const hist=new Float32Array(BINS);let maxS=0;
        for(let i=0;i<N;i++){
            const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2];let b1=1e9,b2=1e9,o=0;
            for(let k=0;k<anchors.length;k++){
                const a=anchors[k],dot=Math.max(-1,Math.min(1,x*a[0]+y*a[1]+z*a[2]));
                const d=Math.sqrt(2*(1-dot))*a[3];
                if(d<b1){b2=b1;b1=d;o=k;}else if(d<b2)b2=d;
            }
            const sc=b1+warp[i]*.3;score[i]=sc;owner[i]=o;margin[i]=b2-b1;if(sc>maxS)maxS=sc;
        }
        const minS=-.4,span=maxS-minS+1e-6;let total=0;
        for(let i=0;i<N;i++){const w=area[(i/W)|0];total+=w;hist[Math.min(BINS-1,Math.max(0,((score[i]-minS)/span*BINS)|0))]+=w;}
        let acc=0,T=maxS;const goal=total*Math.min(.97,cover.coverage);
        for(let bI=0;bI<BINS;bI++){acc+=hist[bI];if(acc>=goal){T=minS+(bI+1)/BINS*span;break;}}
        const rgba=new Uint8ClampedArray(base.rgba),flags=base.flags,ink=hex(base.biome.ink);
        const cols=parts.map(p=>hex(p.color)),lights=cols.map(c=>mix(c,[255,255,255],.45)),darks=cols.map(c=>mix(c,ink,.45));
        const edgeW=.035;
        for(let i=0;i<N;i++){
            const sc=score[i];if(sc>T)continue;
            const o=i*4,k=owner[i],inside=T-sc;
            let c=[rgba[o],rgba[o+1],rgba[o+2]];
            const lum=(c[0]*.3+c[1]*.55+c[2]*.15)/255;
            // Mantém o relevo: tons claros do terreno viram o tom claro da gem, sombras viram o tom escuro.
            const tone=lum>.6?mix(cols[k],lights[k],(lum-.6)*1.2):mix(darks[k],cols[k],Math.min(1,lum/.6));
            c=mix(c,tone,flags[i]===1?.6:.92);
            // Facetas cristalinas: a mancha brilha como gem, não como tinta chapada.
            const f=warp[i]*7.3;const facet=f-Math.floor(f);
            if(facet<.12)c=mix(c,lights[k],.35);else if(facet>.9)c=mix(c,darks[k],.25);
            if(inside<edgeW*.45||margin[i]<.012)c=mix(c,ink,.7);           // contorno de tinta da mancha
            else if(inside<edgeW)c=mix(c,lights[k],.35);                       // brilho cristalino na borda
            rgba[o]=c[0];rgba[o+1]=c[1];rgba[o+2]=c[2];
        }
        const result=Object.assign({},base,{root,rgba,key});
        if(GEM_COVER_CACHE.size>24)GEM_COVER_CACHE.delete(GEM_COVER_CACHE.keys().next().value);
        GEM_COVER_CACHE.set(key,result);
        GEM_COVER_LAST.set(base.key,{tex:result,at:performance.now()});
        return result;
    }

    // ------------------------------------------------------------------
    // Camada de dano: fraturas por estágio, estilhaçamento e buracos de exaustão
    // ------------------------------------------------------------------
    // Rede de fraturas em três níveis, calculada uma vez por planeta:
    //  · falhas primárias entre 15–20 grandes placas da crosta;
    //  · ramificações secundárias que nascem nas falhas primárias e afinam;
    //  · trincas finas que se espalham a partir das secundárias.
    // Um ruído de alta frequência quebra as bordas para que nada pareça desenhado à régua.
    // Buracos geométricos do Jardim de Infância, em camadas até o núcleo.

    // ------------------------------------------------------------------
    // Projeção esférica (tabelas pré-calculadas por tamanho)
    // ------------------------------------------------------------------
    const SPHERE_CACHE=new Map();
    const LIGHT=(()=>{const l=[-.5,-.55,.67],m=Math.hypot(...l);return l.map(v=>v/m);})();
    function getSphere(S){
        if(SPHERE_CACHE.has(S)){const hit=SPHERE_CACHE.get(S);SPHERE_CACHE.delete(S);SPHERE_CACHE.set(S,hit);return hit;}
        // Mantém apenas os tamanhos usados recentemente (zoom contínuo gera vários).
        while(SPHERE_CACHE.size>=10)SPHERE_CACHE.delete(SPHERE_CACHE.keys().next().value);
        const idx=[],u0=[],row=[],rowF=[],shade=[],rim=[],spec=[],zs=[],ds=[];
        const half=S/2;
        for(let py=0;py<S;py++){
            for(let px=0;px<S;px++){
                const x=(px+.5-half)/half,y=(py+.5-half)/half,d2=x*x+y*y;
                if(d2>1)continue;
                const z=Math.sqrt(1-d2),lat=Math.asin(Math.max(-1,Math.min(1,y))),rel=Math.atan2(x,z);
                idx.push(py*S+px);zs.push(z);ds.push(Math.sqrt(d2));
                u0.push((rel+Math.PI)/TAU*TEX_W);
                const fy=Math.max(0,Math.min(TEX_H-1.001,(lat+Math.PI/2)/Math.PI*TEX_H-.5));
                row.push(Math.floor(fy));rowF.push(fy-Math.floor(fy));
                const ndl=x*LIGHT[0]+y*LIGHT[1]+z*LIGHT[2];
                // Cel-shading em três patamares com transições suaves.
                const s=.3+.32*smooth(-.4,-.1,ndl)+.26*smooth(.15,.45,ndl)+.06*smooth(.6,.9,ndl);
                shade.push(s);
                rim.push(Math.pow(1-z,3.2)*Math.max(0,.25+ndl)*.55);
                const hx=LIGHT[0],hy=LIGHT[1],hz=LIGHT[2]+1,hm=Math.hypot(hx,hy,hz);
                const ndh=Math.max(0,(x*hx+y*hy+z*hz)/hm);
                spec.push(Math.pow(ndh,220));
            }
        }
        const canvas=document.createElement('canvas');canvas.width=S;canvas.height=S;
        const c=canvas.getContext('2d');
        const sphere={S,canvas,ctx:c,image:c.createImageData(S,S),
            idx:Int32Array.from(idx),u0:Float32Array.from(u0),row:Int16Array.from(row),rowF:Float32Array.from(rowF),
            shade:Float32Array.from(shade),rim:Float32Array.from(rim),spec:Float32Array.from(spec),z:Float32Array.from(zs),d:Float32Array.from(ds)};
        SPHERE_CACHE.set(S,sphere);
        return sphere;
    }

    function renderSphere(tex,S,rotation,time,rimColor){
        const sp=getSphere(S),out=sp.image.data,W=tex.W,src=tex.rgba,flags=tex.flags,clouds=tex.clouds;
        const rotT=((rotation/TAU)*W)%W,cloudRot=(((rotation*1.18+time*.000012)/TAU)*W)%W;
        const sh=tex.shadow,cc=tex.cloudColor,rc=rimColor,coreR=.52;
        out.fill(0);
        const n=sp.idx.length;
        let tiOut=null;
        const H=tex.H;
        for(let k=0;k<n;k++){
            const p=sp.idx[k]*4,row=sp.row[k],rowBase=row*W;
            let u=(sp.u0[k]+rotT)%W;if(u<0)u+=W;
            // Amostragem bilinear: litorais e contornos ficam suaves mesmo com zoom.
            const fu=u-.5,ui=Math.floor(fu),tx=fu-ui,u0i=(ui+W)%W,u1i=(ui+1)%W;
            const fv=sp.rowF[k],r1=Math.min(H-1,row+1),ty=fv;
            const a0=(rowBase+u0i)*4,a1=(rowBase+u1i)*4,b0=(r1*W+u0i)*4,b1=(r1*W+u1i)*4;
            const w00=(1-tx)*(1-ty),w10=tx*(1-ty),w01=(1-tx)*ty,w11=tx*ty;
            const ti=rowBase+(u|0),flag=flags[ti];
            if(tiOut)tiOut[k]=ti;
            if(flag===4){out[p+3]=0;continue;}
            if(flag===3){
                // Interior exposto: casca rompida, cavidade escura com cristais e núcleo brilhante.
                const dist=sp.d[k];
                if(dist<coreR){
                    // Núcleo cristalino: brilho radial com borda suavizada para dentro da cavidade.
                    const t=dist/coreR,cr=tex.coreRGB,hr=tex.hotRGB,lit=Math.max(0,1-t*t),edgeT=smooth(.86,1,t);
                    const r0=cr[0]+(hr[0]-cr[0])*lit,g0=cr[1]+(hr[1]-cr[1])*lit,b0=cr[2]+(hr[2]-cr[2])*lit;
                    out[p]=r0+(60-r0)*edgeT*.7;out[p+1]=g0+(30-g0)*edgeT*.7;out[p+2]=b0+(80-b0)*edgeT*.7;out[p+3]=255;
                }else if(sp.z[k]<.28){out[p+3]=0;}
                else{
                    const t=(dist-coreR)/(1-coreR),spark=((ti*2654435761)>>>0)%97===0;
                    const bl=Math.max(0,1-t*1.6),cr=tex.coreRGB;
                    out[p]=spark?120:34+cr[0]*.35*bl;out[p+1]=spark?235:18+cr[1]*.3*bl;out[p+2]=spark?230:52+cr[2]*.4*bl;out[p+3]=255;
                }
                continue;
            }
            let s=sp.shade[k];
            let r=src[a0]*w00+src[a1]*w10+src[b0]*w01+src[b1]*w11;
            let g=src[a0+1]*w00+src[a1+1]*w10+src[b0+1]*w01+src[b1+1]*w11;
            let b=src[a0+2]*w00+src[a1+2]*w10+src[b0+2]*w01+src[b1+2]*w11;
            // Sombra das nuvens deslocada sobre o terreno.
            let cu=(sp.u0[k]+cloudRot)%W;if(cu<0)cu+=W;
            const cloudA=clouds[rowBase+(cu|0)]/255;
            let su=(cu+4)%W;const cloudShadow=clouds[rowBase+(su|0)]/255;
            if(cloudShadow>0&&cloudA<.5)s*=1-cloudShadow*.22;
            if(flag===2)s=Math.max(s,.92);
            // Sombras violetas em vez de preto puro.
            const inv=1-s;
            r=r*s+sh[0]*inv*.55;g=g*s+sh[1]*inv*.55;b=b*s+sh[2]*inv*.55;
            if(flag===1){const sp2=sp.spec[k]*150;r+=sp2;g+=sp2;b+=sp2;}
            if(cloudA>0){
                const cs=Math.max(.55,sp.shade[k]),a=cloudA*.95;
                r=r*(1-a)+(cc[0]*cs+sh[0]*(1-cs)*.4)*a;
                g=g*(1-a)+(cc[1]*cs+sh[1]*(1-cs)*.4)*a;
                b=b*(1-a)+(cc[2]*cs+sh[2]*(1-cs)*.4)*a;
            }
            const rm=sp.rim[k];
            r+=rc[0]*rm;g+=rc[1]*rm;b+=rc[2]*rm;
            out[p]=r;out[p+1]=g;out[p+2]=b;out[p+3]=255;
        }
        sp.ctx.putImageData(sp.image,0,0);
        return sp.canvas;
    }

    // Desmonta a esfera: cada placa da crosta é deslocada para fora do centro,
    // deixando vãos por onde se vê o espaço e o núcleo. As bordas internas das
    // placas ganham espessura (paredes iluminadas pelo núcleo) com z-buffer.

    // Núcleo cristalino exposto no centro do planeta desmontado.

    function parseColor(c,fallback){
        if(!c)return fallback;
        if(c[0]==='#')return hex(c);
        const m=String(c).match(/rgba?\(([^)]+)\)/);
        if(m){const p=m[1].split(',').map(Number);return [p[0],p[1],p[2]];}
        return fallback;
    }

    // Anéis de entulho e fragmentos colossais que se afastam após o nascimento de uma Diamante.

    /**
     * Desenha um planeta completo.
     * opts: {cx,cy,radius,surface:{id,seed,topology,biome,landCoverage,waterKind,features},
     *        rotation,time,atmosphere,selected,maxResolution,outline}
     */
    // Último globo desenhado: permite ancorar cidades e estruturas na superfície.
    let LAST_GLOBE=null;
    // lon: longitude da textura (0..2π); lat: -π/2 (topo) .. π/2. Devolve posição na tela e o estado do terreno.
    function surfaceQuery(lon,lat){
        const G=LAST_GLOBE;if(!G||!G.tex)return null;
        const tex=G.tex,W=tex.W,H=tex.H;
        let rel=lon-Math.PI-G.rot;rel=((rel+Math.PI)%TAU+TAU)%TAU-Math.PI;
        const cl=Math.cos(lat),x=cl*Math.sin(rel),z=cl*Math.cos(rel),y=Math.sin(lat);
        const u=Math.floor(((lon%TAU+TAU)%TAU)/TAU*W)%W,v=Math.max(0,Math.min(H-1,Math.floor((lat+Math.PI/2)/Math.PI*H)));
        const i=v*W+u;
        let sx=G.cx+x*G.radius,sy=G.cy+y*G.radius,plate=-1;
        if(G.shattered&&G.sp.shatterOff&&tex.megaIdx){plate=tex.megaIdx[i];const k=G.radius*2/G.S;sx+=G.sp.shatterOff.ox[plate]*k;sy+=G.sp.shatterOff.oy[plate]*k;}
        return {x:sx,y:sy,z,flag:tex.flags[i],crack:tex.crackD?tex.crackD[i]:9,plate,shattered:G.shattered};
    }
    // O planeta é uma única textura (superfície + cobertura de Gems e rebeldes). Fissuras, rupturas
    // e fragmentação não são mais desenhadas em 2D: o globo 3D (GempireGlobe3D) as faz com geometria.
    function drawPlanet(ctx,opts){
        const {cx,cy,radius}=opts;
        LAST_GLOBE=null;
        if(!ctx||!(radius>1))return;
        const base=getTexture(opts.surface,!!opts.deferred);
        const damage=opts.damage||{};
        const gemCovered=base&&opts.gemCover?getGemCoverTexture(base,opts.gemCover):base;
        // Áreas tomadas pelos rebeldes: manchas escuras por cima das cores das gems.
        const tex=gemCovered&&opts.rebelCover?getGemCoverTexture(gemCovered,opts.rebelCover):gemCovered;
        const shatter=damage.shattered?Math.max(.05,Math.min(1,damage.shatterProgress??1)):0;
        const dpr=Math.max(1,Math.min(2,window.devicePixelRatio||1));
        const S=Math.max(32,Math.min(opts.maxResolution?Math.min(opts.maxResolution,Math.round(MAX_RES*1.5/16)*16):MAX_RES,Math.round(radius*2*dpr/16)*16));
        const atm=parseColor(opts.atmosphere,[201,166,255]);
        const rimCol=[atm[0]*.75,atm[1]*.75,atm[2]*.9];
        // Halo atmosférico externo (um mundo desmontado perdeu a atmosfera).
        if(!shatter){
            const glow=ctx.createRadialGradient(cx,cy,radius*.92,cx,cy,radius*(opts.selected?1.34:1.24));
            glow.addColorStop(0,'rgba('+atm.join(',')+',.55)');
            glow.addColorStop(.35,'rgba('+atm.join(',')+',.18)');
            glow.addColorStop(1,'rgba('+atm.join(',')+',0)');
            ctx.fillStyle=glow;ctx.beginPath();ctx.arc(cx,cy,radius*1.36,0,TAU);ctx.fill();
        }
        if(!tex){
            const b=BIOMES[opts.surface.biome]||BIOMES.rocky,g=ctx.createRadialGradient(cx-radius*.35,cy-radius*.4,radius*.1,cx,cy,radius);
            g.addColorStop(0,b.land[2]);g.addColorStop(.55,b.shallow);g.addColorStop(1,b.shadow);
            ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,radius,0,TAU);ctx.fill();
            ctx.lineWidth=Math.max(1.2,radius*.018);ctx.strokeStyle='rgba(26,12,46,.9)';ctx.stroke();
            return;
        }
        // Globo 3D: degradação e fragmentação feitas com geometria.
        const g3=opts.globe3d;
        if(g3&&window.GempireGlobe3D&&GempireGlobe3D.draw(ctx,{cx,cy,radius,tex,seed:opts.surface&&opts.surface.seed,biome:opts.surface&&opts.surface.biome,size:g3.size,yaw:g3.yaw,pitch:g3.pitch,time:Number(opts.time)||0,rim:rimCol,
            stage:Number(damage.stage)||0,depleted:!!damage.depleted,shatter,gloom:g3.gloom,debris:g3.debris,glow:g3.glow})){
            if(!shatter&&!(damage.stage>=2)&&opts.outline!==false){ctx.lineWidth=Math.max(1.2,radius*.014);ctx.strokeStyle='rgba(26,12,46,.85)';ctx.beginPath();ctx.arc(cx,cy,radius,0,TAU);ctx.stroke();}
            return;
        }
        // Sem WebGL (e nas miniaturas): esfera 2D com a textura, sem dano desenhado.
        const rot=Number(opts.rotation)||0,time=Number(opts.time)||0,sp=getSphere(S);
        LAST_GLOBE={cx,cy,radius,rot,tex,S,sp,shattered:false};
        // Reaproveita o último quadro quando a rotação mudou menos que meio texel.
        const last=sp.last,fresh=last&&last.tex===tex&&Math.abs(last.rot-rot)<.006&&Math.abs(last.time-time)<120;
        if(!fresh){renderSphere(tex,S,rot,time,rimCol);sp.last={tex,rot,time};}
        const img=sp.canvas;
        ctx.save();
        ctx.beginPath();ctx.arc(cx,cy,radius,0,TAU);ctx.clip();
        ctx.imageSmoothingEnabled=true;
        ctx.drawImage(img,cx-radius,cy-radius,radius*2,radius*2);
        ctx.restore();
        // Contorno de tinta + filete de luz atmosférica.
        if(opts.outline!==false){
            ctx.lineWidth=Math.max(1.2,radius*.018);ctx.strokeStyle='rgba(26,12,46,.9)';
            ctx.beginPath();ctx.arc(cx,cy,radius,0,TAU);ctx.stroke();
            ctx.lineWidth=Math.max(1,radius*.012);ctx.strokeStyle='rgba('+atm.join(',')+',.75)';
            ctx.beginPath();ctx.arc(cx,cy,radius*1.012,Math.PI*.95,Math.PI*1.75);ctx.stroke();
        }
    }

    // ------------------------------------------------------------------
    // Fundo espacial (direção das referências): céu índigo-violeta,
    // nebulosas em camadas com bordas definidas (cel), um arco galáctico
    // rosado atravessando a tela, poeira de estrelas e cintilações de 4 pontas.
    // Pré-renderizado uma vez por tamanho de tela.
    // ------------------------------------------------------------------
    let nebula=null;
    function buildNebula(w,h){
        const c=document.createElement('canvas'),scale=Math.min(.5,700/Math.max(w,h));
        c.width=Math.max(64,Math.round(w*scale));c.height=Math.max(64,Math.round(h*scale));
        const g=c.getContext('2d'),CW=c.width,CH=c.height,asp=CW/CH;
        const base=g.createLinearGradient(0,0,CW*.35,CH);
        base.addColorStop(0,'#1d1149');base.addColorStop(.45,'#21104c');base.addColorStop(1,'#0c0720');
        g.fillStyle=base;g.fillRect(0,0,CW,CH);
        // Nebulosas: ruído quantizado em faixas (violeta → lilás → rosa) e um véu azul.
        const img=g.getImageData(0,0,CW,CH),d=img.data;
        const L=[[.5,.06,[86,50,160],.34],[.6,.05,[132,72,184],.28],[.69,.04,[206,108,184],.22],[.77,.03,[255,176,220],.16]];
        for(let y=0;y<CH;y++)for(let x=0;x<CW;x++){
            const u=x/CW*asp,v=y/CH;
            const wx=fbm(u*1.4,v*1.4,.3,9191,2)-.5;
            const n=fbm(u*2.1+wx*.9,v*2.1,.5,4242,4),m=fbm(u*3+7,v*3+wx,.2,777,3);
            const o=(y*CW+x)*4;let r=d[o],gg=d[o+1],b=d[o+2];
            for(const [t,s,col,a] of L){const k=smooth(t,t+s,n)*a;r+=(col[0]-r)*k;gg+=(col[1]-gg)*k;b+=(col[2]-b)*k;}
            const blue=smooth(.6,.68,m)*.16*(1-v*.5);r+=(70-r)*blue;gg+=(120-gg)*blue;b+=(220-b)*blue;
            d[o]=r;d[o+1]=gg;d[o+2]=b;
        }
        g.putImageData(img,0,0);
        // Arco galáctico: faixas largas e suaves somadas à luz.
        g.save();g.globalCompositeOperation='lighter';
        const arc=(off,width,col,alpha)=>{g.strokeStyle=col;g.globalAlpha=alpha;g.lineWidth=width;g.lineCap='round';g.beginPath();g.moveTo(-CW*.1,CH*(.95+off));g.bezierCurveTo(CW*.3,CH*(.35+off),CW*.62,CH*(.12+off),CW*1.1,CH*(-.05+off));g.stroke();};
        [[0,CH*.24,'#3a1f78',.18],[0,CH*.13,'#6b3aa8',.16],[0,CH*.06,'#c46ab8',.15],[0,CH*.022,'#ffc2e6',.16],[.035,CH*.01,'#ffe6f4',.12]].forEach(a=>arc(...a));
        g.restore();
        // Poeira de estrelas (mais densa ao longo do arco).
        const R=rng(31337);
        for(let k=0;k<Math.round(CW*CH/220);k++){
            let x=R()*CW,y=R()*CH;
            if(R()<.45){const t=R();x=CW*(-.1+1.2*t);y=CH*(.95-1.0*t+ (R()-.5)*.25)-CH*.25*Math.sin(t*Math.PI)*.6;}
            const s=R()<.92?.5:1;g.globalAlpha=.25+R()*.6;g.fillStyle=R()<.15?'#ffd6f0':R()<.2?'#cfe4ff':'#f4eeff';g.fillRect(x,y,s,s);
        }
        g.globalAlpha=1;
        nebula={canvas:c,w,h};
    }
    function sparkle(ctx,x,y,s,col,alpha){
        ctx.globalAlpha=alpha*.35;ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,s*.9,0,TAU);ctx.fill();
        ctx.globalAlpha=alpha;
        ctx.beginPath();ctx.moveTo(x,y-s*2.4);ctx.quadraticCurveTo(x,y,x+s*2.4,y);ctx.quadraticCurveTo(x,y,x,y+s*2.4);ctx.quadraticCurveTo(x,y,x-s*2.4,y);ctx.quadraticCurveTo(x,y,x,y-s*2.4);ctx.fill();
        ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(x,y,s*.35,0,TAU);ctx.fill();
    }
    function drawSpaceBackground(ctx,w,h,time,stars){
        if(!nebula||nebula.w!==Math.round(w)||nebula.h!==Math.round(h))buildNebula(Math.round(w),Math.round(h));
        ctx.imageSmoothingEnabled=true;
        ctx.drawImage(nebula.canvas,0,0,w,h);
        const t=(time||0)*.001;
        (stars||[]).forEach((star,i)=>{
            const pulse=.55+Math.sin(t*(.8+(i%5)*.23)+i*1.7)*.35,x=star.x*w,y=star.y*h;
            const col=i%7===0?'#ffc6ef':i%11===0?'#ffe7b0':i%5===0?'#cfe2ff':'#f6f0ff';
            if(star.r>1.2&&i%4===0)sparkle(ctx,x,y,star.r*1.25,col,Math.min(1,star.a*pulse*1.2));
            else{ctx.globalAlpha=star.a*pulse;ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,star.r*.8,0,TAU);ctx.fill();}
        });
        // Estrela cadente ocasional.
        const cyc=t%14;
        if(cyc<1.1){const k=cyc/1.1,seedN=Math.floor(t/14),sx=((seedN*73)%100)/100*w*.8+w*.1,sy=((seedN*37)%100)/100*h*.4;
            const x=sx+k*w*.18,y=sy+k*h*.12,len=60*(1-Math.abs(k-.5)*2);
            const gr=ctx.createLinearGradient(x,y,x-len,y-len*.66);gr.addColorStop(0,'rgba(255,240,250,.9)');gr.addColorStop(1,'rgba(255,200,240,0)');
            ctx.globalAlpha=1;ctx.strokeStyle=gr;ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-len,y-len*.66);ctx.stroke();}
        ctx.globalAlpha=1;
    }

    // Estrela estilizada (mapa galáctico e centro do sistema).
    // Estrela: brilho em camadas (bloom), coroa pulsante, raios irregulares, espículas de luz e núcleo com borda escurecida.
    function drawStar(ctx,x,y,r,color,time,highlight){
        const c=parseColor(color,[255,200,140]),hot=mix(c,[255,255,255],.4).map(Math.round),warm=mix(c,[255,255,255],.12).map(Math.round),C=v=>v.join(',');
        const t=(time||0)*.001,pulse=1+.06*Math.sin(t*1.7)+.03*Math.sin(t*4.3);
        ctx.save();ctx.globalCompositeOperation='lighter';
        // Bloom largo e suave.
        const R=r*(highlight?6:4.2)*pulse,bl=ctx.createRadialGradient(x,y,r*.4,x,y,R);
        bl.addColorStop(0,'rgba('+C(c)+',.5)');bl.addColorStop(.18,'rgba('+C(c)+',.26)');bl.addColorStop(.5,'rgba('+C(c)+',.08)');bl.addColorStop(1,'rgba('+C(c)+',0)');
        ctx.fillStyle=bl;ctx.beginPath();ctx.arc(x,y,R,0,TAU);ctx.fill();
        // Coroa: raios finos de comprimento irregular que tremulam.
        const n=highlight?28:16;ctx.save();ctx.translate(x,y);ctx.rotate(t*.05);
        for(let k=0;k<n;k++){const a=k/n*TAU,len=r*(1.5+.9*Math.abs(Math.sin(k*12.9898))+.35*Math.sin(t*2.1+k*1.7))*(highlight?1:.75),w=r*.09;
            const g=ctx.createLinearGradient(0,0,Math.cos(a)*len,Math.sin(a)*len);g.addColorStop(0,'rgba('+C(hot)+',.5)');g.addColorStop(1,'rgba('+C(c)+',0)');
            ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(Math.cos(a+Math.PI/2)*w,Math.sin(a+Math.PI/2)*w);ctx.lineTo(Math.cos(a)*len,Math.sin(a)*len);ctx.lineTo(Math.cos(a-Math.PI/2)*w,Math.sin(a-Math.PI/2)*w);ctx.closePath();ctx.fill();}
        ctx.restore();ctx.save();ctx.translate(x,y);
        // Espículas de difração (cruz longa e fina) e um brilho diagonal menor.
        const sp=(len,wid,alpha,ang)=>{ctx.save();ctx.rotate(ang);const g=ctx.createLinearGradient(-len,0,len,0);g.addColorStop(0,'rgba('+C(c)+',0)');g.addColorStop(.5,'rgba('+C(hot)+','+alpha+')');g.addColorStop(1,'rgba('+C(c)+',0)');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-len,0);ctx.lineTo(0,-wid);ctx.lineTo(len,0);ctx.lineTo(0,wid);ctx.closePath();ctx.fill();ctx.restore();};
        const L=r*(highlight?5.2:3.4)*pulse;sp(L,r*.12,.9,0);sp(L,r*.12,.9,Math.PI/2);sp(L*.55,r*.07,.5,Math.PI/4);sp(L*.55,r*.07,.5,-Math.PI/4);
        ctx.restore();ctx.restore();
        // Núcleo: centro branco-quente, borda escurecida e textura de granulação suave.
        const core=ctx.createRadialGradient(x-r*.18,y-r*.18,r*.05,x,y,r);
        core.addColorStop(0,'#fffdf6');core.addColorStop(.16,'rgb('+C(hot)+')');core.addColorStop(.55,'rgb('+C(warm)+')');core.addColorStop(.85,'rgb('+C(c)+')');core.addColorStop(1,'rgb('+C(mix(c,[60,20,10],.25).map(Math.round))+')');
        ctx.fillStyle=core;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
        if(highlight){ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.clip();ctx.globalAlpha=.16;ctx.fillStyle='rgb('+C(c)+')';
            for(let k=0;k<14;k++){const a=k*2.399+t*.08,d=r*(.2+.65*((k*37)%10)/10),s=r*(.12+.08*Math.sin(t*1.3+k));ctx.beginPath();ctx.arc(x+Math.cos(a)*d,y+Math.sin(a)*d,s,0,TAU);ctx.fill();}
            ctx.restore();}
        // Anel de brilho colado ao disco.
        ctx.save();ctx.globalCompositeOperation='lighter';const rim=ctx.createRadialGradient(x,y,r*.85,x,y,r*1.35);rim.addColorStop(0,'rgba('+C(c)+',.35)');rim.addColorStop(1,'rgba('+C(c)+',0)');ctx.fillStyle=rim;ctx.beginPath();ctx.arc(x,y,r*1.35,0,TAU);ctx.fill();ctx.restore();
    }

    // ------------------------------------------------------------------
    // Naves (vetoriais, nariz apontando para cima / -y)
    // ------------------------------------------------------------------
    const INK='#1b0f30';
    function poly(c,pts){c.beginPath();c.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);c.closePath();}
    function shade(c,pts,fill,stroke=true){poly(c,pts);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=INK;c.stroke();}}
    function engine(c,x,y,w,len,color,time){
        const flick=.8+Math.sin((time||0)*.02+x)*.2;
        const g=c.createLinearGradient(x,y,x,y+len*flick);
        g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.3,color);g.addColorStop(1,'rgba(0,0,0,0)');
        c.fillStyle=g;c.beginPath();c.moveTo(x-w,y);c.lineTo(x+w,y);c.lineTo(x,y+len*flick);c.closePath();c.fill();
    }
    function gemCore(c,x,y,s,color){
        const g=c.createRadialGradient(x-s*.3,y-s*.3,s*.1,x,y,s*1.6);
        g.addColorStop(0,'#ffffff');g.addColorStop(.4,color);g.addColorStop(1,'rgba(0,0,0,0)');
        c.fillStyle=g;c.beginPath();c.arc(x,y,s*1.6,0,TAU);c.fill();
        shade(c,[[x,y-s],[x+s*.7,y],[x,y+s],[x-s*.7,y]],color);
        shade(c,[[x,y-s],[x-s*.7,y],[x,y]],'rgba(255,255,255,.55)',false);
    }
    // Olho Vermelho: disco creme, corpo laranja facetado e lente hexagonal com diafragma.
    // Olho Vermelho: disco laranja lapidado em aro creme, faixas pêssego contornando o topo e a
    // direita até um leque de linhas vermelhas, e uma grande lente hexagonal à esquerda.
    function drawRedEye(c,x,y,r,t){
        t=t||0;c.save();c.translate(x,y);c.lineJoin='round';c.lineCap='round';
        const lw=k=>Math.max(.4,r*k);
        c.beginPath();c.arc(0,0,r,0,TAU);c.fillStyle='#fbf1df';c.fill();c.strokeStyle='rgba(27,15,48,.55)';c.lineWidth=lw(.04);c.stroke();
        const R=r*.86;
        c.save();c.beginPath();c.arc(0,0,R,0,TAU);c.clip();
        const g=c.createRadialGradient(-r*.3,-r*.25,r*.08,0,0,R);g.addColorStop(0,'#fca066');g.addColorStop(1,'#ef5f26');c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);
        if(r>14){c.globalAlpha=.13;for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){const px=i*r*.34+(j&1?r*.17:0),py=j*r*.3,up=(i+j)&1;c.beginPath();c.moveTo(px,py+(up?-1:1)*r*.15);c.lineTo(px+r*.17,py-(up?-1:1)*r*.15);c.lineTo(px-r*.17,py-(up?-1:1)*r*.15);c.closePath();c.fillStyle=up?'#ffe0bd':'#b8380b';c.fill();}c.globalAlpha=1;}
        // faixas em camadas do topo-esquerda até a direita
        const a0=-Math.PI*.92,a1=Math.PI*.16,bands=r>14?4:2,bw=R*.11;
        for(let k=0;k<bands;k++){const rr=R-bw*(k+.5);c.beginPath();c.arc(0,0,rr,a0+k*.12,a1);c.strokeStyle=k&1?'#f9c9a8':'#fcdcc0';c.lineWidth=bw*.92;c.stroke();}
        c.strokeStyle='rgba(205,60,70,.85)';c.lineWidth=lw(.022);
        for(let k=0;k<=bands;k++){const rr=R-bw*k;c.beginPath();c.arc(0,0,rr,a0+Math.max(0,k-1)*.12,a1);c.stroke();}
        // leque de linhas convergindo para a borda direita
        const ex=Math.cos(a1),ey=Math.sin(a1),fx=Math.cos(1.0)*R*.97,fy=Math.sin(1.0)*R*.97,fan=r>14?7:4,inner=R-bw*bands;
        c.beginPath();c.moveTo(ex*R,ey*R);c.lineTo(fx,fy);c.lineTo(ex*inner,ey*inner);c.closePath();c.fillStyle='rgba(252,214,186,.9)';c.fill();
        for(let k=0;k<=fan;k++){const rr=R-(R-inner)*k/fan;c.beginPath();c.moveTo(ex*rr,ey*rr);c.lineTo(fx,fy);c.stroke();}
        c.restore();
        c.beginPath();c.arc(0,0,R,0,TAU);c.strokeStyle='rgba(205,60,70,.8)';c.lineWidth=lw(.035);c.stroke();
        // lente hexagonal (ponta para cima), deslocada à esquerda
        const hex=(H,ox,oy)=>{c.beginPath();for(let k=0;k<6;k++){const a=-Math.PI/2+k*Math.PI/3;c.lineTo(ox+Math.cos(a)*H*.9,oy+Math.sin(a)*H);}c.closePath();};
        const lx=-r*.2,ly=r*.05,H=r*.6;
        hex(H,lx,ly);c.fillStyle='#fde7bf';c.fill();c.strokeStyle='#d6404f';c.lineWidth=lw(.045);c.stroke();
        hex(H*.86,lx,ly);c.strokeStyle='rgba(234,179,8,.55)';c.lineWidth=lw(.025);c.stroke();
        hex(H*.7,lx,ly);c.fillStyle='#e11d48';c.fill();c.strokeStyle='#7f1d1d';c.lineWidth=lw(.03);c.stroke();
        const open=.2+.07*Math.sin(t*.0018);
        if(r>8){c.save();hex(H*.7,lx,ly);c.clip();
            for(let k=0;k<6;k++){const a=-Math.PI/2+k*Math.PI/3,b=a+Math.PI/3;
                c.beginPath();c.moveTo(lx+Math.cos(a)*H*.63,ly+Math.sin(a)*H*.7);c.lineTo(lx+Math.cos(b)*H*.63,ly+Math.sin(b)*H*.7);c.lineTo(lx+Math.cos(b+.55)*H*open,ly+Math.sin(b+.55)*H*open);c.closePath();
                c.fillStyle=k&1?'#be123c':'#f43f5e';c.fill();c.strokeStyle='rgba(127,29,29,.9)';c.lineWidth=lw(.018);c.stroke();}
            c.restore();}
        hex(H*open,lx,ly);c.fillStyle='#0c0204';c.fill();
        if(r>14){c.beginPath();c.arc(lx-H*open*.3,ly-H*open*.35,H*open*.22,0,TAU);c.fillStyle='rgba(255,255,255,.55)';c.fill();}
        c.restore();
    }
    const SHIP_ART={
        // Nau capitânia lapidada; o núcleo assume a cor da Diamante proprietária.
        diamond(c,col,t){
            const hull=col||'#e7d4ff';
            engine(c,-6,15,3.2,12,hull,t);engine(c,6,15,3.2,12,hull,t);engine(c,0,17,4,16,hull,t);
            shade(c,[[-7,-6],[-20,6],[-17,13],[-6,9]],'#7d5bb8');
            shade(c,[[7,-6],[20,6],[17,13],[6,9]],'#6a4aa3');
            shade(c,[[0,-24],[9,-8],[8,14],[0,18],[-8,14],[-9,-8]],'#efe3ff');
            shade(c,[[0,-24],[-9,-8],[-8,14],[0,18]],'#cbb2f2',false);
            c.strokeStyle=INK;poly(c,[[0,-24],[9,-8],[8,14],[0,18],[-8,14],[-9,-8]]);c.stroke();
            c.beginPath();c.moveTo(-9,-8);c.lineTo(0,-2);c.lineTo(9,-8);c.moveTo(0,-2);c.lineTo(0,18);c.strokeStyle='rgba(27,15,48,.55)';c.stroke();
            gemCore(c,0,4,4.2,hull);
        },
        // Nave da Elite: octaedro verde com chevron e quatro hastes de pontas amarelo-limão.
        elite(c,col,t){
            engine(c,0,13,2.6,10,'#a7f3d0',t);
            [[-17,-14],[17,-13],[-15,16],[17,15]].forEach(([x,y])=>{
                const a=Math.atan2(y,x),nx=-Math.sin(a)*1.5,ny=Math.cos(a)*1.5;
                shade(c,[[nx,ny],[x+nx,y+ny],[x-nx,y-ny],[-nx,-ny]],'#3dd598');
                const tx=Math.cos(a),ty=Math.sin(a);
                shade(c,[[x+tx*4,y+ty*4],[x-ty*3.2,y+tx*3.2],[x+ty*3.2,y-tx*3.2]],'#8be32c');
                shade(c,[[x+tx*4,y+ty*4],[x-ty*3.2,y+tx*3.2],[x,y]],'#e3ff73',false);
            });
            const T=[0,-15],L=[-14,3],R=[14,-1],B=[3,15],C=[0,3];
            shade(c,[T,L,C],'#dcff7e',false);shade(c,[T,C,R],'#7dffd2',false);shade(c,[C,R,B],'#1e5136',false);shade(c,[L,C,B],'#3fd39b',false);
            c.strokeStyle=INK;poly(c,[T,R,B,L]);c.stroke();
            c.beginPath();c.moveTo(T[0],T[1]);c.lineTo(C[0],C[1]);c.lineTo(R[0],R[1]);c.moveTo(C[0],C[1]);c.lineTo(B[0],B[1]);c.strokeStyle='rgba(27,15,48,.35)';c.stroke();
            shade(c,[[-5,-6],[0,-3.4],[5,-7],[0,-1]],'#1f5a3c');
        },
        // Nave de Guerra (restaurada): disco voador perolado e iridescente, cúpula com escotilha circular e pernas angulares.
        war(c,col,t){
            engine(c,-6,15,2.8,10,'#c4b5fd',t);engine(c,6,15,2.8,10,'#c4b5fd',t);
            // pernas dobradas em quatro direções diagonais
            [[1,1],[-1,1],[1,-1],[-1,-1]].forEach(([sx,sy])=>{
                shade(c,[[11*sx,8*sy],[19*sx,13*sy],[21*sx,10*sy],[13*sx,5*sy]],'#d3d6e1');
                shade(c,[[19*sx,13*sy],[23*sx,19*sy],[26*sx,17*sy],[21*sx,10*sy]],'#b9bdcc');
                shade(c,[[22*sx,18*sy],[27*sx,21*sy],[28*sx,18*sy],[25*sx,16*sy]],'#9ea3b4');
            });
            // aba externa do disco
            const g=c.createLinearGradient(-20,-18,20,18);
            g.addColorStop(0,'#fbe3ee');g.addColorStop(.4,'#fbfbfd');g.addColorStop(.75,'#eef1f8');g.addColorStop(1,'#d6e4fb');
            c.beginPath();c.ellipse(0,0,20,18,0,0,TAU);c.fillStyle=g;c.fill();c.strokeStyle=INK;c.stroke();
            c.save();c.beginPath();c.ellipse(0,0,20,18,0,0,TAU);c.clip();
            c.beginPath();c.ellipse(7,7,18,16,0,0,TAU);c.fillStyle='rgba(150,160,190,.2)';c.fill();
            c.restore();
            // anel de painéis e luzes
            c.beginPath();c.ellipse(0,0,15,13.5,0,0,TAU);c.strokeStyle='rgba(110,118,145,.65)';c.stroke();
            c.lineWidth*=.6;c.beginPath();
            for(let k=0;k<12;k++){const a=k*TAU/12;c.moveTo(Math.cos(a)*15,Math.sin(a)*13.5);c.lineTo(Math.cos(a)*20,Math.sin(a)*18);}
            c.strokeStyle='rgba(110,118,145,.45)';c.stroke();c.lineWidth/=.6;
            for(let k=0;k<12;k++){const a=k*TAU/12+TAU/24;c.beginPath();c.arc(Math.cos(a)*17.5,Math.sin(a)*15.8,.9,0,TAU);c.fillStyle=(Math.floor((t||0)/300)+k)%4===0?'#f5d0fe':'#c4b5fd';c.fill();}
            // cúpula central
            const d=c.createRadialGradient(-4,-4,1,0,0,11);d.addColorStop(0,'#ffffff');d.addColorStop(.6,'#f3f1fa');d.addColorStop(1,'#d9dcea');
            c.beginPath();c.ellipse(0,0,11,10,0,0,TAU);c.fillStyle=d;c.fill();c.strokeStyle=INK;c.stroke();
            c.beginPath();c.ellipse(-3.5,-4,3.5,2.2,-.5,0,TAU);c.fillStyle='rgba(255,215,235,.45)';c.fill();
            // escotilha circular
            c.beginPath();c.arc(0,0,5.4,0,TAU);c.fillStyle='#f4f5fa';c.fill();c.strokeStyle=INK;c.stroke();
            c.beginPath();c.arc(0,0,3.6,0,TAU);c.strokeStyle='rgba(27,15,48,.7)';c.stroke();
            c.beginPath();c.arc(0,0,2.1,0,TAU);c.fillStyle='#e6e9f2';c.fill();c.strokeStyle='rgba(27,15,48,.45)';c.stroke();
        },
        // Excursão: mão de luz azul com veios verdes e punho cilíndrico.
        excursion(c,col,t){
            engine(c,0,17,4,11,'#5eead4',t);
            const BLUE='#3a86ee',GLOW='#2ef5a8',LINE='rgba(170,215,255,.85)';
            const finger=(x,y,len,w,ang)=>{
                c.save();c.translate(x,y);c.rotate(ang);
                c.beginPath();c.moveTo(-w/2,0);c.lineTo(-w/2,-len+w/2);c.arc(0,-len+w/2,w/2,Math.PI,0);c.lineTo(w/2,0);c.closePath();
                c.fillStyle=BLUE;c.fill();c.strokeStyle='#1d4ed8';c.stroke();
                c.beginPath();c.moveTo(-w/2,0);c.lineTo(-w/2,-len+w/2);c.arc(0,-len+w/2,w/2,Math.PI,Math.PI*1.5);c.lineTo(-w*.05,0);c.closePath();c.fillStyle=GLOW;c.globalAlpha=.85;c.fill();c.globalAlpha=1;
                c.beginPath();c.moveTo(-w/2,-len*.45);c.lineTo(w/2,-len*.45);c.moveTo(-w/2,-len*.75);c.lineTo(w/2,-len*.75);c.strokeStyle=LINE;c.lineWidth*=.5;c.stroke();c.lineWidth*=2;
                c.beginPath();c.ellipse(w*.12,-len+w*.9,w*.26,w*.42,0,0,TAU);c.fillStyle='#93d2ff';c.fill();
                c.restore();
            };
            // punho
            c.beginPath();c.moveTo(-5.5,7);c.lineTo(-5.5,15);c.ellipse(0,15,5.5,2.2,0,Math.PI,0,true);c.lineTo(5.5,7);c.closePath();c.fillStyle='#2f6fd6';c.fill();c.strokeStyle='#1d4ed8';c.stroke();
            c.beginPath();c.ellipse(0,15.4,4.6,1.8,0,0,TAU);c.fillStyle='#1e3a8a';c.fill();
            c.beginPath();c.rect(-3,14.8,6,1.2);c.fillStyle='#93c5fd';c.fill();
            c.beginPath();c.rect(-5.5,8,2.4,7);c.fillStyle=GLOW;c.globalAlpha=.8;c.fill();c.globalAlpha=1;
            // dedos
            finger(-6.2,-2,10,3.3,-.12);finger(-2.1,-3,12.5,3.4,-.03);finger(2.1,-3,12,3.4,.04);finger(6,-1.5,9.5,3.1,.13);
            // palma
            c.beginPath();c.moveTo(-8,-3);c.quadraticCurveTo(0,-5.5,8,-2.5);c.quadraticCurveTo(9,4,5.5,8);c.lineTo(-5.5,8);c.quadraticCurveTo(-9,4,-8,-3);c.closePath();
            c.fillStyle=BLUE;c.fill();c.strokeStyle='#1d4ed8';c.stroke();
            c.beginPath();c.moveTo(-8,-3);c.quadraticCurveTo(-9,4,-5.5,8);c.lineTo(-3,8);c.quadraticCurveTo(-5,2,-4,-3.5);c.closePath();c.fillStyle=GLOW;c.globalAlpha=.8;c.fill();c.globalAlpha=1;
            c.beginPath();c.moveTo(-2,6);c.quadraticCurveTo(1,1,5,-1);c.moveTo(0,-3.5);c.quadraticCurveTo(1,1,-1,5);c.strokeStyle=LINE;c.lineWidth*=.5;c.stroke();c.lineWidth*=2;
            // polegar
            finger(-7.5,4,9,3.3,-.95);
        },
        // Nave Rubi: cápsula magenta arredondada, visor amarelo triangular e duas aletas.
        ruby(c,col,t){
            engine(c,-3.5,12,2,7,'#ff7ab0',t);engine(c,3.5,12,2,7,'#ff7ab0',t);
            shade(c,[[-8,6],[-11,14],[-7.5,13],[-4.5,9]],'#c3005a');
            shade(c,[[8,6],[11,14],[7.5,13],[4.5,9]],'#74004a');
            const body=()=>{c.beginPath();c.moveTo(0,14);c.bezierCurveTo(-7,10,-13,4,-13,-3);c.bezierCurveTo(-13,-11,-7,-16,0,-16);c.bezierCurveTo(7,-16,13,-11,13,-3);c.bezierCurveTo(13,4,7,10,0,14);c.closePath();};
            body();c.fillStyle='#76004a';c.fill();
            c.save();body();c.clip();
            c.beginPath();c.moveTo(-20,-20);c.lineTo(-1,-17);c.bezierCurveTo(-8,-8,-8,6,-1,15);c.lineTo(-20,20);c.closePath();c.fillStyle='#c4005a';c.fill();
            c.beginPath();c.moveTo(-14,-4.5);c.quadraticCurveTo(0,-8,14,-4.5);c.strokeStyle='#a3003f';c.lineWidth*=.5;c.stroke();c.lineWidth*=2;
            c.restore();
            body();c.strokeStyle=INK;c.stroke();
            c.beginPath();c.moveTo(-8.5,-7);c.quadraticCurveTo(0,-8.2,8.5,-7.2);c.quadraticCurveTo(8.8,-6.4,8,-5.6);c.lineTo(0.8,0.6);c.quadraticCurveTo(0,1.3,-0.8,0.6);c.lineTo(-8.4,-5.8);c.quadraticCurveTo(-9.2,-6.6,-8.5,-7);c.closePath();
            c.fillStyle='#fbe98e';c.fill();
            c.save();c.clip();c.beginPath();c.moveTo(-10,-9);c.lineTo(-2,-9);c.lineTo(-6,-1);c.lineTo(-10,-1);c.closePath();c.fillStyle='#ffffc2';c.fill();c.restore();
        },
        // Nave de carga: torpedo amarelo com faixas castanhas, anel frontal e aleta traseira curva.
        cargo(c,col,t){
            engine(c,-3.5,15,2.4,9,'#ffd27a',t);engine(c,3.5,15,2.4,9,'#ffd27a',t);
            const hull=()=>{c.beginPath();c.moveTo(0,-19);c.bezierCurveTo(5,-15,7.5,-7,7.5,2);c.bezierCurveTo(7.5,9,6,13,4.5,14.5);c.quadraticCurveTo(0,16,-4.5,14.5);c.bezierCurveTo(-6,13,-7.5,9,-7.5,2);c.bezierCurveTo(-7.5,-7,-5,-15,0,-19);c.closePath();};
            shade(c,[[6.5,4],[9.5,5],[9.5,8.5],[6.5,8]],'#e8b878');
            hull();c.fillStyle='#fbe27a';c.fill();
            c.save();hull();c.clip();
            c.fillStyle='#fef9c3';c.fillRect(-8,-20,4.2,36);
            c.fillStyle='#cd9065';c.fillRect(3.6,-20,5,36);
            c.restore();
            hull();c.strokeStyle=INK;c.stroke();
            c.beginPath();c.ellipse(1.2,4,1,4,0,0,TAU);c.fillStyle='#8a5a3a';c.fill();
            shade(c,[[-9.5,-6.5],[9.5,-6.5],[9.5,-2.5],[-9.5,-2.5]],'#fbe27a');
            shade(c,[[-9.5,-6.5],[-7,-6.5],[-7,-2.5],[-9.5,-2.5]],'#cd9065');shade(c,[[7,-6.5],[9.5,-6.5],[9.5,-2.5],[7,-2.5]],'#cd9065');
            c.beginPath();c.moveTo(-10.5,12.5);c.quadraticCurveTo(0,15.5,10.5,12.5);c.lineTo(10.5,15);c.quadraticCurveTo(0,18,-10.5,15);c.closePath();c.fillStyle='#f5d36a';c.fill();c.strokeStyle=INK;c.stroke();
            c.beginPath();c.moveTo(-10.5,15);c.quadraticCurveTo(0,18,10.5,15);c.lineTo(10.5,16);c.quadraticCurveTo(0,19,-10.5,16);c.closePath();c.fillStyle='#cd9065';c.fill();c.stroke();
        },
        // Olho Vermelho: sonda circular creme e laranja com lente hexagonal.
        redeye(c,col,t){drawRedEye(c,0,0,12,t);},
        default(c,col,t){engine(c,0,8,3,8,'#c9a6ff',t);shade(c,[[0,-10],[8,8],[0,5],[-8,8]],col||'#d6c4f5');}
    };
    function drawShip(ctx,type,opts={}){
        const art=SHIP_ART[type]||SHIP_ART.default;
        ctx.save();
        ctx.translate(opts.x||0,opts.y||0);
        if(opts.angle)ctx.rotate(opts.angle);
        const s=opts.scale||1;ctx.scale(s,s);
        ctx.lineWidth=(opts.lineWidth||1.3)/Math.sqrt(s);ctx.lineJoin='round';ctx.lineCap='round';
        if(opts.glow!==false){ctx.shadowColor='rgba(201,166,255,.5)';ctx.shadowBlur=6;}
        art(ctx,opts.color,opts.time||0);
        ctx.restore();
    }

    // ------------------------------------------------------------------
    // Estruturas: arquitetura Gem (blocos facetados em tons pastel,
    // costuras tracejadas, antenas listradas, pilares de cristal).
    // Quadro: base em (0,12), largura ±24, altura até ~ -46.
    // ------------------------------------------------------------------
    const css=a=>'rgb('+a.map(v=>Math.round(Math.max(0,Math.min(255,v)))).join(',')+')';
    function structPalette(pal){
        const ruler=hex(pal?.color||'#b9a4f0');
        const base=mix(ruler,hex('#d9ccff'),.5);
        const blue=mix(hex('#8ea6f2'),ruler,.2),pink=mix(hex('#f2a9d6'),ruler,.2);
        const tri=b=>({light:css(mix(b,[255,255,255],.5)),mid:css(b),dark:css(mix(b,hex('#2e2160'),.42)),deep:css(mix(b,hex('#1b1240'),.65))});
        return {main:tri(base),blue:tri(blue),pink:tri(pink),glow:pal?.glow||'#7dd3fc',accent:pal?.accent||'#e9ddff',ruler:css(ruler)};
    }
    function seam(c,pts,closed){c.save();c.setLineDash([1.6,1.4]);c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=.55;c.beginPath();c.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);if(closed)c.closePath();c.stroke();c.restore();}
    function face(c,pts,fill,edge){poly(c,pts);c.fillStyle=fill;c.fill();c.strokeStyle=edge||'rgba(27,15,48,.55)';c.lineWidth=.7;c.stroke();}
    // Bloco isométrico: centro da base (x,y), meia-largura w, profundidade d, altura h.
    function block(c,x,y,w,d,h,t,roof){
        const L=[x-w,y],F=[x,y+d],R=[x+w,y],B=[x,y-d],up=p=>[p[0],p[1]-h];
        face(c,[L,F,up(F),up(L)],t.mid);face(c,[F,R,up(R),up(F)],t.dark);
        if(roof){const apex=[x,y-h-roof];face(c,[up(L),up(F),apex],t.light);face(c,[up(F),up(R),apex],t.mid);seam(c,[up(F),apex]);}
        else{face(c,[up(L),up(F),up(R),up(B)],t.light);seam(c,[[x-w*.7,y-h],[x,y-h+d*.7],[x+w*.7,y-h]]);}
        seam(c,[[x-w+1,y-h*.5],[x,y+d-h*.5],[x+w-1,y-h*.5]]);
        return {top:y-h};
    }
    function windows(c,x0,y0,cols,rows,dx,dy,slope,color){c.fillStyle=color||'rgba(27,15,48,.55)';for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){c.beginPath();c.arc(x0+i*dx,y0+j*dy+i*slope,.7,0,TAU);c.fill();}}
    function antenna(c,x,y,h,col){
        const w=1.6;poly(c,[[x-w,y],[x+w,y],[x+.4,y-h],[x-.4,y-h]]);c.fillStyle='#e9e4fb';c.fill();c.strokeStyle='rgba(27,15,48,.5)';c.lineWidth=.5;c.stroke();
        c.fillStyle=col||'#38bdf8';for(let k=1;k<4;k++){const yy=y-h*k/4;c.fillRect(x-w*(1-k/4.5),yy-1,w*2*(1-k/4.5),1.3);}
    }
    function prism(c,x,y,w,h,t){ // pilar de cristal hexagonal visto de frente
        const cap=w*.9;
        face(c,[[x-w,y],[x-w,y-h],[x,y-h-cap],[x,y]],t.mid);face(c,[[x,y],[x,y-h-cap],[x+w,y-h],[x+w,y]],t.dark);
        face(c,[[x-w,y-h],[x,y-h-cap*2.2],[x+w,y-h],[x,y-h-cap]],t.light);
    }
    function plate(c,t,r){r=r||24;face(c,[[-r,12],[0,12+r*.4],[0,15+r*.4],[-r,15]],t.dark);face(c,[[0,12+r*.4],[r,12],[r,15],[0,15+r*.4]],t.deep);face(c,[[-r,12],[0,12-r*.38],[r,12],[0,12+r*.4]],t.light);seam(c,[[-r*.75,12],[0,12-r*.28],[r*.75,12],[0,12+r*.3]],true);}
    function glowDot(c,x,y,r,col,active){c.save();if(active){c.shadowColor=col;c.shadowBlur=r*3;}c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=col;c.fill();c.restore();}
    function gemTop(c,x,y,s,col,dark){ // gema alongada (como a do Injetor)
        face(c,[[x,y-s*1.5],[x+s*.75,y-s*.9],[x+s*.75,y+s*.55],[x,y+s*1.05],[x-s*.75,y+s*.55],[x-s*.75,y-s*.9]],col,'rgba(60,8,24,.8)');
        face(c,[[x,y-s*1.5],[x+s*.75,y-s*.9],[x+s*.2,y-s*.5],[x-s*.3,y-s*.95]],'rgba(255,255,255,.35)',null);
        face(c,[[x+s*.75,y-s*.9],[x+s*.75,y+s*.55],[x,y+s*1.05],[x+s*.2,y-s*.5]],dark,'rgba(60,8,24,.6)');
    }
    const STRUCTURE_ART={
        essence_chamber(c,P,a,t){plate(c,P.main);block(c,0,10,15,6,16,P.main,16);
            glowDot(c,0,-8,4,P.glow,a);face(c,[[-4,-8],[0,-14],[4,-8],[0,-2]],'rgba(255,255,255,.65)');
            prism(c,-12,6,2.6,10,P.pink);prism(c,12,6,2.6,10,P.pink);antenna(c,0,-26,10,P.ruler);},
        injector(c,P,a,t){
            // pernas de aranha e broca
            c.strokeStyle='#2b2b33';c.lineWidth=2;c.lineCap='round';
            [[-1,[-12,4],[-20,26]],[1,[12,4],[22,20]],[-1,[-7,8],[-10,30]],[1,[7,8],[9,30]]].forEach(([s,k,f])=>{c.beginPath();c.moveTo(s*5,10);c.lineTo(k[0],k[1]);c.lineTo(f[0],f[1]);c.stroke();});
            face(c,[[-7,10],[7,10],[5,14],[-5,14]],'#3a3a44','#111');face(c,[[-2,14],[2,14],[0,24]],'#2b2b33','#111');
            // cilindro com fluido
            face(c,[[-6,-20],[6,-20],[6,10],[-6,10]],'#3b3b45','#111');
            face(c,[[-5.2,-17],[0.5,-17],[0.5,7],[-5.2,7]],'rgba(190,240,255,.55)','#111');
            c.save();poly(c,[[-5,-16.5],[0.3,-16.5],[0.3,6.5],[-5,6.5]]);c.clip();c.strokeStyle='#b07ad6';c.lineWidth=2.2;
            for(let k=0;k<3;k++){c.beginPath();for(let yy=-17;yy<=8;yy+=1){const xx=-2.4+Math.sin(yy*.45+k*2+(t||0)*.003)*2;yy===-17?c.moveTo(xx,yy):c.lineTo(xx,yy);}c.stroke();}c.restore();
            c.strokeStyle='#5b5b66';c.lineWidth=.8;c.beginPath();c.moveTo(2.5,-18);c.lineTo(2.5,8);c.moveTo(4.4,-16);c.lineTo(4.4,6);c.stroke();
            face(c,[[-7,-23],[7,-23],[6,-19],[-6,-19]],'#26262e','#111');
            gemTop(c,0,-34,7.5,'#e11d48','#9f1239');
            if(a)glowDot(c,0,-34,1.4,'#fecdd3',true);},
        reef(c,P,a,t){plate(c,P.blue);
            [[-10,6,9],[8,7,8],[0,0,11]].forEach(([x,y,r])=>{c.beginPath();c.ellipse(x,y,r,r*.75,0,Math.PI,TAU);c.closePath();c.fillStyle=P.pink.light;c.fill();c.strokeStyle='rgba(27,15,48,.5)';c.lineWidth=.7;c.stroke();
                for(let k=1;k<4;k++){c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(Math.PI+k*Math.PI/4)*r,y+Math.sin(Math.PI+k*Math.PI/4)*r*.75);c.strokeStyle='rgba(180,120,170,.55)';c.stroke();}});
            [[-4,-4],[4,-2],[-12,2]].forEach(([x,y])=>{const g=c.createRadialGradient(x-1,y-1,.3,x,y,2.6);g.addColorStop(0,'#fff');g.addColorStop(1,'#e9d5ff');c.beginPath();c.arc(x,y,2.4,0,TAU);c.fillStyle=g;c.fill();c.strokeStyle='rgba(27,15,48,.4)';c.stroke();});
            prism(c,15,8,2,12,P.blue);prism(c,-17,9,1.8,9,P.blue);},
        mineral_extractor(c,P,a,t){plate(c,P.main);
            c.strokeStyle=P.main.deep;c.lineWidth=2;[[-16,12],[16,12],[0,18]].forEach(([x,y])=>{c.beginPath();c.moveTo(0,-26);c.lineTo(x,y);c.stroke();});
            block(c,0,-4,8,3.5,10,P.main,6);
            const spin=(t||0)*.01;face(c,[[-3,0],[3,0],[0,14]],P.blue.light);c.strokeStyle=P.blue.dark;c.lineWidth=.7;for(let k=0;k<3;k++){const yy=2+((k*4+spin*6)%12);c.beginPath();c.moveTo(-3+yy*.2,yy);c.lineTo(3-yy*.2,yy+1.2);c.stroke();}
            antenna(c,0,-20,10,P.ruler);},
        workshop(c,P,a,t){plate(c,P.blue);block(c,-6,10,14,5,18,P.blue);windows(c,-18,-4,6,4,2.2,2.6,.8);
            block(c,12,11,8,4,11,P.pink,7);antenna(c,-15,-6,10,'#38bdf8');antenna(c,-2,-3,9,'#38bdf8');
            c.strokeStyle=a?P.glow:'rgba(200,180,255,.5)';c.lineWidth=1.3;c.beginPath();c.moveTo(-24,4);c.quadraticCurveTo(0,-14,24,0);c.stroke();},
        prosthetics_lab(c,P,a,t){plate(c,P.main);block(c,-6,10,13,5,14,P.main,12);windows(c,-16,-2,5,3,2,2.4,.8);
            // braço mecânico articulado com garra
            const sw=Math.sin((t||0)*.004)*.25;c.strokeStyle='#3a3a44';c.lineWidth=2.4;c.lineCap='round';
            c.beginPath();c.moveTo(10,6);c.lineTo(14,-8);c.lineTo(14+Math.cos(-.9+sw)*12,-8+Math.sin(-.9+sw)*12);c.stroke();
            const hx=14+Math.cos(-.9+sw)*12,hy=-8+Math.sin(-.9+sw)*12;c.lineWidth=1.4;c.beginPath();c.moveTo(hx,hy);c.lineTo(hx+4,hy-3);c.moveTo(hx,hy);c.lineTo(hx+4,hy+2);c.stroke();
            glowDot(c,14,-8,2,a?P.glow:'rgba(200,180,255,.5)',a);glowDot(c,10,6,1.6,a?P.glow:'rgba(200,180,255,.5)',a);
            antenna(c,-10,-6,9,P.ruler);},
        refinery(c,P,a,t){plate(c,P.main);
            [-8,8].forEach((x,i)=>{block(c,x,10-i,6,3,22+i*5,i?P.pink:P.main,8);c.fillStyle=a?'#fb923c':'#7c5a4a';c.fillRect(x-4,-4-i*2,3,8);});
            if(a){const f=1+Math.sin((t||0)*.01)*.25;glowDot(c,8,-32,2.4*f,'rgba(251,146,60,.8)',true);}
            antenna(c,-8,-20,7,'#fb923c');},
        research_center(c,P,a,t){plate(c,P.blue);
            c.beginPath();c.moveTo(-18,10);c.lineTo(-16,-2);c.lineTo(-8,-12);c.lineTo(8,-12);c.lineTo(16,-2);c.lineTo(18,10);c.closePath();c.fillStyle=P.blue.mid;c.fill();c.strokeStyle='rgba(27,15,48,.55)';c.lineWidth=.7;c.stroke();
            face(c,[[-8,-12],[0,-18],[8,-12],[0,-6]],P.blue.light);face(c,[[8,-12],[16,-2],[18,10],[6,10],[0,-6]],P.blue.dark);seam(c,[[-16,-2],[16,-2]]);
            c.strokeStyle='#e9e4fb';c.lineWidth=1.2;c.beginPath();c.moveTo(0,-18);c.lineTo(0,-40);c.stroke();
            c.strokeStyle=a?P.glow:P.blue.light;c.lineWidth=1;c.beginPath();c.ellipse(0,-30,10,3,-.25+(t||0)*.0005,0,TAU);c.stroke();glowDot(c,0,-41,2,P.glow,a);},
        reactor(c,P,a,t){plate(c,P.main);
            prism(c,-12,10,3.4,18,P.pink);prism(c,12,10,3.4,20,P.blue);prism(c,-5,4,3,26,P.blue);prism(c,6,5,3,24,P.pink);
            glowDot(c,0,-6,5+(a?Math.sin((t||0)*.006):0),a?P.glow:P.main.mid,a);glowDot(c,0,-6,2,'#fff',a);},
        defense_tower(c,P,a,t){plate(c,P.main,16);
            // haste helicoidal
            c.strokeStyle=P.main.deep;c.lineWidth=2.2;for(let k=0;k<2;k++){c.beginPath();for(let yy=12;yy>=-12;yy-=1){const xx=Math.sin(yy*.35+k*Math.PI)*3.2;yy===12?c.moveTo(xx,yy):c.lineTo(xx,yy);}c.stroke();}
            c.strokeStyle=P.main.dark;c.lineWidth=1;c.beginPath();c.moveTo(0,12);c.lineTo(0,-12);c.stroke();
            // cabeça facetada
            const D='#4b4f6a',M='#5d627f',Lt='#7a7f9e';
            face(c,[[-4,-12],[4,-12],[7,-17],[-7,-17]],D);
            face(c,[[-7,-17],[-10,-26],[-6,-36],[0,-38],[0,-17]],M);face(c,[[7,-17],[10,-26],[6,-36],[0,-38],[0,-17]],D);
            face(c,[[-6,-36],[0,-50],[0,-38]],Lt);face(c,[[6,-36],[0,-50],[0,-38]],M);
            seam(c,[[-10,-26],[10,-26]]);glowDot(c,-4,-26,.9,a?'#fecaca':'#222',a);glowDot(c,4,-26,.9,a?'#fecaca':'#222',a);
            [-1,1].forEach(s=>face(c,[[8*s,-30],[12*s,-34],[9*s,-26]],Lt));},
        galaxy_warp(c,P,a,t){
            // plataforma circular escura com plataformas de dobra
            c.beginPath();c.ellipse(0,10,25,10,0,0,TAU);c.fillStyle='#24345e';c.fill();c.strokeStyle='#0c1530';c.lineWidth=.9;c.stroke();
            c.beginPath();c.ellipse(0,7,25,10,0,0,TAU);c.fillStyle='#1b2a52';c.fill();c.strokeStyle='#cbd5f5';c.lineWidth=.6;c.stroke();
            c.strokeStyle='rgba(220,225,255,.55)';c.lineWidth=.5;c.beginPath();c.ellipse(0,7,9,3.6,0,0,TAU);c.stroke();c.beginPath();c.ellipse(0,7,17,6.8,0,0,TAU);c.stroke();
            const pads=[[0,7,3.4],[-11,4,1.8],[11,4,1.8],[-15,9,1.6],[15,9,1.6],[-6,12,1.6],[6,12,1.6],[-6,2,1.4],[7,2,1.4]];
            c.beginPath();pads.slice(1).forEach(([x,y])=>{c.moveTo(0,7);c.lineTo(x,y);});c.stroke();
            pads.forEach(([x,y,r],i)=>{c.beginPath();c.ellipse(x,y,r*1.4,r*.6,0,0,TAU);c.fillStyle=i?'#c4b5fd':'#f5f3ff';c.fill();c.strokeStyle='#e9ddff';c.stroke();});
            if(a){const p=((t||0)*.002)%1;c.save();c.globalAlpha=.6*(1-p);c.beginPath();c.ellipse(0,7-p*18,4.8,2,0,0,TAU);c.strokeStyle=P.glow;c.lineWidth=1.2;c.stroke();c.restore();
                const g=c.createLinearGradient(0,7,0,-24);g.addColorStop(0,'rgba(233,221,255,.7)');g.addColorStop(1,'rgba(233,221,255,0)');c.fillStyle=g;c.fillRect(-4.5,-24,9,31);}
            // pilares de pedra ao redor
            [[-22,7,10],[22,7,10],[-13,0,14],[13,0,14],[0,-3,18]].forEach(([x,y,h])=>{face(c,[[x-2.6,y],[x-2,y-h],[x,y-h-3],[x,y]],'#e7e3f4');face(c,[[x,y],[x,y-h-3],[x+2,y-h],[x+2.6,y]],'#a9a6c4');});
            [[-18,13,8],[18,13,8]].forEach(([x,y,h])=>{face(c,[[x-2.4,y],[x-1.8,y-h],[x,y-h-2.5],[x,y]],'#dad5ee');face(c,[[x,y],[x,y-h-2.5],[x+1.8,y-h],[x+2.4,y]],'#3c3f63');});},
        shipyard(c,P,a,t){plate(c,P.blue);
            // telhado nervurado
            for(let k=0;k<6;k++){const x=-18+k*6.5;face(c,[[x,10],[x+5,10],[x+3,-10-k*1.2],[x-1,-8-k*1.2]],k%2?P.blue.dark:P.blue.mid);}
            seam(c,[[-19,-2],[19,-6]]);
            c.strokeStyle='#e9e4fb';c.lineWidth=1.3;c.beginPath();c.moveTo(16,10);c.lineTo(20,-22);c.lineTo(4,-26);c.stroke();
            c.save();c.translate(2,-30);c.rotate(-.2);c.beginPath();c.ellipse(0,0,6,3,0,0,TAU);c.fillStyle='#f8fafc';c.fill();c.strokeStyle='rgba(27,15,48,.6)';c.lineWidth=.6;c.stroke();c.restore();
            antenna(c,-15,-12,9,'#38bdf8');},
        bubble_room(c,P,a,t){plate(c,P.pink);block(c,0,10,14,5,12,P.pink,9);
            [[-9,-20,5],[6,-26,6],[12,-14,4]].forEach(([x,y,r],i)=>{const yy=y+Math.sin((t||0)*.002+i*2)*1.5;c.beginPath();c.arc(x,yy,r,0,TAU);c.fillStyle='rgba(244,168,228,.28)';c.fill();c.strokeStyle='rgba(253,224,255,.85)';c.lineWidth=.8;c.stroke();
                face(c,[[x,yy-r*.4],[x+r*.3,yy],[x,yy+r*.4],[x-r*.3,yy]],['#38bdf8','#f43f5e','#34d399'][i]);c.beginPath();c.arc(x-r*.4,yy-r*.4,r*.18,0,TAU);c.fillStyle='rgba(255,255,255,.8)';c.fill();});},
        shield_generator(c,P,a,t){plate(c,P.blue);block(c,0,10,6,3,22,P.blue,8);
            face(c,[[0,-40],[4,-34],[0,-28],[-4,-34]],'#bfdbfe');
            c.save();c.strokeStyle=a?P.glow:'rgba(147,197,253,.4)';c.lineWidth=1.4;c.globalAlpha=a?.8:.5;c.beginPath();c.ellipse(0,4,26,30,0,Math.PI*1.05,Math.PI*1.95);c.stroke();c.globalAlpha=.15;c.beginPath();c.ellipse(0,4,26,30,0,Math.PI,TAU);c.fillStyle=P.glow;c.fill();c.restore();},
        royal_palace(c,P,a,t){
            // salão iluminado com piso de luz
            face(c,[[-26,12],[0,1],[26,12],[0,23]],P.main.dark);
            const tiles=['#fdf4ff','#f0abfc','#a5f3fc','#c4b5fd'];
            for(let i=0;i<2;i++)for(let j=0;j<2;j++){const ox=(i-j)*9,oy=(i+j)*4.2+3;face(c,[[ox-9,oy+4.2],[ox,oy],[ox+9,oy+4.2],[ox,oy+8.4]],tiles[(i*2+j)%4],'rgba(27,15,48,.4)');}
            block(c,-17,6,6,3,16,P.pink,6);block(c,17,6,6,3,18,P.blue,6);
            antenna(c,-19,-14,9,'#38bdf8');antenna(c,19,-16,9,'#38bdf8');
            // torre central com coroa de pétalas
            block(c,0,0,7,3.5,22,P.main);
            const cy=-30;[[-11,cy+2],[-6,cy-6],[0,cy-9],[6,cy-6],[11,cy+2]].forEach(([x,y],i)=>face(c,[[x*.3,cy+6],[x,y],[x*.55,y-6],[0,cy-1]],i%2?P.main.light:'#ffffff'));
            face(c,[[-7,cy+6],[0,cy+1],[7,cy+6],[0,cy+10]],P.main.light);
            glowDot(c,0,cy-2,2.2,P.ruler,a);},
        zoo(c,P,a,t){plate(c,P.blue);block(c,0,11,15,5,6,P.blue);
            [[-9,-2,7,'#4ade80'],[7,-4,8,'#38bdf8'],[-1,-14,7,'#f472b6']].forEach(([x,y,r,col],i)=>{
                c.save();c.beginPath();c.arc(x,y,r,0,TAU);c.clip();c.fillStyle='rgba(30,20,60,.55)';c.fillRect(x-r,y-r,2*r,2*r);
                c.fillStyle=col;c.beginPath();c.ellipse(x,y+r*.7,r*1.1,r*.5,0,0,TAU);c.fill();
                c.fillStyle='rgba(255,255,255,.85)';c.beginPath();c.ellipse(x+Math.sin((t||0)*.002+i)*r*.3,y+r*.1,r*.22,r*.15,0,0,TAU);c.fill();c.restore();
                c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle='rgba(200,240,255,.18)';c.fill();c.strokeStyle='rgba(233,221,255,.9)';c.lineWidth=.8;c.stroke();
                c.beginPath();c.arc(x-r*.35,y-r*.35,r*.18,0,TAU);c.fillStyle='rgba(255,255,255,.75)';c.fill();});
            antenna(c,13,4,8,'#4ade80');},
        lunar_base(c,P,a,t){plate(c,P.blue);c.beginPath();c.ellipse(0,6,16,14,0,Math.PI,TAU);c.closePath();c.fillStyle=P.blue.light;c.fill();c.strokeStyle='rgba(27,15,48,.55)';c.lineWidth=.7;c.stroke();seam(c,[[-12,-2],[12,-2]]);seam(c,[[0,-8],[0,6]]);antenna(c,10,-4,10,'#38bdf8');},
        default(c,P,a,t){plate(c,P.main);block(c,0,10,12,5,16,P.main,8);}
    };
    // Edifícios decorativos da cidade (crescem com o desenvolvimento da colônia).
    const CITY_ART={
        house(c,P,v){block(c,0,0,4,1.8,4+v*2,v>.5?P.pink:P.main,3);},
        block(c,P,v){const h=7+v*5;block(c,0,0,5,2.2,h,v>.5?P.blue:P.main);windows(c,-4,-h+2,3,Math.floor(h/3),1.6,2.4,.5,'rgba(255,255,255,.55)');},
        tower(c,P,v){const h=13+v*9;block(c,0,0,3.6,1.6,h,v>.5?P.blue:P.pink,4);windows(c,-2.6,-h+3,2,Math.floor(h/3.2),1.6,2.8,.5,'rgba(255,255,255,.6)');},
        pillar(c,P,v){prism(c,-2.2,0,1.6,8+v*4,P.pink);prism(c,2,1,1.8,11+v*5,P.blue);},
        spire(c,P,v){block(c,0,0,2.6,1.2,10+v*6,P.main,9);antenna(c,0,-(19+v*6),6,'#38bdf8');},
        dome(c,P,v){c.beginPath();c.ellipse(0,0,5.5,5,0,Math.PI,TAU);c.closePath();c.fillStyle=P.blue.light;c.fill();c.strokeStyle='rgba(27,15,48,.5)';c.lineWidth=.6;c.stroke();seam(c,[[0,-5],[0,0]]);},
        ribs(c,P,v){for(let k=0;k<4;k++){const x=-6+k*3.2;face(c,[[x,0],[x+2.6,0],[x+1.6,-7-k],[x-.6,-6-k]],k%2?P.blue.dark:P.blue.mid);}},
        plaza(c,P,v){const tiles=['#fdf4ff','#f0abfc','#a5f3fc','#c4b5fd'];for(let i=0;i<2;i++)for(let j=0;j<2;j++){const ox=(i-j)*3.5,oy=(i+j)*1.6-1.6;face(c,[[ox-3.5,oy+1.6],[ox,oy],[ox+3.5,oy+1.6],[ox,oy+3.2]],tiles[(i*2+j+Math.floor(v*4))%4],'rgba(27,15,48,.35)');}},
        ruin(c,P,v){face(c,[[-4,0],[0,1.8],[0,-3-v*3],[-1.5,-4-v*2],[-4,-2.5]],P.main.dark);face(c,[[0,1.8],[4,0],[4,-2],[2.5,-1],[1.2,-3.5-v*3],[0,-3-v*3]],P.main.deep);
            c.fillStyle='rgba(27,15,48,.45)';[[-5,1],[5,1.2],[3,2]].forEach(([x,y])=>{c.beginPath();c.arc(x,y,.8,0,TAU);c.fill();});},
        statue(c,P,v){face(c,[[-3,0],[3,0],[2,-3],[-2,-3]],P.main.dark);face(c,[[-2,-3],[2,-3],[1.4,-12],[-1.4,-12]],'#f5f3ff');
            [[-4,-15],[-2,-18],[0,-19.5],[2,-18],[4,-15]].forEach(([x,y],i)=>face(c,[[x*.3,-12],[x,y],[x*.5,y-2.5],[0,-13]],i%2?'#ede9fe':'#ffffff'));}
    };
    function drawCityBuilding(c,kind,opts={}){
        const art=CITY_ART[kind]||CITY_ART.house;
        c.save();c.translate(opts.x||0,opts.y||0);const s=opts.scale||1;c.scale(s,s);c.lineJoin='round';
        art(c,opts.pal||structPalette(opts.palette),opts.variant||0);
        if(opts.lit){c.fillStyle='rgba(255,236,170,.9)';c.beginPath();c.arc(.8,-3,.55,0,TAU);c.fill();}
        c.restore();
    }
    function drawStructure(c,id,opts={}){
        const art=STRUCTURE_ART[id]||STRUCTURE_ART.default;
        c.save();c.translate(opts.x||0,opts.y||0);const s=opts.scale||1;c.scale(s,s);
        c.lineJoin='round';c.lineCap='round';
        if(opts.active===false)c.globalAlpha=.72;
        if(opts.active!==false&&opts.glow!==false){c.shadowColor='rgba(201,166,255,.35)';c.shadowBlur=4;}
        art(c,structPalette(opts.palette),opts.active!==false,opts.time||0);
        c.restore();
    }
    function paintStructurePreviews(root){
        (root||document).querySelectorAll('canvas.structure-preview:not([data-painted])').forEach(cv=>{
            const w=cv.width,h=cv.height,c=cv.getContext('2d');
            const bg=c.createRadialGradient(w/2,h*.55,2,w/2,h*.55,w*.6);bg.addColorStop(0,'rgba(140,92,220,.32)');bg.addColorStop(1,'rgba(20,10,40,0)');c.fillStyle=bg;c.fillRect(0,0,w,h);
            let pal=null;try{if(typeof getPlanetRulerColors==='function')pal=getPlanetRulerColors(PLANETS[state.activeColonyPlanetId||'homeworld']);}catch(e){}
            drawStructure(c,cv.dataset.structure,{x:w/2,y:h*.62,scale:Math.min(w,h)/68,palette:pal,time:0});
            cv.setAttribute('data-painted','1');
        });
    }

    // Pré-visualizações de nave em <canvas class="ship-preview" data-ship="tipo">.
    function paintShipPreviews(root){
        (root||document).querySelectorAll('canvas.ship-preview:not([data-painted])').forEach(cv=>{
            const w=cv.width,h=cv.height,c=cv.getContext('2d');
            const bg=c.createRadialGradient(w/2,h/2,2,w/2,h/2,w*.6);bg.addColorStop(0,'rgba(140,92,220,.35)');bg.addColorStop(1,'rgba(20,10,40,0)');
            c.fillStyle=bg;c.fillRect(0,0,w,h);
            drawShip(c,cv.dataset.ship,{x:w/2,y:h/2,scale:Math.min(w,h)/46,angle:Math.PI/2,time:0,color:cv.dataset.color||null,lineWidth:1.6});
            cv.setAttribute('data-painted','1');
        });
    }
    function watchShipPreviews(){
        paintShipPreviews(document);paintStructurePreviews(document);
        let q=false;new MutationObserver(()=>{if(q)return;q=true;requestAnimationFrame(()=>{q=false;paintShipPreviews(document);paintStructurePreviews(document);});}).observe(document.body,{childList:true,subtree:true});
    }
    if(document.body)watchShipPreviews();else document.addEventListener('DOMContentLoaded',watchShipPreviews);

        function setQuality(q){
        if(!QUALITY[q])q='medium';if(q===QUALITY_KEY)return false;
        QUALITY_KEY=q;TEX_W=QUALITY[q].w;TEX_H=QUALITY[q].h;MAX_RES=QUALITY[q].max;
        TEXTURE_CACHE.clear();GEM_COVER_CACHE.clear();GEM_COVER_LAST.clear();SPHERE_CACHE.clear();PENDING.clear();LAST_GLOBE=null;
        try{window.dispatchEvent(new CustomEvent('gempire-quality',{detail:q}));}catch(e){}
        return true;
    }
    // Descarta as imagens guardadas (nebulosa, texturas e globos). No celular, depois de o jogo
    // ficar em segundo plano ou de faltar memória de vídeo, essas imagens podem voltar corrompidas
    // (pedaços de outra cena aparecendo no mapa); recriá-las resolve.
    function resetCaches(){TEXTURE_CACHE.clear();GEM_COVER_CACHE.clear();GEM_COVER_LAST.clear();SPHERE_CACHE.clear();PENDING.clear();LAST_GLOBE=null;nebula=null;}
    function textureInfo(surface){try{return surface?TEXTURE_CACHE.get(textureKey(surface))||null:null;}catch(e){return null;}}
    window.GempirePlanetArt={texture:p=>getTexture(p,false),resetCaches,textureInfo,describe,styleOf,setQuality,getQuality:()=>QUALITY_KEY,drawPlanet,drawSpaceBackground,drawStar,drawShip,drawRedEye,drawStructure,paintStructurePreviews,drawCityBuilding,structPalette,surfaceQuery,paintShipPreviews,BIOMES,_cache:{TEXTURE_CACHE,SPHERE_CACHE}};
})();

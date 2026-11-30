/* =========================================================================
 * GEMPIRE · Cutscene da Gênese de uma Diamante
 *
 * Toca quando a forja termina e a nova Diamante nasce:
 *  1. O planeta escolhido gira em silêncio; o núcleo começa a pulsar.
 *  2. Fissuras na cor da nova Diamante se abrem pela crosta, o brilho cresce
 *     e o planeta treme.
 *  3. Clarão: o planeta se fragmenta e os pedaços se afastam.
 *  4. Do núcleo exposto surge a luz da nova Diamante, que se condensa na forma
 *     dela, do branco à cor própria. Nome e personalidade aparecem.
 *
 * Usa o mesmo desenho de planetas e o mesmo estilo da cutscene de abertura.
 * As texturas de dano são preparadas antes de a cena começar (com estrelas na
 * tela), para não haver engasgo no meio. Pode ser pulada (botão, Esc, Enter ou
 * Espaço). Enquanto toca, o jogo fica parado.
 * ========================================================================= */
(function(){
    'use strict';
    const TAU=Math.PI*2;
    const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
    const easeIn=t=>t*t*t;
    const easeOut=t=>1-Math.pow(1-t,3);
    const easeInOut=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
    const seg=(t,a,b)=>clamp((t-a)/(b-a));
    function rgb(hex){const s=String(hex||'#fff').replace('#','');const n=parseInt(s.length===3?s.split('').map(c=>c+c).join(''):s,16);return [(n>>16)&255,(n>>8)&255,n&255];}
    const rgba=(c,a)=>'rgba('+c[0]+','+c[1]+','+c[2]+','+a+')';
    const lighten=(c,k)=>c.map(v=>Math.round(v+(255-v)*k));
    const END=13.2;

    function play(o){
        o=o||{};
        if(document.getElementById('intro-cutscene')||document.getElementById('forge-cutscene')){if(typeof o.onEnd==='function')o.onEnd();return;}
        const planet=o.planet,m=o.matriarch||{};
        const col=rgb(m.colorHex||'#f8fafc'),glowCol=rgb(m.glowHex||m.colorHex||'#c9a6ff'),hot=lighten(col,.6),coreHex=m.colorHex||'#f8fafc';
        const P=window.GempirePlanetArt;
        let surface=null;try{surface=typeof getPlanetArtSurface==='function'&&planet?getPlanetArtSurface(planet):null;}catch(e){surface=null;}
        const atmo=planet&&planet.colors&&planet.colors.atmosphere||'#7c5cc4';
        const root=document.createElement('div');root.id='forge-cutscene';root.className='forge-cutscene';
        root.innerHTML='<canvas></canvas><div class="intro-caption"><span></span><small></small></div><button type="button" class="intro-skip">Pular ▸</button>';
        document.body.appendChild(root);
        window.GEMPIRE_CUTSCENE=true;
        const cv=root.querySelector('canvas'),ctx=cv.getContext('2d'),cap=root.querySelector('.intro-caption'),capMain=cap.querySelector('span'),capSub=cap.querySelector('small');
        let W=0,H=0;
        function resize(){const dpr=Math.max(1,Math.min(2,window.devicePixelRatio||1));W=window.innerWidth;H=window.innerHeight;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);cv.style.width=W+'px';cv.style.height=H+'px';ctx.setTransform(dpr,0,0,dpr,0,0);}
        resize();window.addEventListener('resize',resize);
        let seed=(Date.now()^0x9e3779b9)>>>0;const R=()=>{seed+=0x6D2B79F5;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};
        const stars=Array.from({length:300},()=>({x:R(),y:R(),z:.2+R()*.8,a:.3+R()*.7,tw:R()*TAU}));
        const radius=()=>Math.min(W*.4,H*.3);
        const drawP=(cx,cy,r,t,damage)=>{if(!P||!P.drawPlanet||!surface)return false;try{P.drawPlanet(ctx,{cx,cy,radius:r,surface,rotation:(planet.orbitAngle||0)+t*.1,time:t*1000,atmosphere:atmo,damage,maxResolution:512});return true;}catch(e){return false;}};
        // Preparo das texturas de dano nesta cor (antes da cena, com estrelas na tela).
        const STEPS=[{stage:0},{stage:1},{stage:2},{stage:3},{stage:4},{stage:4,shattered:true,shatterProgress:.05},{stage:4,shattered:true,shatterProgress:1}];
        function warm(i){if(!P||!P.drawPlanet||!surface)return;const c=document.createElement('canvas').getContext('2d');try{P.drawPlanet(c,{cx:0,cy:0,radius:radius(),surface,rotation:0,time:0,atmosphere:atmo,damage:Object.assign({coreColor:coreHex},STEPS[i]),maxResolution:512});}catch(e){}}

        let diamond=null;
        function buildDiamond(){
            const h=Math.round(Math.min(H*.5,W*.85)),scale=h/358,w=Math.round(h*.72);
            const a=document.createElement('canvas');a.width=w;a.height=h;const ac=a.getContext('2d');let ok=false;
            try{if(typeof drawDiamondVitral==='function'){drawDiamondVitral(ac,w/2,h*.474,scale,m.bodySilhouette||'regal',[coreHex],m.gemPos||'chest',m.gemCut||'lozenge',m.gemSize||'medium');ok=ac.getImageData(0,0,w,h).data.some((v,i)=>i%4===3&&v>0);}}catch(e){ok=false;}
            if(!ok){ac.clearRect(0,0,w,h);ac.save();ac.translate(w/2,h*.5);const s=h*.32;ac.beginPath();ac.moveTo(0,-s);ac.lineTo(s*.62,0);ac.lineTo(0,s);ac.lineTo(-s*.62,0);ac.closePath();const g=ac.createLinearGradient(-s,-s,s,s);g.addColorStop(0,'#fff');g.addColorStop(1,coreHex);ac.fillStyle=g;ac.fill();ac.restore();}
            const b=document.createElement('canvas');b.width=w;b.height=h;const bc=b.getContext('2d');bc.drawImage(a,0,0);bc.globalCompositeOperation='source-in';bc.fillStyle='#fff';bc.fillRect(0,0,w,h);
            diamond={img:a,white:b,w,h};
        }

        const sparks=[];
        function burst(x,y,n,speed,c,life){for(let i=0;i<n;i++){const a=R()*TAU,v=speed*(.3+R()*.9);sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:life*(.5+R()*.8),age:0,c:R()<.65?c:[255,255,255],s:1+R()*2.6,rock:R()<.3});}}
        function stepSparks(dt){for(let i=sparks.length-1;i>=0;i--){const p=sparks[i];p.age+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.985;p.vy*=.985;if(p.age>p.life)sparks.splice(i,1);}}
        function drawSparks(){sparks.forEach(p=>{const a=1-p.age/p.life;ctx.globalAlpha=a;if(p.rock){ctx.fillStyle='#4a3b66';ctx.fillRect(p.x-p.s,p.y-p.s,p.s*2,p.s*2);}else{ctx.fillStyle=rgba(p.c,1);ctx.beginPath();ctx.arc(p.x,p.y,p.s,0,TAU);ctx.fill();}});ctx.globalAlpha=1;}
        function background(t){
            const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#150a2c');g.addColorStop(.6,'#0b0519');g.addColorStop(1,'#05020d');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
            const n=ctx.createRadialGradient(W*.5,H*.44,10,W*.5,H*.44,Math.max(W,H)*.7);n.addColorStop(0,rgba(glowCol,.14));n.addColorStop(1,rgba(glowCol,0));ctx.fillStyle=n;ctx.fillRect(0,0,W,H);
            stars.forEach(s=>{ctx.globalAlpha=s.a*(.6+.4*Math.sin(t*2+s.tw));ctx.fillStyle='#f3ecff';ctx.fillRect(s.x*W,s.y*H,s.z*1.6,s.z*1.6);});ctx.globalAlpha=1;
        }
        function glow(x,y,r,c,a){if(r<=0||a<=0)return;const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,rgba([255,255,255],a));g.addColorStop(.25,rgba(c,a*.85));g.addColorStop(1,rgba(c,0));ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();}
        function flare(x,y,r,a,rot){ctx.save();ctx.translate(x,y);ctx.rotate(rot||0);ctx.globalAlpha=a;ctx.fillStyle='#fff';for(let k=0;k<2;k++){ctx.rotate(Math.PI/2);ctx.beginPath();ctx.moveTo(-r,0);ctx.lineTo(0,-r*.05);ctx.lineTo(r,0);ctx.lineTo(0,r*.05);ctx.closePath();ctx.fill();}ctx.restore();ctx.globalAlpha=1;}
        // Fissuras de luz desenhadas por cima: veias na cor da Diamante que crescem a partir do núcleo.
        const veins=Array.from({length:13},(_,i)=>{const a=i/13*TAU+R()*.4,pts=[[0,0]];let ang=a,len=0;for(let k=0;k<7;k++){ang+=(R()-.5)*.9;len+=.13+R()*.07;pts.push([Math.cos(ang)*len,Math.sin(ang)*len]);}return pts;});
        function drawVeins(cx,cy,r,k,pulse){
            if(k<=0)return;ctx.save();ctx.beginPath();ctx.arc(cx,cy,r*.985,0,TAU);ctx.clip();ctx.lineCap='round';ctx.lineJoin='round';
            veins.forEach((pts,i)=>{const n=Math.max(1,Math.floor(pts.length*clamp(k*1.15-i*.04)));if(n<2)return;
                [[12,rgba(col,.32*pulse)],[5.5,rgba(col,.85*pulse)],[2.4,rgba(hot,.95*pulse)],[1,'rgba(255,255,255,'+(.9*pulse)+')']].forEach(([w,s])=>{ctx.strokeStyle=s;ctx.lineWidth=w*(r/220);ctx.beginPath();pts.slice(0,n).forEach(([x,y],j)=>{const px=cx+x*r,py=cy+y*r;j?ctx.lineTo(px,py):ctx.moveTo(px,py);});ctx.stroke();});});
            ctx.restore();
        }
        function setCaption(main,sub,vis){if(capMain.textContent!==main)capMain.textContent=main;if(capSub.textContent!==(sub||''))capSub.textContent=sub||'';cap.style.opacity=vis;}
        function shakeAt(t,amp){return [amp*(Math.sin(t*41)+Math.sin(t*67+1.3))*.5,amp*(Math.sin(t*53+.7)+Math.sin(t*29+2.1))*.5];}
        const pname=planet?planet.shortName||planet.name:'o planeta',name=m.name||'Uma nova Diamante',pers=m.personalityName||'';

        let start=0,last=0,raf=0;const flags={};
        function frame(ts){
            if(!start){start=ts;last=ts;}
            const t=(ts-start)/1000,dt=Math.min(.05,(ts-last)/1000);last=ts;stepSparks(dt);
            const cx=W/2,cy=H*.44,r=radius();
            let amp=0;if(t>1.6&&t<4.6)amp=1+6*seg(t,1.6,4.5);if(t>=4.6&&t<5.6)amp=10*(1-seg(t,4.6,5.6));
            ctx.save();const [sx,sy]=shakeAt(t,amp);ctx.translate(sx,sy);
            background(t);
            const zoom=1+.05*easeInOut(seg(t,0,4.6));
            if(t<4.6){
                // Fissuras: estágios do dano do planeta e veias de luz na cor da nova Diamante.
                const stage=t<1.4?0:Math.min(4,Math.floor((t-1.4)/.7)+1),k=seg(t,1.2,4.5),pulse=.65+.35*Math.sin(t*9);
                const drew=drawP(cx,cy,r*zoom,t,{stage,coreColor:coreHex});
                if(!drew){glow(cx,cy,r*zoom,[70,50,110],.8);}
                drawVeins(cx,cy,r*zoom,k,pulse);
                glow(cx,cy,r*(1.05+k*.5),col,.1+.32*k*pulse);glow(cx,cy,r*.35*k,col,.55*k*pulse);
                if(t>3.9)glow(cx,cy,r*.5*seg(t,3.9,4.6),[255,255,255],.6*seg(t,3.9,4.6));
                if(t<1.6)setCaption('O núcleo de '+pname+' cede à pressão.','',clamp(seg(t,.3,.9)*(1-seg(t,2.6,3))));
                else setCaption('A crosta se rompe em fissuras de luz.','',clamp(seg(t,3.0,3.4)*(1-seg(t,4.2,4.55))));
            }else{
                // Fragmentação: o planeta se parte e os pedaços se afastam; o núcleo fica exposto.
                if(!flags.boom){flags.boom=true;burst(cx,cy,240,r*3,col,2.6);}
                const sp=Math.max(.05,easeOut(seg(t,4.6,8.5))),fade=1-seg(t,7.5,9.5);
                if(fade>0){ctx.globalAlpha=fade;drawP(cx,cy,r*zoom,t,{stage:4,shattered:true,shatterProgress:sp,coreColor:coreHex});ctx.globalAlpha=1;}
                const ring=seg(t,4.6,6.4);ctx.strokeStyle=rgba(hot,.7*(1-ring));ctx.lineWidth=6*(1-ring)+1;ctx.beginPath();ctx.ellipse(cx,cy,r*(1+ring*3.6),r*(1+ring*3.6)*.85,0,0,TAU);ctx.stroke();
                // A luz da nova Diamante.
                const light=seg(t,5.0,7.6),shrink=seg(t,8.4,10);
                const lr=r*(.25+.9*easeOut(light))*(1-.55*shrink);
                glow(cx,cy,lr*2.2,col,.9*(.6+.4*Math.sin(t*5)));flare(cx,cy,lr*2.4,.8*light*(1-shrink*.6),t*.5);
                ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(cx,cy,4+8*light*(1-shrink*.5),0,TAU);ctx.fill();
                // A forma da Diamante se condensa: primeiro branca, depois na cor dela.
                if(!diamond&&t>7.5)buildDiamond();
                const f=seg(t,8.6,10.6),colorIn=seg(t,10,11.4);
                if(f>0&&diamond){
                    const sc=.3+.7*easeOut(f),dw=diamond.w*sc,dh=diamond.h*sc,dx=cx-dw/2,dy=cy-dh*.52-(1-easeOut(f))*H*.04;
                    glow(cx,cy,dh*.75,col,.45*f);
                    ctx.globalAlpha=f*colorIn;ctx.drawImage(diamond.img,dx,dy,dw,dh);
                    ctx.globalAlpha=f*(1-colorIn);ctx.drawImage(diamond.white,dx,dy,dw,dh);ctx.globalAlpha=1;
                    if(t<10.8)for(let i=0;i<12;i++){const a=t*3+i*TAU/12,rr=(1-f)*dh*.8+24;ctx.fillStyle=rgba(i%2?hot:col,.9);ctx.beginPath();ctx.arc(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr*.55,2.3,0,TAU);ctx.fill();}
                }
                if(t<6.8)setCaption(pname+' se fragmenta.','',clamp(seg(t,5.2,5.7)*(1-seg(t,6.4,6.8))));
                else if(t<9.6)setCaption('Do núcleo, uma nova luz.','',clamp(seg(t,7.0,7.5)*(1-seg(t,9.1,9.5))));
                else setCaption(name+' desperta.',(pers?pers+' · ':'')+'nascida do núcleo de '+pname,clamp(seg(t,10.2,10.8)*(1-seg(t,12.6,13))));
            }
            drawSparks();
            if(t>=4.6&&t<5.3){ctx.fillStyle='rgba(255,255,255,'+(1-seg(t,4.6,5.3))+')';ctx.fillRect(-30,-30,W+60,H+60);}
            ctx.restore();
            const fadeIn=1-seg(t,0,.35),fadeOut=seg(t,12.5,END);
            if(fadeIn>0||fadeOut>0){ctx.fillStyle='rgba(5,2,13,'+Math.max(fadeIn,fadeOut)+')';ctx.fillRect(0,0,W,H);}
            if(t>=END){finish();return;}
            raf=requestAnimationFrame(frame);
        }
        let done=false;
        function finish(){
            if(done)return;done=true;cancelAnimationFrame(raf);
            window.removeEventListener('resize',resize);window.removeEventListener('keydown',onKey,true);
            root.classList.add('intro-out');window.GEMPIRE_CUTSCENE=false;
            setTimeout(()=>root.remove(),600);
            try{if(typeof o.onEnd==='function')o.onEnd();}catch(e){console.error(e);}
        }
        function onKey(e){if(['Escape','Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();finish();}}
        window.addEventListener('keydown',onKey,true);
        root.querySelector('.intro-skip').addEventListener('click',e=>{e.stopPropagation();finish();});
        api.skip=finish;
        // Estrelas imediatamente; as texturas de dano são preparadas em passos curtos antes do primeiro quadro animado.
        ctx.fillStyle='#0b0519';ctx.fillRect(0,0,W,H);background(0);
        let i=0;const step=()=>{if(done)return;if(i<STEPS.length){warm(i++);setTimeout(step,16);}else raf=requestAnimationFrame(frame);};
        setTimeout(step,30);
    }
    const api={play,skip(){}};
    window.GempireForgeScene=api;
})();

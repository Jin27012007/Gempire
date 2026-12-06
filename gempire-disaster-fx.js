/* =========================================================================
 * GEMPIRE · Animações de desastres no globo
 *
 * Cada desastre deixa uma animação presa à superfície do planeta (gira com ele,
 * no globo 3D e na esfera 2D):
 *  - Asteroide: rocha em chamas cai com rastro, clarão, onda de choque, destroços
 *    e uma cratera incandescente que esfria. Interceptado: as Torres de Defesa
 *    disparam e a rocha explode no espaço.
 *  - Terremoto: o globo treme, ondas sísmicas saem do epicentro e rachaduras se
 *    abrem com poeira; as fendas ficam visíveis por um tempo.
 *  - Erupção vulcânica: explosão no vulcão, coluna de cinzas, bombas de lava e uma
 *    poça de lava; enquanto a lava estiver ativa o vulcão continua fumegando.
 *  - Tsunami: ondas concêntricas partem do mar e inundam a costa.
 *  - Tempestade solar: vento solar vindo da estrela, onda de choque na face
 *    iluminada e auroras nos polos (escudo ativo: a bolha desvia as partículas).
 *    Durante o apagão as auroras continuam fracas.
 *  - Emboscadas e ataques de nativos: clarões de combate na superfície.
 * Só visual: nada aqui muda o jogo. Os eventos não são salvos.
 * ========================================================================= */
(function(){
    'use strict';
    const TAU=Math.PI*2,EV=[],LAVA_SITE=new Map();
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
    const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
    const ease=t=>1-Math.pow(1-clamp(t,0,1),3);
    function rng(seed){let s=(seed>>>0)||1;return ()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
    const DUR={meteor:26000,intercept:4200,quake:22000,eruption:14000,tsunami:24000,storm:9000,shield:5000,ambush:5000,natives:5000,kinesis:4200};
    const MAX=24;

    // ------------------------------------------------------------ projeção
    // Mesma projeção do globo: 3D (WebGL, yaw/pitch) ou esfera 2D (só rotação).
    // u,v: frações da textura (v=0 no topo). h: altitude em frações do raio.
    function proj(u,v,g,h){
        const lat=(v-.5)*Math.PI,th=(u-.5)*TAU,cl=Math.cos(lat),R=g.radius*(1+(h||0));
        let x,y,z;
        if(g.use3d){
            const X=cl*Math.sin(th),Y=-Math.sin(lat),Z=-cl*Math.cos(th),yw=-g.rot,p=clamp(g.pitch||0,-1.25,1.25);
            const cy=Math.cos(yw),sy=Math.sin(yw),cp=Math.cos(p),sp=Math.sin(p);
            x=cy*X+sy*Z;y=-(sp*sy*X+cp*Y-sp*cy*Z);z=-cp*sy*X+sp*Y+cp*cy*Z;
        }else{const rel=th-g.rot;x=cl*Math.sin(rel);y=Math.sin(lat);z=cl*Math.cos(rel);}
        return {x:g.cx+x*R,y:g.cy+y*R,z,nx:x,ny:y};
    }
    // Referencial tangente: eixo x local = direção radial na tela (encurtada por z).
    function local(ctx,P){const a=Math.atan2(P.ny,P.nx);ctx.translate(P.x,P.y);ctx.rotate(a);ctx.scale(Math.max(.07,P.z),1);}
    function clipDisk(ctx,g){ctx.beginPath();ctx.arc(g.cx,g.cy,g.radius*1.002,0,TAU);ctx.clip();}
    const vis=P=>smooth(.02,.22,P.z);

    // ------------------------------------------------------------ escolha do local
    function camOf(){const c=(window.state&&state.planetCamera)||{};return {cx:0,cy:0,radius:1,rot:Number(c.rotation)||0,pitch:Number(c.pitch)||0,use3d:!!(window.GempireGlobe3D&&GempireGlobe3D.available())};}
    function texOf(surface){return surface&&window.GempirePlanetArt&&GempirePlanetArt.textureInfo?GempirePlanetArt.textureInfo(surface):null;}
    // Procura um ponto visível (de frente para a câmera) que satisfaça o filtro.
    // O planeta gira: prefere pontos que continuam visíveis nos próximos segundos.
    let spin={rot:null,at:0,rate:0};
    function trackSpin(rot){const n=performance.now();if(spin.rot!=null&&n>spin.at){const r=(rot-spin.rot)/(n-spin.at);if(isFinite(r)&&Math.abs(r)<.01)spin.rate=spin.rate*.8+r*.2;}spin.rot=rot;spin.at=n;}
    function pickSite(g,tex,R,test,minZ){
        const c={cx:0,cy:0,radius:1,rot:g.rot,pitch:g.pitch,use3d:g.use3d},f=Object.assign({},c,{rot:g.rot+spin.rate*5000});
        let best=null,bz=-2,found=0;
        for(let i=0;i<1400;i++){
            const u=R(),v=.2+R()*.6,P=proj(u,v,c,0);
            if(P.z<(minZ||.4))continue;
            if(test&&tex){const x=Math.floor(u*tex.W)%tex.W,y=clamp(Math.floor(v*tex.H),0,tex.H-1);if(!test(x,y,tex))continue;}
            const score=Math.min(P.z,proj(u,v,f,0).z+.15)+R()*.15;if(score>bz){bz=score;best={u,v};}
            if(++found>40)break;
        }
        if(best)return best;
        // Sem filtro: qualquer ponto de frente.
        for(let i=0;i<120;i++){const u=R(),v=.2+R()*.6;if(proj(u,v,c,0).z>.45)return {u,v};}
        return {u:R(),v:.5};
    }
    const isLand=(x,y,t)=>t.flags[y*t.W+x]!==1;
    const isWater=(x,y,t)=>t.flags[y*t.W+x]===1;
    function isCoast(x,y,t){
        if(!isWater(x,y,t))return false;
        for(let d=2;d<=6;d+=2)for(const [dx,dy] of [[d,0],[-d,0],[0,d],[0,-d]]){const yy=clamp(y+dy,0,t.H-1),xx=((x+dx)%t.W+t.W)%t.W;if(t.flags[yy*t.W+xx]!==1)return true;}
        return false;
    }
    function volcanoSite(g,tex,R){
        const c={cx:0,cy:0,radius:1,rot:g.rot,pitch:g.pitch,use3d:g.use3d};
        const vs=(tex&&tex.spots||[]).filter(s=>s.kind==='volcano');
        if(vs.length){let best=null,bz=-2;vs.forEach(s=>{const z=proj(s.u,s.v,c,0).z+R()*.3;if(z>bz){bz=z;best=s;}});if(best&&bz>.1)return {u:best.u,v:best.v};}
        return pickSite(g,tex,R,isLand,.35);
    }
    function resolve(e,g,surface){
        if(e.u!=null)return;
        const tex=texOf(surface),R=rng(e.seed^0x9e3779b9);
        if(e.kind==='eruption'){const s=volcanoSite(g,tex,R);e.u=s.u;e.v=s.v;LAVA_SITE.set(e.pid,s);}
        else if(e.kind==='tsunami'){const s=pickSite(g,tex,R,isCoast,.3);e.u=s.u;e.v=s.v;
            // Faixa inundada: pontos de terra perto do litoral atingido.
            e.flood=[];const big=e.data.strength==='gigante',reach=big?.12:.08;
            for(let i=0;i<500&&e.flood.length<(big?70:45);i++){const an=R()*TAU,d=Math.sqrt(R())*reach,dv=Math.sin(an)*d*.5,v=clamp(s.v+dv,.02,.98),du=Math.cos(an)*d/(TAU*Math.max(.2,Math.cos((v-.5)*Math.PI)))*Math.PI;
                const u=((s.u+du)%1+1)%1;if(tex){const x=Math.floor(u*tex.W)%tex.W,y=clamp(Math.floor(v*tex.H),0,tex.H-1);if(tex.flags[y*tex.W+x]===1)continue;}
                e.flood.push({u,v,r:.03+R()*.035,d:d/reach});}}
        else if(e.kind==='storm'||e.kind==='shield'){e.u=0;e.v=.5;}
        else{const s=pickSite(g,tex,R,e.kind==='ambush'||e.kind==='natives'||e.kind==='kinesis'||e.kind==='quake'?isLand:null,.45);e.u=s.u;e.v=s.v;}
    }

    // ------------------------------------------------------------ API
    function spawn(pid,kind,data){
        if(!pid||!DUR[kind])return null;
        const d=Object.assign({},data||{}),delay=Math.max(0,Number(d.delay)||0);
        const e={pid,kind,t0:performance.now()+delay,dur:DUR[kind],seed:(Math.random()*4294967296)>>>0,data:d,u:null,v:null};
        if(d.u!=null&&d.v!=null){e.u=d.u;e.v=d.v;}
        EV.push(e);while(EV.length>MAX)EV.shift();
        return e;
    }
    function active(pid,now){return EV.filter(e=>e.pid===pid&&now>=e.t0&&now<e.t0+e.dur);}
    function prune(now){for(let i=EV.length-1;i>=0;i--)if(now>=EV[i].t0+EV[i].dur)EV.splice(i,1);}
    // Tremor da câmera (terremotos e impactos grandes).
    function shake(pid,now){
        now=now||performance.now();let k=0;
        EV.forEach(e=>{if(e.pid!==pid||now<e.t0)return;const t=(now-e.t0)/1000;
            if(e.kind==='quake'){const s=e.data.strong?1:.55;k=Math.max(k,s*smooth(0,.25,t)*(1-smooth(2.6,5.2,t)));}
            else if(e.kind==='meteor'){const ti=impactAt(e);if(t>ti){const s={small:.25,medium:.5,large:1}[e.data.size]||.4;k=Math.max(k,s*(1-smooth(0,1.4,t-ti)));}}
            else if(e.kind==='eruption')k=Math.max(k,.35*(1-smooth(0,1.6,t-.2))*smooth(0,.1,t));
            else if(e.kind==='tsunami'&&e.data.quake)k=Math.max(k,.2*(1-smooth(0,1.5,t)));});
        if(k<=.001)return {x:0,y:0};
        const a=now*.09;return {x:(Math.sin(a*1.7)+Math.sin(a*3.1)*.6)*k*5,y:(Math.cos(a*2.3)+Math.sin(a*2.9)*.5)*k*4};
    }

    // ------------------------------------------------------------ partes comuns
    function puff(ctx,x,y,r,col,a){if(a<=0||r<=0)return;ctx.globalAlpha=a;ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();}
    function glow(ctx,x,y,r,rgb,a){if(a<=0||r<=0)return;const gr=ctx.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba('+rgb+','+a+')');gr.addColorStop(.4,'rgba('+rgb+','+a*.45+')');gr.addColorStop(1,'rgba('+rgb+',0)');ctx.globalAlpha=1;ctx.fillStyle=gr;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();}
    function label(ctx,P,text,t,col){
        const a=smooth(0,.3,t)*(1-smooth(2.6,3.4,t));if(a<=0||!text)return;
        ctx.save();ctx.globalAlpha=a;ctx.font='800 11px "Exo 2","Segoe UI",sans-serif';ctx.textAlign='center';
        const y=P.y-18-t*6;ctx.lineWidth=3;ctx.strokeStyle='rgba(20,10,36,.85)';ctx.strokeText(text,P.x,y);ctx.fillStyle=col||'#fff1d6';ctx.fillText(text,P.x,y);ctx.restore();
    }

    // ------------------------------------------------------------ asteroide
    const MSIZE={small:{r:.035,ring:.22,deb:10,crater:.05},medium:{r:.055,ring:.34,deb:16,crater:.08},large:{r:.085,ring:.5,deb:26,crater:.13}};
    const impactAt=e=>e.kind==='intercept'?1.3:1.5;
    function meteorPath(e,g,t){
        // Vem de fora da tela pelo lado oposto ao impacto e mergulha até o ponto.
        const P=proj(e.u,e.v,g,0),R=rng(e.seed),ang=Math.atan2(P.ny,P.nx)+(R()-.5)*.9-Math.PI*.25,far=g.radius*2.6;
        const sx=P.x+Math.cos(ang)*far,sy=P.y+Math.sin(ang)*far-g.radius*.8;
        const k=ease(t/impactAt(e))*.97+(t/impactAt(e))*.03;
        return {x:sx+(P.x-sx)*k,y:sy+(P.y-sy)*k,dx:P.x-sx,dy:P.y-sy,P};
    }
    function drawRock(ctx,m,size,t,g){
        const S=MSIZE[size]||MSIZE.small,r=g.radius*S.r*(.7+.5*Math.min(1,t)),len=Math.hypot(m.dx,m.dy)||1,ux=m.dx/len,uy=m.dy/len;
        // Rastro de fogo.
        ctx.save();ctx.globalCompositeOperation='lighter';
        for(let i=0;i<14;i++){const k=i/14,x=m.x-ux*r*(1+k*9),y=m.y-uy*r*(1+k*9);glow(ctx,x,y,r*(2.2-k*1.4),k<.3?'255,236,170':k<.6?'255,150,70':'200,80,140',.5*(1-k));}
        glow(ctx,m.x,m.y,r*3.2,'255,200,120',.55);
        ctx.restore();
        ctx.save();ctx.translate(m.x,m.y);ctx.rotate(t*3);ctx.globalAlpha=1;ctx.fillStyle='#4a3352';ctx.strokeStyle='#1b0f30';ctx.lineWidth=Math.max(1,r*.18);
        ctx.beginPath();for(let i=0;i<7;i++){const a=i/7*TAU,q=r*(.75+.35*Math.abs(Math.sin(i*2.3+1)));i?ctx.lineTo(Math.cos(a)*q,Math.sin(a)*q):ctx.moveTo(Math.cos(a)*q,Math.sin(a)*q);}ctx.closePath();ctx.fill();ctx.stroke();
        ctx.fillStyle='#ffb36b';ctx.beginPath();ctx.arc(-ux*r*.1-r*.2,-r*.2,r*.32,0,TAU);ctx.fill();ctx.restore();
    }
    function drawMeteor(ctx,e,g,t){
        const S=MSIZE[e.data.size]||MSIZE.small,ti=impactAt(e),P=proj(e.u,e.v,g,0),R=rng(e.seed^77);
        if(t<ti){drawRock(ctx,meteorPath(e,g,t),e.data.size,t,g);return;}
        const k=t-ti,a=vis(P),r=g.radius;
        // Cratera incandescente (encurtada na superfície).
        ctx.save();clipDisk(ctx,g);local(ctx,P);
        const cr=r*S.crater,cool=1-smooth(1,22,k);
        ctx.globalAlpha=a*(1-smooth(20,24,k));ctx.fillStyle='rgba(30,14,40,.85)';ctx.beginPath();ctx.arc(0,0,cr*1.25,0,TAU);ctx.fill();
        ctx.fillStyle='rgba(70,40,80,.9)';ctx.beginPath();ctx.arc(0,0,cr,0,TAU);ctx.fill();
        if(cool>0){const gr=ctx.createRadialGradient(0,0,0,0,0,cr);gr.addColorStop(0,'rgba(255,240,180,'+cool+')');gr.addColorStop(.5,'rgba(255,120,50,'+cool*.9+')');gr.addColorStop(1,'rgba(160,40,60,0)');ctx.fillStyle=gr;ctx.beginPath();ctx.arc(0,0,cr,0,TAU);ctx.fill();}
        // Onda de choque na superfície.
        if(k<1.6){const q=ease(k/1.6);ctx.globalAlpha=a*(1-q);ctx.lineWidth=r*.025*(1-q)+1;ctx.strokeStyle='#fff1d6';ctx.beginPath();ctx.arc(0,0,r*S.ring*q,0,TAU);ctx.stroke();
            ctx.globalAlpha=a*(1-q)*.5;ctx.fillStyle='rgba(230,200,255,.35)';ctx.beginPath();ctx.arc(0,0,r*S.ring*q*.8,0,TAU);ctx.fill();}
        // Nuvem de poeira que se espalha.
        if(k<9){const q=smooth(0,9,k);for(let i=0;i<9;i++){const an=i/9*TAU+R(),d=r*S.ring*(.3+.5*q)*(.6+R()*.5);puff(ctx,Math.cos(an)*d,Math.sin(an)*d,r*S.crater*(.8+R()),'#cdb6d8',a*.35*(1-q));}}
        ctx.restore();
        // Clarão e destroços balísticos (fora do plano da superfície).
        ctx.save();ctx.globalCompositeOperation='lighter';
        if(k<.8)glow(ctx,P.x,P.y,r*S.ring*1.3*(.6+k),'255,240,210',a*(1-k/.8));
        ctx.restore();
        if(k<2.4){ctx.save();const ox=P.nx,oy=P.ny;
            for(let i=0;i<S.deb;i++){const an=R()*TAU,sp=r*(.12+R()*.35),up=r*(.1+R()*.35),x=P.x+Math.cos(an)*sp*k*P.z+ox*up*k*1.2,y=P.y+Math.sin(an)*sp*k+oy*up*k*1.2+r*.25*k*k;
                puff(ctx,x,y,Math.max(1,r*.012*(1+R())),i%3?'#ffb36b':'#5a3d6a',a*(1-k/2.4));}
            ctx.restore();}
        label(ctx,P,e.data.label,k,'#ffd6a0');
    }
    function drawIntercept(ctx,e,g,t){
        const ti=impactAt(e),m=meteorPath(e,g,Math.min(t,ti*.82)),R=rng(e.seed^5),r=g.radius;
        if(t<ti*.82){drawRock(ctx,meteorPath(e,g,t),e.data.size,t,g);}
        // Feixes das torres: dois pontos na superfície perto do alvo.
        if(t>.5&&t<ti*.9){ctx.save();ctx.globalCompositeOperation='lighter';
            for(let i=0;i<2;i++){const T=proj(((e.u+(i?.06:-.05))%1+1)%1,clamp(e.v+(i?.05:-.04),.05,.95),g,0);if(T.z<0)continue;const f=.5+.5*Math.sin(t*60+i);
                ctx.globalAlpha=.85*f;ctx.strokeStyle='#7dd3fc';ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(T.x,T.y);const cur=meteorPath(e,g,t);ctx.lineTo(cur.x,cur.y);ctx.stroke();ctx.globalAlpha=1;glow(ctx,T.x,T.y,8,'125,211,252',.8);}
            ctx.restore();}
        if(t>=ti*.82){const k=t-ti*.82;ctx.save();ctx.globalCompositeOperation='lighter';glow(ctx,m.x,m.y,r*.25*(.4+k),'180,230,255',Math.max(0,1-k/1.2));ctx.restore();
            for(let i=0;i<18;i++){const an=R()*TAU,sp=r*(.2+R()*.5);puff(ctx,m.x+Math.cos(an)*sp*k,m.y+Math.sin(an)*sp*k+r*.1*k*k,Math.max(1,r*.01*(1+R())),i%2?'#ffd6a0':'#7a5a9c',Math.max(0,1-k/2.6));}
            label(ctx,{x:m.x,y:m.y},'Interceptado!',k,'#9be7ff');}
    }

    // ------------------------------------------------------------ terremoto
    function drawQuake(ctx,e,g,t){
        const P=proj(e.u,e.v,g,0),a=vis(P),r=g.radius,R=rng(e.seed),strong=!!e.data.strong,fade=1-smooth(16,22,t);
        ctx.save();clipDisk(ctx,g);local(ctx,P);
        // Ondas sísmicas.
        for(let i=0;i<(strong?6:4);i++){const q=(t-i*.45)/1.8;if(t>5.5||q<0||q>1)continue;const rr=r*(strong?.55:.4)*ease(q);
            ctx.globalAlpha=a*(1-q)*.9;ctx.strokeStyle='rgba(27,15,48,.8)';ctx.lineWidth=Math.max(2,r*.03*(1-q));ctx.beginPath();ctx.arc(0,0,rr,0,TAU);ctx.stroke();
            ctx.strokeStyle='#ffcf8a';ctx.lineWidth=Math.max(1,r*.01*(1-q));ctx.beginPath();ctx.arc(0,0,Math.max(0,rr-r*.012),0,TAU);ctx.stroke();}
        // Afundamento no epicentro.
        ctx.globalAlpha=a*fade*.5;ctx.fillStyle='rgba(27,15,48,.6)';ctx.beginPath();ctx.arc(0,0,r*(strong?.05:.035)*ease(t/1.2),0,TAU);ctx.fill();
        // Rachaduras que se abrem.
        const n=strong?8:5,grow=ease(t/1.6);
        for(let i=0;i<n;i++){
            const L=r*(strong?.4:.26)*(.6+R()*.6)*grow;let x=0,y=0,an=i/n*TAU+R()*.6;
            ctx.beginPath();ctx.moveTo(0,0);const pts=[[0,0]];
            for(let s=1;s<=7;s++){an+=(R()-.5)*.9;x+=Math.cos(an)*L/7;y+=Math.sin(an)*L/7;pts.push([x,y]);ctx.lineTo(x,y);
                if(s===3&&R()<.6){const b=an+(R()<.5?1:-1)*(.6+R()*.5);ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(b)*L*.25,y+Math.sin(b)*L*.25);ctx.moveTo(x,y);}}
            ctx.lineJoin='round';ctx.globalAlpha=a*fade*.6;ctx.strokeStyle='#ff9a4a';ctx.lineWidth=Math.max(3,r*.028);ctx.stroke();
            ctx.globalAlpha=a*fade;ctx.strokeStyle='#1b0f30';ctx.lineWidth=Math.max(1.6,r*.014);ctx.stroke();
            // Poeira ao longo da fenda.
            if(t<7)pts.forEach(([px,py],j)=>{if(j%2)puff(ctx,px,py,r*.03*(1+smooth(0,7,t)*1.5),'#e6d6ec',a*.5*(1-smooth(1,7,t)));});
        }
        ctx.restore();
        label(ctx,P,e.data.label,t,'#ffcf8a');
    }

    // ------------------------------------------------------------ vulcão
    function plume(ctx,P,g,t,R,power,dark){
        // Coluna de cinzas na direção "para cima" do local (normal projetada).
        const r=g.radius,l0=Math.hypot(P.nx,P.ny)||1,side=Math.min(1,l0);
        let ux=P.nx/l0*side,uy=P.ny/l0*side-(1-side);const l=Math.hypot(ux,uy)||1;ux/=l;uy/=l;
        for(let i=0;i<16;i++){
            const life=((t*.55+i/16)%1),h=r*.4*power*life,sp=(R()-.5)*r*.06*life*3;
            const x=P.x+ux*h+(-uy)*sp,y=P.y+uy*h+ux*sp;
            puff(ctx,x,y,r*(.025+.06*life)*power,dark?(i%2?'#4b3654':'#5e4766'):(i%2?'#cdb6d8':'#a68fb5'),(1-life)*.75*vis(P));
        }
    }
    function drawEruption(ctx,e,g,t){
        const P=proj(e.u,e.v,g,0),a=vis(P),r=g.radius,R=rng(e.seed);
        const k=Math.min(1,(Number(e.data.strength)||60)/80);
        ctx.save();clipDisk(ctx,g);local(ctx,P);
        const pool=r*.07*(.6+k)*ease(t/3);ctx.globalAlpha=a;
        const gr=ctx.createRadialGradient(0,0,0,0,0,pool*1.6);gr.addColorStop(0,'rgba(255,236,150,.95)');gr.addColorStop(.45,'rgba(255,110,40,.85)');gr.addColorStop(1,'rgba(150,30,50,0)');ctx.fillStyle=gr;ctx.beginPath();ctx.arc(0,0,pool*1.6,0,TAU);ctx.fill();
        // Línguas de lava escorrendo.
        ctx.strokeStyle='rgba(255,120,40,.9)';ctx.lineCap='round';for(let i=0;i<5;i++){let an=R()*TAU,x=0,y=0;ctx.lineWidth=Math.max(1.5,r*.012);ctx.beginPath();ctx.moveTo(0,0);for(let s=0;s<6;s++){an+=(R()-.5)*.6;x+=Math.cos(an)*pool*.45*ease(t/4);y+=Math.sin(an)*pool*.45*ease(t/4);ctx.lineTo(x,y);}ctx.stroke();}
        ctx.restore();
        // Explosão, cinzas e bombas de lava.
        ctx.save();ctx.globalCompositeOperation='lighter';if(t<1.2)glow(ctx,P.x,P.y,r*.35*(.5+t),'255,170,80',a*(1-t/1.2));glow(ctx,P.x,P.y,r*.12,'255,120,50',a*.6*(.7+.3*Math.sin(t*9)));ctx.restore();
        plume(ctx,P,g,t,rng(e.seed^3),1.2+k*.6,true);
        const l=Math.hypot(P.nx,P.ny)||1;
        for(let i=0;i<16;i++){const tt=(t*.9+i/16)%1.6;if(t>10)break;const an=(R()-.5)*1.6,v0=r*(.25+R()*.3),ux=P.nx/l,uy=P.ny/l,side=Math.max(.3,l);
            const px=-uy,py=ux,x=P.x+(ux*side*Math.cos(an)+px*Math.sin(an))*v0*tt,y=P.y+(uy*side*Math.cos(an)+py*Math.sin(an))*v0*tt+r*.35*tt*tt;
            puff(ctx,x,y,Math.max(1.2,r*.012),'#ffb347',a*(1-tt/1.6));}
        label(ctx,P,'Erupção!',t,'#ffb36b');
    }
    // Lava ativa (persistente): o vulcão continua fumegando e brilhando.
    function drawLavaActive(ctx,pid,g,now,lava,surface){
        let s=LAVA_SITE.get(pid);
        if(!s){const tex=texOf(surface);s=volcanoSite(g,tex,rng((pid.length*7919)^0x51));LAVA_SITE.set(pid,s);}
        const P=proj(s.u,s.v,g,0),a=vis(P);if(a<=0)return;
        const t=now/1000,k=clamp((Number(lava.strength)||40)/80,.2,1),r=g.radius;
        ctx.save();clipDisk(ctx,g);local(ctx,P);
        const pool=r*.06*(.6+k),gr=ctx.createRadialGradient(0,0,0,0,0,pool*1.5);gr.addColorStop(0,'rgba(255,230,140,'+(.7+.2*Math.sin(t*3))+')');gr.addColorStop(.5,'rgba(255,100,40,.75)');gr.addColorStop(1,'rgba(150,30,50,0)');ctx.globalAlpha=a;ctx.fillStyle=gr;ctx.beginPath();ctx.arc(0,0,pool*1.5,0,TAU);ctx.fill();
        ctx.restore();
        plume(ctx,P,g,t*.7,rng(pid.length*31+7),.55+k*.5,false);
        if(Math.sin(t*1.3)>.6){ctx.save();ctx.globalCompositeOperation='lighter';glow(ctx,P.x,P.y,r*.1,'255,140,60',a*.5);ctx.restore();}
    }

    // ------------------------------------------------------------ tsunami
    function drawTsunami(ctx,e,g,t){
        const P=proj(e.u,e.v,g,0),a=vis(P),r=g.radius,R=rng(e.seed),big=e.data.strength==='gigante';
        const reach=r*(big?.42:.3);
        ctx.save();clipDisk(ctx,g);local(ctx,P);
        // Ondas concêntricas: crista branca, corpo turquesa.
        for(let i=0;i<4;i++){const q=(t-i*.55)/5.5;if(q<0||q>1)continue;const rr=reach*ease(q);
            ctx.globalAlpha=a*(1-q)*.9;ctx.strokeStyle='rgba(79,211,228,.9)';ctx.lineWidth=Math.max(2,r*.03*(1-q*.6));ctx.beginPath();ctx.arc(0,0,rr,0,TAU);ctx.stroke();
            ctx.strokeStyle='#f2fdff';ctx.lineWidth=Math.max(1,r*.01);ctx.beginPath();for(let s=0;s<=48;s++){const an=s/48*TAU,w=rr+Math.sin(an*9+t*6)*r*.006;s?ctx.lineTo(Math.cos(an)*w,Math.sin(an)*w):ctx.moveTo(Math.cos(an)*w,Math.sin(an)*w);}ctx.stroke();}
        // Inundação da costa: manchas d'água que crescem e depois baixam.
        ctx.restore();
        // Inundação da costa: a água avança terra adentro e depois baixa.
        const fl=1-smooth(15,24,t);
        if(fl>0&&e.flood&&e.flood.length){ctx.save();clipDisk(ctx,g);
            e.flood.forEach((f,i)=>{const arrive=1.6+f.d*3.2;if(t<arrive)return;const k=smooth(arrive,arrive+1.2,t)*fl,Q=proj(f.u,f.v,g,0),qa=vis(Q);if(qa<=0)return;
                ctx.save();local(ctx,Q);const rr=r*f.r*(.7+.3*k),gr=ctx.createRadialGradient(0,0,0,0,0,rr);gr.addColorStop(0,'rgba(140,235,248,'+(.9*k*qa)+')');gr.addColorStop(.6,'rgba(79,211,228,'+(.65*k*qa)+')');gr.addColorStop(1,'rgba(79,211,228,0)');
                ctx.fillStyle=gr;ctx.beginPath();ctx.arc(0,0,rr,0,TAU);ctx.fill();if(i%4===0){ctx.globalAlpha=k*qa*.9;ctx.fillStyle='#f2fdff';ctx.fillRect(-1,-rr*.5+Math.sin(t*4+i)*1.5,2,rr);}ctx.restore();});
            ctx.restore();}
        // Paredão d'água erguendo-se no início.
        if(t<3){const l=Math.hypot(P.nx,P.ny)||1;for(let i=0;i<10;i++){const q=i/10,h=r*.08*Math.sin(Math.min(1,t/3)*Math.PI)*(1-q*.5);puff(ctx,P.x+P.nx/l*h*Math.max(.3,l)+(R()-.5)*r*.08,P.y+P.ny/l*h*Math.max(.3,l)+(R()-.5)*r*.04,r*.018,'#e8fdff',a*.7*(1-t/3));}}
        label(ctx,P,e.data.label||'Tsunami!',t,'#9be7ff');
    }

    // ------------------------------------------------------------ tempestade solar
    const SUN=[-.72,-.69]; // a luz vem de cima, à esquerda (mesma do sombreamento)
    function aurora(ctx,g,t,power){
        if(power<=0)return;
        ctx.save();ctx.lineCap='round';ctx.globalCompositeOperation='lighter';
        const N=power<.5?72:150,lw=Math.max(1,g.radius*(power<.5?.014:.009));
        for(const pole of [.12,.88]){const dir=pole<.5?1:-1;
            // Brilho de base do oval auroral.
            for(let i=0;i<N;i++){
                const u=i/N,wave=Math.sin(u*TAU*3+t*.9+pole*9)*.5+Math.sin(u*TAU*7-t*1.6)*.3+Math.sin(u*TAU*13+t*2.3)*.2,vb=pole+dir*wave*.018;
                const P0=proj(u,vb,g,0);if(P0.z<.02)continue;
                const h=.05+.09*(.5+.5*Math.sin(u*TAU*5+t*1.2+pole*4))*(.6+.4*Math.sin(t*3+i*.7)),P1=proj(u,vb,g,h);
                const al=Math.min(.8,power*.55*(.35+P0.z)*(.6+.4*Math.sin(i*1.3+t*4)));
                const gr=ctx.createLinearGradient(P0.x,P0.y,P1.x,P1.y);gr.addColorStop(0,'rgba(90,255,170,'+al+')');gr.addColorStop(.5,'rgba(120,230,255,'+al*.55+')');gr.addColorStop(1,'rgba(255,110,210,0)');
                ctx.strokeStyle=gr;ctx.lineWidth=lw;ctx.beginPath();ctx.moveTo(P0.x,P0.y);ctx.lineTo(P1.x,P1.y);ctx.stroke();
            }
        }
        ctx.restore();
    }
    function drawStorm(ctx,e,g,t,shielded){
        const r=g.radius,R=rng(e.seed),fade=smooth(0,.6,t)*(1-smooth(e.dur/1000-2,e.dur/1000,t));
        ctx.save();ctx.globalCompositeOperation='lighter';
        // Vento solar: riscos de partículas vindo da estrela.
        for(let i=0;i<60;i++){
            const off=(R()-.5)*r*3.2,spd=.35+R()*.5,ph=(t*spd+R())%1,px=-SUN[1],py=SUN[0];
            const sx=g.cx+SUN[0]*r*2.6+px*off,sy=g.cy+SUN[1]*r*2.6+py*off;let x=sx-SUN[0]*r*4.2*ph,y=sy-SUN[1]*r*4.2*ph;
            const dx=x-g.cx,dy=y-g.cy,d=Math.hypot(dx,dy),lim=shielded?r*1.2:r*1.05;
            if(d<lim){if(!shielded)continue;x=g.cx+dx/d*lim;y=g.cy+dy/d*lim;} // desvio pela bolha
            ctx.globalAlpha=fade*(.25+R()*.5)*(1-Math.abs(ph-.5)*1.4);ctx.strokeStyle=i%4?'#ffd38a':'#ff8fd0';ctx.lineWidth=1.2;
            ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+SUN[0]*r*.18,y+SUN[1]*r*.18);ctx.stroke();
        }
        // Onda de choque na face iluminada.
        const bs=shielded?1.2:1.1,a0=Math.atan2(SUN[1],SUN[0]);
        ctx.globalAlpha=fade*(.5+.3*Math.sin(t*7));ctx.strokeStyle=shielded?'#9be7ff':'#ffcf8a';ctx.lineWidth=Math.max(2,r*.02);
        ctx.beginPath();ctx.arc(g.cx,g.cy,r*bs,a0-1.1,a0+1.1);ctx.stroke();
        ctx.restore();
        if(shielded){
            // Bolha do escudo com hexágonos.
            ctx.save();ctx.globalAlpha=fade*.55;ctx.strokeStyle='#9be7ff';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(g.cx,g.cy,r*1.2,0,TAU);ctx.stroke();
            ctx.beginPath();ctx.arc(g.cx,g.cy,r*1.2,0,TAU);ctx.clip();ctx.globalAlpha=fade*.18*(.6+.4*Math.sin(t*5));const hs=r*.16;
            for(let gy=-8;gy<=8;gy++)for(let gx=-8;gx<=8;gx++){const x=g.cx+gx*hs*1.5,y=g.cy+gy*hs*1.73+(gx&1?hs*.86:0);if(Math.hypot(x-g.cx,y-g.cy)<r*.96)continue;ctx.beginPath();for(let k=0;k<6;k++){const an=k/6*TAU;k?ctx.lineTo(x+Math.cos(an)*hs,y+Math.sin(an)*hs):ctx.moveTo(x+Math.cos(an)*hs,y+Math.sin(an)*hs);}ctx.closePath();ctx.stroke();}
            ctx.restore();
            label(ctx,{x:g.cx,y:g.cy-r*1.2},'Escudo ativo',t,'#9be7ff');
        }else{
            aurora(ctx,g,t,fade);
            // Faíscas na rede de energia.
            for(let i=0;i<6;i++){const P=proj(R(),.25+R()*.5,g,0);if(P.z<.2)continue;const f=Math.sin(t*23+i*5)>.7?1:0;if(f){ctx.save();ctx.globalCompositeOperation='lighter';glow(ctx,P.x,P.y,r*.05,'255,240,150',fade*.8);ctx.restore();}}
            label(ctx,{x:g.cx,y:g.cy-r*1.08},'Tempestade solar',t,'#ffd38a');
        }
    }

    // ------------------------------------------------------------ combates
    function drawSkirmish(ctx,e,g,t){
        const P=proj(e.u,e.v,g,0),a=vis(P),r=g.radius,R=rng(e.seed),nat=e.kind==='natives',kin=e.kind==='kinesis',rgb=kin?(e.data.rgb||'233,213,255'):nat?'90,220,80':'255,60,90',spread=kin&&e.data.big?.24:.14;
        const fade=1-smooth(3.5,5,t);
        if(kin){ctx.save();ctx.globalCompositeOperation='lighter';glow(ctx,P.x,P.y,r*spread*1.4*(.6+.4*Math.sin(Math.min(1,t/1.2)*Math.PI)),rgb,a*fade*.7);ctx.restore();}
        for(let i=0;i<22;i++){const off=R()*TAU,d=r*spread*R(),ph=(t*1.8+R())%1,x=P.x+Math.cos(off)*d,y=P.y+Math.sin(off)*d*Math.max(.3,P.z);
            if(ph<.35){glow(ctx,x,y,r*.045*(1+ph*2),rgb,a*fade*(1-ph/.35));puff(ctx,x,y,r*.012,'#fff6e0',a*fade*(1-ph/.35));}
            else puff(ctx,x,y-ph*r*.05,r*.02*(1+ph),'#5e4766',a*fade*(1-ph)*.55);}
        label(ctx,P,kin?e.data.label:nat?'Ataque nativo':'Emboscada!',t,kin?'rgb('+rgb+')':nat?'#b6f7a0':'#ff9fb0');
    }

    // ------------------------------------------------------------ quadro
    // g: {cx,cy,radius,rot,pitch,use3d,time,surface}
    function draw(ctx,planet,g){
        if(!ctx||!planet||!(g.radius>4))return;
        trackSpin(g.rot);
        const now=performance.now();prune(now);
        ctx.save();
        try{
            const h=planet.hazards;
            // Mundo estilhaçado ou muito consumido: a superfície do globo já não existe inteira, então
            // efeitos presos ao chão (fendas, lava, ondas, combates) ficariam flutuando no ar.
            // Nesses mundos só o tremor da câmera e um aviso acompanham o desastre.
            const dmg=g.damage||{},broken=!!(dmg.shattered||dmg.depleted||Number(dmg.stage)>=3);
            if(h&&h.lava&&!broken)drawLavaActive(ctx,planet.id,g,now,h.lava,g.surface);
            const nowGame=typeof gameNow==='function'?gameNow():Date.now();
            if(h&&Number(h.blackoutUntil)>nowGame)aurora(ctx,g,now/1000,.35);
            let slot=0;
            active(planet.id,now).forEach(e=>{
                resolve(e,g,g.surface);const t=(now-e.t0)/1000;
                if(broken&&!['meteor','intercept','storm','shield'].includes(e.kind)){if(brokenLabel(ctx,e,g,t,slot))slot++;return;}
                ctx.save();
                switch(e.kind){
                    case 'meteor':drawMeteor(ctx,e,g,t);break;
                    case 'intercept':drawIntercept(ctx,e,g,t);break;
                    case 'quake':drawQuake(ctx,e,g,t);break;
                    case 'eruption':drawEruption(ctx,e,g,t);break;
                    case 'tsunami':drawTsunami(ctx,e,g,t);break;
                    case 'storm':drawStorm(ctx,e,g,t,false);break;
                    case 'shield':drawStorm(ctx,e,g,t,true);break;
                    default:drawSkirmish(ctx,e,g,t);
                }
                ctx.restore();
            });
        }catch(err){if(!draw._warned){draw._warned=true;console.warn('DisasterFX',err);}}
        ctx.restore();
    }
    // Aviso acima do planeta (em vez de desenhar na superfície que não existe mais).
    function brokenLabel(ctx,e,g,t,slot){const txt=e.data&&e.data.label;if(!txt)return false;label(ctx,{x:g.cx,y:g.cy+g.radius*1.08+slot*22},txt,t,e.kind==='quake'?'#ffcf8a':'#fff1d6');return true;}
    function busy(pid){const n=performance.now();return EV.some(e=>e.pid===pid&&n<e.t0+e.dur);}
    function clearLava(pid){LAVA_SITE.delete(pid);}

    window.GempireDisasterFX={spawn,draw,shake,busy,clearLava,proj,_events:EV};
})();

/* =========================================================================
 * GEMPIRE · Cenários das colônias (estruturas da aristocracia)
 *
 * Cada colônia pode ter lugares para as ocasiões da Corte:
 *   ⚖️ Sala de Julgamento · 🛕 Templo · 🏟️ Arena flutuante (só em algumas,
 *   para os duelos) · 🌙 Base lunar (planetas com lua, por dentro).
 *
 * Nada aqui é um cenário fixo: o terreno é um pedaço da PRÓPRIA textura
 * procedural do planeta (a mesma do globo), recortado no ponto em que a
 * estrutura foi erguida. Elevação, mar, lava, gelo, crateras e as cores do
 * chão saem dela. A pedra da construção é a rocha daquele lugar (e o estilo
 * muda com o bioma: arenito e pirâmides no deserto, basalto com veios de lava
 * nos vulcões, gelo compactado nos mundos gelados, coral sobre o mar, cristal
 * nos mundos cristalinos, trepadeiras nos orgânicos). Os detalhes nobres
 * (estandartes, insígnias, almofadas) levam a cor da Diamante.
 *
 * A arena roda duelos de verdade (GempireModels.duel) com Gems da colônia.
 * A sala de julgamento abre o Tribunal quando há uma sessão em andamento.
 * ========================================================================= */
(function(){
    'use strict';
    const M=()=>window.GempireModels,PA=()=>window.GempirePlanetArt;
    const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
    const sm=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
    const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const hx=h=>M().hex(h),mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t],shade=(c,k)=>k>=0?mix(c,[1,1,1],k):mix(c,[0,0,0],-k);
    function rng(seed){let v=seed>>>0;return ()=>{v+=0x6D2B79F5;let t=v;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
    function strHash(s){let h=2166136261;s=String(s);for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
    function h2(x,y,s){let h=(s|0)^Math.imul(x|0,374761393)^Math.imul(y|0,668265263);h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;return (h>>>0)/4294967295;}
    function n2(x,y,s){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);const a=h2(xi,yi,s),b=h2(xi+1,yi,s),c=h2(xi,yi+1,s),d=h2(xi+1,yi+1,s);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;}
    function fbm2(x,y,s,o){let a=.5,f=1,t=0,n=0;for(let i=0;i<o;i++){t+=a*n2(x*f,y*f,s+i*101);n+=a;a*=.5;f*=2.03;}return t/n;}

    // ------------------------------------------------------------ quais lugares cada colônia tem
    const KINDS={
        tribunal:{n:'Sala de Julgamento',ic:'⚖️',d:'Onde a aristocracia julga as suas: bancada das Diamantes, púlpitos das Zircônias e o círculo da ré.'},
        temple:{n:'Templo',ic:'🛕',d:'Santuário em honra à Diamante, erguido no ponto mais alto da região.'},
        arena:{n:'Arena Flutuante',ic:'🏟️',d:'Coliseu suspenso por cristais antigravidade, palco dos duelos da colônia.'},
        lunar:{n:'Base Lunar',ic:'🌙',d:'Posto avançado pressurizado na lua, com o planeta pairando no céu.'},
        tower_sea:{n:'Torre do Mar',ic:'🌊',d:'Torre sagrada das Gems da água: a água sobe em espiral e repousa num orbe no alto.'},
        tower_celest:{n:'Torre Celeste',ic:'✨',d:'Agulha sagrada das Gems que leem as estrelas, cercada de anéis que giram como órbitas.'},
        tower_incand:{n:'Torre Incandescente',ic:'🔥',d:'Torre sagrada das Gems do fogo e da forja: um braseiro eterno coroa os seus andares de brasa.'},
        tower_sky:{n:'Torre dos Céus',ic:'☁️',d:'Torre sagrada das Gems que voam: o topo flutua sozinho, acima das nuvens que a rodeiam.'},
        kindergarten:{n:'Jardim de Infância',ic:'🕳️',d:'Ravina drenada pelos Injetores: cada buraco na parede tem a forma da Gem que saiu dali.'}};
    const ORDER=['kindergarten','tribunal','temple','arena','lunar','tower_sea','tower_celest','tower_incand','tower_sky'];
    // As torres são da religião Gem (sem efeito no jogo): cada uma surge onde vivem as Gems a que é dedicada.
    const TOWER_GEMS={tower_sea:['lapis','aquamarine'],tower_celest:['sapphire','zircon','pearl'],tower_incand:['ruby','jasper','topaz','bismuth'],tower_sky:['nephrite','peridot','emerald']};
    const GEM_PL={lapis:'Lápis-lazúli',aquamarine:'Águas-marinhas',sapphire:'Safiras',zircon:'Zircônias',pearl:'Pérolas',ruby:'Rubis',jasper:'Jaspes',topaz:'Topázios',bismuth:'Bismutos',nephrite:'Nefritas',peridot:'Peridotos',emerald:'Esmeraldas'};
    const censusOf=pid=>{try{return getPlanetCensus(pid)||{};}catch(e){return {};}};
    // Todas as estruturas são projetadas pelas Morganitas: sem nenhuma no Império, nada é construído.
    let MG={t:0,n:0};
    function morganites(){const now=Date.now();if(now-MG.t<2500)return MG.n;let n=0;try{Object.keys(PLANETS).forEach(id=>{n+=Number(censusOf(id).morganite)||0;});}catch(e){}MG={t:now,n};return n;}
    function towersOf(pid){const cz=censusOf(pid);return Object.keys(TOWER_GEMS).filter(k=>TOWER_GEMS[k].some(g=>(Number(cz[g])||0)>0));}
    const planetOf=pid=>{try{return PLANETS[pid]||null;}catch(e){return null;}};
    const colonized=p=>!!p&&(p.id==='homeworld'||!!p.colonized);
    const hasArena=p=>colonized(p)&&strHash(p.id+':arena')%100<45;// "algumas colônias"
    const moonsOf=p=>Array.isArray(p&&p.moons)?p.moons:[];
    // O Jardim de Infância é obra dos Injetores (não das Morganitas): existe onde há ao menos um Injetor.
    function list(pid){const p=planetOf(pid);if(!colonized(p))return [];const L=[];if(injectorsOf(pid)>0)L.push('kindergarten');if(!morganites())return L;L.push('tribunal','temple');if(hasArena(p))L.push('arena');if(moonsOf(p).length)L.push('lunar');return L.concat(towersOf(pid));}

    // ------------------------------------------------------------ ambiente: um pedaço da textura do planeta
    const LOOK_STONE={rocky:'rocha lilás',desert:'arenito',crystalline:'cristal bruto',icy:'gelo compactado',volcanic:'basalto',organic:'calcário tomado por trepadeiras',oceanic:'coral branco',exotic:'quartzo rosado'};
    function rulerHex(p){try{const id=state.activeDiamondColonyOwnerId,m=id&&(state.matriarchs||[]).find(x=>String(x.id)===String(id));if(m&&m.colorHex)return m.colorHex;return (state.firstDiamond&&state.firstDiamond.colorHex)||'#e2e8f0';}catch(e){return '#e2e8f0';}}
    function pickSite(tex,kind,fluid,seed){
        const W=tex.W,H=tex.H,R=rng(seed),at=(x,y)=>clamp(y,0,H-1)*W+((x%W)+W)%W,isF=i=>!!fluid&&!tex.land[i];let best=null,bs=-1e9;
        for(let k=0;k<600;k++){const x=Math.floor(R()*W),y=Math.floor(H*(.22+R()*.56)),i=at(x,y);if(isF(i)&&kind!=='arena')continue;
            let fl=0,ln=0,ev=0,ev2=0,n=0,core=true;
            for(let dy=-5;dy<=5;dy++)for(let dx=-5;dx<=5;dx++){const j=at(x+dx,y+dy);n++;if(isF(j)){fl++;if(Math.abs(dx)<=2&&Math.abs(dy)<=2)core=false;}else{ln++;const e=tex.elev[j];ev+=e;ev2+=e*e;}}
            const mean=ev/Math.max(1,ln),vr=Math.max(0,ev2/Math.max(1,ln)-mean*mean),coast=fl>0&&fl<n*.55;
            let s=R()*.4;
            if(kind==='temple'||/^tower_(celest|incand|sky)/.test(kind))s+=mean*1.4-vr*.4+(core?2:-6)+(coast?.4:0);
            else if(kind==='arena')s+=(coast?1.6:0)+(tex.mark&&tex.mark[i]===4?1:0);
            else s+=-vr*2.2+(core?2:-6)+(coast?(kind==='tower_sea'?3:.7):0)+(tex.mark&&tex.mark[i]===5?.6:0);
            if(s>bs){bs=s;best={x,y,coast,mean};}}
        return best||{x:0,y:H>>1,coast:false,mean:0};
    }
    function sampler(E){const t=E.tex,W=t.W,H=t.H,fl=E.fluid;
        return (fx,fy)=>{fy=clamp(fy,0,H-1.001);const x0=Math.floor(fx),y0=Math.floor(fy),ax=fx-x0,ay=fy-y0;let r=0,g=0,b=0,e=0,f=0,em=0;
            const W4=[[0,0,(1-ax)*(1-ay)],[1,0,ax*(1-ay)],[0,1,(1-ax)*ay],[1,1,ax*ay]];
            for(const [dx,dy,w] of W4){const x=((x0+dx)%W+W)%W,y=Math.min(H-1,y0+dy),i=y*W+x,o=i*4;r+=t.rgba[o]*w;g+=t.rgba[o+1]*w;b+=t.rgba[o+2]*w;e+=t.elev[i]*w;f+=(fl&&!t.land[i]?1:0)*w;em+=(t.flags[i]===2&&t.land[i]?1:0)*w;}
            return {c:[r/255,g/255,b/255],e,f,em};};}
    function envOf(pid,kind){
        const p=planetOf(pid);if(!p)return null;const moon=kind==='lunar';let surf;
        try{surf=moon?getMoonArtSurface(p,0,moonsOf(p)[0]):getPlanetArtSurface(p);}catch(e){return null;}
        const tex=PA().texture(surf),st=tex.style,B=tex.biome,look=moon?'moon':st.look;
        const fluid=!surf.waterKind||surf.waterKind==='none'?null:(surf.waterKind==='lava'||st.look==='volcanic')?'lava':surf.waterKind==='ice'?'ice':'water';
        const seed=strHash(pid+':'+kind),site=pickSite(tex,kind,fluid,seed);
        const E={p,pid,kind,surf,tex,st,B,look,moon,fluid,seed,site,relief:st.relief};
        // cor média da terra em volta do local: é dela que sai a pedra das construções
        const smp=sampler(E);let acc=[0,0,0],n=0;for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const s=smp(site.x+dx,site.y+dy);if(s.f<.2){acc=acc.map((v,k)=>v+s.c[k]);n++;}}
        E.siteCol=n?acc.map(v=>v/n):hx(B.land[2]);E.ruler=hx(rulerHex(p));E.mat=matOf(E);
        const atmo=hx((p.colors&&p.colors.atmosphere)||'#8b7bd8'),L=hx(B.light||'#ffffff'),sh=hx(B.shadow||'#2a1650');
        if(moon){E.sky={zen:[.02,.015,.05],hor:mix([.06,.04,.12],hx(B.shadow),.3),stars:true};E.key=[1,.97,.92];E.fogD=.0022;}
        else{E.sky={zen:mix(mix(atmo,sh,.45),[.1,.14,.32],.15),hor:mix(mix(atmo,L,.55),E.siteCol,.12),stars:false};E.key=mix(L,[1,1,1],.35);E.fogD=.0042;}
        E.fog=E.sky.hor;E.amb1=mix(E.sky.hor,E.sky.zen,.4).map(v=>v*.62+.08);E.amb0=E.siteCol.map(v=>v*.42+.05);
        if(look==='volcanic'){E.amb0=mix(E.amb0,[.5,.18,.08],.35);}
        return E;
    }
    function matOf(E){
        const B=E.B,look=E.look,L=hx(B.light||'#ffffff'),cl=hx(B.cliff),ink=hx(B.ink),cr=(B.crystal||['#ffffff','#cccccc','#999999']).map(hx);
        let base=mix(mix(E.siteCol,cl,.35),L,.14);const m={look,col:'round',roof:'spire',cap:null,seam:null,vines:false,glow:cr[1],glow2:cr[2],glow0:cr[0],accent:E.ruler,ink,ice:false};
        if(look==='icy'){base=mix(hx('#d6eafc'),E.siteCol,.14);m.col='ice';m.roof='dome';m.cap=hx('#ffffff');m.ice=true;}
        else if(look==='volcanic'){base=mix(hx('#3b2c4a'),E.siteCol,.18);m.seam=hx('#ff7a2a');m.col='square';m.roof='pyramid';}
        else if(look==='desert'){base=mix(hx('#e2b48a'),E.siteCol,.35);m.roof='pyramid';}
        else if(look==='crystalline'){m.col='crystal';m.roof='spire';}
        else if(look==='organic'){base=mix(base,hx('#ddd2bd'),.45);m.vines=true;m.cap=mix(hx(B.land[1]),hx(B.land[2]),.5);m.roof='dome';}
        else if(look==='oceanic'){base=mix(hx('#efe6d6'),E.siteCol,.14);m.col='coral';m.roof='dome';}
        else if(look==='exotic'){base=mix(base,hx('#f2d6ec'),.4);m.col='crystal';m.roof='dome';}
        else if(look==='moon'){base=mix(hx('#c9cfdb'),E.siteCol,.22);m.col='square';m.roof='dome';}
        m.stone=base;m.stone2=shade(base,-.2);m.trim=mix(base,L,.45);m.dark=mix(base,ink,.55);m.floor=mix(shade(base,-.08),cr[2],.12);m.floor2=shade(m.floor,-.14);
        m.roofC=look==='volcanic'?hx('#2a1f36'):mix(m.stone2,E.ruler,.22);m.cloth=E.ruler;m.cloth2=shade(E.ruler,-.35);m.gold=mix(hx('#f5d27a'),E.ruler,.25);
        return m;
    }

    // ------------------------------------------------------------ geometria
    function raw(){const d=[];return {data:d,v(p,n,c,e){d.push(p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2],e||0);}};}
    // caixa girada no eixo y, centrada em (cx,cy,cz)
    function obox(mb,cx,cy,cz,hx_,hy,hz,yaw,col,e,top){const c=Math.cos(yaw),s=Math.sin(yaw),P=(x,y,z)=>[cx+x*c+z*s,cy+y,cz-x*s+z*c];
        const A=P(-hx_,-hy,-hz),B=P(hx_,-hy,-hz),C=P(hx_,-hy,hz),D=P(-hx_,-hy,hz),E=P(-hx_,hy,-hz),F=P(hx_,hy,-hz),G=P(hx_,hy,hz),H=P(-hx_,hy,hz);
        mb.quad(E,H,G,F,top||col,e);mb.quad(A,B,C,D,col,e);mb.quad(D,C,G,H,col,e);mb.quad(B,A,E,F,col,e);mb.quad(A,D,H,E,col,e);mb.quad(C,B,F,G,col,e);}
    // placa entre dois pontos do chão (x,z), de y0 a y1, com espessura t
    function slab(mb,p0,p1,y0,y1,t,col,e,top){const dx=p1[0]-p0[0],dz=p1[1]-p0[1],L=Math.hypot(dx,dz)||1e-6;obox(mb,(p0[0]+p1[0])/2,(y0+y1)/2,(p0[1]+p1[1])/2,L/2,(y1-y0)/2,t/2,Math.atan2(-dz,dx),col,e,top);}
    function cyl(mb,x,y0,z,r0,r1,h,n,col,e,o){mb.prism(x,y0,z,r0,r1,h,n,col,e,o);}
    function dome(mb,cx,cy,cz,r,ry,col,n,m,e,col2,glassFrom){for(let j=0;j<m;j++){const a0=j/m*Math.PI/2,a1=(j+1)/m*Math.PI/2;for(let i=0;i<n;i++){const b0=i/n*TAU,b1=(i+1)/n*TAU,P=(a,b)=>[cx+Math.cos(b)*Math.cos(a)*r,cy+Math.sin(a)*ry,cz+Math.sin(b)*Math.cos(a)*r];
        const c=col2&&(i+j)%2?col2:col;if(Math.cos(a1)<1e-4)mb.tri(P(a0,b0),P(a0,b1),P(a1,b0),c,e);else mb.quad(P(a0,b0),P(a0,b1),P(a1,b1),P(a1,b0),c,e);}}}
    // parede com arco (opção de vão) entre p0 e p1, de y0 a y1
    function archWall(mb,p0,p1,y0,y1,t,col,trim,o){o=o||{};const dx=p1[0]-p0[0],dz=p1[1]-p0[1],L=Math.hypot(dx,dz),pw=o.pier!=null?o.pier:.2,spring=y0+(y1-y0)*(o.spring||.55);
        const at=u=>[p0[0]+dx*u,p0[1]+dz*u],half=(1-2*pw)/2,R=half*L,crown=Math.min(y1-(y1-y0)*.08,spring+R);
        slab(mb,at(0),at(pw),y0,y1,t,col,0);slab(mb,at(1-pw),at(1),y0,y1,t,col,0);
        const K=7;for(let k=0;k<K;k++){const u0=pw+k/K*(1-2*pw),u1=pw+(k+1)/K*(1-2*pw),um=(u0+u1)/2,xx=(um-.5)/half,yb=spring+Math.sqrt(Math.max(0,1-xx*xx))*(crown-spring);slab(mb,at(u0),at(u1),yb,y1,t,col,0);
            if(trim){const yt=Math.max(yb-.18,y0);slab(mb,at(u0),at(u1),yt,yb,t*1.08,trim,0);}}
        if(o.fill)slab(mb,at(pw),at(1-pw),y0,y0+.05,t,col,0);}
    function stepsTo(mb,cx,cz,yaw,w,n,rise,run,y0,col,top){// degraus que sobem de y0 até y0+n*rise, avançando no sentido de yaw
        const c=Math.cos(yaw),s=Math.sin(yaw);for(let k=0;k<n;k++){const d=-(n-k)*run+run/2;obox(mb,cx+d*s,y0+(k+1)*rise/2,cz+d*c,w/2,(k+1)*rise/2,run/2,yaw,col,0,top);}}
    function diamondSign(mb,x,y,z,yaw,w,h,col,e,back){const c=Math.cos(yaw),s=Math.sin(yaw),P=(u,v)=>[x+u*c,y+v,z-u*s];const T=P(0,h),Bt=P(0,-h),Lf=P(-w,0),Rt=P(w,0),C=P(0,0);
        mb.tri(C,T,Rt,col,e);mb.tri(C,Rt,Bt,shade(col,-.15),e);mb.tri(C,Bt,Lf,col,e);mb.tri(C,Lf,T,shade(col,.15),e);if(back)obox(mb,x,y,z,w*.08,h*1.08,.06,yaw,back,0);}
    function column(mb,m,x,y0,z,r,h,o){o=o||{};const sd=o.seed||0,R=rng(strHash('col'+x.toFixed(1)+z.toFixed(1)+sd));
        mb.box(x-r*1.35,y0,z-r*1.35,x+r*1.35,y0+r*.6,z+r*1.35,m.stone2,0,{col2:m.trim});const ys=y0+r*.6,hs=h-r*1.35;
        if(m.col==='crystal'){cyl(mb,x,ys,z,r*.9,r*.8,hs,6,mix(m.glow,m.stone,.35),.22,{col2:mix(m.glow2,m.stone,.3)});}
        else if(m.col==='ice'){cyl(mb,x,ys,z,r*.92,r*.82,hs,6,mix(m.stone,[1,1,1],.25),.06,{col2:m.stone});}
        else if(m.col==='coral'){const K=6;for(let k=0;k<K;k++){const rr=r*(k%2?.82:.95)*(.95+R()*.1);cyl(mb,x,ys+k*hs/K,z,rr,r*(k%2?.95:.82),hs/K,9,k%2?m.stone:m.trim,0,{rot:R()});}}
        else if(m.col==='square'){mb.box(x-r*.82,ys,z-r*.82,x+r*.82,ys+hs,z+r*.82,m.stone,0,{col2:m.stone2});if(m.seam){mb.box(x-r*.84,ys+hs*.1,z-.06,x+r*.84,ys+hs*.9,z+.06,m.seam,.95);mb.box(x-.06,ys+hs*.1,z-r*.84,x+.06,ys+hs*.9,z+r*.84,m.seam,.95);}}
        else cyl(mb,x,ys,z,r*.9,r*.78,hs,14,m.stone,0,{col2:shade(m.stone,-.07)});
        const yc=y0+h-r*.75;mb.box(x-r*1.3,yc,z-r*1.3,x+r*1.3,y0+h,z+r*1.3,m.trim,0);cyl(mb,x,yc-.22,z,r*.95,r*.95,.22,12,m.accent,.2);
        if(m.cap)mb.box(x-r*1.36,y0+h,z-r*1.36,x+r*1.36,y0+h+.12,z+r*1.36,m.cap,0);
        if(m.vines&&!o.noVine){const lv=shade(m.cap||[.3,.6,.3],-.15);for(let k=0;k<6;k++){const a=R()*TAU,yy=ys+R()*hs;obox(mb,x+Math.cos(a)*r*.9,yy,z+Math.sin(a)*r*.9,.28,.32+R()*.5,.28,a,k%2?lv:m.cap,0);}}
        if(m.ice&&!o.noIce)for(let k=0;k<5;k++){const a=k/5*TAU+R();mb.crystal(x+Math.cos(a)*r*1.15,yc,z+Math.sin(a)*r*1.15,.09,0,.4+R()*.6,4,[.9,.97,1],.1);}
    }
    // figurinhas de plateia (baratas: dezenas de triângulos cada)
    function pawn(mb,x,y,z,yaw,col,s){s=s||1;const sk=mix(col,[1,1,1],.35);cyl(mb,x,y,z,.3*s,.2*s,.75*s,6,shade(col,-.12),0,{rot:yaw,col2:col});mb.crystal(x,y+.95*s,z,.16*s,.16*s,.14*s,5,sk,0,{rot:yaw});mb.box(x-.36*s,y+.55*s,z-.08*s,x+.36*s,y+.68*s,z+.08*s,col,0);}
    function crowdCols(pid){let cz={};try{cz=getPlanetCensus(pid)||{};}catch(e){}const L=[];Object.entries(cz).forEach(([k,n])=>{n=Number(n)||0;if(n<=0||k==='prime'||k==='offcolor')return;let c='#cbd5e1';try{c=(FOUNDING_GEM_DATA[k]&&FOUNDING_GEM_DATA[k].color)||c;}catch(e){}L.push([hx(c),Math.sqrt(n)]);});
        if(!L.length)L.push([hx('#f472b6'),1],[hx('#60a5fa'),1],[hx('#facc15'),1],[hx('#c084fc'),1]);const T=L.reduce((a,b)=>a+b[1],0);return R=>{let u=R()*T;for(const [c,w] of L){u-=w;if(u<=0)return c;}return L[0][0];};}

    // ------------------------------------------------------------ terreno a partir da textura
    function buildTerrain(E,o){
        const N=o.N||128,S=o.size||520,P=o.patch||34,Y=o.y||0,smp=sampler(E),seed=E.seed,look=E.look,n1=N+1;
        const hs=o.hs!=null?o.hs:4.6,hill=o.hill!=null?o.hill:(E.relief&&E.relief.has('plains')&&E.relief.size===1?4:10);
        const HH=new Float32Array(n1*n1),C=new Array(n1*n1),EM=new Float32Array(n1*n1),F=new Float32Array(n1*n1);
        const rawH=(i,j)=>{const u=i/N-.5,v=j/N-.5,x=u*S,z=v*S,s=smp(E.site.x+u*P,E.site.y+v*P);
            let h=1.4+s.e*hs+(fbm2(x*.012+50,z*.012,seed,4)-.45)*hill+(fbm2(x*.07,z*.07,seed+7,2)-.5)*1.4;
            if(look==='desert')h+=Math.sin(x*.09+z*.035+fbm2(x*.02,z*.02,seed+9,2)*7)*.9;
            if(s.f>.01)h=h+(-4-h)*sm(0,.55,s.f);else h=Math.max(h,.55);
            return {x,z,h,s};};
        let padH=0;if(o.padR){const c=rawH(N/2,N/2);padH=Math.max(1.4,c.h);if(c.s.f>.3)padH=1.4;}
        let anyF=false;
        for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const r=rawH(i,j),k=j*n1+i;let h=r.h;
            if(o.padR){const d=Math.hypot(r.x,r.z),t=sm(o.padR,o.padR2||o.padR*1.8,d);h=padH+(h-padH)*t;if(t<1)F[k]=r.s.f*t;else F[k]=r.s.f;}else F[k]=r.s.f;
            if(o.carve){h=o.carve(r.x,r.z,h);if(h<0)F[k]=0;}
            if(F[k]>.05)anyF=true;
            const nz=.9+.2*fbm2(r.x*.11,r.z*.11,seed+3,2);HH[k]=h+Y;C[k]=r.s.c.map(v=>v*nz);if(o.tint)C[k]=o.tint(r.x,r.z,C[k]);EM[k]=r.s.f<.3?r.s.em*.75:0;}
        const R=raw(),pos=(i,j)=>[(i/N-.5)*S,HH[j*n1+i],(j/N-.5)*S],nrm=(i,j)=>{const a=HH[j*n1+Math.max(0,i-1)],b=HH[j*n1+Math.min(N,i+1)],c=HH[Math.max(0,j-1)*n1+i],d=HH[Math.min(N,j+1)*n1+i],cs=S/N*2;const n=[a-b,cs,c-d],l=Math.hypot(...n);return n.map(v=>v/l);};
        for(let j=0;j<N;j++)for(let i=0;i<N;i++){const Q=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]];const V=Q.map(([a,b])=>({p:pos(a,b),n:nrm(a,b),c:C[b*n1+a],e:EM[b*n1+a]}));
            for(const t of [[0,2,1],[0,3,2]])for(const q of t)R.v(V[q].p,V[q].n,V[q].c,V[q].e);}
        const heightAt=(x,z)=>{const fi=clamp((x/S+.5)*N,0,N-1e-3),fj=clamp((z/S+.5)*N,0,N-1e-3),i=Math.floor(fi),j=Math.floor(fj),a=fi-i,b=fj-j,g=(ii,jj)=>HH[jj*n1+ii];return g(i,j)*(1-a)*(1-b)+g(i+1,j)*a*(1-b)+g(i,j+1)*(1-a)*b+g(i+1,j+1)*a*b;};
        const fluidAt=(x,z)=>{const i=Math.round(clamp((x/S+.5)*N,0,N)),j=Math.round(clamp((z/S+.5)*N,0,N));return F[j*n1+i];};
        return {data:R.data,heightAt,fluidAt,padY:padH+Y,Y,S,anyF};
    }
    function fluidMesh(E,T,skip){if(!E.fluid||!T.anyF)return null;const mb=M().mesh(),S=T.S,Y=T.Y,B=E.B,K=E.fluid==='water'?96:48;
        for(let j=0;j<K;j++)for(let i=0;i<K;i++){const x0=(i/K-.5)*S,x1=((i+1)/K-.5)*S,z0=(j/K-.5)*S,z1=((j+1)/K-.5)*S;let c,e=0;
            if(E.fluid==='lava'){const t=fbm2(x0*.05,z0*.05,E.seed+5,3);c=mix(hx('#ff5a22'),hx('#ffd86a'),sm(.35,.75,t));e=.9;}
            else if(E.fluid==='ice'){c=mix(hx('#eaf6ff'),hx(B.shallow),.25+fbm2(x0*.03,z0*.03,E.seed+5,2)*.3);}
            else{const xm=(x0+x1)/2,zm=(z0+z1)/2,dp=Math.max(0,Y-T.heightAt(xm,zm)),sh=hx(B.shallow),md=hx(B.mid||B.shallow),dk=mix(md,[.04,.06,.2],.45),n=fbm2(x0*.03,z0*.03,E.seed+5,2);
                // a profundidade manda na cor: raso claro e turquesa, fundo saturado e escuro; borda com espuma clara
                c=dp<.7?mix([.92,.97,1],sh,sm(0,.7,dp)):mix(mix(sh,md,sm(.7,6,dp)),dk,sm(6,22,dp));c=mix(c,shade(c,.06),n*.5);}
            if(skip&&skip((x0+x1)/2,(z0+z1)/2))continue;mb.quad([x0,Y,z0],[x1,Y,z0],[x1,Y,z1],[x0,Y,z1],c,e);}
        return {data:mb.data,alpha:E.fluid==='water'?.72:1};}
    function scatter(mb,E,T,o){const R=rng(E.seed^0x5151),m=E.mat,B=E.B,look=E.look,cr=(B.crystal||['#fff','#ccc','#999']).map(hx),n=o.n||170,avoid=o.avoid||40,lim=T.S*.46;
        for(let k=0,t=0;k<n&&t<n*8;t++){const x=(R()*2-1)*lim,z=(R()*2-1)*lim;if(Math.hypot(x,z)<avoid)continue;if(o.skip&&o.skip(x,z))continue;if(T.fluidAt(x,z)>.15)continue;const y=T.heightAt(x,z)-.2;k++;const s=.7+R()*1.1,r=R();
            if(look==='organic'||(look==='oceanic'&&r<.7)){const tr=hx('#6b4b3a'),lf=mix(hx(B.land[1]),hx(B.land[2]),R()),fl=R()<.3;cyl(mb,x,y,z,.35*s,.25*s,3.2*s,5,tr,0);const top=y+3*s;cyl(mb,x,top,z,.4*s,2.3*s,1.3*s,7,shade(lf,-.1),0,{cap:false,rot:R()});cyl(mb,x,top+1.3*s,z,2.3*s,0,2.2*s,7,lf,0,{rot:R(),bottom:false});if(fl)for(let q=0;q<3;q++)mb.crystal(x+(R()-.5)*3*s,top+1.5*s+R()*1.5*s,z+(R()-.5)*3*s,.25*s,.2*s,.2*s,4,hx(B.crystal[0]),.25);}
            else if(look==='icy'){for(let q=0;q<3;q++)mb.crystal(x+(R()-.5)*2.5,y,z+(R()-.5)*2.5,.4*s,2+R()*3*s,.2,5,q%2?[.93,.98,1]:hx('#a9d8ff'),.08,{tx:(R()-.5)*.3,tz:(R()-.5)*.3,rot:R()});}
            else if(look==='volcanic'){cyl(mb,x,y,z,.9*s,.3*s,(2+R()*4)*s,6,hx('#2a1f36'),0,{rot:R(),col2:hx('#3b2c4a')});if(R()<.35)mb.crystal(x,y+.2,z,.3*s,.5*s,0,5,hx('#ff8a3d'),.9);}
            else if(look==='desert'){cyl(mb,x,y,z,1.2*s,.8*s,(1.5+R()*3.5)*s,7,mix(m.stone,hx(B.cliff),.4),0,{rot:R(),col2:m.stone2});}
            else{if(r<.55){const cc=cr[Math.floor(R()*3)];for(let q=0;q<4;q++)mb.crystal(x+(R()-.5)*2.2,y,z+(R()-.5)*2.2,.3*s,(1.2+R()*2.8)*s,.2,6,cc,.3,{tx:(R()-.5)*.5,tz:(R()-.5)*.5,rot:R(),col2:shade(cc,-.15)});}
                else cyl(mb,x,y,z,(1+R())*s,.5*s,(1+R()*1.6)*s,5,mix(hx(B.cliff),m.stone,.4),0,{rot:R()});}}}
    function mountains(mb,E,T,o){const R=rng(E.seed^0x77),B=E.B,rel=E.relief||new Set(),look=E.look;o=o||{};const snow=!['desert','volcanic','moon'].includes(look);const Y=T.Y;
        const lo=hx(B.cliffDark||B.cliff),mid=hx(B.cliff),hi=hx(B.land[3]||B.land[2]),sn=look==='icy'?[1,1,1]:hx(B.cap||'#f4f6ff');
        const peak=(x,z,r,h,volc)=>{const n=9,rot=R()*TAU,rings=[[r,0],[r*.62,h*.42],[r*.3,h*.78]],J=[];for(let q=0;q<3;q++){J.push([]);for(let i=0;i<n;i++){const a=rot+i/n*TAU,jr=1+(R()-.5)*.35;J[q].push([x+Math.cos(a)*rings[q][0]*jr,Y+rings[q][1]+(q?(R()-.5)*h*.06:-4),z+Math.sin(a)*rings[q][0]*jr]);}}
            const top=volc?null:[x+(R()-.5)*r*.15,Y+h,z+(R()-.5)*r*.15],colAt=q=>q===0?lo:q===1?mid:(snow&&!volc?sn:hi);
            for(let q=0;q<2;q++)for(let i=0;i<n;i++){const a=J[q][i],b=J[q][(i+1)%n],c=J[q+1][(i+1)%n],d=J[q+1][i];mb.quad(a,b,c,d,mix(colAt(q),colAt(q+1),.3+R()*.2),0);}
            for(let i=0;i<n;i++){const a=J[2][i],b=J[2][(i+1)%n];if(top)mb.tri(a,b,top,colAt(2),0);else{const cc=[x,Y+h*.74,z];mb.tri(a,b,cc,hx('#ffb347'),1);}}};
        const cnt=o.n||(rel.has('mountains')?16:rel.has('plateau')||rel.has('canyons')?9:5);
        for(let k=0;k<cnt;k++){const a=k/cnt*TAU+R()*.3,d=T.S*(.42+R()*.18),x=Math.cos(a)*d,z=Math.sin(a)*d;
            if(rel.has('plateau')&&!rel.has('mountains')&&R()<.6){const r=30+R()*40,h=18+R()*24;cyl(mb,x,Y-4,z,r,r*.82,h+4,10,mix(mid,hi,.4),0,{rot:R(),col2:mix(lo,mid,.5)});continue;}
            peak(x,z,40+R()*45,(rel.has('mountains')?60:30)+R()*55,false);}
        if(rel.has('volcanoes')||look==='volcanic'){for(let k=0;k<2;k++){const a=R()*TAU,d=T.S*(.4+R()*.12);peak(Math.cos(a)*d,Math.sin(a)*d,70,70+R()*30,true);}}
        if(rel.has('craters')||E.moon)for(let k=0;k<(E.moon?9:4);k++){const a=R()*TAU,d=T.S*(.18+R()*.3),cx=Math.cos(a)*d,cz=Math.sin(a)*d,r=10+R()*22;if(Math.hypot(cx,cz)<(o.avoid||50)+r)continue;const n=16;
            for(let i=0;i<n;i++){const a0=i/n*TAU,a1=(i+1)/n*TAU,y0=T.heightAt(cx+Math.cos(a0)*r,cz+Math.sin(a0)*r),y1=T.heightAt(cx+Math.cos(a1)*r,cz+Math.sin(a1)*r);
                const P=(aa,rr,yy)=>[cx+Math.cos(aa)*rr,yy,cz+Math.sin(aa)*rr];mb.quad(P(a0,r*.82,y0-.5),P(a1,r*.82,y1-.5),P(a1,r,y1+r*.12),P(a0,r,y0+r*.12),mix(mid,hi,.5),0);mb.quad(P(a0,r,y0+r*.12),P(a1,r,y1+r*.12),P(a1,r*1.25,y1-.5),P(a0,r*1.25,y0-.5),mix(lo,mid,.5),0);}}
    }
    function skyMesh(E){const R=raw(),S=E.sky,n=24,m=12,RR=1600;
        for(let j=-2;j<m;j++){const a0=j/m*Math.PI/2,a1=(j+1)/m*Math.PI/2;for(let i=0;i<n;i++){const b0=i/n*TAU,b1=(i+1)/n*TAU,P=(a,b)=>[Math.cos(b)*Math.cos(a)*RR,Math.sin(a)*RR,Math.sin(b)*Math.cos(a)*RR],C=a=>a<0?S.hor:mix(S.hor,S.zen,Math.pow(Math.sin(a),.6));
            const q=[[a0,b0],[a0,b1],[a1,b1],[a1,b0]];for(const t of [[0,1,2],[0,2,3]])for(const k of t){const [a,b]=q[k];R.v(P(a,b),[0,1,0],C(a),2);}}}
        const sun=E.sunDir,Lc=mix(E.key,[1,1,1],.5);if(sun){const c=sun.map(v=>v*1500),u=norm(cross(sun,[0,1,0.001])),v=cross(u,sun),r=E.moon?38:60;for(let i=0;i<20;i++){const a0=i/20*TAU,a1=(i+1)/20*TAU,P=a=>[c[0]+(u[0]*Math.cos(a)+v[0]*Math.sin(a))*r,c[1]+(u[1]*Math.cos(a)+v[1]*Math.sin(a))*r,c[2]+(u[2]*Math.cos(a)+v[2]*Math.sin(a))*r];R.v(c,[0,1,0],Lc,2);R.v(P(a0),[0,1,0],Lc,2);R.v(P(a1),[0,1,0],Lc,2);}}
        if(S.stars){const Rn=rng(E.seed^0x99);for(let k=0;k<700;k++){const a=Math.asin(Rn()*.98),b=Rn()*TAU,d=[Math.cos(b)*Math.cos(a),Math.sin(a),Math.sin(b)*Math.cos(a)],c=d.map(x=>x*1500),s=1.2+Rn()*2.6,u=norm(cross(d,[0,1,.001])),v=cross(u,d),w=.55+Rn()*.45,col=[w,w,w*(.9+Rn()*.1)];
            R.v([c[0]+u[0]*s,c[1]+u[1]*s,c[2]+u[2]*s],[0,1,0],col,2);R.v([c[0]+v[0]*s,c[1]+v[1]*s,c[2]+v[2]*s],[0,1,0],col,2);R.v([c[0]-u[0]*s,c[1]-u[1]*s,c[2]-u[2]*s],[0,1,0],col,2);}}
        // luas do planeta no céu (planetas com lua)
        if(!E.moon)moonsOf(E.p).forEach((mo,i)=>{const a=.45+i*.35,b=1.2+i*1.7,d=[Math.cos(b)*Math.cos(a),Math.sin(a),Math.sin(b)*Math.cos(a)],c=d.map(x=>x*1500),u=norm(cross(d,[0,1,.001])),v=cross(u,d),r=(mo.size||8)*7,col=mix(hx(mo.color||'#cbd5e1'),E.sky.hor,.35);
            for(let k=0;k<18;k++){const a0=k/18*TAU,a1=(k+1)/18*TAU,P=t=>[c[0]+(u[0]*Math.cos(t)+v[0]*Math.sin(t))*r,c[1]+(u[1]*Math.cos(t)+v[1]*Math.sin(t))*r,c[2]+(u[2]*Math.cos(t)+v[2]*Math.sin(t))*r];R.v(c,[0,1,0],col,2);R.v(P(a0),[0,1,0],shade(col,-.12),2);R.v(P(a1),[0,1,0],shade(col,-.12),2);}});
        if(!E.moon&&!S.stars)cloudsInto(R,E);
        return R.data;}
    // Nuvens estilizadas: aglomerados de volumes arredondados com base achatada; topo pega a luz do sol,
    // a base fica numa sombra colorida (a cor de sombra da cena), e tudo se funde um pouco ao horizonte.
    function cloudsInto(R,E){const S=E.sky,Rn=rng(E.seed^0xc10d),sun=E.sunDir||[0,1,0],tint=GempireLook.shadowTint(mix(S.zen,E.amb1||S.zen,.35));
        const top=mix(mix([1,1,1],E.key,.3),[1,1,1],.25),bot=mix(mix(S.hor,S.zen,.35),[0,0,0],0).map((v,i)=>Math.min(1,v*.55+tint[i]*.42)),cnt=6+Math.floor(Rn()*6),RR=1350;
        const puff=(c,rx,ry,rz,base,U,W)=>{const la=6,lo=11,P=(i,j)=>{const th=i/la*Math.PI,ph=j/lo*TAU,n=[Math.sin(th)*Math.cos(ph),Math.cos(th),Math.sin(th)*Math.sin(ph)];let y=n[1]*ry;let nn=n;if(y<base){y=base;nn=[0,-1,0];}
                const lx=n[0]*rx,lz=n[2]*rz,pos=[c[0]+U[0]*lx+W[0]*lz,c[1]+y,c[2]+U[2]*lx+W[2]*lz],wn=norm([U[0]*nn[0]/rx+W[0]*nn[2]/rz,nn[1]/ry,U[2]*nn[0]/rx+W[2]*nn[2]/rz]);
                const k=sm(-.35,.8,wn[1]+(y-base)/(ry*3)),sd=Math.max(0,dot3(wn,sun));let col=mix(bot,top,k).map((v,q)=>Math.min(1,v+sd*.07));col=mix(col,S.hor,.18);return [pos,wn,col];};
            for(let i=0;i<la;i++)for(let j=0;j<lo;j++){const a=P(i,j),b=P(i+1,j),c2=P(i+1,j+1),d=P(i,j+1);for(const v of [a,b,c2,a,c2,d])R.v(v[0],v[1],v[2],2);}};
        for(let k=0;k<cnt;k++){const b=k/cnt*TAU+Rn()*.5,el=.07+Rn()*.2,d=[Math.cos(b)*Math.cos(el),Math.sin(el),Math.sin(b)*Math.cos(el)],c=d.map(x=>x*RR),U=norm([-d[2],0,d[0]]),W=norm([d[0],0,d[2]]),sc=(.7+Rn()*.8)*(1-el*1.2);
            const n=4+Math.floor(Rn()*4),base=-12*sc;for(let q=0;q<n;q++){const t=(q/(n-1)-.5)*2,off=t*95*sc+(Rn()-.5)*20*sc,mid=1-Math.abs(t)*.55,r=(42+Rn()*26)*sc*mid;
                const cc=[c[0]+U[0]*off,c[1]+r*.25,c[2]+U[2]*off];puff(cc,r*1.25,r*(.75+Rn()*.25),r*.9,base-r*.25,U,W);}}}
    const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l];};

    // ------------------------------------------------------------ Diamantes e Gems
    function diaOf(m,seated){const B=window.GempireDiamondBodies,ks=B?Object.keys(B):[];let st=m&&m.bodySilhouette&&B&&B[m.bodySilhouette]?m.bodySilhouette:'regal';if(!B||!B[st])st=ks[0]||'regal';const c=(m&&m.colorHex)||'#e2e8f0';return {caste:'diamond',style:st,seated:!!seated,color:c,color2:(m&&m.glowHex)||c,color3:c,gemPos:(m&&m.gemPos)||'chest',seed:String((m&&m.id)||'d')};}
    function rulerDia(){try{const id=state.activeDiamondColonyOwnerId,m=id&&(state.matriarchs||[]).find(x=>String(x.id)===String(id));return m||Object.assign({id:'first'},state.firstDiamond||{});}catch(e){return {id:'first'};}}
    const gOpt=(caste,seed,extra)=>Object.assign({caste,seed:String(seed),diamondColor:rulerHex()},extra||{});
    function trialCase(){try{const T=window.GempireAristocracy&&GempireAristocracy._trial;if(!T)return null;return T.A().cases.find(c=>c.status==='trial'&&!c.delegated)||null;}catch(e){return null;}}
    function presentDias(){try{const T=window.GempireAristocracy&&GempireAristocracy._trial;return (T&&T.presentDiamonds?T.presentDiamonds():state.matriarchs||[]).slice(0,3);}catch(e){return [];}}

    // ------------------------------------------------------------ os quatro lugares
    function buildTribunal(E){
        const m=E.mat,T=buildTerrain(E,{padR:34,padR2:62}),mb=M().mesh(),gl_=M().mesh(),Y=T.padY,FY=Y+1.4,ents=[];
        // embasamento e escadaria de entrada (frente em -z)
        mb.box(-18,Y-3,-25,18,FY,23,m.stone2,0,{col2:m.trim});stepsTo(mb,0,-25,0,20,4,.35,.9,Y,m.stone,m.trim);
        // piso: tabuleiro + anel de incrustação em volta do círculo da ré
        for(let i=0;i<10;i++)for(let j=0;j<14;j++){const x0=-15+i*3,z0=-22+j*3;mb.quad([x0,FY+.01,z0],[x0+3,FY+.01,z0],[x0+3,FY+.01,z0+3],[x0,FY+.01,z0+3],(i+j)%2?m.floor:m.floor2,0);}
        for(let i=0;i<32;i++){const a0=i/32*TAU,a1=(i+1)/32*TAU;slab(mb,[Math.cos(a0)*4.2,-2+Math.sin(a0)*4.2],[Math.cos(a1)*4.2,-2+Math.sin(a1)*4.2],FY,FY+.04,.35,m.accent,.35);}
        // parede do fundo, com a insígnia da Diamante
        mb.box(-15.5,FY,20,15.5,FY+19,21.5,m.stone,0,{col2:m.stone2});diamondSign(mb,0,FY+13.5,19.9,0,3.2,4.6,m.accent,.5,m.gold);
        for(const s of [-1,1]){mb.box(s*7-.9,FY,19.2,s*7+.9,FY+19,20,m.trim,0);const cl=m.cloth;mb.quad([s*11-1.6,FY+17,19.85],[s*11+1.6,FY+17,19.85],[s*11+1.6,FY+6,19.85],[s*11-1.6,FY+6,19.85],cl,.08);mb.tri([s*11-1.6,FY+6,19.85],[s*11+1.6,FY+6,19.85],[s*11,FY+4.6,19.85],cl,.08);diamondSign(mb,s*11,FY+12,19.8,0,.8,1.2,m.gold,.4);}
        // bancada das Diamantes
        mb.box(-12,FY,11,12,FY+1.4,20,m.stone2,0,{col2:m.trim});mb.box(-9.5,FY+1.4,13.5,9.5,FY+2.8,20,m.stone,0,{col2:m.trim});
        mb.box(-12,FY+1.4,10.8,12,FY+2.1,11.2,m.trim,0);stepsTo(mb,0,11,0,4,2,.7,.8,FY,m.stone,m.trim);
        const dias=E.session?presentDias():[],TX=[-5.8,0,5.8];
        TX.forEach((x,k)=>{const d=dias[k];if(d){ents.push({o:diaOf(d,true),x,y:FY+2.8,z:16.6,yaw:Math.PI,id:'dia'+k,name:d.name||'Diamante'});return;}
            const col=k===1?m.accent:mix(m.accent,m.stone,.4);mb.box(x-1.7,FY+2.8,15,x+1.7,FY+4.2,18,m.trim,0);mb.box(x-1.5,FY+4.2,15.3,x+1.5,FY+4.6,17.8,col,.08);mb.box(x-1.8,FY+4.2,17.8,x+1.8,FY+12,18.6,m.stone,0,{col2:m.trim});diamondSign(mb,x,FY+10.2,17.7,0,.7,1.1,col,.45);});
        // colunatas laterais abertas para a paisagem
        for(const s of [-1,1]){for(let z=-20;z<=18;z+=4.2)column(mb,m,s*15,FY,z,.75,12.4,{seed:s});mb.box(s*15-1.2,FY+12.4,-22,s*15+1.2,FY+13.8,21.5,m.trim,0);mb.box(s*15-1,FY+13.8,-22,s*15+1,FY+19,21.5,m.stone,0,{col2:m.stone2});
            // galerias em degraus
            for(let k=0;k<3;k++){const x0=s*(9.5+k*1.5),x1=s*(14);mb.box(Math.min(x0,x1),FY,-17,Math.max(x0,x1),FY+.7*(k+1),8,k%2?m.stone:m.stone2,0,{col2:m.trim});}}
        // fachada com portal
        mb.box(-15.5,FY,-23.5,-3.6,FY+19,-22,m.stone,0,{col2:m.stone2});mb.box(3.6,FY,-23.5,15.5,FY+19,-22,m.stone,0,{col2:m.stone2});mb.box(-3.6,FY+10,-23.5,3.6,FY+19,-22,m.stone,0,{col2:m.stone2});
        mb.box(-4.4,FY,-23.9,-3.4,FY+11,-21.6,m.trim,0);mb.box(3.4,FY,-23.9,4.4,FY+11,-21.6,m.trim,0);mb.box(-4.4,FY+10,-23.9,4.4,FY+11,-21.6,m.trim,0);diamondSign(mb,0,FY+14.5,-23.6,0,1.6,2.3,m.accent,.45);
        // teto com claraboia central
        mb.box(-15.5,FY+19,-23.5,15.5,FY+20,-14,m.roofC,0);mb.box(-15.5,FY+19,10,15.5,FY+20,21.5,m.roofC,0);mb.box(-15.5,FY+19,-14,-6,FY+20,10,m.roofC,0);mb.box(6,FY+19,-14,15.5,FY+20,10,m.roofC,0);
        for(const z of [-8,-2,4])mb.box(-6,FY+19.2,z-.35,6,FY+19.8,z+.35,m.trim,0);
        if(m.cap)mb.box(-16,FY+20,-24,16,FY+20.25,22,m.cap,0);
        if(m.seam)for(const s of [-1,1])mb.box(s*15.55-.05,FY+.3,-22,s*15.55+.05,FY+.5,21.5,m.seam,.95);
        // círculo da ré, púlpitos das Zircônias e luzes
        cyl(mb,0,FY,-2,2.4,2.2,.5,24,m.stone2,0);cyl(mb,0,FY+.5,-2,2.25,2.25,.06,24,m.accent,.8);
        for(let i=0;i<6;i++){const a=i/6*TAU;mb.crystal(Math.cos(a)*2.7,FY+1.9,-2+Math.sin(a)*2.7,.13,1.7,1.9,5,m.glow,.75);}
        cyl(gl_,0,FY+.5,-2,2.5,2.5,4.2,24,mix(m.accent,[1,1,1],.4),.4,{cap:false,bottom:false});
        for(const s of [-1,1]){mb.box(s*6.6-.9,FY,-3.2,s*6.6+.9,FY+1.2,-1.8,m.trim,0);obox(mb,s*6.6,FY+1.3,-2.5,1,.12,.8,0,m.stone2,0);if(E.session)ents.push({o:gOpt('zircon','z'+s),x:s*6.6,y:FY,z:-3.6+(s>0?0:0),yaw:Math.atan2(-s*6.6,1.6),clip:'zrExplain',ph:s,id:'zr'+s});}
        for(const [x,z] of [[-12,-19],[12,-19],[-12,8],[12,8]]){cyl(mb,x,FY,z,.5,.35,2.2,6,m.dark,0);mb.crystal(x,FY+2.6,z,.45,.9,.4,6,m.glow,.85);}
        // guardas na porta e, em sessão, a ré e a plateia
        const gc=guardCaste(E.pid);
        ents.push(...guards(E.pid,[[-5.3,-20.5,0],[5.3,-20.5,0]],FY));E.court={floor:FY,walk:E.session?null:{kind:'rect',x0:-8,x1:8,z0:-19,z1:9,obs:[[0,-2,3.6],[-6.6,-2.5,1.6],[6.6,-2.5,1.6]]},pearls:[[-13.2,-20.5,.9],[13.2,-20.5,-.9],[-10.5,10.2,Math.PI*.8],[10.5,10.2,-Math.PI*.8]]};
        if(E.session){const c=E.session,cs=(c.defendant&&c.defendant.caste)||'jade';let o=null;try{o=M().hasRig(cs)?gOpt(cs,'re_'+c.id):null;}catch(e){}if(o)ents.push({o,x:0,y:FY+.56,z:-2,yaw:0,id:'re',name:c.defendant.name});
            const pick=crowdCols(E.pid),R=rng(E.seed^7);for(const s of [-1,1])for(let k=0;k<3;k++)for(let z=-16;z<7.5;z+=1.05)if(R()<.75)pawn(mb,s*(10.2+k*1.5),FY+.7*(k+1),z+(R()-.5)*.2,s>0?-Math.PI/2:Math.PI/2,pick(R),.95);}
        scatter(mb,E,T,{avoid:46});mountains(mb,E,T,{avoid:60});
        E.sunDir=norm([-.5,.62,-.35]);
        return {statics:[{data:T.data},{data:mb.data},fluidMesh(E,T),{data:gl_.data,alpha:.16}].filter(Boolean),ents,cam:{t:[0,FY+5,0],yaw:Math.PI+.3,pitch:-.14,dist:15,min:6,max:110},desc:descOf(E,'tribunal')};
    }
    function buildTemple(E){
        const m=E.mat,T=buildTerrain(E,{padR:30,padR2:56}),mb=M().mesh(),gl_=M().mesh(),Y=T.padY,TY=Y+2.5,ents=[];
        mb.box(-21,Y-4,-25,21,TY,25,m.stone2,0,{col2:m.trim});stepsTo(mb,0,-25,0,16,7,2.5/7,1,Y,m.stone,m.trim);
        for(let i=0;i<14;i++)for(let j=0;j<16;j++){const x0=-21+i*3,z0=-25+j*3.125;mb.quad([x0,TY+.01,z0],[x0+3,TY+.01,z0],[x0+3,TY+.01,z0+3.125],[x0,TY+.01,z0+3.125],(i+j)%2?m.floor:m.floor2,0);}
        // estátua colossal da Diamante e o pedestal
        const dia=rulerDia();mb.box(-3,TY,-14.5,3,TY+2.4,-9.5,m.stone2,0,{col2:m.trim});mb.box(-3.1,TY+1.9,-14.6,3.1,TY+2.15,-9.4,m.accent,.35);
        ents.push({o:diaOf(dia,false),x:0,y:TY+2.4,z:-12,yaw:Math.PI,s:2,mono:mix(m.trim,[1,1,1],.2),id:'statue',name:'Estátua de '+(dia.name||'Diamante')});
        // espelhos d'água (ou lava, ou gelo) dos lados
        const pool=E.fluid==='lava'||E.look==='volcanic'?[mix(hx('#ff6a2c'),hx('#ffd86a'),.3),.9,1]:E.look==='icy'?[hx('#dff1ff'),.05,1]:[mix(hx(E.B.shallow),hx(E.B.mid||E.B.shallow),.4),.1,.8];
        for(const s of [-1,1]){mb.box(s*12-4.5,TY,-20,s*12+4.5,TY+.6,-8,m.trim,0);(pool[2]<1?gl_:mb).quad([s*12-4,TY+.45,-19.5],[s*12+4,TY+.45,-19.5],[s*12+4,TY+.45,-8.5],[s*12-4,TY+.45,-8.5],pool[0],pool[1]);if(pool[2]<1)mb.quad([s*12-4,TY+.05,-19.5],[s*12+4,TY+.05,-19.5],[s*12+4,TY+.05,-8.5],[s*12-4,TY+.05,-8.5],shade(pool[0],-.4),0);}
        for(const [x,z] of [[-6.5,-22],[6.5,-22],[-6.5,-4],[6.5,-4]]){cyl(mb,x,TY,z,.7,.45,2.6,6,m.dark,0,{col2:m.trim});cyl(mb,x,TY+2.6,z,1.1,1.2,.5,6,m.gold,.1);mb.crystal(x,TY+3.3,z,.55,1.3,.3,6,m.glow,.9);}
        // peristilo e cela
        const SY=TY+.6;mb.box(-14.5,TY,-3,14.5,SY,22,m.trim,0);
        for(let i=0;i<7;i++)for(const z of [-1.5,20.5])column(mb,m,-12+i*4,SY,z,.85,12,{seed:z});
        for(let j=1;j<6;j++)for(const x of [-12,12])column(mb,m,x,SY,-1.5+j*(22/6),.85,12,{seed:x});
        mb.box(-9,SY,2,9,SY+10.5,19,m.stone,0,{col2:m.stone2});mb.box(-2.6,SY,1.7,2.6,SY+7.5,2.1,shade(m.dark,-.3),0);mb.box(-3.2,SY,1.6,-2.6,SY+8.1,2.2,m.trim,0);mb.box(2.6,SY,1.6,3.2,SY+8.1,2.2,m.trim,0);mb.box(-3.2,SY+7.5,1.6,3.2,SY+8.1,2.2,m.trim,0);
        mb.crystal(0,SY+3.6,2.6,.6,1.6,.9,6,m.glow,.95);diamondSign(mb,0,SY+9.3,1.9,0,.9,1.3,m.accent,.5);
        if(m.seam)for(const x of [-9.05,9.05])mb.box(x-.05,SY+.5,2,x+.05,SY+10,19,m.seam,.95);
        const RY=SY+12;mb.box(-13.5,RY,-2.5,13.5,RY+1.6,21.5,m.trim,0);mb.box(-13.2,RY+1.6,-2.2,13.2,RY+2.4,21.2,m.stone,0);
        if(m.roof==='dome'){cyl(mb,0,RY+2.4,9.5,9.5,9,1.2,24,m.trim,0);dome(mb,0,RY+3.6,9.5,8.6,7.8,m.roofC,24,7,0,shade(m.roofC,.08));mb.crystal(0,RY+11.4,9.5,.6,2.4,.3,6,m.accent,.7);if(m.cap)dome(mb,0,RY+3.65,9.5,8.75,7.9,m.cap,24,2,0);}
        else if(m.roof==='pyramid'){for(let k=0;k<5;k++){const w=12.5-k*2.3,d=11.5-k*2.1;mb.box(-w,RY+2.4+k*2,9.5-d,w,RY+4.4+k*2,9.5+d,k%2?m.stone:m.stone2,0,{col2:m.trim});}mb.crystal(0,RY+12.4,9.5,1.2,3,.3,4,m.accent,.75);if(m.seam)for(let k=0;k<5;k++){const w=12.5-k*2.3,d=11.5-k*2.1;mb.box(-w-.04,RY+2.6+k*2,9.5-d-.04,w+.04,RY+2.75+k*2,9.5+d+.04,m.seam,.95);}}
        else{mb.crystal(0,RY+2.4,9.5,3.6,24,0,6,mix(m.glow,m.stone,.25),.35,{col2:mix(m.glow2,m.stone,.2),mid:6});for(const [x,z] of [[-11,0],[11,0],[-11,19],[11,19]])mb.crystal(x,RY+2.4,z,1.2,7,0,6,mix(m.glow,m.stone,.3),.3,{mid:1.5});}
        if(m.vines)for(let k=0;k<26;k++){const R=rng(E.seed+k),x=(R()*2-1)*13,z=-2+R()*23;obox(mb,x,RY+1.5-R()*3,z,.5,.8+R(),.5,R()*3,m.cap,0);}
        if(m.cap&&m.roof!=='dome')mb.box(-13.6,RY+2.4,-2.6,13.6,RY+2.6,21.6,m.cap,0);
        // devotas
        const W=[['pearl','pearlBow'],['peridot','salute'],['jade','bow'],['pearl','pearlBow'],['nephrite','salute'],['jade','grace']];
        W.forEach(([c,cl],k)=>{const x=(k%3-1)*2.6+(k>2?1.3:0),z=-18.5-(k>2?2.2:0);ents.push({o:gOpt(c,'tw'+k),x,y:TY,z,yaw:0,clip:'idle',rit:cl,ph:k*.7,id:'w'+k});});
        scatter(mb,E,T,{avoid:44});mountains(mb,E,T,{avoid:60});E.sunDir=norm([.55,.55,-.6]);
        return {statics:[{data:T.data},{data:mb.data},fluidMesh(E,T),gl_.data.length?{data:gl_.data,alpha:.75}:null].filter(Boolean),ents,cam:{t:[0,TY+7,0],yaw:Math.PI+.55,pitch:-.2,dist:58,min:10,max:160},desc:descOf(E,'temple')};
    }
    function buildArena(E){
        const m=E.mat,T=buildTerrain(E,{y:-150,size:900,patch:60,N:140,hill:16}),mb=M().mesh(),gl_=M().mesh(),ents=[],R=rng(E.seed^0xa1),B=E.B;
        const cl=hx(B.cliff),cd=hx(B.cliffDark||B.cliff),land=E.siteCol,sand=E.look==='icy'?hx('#f4f9ff'):E.look==='volcanic'?hx('#4a3550'):E.look==='desert'?hx(B.land[2]):mix(hx('#e9d6b0'),land,.25);
        // a ilha flutuante: rocha estratificada que afina até uma ponta
        const prof=[[38,0],[37,-2],[33,-7],[27,-15],[19,-25],[11,-35],[5,-44],[0,-50]],n=30,J=prof.map(([r,y],q)=>Array.from({length:n},(_,i)=>{const a=i/n*TAU,jr=q===0?1:1+(R()-.5)*.28;return [Math.cos(a)*r*jr,y+(q&&q<prof.length-1?(R()-.5)*2:0),Math.sin(a)*r*jr];}));
        const strata=[land,cl,mix(cl,cd,.5),cd,cl,cd,mix(cd,[0,0,0],.3)];
        for(let q=0;q<prof.length-1;q++)for(let i=0;i<n;i++){const a=J[q][i],b=J[q][(i+1)%n],c=J[q+1][(i+1)%n],d=J[q+1][i];if(q===prof.length-2)mb.tri(a,b,d,strata[q],0);else mb.quad(a,b,c,d,shade(strata[q],(R()-.5)*.12),0);}
        for(let i=0;i<n;i++){const a=J[0][i],b=J[0][(i+1)%n];mb.tri([0,0,0],a,b,land,0);}
        const undY=r=>{for(let q=0;q<prof.length-1;q++){const [r0,y0]=prof[q],[r1,y1]=prof[q+1];if(r<=r0&&r>=r1)return y0+(y1-y0)*(r0-r)/Math.max(1e-6,r0-r1);}return 0;};for(let k=0;k<16;k++){const a=R()*TAU,r=6+R()*24;mb.crystal(Math.cos(a)*r*.92,undY(r)+.6,Math.sin(a)*r*.92,.8+R()*1.2,.4,5+R()*9,6,k%2?m.glow:m.glow2,.55);}
        // anel antigravidade
        for(let i=0;i<36;i++){const a0=i/36*TAU,a1=(i+1)/36*TAU;slab(mb,[Math.cos(a0)*31,Math.sin(a0)*31],[Math.cos(a1)*31,Math.sin(a1)*31],-11.4,-10.8,.7,m.accent,.9);if(i%3===0)mb.crystal(Math.cos(a0)*31,-11,Math.sin(a0)*31,.7,1.6,1.6,4,m.glow0,.9);}
        // a arena (elipse) e a cávea
        const RX=13,RZ=9.5,NS=48,el=(s,i)=>{const a=i/NS*TAU;return [Math.cos(a)*(RX+s),Math.sin(a)*(RZ+s)];};
        for(let i=0;i<NS;i++){const a=el(0,i),b=el(0,i+1);mb.tri([0,.32,0],[a[0],.32,a[1]],[b[0],.32,b[1]],shade(sand,(i%2)*.04),0);}
        for(let i=0;i<NS;i++){slab(mb,el(.2,i),el(.2,i+1),0,2.4,.5,m.trim,0);slab(mb,el(.48,i),el(.48,i+1),1.9,2.15,.1,m.accent,.3);}
        const TIERS=9,stp=1.5,rise=1.05,pick=crowdCols(E.pid);
        for(let k=0;k<TIERS;k++){const y0=2.4+k*rise,s0=.45+k*stp,s1=s0+stp;for(let i=0;i<NS;i++){const a=el(s0,i),b=el(s0,i+1),c=el(s1,i+1),d=el(s1,i);const top=k%2?m.stone:shade(m.stone,-.06);
            mb.quad([a[0],y0+rise,a[1]],[b[0],y0+rise,b[1]],[c[0],y0+rise,c[1]],[d[0],y0+rise,d[1]],top,0);mb.quad([a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y0+rise,b[1]],[a[0],y0+rise,a[1]],m.stone2,0);
            const ii=i/NS*TAU;if(Math.abs(Math.sin(ii)-1)<.1&&k<4)continue;// camarote imperial
            for(let q=0;q<3;q++)if(R()<.72){const u=(q+.5)/3,p=[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u],mm=[(a[0]+d[0])/2,(a[1]+d[1])/2],cx=p[0]+(mm[0]-a[0])*.9,cz=p[1]+(mm[1]-a[1])*.9;pawn(mb,cx,y0+rise,cz,Math.atan2(-cx,-cz),pick(R),.9);}}}
        // fachada de três ordens de arcos
        const FX=RX+.45+TIERS*stp+.6,FZ=RZ+.45+TIERS*stp+.6,fe=i=>{const a=i/NS*TAU;return [Math.cos(a)*FX,Math.sin(a)*FZ];},LV=5.6;
        for(let lv=0;lv<3;lv++){const y0=lv*LV;for(let i=0;i<NS;i++){archWall(mb,fe(i),fe(i+1),y0,y0+LV,1.3,lv%2?m.stone:shade(m.stone,-.04),m.trim,{pier:.17,spring:.5});const p=fe(i),a=i/NS*TAU,ox=Math.cos(a)*.75,oz=Math.sin(a)*.75;cyl(mb,p[0]+ox,y0,p[1]+oz,.38,.34,LV,8,m.trim,0);}
            for(let i=0;i<NS;i++)slab(mb,(a=>[a[0]*1.025,a[1]*1.025])(fe(i)),(a=>[a[0]*1.025,a[1]*1.025])(fe(i+1)),y0+LV-.4,y0+LV,1.9,m.trim,0);}
        const AT=3*LV;for(let i=0;i<NS;i++){slab(mb,fe(i),fe(i+1),AT,AT+2.4,1.3,m.stone2,0,m.cap||m.trim);if(i%4===0){const p=fe(i);cyl(mb,p[0],AT+2.4,p[1],.12,.1,6,5,m.dark,0);const a=i/NS*TAU,t=[-Math.sin(a)*1.6,Math.cos(a)*1.6];mb.quad([p[0],AT+8.2,p[1]],[p[0]+t[0],AT+8.2,p[1]+t[1]],[p[0]+t[0],AT+4.4,p[1]+t[1]],[p[0],AT+4.4,p[1]],m.cloth,.1);}}
        // passarela da cávea até a fachada (topo)
        const sT=.45+TIERS*stp;for(let i=0;i<NS;i++){const a=el(sT,i),b=el(sT,i+1),c=fe(i+1),d=fe(i),y=2.4+TIERS*rise;mb.quad([a[0],y,a[1]],[b[0],y,b[1]],[c[0],y,c[1]],[d[0],y,d[1]],m.floor,0);}
        if(m.seam)for(let i=0;i<NS;i++)slab(mb,(a=>[a[0]*1.06,a[1]*1.06])(fe(i)),(a=>[a[0]*1.06,a[1]*1.06])(fe(i+1)),.3,.55,.1,m.seam,.95);
        if(m.vines)for(let k=0;k<60;k++){const i=Math.floor(R()*NS),p=fe(i),a=i/NS*TAU;obox(mb,p[0]+Math.cos(a)*.8,R()*AT,p[1]+Math.sin(a)*.8,.5,.7+R(),.5,a,m.cap,0);}
        // camarote imperial (lado +z), com dossel na cor da Diamante
        const PZ=RZ+3.4,PY=2.4+3*rise;mb.box(-5,0,PZ-1,5,PY,PZ+4.5,m.stone2,0,{col2:m.trim});mb.box(-5.2,PY-.2,PZ-1.2,5.2,PY+.1,PZ+4.7,m.gold,.08);
        for(const x of [-4.6,4.6])for(const z of [PZ-.6,PZ+4.1])cyl(mb,x,PY,z,.22,.18,7.4,8,m.gold,.1);
        mb.box(-5.4,PY+7.4,PZ-1,5.4,PY+7.9,PZ+4.6,m.cloth,.05);for(let k=0;k<6;k++)mb.tri([-5.4+k*1.8,PY+7.4,PZ-1],[-3.6+k*1.8,PY+7.4,PZ-1],[-4.5+k*1.8,PY+6.6,PZ-1],m.cloth2,.05);
        diamondSign(mb,0,PY-1.6,PZ-1.05,0,1.2,1.5,m.accent,.55);
        const dia=rulerDia();ents.push({o:diaOf(dia,true),x:0,y:PY+.1,z:PZ+2.2,yaw:Math.PI,id:'dia',name:dia.name||'Diamante'});
        // ilhotas em volta
        for(let k=0;k<9;k++){const a=k/9*TAU+R()*.4,d=60+R()*45,x=Math.cos(a)*d,z=Math.sin(a)*d,y=-18+R()*30,r=3+R()*6;cyl(mb,x,y-r*1.6,z,.2,r,r*1.6,7,cd,0,{rot:R(),cap:false});cyl(mb,x,y,z,r,r*.92,.6,7,land,0,{rot:R()});for(let q=0;q<3;q++)mb.crystal(x+(R()-.5)*r,y+.5,z+(R()-.5)*r,.3+R()*.4,1.5+R()*3,.2,5,q%2?m.glow:m.glow2,.45);}
        scatter(mb,E,T,{avoid:0,n:120});mountains(mb,E,T,{n:12});E.sunDir=norm([-.45,.6,.55]);E.fogD=.0021;
        return {statics:[{data:T.data},{data:mb.data},fluidMesh(E,T)].filter(Boolean),ents,arena:{y:.32,rx:RX,rz:RZ},cam:{t:[0,3,0],yaw:Math.PI*.75,pitch:-.36,dist:62,min:8,max:200},desc:descOf(E,'arena')};
    }
    function buildLunar(E){
        const T=buildTerrain(E,{padR:40,padR2:70,hs:3.2,hill:6}),mb=M().mesh(),gl_=M().mesh(),Y=T.padY,ents=[],m=E.mat,R=rng(E.seed^0x1c);
        const metal=mix(hx('#d9dde8'),m.stone,.25),metal2=shade(metal,-.25),dark=hx('#1c1830'),glow=m.glow,acc=m.accent,RR=17;
        // piso em anéis, parede-base com portas e a cúpula de vidro facetada
        mb.box(-RR-2,Y-2,-RR-2,RR+2,Y,RR+2,metal2,0);
        for(let ring=0;ring<4;ring++){const r0=ring*RR/4,r1=(ring+1)*RR/4,n=12+ring*6;for(let i=0;i<n;i++){const a0=i/n*TAU,a1=(i+1)/n*TAU;mb.quad([Math.cos(a0)*r0,Y+.02,Math.sin(a0)*r0],[Math.cos(a1)*r0,Y+.02,Math.sin(a1)*r0],[Math.cos(a1)*r1,Y+.02,Math.sin(a1)*r1],[Math.cos(a0)*r1,Y+.02,Math.sin(a0)*r1],(i+ring)%2?metal:shade(metal,-.08),0);}}
        const NW=24,doors=[0,8,16];for(let i=0;i<NW;i++){const a0=i/NW*TAU,a1=(i+1)/NW*TAU,p0=[Math.cos(a0)*RR,Math.sin(a0)*RR],p1=[Math.cos(a1)*RR,Math.sin(a1)*RR];
            if(doors.includes(i)){slab(mb,p0,p1,Y+4.2,Y+5,.8,metal2,0);const c=[(p0[0]+p1[0])/2*1.12,(p0[1]+p1[1])/2*1.12],a=(a0+a1)/2;obox(mb,c[0],Y+2.1,c[1],1.6,2.1,.05,Math.atan2(-Math.sin(a),Math.cos(a))+Math.PI/2,shade(glow,-.2),.65);
                const t=[Math.cos(a),Math.sin(a)];for(let k=0;k<4;k++){const d=RR+1+k*3;obox(mb,t[0]*d,Y+2.4,t[1]*d,1.9,2.4,1.5,Math.atan2(-t[1],t[0])+Math.PI/2,k%2?metal:metal2,0);}continue;}
            slab(mb,p0,p1,Y,Y+5,.8,i%2?metal:metal2,0);slab(mb,[p0[0]*.97,p0[1]*.97],[p1[0]*.97,p1[1]*.97],Y+3.6,Y+3.8,.1,acc,.6);}
        const DN=24,DM=7,DH=14;for(let j=0;j<DM;j++){const a0=j/DM*Math.PI/2,a1=(j+1)/DM*Math.PI/2;for(let i=0;i<DN;i++){const b0=i/DN*TAU,b1=(i+1)/DN*TAU,P=(a,b)=>[Math.cos(b)*Math.cos(a)*RR,Y+5+Math.sin(a)*DH,Math.sin(b)*Math.cos(a)*RR];
            const g=mix(glow,[1,1,1],.55);if(Math.cos(a1)<1e-4)gl_.tri(P(a0,b0),P(a0,b1),P(a1,b0),g,.2);else gl_.quad(P(a0,b0),P(a0,b1),P(a1,b1),P(a1,b0),g,.2);
            const A=P(a0,b0),Bq=P(a1,b0),C2=P(a0,b1);obox(mb,(A[0]+Bq[0])/2,(A[1]+Bq[1])/2,(A[2]+Bq[2])/2,.12,Math.hypot(A[0]-Bq[0],A[1]-Bq[1],A[2]-Bq[2])/2+.05,.12,-b0,metal2,0);if(j%2===0)slab(mb,[A[0],A[2]],[C2[0],C2[2]],A[1]-.1,A[1]+.1,.2,metal2,0);}}
        mb.crystal(0,Y+5+DH,0,.8,1.6,.3,6,acc,.8);
        // plataforma de dobra, consoles, tanques de essência
        cyl(mb,0,Y,0,3.6,3.4,.5,6,metal2,0);cyl(mb,0,Y+.5,0,3.1,3.1,.05,6,glow,.85);for(let k=0;k<3;k++)cyl(mb,0,Y+.56,0,2.6-k*.8,2.6-k*.8,.03,6,k%2?acc:metal2,k%2?.8:0);
        for(let k=0;k<6;k++){const a=(k+.5)/6*TAU,r=RR-2.4,x=Math.cos(a)*r,z=Math.sin(a)*r,yw=Math.atan2(-x,-z);obox(mb,x,Y+.55,z,1.3,.55,.6,yw,metal2,0);
            const c=Math.cos(yw),s=Math.sin(yw),fx=x+(-.2)*s,fz=z+(-.2)*c;obox(mb,fx,Y+1.5,fz,1.15,.55,.05,yw,shade(glow,-.1),.85);obox(mb,x+.25*s,Y+1.5,z+.25*c,1.25,.65,.12,yw,dark,0);
            if(k%2===0)ents.push({o:gOpt('peridot','lp'+k),x:x-Math.sin(yw)*1.4,y:Y,z:z-Math.cos(yw)*1.4,yaw:yw,clip:'screen',ph:k,id:'pe'+k});}
        for(const s of [-1,1]){const x=s*8.5,z=-4;cyl(mb,x,Y,z,1.3,1.3,.5,10,metal2,0);cyl(gl_,x,Y+.5,z,1.15,1.15,5,14,mix(glow,[1,1,1],.4),.25);cyl(mb,x,Y+.6,z,.75,.75,3.6,10,m.glow0,.9);cyl(mb,x,Y+5.5,z,1.3,1.1,.5,10,metal2,0);}
        {const a=TAU/48;ents.push(...guards(E.pid,[[Math.cos(a)*(RR-1.4)-.2,Math.sin(a)*(RR-1.4)-2.3,-Math.PI/2],[Math.cos(a)*(RR-1.4)-.2,Math.sin(a)*(RR-1.4)+2.3,-Math.PI/2]],Y));}
        E.court={floor:Y,walk:{kind:'ring',r0:5,r1:7.6,obs:[]},pearls:[[-RR+2,0,Math.PI/2],[0,RR-2,Math.PI]]};
        // lá fora: módulos, antenas e coletores de cristal
        for(let k=0;k<5;k++){const a=R()*TAU,d=30+R()*28,x=Math.cos(a)*d,z=Math.sin(a)*d,y=T.heightAt(x,z),r=3+R()*3;cyl(mb,x,y-.3,z,r,r,2.5,10,metal2,0);dome(mb,x,y+2.2,z,r,r*.7,metal,10,4,0);cyl(mb,x,y+2.2+r*.7,z,.3,.05,4,4,metal2,0);mb.crystal(x,y+6.4+r*.7,z,.25,.4,.2,4,acc,.9);}
        for(let k=0;k<12;k++){const a=R()*TAU,d=26+R()*40,x=Math.cos(a)*d,z=Math.sin(a)*d,y=T.heightAt(x,z);mb.crystal(x,y+.2,z,.6,3+R()*3,.2,6,glow,.45,{tx:.15,tz:.1});}
        scatter(mb,E,T,{avoid:60,n:90});mountains(mb,E,T,{avoid:70});E.sunDir=norm([.6,.35,.5]);
        return {statics:[{data:T.data},{data:mb.data},{data:gl_.data,alpha:.2}],ents,planet:true,cam:{t:[0,Y+3.5,0],yaw:Math.PI*.25,pitch:-.05,dist:14,min:4,max:120},desc:descOf(E,'lunar')};
    }

    // ------------------------------------------------------------ torres sagradas
    function buildTower(E,kind){
        const m=E.mat,T=buildTerrain(E,{padR:24,padR2:48}),mb=M().mesh(),gl_=M().mesh(),ents=[],extra=[],Y=T.padY,F=Y+.6,R=rng(E.seed^0x7e);
        cyl(mb,0,Y-3,0,18,18,3.6,28,m.stone2,0,{col2:m.trim});cyl(mb,0,F,0,17.6,17.6,.04,28,m.floor,0);for(let i=0;i<28;i++){const a0=i/28*TAU,a1=(i+1)/28*TAU;slab(mb,[Math.cos(a0)*16,Math.sin(a0)*16],[Math.cos(a1)*16,Math.sin(a1)*16],F,F+.05,.4,m.accent,.4);}
        stepsTo(mb,0,-18,0,9,3,.2,.9,Y,m.stone,m.trim);
        const piece=(o)=>{const q=M().mesh();extra.push(Object.assign({data:q.data},o));return q;};
        let top=60;
        if(kind==='tower_sea'){const W=mix(hx('#4fb0e6'),m.glow,.25),aq=mix(hx('#7fe3e0'),m.glow,.3);
            for(let i=0;i<32;i++){const a0=i/32*TAU,a1=(i+1)/32*TAU;slab(mb,[Math.cos(a0)*14.4,Math.sin(a0)*14.4],[Math.cos(a1)*14.4,Math.sin(a1)*14.4],F,F+1.3,.8,m.trim,0,m.cap||m.trim);}
            cyl(mb,0,F,0,14,14,.1,28,shade(W,-.45),0);cyl(gl_,0,F,0,14,14,1.05,28,W,.12,{bottom:false});
            for(let k=0;k<24;k++){const y=F+k*3,r=6.4-k*.17;cyl(mb,0,y,0,r,r-.17,3,10,k%2?m.stone:m.trim,0,{rot:k*.22});if(k%3===2)cyl(mb,0,y+2.7,0,r+.2,r+.1,.3,10,aq,.45,{rot:k*.22});
                if(k%2===0)for(let i=0;i<3;i++){const a=k*.35+i*TAU/3;obox(mb,Math.cos(a)*(r+.9),y+1.5,Math.sin(a)*(r+.9),.15,1.3,1.2,-a,aq,.15);}}
            const yt=F+72;cyl(mb,0,yt,0,5,7,1.2,16,m.trim,0);cyl(mb,0,yt+1.2,0,7,7,.3,16,m.accent,.4);for(let i=0;i<6;i++){const a=i/6*TAU;cyl(mb,Math.cos(a)*6.2,yt+1.5,Math.sin(a)*6.2,.3,.25,6,8,m.trim,0);}
            dome(gl_,0,yt+9,0,6,6,W,18,6,.25);dome(gl_,0,yt+9,0,6,-6,W,18,6,.25);mb.crystal(0,yt+9,0,1.4,2.6,2.6,6,m.glow0,.95);
            const ring=piece({anim:{spin:.35}});for(let i=0;i<36;i++){const a0=i/36*TAU,a1=(i+1)/36*TAU;slab(ring,[Math.cos(a0)*8.6,Math.sin(a0)*8.6],[Math.cos(a1)*8.6,Math.sin(a1)*8.6],yt+8.8,yt+9.2,.5,m.accent,.65);if(i%6===0)ring.crystal(Math.cos(a0)*8.6,yt+9,Math.sin(a0)*8.6,.4,.8,.8,4,aq,.8);}
            for(let i=0;i<3;i++){const a=i/3*TAU+.5,c=Math.cos(a),n=Math.sin(a),tx=-n*.8,tz=c*.8;gl_.quad([c*7.2+tx,yt+.6,n*7.2+tz],[c*7.2-tx,yt+.6,n*7.2-tz],[c*13.4-tx,F+1.05,n*13.4-tz],[c*13.4+tx,F+1.05,n*13.4+tz],mix(W,[1,1,1],.3),.3);}
            top=87;}
        else if(kind==='tower_celest'){const navy=mix(hx('#26307e'),m.stone,.3),star=mix(hx('#e6efff'),m.glow0,.3);
            for(let i=0;i<4;i++){const a=i/4*TAU+Math.PI/4,c=Math.cos(a),n=Math.sin(a),px=-n*.5,pz=c*.5;mb.quad([c*4+px,F,n*4+pz],[c*10+px,F,n*10+pz],[c*3.6+px,F+20,n*3.6+pz],[c*3.6+px,F+20,n*3.6+pz],navy,0);mb.quad([c*4-px,F,n*4-pz],[c*10-px,F,n*10-pz],[c*3.6-px,F+20,n*3.6-pz],[c*3.6-px,F+20,n*3.6-pz],shade(navy,.1),0);mb.quad([c*10+px,F,n*10+pz],[c*10-px,F,n*10-pz],[c*3.6-px,F+20,n*3.6-pz],[c*3.6+px,F+20,n*3.6+pz],m.trim,0);}
            for(let k=0;k<10;k++){const y=F+k*8.5,r0=4.4-k*.34,r1=4.4-(k+1)*.34;cyl(mb,0,y,0,r0,r1,8.5,8,navy,0,{col2:shade(navy,.1)});cyl(mb,0,y+8.2,0,r1+.15,r1+.15,.3,8,m.accent,.4);for(let q=0;q<4;q++){const a=R()*TAU;mb.crystal(Math.cos(a)*r0*.98,y+R()*8,Math.sin(a)*r0*.98,.12,.18,.18,4,star,1);}}
            [[22,11,.22],[40,9.2,-.3],[56,7.6,.4],[70,6.2,-.5]].forEach(([h,r,w])=>{const q=piece({anim:{spin:w}});for(let i=0;i<40;i++){const a0=i/40*TAU,a1=(i+1)/40*TAU;slab(q,[Math.cos(a0)*r,Math.sin(a0)*r],[Math.cos(a1)*r,Math.sin(a1)*r],F+h-.18,F+h+.18,.45,star,.75);}for(let i=0;i<5;i++){const a=i/5*TAU;q.crystal(Math.cos(a)*r,F+h,Math.sin(a)*r,.5,1,1,4,m.glow,.85);}});
            const ys=F+86;mb.crystal(0,ys,0,1.4,6,6,4,star,1);for(let i=0;i<4;i++){const a=i/4*TAU;obox(mb,Math.cos(a)*3,ys,Math.sin(a)*3,3,.18,.18,-a,star,1);}top=94;}
        else if(kind==='tower_incand'){const bas=mix(hx('#3a2533'),m.stone,.3),emb=hx('#ff7a2a'),yel=hx('#ffd86a');
            for(let k=0;k<5;k++){const r=10-k*1.6,y=F+k*10.6;cyl(mb,0,y,0,r,r*.92,10,8,bas,0,{col2:shade(bas,.08),rot:Math.PI/8});cyl(mb,0,y+10,0,r*.95,r*.95,.6,8,emb,.95,{rot:Math.PI/8});
                for(let i=0;i<8;i++){const a=i/8*TAU+Math.PI/8+Math.PI/8,rr=r*.955*Math.cos(Math.PI/8);obox(mb,Math.cos(a)*rr,y+5,Math.sin(a)*rr,.12,2.2,.3,-a,emb,.95);}}
            const yc=F+53;cyl(mb,0,yc,0,3,6.5,3.2,8,m.gold,.15,{rot:Math.PI/8});cyl(mb,0,yc+3.1,0,6.2,6.2,.15,8,emb,1,{rot:Math.PI/8});
            for(let i=0;i<11;i++){const a=R()*TAU,r=R()*3.8;mb.crystal(Math.cos(a)*r,yc+3,Math.sin(a)*r,.7+R()*.6,3+R()*6*(1-r/5),.1,5,i%2?emb:yel,1,{tx:(R()-.5)*.25,tz:(R()-.5)*.25,rot:R()});}
            const em=piece({anim:{spin:.25,bob:[.8,1.3]}});for(let i=0;i<14;i++){const a=R()*TAU,r=5+R()*5;em.crystal(Math.cos(a)*r,yc+7+R()*9,Math.sin(a)*r,.25,.4,.4,4,i%2?emb:yel,1);}
            for(const [x,z] of [[-9,-12],[9,-12],[-12,6],[12,6]]){cyl(mb,x,F,z,.7,.5,2.4,8,bas,0);cyl(mb,x,F+2.4,z,1,1.3,.6,8,m.gold,.1);mb.crystal(x,F+3,z,.6,1.6,.1,5,emb,1);}top=69;}
        else{const cl=mix(hx('#f4f6ff'),m.stone,.2),wing=mix(cl,m.glow,.25);
            cyl(mb,0,F,0,7,4.5,42,12,cl,0,{col2:shade(cl,-.06)});for(let k=1;k<5;k++)cyl(mb,0,F+k*10,0,7-k*.62+.2,7-k*.62+.2,.4,12,m.accent,.4);
            for(let i=0;i<4;i++){const a=i/4*TAU,c=Math.cos(a),n=Math.sin(a);mb.tri([c*5.2,F+16,n*5.2],[c*4.6,F+40,n*4.6],[c*15,F+50,n*15],wing,.1);mb.tri([c*5.2,F+16,n*5.2],[c*15,F+50,n*15],[c*11,F+30,n*11],shade(wing,-.08),.1);}
            cyl(mb,0,F+42,0,4.5,5.2,1,12,m.trim,0);const lv=piece({anim:{spin:.8}});for(let i=0;i<6;i++){const a=i/6*TAU;lv.crystal(Math.cos(a)*3,F+45.5,Math.sin(a)*3,.4,1,1,4,m.glow,.95);}
            const up=piece({anim:{bob:[.9,.7]}});cyl(up,0,F+48,0,5.2,4.8,1.2,12,m.trim,0);up.crystal(0,F+48,0,4,0,2.6,12,m.glow,.6);cyl(up,0,F+49.2,0,4.8,3.2,16,12,cl,0,{col2:shade(cl,-.06)});cyl(up,0,F+65.2,0,3.6,3.6,.6,12,m.accent,.4);up.crystal(0,F+65.8,0,2.8,16,0,6,cl,.05,{col2:wing});up.crystal(0,F+83,0,.7,1.6,1.6,4,m.glow0,1);
            for(let i=0;i<4;i++){const a=i/4*TAU+.78,c=Math.cos(a),n=Math.sin(a);up.tri([c*3.6,F+54,n*3.6],[c*3.4,F+64,n*3.4],[c*9,F+68,n*9],wing,.1);}
            const cloud=piece({alpha:.55,anim:{spin:.06}});[[30,17,12],[58,14,10]].forEach(([h,r,n])=>{for(let i=0;i<n;i++){const a=i/n*TAU+R()*.3,x=Math.cos(a)*r,z=Math.sin(a)*r,s=2.6+R()*2;dome(cloud,x,F+h,z,s*1.4,s*.8,[1,1,1],10,3,.2);dome(cloud,x,F+h,z,s*1.4,-s*.4,shade([1,1,1],-.08),10,2,.2);}});top=86;}
        // a Morganita arquiteta inspeciona a obra; as Gems devotas da torre rezam na praça
        ents.push({o:gOpt('morganite','arq_'+kind),x:10,y:F,z:-11,yaw:Math.atan2(-10,11),clip:'inspect',id:'mg',name:'Morganita arquiteta'});
        const cz=censusOf(E.pid),G=TOWER_GEMS[kind].filter(g=>(Number(cz[g])||0)>0);G.slice(0,3).forEach((g,i)=>{for(let j=0;j<2;j++){const x=-6+i*4+j*1.6,z=-14-j*1.2;ents.push({o:gOpt(g,'tw_'+kind+i+j),x,y:F,z,yaw:0,clip:'idle',ph:i+j*.5,id:'d'+i+j});}});
        scatter(mb,E,T,{avoid:40});mountains(mb,E,T,{avoid:60});E.sunDir=norm([.5,.6,-.55]);
        return {statics:[{data:T.data},{data:mb.data},fluidMesh(E,T)].concat(extra.map(x=>({data:x.data,alpha:x.alpha,anim:x.anim})),gl_.data.length?[{data:gl_.data,alpha:.62}]:[]).filter(Boolean),ents,cam:{t:[0,F+top*.42,0],yaw:Math.PI+.4,pitch:-.12,dist:top*1.12,min:10,max:260},desc:descOf(E,kind)};
    }

    // ------------------------------------------------------------ interiores (salões decorados)
    const INSIDE={temple:'Nave do Templo',arena:'Salão das Campeãs',tower_sea:'Salão da Maré',tower_celest:'Salão do Orrery',tower_incand:'Salão da Chama Eterna',tower_sky:'Salão dos Ventos'};
    // parede circular com janelas (ou seteiras) e pilastras
    function ringWall(mb,m,F,R,H,n,o){o=o||{};for(let i=0;i<n;i++){const a0=i/n*TAU,a1=(i+1)/n*TAU,p0=[Math.cos(a0)*R,Math.sin(a0)*R],p1=[Math.cos(a1)*R,Math.sin(a1)*R],col=i%2?m.stone:shade(m.stone,-.05);
        if(o.door===i){slab(mb,p0,p1,F+6,F+H,1,col,0);slab(mb,[p0[0]*1.02,p0[1]*1.02],[p1[0]*1.02,p1[1]*1.02],F,F+6,.3,shade(m.dark,-.35),0);slab(mb,[p0[0]*.97,p0[1]*.97],[p1[0]*.97,p1[1]*.97],F+5.7,F+6.1,1.1,m.gold,.15);diamondSign(mb,(p0[0]+p1[0])/2*.955,F+7.4,(p0[1]+p1[1])/2*.955,Math.atan2(-(p0[1]+p1[1]),-(p0[0]+p1[0]))*0+(-Math.atan2(p1[1]-p0[1],p1[0]-p0[0])),.6,.9,m.accent,.5);}
        else if(o.win&&i%o.win===0){slab(mb,p0,p1,F,F+o.w0,1,col,0);slab(mb,p0,p1,F+o.w1,F+H,1,col,0);slab(mb,[p0[0]*.97,p0[1]*.97],[p1[0]*.97,p1[1]*.97],F+o.w0-.3,F+o.w0,1.1,m.trim,0);slab(mb,[p0[0]*.97,p0[1]*.97],[p1[0]*.97,p1[1]*.97],F+o.w1,F+o.w1+.3,1.1,m.trim,0);if(o.glass)o.glass.quad([p0[0],F+o.w0,p0[1]],[p1[0],F+o.w0,p1[1]],[p1[0],F+o.w1,p1[1]],[p0[0],F+o.w1,p0[1]],o.glassC||mix(m.glow,[1,1,1],.6),.3);}
        else slab(mb,p0,p1,F,F+H,1,col,0);
        cyl(mb,p0[0]*.95,F,p0[1]*.95,.45,.4,H,8,m.trim,0);if(o.band)slab(mb,[p0[0]*.955,p0[1]*.955],[p1[0]*.955,p1[1]*.955],F+o.band,F+o.band+.35,.2,m.accent,.35);}}
    function mosaic(mb,m,F,R,rings,cols){for(let k=0;k<rings;k++){const r0=k*R/rings,r1=(k+1)*R/rings,n=8+k*6;for(let i=0;i<n;i++){const a0=i/n*TAU,a1=(i+1)/n*TAU;mb.quad([Math.cos(a0)*r0,F+.02,Math.sin(a0)*r0],[Math.cos(a1)*r0,F+.02,Math.sin(a1)*r0],[Math.cos(a1)*r1,F+.02,Math.sin(a1)*r1],[Math.cos(a0)*r1,F+.02,Math.sin(a0)*r1],cols[(i+k)%cols.length],0);}}}
    function banner(mb,x,y,z,yaw,w,h,col,sign){const c=Math.cos(yaw),s=Math.sin(yaw),P=(u,v)=>[x+u*c,y+v,z-u*s];mb.quad(P(-w,0),P(w,0),P(w,-h),P(-w,-h),col,.06);mb.tri(P(-w,-h),P(w,-h),P(0,-h-w*.9),col,.06);obox(mb,x,y+.1,z,w*1.15,.1,.1,yaw,hx('#d4b25a'),.1);if(sign)diamondSign(mb,x+(-.05)*s,y-h*.45,z+(-.05)*c,yaw,w*.45,w*.65,sign,.5);}
    function buildInterior(E,kind){
        const m=E.mat,ents=[],mb=M().mesh(),gl_=M().mesh(),extra=[],R=rng(E.seed^0x1d),piece=o=>{const q=M().mesh();extra.push(Object.assign({data:q.data},o));return q;};
        let T,F,cam,statics=[];
        if(kind==='arena'){T=buildTerrain(E,{y:-150,size:900,patch:60,N:110,hill:16});F=.3;E.fogD=.0021;
            // galeria abobadada sob as arquibancadas, aberta para o céu por arcos laterais
            mb.box(-9,F-1.2,-26,9,F,26,m.stone2,0);for(let i=0;i<6;i++)for(let j=0;j<17;j++){const x0=-9+i*3,z0=-25.5+j*3;mb.quad([x0,F+.01,z0],[x0+3,F+.01,z0],[x0+3,F+.01,z0+3],[x0,F+.01,z0+3],(i+j)%2?m.floor:m.floor2,0);}
            mb.quad([-1.4,F+.03,-25],[1.4,F+.03,-25],[1.4,F+.03,25],[-1.4,F+.03,25],m.cloth,.04);
            const VH=6,VR=9;for(let z=-26;z<26;z+=2){for(let k=0;k<12;k++){const a0=k/12*Math.PI,a1=(k+1)/12*Math.PI;mb.quad([Math.cos(a0)*VR,F+VH+Math.sin(a0)*VR*.7,z],[Math.cos(a1)*VR,F+VH+Math.sin(a1)*VR*.7,z],[Math.cos(a1)*VR,F+VH+Math.sin(a1)*VR*.7,z+2],[Math.cos(a0)*VR,F+VH+Math.sin(a0)*VR*.7,z+2],(z/2)%2?m.stone:shade(m.stone,-.06),0);}}
            for(let z=-24;z<=24;z+=6){for(let k=0;k<12;k++){const a0=k/12*Math.PI,a1=(k+1)/12*Math.PI;slab(mb,[Math.cos(a0)*VR*.97,z],[Math.cos(a1)*VR*.97,z],F+VH+Math.sin(a0)*VR*.68,F+VH+Math.sin(a1)*VR*.68+.4,.6,m.trim,0);}}
            for(const s of [-1,1]){for(let z=-26;z<26;z+=6){archWall(mb,[s*9,z],[s*9,z+6],F,F+VH,1.2,m.stone,m.trim,{pier:.18,spring:.42});}
                for(let z=-21;z<=21;z+=6)banner(mb,s*8.3,F+VH+2.6,z,s>0?-Math.PI/2:Math.PI/2,.9,3.4,m.cloth,m.gold);}
            for(const z of [-26,26]){mb.box(-9,F,z-.6,9,F+VH+6.5,z+.6,m.stone,0,{col2:m.stone2});diamondSign(mb,0,F+7,z-Math.sign(z)*.7,0,1.6,2.2,m.accent,.5,m.gold);}
            // suportes de armas, troféus das campeãs e bonecos de treino
            const WP=[[.04,1.5],[.05,1.3],[.12,.8]];for(const s of [-1,1])for(const z of [-16,-4,8]){obox(mb,s*7.4,F+1.2,z,.25,1.2,1.6,0,hx('#5b4632'),0);for(let q=0;q<4;q++){const [w,h]=WP[q%3];obox(mb,s*7.1,F+1.1+h*.2,z-1.2+q*.8,w,h,w,0,hx('#aab4bf'),.05);}}
            for(let k=0;k<4;k++){const z=-20+k*4.5;for(const s of [-1,1]){const x=s*4.2;cyl(mb,x,F,z,.6,.5,1.6,8,m.trim,0);cyl(mb,x,F+1.6,z,.75,.75,.15,8,m.gold,.1);mb.crystal(x,F+2.2,z,.3,.45,.3,6,[mix(m.glow,[1,.4,.4],.5),m.glow,m.glow2,mix(m.glow,[1,.9,.3],.5)][k],.7);}}
            mb.box(-2.2,F,-25.5,2.2,F+5,-25.3,shade(m.dark,-.3),0);mb.box(-2.2,F,25.3,2.2,F+5,25.5,shade(m.dark,-.3),0);ents.push(...guards(E.pid,[[-3.2,-24.4,0],[3.2,-24.4,0],[-3.2,24.4,Math.PI],[3.2,24.4,Math.PI]],F));
            E.court={floor:F,walk:{kind:'rect',x0:-3,x1:3,z0:-21,z1:21,obs:[]},pearls:[[-6.2,-22.5,.6],[6.2,22.5,Math.PI+.6]]};
            cam={t:[0,F+3,0],yaw:Math.PI+.15,pitch:-.08,dist:12,min:3,max:30};E.sunDir=norm([-.45,.6,.55]);}
        else if(kind==='temple'){T=buildTerrain(E,{padR:30,padR2:56});F=T.padY+3.1;
            mb.box(-14,F-3.1,-24,14,F,24,m.stone2,0);for(let i=0;i<8;i++)for(let j=0;j<16;j++){const x0=-12+i*3,z0=-22+j*2.75;mb.quad([x0,F+.01,z0],[x0+3,F+.01,z0],[x0+3,F+.01,z0+2.75],[x0,F+.01,z0+2.75],(i+j)%2?m.floor:m.floor2,0);}
            mb.quad([-1.6,F+.03,-22],[1.6,F+.03,-22],[1.6,F+.03,13],[-1.6,F+.03,13],m.cloth,.05);
            for(let j=0;j<8;j++){const z=-19+j*4.4;for(const s of [-1,1])mb.quad([s*4.5-.6,F+.04,z],[s*4.5,F+.04,z-.7],[s*4.5+.6,F+.04,z],[s*4.5,F+.04,z+.7],m.accent,.3);}
            // paredes com janelas altas (dá para ver a paisagem do planeta)
            for(const s of [-1,1])for(let j=0;j<10;j++){const z0=-22+j*4.4,z1=z0+4.4,x=s*12,win=j%2===1&&j<9;if(win){mb.box(x-.6,F,z0,x+.6,F+3.5,z1,m.stone,0);mb.box(x-.6,F+11,z0,x+.6,F+17,z1,m.stone,0);mb.box(x-.7,F+3.3,z0,x+.7,F+3.6,z1,m.trim,0);
                    gl_.quad([x,F+3.6,z0],[x,F+3.6,z1],[x,F+11,z1],[x,F+11,z0],mix(m.glow,[1,1,1],.55),.25);const k=-s*7;gl_.quad([x,F+10,z0+.6],[x,F+10,z1-.6],[x+k,F+.05,z1+3],[x+k,F+.05,z0+3],mix(E.key,[1,1,1],.4),.6);}
                else mb.box(x-.6,F,z0,x+.6,F+17,z1,j%2?m.stone:shade(m.stone,-.05),0);}
            for(const z of [-22,22]){mb.box(-12.6,F,z-.6,12.6,F+17,z+.6,m.stone,0,{col2:m.stone2});}
            mb.box(-2.4,F,-22.7,2.4,F+7,-21.3,shade(m.dark,-.3),0);
            for(let j=0;j<8;j++)for(const s of [-1,1])column(mb,m,s*7.5,F,-18+j*4.4,.8,13,{seed:j});
            for(const s of [-1,1])mb.box(s*7.5-1.1,F+13,-22,s*7.5+1.1,F+14.2,22,m.trim,0);
            // teto em caixotões
            mb.box(-12.6,F+17,-22.6,12.6,F+17.6,22.6,m.roofC,0);for(let i=0;i<5;i++)mb.box(-12.6+i*6.3-.3,F+16.3,-22,-12.6+i*6.3+.3,F+17,22,m.trim,0);for(let j=0;j<11;j++)mb.box(-12.6,F+16.3,-22+j*4.4-.3,12.6,F+17,-22+j*4.4+.3,m.trim,0);
            for(let i=0;i<4;i++)for(let j=0;j<10;j++){const x=-9.45+i*6.3,z=-19.8+j*4.4;mb.quad([x-.7,F+16.95,z],[x,F+16.95,z-.9],[x+.7,F+16.95,z],[x,F+16.95,z+.9],(i+j)%2?m.accent:m.gold,.25);}
            // abside: estrado, estátua, altar e braseiros
            mb.box(-10,F,14,10,F+1,22,m.stone2,0,{col2:m.trim});mb.box(-7,F+1,16.5,7,F+2,22,m.stone,0,{col2:m.trim});stepsTo(mb,0,14,0,6,2,.5,.7,F,m.stone,m.trim);
            const dia=rulerDia();ents.push({o:diaOf(dia,false),x:0,y:F+2,z:19.5,yaw:Math.PI,s:1.55,mono:mix(m.trim,[1,1,1],.25),id:'statue',name:'Estátua de '+(dia.name||'Diamante')});
            mb.box(-2,F+1,14.6,2,F+2.2,16,m.trim,0);mb.box(-2.1,F+2.2,14.5,2.1,F+2.4,16.1,m.cloth,.1);mb.crystal(0,F+3.2,15.3,.5,1.2,.8,6,m.glow,.95);
            for(const s of [-1,1]){cyl(mb,s*4.5,F+1,15.5,.6,.4,2.2,6,m.dark,0);cyl(mb,s*4.5,F+3.2,15.5,.9,1,.4,6,m.gold,.1);mb.crystal(s*4.5,F+3.8,15.5,.45,1.1,.3,6,m.glow,.95);banner(mb,s*6,F+15,21.3,Math.PI,1.2,6,m.cloth,m.gold);banner(mb,s*11.3,F+12.5,-8+s*0,s>0?-Math.PI/2:Math.PI/2,1,4.5,m.cloth2,m.accent);}
            for(const z of [-14,-4,6])for(const s of [-1,1]){cyl(mb,s*10.4,F,z,.5,.35,1.8,6,m.dark,0);mb.crystal(s*10.4,F+2.2,z,.38,.8,.3,6,m.glow0,.9);}
            ents.push(...guards(E.pid,[[-3.4,-20.8,0],[3.4,-20.8,0]],F));E.court={floor:F,walk:{kind:'rect',x0:-5.4,x1:5.4,z0:-18,z1:11.5,obs:[]},pearls:[[-10.4,-18,Math.PI/2],[10.4,-18,-Math.PI/2],[-8.5,12.6,Math.PI*.75],[8.5,12.6,-Math.PI*.75]]};
            ents.push({o:gOpt('morganite','arqT'),x:-9,y:F,z:-12,yaw:Math.PI*.7,clip:'inspect',id:'mg'});
            cam={t:[0,F+5.5,-2],yaw:Math.PI,pitch:-.06,dist:17,min:3,max:30};E.sunDir=norm([.55,.55,-.6]);}
        else{// salões redondos das torres
            T=buildTerrain(E,{padR:24,padR2:48});F=T.padY+.6;const RR=14,HH=kind==='tower_sky'?30:24;const glass=gl_;
            const th={tower_sea:{c:[mix(hx('#2e7fc2'),m.stone,.35),mix(hx('#7fe3e0'),m.stone,.3),m.floor],win:3,gc:mix(hx('#7fd8ff'),[1,1,1],.4)},
                tower_celest:{c:[mix(hx('#1c2466'),m.stone,.25),mix(hx('#3b4bb0'),m.stone,.3),m.gold],win:4,gc:mix(hx('#a7b8ff'),[1,1,1],.4)},
                tower_incand:{c:[mix(hx('#3a2533'),m.stone,.25),mix(hx('#8a3a1e'),m.stone,.25),hx('#ff7a2a')],win:0,gc:null},
                tower_sky:{c:[mix(hx('#f4f6ff'),m.stone,.2),mix(hx('#cfe2ff'),m.stone,.2),m.trim],win:2,gc:mix(hx('#ffffff'),m.glow,.15)}}[kind];
            const tm=Object.assign({},m,{stone:th.c[0],trim:mix(th.c[1],[1,1,1],.25)});
            mb.box(-RR-1.5,F-1,-RR-1.5,RR+1.5,F,RR+1.5,m.stone2,0);mosaic(mb,tm,F,RR,5,th.c);
            ringWall(mb,tm,F,RR,HH,24,{win:th.win,w0:3.5,w1:13,glass,glassC:th.gc,band:HH-2,door:18});
            // galeria (balcão) e escada em espiral
            const BY=F+10.5;for(let i=0;i<24;i++){const a0=i/24*TAU,a1=(i+1)/24*TAU;const P=(a,r)=>[Math.cos(a)*r,Math.sin(a)*r];mb.quad([P(a0,10.6)[0],BY,P(a0,10.6)[1]],[P(a1,10.6)[0],BY,P(a1,10.6)[1]],[P(a1,RR-.4)[0],BY,P(a1,RR-.4)[1]],[P(a0,RR-.4)[0],BY,P(a0,RR-.4)[1]],tm.trim,0);slab(mb,P(a0,10.6),P(a1,10.6),BY-.6,BY,.3,tm.stone,0);slab(mb,P(a0,10.7),P(a1,10.7),BY+1,BY+1.15,.15,m.gold,.1);
                if(i%2===0){cyl(mb,P(a0,10.7)[0],F,P(a0,10.7)[1],.32,.28,BY-F,8,tm.trim,0);}for(let q=0;q<3;q++){const a=a0+(a1-a0)*q/3;cyl(mb,Math.cos(a)*10.7,BY,Math.sin(a)*10.7,.07,.07,1,4,m.gold,.1);}}
            for(let k=0;k<22;k++){const a=Math.PI*.15+k*.07,r=12.2;obox(mb,Math.cos(a)*r,F+(k+.5)*(BY-F)/22,Math.sin(a)*r,.9,(k+1)*(BY-F)/22/2,.45,-a,k%2?tm.trim:tm.stone,0);}
            dome(mb,0,F+HH,0,RR,kind==='tower_sky'?4:8,kind==='tower_celest'?shade(th.c[0],-.35):tm.stone,24,6,0,kind==='tower_celest'?null:shade(tm.stone,-.05));
            for(let i=0;i<6;i++){const a=i/6*TAU;banner(mb,Math.cos(a)*(RR-1.1),F+HH-3,Math.sin(a)*(RR-1.1),Math.atan2(-Math.cos(a),-Math.sin(a)),1,5,i%2?m.cloth:m.cloth2,m.gold);}
            if(kind==='tower_sea'){const W=mix(hx('#4fb0e6'),m.glow,.25);for(let i=0;i<24;i++){const a0=i/24*TAU,a1=(i+1)/24*TAU;slab(mb,[Math.cos(a0)*5.4,Math.sin(a0)*5.4],[Math.cos(a1)*5.4,Math.sin(a1)*5.4],F,F+.9,.6,tm.trim,0);}
                cyl(mb,0,F,0,5,5,.1,24,shade(W,-.5),0);cyl(gl_,0,F,0,5,5,.8,24,W,.15,{bottom:false});cyl(gl_,0,F+.8,0,2.2,2.2,HH-1,20,mix(W,[1,1,1],.2),.3,{cap:false,bottom:false});
                const fish=piece({anim:{spin:.4}});for(let k=0;k<16;k++){const a=R()*TAU,r=.6+R()*1.2;fish.crystal(Math.cos(a)*r,F+2+R()*(HH-5),Math.sin(a)*r,.18,.4,.4,4,k%2?m.glow0:hx('#7fe3e0'),.9,{tx:Math.cos(a)*.8,tz:Math.sin(a)*.8});}
                for(let k=0;k<8;k++){const a=k/8*TAU;mb.crystal(Math.cos(a)*7.5,F,Math.sin(a)*7.5,.5,2.2,0,5,hx('#7fe3e0'),.35);}}
            else if(kind==='tower_celest'){const star=mix(hx('#e6efff'),m.glow0,.3);const Rs=rng(E.seed^5);for(let k=0;k<160;k++){const a=Rs()*TAU,el=Rs()*Math.PI/2*.95,P=[Math.cos(a)*Math.cos(el)*(RR-.3),F+HH+Math.sin(el)*7.7,Math.sin(a)*Math.cos(el)*(RR-.3)];mb.crystal(P[0],P[1],P[2],.08,.1,.1,4,star,1);}
                cyl(mb,0,F,0,3,2.4,1.2,8,m.gold,.1);cyl(mb,0,F+1.2,0,.3,.3,7,6,m.gold,.1);mb.crystal(0,F+9,0,1.1,1.6,1.6,6,star,1);
                [[3.2,.5,0],[5,-.35,.4],[6.8,.25,-.3],[8.4,-.18,.2]].forEach(([r,w,tl],k)=>{const q=piece({anim:{spin:w}});for(let i=0;i<36;i++){const a0=i/36*TAU,a1=(i+1)/36*TAU,y0=F+9+Math.sin(a0)*r*tl,y1=F+9+Math.sin(a1)*r*tl;q.quad([Math.cos(a0)*r,y0-.06,Math.sin(a0)*r],[Math.cos(a1)*r,y1-.06,Math.sin(a1)*r],[Math.cos(a1)*r,y1+.06,Math.sin(a1)*r],[Math.cos(a0)*r,y0+.06,Math.sin(a0)*r],m.gold,.2);}
                    const pc=[hx('#7fb6ff'),hx('#ffb38a'),hx('#c9a6ff'),hx('#8fe3b0')][k];dome(q,r,F+9,0,.5+k*.12,.5+k*.12,pc,10,3,.15);dome(q,r,F+9,0,.5+k*.12,-(.5+k*.12),shade(pc,-.2),10,3,.15);});}
            else if(kind==='tower_incand'){const emb=hx('#ff7a2a'),yel=hx('#ffd86a');cyl(mb,0,F,0,4.4,3.6,1.1,8,tm.stone,0,{rot:Math.PI/8});cyl(mb,0,F+1.1,0,3.6,3.6,.08,8,emb,1,{rot:Math.PI/8});
                for(let i=0;i<13;i++){const a=R()*TAU,r=R()*2.6;mb.crystal(Math.cos(a)*r,F+1.1,Math.sin(a)*r,.4+R()*.4,1.5+R()*3.5*(1-r/3),.1,5,i%2?emb:yel,1,{tx:(R()-.5)*.2,tz:(R()-.5)*.2});}
                const em=piece({anim:{spin:.3,bob:[.5,1.1]}});for(let i=0;i<20;i++){const a=R()*TAU,r=R()*4;em.crystal(Math.cos(a)*r,F+5+R()*12,Math.sin(a)*r,.12,.2,.2,4,i%2?emb:yel,1);}
                for(let i=0;i<8;i++){const a=i/8*TAU,c=Math.cos(a),n=Math.sin(a);mb.quad([c*4.4,F+.04,n*4.4],[c*13.5,F+.04,n*13.5],[c*13.5-n*.5,F+.04,n*13.5+c*.5],[c*4.4-n*.5,F+.04,n*4.4+c*.5],emb,1);if(i%2===0){obox(mb,c*9,F+.6,n*9,.9,.6,.5,-a,hx('#3a3f47'),0);obox(mb,c*9,F+1.35,n*9,1.2,.15,.6,-a,hx('#555c66'),.05);}}
                for(let i=0;i<24;i+=2){const a=i/24*TAU+TAU/48;obox(mb,Math.cos(a)*(RR-.55),F+8,Math.sin(a)*(RR-.55),.12,3,.4,-a,emb,.95);}}
            else{// dos céus: poço aberto para o alto e plataformas flutuantes
                const ring=piece({anim:{bob:[.6,.8]}});for(let k=0;k<5;k++){const a=k/5*TAU,r=6,x=Math.cos(a)*r,z=Math.sin(a)*r,y=F+4+k*3.6;cyl(ring,x,y,z,1.8,1.4,.5,10,tm.trim,0);ring.crystal(x,y,z,1.2,0,1.2,8,m.glow,.6);}
                const ch=piece({anim:{spin:.15}});for(let k=0;k<12;k++){const a=k/12*TAU,r=3+(k%3);ch.crystal(Math.cos(a)*r,F+HH-3-(k%4)*1.6,Math.sin(a)*r,.18,.3,1.2,4,k%2?m.glow0:m.glow,.8);cyl(ch,Math.cos(a)*r,F+HH-3-(k%4)*1.6+.3,Math.sin(a)*r,.02,.02,(k%4)*1.6+3,3,m.gold,.1);}
                cyl(mb,0,F,0,4,4,.3,16,m.gold,.1);cyl(mb,0,F+.3,0,3.6,3.6,.05,16,m.glow,.8);}
            ents.push({o:gOpt('morganite','arqI'+kind),x:-8,y:F,z:-6,yaw:Math.atan2(8,6),clip:'inspect',id:'mg'});
            {const a=18.5/24*TAU,c=Math.cos(a),n=Math.sin(a),RG=RR-1.5,yw=Math.atan2(-c,-n);ents.push(...guards(E.pid,[[c*RG-n*2.6,n*RG+c*2.6,yw],[c*RG+n*2.6,n*RG-c*2.6,yw]],F));}
            E.court={floor:F,walk:{kind:'ring',r0:{tower_sea:6.6,tower_celest:4.2,tower_incand:5.6,tower_sky:4.8}[kind],r1:9.6,obs:[]},pearls:[[-RR+1.6,2,Math.PI/2],[RR-1.6,2,-Math.PI/2]]};
            cam={t:[0,F+5.5,0],yaw:Math.PI*1.25,pitch:-.04,dist:9,min:2,max:13};E.sunDir=norm([.5,.6,-.55]);}
        scatter(mb,E,T,{avoid:kind==='arena'?0:44,n:kind==='arena'?60:110});mountains(mb,E,T,{avoid:60});
        statics=[{data:T.data},{data:mb.data},fluidMesh(E,T)].concat(extra.map(x=>({data:x.data,alpha:x.alpha,anim:x.anim})),gl_.data.length?[{data:gl_.data,alpha:.35}]:[]);
        return {statics:statics.filter(Boolean),ents,cam,inside:true,desc:'Por dentro: '+INSIDE[kind]+'. '+descOf(E,kind)};
    }

    // ------------------------------------------------------------ Jardim de Infância
    // Uma ravina drenada pelos Injetores. Cada buraco na parede tem a silhueta da Gem que saiu dali
    // (um por Gem do censo). A rocha da ravina é a do planeta: terra vermelha, rocha negra, gelo...
    function injectorsOf(pid){try{const p=PLANETS[pid];if(!p)return 0;const st=pid===(state.activeColonyPlanetId||'homeworld')?state.structures:(p.economy&&p.economy.structures)||p.structures;return Math.max(0,Math.floor(Number(st&&st.injector)||0));}catch(e){return 0;}}
    function kgHazard(p){const h=(p&&p.hazards)||{};return {damaged:Number(h.kgUntil)>Date.now(),lava:!!h.lava};}
    // estratos da ravina: cada bioma tem as suas rochas, e o planeta sorteia uma delas
    const KG_ROCK={
        red:{n:'terra vermelha',c:['#9c3f26','#b8573a','#c97a4a','#7c2e1d','#d79a68']},
        black:{n:'rocha negra',c:['#1f1a22','#2e2731','#3d3440','#161218','#4a3f4c']},
        ochre:{n:'argila ocre',c:['#a7742f','#c08f45','#8a5a24','#d6aa62','#6e461d']},
        grey:{n:'pedra cinzenta',c:['#6e6a78','#86818f','#5a5664','#9c97a5','#4a4654']},
        scoria:{n:'escória cor de ferrugem',c:['#5a2a22','#7a3a2a','#3b1d1a','#94503a','#2a1614']},
        ice:{n:'gelo azul',c:['#9fc3db','#c4dceb','#7fa3bf','#e1eef6','#6a8fae']},
        permafrost:{n:'solo congelado',c:['#7c8794','#9aa6b1','#5f6a77','#c3ccd4','#4d5763']},
        violet:{n:'rocha violeta com veios de cristal',c:['#4f3f6c','#6a5690','#3c3154','#836fae','#2e2542']},
        brown:{n:'terra escura',c:['#4f3726','#6b4d35','#3a281c','#86654a','#2c1f16']},
        lime:{n:'calcário claro',c:['#c9bba1','#b0a289','#ddd2bd','#958871','#e9e0cf']},
        slate:{n:'ardósia',c:['#3f4752','#525c68','#2f363f','#66717d','#252b33']},
        rose:{n:'rocha rosada',c:['#b77f9c','#9c6884','#cfa0b8','#845570','#e0bccd']}};
    const KG_BY_LOOK={desert:['red','ochre'],volcanic:['black','scoria'],icy:['ice','permafrost'],crystalline:['violet','grey'],organic:['brown','red'],oceanic:['lime','slate'],exotic:['rose','violet'],rocky:['red','black','grey','ochre']};
    function kgRock(E){const L=KG_BY_LOOK[E.look]||KG_BY_LOOK.rocky,k=L[strHash(E.pid+':kgrock')%L.length],r=KG_ROCK[k];return {key:k,n:r.n,c:r.c.map(c=>mix(hx(c),E.siteCol,.16))};}
    // silhuetas (em unidades da altura): [altura, ombro, cintura, quadril, cabeça, cabelo, vestido]
    const SIL={quartz:[2.6,.2,.13,.15,.085,['poof',.16]],jasper:[2.8,.23,.15,.16,.08,['poof',.13]],amethyst:[2.5,.2,.14,.17,.085,['poof',.19]],agate:[2.7,.2,.12,.15,.08,['bun',.06]],
        topaz:[2.9,.27,.22,.23,.08,['bob',.1]],bismuth:[2.4,.24,.17,.17,.085,['poof',.14]],ruby:[1.25,.26,.22,.24,.12,['poof',.13]],peridot:[1.6,.14,.09,.11,.1,['tri',.2]],
        pearl:[2,.11,.07,.1,.07,['bun',.05]],lapis:[1.9,.12,.08,.1,.08,['bob',.1]],nephrite:[2.1,.15,.1,.12,.08,['bob',.1]],sapphire:[1.4,.15,.1,.12,.1,['bob',.13],1],
        jade:[2.1,.14,.09,.11,.08,['bun',.06],1],emerald:[2.6,.16,.1,.12,.075,['bun',.07],1],zircon:[2,.14,.09,.11,.08,['bob',.1],1],aquamarine:[1.1,.15,.1,.12,.11,['bun',.05],1],
        morganite:[2,.15,.1,.12,.08,['poof',.12],1],pyrope:[2.2,.15,.1,.12,.08,['bob',.1],1],hessonite:[2.4,.18,.11,.13,.08,['poof',.13],1],demantoid:[1.9,.14,.09,.11,.08,['bob',.1],1]};
    const SIL0=[2,.15,.1,.13,.085,null];
    function silShapes(caste){const S=SIL[caste]||SIL0,[,sh,wa,hip,hr,hair,gown]=S,P=[],ell=(cu,cv,ru,rv)=>{const q=[];for(let i=0;i<14;i++){const a=i/14*TAU;q.push([cu+Math.cos(a)*ru,cv+Math.sin(a)*rv]);}P.push(q);};
        const hv=gown?.88:.9;ell(0,hv,hr,hr*1.15);
        if(hair){const [k,r]=hair;if(k==='poof')ell(0,hv+r*.25,r,r*.95);else if(k==='tri')P.push([[-r*.8,hv-hr*.6],[r*.8,hv-hr*.6],[0,hv+r*1.05]]);else if(k==='bun')ell(0,hv+hr*1.1,r,r);else ell(0,hv,r*1.2,r*1.05);}
        P.push([[-.03,.77],[.03,.77],[.03,hv-hr*.8],[-.03,hv-hr*.8]]);
        P.push([[-sh,.8],[sh,.8],[wa,.52],[-wa,.52]]);ell(-(sh-.035),.775,.045,.04);ell(sh-.035,.775,.045,.04);
        for(const s of [-1,1])P.push([[s*sh,.8],[s*(sh-.07),.78],[s*(sh-.04),.46],[s*(sh+.035),.46]].map(([u,v])=>[u,v]));
        if(gown){const gw=Math.max(sh*1.45,wa*2);P.push([[-wa,.54],[wa,.54],[gw,0],[-gw,0]]);}
        else{P.push([[-wa,.54],[wa,.54],[hip,.44],[-hip,.44]]);const g=.014;for(const s of [-1,1])P.push([[s*hip,.45],[s*g,.45],[s*g*.8,0],[s*hip*.82,0]]);}
        return {h:S[0],P};}
    function buildKindergarten(E){
        const R=rng(E.seed^0x4b),rock=kgRock(E),RC=rock.c,hz=kgHazard(E.p),cz=censusOf(E.pid);E.rock=rock;
        const L=150,TOPY=6,HW=24,FY=TOPY-HW,lean=.22,ph=(E.seed%1000)/100;
        const cx=z=>Math.sin(z/41+ph)*10+Math.sin(z/17+1)*2,wB=z=>(13+3*Math.sin(z/23+ph))*Math.sqrt(clamp((L-Math.abs(z))/32,0,1));
        const rough=(s,z,y)=>(fbm2(z*.09+s*31,y*.13,E.seed+5,3)-.5)*1.5;
        const wallPt=(s,z,y)=>[cx(z)+s*(wB(z)+lean*(y-FY)+rough(s,z,y)),y,z];
        const dOut=(x,z)=>Math.abs(z)>L?99:Math.abs(x-cx(z))-(wB(z)+lean*HW);// distância para fora da borda de cima
        const grey=c=>{const l=(c[0]*.3+c[1]*.55+c[2]*.15)*.9;return mix(c,[l*1.02,l*.96,l*.9],.88);};
        const T=buildTerrain(E,{hill:8,carve:(x,z,h)=>{const d=dOut(x,z);if(d<1)return FY-6;return h+(TOPY-h)*(1-sm(6,46,d));},
            tint:(x,z,c)=>{const d=dOut(x,z);return mix(c,grey(c),.95*(1-sm(20,120,d)));}});
        const mb=M().mesh(),extra=[],ents=[],piece=o=>{const q=M().mesh();extra.push(Object.assign({data:q.data},o));return q;};
        // paredes da ravina, em estratos
        const band=(s,z,y)=>{const k=Math.floor((y-FY+(fbm2(z*.018,s*3.1,E.seed+9,2)-.5)*7)/3.1);return RC[((k%RC.length)+RC.length)%RC.length];};
        const DZ=2,DY=2;for(const s of [-1,1])for(let z=-L;z<L;z+=DZ)for(let y=FY;y<TOPY;y+=DY){const y1=Math.min(TOPY,y+DY),a=wallPt(s,z,y),b=wallPt(s,z+DZ,y),c=wallPt(s,z+DZ,y1),d=wallPt(s,z,y1);
            const n=.9+.2*h2(Math.floor(z),Math.floor(y*3),E.seed+s);mb.quad(a,b,c,d,band(s,z+1,y+1).map(v=>v*n),0);}
        // borda de cima (tampa a terra cortada) e o fundo
        const top=mix(E.siteCol,grey(E.siteCol),.95);
        for(const s of [-1,1])for(let z=-L;z<L;z+=DZ){const a=wallPt(s,z,TOPY),b=wallPt(s,z+DZ,TOPY),o=[s*14,0,0];mb.quad([a[0],TOPY+.03,z],[b[0],TOPY+.03,z+DZ],[b[0]+o[0]*.7,TOPY+.03,z+DZ],[a[0]+o[0]*.7,TOPY+.03,z],shade(top,(h2(z,s,E.seed)-.5)*.12),0);}
        const floorC=mix(mix(RC[2],RC[3],.5),grey(mix(RC[2],RC[3],.5)),.4),K=10;
        for(let z=-L;z<L;z+=DZ)for(let k=0;k<K;k++){const P=(zz,u)=>{const l=wallPt(-1,zz,FY)[0],r=wallPt(1,zz,FY)[0],x=l+(r-l)*u;return [x,FY+(fbm2(x*.2,zz*.2,E.seed+3,2)-.5)*.35,zz];};
            const a=P(z,k/K),b=P(z,(k+1)/K),c=P(z+DZ,(k+1)/K),d=P(z+DZ,k/K);mb.quad(a,b,c,d,shade(floorC,(fbm2(a[0]*.07,z*.07,E.seed+4,2)-.5)*.3),0);}
        // entulho no chão (mais, se o jardim foi atingido)
        for(let k=0;k<(hz.damaged?150:70);k++){const z=(R()*2-1)*(L-25),s=R()<.5?-1:1,u=.55+R()*.42,x=cx(z)+s*wB(z)*u,r=.3+R()*(hz.damaged?1.6:.9);cyl(mb,x,FY-.1,z,r,r*.5,r*(.6+R()),5,shade(RC[Math.floor(R()*RC.length)],-.1),0,{rot:R()*TAU});}
        // superfície local da parede para os decalques
        const frame_=(s,z,y)=>{const p=wallPt(s,z,y),pz=wallPt(s,z+.5,y),py=wallPt(s,z,y+.5),U=norm([pz[0]-p[0],0,pz[2]-p[2]]),Vv=norm([py[0]-p[0],py[1]-p[1],py[2]-p[2]]);let N=norm(cross(U,Vv));if(N[0]*s>0)N=N.map(v=>-v);return {p,U,Vv,N};};
        const at=(F,u,v,o)=>[F.p[0]+F.U[0]*u+F.Vv[0]*v+F.N[0]*o,F.p[1]+F.U[1]*u+F.Vv[1]*v+F.N[1]*o,F.p[2]+F.U[2]*u+F.Vv[2]*v+F.N[2]*o];
        const fan=(F,pts,o,col,e)=>{for(let i=1;i<pts.length-1;i++)mb.tri(at(F,...pts[0],o),at(F,...pts[i],o),at(F,...pts[i+1],o),col,e);};
        // Injetores ativos (um por Injetor da colônia, até 6) e as lotes que ainda incubam
        const nInj=injectorsOf(E.pid),nA=Math.min(6,Math.max(nInj,0)),IZ=[-17,21,-42,46,-68,72],hull=mix(hx('#ece6f2'),E.ruler,.1),ess=mix(hx('#ff9de0'),E.ruler,.35);
        const injs=[];for(let k=0;k<nA;k++){const z=IZ[k],s=k%2?1:-1;injs.push({z,s,x:cx(z)+s*(wB(z)-9.5)});}
        const patches=[];injs.forEach((I,k)=>{for(const dz of [-4.2,4.6])patches.push({s:I.s,z:I.z+dz});});
        patches.forEach(Pt=>{const F=frame_(Pt.s,Pt.z,FY+1.6);Pt.F=F;for(let i=0;i<7;i++){const a=i/7*TAU+R(),r0=.15,r1=.9+R()*.8,w=.06;fan(F,[[Math.cos(a)*r0-Math.sin(a)*w,Math.sin(a)*r0+Math.cos(a)*w],[Math.cos(a)*r1,Math.sin(a)*r1],[Math.cos(a)*r0+Math.sin(a)*w,Math.sin(a)*r0-Math.cos(a)*w]],.14,ess,.95);}
            const q=[];for(let i=0;i<12;i++){const a=i/12*TAU;q.push([Math.cos(a)*.55,Math.sin(a)*.6]);}fan(F,q,.12,mix(ess,RC[0],.45),.55);});
        // os buracos: um por Gem do censo (até 170), agrupados por tipo
        const castes=Object.entries(cz).filter(([k,n])=>k!=='prime'&&k!=='offcolor'&&k!=='diamond'&&(Number(n)||0)>0).map(([k,n])=>[k,Number(n)||0]);
        let total=castes.reduce((a,b)=>a+b[1],0);const CAP=170,list_=[];castes.sort((a,b)=>b[1]-a[1]).forEach(([k,n])=>{const m=Math.max(1,Math.round(n*Math.min(1,CAP/Math.max(1,total))));for(let i=0;i<m;i++)list_.push(k);});
        const offN=Math.min(list_.length,Math.round((Number(cz.offcolor)||0)*Math.min(1,CAP/Math.max(1,total))));
        const slots=[];for(const s of [-1,1])for(let r=0;r<6;r++){const y=FY+.7+r*3.3;let z=-(L-38)+R()*2;while(z<L-38){slots.push({s,z,y,r});z+=1.6+R()*.7;}}
        slots.sort((a,b)=>(Math.abs(a.z)+a.r*9)-(Math.abs(b.z)+b.r*9));
        const used=[];let si=0;const holes=[];
        list_.forEach((k,i)=>{const sl=silShapes(k),w=sl.h*.62;for(;si<slots.length;si++){const S=slots[si];if(patches.some(P=>P.s===S.s&&Math.abs(P.z-S.z)<2.4&&S.r<1))continue;if(used.some(U=>U.s===S.s&&Math.abs(U.y-S.y)<3&&Math.abs(U.z-S.z)<(U.w+w)/2+.35))continue;if(S.y+sl.h>TOPY-.8)continue;used.push({s:S.s,z:S.z,y:S.y,w});holes.push({k,S,sl});si++;return;}});
        // os off-colors saem tortos: buracos inclinados e deformados, espalhados pelas fileiras
        const offSet=new Set();for(let i=0;i<offN;i++)offSet.add(Math.floor(R()*holes.length));
        holes.forEach((H,i)=>{const F=frame_(H.S.s,H.S.z,H.S.y),h=H.sl.h,off=offSet.has(i),tl=off?(R()-.5)*.7:(R()-.5)*.06,ws=off?.75+R()*.6:1,c=Math.cos(tl),sn=Math.sin(tl);
            const tr=(u,v,g)=>{u=u*ws*g;v=(v-.5)*g+.5;return [(u*c-(v-.5)*sn)*h,((u*sn+(v-.5)*c)+.5)*h];};
            const wc=band(H.S.s,H.S.z,H.S.y+h/2),rim=shade(wc,.22),ink=mix(wc,[.02,.01,.03],.9),inner=mix(wc,[.02,.01,.03],.7);
            H.sl.P.forEach(poly=>fan(F,poly.map(([u,v])=>tr(u,v,1.09)),.1,rim,0));H.sl.P.forEach(poly=>fan(F,poly.map(([u,v])=>tr(u,v,1)),.15,inner,0));H.sl.P.forEach(poly=>fan(F,poly.map(([u,v])=>tr(u*.86,v*.9+.05,1)),.18,ink,0));
            if(hz.damaged&&R()<.18){for(let q=0;q<3;q++){const a=R()*TAU;fan(F,[[Math.cos(a)*.05,h*.5],[Math.cos(a)*h*.3,h*.5+Math.sin(a)*h*.32],[Math.cos(a)*h*.3+.09,h*.5+Math.sin(a)*h*.32]],.2,ink,0);}}});
        E.holes=holes.length;E.offHoles=offSet.size;
        // rachaduras de terremoto / lava no fundo
        if(hz.damaged)for(let k=0;k<26;k++){const s=R()<.5?-1:1,z=(R()*2-1)*(L-40),y=FY+R()*HW*.8,F=frame_(s,z,y),a=R()*TAU,l=2+R()*5;fan(F,[[0,0],[Math.cos(a)*l,Math.sin(a)*l],[Math.cos(a)*l+.14,Math.sin(a)*l+.1]],.2,[.04,.03,.05],0);}
        if(hz.lava){for(let z=-L+30;z<-8;z+=2){const w0=2.2+Math.sin(z*.3)*.8,w1=2.2+Math.sin((z+2)*.3)*.8,c0=cx(z)+Math.sin(z*.07)*3,c1=cx(z+2)+Math.sin((z+2)*.07)*3;mb.quad([c0-w0,FY+.12,z],[c1-w1,FY+.12,z+2],[c1+w1,FY+.12,z+2],[c0+w0,FY+.12,z],mix(hx('#ff5a22'),hx('#ffd86a'),h2(z,3,E.seed)),1);}}
        // o Injetor: torre escura com janela de vidro (a essência roxa girando dentro), uma grande gema no
        // topo, base com brocas e patas finas de inseto. No chão fica de pé; nas paredes, escala a rocha.
        const glass=M().mesh(),gemBase=mix(hx('#b00a36'),E.ruler,.2);
        function injector(TF,active,k,climb){
            const body=active?hx('#34343c'):hx('#55525a'),trim=active?hx('#4a4a55'):hx('#6a6670'),line=active?hx('#62626f'):hx('#7a7680'),
                pa=active?hx('#b98be0'):hx('#4a4450'),pb=active?hx('#7d4fc0'):hx('#3a3540'),pe=active?.45:0,gc=active?gemBase:shade(grey(gemBase),-.25);
            const P=p=>TF(p);
            const ring=(q,y0,y1,r0,r1,n,col,e,o)=>{o=o||{};const off=o.rot||0,c0=o.c||[0,0],skip=o.skip;for(let i=0;i<n;i++){if(skip&&skip(i))continue;const a0=off+i/n*TAU,a1=off+(i+1)/n*TAU,Q=(a,r,y)=>P([c0[0]+Math.cos(a)*r,y,c0[1]+Math.sin(a)*r]),cc=o.alt&&i%2?o.alt:col;
                q.quad(Q(a0,r0,y0),Q(a1,r0,y0),Q(a1,r1,y1),Q(a0,r1,y1),cc,e);if(o.top)q.tri(P([c0[0],y1,c0[1]]),Q(a0,r1,y1),Q(a1,r1,y1),cc,e);if(o.bot)q.tri(P([c0[0],y0,c0[1]]),Q(a0,r0,y0),Q(a1,r0,y0),cc,e);}};
            const beam=(q,p0,p1,r,col,flat,em)=>{const d=norm([p1[0]-p0[0],p1[1]-p0[1],p1[2]-p0[2]]),u=norm(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),v=cross(d,u),fl=flat||1,C=(p,a)=>P([p[0]+(u[0]*Math.cos(a)*fl+v[0]*Math.sin(a))*r,p[1]+(u[1]*Math.cos(a)*fl+v[1]*Math.sin(a))*r,p[2]+(u[2]*Math.cos(a)*fl+v[2]*Math.sin(a))*r]);
                const nn=em!=null?6:4;for(let i=0;i<nn;i++){const a0=i/nn*TAU,a1=(i+1)/nn*TAU;q.quad(C(p0,a0),C(p0,a1),C(p1,a1),C(p1,a0),i%2&&em!=null?shade(col,.12):col,em||0);}};
            // base com brocas
            ring(mb,2.6,3.4,2.1,2.3,8,trim,0,{rot:TAU/16,top:true,bot:true});ring(mb,3.4,3.7,1.7,1.5,8,body,0,{rot:TAU/16});
            for(let i=0;i<6;i++){const y0=2.6-i*.85,y1=2.6-(i+1)*.85,r0=.6*(1-i/6),r1=.6*(1-(i+1)/6);ring(mb,y1,y0,Math.max(r1,.01),r0,6,i%2?line:body,0,{rot:i*.5});}
            for(let i=0;i<3;i++){const a=i/3*TAU+.5,c=[Math.cos(a)*1.25,Math.sin(a)*1.25];ring(mb,1.5,2.6,.02,.32,6,i%2?line:body,0,{c});}
            // corpo de 8 faces; as 3 da frente são a janela
            const win=i=>i>=1&&i<=3,RB=1.3,ofs=-TAU/16;
            ring(mb,3.7,5,RB,RB,8,body,0,{rot:ofs});ring(mb,12.2,13.6,RB,RB,8,body,0,{rot:ofs});ring(mb,5,12.2,RB,RB,8,body,0,{rot:ofs,skip:win});
            ring(glass,5,12.2,RB*.99,RB*.99,8,active?hx('#bff4ff'):hx('#8a96a0'),.15,{rot:ofs,skip:i=>!win(i)});
            for(const y of [4.3,12.8])ring(mb,y,y+.16,RB*1.02,RB*1.02,8,line,0,{rot:ofs});
            for(let i=0;i<8;i++)if(!win(i)){const a=ofs+(i+.5)/8*TAU,n=[Math.cos(a),Math.sin(a)],t=[-n[1],n[0]];const L=(y0,y1,s)=>{const b=[n[0]*RB*1.015+t[0]*s,n[1]*RB*1.015+t[1]*s];mb.quad(P([b[0]-t[0]*.05,y0,b[1]-t[1]*.05]),P([b[0]+t[0]*.05,y0,b[1]+t[1]*.05]),P([b[0]+t[0]*.05,y1,b[1]+t[1]*.05]),P([b[0]-t[0]*.05,y1,b[1]-t[1]*.05]),line,0);};L(5.2,11.8,(i%2?.18:-.2));}
            // essência: fitas roxas torcidas atrás do vidro
            for(let f=0;f<3;f++){let q0=null;for(let y=5.1;y<=12.15;y+=.45){const a=y*1.05+f*TAU/3,r=.5+.12*Math.sin(y*2.3+f),q=[Math.cos(a)*r,y,Math.sin(a)*r];if(q0)beam(mb,q0,q,.3+.06*Math.sin(y*1.7+f*2),f%2?pa:pb,1,pe);q0=q;}}
            ring(mb,5,12.2,.25,.25,6,pb,pe*.6,{});
            // colar e a gema do topo
            ring(mb,13.6,14.3,1.55,1.55,8,trim,0,{rot:ofs,top:true});ring(mb,14.3,15,1.1,.5,8,body,0,{rot:ofs});
            const gq=active?piece({anim:{bob:[.12,.7+k*.13]}}):mb,GR=1.75;
            for(let i=0;i<6;i++){const a0=i/6*TAU,a1=(i+1)/6*TAU,Q=(a,r,y)=>P([Math.cos(a)*r,y,Math.sin(a)*r]),c1=i%2?shade(gc,.14):shade(gc,-.08),e=active?.22:0;
                gq.quad(Q(a0,GR,15.6),Q(a1,GR,15.6),Q(a1,GR,19.6),Q(a0,GR,19.6),c1,e);gq.tri(Q(a0,GR,19.6),Q(a1,GR,19.6),P([0,21.4,0]),shade(c1,.1),e);gq.tri(Q(a0,GR,15.6),Q(a1,GR,15.6),P([0,14.5,0]),shade(c1,-.18),e);}
            // patas: haste curta da base até o joelho, lâmina longa e curva até o pé
            const NL=climb?4:4;for(let i=0;i<NL;i++){const a=i/NL*TAU+TAU/8,c=Math.cos(a),s=Math.sin(a),broken=!active&&i===1;
                const hip=[c*1.9,3.2,s*1.9];let kn,ft;
                if(climb){const zw=-climb;kn=[c*4.6,3.2+s*3.6,1.2];ft=[c*6.4,3.2+s*6.2,zw];}else{kn=[c*4.4,6.6,s*4.4];ft=broken?[c*6,4.2,s*6.6]:[c*7.4,0,s*7.4];}
                beam(mb,hip,kn,.18,body);const mid=[(kn[0]+ft[0])/2+c*.9,(kn[1]+ft[1])/2+(climb?s*.9:.6),(kn[2]+ft[2])/2+(climb?.6:s*.9)];
                beam(mb,kn,mid,.26,body,.45);beam(mb,mid,ft,.2,body,.45);const kk=P(kn);mb.crystal(kk[0],kk[1],kk[2],.3,.22,.22,5,trim,0);}}
        const upTF=(x,z,yaw,tilt)=>{const cy_=Math.cos(yaw),sy_=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);return p=>{const y1=p[1]*ct-p[2]*st,z1=p[1]*st+p[2]*ct;return [x+p[0]*cy_+z1*sy_,FY+y1,z-p[0]*sy_+z1*cy_];};};
        injs.forEach((I,k)=>{const toC=Math.atan2(cx(I.z)-I.x,0)||0;injector(upTF(I.x,I.z,(I.s>0?-Math.PI/2:Math.PI/2)+(k%2?.25:-.2),k%3?.05:-.04),true,k);});
        // abandonados: tortos e apagados (um ou dois)
        const nAb=1+(strHash(E.pid+':ab')%2);injector(upTF(cx(-92)+4,-92,.7,.42),false,9);if(nAb>1)injector(upTF(cx(104)-5,104,2.1,-.3),false,10);
        // e alguns escalando as paredes da ravina, como aranhas
        const climbAt=[];const CZ=[[-1,-30,10],[1,6,11.5],[1,-55,8.5],[-1,32,12],[1,58,9.5]],nC=Math.min(CZ.length,2+Math.ceil(nInj/2));
        CZ.slice(0,nC).forEach(([s,z,yy],k)=>{const F=frame_(s,z,FY+yy),off=2.2,SC=.7,o=[F.p[0]+F.N[0]*off,F.p[1]+F.N[1]*off,F.p[2]+F.N[2]*off],tw=(k%2?.3:-.25),c=Math.cos(tw),sn=Math.sin(tw);
            const U=[F.U[0]*c+F.Vv[0]*sn,F.U[1]*c+F.Vv[1]*sn,F.U[2]*c+F.Vv[2]*sn],Vv=[F.Vv[0]*c-F.U[0]*sn,F.Vv[1]*c-F.U[1]*sn,F.Vv[2]*c-F.U[2]*sn],N=F.N;
            climbAt.push(o);injector(p=>{const a=p[0]*SC,b=(p[1]-8)*SC,d=p[2]*SC;return [o[0]+U[0]*a+Vv[0]*b+N[0]*d,o[1]+U[1]*a+Vv[1]*b+N[1]*d,o[2]+U[2]*a+Vv[2]*b+N[2]*d];},true,20+k,off/SC);});
        // a supervisora (Peridoto, ou a Demantoide se não houver) e as Gems que emergem das lotes
        const sup=(Number(cz.peridot)||0)>0||!(Number(cz.demantoid)||0)?'peridot':'demantoid';
        if(injs.length){const I=injs[0],dx=(cx(I.z)-I.x),zz=I.z+6;ents.push({o:gOpt(sup,'kgsup'+E.pid),x:I.x+dx*.5,y:FY,z:zz,yaw:Math.atan2(-I.s,0),clip:'inspect',id:'sup',name:sup==='peridot'?'Peridoto':'Demantoide'});}
        else{ents.push({o:gOpt(sup,'kgsup'+E.pid),x:cx(0),y:FY,z:0,yaw:0,clip:'idle',id:'sup'});}
        const emCastes=list_.length?list_:['quartz'];E.kg={cx,wB,FY,L,em:[],climbAt};
        patches.slice(0,4).forEach((Pt,i)=>{let k=emCastes[Math.floor(R()*emCastes.length)];try{if(!M().hasRig(k))k='quartz';}catch(e){k='quartz';}
            const e={o:gOpt(k,'kgem'+i+E.pid,{weapon:'nenhuma'}),x:0,y:FY,z:0,yaw:0,clip:'idle',id:'em'+i,hide:true,sp:1.05};ents.push(e);E.kg.em.push({e,F:Pt.F,s:Pt.s,z:Pt.z,t0:i*9+3,per:30+i*3});});
        scatter(mb,E,T,{avoid:0,n:90,skip:(x,z)=>dOut(x,z)<70});mountains(mb,E,T,{avoid:60});E.sunDir=norm([.35,.75,-.4]);
        const fl=fluidMesh(E,T,(x,z)=>dOut(x,z)<10);
        return {statics:[{data:T.data},{data:mb.data},fl].concat(extra.map(x=>({data:x.data,anim:x.anim})),[{data:glass.data,alpha:.3}]).filter(Boolean),ents,cam:{t:[cx(2),FY+4.5,2],yaw:.55,pitch:-.08,dist:13,min:4,max:140},desc:descOf(E,'kindergarten')};
    }
    function stepKG(dt,now){const K=V.E&&V.E.kg;if(!K||V.kind!=='kindergarten')return;
        K.em.forEach(G=>{const e=G.e,t=((now-G.t0)%G.per+G.per)%G.per,F=G.F,N=F.N,base=[F.p[0],K.FY,F.p[2]];
            const out=(d)=>[base[0]+N[0]*d,base[2]+N[2]*d],yawN=Math.atan2(N[0],N[2]);
            if(t<1){e.hide=true;return;}e.hide=false;
            if(t<4.5){const k=(t-1)/3.5,p=out(-1.4+k*4);e.x=p[0];e.z=p[1];e.yaw=yawN;e.clip='walk';return;}
            if(t<8){const p=out(2.6);e.x=p[0];e.z=p[1];e.clip='idle';e.yaw=yawN+Math.sin((t-4.5)*1.6)*.6;return;}
            // anda até o meio da ravina e segue por ela até sumir na distância
            const A=out(2.6),Bz=G.z-(G.s>0?1:-1)*0,B=[K.cx(Bz),Bz],C=[K.cx(-K.L*.8),-K.L*.8],d1=Math.hypot(B[0]-A[0],B[1]-A[1]),d2=Math.hypot(C[0]-B[0],C[1]-B[1]),sp=e.sp,u=(t-8)*sp;
            let p,dir;if(u<d1){const k=u/d1;p=[A[0]+(B[0]-A[0])*k,A[1]+(B[1]-A[1])*k];dir=Math.atan2(B[0]-A[0],B[1]-A[1]);}else if(u<d1+d2){const k=(u-d1)/d2;p=[B[0]+(C[0]-B[0])*k,B[1]+(C[1]-B[1])*k];dir=Math.atan2(C[0]-B[0],C[1]-B[1]);}else{e.hide=true;return;}
            e.x=p[0];e.z=p[1];e.clip='walk';e.yaw=turnTo(e.yaw,dir,dt*4);});}

    // ------------------------------------------------------------ a Corte dentro dos salões
    // Só as aristocratas passeiam e conversam (em duplas); as guardas ficam à porta e as Pérolas, paradas.
    const ARIS=['jade','sapphire','pyrope','hessonite','demantoid','aquamarine','morganite','emerald','zircon'];
    const ARIS_N={jade:'Jade',sapphire:'Safira',pyrope:'Piropo',hessonite:'Hessonita',demantoid:'Demantoide',aquamarine:'Água-marinha',morganite:'Morganita',emerald:'Esmeralda',zircon:'Zircônia'};
    function empireCensus(){const t={};try{Object.keys(PLANETS).forEach(id=>{const c=censusOf(id);for(const k in c)t[k]=(t[k]||0)+(Number(c[k])||0);});}catch(e){}return t;}
    function guardCaste(pid){const cz=censusOf(pid),ez=empireCensus();if((cz.topaz||ez.topaz||0)>0)return 'topaz';return (cz.ruby||0)>(cz.quartz||0)?'ruby':'quartz';}
    function guards(pid,pos,y){const gc=guardCaste(pid);return pos.map(([x,z,yaw],i)=>({o:gOpt(gc,'gd'+i+pid,gc==='quartz'?{weapon:i%2?'escudo':'espada'}:null),x,y,z,yaw,id:'gd'+i,guard:true}));}
    const CHAT=['Dizem que as Morganitas refizeram este teto três vezes.','Você viu o estandarte novo? A cor está quase certa.','Uma Pérola me contou um segredo. Bom, eu ouvi.','A Diamante vai passar por aqui hoje? Preciso estar impecável.','Lindo salão. O da Corte é maior, claro.','Fale baixo: as guardas escutam tudo.','Ouvi que haverá outro torneio de campeãs.','Sabia que esta pedra veio do próprio planeta?','As Safiras já sabem como esta conversa termina.','Que tédio mais elegante.','Minha facetada ficou perfeita hoje, não acha?','Quem deixou a Pérola parada ali? Ah, ela sempre fica ali.','As colônias deviam ter mais salões assim.','Cuidado com aquela Jade: ela elogia antes de morder.'];
    function addCourt(sc,E){const C=E.court;if(!C)return;const cz=empireCensus(),R=rng(E.seed^0xc0),own=censusOf(E.pid);
        // Pérolas paradas, de prontidão junto às paredes
        const pn=Math.min(C.pearls.length,Math.max(1,Math.min(4,Number(cz.pearl)||0)));C.pearls.slice(0,pn).forEach(([x,z,yaw],i)=>sc.ents.push({o:gOpt('pearl','pv'+i+E.pid),x,y:C.floor,z,yaw,clip:'idle',rit:'pearlBow',ph:i*.9,id:'pr'+i}));
        if(!C.walk)return;
        let pool=ARIS.filter(k=>(Number(cz[k])||0)>0&&M().hasRig(k));if(!pool.length)pool=['morganite'];
        const want=sc.inside||E.kind==='tribunal'?8:6,n=Math.min(want,Math.max(2,pool.reduce((a,k)=>a+Math.min(3,Number(cz[k])||0),0)));
        const W=[];for(let i=0;i<n;i++){const k=pool[Math.floor(R()*pool.length)];const p=randPt(C.walk,R);W.push({o:gOpt(k,'ar'+i+E.pid),x:p[0],y:C.floor,z:p[1],yaw:R()*TAU,clip:'idle',ph:R()*5,id:'ar'+i,name:ARIS_N[k],walker:true,sp:.8+R()*.25});}
        const pairs=[];for(let i=0;i<W.length;i+=2)pairs.push({m:W.slice(i,i+2),mode:'chat',until:performance.now()/1000+3+R()*5,said:performance.now()/1000+.5+R()*2.5,line:null});
        pairs.forEach(P=>{if(P.m.length===2){P.m[1].x=P.m[0].x+.9;P.m[1].z=P.m[0].z;P.m[0].yaw=Math.PI/2;P.m[1].yaw=-Math.PI/2;}});
        sc.ents.push(...W);sc.court={pairs,walk:C.walk};}
    function inObs(w,x,z,pad){return (w.obs||[]).some(([ox,oz,r])=>Math.hypot(x-ox,z-oz)<r+(pad||.5));}
    function randPt(w,R){for(let t=0;t<40;t++){let x,z;if(w.kind==='ring'){const a=R()*TAU,r=w.r0+R()*(w.r1-w.r0);x=Math.cos(a)*r;z=Math.sin(a)*r;}else{x=w.x0+R()*(w.x1-w.x0);z=w.z0+R()*(w.z1-w.z0);}if(!inObs(w,x,z,.8))return [x,z];}return w.kind==='ring'?[w.r0+.5,0]:[(w.x0+w.x1)/2,(w.z0+w.z1)/2];}
    function segClear(w,a,b){for(let k=1;k<10;k++){const u=k/10;if(inObs(w,a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,.4))return false;}return true;}
    // no salão redondo o caminho segue o anel (interpolação polar) para não atravessar o centro
    function pathAt(w,P,u){if(w.kind!=='ring')return [P.ax+(P.bx-P.ax)*u,P.az+(P.bz-P.az)*u];const a0=Math.atan2(P.az,P.ax),a1=a0+Math.atan2(Math.sin(Math.atan2(P.bz,P.bx)-a0),Math.cos(Math.atan2(P.bz,P.bx)-a0)),r0=Math.hypot(P.ax,P.az),r1=Math.hypot(P.bx,P.bz),a=a0+(a1-a0)*u,r=r0+(r1-r0)*u;return [Math.cos(a)*r,Math.sin(a)*r];}
    function pathLen(w,P){if(w.kind!=='ring')return Math.hypot(P.bx-P.ax,P.bz-P.az);let L=0,q=pathAt(w,P,0);for(let k=1;k<=12;k++){const r=pathAt(w,P,k/12);L+=Math.hypot(r[0]-q[0],r[1]-q[1]);q=r;}return L;}
    const wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a)),turnTo=(a,b,k)=>a+wrapA(b-a)*Math.min(1,k);
    function stepCourt(dt,now){const C=V.scene&&V.scene.court;if(!C)return;const w=C.walk;
        C.pairs.forEach(P=>{const A=P.m[0],B=P.m[1];
            if(P.mode==='chat'){if(B){const ya=Math.atan2(B.x-A.x,B.z-A.z);A.yaw=turnTo(A.yaw,ya,dt*3);B.yaw=turnTo(B.yaw,ya+Math.PI,dt*3);}
                if(B&&now>P.said&&(!P.line||now>P.line.until+.5)&&now<P.until-1.5){const L0=P.line;let tx;do tx=CHAT[Math.floor(Math.random()*CHAT.length)];while(L0&&tx===L0.text&&CHAT.length>1);P.line={who:L0?1-L0.who:(Math.random()<.5?0:1),text:tx,until:now+3.2};}
                if(now>P.until){let t=null;const R=Math.random;for(let k=0;k<12&&!t;k++){const q=randPt(w,R);if(Math.hypot(q[0]-A.x,q[1]-A.z)>3&&(w.kind==='ring'||segClear(w,[A.x,A.z],q)))t=q;}
                    if(t){P.mode='walk';P.ax=A.x;P.az=A.z;P.bx=t[0];P.bz=t[1];P.L=Math.max(.1,pathLen(w,P));P.u=0;P.line=null;}else P.until=now+2;}}
            else{const sp=A.sp||.85;P.u=Math.min(1,P.u+sp*dt/P.L);const p=pathAt(w,P,P.u),q=pathAt(w,P,Math.min(1,P.u+.02)),dir=Math.atan2(q[0]-p[0],q[1]-p[1]),c=Math.cos(dir),s=Math.sin(dir);
                A.x=p[0]-c*.48;A.z=p[1]+s*.48;if(P.u<1)A.yaw=turnTo(A.yaw,dir,dt*5);if(B){B.x=p[0]+c*.48;B.z=p[1]-s*.48;if(P.u<1)B.yaw=turnTo(B.yaw,dir,dt*5);}
                A.clip='walk';if(B)B.clip='walk';if(P.u>=1){P.mode='chat';A.clip='idle';if(B)B.clip='idle';P.until=now+5+Math.random()*7;P.said=now+.6+Math.random()*1.5;}}});}
    function drawBubbles(){const host=root.querySelector('.vn-bubbles');const C=V.scene&&V.scene.court;if(!C||!V.vp){host.innerHTML='';return;}const now=performance.now()/1000;let h='';
        C.pairs.forEach(P=>{const L=P.line;if(!L||now>L.until||P.mode!=='chat')return;const e=P.m[L.who];if(!e)return;const r=rigOf(e.o),top=(r&&r.rig.H||1.8)+.45,m=V.vp,x=e.x,y=e.y+top,z=e.z;
            const cx=m[0]*x+m[4]*y+m[8]*z+m[12],cy=m[1]*x+m[5]*y+m[9]*z+m[13],cw=m[3]*x+m[7]*y+m[11]*z+m[15];if(cw<.3||cw>30)return;const sx=(cx/cw*.5+.5)*canvas.clientWidth,sy=(1-(cy/cw*.5+.5))*canvas.clientHeight;
            h+='<div class="vn-bub" style="left:'+sx.toFixed(0)+'px;top:'+sy.toFixed(0)+'px"><b>'+esc(e.name||'')+'</b>'+esc(L.text)+'</div>';});host.innerHTML=h;}
    function descOf(E,kind){const p=E.p,nm=(p&&p.shortName)||'a colônia',st=E.moon?'regolito fundido':LOOK_STONE[E.look]||'rocha local';
        if(kind==='kindergarten'){const n=injectorsOf(E.pid),hz=kgHazard(p);return 'Ravina de '+E.rock.n+' em '+nm+', drenada pelos Injetores. '+E.holes+' buraco'+(E.holes===1?'':'s')+' de Gems'+(E.offHoles?' ('+E.offHoles+' torto'+(E.offHoles>1?'s':'')+', de off-colors)':'')+' · '+n+' Injetor'+(n===1?'':'es')+' em operação.'+(hz.lava?' A lava avança pelo fundo da ravina.':hz.damaged?' Lotes rachados pelo último desastre.':'');}
        let where=E.fluid==='lava'&&E.site.coast?'à margem de um mar de lava':E.site.coast&&E.fluid==='water'?'à beira-mar':E.site.coast&&E.fluid==='ice'?'à beira de um mar congelado':kind==='temple'&&E.site.mean>.4?'no alto de um planalto':E.relief&&E.relief.has('mountains')?'entre montanhas':E.relief&&E.relief.has('canyons')?'entre cânions':'numa planície';
        if(kind==='arena')where='sobre '+(E.fluid==='water'&&E.site.coast?'o litoral':E.fluid==='lava'?'campos de lava':'a paisagem')+' de '+nm;
        if(/^tower_/.test(kind)){const g=TOWER_GEMS[kind].filter(x=>(Number(censusOf(E.pid)[x])||0)>0).map(x=>GEM_PL[x]);return 'Projetada pelas Morganitas em '+st+' de '+nm+', '+where+'. Dedicada '+(g.length?'às '+(g.length>1?g.slice(0,-1).join(', ')+' e '+g[g.length-1]:g[0]):'às Gems da colônia')+'.';}
        if(E.moon)return 'Escavada pelas Morganitas na lua de '+nm+', em '+st+', entre crateras. O planeta paira no céu.';
        return 'Projetada pelas Morganitas em '+st+' de '+nm+', '+where+'.'+(kind==='arena'?' Pairando a 150 metros do chão.':'');}

    // ------------------------------------------------------------ WebGL
    let root=null,canvas=null,gl=null,prog=null,tprog=null,raf=0,last=0;
    const V={on:false,pid:null,kind:null,E:null,scene:null,bufs:[],ents:[],yaw:0,pitch:-.2,dist:30,t:[0,0,0],drag:null,ptr:new Map(),auto:true,duel:null,rit:0,planetTex:null};
    const VS='attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;attribute float aE;uniform mat4 uVP;uniform mat4 uM;varying vec3 vN;varying vec3 vC;varying vec3 vW;varying float vE;'+window.GempireModels.SKIN_VS+
        'void main(){mat4 Mx=gSkin(uM);vec4 w=Mx*vec4(aP,1.0);vW=w.xyz;vN=mat3(Mx)*aN;vC=aC;vE=aE;gl_Position=uVP*w;}';
    const FS='precision mediump float;varying vec3 vN;varying vec3 vC;varying vec3 vW;varying float vE;'+window.GempireLook.GLSL+window.GempireLook.EMIT_ALPHA+
        'uniform vec3 uEye;uniform vec3 uFog;uniform vec3 uAmb0;uniform vec3 uAmb1;uniform vec3 uKey;uniform vec3 uKeyDir;uniform float uAlpha;uniform float uFogD;uniform vec3 uTint;uniform vec4 uMono;uniform vec3 uShTint;uniform vec3 uRim;'+
        'void main(){if(vE>1.5){gl_FragColor=vec4(vC,1.0);return;}vec3 n=normalize(vN);vec3 V=normalize(uEye-vW);if(dot(n,V)<0.0)n=-n;'+
        'vec3 c=vC;float l=dot(c,vec3(0.3,0.55,0.15));c=mix(c,uMono.rgb*(0.5+0.7*l),uMono.a);'+
        'float hemi=0.5+0.5*n.y;vec3 amb=mix(uAmb0,uAmb1,hemi);float ndl=dot(n,uKeyDir),b=gK(ndl);vec3 col=gLit(c,amb,uKey*0.85,ndl,uShTint);'+
        'col+=c*gPoint(n,vW);vec3 H=normalize(uKeyDir+V);col+=smoothstep(0.35,0.7,pow(max(dot(n,H),0.0),24.0))*0.14*uKey*b;col+=gRim(n,V,uRim,hemi)*0.12;'+
        'col=mix(col,gEmit(c,n,V),clamp(vE,0.0,1.0));col=gGrade(col);'+
        'col=gFog(col,uFog,uKey,uKeyDir,uEye,vW,uFogD);gl_FragColor=vec4(col+uTint,gA(uAlpha,vE));}';
    const TVS='attribute vec3 aP;attribute vec2 aT;uniform mat4 uVP;varying vec2 vT;void main(){vT=aT;gl_Position=uVP*vec4(aP,1.0);}';
    const TFS='precision mediump float;varying vec2 vT;uniform sampler2D uS;void main(){vec4 c=texture2D(uS,vT);if(c.a<0.02)discard;gl_FragColor=c;}';
    const persp=(fy,a,n,f)=>{const t=1/Math.tan(fy/2),nf=1/(n-f);return [t/a,0,0,0, 0,t,0,0, 0,0,(f+n)*nf,-1, 0,0,2*f*n*nf,0];};
    const mul=(a,b)=>{const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;}return o;};
    function lookAt(e,t){const f=norm([t[0]-e[0],t[1]-e[1],t[2]-e[2]]),r=norm(cross(f,[0,1,0])),u=cross(r,f);return [r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,-(r[0]*e[0]+r[1]*e[1]+r[2]*e[2]),-(u[0]*e[0]+u[1]*e[1]+u[2]*e[2]),f[0]*e[0]+f[1]*e[1]+f[2]*e[2],1];}
    const model=(x,y,z,yaw,s)=>{const c=Math.cos(yaw)*s,n=Math.sin(yaw)*s;return [c,0,-n,0, 0,s,0,0, n,0,c,0, x,y,z,1];};
    const I4=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
    function animM(b,t){const a=b.anim;if(!a)return I4;if(a.spin!=null){const c=Math.cos(t*a.spin),n=Math.sin(t*a.spin);return [c,0,-n,0,0,1,0,0,n,0,c,0,0,a.bob?Math.sin(t*a.bob[1])*a.bob[0]:0,0,1];}if(a.bob)return [1,0,0,0,0,1,0,0,0,0,1,0,0,Math.sin(t*a.bob[1])*a.bob[0],0,1];return I4;}
    function compile(vs,fs){const sh=(t,src)=>{const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;};
        const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,vs));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
        const u={},a={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name;u[n]=gl.getUniformLocation(p,n);}for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);i++){const n=gl.getActiveAttrib(p,i).name;a[n]=gl.getAttribLocation(p,n);}return {p,u,a};}
    function upload(data){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data instanceof Float32Array?data:new Float32Array(data),gl.STATIC_DRAW);return {b,n:data.length/10};}
    // SKM: enquanto as partes de uma Gem são desenhadas, devolve a matriz final de outra parte (para as juntas contínuas)
    let SKM=null;const JF=new Float32Array(64);
    function joint(m){const a=prog.a;if(a.aJ===undefined)return;if(m.J&&SKM){gl.bindBuffer(gl.ARRAY_BUFFER,m.J.b);gl.enableVertexAttribArray(a.aJ);gl.vertexAttribPointer(a.aJ,2,gl.FLOAT,false,8,0);JF.fill(0);m.J.nb.forEach((nm,k)=>{const q=SKM(nm);if(q)JF.set(q,k*16);});gl.uniformMatrix4fv(prog.u['uJ[0]'],false,JF);}else{gl.disableVertexAttribArray(a.aJ);gl.vertexAttrib2f(a.aJ,0,0);}}
    function attachJ(rig,b){let jw=null;try{jw=M().joints&&M().joints(rig);}catch(e){}if(!jw)return;for(const n in jw)if(b[n]){const bb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bb);gl.bufferData(gl.ARRAY_BUFFER,jw[n].J,gl.STATIC_DRAW);b[n].J={b:bb,nb:jw[n].nb};}}
    function drawBuf(m,M4,alpha,mono,tint){const u=prog.u,a=prog.a;joint(m);gl.bindBuffer(gl.ARRAY_BUFFER,m.b);
        gl.enableVertexAttribArray(a.aP);gl.vertexAttribPointer(a.aP,3,gl.FLOAT,false,40,0);gl.enableVertexAttribArray(a.aN);gl.vertexAttribPointer(a.aN,3,gl.FLOAT,false,40,12);gl.enableVertexAttribArray(a.aC);gl.vertexAttribPointer(a.aC,3,gl.FLOAT,false,40,24);gl.enableVertexAttribArray(a.aE);gl.vertexAttribPointer(a.aE,1,gl.FLOAT,false,40,36);
        gl.uniformMatrix4fv(u.uM,false,M4);gl.uniform1f(u.uAlpha,alpha==null?1:alpha);gl.uniform4fv(u.uMono,mono?[mono[0],mono[1],mono[2],.92]:[0,0,0,0]);gl.uniform3fv(u.uTint,tint||[0,0,0]);gl.drawArrays(gl.TRIANGLES,0,m.n);}
    const RIGS=new Map();
    function rigOf(o){const k=JSON.stringify(o);let r=RIGS.get(k);if(r!==undefined)return r;let rig=null;try{rig=M().rig(o);}catch(e){console.error(e);}if(!rig){RIGS.set(k,null);return null;}rig.desc=o;try{M().joints&&M().joints(rig);}catch(e){}const b={};for(const n in rig.parts)b[n]=upload(rig.parts[n].data);attachJ(rig,b);r={rig,b};RIGS.set(k,r);return r;}

    // ------------------------------------------------------------ interface
    const CSS='.venue3d{position:fixed;inset:0;z-index:9000;background:#07040f;color:#f3e8ff;font-family:"Exo 2",system-ui,sans-serif;touch-action:none}.venue3d canvas{position:absolute;inset:0;width:100%;height:100%;display:block}'+
        '.vn-top{position:absolute;left:12px;right:12px;top:10px;display:flex;gap:10px;align-items:flex-start;pointer-events:none}.vn-title{flex:1;min-width:0;background:rgba(14,8,30,.72);border:1px solid rgba(201,166,255,.35);border-radius:12px;padding:8px 12px;backdrop-filter:blur(4px)}'+
        '.vn-title b{display:block;font-size:15px}.vn-title small{display:block;opacity:.82;font-size:12px;line-height:1.35;margin-top:2px}.vn-x{pointer-events:auto;width:38px;height:38px;border-radius:10px;border:1px solid rgba(201,166,255,.45);background:rgba(14,8,30,.8);color:#fff;font-size:20px;cursor:pointer}'+
        '.vn-bar{position:absolute;left:12px;right:12px;bottom:12px;display:flex;flex-wrap:wrap;gap:6px;justify-content:center}.vn-bar button{border:1px solid rgba(201,166,255,.45);background:rgba(14,8,30,.8);color:#f3e8ff;border-radius:10px;padding:8px 12px;font:600 13px "Exo 2",system-ui,sans-serif;cursor:pointer}.vn-bar button.on{background:rgba(124,58,237,.55);border-color:#c4b5fd}.vn-bar button:disabled{opacity:.45;cursor:default}'+
        '.vn-duel{position:absolute;left:50%;top:84px;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;gap:6px 18px;align-items:center;background:rgba(14,8,30,.72);border:1px solid rgba(201,166,255,.35);border-radius:12px;padding:6px 12px;font-size:12px;pointer-events:none;max-width:calc(100% - 24px)}.vn-duel i{display:inline-block;width:90px;height:7px;background:#3a2d5c;border-radius:4px;vertical-align:middle;margin-left:6px;overflow:hidden}.vn-duel i b{display:block;height:100%;background:#7ee08a}'+
        '.vn-duel[hidden]{display:none}.vn-bubbles{position:absolute;inset:0;pointer-events:none;overflow:hidden}.vn-bub{position:absolute;transform:translate(-50%,-100%);max-width:220px;background:rgba(255,250,255,.92);color:#2a1840;border-radius:10px;padding:5px 9px;font-size:12px;line-height:1.3;box-shadow:0 2px 8px rgba(0,0,0,.25)}.vn-bub b{display:block;font-size:10px;color:#7c3aed}.vn-bub:after{content:"";position:absolute;left:50%;bottom:-6px;margin-left:-6px;border:6px solid transparent;border-bottom:0;border-top-color:rgba(255,250,255,.92)}.vn-load{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:14px;opacity:.85;pointer-events:none}@media (max-width:600px){.vn-title small{font-size:11px}.vn-bar button{padding:7px 9px;font-size:12px}}';
    function ensureDom(){if(root)return true;const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
        root=document.createElement('div');root.className='venue3d';root.id='venue3d';root.style.display='none';root.innerHTML='<canvas></canvas><div class="vn-bubbles"></div><div class="vn-load">Preparando o cenário…</div><div class="vn-top"><div class="vn-title"></div><button class="vn-x" aria-label="Fechar">×</button></div><div class="vn-duel" hidden></div><div class="vn-bar"></div>';
        document.body.appendChild(root);canvas=root.querySelector('canvas');gl=canvas.getContext('webgl',{antialias:true,alpha:false});if(!gl){root.remove();root=null;return false;}
        try{prog=compile(VS,FS);tprog=compile(TVS,TFS);}catch(e){console.error(e);root.remove();root=null;return false;}
        root.querySelector('.vn-x').onclick=close;
        canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);V.ptr.set(e.pointerId,[e.clientX,e.clientY]);V.auto=false;if(V.ptr.size===2){const [a,b]=[...V.ptr.values()];V.pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),dist:V.dist};}});
        canvas.addEventListener('pointermove',e=>{const p=V.ptr.get(e.pointerId);if(!p)return;if(V.ptr.size===2&&V.pinch){V.ptr.set(e.pointerId,[e.clientX,e.clientY]);const [a,b]=[...V.ptr.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]);V.dist=clamp(V.pinch.dist*V.pinch.d/Math.max(20,d),V.cam.min,V.cam.max);return;}
            const dx=e.clientX-p[0],dy=e.clientY-p[1];V.ptr.set(e.pointerId,[e.clientX,e.clientY]);V.yaw-=dx*.006;V.pitch=clamp(V.pitch-dy*.005,-1.35,.5);});
        const up=e=>{V.ptr.delete(e.pointerId);if(V.ptr.size<2)V.pinch=null;};canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
        canvas.addEventListener('wheel',e=>{e.preventDefault();V.dist=clamp(V.dist*Math.exp(e.deltaY*.0012),V.cam.min,V.cam.max);V.auto=false;},{passive:false});
        window.addEventListener('keydown',e=>{if(V.on&&e.key==='Escape'){e.stopPropagation();close();}},true);
        return true;}
    function bar(){const B=root.querySelector('.vn-bar'),L=list(V.pid);let h=L.map(k=>'<button class="'+(k===V.kind?'on':'')+'" data-k="'+k+'">'+KINDS[k].ic+' '+esc(KINDS[k].n)+'</button>').join('');
        if(INSIDE[V.kind])h+='<button data-a="in">'+(V.inside?'🚪 Sair':'🚪 Entrar')+'</button>';if(V.kind==='arena'&&!V.inside)h+='<button data-a="duel"'+(V.duel&&!V.duel.over||V.tour&&!V.tour.done?' disabled':'')+'>⚔ '+(V.duel?'Novo duelo':'Começar um duelo')+'</button>';
        if(V.kind==='tribunal'){const c=trialCase();h+=c?'<button data-a="trial">⚖ Presidir a sessão</button>':'<button disabled>⚖ Nenhum julgamento em andamento</button>';}
        if(V.kind==='temple')h+='<button data-a="rite">🙏 Cerimônia</button>';
        h+='<button data-a="spin">'+(V.auto?'⏸ Parar giro':'⟳ Girar')+'</button>';
        B.innerHTML=h;B.querySelectorAll('button[data-k]').forEach(b=>b.onclick=()=>open(V.pid,b.dataset.k));
        B.querySelectorAll('button[data-a]').forEach(b=>b.onclick=()=>{const a=b.dataset.a;if(a==='duel')startDuel();else if(a==='trial'){const c=trialCase();if(c&&window.GempireTribunal)GempireTribunal.open(c.id);}else if(a==='rite'){V.rit=performance.now()/1000;}else if(a==='spin'){V.auto=!V.auto;}else if(a==='in'){open(V.pid,V.kind,{inside:!V.inside});return;}bar();});}
    function title(){const p=planetOf(V.pid),k=KINDS[V.kind];root.querySelector('.vn-title').innerHTML='<b>'+k.ic+' '+esc(V.inside&&INSIDE[V.kind]?INSIDE[V.kind]:k.n)+' · '+esc((p&&p.shortName)||'')+'</b><small>'+esc(V.scene?V.scene.desc:k.d)+'</small><small>'+esc(k.d)+'</small>';}
    function freeScene(){V.bufs.forEach(b=>b&&b.buf&&gl.deleteBuffer(b.buf.b));V.bufs=[];if(V.sky){gl.deleteBuffer(V.sky.b);V.sky=null;}if(V.planetTex){gl.deleteTexture(V.planetTex.tex);gl.deleteBuffer(V.planetTex.b);V.planetTex=null;}dropDuel();V.scene=null;}
    function open(pid,kind,opts){pid=pid||(typeof state!=='undefined'&&state.activeColonyPlanetId)||'homeworld';const L=list(pid);if(!L.length)return false;if(!L.includes(kind))kind=L[0];if(!ensureDom())return false;
        V.on=true;V.pid=pid;V.kind=kind;V.inside=!!(opts&&opts.inside)&&!!INSIDE[kind];root.style.display='block';root.querySelector('.vn-load').style.display='flex';root.querySelector('.vn-duel').hidden=true;freeScene();title();bar();
        setTimeout(()=>{try{build(opts||{});}catch(e){console.error(e);}root.querySelector('.vn-load').style.display='none';title();bar();if(!raf){last=performance.now();raf=requestAnimationFrame(frame);}},30);return true;}
    function build(opts){const E=envOf(V.pid,V.kind);if(!E)return;E.session=V.kind==='tribunal'?trialCase():null;V.E=E;
        const sc=V.inside&&INSIDE[V.kind]?buildInterior(E,V.kind):V.kind==='kindergarten'?buildKindergarten(E):V.kind==='tribunal'?buildTribunal(E):V.kind==='temple'?buildTemple(E):V.kind==='arena'?buildArena(E):V.kind==='lunar'?buildLunar(E):buildTower(E,V.kind);V.scene=sc;
        E.court=E.court||null;addCourt(sc,E);E.shTint=GempireLook.shadowTint(mix(E.sky.zen,E.amb1,.35));E.rim=mix(E.sky.hor,[1,1,1],.3).map(v=>v*.8);V.lights=GempireLook.lights(sc.statics.filter(x=>x&&!(x.alpha<1)).map(x=>x.data),{gain:.7});sc.statics.forEach(s=>{if(s&&s.data&&s.data.length)V.bufs.push({buf:upload(s.data),alpha:s.alpha,anim:s.anim});});V.sky=upload(skyMesh(E));
        sc.ents.forEach(e=>rigOf(e.o));V.cam=sc.cam;V.t=sc.cam.t.slice();V.yaw=sc.cam.yaw;V.pitch=sc.cam.pitch;V.dist=sc.cam.dist;V.auto=true;
        if(sc.planet)makePlanetTex(E);if(opts.tour&&V.kind==='arena'){V.tour=Object.assign({i:0,done:false},opts.tour);tourBout();}else V.tour=null;if(opts.duel&&V.kind==='arena')startDuel();}
    function makePlanetTex(E){try{const p=E.p,surf=getPlanetArtSurface(p),c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d');
            PA().drawPlanet(ctx,{cx:256,cy:256,radius:200,surface:surf,rotation:(p.orbitAngle||0)+.8,time:0,atmosphere:(p.colors&&p.colors.atmosphere)||'#8b7bd8',maxResolution:400});
            const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
            const d=norm([-.55,.42,-.72]),c0=d.map(v=>v*1400),u=norm(cross(d,[0,1,0])),v=cross(u,d),s=520,P=(a,b)=>[c0[0]+u[0]*a*s+v[0]*b*s,c0[1]+u[1]*a*s+v[1]*b*s,c0[2]+u[2]*a*s+v[2]*b*s];
            const q=[[P(-1,-1),[0,1]],[P(1,-1),[1,1]],[P(1,1),[1,0]],[P(-1,1),[0,0]]],arr=[];[0,1,2,0,2,3].forEach(i=>arr.push(...q[i][0],...q[i][1]));const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);V.planetTex={tex,b};}catch(e){console.error(e);}}
    function close(){V.on=false;if(raf)cancelAnimationFrame(raf);raf=0;if(root)root.style.display='none';if(gl)freeScene();}

    // ------------------------------------------------------------ duelo na arena
    const FIGHT=[['quartz',['espada','machado','martelo','clava','escudo','manoplas']],['jasper',['espada','machado','martelo','clava']],['amethyst',['machado','martelo','clava','espada']],['agate',['chicote']],['ruby',[null]],['topaz',[null]],['nephrite',[null]],['peridot',[null]],['bismuth',['b_martelo','b_machado','b_maca']],['lapis',[null]],['emerald',[null]],['pearl',[null]]];
    const CN={quartz:'Quartzo',jasper:'Jaspe',amethyst:'Ametista',agate:'Ágata',ruby:'Rubi',topaz:'Topázio',nephrite:'Nefrita',peridot:'Peridoto',bismuth:'Bismuto',lapis:'Lápis-lazúli',emerald:'Esmeralda',pearl:'Pérola'};
    function fighters(){let cz={};try{cz=getPlanetCensus(V.pid)||{};}catch(e){}const ok=FIGHT.filter(([c])=>(Number(cz[c])||0)>0);const pool=ok.length>=1?ok:FIGHT.slice(0,4);const R=Math.random;
        const one=k=>{const [c,ws]=pool[Math.floor(R()*pool.length)],w=ws[Math.floor(R()*ws.length)],seed='duel'+Math.floor(R()*1e6),o=gOpt(c,seed,w?{weapon:w}:null);const fac=String.fromCharCode(65+Math.floor(R()*26))+(1+Math.floor(R()*9))+String.fromCharCode(65+Math.floor(R()*26));return {o,name:CN[c]+' Faceta '+fac};};
        return [one(0),one(1)];}
    function startDuel(){if(V.kind!=='arena'||!V.scene)return;V.tour=null;const [a,b]=fighters(),A=M().rig(a.o),Bf=M().rig(b.o);if(!A||!Bf)return;A.desc=a.o;Bf.desc=b.o;let D=null;try{D=M().duel(A,Bf,{seed:1+Math.floor(Math.random()*1e5)});}catch(e){console.error(e);return;}
        liveDuel(D,[a.name,b.name],[A,Bf]);}
    function dropDuel(){const d=V.duel;if(d&&gl)d.rg.forEach(r=>{if(r&&RR2.has(r.rig)){for(const n in r.b)gl.deleteBuffer(r.b[n].b);RR2.delete(r.rig);}});V.duel=null;}
    function liveDuel(D,names,rigs,cap){dropDuel();V.duel={D,names,rg:rigs.map(rigOfRig),k:0,acc:0,t:0,over:false,win:null,info:{},cap:cap||''};V.auto=false;V.dist=12.5;V.pitch=-.42;bar();}
    // Torneio de campeãs (audiências): o resultado já foi decidido no texto. Para a luta 3D bater com ele,
    // a arena ensaia a luta (o duelo é determinístico por semente) até achar uma em que vence a campeã certa.
    const CH={'Ametista':['amethyst','ametista'],'Jaspe':['jasper',null],'Ágata':['agate',null],'Carneliana':['quartz','cornalina'],'Citrino':['quartz','citrino'],'Quartzo Rosa':['quartz','rosa'],'Quartzo Fumê':['quartz','fume'],'Olho de Tigre':['jasper','areia']};
    const CW={chicote:'chicote',machado:'machado',manoplas:'manoplas','maça':'clava','lança':'espada',escudo:'escudo'};
    function champOpt(c){const [cs,vr]=CH[c.gem]||['quartz',null];return gOpt(cs,'champ_'+c.name,Object.assign({weapon:CW[c.weapon]||'espada'},vr?{variant:vr}:{}));}
    function rehearse(oa,ob,win){let best=1;for(let sd=1;sd<=14;sd++){const A=M().rig(oa),B=M().rig(ob);A.desc=oa;B.desc=ob;let D;try{D=M().duel(A,B,{seed:sd});}catch(e){return 1;}let w=null;for(let k=1;k<=60*90&&w==null;k++){const ev=D.step(k/60)||[];for(const e of ev)if(e.type==='round')w=e.win;}if(w===win)return sd;if(w!=null)best=best||sd;}return best;}
    function tourBout(){const T=V.tour;if(!T)return;const b=T.bouts[T.i];if(!b){V.tour.done=true;return;}const oa=champOpt(b.a),ob=champOpt(b.b);root.querySelector('.vn-load').style.display='flex';root.querySelector('.vn-load').textContent='As campeãs entram na arena…';
        setTimeout(()=>{let sd=1;try{sd=rehearse(oa,ob,b.win);}catch(e){console.error(e);}const A=M().rig(oa),B=M().rig(ob);A.desc=oa;B.desc=ob;let D=null;try{D=M().duel(A,B,{seed:sd});}catch(e){console.error(e);}root.querySelector('.vn-load').style.display='none';root.querySelector('.vn-load').textContent='Preparando o cenário…';if(!D)return;
            const cap=T.bouts.length>1?(T.i===T.bouts.length-1?'Final do torneio':'Luta '+(T.i+1)+' de '+T.bouts.length):'Torneio de campeãs';liveDuel(D,[b.a.name+' ('+b.a.owner+')',b.b.name+' ('+b.b.owner+')'],[A,B],cap);},40);}
    function tournament(tour){if(!tour||!tour.bouts||!tour.bouts.length)return false;const pid=arenaPlanet();if(!pid)return false;return open(pid,'arena',{tour});}
    function arenaPlanet(){try{const cur=state.activeColonyPlanetId||'homeworld';if(list(cur).includes('arena'))return cur;return Object.keys(PLANETS).find(id=>list(id).includes('arena'))||null;}catch(e){return null;}}
    function stepDuel(dt){const d=V.duel;if(!d)return;
        if(d.over){d.t+=Math.min(dt,.1);if(V.tour&&!V.tour.done&&d.t>d.endT+4.5&&!d.next){d.next=true;V.tour.i++;if(V.tour.i<V.tour.bouts.length)tourBout();else{V.tour.done=true;bar();}}}
        else{d.acc+=Math.min(dt,.25);let n=0;while(!d.over&&d.acc>=1/60&&n<8){d.acc-=1/60;n++;d.k++;d.t=d.k/60;let ev=[];try{ev=d.D.step(d.t)||[];}catch(e){console.error(e);d.over=true;d.endT=d.t;}for(const e of ev)if(e.type==='round'){d.over=true;d.win=e.win;d.endT=d.t;bar();}if(d.t>90&&!d.over){d.over=true;d.win=null;d.endT=d.t;bar();}}}
        const el=root.querySelector('.vn-duel');el.hidden=false;const F=d.D.F,hp=i=>Math.max(0,Math.round(F[i]?F[i].hp:0));
        const fin=V.tour&&V.tour.done&&V.tour.winner;
        el.innerHTML=(d.cap?'<small style="opacity:.8">'+esc(d.cap)+'</small>':'')+[0,1].map(i=>'<span'+(d.over&&d.win===i?' style="color:#fde68a"':'')+'>'+(d.over&&d.win===i?'🏆 ':'')+esc(d.names[i])+'<i><b style="width:'+hp(i)+'%;background:'+(hp(i)>40?'#7ee08a':'#f08a6b')+'"></b></i></span>').join('<b>×</b>')+(d.over?'<small>'+(fin?'🏆 '+esc(fin.name)+' vence o torneio por '+esc(fin.owner)+'!':d.win==null?'Empate: a Diamante encerrou o duelo.':'A arena aplaude!')+'</small>':'');}
    function drawDuel(t){const d=V.duel;if(!d)return;const sc=V.scene.arena,BM=[1,0,0,0,0,1,0,0,0,0,1,0,0,sc.y,0,1];
        d.D.F.forEach((f,i)=>{let pa=null;try{pa=d.D.poseAt(i,d.t);}catch(e){}if(!pa)return;const rg=i<2&&d.rg[i].rig===f.rig?d.rg[i]:rigOfRig(f.rig);if(!rg)return;const MW=mul(BM,pa.W);
            if(pa.poof!=null){const info=d.info[i]||(d.info[i]=M().poofInfo(f.rig.desc||{caste:'quartz'}));const PS=M().poofAt(info,pa.poof);if(PS.body.show){const k=PS.body.scale,h2=info.H*.5,MB=mul(MW,[k,0,0,0,0,k,0,0,0,0,k,0,0,h2*(1-k),0,1]),PM=M().poseMatrices(f.rig,pa.clip,pa.t,pa.o);SKM=nm=>PM[nm]&&mul(MB,PM[nm]);for(const n in rg.b)if(!f.rig.parts[n].alpha)drawBuf(rg.b[n],mul(MB,PM[n]),1,null,[PS.body.flash,PS.body.flash,PS.body.flash]);SKM=null;}
                d.sb=d.sb||{};PS.stones.forEach((SM,j)=>{if(!SM)return;const key=i+':'+j;if(!d.sb[key])d.sb[key]=upload(M().stoneMesh(info.stones[j]).data);drawBuf(d.sb[key],mul(MW,SM));});return;}
            const PM=M().poseMatrices(f.rig,pa.clip,pa.t,pa.o);let glow=null;try{glow=M().fxOf(f.rig,pa.clip,pa.t,pa.o).glow||null;}catch(e){}SKM=nm=>PM[nm]&&mul(MW,PM[nm]);for(const n in rg.b){if(f.rig.parts[n].alpha||pa.hide&&pa.hide.includes(n))continue;drawBuf(rg.b[n],mul(MW,PM[n]),1,null,glow);}SKM=null;});
        if(d.D.drops){let DR=[];try{DR=d.D.drops(d.t)||[];}catch(e){}DR.forEach(dr=>{const f=d.D.F[dr.i],rg=f&&rigOfRig(f.rig);if(rg&&rg.b[dr.part])drawBuf(rg.b[dr.part],mul(BM,dr.M));});}}
    const RR2=new WeakMap();function rigOfRig(rig){if(!rig)return null;for(const r of RIGS.values())if(r&&r.rig===rig)return r;let r=RR2.get(rig);if(!r){try{M().joints&&M().joints(rig);}catch(e){}const b={};for(const n in rig.parts)b[n]=upload(rig.parts[n].data);attachJ(rig,b);r={rig,b};RR2.set(rig,r);}return r;}

    // ------------------------------------------------------------ quadro
    function frame(now){raf=V.on?requestAnimationFrame(frame):0;if(!V.on)return;const dt=Math.min(.1,(now-last)/1000);last=now;const t=now/1000;
        const dpr=Math.min(window.devicePixelRatio||1,1.75),w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
        if(V.post===undefined)V.post=GempireLook.post(gl);const PP=V.post,usePost=!!(PP&&PP.begin(w,h));
        gl.viewport(0,0,w,h);const E=V.E;const fog=E?E.fog:[.05,.03,.1];gl.clearColor(fog[0],fog[1],fog[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);if(!E||!V.scene){if(usePost)PP.end({ao:0,bloom:0});return;}
        if(V.auto&&!V.duel)V.yaw+=dt*.05;
        let tgt=V.t;if(V.duel){const F=V.duel.D.F.filter(f=>!f.gone);if(F.length){const mx=F.reduce((a,f)=>a+f.pos[0],0)/F.length,mz=F.reduce((a,f)=>a+f.pos[1],0)/F.length;V.dt=V.dt||[mx,2,mz];V.dt[0]+=(mx-V.dt[0])*.06;V.dt[2]+=(mz-V.dt[2])*.06;tgt=[V.dt[0],2.2,V.dt[2]];}stepDuel(dt);}else V.dt=null;
        const cp=Math.cos(V.pitch),f=[-Math.sin(V.yaw)*cp,Math.sin(V.pitch),-Math.cos(V.yaw)*cp],eye=[tgt[0]-f[0]*V.dist,tgt[1]-f[1]*V.dist,tgt[2]-f[2]*V.dist];
        const VP=mul(persp(.95,w/Math.max(1,h),.15,4000),lookAt(eye,tgt));V.vp=VP;stepCourt(dt,t);stepKG(dt,t);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
        gl.useProgram(prog.p);const u=prog.u;gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform3fv(u.uEye,eye);gl.uniform3fv(u.uFog,fog);gl.uniform3fv(u.uAmb0,E.amb0);gl.uniform3fv(u.uAmb1,E.amb1);gl.uniform3fv(u.uKey,E.key);gl.uniform3fv(u.uKeyDir,E.sunDir||[0,1,0]);
        gl.uniform3fv(u.uShTint,E.shTint||[.7,.65,1]);gl.uniform3fv(u.uRim,E.rim||[.5,.5,.6]);GempireLook.setLights(gl,prog,V.lights);
        gl.uniform1f(u.uFogD,0);drawBuf(V.sky,[1,0,0,0,0,1,0,0,0,0,1,0,eye[0],eye[1],eye[2],1]);gl.clear(gl.DEPTH_BUFFER_BIT);
        if(V.planetTex){gl.useProgram(tprog.p);gl.uniformMatrix4fv(tprog.u.uVP,false,mul(VP,[1,0,0,0,0,1,0,0,0,0,1,0,eye[0],eye[1],eye[2],1]));gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,V.planetTex.tex);gl.uniform1i(tprog.u.uS,0);gl.bindBuffer(gl.ARRAY_BUFFER,V.planetTex.b);const a=tprog.a;
            gl.enableVertexAttribArray(a.aP);gl.vertexAttribPointer(a.aP,3,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(a.aT);gl.vertexAttribPointer(a.aT,2,gl.FLOAT,false,20,12);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);gl.drawArrays(gl.TRIANGLES,0,6);gl.depthMask(true);gl.disable(gl.BLEND);gl.disableVertexAttribArray(a.aT);gl.useProgram(prog.p);}
        gl.uniform1f(u.uFogD,E.fogD);
        V.bufs.forEach(b=>{if(!(b.alpha<1))drawBuf(b.buf,animM(b,t));});
        const rite=V.rit&&t-V.rit<9;
        V.scene.ents.forEach(e=>{if(e.hide)return;const r=rigOf(e.o);if(!r)return;let clip=e.clip||'idle';if(e.rit&&rite)clip=e.rit;if(!r.rig.clips||!r.rig.clips.includes(clip))clip='idle';const s=e.s||1,EM=model(e.x,e.y,e.z,e.yaw||0,s);let PM;try{const L=r.rig.legLen||.6;PM=M().poseMatrices(r.rig,clip,t+(e.ph||0),clip==='walk'?{freq:Math.min(2.6,(e.sp||.85)/(4*L*.41))}:{});}catch(er){return;}
            const glow=e.id==='statue'&&rite?[.08,.06,.12]:null;SKM=nm=>PM[nm]&&mul(EM,PM[nm]);for(const n in r.b){const al=r.rig.parts[n].alpha;if(al)continue;drawBuf(r.b[n],mul(EM,PM[n]),1,e.mono||null,glow);}SKM=null;});
        drawDuel(t);drawBubbles();
        gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);V.bufs.forEach(b=>{if(b.alpha<1)drawBuf(b.buf,animM(b,t),b.alpha);});gl.depthMask(true);gl.disable(gl.BLEND);
        if(usePost)PP.end({near:.15,far:4000,fov:.95,aoWorld:1.1,ao:.85,tint:E.shTint,bloom:.5});
    }

    // ------------------------------------------------------------ cartão na Crosta
    function card(pid){const L=list(pid);const noMg=colonized(planetOf(pid))&&!morganites();if(L.length&&noMg)return '<div class="vn-card" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">'+L.map(k=>'<button class="btn" style="padding:5px 9px;font-size:12px" onclick="GempireVenues.open(\''+esc(pid)+'\',\''+k+'\')">'+KINDS[k].ic+' '+esc(KINDS[k].n)+'</button>').join('')+'<small style="width:100%;opacity:.75">🏛 Sem Morganitas no Império: nenhuma estrutura da aristocracia foi projetada ainda.</small></div>';if(!L.length){const p=planetOf(pid);return colonized(p)&&!morganites()?'<div class="vn-card" style="margin-top:8px"><small style="opacity:.75">🏛 Sem Morganitas no Império: nenhuma estrutura da aristocracia foi projetada ainda.</small></div>':'';}return '<div class="vn-card" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px"><small style="width:100%;opacity:.8">🏛 Cenários da colônia</small>'+L.map(k=>'<button class="btn" style="padding:5px 9px;font-size:12px" onclick="GempireVenues.open(\''+esc(pid)+'\',\''+k+'\')">'+KINDS[k].ic+' '+esc(KINDS[k].n)+'</button>').join('')+'</div>';}
    window.GempireVenues={open,close,list,card,tournament,arenaPlanet,towersOf,injectorsOf,KINDS,_V:V,_env:envOf,isOpen:()=>V.on};
})();

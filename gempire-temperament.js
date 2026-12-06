/* =========================================================================
 * GEMPIRE · Temperamento das Gems
 *
 * Cada Gem nasce com um traço. O jogo conta Gems por casta, então o
 * temperamento é guardado por planeta e casta (planet.temper[casta][traço])
 * e reconciliado com o censo: Gems novas sorteiam um traço, Gems perdidas
 * saem proporcionalmente.
 *   Devota     obedece a tudo sem questionar; sem personalidade. Nunca muda.
 *   Obediente  a mais comum; às vezes tem desejos próprios (pedidos à Diamante).
 *   Temida     obedece por medo. Se o medo afrouxa, vira Afrontosa.
 *   Covarde    rebelde, mas foge da luta. Comum em off-colors defeituosas.
 *   Afrontosa  propensa à revolta violenta.
 * ========================================================================= */
(function(){
    'use strict';
    const TRAITS={
        devota:{label:'Devota',plural:'Devotas',color:'#c4b5fd',icon:'✦',desc:'Obedece sem questionar. Não gera dissidência nem se rebela.'},
        obediente:{label:'Obediente',plural:'Obedientes',color:'#6ee7b7',icon:'●',desc:'A maioria. Às vezes pede algo à Diamante.'},
        temida:{label:'Temida',plural:'Temidas',color:'#f2cf86',icon:'▲',desc:'Obedece por medo. Sem ordem e guarnição, vira Afrontosa.'},
        covarde:{label:'Covarde',plural:'Covardes',color:'#94a3b8',icon:'◌',desc:'Rebelde de coração, mas foge da luta. Comum em off-colors.'},
        afrontosa:{label:'Afrontosa',plural:'Afrontosas',color:'#fb7185',icon:'✕',desc:'Propensa à revolta violenta. Fortalece os rebeldes.'}
    };
    const KEYS=Object.keys(TRAITS);
    // Peso de cada traço sobre a dissidência da mineração e a força da guarnição.
    const DISSENT={devota:0,obediente:1,temida:.6,covarde:1.3,afrontosa:2};
    const FIGHT={devota:1.2,obediente:1,temida:.85,covarde:.3,afrontosa:.6};
    const SKIP=new Set(['prime','offcolor']);
    const activeId=()=>state.activeColonyPlanetId||'homeworld';
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    const label=c=>(typeof FOUNDING_GEM_DATA!=='undefined'&&FOUNDING_GEM_DATA[c]?.label)||c;
    const plural=(c,n)=>{const l=label(c);return n===1||/s$/.test(l)?l:l+'s';};
    function censusOf(p){try{return typeof getPlanetCensus==='function'?getPlanetCensus(p.id)||{}:(p.id===activeId()?state.census:{});}catch(e){return {};}}
    function store(p){if(!p.temper||typeof p.temper!=='object')p.temper={};return p.temper;}
    function offShare(p,caste,count){
        const off=p.offColors||{},groups=off.groups||{};
        const vis=Object.entries(groups).filter(([k])=>k.split('|')[0]===caste).reduce((a,[,n])=>a+(Number(n)||0),0);
        const c=censusOf(p),total=Object.entries(c).filter(([k])=>!SKIP.has(k)).reduce((a,[,v])=>a+(Number(v)||0),0)||1;
        return Math.min(1,vis/Math.max(1,count)+(Number(off.hidden)||0)/total);
    }
    function policy(){return window.GempireOffColors?GempireOffColors.policy():'recycle';}
    function stance(p){try{return window.GempireResistance?GempireResistance.stanceOf(GempireResistance.governorOf(p)):null;}catch(e){return null;}}
    function comfort(p){try{return typeof getMorganitePlanetStats==='function'?getMorganitePlanetStats(p.id).comfort:0;}catch(e){return 0;}}
    // Hierarquia social: quanto mais alta a casta, mais rara a rebeldia e menor a obediência por medo.
    // A aristocracia obedece por posição; operárias, soldados e serventes carregam os traços desobedientes.
    const TIER_REBEL={A:.04,B:.08,C:.6,D:1,E:1.15},TIER_FEAR={A:.35,B:.6,C:.9,D:1,E:1.1};
    let tierMap=null;
    function tierOf(caste){
        if(!tierMap){tierMap={ruby:'D'};try{(typeof GEM_HIERARCHY!=='undefined'?GEM_HIERARCHY:[]).forEach(t=>t.entries.forEach(([k])=>tierMap[k]=t.tier));}catch(e){}}
        return tierMap[caste]||'D';
    }
    function rebelFactor(caste){return TIER_REBEL[tierOf(caste)]??1;}
    function weights(p,caste,count){
        const w={devota:10,obediente:55,temida:18,covarde:7,afrontosa:10};
        if(caste==='pearl')w.devota+=40;
        if(['ruby','topaz','agate'].includes(caste)){w.devota+=15;w.afrontosa+=4;}
        if(caste==='quartz')w.temida+=5;
        if(caste==='bismuth')w.afrontosa+=6;
        if(caste==='peridot')w.obediente+=10;
        if(['sapphire','morganite','aquamarine','emerald','jade','zircon','demantoid','hessonite','pyrope'].includes(caste)){w.obediente+=20;w.covarde=Math.max(1,w.covarde-4);}
        const off=offShare(p,caste,count);
        w.covarde+=60*off;w.afrontosa+=15*off;w.devota*=1-off;
        const pol=policy();
        if(pol==='purge'||pol==='recycle'){w.temida+=15;w.afrontosa+=6;}
        else if(['tolerate','sanctuary','citizen'].includes(pol)){w.obediente+=10;w.temida=Math.max(2,w.temida-10);}
        const d=Number(p.dissent)||0;w.afrontosa+=d/10;w.obediente=Math.max(5,w.obediente-d/10);
        const st=stance(p);if(st&&st.label==='Linha-dura')w.temida+=10;else if(st&&st.label==='Conciliadora')w.obediente+=10;
        w.obediente+=comfort(p)/2;
        // Gems de rank baixo (C, D) são mais propensas à desobediência; as de rank alto, menos.
        if(window.GempireQuality){const f=GempireQuality.factor(p,caste);if(f<1){w.afrontosa+=(1-f)*30;w.covarde+=(1-f)*25;}else{w.devota+=(f-1)*20;w.obediente+=(f-1)*20;}}
        // Aplicado por último: nem dissidência nem defeito tornam uma aristocrata facilmente rebelde.
        const tier=tierOf(caste),rf=rebelFactor(caste);
        w.covarde*=rf;w.afrontosa*=rf;w.temida*=TIER_FEAR[tier]??1;
        if(tier==='A'||tier==='B')w.obediente+=25;
        return w;
    }
    function roll(w,n){
        const out={},tot=KEYS.reduce((a,k)=>a+Math.max(0,w[k]),0)||1;
        for(let i=0;i<n;i++){let r=Math.random()*tot;for(const k of KEYS){r-=Math.max(0,w[k]);if(r<=0){out[k]=(out[k]||0)+1;break;}}}
        return out;
    }
    function sumOf(t){return KEYS.reduce((a,k)=>a+(Number(t&&t[k])||0),0);}
    // Remove n Gems de uma casta. Sem preferência, sai proporcionalmente; com prefer, essas saem primeiro.
    function removeFrom(t,n,prefer){
        let left=n;const out={};
        (prefer||[]).forEach(k=>{const m=Math.min(left,Number(t[k])||0);if(m>0){t[k]-=m;out[k]=(out[k]||0)+m;left-=m;}});
        while(left>0){const total=sumOf(t);if(total<=0)break;
            let r=Math.random()*total;for(const k of KEYS){r-=Number(t[k])||0;if(r<=0){t[k]-=1;out[k]=(out[k]||0)+1;left--;break;}}}
        return out;
    }
    function reconcile(p){
        const t=store(p),c=censusOf(p);
        Object.keys(t).forEach(caste=>{if(!(Number(c[caste])>0))delete t[caste];});
        Object.entries(c).forEach(([caste,v])=>{
            if(SKIP.has(caste))return;const want=Math.max(0,Math.floor(Number(v)||0));if(!want){delete t[caste];return;}
            const cur=t[caste]=t[caste]||{};const have=sumOf(cur);
            if(want>have){const add=roll(weights(p,caste,want),want-have);KEYS.forEach(k=>cur[k]=(Number(cur[k])||0)+(add[k]||0));}
            else if(want<have)removeFrom(cur,have-want);
        });
    }
    function totals(planets){
        const out={};KEYS.forEach(k=>out[k]=0);
        (planets||[]).forEach(p=>Object.values(store(p)).forEach(t=>KEYS.forEach(k=>out[k]+=Number(t[k])||0)));
        out.total=KEYS.reduce((a,k)=>a+out[k],0);return out;
    }
    function shares(p){const t=totals([p]);const s={};KEYS.forEach(k=>s[k]=t.total?t[k]/t.total:0);s.total=t.total;return s;}
    // O medo se sustenta com ordem alta e alguém para impor: patrulha, Rubis/Topázios ou governo linha-dura.
    function fearHeld(p){
        const c=censusOf(p),total=Object.entries(c).filter(([k])=>!SKIP.has(k)).reduce((a,[,v])=>a+(Number(v)||0),0)||1;
        const guards=(Number(c.ruby)||0)+(Number(c.topaz)||0)*2;
        const patrol=(state.military?.battalions||[]).some(b=>b&&b.mission==='patrol'&&(state.military.armies||[]).some(a=>a.id===b.armyId&&a.planetId===p.id));
        const st=stance(p),pol=policy();
        return (Number(state.order)||0)>=50&&(patrol||guards/total>=.04||(st&&st.label==='Linha-dura')||pol==='purge');
    }
    function dissentFactor(p){
        const s=shares(p);if(!s.total)return 1;
        const fear=fearHeld(p);
        return KEYS.reduce((a,k)=>a+s[k]*(k==='temida'?(fear?.6:1.4):DISSENT[k]),0);
    }
    function garrisonFactor(p){const s=shares(p);if(!s.total)return 1;return KEYS.reduce((a,k)=>a+s[k]*FIGHT[k],0);}
    // Crescimento extra da resistência por minuto: Afrontosas inflamam, Covardes engrossam as células sem lutar.
    function growthBonus(p){const s=shares(p);return s.afrontosa*1.4+s.covarde*.4-s.devota*.5;}
    // Recrutamento rebelde: Afrontosas e Covardes desertam primeiro.
    function desert(p,caste,n){const t=store(p)[caste];if(!t)return {};return removeFrom(t,n,['afrontosa','covarde']);}
    function shift(p,from,to,frac,min){
        if((to==='afrontosa'||to==='covarde')&&window.planetBallGrace&&window.planetBallGrace(p.id))return 0;
        let moved=0;Object.entries(store(p)).forEach(([caste,t])=>{const f=(to==='afrontosa'||to==='covarde')?frac*rebelFactor(caste):frac;const n=Math.floor((Number(t[from])||0)*f+(Math.random()<((Number(t[from])||0)*f%1)?1:0));const m=Math.min(Number(t[from])||0,Math.max(n,min&&t[from]>0?1:0));if(m>0){t[from]-=m;t[to]=(Number(t[to])||0)+m;moved+=m;}});
        return moved;
    }
    function drift(p){
        const d=Number(p.dissent)||0,fear=fearHeld(p);
        if(!fear&&d>40){const n=shift(p,'temida','afrontosa',.04);if(n>=5)note(p,n+' Temidas perderam o medo em '+p.shortName+' e se tornaram Afrontosas.');}
        if(fear)shift(p,'afrontosa','temida',.02);
        if(d>70)shift(p,'obediente','afrontosa',.01);
        if((Number(p.resistance?.phase)||0)>=2)shift(p,'obediente','covarde',.006);
        if(d<20&&(comfort(p)>0||['tolerate','sanctuary','citizen'].includes(policy())))shift(p,'afrontosa','obediente',.02);
        if(d<20)shift(p,'temida','obediente',.01);
    }
    function note(p,text,good){if(typeof setStatusTicker==='function')setStatusTicker(text,!good);const w=ensure().log;w.unshift({text,cycle:Number(state.cycleCount)||1});w.length=Math.min(w.length,6);}
    function ensure(){const m=state.temperament=state.temperament&&typeof state.temperament==='object'?state.temperament:{};m.log=Array.isArray(m.log)?m.log:[];m.wishTimer=Number.isFinite(m.wishTimer)?m.wishTimer:240;return m;}


    // ------------------------------------------------------------ vitórias e derrotas rebeldes
    // Cada rebelde poofada ou estilhaçada reforça a obediência de quem ainda não se rebelou:
    // Covardes recuam (algumas viram Devotas), Afrontosas passam a temer. Soldados Obedientes
    // que eliminam rebeldes podem se tornar Devotas.
    const SOLDIERS=['quartz','ruby','topaz','agate'];
    function onRebelsLost(p,n,byLoyalists){
        if(!p||!(n>0))return;reconcile(p);if(window.gempireEvent&&n>=3)gempireEvent('rebelLoss',p.id,{n:Math.round(n)});
        const k=Math.min(1,n/25);
        const toDevota=shift(p,'covarde','devota',.18*k);
        const toObed=shift(p,'covarde','obediente',.6*k);
        const toFear=shift(p,'afrontosa','temida',.35*k);
        shift(p,'temida','obediente',.08*k);
        let heroes=0;
        if(byLoyalists){let left=Math.round(n*.6);const t=store(p);SOLDIERS.forEach(c=>{if(left<=0||!t[c])return;const m=Math.min(left,Number(t[c].obediente)||0);if(m>0){t[c].obediente-=m;t[c].devota=(Number(t[c].devota)||0)+m;heroes+=m;left-=m;}});}
        const bits=[toObed+toDevota?(toObed+toDevota)+' Covardes voltaram a obedecer'+(toDevota?' ('+toDevota+' agora Devotas)':''):'',toFear?toFear+' Afrontosas passaram a temer':'',heroes?heroes+' soldados que venceram os rebeldes tornaram-se Devotas':''].filter(Boolean);
        if(bits.length)note(p,'A queda das rebeldes em '+p.shortName+': '+bits.join('; ')+'.',true);
    }
    // Quando os rebeldes vencem, parte das Obedientes e das Temidas muda de lado.
    function onRebelVictory(p,mag){
        if(!p)return;if(window.gempireEvent&&(Number(mag)||1)>=1)gempireEvent('rebelWin',p.id,{mag:Number(mag)||1});reconcile(p);mag=Math.max(0,Number(mag)||1);
        const a=shift(p,'obediente','afrontosa',.015*mag),c=shift(p,'obediente','covarde',.01*mag),f=shift(p,'temida','afrontosa',.03*mag);
        if(a+c+f>=3)note(p,'O sucesso rebelde em '+p.shortName+' virou '+(a+c+f)+' Gems: '+[a?a+' Obedientes agora Afrontosas':'',c?c+' Obedientes agora Covardes':'',f?f+' Temidas perderam o medo':''].filter(Boolean).join(', ')+'.');
    }

    // ------------------------------------------------------------ desejos das Obedientes
    // Castas baixas não falam com a Diamante: o pedido sobe pela superiora presente no planeta.
    function via(p,c){const cs=censusOf(p),has=k=>(Number(cs[k])||0)>0;const soldier=['quartz','ruby','topaz'].includes(c);
        const sup=soldier?(has('hessonite')?'Hessonita':has('agate')?'Ágata':has('pyrope')?'Piropo':'comandante'):(has('peridot')&&c!=='peridot'?'Peridot supervisora':has('morganite')?'Morganita':has('sapphire')?'Safira':'governadora');
        return 'Encaminhado pela '+sup+' de '+p.shortName;}
    const WISHES=[
        {kind:'rest',castes:['quartz','ruby','bismuth'],text:(n,c,p)=>via(p,c)+': '+n+' '+plural(c,n)+' obedientes pedem um turno de descanso das minas de '+p.shortName+'.',yes:'Conceder descanso',no:'Negar',
            accept:(w,p)=>{const eco=p.id===activeId()?state:ensurePlanetEconomy(p,false);const cost=Math.min(300,Math.floor((Number(eco.minerals)||0)*.1));eco.minerals=Math.max(0,(Number(eco.minerals)||0)-cost);p.dissent=Math.max(0,(Number(p.dissent)||0)-8);if(window.addDissentRelief)addDissentRelief(p,5,8,'Turno de descanso');return 'O descanso custou '+cost+' minerais; a dissidência caiu 8.';}},
        {kind:'name',castes:['peridot','lapis','bismuth'],text:(n,c,p)=>via(p,c)+': uma '+label(c)+' obediente pede permissão para dar ao setor que cuida o nome de “'+['Brilho Novo','Faceta Leal','Veio Alegre','Canto Azul','Primeira Luz'][Math.floor(Math.random()*5)]+'”.',yes:'Permitir',no:'Recusar',
            accept:(w,p)=>{p.dissent=Math.max(0,(Number(p.dissent)||0)-3);return 'O setor ganhou um nome. A dissidência caiu 3.';}},
        {kind:'craft',castes:['bismuth','lapis','peridot'],text:(n,c,p)=>via(p,c)+': '+n+' '+plural(c,n)+' obedientes querem esculpir um monumento à Diamante em '+p.shortName+'.',yes:'Aprovar · 60 minerais',no:'Recusar',
            accept:(w,p)=>{const eco=p.id===activeId()?state:ensurePlanetEconomy(p,false);if((Number(eco.minerals)||0)<60)return null;eco.minerals-=60;p.dissent=Math.max(0,(Number(p.dissent)||0)-6);if(window.addDissentRelief)addDissentRelief(p,4,12,'Monumento das Obedientes');if(state.aristocracy)state.aristocracy.prestige=Math.min(100,(Number(state.aristocracy.prestige)||0)+1);return 'O monumento ergueu-se: −6 dissidência, +1 prestígio.';}},
        {kind:'drill',castes:['quartz','ruby'],text:(n,c,p)=>via(p,c)+': '+n+' '+plural(c,n)+' obedientes pedem permissão para treinos extras de formação.',yes:'Autorizar · 40 minerais',no:'Recusar',
            accept:(w,p)=>{const eco=p.id===activeId()?state:ensurePlanetEconomy(p,false);if((Number(eco.minerals)||0)<40)return null;eco.minerals-=40;p.dissent=Math.max(0,(Number(p.dissent)||0)-4);shift(p,'temida','obediente',.05,true);return 'Os treinos foram autorizados. A dissidência caiu 4 e parte das Temidas passou a obedecer por convicção.';}},
        {kind:'song',castes:['pearl','lapis','peridot'],text:(n,c,p)=>via(p,c)+': '+n+' '+plural(c,n)+' obedientes pedem para cantar juntas no fim do turno, nos corredores de '+p.shortName+'.',yes:'Permitir',no:'Recusar',
            accept:(w,p)=>{p.dissent=Math.max(0,(Number(p.dissent)||0)-4);return 'As vozes ecoaram pelos corredores. A dissidência caiu 4.';}},
        {kind:'garden',castes:['lapis','peridot','bismuth'],text:(n,c,p)=>via(p,c)+': '+n+' '+plural(c,n)+' obedientes querem cultivar um jardim de cristais numa galeria esgotada de '+p.shortName+'.',yes:'Aprovar · 30 minerais',no:'Recusar',
            accept:(w,p)=>{const eco=p.id===activeId()?state:ensurePlanetEconomy(p,false);if((Number(eco.minerals)||0)<30)return null;eco.minerals-=30;p.dissent=Math.max(0,(Number(p.dissent)||0)-5);if(window.addDissentRelief)addDissentRelief(p,3,15,'Jardim de cristais');return 'O jardim de cristais floresceu na galeria velha. A dissidência caiu 5.';}},
        {kind:'stars',castes:['quartz','ruby','topaz','peridot'],text:(n,c,p)=>via(p,c)+': '+n+' '+plural(c,n)+' obedientes pedem para subir à superfície e olhar as estrelas por alguns minutos.',yes:'Permitir',no:'Recusar',
            accept:(w,p)=>{p.dissent=Math.max(0,(Number(p.dissent)||0)-3);return 'Elas voltaram em silêncio, mais leves. A dissidência caiu 3.';}},
        {kind:'mentor',castes:['peridot','bismuth','quartz'],text:(n,c,p)=>via(p,c)+': uma '+label(c)+' veterana pede para treinar as recém-emergidas de '+p.shortName+' do jeito dela.',yes:'Permitir',no:'Recusar',
            accept:(w,p)=>{p.dissent=Math.max(0,(Number(p.dissent)||0)-3);shift(p,'covarde','obediente',.05,true);return 'As novatas aprenderam rápido. Parte das Covardes voltou a obedecer.';}},
        {kind:'story',castes:['pearl','lapis','quartz'],text:(n,c,p)=>via(p,c)+': as '+plural(c,n)+' de '+p.shortName+' querem registrar a história da colônia num painel, com o nome de cada Gem que já serviu lá.',yes:'Aprovar · 25 minerais',no:'Recusar',
            accept:(w,p)=>{const eco=p.id===activeId()?state:ensurePlanetEconomy(p,false);if((Number(eco.minerals)||0)<25)return null;eco.minerals-=25;p.dissent=Math.max(0,(Number(p.dissent)||0)-4);return 'O painel ficou pronto. As Gems procuram o próprio nome nele todos os dias.';}},
        {kind:'repair',castes:['bismuth','peridot'],text:(n,c,p)=>via(p,c)+': '+n+' '+plural(c,n)+' obedientes se oferecem para reformar os alojamentos rachados de '+p.shortName+', fora do turno.',yes:'Aceitar · 20 minerais',no:'Recusar',
            accept:(w,p)=>{const eco=p.id===activeId()?state:ensurePlanetEconomy(p,false);if((Number(eco.minerals)||0)<20)return null;eco.minerals-=20;p.dissent=Math.max(0,(Number(p.dissent)||0)-4);shift(p,'afrontosa','obediente',.03,true);return 'Os alojamentos ficaram como novos. Até algumas Afrontosas ajudaram.';}},
        {kind:'medal',castes:['quartz','ruby','topaz'],text:(n,c,p)=>via(p,c)+': a guarnição de '+p.shortName+' pede uma insígnia para as '+plural(c,n)+' que nunca abandonaram o posto.',yes:'Conceder · 35 minerais',no:'Recusar',
            accept:(w,p)=>{const eco=p.id===activeId()?state:ensurePlanetEconomy(p,false);if((Number(eco.minerals)||0)<35)return null;eco.minerals-=35;p.dissent=Math.max(0,(Number(p.dissent)||0)-3);shift(p,'obediente','devota',.03,true);return 'As insígnias brilham nos uniformes. Algumas Obedientes viraram Devotas.';}},
        {kind:'audience',castes:['peridot','lapis','pearl','bismuth'],text:(n,c,p)=>via(p,c)+': uma '+label(c)+' de '+p.shortName+' pede, só uma vez, para ver a Diamante de perto.',yes:'Receber',no:'Recusar',
            accept:(w,p)=>{p.dissent=Math.max(0,(Number(p.dissent)||0)-4);if(state.aristocracy)state.aristocracy.prestige=Math.min(100,(Number(state.aristocracy.prestige)||0)+1);return 'Ela tremeu da cabeça aos pés e não disse uma palavra. Depois contou para todas. A dissidência caiu 4.';}},
    ];
    function makeWish(){
        const cols=Object.values(PLANETS).filter(p=>p&&p.colonized);
        const opts=[];cols.forEach(p=>{const t=store(p);WISHES.forEach(w=>w.castes.forEach(c=>{if((Number(t[c]?.obediente)||0)>=3)opts.push([p,w,c]);}));});
        if(!opts.length)return;const [p,w,c]=opts[Math.floor(Math.random()*opts.length)];
        const n=Math.max(1,Math.min(Number(store(p)[c].obediente)||1,3+Math.floor(Math.random()*12)));
        ensure().wish={kind:w.kind,planetId:p.id,caste:c,n,text:w.text(n,c,p),expires:(Number(state.gameClock)||0)+180};
        if(typeof setStatusTicker==='function')setStatusTicker('Pedido das Gems: '+w.text(n,c,p));
    }
    function resolveWish(accept,silent){
        const m=ensure(),w=m.wish;if(!w)return;const def=WISHES.find(x=>x.kind===w.kind),p=PLANETS[w.planetId];m.wish=null;if(!def||!p)return;
        let text;
        if(accept){text=def.accept(w,p);if(text===null){m.wish=w;if(typeof setStatusTicker==='function')setStatusTicker('Recursos insuficientes para atender o pedido.',true);return;}}
        else{const t=store(p)[w.caste];const raw=w.n*(silent?.15:.3)*rebelFactor(w.caste);const n=Math.min(Number(t?.obediente)||0,Math.floor(raw)+(Math.random()<raw%1?1:0));if(t&&n>0){t.obediente-=n;t.afrontosa=(Number(t.afrontosa)||0)+n;}text=(silent?'O pedido ficou sem resposta':'Pedido negado')+(n>0?': '+n+' '+plural(w.caste,n)+(n===1?' passou a ser Afrontosa.':' passaram a ser Afrontosas.'):': as '+plural(w.caste,2)+' aceitaram a decisão.');}
        note(p,text,!!accept||/aceitaram a decisão/.test(text));if(typeof renderDrawerContent==='function')renderDrawerContent();
    }
    function wishCard(){
        const w=ensure().wish;if(!w)return '';const def=WISHES.find(x=>x.kind===w.kind);if(!def)return '';
        const left=Math.max(0,Math.ceil(w.expires-(Number(state.gameClock)||0)));
        return '<div class="card card-cyan"><div class="card-header"><span class="card-title title-font">● Pedido das Obedientes</span><span class="badge">'+Math.ceil(left/60)+' min</span></div><p style="font-size:12.5px;line-height:1.45;color:#e2e8f0;margin:0 0 8px">'+esc(w.text)+'</p><div class="grid-2"><button class="btn btn-emerald" onclick="GempireTemperament.resolveWish(true)">'+esc(def.yes)+'</button><button class="btn" onclick="GempireTemperament.resolveWish(false)">'+esc(def.no)+'</button></div><small class="governance-muted">Negar transforma parte delas em Afrontosas.</small></div>';
    }

    // ------------------------------------------------------------ ciclo
    let acc=0,driftAcc=0;
    function update(dt){
        if(!state||!state.firstGameStarted)return;
        dt=Math.max(0,Math.min(5,Number(dt)||0));acc+=dt;driftAcc+=dt;
        if(acc>=2){acc=0;Object.values(PLANETS).forEach(p=>{if(p&&p.colonized)reconcile(p);});}
        if(driftAcc>=30){driftAcc=0;Object.values(PLANETS).forEach(p=>{if(p&&p.colonized)drift(p);});}
        const m=ensure();
        if(m.wish&&(Number(state.gameClock)||0)>m.wish.expires)resolveWish(false,true);
        if(!m.wish){m.wishTimer-=dt;if(m.wishTimer<=0){m.wishTimer=300+Math.random()*240;makeWish();}}
    }

    // ------------------------------------------------------------ interface
    function bar(t){if(!t.total)return '';return '<div class="tp-bar">'+KEYS.map(k=>t[k]?'<i style="width:'+(t[k]*100/t.total)+'%;background:'+TRAITS[k].color+'" title="'+TRAITS[k].plural+'"></i>':'').join('')+'</div>';}
    function card(planets){
        planets.forEach(reconcile);const t=totals(planets);if(!t.total)return '';
        const one=planets.length===1?planets[0]:null;
        let h='<div class="card"><div class="card-header"><span class="card-title title-font">🎭 Temperamento</span><span class="badge">'+(one?esc(one.shortName):'Império')+'</span></div>'+bar(t);
        h+='<div class="tp-list">'+KEYS.map(k=>'<div class="tp-row"><i style="color:'+TRAITS[k].color+'">'+TRAITS[k].icon+'</i><b>'+TRAITS[k].plural+'</b><span>'+t[k].toLocaleString('pt-BR')+' · '+Math.round(t[k]*100/t.total)+'%</span><small>'+TRAITS[k].desc+'</small></div>').join('')+'</div>';
        if(one){
            const f=dissentFactor(one),fear=fearHeld(one);
            h+='<small class="governance-muted">Dissidência da mineração ×'+f.toFixed(2)+' · '+(fear?'o medo se mantém':'o medo afrouxou: Temidas podem virar Afrontosas')+' · guarnição ×'+garrisonFactor(one).toFixed(2)+'</small>';
            const by=store(one),worst=Object.entries(by).map(([c,x])=>[c,(Number(x.afrontosa)||0)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,3);
            if(worst.length)h+='<small class="governance-muted" style="display:block">Mais Afrontosas: '+worst.map(([c,n])=>n+' '+esc(label(c))).join(', ')+'</small>';
        }
        const log=ensure().log.slice(0,3);if(log.length)h+='<div class="resist-log">'+log.map(e=>'<small>'+esc(e.text)+'</small>').join('')+'</div>';
        return h+'</div>';
    }
    function line(p){reconcile(p);const s=shares(p);if(!s.total)return '';return '<small style="display:block;color:var(--text-muted)">Temperamento: '+KEYS.filter(k=>s[k]>=.01).map(k=>'<span style="color:'+TRAITS[k].color+'">'+Math.round(s[k]*100)+'% '+TRAITS[k].plural.toLowerCase()+'</span>').join(' · ')+'</small>'+bar(totals([p]));}

    window.GempireTemperament={TRAITS,update,onRebelsLost,onRebelVictory,reconcile,shares,totals,dissentFactor,garrisonFactor,growthBonus,fearHeld,desert,card,line,wishCard,resolveWish,_store:store};
})();

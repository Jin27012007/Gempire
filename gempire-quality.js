/* =========================================================================
 * GEMPIRE · Qualidade das Gems (Rank E a A, e o raríssimo S)
 *
 * Cada lote do Injetor sai com um rank. Ranks altos gastam mais substrato,
 * essência e tempo; ranks baixos poupam recursos em tempos de crise.
 *   A  perfeita        S  excepcional (só surge por sorte em lotes A ou B)
 *   B  padrão          C  irregular        D  falha
 *   E  off-color: entra no registro de off-colors e segue a Lei Off-Color.
 * Guardado por planeta e casta (planet.quality[casta][rank]); E vem do
 * registro de off-colors. Gems sem registro (antigas) contam como B.
 * As Piropos administram o rank de cada lote conforme a situação.
 * ========================================================================= */
(function(){
    'use strict';
    const RANKS={
        S:{label:'Rank S',name:'Excepcional',color:'#fde047',factor:1.5},
        A:{label:'Rank A',name:'Perfeita',color:'#7dd3fc',factor:1.2,sub:1.8,ess:18,time:1.25,sChance:.01,offMult:.4},
        B:{label:'Rank B',name:'Padrão',color:'#c4b5fd',factor:1,sub:1,ess:12,time:1,sChance:.002,offMult:.7},
        C:{label:'Rank C',name:'Irregular',color:'#6ee7b7',factor:.9,sub:.7,ess:9,time:.9,sChance:0,offMult:1},
        D:{label:'Rank D',name:'Falha',color:'#f2cf86',factor:.75,sub:.5,ess:7,time:.8,sChance:0,offMult:1.5},
        E:{label:'Rank E',name:'Off-color',color:'#94a3b8',factor:.6,sub:.3,ess:5,time:.7,sChance:0,offMult:0}
    };
    const CHOOSABLE=['A','B','C','D','E'];
    const STORED=['S','A','B','C','D'];
    const SKIP=new Set(['prime','offcolor']);
    const HIGH=new Set(['sapphire','jade','zircon','morganite','aquamarine','emerald','lapis','pyrope','hessonite','demantoid']);
    const SOLDIERS=new Set(['quartz','ruby','topaz','agate']);
    const activeId=()=>state.activeColonyPlanetId||'homeworld';
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    function censusOf(p){try{return typeof getPlanetCensus==='function'?getPlanetCensus(p.id)||{}:(p.id===activeId()?state.census:{});}catch(e){return {};}}
    function store(p){if(!p.quality||typeof p.quality!=='object')p.quality={};return p.quality;}
    function offByCaste(p,caste){const g=p.offColors?.groups||{};return Object.entries(g).filter(([k])=>k.split('|')[0]===caste).reduce((a,[,n])=>a+(Number(n)||0),0);}
    function sum(t){return STORED.reduce((a,k)=>a+(Number(t&&t[k])||0),0);}
    // ------------------------------------------------------------ próteses (aprimoradores de membros)
    const UPGRADE={D:'C',C:'B'};
    const PROSTHESIS={minerals:40,tech:20,seconds:30};
    function pros(p){const x=p.prosthetics=p.prosthetics&&typeof p.prosthetics==='object'?p.prosthetics:{};x.stock=Math.max(0,Math.floor(Number(x.stock)||0));x.fitted=x.fitted&&typeof x.fitted==='object'?x.fitted:{};x.dropped=Array.isArray(x.dropped)?x.dropped:[];x.queue=Math.max(0,Math.floor(Number(x.queue)||0));x.progress=Number(x.progress)||0;if(typeof x.auto!=='boolean')x.auto=true;x.made=Number(x.made)||0;x.recovered=Number(x.recovered)||0;x.destroyed=Number(x.destroyed)||0;return x;}
    function fitted(p,caste){return (p.prosthetics&&p.prosthetics.fitted&&p.prosthetics.fitted[caste])||{};}
    // Próteses nunca excedem as Gems de rank C/D existentes; as que sobram foram levadas (deserção, estilhaço).
    function clampFitted(p){const x=pros(p),t=store(p);Object.entries(x.fitted).forEach(([c,f])=>{['C','D'].forEach(k=>{const max=Number(t[c]?.[k])||0;if((Number(f[k])||0)>max)f[k]=max;});if(!f.C&&!f.D)delete x.fitted[c];});}
    function unfitted(p){const t=store(p);let n=0;Object.entries(t).forEach(([c,r])=>{if(c==='pearl')return;const f=fitted(p,c);['C','D'].forEach(k=>n+=Math.max(0,(Number(r[k])||0)-(Number(f[k])||0)));});return n;}
    function fittedTotal(p){return Object.values(pros(p).fitted).reduce((a,f)=>a+(Number(f.C)||0)+(Number(f.D)||0),0);}
    function droppedTotal(p){return pros(p).dropped.reduce((a,d)=>a+(Number(d.n)||0),0);}
    // Encaixa o estoque: primeiro nas Gems D (ganho maior), depois nas C; nas castas mais numerosas antes.
    function fitStock(p){
        const x=pros(p);if(!x.stock)return 0;const t=store(p);let placed=0;
        ['D','C'].forEach(k=>{Object.entries(t).filter(([c])=>c!=='pearl').sort((a,b)=>(Number(b[1][k])||0)-(Number(a[1][k])||0)).forEach(([c,r])=>{if(!x.stock)return;const f=x.fitted[c]=x.fitted[c]||{};const free=Math.max(0,(Number(r[k])||0)-(Number(f[k])||0));const m=Math.min(free,x.stock);if(m>0){f[k]=(Number(f[k])||0)+m;x.stock-=m;placed+=m;}});});
        return placed;
    }
    function labsOf(p){const st=p.id===activeId()?(state.structures||{}):(ensurePlanetEconomy(p,false).structures||{});return Math.max(0,Math.floor(Number(st.prosthetics_lab)||0));}
    function labOperational(p){let ok=false;try{if(typeof withPlanetEconomy==='function')withPlanetEconomy(p.id,()=>{ok=structureIsOperational('prosthetics_lab');});else ok=structureIsOperational('prosthetics_lab');}catch(e){}return ok;}
    function economyOf(p){return p.id===activeId()?state:ensurePlanetEconomy(p,false);}
    function fabricate(planetId,n){const p=PLANETS[planetId||activeId()];if(!p)return;const x=pros(p);x.queue+=Math.max(1,Math.floor(Number(n)||1));if(typeof setStatusTicker==='function')setStatusTicker(n+' prótese(s) encomendada(s) à Oficina de '+p.shortName+'.');refreshUI();}
    function toggleAuto(planetId){const p=PLANETS[planetId||activeId()];if(!p)return;const x=pros(p);x.auto=!x.auto;if(typeof setStatusTicker==='function')setStatusTicker(x.auto?'A Oficina fabricará próteses conforme a necessidade.':'A Oficina só fabrica sob encomenda.');refreshUI();}
    let prosAcc=0;
    function updateProstheses(dt){
        prosAcc+=dt;if(prosAcc<1)return;const step=prosAcc;prosAcc=0;
        Object.values(PLANETS).filter(p=>p&&p.colonized).forEach(p=>{
            const x=pros(p);reconcile(p);clampFitted(p);
            // Fabricação: sob encomenda, ou automática quando há Gems C/D sem prótese.
            const labs=labsOf(p);
            if(labs>0&&labOperational(p)){
                const eco=economyOf(p),demand=Math.max(0,unfitted(p)-x.stock);
                const reserve=Math.max(60,(Number(eco.minerals)||0)*.25);
                const want=x.queue>0||(x.auto&&demand>0);
                if(want){
                    if(!x.paid){if((Number(eco.minerals)||0)-PROSTHESIS.minerals>=(x.queue>0?0:reserve)&&(Number(state.tech)||0)>=PROSTHESIS.tech){eco.minerals-=PROSTHESIS.minerals;state.tech-=PROSTHESIS.tech;x.paid=true;x.progress=0;}}
                    if(x.paid){x.progress+=step*labs/PROSTHESIS.seconds*100;if(x.progress>=100){x.paid=false;x.progress=0;x.stock++;x.made++;if(x.queue>0)x.queue--;}}
                }
            }
            fitStock(p);
            // Próteses caídas: Gems leais do planeta podem recolhê-las; rebeldes ativos podem destruí-las.
            const r=p.resistance||{},phase=Number(r.phase)||0;
            x.dropped.forEach(d=>{
                const findChance=Math.min(.5,.04+Object.values(censusOf(p)).reduce((a,v)=>a+(Number(v)||0),0)/2000)*step/10;
                const breakChance=phase>=2?Math.min(.6,(Number(r.strength)||0)/300)*step/10:0;
                if(Math.random()<breakChance){x.destroyed+=d.n;note(p,d.n+' prótese(s) caída(s) foram destruídas pelos rebeldes em '+p.shortName+'.',true);d.n=0;}
                else if(Math.random()<findChance){x.stock+=d.n;x.recovered+=d.n;note(p,'Gems de '+p.shortName+' recolheram '+d.n+' prótese(s) caída(s) de volta ao inventário.');d.n=0;}
            });
            x.dropped=x.dropped.filter(d=>d.n>0);
        });
    }
    function note(p,t,warn){if(typeof setStatusTicker==='function')setStatusTicker(t,!!warn);}
    // Poof: as Gems levam o rank original para a reforma; as próteses caem no chão.
    function takeForPoof(p,caste,n){
        reconcile(p);const t=store(p)[caste];if(!t||!n)return {ranks:{},dropped:0};
        const ranks={};let left=n;const order=['D','C','B','A','S'];
        while(left>0){const tot=sum(t);if(tot<=0)break;let r=Math.random()*tot;for(const k of order){r-=Number(t[k])||0;if(r<=0){t[k]-=1;ranks[k]=(ranks[k]||0)+1;left--;break;}}}
        const x=pros(p),f=x.fitted[caste]||{};let dropped=0;
        ['C','D'].forEach(k=>{const lost=Number(ranks[k])||0;if(!lost||!f[k])return;const remaining=(Number(t[k])||0)+lost;const drop=Math.min(f[k],Math.round(lost*(f[k]/Math.max(1,remaining))));f[k]-=drop;dropped+=drop;});
        if(dropped)x.dropped.push({n:dropped,at:Number(state.gameClock)||0});
        return {ranks,dropped};
    }
    // Reforma: a Gem volta ao rank original, sem a prótese.
    function restoreAfterReform(p,caste,ranks){if(!ranks)return;Object.entries(ranks).forEach(([k,n])=>{if(n>0)add(p,caste,k,n,k==='S'?n:0);});}
    function prosthesisCard(p){
        const x=pros(p),labs=labsOf(p),op=labs>0&&labOperational(p);
        let h='<div class="founding-note">🦾 <b>Próteses</b> · estoque <b>'+x.stock+'</b> · em uso <b>'+fittedTotal(p)+'</b> · Gems C/D sem prótese <b>'+unfitted(p)+'</b>'+(droppedTotal(p)?' · caídas <b>'+droppedTotal(p)+'</b>':'')+'<br><small>Cada prótese custa '+PROSTHESIS.minerals+' minerais e '+PROSTHESIS.tech+' de tecnologia ('+PROSTHESIS.seconds+' s por Oficina). D rende como C e C como B; Rank E não pode usar.'+(x.paid?' Fabricando: '+Math.floor(x.progress)+'%.':'')+(x.queue?' Encomendas: '+x.queue+'.':'')+'</small></div>';
        h+='<div class="grid-2"><button class="btn" onclick="GempireQuality.fabricate(\''+p.id+'\',1)"'+(op?'':' disabled')+'>Encomendar 1</button><button class="btn" onclick="GempireQuality.fabricate(\''+p.id+'\',5)"'+(op?'':' disabled')+'>Encomendar 5</button></div>';
        h+='<button class="btn btn-block'+(x.auto?' active':'')+'" onclick="GempireQuality.toggleAuto(\''+p.id+'\')">'+(x.auto?'✓ Fabricação automática pela necessidade':'Fabricação automática desligada')+'</button>';
        return h;
    }

    function reconcile(p){
        const t=store(p),c=censusOf(p);
        Object.keys(t).forEach(k=>{if(!(Number(c[k])>0))delete t[k];});
        Object.entries(c).forEach(([caste,v])=>{
            if(SKIP.has(caste))return;const want=Math.max(0,Math.floor(Number(v)||0)-offByCaste(p,caste));
            if(want<=0){delete t[caste];return;}
            const cur=t[caste]=t[caste]||{};const have=sum(cur);
            if(want>have)cur.B=(Number(cur.B)||0)+(want-have);
            else if(want<have){let left=have-want;
                // Perdas por fora do poof (deserção, estilhaço): as próteses se vão junto.
                // Perdas saem proporcionalmente; S é a última a cair.
                while(left>0){const tot=sum(cur)-(Number(cur.S)||0);if(tot<=0){cur.S=Math.max(0,(Number(cur.S)||0)-left);break;}
                    let r=Math.random()*tot;for(const k of ['A','B','C','D']){r-=Number(cur[k])||0;if(r<=0){cur[k]-=1;left--;break;}}}}
        });
    }
    function add(p,caste,rank,n,sCount){
        reconcile(p);const t=store(p)[caste]=store(p)[caste]||{};
        // O reconcile já creditou as novas como B: move-as para o rank real.
        const moved=Math.min(Number(t.B)||0,n);t.B-=moved;
        const s=Math.min(sCount||0,moved);t.S=(Number(t.S)||0)+s;t[rank]=(Number(t[rank])||0)+moved-s;
    }
    function distribution(planets,caste){
        const out={S:0,A:0,B:0,C:0,D:0,E:0};
        planets.forEach(p=>{reconcile(p);Object.entries(store(p)).forEach(([c,t])=>{if(caste&&c!==caste)return;STORED.forEach(k=>out[k]+=Number(t[k])||0);});
            if(caste)out.E+=offByCaste(p,caste);else out.E+=Object.values(p.offColors?.groups||{}).reduce((a,n)=>a+(Number(n)||0),0);});
        out.total=Object.values(out).reduce((a,b)=>a+b,0);return out;
    }
    // Eficiência média de uma casta num planeta (off-colors seguem a Lei Off-Color e não entram aqui).
    function factor(p,caste){
        if(!p)return 1;const t=store(p)[caste];if(!t)return 1;const n=sum(t);if(!n)return 1;
        const fit=fitted(p,caste);
        // Uma prótese faz a Gem render um rank acima: D como C, C como B.
        return STORED.reduce((a,k)=>{const cnt=Number(t[k])||0,f=Math.min(cnt,Number(fit[k])||0);return a+(cnt-f)*RANKS[k].factor+f*RANKS[UPGRADE[k]||k].factor;},0)/n;
    }

    // ------------------------------------------------------------ administração das Piropos
    function empirePyropes(){const c=typeof getEmpireCensus==='function'?getEmpireCensus():state.census;return Math.max(0,Math.floor(Number(c&&c.pyrope)||0));}
    function pyropeActive(){return empirePyropes()>0&&state.founding?.pyropeQuality!==false;}
    function policy(){return window.GempireOffColors?GempireOffColors.policy():'recycle';}
    function manualRank(){const r=state.founding?.injectorQuality;return CHOOSABLE.includes(r)?r:'B';}
    function essencePool(automatic){const f=state.founding||{};const e=typeof essenceValue==='function'?essenceValue(state.essence):Number(state.essence)||0;return Math.max(0,Number(f.injectorEssence)||0)+Math.max(0,e-(automatic?60:0));}
    // Decide o rank de um lote: abundância pede perfeição; escassez, crise ou guerra pedem Gems baratas.
    function choose(caste,qty,opts){
        opts=opts||{};
        if(!pyropeActive())return {rank:manualRank(),reason:'Escolha da Diamante',by:'manual'};
        const p=PLANETS[activeId()]||PLANETS.homeworld;
        const sub=typeof injectorSubstrateAvailable==='function'?injectorSubstrateAvailable(caste):0;
        const fleetGems=Math.max(1,qty*(opts.batches||1));
        const subRatio=sub/Math.max(1,qty),essRatio=essencePool(true)/(fleetGems*12);
        // Doutrina Perfeccionista: as Piropos aceitam lotes melhores com menos folga.
        const plenty=Math.min(subRatio,essRatio)*(typeof currentDoctrine==='function'&&currentDoctrine()==='perfectionist'?1.5:1);
        const phase=Number(p.resistance?.phase)||0,dissent=Number(p.dissent)||0;
        const tolerant=['tolerate','citizen'].includes(policy());
        let rank,reason;
        if(plenty>=6){rank='A';reason='Recursos fartos: lotes perfeitos';}
        else if(plenty>=2.5){rank='B';reason='Estoque confortável: padrão';}
        else if(plenty>=1.2){rank='C';reason='Estoque apertado: poupando substrato';}
        else{rank='D';reason='Escassez: Gems baratas para não parar a produção';}
        if(SOLDIERS.has(caste)&&phase>=3&&'AB'.includes(rank)){rank='C';reason='Guerra contra rebeldes: soldados em massa';}
        if(opts.urgent&&rank==='A'){rank='B';reason='Necessidade urgente: sem esperar lotes perfeitos';}
        // Off-colors de propósito só onde a lei as deixa trabalhar, e nunca para castas altas.
        if(rank==='D'&&plenty<.8&&tolerant&&!HIGH.has(caste)&&dissent<60){rank='E';reason='Crise grave: off-colors baratas (a lei permite que trabalhem)';}
        if(HIGH.has(caste)&&'CDE'.includes(rank)){rank='B';reason='Casta alta: nunca abaixo do padrão';}
        return {rank,reason,by:'pyrope'};
    }
    function setManual(rank){if(!CHOOSABLE.includes(rank))return;state.founding.injectorQuality=rank;if(typeof setStatusTicker==='function')setStatusTicker('Lotes do Injetor em '+RANKS[rank].label+' ('+RANKS[rank].name+').');refreshUI();}
    function togglePyrope(){state.founding.pyropeQuality=state.founding.pyropeQuality===false;if(typeof setStatusTicker==='function')setStatusTicker(state.founding.pyropeQuality===false?'A Diamante assumiu a escolha do rank dos lotes.':'As Piropos voltaram a administrar o rank dos lotes.');refreshUI();}
    function refreshUI(){try{if(typeof updateInjectorProductionWindow==='function')updateInjectorProductionWindow();if(typeof renderDrawerContent==='function')renderDrawerContent();}catch(e){}}

    // ------------------------------------------------------------ lotes
    function onBatchComplete(planet,batch,quantity){
        const rank=RANKS[batch.quality]?batch.quality:'B';
        if(rank==='E'){
            // Off-colors de propósito: passam pela Lei Off-Color como qualquer off-color.
            if(window.GempireOffColors&&GempireOffColors.admitBatch)GempireOffColors.admitBatch(planet,batch.type,quantity);
            return {off:quantity,s:0,rank};
        }
        const off=window.GempireOffColors?GempireOffColors.onBatch(planet,batch.type,quantity,RANKS[rank].offMult):0;
        const good=Math.max(0,quantity-off);let s=0;
        // Ressonância Harmônica triplica a chance de Rank S; a doutrina Perfeccionista dobra.
        const sMult=(typeof techOn==='function'&&techOn('harmonic_resonance')?3:1)*(typeof currentDoctrine==='function'&&currentDoctrine()==='perfectionist'?2:1);
        for(let i=0;i<good;i++)if(Math.random()<RANKS[rank].sChance*sMult)s++;
        // Os lotes aquecem a crosta; Lápis e drenos térmicos resfriam; o Escudo Geotérmico corta pela metade.
        planet.seismicHeat=Math.min(100,(Number(planet.seismicHeat)||0)+quantity*.3*(typeof techOn==='function'&&techOn('geothermal_shield')?.5:1));
        add(planet,batch.type,rank,good,s);
        if(s&&typeof addChronicle==='function'){const lb=FOUNDING_GEM_DATA?.[batch.type]?.label||batch.type;addChronicle('Gem Rank S',s+' '+lb+(s>1?'s':'')+' de corte excepcional emergiu'+(s>1?'ram':'')+' em '+planet.shortName+'.','Rank S');}
        return {off,s,rank};
    }

    // ------------------------------------------------------------ interface
    function bar(d){if(!d.total)return '';return '<div class="tp-bar">'+['S','A','B','C','D','E'].map(k=>d[k]?'<i style="width:'+(d[k]*100/d.total)+'%;background:'+RANKS[k].color+'" title="'+RANKS[k].label+'"></i>':'').join('')+'</div>';}
    function card(planets){
        const d=distribution(planets);if(!d.total)return '';
        const one=planets.length===1?planets[0]:null;
        let h='<div class="card"><div class="card-header"><span class="card-title title-font">💠 Qualidade</span><span class="badge">'+(one?esc(one.shortName):'Império')+'</span></div>'+bar(d);
        const fitN=planets.reduce((a,p)=>a+fittedTotal(p),0),dropN=planets.reduce((a,p)=>a+droppedTotal(p),0);
        if(fitN||dropN)h+='<small class="governance-muted" style="display:block;margin-bottom:6px">🦾 '+fitN+' Gem(s) com prótese rendendo um rank acima'+(dropN?' · '+dropN+' prótese(s) caída(s) aguardando recolha':'')+'</small>';
        h+='<div class="tp-list">'+['S','A','B','C','D','E'].filter(k=>d[k]).map(k=>'<div class="tp-row"><i style="color:'+RANKS[k].color+'">◆</i><b>'+RANKS[k].label+' · '+RANKS[k].name+'</b><span>'+d[k].toLocaleString('pt-BR')+' · '+Math.round(d[k]*100/d.total)+'%</span></div>').join('')+'</div>';
        if(one){const rows=['quartz','peridot','bismuth','ruby'].filter(c=>store(one)[c]).map(c=>(FOUNDING_GEM_DATA?.[c]?.label||c)+' ×'+factor(one,c).toFixed(2));if(rows.length)h+='<small class="governance-muted">Eficiência por rank: '+esc(rows.join(' · '))+'</small>';}
        return h+'</div>';
    }
    function costLine(k){const r=RANKS[k];return r.sub+' subst. · '+r.ess+' ess. · '+(r.time<1?'mais rápido':r.time>1?'mais lento':'tempo normal');}
    function controlsHTML(){
        const f=state.founding||{},pyro=empirePyropes(),auto=pyropeActive();
        let h='<div class="inj-sec">Qualidade dos lotes</div>';
        if(pyro){
            const last=f.lastQualityDecision;
            h+='<div class="q-pyro'+(auto?' on':'')+'"><div><b>🔥 '+(auto?'As Piropos administram o rank':'Piropos disponíveis ('+pyro+')')+'</b>'+(auto&&last&&last.by==='pyrope'?'<small>'+esc(RANKS[last.rank]?.label||'')+' · '+esc(last.reason)+'</small>':'')+'</div><button class="btn" onclick="GempireQuality.togglePyrope()">'+(auto?'Escolher eu':'Delegar')+'</button></div>';
            if(auto)return h;
        }
        const cur=manualRank(),pol=policy(),eUseful=['tolerate','citizen'].includes(pol);
        h+='<div class="q-ranks">'+CHOOSABLE.map(k=>'<button class="btn'+(cur===k?' active':'')+'" style="--rk:'+RANKS[k].color+'" onclick="GempireQuality.setManual(\''+k+'\')" title="'+esc(costLine(k))+'"><b>'+k+'</b><small>'+RANKS[k].name+'</small></button>').join('')+'</div>';
        h+='<small class="governance-muted">'+esc(RANKS[cur].label+': '+costLine(cur))+(cur==='E'&&!eUseful?' · Atenção: com a lei atual, off-colors não trabalham.':'')+(pyro?'':' · Uma Piropo pode administrar isso sozinha.')+'</small>';
        return h;
    }

    window.GempireQuality={unfitted,update:updateProstheses,takeForPoof,restoreAfterReform,prosthesisCard,fabricate,toggleAuto,clampFitted,fitStock,_pros:pros,RANKS,CHOOSABLE,reconcile,add,factor,distribution,choose,setManual,togglePyrope,pyropeActive,empirePyropes,onBatchComplete,card,controlsHTML,_store:store};
})();

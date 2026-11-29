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
    function reconcile(p){
        const t=store(p),c=censusOf(p);
        Object.keys(t).forEach(k=>{if(!(Number(c[k])>0))delete t[k];});
        Object.entries(c).forEach(([caste,v])=>{
            if(SKIP.has(caste))return;const want=Math.max(0,Math.floor(Number(v)||0)-offByCaste(p,caste));
            if(want<=0){delete t[caste];return;}
            const cur=t[caste]=t[caste]||{};const have=sum(cur);
            if(want>have)cur.B=(Number(cur.B)||0)+(want-have);
            else if(want<have){let left=have-want;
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
        return STORED.reduce((a,k)=>a+(Number(t[k])||0)*RANKS[k].factor,0)/n;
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
        const plenty=Math.min(subRatio,essRatio);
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
        const good=Math.max(0,quantity-off);let s=0;for(let i=0;i<good;i++)if(Math.random()<RANKS[rank].sChance)s++;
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

    window.GempireQuality={RANKS,CHOOSABLE,reconcile,add,factor,distribution,choose,setManual,togglePyrope,pyropeActive,empirePyropes,onBatchComplete,card,controlsHTML,_store:store};
})();

/* =========================================================================
 * GEMPIRE · Tesouro imperial de tecnologia e projetos das Diamantes
 *
 * A tecnologia é um tesouro único do Império (state.tech), compartilhado por
 * todas as colônias e Diamantes. As Diamantes da Corte o usam por conta própria,
 * em projetos que combinam com o temperamento, e o custo cresce com o Império
 * (mais colônias e mais Diamantes, mais caro cada projeto e mais projetos).
 *  - Duras: arsenal de cinese, patrulhas de repressão, cortes de rejuvenescimento.
 *  - Gentis: santuários que acalmam a colônia, próteses para as defeituosas.
 *  - Racionais: laboratórios (+5% de tecnologia na colônia, até +20%), prospecção.
 *  - Grandiosas: monumentos (autoridade e prestígio), galas na Corte.
 * A Suprema define a política do tesouro:
 *  - Livre: elas gastam o que quiserem acima de 200.
 *  - Moderada (padrão): só o que passar de 40% do tesouro (mínimo 300).
 *  - Fechada: nenhum projeto; as Diamantes se ressentem com o tempo, e as de
 *    obediência muito baixa gastam assim mesmo.
 * Estado em state.treasury.
 * ========================================================================= */
(function(){
    'use strict';
    const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,Number(v)||0));
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    const now=()=>typeof gameNow==='function'?gameNow():Date.now();
    const dur=s=>typeof formatDuration==='function'?formatDuration(s):Math.ceil(s)+'s';
    const notify=(t,e)=>{if(typeof setStatusTicker==='function')setStatusTicker(t,!!e);};
    const chronicle=(t,d,i)=>{if(typeof addChronicle==='function')addChronicle(t,d,i);};
    const toneOf=m=>(window.DIAMOND_TONES||{})[m&&m.personalityId]||'grand';
    const governed=m=>Object.values(PLANETS).find(p=>p.colonized&&p.governor==='matriarch_'+m.id)||null;
    const colonies=()=>Object.values(PLANETS).filter(p=>p&&p.colonized);
    const courtLog=(t,i,c)=>{if(window.GempireCourt&&GempireCourt.api)GempireCourt.api.log(t,i,c);};
    const MIN=60000;
    const POLICIES={free:{label:'Livre',desc:'As Diamantes gastam o que quiserem acima de 200.'},moderate:{label:'Moderada',desc:'Só gastam o que passar de 40% do tesouro (mínimo 300).'},closed:{label:'Fechada',desc:'Nenhum projeto. Elas se ressentem com o tempo; as de obediência muito baixa gastam assim mesmo.'}};

    function T(){
        const t=state.treasury=state.treasury&&typeof state.treasury==='object'?state.treasury:{};
        t.policy=POLICIES[t.policy]?t.policy:'moderate';t.projects=t.projects&&typeof t.projects==='object'?t.projects:{};
        t.next=t.next&&typeof t.next==='object'?t.next:{};t.history=Array.isArray(t.history)?t.history:[];t.spent=Number(t.spent)||0;t.acc=Number(t.acc)||0;t.closedAcc=Number(t.closedAcc)||0;
        return t;
    }
    // O custo cresce com o Império.
    const scale=()=>1.4*(1+.2*Math.max(0,colonies().length-1)+.15*Math.max(0,(state.matriarchs||[]).length-1));
    function available(m){
        const pool=Number(state.tech)||0,t=T();
        const floor=t.policy==='free'?200:t.policy==='moderate'?Math.max(300,pool*.4):Infinity;
        if(t.policy==='closed'&&(Number(m.obedience)||0)<25)return Math.max(0,pool-300); // desobediente gasta assim mesmo
        return Math.max(0,pool-floor);
    }

    // ------------------------------------------------------------ projetos
    const PROJECTS={
        arsenal:{label:'Arsenal de cinese',tone:'harsh',base:220,min:4,when:m=>(state.diamondWeapons||[]).filter(w=>w.owner===m.name).length<2,
            done(m){let k={name:'cinese',weapon:'Arma',effect:'',potency:1};try{k=ensureDiamondKinesis(m);}catch(e){}state.diamondWeapons=state.diamondWeapons||[];state.diamondWeapons.push({id:'weapon_'+Date.now(),owner:m.name,kinesis:k.name,name:k.weapon,effect:k.effect,potency:k.potency,color:m.colorHex||'#f8fafc',createdAt:state.cycleCount||1});return 'Nova arma: '+k.weapon;}},
        patrol:{label:'Repressão na colônia',tone:'harsh',base:160,min:3,when:m=>{const p=governed(m);return !!p&&(Number(p.dissent)||0)>25;},
            done(m){const p=governed(m);if(!p)return '';if(window.addDissentRelief)addDissentRelief(p,12,15,'Repressão de '+m.name);if(window.GempireResistance&&p.resistance)GempireResistance.reduce(p,6,'Repressão de '+m.name);return 'Dissidência contida em '+p.shortName;}},
        rejuv:{label:'Corte de rejuvenescimento',tone:'harsh',base:650,min:4,when:m=>{const p=governed(m);return !!p&&!!window.GempireRejuvenator&&GempireRejuvenator.researched()&&!!GempireRejuvenator.wielderAt(p)&&(Number(p.resistance?.members)||0)>0;},
            done(m){const p=governed(m);if(!p||!window.GempireRejuvenator)return '';const c=GempireRejuvenator.strike(p.id,{free:true,by:m.name});return c?'Rebeldes de '+p.shortName+' rejuvenescidas':'O corte falhou';}},
        sanctuary:{label:'Santuário de acolhimento',tone:'gentle',base:180,min:4,when:m=>!!governed(m),
            done(m){const p=governed(m);if(!p)return '';if(window.addDissentRelief)addDissentRelief(p,15,20,'Santuário de '+m.name);if(window.GempireResistance&&p.resistance)GempireResistance.reduce(p,8,'Santuário de '+m.name);return 'A colônia '+p.shortName+' se acalma';}},
        clinic:{label:'Clínica de próteses',tone:'gentle',base:150,min:3,when:m=>!!window.GempireQuality,
            done(m){const p=governed(m)||PLANETS.homeworld;try{const x=GempireQuality._pros(p);x.stock=(Number(x.stock)||0)+3;}catch(e){}return '3 próteses doadas a '+p.shortName;}},
        labs:{label:'Laboratórios',tone:'cerebral',base:260,min:5,when:m=>{const p=governed(m);return !!p&&(Number(p.governanceResearchBonus)||0)<.2;},
            done(m){const p=governed(m);if(!p)return '';p.governanceResearchBonus=Math.min(.2,(Number(p.governanceResearchBonus)||0)+.05);return p.shortName+' pesquisa +'+Math.round(p.governanceResearchBonus*100)+'%';}},
        survey:{label:'Prospecção mineral',tone:'cerebral',base:180,min:4,when:m=>!!governed(m),
            done(m){const p=governed(m);if(!p)return '';const e=p.id===(state.activeColonyPlanetId||'homeworld')?state:ensurePlanetEconomy(p,false);e.minerals=(Number(e.minerals)||0)+220;return '+220 minerais em '+p.shortName;}},
        monument:{label:'Monumento à própria glória',tone:'grand',base:220,min:5,when:m=>(Number.isFinite(m.authority)?m.authority:50)<90,
            done(m){m.authority=clamp((Number.isFinite(m.authority)?m.authority:50)+6);if(state.aristocracy)state.aristocracy.prestige=clamp((Number(state.aristocracy.prestige)||0)+5);return '+6 autoridade de '+m.name;}},
        gala:{label:'Gala na Corte',tone:'grand',base:160,min:3,when:m=>(state.matriarchs||[]).length>1,
            done(m){(state.matriarchs||[]).forEach(o=>{if(o.courtStatus==='court')o.loyalty=clamp((Number(o.loyalty)||0)+2);});return 'A Corte celebra (+2 lealdade)';}},
        study:{label:'Estudos pessoais',tone:null,base:120,min:3,when:m=>true,
            done(m){m.authority=clamp((Number.isFinite(m.authority)?m.authority:50)+3);m.essence=(Number(m.essence)||0)+30;return '+3 autoridade, +30 essência própria';}}
    };
    function costOf(id){return Math.round(PROJECTS[id].base*scale());}
    function pickProject(m){
        const t=toneOf(m),list=Object.entries(PROJECTS).filter(([id,p])=>(p.tone===t||p.tone===null)&&p.when(m));
        if(!list.length)return null;
        // Projetos do temperamento pesam mais que os estudos genéricos.
        const w=list.map(([id,p])=>p.tone===t?3:1),tot=w.reduce((a,b)=>a+b,0);let r=Math.random()*tot;
        for(let i=0;i<list.length;i++){r-=w[i];if(r<=0)return list[i][0];}return list[0][0];
    }
    function canAct(m){return m&&m.courtStatus==='court'&&!(Number(m.isolatedUntil)>now())&&!(state.court?.missions||[]).some(x=>x.ownerId===m.id);}
    function tryStart(m){
        const t=T();if(t.projects[m.id]||(Number(t.next[m.id])||0)>now()||!canAct(m))return;
        const id=pickProject(m);if(!id){t.next[m.id]=now()+3*MIN;return;}
        const cost=costOf(id);if(available(m)<cost){t.next[m.id]=now()+2*MIN;return;}
        state.tech=(Number(state.tech)||0)-cost;t.spent+=cost;
        const P=PROJECTS[id];t.projects[m.id]={id,cost,until:now()+(P.min+Math.random()*2)*MIN,at:now()};
        const disobey=t.policy==='closed';
        courtLog(m.name+' iniciou um projeto: '+P.label+'.',(disobey?'Contra a política do tesouro · ':'')+'−'+cost+' tecnologia',m.colorHex);
        if(disobey){m.grievances=(Number(m.grievances)||0);notify(m.name+' ignorou o tesouro fechado e gastou '+cost+' de tecnologia em '+P.label+'.',true);}
    }
    function finish(m,pr){
        const P=PROJECTS[pr.id];let result='';try{result=P.done(m)||'';}catch(e){console.error(e);}
        const t=T();delete t.projects[m.id];t.next[m.id]=now()+(3+Math.random()*3)*MIN/Math.max(.6,1+(Number(m.autonomy)||0)/200);
        t.history.unshift({name:m.name,color:m.colorHex,label:P.label,result,cost:pr.cost,at:now()});t.history.length=Math.min(t.history.length,12);
        courtLog(m.name+' concluiu: '+P.label+'.',result,m.colorHex);
        if(['arsenal','rejuv','monument','labs'].includes(pr.id))chronicle(P.label+' de '+m.name,result+'. Custo: '+pr.cost+' de tecnologia do tesouro imperial.','Projeto de Diamante');
    }
    function setPolicy(id){if(!POLICIES[id])return;const t=T(),prev=t.policy;t.policy=id;
        // Abrir o tesouro agrada; fechar incomoda as ambiciosas.
        (state.matriarchs||[]).forEach(m=>{if(m.courtStatus!=='court')return;const d=id==='closed'?-3:prev==='closed'?2:0;if(d<0&&window.diamondBallGrace&&diamondBallGrace(m))return;if(d)m.loyalty=clamp((Number(m.loyalty)||0)+d);});
        notify('Política do tesouro: '+POLICIES[id].label+'.');refresh();}
    function cancel(mid){const t=T(),pr=t.projects[mid],m=(state.matriarchs||[]).find(x=>x.id===mid);if(!pr||!m)return;
        delete t.projects[mid];state.tech=(Number(state.tech)||0)+Math.round(pr.cost*.5);t.next[mid]=now()+6*MIN;
        m.loyalty=clamp((Number(m.loyalty)||0)-5);m.grievances=(Number(m.grievances)||0)+1;
        courtLog('A Suprema cancelou o projeto de '+m.name+': '+PROJECTS[pr.id].label+'.','−5 lealdade · +1 queixa · metade da tecnologia devolvida',m.colorHex);notify('Projeto de '+m.name+' cancelado.');refresh();}

    function update(dt){
        if(!state||!dt||!state.prologue||state.prologue.active)return;const t=T();t.acc+=dt;
        if(t.acc<5)return;const step=t.acc;t.acc=0;
        (state.matriarchs||[]).forEach(m=>{const pr=t.projects[m.id];if(pr){if(!canAct(m)&&m.courtStatus!=='mission'){delete t.projects[m.id];return;}if(pr.until<=now())finish(m,pr);}else tryStart(m);});
        // Tesouro fechado: ressentimento lento.
        if(t.policy==='closed'){t.closedAcc+=step;if(t.closedAcc>=10*60){t.closedAcc=0;(state.matriarchs||[]).forEach(m=>{if(m.courtStatus!=='court'||(window.diamondBallGrace&&diamondBallGrace(m)))return;m.loyalty=clamp((Number(m.loyalty)||0)-2);});courtLog('O tesouro fechado incomoda a Corte.','−2 lealdade',null);}}
    }
    function refresh(){try{updateHUD();}catch(e){}try{if(state.currentScreen==='governance'&&state.governanceSection==='court'&&window.renderDiamondCourtTab)renderDiamondCourtTab(document.getElementById('governance-content'));}catch(e){}}
    function card(){
        const t=T(),ms=state.matriarchs||[];if(!ms.length)return '';
        let h='<section class="card tr-card"><div class="card-header"><span class="card-title title-font">🔬 Tesouro imperial de tecnologia</span><span class="badge">'+Math.floor(Number(state.tech)||0).toLocaleString('pt-BR')+'</span></div>'+
            '<small class="governance-muted" style="display:block">Tesouro único do Império: todas as Diamantes usam, de forma independente, em projetos do próprio temperamento. Quanto maior o Império, mais caros e frequentes. Já gastaram '+Math.round(t.spent).toLocaleString('pt-BR')+'.</small>'+
            '<div class="tr-policies">'+Object.entries(POLICIES).map(([k,p])=>'<button class="btn'+(t.policy===k?' active':'')+'" onclick="GempireTreasury.setPolicy(\''+k+'\')" title="'+esc(p.desc)+'">'+p.label+'</button>').join('')+'</div><small class="governance-muted" style="display:block">'+esc(POLICIES[t.policy].desc)+'</small>';
        const active=ms.filter(m=>t.projects[m.id]);
        if(active.length)h+=active.map(m=>{const pr=t.projects[m.id];return '<div class="tr-proj"><span><i class="diamond-icon" style="background:'+esc(m.colorHex||'#fff')+'"></i><b>'+esc(m.name)+'</b> · '+esc(PROJECTS[pr.id].label)+' <small>'+dur(Math.max(0,(pr.until-now())/1000))+' · '+pr.cost+' tec</small></span><button class="btn" onclick="GempireTreasury.cancel(\''+m.id+'\')">Cancelar</button></div>';}).join('');
        if(t.history.length)h+='<details class="ui-more"><summary>Projetos concluídos</summary>'+t.history.map(x=>'<div class="tr-hist"><b style="color:'+esc(x.color||'#fff')+'">'+esc(x.name)+'</b> · '+esc(x.label)+'<small>'+esc(x.result)+' · '+x.cost+' tec</small></div>').join('')+'</details>';
        return h+'</section>';
    }
    function projectOf(mid){const pr=T().projects[mid];return pr?{label:PROJECTS[pr.id].label,left:Math.max(0,(pr.until-now())/1000),cost:pr.cost}:null;}
    window.GempireTreasury={update,card,setPolicy,cancel,projectOf,_t:T,PROJECTS,costOf};
})();

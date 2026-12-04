/* =========================================================================
 * GEMPIRE · Rejuvenescedor
 *
 * Tecnologia imperial (2.500 de tecnologia) que reinicia uma Gem à "versão de
 * fábrica": apaga personalidade e memória. A energia é imbuída em armas
 * (600 de tecnologia + 250 minerais = 3 cortes), tão perigosas que só Gems
 * de comando as empunham: Hessonitas, Piropos, Ágatas e Morganitas. Sem uma
 * delas no planeta, não há corte.
 *
 * Usos (controle de dissidência e punição):
 *  - Golpe nas células rebeldes de uma colônia: até 6 rebeldes por corte.
 *  - Rebeldes poofadas aguardando decisão e prisioneiras embolhadas.
 * As rejuvenescidas voltam ao censo imperial como Gems novas, num lote que
 * guarda de onde vieram. O medo acalma a colônia; as Diamantes gentis se
 * horrorizam, as duras aprovam.
 *
 * Gatilhos de memória: o passado pode voltar.
 *  - Voltar ao planeta onde se rebelou: ela reconhece o lugar, lembra de tudo
 *    e sabe que foi rejuvenescida.
 *  - Um casal que se fundia por amor e passa tempo demais junto.
 * Ao lembrar, a Gem volta à resistência, Afrontosa e atenta (mais difícil de
 * rejuvenescer de novo); casais se fundem outra vez. Por isso o lote vai para
 * outro planeta (Homeworld, ou outra colônia se a revolta foi em Homeworld), e
 * casais podem ser separados.
 * Estado em state.rejuv.
 * ========================================================================= */
(function(){
    'use strict';
    const COMMAND=['hessonite','pyrope','agate','morganite'];
    const CRAFT={tech:600,minerals:250,charges:3},PER_CUT=6,MIN=60000;
    const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,Number(v)||0));
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    const now=()=>typeof gameNow==='function'?gameNow():Date.now();
    const notify=(t,e)=>{if(typeof setStatusTicker==='function')setStatusTicker(t,!!e);};
    const chronicle=(t,d,i)=>{if(typeof addChronicle==='function')addChronicle(t,d,i);};
    const activeId=()=>state.activeColonyPlanetId||'homeworld';
    const censusOf=p=>p.id===activeId()?(state.census||(state.census={})):(ensurePlanetEconomy(p,false).census||{});
    const setCensus=(p,c)=>{if(p.id===activeId())state.census=c;else ensurePlanetEconomy(p,false).census=c;};
    const label=c=>(typeof FOUNDING_GEM_DATA!=='undefined'&&FOUNDING_GEM_DATA[c]?.label)||c;
    const essence=()=>typeof essenceValue==='function'?essenceValue(state.essence):Number(state.essence)||0;
    const CMD_LABEL={hessonite:'Hessonita',pyrope:'Piropo',agate:'Ágata',morganite:'Morganita'};

    function R(){
        const r=state.rejuv=state.rejuv&&typeof state.rejuv==='object'?state.rejuv:{};
        r.charges=Math.max(0,Math.floor(Number(r.charges)||0));r.crafted=Number(r.crafted)||0;r.used=Number(r.used)||0;r.total=Number(r.total)||0;r.remembered=Number(r.remembered)||0;
        r.cohorts=Array.isArray(r.cohorts)?r.cohorts:[];r.dest=r.dest||'auto';r.nextId=Math.max(1,Number(r.nextId)||1);r.acc=Number(r.acc)||0;
        return r;
    }
    function researched(){return typeof techOn==='function'&&techOn('rejuvenator');}
    function wielderAt(p){const c=censusOf(p);return COMMAND.find(k=>Number(c[k])>0)||null;}
    function colonies(){return Object.values(PLANETS).filter(p=>p&&p.colonized);}
    // Para onde vão as rejuvenescidas: longe do planeta da revolta.
    function destFor(origin){
        const d=R().dest;if(d!=='auto'&&PLANETS[d]&&PLANETS[d].colonized&&d!==origin.id)return PLANETS[d];
        if(origin.id!=='homeworld')return PLANETS.homeworld;
        return colonies().find(p=>p.id!=='homeworld')||origin;
    }
    function addGems(p,byCaste,sign){
        const c=Object.assign({},censusOf(p));Object.entries(byCaste).forEach(([k,n])=>{const caste=k.split('|')[0];c[caste]=Math.max(0,(Number(c[caste])||0)+sign*n);});setCensus(p,c);
        if(window.GempireOffColors&&GempireOffColors.sync)GempireOffColors.sync(p);
    }
    const sum=o=>Object.values(o).reduce((a,b)=>a+(Number(b)||0),0);
    function makeCohort(byCaste,origin,dest,pairs,partnerAt,source){
        const castes={};Object.entries(byCaste).forEach(([k,n])=>{const c=k.split('|')[0];castes[c]=(castes[c]||0)+n;});
        const r=R(),c={id:'rj'+(r.nextId++),castes,n:sum(castes),planetId:dest.id,origin:origin.id,pairs:pairs||[],link:null,partnerAt:partnerAt||null,exposure:0,at:now(),source};
        r.cohorts.push(c);r.total+=c.n;return c;
    }
    function courtReact(){(state.matriarchs||[]).forEach(m=>{if(m.courtStatus!=='court')return;const t=(window.DIAMOND_TONES||{})[m.personalityId],d=t==='harsh'?2:t==='gentle'?-3:t==='cerebral'?-1:0;if(d<0&&window.diamondBallGrace&&diamondBallGrace(m))return;if(d)m.loyalty=clamp((Number(m.loyalty)||0)+d);});}
    function needs(p){
        if(!researched())return 'Pesquise o Rejuvenescedor nas Tecnologias Imperiais.';
        if(R().charges<1)return 'Sem cortes de rejuvenescimento: forje uma arma.';
        if(!wielderAt(p))return 'Só Gems de comando empunham a arma: leve uma Hessonita, Piropo, Ágata ou Morganita a '+p.shortName+'.';
        return '';
    }

    // ------------------------------------------------------------ armas
    function craft(){
        if(!researched()){notify('Pesquise o Rejuvenescedor nas Tecnologias Imperiais.',true);return;}
        if((Number(state.tech)||0)<CRAFT.tech||(Number(state.minerals)||0)<CRAFT.minerals){notify('Uma arma de rejuvenescimento custa '+CRAFT.tech+' de tecnologia e '+CRAFT.minerals+' minerais.',true);return;}
        state.tech-=CRAFT.tech;state.minerals-=CRAFT.minerals;const r=R();r.charges+=CRAFT.charges;r.crafted++;
        notify('🌀 Arma de rejuvenescimento forjada: +'+CRAFT.charges+' cortes.');
        if(r.crafted===1)chronicle('Primeira arma de rejuvenescimento','A energia capaz de apagar a memória de uma Gem foi imbuída numa lâmina. Só Gems de comando podem empunhá-la.','Arsenal proibido');
        refresh();
    }

    // ------------------------------------------------------------ cortes
    // Golpe nas células rebeldes de uma colônia.
    function strike(planetId,opts){
        opts=opts||{};const p=PLANETS[planetId];if(!p||!window.GempireResistance)return false;const res=GempireResistance._res(p);
        if(!opts.free){const why=needs(p);if(why){notify(why,true);return false;}}
        else if(!wielderAt(p))return false;
        if(!(res.members>0)){notify('Não há rebeldes identificadas para rejuvenescer em '+p.shortName+'.',true);return false;}
        if(!opts.free)R().charges--;R().used++;
        const w=wielderAt(p),aware=Math.min(res.members,Math.max(0,Number(res.awareMembers)||0));
        const chance=Math.max(.3,Math.min(.92,.85-(aware/Math.max(1,res.members))*.4+(w==='hessonite'?.05:0)));
        const by=opts.by?opts.by+' ordenou o corte. ':'';
        if(Math.random()>chance){
            res.strength=clamp(res.strength+4);
            const lost=Math.random()<.3&&window.GempireGemFate?GempireGemFate.poof(p,w,1,{reason:'O rejuvenescedor falhou'}):0;
            notify('O corte de rejuvenescimento em '+p.shortName+' falhou'+(lost?': a '+CMD_LABEL[w]+' que empunhava a arma foi poofada':'')+'.',true);
            chronicle('Rejuvenescimento falhou em '+p.shortName,by+'As rebeldes escaparam do corte'+(aware?'; algumas já sabiam o que a arma faz':'')+'.','Corte perdido');
            refresh();return false;
        }
        const loveBefore=(GempireResistance.fusions(p)||[]).filter(f=>f.reason==='love').map(f=>f.parts.slice());
        const taken=GempireResistance.takeMembers(p,Math.min(PER_CUT,res.members)),n=sum(taken);
        res.awareMembers=Math.max(0,aware-n);
        // Casais que se fundiam por amor e foram reiniciados juntos.
        const pool=Object.assign({},taken),pairs=[];let partnerLeft=false;
        loveBefore.forEach(parts=>{const need={};parts.forEach(k=>need[k]=(need[k]||0)+1);
            if(Object.entries(need).every(([k,m])=>(pool[k]||0)>=m)){Object.entries(need).forEach(([k,m])=>pool[k]-=m);pairs.push(parts.map(k=>k.split('|')[0]));}
            else if(parts.some(k=>(taken[k]||0)>0))partnerLeft=true;});
        const dest=destFor(p);addGems(dest,taken,1);
        const c=makeCohort(taken,p,dest,pairs,partnerLeft?p.id:null,'células');
        res.strength=clamp(res.strength-Math.min(15,n*2));
        if(window.addDissentRelief)addDissentRelief(p,10,15,'Medo do rejuvenescimento');
        courtReact();
        notify('🌀 '+n+' rebelde(s) de '+p.shortName+' rejuvenescida(s) e enviada(s) a '+dest.shortName+'.');
        chronicle('Rejuvenescimento em '+p.shortName,by+n+' rebelde(s) foram reiniciadas à versão de fábrica, sem memória nem personalidade, e enviadas a '+dest.shortName+'.'+(pairs.length?' Entre elas, '+pairs.length+' casal(is) que se fundia(m) por amor.':'')+(dest===p?' Ficaram no planeta onde se rebelaram: a memória pode voltar.':''),'−'+Math.min(15,n*2)+' força rebelde');
        refresh();return c;
    }
    // Rebeldes poofadas ou prisioneiras embolhadas: devolve quantas foram rejuvenescidas.
    function absorb(p,caste,n,source){
        const why=needs(p);if(why){notify(why,true);return 0;}
        const k=Math.min(PER_CUT,Math.max(0,Math.floor(n)));if(!k)return 0;
        R().charges--;R().used++;
        const dest=destFor(p);addGems(dest,{[caste]:k},1);makeCohort({[caste]:k},p,dest,[],null,source);
        if(window.addDissentRelief)addDissentRelief(p,6,15,'Medo do rejuvenescimento');courtReact();
        notify('🌀 '+k+' Gem'+(k>1?'s':'')+' ('+label(caste)+') rejuvenescida'+(k>1?'s':'')+' e enviada'+(k>1?'s':'')+' a '+dest.shortName+'.');
        chronicle('Rejuvenescimento em '+p.shortName,k+' '+label(caste)+' ('+source+') foram reiniciadas à versão de fábrica e enviadas a '+dest.shortName+'.','Punição');
        refresh();return k;
    }

    // ------------------------------------------------------------ memória
    function cohort(id){return R().cohorts.find(c=>c.id===id)||null;}
    function riskOf(c){
        const p=PLANETS[c.planetId];if(!p)return {risk:0,why:[]};let risk=0;const why=[];
        if(c.planetId===c.origin){risk+=.05+((Number(p.resistance?.phase)||0)>=1?.03:0);why.push('está no planeta onde se rebelou');}
        if(c.partnerAt&&c.partnerAt===c.planetId){risk+=.03;why.push('o par dela ainda está entre as rebeldes daqui');}
        const linked=c.link?cohort(c.link):null,together=c.pairs.length>0||(linked&&linked.planetId===c.planetId);
        if(together){risk+=Math.min(.25,.01+c.exposure*.008);why.push('um casal que se amava passa tempo junto');}
        return {risk,why,together};
    }
    function trim(c){
        const p=PLANETS[c.planetId];if(!p||!p.colonized)return false;const cen=censusOf(p);
        Object.keys(c.castes).forEach(k=>{c.castes[k]=Math.min(c.castes[k],Math.max(0,Math.floor(Number(cen[k])||0)));if(!c.castes[k])delete c.castes[k];});
        c.n=sum(c.castes);return c.n>0;
    }
    function remember(c,why){
        const p=PLANETS[c.planetId];if(!p||!window.GempireResistance)return;
        const linked=c.link?cohort(c.link):null,group=[c];if(linked&&linked.planetId===c.planetId)group.push(linked);
        const res=GempireResistance._res(p);let n=0;
        group.forEach(g=>{addGems(p,g.castes,-1);Object.entries(g.castes).forEach(([k,m])=>{res.memberCastes[k]=(res.memberCastes[k]||0)+m;n+=m;});});
        res.members+=n;res.memberTemper=res.memberTemper||{};res.memberTemper.afrontosa=(Number(res.memberTemper.afrontosa)||0)+n;
        res.awareMembers=(Number(res.awareMembers)||0)+n;res.strength=Math.min(p.id==='homeworld'?79:100,clamp(res.strength+3+n));
        // Casais lembram juntos e se fundem outra vez.
        const pairs=group.flatMap(g=>g.pairs);if(linked&&group.length>1)pairs.push(...(c.linkedPairs||[]));
        pairs.forEach(pr=>{try{GempireResistance.fuse(p,pr,'love');}catch(e){}});
        p.dissent=Math.min(100,(Number(p.dissent)||0)+5);
        const r=R();r.cohorts=r.cohorts.filter(x=>!group.includes(x));r.remembered+=n;if(window.gempireEvent)gempireEvent('memory',p.id,{n,why});
        const text=why==='love'?'Um casal rejuvenescido passou tempo demais junto em '+p.shortName+'. A memória voltou: elas se lembraram uma da outra, sabem que foram rejuvenescidas e se fundiram de novo, longe da lei.':
            n+' Gem(s) rejuvenescida(s) reconheceram '+p.shortName+', o planeta onde se rebelaram. Lembraram de tudo e sabem que foram rejuvenescidas: voltaram à resistência, mais atentas.';
        chronicle('Memória despertada em '+p.shortName,text,'Rejuvenescimento revertido');
        notify('⚠ '+text,true);
    }
    function tick(minutes){
        const r=R();
        r.cohorts=r.cohorts.filter(trim);
        r.cohorts.slice().forEach(c=>{if(!r.cohorts.includes(c))return;const {risk,together}=riskOf(c);if(together)c.exposure+=minutes;
            if(risk>0&&Math.random()<1-Math.pow(1-risk,minutes))remember(c,together&&(c.planetId!==c.origin)?'love':'planet');});
    }
    // ------------------------------------------------------------ ações sobre os lotes
    function transfer(id,targetId){
        const c=cohort(id),from=c&&PLANETS[c.planetId],to=PLANETS[targetId];if(!c||!from||!to||!to.colonized||from===to)return;
        const cost=c.n*10;if((Number(state.minerals)||0)<cost){notify('Transferir este lote custa '+cost+' minerais.',true);return;}
        if(!trim(c))return;state.minerals-=cost;addGems(from,c.castes,-1);addGems(to,c.castes,1);c.planetId=to.id;
        notify('Lote de rejuvenescidas transferido para '+to.shortName+'.'+(to.id===c.origin?' Atenção: é o planeta onde se rebelaram.':''),to.id===c.origin);refresh();
    }
    function separate(id){
        const c=cohort(id);if(!c||!c.pairs.length)return;const from=PLANETS[c.planetId];
        const to=colonies().find(p=>p.id!==c.planetId&&p.id!==c.origin)||colonies().find(p=>p.id!==c.planetId);
        if(!to){notify('Não há outra colônia para separar o casal.',true);return;}
        const moved={};c.pairs.forEach(pr=>{const k=pr[pr.length-1];moved[k]=(moved[k]||0)+1;});
        Object.entries(moved).forEach(([k,m])=>{c.castes[k]=Math.max(0,(c.castes[k]||0)-m);if(!c.castes[k])delete c.castes[k];});c.n=sum(c.castes);
        addGems(from,moved,-1);addGems(to,moved,1);
        const r=R(),b={id:'rj'+(r.nextId++),castes:moved,n:sum(moved),planetId:to.id,origin:c.origin,pairs:[],link:c.id,linkedPairs:c.pairs.slice(),partnerAt:null,exposure:0,at:now(),source:c.source};
        r.cohorts.push(b);c.link=b.id;c.linkedPairs=c.pairs.slice();c.pairs=[];c.exposure=0;
        if(!c.n)r.cohorts=r.cohorts.filter(x=>x!==c);
        notify('O casal foi separado: uma delas foi para '+to.shortName+'.'+(to.id===c.origin?' Era a única outra colônia, mas é onde se rebelaram: a memória pode voltar lá.':''),to.id===c.origin);refresh();
    }
    function setDest(id){R().dest=id||'auto';refresh();}

    // ------------------------------------------------------------ ciclo e interface
    function update(dt){
        if(!state||!dt)return;const r=R();r.acc+=dt;
        if(r.acc>=60){const m=r.acc/60;r.acc=0;tick(m);}
    }
    function refresh(){try{updateHUD();}catch(e){}try{if(state.currentScreen==='governance'&&state.governanceSection==='order'&&window.renderOrderTab)renderOrderTab(document.getElementById('governance-content'));}catch(e){}}
    function cohortLine(c){
        const p=PLANETS[c.planetId],o=PLANETS[c.origin],{risk,why}=riskOf(c),others=colonies().filter(x=>x.id!==c.planetId);
        const lvl=risk>=.08?['alto','#fb7185']:risk>0?['latente','#f2cf86']:['baixo','#6ee7b7'];
        return '<div class="rj-cohort"><div><b>'+Object.entries(c.castes).map(([k,n])=>n+' '+esc(label(k))).join(', ')+'</b> em '+esc(p?.shortName||'?')+'<small>Rebelaram-se em '+esc(o?.shortName||'?')+' · risco de memória <b style="color:'+lvl[1]+'">'+lvl[0]+'</b>'+(why.length?' — '+esc(why.join('; ')):'')+'</small></div>'+
            '<div class="rj-actions">'+(c.pairs.length?'<button class="btn" onclick="GempireRejuvenator.separate(\''+c.id+'\')">Separar o casal</button>':'')+
            (others.length?'<select id="rj-to-'+c.id+'">'+others.map(x=>'<option value="'+x.id+'">'+esc(x.shortName)+(x.id===c.origin?' (origem!)':'')+'</option>').join('')+'</select><button class="btn" onclick="GempireRejuvenator.transfer(\''+c.id+'\',document.getElementById(\'rj-to-'+c.id+'\').value)">Transferir · '+c.n*10+' minerais</button>':'')+'</div></div>';
    }
    function card(){
        const r=R();
        if(!researched())return '<section class="card"><div class="card-header"><span class="card-title title-font">🌀 Rejuvenescedor</span><span class="badge">Não pesquisado</span></div><small class="governance-muted">Tecnologia imperial (2.500): reinicia uma Gem à versão de fábrica, apagando a memória. Pesquise em Tecnologias & Logística.</small></section>';
        const opts=['<option value="auto"'+(r.dest==='auto'?' selected':'')+'>Automático (longe da revolta)</option>'].concat(colonies().map(p=>'<option value="'+p.id+'"'+(r.dest===p.id?' selected':'')+'>'+esc(p.shortName)+'</option>')).join('');
        let h='<section class="card rj-card"><div class="card-header"><span class="card-title title-font">🌀 Rejuvenescedor</span><span class="badge">'+r.charges+' corte(s)</span></div>'+
            '<small class="governance-muted" style="display:block">Cada corte reinicia até '+PER_CUT+' Gems à versão de fábrica. Só Hessonitas, Piropos, Ágatas e Morganitas empunham a arma. Usado nas células rebeldes de cada colônia (abaixo) e nas rebeldes poofadas ou embolhadas.</small>'+
            '<button class="btn btn-pink btn-block" onclick="GempireRejuvenator.craft()" '+((Number(state.tech)||0)<CRAFT.tech||(Number(state.minerals)||0)<CRAFT.minerals?'disabled':'')+'>Forjar arma · '+CRAFT.tech+' tecnologia + '+CRAFT.minerals+' minerais · '+CRAFT.charges+' cortes</button>'+
            '<label class="stat-label" style="margin-top:8px;display:block">Destino das rejuvenescidas</label><select onchange="GempireRejuvenator.setDest(this.value)">'+opts+'</select>'+
            '<small class="governance-muted" style="display:block;margin-top:4px">Ao voltar ao planeta onde se rebelou, ou se um casal que se fundia por amor passar tempo demais junto, a memória pode voltar: ela lembra de tudo, sabe que foi rejuvenescida e volta à resistência, mais atenta.</small>';
        if(r.cohorts.length)h+='<div class="court-subtitle">Rejuvenescidas sob observação</div>'+r.cohorts.map(cohortLine).join('');
        h+='<small class="governance-muted" style="display:block;margin-top:6px">Até hoje: '+r.total+' rejuvenescida(s) · '+r.remembered+' recuperaram a memória.</small></section>';
        return h;
    }
    function planetBlock(p){
        if(!researched()||!p.resistance||!(p.resistance.members>0))return '';
        const why=needs(p),aware=Math.min(p.resistance.members,Number(p.resistance.awareMembers)||0);
        return '<div class="court-actions"><button class="btn btn-pink" onclick="GempireRejuvenator.strike(\''+p.id+'\')" '+(why?'disabled':'')+'>🌀 Rejuvenescer células · 1 corte · até '+PER_CUT+'</button></div>'+
            (why?'<small style="display:block;color:var(--text-muted)">'+esc(why)+'</small>':'')+(aware?'<small style="display:block;color:#fb923c">'+aware+' rebelde(s) já sabem o que a arma faz: o corte falha mais.</small>':'');
    }
    window.GempireRejuvenator={update,craft,strike:(id,o)=>strike(id,o),absorb,transfer,separate,setDest,card,planetBlock,needs:id=>needs(PLANETS[id]),researched,wielderAt,charges:()=>R().charges,_r:R,COMMAND};
})();

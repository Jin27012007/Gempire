/* =========================================================================
 * GEMPIRE · Perfeição Imperial
 *
 * O Gempire é um sandbox: não há linha de chegada. A Perfeição Imperial é o
 * termômetro do império (0–100%), sempre em movimento: sobe quando você
 * governa bem e cai com crises. Só prestígio, sem bônus de jogo.
 *
 * Seis pilares, medidos do próprio estado do jogo:
 *   Ordem        · ordem imperial, dissidência e rebeldias contidas
 *   Corte        · lealdade das Diamantes, nenhuma rebelde, Corte crescida
 *   Prosperidade · estoques de minerais e tecnologia, estruturas erguidas
 *   Expansão     · colônias em uso, alcance na galáxia, rede de Warp
 *   Sociedade    · população, variedade de castas e paz social
 *   Poder        · defesas, frota, armas de cinese, guerras vencidas
 * A barra persegue a média dos pilares devagar (crises pesam, mas não num
 * piscar). Patamares: Nascente, Ascendente, Glorioso, Radiante, Perfeito.
 * Alcançar um patamar pela primeira vez entra na Crônica. Manter o Perfeito
 * por um tempo abre uma Era de Ouro (crônica, música própria e brilho
 * dourado), que dura até a perfeição cair abaixo de 80%.
 * Guardado em state.perfection.
 * ========================================================================= */
(function(){
    'use strict';
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    const cl=v=>Math.max(0,Math.min(1,Number(v)||0));
    const log=(v,top)=>cl(Math.log10(Math.max(0,Number(v)||0)+1)/top);
    const now=()=>typeof gameNow==='function'?gameNow():Date.now();
    const fmtDur=s=>typeof formatDuration==='function'?formatDuration(s):Math.round(s)+'s';

    const TIERS=[
        {min:0,name:'Império Nascente',icon:'◇',desc:'Um punhado de Gems e uma Diamante. Tudo por fazer.'},
        {min:30,name:'Império Ascendente',icon:'◆',desc:'O império se sustenta e começa a se impor.'},
        {min:50,name:'Império Glorioso',icon:'✦',desc:'Ordem, riqueza e alcance: as estrelas sabem o seu nome.'},
        {min:70,name:'Império Radiante',icon:'✧',desc:'Poucos impérios brilham assim. Cada faceta está polida.'},
        {min:90,name:'Império Perfeito',icon:'💎',desc:'A perfeição que as Diamantes sonham. Mantê-la é o verdadeiro desafio.'}
    ];
    const GOLD_IN=90,GOLD_OUT=80,GOLD_HOLD=300; // segundos de jogo em 90%+ para abrir a Era de Ouro

    function S(){
        const p=state.perfection=state.perfection&&typeof state.perfection==='object'?state.perfection:{};
        p.value=Number.isFinite(p.value)?p.value:null;p.best=Number(p.best)||0;p.tier=Number(p.tier)||0;p.bestTier=Number(p.bestTier)||0;
        p.hold=Number(p.hold)||0;p.golden=p.golden&&typeof p.golden==='object'?p.golden:null;p.goldenCount=Number(p.goldenCount)||0;p.goldenBest=Number(p.goldenBest)||0;
        return p;
    }
    const colonies=()=>Object.values(PLANETS||{}).filter(p=>p&&p.colonized);
    const econ=p=>p.id===(state.activeColonyPlanetId||'homeworld')?state:(typeof ensurePlanetEconomy==='function'?ensurePlanetEconomy(p,false):p.economy||{});
    const sumObj=o=>Object.values(o||{}).reduce((a,v)=>a+Math.max(0,Number(v)||0),0);

    // ------------------------------------------------------------ pilares
    // Cada pilar retorna {v: 0..1, why: o que mais pesa contra ele}.
    const PILLARS=[
        {id:'order',name:'Ordem',icon:'⚖',calc(){
            const cols=colonies(),order=cl((Number(state.order)||0)/100);
            const restless=cols.filter(p=>window.GempireResistance&&GempireResistance.phase(p)>=2).length;
            const dissent=cols.length?cols.reduce((a,p)=>a+cl((Number(p.dissent)||0)/100),0)/cols.length:0;
            const v=cl(order*.6+(1-dissent)*.25+(cols.length?1-restless/cols.length:1)*.15);
            const why=restless?restless+' colônia(s) com resistência organizada.':order<.7?'A Ordem imperial está baixa.':dissent>.3?'A dissidência cresce nas colônias.':'';
            return {v,why};}},
        {id:'court',name:'Corte',icon:'👑',calc(){
            const ms=(state.matriarchs||[]),court=ms.filter(m=>m.courtStatus!=='rebel'),rebels=ms.length-court.length;
            if(!ms.length)return {v:.1,why:'A Corte está vazia: forje outras Diamantes.'};
            const loy=court.length?court.reduce((a,m)=>a+cl((Number(m.loyalty)||0)/100),0)/court.length:0,low=court.filter(m=>(Number(m.loyalty)||0)<45).length;
            const v=cl(loy*.6+Math.min(1,ms.length/4)*.25+.15-rebels*.25);
            return {v,why:rebels?rebels+' Diamante(s) em rebelião.':low?'A lealdade de '+low+' Diamante(s) está baixa.':ms.length<4?'Uma Corte maior traria mais glória.':''};}},
        {id:'wealth',name:'Prosperidade',icon:'⛏',calc(){
            const cols=colonies();let st=0;cols.forEach(p=>st+=sumObj(econ(p).structures));
            const v=cl(log(state.minerals,5)*.3+log(state.tech,4.3)*.3+Math.min(1,st/45)*.4);
            return {v,why:st<15?'Poucas estruturas erguidas no império.':(Number(state.tech)||0)<300?'A tecnologia acumulada é pequena.':(Number(state.minerals)||0)<1000?'Os estoques de minerais estão baixos.':''};}},
        {id:'reach',name:'Expansão',icon:'🌌',calc(){
            const cols=colonies(),cap=typeof getAdminStats==='function'?getAdminStats().maxCap:2,warps=cols.filter(p=>p.galaxyWarpBuilt).length;
            const v=cl(Math.min(1,cols.length/Math.max(1,cap))*.35+Math.min(1,cols.length/10)*.4+Math.min(1,warps/4)*.25);
            return {v,why:cols.length<cap?'Ainda há vagas para novas colônias.':cols.length<10?'O império ainda é pequeno na galáxia.':warps<2?'Uma rede de Galaxy Warp ligaria o império.':''};}},
        {id:'society',name:'Sociedade',icon:'💠',calc(){
            const c=typeof getEmpireCensus==='function'?getEmpireCensus():(state.census||{});
            const pop=Object.entries(c).filter(([k])=>k!=='prime'&&k!=='offcolor').reduce((a,[,v])=>a+Math.max(0,Number(v)||0),0);
            const castes=Object.entries(c).filter(([k,v])=>k!=='prime'&&k!=='offcolor'&&Number(v)>0).length;
            const cols=colonies(),dissent=cols.length?cols.reduce((a,p)=>a+cl((Number(p.dissent)||0)/100),0)/cols.length:0;
            const v=cl(log(pop,3.7)*.45+Math.min(1,castes/12)*.3+(1-dissent)*.25);
            return {v,why:pop<300?'A população de Gems ainda é pequena.':castes<8?'Faltam castas: o império precisa de mais funções.':dissent>.3?'As Gems estão inquietas.':''};}},
        {id:'power',name:'Poder',icon:'⚔',calc(){
            const cols=colonies();let towers=0;cols.forEach(p=>towers+=Number(econ(p).structures?.defense_tower)||0);
            const fleet=(state.shipFleet||[]).filter(s=>s&&(s.type==='war'||s.type==='elite')).length,arms=((state.kinArms||{}).stacks||[]).reduce((a,s)=>a+(s.n||0),0);
            const h=((state.war||{}).history||[]),won=h.filter(x=>x.result==='victory').length,lost=h.filter(x=>x.result==='defeat').length;
            const active=((state.war||{}).active||[]),front=active.length?active.reduce((a,w)=>a+cl((Number(w.front)||50)/100),0)/active.length:1;
            const record=won+lost?won/(won+lost):.3;
            const v=cl(Math.min(1,(towers+fleet*2)/24)*.45+Math.min(1,arms/8)*.15+record*.25+(active.length?front:.5)*.15);
            return {v,why:active.length&&front<.45?'Uma frente de guerra está cedendo.':lost>won?'O império perdeu mais guerras do que venceu.':towers+fleet*2<10?'Defesas e frota ainda são modestas.':''};}}
    ];
    // Maturidade: um império minúsculo não é "perfeito" só por estar em paz. A média dos pilares
    // pesa cada vez mais conforme a população cresce (≈3.000 Gems = peso total).
    function maturity(){const c=typeof getEmpireCensus==='function'?getEmpireCensus():(state.census||{});const pop=Object.entries(c).filter(([k])=>k!=='prime'&&k!=='offcolor').reduce((a,[,v])=>a+Math.max(0,Number(v)||0),0);return log(pop,3.5);}
    function measure(){const out={};let sum=0;PILLARS.forEach(P=>{let r={v:0,why:''};try{r=P.calc();}catch(e){}out[P.id]=r;sum+=r.v;});const M=maturity();return {pillars:out,maturity:M,target:sum/PILLARS.length*100*(.35+.65*M)};}
    const tierOf=v=>{let t=0;TIERS.forEach((T,i)=>{if(v>=T.min)t=i;});return t;};

    // ------------------------------------------------------------ evolução
    let acc=0,cache=null;
    function update(dt){
        if(!state||!state.firstGameStarted)return;
        acc+=dt;if(acc<2)return;const step=acc;acc=0;
        const s=S(),m=measure();cache=m;
        if(s.value===null){s.value=m.target;s.bestTier=Math.max(s.bestTier,tierOf(s.value));}
        // Persegue o alvo devagar: ~63% do caminho em 3 minutos de jogo; quedas um pouco mais rápidas.
        const k=Math.min(1,step/(m.target<s.value?120:180));s.value+= (m.target-s.value)*k;
        s.best=Math.max(s.best,s.value);
        const t=tierOf(s.value);
        if(t>s.bestTier){s.bestTier=t;const T=TIERS[t];
            if(typeof addChronicle==='function')addChronicle(T.name,'A Perfeição Imperial chegou a '+Math.round(s.value)+'%. '+T.desc,'Novo patamar do império');
            if(typeof setStatusTicker==='function')setStatusTicker(T.icon+' '+T.name+': a Perfeição Imperial chegou a '+Math.round(s.value)+'%.');
            if(window.GempireAudio)GempireAudio.play('victory',null,2000);
            celebrate(T);}
        s.tier=t;
        // Era de Ouro.
        if(!s.golden){
            s.hold=s.value>=GOLD_IN?s.hold+step:0;
            if(s.hold>=GOLD_HOLD){s.golden={since:now(),value:s.value};s.goldenCount++;s.hold=0;
                if(typeof addChronicle==='function')addChronicle('Era de Ouro','O império manteve a perfeição. As Diamantes chamam este tempo de Era de Ouro.','Era de Ouro começou');
                if(typeof setStatusTicker==='function')setStatusTicker('✨ Começou uma Era de Ouro! Mantenha a perfeição acima de '+GOLD_OUT+'%.');
                if(window.GempireAudio)GempireAudio.play('diamond',null,2000);}
        }else if(s.value<GOLD_OUT){
            const lasted=(now()-s.golden.since)/1000;s.goldenBest=Math.max(s.goldenBest,lasted);s.golden=null;
            if(typeof addChronicle==='function')addChronicle('Fim da Era de Ouro','A perfeição caiu abaixo de '+GOLD_OUT+'%. A Era de Ouro durou '+fmtDur(lasted)+'.','Era de Ouro terminou');
            if(typeof setStatusTicker==='function')setStatusTicker('A Era de Ouro terminou após '+fmtDur(lasted)+'.',true);
        }
        document.body.classList.toggle('golden-age',!!s.golden);
        renderPill();
        const ov=document.getElementById('perf-panel');if(ov&&!ov.classList.contains('hidden'))renderPanel();
    }

    // ------------------------------------------------------------ interface
    function renderPill(){
        const el=document.getElementById('hud-perfection'),em=document.getElementById('hud-perfection-m');if(!el||typeof state==='undefined'||!state||!state.firstGameStarted)return;const s=S();if(s.value===null){const m=measure();cache=m;s.value=m.target;s.bestTier=Math.max(s.bestTier,tierOf(s.value));s.tier=tierOf(s.value);}
        const v=Math.round(s.value),T=TIERS[s.tier];
        const sig=v+'|'+s.tier+'|'+!!s.golden;if(el.dataset.sig===sig)return;el.dataset.sig=sig;
        if(em){em.innerHTML=T.icon+' <b>'+v+'%</b>';em.title=T.name+' · Perfeição Imperial '+v+'%';em.classList.toggle('perf-gold',!!s.golden);}
        el.innerHTML='<span class="perf-icon">'+T.icon+'</span><span class="perf-bar"><i style="width:'+v+'%"></i></span><b>'+v+'%</b>';
        el.title=T.name+' · Perfeição Imperial '+v+'%'+(s.golden?' · Era de Ouro':'')+'\nToque para ver os pilares.';
        el.classList.toggle('perf-gold',!!s.golden);
    }
    function celebrate(T){
        const el=document.createElement('div');el.className='perf-celebrate';el.innerHTML='<span>'+T.icon+'</span><b>'+esc(T.name)+'</b><small>'+esc(T.desc)+'</small>';
        document.body.appendChild(el);setTimeout(()=>el.classList.add('out'),3800);setTimeout(()=>el.remove(),4600);
    }
    function renderPanel(){
        const box=document.getElementById('perf-panel-body');if(!box)return;const s=S(),m=cache||measure();if(s.value===null){s.value=m.target;s.bestTier=Math.max(s.bestTier,tierOf(s.value));}
        const v=s.value,t=tierOf(v),T=TIERS[t],next=TIERS[t+1];
        const weakest=PILLARS.map(P=>({P,r:m.pillars[P.id]})).sort((a,b)=>a.r.v-b.r.v)[0];
        let h='<div class="perf-head'+(s.golden?' perf-gold':'')+'"><span class="perf-big">'+T.icon+'</span><div><b>'+esc(T.name)+'</b><small>'+esc(T.desc)+'</small></div><strong>'+Math.round(v)+'%</strong></div>'+
            '<div class="perf-track"><i style="width:'+v.toFixed(1)+'%"></i>'+TIERS.slice(1).map(x=>'<em style="left:'+x.min+'%" title="'+esc(x.name)+'"></em>').join('')+'</div>'+
            '<small class="perf-sub">Os pilares pesam conforme o império cresce: maturidade '+Math.round((m.maturity||0)*100)+'%. '+(next?'Próximo patamar: '+esc(next.name)+' em '+next.min+'%.':'O topo. Agora, mantê-lo.')+(m.target>v+1?' Subindo.':m.target<v-1?' Caindo.':' Estável.')+'</small>';
        if(s.golden)h+='<div class="perf-golden">✨ Era de Ouro há '+fmtDur((now()-s.golden.since)/1000)+'. Termina se a perfeição cair abaixo de '+GOLD_OUT+'%.</div>';
        else if(s.hold>0)h+='<div class="perf-golden perf-soon">Mais '+fmtDur(GOLD_HOLD-s.hold)+' acima de '+GOLD_IN+'% e começa uma Era de Ouro.</div>';
        h+='<div class="perf-pillars">';
        PILLARS.forEach(P=>{const r=m.pillars[P.id],pv=Math.round(r.v*100);h+='<div class="perf-pillar'+(P===weakest.P?' weak':'')+'"><span>'+P.icon+' '+esc(P.name)+'</span><span class="perf-bar"><i style="width:'+pv+'%"></i></span><b>'+pv+'%</b>'+(r.why?'<small>'+esc(r.why)+'</small>':'')+'</div>';});
        h+='</div>';
        if(weakest.r.why)h+='<div class="perf-hint">💡 O que mais afasta da perfeição: <b>'+esc(weakest.P.name)+'</b>. '+esc(weakest.r.why)+'</div>';
        h+='<div class="perf-records"><span>Recorde<b>'+Math.round(s.best)+'%</b></span><span>Maior patamar<b>'+esc(TIERS[s.bestTier].name.replace('Império ',''))+'</b></span><span>Eras de Ouro<b>'+s.goldenCount+'</b></span><span>Mais longa<b>'+(s.goldenBest?fmtDur(s.goldenBest):'—')+'</b></span></div>'+
            '<small class="perf-sub">Um sandbox não tem linha de chegada: a Perfeição Imperial mede o império agora e muda com cada decisão. É só prestígio.</small>';
        box.innerHTML=h;
    }
    function open(){
        let ov=document.getElementById('perf-panel');
        if(!ov){ov=document.createElement('div');ov.id='perf-panel';ov.className='perf-overlay hidden';ov.innerHTML='<div class="perf-card" role="dialog" aria-label="Perfeição Imperial"><div class="perf-title"><span>Perfeição Imperial</span><button class="btn" onclick="GempirePerfection.close()">Fechar</button></div><div id="perf-panel-body"></div></div>';
            ov.addEventListener('click',e=>{if(e.target===ov)close();});document.body.appendChild(ov);}
        cache=measure();renderPanel();ov.classList.remove('hidden');
    }
    function close(){const ov=document.getElementById('perf-panel');if(ov)ov.classList.add('hidden');}
    function mount(){
        if(document.getElementById('hud-perfection'))return;
        const grp=document.querySelector('#top-bar .res-group');if(!grp)return;
        const el=document.createElement('button');el.id='hud-perfection';el.className='res-pill perf-pill';el.type='button';el.setAttribute('aria-label','Perfeição Imperial');el.onclick=open;
        grp.insertBefore(el,grp.firstChild);
        // No celular os recursos ficam ocultos: uma versão compacta vai junto aos botões do topo.
        const act=document.querySelector('#top-bar .action-group');
        if(act&&!document.getElementById('hud-perfection-m')){const m=document.createElement('button');m.id='hud-perfection-m';m.type='button';m.className='btn perf-pill-m';m.setAttribute('aria-label','Perfeição Imperial');m.onclick=open;act.insertBefore(m,act.firstChild);}
        renderPill();
    }
    document.addEventListener('DOMContentLoaded',mount);if(document.readyState!=='loading')mount();
    // O laço do jogo chama update(dt) em segundos de jogo (index.html); aqui só garante a pílula no topo.
    setInterval(()=>{try{mount();renderPill();}catch(e){}},3000);

    window.GempirePerfection={open,close,measure,update,TIERS,PILLARS,golden:()=>!!S().golden,value:()=>S().value,_S:S};
})();

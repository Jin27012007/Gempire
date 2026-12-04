/* =========================================================================
 * GEMPIRE · Atributos das Gems
 *
 * Cada casta tem seis atributos:
 *  - Força (1–50, inalterável)
 *  - Velocidade (1–50, locomoção, inalterável)
 *  - Destreza (1–50 de base, velocidade de ação; melhora com treino, até +25)
 *  - Resistência (1–5, inalterável; quanto maior, mais difícil de poofar)
 *  - Astúcia (base 1–50, sem limite: cresce com o esforço, isto é, com o que
 *    a Gem faz: emboscadas, sabotagens, espionagem, jogos de guerra)
 *  - Combate (base 1–50, sem limite: cresce com treino e com batalhas)
 * O que melhora é guardado por lado (Império / rebeldes), por planeta e por
 * casta em state.gemTraining.
 *
 * Em combate há duas arenas:
 *  - Choque: Força, Combate e Destreza. Quartzos dominam.
 *  - Astúcia: Astúcia, Velocidade e Destreza. Pérolas, Peridots e Safiras.
 * As rebeldes escolhem a arena em que levam vantagem: Gems fracas não
 * enfrentam Quartzos de frente, armam emboscadas. O Império se defende da
 * astúcia rebelde com a astúcia da própria guarnição e das conselheiras
 * (Safiras, Pérolas, Zircônias...) presentes no planeta.
 * ========================================================================= */
(function(){
    'use strict';
    const now=()=>typeof gameNow==='function'?gameNow():Date.now();
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    const fmt=n=>Math.round(Number(n)||0).toLocaleString('pt-BR');
    const dur=s=>typeof formatDuration==='function'?formatDuration(s):Math.ceil(s)+'s';
    const notify=(t,e)=>{if(typeof setStatusTicker==='function')setStatusTicker(t,!!e);};
    const label=c=>(typeof FOUNDING_GEM_DATA!=='undefined'&&FOUNDING_GEM_DATA[c]?.label)||c;
    const activeId=()=>state.activeColonyPlanetId||'homeworld';
    const censusOf=p=>p.id===activeId()?(state.census||{}):(ensurePlanetEconomy(p,false).census||{});
    const economyOf=p=>p.id===activeId()?state:ensurePlanetEconomy(p,false);

    // Limites por casta: [mínimo, máximo] na melhor rolagem. Resistência (1–5) é da casta e não rola.
    // Ex.: uma Ametista nunca tem menos de 30 de Força; uma Pérola nunca passa de 25.
    const R_=(str,spd,dex,cun,cmb,res)=>({str,spd,dex,cun,cmb,res});
    const RANGE={
        quartz:    R_([28,46],[16,32],[12,26],[3,12], [14,30],4),
        ruby:      R_([18,34],[20,34],[14,28],[3,12], [10,24],2),
        topaz:     R_([38,50],[5,16], [5,16], [2,8],  [16,32],5),
        jade:      R_([28,44],[12,26],[10,24],[5,16], [12,26],4),
        nephrite:  R_([24,40],[20,36],[16,30],[12,30],[10,22],3),
        obsidian:  R_([26,42],[14,28],[12,26],[6,18], [10,24],4),
        snowflake_obsidian:R_([24,40],[16,30],[14,28],[8,20],[10,24],4),
        agate:     R_([26,42],[14,28],[18,34],[16,32],[26,46],4),
        hessonite: R_([24,40],[16,30],[20,36],[22,38],[24,44],4),
        pyrope:    R_([24,40],[18,34],[18,34],[18,34],[22,42],4),
        emerald:   R_([20,36],[10,24],[14,30],[24,42],[14,30],4),
        bismuth:   R_([26,42],[6,18], [20,36],[10,26],[4,14], 4),
        lapis:     R_([12,28],[22,38],[14,30],[18,36],[4,14], 3),
        peridot:   R_([3,14], [12,26],[22,38],[30,50],[1,6],  1),
        pearl:     R_([4,25], [26,42],[30,50],[26,46],[1,10], 2),
        sapphire:  R_([1,8],  [5,16], [6,18], [36,50],[1,5],  2),
        zircon:    R_([3,14], [8,20], [12,26],[32,50],[1,6],  2),
        aquamarine:R_([3,14], [34,50],[22,40],[26,44],[1,8],  1),
        morganite: R_([8,20], [10,22],[12,26],[22,40],[2,10], 2),
        demantoid: R_([6,18], [14,28],[16,32],[24,44],[2,10], 2)
    };
    // Variantes de Quartzo: mesma casta, limites próprios.
    const QUARTZ_VARIANT={
        amethyst:  R_([30,48],[18,34],[12,26],[3,12], [14,32],4),
        jasper:    R_([34,50],[14,28],[10,22],[3,10], [18,36],4),
        carnelian: R_([28,46],[20,36],[12,26],[3,10], [16,32],4),
        rose:      R_([24,40],[16,30],[12,28],[8,18], [10,24],4),
        onyx:      R_([30,48],[14,28],[12,24],[4,12], [16,32],4),
        tigerEye:  R_([28,44],[22,38],[14,28],[4,14], [14,30],4),
        citrine:   R_([26,44],[18,32],[12,26],[4,14], [12,28],4),
        chalcedony:R_([26,42],[16,30],[14,28],[6,16], [12,26],4),
        rutile:    R_([26,44],[16,30],[12,26],[4,14], [14,30],4)
    };
    const DEFAULT_RANGE=R_([10,24],[12,26],[12,26],[8,24],[2,12],2);
    // Classe: o atributo principal recebe o maior buff de qualidade; os outros recebem menos.
    const CLASS={soldier:{label:'Soldado',main:['str','spd','cmb']},command:{label:'Comando',main:['cmb','cun','dex']},craft:{label:'Artesã',main:['str','dex']},tech:{label:'Técnica',main:['cun','dex']}};
    const CLASS_OF={quartz:'soldier',ruby:'soldier',topaz:'soldier',jade:'soldier',obsidian:'soldier',snowflake_obsidian:'soldier',agate:'command',hessonite:'command',pyrope:'command',emerald:'command',bismuth:'craft',nephrite:'tech',lapis:'tech',peridot:'tech',pearl:'tech',sapphire:'tech',zircon:'tech',aquamarine:'tech',morganite:'tech',demantoid:'tech'};
    // Deslocamento da rolagem por rank de qualidade (principal / secundário).
    const RANK_SHIFT={S:[.38,.15],A:[.22,.08],B:[0,0],C:[-.1,-.04],D:[-.22,-.08],E:[-.3,-.12]};
    const ROLLED=['str','spd','dex','cun','cmb'];
    const VARIANT_LABEL={carnelian:'Cornalina',amethyst:'Ametista',jasper:'Jasper',rose:'Rose',citrine:'Citrino',onyx:'Onyx',tigerEye:'Olho-de-Tigre',chalcedony:'Calcedônia',rutile:'Rutilo'};
    const variantLabel=v=>VARIANT_LABEL[v]||v;
    function rangeOf(caste,variant){return (caste==='quartz'&&variant&&QUARTZ_VARIANT[variant])||RANGE[caste]||DEFAULT_RANGE;}
    const mid=r=>(r[0]+r[1])/2;
    function midStats(caste){const r=rangeOf(caste);return {str:mid(r.str),spd:mid(r.spd),dex:mid(r.dex),cun:mid(r.cun),cmb:mid(r.cmb),res:r.res};}
    // Compatibilidade: BASE = ponto médio dos limites.
    const BASE=Object.fromEntries(Object.keys(RANGE).map(c=>[c,midStats(c)]));
    // Rola uma Gem: sorteio em sino entre o mínimo e o máximo, deslocado pela qualidade.
    function roll(caste,rank,variant){
        const r=rangeOf(caste,variant),main=(CLASS[CLASS_OF[caste]]||CLASS.tech).main,sh=RANK_SHIFT[rank]||RANK_SHIFT.B,out={};
        ROLLED.forEach(k=>{const u=(Math.random()+Math.random())/2,w=main.includes(k)?sh[0]:sh[1];const v=Math.max(0,Math.min(1,u+w));out[k]=Math.round(r[k][0]+(r[k][1]-r[k][0])*v);});
        out.res=r.res;return out;
    }
    // Registro por planeta: soma, quantidade e melhor de cada casta.
    function pstore(p){return p.gemStats=p.gemStats&&typeof p.gemStats==='object'?p.gemStats:{};}
    function variantFor(p,i){if(typeof getQuartzVariantForPlanet!=='function')return null;try{return getQuartzVariantForPlanet(p,i);}catch(err){return null;}}
    function onBorn(p,caste,quantity,info){
        if(!p||!caste||['prime','offcolor'].includes(caste)||!(quantity>0))return null;
        const st=pstore(p),e=st[caste]=st[caste]||{n:0,s:{str:0,spd:0,dex:0,cun:0,cmb:0},best:{str:0,spd:0,dex:0,cun:0,cmb:0}};
        const off=Math.min(quantity,Number(info&&info.off)||0),sN=Math.min(quantity-off,Number(info&&info.s)||0),rank=(info&&info.rank)||'B';
        let last=null;
        for(let i=0;i<quantity;i++){const rk=i<off?'E':i<off+sN?'S':rank;const v=caste==='quartz'?((info&&info.variant)||variantFor(p,i)):null;
            const g=roll(caste,rk,v);ROLLED.forEach(k=>{e.s[k]+=g[k];if(g[k]>e.best[k])e.best[k]=g[k];});e.n++;last=g;}
        return last;
    }
    // Média da casta no planeta (Gems antigas, sem rolagem, contam como o ponto médio).
    function avgOf(caste,pid){
        const p=pid&&PLANETS[pid],e=p&&p.gemStats&&p.gemStats[caste];const m=midStats(caste);
        if(!e||!e.n)return m;const o={res:m.res};ROLLED.forEach(k=>o[k]=e.s[k]/e.n);return o;
    }
    // Mantém o registro do tamanho do censo (mortes, deserções e viagens reduzem; a média se mantém).
    function trim(p){const st=p.gemStats;if(!st)return;const c=censusOf(p);Object.keys(st).forEach(k=>{const have=Math.max(0,Number(c[k])||0),e=st[k];if(!have){delete st[k];return;}if(e.n>have){const f=have/e.n;ROLLED.forEach(a=>e.s[a]*=f);e.n=have;}});}
    const SOLDIERS=['quartz','ruby','topaz','agate','nephrite','jade','obsidian','snowflake_obsidian','hessonite','pyrope'];
    const ADVISERS=6; // conselheiras que acompanham a guarnição, por casta não-soldado
    const DEX_CAP=25;
    const ATTR_LABEL={str:'Força',spd:'Velocidade',dex:'Destreza',res:'Resistência',cun:'Astúcia',cmb:'Combate'};

    function T(){
        const t=state.gemTraining=state.gemTraining&&typeof state.gemTraining==='object'?state.gemTraining:{};
        t.e=t.e&&typeof t.e==='object'?t.e:{};t.r=t.r&&typeof t.r==='object'?t.r:{};t.jobs=Array.isArray(t.jobs)?t.jobs:[];return t;
    }
    function gains(side,pid,caste){const t=T()[side==='rebels'?'r':'e'];const pl=t[pid]=t[pid]||{};const g=pl[caste]=pl[caste]||{dex:0,cun:0,cmb:0};return g;}
    function peekGains(side,pid,caste){const t=T()[side==='rebels'?'r':'e'];return (t[pid]&&t[pid][caste])||null;}
    // Atributos efetivos de uma casta (off-colors viveram escondidas: mais rápidas e astutas).
    function stats(caste,side,pid,off){
        const b=avgOf(caste,pid),g=pid?peekGains(side||'empire',pid,caste):null;
        const s={str:b.str,spd:b.spd+(off?4:0),dex:b.dex+(off?2:0)+Math.min(DEX_CAP,g?g.dex:0),res:b.res,cun:b.cun+(off?6:0)+(g?g.cun:0),cmb:b.cmb+(g?g.cmb:0)};
        return s;
    }
    const K=(()=>{const q=BASE.quartz;return (q.str*.45+q.cmb*.4+q.dex*.15)*(.85+q.res*.05);})();
    function shockUnit(s){return (s.str*.45+s.cmb*.4+s.dex*.15)*(.85+s.res*.05)/K;}
    function cunUnit(s){return (s.cun*.7+s.spd*.15+s.dex*.15)/K;}
    // Perfil de um grupo {casta ou casta|off: n}
    function profile(groups,side,pid){
        let shock=0,cun=0,n=0,resSum=0;
        Object.entries(groups||{}).forEach(([k,v])=>{const cnt=Math.max(0,Number(v)||0);if(!cnt)return;const [c,off]=k.split('|');const s=stats(c,side,pid,off==='off');shock+=shockUnit(s)*cnt;cun+=cunUnit(s)*cnt;n+=cnt;resSum+=s.res*cnt;});
        return {shock,cun,n,res:n?resSum/n:3};
    }
    // Guarnição imperial: soldados (sem off-colors) + conselheiras presentes no planeta.
    function empireGroups(p){
        const c=censusOf(p),off=p.offColors?.groups||{};
        const offBy=k=>Object.entries(off).filter(([x])=>x.startsWith(k+'|')).reduce((a,[,n])=>a+n,0);
        const soldiers={},advisers={};
        Object.keys(c).forEach(k=>{if(['prime','offcolor'].includes(k))return;const n=Math.max(0,(Number(c[k])||0)-offBy(k));if(!n)return;if(SOLDIERS.includes(k))soldiers[k]=n;else advisers[k]=Math.min(ADVISERS,n);});
        return {soldiers,advisers};
    }
    function empireProfile(p){
        const {soldiers,advisers}=empireGroups(p),a=profile(soldiers,'empire',p.id),b=profile(advisers,'empire',p.id);
        return {shock:a.shock,cun:a.cun+b.cun,n:a.n,res:a.res,soldiers,advisers};
    }
    function rebelProfile(p,r,fusions){
        const pr=profile(r.memberCastes||{},'rebels',p.id);
        // Fusões: somam as partes e vão além (+25%), com a Resistência da parte mais dura +1.
        (fusions||[]).forEach(f=>{const parts=f.parts.map(k=>{const [c,off]=k.split('|');return stats(c,'rebels',p.id,off==='off');});
            pr.shock+=parts.reduce((x,s)=>x+shockUnit(s),0)*.25;pr.cun+=parts.reduce((x,s)=>x+cunUnit(s),0)*.25;});
        return pr;
    }
    // As rebeldes escolhem a arena: choque (força) ou astúcia (emboscadas, armadilhas).
    // eff: o poder rebelde convertido em "força equivalente" contra esta guarnição.
    function tactic(p,r,fusions,extraShock){
        const E=empireProfile(p),R=rebelProfile(p,r,fusions);const Ec=Math.max(1,E.shock+(extraShock||0)),Ea=Math.max(1,E.cun);
        const viaShock=R.shock,viaCun=R.cun*Ec/Ea;
        const t=viaCun>viaShock?'astucia':'choque';
        return {tactic:t,eff:Math.max(viaShock,viaCun),E,R,Ec,Ea};
    }
    const TACTIC_LABEL={choque:'Choque (força contra força)',astucia:'Emboscadas e armadilhas (astúcia)'};

    // ------------------------------------------------------------ crescimento
    function grow(side,pid,castes,attr,amount){
        (castes||[]).forEach(k=>{const c=String(k).split('|')[0];const g=gains(side,pid,c);g[attr]=Math.max(0,(g[attr]||0)+amount);if(attr==='dex')g.dex=Math.min(DEX_CAP,g.dex);});
    }
    // Depois de uma batalha: quem lutou aprende na arena em que lutou.
    function afterBattle(p,r,tac,won){
        const eC=Object.keys(empireGroups(p).soldiers),eA=eC.concat(Object.keys(empireGroups(p).advisers)),rC=Object.keys(r.memberCastes||{}).filter(k=>r.memberCastes[k]>0);
        if(tac==='choque'){grow('empire',p.id,eC,'cmb',won?2:1);grow('rebels',p.id,rC,'cmb',won?1:2);}
        else{grow('empire',p.id,eA,'cun',won?2:1);grow('rebels',p.id,rC,'cun',won?1:2);}
        grow('empire',p.id,eC,'dex',.3);grow('rebels',p.id,rC,'dex',.3);
    }

    // ------------------------------------------------------------ treino
    const TRAIN={
        drill:{label:'Treino de combate',desc:'Soldados treinam no pátio: +3 Combate e +1 Destreza.',cost:{essence:60,minerals:150},mins:8},
        wargame:{label:'Jogos de guerra',desc:'Safiras, Ágatas ou Hessonitas montam simulações: +2 Astúcia para soldados e conselheiras.',cost:{tech:120},mins:8,needs:['sapphire','agate','hessonite','emerald','pyrope']}
    };
    function jobAt(pid){return T().jobs.find(j=>j.pid===pid)||null;}
    function canTrain(p,kind){
        const d=TRAIN[kind];if(!d||!p)return 'Treino desconhecido.';if(jobAt(p.id))return 'Já há um treino em andamento.';
        const c=censusOf(p);if(!SOLDIERS.some(k=>Number(c[k])>0))return 'Não há soldados em '+p.shortName+'.';
        if(d.needs&&!d.needs.some(k=>Number(c[k])>0))return 'Precisa de uma Safira, Ágata, Hessonita, Piropo ou Esmeralda no planeta.';
        const eco=economyOf(p),ess=typeof essenceValue==='function'?essenceValue(eco.essence):Number(eco.essence)||0;
        if((d.cost.essence||0)>ess)return 'Faltam '+fmt(d.cost.essence-ess)+' de essência.';
        if((d.cost.minerals||0)>(Number(eco.minerals)||0))return 'Faltam minerais.';
        if((d.cost.tech||0)>(Number(state.tech)||0))return 'Falta tecnologia.';
        return '';
    }
    function train(pid,kind){
        const p=PLANETS[pid],why=canTrain(p,kind);if(why){notify(why,true);return;}
        const d=TRAIN[kind],eco=economyOf(p);
        if(d.cost.essence)eco.essence=essenceValue(eco.essence)-d.cost.essence;if(d.cost.minerals)eco.minerals=(Number(eco.minerals)||0)-d.cost.minerals;if(d.cost.tech)state.tech=(Number(state.tech)||0)-d.cost.tech;
        if(p.id===activeId()){state.minerals=eco.minerals;}
        T().jobs.push({pid,kind,until:now()+d.mins*60000});notify(d.label+' iniciado em '+p.shortName+'.');refresh();
    }
    let trimAcc=0;
    function update(dt){
        trimAcc+=Number(dt)||0;if(trimAcc>=10){trimAcc=0;Object.values(PLANETS).forEach(p=>{if(p&&p.colonized&&p.gemStats)trim(p);});}
        const t=T();if(!t.jobs.length)return;
        t.jobs=t.jobs.filter(j=>{if(j.until>now())return true;const p=PLANETS[j.pid];if(!p)return false;const {soldiers,advisers}=empireGroups(p);
            if(j.kind==='drill'){grow('empire',p.id,Object.keys(soldiers),'cmb',3);grow('empire',p.id,Object.keys(soldiers),'dex',1);}
            else{grow('empire',p.id,Object.keys(soldiers).concat(Object.keys(advisers)),'cun',2);}
            notify(TRAIN[j.kind].label+' concluído em '+p.shortName+'.');if(typeof addChronicle==='function')addChronicle(TRAIN[j.kind].label+' em '+p.shortName,TRAIN[j.kind].desc,'Tropas mais preparadas');refresh();return false;});
    }
    function refresh(){try{updateHUD();}catch(e){}try{renderDrawerContent();}catch(e){}if(state.currentScreen==='governance'&&state.governanceSection==='order'){const el=document.getElementById('governance-content');if(el&&window.renderOrderTab)window.renderOrderTab(el);}}

    // ------------------------------------------------------------ interface
    function row(c,side,pid,off){const s=stats(c,side,pid,off),b=avgOf(c,pid);const up=(k)=>Math.round(s[k])>=b[k]+(off&&k==='cun'?6:0)+(off&&k==='dex'?2:0)+1?' class="up"':'';
        return '<tr><td>'+esc(label(c))+(off?' <small>off</small>':'')+'</td><td>'+Math.round(s.str)+'</td><td>'+Math.round(s.spd)+'</td><td'+up('dex')+'>'+Math.round(s.dex)+'</td><td>'+'◆'.repeat(s.res)+'</td><td'+up('cun')+'>'+Math.round(s.cun)+'</td><td'+up('cmb')+'>'+Math.round(s.cmb)+'</td></tr>';}
    function table(rows){return '<div class="attr-table-wrap"><table class="attr-table"><thead><tr><th>Casta</th><th title="Força">For</th><th title="Velocidade">Vel</th><th title="Destreza">Des</th><th title="Resistência">Res</th><th title="Astúcia">Ast</th><th title="Combate">Com</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';}
    // Bloco para a Ordem Pública de uma colônia.
    function block(p,r,knowsRebels,fusions){
        const tac=r&&(r.members>0)?tactic(p,r,fusions):null,E=tac?tac.E:empireProfile(p);
        let h='<div class="attr-block"><div class="court-subtitle">Tropas e atributos</div>';
        h+='<div class="attr-arenas"><span>⚔ Choque <b>'+fmt(E.shock)+'</b></span><span>🧠 Astúcia <b>'+fmt(E.cun)+'</b></span><span>◆ Resistência média <b>'+E.res.toFixed(1)+'</b></span></div>';
        if(tac&&knowsRebels)h+='<small class="attr-forecast">Rebeldes: choque '+fmt(tac.R.shock)+' · astúcia '+fmt(tac.R.cun)+'. Elas devem lutar com <b>'+TACTIC_LABEL[tac.tactic]+'</b>'+(tac.tactic==='astucia'?'. Mais astúcia na guarnição (Safiras, Pérolas, Zircônias ou jogos de guerra) reduz as emboscadas.':'.')+'</small>';
        else if(tac)h+='<small class="attr-forecast">Sem inteligência sobre as rebeldes: Safiras ou o Olho Vermelho revelam como elas lutam.</small>';
        const job=jobAt(p.id);
        if(job)h+='<div class="stat-box">'+TRAIN[job.kind].label+'<div class="founding-progress"><div style="width:'+Math.round(100-(job.until-now())/(TRAIN[job.kind].mins*600))+'%"></div></div><small>faltam '+dur(Math.max(0,(job.until-now())/1000))+'</small></div>';
        else h+='<div class="court-actions">'+Object.entries(TRAIN).map(([k,d])=>{const why=canTrain(p,k);return '<button class="btn" '+(why?'disabled title="'+esc(why)+'"':'')+' onclick="GempireAttributes.train(\''+p.id+'\',\''+k+'\')">'+d.label+' · '+Object.entries(d.cost).map(([x,v])=>fmt(v)+' '+({essence:'essência',minerals:'minerais',tech:'tecnologia'})[x]).join(' + ')+'</button>';}).join('')+'</div><small style="display:block;color:var(--text-muted)">'+TRAIN.drill.desc+' '+TRAIN.wargame.desc+' Batalhas também ensinam: quem luta no choque ganha Combate; quem luta nas emboscadas ganha Astúcia.</small>';
        const {soldiers,advisers}=empireGroups(p),castes=Object.keys(soldiers).concat(Object.keys(advisers));
        if(castes.length)h+='<details class="ui-more"><summary>Atributos das Gems de '+esc(p.shortName)+'</summary>'+table(castes.map(c=>row(c,'empire',p.id,false)))+(tac&&knowsRebels?'<small class="governance-muted">Rebeldes</small>'+table(Object.keys(r.memberCastes).filter(k=>r.memberCastes[k]>0).map(k=>{const [c,off]=k.split('|');return row(c,'rebels',p.id,off==='off');})):'')+bestLine(p,castes)+'<details class="ui-more"><summary>Limites de cada casta (mínimo–máximo na rolagem)</summary>'+limitsTable(castes)+'<small class="governance-muted">Cada Gem rola seus atributos antes de emergir. O rank de qualidade desloca a rolagem: S e A puxam para o topo, C, D e off-colors para baixo. O atributo principal da classe (em destaque) recebe o maior efeito; os outros, um efeito menor.</small></details>'+'<small class="governance-muted">Valores acima: média das Gems do planeta. Força, Velocidade e Resistência (◆ de 1 a 5, mais difícil de poofar) não mudam depois que a Gem emerge. Destreza melhora com treino (até +'+DEX_CAP+'). Astúcia e Combate não têm limite: crescem com o esforço e o treino. Valores em destaque já foram melhorados.</small></details>';
        return h+'</div>';
    }
    function limitsTable(castes){const f=r=>r[0]+'–'+r[1];return '<div class="attr-table-wrap"><table class="attr-table"><thead><tr><th>Casta</th><th>Classe</th><th>For</th><th>Vel</th><th>Des</th><th>Res</th><th>Ast</th><th>Com</th></tr></thead><tbody>'+castes.map(c=>{const r=rangeOf(c),cl=CLASS[CLASS_OF[c]]||CLASS.tech,m=k=>cl.main.includes(k)?' class="main"':'';return '<tr><td>'+esc(label(c))+'</td><td><small>'+cl.label+'</small></td><td'+m('str')+'>'+f(r.str)+'</td><td'+m('spd')+'>'+f(r.spd)+'</td><td'+m('dex')+'>'+f(r.dex)+'</td><td>'+'◆'.repeat(r.res)+'</td><td'+m('cun')+'>'+f(r.cun)+'</td><td'+m('cmb')+'>'+f(r.cmb)+'</td></tr>';}).join('')+(castes.includes('quartz')?Object.keys(QUARTZ_VARIANT).map(v=>{const r=QUARTZ_VARIANT[v],m=k=>CLASS.soldier.main.includes(k)?' class="main"':'';return '<tr class="attr-variant"><td>↳ '+esc(variantLabel(v))+'</td><td><small>Soldado</small></td><td'+m('str')+'>'+f(r.str)+'</td><td'+m('spd')+'>'+f(r.spd)+'</td><td>'+f(r.dex)+'</td><td>'+'◆'.repeat(r.res)+'</td><td>'+f(r.cun)+'</td><td'+m('cmb')+'>'+f(r.cmb)+'</td></tr>';}).join(''):'')+'</tbody></table></div>';}
    function bestLine(p,castes){const st=p.gemStats||{};const parts=castes.filter(c=>st[c]&&st[c].n).map(c=>{const b=st[c].best,cl=(CLASS[CLASS_OF[c]]||CLASS.tech).main;return esc(label(c))+': '+cl.map(k=>ATTR_LABEL[k]+' '+b[k]).join(', ');});return parts.length?'<small class="governance-muted">Melhores já nascidas aqui · '+parts.join(' · ')+'</small>':'';}
    function codex(){return limitsTable(Object.keys(RANGE));}

    window.GempireAttributes={RANGE,QUARTZ_VARIANT,CLASS_OF,roll,onBorn,avgOf,trim,limitsTable,BASE,ATTR_LABEL,stats,profile,empireProfile,rebelProfile,tactic,TACTIC_LABEL,grow,afterBattle,train,canTrain,update,block,codex,shockUnit,cunUnit,_T:T};
})();

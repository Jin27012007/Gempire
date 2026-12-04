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

    // Força, Velocidade, Destreza, Resistência, Astúcia (base), Combate (base)
    const BASE={
        quartz:    {str:38,spd:22,dex:18,res:4,cun:6, cmb:20},
        ruby:      {str:26,spd:26,dex:20,res:2,cun:6, cmb:16},
        topaz:     {str:46,spd:10,dex:10,res:5,cun:4, cmb:24},
        jade:      {str:36,spd:18,dex:16,res:4,cun:10,cmb:18},
        nephrite:  {str:32,spd:28,dex:22,res:3,cun:12,cmb:16},
        obsidian:  {str:34,spd:20,dex:18,res:4,cun:12,cmb:16},
        snowflake_obsidian:{str:32,spd:22,dex:20,res:4,cun:14,cmb:16},
        agate:     {str:34,spd:20,dex:26,res:4,cun:24,cmb:36},
        hessonite: {str:32,spd:22,dex:28,res:4,cun:30,cmb:34},
        pyrope:    {str:32,spd:26,dex:26,res:4,cun:26,cmb:32},
        emerald:   {str:28,spd:16,dex:22,res:4,cun:32,cmb:22},
        bismuth:   {str:34,spd:12,dex:28,res:4,cun:18,cmb:8},
        lapis:     {str:20,spd:30,dex:22,res:3,cun:26,cmb:8},
        peridot:   {str:8, spd:18,dex:30,res:1,cun:40,cmb:2},
        pearl:     {str:10,spd:34,dex:40,res:2,cun:36,cmb:4},
        sapphire:  {str:4, spd:10,dex:12,res:2,cun:46,cmb:2},
        zircon:    {str:8, spd:14,dex:18,res:2,cun:42,cmb:2},
        aquamarine:{str:8, spd:44,dex:32,res:1,cun:36,cmb:4},
        morganite: {str:14,spd:16,dex:18,res:2,cun:32,cmb:6},
        demantoid: {str:12,spd:20,dex:24,res:2,cun:34,cmb:6}
    };
    const DEFAULT={str:15,spd:18,dex:18,res:2,cun:15,cmb:6};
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
        const b=BASE[caste]||DEFAULT,g=pid?peekGains(side||'empire',pid,caste):null;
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
    function update(){
        const t=T();if(!t.jobs.length)return;
        t.jobs=t.jobs.filter(j=>{if(j.until>now())return true;const p=PLANETS[j.pid];if(!p)return false;const {soldiers,advisers}=empireGroups(p);
            if(j.kind==='drill'){grow('empire',p.id,Object.keys(soldiers),'cmb',3);grow('empire',p.id,Object.keys(soldiers),'dex',1);}
            else{grow('empire',p.id,Object.keys(soldiers).concat(Object.keys(advisers)),'cun',2);}
            notify(TRAIN[j.kind].label+' concluído em '+p.shortName+'.');if(typeof addChronicle==='function')addChronicle(TRAIN[j.kind].label+' em '+p.shortName,TRAIN[j.kind].desc,'Tropas mais preparadas');refresh();return false;});
    }
    function refresh(){try{updateHUD();}catch(e){}try{renderDrawerContent();}catch(e){}if(state.currentScreen==='governance'&&state.governanceSection==='order'){const el=document.getElementById('governance-content');if(el&&window.renderOrderTab)window.renderOrderTab(el);}}

    // ------------------------------------------------------------ interface
    function row(c,side,pid,off){const s=stats(c,side,pid,off),b=BASE[c]||DEFAULT;const up=(k)=>Math.round(s[k])>=b[k]+(off&&k==='cun'?6:0)+(off&&k==='dex'?2:0)+1?' class="up"':'';
        return '<tr><td>'+esc(label(c))+(off?' <small>off</small>':'')+'</td><td>'+s.str+'</td><td>'+s.spd+'</td><td'+up('dex')+'>'+Math.round(s.dex)+'</td><td>'+'◆'.repeat(s.res)+'</td><td'+up('cun')+'>'+Math.round(s.cun)+'</td><td'+up('cmb')+'>'+Math.round(s.cmb)+'</td></tr>';}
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
        if(castes.length)h+='<details class="ui-more"><summary>Atributos das Gems de '+esc(p.shortName)+'</summary>'+table(castes.map(c=>row(c,'empire',p.id,false)))+(tac&&knowsRebels?'<small class="governance-muted">Rebeldes</small>'+table(Object.keys(r.memberCastes).filter(k=>r.memberCastes[k]>0).map(k=>{const [c,off]=k.split('|');return row(c,'rebels',p.id,off==='off');})):'')+'<small class="governance-muted">Força, Velocidade e Resistência (◆ de 1 a 5, mais difícil de poofar) são da casta e não mudam. Destreza melhora com treino (até +'+DEX_CAP+'). Astúcia e Combate não têm limite: crescem com o esforço e o treino. Valores em destaque já foram melhorados.</small></details>';
        return h+'</div>';
    }
    function codex(){return table(Object.keys(BASE).map(c=>row(c,null,null,false)));}

    window.GempireAttributes={BASE,ATTR_LABEL,stats,profile,empireProfile,rebelProfile,tactic,TACTIC_LABEL,grow,afterBattle,train,canTrain,update,block,codex,shockUnit,cunUnit,_T:T};
})();

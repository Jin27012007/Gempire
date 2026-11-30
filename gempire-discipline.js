/* =========================================================================
 * GEMPIRE · Disciplina das Diamantes
 *
 * Cada Diamante pune as próprias subordinadas como quer, conforme o
 * temperamento, e só quando há uma falta real:
 *  - Diamantes que respondem a ela na hierarquia (obediência baixa, apelo
 *    passando por cima dela, rivalidade aberta, colônia em revolta);
 *  - nobres sob o patrocínio dela (favor baixo, intrigantes, escandalosas);
 *  - Gems da colônia que governa (Afrontosas com dissidência alta, rebeldes
 *    poofadas esperando decisão).
 * Duras punem muito e pesado; gentis advertem; racionais punem na medida;
 * grandiosas humilham em público.
 * A Suprema vê tudo no cartão "Disciplina" da Corte, pode anular ou endossar
 * cada punição e define a política: livre, só advertências ou proibida.
 * Estado em state.discipline.
 * ========================================================================= */
(function(){
    'use strict';
    const now=()=>typeof gameNow==='function'?gameNow():Date.now();
    const MIN=60000;
    const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,Number(v)||0));
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    const pick=a=>a[Math.floor(Math.random()*a.length)];
    const C=()=>window.GempireCourt&&GempireCourt.api;
    const ms=()=>state.matriarchs||[];
    const byId=id=>ms().find(m=>m.id===id)||null;
    const toneOf=m=>(window.DIAMOND_TONES||{})[m&&m.personalityId]||'grand';
    const notify=(t,e)=>{if(typeof setStatusTicker==='function')setStatusTicker(t,!!e);};
    const governed=m=>Object.values(PLANETS).find(p=>p.colonized&&p.governor==='matriarch_'+m.id)||null;
    const rel=(a,b)=>C()?C().relation(a,b):0;
    const loyal=(m,d)=>{if(C())C().changeLoyalty(m,d,false);else m.loyalty=clamp(m.loyalty+d);};
    const graced=m=>!!(window.diamondBallGrace&&window.diamondBallGrace(m));
    // Quanto cada temperamento pune: frequência e severidade.
    const PROFILE={harsh:{rate:1,sev:1.4,tolerance:15},gentle:{rate:.35,sev:.5,tolerance:40},cerebral:{rate:.7,sev:1,tolerance:25},grand:{rate:.8,sev:1.1,tolerance:22}};
    const POLICIES={free:{label:'Livre',desc:'As Diamantes punem como quiserem, dentro do que podem.'},mild:{label:'Só advertências',desc:'Só advertência, repreensão e confisco de essência. Nada de cinese, isolamento, Pérola ou estilhaçar.'},forbidden:{label:'Proibida',desc:'Só a Suprema pune. As duras se ressentem.'}};
    const HEAVY=new Set(['isolate','pearl','kinesis','shatterRebels','exile','accuse']);

    function S(){
        const d=state.discipline=state.discipline&&typeof state.discipline==='object'?state.discipline:{};
        d.log=Array.isArray(d.log)?d.log:[];d.timers=d.timers&&typeof d.timers==='object'?d.timers:{};
        d.policy=POLICIES[d.policy]?d.policy:'free';d.nextId=Math.max(1,Number(d.nextId)||1);d.acc=Number(d.acc)||0;
        return d;
    }
    function record(by,target,kind,text,impact,undo){
        const d=S(),e={id:d.nextId++,at:now(),byId:by.id,by:by.name,color:by.colorHex,target,kind,text,impact,undo:undo||null,status:'open'};
        d.log.unshift(e);d.log.length=Math.min(d.log.length,25);
        if(C())C().log(text,impact,by.colorHex);
        if(typeof addChronicle==='function'&&HEAVY.has(kind))addChronicle('Disciplina: '+by.name,text,impact);
        notify('⚖ '+text);
        return e;
    }
    // A mesma Diamante não pune a mesma subordinada de novo por 8 minutos.
    function recent(by,target){return S().log.some(e=>e.byId===by.id&&e.target===target&&now()-e.at<8*MIN);}
    function allowed(kind){const p=S().policy;if(p==='forbidden')return false;if(p==='mild')return !HEAVY.has(kind);return true;}
    function says(m,o){const t=o[toneOf(m)]||o.grand;return Array.isArray(t)?pick(t):t;}

    // ------------------------------------------------------------ 1. Diamantes subordinadas
    function diamondFault(sup,sub){
        let score=0;const why=[];
        const ob=Number(sub.obedience)||0;if(ob<45){score+=45-ob;why.push('obediência baixa ('+Math.round(ob)+'%)');}
        const r=rel(sup.id,sub.id);if(r<-20){score+=Math.abs(r)/2;why.push('desafio aberto');}
        const ap=(state.court&&state.court.appeals||[]).some(a=>a.subId===sub.id&&a.supId===sup.id);if(ap){score+=30;why.push('passou por cima dela e apelou à Suprema');}
        const p=governed(sub);if(p&&(Number(p.dissent)||0)>45){score+=((Number(p.dissent)||0)-45)/2;why.push('a revolta em '+p.shortName);}
        return {score,why};
    }
    function pearlsOf(m){const t='matriarch_'+m.id;let n=0;[state.founding,...Object.values(PLANETS).filter(p=>p.colonized&&p.economy&&p.economy.founding&&p.economy.founding!==state.founding).map(p=>p.economy.founding)].filter(Boolean).forEach(f=>{n+=(f.assignedPearls||[]).filter(x=>x&&x.targetId===t).length;});return n;}
    function revokePearl(m){const t='matriarch_'+m.id;let n=0;[state.founding,...Object.values(PLANETS).filter(p=>p.colonized&&p.economy&&p.economy.founding).map(p=>p.economy.founding)].filter(Boolean).forEach(f=>{const b=(f.assignedPearls||[]).length;f.assignedPearls=(f.assignedPearls||[]).filter(x=>!(x&&x.targetId===t));n+=b-f.assignedPearls.length;});if(n)m.pearlRevoked=true;return n;}
    function punishDiamond(sup,sub,fault){
        const t=toneOf(sup),P=PROFILE[t],sev=fault.score*P.sev,why=fault.why[0]||'insubordinação';
        // Escolha conforme temperamento e gravidade.
        let kind='warn';
        if(t==='harsh')kind=sev>=55?'kinesis':sev>=40?'isolate':sev>=25?'confiscate':'reprimand';
        else if(t==='grand')kind=sev>=45&&pearlsOf(sub)?'pearl':sev>=30?'humiliate':sev>=18?'reprimand':'warn';
        else if(t==='cerebral')kind=sev>=45?'isolate':sev>=28?'confiscate':sev>=15?'reprimand':'warn';
        else kind=sev>=40?'reprimand':'warn';
        // Personalidades com gosto próprio.
        if(sup.personalityId==='manipulator'&&kind!=='warn'&&Math.random()<.5)kind='confiscate';
        if(!allowed(kind))kind=S().policy==='forbidden'?null:(sev>=25?'confiscate':'reprimand');
        if(!kind)return false;
        if(kind==='isolate'&&(sub.courtStatus!=='court'||Number(sub.isolatedUntil)>now()))kind='reprimand';
        if(kind==='pearl'&&!pearlsOf(sub))kind='humiliate';
        if(kind==='confiscate'&&Math.floor(Number(sub.essence)||0)<5)kind='reprimand';
        if(kind==='kinesis'&&(sub.courtStatus!=='court'||graced(sub)))kind='isolate';
        const name=sub.name,undo={type:'diamond',subId:sub.id,supId:sup.id};let text='',impact='';
        if(kind==='warn'){sub.obedience=clamp(sub.obedience+3);C()&&C().changeRelation(sup.id,sub.id,-2);text=sup.name+' advertiu '+name+' por '+why+'.';impact='+3 obediência de '+name;
            C()&&C().say(sup,says(sup,{harsh:'Primeiro e último aviso, '+name+'.',gentle:name+', por favor, cuidado com isso.',cerebral:'Observação registrada sobre '+name+'.',grand:'Ajuste-se, '+name+'.'}));undo.ob=3;}
        else if(kind==='reprimand'){sub.obedience=clamp(sub.obedience+6);if(!graced(sub))loyal(sub,-3);C()&&C().changeRelation(sup.id,sub.id,-6);text=sup.name+' repreendeu '+name+' diante da Corte por '+why+'.';impact='+6 obediência · −3 lealdade · relação −6';undo.ob=6;undo.loy=3;
            C()&&C().say(sub,says(sub,{harsh:'Repreensão anotada.',gentle:'Desculpe... vou melhorar.',cerebral:'Crítica recebida.',grand:'Em público? Que deselegante.'}));}
        else if(kind==='confiscate'){const amt=Math.min(Math.max(0,Math.floor(Number(sub.essence)||0)),Math.round(15+sev/2));
            sub.essence=(Number(sub.essence)||0)-amt;sup.essence=(Number(sup.essence)||0)+amt;sub.obedience=clamp(sub.obedience+5);if(!graced(sub))loyal(sub,-4);C()&&C().changeRelation(sup.id,sub.id,-8);
            text=sup.name+' confiscou '+amt+' de essência de '+name+' por '+why+'.';impact='−'+amt+' essência de '+name+' (para '+sup.name+') · −4 lealdade';undo.amt=amt;undo.ob=5;undo.loy=4;}
        else if(kind==='humiliate'){sub.obedience=clamp(sub.obedience+7);if(!graced(sub))loyal(sub,-5);sub.grievances=(Number(sub.grievances)||0)+1;C()&&C().changeRelation(sup.id,sub.id,-10);
            text=sup.name+' humilhou '+name+' em pleno salão por '+why+'.';impact='+7 obediência · −5 lealdade · +1 queixa';undo.ob=7;undo.loy=5;undo.grv=1;
            C()&&C().say(sup,says(sup,{grand:'Vejam todas: é isto que acontece com quem me desafia.',harsh:'Que sirva de exemplo.',cerebral:'Demonstração pública. Eficaz.',gentle:'Eu não queria fazer isso.'}));}
        else if(kind==='isolate'){sub.isolatedUntil=now()+5*MIN;sub.obedience=clamp(sub.obedience+8);if(!graced(sub))loyal(sub,-5);C()&&C().changeRelation(sup.id,sub.id,-10);
            text=sup.name+' isolou '+name+' do círculo dela por 5 minutos ('+why+').';impact='Sem votos nem pedidos por 5 min · −5 lealdade';undo.iso=true;undo.ob=8;undo.loy=5;}
        else if(kind==='pearl'){const n=revokePearl(sub);sub.obedience=clamp(sub.obedience+6);if(!graced(sub))loyal(sub,-8);sub.grievances=(Number(sub.grievances)||0)+1;C()&&C().changeRelation(sup.id,sub.id,-12);
            text=sup.name+' tomou a Pérola de '+name+' por '+why+'.';impact='−'+n+' Pérola · −8 lealdade · +1 queixa';undo.pearl=true;undo.ob=6;undo.loy=8;undo.grv=1;
            C()&&C().say(sub,says(sub,{grand:'Minha Pérola?! Por ordem de '+sup.name+'?',harsh:'Uma Pérola a menos. Vou lembrar.',gentle:'Por quê...?',cerebral:'Sanção desproporcional.'}));}
        else if(kind==='kinesis'){
            const win=Math.random()<.55+(sup.loyalty-sub.loyalty)/200;
            if(win){sub.prevStatus=sub.courtStatus;sub.courtStatus='poofed';sub.poofCause='Cinese de '+sup.name;sub.reformAt=now()+(300+Math.random()*180)*1000;loyal(sub,-10);sub.obedience=clamp(sub.obedience+18);sub.grievances=(Number(sub.grievances)||0)+1;
                if(state.court)state.court.requests=(state.court.requests||[]).filter(r=>r.ownerId!==sub.id);
                text=sup.name+' atacou '+name+' com cinese e a poofou ('+why+').';impact='Poofada até se reformar · −10 lealdade · +18 obediência';undo.loy=10;undo.grv=1;}
            else{loyal(sub,-8);loyal(sup,-3);C()&&C().changeRelation(sup.id,sub.id,-18);sub.autonomy=clamp(sub.autonomy+6);
                text=sup.name+' tentou poofar '+name+' com cinese, mas ela resistiu.';impact='Relação −18 · '+name+' −8 lealdade, +6 autonomia';undo.loy=8;}
        }
        record(sup,name,kind,text,impact,undo);return true;
    }

    // ------------------------------------------------------------ 2. Nobres da corte dela
    function nobles(){try{return GempireAristocracy._debug.A().nobles||[];}catch(e){return [];}}
    function punishNoble(m){
        const list=nobles().filter(n=>n.patron===m.id&&n.status==='court'&&!(Number(n.exiledUntil)>now())&&!recent(m,n.name));
        const t=toneOf(m),P=PROFILE[t];
        const bad=list.map(n=>({n,score:(n.favor<35?35-n.favor:0)+(n.trait==='scheming'?12:0)+(n.trait==='scandalous'?15:0)+(n.hiddenDefect?10:0)})).filter(x=>x.score>P.tolerance*.6).sort((a,b)=>b.score-a.score)[0];
        if(!bad)return false;const n=bad.n,sev=bad.score*P.sev;
        let kind=t==='harsh'?(sev>=35?'exile':'reprimandNoble'):t==='grand'?(sev>=30?'exile':'reprimandNoble'):t==='cerebral'?(sev>=30?'accuse':'reprimandNoble'):'warnNoble';
        if(!allowed(kind))kind=S().policy==='forbidden'?null:'reprimandNoble';if(!kind)return false;
        const cause=n.trait==='scandalous'?'escândalos':n.trait==='scheming'?'intrigas':n.hiddenDefect?'suspeita de defeito':'deslealdade';
        if(kind==='warnNoble'){n.favor=clamp(n.favor+4);record(m,n.name,kind,m.name+' chamou '+n.name+' para uma conversa sobre '+cause+'.','+4 favor',{type:'noble',nid:n.id,favor:-4});}
        else if(kind==='reprimandNoble'){n.favor=clamp(n.favor-10);n.prestige=clamp(n.prestige-6);record(m,n.name,kind,m.name+' repreendeu a nobre '+n.name+' por '+cause+'.','−10 favor · −6 prestígio',{type:'noble',nid:n.id,favor:10,prestige:6});}
        else if(kind==='exile'){try{GempireAristocracy.exile(n.id);}catch(e){}if(Number(n.exiledUntil)>now())record(m,n.name,kind,m.name+' exilou a nobre '+n.name+' por '+cause+'.','Fora dos salões por 20 min',{type:'noble',nid:n.id,exile:true});else{n.favor=clamp(n.favor-10);n.prestige=clamp(n.prestige-6);record(m,n.name,'reprimandNoble',m.name+' quis exilar a nobre '+n.name+' por '+cause+', mas não há outra colônia: repreendeu-a em público.','−10 favor · −6 prestígio',{type:'noble',nid:n.id,favor:10,prestige:6});}}
        else if(kind==='accuse'){try{const charge=n.hiddenDefect?'offcolor':n.trait==='scandalous'?'offense':n.trait==='scheming'?'conspiracy':'insubordination';GempireAristocracy._debug.openCase({kind:'noble',nobleId:n.id},charge,{type:'empire'},null);}catch(e){return false;}
            record(m,n.name,kind,m.name+' levou a nobre '+n.name+' ao Tribunal por '+cause+'.','Julgamento aberto',null);}
        return true;
    }

    // ------------------------------------------------------------ 3. Gems da colônia que governa
    function punishColony(m){
        const p=governed(m);if(!p)return false;const t=toneOf(m);if(S().log.some(e=>e.byId===m.id&&e.kind==='colony'&&now()-e.at<8*MIN))return false;
        // Rebeldes poofadas que a Suprema ainda não decidiu: a governante decide do jeito dela.
        const f=window.GempireGemFate?GempireGemFate._fate(p):null;
        const g=f&&f.poofed.find(x=>x.owner==='rebels'&&x.pending&&x.n>0&&x.remaining<x.total*.6);
        if(g){let act=t==='harsh'?'shatter':t==='cerebral'&&window.GempireRejuvenator&&GempireRejuvenator.researched&&GempireRejuvenator.researched()?'rejuvenate':'bubble';
            if(act==='shatter'&&!allowed('shatterRebels'))act='bubble';if(S().policy==='forbidden')return false;
            const n=g.n,before=JSON.stringify(f.poofed);GempireGemFate.decide(p.id,g.id,act);
            if(JSON.stringify(f.poofed)===before){if(act!=='bubble'){GempireGemFate.decide(p.id,g.id,'bubble');}if(JSON.stringify(f.poofed)===before)return false;act='bubble';}
            record(m,n+' rebelde(s) de '+p.shortName,act==='shatter'?'shatterRebels':'judgeRebels',m.name+' decidiu o destino de '+n+' rebelde(s) poofada(s) em '+p.shortName+': '+({shatter:'estilhaçadas',bubble:'embolhadas',rejuvenate:'rejuvenescidas'})[act]+'.',({shatter:'Medo e revolta na colônia',bubble:'Prisioneiras',rejuvenate:'Memória apagada'})[act],null);return true;}
        // Afrontosas numa colônia agitada.
        if((Number(p.dissent)||0)<35||!window.GempireTemperament)return false;
        const st=GempireTemperament._store(p);let afr=0;Object.values(st).forEach(x=>afr+=Number(x&&x.afrontosa)||0);if(afr<5)return false;
        if(S().policy==='forbidden')return false;
        const k=Math.max(1,Math.round(afr*(t==='harsh'?.25:t==='grand'?.18:t==='cerebral'?.15:.1)));let left=k;
        const to=t==='gentle'?'obediente':'temida';
        Object.values(st).forEach(x=>{if(!left||!x)return;const m2=Math.min(left,Number(x.afrontosa)||0);if(m2>0){x.afrontosa-=m2;x[to]=(Number(x[to])||0)+m2;left-=m2;}});
        const moved=k-left;if(!moved)return false;
        const dd=t==='harsh'?5:t==='grand'?3:t==='cerebral'?1:-4;p.dissent=clamp((Number(p.dissent)||0)+dd);
        const how={harsh:'castigou em público',grand:'humilhou diante das outras',cerebral:'reassignou para turnos vigiados',gentle:'ouviu uma a uma'}[t];
        record(m,moved+' Afrontosa(s) de '+p.shortName,'colony',m.name+' '+how+' '+moved+' Gem(s) Afrontosa(s) de '+p.shortName+'.',moved+' agora '+(to==='temida'?'Temidas':'Obedientes')+' · dissidência '+(dd>=0?'+':'')+dd,null);
        return true;
    }

    // ------------------------------------------------------------ ciclo
    function update(dt){
        if(!state||!state.firstGameStarted||(state.prologue&&state.prologue.active))return;
        const d=S();d.acc+=dt;if(d.acc<15)return;const step=d.acc;d.acc=0;
        ms().forEach(m=>{
            if(m.courtStatus!=='court'||Number(m.isolatedUntil)>now())return;
            const P=PROFILE[toneOf(m)];d.timers[m.id]=(Number.isFinite(d.timers[m.id])?d.timers[m.id]:(150+Math.random()*120))-step;
            if(d.timers[m.id]>0)return;d.timers[m.id]=(200+Math.random()*200)/P.rate;
            if(Math.random()>P.rate)return;
            // Política proibida: as duras se ressentem de não poder punir.
            if(d.policy==='forbidden'){if(toneOf(m)==='harsh'&&Math.random()<.3){loyal(m,-1);if(C())C().say(m,'Se eu não posso corrigir minhas subordinadas, para que serve minha posição?');}return;}
            const subs=ms().filter(o=>o.superiorId===m.id&&['court','mission'].includes(o.courtStatus)).map(o=>({o,f:diamondFault(m,o)})).filter(x=>x.f.score>P.tolerance&&!recent(m,x.o.name)).sort((a,b)=>b.f.score-a.f.score);
            if(subs.length&&punishDiamond(m,subs[0].o,subs[0].f))return;
            if(Math.random()<.6&&punishNoble(m))return;
            punishColony(m);
        });
        d.log.forEach(e=>{if(e.status==='open'&&now()-e.at>10*MIN)e.status='closed';});
    }

    // ------------------------------------------------------------ decisões da Suprema
    function overrule(id){
        const d=S(),e=d.log.find(x=>x.id===id);if(!e||e.status!=='open'||!e.undo)return;const by=byId(e.byId),u=e.undo;
        if(u.type==='diamond'){const sub=byId(u.subId);if(sub){if(u.ob)sub.obedience=clamp(sub.obedience-u.ob);if(u.loy)loyal(sub,u.loy+2);if(u.grv)sub.grievances=Math.max(0,(Number(sub.grievances)||0)-u.grv);
            if(u.amt){sub.essence=(Number(sub.essence)||0)+u.amt;if(by)by.essence=Math.max(0,(Number(by.essence)||0)-u.amt);}
            if(u.iso)sub.isolatedUntil=0;if(u.pearl){sub.pearlRevoked=false;if(typeof distributeStoredPearlsAutomatically==='function')distributeStoredPearlsAutomatically();}
            if(by&&C())C().changeRelation(by.id,sub.id,4);}}
        else if(u.type==='noble'){const n=nobles().find(x=>x.id===u.nid);if(n){if(u.favor)n.favor=clamp(n.favor+u.favor);if(u.prestige)n.prestige=clamp(n.prestige+u.prestige);if(u.exile){n.exiledUntil=0;n.favor=clamp(n.favor+20);}}}
        if(by){loyal(by,-5);by.obedience=clamp(by.obedience+3);if(C())C().say(by,says(by,{harsh:'Você me desautorizou diante delas.',gentle:'Entendo... talvez eu tenha exagerado.',cerebral:'Decisão revogada. Minha autoridade sofre.',grand:'Desfazer minha sentença? Que afronta.'}));}
        e.status='overruled';if(C())C().log('A Suprema anulou a punição de '+(e.by)+' contra '+e.target+'.',(by?by.name+' −5 lealdade':''),'#7dd3fc');refresh();
    }
    function endorse(id){
        const d=S(),e=d.log.find(x=>x.id===id);if(!e||e.status!=='open')return;const by=byId(e.byId);
        if(by){loyal(by,3);if(C())C().say(by,says(by,{harsh:'Bom. Elas precisavam ver isso.',gentle:'Obrigada por me apoiar.',cerebral:'Endosso registrado.',grand:'Naturalmente.'}));}
        if(e.undo&&e.undo.type==='diamond'){const sub=byId(e.undo.subId);if(sub){sub.obedience=clamp(sub.obedience+3);if(!graced(sub))loyal(sub,-2);}}
        e.status='endorsed';if(C())C().log('A Suprema endossou a punição de '+e.by+' contra '+e.target+'.',(by?by.name+' +3 lealdade':''),'#6ee7b7');refresh();
    }
    function setPolicy(p){if(!POLICIES[p])return;S().policy=p;if(C())C().log('Política de disciplina: '+POLICIES[p].label+'.',POLICIES[p].desc,'#c9a6ff');refresh();}
    function refresh(){try{if(state.currentScreen==='governance'&&state.governanceSection==='court'&&window.renderDiamondCourtTab)renderDiamondCourtTab(document.getElementById('governance-content'));}catch(e){}}
    function card(){
        const d=S();if(!ms().length)return '';
        const ago=t=>{const s=Math.max(0,(now()-t)/1000);return s<60?'agora':Math.floor(s/60)+' min';};
        let h='<section class="card"><div class="card-header"><span class="card-title title-font">⚖ Disciplina das Diamantes</span><span class="badge">'+POLICIES[d.policy].label+'</span></div>';
        h+='<small class="governance-muted" style="display:block">Cada Diamante pune as subordinadas como quer: Diamantes que respondem a ela, nobres sob o patrocínio dela e as Gems da colônia que governa. '+esc(POLICIES[d.policy].desc)+'</small>';
        h+='<div class="court-actions" style="margin:6px 0">'+Object.entries(POLICIES).map(([k,v])=>'<button class="btn'+(d.policy===k?' active':'')+'" onclick="GempireDiscipline.setPolicy(\''+k+'\')">'+v.label+'</button>').join('')+'</div>';
        const list=d.log.slice(0,8);
        if(!list.length)h+='<p class="governance-muted">Nenhuma punição até agora.</p>';
        else h+=list.map(e=>'<div class="ds-row" style="border-left:3px solid '+esc(e.color||'#c9a6ff')+'"><div><b>'+esc(e.text)+'</b><small>'+esc(e.impact||'')+' · '+ago(e.at)+(e.status==='overruled'?' · <i>anulada</i>':e.status==='endorsed'?' · <i>endossada</i>':'')+'</small></div>'+
            (e.status==='open'?'<div class="court-actions">'+(e.undo?'<button class="btn" onclick="GempireDiscipline.overrule('+e.id+')">Anular</button>':'')+'<button class="btn btn-emerald" onclick="GempireDiscipline.endorse('+e.id+')">Endossar</button></div>':'')+'</div>').join('');
        return h+'</section>';
    }
    window.GempireDiscipline={update,card,overrule,endorse,setPolicy,policy:()=>S().policy,log:()=>S().log,_force:m=>{const mm=byId(m);if(mm){S().timers[mm.id]=0;S().acc=99;update(0.01);}}};
})();

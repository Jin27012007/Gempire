/* =========================================================================
 * GEMPIRE · Segunda Autoridade
 *
 * A Suprema nomeia uma Diamante como sua segunda. Ela assume a maior parte
 * das responsabilidades:
 *  - sobe ao topo da hierarquia; todas as outras Diamantes passam a responder
 *    a ela, com tributos, autonomia e governo de colônias delegados;
 *  - pune as outras Diamantes quando há necessidade (gempire-discipline.js);
 *  - decide as Conferências que a Suprema deixa paradas por 3 minutos;
 *  - responde aos pedidos das Obedientes que estão para expirar.
 * A personalidade dela muda como faz tudo isso: quais escolhas prefere nas
 * Conferências, quanto concede, como pune e se conta tudo nos relatórios
 * (manipuladoras e hedonistas omitem o que não convém, a menos que a
 * confiança seja alta ou a Suprema exija o relatório completo).
 * A Suprema define a postura (julgamento próprio, branda, firme, consultar
 * antes de punir), pede relatórios e conversa com ela sobre o cargo.
 * Estado em state.court.second*.
 * ========================================================================= */
(function(){
    'use strict';
    const now=()=>typeof gameNow==='function'?gameNow():Date.now();
    const MIN=60000;
    const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,Number(v)||0));
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    const C=()=>window.GempireCourt&&GempireCourt.api;
    const ms=()=>state.matriarchs||[];
    const byId=id=>ms().find(m=>m.id===id)||null;
    const toneOf=m=>(window.DIAMOND_TONES||{})[m&&m.personalityId]||'grand';
    const notify=(t,e)=>{if(typeof setStatusTicker==='function')setStatusTicker(t,!!e);};
    const loyal=(m,d)=>{if(!m)return;if(C())C().changeLoyalty(m,d,false);else m.loyalty=clamp(m.loyalty+d);};
    const T=(m,o)=>o[toneOf(m)]||o.grand;
    const STANCES={own:{label:'Julgamento dela',desc:'Age conforme a própria personalidade.'},lenient:{label:'Branda',desc:'Punições pela metade; nada além de repreensão e confisco.'},strict:{label:'Firme',desc:'Punições mais pesadas e frequentes.'},consult:{label:'Consultar-me',desc:'Ela propõe cada punição e você aprova ou rejeita.'}};
    // Como cada personalidade decide as Conferências (palavras que ela prefere nas opções).
    const PREF={
        militarist:/⚔|Esmagar|Retalia|Repelir|Contra-atacar|ofensiv/i, zealot:/Embolh|Caçar|lei|Purg|Lembrar a lei/i, isolationist:/Fortificar|defensiv|Observar|Isol|Segurar/i,
        manipulator:/Abafar|Estudar|moderad|Infiltrar|tributo/i, technocrat:/🔬|Estud|tecnologia|Reduzir o ritmo|moderad/i, scholar:/🔬|Estud|Observar|tecnologia/i,
        traditionalist:/⚖|lei|Reafirmar|Funeral|ordem/i, reformer:/Ouvir|Perdo|Deixar ir|Proibir|estável/i, visionary:/⛏|extração|Lavrar|Extrair|Contra-atacar/i,
        artist:/Funeral|Santuário|Preservar|estável|cuidado/i, hedonist:/Funeral|Deixar livre|presente|honra|Lavrar/i, architect:/Reconstruir|⛏|Fortificar|Lavrar/i,
        melancholic:/🕊|Funeral|Perdo|Ouvir|Evacuar/i, empathic:/🕊|Perdo|Ouvir|Evacuar|Deixar ir|tratado/i, naturalist:/tratado|Preservar|🕊|Observar|Reduzir o ritmo/i,
        guardian:/Evacuar|Proteger|🛡|Perdo|Ouvir|tratado/i, ascetic:/Observar|Reduzir|moderad|Abafar|esperar/i
    };
    const TONE_PREF={harsh:/⚔|Esmag|Embolh|Caçar|Retalia|Repelir/i,gentle:/🕊|🌸|Perdo|Ouvir|Evacu|Preserv|tratado/i,cerebral:/🔬|Estud|⚖|lei|moderad|Reduzir/i,grand:/👑|Funeral|⛏|Lavrar|extração|honra/i};
    // Generosidade com pedidos das Obedientes.
    const GENEROUS={gentle:.85,grand:.6,cerebral:.45,harsh:.25};
    const HIDES=new Set(['manipulator','hedonist','visionary']);

    function K(){
        const c=state.court=state.court&&typeof state.court==='object'?state.court:{};
        c.secondLog=Array.isArray(c.secondLog)?c.secondLog:[];c.secondStance=STANCES[c.secondStance]?c.secondStance:'own';
        c.secondPrev=c.secondPrev&&typeof c.secondPrev==='object'?c.secondPrev:{};
        if(c.second&&!byId(c.second))c.second=null;
        return c;
    }
    const second=()=>byId(K().second);
    const active=m=>m&&['court','mission'].includes(m.courtStatus);
    function note(kind,text,extra){const c=K();if(!c.second)return;c.secondLog.unshift(Object.assign({kind,text,at:now()},extra||{}));c.secondLog.length=Math.min(c.secondLog.length,60);}

    // ------------------------------------------------------------ nomear e destituir
    function appoint(id){
        const m=byId(id);if(!m){notify('Diamante indisponível.',true);return;}
        if(m.courtStatus!=='court'){notify(m.name+' precisa estar na Corte para assumir o cargo.',true);return;}
        const c=K();if(c.second===id)return;if(c.second)dismiss(true);
        c.second=id;c.secondSince=now();c.secondReportAt=now();c.secondLog=[];c.secondPrev={};
        // Sobe ao topo da hierarquia e recebe as outras sob seu comando.
        const i=ms().indexOf(m);if(i>0&&C()&&C().moveTo)C().moveTo(i,0);
        const types=C()&&C().DELEGABLE?Object.keys(C().DELEGABLE):['pay','autonomy','govern'];
        ms().forEach(o=>{if(o===m)return;c.secondPrev[o.id]={superiorId:o.superiorId||'first',delegated:(o.delegated||[]).slice()};o.superiorId=m.id;o.delegated=types.slice();});
        m.superiorId='first';m.delegated=[];
        loyal(m,8);m.authority=clamp((Number.isFinite(m.authority)?m.authority:50)+15);m.obedience=clamp((Number(m.obedience)||0)+5);
        // A Corte reage: aliadas comemoram, rivais e ambiciosas se ressentem.
        ms().forEach(o=>{if(o===m||!active(o))return;const r=C()?C().relation(o.id,m.id):0;const d=r>=40?3:r<=-30?-6:toneOf(o)==='harsh'?-2:0;if(d)loyal(o,d);if(r<=-30)o.grievances=(Number(o.grievances)||0)+1;});
        if(C()){C().say(m,T(m,{harsh:'Ninguém vai sair da linha enquanto eu estiver aqui.',gentle:'Vou cuidar delas como você cuidaria. Obrigada pela confiança.',cerebral:'Cargo aceito. Vou otimizar a Corte.',grand:'Finalmente, um posto à minha altura.'}));C().log(m.name+' foi nomeada Segunda Autoridade.','Todas as Diamantes respondem a ela · tributos, autonomia e governo delegados','#f2cf86');}
        if(typeof addChronicle==='function')addChronicle('Segunda Autoridade',(state.firstDiamond?.name||'A Suprema')+' nomeou '+m.name+' como sua segunda.','Nova hierarquia');
        notify('② '+m.name+' é agora a Segunda Autoridade.');refresh();
    }
    function dismiss(quiet,reason){
        const c=K(),m=second();if(!c.second)return;
        ms().forEach(o=>{const prev=c.secondPrev[o.id];if(o.superiorId===c.second){o.superiorId=prev&&prev.superiorId!==c.second&&byId(prev.superiorId)?prev.superiorId:'first';o.delegated=prev&&o.superiorId!=='first'?prev.delegated:[];}});
        if(m&&!reason){loyal(m,-6);m.authority=clamp((Number.isFinite(m.authority)?m.authority:50)-10);m.grievances=(Number(m.grievances)||0)+1;if(C())C().say(m,T(m,{harsh:'Como queira. Mas não esqueço.',gentle:'Eu fiz algo de errado...?',cerebral:'Destituição registrada.',grand:'Tirar-me o cargo? Que vergonha para a Corte.'}));}
        if(C())C().log((m?m.name:'A Segunda Autoridade')+' deixou o cargo de Segunda Autoridade'+(reason?' ('+reason+')':'')+'.','A hierarquia volta ao que era','#f2cf86');
        c.second=null;c.secondPrev={};if(!quiet)refresh();
    }
    function setStance(s){if(!STANCES[s])return;const c=K();c.secondStance=s;const m=second();if(m&&C()){C().say(m,({own:T(m,{harsh:'Do meu jeito, então.',gentle:'Vou fazer o que acho justo.',cerebral:'Critérios próprios. Ótimo.',grand:'Confia no meu gosto. Sábio.'}),lenient:T(m,{harsh:'Branda? Contra minha natureza. Mas obedeço.',gentle:'Era o que eu queria.',cerebral:'Punições reduzidas. Entendido.',grand:'Clemência pode ser elegante.'}),strict:T(m,{harsh:'Com prazer.',gentle:'Firme...? Vou tentar.',cerebral:'Severidade aumentada.',grand:'Rigor com estilo.'}),consult:T(m,{harsh:'Pedir permissão para punir? Que seja.',gentle:'Prefiro assim, na verdade.',cerebral:'Fluxo de aprovação. Aceito.',grand:'Consultar você? Está bem.'})})[s]);C().log('Postura da Segunda Autoridade: '+STANCES[s].label+'.',STANCES[s].desc,'#f2cf86');}refresh();}

    // ------------------------------------------------------------ responsabilidades
    function chooseIndex(m,choices){
        const pref=PREF[m.personalityId],tp=TONE_PREF[toneOf(m)];
        let best=-1;choices.forEach((c,i)=>{if(best<0&&pref&&pref.test(c.label))best=i;});
        if(best<0)choices.forEach((c,i)=>{if(best<0&&tp&&tp.test(c.label))best=i;});
        return best<0?Math.floor(Math.random()*choices.length):best;
    }
    let acc=0;
    function update(dt){
        if(!state||!state.firstGameStarted)return;acc+=dt;if(acc<5)return;acc=0;
        const c=K(),m=second();if(!c.second)return;
        // Perdeu o posto: rebelde, embolhada ou morta. Poofada, só fica parada.
        if(!m||['rebel','bubbled'].includes(m.courtStatus)){dismiss(false,m?(m.courtStatus==='rebel'?'rebelou-se':'embolhada'):'não existe mais');return;}
        // Diamantes novas passam a responder a ela.
        const types=C()&&C().DELEGABLE?Object.keys(C().DELEGABLE):['pay','autonomy','govern'];
        ms().forEach(o=>{if(o!==m&&!(o.id in c.secondPrev)){c.secondPrev[o.id]={superiorId:o.superiorId||'first',delegated:(o.delegated||[]).slice()};if((o.superiorId||'first')==='first'){o.superiorId=m.id;o.delegated=types.slice();}}});
        if(m.courtStatus!=='court')return;
        // Conferências paradas por 3 minutos.
        const pt=state.activePetition;
        if(pt){if(!c.petitionSeen||c.petitionSeen.tag!==pt.arcTag)c.petitionSeen={tag:pt.arcTag,at:now()};
            else if(now()-c.petitionSeen.at>3*MIN&&Array.isArray(pt.choices)&&pt.choices.length&&typeof resolvePetition==='function'){
                const i=chooseIndex(m,pt.choices),label=pt.choices[i].label;c.petitionSeen=null;
                try{resolvePetition(i);}catch(e){console.warn(e);}
                note('conference','Decidiu a Conferência “'+pt.arcTag+'”: '+label);
                if(C())C().log(m.name+' decidiu a Conferência “'+pt.arcTag+'” no seu lugar.',label,m.colorHex);
                notify('② '+m.name+' decidiu a Conferência: '+label);
            }}
        else c.petitionSeen=null;
        // Pedidos das Obedientes perto de expirar.
        const w=state.temperament&&state.temperament.wish;
        if(w&&window.GempireTemperament&&w.expires-(Number(state.gameClock)||0)<60){
            const yes=Math.random()<(GENEROUS[toneOf(m)]||.5);GempireTemperament.resolveWish(yes);
            note('wish',(yes?'Atendeu':'Negou')+' o pedido: '+w.text);if(C())C().log(m.name+' '+(yes?'atendeu':'negou')+' um pedido das Obedientes.',w.text,m.colorHex);
        }
        // Pedidos das Diamantes que ela decidiu (registrados pela Corte).
        const since=Number(c.secondLogScan)||c.secondSince||0;
        (state.court.log||[]).filter(e=>(Number(e.at)||0)>since&&typeof e.text==='string'&&e.text.startsWith(m.name+' ')&&/(atendeu|recusou|negociou|assumiu o pedido|não chegou a um acordo)/.test(e.text)).forEach(e=>note('request',e.text+(e.impact?' ('+e.impact+')':'')));
        c.secondLogScan=now();
    }

    // ------------------------------------------------------------ relatório
    function report(full){
        const c=K(),m=second();if(!m)return null;
        const since=full?c.secondSince:(c.secondReportAt||c.secondSince);
        const L=c.secondLog.filter(e=>e.at>=since);
        const trust=(state.diamondSocial&&state.diamondSocial.relations&&state.diamondSocial.relations[m.id]?.trust)||40;
        const hides=HIDES.has(m.personalityId)&&!full&&trust<70;
        const pun=L.filter(e=>e.kind==='punish'),shown=hides?pun.filter(e=>!e.heavy):pun,hidden=pun.length-shown.length;
        const conf=L.filter(e=>e.kind==='conference'),req=L.filter(e=>e.kind==='request'),wish=L.filter(e=>e.kind==='wish');
        const appeals=L.filter(e=>e.kind==='appeal').length,lost=L.filter(e=>e.kind==='appealLost').length,rev=L.filter(e=>e.kind==='revenge'),over=L.filter(e=>e.kind==='overruled').length;
        const mins=Math.max(1,Math.round((now()-since)/MIN));
        const lines=[];
        lines.push(T(m,{harsh:'Relatório dos últimos '+mins+' min. Sem enfeites.',gentle:'Aqui está o que fiz nos últimos '+mins+' minutos.',cerebral:'Relatório do período: '+mins+' min.',grand:'Os últimos '+mins+' minutos, contados por mim.'}));
        lines.push(shown.length?'Punições: '+shown.length+'. '+shown.slice(0,3).map(e=>e.text.replace(m.name+' ','')).join(' '):T(m,{harsh:'Ninguém precisou ser punida.',gentle:'Não precisei punir ninguém.',cerebral:'Zero punições no período.',grand:'Ninguém ousou me dar motivo.'}));
        const props=L.filter(e=>e.kind==='proposal').length;if(props)lines.push('Punições que propus a você: '+props+'.');
        if(conf.length)lines.push('Conferências que decidi por você: '+conf.length+'. '+conf.slice(0,2).map(e=>e.text.replace('Decidiu a Conferência ','')).join(' · '));
        if(req.length)lines.push('Pedidos das Diamantes que resolvi: '+req.length+'.');
        if(wish.length)lines.push('Pedidos das Obedientes: '+wish.filter(e=>/^Atendeu/.test(e.text)).length+' atendido(s), '+wish.filter(e=>/^Negou/.test(e.text)).length+' negado(s).');
        if(appeals)lines.push(T(m,{harsh:appeals+' apelaram contra mim a você.',gentle:appeals+' recorreram a você contra mim... entendo.',cerebral:'Apelos contra minhas decisões: '+appeals+(lost?', '+lost+' acolhido(s) por você':'')+'.',grand:appeals+' tiveram a audácia de apelar.'}));
        if(rev.length)lines.push(T(m,{harsh:'Sofri '+rev.length+' vingança(s). Já sei quem foi.',gentle:'Algumas não aceitaram bem: '+rev.length+' vingança(s) contra mim.',cerebral:'Retaliações recebidas: '+rev.length+'.',grand:rev.length+' tentativas de me rebaixar. Patético.'})+' '+rev.slice(0,2).map(e=>e.text).join(' '));
        if(over)lines.push(T(m,{harsh:'Você desautorizou '+over+' decisão(ões) minha(s).',gentle:'Você anulou '+over+' decisão(ões). Tentei aprender com isso.',cerebral:'Anulações suas: '+over+'.',grand:'Você desfez '+over+' sentença(s) minha(s).'}));
        // Quem dá mais trabalho, segundo ela.
        const worst=ms().filter(o=>o!==m&&active(o)).sort((a,b)=>(a.obedience-(C()?C().relation(m.id,a.id)/2:0))-(b.obedience-(C()?C().relation(m.id,b.id)/2:0)))[0];
        if(worst&&worst.obedience<55)lines.push(T(m,{harsh:'Fique de olho em '+worst.name+'.',gentle:'Estou preocupada com '+worst.name+'.',cerebral:'Ponto de atenção: '+worst.name+' ('+Math.round(worst.obedience)+'% de obediência).',grand:worst.name+' anda abaixo do esperado.'}));
        if(full&&HIDES.has(m.personalityId)&&trust<70){const heavy=pun.filter(e=>e.heavy).length;if(heavy){lines.push(T(m,{harsh:'Você pediu tudo. Também fiz '+heavy+' punição(ões) pesada(s) que não costumo mencionar.',gentle:'Tenho que admitir: houve '+heavy+' punição(ões) mais duras.',cerebral:'Para completar: '+heavy+' punição(ões) pesada(s) que eu deixaria de fora.',grand:'Já que insiste: '+heavy+' punição(ões) mais... enfáticas.'}));
            const r=state.diamondSocial&&state.diamondSocial.relations&&state.diamondSocial.relations[m.id];if(r)r.trust=clamp(r.trust-6);if(window.GempireDiscipline)GempireDiscipline.reveal(m.id);}}
        if(full){loyal(m,-1);}
        if(!full)c.secondReportAt=now();
        return {lines,hidden:hides?hidden:0};
    }
    function showReport(full){
        const m=second();if(!m)return;const r=report(full);if(!r)return;
        if(window.GempireDialogue&&GempireDialogue.present)GempireDialogue.present(m.id,r.lines,full?'Relatório completo':'Relatório da Segunda Autoridade');
        else notify(r.lines.join(' '));
    }

    // ------------------------------------------------------------ interface
    function refresh(){try{if(C()&&C().refresh)C().refresh();}catch(e){}try{if(state.currentScreen==='governance'&&state.governanceSection==='court'&&window.renderDiamondCourtTab)renderDiamondCourtTab(document.getElementById('governance-content'));}catch(e){}}
    function card(){
        if(!ms().length)return '';const c=K(),m=second();
        let h='<section class="card card-amber"><div class="card-header"><span class="card-title title-font">② Segunda Autoridade</span><span class="badge">'+(m?esc(m.name):'Vaga')+'</span></div>';
        if(!m){
            const cands=ms().filter(o=>o.courtStatus==='court');
            h+='<small class="governance-muted" style="display:block">Nomeie uma Diamante como sua segunda. Ela sobe ao topo da hierarquia, as outras passam a responder a ela, decide tributos, autonomia e governo das colônias, pune as Diamantes quando achar necessário, decide as Conferências que você deixar paradas por 3 minutos e responde aos pedidos das Obedientes. A personalidade dela define como faz tudo isso.</small>';
            h+=cands.length?'<div class="court-actions" style="margin-top:6px">'+cands.map(o=>'<button class="btn" onclick="GempireSecond.appoint(\''+o.id+'\')">Nomear '+esc(o.name)+'</button>').join('')+'</div>':'<p class="governance-muted">Nenhuma Diamante disponível na Corte.</p>';
            return h+'</section>';
        }
        const st=window.GempireDiscipline?GempireDiscipline.styleOf(m):{label:''},P=(window.DIAMOND_PERSONALITY||{})[m.personalityId]||{};
        const L=c.secondLog,cnt=k=>L.filter(e=>e.kind===k).length;
        h+='<div class="sa-who"><i class="dlg-gem" style="--c:'+esc(m.colorHex||'#f2cf86')+'"></i><div><b>'+esc(m.name)+'</b><small>'+esc(P.name||m.personalityName||'')+' · '+esc(st.label)+(m.courtStatus!=='court'?' · <i>indisponível ('+esc(m.courtStatus)+')</i>':'')+'</small></div></div>';
        h+='<small class="governance-muted" style="display:block;margin:4px 0">No cargo há '+Math.max(1,Math.round((now()-c.secondSince)/MIN))+' min · '+cnt('punish')+' punição(ões) · '+cnt('conference')+' Conferência(s) · '+cnt('request')+' pedido(s) de Diamantes · '+cnt('wish')+' pedido(s) das Obedientes · '+cnt('revenge')+' vingança(s) sofrida(s)</small>';
        h+='<div class="stat-label" style="margin-top:6px">Postura nas punições</div><div class="court-actions">'+Object.entries(STANCES).map(([k,v])=>'<button class="btn'+(c.secondStance===k?' active':'')+'" title="'+esc(v.desc)+'" onclick="GempireSecond.stance(\''+k+'\')">'+v.label+'</button>').join('')+'</div>';
        h+='<div class="court-actions" style="margin-top:6px"><button class="btn btn-cyan" onclick="GempireSecond.report(false)">Pedir relatório</button><button class="btn" onclick="GempireSecond.report(true)">Relatório completo</button><button class="btn" onclick="GempireDialogue.open(\''+m.id+'\')">Conversar</button><button class="btn btn-pink" onclick="GempireSecond.dismiss()">Destituir</button></div>';
        return h+'</section>';
    }
    window.GempireSecond={update,card,appoint,dismiss:()=>dismiss(false),stance:s=>{if(s===undefined)return K().secondStance;setStance(s);},report:showReport,reportData:report,note,current:second,isSecond:m=>!!(m&&K().second===m.id),STANCES};
})();

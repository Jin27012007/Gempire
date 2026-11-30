/* =========================================================================
 * GEMPIRE · Disciplina das Diamantes
 *
 * Cada Diamante pune as próprias subordinadas como quer, conforme o
 * temperamento e a personalidade, e só quando há uma falta real:
 *  - Diamantes que respondem a ela na hierarquia (obediência baixa, apelo
 *    passando por cima dela, desafio aberto, colônia em revolta);
 *  - nobres sob o patrocínio dela (favor baixo, intrigantes, escandalosas);
 *  - Gems da colônia que governa (Afrontosas com dissidência alta, rebeldes
 *    poofadas esperando decisão).
 * A Segunda Autoridade (gempire-second.js) tem todas as Diamantes abaixo
 * dela e segue a postura definida pela Suprema (branda, firme, consultar).
 * As Diamantes punidas podem APELAR à Suprema ou SE VINGAR de quem as puniu,
 * conforme o temperamento: duras desafiam ou duelam com cinese, grandiosas
 * espalham boatos, racionais e manipuladoras sabotam, gentis se retraem.
 * A Suprema vê tudo no cartão "Disciplina" da Corte. Estado em state.discipline.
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
    const loyal=(m,d)=>{if(!m)return;if(C())C().changeLoyalty(m,d,false);else m.loyalty=clamp(m.loyalty+d);};
    const graced=m=>!!(window.diamondBallGrace&&window.diamondBallGrace(m));
    const relate=(a,b,d)=>{if(C()&&a&&b)C().changeRelation(a.id,b.id,d);};
    const sayAs=(m,t)=>{if(C()&&m&&t)C().say(m,t);};
    const isSecond=m=>!!(m&&state.court&&state.court.second===m.id);
    // Temperamento: frequência, severidade e tolerância.
    const PROFILE={harsh:{rate:1,sev:1.4,tolerance:15},gentle:{rate:.35,sev:.5,tolerance:40},cerebral:{rate:.7,sev:1,tolerance:25},grand:{rate:.8,sev:1.1,tolerance:22}};
    // Personalidade: estilo de punição (multiplicador e punição preferida) e de vingança.
    const STYLE={
        militarist:{mult:1.4,fav:'isolate',revenge:'duel',label:'pune rápido e pesado'},
        zealot:{mult:1.5,fav:'humiliate',revenge:'duel',label:'pune qualquer desvio, em nome da pureza'},
        isolationist:{mult:1.1,fav:'isolate',revenge:'withdraw',label:'prefere isolar'},
        manipulator:{mult:1.2,fav:'confiscate',revenge:'sabotage',label:'confisca e guarda para si; esconde o que faz'},
        technocrat:{mult:1,fav:'confiscate',revenge:'sabotage',label:'pune na medida exata'},
        scholar:{mult:.7,fav:'reprimand',revenge:'expose',label:'documenta e repreende'},
        traditionalist:{mult:1.1,fav:'reprimand',revenge:'expose',label:'segue o protocolo à risca'},
        reformer:{mult:.9,fav:'reprimand',revenge:'expose',label:'corrige para mudar o sistema'},
        visionary:{mult:.8,fav:'humiliate',revenge:'rumor',label:'pune quem atrasa os planos'},
        artist:{mult:.9,fav:'humiliate',revenge:'rumor',label:'humilha com elegância'},
        hedonist:{mult:.6,fav:'pearl',revenge:'rumor',label:'tira privilégios; esconde o que faz'},
        architect:{mult:.9,fav:'confiscate',revenge:'rumor',label:'cobra em recursos'},
        melancholic:{mult:.5,fav:'warn',revenge:'withdraw',label:'adverte e lamenta'},
        empathic:{mult:.4,fav:'warn',revenge:'withdraw',label:'quase nunca pune'},
        naturalist:{mult:.5,fav:'warn',revenge:'withdraw',label:'prefere conversar'},
        guardian:{mult:.4,fav:'warn',revenge:'withdraw',label:'protege mais do que pune'},
        ascetic:{mult:.5,fav:'warn',revenge:'withdraw',label:'pune pouco e em silêncio'}
    };
    const styleOf=m=>STYLE[m&&m.personalityId]||{mult:1,fav:'reprimand',revenge:'withdraw',label:'pune conforme o temperamento'};
    const POLICIES={free:{label:'Livre',desc:'As Diamantes punem como quiserem, dentro do que podem.'},mild:{label:'Só advertências',desc:'Só advertência, repreensão e confisco. Nada de cinese, isolamento, Pérola ou estilhaçar.'},forbidden:{label:'Proibida',desc:'Só a Suprema pune. As duras se ressentem.'}};
    const HIDES=new Set(['manipulator','hedonist','visionary']);
    const HEAVY=new Set(['isolate','pearl','kinesis','shatterRebels','exile','accuse']);
    const ORDER=['warn','reprimand','confiscate','humiliate','isolate','pearl','kinesis'];
    const KIND_LABEL={warn:'advertência',reprimand:'repreensão',confiscate:'confisco de essência',humiliate:'humilhação pública',isolate:'isolamento',pearl:'perda da Pérola',kinesis:'ataque de cinese'};

    function S(){
        const d=state.discipline=state.discipline&&typeof state.discipline==='object'?state.discipline:{};
        d.log=Array.isArray(d.log)?d.log:[];d.timers=d.timers&&typeof d.timers==='object'?d.timers:{};d.reactions=Array.isArray(d.reactions)?d.reactions:[];
        d.policy=POLICIES[d.policy]?d.policy:'free';d.nextId=Math.max(1,Number(d.nextId)||1);d.acc=Number(d.acc)||0;
        return d;
    }
    function record(by,target,kind,text,impact,undo,extra){
        const d=S(),e=Object.assign({id:d.nextId++,at:now(),byId:by?by.id:null,by:by?by.name:'?',color:by?by.colorHex:'#c9a6ff',target,kind,text,impact,undo:undo||null,status:'open',second:isSecond(by)},extra||{});
        // A Segunda Autoridade que esconde (manipuladora, hedonista, visionária) não deixa rastro das punições pesadas,
        // a menos que a confiança nela seja alta. Só o relatório completo ou um dossiê de vingança revelam.
        const trust=by&&state.diamondSocial&&state.diamondSocial.relations&&state.diamondSocial.relations[by.id]?Number(state.diamondSocial.relations[by.id].trust)||0:40;
        if(e.second&&HIDES.has(by.personalityId)&&HEAVY.has(kind)&&trust<70)e.hidden=true;
        d.log.unshift(e);d.log.length=Math.min(d.log.length,30);
        if(e.hidden){if(window.GempireSecond)GempireSecond.note('punish',text,{heavy:true,entryId:e.id});return e;}
        if(C())C().log(text,impact,e.color);
        if(typeof addChronicle==='function'&&(HEAVY.has(kind)||kind==='revenge'))addChronicle('Disciplina: '+(by?by.name:''),text,impact);
        if(window.GempireSecond&&e.second&&kind!=='revenge')GempireSecond.note(kind==='proposal'?'proposal':'punish',text,{heavy:HEAVY.has(kind),entryId:e.id});
        notify('⚖ '+text);
        return e;
    }
    function allowed(kind){const p=S().policy;if(p==='forbidden')return false;if(p==='mild')return !HEAVY.has(kind);return true;}
    function says(m,o){const t=o[toneOf(m)]||o.grand;return Array.isArray(t)?pick(t):t;}
    function recent(by,target){return S().log.some(e=>e.byId===by.id&&e.target===target&&now()-e.at<8*MIN&&e.kind!=='revenge');}

    // ------------------------------------------------------------ 1. Diamantes subordinadas
    function diamondFault(sup,sub){
        let score=0;const why=[];
        const ob=Number(sub.obedience)||0;if(ob<45){score+=45-ob;why.push('obediência baixa ('+Math.round(ob)+'%)');}
        const r=rel(sup.id,sub.id);if(r<-20){score+=Math.abs(r)/2;why.push('desafio aberto');}
        const ap=(state.court&&state.court.appeals||[]).some(a=>a.subId===sub.id&&a.supId===sup.id);if(ap){score+=30;why.push('passou por cima dela e apelou à Suprema');}
        const p=governed(sub);if(p&&(Number(p.dissent)||0)>45){score+=((Number(p.dissent)||0)-45)/2;why.push('a revolta em '+p.shortName);}
        const rv=S().log.some(e=>e.kind==='revenge'&&e.byId===sub.id&&e.targetId===sup.id&&now()-e.at<15*MIN);if(rv){score+=25;why.unshift('a vingança contra ela');}
        return {score,why};
    }
    function pearlsOf(m){const t='matriarch_'+m.id;let n=0;[state.founding,...Object.values(PLANETS).filter(p=>p.colonized&&p.economy&&p.economy.founding&&p.economy.founding!==state.founding).map(p=>p.economy.founding)].filter(Boolean).forEach(f=>{n+=(f.assignedPearls||[]).filter(x=>x&&x.targetId===t).length;});return n;}
    function revokePearl(m){const t='matriarch_'+m.id;let n=0;[state.founding,...Object.values(PLANETS).filter(p=>p.colonized&&p.economy&&p.economy.founding).map(p=>p.economy.founding)].filter(Boolean).forEach(f=>{const b=(f.assignedPearls||[]).length;f.assignedPearls=(f.assignedPearls||[]).filter(x=>!(x&&x.targetId===t));n+=b-f.assignedPearls.length;});if(n)m.pearlRevoked=true;return n;}
    function chooseKind(sup,sub,fault){
        const t=toneOf(sup),st=styleOf(sup);let sev=fault.score*PROFILE[t].sev*st.mult;
        const stance=isSecond(sup)&&window.GempireSecond?GempireSecond.stance():'own';
        if(stance==='lenient')sev*=.5;if(stance==='strict')sev*=1.4;
        let kind;
        if(t==='harsh')kind=sev>=55?'kinesis':sev>=40?'isolate':sev>=25?'confiscate':'reprimand';
        else if(t==='grand')kind=sev>=45?'pearl':sev>=30?'humiliate':sev>=18?'reprimand':'warn';
        else if(t==='cerebral')kind=sev>=45?'isolate':sev>=28?'confiscate':sev>=15?'reprimand':'warn';
        else kind=sev>=40?'reprimand':'warn';
        // A punição preferida da personalidade, se não for mais pesada que a gravidade justifica.
        if(st.fav&&ORDER.indexOf(st.fav)<=ORDER.indexOf(kind)+1&&Math.random()<.55)kind=st.fav;
        if(stance==='lenient'&&ORDER.indexOf(kind)>2)kind='reprimand';
        if(!allowed(kind))kind=S().policy==='forbidden'?null:(sev>=25?'confiscate':'reprimand');
        if(!kind)return null;
        if(kind==='pearl'&&!pearlsOf(sub))kind='humiliate';
        if(kind==='kinesis'&&(sub.courtStatus!=='court'||graced(sub)))kind='isolate';
        if(kind==='isolate'&&(sub.courtStatus!=='court'||Number(sub.isolatedUntil)>now()))kind='reprimand';
        if(kind==='confiscate'&&Math.floor(Number(sub.essence)||0)<5)kind='reprimand';
        return {kind,sev};
    }
    function poof(m,cause){m.prevStatus=m.courtStatus;m.courtStatus='poofed';m.poofCause=cause;m.reformAt=now()+(300+Math.random()*180)*1000;if(state.court)state.court.requests=(state.court.requests||[]).filter(r=>r.ownerId!==m.id);}
    function execKind(sup,sub,kind,why,sev){
        const name=sub.name,undo={type:'diamond',subId:sub.id,supId:sup.id};let text='',impact='';
        if(kind==='warn'){sub.obedience=clamp(sub.obedience+3);relate(sup,sub,-2);text=sup.name+' advertiu '+name+' por '+why+'.';impact='+3 obediência de '+name;undo.ob=3;
            sayAs(sup,says(sup,{harsh:'Primeiro e último aviso, '+name+'.',gentle:name+', por favor, cuidado com isso.',cerebral:'Observação registrada sobre '+name+'.',grand:'Ajuste-se, '+name+'.'}));}
        else if(kind==='reprimand'){sub.obedience=clamp(sub.obedience+6);if(!graced(sub))loyal(sub,-3);relate(sup,sub,-6);text=sup.name+' repreendeu '+name+' diante da Corte por '+why+'.';impact='+6 obediência · −3 lealdade · relação −6';undo.ob=6;undo.loy=3;
            sayAs(sub,says(sub,{harsh:'Repreensão anotada.',gentle:'Desculpe... vou melhorar.',cerebral:'Crítica recebida.',grand:'Em público? Que deselegante.'}));}
        else if(kind==='confiscate'){const amt=Math.min(Math.floor(Number(sub.essence)||0),Math.round(15+(sev||20)/2));
            sub.essence=(Number(sub.essence)||0)-amt;sup.essence=(Number(sup.essence)||0)+amt;sub.obedience=clamp(sub.obedience+5);if(!graced(sub))loyal(sub,-4);relate(sup,sub,-8);
            text=sup.name+' confiscou '+amt+' de essência de '+name+' por '+why+'.';impact='−'+amt+' essência de '+name+' (para '+sup.name+') · −4 lealdade';undo.amt=amt;undo.ob=5;undo.loy=4;}
        else if(kind==='humiliate'){sub.obedience=clamp(sub.obedience+7);if(!graced(sub))loyal(sub,-5);sub.grievances=(Number(sub.grievances)||0)+1;relate(sup,sub,-10);
            text=sup.name+' humilhou '+name+' em pleno salão por '+why+'.';impact='+7 obediência · −5 lealdade · +1 queixa';undo.ob=7;undo.loy=5;undo.grv=1;
            sayAs(sup,says(sup,{grand:'Vejam todas: é isto que acontece com quem me desafia.',harsh:'Que sirva de exemplo.',cerebral:'Demonstração pública. Eficaz.',gentle:'Eu não queria fazer isso.'}));}
        else if(kind==='isolate'){sub.isolatedUntil=now()+5*MIN;sub.obedience=clamp(sub.obedience+8);if(!graced(sub))loyal(sub,-5);relate(sup,sub,-10);
            text=sup.name+' isolou '+name+' do círculo dela por 5 minutos ('+why+').';impact='Sem votos nem pedidos por 5 min · −5 lealdade';undo.iso=true;undo.ob=8;undo.loy=5;}
        else if(kind==='pearl'){const n=revokePearl(sub);sub.obedience=clamp(sub.obedience+6);if(!graced(sub))loyal(sub,-8);sub.grievances=(Number(sub.grievances)||0)+1;relate(sup,sub,-12);
            text=sup.name+' tomou a Pérola de '+name+' por '+why+'.';impact='−'+n+' Pérola · −8 lealdade · +1 queixa';undo.pearl=true;undo.ob=6;undo.loy=8;undo.grv=1;
            sayAs(sub,says(sub,{grand:'Minha Pérola?! Por ordem de '+sup.name+'?',harsh:'Uma Pérola a menos. Vou lembrar.',gentle:'Por quê...?',cerebral:'Sanção desproporcional.'}));}
        else if(kind==='kinesis'){
            const win=Math.random()<.55+(sup.loyalty-sub.loyalty)/200;
            if(win){poof(sub,'Cinese de '+sup.name);loyal(sub,-10);sub.obedience=clamp(sub.obedience+18);sub.grievances=(Number(sub.grievances)||0)+1;
                text=sup.name+' atacou '+name+' com cinese e a poofou ('+why+').';impact='Poofada até se reformar · −10 lealdade · +18 obediência';undo.loy=10;undo.grv=1;}
            else{loyal(sub,-8);loyal(sup,-3);relate(sup,sub,-18);sub.autonomy=clamp(sub.autonomy+6);
                text=sup.name+' tentou poofar '+name+' com cinese, mas ela resistiu.';impact='Relação −18 · '+name+' −8 lealdade, +6 autonomia';undo.loy=8;}
        }
        const e=record(sup,name,kind,text,impact,undo,{targetId:sub.id});
        scheduleReaction(e,sup,sub);
        return e;
    }
    function punishDiamond(sup,sub,fault){
        const c=chooseKind(sup,sub,fault);if(!c)return false;const why=fault.why[0]||'insubordinação';
        // Postura "consultar": a Segunda Autoridade propõe e a Suprema decide.
        if(isSecond(sup)&&window.GempireSecond&&GempireSecond.stance()==='consult'){
            if(S().log.some(e=>e.status==='proposal'&&e.targetId===sub.id))return false;
            record(sup,sub.name,'proposal',sup.name+' propõe '+KIND_LABEL[c.kind]+' contra '+sub.name+' por '+why+'.','Aguarda sua decisão',null,{status:'proposal',targetId:sub.id,plan:{kind:c.kind,why,sev:c.sev}});return true;}
        execKind(sup,sub,c.kind,why,c.sev);return true;
    }

    // ------------------------------------------------------------ apelos e vinganças
    function scheduleReaction(e,sup,sub){
        if(!sub||!sup||e.kind==='warn')return;const t=toneOf(sub),st=styleOf(sub),heavy=ORDER.indexOf(e.kind)>=3;
        const ob=Number(sub.obedience)||0,gr=Number(sub.grievances)||0;
        let pAppeal=({gentle:.5,cerebral:.55,grand:.35,harsh:.2})[t]+(isSecond(sup)?.1:0)-ob/250+(heavy?.1:0);
        let pRevenge=({harsh:.3,grand:.28,cerebral:.18,gentle:.05})[t]+(sub.personalityId==='manipulator'?.2:0)+gr*.04+(sub.loyalty<40?.15:0)+(heavy?.12:0)-ob/300+(rel(sup.id,sub.id)<-40?.1:0);
        pAppeal=clamp(pAppeal,0,.9);pRevenge=clamp(pRevenge,0,.8);
        const r=Math.random();let kind=null;
        if(r<pRevenge)kind='revenge';else if(r<pRevenge+pAppeal)kind='appeal';
        if(!kind)return;
        S().reactions.push({entryId:e.id,subId:sub.id,supId:sup.id,kind,style:kind==='revenge'?st.revenge:null,at:now()+(kind==='appeal'?(30+Math.random()*60):(90+Math.random()*180))*1000});
    }
    function runReaction(rx){
        const sub=byId(rx.subId),sup=byId(rx.supId),e=S().log.find(x=>x.id===rx.entryId);
        if(!sub||!sup||!e||e.status==='overruled')return;
        if(!['court','mission'].includes(sub.courtStatus))return;
        if(rx.kind==='appeal'){
            e.appeal={at:now(),until:now()+4*MIN,text:says(sub,{harsh:sup.name+' passou dos limites. Exijo que a Suprema julgue.',gentle:'Por favor... '+sup.name+' foi injusta comigo. Pode rever?',cerebral:'Recorro da decisão de '+sup.name+': a punição foi desproporcional à falta.',grand:'Fui humilhada por '+sup.name+'. Peço a sua justiça.'})};
            sayAs(sub,e.appeal.text);notify('⚖ '+sub.name+' apela à Suprema contra a punição de '+sup.name+'.',true);
            if(window.GempireSecond&&isSecond(sup))GempireSecond.note('appeal',sub.name+' apelou contra ela à Suprema.',{});
            return;
        }
        revenge(sub,sup,rx.style,e);
    }
    function revenge(sub,sup,style,origin){
        if(!sub||!sup)return null;
        let text='',impact='',kind=style||'withdraw';
        // Quem pune também pode perceber a manobra (racionais e duras são atentas).
        const caught=Math.random()<(toneOf(sup)==='cerebral'?.35:toneOf(sup)==='harsh'?.25:.12);
        if(kind==='duel'){
            if(sup.courtStatus!=='court'){kind='defy';}
            else{const win=Math.random()<.5+(sub.loyalty<sup.loyalty?-.08:.08);
                if(win){poof(sup,'Duelo de cinese com '+sub.name);text=sub.name+' desafiou '+sup.name+' para um duelo de cinese e a poofou.';impact=sup.name+' poofada até se reformar';relate(sub,sup,-20);sub.obedience=clamp(sub.obedience-10);}
                else{poof(sub,'Duelo de cinese com '+sup.name);text=sub.name+' desafiou '+sup.name+' para um duelo de cinese e perdeu.';impact=sub.name+' poofada até se reformar';relate(sub,sup,-15);sub.obedience=clamp(sub.obedience+10);}}
        }
        if(kind==='sabotage'&&Math.floor(Number(sup.essence)||0)<5)kind='expose';
        if(kind==='defy'){sub.obedience=clamp(sub.obedience-12);relate(sub,sup,-15);sup.authority=clamp((Number.isFinite(sup.authority)?sup.authority:50)-5);text=sub.name+' desafia abertamente '+sup.name+' e se recusa a cumprir as ordens dela.';impact=sub.name+' −12 obediência · autoridade de '+sup.name+' −5';}
        else if(kind==='rumor'){ms().forEach(o=>{if(o!==sub&&o!==sup)relate(o,sup,-4);});sup.authority=clamp((Number.isFinite(sup.authority)?sup.authority:50)-6);loyal(sup,-2);text=sub.name+' espalhou boatos pela Corte contra '+sup.name+'.';impact='Relações de '+sup.name+' −4 com a Corte · autoridade −6';}
        else if(kind==='sabotage'){const take=Math.min(Math.floor(Number(sup.essence)||0),25+Math.round(Math.random()*25));sup.essence=(Number(sup.essence)||0)-take;sub.essence=(Number(sub.essence)||0)+take;relate(sub,sup,-10);text=sub.name+' sabotou '+sup.name+' nos registros e desviou '+take+' de essência dela.';impact='−'+take+' essência de '+sup.name;}
        else if(kind==='expose'){const heavy=S().log.filter(e=>e.byId===sup.id&&now()-e.at<30*MIN&&HEAVY.has(e.kind)).length;sup.authority=clamp((Number.isFinite(sup.authority)?sup.authority:50)-4);ms().forEach(o=>{if(o!==sup)relate(o,sup,-3);});
            const revealed=S().log.filter(e=>e.byId===sup.id&&e.hidden);revealed.forEach(e=>{e.hidden=false;e.revealed=true;});
            text=sub.name+' levou à Corte um dossiê contra '+sup.name+(revealed.length?' e revelou '+revealed.length+' punição(ões) que ela escondia da Suprema':'')+(heavy?': '+heavy+' punição(ões) pesada(s) em 30 minutos.':' sobre abuso de autoridade.');impact='Autoridade de '+sup.name+' −4 · Corte desconfia dela';}
        else if(kind==='withdraw'){relate(sub,sup,-10);sub.obedience=clamp(sub.obedience-5);text=sub.name+' se fechou e deixou de cooperar com '+sup.name+'.';impact='Relação −10 · '+sub.name+' −5 obediência';}
        if(!text)return null;
        if(caught&&kind!=='duel'){text+=' '+sup.name+' percebeu.';impact+=' · '+sup.name+' sabe quem foi';}
        sayAs(sub,says(sub,{harsh:'Ela vai aprender que punição tem preço.',gentle:'Eu não queria chegar a isso...',cerebral:'Ação proporcional à injustiça.',grand:'Ninguém me humilha sem consequência.'}));
        const e=record(sub,sup.name,'revenge',text,impact,null,{targetId:sup.id,revengeOf:origin?origin.id:null,caught,style:kind});
        if(window.GempireSecond&&isSecond(sup))GempireSecond.note('revenge',text,{});
        notify('🗡 '+text,true);return e;
    }
    // Decisões da Suprema sobre apelos, vinganças e propostas.
    function appeal(id,choice){
        const e=S().log.find(x=>x.id===id);if(!e||!e.appeal)return;const sub=byId(e.undo?.subId),sup=byId(e.byId);
        if(choice==='accept'){e.appeal=null;overrule(id);if(sub){loyal(sub,4);sayAs(sub,says(sub,{harsh:'Justiça. Finalmente.',gentle:'Obrigada... de verdade.',cerebral:'Decisão correta.',grand:'Sabia que você enxergaria.'}));}if(window.GempireSecond&&isSecond(sup))GempireSecond.note('appealLost','A Suprema acolheu o apelo de '+e.target+' contra ela.',{});return;}
        if(choice==='keep'){if(sub){sub.obedience=clamp(sub.obedience+5);loyal(sub,-3);}if(sup)loyal(sup,2);e.appeal=null;if(C())C().log('A Suprema manteve a punição de '+e.by+' contra '+e.target+'.','Apelo negado',null);}
        if(choice==='punish'){if(sub){sub.obedience=clamp(sub.obedience+10);loyal(sub,-8);sub.grievances=(Number(sub.grievances)||0)+1;}if(sup)loyal(sup,3);e.appeal=null;if(C())C().log('A Suprema puniu '+e.target+' por apelar.','+10 obediência · −8 lealdade · +1 queixa',null);}
        refresh();
    }
    function judgeRevenge(id,choice){
        const e=S().log.find(x=>x.id===id&&x.kind==='revenge');if(!e||e.status!=='open')return;const sub=byId(e.byId),sup=byId(e.targetId);
        if(choice==='punish'&&sub){sub.obedience=clamp(sub.obedience+10);loyal(sub,-8);sub.grievances=(Number(sub.grievances)||0)+1;if(sup)loyal(sup,3);e.status='punished';if(C())C().log('A Suprema puniu '+sub.name+' pela vingança contra '+e.target+'.','+10 obediência · −8 lealdade',null);}
        else if(choice==='side'&&sub){loyal(sub,4);if(sup){loyal(sup,-3);sup.obedience=clamp(sup.obedience+3);}e.status='sided';if(C())C().log('A Suprema deu razão a '+sub.name+' contra '+e.target+'.',sub.name+' +4 lealdade · '+e.target+' −3',null);}
        else e.status='closed';
        refresh();
    }
    function proposal(id,approve){
        const e=S().log.find(x=>x.id===id&&x.status==='proposal');if(!e)return;const sup=byId(e.byId),sub=byId(e.targetId);
        if(approve&&sup&&sub){e.status='approved';execKind(sup,sub,e.plan.kind,e.plan.why,e.plan.sev);loyal(sup,1);}
        else{e.status='rejected';if(sup){loyal(sup,-1);sayAs(sup,says(sup,{harsh:'Então ela segue impune.',gentle:'Tudo bem, eu entendo.',cerebral:'Proposta rejeitada. Registrado.',grand:'Uma pena.'}));}}
        refresh();
    }

    // ------------------------------------------------------------ 2. Nobres da corte dela
    function nobles(){try{return GempireAristocracy._debug.A().nobles||[];}catch(e){return [];}}
    function punishNoble(m){
        const list=nobles().filter(n=>n.patron===m.id&&n.status==='court'&&!(Number(n.exiledUntil)>now())&&!recent(m,n.name));
        const t=toneOf(m),P=PROFILE[t],st=styleOf(m);
        const bad=list.map(n=>({n,score:(n.favor<35?35-n.favor:0)+(n.trait==='scheming'?12:0)+(n.trait==='scandalous'?15:0)+(n.hiddenDefect?(m.personalityId==='zealot'?25:10):0)})).filter(x=>x.score>P.tolerance*.6).sort((a,b)=>b.score-a.score)[0];
        if(!bad)return false;const n=bad.n,sev=bad.score*P.sev*st.mult;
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
        const p=governed(m);if(!p)return false;const t=toneOf(m);if(S().log.some(e=>e.byId===m.id&&['colony','shatterRebels','judgeRebels'].includes(e.kind)&&now()-e.at<8*MIN))return false;
        if(S().policy==='forbidden')return false;
        const f=window.GempireGemFate?GempireGemFate._fate(p):null;
        const g=f&&f.poofed.find(x=>x.owner==='rebels'&&x.pending&&x.n>0&&x.remaining<x.total*.6);
        if(g){let act=t==='harsh'||m.personalityId==='zealot'?'shatter':t==='cerebral'&&window.GempireRejuvenator&&GempireRejuvenator.researched&&GempireRejuvenator.researched()?'rejuvenate':'bubble';
            if(act==='shatter'&&!allowed('shatterRebels'))act='bubble';
            const n=g.n,before=JSON.stringify(f.poofed);GempireGemFate.decide(p.id,g.id,act);
            if(JSON.stringify(f.poofed)===before){if(act!=='bubble')GempireGemFate.decide(p.id,g.id,'bubble');if(JSON.stringify(f.poofed)===before)return false;act='bubble';}
            record(m,n+' rebelde(s) de '+p.shortName,act==='shatter'?'shatterRebels':'judgeRebels',m.name+' decidiu o destino de '+n+' rebelde(s) poofada(s) em '+p.shortName+': '+({shatter:'estilhaçadas',bubble:'embolhadas',rejuvenate:'rejuvenescidas'})[act]+'.',({shatter:'Medo e revolta na colônia',bubble:'Prisioneiras',rejuvenate:'Memória apagada'})[act],null);return true;}
        if((Number(p.dissent)||0)<35||!window.GempireTemperament)return false;
        const st=GempireTemperament._store(p);let afr=0;Object.values(st).forEach(x=>afr+=Number(x&&x.afrontosa)||0);if(afr<5)return false;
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
        const d=S();
        // Apelos e vinganças no tempo certo.
        const due=d.reactions.filter(r=>r.at<=now());if(due.length){d.reactions=d.reactions.filter(r=>r.at>now());due.forEach(rx=>{try{runReaction(rx);}catch(e){console.warn('Disciplina',e);}});}
        d.log.forEach(e=>{if(e.appeal&&e.appeal.until<now()){const sub=byId(e.undo?.subId);if(sub){loyal(sub,-4);sub.grievances=(Number(sub.grievances)||0)+1;}e.appeal=null;if(C())C().log('O apelo de '+e.target+' ficou sem resposta.','−4 lealdade · +1 queixa',null);}});
        d.acc+=dt;if(d.acc<15)return;const step=d.acc;d.acc=0;
        ms().forEach(m=>{
            if(m.courtStatus!=='court'||Number(m.isolatedUntil)>now())return;
            const P=PROFILE[toneOf(m)],rate=Math.min(1,P.rate*styleOf(m).mult*(isSecond(m)?1.5:1));
            d.timers[m.id]=(Number.isFinite(d.timers[m.id])?d.timers[m.id]:(150+Math.random()*120))-step;
            if(d.timers[m.id]>0)return;d.timers[m.id]=(200+Math.random()*200)/Math.max(.3,rate);
            if(Math.random()>rate)return;
            if(d.policy==='forbidden'){if(toneOf(m)==='harsh'&&Math.random()<.3){loyal(m,-1);sayAs(m,'Se eu não posso corrigir minhas subordinadas, para que serve minha posição?');}return;}
            const subs=ms().filter(o=>o!==m&&o.superiorId===m.id&&['court','mission'].includes(o.courtStatus)).map(o=>({o,f:diamondFault(m,o)})).filter(x=>x.f.score>P.tolerance&&!recent(m,x.o.name)).sort((a,b)=>b.f.score-a.f.score);
            if(subs.length&&punishDiamond(m,subs[0].o,subs[0].f))return;
            if(Math.random()<.6&&punishNoble(m))return;
            punishColony(m);
        });
        d.log.forEach(e=>{if(e.status==='open'&&!e.appeal&&now()-e.at>10*MIN)e.status='closed';});
    }

    // ------------------------------------------------------------ decisões da Suprema
    function overrule(id){
        const d=S(),e=d.log.find(x=>x.id===id);if(!e||e.status!=='open'||!e.undo)return;const by=byId(e.byId),u=e.undo;
        if(u.type==='diamond'){const sub=byId(u.subId);if(sub){if(u.ob)sub.obedience=clamp(sub.obedience-u.ob);if(u.loy)loyal(sub,u.loy+2);if(u.grv)sub.grievances=Math.max(0,(Number(sub.grievances)||0)-u.grv);
            if(u.amt){sub.essence=(Number(sub.essence)||0)+u.amt;if(by)by.essence=Math.max(0,(Number(by.essence)||0)-u.amt);}
            if(u.iso)sub.isolatedUntil=0;if(u.pearl){sub.pearlRevoked=false;if(typeof distributeStoredPearlsAutomatically==='function')distributeStoredPearlsAutomatically();}
            if(by)relate(by,sub,4);}
            // Punição anulada: a punida não se vinga mais por ela.
            d.reactions=d.reactions.filter(r=>r.entryId!==e.id);}
        else if(u.type==='noble'){const n=nobles().find(x=>x.id===u.nid);if(n){if(u.favor)n.favor=clamp(n.favor+u.favor);if(u.prestige)n.prestige=clamp(n.prestige+u.prestige);if(u.exile){n.exiledUntil=0;n.favor=clamp(n.favor+20);}}}
        if(by){loyal(by,-5);by.obedience=clamp(by.obedience+3);sayAs(by,says(by,{harsh:'Você me desautorizou diante delas.',gentle:'Entendo... talvez eu tenha exagerado.',cerebral:'Decisão revogada. Minha autoridade sofre.',grand:'Desfazer minha sentença? Que afronta.'}));
            if(isSecond(by)&&window.GempireSecond)GempireSecond.note('overruled','A Suprema anulou a punição dela contra '+e.target+'.',{});}
        e.status='overruled';e.appeal=null;if(C())C().log('A Suprema anulou a punição de '+(e.by)+' contra '+e.target+'.',(by?by.name+' −5 lealdade':''),'#7dd3fc');refresh();
    }
    function endorse(id){
        const d=S(),e=d.log.find(x=>x.id===id);if(!e||e.status!=='open')return;const by=byId(e.byId);
        if(by){loyal(by,3);sayAs(by,says(by,{harsh:'Bom. Elas precisavam ver isso.',gentle:'Obrigada por me apoiar.',cerebral:'Endosso registrado.',grand:'Naturalmente.'}));}
        if(e.undo&&e.undo.type==='diamond'){const sub=byId(e.undo.subId);if(sub){sub.obedience=clamp(sub.obedience+3);if(!graced(sub))loyal(sub,-2);}}
        e.appeal=null;e.status='endorsed';if(C())C().log('A Suprema endossou a punição de '+e.by+' contra '+e.target+'.',(by?by.name+' +3 lealdade':''),'#6ee7b7');refresh();
    }
    function setPolicy(p){if(!POLICIES[p])return;S().policy=p;if(C())C().log('Política de disciplina: '+POLICIES[p].label+'.',POLICIES[p].desc,'#c9a6ff');refresh();}
    function refresh(){try{if(state.currentScreen==='governance'&&state.governanceSection==='court'&&window.renderDiamondCourtTab)renderDiamondCourtTab(document.getElementById('governance-content'));}catch(e){}try{if(typeof updateHUD==='function')updateHUD();}catch(e){}}
    function row(e){
        const ago=t=>{const s=Math.max(0,(now()-t)/1000);return s<60?'agora':Math.floor(s/60)+' min';};
        const tag=({overruled:'anulada',endorsed:'endossada',punished:'vingativa punida',sided:'você deu razão a ela',approved:'aprovada',rejected:'rejeitada'})[e.status];
        let h='<div class="ds-row'+(e.kind==='revenge'?' ds-revenge':e.status==='proposal'?' ds-proposal':'')+'" style="border-left:3px solid '+esc(e.color||'#c9a6ff')+'"><div><b>'+(e.kind==='revenge'?'🗡 ':e.second?'② ':'')+esc(e.text)+'</b><small>'+esc(e.impact||'')+' · '+ago(e.at)+(tag?' · <i>'+tag+'</i>':'')+(e.revealed?' · <i>estava escondida</i>':'')+'</small>';
        if(e.appeal)h+='<small class="ds-appeal">⚖ Apelo de '+esc(e.target)+': “'+esc(e.appeal.text)+'”</small>';
        h+='</div>';
        if(e.status==='proposal')h+='<div class="court-actions"><button class="btn btn-emerald" onclick="GempireDiscipline.proposal('+e.id+',true)">Aprovar</button><button class="btn" onclick="GempireDiscipline.proposal('+e.id+',false)">Rejeitar</button></div>';
        else if(e.appeal)h+='<div class="court-actions"><button class="btn btn-emerald" onclick="GempireDiscipline.appeal('+e.id+',\'accept\')">Acolher (anular)</button><button class="btn" onclick="GempireDiscipline.appeal('+e.id+',\'keep\')">Manter</button><button class="btn btn-pink" onclick="GempireDiscipline.appeal('+e.id+',\'punish\')">Punir a apelante</button></div>';
        else if(e.kind==='revenge'&&e.status==='open')h+='<div class="court-actions"><button class="btn btn-pink" onclick="GempireDiscipline.judgeRevenge('+e.id+',\'punish\')">Punir a vingativa</button><button class="btn" onclick="GempireDiscipline.judgeRevenge('+e.id+',\'side\')">Dar razão a ela</button><button class="btn" onclick="GempireDiscipline.judgeRevenge('+e.id+',\'ignore\')">Ignorar</button></div>';
        else if(e.status==='open')h+='<div class="court-actions">'+(e.undo?'<button class="btn" onclick="GempireDiscipline.overrule('+e.id+')">Anular</button>':'')+'<button class="btn btn-emerald" onclick="GempireDiscipline.endorse('+e.id+')">Endossar</button></div>';
        return h+'</div>';
    }
    function card(){
        const d=S();if(!ms().length)return '';
        let h='<section class="card"><div class="card-header"><span class="card-title title-font">⚖ Disciplina das Diamantes</span><span class="badge">'+POLICIES[d.policy].label+'</span></div>';
        h+='<small class="governance-muted" style="display:block">Cada Diamante pune as subordinadas como quer: Diamantes que respondem a ela, nobres sob o patrocínio dela e as Gems da colônia que governa. As punidas podem apelar a você ou se vingar. '+esc(POLICIES[d.policy].desc)+'</small>';
        h+='<div class="court-actions" style="margin:6px 0">'+Object.entries(POLICIES).map(([k,v])=>'<button class="btn'+(d.policy===k?' active':'')+'" onclick="GempireDiscipline.setPolicy(\''+k+'\')">'+v.label+'</button>').join('')+'</div>';
        const vis=d.log.filter(e=>!e.hidden);
        const urgent=vis.filter(e=>e.status==='proposal'||e.appeal||(e.kind==='revenge'&&e.status==='open'));
        const rest=vis.filter(e=>!urgent.includes(e)).slice(0,Math.max(0,8-urgent.length));
        if(!urgent.length&&!rest.length)h+='<p class="governance-muted">Nenhuma punição até agora.</p>';
        h+=urgent.map(row).join('')+rest.map(row).join('');
        return h+'</section>';
    }
    function pendingCount(){return S().log.filter(e=>e.status==='proposal'||e.appeal||(e.kind==='revenge'&&e.status==='open')).length;}
    function reveal(byIdArg){let n=0;S().log.forEach(e=>{if(e.byId===byIdArg&&e.hidden){e.hidden=false;e.revealed=true;n++;}});if(n)refresh();return n;}
    window.GempireDiscipline={reveal,update,card,overrule,endorse,setPolicy,appeal,judgeRevenge,proposal,pendingCount,policy:()=>S().policy,log:()=>S().log,styleOf,STYLE,KIND_LABEL,
        _force:id=>{const mm=byId(id);if(mm){S().timers[mm.id]=0;S().acc=99;update(0.01);}},_react:()=>{S().reactions.forEach(r=>r.at=0);update(0.01);},_revenge:(a,b,style)=>revenge(byId(a),byId(b),style,null)};
})();

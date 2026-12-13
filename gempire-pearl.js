/* =========================================================================
 * GEMPIRE · A Pérola da Suprema
 *
 * Quando uma Pérola é designada à Diamante fundadora, surge a aba da Pérola
 * no Governo. Ela leva o nome da cor da sua Diamante (Diamante Vermelha →
 * Pérola Vermelha) e passa a ser o meio de comunicação com as Gems de
 * comando que não são Diamantes:
 *  - Demantoide, Hessonita e Morganita continuam com as mesmas funções; os
 *    painéis delas ficam dentro da aba da Pérola (sem abas separadas);
 *  - Painel de ordens: a Suprema compõe uma ordem e a Pérola a transmite a
 *    quem executa (Demantoide, Hessonita, Morganita, frota, Olho Vermelho,
 *    Galaxy Warp, Peridots construtoras, pesquisadoras, Recife...). A ordem
 *    usa as mesmas funções do jogo; a Pérola relata a resposta.
 *  - Relatório geral do Império e discursos às Gems de uma colônia.
 * Sem Pérola, as três abas antigas continuam acessíveis como antes.
 * Estado em state.pearl.
 * ========================================================================= */
(function(){
    'use strict';
    const now=()=>typeof gameNow==='function'?gameNow():Date.now();
    const MIN=60000;
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    const sup=()=>state.firstDiamond?.name||'Suprema';
    const colonies=()=>Object.values(PLANETS).filter(p=>p&&p.colonized);
    const label=c=>(typeof FOUNDING_GEM_DATA!=='undefined'&&FOUNDING_GEM_DATA[c]?.label)||c;
    const many=(c,n)=>{const l=label(c);return n===1||/s$/.test(l)?l:l+'s';};
    const census=id=>{try{return getPlanetCensus(id)||{};}catch(e){return {};}};
    const GROUP=['pearl','demantoid','hessonite','morganite'];

    function P(){const s=state.pearl=state.pearl&&typeof state.pearl==='object'?state.pearl:{};s.log=Array.isArray(s.log)?s.log:[];s.cd=s.cd&&typeof s.cd==='object'?s.cd:{};s.cat=s.cat||'report';return s;}
    function foundings(){const list=[state.founding];colonies().forEach(p=>{if(p.economy&&p.economy.founding&&p.economy.founding!==state.founding)list.push(p.economy.founding);});return list.filter(Boolean);}
    function has(){return foundings().some(f=>(f.assignedPearls||[]).some(a=>a&&a.targetId==='firstDiamond'));}
    // Nome: a cor da Diamante. "Diamante Vermelha" → "Pérola Vermelha"; senão, a cor mais próxima da paleta.
    function colorWord(){
        const n=String(state.firstDiamond?.name||'');const m=/^Diamante\s+(.+)$/i.exec(n);if(m)return m[1];
        const names=typeof DIAMOND_COLOR_NAMES!=='undefined'?DIAMOND_COLOR_NAMES:{};const key=state.firstDiamond?.colorKey;
        const hex=String(state.firstDiamond?.colorHex||'').replace('#','');
        if(hex.length===6&&typeof COLOR_PALETTES!=='undefined'){const rgb=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16));let best=null,bd=1e9;
            Object.entries(COLOR_PALETTES).forEach(([k,v])=>{const h=String(v&&v.hex||'').replace('#','');if(h.length!==6||!names[k])return;const c=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16));const d=c.reduce((a,x,i)=>a+(x-rgb[i])**2,0);if(d<bd){bd=d;best=k;}});
            if(best)return names[best];}
        return names[key]||'Branca';
    }
    function name(){const s=P();return s.name||('Pérola '+colorWord());}
    function color(){return state.firstDiamond?.colorHex||'#f8fafc';}
    // Aparência (modelo 3D): o que a tela de customização definir fica em state.pearl.look; a primeira Pérola nasce com a gem no mesmo lugar que a dona.
    function look(){const s=P(),L=s.look&&typeof s.look==='object'?s.look:{};return Object.assign({first:true,ownerGemPos:state.firstDiamond?.gemPos||'chest',color:color()},L);}
    function setLook(o){const s=P();s.look=Object.assign({},s.look||{},o||{});refresh();}
    // A Pérola nasce como gem: repousa numa almofada ao lado do trono até a Suprema despertá-la (tela de criação).
    function formed(){return !!P().formed;}
    function needsForm(){return has()&&!formed();}
    function seed(){const s=P();if(s.seed==null)s.seed=Math.floor(Math.random()*1e6);return s.seed;}
    function formPearl(lk,nm){const s=P();s.look=Object.assign({},lk||{});s.look.seed=s.look.seed??seed();s.formed=true;s.formedAt=now();if(nm!=null){const t=String(nm).trim().slice(0,32);s.name=t&&t!==('Pérola '+colorWord())?t:null;}
        say('Minha Diamante. Estou formada e pronta para servi-la.',true,{cat:'report'});
        try{if(typeof addChronicle==='function')addChronicle('Uma Pérola se formou',name()+' saiu da sua gem diante do trono e se apresentou à '+sup()+'.','Salão do Trono');}catch(e){}
        try{if(window.GempireRooms3D)GempireRooms3D.rebuild();}catch(e){}refresh();}
    // Abre a tela de criação (com a tela de carregamento); usada pela almofada do trono e pelo painel.
    function awaken(){if(!needsForm())return false;if(window.GempirePearlCreator){GempirePearlCreator.open();return true;}return false;}
    function rename(v){const t=String(v||'').trim().slice(0,32);P().name=t||null;refresh();}
    function say(text,ok,extra){const s=P();s.log.unshift(Object.assign({at:now(),text,ok:ok!==false},extra||{}));s.log.length=Math.min(s.log.length,30);s.last={text,ok:ok!==false,at:now()};}

    // Executa a função original do jogo e captura a resposta que ela dá no aviso.
    function relay(fn){
        const orig=window.setStatusTicker,msgs=[];let err=false;
        window.setStatusTicker=function(msg,isErr){msgs.push(String(msg||''));if(isErr)err=true;return orig.apply(this,arguments);};
        let thrown=null;try{fn();}catch(e){thrown=e;console.warn('Pérola',e);}finally{window.setStatusTicker=orig;}
        if(thrown)return {ok:false,msg:'Algo deu errado ao executar a ordem.'};
        return {ok:!err,msg:msgs.filter(Boolean).slice(-1)[0]||''};
    }
    // Algumas funções leem campos da tela antiga: preenche-os por baixo dos panos e chama a mesma função.
    function withFields(values,fn){
        const box=document.createElement('div');box.style.display='none';box.setAttribute('aria-hidden','true');
        Object.entries(values).forEach(([id,v])=>{const old=document.getElementById(id);if(old)old.id=id+'__pearl_hidden';const i=document.createElement('input');i.id=id;i.value=String(v);box.appendChild(i);});
        document.body.appendChild(box);
        try{return fn();}finally{box.remove();Object.keys(values).forEach(id=>{const old=document.getElementById(id+'__pearl_hidden');if(old)old.id=id;});}
    }
    const val=id=>{const el=document.getElementById(id);return el?el.value:'';};
    const num=id=>Math.max(0,Math.floor(Number(val(id))||0));
    function gemSelection(prefix){const out={};document.querySelectorAll('[data-pl-gem="'+prefix+'"]').forEach(i=>{const n=Math.max(0,Math.floor(Number(i.value)||0));if(n)out[i.dataset.type]=n;});return out;}
    const selTxt=sel=>Object.entries(sel).map(([k,n])=>n+' '+many(k,n)).join(', ')||'nenhuma Gem';

    // ------------------------------------------------------------ quem recebe as ordens
    const present={demantoid:()=>typeof isInjectorManagerActive==='function'&&isInjectorManagerActive(),hessonite:()=>!!(window.isHessoniteCommandActive&&window.isHessoniteCommandActive()),morganite:()=>typeof empireMorganites==='function'&&empireMorganites()>=1};
    const CATS={
        report:{icon:'📜',label:'Relatório geral'},
        demantoid:{icon:'🔬',label:'Demantoide · produção',need:'demantoid'},
        hessonite:{icon:'⚔️',label:'Hessonita · exército',need:'hessonite'},
        morganite:{icon:'🏛',label:'Morganita · obras',need:'morganite'},
        excursion:{icon:'🚀',label:'Excursão e frota'},
        build:{icon:'🏗',label:'Construção'},
        research:{icon:'🔭',label:'Pesquisa'},
        speech:{icon:'📣',label:'Discurso às Gems'},
        pearls:{icon:'🦪',label:'Pérolas do Recife'}
    };
    const EXC={scout:'Reconhecer um planeta (Olho Vermelho)',transport:'Levar Gems numa nave',cargo:'Missão da Nave de Carga (instalar base)',warp:'Mobilizar Gems pelo Galaxy Warp',ships:'Construir naves'};

    function planetOptions(list,sel){return list.map(p=>'<option value="'+esc(p.id)+'"'+(p.id===sel?' selected':'')+'>'+esc(p.shortName||p.name)+'</option>').join('');}
    function gemInputs(prefix,c){const keys=Object.keys(c).filter(k=>!['prime','offcolor','pearl'].includes(k)&&(Number(c[k])||0)>0);
        return keys.length?'<div class="pl-gems">'+keys.map(k=>'<label><span>'+esc(label(k))+' <small>('+Math.floor(c[k])+')</small></span><input type="number" min="0" max="'+Math.floor(c[k])+'" value="0" data-pl-gem="'+prefix+'" data-type="'+esc(k)+'"></label>').join('')+'</div>':'<p class="governance-muted">Nenhuma Gem disponível nesta colônia.</p>';}
    function form(cat){
        const act=state.activeColonyPlanetId||'homeworld',actP=PLANETS[act];
        if(cat==='report')return '<p class="governance-muted">A Pérola reúne o que está acontecendo no Império e lê para você.</p>';
        if(cat==='demantoid'){
            const opts=Object.entries(FOUNDING_GEM_DATA).filter(([t])=>t!=='pearl').map(([t,g])=>'<option value="'+t+'">'+esc(g.label)+'</option>').join('');
            const owners=(typeof getDemantoidOwnerOptions==='function'?getDemantoidOwnerOptions():[{id:'first',name:sup()}]).map(o=>'<option value="'+esc(o.id)+'">'+esc(o.name)+'</option>').join('');
            return '<div class="grid-2"><label class="stat-label">Casta<select id="pl-dm-type">'+opts+'</select></label><label class="stat-label">Para<select id="pl-dm-owner">'+owners+'</select></label></div><label class="stat-label">Quantidade<input id="pl-dm-qty" type="number" min="1" max="500" value="20"></label>'+
                '<label class="pl-check"><input type="checkbox" id="pl-dm-prio"> Dar prioridade a esta exigência sobre a produção comum</label>';
        }
        if(cat==='hessonite'){
            const avail=window.getAvailableHessoniteSoldiers?getAvailableHessoniteSoldiers():0;
            return '<div class="grid-2"><label class="stat-label">Planeta<select id="pl-hs-planet">'+planetOptions(colonies(),act)+'</select></label><label class="stat-label">Missão<select id="pl-hs-mission"><option value="extraction">Extração</option><option value="patrol">Patrulha</option></select></label></div>'+
                '<label class="stat-label">Soldados (até 100)<input id="pl-hs-n" type="number" min="1" max="100" value="'+Math.max(1,Math.min(20,avail))+'"></label><small class="governance-muted">Quartzos livres na reserva de comando: '+avail+(avail<1?' (todos já estão em batalhões; peça mais Hessonitas ou desfaça um batalhão no painel dela)':'')+'.</small>';
        }
        if(cat==='morganite'){
            const pid=P().mgPlanet&&PLANETS[P().mgPlanet]?.colonized?P().mgPlanet:act;
            const projects=typeof getMorganiteAvailableProjects==='function'?getMorganiteAvailableProjects(pid):[];
            return '<div class="grid-2"><label class="stat-label">Colônia<select id="pl-mg-planet" onchange="GempirePearl.setMgPlanet(this.value)">'+planetOptions(colonies(),pid)+'</select></label><label class="stat-label">Obra<select id="pl-mg-project">'+(projects.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join('')||'<option value="">(nenhuma disponível)</option>')+'</select></label></div>'+
                '<label class="stat-label">Arquitetas a enviar para lá (0 = nenhuma)<input id="pl-mg-n" type="number" min="0" max="20" value="0"></label><small class="governance-muted">Livres nessa colônia: '+(typeof getMorganiteFreeArchitects==='function'?getMorganiteFreeArchitects(pid):0)+'.</small>';
        }
        if(cat==='excursion'){
            const kind=P().exc||'transport';
            let h='<label class="stat-label">Tipo de excursão<select id="pl-ex-kind" onchange="GempirePearl.setExc(this.value)">'+Object.entries(EXC).map(([k,l])=>'<option value="'+k+'"'+(k===kind?' selected':'')+'>'+l+'</option>').join('')+'</select></label>';
            h+='<label class="stat-label">Objetivo (a Pérola repassa à tripulação)<input id="pl-ex-goal" type="text" maxlength="120" placeholder="Ex.: reforçar a guarnição, levar Peridots para construir…"></label>';
            const fleet=(state.shipFleet||[]).filter(s=>s.status==='orbital'&&(s.planetId||'homeworld')===act);
            if(kind==='scout'){const targets=Object.values(PLANETS).filter(p=>!p.scouted);h+=targets.length?'<label class="stat-label">Planeta a reconhecer<select id="pl-ex-target">'+planetOptions(targets)+'</select></label>':'<p class="governance-muted">Todos os planetas conhecidos já foram reconhecidos.</p>';}
            else if(kind==='transport'){const ships=fleet.filter(s=>s.type!=='cargo');const targets=Object.values(PLANETS).filter(p=>p.travelUnlocked&&p.id!==act);
                h+=ships.length?'<div class="grid-2"><label class="stat-label">Nave<select id="pl-ex-ship">'+ships.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.name)+' · '+(s.capacity||0)+' lugares</option>').join('')+'</select></label><label class="stat-label">Destino<select id="pl-ex-target">'+planetOptions(targets)+'</select></label></div><div class="gr-pick-scope">'+gemInputs('ex',census(act))+(window.GempireRoster?GempireRoster.picker('pearl-ex',act,{exclude:['pearl']}):'')+'</div>':'<p class="governance-muted">Nenhuma nave em órbita de '+esc(actP?.shortName||'')+'. Encomende naves na excursão "Construir naves".</p>';}
            else if(kind==='cargo'){const ships=fleet.filter(s=>s.type==='cargo');const targets=Object.values(PLANETS).filter(p=>p.travelUnlocked&&!p.colonized);
                h+=ships.length?'<div class="grid-2"><label class="stat-label">Nave de Carga<select id="pl-ex-ship">'+ships.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.name)+'</option>').join('')+'</select></label><label class="stat-label">Destino<select id="pl-ex-target">'+planetOptions(targets)+'</select></label></div><small class="governance-muted">A nave instala Galaxy Warp, Injetores e Extrator no destino, com tripulação automática.</small>':'<p class="governance-muted">Nenhuma Nave de Carga em órbita.</p>';}
            else if(kind==='warp'){const targets=typeof getGalaxyWarpMobilizationTargets==='function'?getGalaxyWarpMobilizationTargets():[];
                h+=targets.length?'<label class="stat-label">Destino<select id="pl-ex-target">'+planetOptions(targets)+'</select></label>'+gemInputs('ex',census(act)):'<p class="governance-muted">A mobilização exige Galaxy Warp operacional aqui e numa colônia de destino.</p>';}
            else if(kind==='ships'){const bps=typeof SHIP_BLUEPRINTS!=='undefined'?SHIP_BLUEPRINTS:{};
                h+='<div class="grid-2"><label class="stat-label">Modelo<select id="pl-ex-type">'+Object.entries(bps).map(([k,b])=>'<option value="'+k+'">'+esc(b.name)+' · '+b.cost.minerals+' min · '+b.cost.tech+' tec</option>').join('')+'</select></label><label class="stat-label">Quantidade<input id="pl-ex-count" type="number" min="1" max="20" value="1"></label></div>';}
            return h;
        }
        if(cat==='build'){
            const list=(typeof STRUCTURE_CATALOG!=='undefined'?STRUCTURE_CATALOG:[]).filter(d=>d.id!=='red_eye'&&typeof canBuildStructure==='function'&&!/limite|máximo/i.test(canBuildStructure(d)||'')).sort((a,b)=>(canBuildStructure(a)?1:0)-(canBuildStructure(b)?1:0));
            return '<label class="stat-label">Estrutura em '+esc(actP?.shortName||'')+'<select id="pl-bd-id">'+list.map(d=>{const why=canBuildStructure(d);return '<option value="'+d.id+'">'+esc(d.name)+(why?' — '+esc(why).slice(0,50):'')+'</option>';}).join('')+'</select></label><label class="pl-check"><input type="checkbox" id="pl-bd-staff" checked> Pedir às Peridots que já designem a equipe quando ficar pronta</label>';
        }
        if(cat==='research'){
            const list=(typeof IMPERIAL_TECHS!=='undefined'?IMPERIAL_TECHS:[]).filter(t=>!state.researchedTechs?.[t.id]);
            return list.length?'<label class="stat-label">Tecnologia<select id="pl-rs-id">'+list.map(t=>'<option value="'+t.id+'">'+esc(t.name)+' · '+t.cost+' tec</option>').join('')+'</select></label><small class="governance-muted">Tesouro: '+Math.floor(Number(state.tech)||0)+' de tecnologia.</small>':'<p class="governance-muted">Todas as tecnologias já foram pesquisadas.</p>';
        }
        if(cat==='speech'){
            return '<div class="grid-2"><label class="stat-label">Colônia<select id="pl-sp-planet">'+planetOptions(colonies(),act)+'</select></label><label class="stat-label">Tom<select id="pl-sp-tone"><option value="inspire">Inspirar: lembrar a glória do Império</option><option value="warn">Advertir: lembrar a lei</option><option value="mourn">Consolar: reconhecer as perdas</option></select></label></div><small class="governance-muted">A Pérola reproduz a sua voz para as Gems da colônia. Um discurso por colônia a cada 8 minutos.</small>';
        }
        if(cat==='pearls'){
            const targets=[['firstDiamond',sup()],...(state.matriarchs||[]).filter(m=>!m.pearlRevoked).map(m=>['matriarch_'+m.id,m.name]),['aristocrats','Gems aristocratas']];
            const spare=(state.founding?.reefPearlInventory||[]).filter(x=>!x.assignedTo).length;
            return '<label class="stat-label">Próximas Pérolas do Recife vão para<select id="pl-pr-target">'+targets.map(([k,l])=>'<option value="'+esc(k)+'"'+(state.pearlTarget===k?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label><small class="governance-muted">Pérolas sem dona no Recife: '+spare+'.</small>';
        }
        return '';
    }

    // ------------------------------------------------------------ transmitir a ordem
    function send(){
        const s=P(),cat=s.cat,need=CATS[cat]?.need;
        if(need&&!present[need]()){say('Não há '+label(need)+' no Império. Não tenho a quem entregar esta ordem.',false);refresh();return;}
        let r=null,txt='';
        if(cat==='report'){report();refresh();return;}
        if(cat==='demantoid'){const type=val('pl-dm-type'),owner=val('pl-dm-owner'),q=num('pl-dm-qty');const prio=document.getElementById('pl-dm-prio')?.checked;
            txt='Transmiti à Demantoide: produzir '+q+' '+many(type,q)+' para '+(typeof getDemantoidOwnerName==='function'?getDemantoidOwnerName(owner):owner)+'.';
            r=relay(()=>withFields({'demantoid-request-type':type,'demantoid-request-owner':owner,'demantoid-request-quantity':q},()=>submitDemantoidRequest()));
            if(r.ok&&prio&&!(ensureDemantoidManagementData().demantoidPriority))relay(()=>toggleDemantoidPriority());}
        else if(cat==='hessonite'){const pid=val('pl-hs-planet'),mis=val('pl-hs-mission'),n=num('pl-hs-n');
            txt='Transmiti à Hessonita: formar um batalhão de '+n+' Quartzos para '+(mis==='patrol'?'patrulha':'extração')+' em '+(PLANETS[pid]?.shortName||pid)+'.';
            r=relay(()=>withFields({'hessonite-new-planet':pid,'hessonite-new-mission':mis,'hessonite-new-soldiers':n},()=>window.createHessoniteBattalion()));}
        else if(cat==='morganite'){const pid=val('pl-mg-planet'),proj=val('pl-mg-project'),n=num('pl-mg-n');
            const parts=[];if(n>0){const a=relay(()=>assignMorganiteToPlanet(pid,n));parts.push(a.ok?n+' arquiteta(s) seguem para '+(PLANETS[pid]?.shortName||pid):a.msg);}
            if(proj){relay(()=>setMorganiteSelectedProject(pid,proj));r=relay(()=>requestMorganiteProposal(pid));parts.push('proposta de obra pedida: '+(getMorganiteProjectDefinition(proj)?.name||proj));}
            else r={ok:n>0,msg:''};
            txt='Transmiti à Morganita: '+(parts.join('; ')||'nada a fazer')+'.';}
        else if(cat==='excursion'){const kind=s.exc||'transport',goal=val('pl-ex-goal').trim(),target=val('pl-ex-target'),tName=PLANETS[target]?.shortName||target;
            const g=goal?' Objetivo: “'+goal+'”.':'';
            if(kind==='scout'){r=relay(()=>startRedEyeMission(target));txt='Transmiti ao Olho Vermelho: reconhecer '+tName+'.'+g;}
            else if(kind==='transport'){const ship=val('pl-ex-ship');let sel=gemSelection('ex');if(window.GempireRoster){sel=GempireRoster.mergePicks('pearl-ex',sel);GempireRoster.bindPicks('pearl-ex',ship);}r=relay(()=>sendFleetShip(ship,target,sel));txt='Transmiti à tripulação da '+((state.shipFleet||[]).find(x=>x.id===ship)?.name||'nave')+': levar '+selTxt(sel)+' até '+tName+'.'+g;}
            else if(kind==='cargo'){const ship=val('pl-ex-ship');r=relay(()=>dispatchCargoShip(ship,target,{}));txt='Transmiti à Nave de Carga: instalar a base em '+tName+'.'+g;}
            else if(kind==='warp'){const sel=gemSelection('ex');r=relay(()=>mobilizeGemsThroughGalaxyWarp(target,sel));txt='Transmiti ao Galaxy Warp: enviar '+selTxt(sel)+' para '+tName+'.'+g;}
            else if(kind==='ships'){const type=val('pl-ex-type'),c=Math.max(1,num('pl-ex-count'));r=relay(()=>buildShip(type,c));txt='Transmiti ao estaleiro: construir '+c+' '+(SHIP_BLUEPRINTS[type]?.name||type)+'.'+g;}
            if(goal&&r&&r.ok){const sh=(state.shipFleet||[]).find(x=>x.id===val('pl-ex-ship'));if(sh)sh.missionGoal=goal;}}
        else if(cat==='build'){const id=val('pl-bd-id'),staff=document.getElementById('pl-bd-staff')?.checked;const d=typeof structureDefinition==='function'?structureDefinition(id):null;
            r=relay(()=>buildStructure(id));if(r.ok&&staff){s.autoStaff=s.autoStaff||{};s.autoStaff[id]=state.activeColonyPlanetId||'homeworld';}
            txt='Transmiti às Peridots: construir '+(d?.name||id)+' em '+(PLANETS[state.activeColonyPlanetId||'homeworld']?.shortName||'')+'.';}
        else if(cat==='research'){const id=val('pl-rs-id');const t=(IMPERIAL_TECHS||[]).find(x=>x.id===id);r=relay(()=>unlockImperialTech(id));txt='Transmiti às pesquisadoras: estudar '+(t?.name||id)+'.';}
        else if(cat==='speech'){const pid=val('pl-sp-planet'),tone=val('pl-sp-tone');r=speech(pid,tone);txt=r.text;}
        else if(cat==='pearls'){const t=val('pl-pr-target');r=relay(()=>setPearlTarget(t));txt='Avisei o Recife: as próximas Pérolas vão para '+(document.querySelector('#pl-pr-target option:checked')?.textContent||t)+'.';}
        if(!r)return;
        if(r.ok)say(txt+(r.msg&&cat!=='speech'?' Resposta: '+r.msg:''),true,{cat});
        else say('Não consegui cumprir: '+(r.msg||'a ordem não pôde ser executada.'),false,{cat});
        refresh();
    }
    // Discurso: a Pérola reproduz a voz da Suprema para a colônia.
    function speech(pid,tone){
        const p=PLANETS[pid],s=P();if(!p||!p.colonized)return {ok:false,msg:'Escolha uma colônia.'};
        const left=(Number(s.cd['speech:'+pid])||0)-now();if(left>0)return {ok:false,msg:'As Gems de '+p.shortName+' acabaram de ouvir um discurso. Faltam '+Math.ceil(left/MIN)+' min.'};
        s.cd['speech:'+pid]=now()+8*MIN;
        let text='';
        if(tone==='inspire'){if(window.addDissentRelief)addDissentRelief(p,8,10,'Discurso da '+sup());text='Reproduzi sua voz para as Gems de '+p.shortName+': “Cada Gem deste mundo é parte do brilho do Império.” A dissidência caiu.';}
        else if(tone==='warn'){p.dissent=Math.max(0,(Number(p.dissent)||0)-3);state.order=Math.min(100,(Number(state.order)||0)+3);if(window.GempireTemperament){const t=GempireTemperament._store(p);Object.values(t).forEach(x=>{if(x&&x.afrontosa>0){const k=Math.min(x.afrontosa,Math.ceil(x.afrontosa*.08));x.afrontosa-=k;x.temida=(Number(x.temida)||0)+k;}});}text='Li a lei para as Gems de '+p.shortName+'. Algumas Afrontosas passaram a temer. A ordem subiu.';}
        else{if(window.addDissentRelief)addDissentRelief(p,10,8,'Luto reconhecido');text='Reproduzi suas palavras de consolo em '+p.shortName+'. As Gems se sentiram vistas.';}
        if(typeof addChronicle==='function')addChronicle('Discurso em '+p.shortName,text,'Pela voz da '+name());
        return {ok:true,text,msg:''};
    }
    function report(){
        const c=typeof getEmpireCensus==='function'?getEmpireCensus():{};const gems=Object.entries(c).filter(([k])=>!['prime','offcolor'].includes(k)).reduce((a,[,v])=>a+(Number(v)||0),0);
        const lines=[];
        lines.push(colonies().length+' colônia(s), '+Math.floor(gems)+' Gems, '+Math.floor(Number(state.minerals)||0)+' minerais, '+Math.floor(Number(state.tech)||0)+' de tecnologia e '+Math.floor(typeof essenceValue==='function'?essenceValue(state.essence):0)+' de essência.');
        const pend=[];if(state.activePetition)pend.push('uma Conferência');const rq=(state.court?.requests||[]).filter(r=>!r.handledBy).length;if(rq)pend.push(rq+' pedido(s) das Diamantes');
        const ap=(state.court?.appeals||[]).length;if(ap)pend.push(ap+' apelo(s)');const dp=window.GempireDiscipline?GempireDiscipline.pendingCount():0;if(dp)pend.push(dp+' caso(s) de disciplina');
        const dl=(state.dialogue?.pending||[]).length;if(dl)pend.push(dl+' Diamante(s) querendo falar');if(state.temperament?.wish)pend.push('um pedido das Obedientes');
        lines.push(pend.length?'Aguardam a senhora: '+pend.join(', ')+'.':'Nada aguarda sua decisão agora.');
        const wars=(state.war?.active||[]);if(wars.length)lines.push('Guerras: '+wars.map(w=>w.title+' (frente '+Math.round(w.front)+'%)').join('; ')+'.');
        const hot=colonies().filter(p=>(Number(p.dissent)||0)>45||(Number(p.resistance?.phase)||0)>=2);if(hot.length)lines.push('Colônias agitadas: '+hot.map(p=>p.shortName+' ('+Math.round(p.dissent||0)+'% de dissidência'+(p.resistance?.members?', '+p.resistance.members+' rebeldes':'')+')').join(', ')+'.');
        if(present.demantoid()){const a=typeof getActiveDemantoidRequest==='function'?getActiveDemantoidRequest():null;lines.push('Demantoide: '+(a?'produzindo '+label(a.type)+' ('+a.produced+'/'+a.requested+')':'sem exigência ativa, produção comum')+'.');}
        if(present.hessonite()){const m=state.military||{};lines.push('Hessonita: '+(m.battalions||[]).length+' batalhão(ões) em campo.');}
        if(present.morganite()){const a=state.morganiteArchitecture||{};lines.push('Morganita: '+((a.activeProjects||[]).length)+' obra(s) em andamento, '+((a.proposals||[]).filter(x=>x&&x.status==='pending').length)+' proposta(s) aguardando.');}
        const ships=(state.shipFleet||[]);if(ships.length)lines.push('Frota: '+ships.filter(s=>s.status==='orbital').length+' nave(s) em órbita, '+ships.filter(s=>s.status!=='orbital').length+' em missão.');
        say('Relatório para a '+sup()+': '+lines.join(' '),true,{cat:'report'});
    }
    // Equipes que a Suprema pediu para as Peridots designarem quando a obra ficar pronta.
    let acc=0;
    function update(dt){acc+=dt;if(acc<3)return;acc=0;const s=P();if(!s.autoStaff)return;
        Object.entries(s.autoStaff).forEach(([id,pid])=>{if(pid!==(state.activeColonyPlanetId||'homeworld'))return;try{if(typeof structureCount==='function'&&structureCount(id)>0&&!structureIsOperational(id)){autoStaffStructure(id);if(structureIsOperational(id)){say('As Peridots designaram a equipe da nova estrutura, como a senhora pediu.',true,{cat:'build'});delete s.autoStaff[id];}}else if(structureIsOperational(id))delete s.autoStaff[id];}catch(e){delete s.autoStaff[id];}});}

    // ------------------------------------------------------------ interface
    function frame(section){
        const nm=name(),col=color();
        const tabs=[['pearl','📜 Ordens',true],['demantoid','🔬 Demantoide',present.demantoid()],['hessonite','⚔️ Hessonita',present.hessonite()],['morganite','🏛 Morganita',present.morganite()]];
        const last=P().last;
        return '<div class="pl-head"><i class="pl-gem" style="--c:'+esc(col)+'"></i><div class="pl-id"><b>'+esc(nm)+'</b><small>Pérola de '+esc(sup())+' · fala por você com as Gems de comando</small></div><button class="btn" onclick="GempirePearl.askRename()">Renomear</button></div>'+
            (last?'<div class="pl-speech'+(last.ok?'':' bad')+'">“'+esc(last.text)+'”</div>':'<div class="pl-speech">“Às suas ordens, minha Diamante.”</div>')+
            '<div class="pl-tabs">'+tabs.filter(t=>t[2]).map(([k,l])=>'<button class="btn'+(section===k?' active':'')+'" onclick="switchGovernanceSection(\''+k+'\')">'+l+'</button>').join('')+'</div>';
    }
    function render(container){
        if(!container)return;const s=P();
        if(needsForm()){container.innerHTML='<section class="card card-cyan pl-unformed"><div class="card-header"><span class="card-title title-font">A Pérola ainda é uma gem</span></div><p>A gem da sua Pérola repousa numa almofada ao lado do trono, esperando ser despertada. Ao despertá-la você escolhe como ela vai se formar: cabelo, franja, roupas, cores, personalidade e a cor da gem.</p><button class="btn btn-cyan btn-block" onclick="GempirePearl.awaken()">✦ Despertar a Pérola</button></section>';return;}
        let h='<section class="card card-cyan"><div class="card-header"><span class="card-title title-font">Painel de ordens</span><span class="badge">'+esc(name())+'</span></div>';
        h+='<div class="pl-cats">'+Object.entries(CATS).map(([k,c])=>{const off=c.need&&!present[c.need]();return '<button class="pl-cat'+(s.cat===k?' on':'')+'"'+(off?' disabled title="Não há '+esc(label(c.need))+' no Império"':'')+' onclick="GempirePearl.setCat(\''+k+'\')"><b>'+c.icon+'</b>'+esc(c.label)+'</button>';}).join('')+'</div>';
        h+='<div class="pl-form">'+form(s.cat)+'</div><button class="btn btn-cyan btn-block" onclick="GempirePearl.send()">'+(s.cat==='report'?'Pedir relatório':'Transmitir ordem')+'</button></section>';
        h+='<section class="card"><div class="card-header"><span class="card-title">Registro da Pérola</span><span class="badge">'+s.log.length+'</span></div>'+(s.log.length?s.log.slice(0,12).map(e=>'<div class="pl-log'+(e.ok?'':' bad')+'"><small>'+(typeof formatDuration==='function'?formatDuration(Math.max(0,(now()-e.at)/1000)):'')+' atrás</small>'+esc(e.text)+'</div>').join(''):'<p class="governance-muted">Nenhuma ordem transmitida ainda.</p>')+'</section>';
        container.innerHTML=h;
    }
    function refresh(){try{if(state.currentScreen==='governance'&&GROUP.includes(state.governanceSection))switchGovernanceSection(state.governanceSection);}catch(e){}}
    function askRename(){if(window.GempireUI&&GempireUI.prompt)GempireUI.prompt('Nome da sua Pérola',name()).then(v=>{if(v!=null)rename(v);});else{const v=window.prompt('Nome da sua Pérola',name());if(v!=null)rename(v);}}
    window.GempirePearl={has,name,color,colorWord,look,setLook,formed,needsForm,form:formPearl,awaken,seed,sup,frame,render,send,update,report,rename,askRename,GROUP,present,
        setCat:c=>{if(CATS[c]){P().cat=c;refresh();}},setExc:k=>{if(EXC[k]){P().exc=k;refresh();}},setMgPlanet:id=>{P().mgPlanet=id;refresh();},log:()=>P().log};
})();

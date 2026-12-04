/* =========================================================================
 * GEMPIRE · Guia (tutorial)
 *
 * 1. Tour inicial: na primeira partida, logo depois da abertura, um guia
 *    passo a passo destaca cada parte da tela (recursos, Perfeição Imperial,
 *    tempo, telas, painel, objetivos, botões) com um cartão explicativo.
 *    O tempo fica pausado durante o tour. "Pular tutorial" encerra tudo.
 * 2. Dicas de janela: a primeira vez que uma tela, aba do painel, seção do
 *    Governo ou janela é aberta, aparece um cartão curto explicando para que
 *    ela serve. "Entendi" fecha; "Desligar dicas" desativa todas.
 * Em Menu · Configurações dá para religar as dicas e rever o tour.
 * Saves antigos já avançados começam com o tour visto e as dicas desligadas.
 * Guardado em state.tutorial.
 * ========================================================================= */
(function(){
    'use strict';
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    const mobile=()=>window.innerWidth<700;

    function T(){
        if(!state)return null;
        if(!state.tutorial||typeof state.tutorial!=='object'){
            // Partida nova (Despertar no início) recebe o guia; saves avançados não.
            const pr=state.prologue,fresh=!!(pr&&pr.active&&!Object.keys(pr.done||{}).length)&&!(state.matriarchs||[]).length;
            state.tutorial={tour:fresh?'pending':'done',off:!fresh,seen:{}};
        }
        const t=state.tutorial;t.seen=t.seen&&typeof t.seen==='object'?t.seen:{};return t;
    }

    // ------------------------------------------------------------ tour inicial
    const TOUR=[
        {title:'Bem-vinda ao Gempire',text:'Você é a Primeira Diamante. A partir de um planeta natal, você forma Gems, ergue estruturas, cria outras Diamantes e expande o império pela galáxia.<br><br>Não há linha de chegada: o Gempire é um sandbox. Governe do seu jeito e busque a perfeição do império.'},
        {sel:'#top-bar .res-group',title:'Recursos do império',text:'<b>MAT</b> são os minerais (construir, naves, armas). <b>TEC</b> é a tecnologia (pesquisas e projetos). <b>ORD</b> é a Ordem imperial: abaixo de 50% surgem dissidência e rebeldes. <b>ADM</b> mostra colônias em uso / capacidade: cada Diamante a mais amplia o limite.<br>As pedras coloridas são a essência de cada Diamante.',mobileText:'<br><i>No celular, os recursos aparecem no painel, no cartão do planeta.</i>'},
        {selAll:['#hud-perfection','#hud-perfection-m'],title:'Perfeição Imperial',text:'O termômetro do império, de 0 a 100%. Mede seis pilares: Ordem, Corte, Prosperidade, Expansão, Sociedade e Poder. Sobe quando você governa bem e cai com crises.<br>Toque para ver os pilares e o que mais afasta o império da perfeição. Mantida acima de 90%, abre uma <b>Era de Ouro</b>.'},
        {sel:'#time-ctrl',title:'O tempo',text:'O tempo corre sozinho. Toque em ❚❚ (ou aperte Espaço) para pausar e pensar com calma. A barra mostra o Éon atual; tocar nela abre o calendário e a Crônica.'},
        {sel:'#top-bar .nav-group',selAll:['#nav-throne','#nav-governance','#nav-starmap','#nav-colony'],title:'As quatro telas',text:'<b>1. Trono</b>: o seu planeta visto do espaço. <b>2. Governo</b>: Corte, Ordem Pública, aristocracia, xenobiologia, desastres e guerra. <b>3. Mapa Estelar</b>: a galáxia, para explorar e colonizar. <b>4. Crosta</b>: a superfície do planeta ativo, com veios e extração.'},
        {sel:'#right-drawer .drawer-tabs',open:'drawer',title:'O painel',text:'Aqui fica o dia a dia: <b>Visão geral</b> (objetivos e alertas), <b>Estruturas</b> (construir e operar), <b>Gems</b> (censo e fichas), <b>Dinastia</b> (Diamantes e essência), <b>Mapa</b> e <b>Crônicas</b>. O botão 🗂️ Painel no topo mostra ou esconde.'},
        {sel:'#tab-context',open:'drawer',tab:'context',title:'Seus primeiros objetivos',text:'Na Visão geral fica o <b>Despertar</b>: uma lista curta de objetivos para pôr o planeta natal de pé (Câmara de Essência, Injetor, primeiras Gems, Extrator). Cada um rende minerais e essência. Os botões levam direto à estrutura.'},
        {sel:'#top-bar .action-group',title:'Atalhos',text:'👑 <b>Dinastia & Forja</b>: forjar novas Diamantes. 📖 <b>Códice</b>: o guia completo de Gems, estruturas e regras. 🔬 <b>Tecnologia & Logística</b>. 🔊 liga ou desliga o som. ☰ <b>Menu</b>: salvar, carregar e configurações.'},
        {sel:'#gameCanvas',title:'O planeta natal',text:'Arraste para girar o planeta. Gems trabalham na superfície, desastres aparecem no globo e, com o tempo, você verá a marca do império se espalhar.'},
        {title:'Pronto para governar',text:'Comece pelos objetivos do Despertar na Visão geral. Na primeira vez que você abrir cada tela ou janela, uma dica curta explica para que ela serve.<br><br>Dicas e o tour podem ser religados em Menu · Configurações.',last:true}
    ];
    let tour=null; // {i, speed}
    function els(){
        let ov=document.getElementById('guide-layer');
        if(!ov){ov=document.createElement('div');ov.id='guide-layer';ov.innerHTML='<div class="guide-block"></div><div class="guide-spot"></div><div class="guide-card" role="dialog" aria-live="polite"></div>';document.body.appendChild(ov);
            ov.querySelector('.guide-block').addEventListener('click',e=>{e.stopPropagation();});}
        return {ov,spot:ov.querySelector('.guide-spot'),card:ov.querySelector('.guide-card')};
    }
    function rectOf(step){
        const list=(step.selAll||[step.sel]).map(s=>s&&document.querySelector(s)).filter(e=>e&&e.offsetParent!==null&&e.getBoundingClientRect().width>0);
        if(!list.length)return null;
        let r=null;list.forEach(e=>{const b=e.getBoundingClientRect();r=r?{left:Math.min(r.left,b.left),top:Math.min(r.top,b.top),right:Math.max(r.right,b.right),bottom:Math.max(r.bottom,b.bottom)}:{left:b.left,top:b.top,right:b.right,bottom:b.bottom};});
        const W=window.innerWidth,H=window.innerHeight;r={left:Math.max(4,r.left),top:Math.max(4,r.top),right:Math.min(W-4,r.right),bottom:Math.min(H-4,r.bottom)};
        return r;
    }
    function place(){
        if(!tour)return;const step=TOUR[tour.i],{spot,card}=els(),r=rectOf(step),W=window.innerWidth,H=window.innerHeight,pad=6;
        if(r){
            // O canvas ocupa quase a tela: destaca só o centro, onde está o planeta.
            let R=r;if(step.sel==='#gameCanvas'){const cx=(r.left+r.right)/2,cy=(r.top+r.bottom)/2,s=Math.min(r.right-r.left,r.bottom-r.top)*.32;R={left:cx-s,right:cx+s,top:cy-s,bottom:cy+s};}
            spot.style.cssText='display:block;left:'+(R.left-pad)+'px;top:'+(R.top-pad)+'px;width:'+(R.right-R.left+pad*2)+'px;height:'+(R.bottom-R.top+pad*2)+'px;'+(step.sel==='#gameCanvas'?'border-radius:50%;':'');
            const cw=Math.min(380,W-24);card.style.width=cw+'px';card.style.transform='none';
            const below=R.bottom+pad+14,ch=card.offsetHeight||220;
            let top=below+ch<H-8?below:Math.max(8,R.top-pad-14-ch);
            if(step.sel==='#gameCanvas')top=Math.max(8,Math.min(H-ch-8,R.bottom+pad+14));
            if(top+ch>H-8)top=Math.max(8,H-ch-8);
            let left=Math.min(W-cw-12,Math.max(12,(R.left+R.right)/2-cw/2));
            card.style.left=left+'px';card.style.top=top+'px';
        }else{
            spot.style.cssText='display:block;left:50%;top:50%;width:0;height:0;';
            const cw=Math.min(440,W-24);card.style.width=cw+'px';card.style.left=(W-cw)/2+'px';card.style.top=Math.max(12,(H-(card.offsetHeight||260))/2)+'px';
        }
    }
    function showStep(){
        const step=TOUR[tour.i],{card}=els();
        try{if(step.open==='drawer'&&typeof toggleDrawer==='function'){const d=document.getElementById('right-drawer');if(d&&d.classList.contains('closed'))toggleDrawer(true);}
            if(step.tab&&typeof switchDrawerTab==='function'&&state.drawerTab!==step.tab)switchDrawerTab(step.tab);}catch(e){}
        card.innerHTML='<div class="guide-step">'+(tour.i+1)+' / '+TOUR.length+'</div><h3>'+esc(step.title)+'</h3><p>'+step.text+(mobile()&&step.mobileText?step.mobileText:'')+'</p>'+
            '<div class="guide-actions">'+(step.last?'':'<button class="btn guide-skip" onclick="GempireGuide.skip()">Pular tutorial</button>')+'<span></span>'+
            (tour.i>0?'<button class="btn" onclick="GempireGuide.prev()">Voltar</button>':'')+'<button class="btn btn-emerald" onclick="GempireGuide.next()">'+(step.last?'Começar':'Próximo')+'</button></div>';
        place();requestAnimationFrame(place);setTimeout(place,250);
    }
    function startTour(){
        const t=T();if(!t||tour)return;
        tour={i:0,speed:typeof getTimeSpeed==='function'?getTimeSpeed():1};
        try{if(typeof switchScreen==='function'&&state.currentScreen!=='throne')switchScreen('throne');if(typeof setTimeSpeed==='function')setTimeSpeed(0);}catch(e){}
        hideTip();els().ov.classList.add('on');document.body.classList.add('guide-on');showStep();
    }
    function endTour(skipped){
        const t=T();if(t){t.tour='done';if(skipped)t.off=true;}
        const sp=tour&&tour.speed;tour=null;
        const ov=document.getElementById('guide-layer');if(ov)ov.classList.remove('on');document.body.classList.remove('guide-on');
        try{if(sp>0&&typeof setTimeSpeed==='function')setTimeSpeed(sp);}catch(e){}
        if(skipped&&typeof setStatusTicker==='function')setStatusTicker('Tutorial pulado. Dicas e tour podem ser religados em Menu · Configurações.');
    }
    function next(){if(!tour)return;if(tour.i>=TOUR.length-1){endTour(false);return;}tour.i++;showStep();}
    function prev(){if(!tour||tour.i===0)return;tour.i--;showStep();}
    function skip(){endTour(true);}
    window.addEventListener('resize',()=>{if(tour)place();});
    document.addEventListener('keydown',e=>{if(!tour)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();skip();}else if(e.key==='ArrowRight'||e.key==='Enter'){e.preventDefault();e.stopPropagation();next();}else if(e.key==='ArrowLeft'){e.preventDefault();e.stopPropagation();prev();}else if(e.key===' '){e.preventDefault();e.stopPropagation();}},true);

    // ------------------------------------------------------------ dicas de janela
    const TIPS={
        'screen:governance':['🏛 Governo Imperial','Cada aba é um ramo do governo: o <b>Conselho</b> com decisões do império, a <b>Corte</b> das Diamantes, a <b>Ordem Pública</b> e a resistência, a <b>Aristocracia</b>, a <b>Xenobiologia</b>, os <b>Desastres</b> e, quando houver, a <b>Guerra</b>. Abas novas surgem quando você tem as Gems certas (Pérola, Hessonita, Demantoide…).'],
        'screen:starmap':['🌌 Mapa Estelar','A galáxia inteira. Arraste para mover, use a roda ou a pinça para dar zoom e toque num sistema para ver os planetas. Para colonizar: reconhecimento do Olho Vermelho, preparação da Água-marinha e uma vaga de ADM.'],
        'screen:colony':['⛏ Crosta','A superfície do planeta ativo: veios minerais, extração e a saúde da crosta e do núcleo. Extrair demais esgota o planeta e pode trazer terremotos.'],
        'gov:council':['⚖ Conselho','Propostas e decisões do império, que as Diamantes votam e discutem. As escolhas mudam ordem, produção e a relação com a Corte.'],
        'gov:court':['👑 Corte','As Diamantes que você forjou: personalidade, lealdade e autonomia. Atenda pedidos, dê audiências, delegue missões e medie disputas. Diamantes insatisfeitas agem sozinhas e, no limite, se rebelam.'],
        'gov:order':['🛡 Ordem Pública','Dissidência, resistência rebelde e como contê-la: contenção, negociação, anistia ou força. Se a resistência cresce demais, vira guerra civil.'],
        'gov:aristocracy':['💃 Aristocracia','As Gems nobres, cada uma com nome, temperamento e uma Diamante patrona. Honre, repreenda, dê cargos, organize bailes ou leve a julgamento no Tribunal das Zircônias.'],
        'gov:xeno':['🧬 Xenobiologia','As espécies orgânicas dos planetas. A extração destrói habitats; reservas protegem espécies ao custo de parte da produção. Algumas espécies ajudam, outras atacam Gems.'],
        'gov:disasters':['🌋 Desastres','Risco de meteoros, terremotos, erupções, tsunamis e tempestades solares em cada colônia, e o que protege: Torres de Defesa, Gerador de Escudo e Obsidianas.'],
        'gov:war':['⚔ Guerra','A frente de batalha: postura, quem comanda (uma Diamante ou uma general Hessonita), reforços, frota, fusões e golpes de cinese. A guerra termina quando a frente chega a 100% ou a 0%.'],
        'gov:pearl':['🦪 Pérola','A Pérola da Suprema transmite ordens às Gems de comando, faz relatórios do império e discursos às colônias.'],
        'gov:hessonite':['🎖 Hessonita','O comando militar: exércitos, batalhões e patrulhas de Quartzos.'],
        'gov:demantoid':['🧪 Demantoide','A gestão dos Injetores: o que cada um forma e em que ordem.'],
        'gov:morganite':['🏛 Morganita','O escritório de arquitetura: projetos e palácios.'],
        'gov:aquamarine':['💧 Água-marinha','A preparação e a terraformação de planetas para a colonização.'],
        'tab:structures':['🏗 Estruturas','Construa e opere as estruturas do planeta ativo. Cada uma precisa das Gems certas para funcionar: toque numa estrutura para ver vagas, custos e efeitos.'],
        'tab:gems':['💎 Gems','O censo do planeta, as funções de cada casta e a ficha de cada Gem (rank, atributos, temperamento, corte). Gems livres podem ser distribuídas sozinhas (veja Configurações).'],
        'tab:dynasty':['👑 Dinastia','A Primeira Diamante e as outras Diamantes: essência, Câmaras de banho e a forja de novas Diamantes, que consome parte do núcleo de um planeta.'],
        'tab:map':['🗺 Mapa','Os planetas do sistema, com recursos, vida e o que está colonizado. Toque num planeta para ver o relatório.'],
        'tab:chronicle':['📜 Crônicas','O calendário imperial e a história do seu império, contada evento por evento.'],
        'modal:codex-modal':['📖 Códice','O manual do Gempire: todas as Gems, estruturas e regras. Consulte sempre que algo não estiver claro.'],
        'modal:tech-modal':['🔬 Tecnologia & Logística','Pesquisas que desbloqueiam estruturas e melhorias, e a logística entre colônias.'],
        'perfection':['💎 Perfeição Imperial','Cada pilar mostra uma parte do império. A dica em destaque aponta o que mais afasta da perfeição. É só prestígio: não há linha de chegada.']
    };
    let tipQueue=[],tipShown=null;
    function tip(key){
        const t=T();if(!t||t.off||t.seen[key]||!TIPS[key])return;if(t.tour==='pending')return;
        if(tour)return;
        t.seen[key]=true;
        if(tipShown){if(!tipQueue.includes(key))tipQueue.push(key);return;}
        showTip(key);
    }
    function showTip(key){
        const [title,text]=TIPS[key];let el=document.getElementById('guide-tip');
        if(!el){el=document.createElement('div');el.id='guide-tip';el.className='guide-tip';el.setAttribute('role','status');document.body.appendChild(el);}
        el.innerHTML='<h4>'+esc(title)+'</h4><p>'+text+'</p><div class="guide-actions"><button class="btn guide-skip" onclick="GempireGuide.tipsOff()">Desligar dicas</button><span></span><button class="btn btn-emerald" onclick="GempireGuide.closeTip()">Entendi</button></div>';
        el.classList.add('on');tipShown=key;
    }
    function hideTip(){const el=document.getElementById('guide-tip');if(el)el.classList.remove('on');tipShown=null;}
    function closeTip(){hideTip();const k=tipQueue.shift();if(k)setTimeout(()=>showTip(k),250);}
    function tipsOff(){const t=T();if(t)t.off=true;tipQueue=[];hideTip();if(typeof setStatusTicker==='function')setStatusTicker('Dicas desligadas. Para religar: Menu · Configurações.');}

    function wrap(name,fn){try{const orig=window[name];if(typeof orig!=='function'||orig.__guide)return;const w=function(){const r=orig.apply(this,arguments);try{fn.apply(this,arguments);}catch(e){}return r;};w.__guide=true;Object.keys(orig).forEach(k=>{try{w[k]=orig[k];}catch(e){}});window[name]=w;}catch(e){}}
    function hook(){
        wrap('switchScreen',s=>{if(state.currentScreen&&state.currentScreen!=='throne')tip('screen:'+state.currentScreen);if(state.currentScreen==='governance')tip('gov:'+(state.governanceSection||'council'));});
        wrap('switchGovernanceSection',()=>{if(state.currentScreen==='governance')tip('gov:'+(state.governanceSection||'council'));});
        wrap('switchDrawerTab',id=>{if(id&&id!=='context')tip('tab:'+id);});
        wrap('toggleModal',id=>{const el=document.getElementById(id);if(el&&!el.classList.contains('hidden'))tip('modal:'+id);});
        if(window.GempirePerfection&&!GempirePerfection.open.__guide){const o=GempirePerfection.open;GempirePerfection.open=function(){const r=o.apply(this,arguments);tip('perfection');return r;};GempirePerfection.open.__guide=true;}
    }

    // ------------------------------------------------------------ início
    function ready(){
        if(typeof state==='undefined'||!state||!state.firstGameStarted||window.GEMPIRE_LOADING)return false;
        if(document.getElementById('intro-cutscene')||document.getElementById('forge-cutscene'))return false;
        const menu=document.getElementById('game-menu');if(menu&&!menu.classList.contains('hidden'))return false;
        return !!document.getElementById('top-bar');
    }
    setInterval(()=>{try{hook();if(!ready())return;const t=T();if(t&&t.tour==='pending'&&!tour)startTour();}catch(e){}},1000);

    // ------------------------------------------------------------ configurações
    function settingsHTML(){
        const t=typeof state!=='undefined'&&state?state.tutorial:null;
        return '<div class="menu-option"><div><strong>Dicas de cada janela</strong><small>Um cartão curto explica cada tela e janela na primeira vez que você a abre.</small></div><input type="checkbox" aria-label="Dicas de cada janela" '+(t&&!t.off?'checked':'')+' onchange="GempireGuide.setTips(this.checked)"></div>'+
            '<div class="menu-option"><div><strong>Tutorial</strong><small>Revê o tour guiado pela tela do jogo.</small></div><button type="button" class="btn" onclick="GempireGuide.replay()">Rever tutorial</button></div>';
    }
    function setTips(on){const t=T();if(!t)return;t.off=!on;if(on)t.seen={};}
    function replay(){const t=T();if(!t)return;t.tour='pending';t.off=false;try{if(typeof startGame==='function')startGame();}catch(e){}}

    window.GempireGuide={startTour,next,prev,skip,tip,closeTip,tipsOff,settingsHTML,setTips,replay,TIPS,TOUR,_T:T,active:()=>!!tour};
})();

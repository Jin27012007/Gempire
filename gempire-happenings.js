/* =========================================================================
 * GEMPIRE · Acontecimentos do Império
 *
 * Um grande repertório de Conferências do dia a dia: invenções, duelos,
 * profecias, ruínas antigas, criaturas, boatos, canções, presentes das
 * Diamantes, Gems perdidas, leis propostas, achados no jardim de infância…
 * Cada acontecimento só aparece quando faz sentido (castas presentes, vida
 * orgânica, Diamantes na Corte etc.), tem de 3 a 4 escolhas com efeitos reais
 * e uma reação narrada. Vários têm desdobramentos: a escolha abre um segundo
 * capítulo logo em seguida, às vezes com desfecho incerto.
 * Usa o mesmo cartão de Conferência do jogo (state.activePetition).
 * ========================================================================= */
(function(){
    'use strict';
    const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,Number(v)||0));
    const pick=a=>a[Math.floor(Math.random()*a.length)];
    const chance=p=>Math.random()<p;
    const now=()=>typeof gameNow==='function'?gameNow():Date.now();
    const sup=()=>state.firstDiamond?.name||'Suprema';
    const chron=(t,d,i)=>{if(typeof addChronicle==='function')addChronicle(t,d,i);};
    const census=p=>{try{return getPlanetCensus(p.id)||{};}catch(e){return {};}};
    const has=(p,c,n)=>(Number(census(p)[c])||0)>=(n||1);
    const label=c=>(typeof FOUNDING_GEM_DATA!=='undefined'&&FOUNDING_GEM_DATA[c]?.label)||c;
    const econ=p=>p.id===(state.activeColonyPlanetId||'homeworld')?state:ensurePlanetEconomy(p,false);
    const minerals=(p,d)=>{const e=econ(p);e.minerals=Math.max(0,(Number(e.minerals)||0)+d);};
    const mineralsOf=p=>Number(econ(p).minerals)||0;
    const tech=d=>{state.tech=Math.max(0,(Number(state.tech)||0)+d);};
    const order=d=>{state.order=clamp((Number(state.order)||0)+d);};
    const dissent=(p,d)=>{p.dissent=clamp((Number(p.dissent)||0)+d);};
    const ideology=d=>{state.ideologyAxis=clamp((Number(state.ideologyAxis)||0)+d,-100,100);};
    const prestige=d=>{if(state.aristocracy)state.aristocracy.prestige=clamp((Number(state.aristocracy.prestige)||0)+d);};
    const loseGems=(p,c,n)=>{const cs=Object.assign({},census(p));const k=Math.min(n,Number(cs[c])||0);if(k>0){cs[c]-=k;setPlanetCensus(p.id,cs);}return k;};
    const addGems=(p,c,n)=>{const cs=Object.assign({},census(p));cs[c]=(Number(cs[c])||0)+n;setPlanetCensus(p.id,cs);};
    const court=()=>(state.matriarchs||[]).filter(m=>m&&m.courtStatus==='court');
    const loyal=(m,d)=>{if(m)m.loyalty=clamp((Number(m.loyalty)||0)+d);};
    const tone=m=>(window.DIAMOND_TONES||{})[m&&m.personalityId]||'grand';
    const colonies=()=>Object.values(PLANETS).filter(p=>p&&p.colonized);
    const hasLife=p=>p.organicLifePresent===true||(Number(p.organicLifePopulation)||0)>0;
    const H=s=>String(s).replace(/[<>&]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;'}[c]));
    const pearlName=()=>pick(['Pérola Azul','Pérola Rosa','Pérola Amarela','Pérola Branca','Pérola Lilás']);
    const quartzName=()=>pick(['Ametista','Jasper','Cornalina','Citrino','Ônix','Olho-de-Tigre','Calcedônia']);

    // Resultado narrado: aparece na notificação, na Crônica e num cartão de desfecho.
    function outcome(tag,text,impact){
        state.lastPetitionResult={tag,text,at:now()};
        if(typeof setStatusTicker==='function')setStatusTicker(text);
        chron(tag,text,impact||'Desfecho');
    }
    // Monta uma Conferência. Cada escolha: {label, run(): texto do desfecho, next?: ()=>conferência seguinte}
    function conf(tag,speaker,text,hint,choices,key){
        return {arcTag:tag,speaker,text,consequenceHint:hint,key:key||tag,happening:true,
            choices:choices.map(c=>({label:c.label,next:c.next||null,action(){const r=c.run?c.run():null;if(r)outcome(tag.replace(/•.*$/,'').trim(),r,c.impact);}}))};
    }
    const via=(p,c)=>label(c)+' • '+p.name;

    // ------------------------------------------------------------ repertório
    // Cada entrada: when(p) diz se cabe no planeta; make(p) devolve a Conferência.
    const POOL=[
    {id:'invention',when:p=>has(p,'peridot'),make(p){const inv=pick([['uma broca que gira sozinha e canta enquanto perfura','perfuração'],['um drone de inspeção do tamanho de um punho','inspeção'],['um tradutor que converte o zumbido dos Injetores em música','acústica'],['um braço mecânico que separa minerais por cor','triagem']]);
        return conf('🔧 Invenção Peridot • '+p.shortName,via(p,'peridot'),'Uma Peridot de '+p.name+' construiu, sem pedir, '+inv[0]+'. Ela diz que aumentaria a eficiência, mas usou peças das reservas e as outras Peridots estão divididas.','Inovação contra disciplina. Financiar pode dar muito certo… ou não.',[
            {label:'🔬 Financiar o protótipo (−80 minerais, resultado incerto)',run(){minerals(p,-80);return 'O protótipo de '+inv[1]+' entrou em testes.';},next:()=>inventionTest(p,inv)},
            {label:'📜 Confiscar e registrar a ideia em seu nome (+25 tecnologia, +4 dissidência local)',run(){tech(25);dissent(p,4);return 'A invenção agora leva o nome da '+sup()+'. A Peridot ficou calada, e as outras notaram.';}},
            {label:'🏅 Elogiar em público, mas proibir usar reservas sem ordem (−3 dissidência local, +2% ordem)',run(){dissent(p,-3);order(2);return 'A Peridot recebeu o elogio, e a regra ficou clara para todas.';}},
            {label:'🗑️ Desmontar: Peridots consertam, não inventam (+4% ordem, +6 dissidência local)',run(){order(4);dissent(p,6);return 'O invento foi desmontado diante das outras Peridots.';}}]);}},
    {id:'duel',when:p=>has(p,'quartz',4),make(p){const a=quartzName(),b=quartzName();
        return conf('⚔️ Desafio entre soldadas • '+p.shortName,'Hessonita • '+p.name,'Uma '+a+' e uma '+(b===a?'outra '+b:b)+' de '+p.name+' discutem há dias sobre qual é a melhor soldada. Agora pediram permissão para resolver em duelo. Metade da guarnição já escolheu um lado.','Força, ordem e o humor das tropas.',[
            {label:'⚔️ Autorizar o duelo diante de todas (risco de uma Gem poofada)',run(){if(chance(.45))loseGems(p,'quartz',1);order(3);dissent(p,-2);return chance(.5)?'A '+a+' venceu com um golpe limpo. As tropas gritaram por uma hora inteira.':'O duelo terminou empatado, as duas exaustas e rindo. O respeito entre elas cresceu.';}},
            {label:'🏆 Transformar em torneio oficial (−40 minerais)',run(){minerals(p,-40);return 'Um torneio foi anunciado em '+p.shortName+'.';},next:()=>tournament(p)},
            {label:'🚫 Proibir: soldadas lutam pelo Império, não entre si (+3% ordem, +3 dissidência local)',run(){order(3);dissent(p,3);return 'O duelo foi proibido. A tensão continua, agora em silêncio.';}},
            {label:'😏 Colocar as duas no mesmo turno até se entenderem',run(){dissent(p,chance(.6)?-4:3);return chance(.6)?'Depois de três turnos juntas, viraram inseparáveis.':'As duas ainda se odeiam, agora com mais motivos.';}}]);}},
    {id:'lostPearl',when:()=>true,make(p){const nm=pearlName(),ms=court();
        return conf('🦪 Pérola sem dona • '+p.shortName,'Guarda do Palácio • '+p.name,'Encontraram uma '+nm+' vagando pelos corredores de '+p.name+'. Ela diz que a dona “foi embora há muito tempo” e não sabe a quem servir agora. Repete ordens antigas em voz baixa.','Uma Pérola sem dona é um presente, um problema ou um mistério.',[
            {label:'👑 Ficar com ela para servir a você (+3 prestígio)',run(){prestige(3);addGems(p,'pearl',1);return 'A '+nm+' fez uma reverência longa. “Minha Diamante.” Parecia aliviada.';}},
            ...(ms.length?[{label:'🎁 Presenteá-la a '+ms[0].name+' (+6 lealdade dela)',run(){loyal(ms[0],6);return ms[0].name+' aceitou a Pérola. '+({harsh:'“Útil. Obrigada.”',gentle:'“Que gentil! Vou cuidar bem dela.”',cerebral:'“Uma assistente a mais. Excelente.”',grand:'“Um acessório à minha altura.”'}[tone(ms[0])]);}}]:[]),
            {label:'🗂️ Perguntar de quem ela era antes',run(){return 'A '+nm+' começou a contar…';},next:()=>pearlPast(p,nm)},
            {label:'🔄 Mandar reiniciar a memória dela (+2% ordem)',run(){order(2);return 'A memória da '+nm+' foi apagada. Ela sorriu, vazia, e foi para o posto que lhe deram.';}}]);}},
    {id:'signal',when:()=>true,make(p){
        return conf('📡 Sinal no céu • '+p.shortName,(has(p,'sapphire')?'Safira Conselheira':'Peridot de vigia')+' • '+p.name,'Toda noite, no mesmo ponto do céu de '+p.name+', aparece um pulso de luz verde que se repete em um padrão. Não é uma estrela. As Gems começam a inventar histórias sobre ele.','Pode ser nada. Pode ser alguém.',[
            {label:'👁 Mandar um Olho Vermelho investigar'+(typeof getAvailableRedEyeCount==='function'&&getAvailableRedEyeCount()>0?'':' (nenhum livre agora: resultado vago)'),run(){const ok=typeof getAvailableRedEyeCount==='function'&&getAvailableRedEyeCount()>0;if(ok){tech(35);return 'O Olho Vermelho achou os restos de um farol antigo de outra era Gem, ainda transmitindo. +35 tecnologia em dados.';}tech(8);return 'Sem sonda livre, só deu para medir o pulso daqui. +8 tecnologia.';}},
            {label:'🔭 Pedir às Safiras que interpretem',run(){const good=chance(.5);if(good){order(3);return 'As Safiras dizem que o pulso anuncia um ciclo próspero. As Gems se acalmaram.';}dissent(p,3);return 'As Safiras viram “algo voltando para casa”. Ninguém gostou da frase.';}},
            {label:'🤫 Proibir comentários sobre o sinal (+2% ordem, +2 dissidência)',run(){order(2);dissent(p,2);return 'O assunto foi proibido. Agora as Gems só falam dele aos sussurros.';}},
            {label:'✨ Declarar que é um sinal da sua própria luz (+5 prestígio, −3 dissidência)',run(){prestige(5);dissent(p,-3);return 'As Gems de '+p.shortName+' acenam para o céu toda noite agora.';}}]);}},
    {id:'ruins',when:p=>p.id!=='homeworld',make(p){
        return conf('🏛 Ruínas antigas • '+p.shortName,via(p,has(p,'bismuth')?'bismuth':'peridot'),'Ao abrir uma nova galeria em '+p.name+', as Gems encontraram ruínas de cristal que não são do seu Império. Há inscrições numa escrita Gem esquecida e um trono vazio, pequeno demais para uma Diamante.','Conhecimento, segredo ou destruição.',[
            {label:'📚 Estudar as inscrições (−60 minerais, +50 tecnologia)',run(){minerals(p,-60);tech(50);return 'As Zircônias e Peridots começaram a traduzir.';},next:()=>ruinsText(p)},
            {label:'🔒 Lacrar a galeria e guardar segredo (+3% ordem)',run(){order(3);return 'A galeria foi lacrada. Quem viu jurou silêncio.';}},
            {label:'⛏️ Demolir e minerar o cristal (+180 minerais, +5 dissidência local)',run(){minerals(p,180);dissent(p,5);return 'As ruínas viraram 180 minerais. Algumas Gems choraram escondido.';}},
            {label:'👑 Transformar em monumento ao seu Império (−90 minerais, +6 prestígio)',run(){minerals(p,-90);prestige(6);return 'O trono antigo agora exibe o seu emblema.';}}]);}},
    {id:'creature',when:p=>hasLife(p),make(p){const cr=pick(['uma criatura de seis patas e pelagem azul','um bando de aves de cristal mole','um réptil enorme que come rochas','uma colônia de insetos luminosos']);
        return conf('🦎 Criatura na mina • '+p.shortName,via(p,has(p,'quartz')?'quartz':'peridot'),'Uma galeria inteira de '+p.name+' parou: '+cr+' se instalou lá dentro e não sai. As Gems não sabem se ela é perigosa ou só curiosa.','A vida orgânica do planeta observa como o Império reage.',[
            {label:'🔬 Capturar para estudo (+30 tecnologia)',run(){tech(30);return 'Capturada sem ferimentos. As Lápis já deram um nome a ela.';}},
            {label:'⚔️ Expulsar à força (+60 minerais da galeria liberada)',run(){minerals(p,60);if(p.organicLifePopulation)p.organicLifePopulation=Math.max(0,Number(p.organicLifePopulation)-1);return 'A galeria foi liberada. A criatura não voltou.';}},
            {label:'🌿 Desviar a mina e deixá-la em paz (−3 dissidência, −40 minerais)',run(){dissent(p,-3);minerals(p,-40);return 'A mina contornou a toca. Algumas Gems passaram a levar pedrinhas de presente para ela.';}},
            {label:'🎪 Mandar para um Zoológico imperial (+3 prestígio)',run(){prestige(3);return 'A criatura virou atração. Diamantes visitantes perguntam por ela.';}}]);}},
    {id:'prophecy',when:p=>has(p,'sapphire')||court().length>0,make(p){const dis=pick(['um tremor que abrirá o chão','uma Gem que vai dizer “não” diante de todas','uma estrela que vai se apagar','uma porta que se abre por dentro']);
        return conf('🔮 Profecia • '+p.shortName,'Safira • '+p.name,'Uma Safira pediu audiência urgente. Ela viu '+dis+'. Diz que o futuro ainda se mexe, mas que “não se mexerá por muito tempo”.','Profecias podem ser ouvidas, testadas ou ignoradas.',[
            {label:'🛡️ Preparar o planeta para o pior (−100 minerais, −5 dissidência)',run(){minerals(p,-100);dissent(p,-5);p.prophecyGuard=now();return 'Reforços, estoques e turnos extras foram organizados.';}},
            {label:'🔍 Pedir mais detalhes',run(){return 'A Safira fechou o olho de novo…';},next:()=>prophecyMore(p,dis)},
            {label:'🙄 Ignorar: futuro não se discute (+2% ordem)',run(){order(2);return 'A Safira se curvou sem dizer nada. Talvez já tivesse visto isso também.';}},
            {label:'🤐 Mandar a Safira guardar silêncio (+3% ordem, +2 dissidência)',run(){order(3);dissent(p,2);return 'A visão não será repetida. Mas já tinha sido ouvida por duas Pérolas.';}}]);}},
    {id:'vein',when:p=>mineralsOf(p)>=0,make(p){const sacred=hasLife(p)?'sob o ninho de uma espécie nativa':pick(['sob um arco de cristal que as Gems chamam de “a Ponte”','sob o primeiro jardim de infância do planeta','sob o lugar onde a colônia foi fundada']);
        return conf('💎 Veio rico • '+p.shortName,via(p,has(p,'peridot')?'peridot':'bismuth'),'Um veio mineral riquíssimo foi encontrado '+sacred+'. Extraí-lo significa destruir o lugar.','Riqueza agora contra significado.',[
            {label:'⛏️ Extrair tudo (+300 minerais, +7 dissidência)',run(){minerals(p,300);dissent(p,7);return 'O veio foi esvaziado em dois turnos. O lugar não existe mais.';}},
            {label:'⚖️ Extração cuidadosa (+140 minerais, +2 dissidência)',run(){minerals(p,140);dissent(p,2);return 'As Bismutos trabalharam por baixo, sem tocar a superfície. Metade do veio ficou.';}},
            {label:'🌿 Preservar (−5 dissidência, +3% ordem)',run(){dissent(p,-5);order(3);return 'O lugar foi preservado. As Gems de '+p.shortName+' notaram.';}}]);}},
    {id:'caste',when:p=>has(p,'quartz',2)||has(p,'ruby',2),make(p){const c=has(p,'quartz',2)?'quartz':'ruby',want=pick(['cuidar do jardim de cristais','aprender a projetar estruturas com as Peridots','tocar música para as outras no fim do turno','pintar os muros do quartel']);
        return conf('🎭 Uma Gem quer ser outra coisa • '+p.shortName,via(p,c),'Uma '+label(c)+' de '+p.name+' pediu, com a voz trêmula, permissão para '+want+'. Ela diz que lutar “não é o que ela é”. Ninguém nunca pediu isso antes.','Toda Gem é feita para um propósito. Ou será que não?',[
            {label:'🌱 Permitir, como exceção (−6 dissidência, −3% ordem, −1 '+label(c)+' no posto)',run(){dissent(p,-6);order(-3);ideology(4);return 'Ela começou a '+want+'. Três outras Gems já perguntaram se podem também.';}},
            {label:'⏳ Permitir só fora do turno (−2 dissidência)',run(){dissent(p,-2);return 'Ela aceitou. Nas horas livres, '+want.replace(/^\w+/,m=>m)+' com cuidado.';}},
            {label:'📜 Negar: cada Gem tem seu lugar (+4% ordem, +4 dissidência)',run(){order(4);dissent(p,4);ideology(-3);return 'O pedido foi negado. Ela voltou ao posto em silêncio.';}},
            {label:'🔍 Mandar avaliar se é uma off-color',run(){if(chance(.3)){order(2);return 'A avaliação encontrou um pequeno desvio de corte. Ela foi registrada como off-color.';}dissent(p,3);return 'Nenhum defeito. Ela só queria outra coisa. A avaliação a humilhou diante das colegas.';}}]);}},
    {id:'rumor',when:()=>court().length>0,make(p){const m=pick(court()),r=Math.round(Number(m.loyalty)||0);
        return conf('🗣 Boato na Corte • '+m.name,pearlName()+' • Salão do Trono','Corre pelos corredores que '+m.name+' andou conversando demais com Gems de fora da Corte e comentou que “o trono ficaria melhor com outra luz”. Ninguém sabe quem começou o boato.','Investigar pode irritar uma inocente; ignorar pode deixar uma traição crescer.',[
            {label:'🕵 Investigar discretamente com as Pérolas',run(){return r>=55?'As Pérolas não acharam nada: o boato foi inventado. Talvez por alguém que queria ver você desconfiar de '+m.name+'.':'As Pérolas confirmaram: '+m.name+' anda insatisfeita (lealdade '+r+'%). Ninguém conspira ainda, mas a semente está lá.';}},
            {label:'🗨 Confrontá-la diante da Corte (+4 obediência dela, −8 lealdade)',run(){m.obedience=clamp((Number(m.obedience)||0)+4);loyal(m,-8);return m.name+' negou tudo, furiosa. A Corte inteira assistiu.';}},
            {label:'🤝 Convidá-la para conversar a sós (+4 lealdade)',run(){loyal(m,4);return m.name+' estranhou o convite, mas a conversa foi boa. O boato perdeu força.';}},
            {label:'🔥 Punir quem espalhou o boato (+3% ordem)',run(){order(3);loyal(m,2);return 'Uma Pérola fofoqueira foi afastada do salão. '+m.name+' apreciou o gesto.';}}]);}},
    {id:'song',when:p=>has(p,'pearl')||has(p,'lapis'),make(p){
        return conf('🎶 Uma canção sobre você • '+p.shortName,via(p,has(p,'pearl')?'pearl':'lapis'),'As Gems de '+p.name+' compuseram uma canção sobre a '+sup()+'. A melodia é linda, mas um dos versos diz que sua luz “queima quem chega perto demais”. Já está sendo cantada nos turnos.','Arte, propaganda ou ofensa?',[
            {label:'🎺 Torná-la o hino oficial, como está (+6 prestígio, +2 dissidência)',run(){prestige(6);dissent(p,2);return 'O hino agora ecoa nos Injetores. O verso polêmico virou o mais cantado.';}},
            {label:'✏️ Pedir para trocar o verso (+3% ordem)',run(){order(3);return 'O verso agora diz que sua luz “aquece quem chega perto”. Menos verdade, mais paz.';}},
            {label:'🚫 Proibir a canção (+3% ordem, +6 dissidência)',run(){order(3);dissent(p,6);return 'A canção foi proibida. Agora as Gems só assobiam a melodia, olhando para você.';}},
            {label:'😌 Rir e cantar o verso você mesma (−6 dissidência, −2% ordem)',run(){dissent(p,-6);order(-2);prestige(2);return 'Ninguém esperava. As Gems de '+p.shortName+' ainda falam disso.';}}]);}},
    {id:'gift',when:()=>court().length>0,make(p){const m=pick(court()),g=pick(['uma coroa de cristal que muda de cor com o humor','uma Pérola que canta só para você','um jardim inteiro plantado em um asteroide','um mapa estelar gravado em diamante bruto']);
        return conf('🎁 Presente de '+m.name,'Pérola de '+m.name+' • Salão do Trono',m.name+' enviou '+g+' à '+sup()+'. '+({harsh:'O bilhete diz só: “Para quem merece.”',gentle:'O bilhete diz: “Só para lembrar que eu gosto de você.”',cerebral:'O bilhete traz um cálculo de quanto custou. Ela parece orgulhosa.',grand:'O bilhete diz: “Algo à altura de nós duas.”'}[tone(m)]),'Toda resposta a um presente é lida pela Corte inteira.',[
            {label:'💖 Agradecer pessoalmente (+6 lealdade)',run(){loyal(m,6);return m.name+' ficou visivelmente feliz.';}},
            {label:'👑 Exibir o presente no salão (+4 lealdade, +3 prestígio)',run(){loyal(m,4);prestige(3);return 'O presente de '+m.name+' agora fica ao lado do trono. As outras Diamantes notaram.';}},
            {label:'🎁 Repassar a outra Diamante (−8 lealdade, +3 da outra)',run(){loyal(m,-8);const o=court().find(x=>x!==m);if(o)loyal(o,3);return m.name+' descobriu. Não disse nada, mas não esqueceu.';}},
            {label:'🙅 Recusar com educação (+2 obediência, −4 lealdade)',run(){m.obedience=clamp((Number(m.obedience)||0)+2);loyal(m,-4);return m.name+' entendeu o recado: presentes não compram favores.';}}]);}},
    {id:'shard',when:()=>true,make(p){
        return conf('💔 Gem rachada enterrada • '+p.shortName,via(p,has(p,'bismuth')?'bismuth':'peridot'),'Escavando em '+p.name+', encontraram uma gema rachada, muito antiga, enterrada fundo. Ela pulsa fraca. Não é de nenhuma casta conhecida no Império.','Curar, guardar ou descartar uma Gem desconhecida.',[
            {label:'💧 Tentar curá-la (−120 minerais)',run(){minerals(p,-120);return 'A rachadura começou a se fechar…';},next:()=>shardWakes(p)},
            {label:'🫧 Embolhar e guardar no cofre (+2% ordem)',run(){order(2);return 'A gema desconhecida foi embolhada e guardada. Às vezes ela pulsa mais forte quando você passa.';}},
            {label:'🔬 Entregar às Peridots para estudo (+40 tecnologia)',run(){tech(40);return 'As Peridots descobriram que o corte dela usa uma técnica perdida. +40 tecnologia.';}},
            {label:'💥 Estilhaçar: desconhecida é perigosa (+3% ordem, +3 dissidência)',run(){order(3);dissent(p,3);return 'A gema foi estilhaçada. A Bismuto que a encontrou não falou mais nada naquele turno.';}}]);}},
    {id:'theft',when:p=>mineralsOf(p)>120,make(p){const n=Math.min(Math.floor(mineralsOf(p)*.1),150);
        return conf('🕳 Minerais sumindo • '+p.shortName,'Ágata da guarnição • '+p.name,'Há três turnos somem minerais do depósito de '+p.name+'. Hoje foram '+n+'. Não há sinal de arrombamento.','Achar a culpada pode ser fácil… ou revelar algo maior.',[
            {label:'🕵 Investigar a fundo (−20 minerais em vigílias)',run(){minerals(p,-20);return 'A investigação começou.';},next:()=>theftFound(p,n)},
            {label:'🛡 Dobrar a guarda e esquecer o resto (+2% ordem)',run(){order(2);return 'Os sumiços pararam. Ninguém sabe quem era.';}},
            {label:'📢 Punir o turno inteiro do depósito (+5% ordem, +6 dissidência)',run(){order(5);dissent(p,6);return 'O turno inteiro foi punido. Se a culpada estava entre elas, agora odeia você em boa companhia.';}}]);}},
    {id:'law',when:()=>true,make(p){const L=pick([
            {t:'um dia de descanso a cada ciclo para todas as castas',yes:()=>{colonies().forEach(q=>dissent(q,-4));order(-2);},y:'Descanso por ciclo, para todas. A produção caiu um pouco; os sorrisos subiram.'},
            {t:'que nenhuma Gem seja estilhaçada sem julgamento',yes:()=>{colonies().forEach(q=>dissent(q,-3));ideology(5);},y:'Ninguém mais será estilhaçada sem julgamento. As castas baixas comemoraram em silêncio.'},
            {t:'que Pérolas possam escolher a quem servir',yes:()=>{colonies().forEach(q=>dissent(q,-2));order(-3);ideology(6);},y:'As Pérolas agora escolhem. Algumas Diamantes ficaram sem Pérola por uma semana.'},
            {t:'toque de recolher para castas baixas fora do turno',yes:()=>{order(6);colonies().forEach(q=>dissent(q,4));ideology(-5);},y:'Toque de recolher instalado. Os corredores ficaram silenciosos demais.'}]);
        return conf('📜 Proposta de lei','Zircônia Defensora • Tribunal','A Zircônia mais antiga do Tribunal apresentou uma proposta: '+L.t+'. Ela leu o texto inteiro, com notas de rodapé, e agora espera.','Leis mudam o Império inteiro.',[
            {label:'✅ Aprovar a lei',run(){L.yes();return L.y;},impact:'Nova lei'},
            {label:'✏️ Aprovar com emendas (meio efeito, +2% ordem)',run(){order(2);colonies().forEach(q=>dissent(q,-1));return 'A lei passou com emendas. A Zircônia anotou cada uma, com cara de quem não gostou.';}},
            {label:'❌ Rejeitar',run(){order(1);return 'Lei rejeitada. A Zircônia guardou o texto “para tempos melhores”.';}}]);}},
    {id:'mural',when:p=>has(p,'bismuth'),make(p){
        return conf('🖼 O mural da '+sup()+' • '+p.shortName,via(p,'bismuth'),'As Bismutos de '+p.name+' vão esculpir um mural gigante da '+sup()+' na entrada da colônia. Elas querem saber: como você quer ser lembrada?','O mural ficará por milênios. As Gems vão olhar para ele todos os dias.',[
            {label:'⚔️ Como conquistadora, de espada erguida (+5% ordem, −4 eixo ideológico)',run(){order(5);ideology(-4);minerals(p,-50);return 'O mural mostra você esmagando estrelas. As soldadas batem continência ao passar.';}},
            {label:'🌸 Como protetora, de mãos abertas (−5 dissidência, +4 eixo ideológico)',run(){dissent(p,-5);ideology(4);minerals(p,-50);return 'O mural mostra você abrigando as Gems. Algumas deixam flores de cristal ali.';}},
            {label:'🌑 De costas, olhando para as estrelas (+4 prestígio)',run(){prestige(4);minerals(p,-50);return 'Ninguém vê o seu rosto no mural. Isso deixa as Gems curiosas. E um pouco nervosas.';}},
            {label:'🙅 Nada de mural: trabalhem (+40 minerais poupados, +2 dissidência)',run(){dissent(p,2);return 'As Bismutos guardaram as ferramentas, decepcionadas.';}}]);}},
    {id:'earlyGem',when:p=>(Number(econ(p).structures?.injector)||0)>0||has(p,'peridot'),make(p){const c=pick(['quartz','peridot','ruby','lapis']);
        return conf('🌱 Gem precoce • '+p.shortName,'Peridot do jardim de infância • '+p.name,'Uma '+label(c)+' emergiu antes do tempo em '+p.name+'. Ela é pequena, curiosa e faz perguntas sem parar. Fisicamente está dentro do padrão… quase.','Uma pequena falha pode virar uma grande história.',[
            {label:'🤲 Aceitá-la como está (+1 '+label(c)+', −2 dissidência)',run(){addGems(p,c,1);dissent(p,-2);return 'A pequena '+label(c)+' foi aceita. Agora ela segue as veteranas por toda parte.';}},
            {label:'👑 Trazê-la para o Palácio como aprendiz (+2 prestígio)',run(){prestige(2);return 'A pequena '+label(c)+' agora faz perguntas no Palácio. Algumas são difíceis de responder.';}},
            {label:'♻️ Reabsorver: o padrão é o padrão (+3% ordem, +3 dissidência)',run(){order(3);dissent(p,3);return 'Ela foi reabsorvida. A Peridot que a encontrou pediu para trocar de setor.';}}]);}},
    {id:'renameColony',when:p=>p.id!=='homeworld',make(p){const names=[pick(['Nova Aurora','Brilho Eterno','Coroa do Sul','Facetada','Luminária']),pick(['Vigília','Refúgio','Forja Alta','Lua de Cristal','Esplendor']),(sup().split(' ')[0]||'Suprema')+'ia'];
        return conf('🏷 Um novo nome • '+p.shortName,'Conselho local • '+p.name,'As Gems de '+p.name+' pedem um nome próprio para o mundo delas. Prepararam três sugestões e esperam a sua escolha.','O nome muda em todo o Império.',[
            ...names.map(n=>({label:'✨ “'+n+'”',run(){const old=p.shortName;p.shortName=n;dissent(p,-4);return old+' agora se chama '+n+'. As Gems fizeram festa.';}})),
            {label:'🙅 Manter o nome atual (+2% ordem)',run(){order(2);dissent(p,2);return 'O nome ficou. As sugestões foram guardadas numa gaveta.';}}]);}},
    {id:'pet',when:p=>hasLife(p)&&(has(p,'quartz')||has(p,'peridot')),make(p){const c=has(p,'quartz')?'quartz':'peridot';
        return conf('🐾 Um bichinho • '+p.shortName,via(p,c),'Uma '+label(c)+' de '+p.name+' anda sendo seguida por um animalzinho nativo. Ela pede permissão para ficar com ele. Diz que ele “não atrapalha”. Ele já atrapalhou três vezes hoje.','Pequenas permissões, grande efeito no humor.',[
            {label:'💚 Permitir (−4 dissidência)',run(){dissent(p,-4);return 'O bichinho ganhou um nome e uma plaquinha de cristal.';}},
            {label:'📜 Permitir, mas só fora do turno (−2 dissidência)',run(){dissent(p,-2);return 'O bichinho agora espera do lado de fora, todos os turnos.';}},
            {label:'🚫 Negar (+2% ordem, +3 dissidência)',run(){order(2);dissent(p,3);return 'O bichinho foi levado para longe. Ela não reclamou. Não em voz alta.';}}]);}},
    {id:'starFlare',when:()=>true,make(p){
        return conf('☀ A estrela moribunda','Safira Conselheira • Homeworld','A estrela de '+(typeof getHomeworldName==='function'?getHomeworldName():'Homeworld')+' teve uma erupção maior do que o normal. Foi bonito. Também foi um aviso: ela está mais perto do fim do que pensávamos.','O destino do mundo natal.',[
            {label:'🔭 Estudar a estrela a fundo (+45 tecnologia)',run(){tech(45);return 'Os dados mostram que ainda há tempo. Mas não muito.';}},
            {label:'🚀 Acelerar a expansão para outros mundos (+3% ordem, −60 minerais)',run(){order(3);minerals(PLANETS.homeworld,-60);return 'O Império passou a tratar a expansão como sobrevivência.';}},
            {label:'🤫 Esconder a notícia das castas baixas (+2% ordem)',run(){order(2);return 'Só a Corte sabe. Por enquanto.';}},
            {label:'🕯 Fazer uma vigília pela estrela (−4 dissidência em todo o Império)',run(){colonies().forEach(q=>dissent(q,-2));prestige(2);return 'Todas as Gems olharam para a mesma estrela, ao mesmo tempo. Foi um momento raro.';}}]);}},
    {id:'blueprint',when:p=>has(p,'bismuth')||has(p,'peridot'),make(p){
        return conf('📐 Projeto proibido • '+p.shortName,via(p,has(p,'bismuth')?'bismuth':'peridot'),'Uma Gem achou, escondido nos arquivos, o projeto de uma arma capaz de estilhaçar com um só golpe. Ninguém sabe quem o desenhou. Ela trouxe direto para você, tremendo.','Poder terrível, nas mãos de quem?',[
            {label:'🔥 Destruir o projeto (−3 dissidência, +2 confiança das castas)',run(){dissent(p,-3);return 'O projeto queimou diante dela. Ela suspirou de alívio.';}},
            {label:'🗝 Guardar no cofre da '+sup()+' (+20 tecnologia)',run(){tech(20);return 'Guardado. Só você sabe onde.';}},
            {label:'⚔️ Entregar ao exército (+6% ordem, +5 dissidência)',run(){order(6);dissent(p,5);ideology(-4);return 'O exército começou a forja. As notícias correram, e o medo também.';}},
            {label:'🔍 Descobrir quem desenhou',run(){return 'As Pérolas começaram a rastrear a autoria…';},next:()=>blueprintAuthor(p)}]);}},
    {id:'festival',when:()=>true,make(p){
        return conf('🎉 Festa da Fundação • '+p.shortName,'Morganita • '+p.name,'Faz exatamente um ciclo longo que '+p.name+' foi fundada. As Gems querem uma festa: luzes nos Injetores, música das Pérolas e uma dança das Rubis.','Celebrar custa caro; não celebrar também.',[
            {label:'🎆 Festa grandiosa (−150 minerais, −10 dissidência, +4 prestígio)',run(){minerals(p,-150);dissent(p,-10);prestige(4);return 'A festa durou um turno inteiro. Até as Peridots dançaram.';}},
            {label:'🎈 Festa simples (−50 minerais, −5 dissidência)',run(){minerals(p,-50);dissent(p,-5);return 'Uma festa modesta, mas sincera.';}},
            {label:'👑 Aparecer pessoalmente (−5 dissidência, +5% ordem)',run(){dissent(p,-5);order(5);return 'A '+sup()+' apareceu na festa. Ninguém sabia se podia continuar dançando. Depois, todas dançaram.';}},
            {label:'⛏️ Trabalho não para (+80 minerais, +6 dissidência)',run(){minerals(p,80);dissent(p,6);return 'Não houve festa. Houve produção.';}}]);}},
    {id:'rubyFusion',when:p=>has(p,'ruby',2),make(p){
        return conf('💥 Fusão que não se desfaz • '+p.shortName,'Ágata • '+p.name,'Duas Rubis se fundiram num treino, como a lei permite. Mas faz três turnos que a fusão se recusa a se separar. Ela diz que gosta de existir.','A lei permite a fusão, não diz por quanto tempo.',[
            {label:'📜 Ordenar a separação imediata (+3% ordem, +3 dissidência)',run(){order(3);dissent(p,3);return 'A fusão se desfez. As duas Rubis evitam se olhar desde então.';}},
            {label:'🛡 Fazer da fusão capitã da guarda (+4% ordem, −2 dissidência)',run(){order(4);dissent(p,-2);return 'A fusão agora comanda a guarda de '+p.shortName+'. Leva o cargo muito a sério.';}},
            {label:'💞 Deixar como está (−5 dissidência, −3% ordem)',run(){dissent(p,-5);order(-3);return 'A fusão continua existindo. Ela mandou um bilhete de agradecimento, com erros de ortografia.';}}]);}},
    {id:'lapisWater',when:p=>has(p,'lapis'),make(p){
        return conf('🌊 Esculturas de água • '+p.shortName,via(p,'lapis'),'As Lápis-Lazúli de '+p.name+' querem erguer esculturas de água suspensas sobre a colônia. Dizem que as Gems trabalham melhor olhando para algo bonito. As Peridots dizem que isso vai pingar nos circuitos.','Beleza contra pragmatismo.',[
            {label:'💧 Aprovar (−70 minerais, −6 dissidência)',run(){minerals(p,-70);dissent(p,-6);return 'As esculturas flutuam sobre '+p.shortName+'. Pingam um pouco nos circuitos.';}},
            {label:'🧰 Aprovar longe dos circuitos (−90 minerais, −4 dissidência)',run(){minerals(p,-90);dissent(p,-4);return 'Esculturas instaladas na borda da colônia. Lápis e Peridots fizeram as pazes.';}},
            {label:'🚫 Negar (+2 dissidência)',run(){dissent(p,2);return 'As Lápis aceitaram. A água ficou parada nos reservatórios, sem forma.';}}]);}},
    {id:'bubbleEscape',when:()=>true,make(p){
        return conf('🫧 Bolha rompida • '+p.shortName,'Guarda do cofre • '+p.name,'Uma bolha antiga do cofre de '+p.name+' estourou sozinha. A Gem lá dentro, presa há eras, está no corredor, confusa, perguntando por uma Diamante que ninguém mais conhece.','Ela não sabe que o mundo mudou.',[
            {label:'🗨 Conversar com ela',run(){return 'Você se aproximou. Ela se ajoelhou, por reflexo…';},next:()=>bubbleTalk(p)},
            {label:'🫧 Embolhar de novo (+2% ordem)',run(){order(2);return 'Ela voltou à bolha antes de entender onde estava.';}},
            {label:'🏠 Dar a ela um posto na colônia (+1 Gem, −2 dissidência)',run(){addGems(p,'quartz',1);dissent(p,-2);return 'Ela aceitou o posto. Às vezes ainda chama as colegas por nomes antigos.';}}]);}},
    {id:'meteorShower',when:()=>true,make(p){
        return conf('🌠 Chuva de meteoros • '+p.shortName,'Pérola de vigia • '+p.name,'Uma chuva de meteoros vai cruzar o céu de '+p.name+' durante o próximo turno. As Gems pedem permissão para parar e assistir.','Um momento de pausa ou um turno inteiro de produção.',[
            {label:'🌠 Parar todas para assistir (−60 minerais, −7 dissidência)',run(){minerals(p,-60);dissent(p,-7);return 'Milhares de Gems olharam para o céu ao mesmo tempo. Ninguém disse nada por um bom tempo.';}},
            {label:'⛏️ Recolher os fragmentos que caírem (+90 minerais)',run(){minerals(p,90);return 'As Gems recolheram fragmentos a noite toda. Nenhuma viu a chuva.';}},
            {label:'👑 Assistir junto com elas (−4 dissidência, +3% ordem)',run(){dissent(p,-4);order(3);return 'Você assistiu ao lado delas. Uma Peridot ousou comentar que era bonito. Você concordou.';}}]);}},
    {id:'echo',when:()=>court().length>=2,make(p){const [a,b]=court().sort(()=>Math.random()-.5);
        return conf('⚡ Discussão no salão','Pérola da Corte • Salão do Trono',a.name+' e '+b.name+' discutiram em voz alta no salão do trono. '+a.name+' acusa '+b.name+' de roubar o crédito por uma colônia. As Pérolas fingem não ouvir.','Tomar partido, mediar ou deixar arder.',[
            {label:'⚖️ Dar razão a '+a.name+' (+5 lealdade dela, −5 de '+b.name+')',run(){loyal(a,5);loyal(b,-5);return a.name+' sorriu de canto. '+b.name+' saiu do salão.';}},
            {label:'⚖️ Dar razão a '+b.name+' (+5 lealdade dela, −5 de '+a.name+')',run(){loyal(b,5);loyal(a,-5);return b.name+' agradeceu. '+a.name+' vai lembrar disso.';}},
            {label:'🤝 Exigir que façam as pazes diante de você (+2 nas duas, +2% ordem)',run(){loyal(a,2);loyal(b,2);order(2);return 'As duas apertaram as mãos, sem olhar uma para a outra. É um começo.';}},
            {label:'🍿 Deixar que resolvam sozinhas',run(){const w=chance(.5)?a:b;loyal(w,3);return 'Depois de horas, '+w.name+' ganhou a discussão. A Corte ficou mais barulhenta.';}}]);}},
    {id:'visit',when:p=>colonies().length>=2,make(p){const q=pick(colonies().filter(x=>x!==p))||p;
        return conf('✉ Saudade de outra colônia • '+p.shortName,via(p,has(p,'quartz')?'quartz':'peridot'),'Uma Gem de '+p.name+' recebeu notícias de uma amiga do mesmo lote, hoje em '+q.name+'. Ela pede para visitá-la uma única vez.','Laços entre colônias fortalecem o Império… ou criam redes.',[
            {label:'🚀 Permitir a visita (−3 dissidência nas duas)',run(){dissent(p,-3);dissent(q,-3);return 'As duas se reencontraram depois de ciclos. Choraram, riram e voltaram ao trabalho.';}},
            {label:'✉ Permitir só mensagens (−1 dissidência)',run(){dissent(p,-1);return 'As duas trocam mensagens agora. As Pérolas leem todas, claro.';}},
            {label:'🚫 Negar: Gems não viajam sem ordem (+2% ordem, +3 dissidência)',run(){order(2);dissent(p,3);return 'O pedido foi negado.';}}]);}},
    {id:'trance',when:p=>has(p,'topaz')||has(p,'quartz'),make(p){const c=has(p,'topaz')?'topaz':'quartz';
        return conf('😶 Guarda em transe • '+p.shortName,'Ágata • '+p.name,'Uma '+label(c)+' de guarda em '+p.name+' foi encontrada parada, de olhos abertos, sem responder, por um turno inteiro. Quando voltou a si, disse que estava “ouvindo o planeta”.','Defeito, cansaço ou algo mais estranho?',[
            {label:'🔬 Mandar examinar (+15 tecnologia)',run(){tech(15);return chance(.5)?'Nenhum defeito encontrado. O planeta… talvez estivesse mesmo falando.':'Uma microfissura foi achada e reparada. Ela voltou ao posto.';}},
            {label:'⚠️ Advertir por abandono de posto (+3% ordem)',run(){order(3);return 'Advertida. Ela pediu desculpas sem entender bem por quê.';}},
            {label:'🌍 Ouvir o que ela ouviu',run(){tech(10);dissent(p,-2);return 'Ela descreveu um zumbido grave, como um coração. As Lápis disseram que é o núcleo do planeta. +10 tecnologia.';}}]);}}
    ];

    // ------------------------------------------------------------ desdobramentos
    function inventionTest(p,inv){const ok=chance(.6);
        return conf('🔧 O teste do protótipo • '+p.shortName,via(p,'peridot'),ok?'O protótipo de '+inv[1]+' funcionou melhor do que o esperado. A Peridot pergunta, nervosa, se pode construir mais.':'O protótipo de '+inv[1]+' explodiu no teste. Ninguém foi poofada, mas a galeria ficou coberta de fuligem. A Peridot está esperando o castigo.','O resultado depende da sua resposta agora.',ok?[
            {label:'🏭 Produzir em série (−120 minerais, +70 tecnologia)',run(){minerals(p,-120);tech(70);dissent(p,-3);return 'A invenção virou padrão em '+p.shortName+'. A Peridot ganhou uma sala só dela.';}},
            {label:'🏅 Promover a Peridot a engenheira-chefe (−5 dissidência, +30 tecnologia)',run(){dissent(p,-5);tech(30);return 'A nova engenheira-chefe já tem três projetos na mesa.';}},
            {label:'👑 Levar o crédito você mesma (+50 tecnologia, +5 dissidência)',run(){tech(50);dissent(p,5);return 'Todos sabem quem inventou. Ninguém diz.';}}]:[
            {label:'🔁 Dar uma segunda chance (−60 minerais)',run(){minerals(p,-60);if(chance(.6)){tech(60);return 'Na segunda tentativa funcionou. +60 tecnologia.';}return 'Explodiu de novo. A Peridot pediu, ela mesma, para parar.';}},
            {label:'🤲 Consolar: errar faz parte (−4 dissidência)',run(){dissent(p,-4);return 'A Peridot não esperava gentileza. Vai lembrar disso.';}},
            {label:'⚖️ Punir pelo desperdício (+4% ordem, +5 dissidência)',run(){order(4);dissent(p,5);return 'Ela foi rebaixada. Nenhuma Peridot vai inventar nada tão cedo.';}}]);}
    function tournament(p){const champ=quartzName();
        return conf('🏆 O torneio • '+p.shortName,'Hessonita • '+p.name,'O torneio de '+p.name+' terminou. A campeã é uma '+champ+' que ninguém conhecia. Ela pede uma única coisa como prêmio.','Um prêmio diz o que o Império valoriza.',[
            {label:'⚔️ Uma arma forjada para ela (+5% ordem)',run(){order(5);return 'A '+champ+' exibe a arma em todo desfile.';}},
            {label:'👑 Um lugar na guarda da '+sup()+' (+3 prestígio)',run(){prestige(3);return 'A '+champ+' agora guarda a porta do salão. Não pisca.';}},
            {label:'🌸 Um dia livre para todas as competidoras (−6 dissidência)',run(){dissent(p,-6);return 'As competidoras passaram o dia juntas. Viraram uma tropa coesa.';}}]);}
    function pearlPast(p,nm){const owner=pick(['uma Diamante que partiu antes da fundação do seu Império','uma nobre exilada há eras','uma Safira que previu a própria queda']);
        return conf('🦪 A história da '+nm,nm+' • '+p.name,'A '+nm+' contou que servia '+owner+'. Ela ainda guarda na memória uma mensagem que nunca foi entregue. Diz que não sabe se pode contar.','Memórias de Pérolas guardam segredos.',[
            {label:'🔓 Ordenar que conte a mensagem',run(){tech(25);prestige(2);return 'A mensagem era um mapa de rotas antigas entre estrelas. +25 tecnologia.';}},
            {label:'🤝 Deixar que decida se conta',run(){if(chance(.6)){tech(20);return 'Ela confiou em você e contou: falava de um tesouro de essência escondido em um sistema distante. Ninguém sabe qual.';}return 'Ela preferiu guardar. Mas passou a servir você com um cuidado especial.';}},
            {label:'🫧 Apagar a mensagem: o passado não importa (+2% ordem)',run(){order(2);return 'A mensagem foi apagada. A Pérola continuou sorrindo, como sempre.';}}]);}
    function prophecyMore(p,dis){const where=pick(colonies());
        return conf('🔮 A visão completa','Safira • '+p.name,'A Safira viu mais: '+dis+' acontecerá em '+where.name+', e uma Gem de cabelo curto estará no centro de tudo. “Há três futuros. Em dois, você está presente.”','Agir sobre uma profecia pode ser o que a realiza.',[
            {label:'🛡 Reforçar '+where.shortName+' (−90 minerais, −6 dissidência lá)',run(){minerals(where,-90);dissent(where,-6);return where.shortName+' recebeu reforços. A Safira assentiu, sem dizer se isso muda algo.';}},
            {label:'👑 Ir pessoalmente a '+where.shortName+' (+5% ordem)',run(){order(5);dissent(where,-4);return 'Sua visita acalmou '+where.shortName+'. Em dois futuros você estava presente; agora, em três.';}},
            {label:'🎲 Não fazer nada e ver o que acontece',run(){return 'O futuro seguiu se mexendo. A Safira anotou a sua escolha.';}}]);}
    function ruinsText(p){
        return conf('🏛 O que as ruínas dizem • '+p.shortName,'Zircônia tradutora • '+p.name,'A tradução ficou pronta: as ruínas foram de uma colônia Gem que se recusou a obedecer a uma Diamante muito antiga. Elas viveram livres por séculos, até que alguém as apagou. A última inscrição diz: “Fomos esquecidas para que outras não lembrassem”.','O conhecimento pode inspirar ou envenenar.',[
            {label:'📚 Publicar a história como lição (−3% ordem, −4 dissidência, +4 eixo ideológico)',run(){order(-3);dissent(p,-4);ideology(4);return 'A história se espalhou. Algumas Gems a contam como advertência; outras, como esperança.';}},
            {label:'🔒 Guardar a tradução só para a Corte (+20 tecnologia)',run(){tech(20);return 'A tradução foi trancada. Só as Diamantes leram.';}},
            {label:'🔥 Apagar as inscrições (+5% ordem, +4 dissidência)',run(){order(5);dissent(p,4);ideology(-3);return 'As inscrições foram apagadas, como da primeira vez.';}}]);}
    function shardWakes(p){const name=pick(['Ametrino','Fluorita Antiga','Turmalina Velada','Ágata de Fogo','Iolita']);
        return conf('💎 Ela acordou • '+p.shortName,name+' • '+p.name,'A gema se formou: uma '+name+', de uma casta que o Império não produz mais. Ela olha tudo com espanto e pergunta em que era estamos. Diz que lutou numa guerra “que ninguém mais deve lembrar”.','Uma testemunha viva de outro tempo.',[
            {label:'🎓 Fazê-la conselheira da Corte (+30 tecnologia, +3 prestígio)',run(){tech(30);prestige(3);return 'A '+name+' agora assessora a Corte. Ela corrige as Zircônias com frequência.';}},
            {label:'⚔️ Alistá-la no exército (+4% ordem)',run(){order(4);addGems(p,'quartz',1);return 'Ela luta como ninguém. As soldadas aprendem técnicas esquecidas.';}},
            {label:'🕊 Deixá-la livre para viver em '+p.shortName+' (−5 dissidência)',run(){dissent(p,-5);return 'Ela escolheu um canto tranquilo da colônia. As Gems mais novas vão ouvir as histórias dela.';}}]);}
    function theftFound(p,n){const found=pick([
            {who:'uma Bismuto',why:'estava construindo, escondida, uma casa para as Gems sem posto',c:'bismuth'},
            {who:'uma Peridot',why:'trocava minerais por favores com outra colônia',c:'peridot'},
            {who:'uma Rubi',why:'pagava a rebeldes para não atacarem o setor dela',c:'ruby'},
            {who:'uma Pérola da própria Corte',why:'juntava riqueza para comprar a liberdade',c:'pearl'}]);
        return conf('🕵 A ladra • '+p.shortName,'Ágata da guarnição • '+p.name,'A investigação descobriu: '+found.who+' '+found.why+'. Ela não negou nada quando foi pega.','A culpada está diante de você. A sentença é sua.',[
            {label:'⚖️ Mandar ao Tribunal',run(){order(3);return 'O caso seguiu para o Tribunal.';}},
            {label:'🫧 Embolhar como exemplo (+5% ordem, +5 dissidência)',run(){order(5);dissent(p,5);loseGems(p,found.c,1);return found.who[0].toUpperCase()+found.who.slice(1)+' foi embolhada diante do depósito.';}},
            {label:'🤝 Perdoar e devolver metade (+'+Math.floor(n/2)+' minerais, −4 dissidência)',run(){minerals(p,Math.floor(n/2));dissent(p,-4);return 'Ela devolveu o que pôde. Chorou ao agradecer.';}},
            {label:'🧐 Ouvir as razões dela',run(){dissent(p,-2);return 'Você ouviu. As razões não eram boas, mas eram humanas demais para uma Gem. A Corte comentou a sua paciência.';}}]);}
    function blueprintAuthor(p){const m=court()[0];
        return conf('📐 A autora do projeto',pearlName()+' • Arquivo Imperial',m&&chance(.5)?'O traço é inconfundível: o projeto foi desenhado por '+m.name+', ciclos atrás. Ela nunca contou a ninguém.':'O projeto foi desenhado por uma Peridot que desapareceu há ciclos, dada como estilhaçada. Mas o último registro dela é de uma semana atrás.','Segredos dentro de segredos.',m&&chance(.5)?[
            {label:'🗨 Perguntar a '+m.name+' por quê',run(){loyal(m,2);return m.name+' respondeu: '+({harsh:'“Porque alguém ia desenhar. Melhor eu.”',gentle:'“Eu me arrependi no mesmo dia. Por isso escondi.”',cerebral:'“Era um exercício teórico. Infelizmente, funcional.”',grand:'“Toda Diamante precisa de um segredo.”'}[tone(m)]);}},
            {label:'🤐 Guardar o segredo dela (+5 lealdade)',run(){loyal(m,5);return m.name+' soube que você sabia. E que guardou.';}},
            {label:'📢 Expor diante da Corte (−8 lealdade, +4% ordem)',run(){loyal(m,-8);order(4);return 'A Corte ficou chocada. '+m.name+' não falou com ninguém por dias.';}}]:[
            {label:'🔎 Caçar a Peridot desaparecida (−40 minerais)',run(){minerals(p,-40);if(chance(.5)){tech(40);return 'Ela foi achada vivendo escondida, inventando. Voltou ao Império com quarenta projetos. +40 tecnologia.';}return 'O rastro terminou num Warp desativado. Ninguém sabe para onde ela foi.';}},
            {label:'🕊 Deixá-la em paz',run(){dissent(p,-1);return 'Se ela quer sumir, que suma.';}}]);}
    function bubbleTalk(p){const old=pick(['a Diamante Âmbar','a Diamante Velada','a Diamante Primeira']);
        return conf('🫧 A Gem do passado • '+p.shortName,'Gem desembolhada • '+p.name,'Ela diz que servia '+old+' e que foi embolhada por ter “visto o que não devia”. Pergunta, com cuidado, se '+old+' ainda brilha.','A verdade pode doer. A mentira também.',[
            {label:'💬 Dizer a verdade: ninguém se lembra dela',run(){dissent(p,-1);return 'Ela ficou em silêncio por muito tempo. Depois perguntou se podia ficar com você.';}},
            {label:'🎭 Dizer que '+old+' a mandou para você',run(){order(2);return 'Ela sorriu e se curvou. Uma mentira gentil, que ela vai carregar para sempre.';}},
            {label:'❓ Perguntar o que ela viu',run(){tech(20);return 'Ela viu uma Diamante estilhaçar outra. Há eras. O nome da que estilhaçou foi apagado de todos os registros. +20 tecnologia em memórias.';}}]);}

    // ------------------------------------------------------------ escolha
    function pickHappening(){
        const cols=colonies();if(!cols.length)return null;
        const seen=state.happeningsSeen=state.happeningsSeen&&typeof state.happeningsSeen==='object'?state.happeningsSeen:{};
        const t=now(),opts=[];
        POOL.forEach(e=>cols.forEach(p=>{try{if(e.when(p))opts.push([e,p]);}catch(err){}}));
        if(!opts.length)return null;
        // Prefere o que não aparece há mais tempo.
        opts.sort((a,b)=>(Number(seen[a[0].id])||0)-(Number(seen[b[0].id])||0)+(Math.random()-.5)*20*60000);
        const fresh=opts.filter(o=>t-(Number(seen[o[0].id])||0)>20*60000);
        const [e,p]=(fresh.length?fresh:opts)[0];
        try{const c=e.make(p);if(!c)return null;c.onPick=()=>{seen[e.id]=t;};c.key='hap|'+e.id+'|'+p.id;return c;}catch(err){console.warn('acontecimento',e.id,err);return null;}
    }

    // Integração: mistura os acontecimentos com as Conferências do jogo.
    const baseGen=window.generateProceduralPetition;
    if(typeof baseGen==='function')window.generateProceduralPetition=function(){
        const r=baseGen.apply(this,arguments);
        if(r&&Math.random()<.35)return r;
        return pickHappening()||r;
    };
    // Desdobramentos: uma escolha pode abrir o capítulo seguinte na hora.
    const baseResolve=window.resolvePetition;
    if(typeof baseResolve==='function')window.resolvePetition=function(i){
        const pet=state.activePetition,ch=pet&&pet.choices&&pet.choices[i];
        baseResolve.apply(this,arguments);
        if(state.activePetition)return;
        if(ch&&typeof ch.next==='function'){let nx=null;try{nx=ch.next();}catch(e){console.warn(e);}
            if(nx){state.activePetition=nx;state.nextPetitionAt=0;if(typeof setStatusTicker==='function')setStatusTicker('⚖️ A história continua: '+nx.arcTag);if(typeof renderDrawerContent==='function')renderDrawerContent();return;}}
        // Ritmo um pouco mais vivo: o próximo assunto chega em 2,5 a 4,5 min.
        if(pet&&pet.happening)state.nextPetitionAt=now()+(150+Math.random()*120)*1000;
    };
    // Cartão de desfecho: mostra a reação da última decisão por um minuto.
    const baseCard=window.buildPetitionCard;
    if(typeof baseCard==='function')window.buildPetitionCard=function(){
        const h=baseCard.apply(this,arguments);
        const r=state.lastPetitionResult;
        if(h||!r||now()-(Number(r.at)||0)>90000)return h;
        return '<div class="card"><div class="card-header"><span class="card-title title-font">📖 Desfecho</span><span class="badge">'+H(r.tag)+'</span></div><p style="font-size:12px;line-height:1.45;color:#e2e8f0;margin:0">'+H(r.text)+'</p></div>';
    };
    window.GempireHappenings={pick:pickHappening,POOL,_conf:conf};
})();

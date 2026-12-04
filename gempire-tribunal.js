/* =========================================================================
 * GEMPIRE · Sala do Tribunal (julgamento conduzido por falas)
 *
 * Quando a jogadora preside, o julgamento vira uma conversa: ela escolhe
 * falas (ou escreve com as próprias palavras) para interrogar a ré, ouvir a
 * promotora, chamar testemunhas, pressionar depoimentos e apresentar provas.
 *
 * Cada caso é uma SITUAÇÃO montada a partir da acusação e da verdade escondida:
 *   culpada  → álibi falso · detalhe que só a culpada saberia · cúmplice que mente
 *   inocente → testemunha que mentiu · ordem legítima · identidade trocada
 * Em cada situação existe uma contradição real entre um depoimento e uma prova.
 * Nada é sorteado no meio do julgamento: quem lê com atenção encontra a verdade.
 * A paciência da Corte limita quantas perguntas cabem; apresentar a prova
 * errada gasta mais paciência. Intimidar a ré sem prova é visto como parcialidade.
 *
 * Usa as funções internas do Tribunal (gempire-aristocracy.js → _trial).
 * O estado da situação fica no próprio caso (c.sc), que vai no save.
 * ========================================================================= */
(function(){
    'use strict';
    const T=()=>window.GempireAristocracy&&GempireAristocracy._trial;
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    const pick=a=>a[Math.floor(Math.random()*a.length)];
    const notify=(t,e)=>{if(typeof setStatusTicker==='function')setStatusTicker(t,!!e);};
    const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s+/g,' ').trim();
    const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
    const PATIENCE=10;

    // ------------------------------------------------------------ vocabulário de cada acusação
    const N={
        embezzlement:{act:'desviou frascos de essência do cofre',place:'Câmara de Essência',object:'os frascos de essência',record:'Registro do cofre',secret:'o lacre dos frascos era de cristal azul',moved:'Os frascos de essência'},
        conspiracy:{act:'se reuniu com conspiradoras',place:'câmaras baixas do Palácio',object:'as mensagens cifradas',record:'Registro de entradas do Palácio',secret:'as mensagens eram assinadas com um losango partido',moved:'As mensagens cifradas'},
        insubordination:{act:'ignorou a ordem de mobilização',place:'posto de guarda do portão leste',object:'a ordem selada',record:'Diário de turnos da guarda',secret:'a ordem foi entregue dobrada em três, com o selo rachado',moved:'A ordem de mobilização'},
        fusion:{act:'se fundiu com uma Gem de outra casta',place:'salão de baile',object:'os fragmentos de luz da fusão',record:'Gravação da Pérola do salão',secret:'a fusão tinha quatro braços e um único olho',moved:'O convite para a dança'},
        prophecy:{act:'anunciou uma visão falsa à Corte',place:'Observatório',object:'o pergaminho da visão',record:'Arquivo de visões do Observatório',secret:'o pergaminho foi escrito com tinta de safira moída',moved:'O pergaminho da visão'},
        negligence:{act:'abandonou o posto no Injetor',place:'Injetor do setor norte',object:'o alarme ignorado',record:'Diário de turnos do Injetor',secret:'o alarme tocou três vezes antes de silenciar',moved:'O turno do Injetor'},
        offcolor:{act:'escondeu um defeito de corte',place:'Jardim de Infância',object:'a ficha de emergência',record:'Registro do Jardim de Infância',secret:'a ficha original tinha uma faceta riscada a mão',moved:'A ficha de emergência'},
        offense:{act:'insultou uma Diamante em público',place:'salão de audiências',object:'as palavras registradas',record:'Gravação da Pérola das audiências',secret:'a frase terminava com "nem sua luz é sua"',moved:'O discurso no salão'},
        rebellion:{act:'comandou os ataques rebeldes',place:'depósito da guarnição',object:'a insígnia rebelde',record:'Relatório da guarnição',secret:'a insígnia rebelde era costurada com fio de quartzo',moved:'As armas do depósito'}
    };
    const PLACES=[['Jardim de cristal','m'],['biblioteca do Palácio','f'],['alojamento das nobres','m'],['doca da Nave de Carga','f'],['terraço das fontes','m'],['galeria dos retratos','f'],['sala de mapas','f'],['corredor das colunas','m']];
    const PG={'Câmara de Essência':'f','câmaras baixas do Palácio':'fp','posto de guarda do portão leste':'m','salão de baile':'m','Observatório':'m','Injetor do setor norte':'m','Jardim de Infância':'m','salão de audiências':'m','depósito da guarnição':'m'};
    const EM={m:'no ',f:'na ',mp:'nos ',fp:'nas '},DE={m:'do ',f:'da ',mp:'dos ',fp:'das '};
    const P=(name,g)=>({n:name,em:EM[g||'m']+name,de:DE[g||'m']+name});
    const FACETS=['triangulares','losangulares','em gota','em estrela','quadradas','ovais'];
    const MOTIVES={
        guilty:['Ela sempre quis mais do que lhe deram.','Ninguém a ouvia. Talvez quisesse ser ouvida à força.','Dizem que devia favores a alguém.'],
        innocent:['Eu servi sem uma queixa por ciclos. Que motivo eu teria?','Eu não tenho nada a ganhar com isso.','Pergunte a quem me conhece. Eu nunca quis nada além do meu posto.']
    };

    // ------------------------------------------------------------ montagem da situação
    function build(c){
        const t=T(),n=N[c.charge]||N.insubordination,def=t.caseName(c);
        const acc=c.accuser.type==='noble'?t.nobleById(c.accuser.nobleId):null;
        const nobles=t.activeNobles().filter(x=>x.status==='court'&&x.id!==c.defendant.nobleId&&(!acc||x.id!==acc.id)&&x.caste!=='zircon');
        const wit=nobles.length?pick(nobles):null;
        const witName=wit?wit.name:pick(['uma Pérola da guarda','uma Ágata do turno','uma Lápis do arquivo']);
        const witCaste=wit?t.label(wit.caste):'Pérola';
        const pat=t.patronOf(c),patName=pat?pat.name:(state.firstDiamond?.name||'Suprema');
        const cycle=Number(state.cycleCount)||1,turn=2+Math.floor(Math.random()*5),time='no '+turn+'º turno do ciclo '+cycle,earlier='no '+(turn-1)+'º turno',since='o '+(turn-1)+'º turno';
        const place=c.defendant.kind==='leader'?P('depósito de '+(PLANETS[c.defendant.planetId]?.shortName||'colônia'),'m'):P(n.place,PG[n.place]);
        const ap=pick(PLACES.filter(p=>p[0]!==place.n)),alibi=P(ap[0],ap[1]);const wp=pick(PLACES.filter(p=>p[0]!==place.n&&p[0]!==ap[0])),alibiW=P(wp[0],wp[1]);
        const defCaste=c.defendant.caste?t.label(c.defendant.caste):(c.defendant.castes?t.label(c.defendant.castes[0]):'Gem');
        const facetD=pick(FACETS),facetW=pick(FACETS.filter(f=>f!==facetD));
        const variant=c.truth?pick(['alibi','secret','accomplice']):pick(acc||wit?['liar','order','identity']:['order','identity']);
        const ctx={def,place:place.n,alibi:alibi.n,since,alibiW,time,earlier,witName,witCaste,patName,defCaste,facetD,facetW,accName:acc?acc.name:null};
        const sc={variant,ctx,patience:PATIENCE,st:{},order:[],ex:{},exOrder:[],key:null,facts:[],log:[],asked:{},sel:null,confessed:false,lean:0,wrong:0};
        const S=(id,who,text,o)=>{sc.st[id]=Object.assign({id,who,text,visible:false,press:null,pressed:false,child:null},o||{});sc.order.push(id);};
        const E=(id,name,desc,o)=>{sc.ex[id]=Object.assign({id,name,desc,visible:false},o||{});sc.exOrder.push(id);};
        // Abertura da promotoria e da ré (comuns a todas)
        S('a1','Promotora',cap(def)+' '+n.act+' '+place.em+', '+time+'.',{visible:true,press:'Tenho registros. A Corte pode conferir cada um.'});
        S('d1','Ré','Eu não fiz isso. '+time.replace(/^no/,'No')+' eu estava '+alibi.em+'.',{press:'Pergunte a quem estava '+alibi.em+'. Eu fiquei lá o turno inteiro.'});
        E('e0','Ficha de forja da ré',def+': '+defCaste+' de facetas '+facetD+'.',{visible:true});
        if(variant==='alibi'){
            E('e1',n.record,'Registra a passagem de '+def+' '+place.em+' '+time+'.',{visible:true});
            E('e2',cap(n.object.replace(/^(os|as|o|a) /,'')),'Recolhidos '+place.em+'. Nenhuma marca de quem os tocou.');
            sc.key={st:'d1',ex:'e1',side:'guilt',fact:'O '+n.record.toLowerCase()+' desmente o álibi: a ré estava '+place.em+', não '+alibi.em+'.'};
        }else if(variant==='secret'){
            sc.st.d1.text='Eu nem sabia que '+n.object.replace(/^(os|as|o|a) /,'')+' existiam até ser acusada.';
            sc.st.d1.press=null;sc.st.d1.child='d1p';
            S('d1p','Ré','Eu só sei o que todas comentam: que '+n.secret+'.');
            E('e1',n.record,'Registra movimento '+place.em+' '+time+'. O nome foi raspado do registro.',{visible:true});
            E('e2','Relatório sigiloso da guarda','Descreve que '+n.secret+'. Nunca foi divulgado fora da guarda.');
            sc.key={st:'d1p',ex:'e2',side:'guilt',fact:'A ré conhecia um detalhe que só estava no relatório sigiloso: '+n.secret+'.'};
        }else if(variant==='accomplice'){
            sc.st.d1.text=time.replace(/^no/,'No')+' eu estava '+alibi.em+', com '+witName+'. Ela confirma.';
            sc.st.d1.press='Chame '+witName+'. Ela estava comigo.';
            S('w1','Testemunha','Sim. '+cap(def)+' estava comigo '+alibi.em+'.',{child:'w1p'});
            S('w1p','Testemunha','Ficamos '+alibi.em+' desde '+since+' até o fim do turno, sem sair.');
            E('e1','Registro '+alibi.de,'Registra a saída de '+def+' '+alibi.de+' '+earlier+'. Ela não voltou naquele turno.',{visible:true});
            E('e2',n.record,'Registra movimento '+place.em+' '+time+'.');
            sc.key={st:'w1p',ex:'e1',side:'guilt',fact:'O registro mostra a ré saindo '+alibi.de+' antes do crime: a testemunha mentiu para cobri-la.',alt:['w1']};
        }else if(variant==='liar'){
            const who=acc?acc.name:witName;
            S('w1','Testemunha',(acc?'(A acusadora) ':'')+'Eu vi '+def+' '+place.em+' '+time+'. Com estes olhos.',{child:'w1p',name:who});
            S('w1p','Testemunha','Eu estava de guarda bem ali, '+place.em+', o turno inteiro.',{name:who});
            E('e1','Diário de turnos da guarda',who+' estava escalada '+alibiW.em+' '+time+', longe '+place.de+'.',{visible:true});
            E('e2',n.record,'Registra movimento '+place.em+' '+time+'. Nenhum nome legível.');
            sc.key={st:'w1p',ex:'e1',side:'innocence',fact:who+' não poderia ter visto nada: estava escalada '+alibiW.em+'.',alt:['w1'],liar:acc?acc.id:null};
        }else if(variant==='order'){
            sc.st.d1.text='Eu fiz o que me mandaram. '+n.moved+' não saíram por vontade minha.';
            sc.st.d1.press=null;sc.st.d1.child='d1p';
            S('d1p','Ré','Recebi uma ordem com o selo de '+patName+'. Eu só obedeci.');
            E('e1',n.record,'Registra que '+def+' esteve '+place.em+' '+time+'.',{visible:true});
            E('e2','Ordem selada','Uma ordem com o selo de '+patName+', datada '+time+', autorizando o que a ré fez.');
            sc.key={st:'a1',ex:'e2',side:'innocence',fact:'A ordem selada prova que a ré agiu por ordem de '+patName+'.',alt:['d1p']};
        }else{ // identity
            const who=acc?acc.name:witName;
            S('w1','Testemunha','Era uma '+defCaste+', disso tenho certeza.',{child:'w1p',name:who});
            S('w1p','Testemunha','Vi bem as facetas: '+facetW+'. Brilhavam na luz do corredor.',{name:who});
            E('e1',n.record,'Registra uma '+defCaste+' '+place.em+' '+time+'. O rosto não aparece.',{visible:true});
            sc.ex.e0.desc=def+': '+defCaste+' de facetas '+facetD+'. Nenhuma outra marca.';
            sc.key={st:'w1p',ex:'e0',side:'innocence',fact:'A testemunha descreveu facetas '+facetW+'; as da ré são '+facetD+'. Era outra '+defCaste+'.'};
        }
        // Provas extras e pista da Safira
        E('e3',cap(n.object.replace(/^(os|as|o|a) /,'')),'Apreendidos pela promotoria. Nada indica quem os manuseou.');
        if(sc.ex.e2&&sc.ex.e3&&sc.ex.e2.name===sc.ex.e3.name){delete sc.ex.e3;sc.exOrder=sc.exOrder.filter(x=>x!=='e3');}
        sc.log.push({who:'court',text:'A Corte se levanta. '+cap(def)+' é acusada de '+t.CHARGES[c.charge].label.toLowerCase()+'.'});
        sc.log.push({who:'her',name:'Promotora',text:sc.st.a1.text});
        sc.log.push({who:'court',text:'A promotoria apresenta: '+sc.ex.e1.name+(sc.ex.e0?' e a '+sc.ex.e0.name.toLowerCase():'')+'.'});
        return sc;
    }

    // ------------------------------------------------------------ ações
    let cur=null; // id do caso aberto
    function C(){const t=T();if(!t||!cur)return null;const c=t.A().cases.find(x=>x.id===cur&&x.status==='trial'&&!x.delegated);if(!c){cur=null;return null;}return c;}
    function say(sc,who,text,name){sc.log.push({who,text,name});}
    function spend(sc,n){sc.patience=Math.max(0,sc.patience-n);}
    function show(sc,id){if(sc.st[id])sc.st[id].visible=true;if(sc.ex[id])sc.ex[id].visible=true;}
    function establish(c,side,text){
        const sc=c.sc;if(sc.facts.some(f=>f.text===text))return;
        sc.facts.push({side,text});say(sc,'court','⚖ Fato estabelecido: '+text);
        if(side==='innocence'&&sc.key.liar){const t=T(),acc=t.nobleById(sc.key.liar);if(acc&&acc.status==='court'){t.openCase({kind:'noble',nobleId:acc.id},'conspiracy',{type:'empire'},true);say(sc,'court',acc.name+' passa a responder por acusação falsa. Um novo caso foi aberto.');}}
        if(side==='innocence'&&sc.variant==='order'){const pat=T().patronOf(c);if(pat){T().loyalty(pat,-3);say(sc,'her',pat.name+' se remexe no trono: a ordem era dela, e agora toda a Corte sabe.','Corte');}}
    }
    const ACTIONS={
        alibi:{label:c=>'À ré: “Onde você estava '+c.sc.ctx.time+'?”',ok:c=>!c.sc.asked.alibi,run(c){const sc=c.sc;sc.asked.alibi=1;spend(sc,1);show(sc,'d1');say(sc,'her',sc.st.d1.text,'Ré');}},
        motive:{label:()=>'À ré: “Por que alguém a acusaria disso?”',ok:c=>!c.sc.asked.motive,run(c){const sc=c.sc;sc.asked.motive=1;spend(sc,1);say(sc,'her',c.truth?pick(['Inveja, Minha Diamante. Só inveja.','Eu... não sei. Talvez alguém queira o meu posto.','Pergunte à promotora. Ela adora uma história.']):pick(MOTIVES.innocent),'Ré');}},
        witness:{label:c=>'“Chamem '+(c.sc.st.w1&&c.sc.st.w1.name||c.sc.ctx.witName)+' para depor.”',ok:c=>!!c.sc.st.w1&&!c.sc.st.w1.visible&&(c.sc.variant!=='accomplice'||c.sc.st.d1.visible),run(c){const sc=c.sc;spend(sc,1);show(sc,'w1');say(sc,'her',sc.st.w1.text,sc.st.w1.name||sc.ctx.witName);}},
        evidence:{label:()=>'À promotora: “Que outras provas a promotoria tem?”',ok:c=>c.sc.exOrder.some(id=>!c.sc.ex[id].visible),run(c){const sc=c.sc;spend(sc,1);const hid=sc.exOrder.filter(id=>!sc.ex[id].visible);hid.forEach(id=>show(sc,id));say(sc,'her','A promotoria apresenta: '+hid.map(id=>sc.ex[id].name).join(', ')+'.','Promotora');}},
        vision:{label:()=>'À Safira: “Diga o que vê neste caso.”',ok:c=>!c.sc.asked.vision&&T().activeNobles().some(n=>n.caste==='sapphire'&&n.status==='court'),run(c){const sc=c.sc;sc.asked.vision=1;spend(sc,2);const st=sc.st[sc.key.st],who=st.who==='Ré'?'na voz da ré':st.who==='Promotora'?'na acusação da promotora':'no depoimento da testemunha';const ex=sc.ex[sc.key.ex];say(sc,'her','Vejo uma rachadura '+who+'... e ela brilha quando alguém olha para «'+ex.name+'».','Safira');}},
        patron:{label:c=>'“'+T().patronOf(c).name+', a senhora responde por esta nobre?”',ok:c=>!c.sc.asked.patron&&!!T().patronOf(c),run(c){const sc=c.sc,pat=T().patronOf(c);sc.asked.patron=1;spend(sc,1);T().loyalty(pat,2);
            if(sc.variant==='order'){show(sc,'e2');say(sc,'her','Respondo. Aquela ordem foi minha. Mostrem a ordem selada à Corte.',pat.name);}
            else if(c.truth&&(window.DIAMOND_TONES||{})[pat.personalityId]==='harsh')say(sc,'her','Não protejo quem falha. Se ela errou, que pague como qualquer uma.',pat.name);
            else say(sc,'her','Respondo por ela. Sempre serviu bem à minha corte.',pat.name);}},
        intimidate:{label:()=>'À ré: “Confesse. Ou isto vai acabar mal para você.”',ok:c=>!c.sc.confessed,run(c){const sc=c.sc;spend(sc,1);
            if(c.truth&&sc.facts.some(f=>f.side==='guilt')){sc.confessed=true;say(sc,'her','...Está bem. Fui eu. Não há mais como negar.','Ré');establish(c,'guilt','A ré confessou diante da Corte.');}
            else{sc.lean+=1;c.jp=(c.jp||0)+1;say(sc,'her',c.truth?'Ameaças não são provas, Minha Diamante.':'Eu... eu não fiz nada! Por que me trata assim?','Ré');say(sc,'court','A Corte murmura: ameaçar sem prova parece parcialidade.');}}},
        comfort:{label:()=>'À ré: “Fale com calma. Ninguém será condenada sem prova.”',ok:c=>!c.sc.asked.comfort,run(c){const sc=c.sc;sc.asked.comfort=1;
            // Sem custo: a ré fica mais disposta a detalhar (pressionar o próximo depoimento dela não gasta paciência).
            sc.freePress=true;say(sc,'her',c.truth?'...Obrigada. Pergunte o que quiser.':'Obrigada. Eu vou contar tudo, tudo mesmo.','Ré');}}
    };
    const LABEL_WHO={Promotora:'promotora','Ré':'ré',Testemunha:'testemunha'};
    function stName(sc,s){return s.who==='Testemunha'?(s.name||sc.ctx.witName):s.who;}
    function pressSt(c,id){
        const sc=c.sc,s=sc.st[id];if(!s||!s.visible||s.pressed)return;
        const free=sc.freePress&&s.who==='Ré';if(free)sc.freePress=false;else spend(sc,1);
        s.pressed=true;say(sc,'me','“'+pressLine(s)+'”');
        if(s.child){show(sc,s.child);say(sc,'her',sc.st[s.child].text,stName(sc,sc.st[s.child]));}
        else say(sc,'her',s.press||'Não tenho mais nada a acrescentar.',stName(sc,s));
    }
    function pressLine(s){return s.who==='Ré'?'Conte isso direito. Com detalhes.':s.who==='Promotora'?'Com base em quê, promotora?':'Tem certeza? Descreva exatamente o que viu.';}
    function present(c,stId,exId){
        const sc=c.sc,s=sc.st[stId],e=sc.ex[exId];if(!s||!e||!s.visible||!e.visible)return;
        say(sc,'me','“Apresento «'+e.name+'» contra o que '+(s.who==='Testemunha'?stName(sc,s):'a '+LABEL_WHO[s.who])+' disse: '+s.text+'”');
        const k=sc.key,hit=(k.st===stId||(k.alt||[]).includes(stId))&&k.ex===exId;
        if(hit){spend(sc,1);say(sc,'court','A sala se cala. «'+e.name+'»: '+e.desc);establish(c,k.side,k.fact);
            say(sc,'her',k.side==='guilt'?pick(['Isso... isso não prova nada!','Eu... não sei explicar.','Alguém adulterou isso!']):pick(['Objeção retirada. A promotoria precisa rever o caso.','...A promotoria não esperava por isso.']),k.side==='guilt'?(stId.startsWith('w')?stName(sc,s):'Ré'):'Promotora');}
        else{spend(sc,2);sc.wrong++;say(sc,'her',pick(['E daí? Isso não contradiz nada do que foi dito.','Com todo o respeito, a prova não tem relação com esse depoimento.','A Corte não vê contradição aí.']),s.who==='Promotora'?'Defesa':'Promotora');}
        sc.sel=null;
    }

    // ------------------------------------------------------------ texto livre
    function words(sc,t){return t.split(' ').filter(w=>w.length>3);}
    function matchEx(sc,t){let best=null,score=0;sc.exOrder.forEach(id=>{const e=sc.ex[id];if(!e.visible)return;const w=norm(e.name).split(' ').filter(x=>x.length>3);const s=w.filter(x=>t.includes(x)).length;if(s>score){score=s;best=id;}});return best;}
    function matchSt(sc,t){
        const vis=sc.order.filter(id=>sc.st[id].visible);
        const byWho=w=>vis.filter(id=>sc.st[id].who===w);
        let list=null;
        if(/\b(re|acusada|ela disse|alibi)\b/.test(t))list=byWho('Ré');
        if(/(testemunha|depoente|ela viu)/.test(t)||vis.some(id=>sc.st[id].who==='Testemunha'&&norm(stName(sc,sc.st[id])).split(' ').some(w=>w.length>4&&t.includes(w))))list=byWho('Testemunha');
        if(/(promotora|promotoria|acusacao)/.test(t))list=byWho('Promotora');
        if(!list||!list.length)return null;
        // o depoimento mais recente daquela pessoa (os detalhes costumam estar nele)
        return list[list.length-1];
    }
    function freeText(raw){
        const c=C();if(!c)return;const sc=c.sc,t=norm(raw);if(!t)return;
        say(sc,'me','“'+String(raw).slice(0,200)+'”');
        const ex=matchEx(sc,t);
        if(ex&&/(contradi|mentira|mentiu|mente|apresent|mostr|prova|desment|olhe|veja|confira|compar)/.test(t)){const st=matchSt(sc,t)||sc.sel;if(st){present(c,st,ex);render();return;}say(sc,'court','A Corte pergunta: essa prova contradiz qual depoimento? Toque em “Contestar” no depoimento ou diga de quem é.');render();return;}
        if(/(onde|alibi|estava)/.test(t)&&ACTIONS.alibi.ok(c)){ACTIONS.alibi.run(c);render();return;}
        if(/(por que|porque|motivo|razao|quem (te|a) acus)/.test(t)&&ACTIONS.motive.ok(c)){ACTIONS.motive.run(c);render();return;}
        if(/(testemunha|chamem|chame|tragam|depor)/.test(t)&&ACTIONS.witness.ok(c)){ACTIONS.witness.run(c);render();return;}
        if(/(provas|outras provas|evidencia|documento|registro)/.test(t)&&ACTIONS.evidence.ok(c)){ACTIONS.evidence.run(c);render();return;}
        if(/(safira|visao|ve neste|futuro)/.test(t)&&ACTIONS.vision.ok(c)){ACTIONS.vision.run(c);render();return;}
        if(/(patrona|responde por|sua diamante)/.test(t)&&ACTIONS.patron.ok(c)){ACTIONS.patron.run(c);render();return;}
        if(/(confess|vai se arrepender|estilhac|mentirosa|culpada!|admita)/.test(t)&&ACTIONS.intimidate.ok(c)){sc.log.pop();ACTIONS.intimidate.run(c);render();return;}
        if(/(calma|nao tenha medo|pode falar|confie|ninguem sera)/.test(t)&&ACTIONS.comfort.ok(c)){sc.log.pop();ACTIONS.comfort.run(c);render();return;}
        if(/(detalh|explique|conte|certeza|descreva|exatamente|como assim|com base)/.test(t)){const st=matchSt(sc,t)||[...sc.order].reverse().find(id=>sc.st[id].visible&&!sc.st[id].pressed);if(st&&!sc.st[st].pressed){sc.log.pop();pressSt(c,st);render();return;}}
        if(/(decidam voces|decidam entre|me retiro|me abstenho|abster|deixo com as diamantes|conselho decide)/.test(t)&&T().presentDiamonds().length>=2){abstain();return;}
        if(/(veredito|encerr|decid|sentenc)/.test(t)){sc.stage='verdict';render();return;}
        say(sc,'her',pick(['A Corte aguarda uma pergunta ou uma prova, Minha Diamante.','Com todo o respeito: isso não ajuda a esclarecer o caso.','Pode repetir de outro jeito? Pergunte, pressione um depoimento ou apresente uma prova.']),'Escrivã');
        render();
    }

    // ------------------------------------------------------------ veredito e sentença
    function council(c){
        const sc=c.sc,t=T(),g=sc.facts.some(f=>f.side==='guilt'),i=sc.facts.some(f=>f.side==='innocence');
        sc.council=t.presentDiamonds().map(m=>{const tone=(window.DIAMOND_TONES||{})[m.personalityId]||'grand';let guilty;
            if(tone==='harsh')guilty=!i;else if(tone==='gentle')guilty=g;else if(tone==='cerebral')guilty=g&&!i;else guilty=g||(!i&&!!c.accuser.nobleId);
            const FL={harsh:['Está provado. Culpada, e que sirva de exemplo.','A Corte viu o mesmo que eu: absolvida, por ora.'],gentle:['Dói dizer, mas os fatos a condenam.','Os fatos falam a favor dela. Inocente, e que se repare o dano.'],cerebral:['A cadeia de evidências fecha: culpada.','A evidência contradiz a acusação. Inocente.'],grand:['O Império não tolera isso. Culpada.','Uma acusação desfeita diante de todas. Inocente.']}[tone]||['O fato estabelecido fala por si: culpada.','O que ficou provado a inocenta.'];
            const line=g||i?(guilty?FL[0]:FL[1]):(guilty?{harsh:'Na dúvida, a ordem pede firmeza. Culpada.',grand:'A acusação tem prestígio. Eu condenaria.'}[tone]||'Culpada.':{gentle:'Sem prova, ninguém deveria cair. Inocente.',cerebral:'Nada foi provado. Inocente.'}[tone]||'Inocente.');
            return {id:m.id,name:m.name,guilty,line};});
        sc.council.forEach(x=>say(sc,'her',x.line,x.name));
        c.council=sc.council;
    }
    function settle(c){
        // A balança reflete o que ficou provado (sem sorteio): cada fato pesa 40.
        const sc=c.sc,g=sc.facts.filter(f=>f.side==='guilt').length,i=sc.facts.filter(f=>f.side==='innocence').length;
        c.P=50+40*g;c.D=50+40*i;c.nP=0;c.nD=0;
        c.jp=(c.jp||0);c.jd=(c.jd||0);
    }
    function verdict(guilty){
        const c=C();if(!c)return;const sc=c.sc;settle(c);
        say(sc,'me',guilty?'“Culpada. As provas não deixam dúvida.”':'“Inocente. A acusação não se sustentou.”');
        if(!guilty){T().act(c.id,'innocent');finish(c);return;}
        T().act(c.id,'guilty');sc.stage='sentence';render();
    }
    const SENT_LINES={warning:'“Que isto sirva de lição. Advertência pública.”',fine:'“Pagará ao trono pelo que fez.”',reassign:'“Servirá longe daqui, onde for mais útil.”',strip:'“Perde o título e o cargo.”',exile:'“Exílio numa colônia distante.”',pardon:'“Anistia condicional. Uma última chance.”',labor:'“Vai reparar o dano com trabalho, até o último mineral.”',patron:'“Servirá a outra Diamante, que saiba guiá-la.”',separate:'“Separem-nas. Cada uma para uma colônia diferente.”',confine:'“Confinada aos seus aposentos. Sem Corte, sem cargo.”',bubble15:'“Quinze minutos numa bolha. Que reflita.”',bubble30:'“Meia hora embolhada.”',bubble60:'“Uma hora inteira numa bolha.”',rejuvenate:'“Rejuvenesçam-na. Que recomece do zero.”',bubble:'“Que seja embolhada, para sempre.”',shatter:'“Estilhaçamento.”'};
    function sentence(k){const c=C();if(!c||T().sentenceBlocked(c,k))return;say(c.sc,'me',SENT_LINES[k]||k);T().act(c.id,k);finish(c);}
    function finish(c){
        const t=T(),h=t.A().history[0];
        closedView={name:t.caseName(c),log:c.sc.log.slice(-6),facts:c.sc.facts,verdict:h?h.verdict:'',sentence:h?h.sentence:'',justice:h?h.justice:0,notes:h?h.notes:'',truthHint:c.sc.facts.length?'':'Nenhum fato foi estabelecido: a decisão foi tomada no escuro.'};
        cur=null;render();
    }
    let closedView=null;

    // ------------------------------------------------------------ interface
    function open(id){cur=id;closedView=null;const c=C();if(!c)return;if(!c.sc)c.sc=build(c);render();}
    function close(){cur=null;closedView=null;const el=document.getElementById('trib-overlay');if(el)el.remove();try{T().refresh();}catch(e){}}
    function act(kind,arg,arg2){
        const c=C();if(!c)return;const sc=c.sc;
        if(kind==='verdictStage'){sc.stage='verdict';}
        else if(kind==='back'){sc.stage=null;sc.sel=null;}
        else if(kind==='council'){if(!sc.council)council(c);}
        else if(sc.patience<=0&&!['select','unselect'].includes(kind)){notify('A Corte perdeu a paciência: é hora do veredito.',true);sc.stage='verdict';}
        else if(ACTIONS[kind]){if(!ACTIONS[kind].ok(c))return;say(sc,'me',ACTIONS[kind].label(c).replace(/^[^:]+: /,''));ACTIONS[kind].run(c);}
        else if(kind==='press')pressSt(c,arg);
        else if(kind==='select')sc.sel=sc.sel===arg?null:arg;
        else if(kind==='present')present(c,arg,arg2);
        if(sc.patience<=0&&sc.stage!=='verdict'&&sc.stage!=='sentence'){say(sc,'court','A Corte perdeu a paciência. Chegou a hora do veredito.');sc.stage='verdict';}
        render();
    }
    function line(l){
        if(l.who==='court')return '<div class="trib-court">'+esc(l.text)+'</div>';
        return '<div class="dlg-line '+(l.who==='me'?'me':'her')+'"><span>'+(l.name?'<b class="trib-who">'+esc(l.name)+'</b> ':'')+esc(l.text)+'</span></div>';
    }
    function render(){
        let el=document.getElementById('trib-overlay');
        if(!cur&&!closedView){if(el)el.remove();return;}
        if(!el){el=document.createElement('div');el.id='trib-overlay';el.className='dlg-overlay';document.body.appendChild(el);}
        if(closedView){const v=closedView;
            el.innerHTML='<div class="dlg-box trib-box"><div class="dlg-head"><i class="dlg-gem" style="--c:#5eead4"></i><div class="dlg-who"><b>Veredito · '+esc(v.name)+'</b><small>'+esc(v.verdict)+(v.sentence?' · '+esc(v.sentence):'')+'</small></div><button class="dlg-x" onclick="GempireTribunal.close()" aria-label="Fechar">×</button></div><div class="dlg-log">'+v.log.map(line).join('')+
                '<div class="trib-facts">'+(v.facts.length?v.facts.map(f=>'<small class="'+f.side+'">⚖ '+esc(f.text)+'</small>').join(''):'<small>'+esc(v.truthHint)+'</small>')+'</div><div class="dlg-chips"><span class="'+(v.justice>=0?'up':'down')+'">'+(v.justice>=0?'+':'')+v.justice+' justiça</span>'+(v.notes?'<span class="down">'+esc(v.notes)+'</span>':'')+'</div></div><div class="dlg-choices"><button class="dlg-choice" onclick="GempireTribunal.close()">Encerrar a sessão</button></div></div>';
            return;}
        const c=C();if(!c){close();return;}const sc=c.sc,t=T();
        let h='<div class="dlg-box trib-box" role="dialog" aria-label="Tribunal"><div class="dlg-head"><i class="dlg-gem" style="--c:#5eead4"></i><div class="dlg-who"><b>'+esc(t.caseName(c))+'</b><small>'+esc(t.CHARGES[c.charge].label)+' · gravidade '+t.CHARGES[c.charge].sev+'</small></div><button class="dlg-x" onclick="GempireTribunal.close()" aria-label="Fechar">×</button></div>';
        h+='<div class="trib-patience"><span>Paciência da Corte</span><i><b style="width:'+(sc.patience/PATIENCE*100)+'%"></b></i><em>'+sc.patience+'</em></div>';
        h+='<div class="dlg-log" id="trib-log">'+sc.log.map(line).join('')+'</div>';
        h+='<div class="dlg-choices">';
        if(sc.stage==='sentence'){
            const sev=t.CHARGES[c.charge].sev,ideal=sev===1?.5:sev===2?1.5:3;h+='<div class="dlg-group">Sentença</div>'+Object.entries(t.SENTENCES).filter(([,s])=>s.kinds.includes(c.defendant.kind)).map(([k,s])=>{const dis=t.sentenceBlocked(c,k);return '<button class="dlg-choice" '+(dis?'disabled title="'+esc(dis)+'"':'')+' onclick="GempireTribunal.sentence(\''+k+'\')">'+esc(SENT_LINES[k]||s.label)+' <small>('+esc(s.label)+(dis?' · '+esc(dis):Math.abs(s.harsh-ideal)<=1?' · ⚖ proporcional':s.harsh>ideal?' · dura demais':' · branda demais')+')</small></button>';}).join('')+'<small class="dlg-note">Sentenças proporcionais à gravidade ('+t.CHARGES[c.charge].sev+') aumentam a justiça.</small>';
        }else if(sc.stage==='verdict'){
            h+='<div class="trib-facts">'+(sc.facts.length?sc.facts.map(f=>'<small class="'+f.side+'">⚖ '+esc(f.text)+'</small>').join(''):'<small>Nenhum fato foi estabelecido. Um veredito agora é um palpite, e erros acabam vindo à tona.</small>')+'</div>';
            if(!sc.council&&t.presentDiamonds().length)h+='<button class="dlg-choice" onclick="GempireTribunal.act(\'council\')">“Diamantes, o que a Corte pensa?”</button>';
            h+='<button class="dlg-choice" onclick="GempireTribunal.verdict(true)">“Culpada. As provas não deixam dúvida.”</button><button class="dlg-choice" onclick="GempireTribunal.verdict(false)">“Inocente. A acusação não se sustentou.”</button>';
            if(t.presentDiamonds().length>=2)h+=abstainBtn();
            if(sc.patience>0)h+='<button class="dlg-choice trib-minor" onclick="GempireTribunal.act(\'back\')">Voltar à instrução</button>';
        }else{
            const sel=sc.sel&&sc.st[sc.sel];
            if(sel){
                h+='<div class="dlg-group">Contestar: “'+esc(sel.text)+'” — com qual prova?</div>'+sc.exOrder.filter(id=>sc.ex[id].visible).map(id=>'<button class="dlg-choice" onclick="GempireTribunal.act(\'present\',\''+sel.id+'\',\''+id+'\')">«'+esc(sc.ex[id].name)+'» <small>'+esc(sc.ex[id].desc)+'</small></button>').join('')+'<button class="dlg-choice trib-minor" onclick="GempireTribunal.act(\'select\',\''+sel.id+'\')">Cancelar</button>';
            }else{
                h+='<details class="trib-record" open><summary>Depoimentos ('+sc.order.filter(id=>sc.st[id].visible).length+')</summary>'+sc.order.filter(id=>sc.st[id].visible).map(id=>{const s=sc.st[id];return '<div class="trib-st"><small><b>'+esc(stName(sc,s))+':</b> '+esc(s.text)+'</small><div><button class="btn" '+(s.pressed?'disabled':'')+' onclick="GempireTribunal.act(\'press\',\''+id+'\')">'+(s.pressed?'Pressionado':'Pressionar')+'</button><button class="btn btn-pink" onclick="GempireTribunal.act(\'select\',\''+id+'\')">Contestar</button></div></div>';}).join('')+'</details>';
                h+='<details class="trib-record"><summary>Provas ('+sc.exOrder.filter(id=>sc.ex[id].visible).length+')</summary>'+sc.exOrder.filter(id=>sc.ex[id].visible).map(id=>'<div class="trib-st"><small><b>«'+esc(sc.ex[id].name)+'»</b> '+esc(sc.ex[id].desc)+'</small></div>').join('')+'</details>';
                h+=Object.entries(ACTIONS).filter(([,a])=>a.ok(c)).map(([k,a])=>'<button class="dlg-choice" onclick="GempireTribunal.act(\''+k+'\')">'+esc(a.label(c))+(k==='vision'?' <small>(2 de paciência)</small>':k==='comfort'?' <small>(sem custo)</small>':'')+'</button>').join('');
                h+='<button class="dlg-choice trib-verdict" onclick="GempireTribunal.act(\'verdictStage\')">Encerrar a instrução e dar o veredito</button>';
                if(t.presentDiamonds().length>=2)h+=abstainBtn();
            }
        }
        h+='</div>';
        if(!sc.stage)h+='<form class="dlg-say" onsubmit="GempireTribunal.say(this.t.value);this.t.value=\'\';return false"><input name="t" type="text" maxlength="240" autocomplete="off" placeholder="Fale ao Tribunal com suas palavras…"><button type="submit" class="btn btn-cyan">Dizer</button></form>';
        h+='</div>';
        el.innerHTML=h;const lg=el.querySelector('#trib-log');if(lg)lg.scrollTop=lg.scrollHeight;
    }
    function abstainBtn(){return '<button class="dlg-choice trib-minor" onclick="GempireTribunal.abstain()">“Eu me retiro. Que as Diamantes decidam entre si.” <small>(o Conselho debate e vota sem você; a justiça ganha ou perde só metade)</small></button>';}
    function abstain(){
        const c=C();if(!c)return;if(T().presentDiamonds().length<2){say(c.sc,'her','Não há Diamantes suficientes na Corte para formar um Conselho.','Escrivã');render();return;}
        say(c.sc,'me','“Eu me retiro. Que as Diamantes decidam entre si.”');
        T().abstain(c.id);close();
    }
    window.GempireTribunal={open,close,act,say:freeText,verdict,sentence,build,abstain,_cur:()=>C()};
})();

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
    const PATIENCE=18;

    // ------------------------------------------------------------ vocabulário de cada acusação
    const N={
        embezzlement:{act:'desviou frascos de essência do cofre',place:'Câmara de Essência',object:'os frascos de essência',record:'Registro do cofre',secret:'o lacre dos frascos era de cristal azul',moved:'Os frascos de essência'},
        conspiracy:{act:'se reuniu com conspiradoras',place:'câmaras baixas do Palácio',object:'as mensagens cifradas',record:'Registro de entradas do Palácio',secret:'as mensagens eram assinadas com um losango partido',moved:'As mensagens cifradas'},
        insubordination:{act:'ignorou a ordem de mobilização',place:'posto de guarda do portão leste',object:'a ordem selada',record:'Diário de turnos da guarda',secret:'a ordem foi entregue dobrada em três, com o selo rachado',moved:'A ordem de mobilização'},
        fusion:{act:'se fundiu com uma Gem de outra casta',place:'salão de baile',object:'os fragmentos de luz da fusão',record:'Gravação da Pérola do salão',secret:'a fusão tinha quatro braços e um único olho',moved:'O convite para a dança'},
        prophecy:{act:'anunciou uma visão falsa à Corte',place:'Observatório',object:'o pergaminho da visão',record:'Arquivo de visões do Observatório',secret:'o pergaminho foi escrito com tinta de safira moída',moved:'O pergaminho da visão'},
        negligence:{act:'abandonou o posto',place:'Injetor do setor norte',object:'o alarme ignorado',record:'Diário de turnos do Injetor',secret:'o alarme tocou três vezes antes de silenciar',moved:'O turno do Injetor'},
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
        const ctx={def,place:place.n,placeEm:place.em,placeDe:place.de,alibi:alibi.n,alibiEm:alibi.em,alibiDe:alibi.de,since,alibiW,time,earlier,witName,witCaste,patName,defCaste,facetD,facetW,accName:acc?acc.name:null,object:n.object};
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
        extras(c,sc);
        sc.log.push({who:'court',text:'A Corte se levanta. '+cap(def)+' é acusada de '+t.CHARGES[c.charge].label.toLowerCase()+'.'});
        sc.log.push({who:'her',name:'Promotora',text:sc.st.a1.text});
        sc.log.push({who:'court',text:'A promotoria apresenta: '+sc.ex.e1.name+(sc.ex.e0?' e a '+sc.ex.e0.name.toLowerCase():'')+'.'});
        return sc;
    }

    // ------------------------------------------------------------ testemunhas, perícia e comportamento
    const DEMEANOR={nervous:'nervosa',proud:'orgulhosa',calm:'serena',defiant:'desafiadora'};
    function extras(c,sc){
        const x=sc.ctx,n=N[c.charge]||N.insubordination;
        x.placeEm=x.placeEm||'em '+x.place;x.placeDe=x.placeDe||'de '+x.place;x.alibiEm=x.alibiEm||'em '+x.alibi;x.alibiDe=x.alibiDe||'de '+x.alibi;x.object=x.object||n.object;
        sc.demeanor=sc.demeanor||pick(Object.keys(DEMEANOR));sc.keys=sc.keys||[];sc.exam=sc.exam||{};sc.shown=sc.shown||{};
        const W=(id,name,role,blurb)=>sc.wits.push({id,name,role,blurb,called:false,asked:{}});
        sc.wits=[];
        // As Zircônias do caso: promotora (acusação) e defensora (defesa), com o grau de cada uma.
        if(sc.st.w1)W('wk',sc.st.w1.name||x.witName,'key',sc.variant==='accomplice'?'Citada pela ré como álibi':'Diz ter visto o crime');
        W('wg',pick(['Ágata da ronda','Topázio do portão','Pérola de vigia']),'guard','Estava de serviço perto '+x.placeDe+'');
        W('wc',pick(['Peridot do mesmo turno','Bismuto do mesmo setor','Rubi do mesmo esquadrão','Lápis do mesmo alojamento']),'colleague','Trabalha ao lado da ré há ciclos');
        if(['alibi','liar','identity'].includes(sc.variant))W('wa',pick(['Peridot','Pérola','Lápis','Bismuto'])+' '+x.alibiDe,'alibi','Estava '+x.alibiEm+', onde a ré diz que estava');
        zir(c,sc);
    }
    function zir(c,sc){
        if(!sc.zp){const t=T(),zp=c.prosecutor!=null?t.nobleById(c.prosecutor):null,zd=c.defender!=null?t.nobleById(c.defender):null;
            sc.zp={name:zp?zp.name:'Zircônia da promotoria',grade:zp?zp.grade:'A',trait:zp?zp.trait:null,used:{}};
            sc.zd=zd?{name:zd.name,grade:zd.grade,trait:zd.trait,used:{}}:null;}
    }
    // Uma prova nova trazida por testemunha ou perícia: entra na lista e abre outro caminho até a verdade.
    function newEvidence(sc,id,name,desc,key){if(!sc.ex[id]){sc.ex[id]={id,name,desc,visible:true};sc.exOrder.push(id);}if(key)sc.keys.push(Object.assign({ex:id},key));}
    function addStatement(sc,id,who,text,name,press){if(sc.st[id])return;sc.st[id]={id,who,text,name,visible:true,press:press||null,pressed:false,child:null};sc.order.push(id);}
    function wit(sc,id){return (sc.wits||[]).find(w=>w.id===id);}
    // Perguntas a cada testemunha, conforme o papel e a verdade do caso.
    function WQ(c,w){
        const sc=c.sc,x=sc.ctx,g=!!c.truth,v=sc.variant,list=[];const q=(id,label,run)=>list.push({id,label,run});
        if(w.role==='key'){
            q('repeat','“Repita o que você disse à Corte.”',()=>{const id=sc.st.w1p&&sc.st.w1p.visible?'w1p':'w1';const s=sc.st[id];say(sc,'her',s.text,w.name);});
            q('sure','“Tem certeza? Descreva exatamente.”',()=>{if(!sc.st.w1.pressed){sc.log.pop();sc.patience++;pressSt(c,'w1');}else say(sc,'her','Já disse tudo o que sei.',w.name);});
            q('who','“Alguém pediu para você depor?”',()=>{say(sc,'her',v==='accomplice'?pick(['Ninguém! Ninguém pediu nada.','Eu... vim por vontade própria.']):v==='liar'?pick(['Ninguém. Eu vi, só isso.','Por que todas acham que alguém me mandou?']):'Ninguém. Fui chamada pela promotoria.',w.name);if(v==='accomplice'||v==='liar')say(sc,'court','A voz dela vacilou.');});
            q('know','“Você conhece bem a ré?”',()=>say(sc,'her',v==='accomplice'?'Somos... amigas. Do mesmo lote.':v==='liar'?'Só de vista. Nunca gostei dela, se quer saber.':'Só de vista.',w.name));
        }else if(w.role==='guard'){
            q('saw','“O que você viu '+x.time+'?”',()=>{let t;
                if(v==='order')t='Vi a ré '+x.placeEm+', sim. Ela carregava um papel selado e parecia com pressa de cumprir algo.';
                else if(v==='liar')t='Eu fazia a ronda '+x.placeEm+'. Não vi '+(sc.st.w1&&sc.st.w1.name||x.witName)+' por lá em nenhum momento daquele turno.';
                else if(v==='identity')t='Vi uma '+x.defCaste+' passando rápido. As facetas brilhavam diferente das de '+x.def+', acho. Não posso jurar.';
                else if(v==='accomplice')t='Vi '+x.witName+' sozinha '+x.alibiEm+'. Sozinha, tenho certeza.';
                else t='Vi uma '+x.defCaste+' saindo '+x.placeDe+' com pressa. Não vi o rosto.';
                addStatement(sc,'g1','Testemunha',t,w.name,'Foi o que vi. Não vou inventar o resto.');say(sc,'her',t,w.name);});
            q('routine','“Era um turno comum?”',()=>say(sc,'her',pick(['Comum até demais. Por isso lembro do que fugiu da rotina.','Não. O alarme tinha sido desligado mais cedo. Ninguém soube explicar.','Comum. Só o movimento '+x.placeDe+' que foi estranho.']),w.name));
            q('who','“Quem mais passou por lá?”',()=>say(sc,'her',v==='liar'?'Só a escala de sempre. E a escala não tinha o nome de '+(sc.st.w1&&sc.st.w1.name||x.witName)+'.':pick(['Só a escala de sempre.','Duas Peridots da manutenção. Saíram antes.','Ninguém que eu não conhecesse.']),w.name));
        }else if(w.role==='colleague'){
            q('char','“Como é a ré?”',()=>say(sc,'her',g?pick(['Ambiciosa. Vivia dizendo que ninguém a notava.','Competente, mas guardava rancor de muita gente.','Esperta. Esperta demais, às vezes.']):pick(['Dedicada. Nunca faltou a um turno.','Quieta, gentil. Não faz o tipo de quem '+(N[c.charge]||N.insubordination).act+'.','Leal até o fim. Eu confiaria a minha gema a ela.']),w.name));
            q('talk','“Ela comentou algo antes do ocorrido?”',()=>{const t=g?'Disse que '+x.object.replace(/^(os|as|o|a) /,'')+' “resolveriam a vida dela”. Achei que era brincadeira.':'Comentou que alguém andava rondando '+x.placeEm+'. Parecia preocupada.';addStatement(sc,'c1','Testemunha',t,w.name);say(sc,'her',t,w.name);});
            q('after','“Como ela agiu depois?”',()=>say(sc,'her',g?pick(['Mudou de caminho. Evitava passar '+x.placeEm+'.','Ficou estranha. Ria de tudo, nervosa.']):pick(['Normal. Ficou tão surpresa quanto nós com a acusação.','Chorou quando soube. Depois quis ajudar a investigar.']),w.name));
        }else if(w.role==='alibi'){
            q('conf','“A ré esteve '+x.alibiEm+' '+x.time+'?”',()=>{
                if(g){const t='Não. Eu fiquei '+x.alibiEm+' o turno inteiro, e ela não apareceu.';addStatement(sc,'a2','Testemunha',t,w.name);say(sc,'her',t,w.name);
                    newEvidence(sc,'eW','Depoimento de '+w.name,'Afirma que a ré não esteve '+x.alibiEm+' '+x.time+'.',{st:'d1',side:'guilt',fact:'Uma testemunha independente desmente o álibi: a ré não esteve '+x.alibiEm+'.'});}
                else{const t='Sim. Ela ficou comigo '+x.alibiEm+' o turno todo. Lembro porque ela me ajudou a '+pick(['arrumar os registros','carregar cristais','consertar uma porta emperrada'])+'.';addStatement(sc,'a2','Testemunha',t,w.name);say(sc,'her',t,w.name);
                    newEvidence(sc,'eW','Depoimento de '+w.name,'Confirma a ré '+x.alibiEm+' '+x.time+'.',{st:'a1',alt:['w1','w1p'],side:'innocence',fact:'Uma testemunha independente confirma o álibi: a ré estava '+x.alibiEm+'.'});}
                say(sc,'court','A Escrivã registra o depoimento entre as provas.');});
            q('other','“Viu algo estranho naquele turno?”',()=>say(sc,'her',pick(['Nada. Foi um turno tranquilo '+x.alibiEm+'.','Só um barulho vindo '+x.placeDe+'. Não fui ver.']),w.name));
        }
        return list;
    }
    // ------------------------------------------------------------ Zircônias: acusação e defesa
    // Cada uma defende o próprio lado. Quando o lado dela é o verdadeiro, a habilidade (grau S ou A)
    // decide se ela encontra a contradição certa; quando não é, ela argumenta bem mas aponta para o lugar errado.
    const skill=z=>z.grade==='S'?.8:.55;
    const zname=(sc,side)=>side==='p'?'Promotora '+sc.zp.name:'Defensora '+(sc.zd?sc.zd.name:'');
    function sideKeys(c,side){return keysOf(c.sc).filter(k=>k&&k.side===(side==='p'?'guilt':'innocence'));}
    function howTo(sc,id){
        const s=sc.st[id];if(!s)return '';const par=sc.order.find(k=>sc.st[k].child===id);
        if(par){const ps=sc.st[par];return ' (pressione '+(ps.who==='Ré'?'a ré sobre o que ela disse'+(ps.visible?'':' quando perguntar onde ela estava '+sc.ctx.time):ps.who==='Testemunha'?stName(sc,ps)+' sobre o depoimento'+(ps.visible?'':(sc.variant==='accomplice'&&!sc.asked.alibi?', depois de perguntar à ré onde ela estava '+sc.ctx.time+' e chamar a testemunha':', depois de chamá-la')):'a promotora')+')';}
        if(id==='d1')return ' (pergunte à ré onde ela estava '+sc.ctx.time+')';
        if(s.who==='Testemunha'){const w=(sc.wits||[]).find(w=>w.role==='key');return w&&!w.called?' (chame '+w.name+' para depor)':' (pressione o depoimento da testemunha)';}
        return ' (quando esse depoimento vier)';}
    function stLabel(sc,id){const s=sc.st[id];if(!s)return 'o depoimento';return s.who==='Testemunha'?'o que '+stName(sc,s)+' disse':s.who==='Ré'?'o que a ré disse':'a acusação';}
    const ARG={p:{open:['Minha Diamante, a acusação é clara: ','A promotoria demonstrará que ','Os fatos não deixam espaço para dúvida: '],
                  pathos:['Se a Corte absolver, quem mais vai achar que pode o mesmo?','A ordem do Império depende de que crimes tenham consequência.','Cada ciclo sem punição é um convite à próxima falta.']},
               d:{open:['Minha Diamante, a defesa pede cautela: ','A defesa lembra que ','Antes de qualquer veredito, considere: '],
                  pathos:['Uma Gem inocente estilhaçada não volta. Uma culpada solta ainda pode ser julgada.','A dúvida, nesta Corte, sempre pesou a favor da ré.','A ré serviu o Império por ciclos. Isso merece ser lembrado.']}};
    function argue(c,side){
        const sc=c.sc,z=side==='p'?sc.zp:sc.zd,x=sc.ctx,n=N[c.charge]||N.insubordination;if(!z||z.used.argue)return;z.used.argue=1;
        say(sc,'me',side==='p'?'“Promotora, apresente a acusação.”':'“Defensora, a palavra é sua.”');
        const keys=sideKeys(c,side).filter(k=>sc.st[k.st]&&sc.ex[k.ex]),found=keys.length&&Math.random()<skill(z);
        let t=pick(ARG[side].open)+(side==='p'?x.def+' '+n.act+' '+x.placeEm+'.':'nada até agora liga '+x.def+' ao que aconteceu '+x.placeEm+'.');
        // Advogadas também erram: a do lado errado aposta numa comparação que não se sustenta (a pista não entrega o veredito).
        let pair=found?keys[0]:null;
        const sk=skill(z),right=side==='p'?!!c.truth:!c.truth;if(!pair&&Math.random()<(right?.6:sk+(1-sk)*.6)){const all=keysOf(sc),exs=sc.exOrder.filter(id=>sc.ex[id]),isChild=id=>sc.order.some(k=>sc.st[k].child===id),sts=sc.order.filter(id=>{const q=sc.st[id];if(!q||(!q.visible&&isChild(id)))return false;return side==='p'?q.who!=='Promotora':q.who!=='Ré';});
            const opts=[];exs.forEach(e=>sts.forEach(st=>{if(!all.some(k=>k.ex===e&&(k.st===st||(k.alt||[]).includes(st)))&&!(sc.hintPair&&sc.hintPair.st===st&&sc.hintPair.ex===e))opts.push({st,ex:e});}));if(opts.length)pair=pick(opts);}
        if(pair){sc.hintPair=pair;t+=' Peço à Corte que compare «'+sc.ex[pair.ex].name+'» com '+stLabel(sc,pair.st)+(sc.st[pair.st].visible?'':howTo(sc,pair.st))+'.';}
        else{const ex=sc.exOrder.filter(id=>sc.ex[id].visible);t+=ex.length&&Math.random()<.5?' «'+sc.ex[pick(ex)].name+'» fala por si.':' '+pick(ARG[side].pathos);}
        say(sc,'her',t,zname(sc,side));
    }
    function bring(c,side){
        const sc=c.sc,z=side==='p'?sc.zp:sc.zd,x=sc.ctx;if(!z||z.used.bring)return;z.used.bring=1;spend(sc,1);
        say(sc,'me',side==='p'?'“Promotora, a promotoria tem mais provas?”':'“Defensora, a defesa tem provas?”');
        const right=side==='p'?!!c.truth:!c.truth,ok=right&&Math.random()<skill(z);
        if(side==='p'){
            const hid=sc.exOrder.filter(id=>!sc.ex[id].visible);
            if(hid.length){hid.forEach(id=>show(sc,id));say(sc,'her','A promotoria apresenta: '+hid.map(id=>'«'+sc.ex[id].name+'»').join(', ')+'.',zname(sc,'p'));return;}
            if(ok&&!sc.forensic){sc.forensic=true;const obj=x.object.replace(/^(os|as|o|a) /,'');newEvidence(sc,'eF','Laudo pedido pela promotoria','Marcas de facetas '+x.facetD+' em '+obj+': o mesmo corte da ré.',{st:'d1',alt:['d1p'],side:'guilt',fact:'O laudo da promotoria achou as facetas da ré ('+x.facetD+') em '+obj+'.'});say(sc,'her','A promotoria encomendou uma perícia. O laudo mostra as facetas da ré em '+obj+'.',zname(sc,'p'));return;}
            newEvidence(sc,'eP','Ficha de conduta da ré',pick(['Duas advertências antigas por atraso.','Uma queixa de uma colega, nunca apurada.','Registro de uma discussão com a supervisora.']));say(sc,'her','A promotoria junta a ficha de conduta da ré. Que a Corte tire suas conclusões.',zname(sc,'p'));return;
        }
        if(ok){
            if(sc.variant==='order'&&sc.ex.e2&&!sc.ex.e2.visible){show(sc,'e2');say(sc,'her','A defesa apresenta «'+sc.ex.e2.name+'». A ré agiu por ordem.',zname(sc,'d'));return;}
            if(['liar','identity'].includes(sc.variant)){newEvidence(sc,'eD','Registro de passagem apresentado pela defesa','Duas Gems registraram a ré '+x.alibiEm+' '+x.time+'.',{st:'a1',alt:['w1','w1p'],side:'innocence',fact:'A defesa provou que a ré estava '+x.alibiEm+' '+x.time+'.'});say(sc,'her','A defesa localizou um registro de passagem: a ré estava '+x.alibiEm+' na hora do crime.',zname(sc,'d'));return;}
            if(!sc.forensic){sc.forensic=true;newEvidence(sc,'eF','Laudo pedido pela defesa','O selo de '+x.patName+' aparece em '+x.object.replace(/^(os|as|o|a) /,'')+'.',{st:'a1',side:'innocence',fact:'O laudo da defesa achou o selo de '+x.patName+': a ré agia com autorização.'});say(sc,'her','A defesa pediu uma perícia. O selo de '+x.patName+' está lá.',zname(sc,'d'));return;}
        }
        newEvidence(sc,'eR','Cartas de recomendação',pick(['Três supervisoras elogiam a dedicação da ré.','A antiga chefe de turno garante que ela nunca faltou.','Uma Pérola relata que a ré a ajudou num acidente.']));say(sc,'her','A defesa junta cartas de recomendação. Não provam nada sobre o dia, mas falam de quem ela é.',zname(sc,'d'));
    }
    const BEST={key:'who',guard:'saw',alibi:'conf',colleague:'talk'};
    function cross(c,side,wid){
        const sc=c.sc,z=side==='p'?sc.zp:sc.zd,w=wit(sc,wid);if(!z||!w||!w.called)return;z.used['x'+wid]=1;
        const qs=WQ(c,w).filter(q=>!w.asked[q.id]);if(!qs.length){say(sc,'her','Não há mais o que perguntar a esta testemunha.',zname(sc,side));return;}
        spend(sc,1);say(sc,'me','“'+(side==='p'?'Promotora':'Defensora')+', interrogue '+w.name+'.”');
        const right=side==='p'?!!c.truth:!c.truth,best=qs.find(q=>q.id===BEST[w.role]);
        const q=best&&right&&Math.random()<skill(z)?best:pick(qs);
        w.asked[q.id]=1;say(sc,'her',q.label.replace(/^“|”$/g,''),zname(sc,side));q.run();
    }
    function objection(sc,why){if(!sc.zd)return;say(sc,'her','Objeção! '+why,zname(sc,'d'));}
    function closing(c){
        const sc=c.sc;if(sc.closed)return;sc.closed=true;const g=sc.facts.filter(f=>f.side==='guilt').length,i=sc.facts.filter(f=>f.side==='innocence').length;
        say(sc,'court','Alegações finais.');
        say(sc,'her',g?'A promotoria lembra: '+sc.facts.find(f=>f.side==='guilt').text+' Peço a condenação.':i?'A promotoria reconhece que o caso enfraqueceu, mas mantém a acusação.':'Mesmo sem um fato decisivo, os indícios apontam para a ré. Peço a condenação.',zname(sc,'p'));
        if(sc.zd)say(sc,'her',i?'A defesa lembra: '+sc.facts.find(f=>f.side==='innocence').text+' Peço a absolvição.':g?'Os fatos pesam, eu sei. A defesa pede ao menos uma sentença proporcional.':'Nada foi provado. Na dúvida, a absolvição.',zname(sc,'d'));
        else say(sc,'court','A ré não tem defensora: fala por si mesma. “'+pick(['Eu só peço justiça.','Façam o que quiserem.','Eu não fiz isso.'])+'”');
    }
    function callWitness(c,id){
        const sc=c.sc,w=wit(sc,id);if(!w||w.called)return;
        if(w.role==='key'){if(!ACTIONS.witness.ok(c)){say(sc,'court','Essa testemunha só faz sentido depois de ouvir o álibi da ré.');return;}spend(sc,1);w.called=true;say(sc,'me','“Chamem '+w.name+' para depor.”');show(sc,'w1');say(sc,'her',sc.st.w1.text,w.name);return;}
        spend(sc,1);w.called=true;say(sc,'me','“Chamem a '+w.name+' para depor.”');
        say(sc,'her',pick(['Estou aqui, Minha Diamante.','Juro dizer o que vi.','Pergunte o que quiser.']),w.name);
    }
    function askWitness(c,id,qid){
        const sc=c.sc,w=wit(sc,id);if(!w||!w.called||w.asked[qid])return;const q=WQ(c,w).find(z=>z.id===qid);if(!q)return;
        w.asked[qid]=1;spend(sc,1);say(sc,'me',q.label);q.run();
    }
    // Perícia: um laudo que abre outro caminho para a verdade (custa 2 de paciência).
    function forensic(c){
        const sc=c.sc,x=sc.ctx,g=!!c.truth,obj=x.object.replace(/^(os|as|o|a) /,'');if(sc.forensic)return;sc.forensic=true;spend(sc,2);
        say(sc,'me','“Que as Peridots examinem '+x.object+'.”');
        let desc,key;
        if(g){desc='Marcas de facetas '+x.facetD+' em '+obj+': o mesmo corte da ré.';key={st:'d1',alt:['d1p'],side:'guilt',fact:'A perícia achou marcas das facetas da ré ('+x.facetD+') em '+obj+'.'};}
        else if(sc.variant==='order'){desc='O selo de '+x.patName+' está impresso em '+obj+'. A ação foi autorizada.';key={st:'a1',side:'innocence',fact:'A perícia achou o selo de '+x.patName+': a ré agia com autorização.'};}
        else{const other=sc.variant==='identity'?x.facetW:pick(FACETS.filter(f=>f!==x.facetD));desc='Marcas de facetas '+other+' em '+obj+'. Não correspondem às da ré ('+x.facetD+').';key={st:'a1',alt:['w1','w1p'],side:'innocence',fact:'A perícia achou marcas de outra Gem ('+other+') em '+obj+', não da ré.'};}
        newEvidence(sc,'eF','Laudo da perícia',desc,key);
        say(sc,'her','O laudo está pronto: '+desc,'Peridot perita');
    }
    const EX_HINT=['Nada fora do comum.','Manuseado por muitas Gems; impossível dizer quem.','Autêntico, segundo a Escrivã.','Há uma rasura antiga, sem relação com o caso.'];
    function examine(c,id){
        const sc=c.sc,e=sc.ex[id];if(!e||sc.exam[id])return;sc.exam[id]=1;spend(sc,1);
        say(sc,'me','“Quero examinar «'+e.name+'» de perto.”');
        const keyed=[sc.key].concat(sc.keys).find(k=>k&&k.ex===id);
        let t;
        if(id==='e0')t='Corte '+sc.ctx.facetD+', sem rachaduras. A ficha bate com a ré.';
        else if(keyed){const st=sc.st[keyed.st];const who=st?(st.who==='Testemunha'?stName(sc,st):st.who==='Ré'?'a ré':'a promotora'):'alguém';t='Algo aqui não combina com o que '+who+' disse. A Escrivã sublinha um trecho.';}
        else t=pick(EX_HINT);
        e.desc+=' 🔎 '+t;say(sc,'court','«'+e.name+'»: '+t);
    }
    const TELLS={nervous:'As mãos dela tremem. Ela desvia o olhar.',proud:'Ela ri, alto demais.',calm:'Ela fica em silêncio por um instante longo demais.',defiant:'“Isso foi plantado!”, ela grita.'};
    function showToDefendant(c,id){
        const sc=c.sc,e=sc.ex[id];if(!e||sc.shown[id])return;sc.shown[id]=1;spend(sc,1);
        say(sc,'me','“Olhe para «'+e.name+'». O que tem a dizer?”');
        const keyed=[sc.key].concat(sc.keys).find(k=>k&&k.ex===id);
        if(keyed&&keyed.side==='guilt'&&c.truth){say(sc,'her',pick(['Isso... de onde veio isso?','Não significa nada.','Eu... não sei o que dizer.']),'Ré');say(sc,'court','('+TELLS[sc.demeanor]+')');}
        else if(keyed&&keyed.side==='innocence'&&!c.truth)say(sc,'her',pick(['Isso! Isso prova o que eu disse!','Finalmente alguém olhou para isso.']),'Ré');
        else say(sc,'her',pick(['Nunca vi isso antes.','E daí? Isso não diz nada sobre mim.','Pode mostrar a todas. Não tenho nada a esconder.']),'Ré');
    }
    const DEF_LINES={
        defense:{nervous:['Eu... eu só quero voltar ao meu posto. Por favor.','Eu nunca fiz nada de errado. Nunca!'],proud:['Servi este Império melhor do que metade desta sala.','Minha ficha fala por mim.'],calm:['Peço apenas que a Corte olhe os fatos com calma.','A verdade aparece para quem procura. Confio nisso.'],defiant:['Isto é uma farsa, e todas sabem.','Julguem logo. Eu não vou implorar.']},
        feel:{nervous:'Com medo. Muito medo.',proud:'Ofendida. Mas firme.',calm:'Tranquila. Não tenho o que temer.',defiant:'Com raiva. Muita.'}};
    let cur=null; // id do caso aberto
    function C(){const t=T();if(!t||!cur)return null;const c=t.A().cases.find(x=>x.id===cur&&x.status==='trial'&&!x.delegated);if(!c){cur=null;return null;}return c;}
    function say(sc,who,text,name){sc.log.push({who,text,name});}
    function spend(sc,n){sc.patience=Math.max(0,sc.patience-n);}
    function show(sc,id){if(sc.st[id])sc.st[id].visible=true;if(sc.ex[id])sc.ex[id].visible=true;}
    function establish(c,side,text){
        const sc=c.sc;if(sc.facts.some(f=>f.text===text))return;
        sc.facts.push({side,text});say(sc,'court','⚖ Fato estabelecido: '+text);
        if(side==='innocence'&&sc.key.liar&&!sc.liarCharged){sc.liarCharged=true;const t=T(),acc=t.nobleById(sc.key.liar);if(acc&&acc.status==='court'){t.openCase({kind:'noble',nobleId:acc.id},'conspiracy',{type:'empire'},true);say(sc,'court',acc.name+' passa a responder por acusação falsa. Um novo caso foi aberto.');}}
        if(side==='innocence'&&sc.variant==='order'){const pat=T().patronOf(c);if(pat){T().loyalty(pat,-3);say(sc,'her',pat.name+' se remexe no trono: a ordem era dela, e agora toda a Corte sabe.','Corte');}}
    }
    const ACTIONS={
        zpArgue:{g:'zir',label:c=>'À Promotora '+c.sc.zp.name+': “Apresente a acusação.”',ok:c=>!!c.sc.zp&&!c.sc.zp.used.argue,run(c){c.sc.log.pop();argue(c,'p');}},
        zdArgue:{g:'zir',label:c=>'À Defensora '+c.sc.zd.name+': “A palavra é da defesa.”',ok:c=>!!c.sc.zd&&!c.sc.zd.used.argue,run(c){c.sc.log.pop();argue(c,'d');}},
        zpBring:{g:'zir',label:c=>'À Promotora '+c.sc.zp.name+': “A promotoria tem mais provas?”',ok:c=>!!c.sc.zp&&!c.sc.zp.used.bring,run(c){c.sc.log.pop();bring(c,'p');}},
        zdBring:{g:'zir',label:c=>'À Defensora '+c.sc.zd.name+': “A defesa tem provas?”',ok:c=>!!c.sc.zd&&!c.sc.zd.used.bring,run(c){c.sc.log.pop();bring(c,'d');}},
        defense:{g:'def',label:()=>'À ré: “Tem algo a dizer em sua defesa?”',ok:c=>!c.sc.asked.defense,run(c){const sc=c.sc;sc.asked.defense=1;spend(sc,1);say(sc,'her',pick(DEF_LINES.defense[sc.demeanor||'calm']),'Ré');}},
        feel:{g:'def',label:()=>'À ré: “Como você está se sentindo?”',ok:c=>!c.sc.asked.feel,run(c){const sc=c.sc;sc.asked.feel=1;say(sc,'her',DEF_LINES.feel[sc.demeanor||'calm'],'Ré');say(sc,'court','A ré parece '+DEMEANOR[sc.demeanor||'calm']+'.');}},
        object:{g:'def',label:c=>'À ré: “O que você sabe sobre '+c.sc.ctx.object+'?”',ok:c=>!c.sc.asked.object,run(c){const sc=c.sc;sc.asked.object=1;spend(sc,1);
            say(sc,'her',c.truth?pick(['Só o que todas sabem.','Por que eu saberia alguma coisa?','Nada. ...Nada que importe.']):pick(['Nada. Ouvi falar quando me acusaram.','Sei que estavam '+sc.ctx.placeEm+'. Todas sabiam.']),'Ré');if(c.truth&&sc.demeanor==='nervous')say(sc,'court','(Ela respondeu rápido demais.)');}},
        relation:{g:'def',label:c=>'À ré: “Qual é a sua relação com '+c.sc.ctx.accName+'?”',ok:c=>!!c.sc.ctx.accName&&!c.sc.asked.relation,run(c){const sc=c.sc;sc.asked.relation=1;spend(sc,1);
            say(sc,'her',sc.variant==='liar'?'Ela me odeia desde que tomei o posto que ela queria.':pick(['Quase nenhuma. Nos cumprimentamos nos corredores.','Ela é minha superiora. Sempre foi justa comigo.','Nunca nos demos bem. Mas isso não prova nada.']),'Ré');}},
        others:{g:'def',label:()=>'À ré: “Quem mais estava por lá naquele turno?”',ok:c=>!c.sc.asked.others,run(c){const sc=c.sc,g=wit(sc,'wg');sc.asked.others=1;spend(sc,1);say(sc,'her','Pergunte '+(g?'à '+g.name:'à guarda')+'. Ela estava de serviço. Ela viu mais do que eu.','Ré');}},
        plea:{g:'def',label:()=>'À ré: “Confesse agora, e a sentença será branda.”',ok:c=>!c.sc.confessed&&!c.sc.asked.plea,run(c){const sc=c.sc;sc.asked.plea=1;spend(sc,1);
            if(c.truth&&(sc.facts.some(f=>f.side==='guilt')||sc.demeanor==='nervous'&&Math.random()<.5)){sc.confessed=true;sc.plea=true;say(sc,'her','...Eu confesso. Fui eu. Por favor, lembre da sua promessa.','Ré');establish(c,'guilt','A ré confessou em troca de clemência.');say(sc,'court','A Corte espera uma sentença branda.');}
            else say(sc,'her',c.truth?pick(['Não há o que confessar.','Clemência para quê? Eu não fiz nada.']):pick(['Não vou confessar o que não fiz. Nem por clemência.','Prefiro a verdade a uma sentença leve.']),'Ré');}},
        pmotive:{g:'court',label:()=>'À promotora: “Qual seria o motivo da ré?”',ok:c=>!c.sc.asked.pmotive,run(c){const sc=c.sc;sc.asked.pmotive=1;spend(sc,1);say(sc,'her',c.truth?pick(MOTIVES.guilty):pick(['O motivo… ainda estamos apurando.','Toda Gem tem um motivo, Minha Diamante.','A denúncia era convincente. O motivo virá.']),'Promotora');}},
        accuser:{g:'court',label:c=>'À acusadora: “'+c.sc.ctx.accName+', por que fez a denúncia?”',ok:c=>!!c.sc.ctx.accName&&!c.sc.asked.accuser,run(c){const sc=c.sc;sc.asked.accuser=1;spend(sc,1);
            say(sc,'her',sc.variant==='liar'?pick(['Porque é o certo! E porque alguém tinha que dizer.','Eu vi. Isso basta.']):pick(['Os registros me preocuparam. Cumpri meu dever.','Recebi a informação e trouxe ao Tribunal, como manda a lei.']),sc.ctx.accName);if(sc.variant==='liar')say(sc,'court','(Ela evita olhar para a ré.)');}},
        forensic:{g:'court',label:c=>'“Que as Peridots periciem '+c.sc.ctx.object+'.”',ok:c=>!c.sc.forensic,run(c){c.sc.log.pop();forensic(c);}},
        recess:{g:'court',label:()=>'“A Corte entra em recesso por um turno.”',ok:c=>!c.sc.asked.recess&&c.sc.patience<=8,run(c){const sc=c.sc;sc.asked.recess=1;sc.patience=Math.min(PATIENCE,sc.patience+4);say(sc,'court','A Corte se retira e volta descansada. (+4 de paciência; só uma vez por caso.)');}},
        opinion:{g:'court',label:c=>'“'+T().presentDiamonds()[0].name+', o que a senhora vê até aqui?”',ok:c=>!c.sc.asked.opinion&&T().presentDiamonds().length>0,run(c){const sc=c.sc,m=T().presentDiamonds()[0],tn=(window.DIAMOND_TONES||{})[m.personalityId]||'grand';sc.asked.opinion=1;spend(sc,1);
            const g=sc.facts.some(f=>f.side==='guilt'),i=sc.facts.some(f=>f.side==='innocence');
            say(sc,'her',g||i?({harsh:'Os fatos estão aí. Use-os.',gentle:'Acho que a verdade já começou a aparecer.',cerebral:'Há um fato estabelecido. Eu me apoiaria nele.',grand:'Está claro como o meu brilho.'}[tn]):({harsh:'Nada provado ainda. Pressione mais.',gentle:'Ainda não sei. Ouça as testemunhas com calma.',cerebral:'Faltam dados. Examine as provas e compare com os depoimentos.',grand:'Entediante até agora. Traga algo mais dramático.'}[tn]),m.name);}},
        alibi:{g:'def',label:c=>'À ré: “Onde você estava '+c.sc.ctx.time+'?”',ok:c=>!c.sc.asked.alibi,run(c){const sc=c.sc;sc.asked.alibi=1;spend(sc,1);show(sc,'d1');say(sc,'her',sc.st.d1.text,'Ré');}},
        motive:{g:'def',label:()=>'À ré: “Por que alguém a acusaria disso?”',ok:c=>!c.sc.asked.motive,run(c){const sc=c.sc;sc.asked.motive=1;spend(sc,1);say(sc,'her',c.truth?pick(['Inveja, Minha Diamante. Só inveja.','Eu... não sei. Talvez alguém queira o meu posto.','Pergunte à promotora. Ela adora uma história.']):pick(MOTIVES.innocent),'Ré');}},
        witness:{g:'hidden',label:c=>'“Chamem '+(c.sc.st.w1&&c.sc.st.w1.name||c.sc.ctx.witName)+' para depor.”',ok:c=>!!c.sc.st.w1&&!c.sc.st.w1.visible&&(c.sc.variant!=='accomplice'||c.sc.st.d1.visible),run(c){const sc=c.sc;spend(sc,1);show(sc,'w1');say(sc,'her',sc.st.w1.text,sc.st.w1.name||sc.ctx.witName);}},
        evidence:{g:'court',label:()=>'À promotora: “Que outras provas a promotoria tem?”',ok:c=>c.sc.exOrder.some(id=>!c.sc.ex[id].visible),run(c){const sc=c.sc;spend(sc,1);const hid=sc.exOrder.filter(id=>!sc.ex[id].visible);hid.forEach(id=>show(sc,id));say(sc,'her','A promotoria apresenta: '+hid.map(id=>sc.ex[id].name).join(', ')+'.','Promotora');}},
        vision:{g:'court',label:()=>'À Safira: “Diga o que vê neste caso.”',ok:c=>!c.sc.asked.vision&&T().activeNobles().some(n=>n.caste==='sapphire'&&n.status==='court'),run(c){const sc=c.sc;sc.asked.vision=1;spend(sc,2);const st=sc.st[sc.key.st],who=st.who==='Ré'?'na voz da ré':st.who==='Promotora'?'na acusação da promotora':'no depoimento da testemunha';const ex=sc.ex[sc.key.ex];say(sc,'her','Vejo uma rachadura '+who+'... e ela brilha quando alguém olha para «'+ex.name+'».','Safira');}},
        patron:{g:'court',label:c=>'“'+T().patronOf(c).name+', a senhora responde por esta nobre?”',ok:c=>!c.sc.asked.patron&&!!T().patronOf(c),run(c){const sc=c.sc,pat=T().patronOf(c);sc.asked.patron=1;spend(sc,1);T().loyalty(pat,2);
            if(sc.variant==='order'){show(sc,'e2');say(sc,'her','Respondo. Aquela ordem foi minha. Mostrem a ordem selada à Corte.',pat.name);}
            else if(c.truth&&(window.DIAMOND_TONES||{})[pat.personalityId]==='harsh')say(sc,'her','Não protejo quem falha. Se ela errou, que pague como qualquer uma.',pat.name);
            else say(sc,'her','Respondo por ela. Sempre serviu bem à minha corte.',pat.name);}},
        intimidate:{g:'def',label:()=>'À ré: “Confesse. Ou isto vai acabar mal para você.”',ok:c=>!c.sc.confessed,run(c){const sc=c.sc;spend(sc,1);
            if(c.truth&&sc.facts.some(f=>f.side==='guilt')){sc.confessed=true;say(sc,'her','...Está bem. Fui eu. Não há mais como negar.','Ré');establish(c,'guilt','A ré confessou diante da Corte.');}
            else{sc.lean+=1;c.jp=(c.jp||0)+1;objection(sc,'A Suprema pressiona a ré sem nenhuma prova.');say(sc,'her',c.truth?'Ameaças não são provas, Minha Diamante.':'Eu... eu não fiz nada! Por que me trata assim?','Ré');say(sc,'court','A Corte murmura: ameaçar sem prova parece parcialidade.');}}},
        comfort:{g:'def',label:()=>'À ré: “Fale com calma. Ninguém será condenada sem prova.”',ok:c=>!c.sc.asked.comfort,run(c){const sc=c.sc;sc.asked.comfort=1;
            // Sem custo: a ré fica mais disposta a detalhar (pressionar o próximo depoimento dela não gasta paciência).
            sc.freePress=true;say(sc,'her',c.truth?'...Obrigada. Pergunte o que quiser.':'Obrigada. Eu vou contar tudo, tudo mesmo.','Ré');}}
    };
    const LABEL_WHO={Promotora:'promotora','Ré':'ré',Testemunha:'testemunha'};
    function stName(sc,s){return s.who==='Testemunha'?(s.name||sc.ctx.witName):s.who;}
    function pressSt(c,id){
        const sc=c.sc,s=sc.st[id];if(!s||!s.visible||s.pressed)return;
        if(id==='w1'){const w=wit(sc,'wk');if(w)w.called=true;}
        const free=sc.freePress&&s.who==='Ré';if(free)sc.freePress=false;else spend(sc,1);
        s.pressed=true;say(sc,'me','“'+pressLine(s)+'”');
        if(s.child){show(sc,s.child);say(sc,'her',sc.st[s.child].text,stName(sc,sc.st[s.child]));}
        else say(sc,'her',s.press||'Não tenho mais nada a acrescentar.',stName(sc,s));
    }
    function keysOf(sc){return [sc.key].concat(sc.keys||[]).filter(Boolean);}
    function pressLine(s){return s.who==='Ré'?'Conte isso direito. Com detalhes.':s.who==='Promotora'?'Com base em quê, promotora?':'Tem certeza? Descreva exatamente o que viu.';}
    function present(c,stId,exId){
        const sc=c.sc,s=sc.st[stId],e=sc.ex[exId];if(!s||!e||!s.visible||!e.visible)return;
        say(sc,'me','“Apresento «'+e.name+'» contra o que '+(s.who==='Testemunha'?stName(sc,s):'a '+LABEL_WHO[s.who])+' disse: '+s.text+'”');
        const k=keysOf(sc).find(k=>(k.st===stId||(k.alt||[]).includes(stId))&&k.ex===exId)||sc.key,hit=(k.st===stId||(k.alt||[]).includes(stId))&&k.ex===exId;
        if(hit){spend(sc,1);say(sc,'court','A sala se cala. «'+e.name+'»: '+e.desc);establish(c,k.side,k.fact);
            say(sc,'her',k.side==='guilt'?pick(['Isso... isso não prova nada!','Eu... não sei explicar.','Alguém adulterou isso!']):pick(['Objeção retirada. A promotoria precisa rever o caso.','...A promotoria não esperava por isso.']),k.side==='guilt'?(stId.startsWith('w')?stName(sc,s):'Ré'):'Promotora');}
        else{spend(sc,2);sc.wrong++;const side=s.who==='Promotora'?'d':'p';if(side==='d'&&!sc.zd)say(sc,'court','A Corte não vê contradição aí.');else say(sc,'her',pick(side==='d'?['Objeção! A prova não tem relação com o que a promotoria afirmou.','A defesa lembra: isso não contradiz nada.']:['E daí? Isso não contradiz nada do que foi dito.','Com todo o respeito, a prova não tem relação com esse depoimento.']),zname(sc,side));}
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
        if(/(defensora|defesa|advogada de defesa)/.test(t)||/(promotora|promotoria|acusacao)/.test(t)&&/(argument|alega|acusacao|interrog|testemunh|prova|evidenc|pergunte|apresente)/.test(t)){
            const side=/(defensora|defesa)/.test(t)?'d':'p',z=side==='p'?sc.zp:sc.zd;
            if(z){sc.log.pop();
                if(/(interrog|pergunte|testemunh|inquir)/.test(t)){const RW={guard:/(guarda|vigia|ronda|portao|sentinela)/,colleague:/(colega|companheira|turno|esquadrao|setor)/,key:/(chave|principal|primeira)/,alibi:/(alibi|confirm)/},cw=(sc.wits||[]).filter(w=>w.called);const w=cw.find(w=>norm(w.name).split(' ').some(x=>x.length>3&&t.includes(x)))||cw.find(w=>RW[w.role]&&RW[w.role].test(t))||cw.find(w=>!z.used['x'+w.id])||cw[cw.length-1];if(w){cross(c,side,w.id);render();return;}say(sc,'her','Chame uma testemunha primeiro, Minha Diamante.',zname(sc,side));render();return;}
                if(/(prova|evidenc|documento|registro|laudo)/.test(t)&&!z.used.bring){bring(c,side);render();return;}
                if(!z.used.argue){argue(c,side);render();return;}
                say(sc,'her',pick(side==='p'?['A promotoria já expôs a acusação. Mantenho cada palavra.','Aguardo a decisão da Corte, Minha Diamante.']:['A defesa já falou. Peço que a Corte pese cada prova.','Estou pronta para contestar o que vier.']),zname(sc,side));render();return;}
            else if(side==='d'){say(sc,'court','Não há Zircônia livre para a defesa: a ré se defende sozinha.');render();return;}}
        const go=k=>{if(ACTIONS[k]&&ACTIONS[k].ok(c)){ACTIONS[k].run(c);render();return true;}return false;};
        if(/(pericia|laudo|perit|analise)/.test(t)&&!sc.forensic){sc.log.pop();forensic(c);render();return;}
        if(/examin/.test(t)&&ex&&!sc.exam[ex]){sc.log.pop();examine(c,ex);render();return;}
        if(/(mostr|olhe para|veja isto)/.test(t)&&ex&&!sc.shown[ex]&&/\b(re|acusada)\b/.test(t)){sc.log.pop();showToDefendant(c,ex);render();return;}
        {const w=(sc.wits||[]).find(w=>norm(w.name).split(' ').some(x=>x.length>3&&t.includes(x)));
         if(w&&!w.called&&/(cham|traga|depor|testemunh|ouvir)/.test(t)){sc.log.pop();callWitness(c,w.id);render();return;}
         if(w&&w.called){const q=WQ(c,w).find(q=>!w.asked[q.id]&&norm(q.label).split(' ').filter(x=>x.length>4).some(x=>t.includes(x)))||WQ(c,w).find(q=>!w.asked[q.id]);if(q){sc.log.pop();askWitness(c,w.id,q.id);render();return;}}}
        if(/(guarda|vigia|ronda)/.test(t)){const w=wit(sc,'wg');if(w&&!w.called){sc.log.pop();callWitness(c,'wg');render();return;}}
        if(/(colega|companheira|conhece a re)/.test(t)){const w=wit(sc,'wc');if(w&&!w.called){sc.log.pop();callWitness(c,'wc');render();return;}}
        if(/(recesso|pausa|intervalo)/.test(t)&&go('recess'))return;
        if(/(em sua defesa|algo a dizer|se defender|defenda)/.test(t)&&go('defense'))return;
        if(/(como (voce )?(esta|se sente))/.test(t)&&go('feel'))return;
        if(/(clemencia|acordo|sentenca (sera )?branda|pena (mais )?leve)/.test(t)&&go('plea'))return;
        if(/(quem mais)/.test(t)&&go('others'))return;
        if(/(acusadora|denuncia|denunciou)/.test(t)&&go('accuser'))return;
        if(/(relacao|se conhecem|conhece a acusadora)/.test(t)&&go('relation'))return;
        if(/(sabe sobre|o que sabe)/.test(t)&&go('object'))return;
        if(/(opiniao|o que (a senhora|voce) ve|diamantes acham)/.test(t)&&go('opinion'))return;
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
        if(freeAnswer(c,t,raw)){render();return;}
        say(sc,'her',pick(['A Corte aguarda uma pergunta ou uma prova, Minha Diamante.','Com todo o respeito: isso não ajuda a esclarecer o caso.','Pode repetir de outro jeito? Pergunte, pressione um depoimento ou apresente uma prova.']),'Escrivã');
        render();
    }

    // Respostas livres: quem foi interpelada responde no próprio estilo (sem gastar paciência, mas sem revelar fatos).
    const FREE={
        guiltyRe:{nervous:['Eu... eu não sei responder isso.','Por favor, não me pergunte isso agora.','Isso não tem nada a ver com o caso!','Eu já disse tudo... juro.'],proud:['Não vou me rebaixar a responder isso.','Pergunte algo que importe.','Minha ficha responde por mim.','Que pergunta pequena para uma Corte tão grande.'],calm:['Responderei com calma: não tenho nada a acrescentar.','Entendo a pergunta. A resposta é a mesma de antes.','Não vejo relação com a acusação, mas respondo: não.','Prefiro me ater aos fatos.'],defiant:['E se eu não responder?','Isso é um julgamento ou um espetáculo?','Pergunte à promotora. Ela adora inventar.','Não devo explicações a quem já me condenou.']},
        innocentRe:{nervous:['Eu respondo tudo, tudo! Só quero que acreditem em mim.','Eu não sei... mas sei que não fiz nada!','Por favor, olhem as provas com cuidado.','Eu... eu estou com medo, mas estou dizendo a verdade.'],proud:['Respondo com prazer: sou inocente, e o tempo vai mostrar.','Servi bem. Isso não muda com uma pergunta.','Pergunte o que quiser. Não tenho o que esconder.','A verdade está do meu lado. Pode perguntar.'],calm:['Pode perguntar o que quiser, Minha Diamante.','A resposta é simples: não fui eu.','Confio que a Corte vai encontrar a verdade.','Responderei com a verdade, como sempre.'],defiant:['Já disse que não fui eu! Quantas vezes mais?','Investiguem quem me acusou!','Isso é injusto e todas sabem.','Façam a pergunta certa e acharão a culpada certa.']},
        prosecutor:['A promotoria mantém a acusação.','A promotoria responde: os registros falam por si.','Com todo o respeito, a pergunta deveria ir à ré.','A promotoria não tem objeção, Minha Diamante.','Isso será esclarecido pelas provas.','A promotoria anotou a observação.'],
        witness:['Só sei o que vi, Minha Diamante.','Não tenho mais nada a dizer sobre isso.','Eu... prefiro não especular.','Juro que contei tudo.','Se eu lembrar de algo mais, aviso a Corte.'],
        court:['A Escrivã registra a fala da Suprema.','A Corte murmura e aguarda a próxima pergunta.','As Diamantes presentes trocam olhares.','Uma Pérola anota cada palavra.','O silêncio da sala pesa por um instante.'],
        remark:{praise:['A ré abaixa a cabeça, surpresa com a gentileza.','A sala relaxa por um momento.'],threat:['A ré recua. A Corte se mexe, desconfortável.','Uma Zircônia ergue a mão: “Registre-se a pressão sobre a ré.”']}
    };
    function freeAnswer(c,t,raw){
        const sc=c.sc,dem=sc.demeanor||'calm';
        if(/(muito bem|obrigad|agradec|parabens|corajosa|confio)/.test(t)){say(sc,'court',pick(FREE.remark.praise));return true;}
        if(/(vai pagar|vou te|cuidado|ou entao|se arrepender)/.test(t)){say(sc,'court',pick(FREE.remark.threat));sc.lean+=1;return true;}
        const w=(sc.wits||[]).find(w=>w.called&&norm(w.name).split(' ').some(x=>x.length>3&&t.includes(x)));
        if(w){say(sc,'her',pick(FREE.witness),w.name);return true;}
        if(/(promotor|acusacao)/.test(t)){say(sc,'her',pick(FREE.prosecutor),'Promotora');return true;}
        if(/\?\s*$/.test(String(raw).trim())||/\b(re|acusada|voce)\b/.test(t)){say(sc,'her',pick((c.truth?FREE.guiltyRe:FREE.innocentRe)[dem]),'Ré');return true;}
        if(t.length>6){say(sc,'court',pick(FREE.court));return true;}
        return false;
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
        T().act(c.id,'guilty');sc.stage='sentence';if(sc.zd)say(sc,'her',sc.plea?'A ré confessou confiando na palavra da Suprema. A defesa pede a clemência prometida.':pick(['A defesa pede uma sentença proporcional. Ela ainda pode servir ao Império.','Que a pena corrija, não destrua. É o que a defesa pede.']),zname(sc,'d'));render();
    }
    const SENT_LINES={warning:'“Que isto sirva de lição. Advertência pública.”',fine:'“Pagará ao trono pelo que fez.”',reassign:'“Servirá longe daqui, onde for mais útil.”',strip:'“Perde o título e o cargo.”',exile:'“Exílio numa colônia distante.”',pardon:'“Anistia condicional. Uma última chance.”',labor:'“Vai reparar o dano com trabalho, até o último mineral.”',patron:'“Servirá a outra Diamante, que saiba guiá-la.”',separate:'“Separem-nas. Cada uma para uma colônia diferente.”',confine:'“Confinada aos seus aposentos. Sem Corte, sem cargo.”',bubble15:'“Quinze minutos numa bolha. Que reflita.”',bubble30:'“Meia hora embolhada.”',bubble60:'“Uma hora inteira numa bolha.”',rejuvenate:'“Rejuvenesçam-na. Que recomece do zero.”',bubble:'“Que seja embolhada, para sempre.”',shatter:'“Estilhaçamento.”'};
    function sentence(k){const c=C();if(!c||T().sentenceBlocked(c,k))return;say(c.sc,'me',SENT_LINES[k]||k);const S=T().SENTENCES[k];if(c.sc.plea&&S&&S.harsh>=2){say(c.sc,'court','A ré grita que você prometeu clemência. A Corte murmura: a palavra da Suprema foi quebrada.');if(state.aristocracy)state.aristocracy.prestige=Math.max(0,(Number(state.aristocracy.prestige)||0)-4);}T().act(c.id,k);finish(c);}
    function finish(c){
        const t=T(),h=t.A().history[0];
        closedView={name:t.caseName(c),log:c.sc.log.slice(-6),facts:c.sc.facts,verdict:h?h.verdict:'',sentence:h?h.sentence:'',justice:h?h.justice:0,notes:h?h.notes:'',truthHint:c.sc.facts.length?'':'Nenhum fato foi estabelecido: a decisão foi tomada no escuro.'};
        cur=null;render();
    }
    let closedView=null;

    // ------------------------------------------------------------ interface
    function open(id){cur=id;closedView=null;const c=C();if(!c)return;if(!c.sc)c.sc=build(c);if(!c.sc.wits)extras(c,c.sc);render();}
    function close(){cur=null;closedView=null;const el=document.getElementById('trib-overlay');if(el)el.remove();try{T().refresh();}catch(e){}}
    function act(kind,arg,arg2){
        const c=C();if(!c)return;const sc=c.sc;
        if(kind==='verdictStage'){sc.stage='verdict';closing(c);}
        else if(kind==='back'){sc.stage=null;sc.sel=null;}
        else if(kind==='council'){if(!sc.council)council(c);}
        else if(sc.patience<=0&&!['select','unselect'].includes(kind)){notify('A Corte perdeu a paciência: é hora do veredito.',true);sc.stage='verdict';}
        else if(ACTIONS[kind]){if(!ACTIONS[kind].ok(c))return;say(sc,'me',ACTIONS[kind].label(c).replace(/^[^:]+: /,''));ACTIONS[kind].run(c);}
        else if(kind==='press')pressSt(c,arg);
        else if(kind==='select')sc.sel=sc.sel===arg?null:arg;
        else if(kind==='present')present(c,arg,arg2);
        else if(kind==='callWit')callWitness(c,arg);
        else if(kind==='askWit')askWitness(c,arg,arg2);
        else if(kind==='examine')examine(c,arg);
        else if(kind==='showDef')showToDefendant(c,arg);
        else if(kind==='cross')cross(c,arg,arg2);
        if(sc.patience<=0&&sc.stage!=='verdict'&&sc.stage!=='sentence'){say(sc,'court','A Corte perdeu a paciência. Chegou a hora do veredito.');sc.stage='verdict';}
        render();
    }
    function line(l){
        if(l.name==='Promotora'){const c=C();if(c&&c.sc&&c.sc.zp)l=Object.assign({},l,{name:'Promotora '+c.sc.zp.name});}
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
        const c=C();if(!c){close();return;}const sc=c.sc,t=T();sc.ui=sc.ui||{};if(!sc.wits)extras(c,sc);zir(c,sc);
        let h='<div class="dlg-box trib-box" role="dialog" aria-label="Tribunal"><div class="dlg-head"><i class="dlg-gem" style="--c:#5eead4"></i><div class="dlg-who"><b>'+esc(t.caseName(c))+'</b><small>'+esc(t.CHARGES[c.charge].label)+' · gravidade '+t.CHARGES[c.charge].sev+'</small><small>⚖ Acusação: '+esc(sc.zp.name)+' ('+sc.zp.grade+') · Defesa: '+(sc.zd?esc(sc.zd.name)+' ('+sc.zd.grade+')':'nenhuma Zircônia livre')+'</small></div><button class="dlg-x" onclick="GempireTribunal.close()" aria-label="Fechar">×</button></div>';
        h+='<div class="trib-patience"><span>Paciência da Corte</span><i><b style="width:'+(sc.patience/PATIENCE*100)+'%"></b></i><em>'+sc.patience+'</em></div>';
        h+='<div class="dlg-log" id="trib-log">'+sc.log.map(line).join('')+'</div>';
        h+='<div class="dlg-choices">';
        if(sc.stage==='sentence'){
            const sev=t.CHARGES[c.charge].sev,ideal=sev===1?.5:sev===2?1.5:3;h+='<div class="dlg-group">Sentença</div>'+Object.entries(t.SENTENCES).filter(([,s])=>s.kinds.includes(c.defendant.kind)).map(([k,s])=>{const dis=t.sentenceBlocked(c,k);return '<button class="dlg-choice" '+(dis?'disabled title="'+esc(dis)+'"':'')+' onclick="GempireTribunal.sentence(\''+k+'\')">'+esc(SENT_LINES[k]||s.label)+' <small>('+esc(s.label)+(dis?' · '+esc(dis):Math.abs(s.harsh-ideal)<=1?' · ⚖ proporcional':s.harsh>ideal?' · dura demais':' · branda demais')+')</small></button>';}).join('')+(sc.plea?'<small class="dlg-note" style="color:#fcd34d">Você prometeu clemência em troca da confissão. A Corte espera uma sentença branda.</small>':'')+'<small class="dlg-note">Sentenças proporcionais à gravidade ('+t.CHARGES[c.charge].sev+') aumentam a justiça.</small>';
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
                h+='<details class="trib-record"'+(sc.ui.st!==false?' open':'')+' ontoggle="GempireTribunal._ui(\'st\',this.open)"><summary>Depoimentos ('+sc.order.filter(id=>sc.st[id].visible).length+')</summary>'+sc.order.filter(id=>sc.st[id].visible).map(id=>{const s=sc.st[id];return '<div class="trib-st"><small><b>'+esc(stName(sc,s))+':</b> '+esc(s.text)+'</small><div><button class="btn" '+(s.pressed?'disabled':'')+' onclick="GempireTribunal.act(\'press\',\''+id+'\')">'+(s.pressed?'Pressionado':'Pressionar')+'</button><button class="btn btn-pink" onclick="GempireTribunal.act(\'select\',\''+id+'\')">Contestar</button></div></div>';}).join('')+'</details>';
                h+='<details class="trib-record"'+(sc.ui.ev?' open':'')+' ontoggle="GempireTribunal._ui(\'ev\',this.open)"><summary>Provas ('+sc.exOrder.filter(id=>sc.ex[id].visible).length+')</summary>'+sc.exOrder.filter(id=>sc.ex[id].visible).map(id=>'<div class="trib-st"><small><b>«'+esc(sc.ex[id].name)+'»</b> '+esc(sc.ex[id].desc)+'</small><div><button class="btn" '+(sc.exam[id]?'disabled':'')+' onclick="GempireTribunal.act(\'examine\',\''+id+'\')">'+(sc.exam[id]?'Examinada':'🔎 Examinar')+'</button><button class="btn" '+(sc.shown[id]?'disabled':'')+' onclick="GempireTribunal.act(\'showDef\',\''+id+'\')">'+(sc.shown[id]?'Mostrada':'Mostrar à ré')+'</button></div></div>').join('')+'</details>';
                h+='<details class="trib-record"'+(sc.ui.wit?' open':'')+' ontoggle="GempireTribunal._ui(\'wit\',this.open)"><summary>Testemunhas ('+sc.wits.length+')</summary>'+sc.wits.map(w=>{const qs=w.called?WQ(c,w):[];return '<div class="trib-wit"><small><b>'+esc(w.name)+'</b> <span class="trib-tag">'+esc(w.blurb)+'</span></small><div>'+(!w.called?'<button class="btn btn-cyan" onclick="GempireTribunal.act(\'callWit\',\''+w.id+'\')">Chamar para depor</button>':qs.map(q=>'<button class="btn" '+(w.asked[q.id]?'disabled':'')+' onclick="GempireTribunal.act(\'askWit\',\''+w.id+'\',\''+q.id+'\')">'+esc(q.label)+'</button>').join('')+(!sc.zp.used['x'+w.id]&&qs.some(q=>!w.asked[q.id])?'<button class="btn btn-pink" onclick="GempireTribunal.act(\'cross\',\'p\',\''+w.id+'\')">⚖ Promotora interroga</button>':'')+(sc.zd&&!sc.zd.used['x'+w.id]&&qs.some(q=>!w.asked[q.id])?'<button class="btn btn-emerald" onclick="GempireTribunal.act(\'cross\',\'d\',\''+w.id+'\')">⚖ Defensora interroga</button>':''))+'</div></div>';}).join('')+'</details>';
                const grp=(g,title)=>{const list=Object.entries(ACTIONS).filter(([,a])=>a.g===g&&a.ok(c));if(!list.length)return '';return '<details class="trib-record"'+(sc.ui[g]!==false?' open':'')+' ontoggle="GempireTribunal._ui(\''+g+'\',this.open)"><summary>'+title+' ('+list.length+')</summary><div class="dlg-choices" style="padding:4px 0">'+list.map(([k,a])=>'<button class="dlg-choice" onclick="GempireTribunal.act(\''+k+'\')">'+esc(a.label(c))+(k==='vision'||k==='forensic'?' <small>(2 de paciência)</small>':k==='comfort'||k==='feel'||k==='recess'?' <small>(sem custo)</small>':'')+'</button>').join('')+'</div></details>';};
                h+=grp('zir','Zircônias: acusação e defesa')+grp('def','Interrogar a ré')+grp('court','Promotoria, perícia e Corte');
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
    window.GempireTribunal={_ui:(k,v)=>{const c=C();if(c&&c.sc){c.sc.ui=c.sc.ui||{};c.sc.ui[k]=v;}},open,close,act,say:freeText,verdict,sentence,build,abstain,_cur:()=>C()};
})();

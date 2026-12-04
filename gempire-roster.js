/* =========================================================================
 * GEMPIRE · Registro individual das Gems (fichas)
 *
 * Cada Gem tem uma ficha: nome de faceta, rank, atributos rolados ao
 * emergir, temperamento (obediência), prótese, idade, local de nascença,
 * colônia atual e corte.
 *
 * Nome: [Gem] — Faceta [iniciais da Diamante][nº da Gem][inicial do planeta][rank]
 *   Ex.: Ametista — Faceta PD10HA  → 10ª Ametista do Império, da corte da
 *   Primeira Diamante, nascida em Homeworld, rank A.
 *
 * O resto do jogo conta Gems por casta (censo, ranks, temperamento e
 * próteses por planeta). O registro se reconcilia com essas contagens:
 *  - nascimentos pelo Injetor criam fichas completas;
 *  - Gems que saem de um planeta vão para o "limbo" e são reaproveitadas
 *    quando a mesma casta chega a outro planeta (viagens, expedições);
 *  - Gems que surgem por outros caminhos ganham ficha reconstruída.
 * Guardado em planet.gemRoster (salvo com os planetas) e state.gemLimbo.
 * ========================================================================= */
(function(){
    'use strict';
    const now=()=>typeof gameNow==='function'?gameNow():Date.now();
    const esc=s=>typeof escapeHTML==='function'?escapeHTML(String(s??'')):String(s??'');
    const dur=s=>typeof formatDuration==='function'?formatDuration(s):Math.ceil(s)+'s';
    const label=c=>(typeof FOUNDING_GEM_DATA!=='undefined'&&FOUNDING_GEM_DATA[c]?.label)||c;
    const SKIP=new Set(['prime','offcolor']);
    const RANKS=['S','A','B','C','D','E'];
    const RANK_NAME={S:'Excepcional',A:'Perfeita',B:'Padrão',C:'Irregular',D:'Falha',E:'Off-color'};
    const RANK_COLOR={S:'#fde047',A:'#7dd3fc',B:'#c4b5fd',C:'#6ee7b7',D:'#f2cf86',E:'#94a3b8'};
    const TRAITS=['devota','obediente','temida','covarde','afrontosa'];
    const OBEDIENCE={devota:100,obediente:80,temida:62,covarde:35,afrontosa:15};
    const VARIANT_LABEL={carnelian:'Cornalina',amethyst:'Ametista',jasper:'Jasper',rose:'Rose',citrine:'Citrino',onyx:'Onyx',tigerEye:'Olho-de-Tigre',chalcedony:'Calcedônia',rutile:'Rutilo'};
    const LIMBO_MS=30*60000;
    const ATTR=['str','spd','dex','cun','cmb'];

    const strip=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'');
    const gemLabel=(c,v)=>(c==='quartz'&&v&&VARIANT_LABEL[v])||label(c);
    function ownerName(o){try{if(typeof getDemantoidOwnerName==='function')return getDemantoidOwnerName(o);}catch(e){}return o==='first'?(state.firstDiamond?.name||'Primeira Diamante'):'Diamante';}
    // Iniciais do primeiro e do segundo nome da Diamante: "Diamante Rosa" → DR.
    function initials(o){const w=strip(ownerName(o)).split(/\s+/).filter(x=>/^[A-Za-z]/.test(x));return (w.slice(0,2).map(x=>x[0].toUpperCase()).join(''))||'D';}
    function planetInitial(p){return (strip(p&&(p.shortName||p.name)||'X').replace(/[^A-Za-z]/g,'')[0]||'X').toUpperCase();}
    const planetName=id=>{const p=PLANETS[id];return p?(p.shortName||p.name||id):'planeta desconhecido';};
    function governorOf(p){const g=String(p&&p.governor||'');return g.startsWith('matriarch_')?g:'first';}
    function censusOf(p){try{return typeof getPlanetCensus==='function'?getPlanetCensus(p.id)||{}:(p.id===(state.activeColonyPlanetId||'homeworld')?state.census:{});}catch(e){return {};}}

    function ensure(){
        state.gemNameSeq=state.gemNameSeq&&typeof state.gemNameSeq==='object'?state.gemNameSeq:{};
        state.gemLimbo=Array.isArray(state.gemLimbo)?state.gemLimbo:[];
        state.gemRosterSeq=Number(state.gemRosterSeq)||0;
        return state;
    }
    function roster(p){if(!Array.isArray(p.gemRoster))p.gemRoster=[];return p.gemRoster;}

    // ------------------------------------------------------------ criação
    function rollAttrs(caste,rank,variant){
        const A=window.GempireAttributes;if(A&&A.roll){const g=A.roll(caste,rank,variant);return ATTR.map(k=>g[k]);}
        return [15,18,18,15,6];
    }
    function make(p,caste,rank,owner,variant,legacy){
        const s=ensure(),key=gemLabel(caste,variant);
        if(caste==='quartz'&&!variant&&typeof getQuartzVariantForPlanet==='function'){try{variant=getQuartzVariantForPlanet(p,Math.floor(Math.random()*4));}catch(e){}}
        const n=s.gemNameSeq[gemLabel(caste,variant)]=(Number(s.gemNameSeq[gemLabel(caste,variant)])||0)+1;
        owner=owner||governorOf(p);rank=RANKS.includes(rank)?rank:'B';
        const rec={id:++s.gemRosterSeq,c:caste,r:rank,o:owner,bp:p.id,bt:now(),bc:Number(state.cycleCount)||1,
            a:rollAttrs(caste,rank,variant),ob:Math.round(Math.random()*16-8),m:'obediente',x:0,
            nm:'Faceta '+initials(owner)+n+planetInitial(p)+rank,k:n};
        if(variant)rec.v=variant;if(legacy)rec.L=1;
        return rec;
    }
    // Nascimento pelo Injetor (ou criação manual da Diamante).
    function born(p,caste,quantity,info,owner){
        if(!p||!caste||SKIP.has(caste)||!(quantity>0))return [];
        const off=Math.min(quantity,Number(info&&info.off)||0),sN=Math.min(quantity-off,Number(info&&info.s)||0),rank=(info&&info.rank)||'B';
        const list=roster(p),out=[];
        for(let i=0;i<quantity;i++){
            const rk=i<off?'E':i<off+sN?'S':rank;
            let v=null;if(caste==='quartz'){v=info&&info.variant;if(!v&&typeof getQuartzVariantForPlanet==='function'){try{v=getQuartzVariantForPlanet(p,i);}catch(e){}}}
            const rec=make(p,caste,rk,owner,v,false);list.push(rec);out.push(rec);
        }
        dirty[p.id]=true;return out;
    }

    // ------------------------------------------------------------ reconciliação com as contagens do jogo
    const dirty={};
    function targets(p,caste,total){
        // Ranks: registro de qualidade (S..D) + off-colors (E) desta casta.
        const q=(p.quality&&p.quality[caste])||{},off=Object.entries(p.offColors?.groups||{}).filter(([k])=>k.split('|')[0]===caste).reduce((a,[,n])=>a+(Number(n)||0),0);
        const r={};let sum=0;['S','A','B','C','D'].forEach(k=>{r[k]=Math.max(0,Math.floor(Number(q[k])||0));sum+=r[k];});r.E=Math.max(0,Math.floor(off));sum+=r.E;
        if(sum<total)r.B+=total-sum;
        const t=(p.temper&&p.temper[caste])||{},m={};let ms=0;TRAITS.forEach(k=>{m[k]=Math.max(0,Math.floor(Number(t[k])||0));ms+=m[k];});if(ms<total)m.obediente+=total-ms;
        const f=(p.prosthetics&&p.prosthetics.fitted&&p.prosthetics.fitted[caste])||{};
        return {r,m,f:{C:Math.max(0,Number(f.C)||0),D:Math.max(0,Number(f.D)||0)}};
    }
    // Ajusta um campo (rank ou traço) para bater com a contagem: sobras passam para os que faltam.
    function sync(list,field,want){
        const have={};list.forEach(g=>{have[g[field]]=(have[g[field]]||0)+1;});
        const need=[];Object.keys(want).forEach(k=>{for(let i=(have[k]||0);i<want[k];i++)need.push(k);});
        if(!need.length)return;
        // Fichas reconstruídas mudam primeiro; as nascidas no Injetor mantêm o rank do nome sempre que possível.
        const order=list.filter(g=>g.L).concat(list.filter(g=>!g.L).reverse());
        for(const g of order){if(!need.length)break;const k=g[field];if((have[k]||0)>(want[k]||0)){have[k]--;g[field]=need.pop();}}
    }
    function reconcile(p){
        if(!p||!p.colonized)return;
        const s=ensure(),list=roster(p),census=censusOf(p),by={};
        list.forEach(g=>{(by[g.c]=by[g.c]||[]).push(g);});
        const castes=new Set(Object.keys(by).concat(Object.keys(census).filter(k=>!SKIP.has(k)&&Number(census[k])>0)));
        let changed=false;const keep=[];
        castes.forEach(c=>{
            const have=by[c]||[],total=Math.max(0,Math.floor(Number(census[c])||0)),t=targets(p,c,total);
            if(have.length>total){
                // Saem primeiro as de rank sobrando; vão para o limbo (podem reaparecer em outro planeta).
                const cnt={};have.forEach(g=>cnt[g.r]=(cnt[g.r]||0)+1);
                let extra=have.length-total;
                for(let i=have.length-1;i>=0&&extra>0;i--){const g=have[i];if((cnt[g.r]||0)>(t.r[g.r]||0)){cnt[g.r]--;s.gemLimbo.push({g,at:now(),from:p.id});have.splice(i,1);extra--;}}
                while(extra>0&&have.length){const g=have.pop();s.gemLimbo.push({g,at:now(),from:p.id});extra--;}
                changed=true;
            }else if(have.length<total){
                const cnt={};have.forEach(g=>cnt[g.r]=(cnt[g.r]||0)+1);
                let miss=total-have.length;
                // Primeiro, Gems da mesma casta em trânsito (limbo), preferindo ranks que faltam.
                for(let pass=0;pass<2&&miss>0;pass++){
                    for(let i=0;i<s.gemLimbo.length&&miss>0;i++){const e=s.gemLimbo[i];if(!e||e.g.c!==c)continue;
                        if(pass===0&&(cnt[e.g.r]||0)>=(t.r[e.g.r]||0))continue;
                        cnt[e.g.r]=(cnt[e.g.r]||0)+1;have.push(e.g);s.gemLimbo.splice(i,1);i--;miss--;}
                }
                // Depois, fichas reconstruídas (Gems que surgiram por outros caminhos).
                while(miss>0){const rk=['S','A','B','C','D','E'].find(k=>(cnt[k]||0)<(t.r[k]||0))||'B';cnt[rk]=(cnt[rk]||0)+1;have.push(make(p,c,rk,null,null,true));miss--;}
                changed=true;
            }
            if(have.length){
                sync(have,'r',t.r);sync(have,'m',t.m);
                // Próteses: as primeiras Gems C/D da lista usam as próteses encaixadas.
                const left={C:t.f.C,D:t.f.D};have.forEach(g=>{if((g.r==='C'||g.r==='D')&&left[g.r]>0){g.x=1;left[g.r]--;}else g.x=0;});
            }
            keep.push(...have);
        });
        if(changed||keep.length!==list.length){p.gemRoster=keep;}
        dirty[p.id]=true;
    }
    function expireLimbo(){const s=ensure(),t=now();s.gemLimbo=s.gemLimbo.filter(e=>e&&e.g&&t-e.at<LIMBO_MS*(e.g.f?6:1));if(s.gemLimbo.length>2000)s.gemLimbo.splice(0,s.gemLimbo.length-2000);}

    // ------------------------------------------------------------ médias para o combate
    const cache={};
    function stat(pid){
        const p=PLANETS[pid];if(!p||!Array.isArray(p.gemRoster))return null;
        if(cache[pid]&&!dirty[pid])return cache[pid];
        const o={};p.gemRoster.forEach(g=>{const e=o[g.c]=o[g.c]||{n:0,s:[0,0,0,0,0],best:[0,0,0,0,0]};e.n++;g.a.forEach((v,i)=>{e.s[i]+=v;if(v>e.best[i])e.best[i]=v;});});
        cache[pid]=o;dirty[pid]=false;return o;
    }
    function avg(pid,caste){const e=(stat(pid)||{})[caste];if(!e||!e.n)return null;const o={};ATTR.forEach((k,i)=>o[k]=e.s[i]/e.n);return o;}
    function best(pid,caste){const e=(stat(pid)||{})[caste];if(!e||!e.n)return null;const o={};ATTR.forEach((k,i)=>o[k]=e.best[i]);return o;}

    let acc=0;
    function update(dt){
        acc+=Number(dt)||0;if(acc<2)return;acc=0;
        Object.values(PLANETS).forEach(p=>{if(p&&p.colonized)try{reconcile(p);}catch(e){console.error(e);}});
        expireLimbo();
    }

    // ------------------------------------------------------------ busca e ficha
    function all(){
        const out=[];Object.values(PLANETS).forEach(p=>{if(p&&p.colonized&&Array.isArray(p.gemRoster))p.gemRoster.forEach(g=>out.push({g,pid:p.id}));});
        ensure().gemLimbo.forEach(e=>out.push({g:e.g,pid:null,from:e.from}));
        ((state.war&&state.war.active)||[]).forEach(w=>{if(w.hcmd&&w.hcmd.rec)out.push({g:w.hcmd.rec,pid:null,war:'Comandando a frente: '+w.title});if(w.fallen&&w.fallen.hess&&w.fallen.rec)out.push({g:w.fallen.rec,pid:null,war:'Poofada no campo de batalha: '+w.title});});
        (state.shipFleet||[]).forEach(sh=>{const r=sh&&sh.passengers&&sh.passengers.roster;if(Array.isArray(r))r.forEach(g=>out.push({g,pid:null,ship:sh.name,from:sh.originPlanetId,to:sh.destinationPlanetId}));});
        return out;
    }
    const fullName=g=>gemLabel(g.c,g.v)+' — '+g.nm;
    // Atributos efetivos: rolados + o que a colônia já treinou.
    function effAttrs(e){
        const g=e.g,A=window.GempireAttributes,t=(e.pid&&A&&A._T)?((A._T().e[e.pid]||{})[g.c]||null):null;
        return {str:g.a[0],spd:g.a[1],dex:g.a[2]+(t?Math.min(25,t.dex||0):0),cun:g.a[3]+(t?t.cun||0:0),cmb:g.a[4]+(t?t.cmb||0:0)};
    }
    // Filtros da busca (ficam na memória enquanto o jogo está aberto).
    const F={caste:'',rank:'',planet:'',trait:'',pros:'',cls:'',fav:'',sort:'recent'};
    const SORTS={recent:'Mais recentes',old:'Mais antigas',num:'Nº de registro',rank:'Melhor rank',obed:'Mais obedientes',rebel:'Menos obedientes',str:'Força',spd:'Velocidade',dex:'Destreza',cun:'Astúcia',cmb:'Combate'};
    const RANK_ORDER={S:0,A:1,B:2,C:3,D:4,E:5};
    const obedOf=g=>Math.max(0,Math.min(100,(OBEDIENCE[g.m]??70)+g.ob));
    const keyOf=g=>g.c==='quartz'&&g.v?'quartz:'+g.v:g.c;
    function filtersOn(){return Object.entries(F).some(([k,v])=>k!=='sort'&&v);}
    function matches(e){
        const g=e.g,A=window.GempireAttributes;
        if(F.caste&&!(F.caste===g.c||F.caste===keyOf(g)))return false;
        if(F.rank&&g.r!==F.rank)return false;
        if(F.planet&&(F.planet==='__out'?e.pid:e.pid!==F.planet))return false;
        if(F.trait&&g.m!==F.trait)return false;
        if(F.pros==='yes'&&!g.x)return false;
        if(F.pros==='wait'&&(g.x||!(g.r==='C'||g.r==='D')))return false;
        if(F.pros==='no'&&g.x)return false;
        if(F.cls&&!(A&&A.CLASS_OF&&A.CLASS_OF[g.c]===F.cls))return false;
        if(F.fav&&!g.f)return false;
        return true;
    }
    function sorter(n){
        const byName=e=>n&&strip(e.g.nm).toLowerCase().endsWith(n)?0:1;
        const k=F.sort;
        const cmp={recent:(a,b)=>b.g.bt-a.g.bt,old:(a,b)=>a.g.bt-b.g.bt,num:(a,b)=>a.g.k-b.g.k,rank:(a,b)=>RANK_ORDER[a.g.r]-RANK_ORDER[b.g.r]||b.g.bt-a.g.bt,
            obed:(a,b)=>obedOf(b.g)-obedOf(a.g),rebel:(a,b)=>obedOf(a.g)-obedOf(b.g)}[k]||((a,b)=>effAttrs(b)[k]-effAttrs(a)[k]);
        // Favoritas sempre no topo.
        return (a,b)=>(b.g.f?1:0)-(a.g.f?1:0)||byName(a)-byName(b)||cmp(a,b);
    }
    function search(q,limit){
        const n=strip(q).toLowerCase().replace(/\s+/g,' ').trim(),nc=n.replace(/^faceta\s*/,'').replace(/\s/g,'');
        let list=all().filter(matches);
        if(n)list=list.filter(({g})=>strip(fullName(g)).toLowerCase().includes(n)||strip(g.nm).toLowerCase().replace(/^faceta\s*/,'').includes(nc)||strip(label(g.c)).toLowerCase().includes(n));
        else if(!filtersOn()){const favs=list.filter(e=>e.g.f),rest=list.filter(e=>!e.g.f).sort(sorter('')).slice(0,limit||8);list=favs.concat(rest);}
        const total=list.length;list.sort(sorter(nc));
        const out=list.slice(0,limit||60);out.total=total;return out;
    }
    function find(id){return all().find(e=>e.g.id===Number(id))||null;}
    function rankBadge(r){return '<span class="gr-rank" style="--rk:'+RANK_COLOR[r]+'">'+r+'</span>';}
    function sortValue(e){const k=F.sort;if(['str','spd','dex','cun','cmb'].includes(k))return ' · '+SORTS[k]+' '+Math.round(effAttrs(e)[k]);if(k==='obed'||k==='rebel')return ' · obediência '+obedOf(e.g)+'%';return '';}
    function rowHTML(e){const g=e.g;return '<div class="gr-row'+(g.f?' fav':'')+'"><button type="button" class="gr-open" onclick="GempireRoster.open('+g.id+')">'+rankBadge(g.r)+'<span class="gr-name"><span><b>'+esc(gemLabel(g.c,g.v))+'</b> — <span class="gr-code">'+esc(g.nm)+'</span></span><small>'+(e.pid?esc(planetName(e.pid)):e.war?esc(e.war):e.ship?'a bordo da '+esc(e.ship):'fora das colônias')+(g.x?' · prótese':'')+sortValue(e)+'</small></span></button>'+favBtn(g)+'</div>';}
    function favBtn(g){return '<button type="button" class="gr-fav'+(g.f?' on':'')+'" onclick="GempireRoster.toggleFav('+g.id+')" aria-pressed="'+(g.f?'true':'false')+'" aria-label="'+(g.f?'Desfavoritar':'Favoritar')+' '+esc(g.nm)+'" title="'+(g.f?'Desfavoritar':'Favoritar: sempre no topo da busca')+'">'+(g.f?'★':'☆')+'</button>';}
    let query='';
    function results(){
        const r=search(query),plain=!query&&!filtersOn(),favs=r.filter(e=>e.g.f).length;
        const head=plain?(favs?'':'<small class="governance-muted">Recém-emergidas · toque em ☆ para favoritar</small>'):'<small class="governance-muted">'+r.total.toLocaleString('pt-BR')+' encontrada'+(r.total===1?'':'s')+(r.total>r.length?' · mostrando '+r.length:'')+'</small>';
        let body='';
        if(plain&&favs){body='<small class="governance-muted">★ Favoritas</small>'+r.filter(e=>e.g.f).map(rowHTML).join('')+'<small class="governance-muted">Recém-emergidas</small>'+r.filter(e=>!e.g.f).map(rowHTML).join('');}
        else body=r.map(rowHTML).join('');
        return head+(r.length?body:'<small class="governance-muted">Nenhuma Gem com esses critérios.</small>');
    }
    function opt(v,l,cur){return '<option value="'+esc(v)+'"'+(v===cur?' selected':'')+'>'+esc(l)+'</option>';}
    function filtersHTML(){
        const list=all(),castes={},planets={},A=window.GempireAttributes,T=window.GempireTemperament;
        list.forEach(e=>{const g=e.g;castes[g.c]=label(g.c);if(g.c==='quartz'&&g.v)castes['quartz:'+g.v]='↳ '+(VARIANT_LABEL[g.v]||g.v);if(e.pid)planets[e.pid]=planetName(e.pid);});
        const ck=Object.keys(castes).sort((a,b)=>strip(castes[a].replace('↳ ',(a.startsWith('quartz:')?'Quartzo ':''))).localeCompare(strip(castes[b].replace('↳ ',(b.startsWith('quartz:')?'Quartzo ':'')))));
        const sel=(k,l,opts)=>'<label class="gr-f"><span>'+l+'</span><select onchange="GempireRoster.setFilter(\''+k+'\',this.value)">'+opts+'</select></label>';
        const n=Object.entries(F).filter(([k,v])=>k!=='sort'&&v).length;
        return '<details class="gr-filters"'+(filtersOpen?' open':'')+' ontoggle="GempireRoster._fo(this.open)"><summary>⚙ Filtros e ordem'+(n?' <span class="badge">'+n+' ativo'+(n>1?'s':'')+'</span>':'')+'</summary><div class="gr-fgrid">'+
            sel('caste','Gem',opt('','Todas',F.caste)+ck.map(k=>opt(k,castes[k],F.caste)).join(''))+
            sel('rank','Rank',opt('','Todos',F.rank)+RANKS.map(r=>opt(r,r+' · '+RANK_NAME[r],F.rank)).join(''))+
            sel('cls','Classe',opt('','Todas',F.cls)+(A&&A.CLASS?Object.entries(A.CLASS).map(([k,c])=>opt(k,c.label,F.cls)).join(''):''))+
            sel('planet','Local',opt('','Todos',F.planet)+Object.entries(planets).map(([k,l])=>opt(k,l,F.planet)).join('')+opt('__out','Fora das colônias',F.planet))+
            sel('trait','Temperamento',opt('','Todos',F.trait)+TRAITS.map(k=>opt(k,T&&T.TRAITS?T.TRAITS[k].label:k,F.trait)).join(''))+
            sel('pros','Prótese',opt('','Tanto faz',F.pros)+opt('yes','Com prótese',F.pros)+opt('wait','Aguardando prótese',F.pros)+opt('no','Sem prótese',F.pros))+
            sel('fav','Favoritas',opt('','Todas as Gems',F.fav)+opt('1','Só favoritas',F.fav))+
            sel('sort','Ordenar por',Object.entries(SORTS).map(([k,l])=>opt(k,l,F.sort)).join(''))+
            '</div>'+(n?'<button type="button" class="btn btn-block" onclick="GempireRoster.clearFilters()">Limpar filtros</button>':'')+'</details>';
    }
    let filtersOpen=false;
    function searchCard(){
        const total=Object.values(PLANETS).reduce((a,p)=>a+(p&&p.colonized&&Array.isArray(p.gemRoster)?p.gemRoster.length:0),0);
        const favs=all().filter(e=>e.g.f).length;
        return '<div class="card gr-card"><div class="card-header"><span class="card-title">🔍 Buscar Gem</span><span class="badge">'+total.toLocaleString('pt-BR')+' fichas'+(favs?' · ★ '+favs:'')+'</span></div>'+
            '<div class="gr-search"><span aria-hidden="true">🔍</span><input id="gem-search" type="search" autocomplete="off" placeholder="Faceta (ex.: PD10HA) ou Gem" value="'+esc(query)+'" oninput="GempireRoster.setQuery(this.value)" aria-label="Buscar Gem pelo nome da faceta"></div>'+
            '<small class="governance-muted">Nome: Gem — Faceta [iniciais da Diamante][nº da Gem][inicial do planeta][rank]</small>'+
            '<div id="gem-search-filters">'+filtersHTML()+'</div>'+
            '<div id="gem-search-results" class="gr-results">'+results()+'</div></div>';
    }
    function refreshResults(){const el=document.getElementById('gem-search-results');if(el)el.innerHTML=results();}
    function refreshFilters(){const el=document.getElementById('gem-search-filters');if(el)el.innerHTML=filtersHTML();}
    function setQuery(v){query=String(v||'').slice(0,40);refreshResults();}
    function setFilter(k,v){if(!(k in F))return;F[k]=String(v||'');if(k==='sort'&&!SORTS[F.sort])F.sort='recent';filtersOpen=true;refreshFilters();refreshResults();}
    function clearFilters(){Object.keys(F).forEach(k=>F[k]=k==='sort'?'recent':'');refreshFilters();refreshResults();}
    function toggleFav(id){
        const e=find(id);if(!e)return;e.g.f=e.g.f?0:1;if(!e.g.f)delete e.g.f;
        if(typeof setStatusTicker==='function')setStatusTicker(e.g.f?fullName(e.g)+' favoritada: aparece sempre no topo da busca.':fullName(e.g)+' saiu das favoritas.');
        refreshResults();const m=document.getElementById('gem-sheet-modal');if(m&&Number(m.dataset.id)===Number(id))document.getElementById('gem-sheet-body').innerHTML=sheet(id);
        const badge=document.querySelector('.gr-card .card-header .badge');if(badge){const total=Object.values(PLANETS).reduce((a,p)=>a+(p&&p.colonized&&Array.isArray(p.gemRoster)?p.gemRoster.length:0),0),favs=all().filter(x=>x.g.f).length;badge.textContent=total.toLocaleString('pt-BR')+' fichas'+(favs?' · ★ '+favs:'');}
    }
    function attrRow(k,lab,v,base,rng,main,extra){
        const max=Math.max(50,rng?rng[1]:50),pct=Math.min(100,v/max*100),bp=Math.min(100,base/max*100);
        return '<div class="gr-attr'+(main?' main':'')+'"><span>'+lab+(main?' ★':'')+'</span><i><b style="width:'+bp+'%"></b>'+(v>base?'<em style="left:'+bp+'%;width:'+(pct-bp)+'%"></em>':'')+'</i><strong>'+Math.round(v)+'</strong><small>'+(rng?rng[0]+'–'+rng[1]:'')+(extra?' · '+extra:'')+'</small></div>';
    }
    function sheet(id){
        const e=find(id);if(!e)return '<p>Gem não encontrada: ela pode ter sido poofada, estilhaçada ou deixado o registro.</p>';
        const g=e.g,A=window.GempireAttributes,T=window.GempireTemperament;
        const rng=A&&A.QUARTZ_VARIANT&&g.c==='quartz'&&g.v&&A.QUARTZ_VARIANT[g.v]||A&&A.RANGE&&A.RANGE[g.c]||null;
        const cls=A&&A.CLASS_OF?A.CLASS_OF[g.c]:null,clsInfo=A&&A.CLASS?A.CLASS[cls]:null,main=clsInfo?clsInfo.main:[];
        const gains=(e.pid&&A&&A._T)?((A._T().e[e.pid]||{})[g.c]||null):null;
        const dexG=gains?Math.min(25,gains.dex||0):0,cunG=gains?gains.cun||0:0,cmbG=gains?gains.cmb||0:0;
        const [str,spd,dex,cun,cmb]=g.a,res=rng?rng.res:2;
        const trait=T&&T.TRAITS?T.TRAITS[g.m]:null,obed=Math.max(0,Math.min(100,(OBEDIENCE[g.m]??70)+g.ob));
        const age=Math.max(0,(now()-g.bt)/1000),cycles=Math.max(0,(Number(state.cycleCount)||1)-(g.bc||1));
        const pros=g.x?'Sim · membro aprimorado (opera como rank '+(g.r==='D'?'C':'B')+')':(g.r==='C'||g.r==='D'?'Não · aguardando prótese da Oficina':'Não precisa');
        const where=e.pid?esc(planetName(e.pid)):e.war?esc(e.war):e.ship?'A bordo da '+esc(e.ship)+(e.to?' · rumo a '+esc(planetName(e.to)):''):'Fora das colônias (em trânsito, em bolha ou desaparecida desde que deixou '+esc(planetName(e.from))+')';
        const info=[
            ['Rank',rankBadge(g.r)+' '+RANK_NAME[g.r]],
            ['Classe',clsInfo?clsInfo.label:'—'],
            ['Obediência',obed+'%'+(trait?' · <span style="color:'+trait.color+'">'+trait.icon+' '+trait.label+'</span>':'')],
            ['Prótese',pros],
            ['Idade',dur(age)+(cycles?' · '+cycles+' ciclo'+(cycles>1?'s':''):' · emergiu neste ciclo')],
            ['Nascida em',esc(planetName(g.bp))+' · ciclo '+(g.bc||1)],
            ['Local atual',where],
            ['Corte',esc(ownerName(g.o))],
            ['Registro',g.k+'ª '+esc(gemLabel(g.c,g.v))+' do Império'+(g.L?' · ficha reconstruída (emergiu antes do registro ou fora do Injetor)':'')]
        ];
        return '<div class="gr-sheet">'+
            '<div class="gr-head" style="--rk:'+RANK_COLOR[g.r]+'"><div class="gr-gem" style="background:'+esc((FOUNDING_GEM_DATA[g.c]||{}).color||'#ccc')+'"></div><div><b>'+esc(gemLabel(g.c,g.v))+'</b><span>'+esc(g.nm)+'</span>'+(g.v&&g.c==='quartz'?'<small>Quartzo · variante '+esc(VARIANT_LABEL[g.v]||g.v)+'</small>':'')+'</div>'+favBtn(g)+'</div>'+
            '<dl class="gr-info">'+info.map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl>'+
            '<div class="gr-attrs"><div class="gr-attrs-title">Atributos <small>(★ principal da classe · faixa da casta)</small></div>'+
            attrRow('str','Força',str,str,rng&&rng.str,main.includes('str'),'inalterável')+
            attrRow('spd','Velocidade',spd,spd,rng&&rng.spd,main.includes('spd'),'inalterável')+
            attrRow('dex','Destreza',dex+dexG,dex,rng&&rng.dex,main.includes('dex'),dexG?'+'+Math.round(dexG)+' de treino':'melhora com treino')+
            '<div class="gr-attr"><span>Resistência</span><i class="gr-res">'+'◆'.repeat(res)+'<u>'+'◆'.repeat(5-res)+'</u></i><strong>'+res+'</strong><small>1–5 · da casta</small></div>'+
            attrRow('cun','Astúcia',cun+cunG,cun,rng&&rng.cun,main.includes('cun'),cunG?'+'+Math.round(cunG)+' de esforço':'sem limite')+
            attrRow('cmb','Combate',cmb+cmbG,cmb,rng&&rng.cmb,main.includes('cmb'),cmbG?'+'+Math.round(cmbG)+' de treino':'sem limite')+
            '</div></div>';
    }
    function open(id){
        let m=document.getElementById('gem-sheet-modal');
        if(!m){m=document.createElement('div');m.id='gem-sheet-modal';m.className='modal-backdrop';m.onclick=ev=>{if(ev.target===m)close();};
            m.innerHTML='<div class="modal-window gr-window"><div class="card-header"><b class="title-font">Ficha da Gem</b><button class="btn" type="button" onclick="GempireRoster.close()" aria-label="Fechar">✕</button></div><div id="gem-sheet-body"></div></div>';document.body.appendChild(m);}
        m.classList.remove('hidden');m.dataset.id=id;document.getElementById('gem-sheet-body').innerHTML=sheet(id);
    }
    function close(){const m=document.getElementById('gem-sheet-modal');if(m)m.remove();}

    // ------------------------------------------------------------ escolha pelo nome ao embarcar em naves
    // Cada formulário de envio tem uma chave (id da nave, 'galaxy_warp_portal', 'pearl-ex'...).
    const picks={};
    const safe=k=>String(k).replace(/[^\w-]/g,'_');
    function pickState(key,pid){let s=picks[key];if(!s||s.pid!==pid)s=picks[key]={pid,ids:new Set(),q:'',exclude:[]};return s;}
    function picked(key){const s=picks[key];if(!s)return [];const p=PLANETS[s.pid];return p&&Array.isArray(p.gemRoster)?p.gemRoster.filter(g=>s.ids.has(g.id)):[];}
    function pickedCounts(key){const o={};picked(key).forEach(g=>o[g.c]=(o[g.c]||0)+1);return o;}
    function pickRow(key,g){const on=picks[key].ids.has(g.id),T=window.GempireTemperament,tr=T&&T.TRAITS?T.TRAITS[g.m]:null;
        return '<label class="gr-pick'+(on?' on':'')+(g.f?' fav':'')+'"><input type="checkbox"'+(on?' checked':'')+' onchange="GempireRoster.togglePick(\''+esc(key)+'\','+g.id+')">'+rankBadge(g.r)+'<span class="gr-name"><span><b>'+esc(gemLabel(g.c,g.v))+'</b> — <span class="gr-code">'+esc(g.nm)+'</span>'+(g.f?' <span class="gr-star">★</span>':'')+'</span><small>'+(tr?tr.label:'')+' · obediência '+obedOf(g)+'%'+(g.x?' · prótese':'')+' · '+['For','Vel','Des','Ast','Com'].map((l,i)=>l+' '+g.a[i]).join(' ')+'</small></span></label>';}
    function pickList(key){
        const s=picks[key];if(!s)return '';const p=PLANETS[s.pid];const list=(p&&Array.isArray(p.gemRoster)?p.gemRoster:[]).filter(g=>!s.exclude.includes(g.c)&&(!s.only||s.only.includes(g.c)));
        const n=strip(s.q).toLowerCase().trim(),nc=n.replace(/^faceta\s*/,'').replace(/\s/g,'');
        let r=n?list.filter(g=>strip(fullName(g)).toLowerCase().includes(n)||strip(g.nm).toLowerCase().replace(/^faceta\s*/,'').includes(nc)):list.slice();
        r.sort((a,b)=>(s.ids.has(b.id)?1:0)-(s.ids.has(a.id)?1:0)||(b.f?1:0)-(a.f?1:0)||b.bt-a.bt);
        const total=r.length;r=r.slice(0,40);
        if(!list.length)return '<small class="governance-muted">Nenhuma Gem com ficha em '+esc(planetName(s.pid))+'.</small>';
        return (r.length?r.map(g=>pickRow(key,g)).join(''):'<small class="governance-muted">Nenhuma Gem com esse nome aqui.</small>')+(total>r.length?'<small class="governance-muted">Mostrando 40 de '+total+'. Refine pelo nome.</small>':'');
    }
    function pickBadge(key){const n=picks[key]?picks[key].ids.size:0;return n?n+' escolhida'+(n>1?'s':''):'nenhuma escolhida';}
    function pickSummary(key){const c=pickedCounts(key);const t=Object.entries(c).map(([k,n])=>n+' '+label(k)).join(', ');return t?'Embarcam com certeza: '+t+'. O restante de cada quantidade é completado pela tripulação.':'Sem escolha, a tripulação embarca as Gems livres de cada casta (as favoritas ficam por último).';}
    function picker(key,pid,opts){
        const s=pickState(key,pid);s.exclude=(opts&&opts.exclude)||[];s.only=(opts&&opts.only)||null;const k=safe(key);
        return '<details class="gr-picker" data-pick-key="'+esc(key)+'"'+(s.open?' open':'')+' ontoggle="GempireRoster._po(\''+esc(key)+'\',this.open)"><summary>👤 Escolher Gems pelo nome <span class="badge" id="gr-pick-badge-'+k+'">'+pickBadge(key)+'</span></summary>'+
            '<div class="gr-search"><span aria-hidden="true">🔍</span><input type="search" autocomplete="off" placeholder="Faceta (ex.: PD10HA) ou Gem" value="'+esc(s.q)+'" oninput="GempireRoster.pickQuery(\''+esc(key)+'\',this.value)" aria-label="Buscar Gem para embarcar"></div>'+
            '<small class="governance-muted" id="gr-pick-sum-'+k+'">'+esc(pickSummary(key))+'</small>'+
            '<div class="gr-results" id="gr-pick-list-'+k+'">'+pickList(key)+'</div></details>';
    }
    function refreshPick(key){const k=safe(key),l=document.getElementById('gr-pick-list-'+k),b=document.getElementById('gr-pick-badge-'+k),m=document.getElementById('gr-pick-sum-'+k);if(l)l.innerHTML=pickList(key);if(b)b.textContent=pickBadge(key);if(m)m.textContent=pickSummary(key);}
    function pickQuery(key,v){if(!picks[key])return;picks[key].q=String(v||'').slice(0,40);refreshPick(key);}
    // Ao marcar, a quantidade da casta no formulário sobe para incluir as escolhidas.
    function bumpInputs(key){
        const box=document.querySelector('.gr-picker[data-pick-key="'+key+'"]');const scope=box&&(box.closest('.ship-passengers,.gr-pick-scope')||box.parentElement);if(!scope)return;
        const c=pickedCounts(key);scope.querySelectorAll('input[data-gem-type],input[data-type]').forEach(i=>{const t=i.dataset.gemType||i.dataset.type,n=c[t]||0;if((Number(i.value)||0)<n){i.value=n;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));}});
    }
    function togglePick(key,id){const s=picks[key];if(!s)return;if(s.ids.has(id))s.ids.delete(id);else s.ids.add(id);refreshPick(key);bumpInputs(key);}
    // A quantidade final de cada casta nunca é menor que o número de escolhidas.
    function mergePicks(key,selection){const out=Object.assign({},selection||{});Object.entries(pickedCounts(key)).forEach(([c,n])=>{if((Number(out[c])||0)<n)out[c]=n;});return out;}
    function bindPicks(from,to){if(picks[from]){picks[to]=picks[from];delete picks[from];}}
    // Embarque: as escolhidas primeiro; o resto da quantidade sai das livres (favoritas por último).
    function embark(p,counts,key){
        if(!p||!Array.isArray(p.gemRoster))return [];
        const list=p.gemRoster,ids=picks[key]&&picks[key].pid===p.id?picks[key].ids:new Set(),need={},out=[];
        Object.entries(counts||{}).forEach(([c,n])=>{if(!SKIP.has(c))need[c]=Math.max(0,Math.floor(Number(n)||0));});
        const take=test=>{for(let i=list.length-1;i>=0;i--){const g=list[i];if(need[g.c]>0&&test(g)){list.splice(i,1);out.push(g);need[g.c]--;}}};
        take(g=>ids.has(g.id));take(g=>!g.f);take(()=>true);
        depart(p,out);delete picks[key];dirty[p.id]=true;return out;
    }
    // Tira das contagens do planeta o rank, o temperamento e a prótese de quem sai (e devolve na chegada),
    // para que as fichas das outras Gems não mudem.
    function depart(p,gs){
        gs.forEach(g=>{
            if(g.r==='E'){const r=p.offColors&&p.offColors.groups;if(r){const k=Object.keys(r).find(k=>k.split('|')[0]===g.c&&r[k]>0);if(k){r[k]--;if(!r[k])delete r[k];g.dk=k;}}}
            else{const q=p.quality&&p.quality[g.c];if(q&&q[g.r]>0)q[g.r]--;}
            const t=p.temper&&p.temper[g.c];if(t&&t[g.m]>0)t[g.m]--;
            if(g.x){const f=p.prosthetics&&p.prosthetics.fitted&&p.prosthetics.fitted[g.c];if(f&&f[g.r]>0)f[g.r]--;}
        });
    }
    function arrive(p,gs){
        if(!p||!Array.isArray(gs)||!gs.length)return;const list=roster(p);
        gs.forEach(g=>{
            if(g.r==='E'){const r=window.GempireOffColors&&GempireOffColors._registry?GempireOffColors._registry(p):(p.offColors=p.offColors||{groups:{}});const k=g.dk||g.c+'|color';r.groups[k]=(r.groups[k]||0)+1;}
            else{p.quality=p.quality||{};const q=p.quality[g.c]=p.quality[g.c]||{};q[g.r]=(Number(q[g.r])||0)+1;}
            p.temper=p.temper||{};const t=p.temper[g.c]=p.temper[g.c]||{};t[g.m]=(Number(t[g.m])||0)+1;
            if(g.x){p.prosthetics=p.prosthetics||{};p.prosthetics.fitted=p.prosthetics.fitted||{};const f=p.prosthetics.fitted[g.c]=p.prosthetics.fitted[g.c]||{};f[g.r]=(Number(f[g.r])||0)+1;}
            delete g.dk;list.push(g);
        });
        dirty[p.id]=true;
    }

    // Tira uma Gem específica do planeta (ela sai do registro e das contagens) e a devolve depois.
    function take(p,id){if(!p||!Array.isArray(p.gemRoster))return null;const i=p.gemRoster.findIndex(g=>g.id===Number(id));if(i<0)return null;const g=p.gemRoster.splice(i,1)[0];depart(p,[g]);dirty[p.id]=true;return g;}
    function put(p,g){if(p&&g)arrive(p,[g]);}
    window.GempireRoster={born,reconcile,update,avg,best,search,find,sheet,open,close,searchCard,setQuery,setFilter,clearFilters,toggleFav,picker,pickQuery,togglePick,mergePicks,bindPicks,pickedCounts,embark,arrive,take,put,rowOf:e=>rowHTML(e),_po:(k,v)=>{if(picks[k])picks[k].open=!!v;},_fo:v=>{filtersOpen=!!v;},initials,fullName,_all:all};
})();

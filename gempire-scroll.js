/* =========================================================================
 * GEMPIRE · Rolagem estável
 *
 * O jogo redesenha o painel e o Governo várias vezes por segundo. Isso
 * recriava as listas internas (que voltavam ao topo sozinhas) e, no
 * celular, cortava a rolagem com o dedo no meio do movimento.
 *  - gempireScrolling(): true enquanto o jogador rola ou mantém o dedo na
 *    tela (e por um instante depois). Os redesenhos periódicos esperam.
 *  - renderDrawerContent é adiado enquanto ele rola, a menos que venha de um
 *    clique ou de uma tecla (aí redesenha na hora).
 *  - Posições de rolagem de listas internas são lembradas e restauradas
 *    quando a lista é recriada (mesma aba, mesma seção).
 * ========================================================================= */
(function(){
    'use strict';
    let touching=false,lastScroll=0,lastAction=0;
    const t=()=>performance.now();
    window.gempireScrolling=()=>touching||t()-lastScroll<900;
    const acted=()=>t()-lastAction<450;
    window.addEventListener('touchstart',()=>{touching=true;},{passive:true,capture:true});
    window.addEventListener('touchend',()=>{touching=false;lastScroll=t();},{passive:true,capture:true});
    window.addEventListener('touchcancel',()=>{touching=false;},{passive:true,capture:true});
    window.addEventListener('wheel',()=>{lastScroll=t();},{passive:true,capture:true});
    ['click','keydown','change','input'].forEach(ev=>window.addEventListener(ev,()=>{lastAction=t();},{capture:true,passive:true}));

    // ------------------------------------------------------------ memória das rolagens
    const ROOTS=['drawer-body','governance-content','governance-screen','right-drawer'];
    const mem=new Map(); // contexto → Map(seletor → {top,left})
    const ctxKey=()=>{try{return (state.currentScreen||'')+'|'+(state.drawerTab||'')+'|'+(state.governanceSection||'');}catch(e){return '';}};
    // Seletor exato a partir do ancestral com id mais próximo (#id > :nth-child(i) > …).
    function selOf(el){
        const parts=[];let cur=el,guard=0;
        while(cur&&cur!==document.body&&guard++<12){
            if(cur.id){parts.unshift('#'+CSS.escape(cur.id));return parts.join(' > ');}
            const par=cur.parentElement;if(!par)return null;parts.unshift(':nth-child('+([...par.children].indexOf(cur)+1)+')');cur=par;
        }
        return null;
    }
    document.addEventListener('scroll',e=>{
        const el=e.target;lastScroll=t();if(!el||el===document||!el.getBoundingClientRect)return;
        if(!ROOTS.some(id=>{const r=document.getElementById(id);return r&&(r===el||r.contains(el));}))return;
        const sel=selOf(el);if(!sel)return;const c=ctxKey();if(!mem.has(c))mem.set(c,new Map());
        mem.get(c).set(sel,{top:el.scrollTop,left:el.scrollLeft});
    },{capture:true,passive:true});
    // Quando o conteúdo muda, devolve a rolagem às listas recriadas (só as que o jogador rolou).
    function restore(){
        const m=mem.get(ctxKey());if(!m)return;
        m.forEach((v,sel)=>{let el=null;try{el=document.querySelector(sel);}catch(e){}if(!el)return;
            if(Math.abs(el.scrollTop-v.top)>2)el.scrollTop=v.top;if(Math.abs(el.scrollLeft-v.left)>2)el.scrollLeft=v.left;});
    }
    let lastCtx='';
    const mo=new MutationObserver(muts=>{
        const c=ctxKey();if(c!==lastCtx){lastCtx=c;mem.delete(c);return;} // trocou de aba ou seção: começa do topo
        try{restore();}catch(e){}
    });
    function observe(){ROOTS.forEach(id=>{const r=document.getElementById(id);if(r&&!r.__gsObs){r.__gsObs=true;mo.observe(r,{childList:true,subtree:true});}});}

    // ------------------------------------------------------------ redesenhos do painel
    let pending=false;
    function wrapDrawer(){
        const orig=window.renderDrawerContent;if(typeof orig!=='function'||orig.__gs)return;
        const w=function(){
            if(window.gempireScrolling()&&!acted()){
                if(!pending){pending=true;const retry=()=>{if(window.gempireScrolling()&&!acted()){setTimeout(retry,300);return;}pending=false;orig.apply(this,arguments);};setTimeout(retry,300);}
                return;
            }
            return orig.apply(this,arguments);
        };w.__gs=true;window.renderDrawerContent=w;
    }
    function init(){observe();wrapDrawer();}
    document.addEventListener('DOMContentLoaded',init);if(document.readyState!=='loading')init();
    setInterval(init,2000);
})();

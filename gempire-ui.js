/* =========================================================================
 * GEMPIRE · Controles da interface
 *
 * Substitui os controles nativos do navegador (que no Android abrem janelas
 * genéricas do sistema) por versões com o visual do jogo, sem mudar o HTML
 * de cada tela:
 *  - <select>: vira um botão que abre uma lista temática. O select original
 *    continua no DOM (escondido), então o código que lê .value e os
 *    onchange inline continuam funcionando.
 *  - <input type="color">: vira uma amostra que abre um seletor temático
 *    (paleta de gemas, matiz/saturação/brilho e código hex).
 *  - GempireUI.confirm(msg,opts): confirmação temática (Promise<boolean>).
 *  - Toque: sem o flash azul, sem o atraso do toque duplo e sem o estado de
 *    :hover/foco que "gruda" depois de tocar num botão.
 * ========================================================================= */
(function(){
    'use strict';
    const TOUCH=window.matchMedia&&window.matchMedia('(hover: none)').matches;
    const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

    // ------------------------------------------------------------ toque
    // Em telas de toque o navegador simula :hover e o mantém depois do toque: remove essas regras.
    function dropHoverRules(){
        if(!TOUCH)return;
        const walk=list=>{for(let i=list.length-1;i>=0;i--){const r=list[i];
            if(r.cssRules&&!r.selectorText){try{walk(r.cssRules);}catch(e){}continue;}
            if(!r.selectorText||r.selectorText.indexOf(':hover')<0)continue;
            const keep=r.selectorText.split(',').filter(s=>s.indexOf(':hover')<0);
            try{if(keep.length)r.selectorText=keep.join(',');else if(r.parentRule&&r.parentRule.deleteRule)r.parentRule.deleteRule(i);else r.parentStyleSheet.deleteRule(i);}catch(e){}}};
        for(const sh of Array.from(document.styleSheets)){try{walk(sh.cssRules);}catch(e){}}
    }
    // Depois de tocar, o botão perde o foco (senão fica destacado como "preso").
    document.addEventListener('pointerup',e=>{if(e.pointerType==='mouse')return;const b=e.target&&e.target.closest&&e.target.closest('button,.btn,[role="button"]');if(b)setTimeout(()=>{if(document.activeElement===b)b.blur();},0);},true);

    // ------------------------------------------------------------ janela base
    let layer=null;
    function openSheet(html,cls,onClose){
        closeSheet();
        layer=document.createElement('div');layer.className='gx-layer';
        layer.innerHTML='<div class="gx-sheet '+(cls||'')+'" role="dialog" aria-modal="true">'+html+'</div>';
        layer._onClose=onClose;
        layer.addEventListener('pointerdown',e=>{if(e.target===layer)layer._dismiss=true;});
        layer.addEventListener('click',e=>{if(e.target===layer&&layer._dismiss)closeSheet(false);});
        document.body.appendChild(layer);
        requestAnimationFrame(()=>layer&&layer.classList.add('open'));
        return layer.firstChild;
    }
    function closeSheet(result){
        if(!layer)return;const l=layer;layer=null;
        if(l._onClose)try{l._onClose(result);}catch(e){console.warn(e);}
        l.remove();
    }
    document.addEventListener('keydown',e=>{if(layer&&e.key==='Escape'){e.preventDefault();closeSheet(false);}});

    // ------------------------------------------------------------ confirmação
    function confirmUI(message,opts){
        opts=opts||{};
        return new Promise(resolve=>{
            const sh=openSheet('<div class="gx-title">'+esc(opts.title||'Confirmar')+'</div><div class="gx-msg">'+esc(message)+'</div>'+
                '<div class="gx-actions"><button type="button" class="btn gx-no">'+esc(opts.cancel||'Cancelar')+'</button><button type="button" class="btn '+(opts.danger?'btn-pink':'btn-cyan')+' gx-yes">'+esc(opts.ok||'Confirmar')+'</button></div>','gx-confirm',r=>resolve(!!r));
            sh.querySelector('.gx-no').onclick=()=>closeSheet(false);
            sh.querySelector('.gx-yes').onclick=()=>closeSheet(true);
            setTimeout(()=>{const y=sh.querySelector('.gx-yes');if(y)y.focus({preventScroll:true});},30);
        });
    }

    function promptUI(title,value,opts){
        opts=opts||{};
        return new Promise(resolve=>{
            const sh=openSheet('<div class="gx-title">'+esc(title||'')+'</div><input class="gx-hex gx-prompt" type="text" maxlength="'+(opts.max||40)+'" value="'+esc(value||'')+'" autocomplete="off">'+
                '<div class="gx-actions"><button type="button" class="btn gx-no">Cancelar</button><button type="button" class="btn btn-cyan gx-yes">'+esc(opts.ok||'Salvar')+'</button></div>','gx-confirm',r=>resolve(r===true?sh.querySelector('.gx-prompt').value:null));
            const inp=sh.querySelector('.gx-prompt');
            sh.querySelector('.gx-no').onclick=()=>closeSheet(false);sh.querySelector('.gx-yes').onclick=()=>closeSheet(true);
            inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();closeSheet(true);}});
            setTimeout(()=>{inp.focus();inp.select();},30);
        });
    }
    // ------------------------------------------------------------ lista (select)
    const optText=o=>o?(o.label||o.textContent||'').trim():'';
    // Só escreve quando muda: escrever sempre disparava o observador de novo (redesenho a cada quadro).
    function syncSelect(sel){const b=sel._gx;if(!b)return;const o=sel.options[sel.selectedIndex],txt=optText(o)||'—',sp=b.querySelector('.gx-sel-text');if(sp&&sp.textContent!==txt)sp.textContent=txt;if(b.disabled!==sel.disabled)b.disabled=sel.disabled;}
    function enhanceSelect(sel){
        if(sel._gx||sel.multiple||sel.dataset.native==='1')return;
        const b=document.createElement('button');b.type='button';b.className='gx-select';
        b.innerHTML='<span class="gx-sel-text"></span><span class="gx-sel-caret" aria-hidden="true">▾</span>';
        const st=sel.getAttribute('style');if(st)b.setAttribute('style',st);
        if(sel.id)b.setAttribute('aria-describedby',sel.id);
        if(sel.title)b.title=sel.title;
        sel._gx=b;sel.classList.add('gx-native');sel.setAttribute('tabindex','-1');sel.setAttribute('aria-hidden','true');
        sel.insertAdjacentElement('afterend',b);syncSelect(sel);
        b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(!sel.disabled)openSelect(sel);});
        sel.addEventListener('change',()=>syncSelect(sel));
    }
    function openSelect(sel){
        const lab=sel.closest('label');let title=(sel.getAttribute('aria-label')||sel.dataset.title||'').trim();
        if(!title&&lab){title=Array.from(lab.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ').trim();}
        if(!title&&sel.id){const l=document.querySelector('label[for="'+sel.id+'"]');if(l)title=l.textContent.trim();}
        let html='<div class="gx-title">'+esc(title||'Escolher')+'</div><div class="gx-list" role="listbox">';
        const opt=(o,i)=>'<button type="button" role="option" class="gx-opt'+(i===sel.selectedIndex?' on':'')+'" data-i="'+i+'"'+(o.disabled?' disabled':'')+'><span>'+esc(optText(o))+'</span>'+(i===sel.selectedIndex?'<b>✓</b>':'')+'</button>';
        let idx=0;
        Array.from(sel.children).forEach(ch=>{
            if(ch.tagName==='OPTGROUP'){html+='<div class="gx-group">'+esc(ch.label)+'</div>';Array.from(ch.children).forEach(o=>{html+=opt(o,idx++);});}
            else if(ch.tagName==='OPTION')html+=opt(ch,idx++);
        });
        html+='</div>';
        const sh=openSheet(html,'gx-select-sheet');
        sh.querySelectorAll('.gx-opt').forEach(btn=>btn.addEventListener('click',()=>{
            const i=Number(btn.dataset.i);closeSheet(true);
            if(i!==sel.selectedIndex){sel.selectedIndex=i;sel.dispatchEvent(new Event('input',{bubbles:true}));sel.dispatchEvent(new Event('change',{bubbles:true}));}
            syncSelect(sel);
        }));
        const on=sh.querySelector('.gx-opt.on');if(on)on.scrollIntoView({block:'center'});
    }

    // ------------------------------------------------------------ cor
    const PALETTE=['#f8fafc','#e2e8f0','#94a3b8','#475569','#1e293b','#fde68a','#facc15','#f59e0b','#ea580c','#dc2626','#be123c','#f472b6',
        '#ec4899','#c026d3','#a855f7','#7c3aed','#6366f1','#3b82f6','#0ea5e9','#22d3ee','#14b8a6','#10b981','#22c55e','#84cc16'];
    const hex2rgb=h=>{h=String(h||'#000000').replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const n=parseInt(h.slice(0,6),16)||0;return [(n>>16)&255,(n>>8)&255,n&255];};
    const rgb2hex=(r,g,b)=>'#'+[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
    function rgb2hsv(r,g,b){r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let h=0;if(d){if(mx===r)h=((g-b)/d)%6;else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;if(h<0)h+=360;}return [h,mx?d/mx:0,mx];}
    function hsv2rgb(h,s,v){const c=v*s,x=c*(1-Math.abs((h/60)%2-1)),m=v-c;const [r,g,b]=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return [(r+m)*255,(g+m)*255,(b+m)*255];}
    function syncColor(inp){const b=inp._gx;if(!b)return;const sw=b.querySelector('.gx-swatch');if(sw&&sw.dataset.c!==inp.value){sw.dataset.c=inp.value;sw.style.background=inp.value;}}
    function enhanceColor(inp){
        if(inp._gx)return;
        const b=document.createElement('button');b.type='button';b.className='gx-color';b.innerHTML='<span class="gx-swatch"></span>';
        inp._gx=b;inp.classList.add('gx-native');inp.setAttribute('tabindex','-1');inp.insertAdjacentElement('afterend',b);syncColor(inp);
        b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();openColor(inp);});
        inp.addEventListener('input',()=>syncColor(inp));
    }
    function openColor(inp){
        const start=inp.value;let [h,s,v]=rgb2hsv(...hex2rgb(start));
        const lab=inp.closest('label');const title=lab?lab.textContent.trim():'Cor';
        const sh=openSheet('<div class="gx-title">'+esc(title||'Cor')+'</div>'+
            '<div class="gx-color-top"><span class="gx-preview"></span><input class="gx-hex" type="text" maxlength="7" spellcheck="false" autocomplete="off"></div>'+
            '<div class="gx-palette">'+PALETTE.map(c=>'<button type="button" class="gx-pal" data-c="'+c+'" style="background:'+c+'" aria-label="'+c+'"></button>').join('')+'</div>'+
            '<label class="gx-slider"><span>Matiz</span><input type="range" class="gx-h" min="0" max="360" step="1"></label>'+
            '<label class="gx-slider"><span>Saturação</span><input type="range" class="gx-s" min="0" max="100" step="1"></label>'+
            '<label class="gx-slider"><span>Brilho</span><input type="range" class="gx-v" min="0" max="100" step="1"></label>'+
            '<div class="gx-actions"><button type="button" class="btn gx-no">Cancelar</button><button type="button" class="btn btn-cyan gx-yes">Aplicar</button></div>',
            'gx-color-sheet',ok=>{
                if(!ok){if(inp.value!==start){inp.value=start;inp.dispatchEvent(new Event('input',{bubbles:true}));}}
                inp.dispatchEvent(new Event('change',{bubbles:true}));syncColor(inp);});
        const H=sh.querySelector('.gx-h'),S=sh.querySelector('.gx-s'),Vv=sh.querySelector('.gx-v'),hex=sh.querySelector('.gx-hex'),pv=sh.querySelector('.gx-preview');
        const paint=(fromHex)=>{const c=rgb2hex(...hsv2rgb(h,s,v));
            H.value=Math.round(h);S.value=Math.round(s*100);Vv.value=Math.round(v*100);
            S.style.background='linear-gradient(90deg,'+rgb2hex(...hsv2rgb(h,0,v))+','+rgb2hex(...hsv2rgb(h,1,v))+')';
            Vv.style.background='linear-gradient(90deg,#000,'+rgb2hex(...hsv2rgb(h,s,1))+')';
            pv.style.background=c;if(!fromHex)hex.value=c;
            sh.querySelectorAll('.gx-pal').forEach(p=>p.classList.toggle('on',p.dataset.c===c));
            if(inp.value!==c){inp.value=c;inp.dispatchEvent(new Event('input',{bubbles:true}));}};
        H.oninput=()=>{h=+H.value;paint();};S.oninput=()=>{s=+S.value/100;paint();};Vv.oninput=()=>{v=+Vv.value/100;paint();};
        hex.oninput=()=>{const m=/^#?([0-9a-f]{6})$/i.exec(hex.value.trim());if(m){[h,s,v]=rgb2hsv(...hex2rgb(m[1]));paint(true);}};
        sh.querySelectorAll('.gx-pal').forEach(p=>p.onclick=()=>{[h,s,v]=rgb2hsv(...hex2rgb(p.dataset.c));paint();});
        sh.querySelector('.gx-no').onclick=()=>closeSheet(false);
        sh.querySelector('.gx-yes').onclick=()=>closeSheet(true);
        paint();
    }

    // ------------------------------------------------------------ aplicação automática
    function enhance(root){
        (root||document).querySelectorAll('select:not(.gx-native)').forEach(enhanceSelect);
        (root||document).querySelectorAll('input[type="color"]:not(.gx-native)').forEach(enhanceColor);
    }
    // Mantém os rótulos em dia quando o código muda .value sem redesenhar a tela.
    function refreshAll(){document.querySelectorAll('select.gx-native').forEach(syncSelect);document.querySelectorAll('input.gx-native[type="color"]').forEach(syncColor);}
    let pending=false;
    // As listas novas são trocadas na hora (antes da pintura): esperar o próximo quadro mostrava
    // a lista nativa por um instante a cada redesenho (o texto "piscava").
    const hasField=n=>n.nodeType===1&&(n.matches('select,input[type="color"]')||!!n.querySelector('select,input[type="color"]'));
    const mo=new MutationObserver(recs=>{
        for(const r of recs){for(const n of r.addedNodes){if(hasField(n)){enhance(n.parentElement||document);}}}
        if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;refreshAll();});});
    function start(){dropHoverRules();enhance();mo.observe(document.body,{childList:true,subtree:true});}
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
    window.addEventListener('load',dropHoverRules);

    window.GempireUI={prompt:promptUI,confirm:confirmUI,enhance,close:()=>closeSheet(false),isOpen:()=>!!layer};
})();

// Utilitário comum dos testes de navegador: abre o jogo, pula a abertura e o tutorial e coleta erros.
// Uso: const {boot}=require('./boot');const {page,errs,done}=await boot({bundle:false});
const path=require('path');let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('Playwright não encontrado (npm i -g playwright).');process.exit(2);}
const ROOT=path.resolve(__dirname,'../..');
const BUNDLE=process.env.GEMPIRE_BUNDLE||'';// caminho de um Gempire.html empacotado (opcional)
// Erros conhecidos e inofensivos: ao abrir index.html por file://, o canvas com imagens locais fica "tainted".
const IGNORE=[/tainted by cross-origin/i];
async function boot(o){o=o||{};const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
    const page=await b.newPage({viewport:o.viewport||{width:1280,height:760}});const errs=[];
    const add=m=>{if(!IGNORE.some(r=>r.test(m)))errs.push(m);};
    page.on('pageerror',e=>add('pageerror: '+e.message));page.on('console',m=>{if(m.type()==='error')add('console: '+m.text());});
    page.on('requestfailed',r=>add('request: '+r.url().slice(0,120)));
    await page.goto('file://'+(BUNDLE?path.resolve(BUNDLE):path.join(ROOT,'index.html')));await page.waitForTimeout(1500);
    if(o.menuOnly)return {page,errs,done:()=>b.close(),browser:b};
    await page.evaluate(()=>startGame());await page.waitForTimeout(800);await page.click('#founder-start-button');await page.waitForTimeout(1500);
    for(let i=0;i<40;i++){const st=await page.evaluate(()=>{const c=document.getElementById('intro-cutscene');if(!c)return 'gone';const x=[...c.querySelectorAll('button')].find(y=>/Pular/.test(y.textContent));if(x)x.click();try{GempireIntro.skip();}catch(e){}return 'there';});if(st==='gone'&&i>4)break;await page.waitForTimeout(700);}
    await page.evaluate(()=>{state.tutorial={tour:'done',off:true,seen:{}};if(state.prologue)state.prologue.active=false;});await page.waitForTimeout(2000);
    await page.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(y=>/Pular tutorial/.test(y.textContent));if(x)x.click();});await page.waitForTimeout(400);
    return {page,errs,done:()=>b.close(),browser:b};}
// Um império "cheio" para os cenários terem o que mostrar (só chaves válidas do censo: Jaspe e Ametista são variantes do Quartzo).
async function populate(page,extra){await page.evaluate(extra=>{const cz=Object.assign({quartz:42,ruby:12,pearl:5,peridot:5,agate:3,bismuth:2,sapphire:2,jade:6,lapis:3,nephrite:3,topaz:2,morganite:2,pyrope:2,aquamarine:2,emerald:2,zircon:2,offcolor:4},extra||{});
    Object.values(PLANETS).forEach(q=>{q.colonized=true;const eco=ensurePlanetEconomy(q,false);Object.assign(eco.census,cz);eco.structures.injector=3;});Object.assign(state.census,cz);state.structures.injector=3;},extra||null);}
function report(name,errs,extra){const ok=!errs.length;console.log((ok?'PASSOU':'FALHOU')+' '+name+(extra?' · '+extra:''));if(!ok)console.log('errs '+JSON.stringify(errs.slice(0,12),null,1));return ok;}
module.exports={boot,populate,report,ROOT};

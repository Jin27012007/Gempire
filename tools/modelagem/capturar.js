// Captura a folha de modelo com e sem as juntas contínuas: node tools/modelagem/capturar.js [casta] [semente] [pasta]
const {chromium}=require('playwright'),path=require('path'),fs=require('fs');
const [caste='quartz',seed='folha1',out=path.join(__dirname,'fotos'),hair='']=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1500,height:900}});const errs=[];
  p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text());});
  for(const skin of ['1','0']){await p.goto('file://'+path.join(__dirname,'folha.html')+'?caste='+caste+'&seed='+seed+'&skin='+skin+(hair?'&hair='+hair:'')+(process.env.SC!=null?'&sc='+process.env.SC:'')+(process.env.BODY?'&body='+process.env.BODY:'')+(process.env.STYLE?'&style='+process.env.STYLE:''));try{await p.waitForSelector('body[data-ready="1"]',{timeout:60000,state:'attached'});}catch(e){console.log('errs',JSON.stringify(errs));throw e;}
    const f=path.join(out,caste+(process.env.BODY?'-'+process.env.BODY:'')+(process.env.STYLE?'-'+process.env.STYLE:'')+(hair?'-'+hair:'')+'-'+seed+(skin==='1'?'-juntas':'-rigido')+'.png');await (await p.$('#grid')).screenshot({path:f});console.log(f);}
  console.log('errs',JSON.stringify(errs));await b.close();})();

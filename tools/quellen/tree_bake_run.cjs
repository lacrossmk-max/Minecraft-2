const {chromium}=require('playwright'),fs=require('fs');(async()=>{const b=await chromium.launch();const p=await b.newPage();p.on('pageerror',e=>console.log(e.message));await p.setContent('<html></html>');await p.addScriptTag({path:'bake.out.js'});
console.log(await p.evaluate(()=>names));
const J=[['oak','Oak Medium',{sec:{0:7,1:5,2:3,3:3},seg:{0:8,1:5,2:4,3:3}}],['ash','Ash Medium',{sec:{0:7,1:5,2:3,3:3},seg:{0:8,1:5,2:4,3:3}}],['aspen','Aspen Medium',{sec:{0:7,1:4,2:3},seg:{0:7,1:4,2:3}}],['pine','Pine Medium',{sec:{0:7,1:3},seg:{0:7,1:3}}],['bush','Bush 1',{sec:{0:3,1:3,2:3},seg:{0:4,1:3,2:3}}]];
const out={};for(const [k,n,o] of J){const r=await p.evaluate(([n,o])=>bake(n,o),[n,o]);let mx=0;for(let i=1;i<r.l.p.length;i+=3)mx=Math.max(mx,r.l.p[i]);console.log(k,'branch tris',r.b.i.length/3,'leaf tris',r.l.i.length/3,'h',mx.toFixed(1),JSON.stringify(r.opt));out[k]=r}
fs.writeFileSync('trees.json',JSON.stringify(out));await b.close()})()

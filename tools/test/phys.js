const {chromium,devices}=require('playwright');(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:320,height:200}});p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('http://localhost:8123/starrkirch/?q=low');await p.waitForFunction(()=>window.app&&app.frames>1,null,{timeout:60000});
console.log(await p.evaluate(()=>{const a=app,P=a.phys,W=a.world,out={};a.renderer.setAnimationLoop(null);const sim=(s,f)=>{for(let i=0;i<s*30;i++){f&&f(i);a.tick(1/30)}};const r=v=>+v.toFixed(2);
// Hoehenfeld gegen Daten
let mx=0,n=0,bad=0;for(let i=0;i<400;i++){const x=20+Math.random()*1490,z=20+Math.random()*3030,h=W.height(x,z),t0=P.ray({x,y:h+200,z},{x:0,y:-1,z:0},400),d=t0<400?{timeOfImpact:t0}:null;if(!d)bad++;else{const e=200-d.timeOfImpact;if(e<.3){n++;mx=Math.max(mx,Math.abs(e))}else if(e<-.3)bad++}}out.heightfield={terrainHits:n,maxErr:r(mx),bad};
a.goto(889,629,150);sim(1);out.ground=[P.grounded,r(P.pb.translation().y-W.height(a.pos.x,a.pos.z))];
const p0=a.pos.clone();a.yaw=Math.PI;a.K.KeyW=1;sim(4);out.walk4s=r(a.pos.distanceTo(p0));
// 40 Punkte: 6 s rennen, nie in Gebaeude oder unter Gelaende
let under=0,moved=[];for(let i=0;i<12;i++){a.goto(400+Math.random()*900,300+Math.random()*2400,Math.random()*360);const q=a.pos.clone();a.K.ShiftLeft=1;sim(3);if(a.pos.y<W.height(a.pos.x,a.pos.z)+.5)under++;moved.push(r(a.pos.distanceTo(q)))}a.K.KeyW=a.K.ShiftLeft=0;out.run={under,moved};
a.goto(889,629,0);sim(1);const y0=a.pos.y;a.K.Space=1;let my=0;sim(.8,()=>{my=Math.max(my,a.pos.y-y0)});a.K.Space=0;out.jump=r(my);sim(1);
// Wand: gegen das naechste Gebaeude rennen
let wall=null;for(let k=0;k<360;k+=10){const y=k*Math.PI/180,d={x:-Math.sin(y),y:0,z:-Math.cos(y)},t=P.ray(a.pos,d,30);if(t<25&&t>3){a.yaw=y;const s=a.pos.clone();a.K.KeyW=1;sim(9);a.K.KeyW=0;wall={dist:r(t),moved:r((a.pos.x-s.x)*d.x+(a.pos.z-s.z)*d.z)};break}}out.wall=wall;
// Auto
out.cars=P.cars.map(c=>{const u={x:0,y:1,z:0},q=c.mesh.quaternion;const up=1-2*(q.x*q.x+q.z*q.z);return [r(c.mesh.position.y-W.height(c.mesh.position.x,c.mesh.position.z)),r(up)]});
const c=P.cars[0];a.goto(c.mesh.position.x+2,c.mesh.position.z,0);a.useCar();out.inCar=!!a.car;if(a.car){const s=c.mesh.position.clone();a.K.KeyW=1;sim(3);out.drive={v:r(c.speed*3.6),d:r(s.distanceTo(c.mesh.position))};const h=a.heading;a.K.KeyA=1;sim(1.2);out.turnLeft=r(a.heading-h);a.K.KeyA=0;a.K.KeyW=0;a.K.KeyS=1;sim(2);out.brake=r(c.speed*3.6);a.K.KeyS=0;const q=c.mesh.quaternion;out.up=r(1-2*(q.x*q.x+q.z*q.z));a.useCar();sim(.5);out.exit=[!a.car,P.grounded]}
a.goto(880,1016,180);a.pitch=-.3;const bx=P.dyn.slice(0,6).map(o=>o.mesh.position.clone());for(let i=0;i<8;i++){a.throwBall();sim(.3)}sim(1.5);out.crates=P.dyn.slice(0,6).map((o,i)=>r(o.mesh.position.distanceTo(bx[i])));out.balls=P.dyn.filter(o=>o.temp).map(o=>r(o.mesh.position.y-W.height(o.mesh.position.x,o.mesh.position.z)));
const t=performance.now();for(let i=0;i<120;i++)a.tick(1/60);out.cpuMsPerTick=r((performance.now()-t)/120);return JSON.stringify(out)}));await b.close()})()

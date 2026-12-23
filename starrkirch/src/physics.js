// Physik mit Rapier: Gelaende, Gebaeude, Spielfigur, Auto, bewegliche Gegenstaende
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

const R = RAPIER;
export class Physics {
  async init(world, scene, edges, parked) {
    this.parked = parked;
    await R.init();
    this.W = world; this.scene = scene;
    const w = this.w = new R.World({ x: 0, y: -9.81, z: 0 }); w.timestep = 1 / 60;
    // Gelaende als Hoehenfeld (spaltenweise: Zeilen = z, Spalten = x)
    const { nx, nz, H } = world, hf = new Float32Array(nx * nz);
    for (let x = 0; x < nx; x++) for (let z = 0; z < nz; z++) hf[x * nz + z] = H[z * nx + x];
    w.createCollider(R.ColliderDesc.heightfield(nz - 1, nx - 1, hf, { x: world.w, y: 1, z: world.h }).setTranslation(world.w / 2, 0, world.h / 2).setFriction(1));
    // Gebaeude als Dreiecksnetz
    const n = world.nb, idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i;
    w.createCollider(R.ColliderDesc.trimesh(world.b.pos, idx).setFriction(.8));
    if (edges && edges.i.length) w.createCollider(R.ColliderDesc.trimesh(Float32Array.from(edges.v), Uint32Array.from(edges.i)).setFriction(1));    // Trottoirs, Treppen, Gleisbett
    for (const [x, y, z, a, h, c, yaw] of world.solids || []) w.createCollider(R.ColliderDesc.cuboid(a, h, c).setTranslation(x, y, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setFriction(.8));    // Mauern, Zaeune
    // unsichtbarer Rand
    const wall = (x, z, a, b) => w.createCollider(R.ColliderDesc.cuboid(a, 400, b).setTranslation(x, 200, z));
    wall(-1, world.h / 2, 3, world.h); wall(world.w + 1, world.h / 2, 3, world.h); wall(world.w / 2, -1, world.w, 3); wall(world.w / 2, world.h + 1, world.w, 3);
    this.dyn = []; this.cars = []; this.trunks = []; this.tp = [1e9, 0];
    this.acc = 0; w.step();   // erst nach einem Schritt finden Strahlen die Kollisionskoerper
  }

  player(x, y, z) {
    this.pb = this.w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z));
    this.pc = this.w.createCollider(R.ColliderDesc.capsule(.55, .32).setFriction(.2), this.pb);
    const c = this.cc = this.w.createCharacterController(.03);
    c.enableAutostep(.42, .18, true); c.enableSnapToGround(.45); c.setMaxSlopeClimbAngle(52 * Math.PI / 180); c.setMinSlopeSlideAngle(58 * Math.PI / 180);
    c.setApplyImpulsesToDynamicBodies(true); c.setCharacterMass(80);
    this.vy = 0; this.grounded = false; this.vel = new THREE.Vector3();
  }
  teleport(x, y, z) { this.pb.setTranslation({ x, y, z }, true); this.pb.setNextKinematicTranslation({ x, y, z }); this.vy = 0; }

  move(wish, jump, dt) {
    const k = this.grounded ? 12 : 2.2; this.vel.x += (wish.x - this.vel.x) * Math.min(1, k * dt); this.vel.z += (wish.z - this.vel.z) * Math.min(1, k * dt);
    if (this.grounded && this.vy < 0) this.vy = -1;
    if (jump && this.grounded) { this.vy = 4.7; this.grounded = false; this.jumped = true; }
    this.vy = Math.max(-55, this.vy - 9.81 * dt);
    const d = { x: this.vel.x * dt, y: this.vy * dt, z: this.vel.z * dt };
    this.cc.computeColliderMovement(this.pc, d); const m = this.cc.computedMovement(), was = this.grounded; this.grounded = this.cc.computedGrounded();
    if (this.grounded && !was && this.vy < -6) this.landed = -this.vy;
    if (m.y < d.y - 1e-3 && this.vy > 0) this.vy = 0;                 // Kopf angestossen
    const p = this.pb.translation(), q = { x: p.x + m.x, y: p.y + m.y, z: p.z + m.z };
    const g = this.W.height(q.x, q.z); if (q.y < g - 1) { q.y = g + 1.2; this.vy = 0; }
    this.pb.setNextKinematicTranslation(q);
  }

  // Baumstaemme und Laternen nur in der Umgebung als Kollisionskoerper fuehren
  refresh(x, z, force) {
    if (!force && (x - this.tp[0]) ** 2 + (z - this.tp[1]) ** 2 < 64) return;
    this.tp = [x, z]; for (const c of this.trunks) this.w.removeCollider(c, false); this.trunks = [];
    for (const t of this.W.treesNear(x, z, 38)) if (t.k !== 2) this.trunks.push(this.w.createCollider(R.ColliderDesc.cylinder(2.5, Math.min(.5, .05 + t.h * .014)).setTranslation(t.x, t.y + 2, t.z)));
    if (this.parked) for (const c of this.parked.cars) if (!c.gone && (c.x - x) ** 2 + (c.z - z) ** 2 < 2500) { const h = c.type === 2 ? .85 : .62; this.trunks.push(this.w.createCollider(R.ColliderDesc.cuboid(.87, h, 2.08 * c.k).setTranslation(c.x, c.y - .35 + h, c.z).setRotation(c.q).setFriction(.4))); }
    for (const s of [...this.W.tsigns, ...this.W.lights]) if ((s[1] - x) ** 2 + (s[3] - z) ** 2 < 1500) this.trunks.push(this.w.createCollider(R.ColliderDesc.cylinder(1.4, .05).setTranslation(s[1], s[2] + 1.4, s[3])));
    for (const l of this.W.lamps) if ((l[0] - x) ** 2 + (l[2] - z) ** 2 < 1500) this.trunks.push(this.w.createCollider(R.ColliderDesc.cylinder(3, .08).setTranslation(l[0], l[1] + 3, l[2])));
  }

  add(mesh, desc, pos, { density = 100, rest = .3, fr = .7, ld = .1, vel } = {}) {
    const b = this.w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setLinearDamping(ld).setAngularDamping(ld * 3).setCcdEnabled(!!vel));
    this.w.createCollider(desc.setDensity(density).setRestitution(rest).setFriction(fr), b); if (vel) b.setLinvel(vel, true);
    this.scene.add(mesh); mesh.castShadow = true; const o = { b, mesh }; this.dyn.push(o);
    if (this.dyn.length > 150) { const i = this.dyn.findIndex(q => q.temp); if (i >= 0) { const q = this.dyn.splice(i, 1)[0]; this.w.removeRigidBody(q.b); this.scene.remove(q.mesh); } }
    return o;
  }

  car(mesh, wheels, x, z, yaw) {
    const y = this.W.height(x, z) + 1.1;
    const b = this.w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setLinearDamping(.05).setAngularDamping(.6).setCanSleep(true));
    // tiefer Schwerpunkt fuer stabiles Fahrverhalten
    this.w.createCollider(R.ColliderDesc.cuboid(.86, .28, 2.05).setTranslation(0, .02, 0).setMass(1150).setFriction(.3), b);
    this.w.createCollider(R.ColliderDesc.cuboid(.7, .28, 1.1).setTranslation(0, .58, -.2).setMass(60).setFriction(.3), b);
    const v = this.w.createVehicleController(b);
    v.indexUpAxis = 1; v.setIndexForwardAxis = 2;
    for (const [i, [wx, wz]] of [[.78, 1.32], [-.78, 1.32], [.78, -1.3], [-.78, -1.3]].entries()) {
      v.addWheel({ x: wx, y: -.05, z: wz }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, .32, .33);
      v.setWheelSuspensionStiffness(i, 32); v.setWheelSuspensionCompression(i, 3.2); v.setWheelSuspensionRelaxation(i, 4.2); v.setWheelFrictionSlip(i, 2.1); v.setWheelSideFrictionStiffness(i, 1); v.setWheelMaxSuspensionTravel(i, .22); v.setWheelMaxSuspensionForce(i, 14000);
    }
    this.scene.add(mesh); const c = { b, v, mesh, wheels, steer: 0, spin: 0, speed: 0, thr: 0, brk: 0, st: 0, hand: false }; this.cars.push(c); return c;
  }

  _car(c, dt) {
    const { v } = c, sp = v.currentVehicleSpeed(), max = .58 / (1 + Math.abs(sp) * .075);
    c.steer += (c.st * max - c.steer) * Math.min(1, dt * 7);
    v.setWheelSteering(0, c.steer); v.setWheelSteering(1, c.steer);
    let f = 0, br = 0;
    if (c.thr > 0) { if (sp < -.6) br = 40; else f = c.thr * 5600 * Math.max(0, 1 - sp / 38); }
    else if (c.thr < 0) { if (sp > .6) br = 42 * -c.thr; else f = c.thr * 1900 * Math.max(0, 1 + sp / 9); }
    else br = c.driven ? 1.2 : 30;
    for (let i = 0; i < 4; i++) { v.setWheelEngineForce(i, f / 4); v.setWheelBrake(i, c.hand && i > 1 ? 45 : br); v.setWheelFrictionSlip(i, c.hand && i > 1 ? .9 : 2.1); }
    v.updateVehicle(dt, undefined, undefined, q => q.handle !== this.pc.handle); c.speed = v.currentVehicleSpeed(); c.spin += c.speed * dt / .33;
  }

  step(dt, fn) {
    this.acc = Math.min(.1, this.acc + dt); const h = 1 / 60;
    while (this.acc >= h) { fn(h); for (const c of this.cars) if (c.driven || !c.b.isSleeping()) this._car(c, h); this.w.step(); this.acc -= h; }
    for (const o of this.dyn) if (!o.b.isSleeping()) { o.mesh.position.copy(o.b.translation()); o.mesh.quaternion.copy(o.b.rotation()); }
    for (const c of this.cars) {
      c.mesh.position.copy(c.b.translation()); c.mesh.quaternion.copy(c.b.rotation());
      c.wheels.forEach((w, i) => { w.position.y = -.05 - (c.v.wheelSuspensionLength(i) ?? .32); w.rotation.set(0, i < 2 ? c.steer : 0, 0); w.children[0].rotation.x = c.spin; });
    }
  }
  ray(o, d, max) { const h = this.w.castRay(new R.Ray(o, d), max, true, undefined, undefined, this.pc); return h ? h.timeOfImpact : max; }
}
export { R };

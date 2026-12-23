import { Tree, TreePreset } from '@dgreenheck/ez-tree';
window.bake=(name,o)=>{const t=new Tree();t.loadPreset(name);const p=t.options;
 if(o.sec){for(const k in o.sec)p.branch.sections[k]=o.sec[k]} if(o.seg){for(const k in o.seg)p.branch.segments[k]=o.seg[k]}
 if(o.leaves)p.leaves.count=o.leaves; if(o.size)p.leaves.size=o.size; if(o.ch)for(const k in o.ch)p.branch.children[k]=o.ch[k]; t.generate();
 const g=m=>{const a=m.geometry;const f=(x)=>Array.from(x.array);return{p:f(a.attributes.position),n:f(a.attributes.normal),u:f(a.attributes.uv),i:f(a.index)}};
 return{b:g(t.branchesMesh),l:g(t.leavesMesh),opt:{leaf:p.leaves.type,bark:p.bark.type,count:p.leaves.count,size:p.leaves.size,ch:p.branch.children,lt:p.leaves.tint}}};
window.names=Object.keys(TreePreset);

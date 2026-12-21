import * as T from 'three'
const v=(...xyz)=>new T.Vector3(...xyz),pi=Math.PI,rad=pi/180,{sin,cos}=Math
// A procedural atlas in arbitrary drawing coordinates. +Y cranial, +Z anterior.
// Shape, motion range, opacity and colour encode illustrations, not measured anatomy.
export class Anatomy {
 constructor(canvas){
  const renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true})
  renderer.setClearColor(0x000000,0)
  const scene=this.scene=new T.Scene(),camera=this.camera=new T.OrthographicCamera(-3,3,3,-3,.1,90)
  const add=(parent,obj,x=0,y=0,z=0)=>{obj.position.set(x,y,z);parent.add(obj);return obj}
  const group=(parent,...p)=>add(parent,new T.Group(),...p)
  const mat=(color,opacity=1,shine=42)=>new T.MeshPhongMaterial({color,shininess:shine,transparent:opacity<1,opacity,side:T.DoubleSide,depthWrite:opacity===1,specular:0x456275})
  const bone=mat(0x91bad6,.56),disc=mat(0x8bb8ce,.24), joint=mat(0x72bde8,.26), spine=mat(0x98bbcb,.36)
  const skin=new T.ShaderMaterial({vertexShader:`varying vec3 n; void main(){n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 n;void main(){float k=pow(1.-abs(normalize(n).z),2.);gl_FragColor=vec4(.37,.80,1.,.056+.48*k);}`,transparent:true,depthWrite:false})
  const mesh=(g,geo,m,...p)=>add(g,new T.Mesh(geo,m),...p)
  const sphere=new T.SphereGeometry(1,32,22)
  const oval=(g,m,x,y,z,a,b,c)=>{const o=mesh(g,sphere,m,x,y,z);o.scale.set(a,b,c);return o}
  const tube=(g,m,pts,r,closed=false)=>mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>v(...p)),closed),Math.max(14,5*pts.length),r,9,closed),m)
  const shape=(g,m,f,cols=36,rows=18)=>{
   const geom=new T.BufferGeometry(),pts=[],faces=[]
   for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    pts.push(...f(i/cols,j/rows))
    if(i<cols&&j<rows){const k=j*(cols+1)+i,l=k+cols+1;faces.push(k,l,k+1,l,l+1,k+1)}
   }
   geom.setAttribute('position',new T.Float32BufferAttribute(pts,3));geom.setIndex(faces);geom.computeVertexNormals()
   return mesh(g,geom,m)
  }
  const shell=(g,m,rings)=>shape(g,m,(u,w)=>{
   const i=Math.min(rings.length-2,Math.floor(w*(rings.length-1))),[y,x,z,c]=rings[i].map((a,k)=>a+(rings[i+1][k]-a)*(w*(rings.length-1)-i))
   return [x*cos(2*pi*u),y,c+z*sin(2*pi*u)]
  },42,rings.length-1)
  scene.add(new T.HemisphereLight(0xf1faff,0x345783,1.5))
  add(scene,new T.DirectionalLight(0xb5f6ff,1.8),3,6,5)
  add(scene,new T.DirectionalLight(0x5f96ff,2.1),-4,-1,-3)
  const root=this.root=group(scene),hip=this.hip=group(root),torso=this.torso=group(root,0,.34,-.22)
  const glute=this.glute=mat(0xc3636e,.38),abs=this.abs=mat(0xd58a65,.23)
  const bladder=this.bladder=group(hip),rectum=mat(0xcd8e93,.64),dome=this.dome=group(torso,0,1.38,0)
  const pf=this.floor=group(hip,0,-.39,0),muscle=this.muscle=mat(0x06d3a5,.94),fiber=mat(0x6bffdb,.76),fascia=mat(0x94eaef,.72)
  this.legs=[];this.glutes=[]
  shell(torso,skin,[[-.13,.89,.59,.13],[.49,.85,.56,.16],[.96,.86,.61,.18],[1.58,1,.69,.17],[2.12,1.12,.75,.18],[2.58,1.22,.71,.13],[2.85,1.2,.62,.08],[3.04,.83,.46,.04],[3.22,.35,.35,0],[3.55,.32,.34,0]])
  shell(torso,skin,[[3.32,.12,.2,.28],[3.41,.34,.45,.16],[3.88,.51,.59,.1],[4.26,.51,.57,.04],[4.56,.4,.45,.02],[4.7,.13,.13,0],[4.71,0,0,0]])
  shell(hip,skin,[[-.59,.65,.49,-.03],[-.27,1,.61,-.07],[.32,1.04,.65,-.06],[.88,.88,.55,-.04]])
  // Vertebral bodies, discs, sacrum and the lower ribs.
  for(let i=0;i<16;i++){
   const y=i*.194,z=-.22+.11*sin(i*.4)
   oval(torso,spine,0,y,z,.177,.092,.14)
   oval(torso,disc,0,y+.097,z,.15,.024,.12)
   oval(torso,spine,0,y,z-.125,.055,.055,.105)
  }
  for(let i=0;i<5;i++)oval(hip,bone,0,.46-i*.147,-.53+.034*i,.35-i*.056,.115,.134-i*.014)
  for(let i=0;i<7;i++){
   const y=1.44+i*.185,w=1-.013*(i-2)**2
   for(const s of [-1,1])tube(torso,disc,[[0,y+.22,-.25],[s*w*.64,y+.22,-.26],[s*w*.93,y,.12],[s*w*.73,y-.12,.52],[0,y+.18,.76]],.032)
  }
  shape(dome,mat(0x33cbe7,.67),(u,w)=>[.89*w*cos(2*pi*u),.34*(1-w*w),.16+.57*w*sin(2*pi*u)])
  for(let i=0;i<22;i++){
   const a=i/22*2*pi
   tube(dome,fascia,[0,.5,1].map(r=>[.89*r*cos(a),.34*(1-r*r),.16+.57*r*sin(a)]),.006)
  }
  for(const s of [-1,1]){
   // Ilium flares outward from acetabulum; pelvic rim and obturator foramen.
   const wing=(u,w)=>{const a=(u-.55)*2.4
    return [s*(.66+.43*w-.27*cos(a+1.5)*(0.25+w)-.18*sin(w*pi)-.15*u),.75*w+.12*sin(u*pi)*w-.28*(u-.56)**2,-.29+.41*u+.46*sin(a)*w]}
   shape(hip,bone,wing)
   tube(hip,bone,Array.from({length:13},(_,j)=>wing(j/12,1)),.047)
   tube(hip,bone,[[0,.35,-.47],[s*.46,.24,-.42],[s*.67,-.03,-.14],[s*.49,-.15,.32],[s*.1,-.22,.62],[0,-.22,.62]],.079)
   tube(hip,bone,[[s*.62,-.08,.01],[s*.55,-.46,-.12],[s*.42,-.61,-.03],[s*.2,-.45,.36],[s*.06,-.28,.61]],.086)
   oval(hip,bone,s*.68,-.095,0,.184,.18,.18)
   const butt=oval(hip,glute,s*.46,-.05,-.46,.47,.52,.32);butt.rotation.z=s*-.29;this.glutes.push(butt)
   for(let j=0;j<8;j++){
    const m=j/7
    tube(hip,glute,[[s*(.08+.1*m),.35-.51*m,-.6],[s*.48,.23-.65*m,-.74],[s*.83,-.05-.4*m,-.43]],.024)
   }
   // Paired levator sheets and sloping fibre bundles.
   function sling(u,w){
    const taper=.33+.67*Math.pow(Math.max(0,sin(u*pi)),.67)
    return [s*(.063+.51*w)*taper,.24*w*w+.12*cos(2*pi*u)-.064,-.47+.99*u]
   }
   shape(pf,muscle,sling)
   for(let j=1;j<20;j++)tube(pf,fiber,[0,.24,.52,.8,1].map(w=>sling(j/20,w)),.007)
   const leg=group(root,s*.72,-.11,0),thigh=group(leg),knee=group(thigh,0,-2.08,0)
   this.legs.push({leg,thigh,knee,s})
   tube(thigh,bone,[[0,0,0],[s*.19,-.17,0],[s*.16,-.56,0],[0,-2.02,0]],.11)
   oval(thigh,joint,0,-2,0,.18,.21,.19)
   shell(thigh,skin,[[0,.36,.38,0],[-.42,.45,.47,.025],[-1,.39,.44,.06],[-1.72,.28,.34,.01],[-2.06,.25,.28,0]])
   shell(knee,skin,[[0,.25,.28,0],[-.53,.28,.32,-.08],[-1.56,.15,.17,-.05],[-1.95,.14,.16,0]])
   tube(knee,spine,[[0,0,0],[0,-1.86,0]],.08)
   oval(knee,skin,0,-1.98,.23,.206,.165,.48)
   oval(torso,skin,s*1.27,2.01,.06,.29,.91,.316).rotation.z=s*.13
   oval(torso,skin,s*1.43,.56,.19,.215,.76,.228).rotation.x=-.18
   oval(torso,skin,s*1.44,-.30,.39,.16,.36,.15)
   for(let i=0;i<4;i++)oval(torso,abs,s*.204,.07+i*.36,.733,.196,.185,.057)
  }
  // Anterior bladder, bladder neck, urethra and posterior rectum.
  oval(bladder,mat(0xf2ba58,.86),0,.055,.265,.32,.31,.29)
  tube(hip,mat(0xe6a059,.9),[[0,-.17,.26],[0,-.42,.2],[0,-.59,.3]],.049)
  tube(hip,rectum,[[.12,.95,-.27],[-.11,.56,-.325],[0,.08,-.32],[0,-.33,-.184],[0,-.63,-.26]],.113)
  const male=this.male=group(hip)
  for(const s of [-1,1]){
   oval(male,mat(0xfc9862,.93),s*.255,-.62,.235,.065,.077,.282).rotation.y=-s*.48
   oval(male,mat(0x7bb7fe,.97),s*.058,-.665,.2,.058,.067,.18)
  }
  this.markers={floor:[pf,0,0,.035],bladder:[bladder,0,.06,.36],glutes:[hip,.52,-.11,-.59],dome:[dome,0,.28,.4],rectum:[hip,0,.4,-.33],abs:[torso,.26,.72,.77],bulb:[male,0,-.67,.22],isch:[male,.26,-.62,.23]}
 }
 project(name){
  const [obj,...point]=this.markers[name],q=obj.localToWorld(v(...point)).project(this.camera)
  return [(q.x+1)/2,(1-q.y)/2]
 }
 render({t=0,focus='pelvis',action='target',effort=50,posture='standing',legs=0,pelvis=0,trunk=0,angle,zoom=1,tilt,release=false,breath='natural',contract,center,height}={}){
  const full=focus==='body',lying=['side','supine'].includes(posture),inhale=breath==='hold'?0:breath==='inhale'?1:breath==='exhale'?0:-cos(t*pi/2)*.5+.5
  const q=(contract??(release?Math.max(0,1-(t%3)/1.7):.5-.5*cos(t*2.2)))*effort/100
  const lift=['glutes','brace'].includes(action)?0:q,clench=['glutes','co'].includes(action)?q:0,brace=['brace','co'].includes(action)?q:0
  this.male.visible=focus==='male'
  this.hip.rotation.x=pelvis*rad;this.torso.rotation.x=trunk*rad
  this.floor.position.y=-.39+.20*lift-.05*inhale-.08*brace
  this.floor.scale.x=1-.18*lift;this.bladder.position.y=.095*lift-.05*inhale-.04*brace
  this.glute.opacity=.24+.7*clench;this.abs.opacity=.16+.66*brace
  this.glute.color.setRGB(.68+.31*clench,.15+.09*clench,.21-.13*clench)
  this.muscle.color.setRGB(.02+.94*lift,.64+.22*lift,.54-.46*lift)
  this.dome.position.y=1.38-.24*inhale
  this.glutes.forEach((o,i)=>o.position.x=(i?1:-1)*(.46-.065*clench))
  for(const {leg,thigh,knee,s} of this.legs){
   leg.rotation.y=s*legs*.5*rad
   thigh.rotation.order='ZXY';thigh.rotation.x=posture==='seated'?-pi/2:posture==='squat'?-pi/4:0
   thigh.rotation.z=s*(posture==='seated'?0:legs*.5*rad)
   knee.rotation.x=posture==='seated'?pi/2:posture==='squat'?pi*.5:0
  }
  this.root.rotation.set(lying&&posture==='supine'?-pi/2:0,0,posture==='side'?-pi/2:0)
  const y=center??(focus==='breath'?.99:full?(lying?0:posture==='seated'?1.2:.35):focus==='male'?-.3:.045)
  const a=angle??(focus==='breath'?.55:full?.78:.35+.45*sin(t*.45)),e=tilt??(focus==='male'?-.76:full?.06:.175)
  const cam=this.camera,canvas=this.renderer.domElement,aspect=canvas.width/canvas.height,h=(height??(full?(lying?Math.max(4,10.5/aspect):10):focus==='breath'?4.3:focus==='male'?2.75:2.68))/zoom
  cam.position.set(17*sin(a)*cos(e),y+17*sin(e),17*cos(a)*cos(e));cam.lookAt(0,y,0)
  cam.left=-h/2*aspect;cam.right=h/2*aspect;cam.top=h/2;cam.bottom=-h/2;cam.updateProjectionMatrix()
  this.renderer.render(this.scene,cam)
 }
 dispose(){
  this.scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});this.renderer.dispose()
 }
}

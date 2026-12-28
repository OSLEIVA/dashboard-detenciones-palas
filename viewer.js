/* Native WebGL 2.0 viewer. Optimized glTF subset exported specifically for this project.
   V7: geometría autorizada, materiales neutros sin texturas identificables. */
(() => {
"use strict";
const V=(x=0,y=0,z=0)=>[x,y,z], add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mulv=(a,k)=>a.map(x=>x*k), dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0), norm=a=>{const n=Math.hypot(...a)||1;return mulv(a,1/n)}, cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], clamp=(a,l,h)=>Math.max(l,Math.min(h,a));
function matmul(a,b){const c=new Float32Array(16);for(let j=0;j<4;j++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)c[4*j+i]+=a[4*k+i]*b[4*j+k];return c;}
function lookAt(eye,target){const z=norm(sub(eye,target)),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);}
function perspective(fovy,aspect,near,far){const f=1/Math.tan(fovy/2),r=1/(near-far);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*r,-1,0,0,2*far*near*r,0]);}
function project(m,p){const q=[...p,1];const c=[0,0,0,0];for(let i=0;i<4;i++)for(let k=0;k<4;k++)c[i]+=m[4*k+i]*q[k];return c[3]>0?{x:50*(c[0]/c[3]+1),y:50*(1-c[1]/c[3]),visible:Math.abs(c[0]/c[3])<.98&&Math.abs(c[1]/c[3])<.98}:null;}
function parseGLB(buffer){const d=new DataView(buffer);if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==buffer.byteLength)throw Error("GLB incompatible o incompleto");let at=12,doc,bin,binOffset;while(at+8<=buffer.byteLength){const n=d.getUint32(at,true),t=d.getUint32(at+4,true);at+=8;if(at+n>buffer.byteLength)throw Error("Chunk GLB incompleto");if(t===0x4e4f534a)doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,at,n)));else if(t===0x004e4942){bin=new Uint8Array(buffer,at,n);binOffset=at;}at+=n;}if(!doc||!bin)throw Error("GLB sin geometría");return {doc,bin,buffer,binOffset};}
const VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec2 uv;
uniform mat4 uVP;
out vec3 vP;out vec3 vN;out vec2 vUV;
void main(){vP=p;vN=n;vUV=uv;gl_Position=uVP*vec4(p,1.0);}`;
const FS=`#version 300 es
precision highp float;
in vec3 vP;in vec3 vN;in vec2 vUV;
uniform vec4 uColor;uniform sampler2D uTex;uniform bool uTextured;
uniform bool uPicking;uniform vec3 uPick;uniform bool uHighlight;
uniform vec3 uEye;uniform float uOpacity;uniform float uRough;
out vec4 frag;
void main(){
 if(uPicking){frag=vec4(uPick,1.);return;}
 vec4 base=uColor;
 if(uTextured)base*=texture(uTex,vUV);
 if(base.a<0.08)discard;
 vec3 normal=normalize(vN);if(!gl_FrontFacing)normal=-normal;
 vec3 key=normalize(vec3(.55,.95,.45)), fill=normalize(vec3(-.9,.35,-.4));
 vec3 light=vec3(.51,.54,.58)+vec3(.75,.72,.66)*max(dot(normal,key),0.)+vec3(.23,.30,.38)*max(dot(normal,fill),0.);
 vec3 c=base.rgb*light;
 vec3 H=normalize(key+normalize(uEye-vP));
 c+=vec3(.15)*pow(max(dot(normal,H),0.),mix(48.,8.,uRough))*(1.-uRough*.65);
 if(uHighlight)c=mix(c,vec3(.13,.73,.98),.26)+vec3(.01,.055,.065);
 frag=vec4(clamp(c,0.,1.),base.a*uOpacity);
}`;
const ZONE=["none","propel-left","propel-right","chassis","front","shell","house"];
const MARKERS=[
 {id:"propel-l",label:"Propel I",p:[5.5,2.2,-1.5],zone:"propel-left"},
 {id:"propel-r",label:"Propel D",p:[-5.5,2.2,-1.5],zone:"propel-right"},
 {id:"swing-l",label:"Swing",p:[0,4.8,1],zone:"house"},
 {id:"hoist",label:"Hoist / sala",p:[3.9,10.2,-4.5],zone:"house"},
 {id:"crowd",label:"Crowd",p:[1.5,10.7,6.0],zone:"house"},
 {id:"chopper-1",label:"Choppers",p:[-4.6,10.1,-3.6],zone:"house"},
 {id:"admission-room",label:"Admisión",p:[0,9.6,-7.8],zone:"shell"},
 {id:"structure",label:"Estructuras",p:[.2,17.7,15.5],zone:"front"},
];
class Viewer {
 constructor(canvas, overlay, opts={}){
  this.canvas=canvas;this.overlay=overlay;this.opts=opts;this.gl=canvas.getContext("webgl2",{antialias:true,alpha:true,preserveDrawingBuffer:false,powerPreference:"high-performance"});
  if(!this.gl)throw Error("Este navegador no ofrece WebGL 2.0");
  this.objects=[];this.textures=[];this.target=[0,8.2,4.0];this.yaw=.95;this.pitch=.30;this.dist=50;this.zone=null;this.selectedId="propel-l";this.hidden=false;this.markersVisible=true;this.pointers=new Map();this.ready=false;this.scheduled=false;this.lastAspect=0;this.bounds=null;
  const gl=this.gl;const shader=(type,src)=>{let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,VS));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,FS));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));this.program=p;
  this.u=Object.fromEntries(["uVP","uColor","uTex","uTextured","uPicking","uPick","uHighlight","uEye","uOpacity","uRough"].map(n=>[n,gl.getUniformLocation(p,n)]));
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  this.white=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.white);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  this.installControls();this.buildMarkers();this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(canvas.parentElement);
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();this.ready=false;this.opts.onError?.("El contexto 3D se perdió. Recarga la página o usa la vista estática.");});
 }
 async load(source){
  this.opts.onProgress?.("Cargando geometría 3D…");
  let buffer;
  if(source instanceof ArrayBuffer)buffer=source;
  else if(source instanceof Blob)buffer=await source.arrayBuffer();
  else {const res=await fetch(source);if(!res.ok)throw Error("No se pudo leer el modelo ("+res.status+")");buffer=await res.arrayBuffer();}
  const {doc,buffer:buf,binOffset,bin}=parseGLB(buffer);if(!doc.asset?.generator?.includes("Semáforo de Palas"))throw Error("Selecciona el GLB optimizado (pala-495hr.glb) incluido en el paquete.");const gl=this.gl;
  this.opts.onProgress?.("Preparando materiales y texturas…");
  if(this.objects.length){for(const o of this.objects){gl.deleteVertexArray(o.vao);o.buffers.forEach(b=>gl.deleteBuffer(b));}this.objects=[];}
  this.textures.forEach(t=>gl.deleteTexture(t));this.textures=[];
  const imgCache=new Map, view=(id)=>{const v=doc.bufferViews[id];return new Uint8Array(buf,binOffset+(v.byteOffset||0),v.byteLength)};
  async function bitmap(im){if(im.bufferView===undefined)throw Error("Textura externa no incluida");const blob=new Blob([view(im.bufferView)],{type:im.mimeType});if(typeof createImageBitmap==="function"){try{return await createImageBitmap(blob);}catch(_){}}
   const url=URL.createObjectURL(blob);try{const img=new Image();img.src=url;await img.decode();return img;}finally{URL.revokeObjectURL(url);}
  }
  for(let i=0;i<(doc.textures||[]).length;i++){
   const def=doc.textures[i];let img=imgCache.get(def.source);if(!img){img=await bitmap(doc.images[def.source]);imgCache.set(def.source,img);}
   const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
   const s=doc.samplers?.[def.sampler]||{};gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,s.wrapS||gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,s.wrapT||gl.REPEAT);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
   this.textures.push(t);
  }
  for(const im of imgCache.values())if(im.close)im.close();
  const comp={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array},sizes={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
  function access(id){const a=doc.accessors[id],v=doc.bufferViews[a.bufferView],Type=comp[a.componentType];if(!Type||v.byteStride)throw Error("Accesor no soportado para el GLB optimizado");return {a,arr:new Type(buf,binOffset+(v.byteOffset||0)+(a.byteOffset||0),a.count*sizes[a.type])};}
  for(const node of doc.nodes){
   if(node.mesh===undefined)continue; const m=doc.meshes[node.mesh];
   for(const pr of m.primitives){
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);let buffers=[];
    for(const [loc,key,sz] of [[0,"POSITION",3],[1,"NORMAL",3],[2,"TEXCOORD_0",2]]){
     if(pr.attributes[key]===undefined){gl.disableVertexAttribArray(loc);continue;}
     let b=gl.createBuffer();buffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,access(pr.attributes[key]).arr,gl.STATIC_DRAW);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,sz,gl.FLOAT,false,0,0);
    }
    const idx=access(pr.indices);let ib=gl.createBuffer();buffers.push(ib);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx.arr,gl.STATIC_DRAW);
    const material=doc.materials?.[pr.material]?.pbrMetallicRoughness||{};
    let zone=node.extras?.zone||"house";this.objects.push({vao,buffers,zone,count:idx.a.count,indexType:idx.a.componentType,color:material.baseColorFactor||[1,1,1,1],rough:material.roughnessFactor??.65,tex:this.textures[material.baseColorTexture?.index]||null});
   }
  }
  gl.bindVertexArray(null);
  let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const mesh of doc.meshes)for(const pr of mesh.primitives){const a=doc.accessors[pr.attributes.POSITION];if(a.min&&a.max){for(let k=0;k<3;k++){min[k]=Math.min(min[k],a.min[k]);max[k]=Math.max(max[k],a.max[k]);}}}
  if(min.every(Number.isFinite)&&max.every(Number.isFinite))this.bounds={min,max};
  this.ready=true;this.resize();this.reset();this.opts.onReady?.(this.objects.length);
 }
 buildMarkers(){this.overlay.innerHTML="";this.markers=MARKERS.map(m=>{let el=document.createElement("button");el.type="button";el.className="hotspot";el.hidden=true;el.title=m.label+" · marcador referencial";el.setAttribute("aria-label","Seleccionar "+m.label+" (ubicación referencial)");el.innerHTML='<span class="hotspot-dot"></span><span>'+m.label+'</span>';el.addEventListener("click",e=>{e.stopPropagation();this.opts.onSelect?.(m.id);});this.overlay.appendChild(el);return {...m,el};});}
 updateMarkers(statusFor){for(const m of this.markers){m.el.dataset.state=statusFor?.(m.id)||"gray";m.el.classList.toggle("selected",m.id===this.selectedId);}}
 setSelected(id,zone){this.selectedId=id;this.zone=zone;for(const m of this.markers)m.el.classList.toggle("selected",m.id===id);this.request();}
 setInterior(v){this.hidden=!!v;this.request();}
 setMarkers(v){this.markersVisible=v;this.request();}
 fitDistance(aspect){
  if(!this.bounds)return 55/Math.min(1,aspect);
  const z=[Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),Math.cos(this.yaw)*Math.cos(this.pitch)],r=norm(cross([0,1,0],z)),u=cross(z,r),t=Math.tan(.76/2)*.88;
  let d=0;const {min,max}=this.bounds;
  for(const x of [min[0],max[0]])for(const y of [min[1],max[1]])for(const p of [min[2],max[2]]){const v=sub([x,y,p],this.target);d=Math.max(d,dot(z,v)+Math.abs(dot(r,v))/(t*Math.max(.12,aspect)),dot(z,v)+Math.abs(dot(u,v))/t);}
  return Math.max(24,d);
 }
 reset(){this.target=this.bounds?this.bounds.min.map((v,k)=>(v+this.bounds.max[k])/2):[0,8.2,4.0];this.yaw=.95;this.pitch=.30;this.lastAspect=this.canvas.clientWidth/Math.max(1,this.canvas.clientHeight)||1;this.dist=this.fitDistance(this.lastAspect);this.request();}
 zoom(f){this.dist=clamp(this.dist*f,16,220);this.request();}
 rotate(y){this.yaw+=y;this.request();}
 focus(zone){
  const centers={"propel-left":[3.6,2,-1],"propel-right":[-3.6,2,-1],chassis:[0,3,0],front:[0,9,12],house:[0,7,-2],shell:[0,7,-3]};
  this.target=centers[zone]||[0,8.2,4];this.dist=zone==="front"?39:31;if(zone==="propel-left")this.yaw=.9;if(zone==="propel-right")this.yaw=-.9;this.request();
 }
 installControls(){
  const c=this.canvas;
  c.addEventListener("contextmenu",e=>e.preventDefault());
  c.addEventListener("pointerdown",e=>{if(!this.ready)return;c.setPointerCapture(e.pointerId);this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,panning:e.button===2||e.shiftKey,moved:false});});
  c.addEventListener("pointermove",e=>{
   let p=this.pointers.get(e.pointerId);if(!p)return;
   const nx=e.clientX,ny=e.clientY,dx=nx-p.x,dy=ny-p.y;
   if(this.pointers.size>=2){const q=[...this.pointers.entries()].find(([id])=>id!==e.pointerId)?.[1];if(q){const from=Math.hypot(p.x-q.x,p.y-q.y),to=Math.hypot(nx-q.x,ny-q.y);if(from>5&&to>5)this.dist=clamp(this.dist*from/to,16,220);const scale=this.dist*.0009,right=norm(cross(sub(this.eye||[30,20,30],this.target),[0,1,0]));this.target=add(this.target,add(mulv(right,dx*scale),[0,dy*scale,0]));q.moved=true;p.moved=true;}}
   else if(p.panning){const scale=this.dist*.0018,right=norm(cross(sub(this.eye||[30,20,30],this.target),[0,1,0]));this.target=add(this.target,add(mulv(right,dx*scale),[0,dy*scale,0]));}
   else {this.yaw-=dx*.008;this.pitch=clamp(this.pitch+dy*.007,-.10,1.43);}
   if(Math.hypot(nx-p.startX,ny-p.startY)>5)p.moved=true;p.x=nx;p.y=ny;this.request();
  });
  const end=e=>{const p=this.pointers.get(e.pointerId);if(p&&!p.moved&&this.pointers.size===1&&e.button===0&&e.type==="pointerup")this.pick(e.clientX,e.clientY);this.pointers.delete(e.pointerId);};
  c.addEventListener("pointerup",end);c.addEventListener("pointercancel",end);
  c.addEventListener("wheel",e=>{if(!this.ready)return;e.preventDefault();this.zoom(Math.exp(clamp(e.deltaY,-110,110)*.003));},{passive:false});
  c.addEventListener("keydown",e=>{if(!this.ready)return;const keys={ArrowLeft:()=>this.rotate(.17),ArrowRight:()=>this.rotate(-.17),ArrowUp:()=>{this.pitch=clamp(this.pitch+.11,-.1,1.43);this.request()},ArrowDown:()=>{this.pitch=clamp(this.pitch-.11,-.1,1.43);this.request()},"+":()=>this.zoom(.88),"-":()=>this.zoom(1.13),"0":()=>this.reset()};if(keys[e.key]){e.preventDefault();keys[e.key]();}});
 }
 resize(){const rect=this.canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,rect.width<650?1.3:1.6);const w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));const aspect=rect.width/Math.max(1,rect.height);if(rect.width>1&&rect.height>1&&this.ready&&this.lastAspect&&Math.abs(aspect-this.lastAspect)>.03){const oldFit=this.fitDistance(this.lastAspect),newFit=this.fitDistance(aspect);this.dist=clamp(this.dist*newFit/oldFit,16,220);}if(rect.width>1&&rect.height>1)this.lastAspect=aspect;
 if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;this.destroyPick();}this.request();}
 request(){if(this.scheduled)return;this.scheduled=true;requestAnimationFrame(()=>{this.scheduled=false;this.draw(false);});}
 calcCamera(){const d=this.dist,c=Math.cos(this.pitch);this.eye=add(this.target,[Math.sin(this.yaw)*d*c,Math.sin(this.pitch)*d,Math.cos(this.yaw)*d*c]);return matmul(perspective(.76,this.canvas.width/this.canvas.height,.1,450),lookAt(this.eye,this.target));}
 draw(picking=false){
  if(!this.ready)return;const g=this.gl,u=this.u;this.vp=this.calcCamera();
  g.viewport(0,0,this.canvas.width,this.canvas.height);g.clearColor(0,0,0,picking?1:0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.useProgram(this.program);g.uniformMatrix4fv(u.uVP,false,this.vp);g.uniform3fv(u.uEye,this.eye);g.uniform1i(u.uTex,0);g.uniform1i(u.uPicking,picking?1:0);g.activeTexture(g.TEXTURE0);
  g.disable(g.BLEND);g.depthMask(true);
  for(const o of this.objects){if(this.hidden&&o.zone==="shell")continue;
   g.bindVertexArray(o.vao);g.uniform4fv(u.uColor,o.color);g.uniform1i(u.uTextured,o.tex?1:0);g.bindTexture(g.TEXTURE_2D,o.tex||this.white);
   g.uniform1i(u.uHighlight,(!picking&&this.zone===o.zone)?1:0);g.uniform1f(u.uOpacity,1);g.uniform1f(u.uRough,o.rough);
   g.uniform3f(u.uPick,ZONE.indexOf(o.zone)/255,0,0);g.drawElements(g.TRIANGLES,o.count,o.indexType,0);
  }
  g.bindVertexArray(null);
  if(!picking){for(const m of this.markers){const p=project(this.vp,m.p);m.el.hidden=!this.markersVisible||!p?.visible;if(!m.el.hidden){m.el.style.left=p.x+"%";m.el.style.top=p.y+"%";}}}
 }
 destroyPick(){if(!this.pickF)return;const g=this.gl;g.deleteFramebuffer(this.pickF);g.deleteTexture(this.pickT);g.deleteRenderbuffer(this.pickD);this.pickF=null;}
 pick(x,y){const g=this.gl,rect=this.canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
   if(!this.pickF){this.pickF=g.createFramebuffer();this.pickT=g.createTexture();g.bindTexture(g.TEXTURE_2D,this.pickT);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,this.canvas.width,this.canvas.height,0,g.RGBA,g.UNSIGNED_BYTE,null);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);this.pickD=g.createRenderbuffer();g.bindRenderbuffer(g.RENDERBUFFER,this.pickD);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT16,this.canvas.width,this.canvas.height);g.bindFramebuffer(g.FRAMEBUFFER,this.pickF);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,this.pickT,0);g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,this.pickD);
   if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE){g.bindFramebuffer(g.FRAMEBUFFER,null);this.destroyPick();return;}}
   g.bindFramebuffer(g.FRAMEBUFFER,this.pickF);g.disable(g.DITHER);this.draw(true);let pix=new Uint8Array(4);g.readPixels(clamp(Math.floor((x-rect.left)/rect.width*this.canvas.width),0,this.canvas.width-1),clamp(Math.floor((rect.bottom-y)/rect.height*this.canvas.height),0,this.canvas.height-1),1,1,g.RGBA,g.UNSIGNED_BYTE,pix);g.bindFramebuffer(g.FRAMEBUFFER,null);g.enable(g.DITHER);this.request();if(pix[0]>0&&ZONE[pix[0]])this.opts.onZone?.(ZONE[pix[0]]);
 }
}
window.SPViewer={Viewer,parseGLB,project,lookAt,perspective,matmul,VS,FS};
})();

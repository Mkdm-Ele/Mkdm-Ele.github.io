import * as THREE from 'three';

// Dimensions are local to each head, in metres. Use depth-tested luminous
// surfaces so the LEDs disappear behind the casing as the camera orbits.
function addStrip(parent,points,radius,closed){
 const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),closed);
 for(const [size,color,opacity] of [[3.6,0x005aff,.15],[1.85,0x008aff,.44],[1,0x64e3ff,1]]){
  const material=new THREE.MeshBasicMaterial({color,toneMapped:false,transparent:opacity<1,opacity,
   blending:opacity<1?THREE.AdditiveBlending:THREE.NormalBlending,depthWrite:opacity===1});
  const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,closed?64:12,radius*size,8,closed),material);
  mesh.userData.indicator=true;
  parent.add(mesh);
 }
}

export function addG1Lights(head){
 // The blue perimeter narrows towards the chin. The upper strip sits
 // inside that perimeter, below the helmet lip.
 const half=[[.072,0,.486],[.071,.028,.485],[.067,.043,.480],
  [.061,.048,.469],[.057,.047,.448],[.056,.041,.423],
  [.055,.031,.404],[.055,.017,.394],[.055,0,.391]];
 // Fill the inset up to the luminous edge, including the curved cheeks.
 const profile=new THREE.CatmullRomCurve3(half.map(p=>new THREE.Vector3(...p))).getPoints(32);
 const points=[],indices=[];
 profile.forEach(({x,y,z},i)=>{
  for(let j=0;j<=16;j++){
   const u=j/8-1;
   points.push(x-.001+.007*(1-u*u)*y/.048,u*y,z);
   const k=i*17+j;
   if(i&&j)indices.push(k-18,k-1,k,k-18,k,k-17);
  }
 });
 const panel=new THREE.BufferGeometry();
 panel.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
 panel.setIndex(indices);
 panel.computeVertexNormals();
 head.add(new THREE.Mesh(panel,new THREE.MeshStandardMaterial({
  color:0x0c1523,metalness:.31,roughness:.29,side:THREE.DoubleSide
 })));
 addStrip(head,[...half,...half.slice(1,-1).reverse().map(([x,y,z])=>[x,-y,z])],.00185,true);
 addStrip(head,[[.066,-.033,.467],[.069,0,.467],[.066,.033,.467]],.0041,false);
}

export function addGo2Light(base){
 // Round status lens below the front camera, above the rotating lidar.
 const lamp=new THREE.Mesh(new THREE.PlaneGeometry(.036,.036),new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,toneMapped:false,
  vertexShader:`
   varying vec2 point;
   void main(){
    point=uv-.5;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }
  `,
  fragmentShader:`
   varying vec2 point;
   void main(){
    float r=length(point);
    float aa=max(.018,fwidth(r)*.55);
    float core=1.-smoothstep(.245-aa,.245+aa,r);
    float halo=1.-smoothstep(.22,.50,r);
    vec3 color=mix(vec3(.01,.95,.44),vec3(.72,1.,.88),1.-smoothstep(.08,.24,r));
    gl_FragColor=vec4(color,max(core,halo*.54));
   }
  `
 }));
 lamp.rotation.y=Math.PI/2;
 lamp.position.set(.329,0,.006);
 lamp.userData.indicator=true;
 base.add(lamp);
}

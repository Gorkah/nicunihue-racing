import * as T from '../../lib/three.module.js'
import { Geo, Kit, hex, canvas, rng, noise, NOISE, NOCHE } from './util.js'

// UV en metros. Las ventanas se alinean por planta, incluso en los tramos en pendiente.
// bay = (ancho, alto, tipo): 0 hormigón, 1 vidrio y metal, 2 ladrillo, 3 casa, 4 nave
// 5 chapa grecada horizontal con ventanas altas, 6 panel blanco con ranuras, 7 celosía vertical fina, 8 sillería con arcos
export function facade() {
  const mat = new T.MeshStandardMaterial({vertexColors:true, roughness:.85, envMapIntensity:.9})
  mat.onBeforeCompile = shader => {
    noise(shader); shader.uniforms.noche = NOCHE
    shader.vertexShader = 'attribute vec3 bay; varying vec3 vBay,vW; varying vec2 vMeters;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBay=bay; vMeters=uv; vW=position;')
    shader.fragmentShader = `varying vec3 vBay,vW; varying vec2 vMeters; uniform float noche; float pane=0.,metal=0.; vec3 luzV=vec3(0.);
${NOISE}
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
// habitación simulada detrás del cristal: suelo, techo con luminarias, paredes y fondo
vec3 room(vec2 q,vec2 size,float rnd){
  vec3 dx=dFdx(vW),dy=dFdy(vW),N=normalize(cross(dx,dy)),t=normalize(cross(vec3(0.,1.,0.),N));
  float sg=sign(dot(vec2(dFdx(vMeters.x),dFdy(vMeters.x)),vec2(dot(dx,t),dot(dy,t))));
  vec3 v=normalize(vW-cameraPosition);if(dot(v,N)>0.)N=-N;vec3 d=vec3(dot(v,t)*sg,v.y,max(.02,-dot(v,N)));
  float D=3.5+rnd*3.;vec3 k=vec3(((d.x>0.?size.x:0.)-q.x)/d.x,((d.y>0.?size.y:0.)-q.y)/d.y,D/d.z);float m=min(k.x,min(k.y,k.z));vec3 p=vec3(q,0.)+d*m;
  vec3 wall=mix(vec3(.30,.28,.24),vec3(.22,.25,.27),rnd),c=wall*(.75+.25*step(.9,p.y));
  if(m==k.y){c=d.y>0.?vec3(.32)+step(abs(fract(p.x/1.8)-.5),.12)*step(abs(fract(p.z/1.6)-.5),.3)*vec3(1.1,1.08,.98)*step(.35,rnd):vec3(.13,.10,.08);}
  else if(m==k.z)c*=.8+.5*step(.5,h1(floor(p.xy*vec2(1.3,.9))+rnd*9.))*step(p.y,2.);
  return c*exp(-p.z*.32)*.55;}
` +
      shader.fragmentShader.replace('#include <map_fragment>', `
      {
        float w=vBay.x, h=vBay.y; int kind=int(vBay.z+.5); int va=int(fract(vBay.z+.02)*10.);
        float u=vMeters.x, v=vMeters.y, FH=3.55;
        float aa=clamp(fwidth(u)+fwidth(v),.012,.4), nearF=1.-smoothstep(.03,.14,aa);
        vec3 base=diffuseColor.rgb, wall=base, glassT=vec3(.55,.68,.72);
        float bw=kind==0?(va==3?1.8:3.6):kind==1?1.75:kind==2?3.05:kind==3?3.7:kind==5?1.5:kind==6?1.2:kind==7?2.4:kind==8?3.3:5.;
        bw=w/max(1.,floor(w/bw));
        vec2 id=floor(vec2(u/bw,v/FH)), q=vec2(mod(u,bw),mod(v,FH)); float rnd=h1(id+w*3.7), top=step(h-.45,v);
        // ventana: centro y medio tamaño por tipo
        vec2 c=vec2(bw*.5,1.95), s=vec2(bw*.46,.92);
        if(kind==0&&va==2){c.y=2.02;s=vec2(bw*.5+.2,.82);}
        if(kind==0&&va==3){c.y=1.9;s=vec2(.46,1.12);}
        if(kind==1){c.y=1.78;s=vec2(bw*.485,1.42);}
        if(kind==2){c.y=1.75;s=vec2(.68,.86);if(rnd>.72){c.y=1.42;s=vec2(.86,1.2);}}
        if(kind==3){c.y=1.72;s=vec2(.56,.7);if(id.y<.5&&rnd>.8){c.y=1.2;s=vec2(1.25,1.12);}}
        if(kind==4){c.y=2.75;s=vec2(bw*.42,.34);}
        if(kind==5){c.y=1.75;s=vec2(bw*.40,1.32);}
        if(kind==6){c.y=1.9;s=vec2(.2,1.2);}
        if(kind==7){c.y=1.7;s=vec2(bw*.485,1.25);}
        if(kind==8){c.y=1.75;s=vec2(.6,1.05);}
        // materiales de muro
        float stain=vn(vec2(u*1.3,v*.22))*.6+vn(vec2(u*4.1,v*.5))*.4, grime=vn(vec2(u,v)*.35);
        if(kind==0){
          float jt=max(smoothstep(bw*.5-.022-aa,bw*.5-.008,abs(mod(u+bw*.5,bw)-bw*.5)),smoothstep(FH*.5-.02-aa,FH*.5-.006,abs(mod(v+FH*.5+.32,FH)-FH*.5)));
          float board=smoothstep(.42,.5,abs(fract(v/.14)-.5))*nearF;
          wall*=(.82+.26*grime)*(1.-.07*board)*(1.-.34*jt*nearF);wall*=1.-.24*smoothstep(.45,.85,stain)*(.4+.6*step(q.y,1.05));
          wall*=.95+.1*h1(vec2(id.x,id.y*3.)+5.);
          if(va==1&&abs(q.y-c.y)>s.y+.1&&v>0.){float row=floor(v/.075),mo=min(abs(fract(v/.075)-.5),abs(fract(u/.25+.5*mod(row,2.))-.5));vec3 bk=vec3(.33,.165,.10)*(.8+.35*h1(vec2(floor(u/.25+.5*mod(row,2.)),row)))*(.85+.25*grime);bk=mix(bk,vec3(.36,.31,.26),(1.-smoothstep(.04,.13,mo))*(1.-smoothstep(.012,.07,aa))*.7);wall=bk;}
        } else if(kind==2){
          float row=floor(v/.075),mo=min(abs(fract(v/.075)-.5),abs(fract(u/.25+.5*mod(row,2.))-.5));float bk=h1(vec2(floor(u/.25+.5*mod(row,2.)),row));
          wall*=mix(1.,.80+.36*bk,1.-smoothstep(.02,.1,aa));wall=mix(wall,vec3(.42,.36,.30),(1.-smoothstep(.04,.13,mo))*(1.-smoothstep(.012,.07,aa))*.75);wall*=.88+.2*grime;
          if(q.y>3.27)wall=mix(wall,vec3(.46,.42,.36),.75);
        } else if(kind==3){wall*=(.9+.16*grime)*(1.-.15*smoothstep(.5,.9,stain));if(v<.75)wall=mix(wall,vec3(.26,.21,.17)*(.8+.4*h1(floor(vec2(u,v)/.33))),.8);}
        else if(kind==5){float rib=abs(fract(v/.13)-.5);wall*=mix(1.,.74+.42*smoothstep(.08,.34,rib),1.-smoothstep(.05,.2,aa));wall*=1.-.35*smoothstep(3.4-.03-aa,3.4,mod(u,3.4))*nearF;wall*=.95+.08*grime;metal=.4;}
        else if(kind==6){float jt=max(smoothstep(.5-.012-aa,.5,abs(fract(u/bw)-.5)),smoothstep(FH*.5-.02-aa,FH*.5-.004,abs(mod(v+FH*.5,FH)-FH*.5)));wall*=(.95+.07*grime)*(1.-.34*jt*nearF)*(.97+.05*h1(id*1.7));}
        else if(kind==7){wall*=.95+.07*grime;}
        else if(kind==8){float row=floor(v/.42),off=.5*mod(row,2.),L=.86;vec2 br=vec2(fract(u/L+off),fract(v/.42));float mo=min(min(br.x,1.-br.x)*L,min(br.y,1.-br.y)*.42);
          wall*=.78+.30*h1(vec2(floor(u/L+off),row))+.16*vn(vec2(u,v)*2.6);wall=mix(wall,vec3(.40,.32,.24),(1.-smoothstep(.006,.03,mo))*(1.-smoothstep(.02,.12,aa))*.75);wall*=1.-.25*smoothstep(.5,.85,stain);}
        else if(kind==4){float rib=abs(fract(u/.28)-.5);wall*=mix(1.,.80+.36*smoothstep(.12,.3,rib),nearF);wall*=.93+.12*grime;metal=.35;}
        else {float jt=max(smoothstep(.5-.02-aa,.5,abs(fract(u/(bw*2.))-.5)),0.);wall*=(.94+.1*grime)*(1.-.4*jt);metal=.25;}
        wall*=.62+.38*smoothstep(-.5,1.4,v+.5*vn(vec2(u*.8,2.)));
        wall*=.80+.20*smoothstep(0.,.6,h-v);
        bool win=v>0.&&w>1.55&&v<h-.35&&(kind!=4||v<FH);
        if(kind==0&&w<5.)win=win&&rnd>.4;
        if(kind==5)win=win&&h1(vec2(floor(id.x/3.),id.y)+w)>.34&&mod(id.x,3.)<2.5&&w>4.;
        if(kind==6)win=win&&rnd>.8&&w>4.&&va!=1;
        if(kind==8)win=win&&w>2.4;
        if(kind==3)win=win&&h1(id+w)>.22;
        if(kind==4&&id.y<.5&&h1(vec2(id.x,w))>.72&&w>9.){ // portón
          vec2 d=abs(vec2(q.x-bw*.5,q.y-1.5))-vec2(1.6,1.75);float e=max(d.x,d.y);
          if(e<0.){wall=mix(vec3(.10,.17,.16),vec3(.32,.33,.33),step(.5,rnd))*(.75+.3*smoothstep(.1,.4,abs(fract(q.y/.3)-.5)));win=false;}
          else if(e<.12){wall*=.5;win=false;}
        }
        if(win) {
          vec2 d=abs(q-c)-s; float edge=max(d.x,d.y); if(kind==8&&q.y>c.y+s.y-s.x)edge=length(q-vec2(c.x,c.y+s.y-s.x))-s.x;
          float hole=1.-smoothstep(-aa,aa,edge-.02), inside=1.-smoothstep(-aa,aa,edge+.05);
          float parts=kind==0?(va==3?1.:floor(s.x*2./1.15+.5)):kind==1||kind==5||kind==6||kind==7?1.:2.;float mx=abs(fract((q.x-c.x+s.x)/(2.*s.x)*parts+.5)-.5)*2.*s.x/parts;
          float mul=smoothstep(.022-aa*.6,.034+aa,mx); if(kind==1)mul*=smoothstep(.02-aa*.6,.035+aa,abs(q.y-.95));
          float dropB=kind==2||kind==3?.15+rnd*rnd*1.3:rnd>.62?.25+(rnd-.62)*3.4:0.;float blind=smoothstep(c.y+s.y-dropB*s.y-aa,c.y+s.y-dropB*s.y+aa,q.y)*step(.01,dropB);
          vec3 r=aa<.2?room(vec2(q.x,q.y),vec2(bw,3.2),rnd):vec3(.06);vec3 glass=mix(vec3(.020,.030,.036),r,mix(.75,0.,smoothstep(.06,.2,aa)))*glassT;
          if(kind==1&&q.y<.9)glass=vec3(.05,.07,.08);
          // el cielo reflejado, con cada hoja ligeramente desalineada
          vec3 Vv=normalize(vW-cameraPosition),Nn=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(Vv,Nn)>0.)Nn=-Nn;vec3 Rr=reflect(Vv,Nn);float up=Rr.y+(h1(id*3.1+floor((q.x-c.x+s.x)/(2.*s.x)*parts))-.5)*.10;
          float fr=.13+.87*pow(1.-max(0.,-dot(Vv,Nn)),5.);vec3 skyc=mix(vec3(.10,.12,.09),mix(vec3(.62,.68,.72),vec3(.24,.38,.58),smoothstep(.1,.7,up))*(.8+.5*vn(Rr.xz*3./max(.15,abs(up))+4.)),smoothstep(-.03,.07,up));glass=glass*(1.-fr)+skyc*fr*(kind==1?1.7:1.35);
          // sombra que arrojan dintel y jamba al estar la ventana retranqueada
          float sh=smoothstep(0.,kind==0?.38:.2,c.y+s.y-q.y)*(.75+.25*smoothstep(0.,.18,q.x-c.x+s.x));glass*=.6+.4*sh;
          vec3 slat=(kind==2?vec3(.44,.40,.33):kind==3?mix(vec3(.10,.16,.11),vec3(.25,.15,.09),step(.5,h1(vec2(w,h)))):vec3(.50,.50,.47))*(.82+.22*smoothstep(.2,.45,abs(fract(q.y/.05)-.5))*nearF)*(.6+.4*sh);
          glass=mix(glass,slat,blind);
          vec3 frame=kind==1||kind>4&&kind<8?vec3(.12,.13,.14):kind==8?vec3(.15,.10,.07):kind==0?mix(vec3(.10,.105,.11),vec3(.36,.37,.37),step(.5,h1(vec2(h,w)))):kind==2?vec3(.33,.31,.27):vec3(.45,.43,.38);
          if(kind==3&&id.y>.5){float sx=abs(q.x-c.x)-s.x;if(sx>.03&&sx<s.x*.95&&abs(q.y-c.y)<s.y){wall=mix(vec3(.08,.15,.10),vec3(.22,.12,.07),step(.5,h1(vec2(w,h))))*(.75+.35*smoothstep(.2,.45,abs(fract(q.y/.09)-.5))*nearF);}}
          if(kind==8&&edge>0.&&edge<.24)wall=vec3(.60,.50,.38)*(.85+.2*grime);
          if(edge>0.&&edge<.4&&q.y<c.y-s.y&&q.y>c.y-s.y-.09)wall*=1.18; // alféizar
          pane=inside*mul*(1.-blind);
          if(noche>.5){ // salas encendidas: aulas de luz blanca, viviendas cálidas; con la persiana echada solo se cuela un poco
            float hab=h1(floor(vec2(id.x/(kind==1||kind==5?4.:kind==0?2.:1.),id.y))*1.7+w*.37+vBay.y),enc=step(kind==2||kind==3?.56:kind==4?.9:.70,hab);
            vec3 tono=kind==2||kind==3||kind==8?mix(vec3(1.,.60,.27),vec3(1.,.76,.48),fract(hab*31.)):mix(vec3(1.,.86,.64),vec3(.82,.92,1.),step(.6,fract(hab*17.)));
            luzV=tono*enc*inside*mul*mix((aa<.2?mix(dot(r,vec3(.333))*5.2,.62,smoothstep(.06,.2,aa)):.62)*(.7+.6*fract(hab*7.)),.16,blind);}
          wall=mix(wall,frame*(.7+.3*sh),hole);wall=mix(wall,glass,inside*mul);metal*=1.-hole;
        }
        if(kind==7&&v>0.&&v<h){float sl=mix(smoothstep(.20,.27,abs(fract(u/.34)-.5)),.45,smoothstep(.05,.2,aa));wall=mix(wall,base*(.93+.07*step(.5,fract(u/.34))),sl);pane*=1.-sl;metal*=1.-sl;}
        diffuseColor.rgb=wall;
      }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(metal>0.?.5:.9,.07,pane);').replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(metal,.0,pane);').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=luzV;')
  }
  mat.customProgramCacheKey=()=>'fachada'
  return mat
}
// Cubierta de teja árabe: uv en metros, v en la pendiente
export function tiles() {
  const mat = new T.MeshStandardMaterial({vertexColors:true, roughness:.9, side:T.DoubleSide})
  mat.onBeforeCompile = s => {
    s.vertexShader='varying vec2 vT;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvT=uv;')
    s.fragmentShader='varying vec2 vT;float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}\n'+s.fragmentShader.replace('#include <map_fragment>',`{float px=fwidth(vT.x)+fwidth(vT.y),n=1.-smoothstep(.04,.22,px);vec2 t=vT/vec2(.22,.34);float a=.5+.5*cos(t.x*6.283),r=fract(t.y);diffuseColor.rgb*=mix(1.,(.62+.5*a)*(.78+.3*smoothstep(0.,.25,r)),n)*(.82+.36*h1(floor(t))*mix(.4,1.,n));}`)
  }
  mat.customProgramCacheKey=()=>'teja'
  return mat
}

export function campusBuildings(scene, buildings, terrain, obs, road) {
  const walls=facade(), tile=tiles(), equip=new Kit(), rand=rng(5), trim=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.73})
  const cells=new Map(), labels=new Map()
  const stone=hex(0xb9b8ad), graphite=hex(0x41494b)
  for(const [color,height,roof,outline,holes,name,style=0,pitched=0,alt] of buildings) {
    const ring = c => Array.from({length:c.length/2},(_,i)=>new T.Vector2(c[2*i],c[2*i+1]))
    const outer=ring(outline), inner=holes.map(ring), all=[outer,...inner].flat()
    const heights=all.map(v=>terrain.height(v.x,v.y))
    // alt = [cota inferior, cota superior]: cuerpos que vuelan sobre una calle o que se cortaron junto a ella
    const low=alt?alt[0]+1.5:Math.min(...heights), high=Math.max(...heights), flying=alt&&alt[0]>high+1.5
    const base=low-1.5, top=(low+high)*.5+height, cap=alt?alt[1]:Math.max(top,high+2.6)
    const key=Math.floor(outer[0].x/175)+','+Math.floor(outer[0].y/175)
    if(!cells.has(key))cells.set(key,{wall:new Geo(),bits:new Geo(),teja:new Geo(),bay:[]})
    const {wall,bits,bay,teja}=cells.get(key)
    const look=Math.floor(Math.abs(outer[0].x*3+outer[0].y*5))%4, code=style===0?look*.1:style
    const rgb=hex(color), modern=style===1?1:0
    const capColor=hex(roof), floor=cap-height
    const triangles=T.ShapeUtils.triangulateShape(outer,inner)
    const start=bits.p.length/3
    for(const v of all){
      bits.p.push(v.x,cap-.12,v.y)
      bits.n.push(0,1,0); bits.uv.push(0,0); bits.c.push(...capColor)
    }
    for(const [a,b,c] of triangles)bits.i.push(start+a,start+c,start+b)
    if(flying){const k=bits.p.length/3;for(const v of all){bits.p.push(v.x,base,v.y);bits.n.push(0,-1,0);bits.uv.push(0,0);bits.c.push(.3,.3,.29)}for(const [a,b,c] of triangles)bits.i.push(k+a,k+b,k+c)}
    const mid=road.project(outer[0].x,outer[0].y).d
    if(pitched)gable(teja,wall,bay,outer,cap,rgb,hex(roof),style)
    else if(mid<330&&style!==3)rooftop(equip,outer,triangles,all,cap,rand,style,height)
    for(const loop of [outer,...inner])for(let i=0;i<loop.length;i++) {
      const a=loop[i], b=loop[(i+1)%loop.length], w=a.distanceTo(b)
      if(w<.02)continue
      const x=(a.x+b.x)/2,z=(a.y+b.y)/2, dx=(b.x-a.x)/w,dz=(b.y-a.y)/w
      const m=new T.Matrix4().makeRotationY(Math.atan2(-dz,dx)).setPosition(x,0,z)
      const box=(u,y,v,l,h,d,col)=>bits.box(m.clone().multiply(new T.Matrix4().makeTranslation(u,y,-v)),l,h,d,col)
      wall.quad([b.x,base,b.y],[a.x,base,a.y],[a.x,cap,a.y],[b.x,cap,b.y],rgb,[w,base-floor,0,base-floor,0,height,w,height])
      for(let k=0;k<4;k++)bay.push(w,height,code)
      const p=road.project(x,z)
      if(p.d<42+w/2)obs.seg(a.x,a.y,b.x,b.y,base,cap,{kind:'wall',soft:2,mu:.55})
      if(w<3 || p.d>135 || loop!==outer)continue
      if(!pitched)box(0,cap+.12,.06,w,style===3?.16:.42,.36,style===0||style===2?stone:graphite)
      // relieve real: cornisas de planta, parasoles y montantes que dan sombra a las ventanas
      if(w>5 && height>6 && style<3) {
        for(let y=floor+3.33;y<cap-.6;y+=3.55)box(0,y,code===0||style===0&&look===2?.32:.1,w,style===0&&look!==3?.34:.16,code===0||style===0&&look===2?.72:.3,modern?graphite:stone)
        if(style===0 && look<2 && p.d<95) {
          const n=Math.max(1,Math.floor(w/3.6)), bw=w/n, y0=Math.max(floor,low)
          for(let k=0;k<=n;k++)box(-w/2+k*bw,(y0+cap)/2,.24,.26,cap-y0,.5,stone)
        }
        if(style===2 && p.d<110 && w>7) {
          const n=Math.max(1,Math.floor(w/3.05)), bw=w/n
          for(let f=1;f*3.55<height-1;f++)for(let k=0;k<n;k++)if((k*7+f*3+Math.round(w))%4===0) {
            const X=-w/2+(k+.5)*bw,Y=floor+f*3.55
            box(X,Y+.02,.6,2.3,.16,1.2,stone);box(X,Y+1.02,1.17,2.3,.05,.05,graphite)
            for(let e=0;e<=10;e++)box(X-1.12+e*.224,Y+.55,1.17,.025,.95,.025,graphite)
          }
        }
      }
      if(p.d<70 && w>6 && style<4)box(w/2-.35,(low+cap)/2,.09,.11,cap-low,.13,graphite)
      const facing=((road.x[p.i]-x)*dz-(road.z[p.i]-z)*dx)/p.d
      if(alt || w<8 || facing<.35 || p.d>94 || style===3 || style===4)continue
      const y=terrain.height(x+dz,z-dx)
      if(cap-y<4)continue
      box(0,y+1.15,.09,3.1,2.65,.23,graphite)
      for(const side of [-1,1]) {
        box(side*.73,y+1.23,.22,1.35,2.36,.06,hex(0x345561))
        box(side*1.76,y+1.4,.85,.13,3,.13,graphite)
      }
      box(0,y+2.83,.92,4.25,.25,2.15,stone)
      box(0,y+3.33,.16,4.2,.78,.28,hex(0x007357))
      if(name && (!labels.has(name)||labels.get(name).dist>p.d)) {
        labels.set(name,{x:x+.32*dz,z:z-.32*dx,y:y+3.33,angle:Math.atan2(dz,-dx),dist:p.d})
      }
    }
  }
  equip.done(scene)
  for(const {wall,bits,bay,teja} of cells.values()) {
    if(teja.i.length)teja.mesh(tile,scene)
    const mesh=wall.mesh(walls,scene)
    mesh.geometry.setAttribute('bay',new T.Float32BufferAttribute(bay,3))
    bits.mesh(trim,scene)
  }
  for(const [name,q] of labels) {
    const map=canvas(683,128,c=>{
      c.scale(2/3,2/3)
      c.fillStyle='#007357';c.fillRect(0,0,1024,192)
      c.fillStyle='white';c.font='900 88px Arial';c.fillText('UAB',22,125)
      c.font='bold 62px Arial';c.fillText(name,240,116,764)
    })
    const label=new T.Mesh(new T.PlaneGeometry(4.18,.76),new T.MeshStandardMaterial({map}))
    label.position.set(q.x,q.y,q.z);label.rotation.y=q.angle;scene.add(label)
  }
}

// Tejado a dos aguas sobre el rectángulo que envuelve la planta, con hastiales y alero
function gable(teja,wall,bay,outer,cap,rgb,color,style) {
  let best=0,ang=0
  outer.forEach((a,i)=>{const b=outer[(i+1)%outer.length],l=a.distanceTo(b);if(l>best){best=l;ang=Math.atan2(b.y-a.y,b.x-a.x)}})
  const c=Math.cos(ang),s=Math.sin(ang), L=outer.map(p=>[p.x*c+p.y*s,-p.x*s+p.y*c])
  let u0=Math.min(...L.map(p=>p[0])),u1=Math.max(...L.map(p=>p[0])),v0=Math.min(...L.map(p=>p[1])),v1=Math.max(...L.map(p=>p[1]))
  const swap=v1-v0>u1-u0, W=(swap?u1-u0:v1-v0), n=Math.max(1,Math.round(W/17)), e=.45, col=color.map(v=>Math.min(1,v*1.12))
  const at=(l,t,y)=>{const u=swap?t:l,v=swap?l:t;return[u*c-v*s,y,u*s+v*c]}
  const [l0,l1,t0,t1]=swap?[v0,v1,u0,u1]:[u0,u1,v0,v1]
  for(let k=0;k<n;k++) {
    const a=t0+(t1-t0)*k/n,b=t0+(t1-t0)*(k+1)/n,m=(a+b)/2,rise=(b-a)*(style===3&&W<14?.24:.17), low=cap-e*rise/((b-a)/2)
    const A=k?a:a-e,B=k<n-1?b:b+e,ya=k?cap:low,yb=k<n-1?cap:low,len=Math.hypot(rise,(b-a)/2),top=cap+rise
    const nrm=(p,q,r)=>{const x=new T.Vector3(...q).sub(new T.Vector3(...p)).cross(new T.Vector3(...r).sub(new T.Vector3(...p))).normalize();if(x.y<0)x.negate();return x.toArray()}
    for(const [t,y] of [[A,ya],[B,yb]]) {
      const P=[at(l0-e,t,y),at(l1+e,t,y),at(l1+e,m,top),at(l0-e,m,top)]
      teja.quad(...P,col,[0,0,l1-l0+2*e,0,l1-l0+2*e,len,0,len],nrm(P[0],P[1],P[2]))
    }
    for(const l of [l0,l1]) {
      const P=[at(l,a,cap-.1),at(l,b,cap-.1),at(l,m,top)], q=wall.p.length/3
      const d=at(1,0,0),o=at(0,0,0),g=l===l0?-1:1
      for(const p of P){wall.p.push(...p);wall.n.push((d[0]-o[0])*g,0,(d[2]-o[2])*g);wall.c.push(...rgb);wall.uv.push(.8,-.3);bay.push(1.5,9,3)}
      const v=new T.Vector3(...P[1]).sub(new T.Vector3(...P[0])).cross(new T.Vector3(...P[2]).sub(new T.Vector3(...P[0]))), f=(v.x*(d[0]-o[0])+v.z*(d[2]-o[2]))*g>0
      wall.i.push(q,f?q+1:q+2,f?q+2:q+1)
    }
  }
}

// Maquinaria, lucernarios, casetones y placas solares, alineados con el edificio
function rooftop(k,outer,triangles,all,cap,r,style,height) {
  let best=0,ang=0,area=0
  outer.forEach((a,i)=>{const b=outer[(i+1)%outer.length],l=a.distanceTo(b);area+=a.x*b.y-b.x*a.y;if(l>best){best=l;ang=Math.atan2(b.y-a.y,b.x-a.x)}})
  area=Math.abs(area)/2
  if(area<140)return
  const inside=(x,z,g)=>{let ok=true;for(const [dx,dz] of [[g,g],[-g,g],[g,-g],[-g,-g]]){let c=false;for(let i=0,j=outer.length-1;i<outer.length;j=i++){const a=outer[i],b=outer[j];if((a.y>z+dz)!==(b.y>z+dz)&&x+dx<(b.x-a.x)*(z+dz-a.y)/(b.y-a.y)+a.x)c=!c}ok&&=c}return ok}
  const pick=()=>{const t=triangles[Math.floor(r()*triangles.length)],a=Math.sqrt(r()),b=r(),[A,B,C]=t.map(i=>all[i]);return[A.x*(1-a)+B.x*a*(1-b)+C.x*a*b,A.y*(1-a)+B.y*a*(1-b)+C.y*a*b]}
  const grey=hex(0x9ba1a3),light=hex(0xc8cbc9),dark=hex(0x25292c),panel=hex(0x0e1a30),yaw=-ang
  const solar=area>420&&r()<.34
  for(let i=0,n=Math.min(26,Math.round(area/(solar?75:130)));i<n;i++) {
    const [x,z]=pick(); if(!inside(x,z,solar?3.2:1.8))continue
    k.at(x,cap,z,yaw)
    if(solar&&i%5) { for(let j=0;j<3;j++){k.bx(0,.42,(j-1)*1.9,5.2,.05,1.15,panel,.12,.3,0,-.42);k.bx(0,.44,(j-1)*1.9,5.26,.02,1.2,grey,.4,.7,0,-.42);for(const e of [-2.2,2.2])k.bx(e,.22,(j-1)*1.9-.4,.05,.45,.05,grey,.5,.6)} continue }
    const t=r()
    if(t<.42){k.bx(0,.62,0,1.9,1.05,1.05,light,.5,.3);k.disc([-.45,1.16,0],'y',.36,dark,.7);k.disc([.45,1.16,0],'y',.36,dark,.7);k.bx(0,.06,0,2.1,.12,1.2,dark,.8)}
    else if(t<.62){k.bx(0,.3,0,1.6,.5,1.6,light,.6);k.bx(0,.6,0,1.4,.14,1.4,hex(0xd6dee0),.15,.1)}
    else if(t<.8){k.rod([0,0,0],[0,1.5,0],.14,grey,.4,.7,8);k.rod([0,1.5,0],[0,1.62,0],.24,grey,.4,.7,8);k.bx(1.4,.25,0,2.6,.36,.36,grey,.4,.6)}
    else if(area>500&&height>7){k.bx(0,1.3,0,4.2,2.6,3.2,hex(0xaaa69b),.9);k.bx(0,2.68,0,4.5,.16,3.5,grey,.8);k.bx(1.2,1.05,1.62,.95,2.05,.05,dark,.6)}
  }
}

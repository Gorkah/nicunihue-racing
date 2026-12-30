import * as T from '../../lib/three.module.js'
import { NOCHE } from './util.js'
// Cúpula con nubes procedurales; el HDR queda para iluminación y reflejos
export function skyDome(scene, sunDir) {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { sun: { value: sunDir }, time: { value: 0 }, haze: { value: new T.Color(0.62, 0.71, 0.82) }, zen: { value: new T.Color(0.105, 0.235, 0.52) }, gain: { value: 1.35 }, disk: { value: 1 }, noche: NOCHE },
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 sun,haze,zen;uniform float time,gain,disk,noche;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=mat2(1.62,1.18,-1.18,1.62)*p+3.1;a*=.5;}return s;}
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
// noche: resplandor de Barcelona al sureste, estrellas, luna con sus mares y nubes apenas alumbradas
vec3 cielo(vec3 v){float y=max(v.y,0.),mu=max(dot(v,sun),0.);vec3 c=mix(haze,zen,1.-exp(-y*4.2));float bcn=max(0.,dot(normalize(v.xz+1e-4),normalize(vec2(.72,.69))));c+=vec3(.17,.088,.040)*exp(-y*6.5)*(.22+.78*bcn*bcn*bcn);
vec3 p=v*150.,i=floor(p);float r=h3(i);vec3 o=fract(p)-.5-(vec3(h3(i+3.),h3(i+7.),h3(i+11.))-.5)*.6;float est=smoothstep(.985,1.,r)*exp(-dot(o,o)*70.)*(.55+.45*sin(time*60.*(.5+r)+r*900.));vec3 st=mix(vec3(1.,.85,.7),vec3(.75,.86,1.),h3(i+5.))*est*2.4*smoothstep(.04,.3,y);
vec3 a=normalize(cross(sun,vec3(0.,1.,0.))),b=cross(a,sun);vec2 m=vec2(dot(v,a),dot(v,b))/.021;float R=length(m),disc=smoothstep(1.03,.96,R)*step(0.,dot(v,sun));vec3 luna=vec3(1.,.97,.9)*(.72+.5*n(m*1.7+4.)-.42*smoothstep(.45,.7,n(m*1.3+11.)))*(1.-.25*R*R)*2.3;st*=1.-disc;
float den=0.;if(v.y>.012){vec2 q=v.xz/(v.y+.09)*1.15+time*.004;vec2 w=vec2(fbm(q*.9+7.),fbm(q*.9+19.));den=smoothstep(.50,.78,fbm(q*1.3+w*.9))*smoothstep(.01,.16,v.y);}
c+=st*(1.-den);c+=luna*disc*disk*(1.-den*.75);c+=vec3(.55,.66,.95)*(pow(mu,700.)*.22+pow(mu,60.)*.055+pow(mu,8.)*.018);c=mix(c,vec3(.030,.036,.055)+vec3(.10,.052,.024)*exp(-y*3.)*(.25+.75*bcn)+vec3(.30,.36,.50)*pow(mu,18.)*.55,den*.8);return c;}
void main(){vec3 v=normalize(d);if(noche>.5){gl_FragColor=vec4(cielo(v)*gain,1.);return;}float y=max(v.y,0.);float mu=max(dot(v,sun),0.);
vec3 c=mix(haze,zen,1.-exp(-y*3.1));c+=vec3(1.,.82,.55)*(pow(mu,8.)*.10+pow(mu,90.)*.35);c+=vec3(1.,.93,.8)*smoothstep(.99965,.9998,mu)*38.*disk;
if(v.y>.012){vec2 q=v.xz/(v.y+.09)*1.15+time*.004;vec2 w=vec2(fbm(q*.9+7.),fbm(q*.9+19.));float k=fbm(q*1.3+w*.9);float den=smoothstep(.47,.74,k);float lit=clamp((k-fbm(q*1.3+w*.9+sun.xz*.16))*3.4+.62,0.,1.);
vec3 cl=mix(vec3(.50,.55,.63),vec3(1.12,1.07,1.),lit)+pow(mu,14.)*.6*(1.-den);float ci=smoothstep(.45,.85,fbm(q*vec2(.35,1.7)+31.))*.35;c=mix(c,vec3(.95,.97,1.),ci*smoothstep(.02,.2,v.y));c=mix(c,cl,den*smoothstep(.01,.16,v.y)*.93);}
c=mix(c,haze,smoothstep(.09,.0,v.y)*.8);gl_FragColor=vec4(c*gain,1.);}` })
  const s = new T.Mesh(new T.SphereGeometry(1, 48, 24), m); s.frustumCulled = false; s.renderOrder = 10; scene.add(s); scene.background = null; return m
}

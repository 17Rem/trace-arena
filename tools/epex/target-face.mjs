// Values are shared with the head shader. Every expression is drawn in
// local sphere coordinates, so only the front can ever show a face.
export const faceNames=['idle','run','aim','fire']
export function facePose(o,recent){
  if(recent || o.trigger)return 3
  if(o.aiming)return 2
  if(o.sprint || o.sliding || o.speed>5.65)return 1
  return 0
}
export const strokes=/* glsl */`
  varying vec3 localFace;
  uniform float expression;
  float pen(vec2 p,vec2 a,vec2 b) {
    vec2 d=b-a;
    return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));
  }
  vec3 expressionColor(vec3 paint) {
    vec2 p=localFace.xy;
    float aa=max(.008,.55*max(fwidth(p.x),fwidth(p.y)));
    if(localFace.z>-.30 || aa>.24)return paint;
    vec2 e=vec2(abs(p.x),p.y);
    float eye,lip;
    // A bent two-stroke nose, left clear of both the eyes and mouth.
    float nose=min(pen(p,vec2(-.014,.052),vec2(.048,-.080)),
                   pen(p,vec2(.048,-.080),vec2(-.035,-.092)))-.029;
    if(expression<.5){
      eye=pen(e,vec2(.317,.135),vec2(.317,.29))-.067;
      float x=min(.27,e.x);
      lip=length(vec2(e.x-x,p.y+.355-1.43*x*x))-.041;
    }else if(expression<1.5){
      eye=pen(e,vec2(.195,.154),vec2(.44,.285))-.048;
      lip=abs(length(vec2(p.x*.84,p.y+.316))-.117)-.041;
    }else if(expression<2.5){
      eye=p.x>0.?pen(e,vec2(.172,.176),vec2(.449,.168))-.046:
                 pen(e,vec2(.305,.112),vec2(.305,.215))-.06;
      eye=min(eye,pen(e,vec2(.161,.26),vec2(.449,.39))-.038);
      lip=pen(p,vec2(-.18,-.321),vec2(.178,-.306))-.039;
    }else{
      eye=min(pen(e,vec2(.184,.19),vec2(.446,.37)),
              pen(e,vec2(.184,.19),vec2(.423,.084)))-.046;
      float x=min(.193,e.x);
      lip=length(vec2(e.x-x,p.y+.314+1.25*x*x))-.081;
    }
    float stroke=1.-smoothstep(-aa,aa,min(eye,min(lip,nose)));
    float contrast=dot(ink,vec3(.2126,.7152,.0722));
    vec3 line=contrast<.13?vec3(.91,.96,1.):vec3(.009,.012,.026);
    return mix(paint,line,stroke*(1.-smoothstep(.106,.232,aa)));
  }
`

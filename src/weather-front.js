// 地表、镜头、角色和音频只读同一条天气带。时间来自模拟时钟，暂停时不会继续飘动。
const limit = n=>Math.max(0,Math.min(1,n));
const smooth = n=>{const v=limit(n);return v*v*(3-2*v);};
export function weatherFront(x,y,t,mode) {
  if(mode==='clear')return 0;
  const phase=t*.049-x*.00079+y*.00061;
  const v=.4+.39*Math.sin(phase)+.17*Math.sin(phase*1.85+x*.00047+1.1);
  return mode==='rain' ? .65+.32*limit(v):smooth((v-.09)/.82);
}
export const frontShader=`float rainFront(vec2 p,float t,float mode) {
  float phase=t*.049-p.x*.00079+p.y*.00061;
  float v=.4+.39*sin(phase)+.17*sin(phase*1.85+p.x*.00047+1.1);
  return mode<-.5?0.0:mode>.5 ? .65+.32*clamp(v,0.,1.):smoothstep(.09,.91,v);
}`;
export function localWeather(map,x,y,time,surface) {
  const strength=map.future?0:weatherFront(x,y,time,map.weatherMode);
  const wind=(.37+.29*strength)*Math.sin(time*.074+y*.00071)+.19*Math.sin(time*.23+x*.001);
  const snow=surface?.snow??(map.climate==='cold'?1:0);
  const snowfall=strength*snow, rain=strength*(1-snow)*(1-(surface?.desert??0))*.84;
  const label=snowfall>.57?'风雪':snowfall>.16?'落雪':rain>.61?'阵雨':rain>.14?'小雨':strength>.22?'多云':'晴';
  return {strength,rain,snowfall,wind,label};
}

// 雨雪按远近三层批量画到已有叠加画布，固定上限，使用深度差与重力表现速度差。
export function drawFront(view,ctx) {
  const a=view.weather;
  if(!a||a.rain+a.snowfall<.055||view.game.map.future)return;
  const {width:w,height:h}=view.viewport, t=view.game.time;
  const snow=a.snowfall>a.rain, intensity=snow?a.snowfall:a.rain;
  const count=Math.min(view.mobileBudget?90:260,Math.ceil((w*h/5000+35)*intensity*(view.field?1.3:.86)));
  const drift=(snow?28:59)*t-92*Math.cos(t*.074+view.center.y*.00071);
  const mod=(v,n)=>v-Math.floor(v/n)*n;
  ctx.save();
  for(let layer=0;layer<3;layer++){
    const z=.76+layer*.37, length=z*(view.field?18:10);
    ctx.lineWidth=z*.85;ctx.globalAlpha=(.13+.06*layer)*(snow?1.8:1);
    ctx.fillStyle='#f4faff';ctx.strokeStyle='#aedcf3';ctx.beginPath();
    for(let i=layer;i<count;i+=3){
      const x=mod(i*517.291+drift*z+Math.sin(t*1.12+i)*6,w+46)-23;
      const y=mod(i*193.763+t*z*((snow?30:394)+i%13),h+50)-25;
      if(snow){ctx.moveTo(x+z,y);ctx.arc(x,y,z,0,Math.PI*2);}
      else{ctx.moveTo(x,y);ctx.lineTo(x+length*(.12+a.wind*.31),y+length);}
    }
    if(snow)ctx.fill();else ctx.stroke();
  }
  ctx.restore();
}

// 船舶的横摇和纵摇按船艏方向投影，转弯、海况和船型只影响姿态，吃水仍使用海面高度。
export function vesselMotion(wave,heading,turn,speed,weather,heavy=false) {
  const c=Math.cos(heading),s=Math.sin(heading);
  const response=(heavy ? .56:.81)*(1+(weather?.strength||0)*.37);
  return {
    roll:Math.max(-.11,Math.min(.11,(c*wave.roll-s*wave.pitch)*response+Math.sin(turn)*speed*.046)),
    pitch:Math.max(-.09,Math.min(.09,(s*wave.roll+c*wave.pitch)*response+speed*.006))
  };
}

export function wetGroundMotion(motion,weather,heading,dt){
  const wet=(weather?.rain||0)+.7*(weather?.snowfall||0);
  const gust=weather?.wind||0, mix=1-Math.exp(-dt*5);
  const lean=wet*(.023+Math.max(0,-gust*Math.cos(heading))*.09);
  motion.lean=(motion.lean||0)+(lean-(motion.lean||0))*mix;
  motion.stepLift=(motion.stepLift||0)+(wet*.036-(motion.stepLift||0))*mix;
}

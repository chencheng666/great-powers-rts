import { TOOLS, atCell, writable, cell, point } from './workshop.js';

const paths=[
  '<path d="M-42 32L-11-38 6-8 18-22 42 32Z" fill="#9aa9a1" stroke="#465654" stroke-width="5"/><path d="M-11-38L6-8 18-22 42 32 10 27Z" fill="#677776"/><path d="M-20-17L-11-38 2-15 -8-20Z" fill="#f2f5ed"/>',
  '<g fill="none" stroke="#f7d69b" stroke-width="12"><path d="M-36 0V-30H0M0 30H36V0"/><path d="M-20 14L-9 4 2 13 19-7" stroke-width="7"/></g>',
  '<path fill="#49af9a" stroke="#bcffe3" stroke-width="5" d="M-29-28H29V28H-29Z"/><path stroke="#e4ffdf" stroke-width="10" d="M0 18V-18M-18 0H18"/>',
  '<path fill="#263f46" stroke="#a0e2ef" stroke-width="5" d="M-31-30H31V30H-31Z"/><path fill="#c4f5f2" d="M11-26L-20 5H1L-12 26 22-4H3Z"/>',
  '<circle r="47" stroke="#f3b95c" stroke-width="5" fill="#3c3726"/><path fill="#f4ca74" d="M-20 25V-27L26-11 -11 1V25Z"/>',
  '<path d="M0-35C4-20 25-4 25 11A25 25 0 1 1-25 11C-25-4-4-20 0-35Z" fill="#f2d479" stroke="#433a24" stroke-width="4"/>',
  '', '<g fill="none" stroke="#f8c8a5" stroke-width="9"><path d="M-32 10L4-30 31-5 0 26H-17ZM-3 27H38"/></g>'
];
paths[6]=paths[5];
export const toolIcon=t=>`<svg aria-hidden="true" viewBox="-50 -50 100 100">${paths[t]}</svg>`;
const bases=[[205,720,120],[335,825,80],[320,595,80],[195,875,76],[460,705,98]];
const fills=[['#1a3e3c','#2f5550'],['#4e6773','#647d86'],['#584539','#635247']];
export function boardSVG(w,editing=false){
  const [base,flat]=fills[w.theme];
  let tiles='';
  for(let y=1;y<=11;y++)for(let x=1;x<=19;x++){
    const id=cell(x,y),p=point(id),kind=atCell(w,id);
    if(kind===undefined&&!editing)continue;
    tiles+=`<g transform="translate(${p.x} ${p.y})">
      ${editing?`<rect x="-54" y="-58" width="108" height="116" fill="${writable(id)?'#e4fbff08':'#06141e66'}" stroke="#e2faff23" stroke-width="2"/>`:''}
      ${kind===undefined?'':paths[kind]}
      ${editing&&writable(id)?`<rect x="-56" y="-60" width="112" height="120" class="work-hit" data-slot="${id}"><title>第 ${x} 列，第 ${y} 行${kind===undefined?'':' · '+TOOLS[kind]}</title></rect>`:''}
    </g>`;
  }
  const ridges=[[103,134,38],[1920,60,86],[454,1450,171],[2170,1195,265],[1150,460,112]];
  const terrain=ridges.map(([x,y,turn],r)=>`<g transform="translate(${x} ${y}) rotate(${turn})">
    ${Array.from({length:8},(_,i)=>{
      const scale=.55+i*.21;
      return `<path transform="scale(${scale})" d="M-200-40C-134-100-15-79 66-160S263-85 238 65Q219 110 136 117T-130 140C-229 100-300 40-200-40Z" fill="${flat}" fill-opacity="${r===4?.06:.13}" stroke="#daf6f3" stroke-opacity=".13" stroke-width="2"/>`;
    }).join('')}
  </g>`).join('');
  return `<svg viewBox="0 0 2240 1440" role="img" aria-label="作战区，左侧我方基地，右侧对手基地">
    <rect width="2240" height="1440" fill="${base}"/>${terrain}
    <path d="M0 720H2240" stroke="#12262c88" stroke-width="48"/><path d="M0 720H2240" stroke-width="5" stroke="#e0d9b272" stroke-dasharray="27 29"/>
    ${tiles}
    ${['#87fff3','#ffb38f'].map((c,i)=>`<g fill="${c}" transform="translate(${i*2240} ${i*1440}) scale(${i?-1:1})">
        ${bases.map(([x,y,s])=>`<rect x="${x-s/2}" y="${y-s/2}" width="${s}" height="${s}" rx="8" stroke="#081b2a" stroke-width="7"/>`).join('')}
        <path d="M172 730L205 690 238 730M181 744L205 718 229 744" stroke="#132730" stroke-width="10" fill="none"/><circle cx="205" cy="720" r="104" fill="none" stroke="${c}" stroke-width="6"/>
      </g>`).join('')}
    <g fill="#bef9f4" font-size="52" font-weight="bold" text-anchor="middle">
      <text x="200" y="484">我方</text><text x="2035" y="1010" fill="#ffd0b1">对手</text>
    </g>
    ${editing?'<rect id="work-cursor" x="-50" y="-50" width="100" height="100" rx="5" stroke="#fff" stroke-width="6" fill="none" pointer-events="none"/>':''}
  </svg>`;
}

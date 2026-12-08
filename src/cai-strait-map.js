import { CAI_ACCESS_ACROSS, CAI_QUAY_DEPTH, caiReclaimedCoast, harborXY } from './cai-harbor-layout.js';
const rect = (x1, y1, x2, y2) => ({ x1, y1, x2, y2 });

export function caiStraitMap() {
  const width = 5120, height = 3840;
  // 海岸、山脊与地名为战棋地图原创布局，比例使用游戏世界单位。
  const harbors = [
    { owner: 0, berthCount: 6, x: 1705, y: 1600, angle: 0, approach: { x: 1980, y: 1600 } },
    { owner: 1, berthCount: 6, x: 3340, y: 2090, angle: Math.PI, approach: { x: 3040, y: 2090 } }
  ];
  const ridges = [
    rect(340, 570, 1090, 1110), rect(610, 2680, 1320, 3310),
    rect(4240, 920, 4650, 1760), rect(4210, 1860, 4640, 2630),
    rect(4010, 2730, 4390, 3040)
  ];
  return {
    name: '潮汐海峡 · CAI 专属', sector: '玩家共创 · 海峡与群岛',
    fixedScale: true, singleplayerOnly: true, combinedArms: true, naval: true, startingLanding: true,
    world: { width, height, cell: 40, fog: 80 },
    startingCredits: 3400, ore: [], bridges: [],
    islandObjective: {
      name: '收复台岛', success: '台岛已收复', hold: 30,
      beacons: ['cai-tide', 'cai-east-north', 'cai-east']
    },
    water: rect(0, 0, width, height),
    islands: [
      { name: '西岸陆地', points: [[0,0],[1780,0],[1970,330],[1810,610],[1900,870],[1660,1080],
        ...caiReclaimedCoast(harbors[0]),[1780,2380],
        [1620,2590],[1660,2770],[1510,2960],[1630,3220],[1540,3440],[1730,3700],[1780,height],[0,height]] },
      { name: '台岛', points: [[4210,260],[4470,360],[4750,670],[4820,1040],[4930,1270],[4830,1630],
        [4780,2050],[4640,2450],[4580,2690],[4430,2930],[4250,3110],[4100,3420],[3900,3530],
        [3760,3310],[3770,3030],[3600,2830],...caiReclaimedCoast(harbors[1]),[3540,1220],[3660,960],[3860,790],[3910,540]] },
      { name: '潮心岛', points: [[2390,1700],[2570,1640],[2730,1740],[2780,1940],[2730,2160],
        [2600,2260],[2380,2210],[2280,2050],[2270,1870]] },
      { name: '北弧列岛', points: [[2440,510],[2580,460],[2730,510],[2780,620],[2710,743],[2530,770],[2410,660]] },
      { name: '北弧东礁', points: [[2920,750],[3040,700],[3130,790],[3060,890],[2910,870]] },
      { name: '南岬岩岛', points: [[2290,2910],[2430,2850],[2530,3000],[2480,3140],[2300,3180],[2190,3060]] }
    ],
    spawns: [{ x: 820, y: 1670, angle: 0 }, { x: 4050, y: 2170, angle: Math.PI }],
    ridges, barriers: ridges, noBuild: ridges,
    harbors,
    dockZones: harbors.map(({ x, y, owner }) => ({ ...rect(x - 58, y - 80, x + 58, y + 80), owner })),
    seaEntries: [{ x: 2150, y: 3710 }, { x: 3150, y: 3700 }],
    beaches: [rect(1640, 2080, 1990, 2340), rect(3040, 2240, 3540, 2490),
      rect(2070, 1810, 2460, 2110), rect(2620, 1800, 3000, 2120)],
    landingApproaches: [{ x: 1940, y: 2210 }, { x: 3100, y: 2340 }],
    navalObjectives: [{ x: 2140, y: 2460 }, { x: 2960, y: 1530 }],
    scouts: [{ x: 1390, y: 2260 }, { x: 3720, y: 2520 }],
    roads: [
      [[610,1810],[965,1860],[1410,1740],harborXY(harbors[0],-145,CAI_ACCESS_ACROSS),harborXY(harbors[0],CAI_QUAY_DEPTH,CAI_ACCESS_ACROSS)],
      [[1410,1740],[1470,2230],[1370,2520]],
      [harborXY(harbors[1],CAI_QUAY_DEPTH,CAI_ACCESS_ACROSS),harborXY(harbors[1],-145,CAI_ACCESS_ACROSS),[3650,2100],[3900,2040],[4050,2010]],
      [[3650,2100],[3720,2520],[3800,2750]],
      [[2330,1980],[2480,1960],[2720,1930]]
    ],
    beacons: [
      { id: 'cai-west', name: '浅湾信标', x: 1400, y: 2230 },
      { id: 'cai-tide', name: '潮心岛 · CAI 信标', x: 2510, y: 1960 },
      { id: 'cai-east-north', name: '台岛北部信标', x: 3700, y: 1440 },
      { id: 'cai-east', name: '台岛南部信标', x: 3720, y: 2520 }
    ],
    oil: [{ id: 'cai-oil-west', x: 1280, y: 1240 }, { id: 'cai-oil-east', x: 3910, y: 1730 }],
    resources: [
      { id: 'cai-west-cache', type: 'cache', x: 1220, y: 2070 },
      { id: 'cai-east-cache', type: 'cache', x: 3910, y: 2420 },
      { id: 'cai-island-depot', type: 'depot', x: 2490, y: 2110 }
    ]
  };
}

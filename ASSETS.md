# 素材来源与授权范围

本项目是原创、非官方的即时战略试玩游戏，不隶属于《红色警戒》的权利人，也不是官方续作。红色警戒名称及相关商标的权利归其各自权利人；本项目不授予这些商标、官方游戏素材或配音的使用权。

## 项目素材

社区模型接入优先遵循 [2.0 社区资产复用清单](docs/2.0社区资产复用清单-20261022.md)。2026-10-22 已接入下列第一批开放资产；它们不属于下方原创 MIT 素材范围。完整署名及修改说明见 [THIRD-PARTY-ASSETS.txt](THIRD-PARTY-ASSETS.txt)，该文件随离线包分发。

| 开放资产 | 原作者与来源 | 许可与实际用途 |
| --- | --- | --- |
| Abrams tank | Sketlux、yd；https://opengameart.org/content/abrams-tank | CC0；西陆普通坦克，独立炮塔、炮管、近远景与共享材质 |
| F-22 Raptor | andertan；https://sketchfab.com/3d-models/lockheed-martin-f-22-raptor-7e7b3c372e374dda98e70208d09cfdcf | CC BY 4.0；西陆战机，原 UV 与蒙皮贴图，减面与起落架适配。GLB 由 Airframe Archive 360 公开展示版取得 |
| Overhead Crane | Timothy3D；https://polyhaven.com/a/overhead_crane | CC0；港口两组吊机，减面、PBR材质与既有码头组合 |
| Aerial Grass Rock | Rob Tuytel；https://polyhaven.com/a/aerial_grass_rock | CC0；常规地图1K地表颜色、法线和粗糙度 |
| Concrete Floor Worn 001 | Dimitrios Savva、Rico Cilliers；https://polyhaven.com/a/concrete_floor_worn_001 | CC0；港口混凝土，统一纹理尺度 |

资产实际文件位于 `assets/third-party/`。改动不改变伤害、射程、碰撞、生产及补给规则；其他阵营模型仍使用项目既有资产。源文件缓存不随公开包分发，转换脚本为 `scripts/build-open-assets.py`。

| 素材 | 文件与来源 | 编辑方式 |
| --- | --- | --- |
| 五阵营特色装备（3.1 易读战场） | `src/faction-models.js`；2026-11-06 原创 Three.js 程序化模型，沿用本项目 MIT 许可 | 陆盾防空车、破城火箭车、堡垒重坦、蜂群指挥车、电磁干扰车；无新增外部模型或贴图，保留 `weapon`、`barrel`、`open_asset_muzzle`。模型预算每种少于 4,000 三角面、最多 14 网格；展示图由实际模型渲染，战场图为实机截图 |
| 山海列岛地形与能源设施 | `src/island-map.js`、`src/island-scenery.js` | 原创五岛多边形、三维岸带、太阳能阵列与沙滩标柱；复用本项目已有地表与程序材质，不使用现实岛屿坐标或其他游戏地形网格 |
| 玩家等级徽章 | `assets/player-ranks-v1.png`；2026-10-07 使用内置 `image_gen.imagegen` 生成，1774 × 887、透明 4 × 2 图集 | 八阶原创虚构金属徽章，非现实军衔或国家标识；完整提示词见 `assets/asset-prompts.json`。CSS 按格取图，不修改透明像素；授勋音效由 Web Audio 原创合成，服从静音与音效音量设置 |
| 共创文章配图与短视频 | `docs/wechat-community-20261008/images/`、`videos/实机交火-6秒.mp4` | 14 张桌面实机界面／验收场景、1 张虚构肩章 HTML 设计提案；单机交火按实际模拟录制，视频含原创合成音效与配乐。素材通过 GitHub 固定提交网络地址展示，不包含粉丝私信截图；肩章设计未加入游戏 |
| 玩家反馈版几何与截图 | `src/feedback-models.js`、`docs/wechat-feedback-20261007/images/` | Three.js 原创几何：七类月表飞行器模板、设施防护网；电子压制机基于本项目对地机加装原创吊舱。文章图片均为桌面实机功能验收场景，不是概念图；不使用《真实战争》或《红色警戒》的模型、音乐、警报录音 |
| 5.1 官网 | `assets/official/frontline/` | command 为本项目 battlefield-key-art-v2.png 的 WebP 转码，另三张取自 5.1 实机，含灰谷受控演示。原有模型许可及署名沿用。 |
| 细化地表与首页 | `assets/terrain-material-v3.png`、`battlefield-key-art-v2.png`；2026-10-06 使用内置 image_gen.imagegen 生成 | 完整提示词保存在 `assets/asset-prompts.json`；地表按小尺度重复，首页为原创插画，不是实机截图 |
| 细化三维模型 | `assets/models/realism-library.glb` / `.blend`，`scripts/build_realism_assets.py` | 17 个覆盖模板：五类常规设施、五类月表设施、五阵营坦克、两类飞机；维护走道、采光带、装甲紧固件、观瞄和航空挂架。兵工厂为独立装配模型，其余模板保留旧库 |
| 画面升级实机截图 | `docs/images/visual-*.png` | `scripts/verify-visuals-browser.js` 布置桌面验收场景，分别展示首页、陆地／月表／海战；不是预渲染模型宣传图 |
| 地表、建筑、植被 | `assets/terrain-valley-v2.png`、`buildings-realistic-v2.png`、`foliage-realistic-v2.png`、`armory-v1.png`；使用 AI 图像生成工具制作 | 复现提示词见 `assets/asset-prompts.json`，建筑和植被使用透明图集 |
| 开场画面 | `assets/battlefield-key-art.png`；AI 生成的原创战场插画 | 不代表实际运行画质，游戏截图位于 `docs/images/` |
| 军事模型 | `assets/models/military-library.glb` 与 `modern-library.glb`；本地 Blender 程序化建模 | 包含 `.blend` 源文件及 `scripts/build_*_assets.py` 生成脚本，共 34 类基础模型模板与 9 类现代单位模板 |
| 无人机重制 | `assets/models/drone-library.glb` 与 `.blend`；本地 Blender 程序化建模 | `scripts/build_drone_assets.py` 重制攻击无人机、隐形侦察机和蜂群母机三个已有模板；四／六旋翼保留独立轴心关节，不新增兵种或改变属性 |
| 阵营原型与科幻模型 | `assets/models/equipment-library.glb` 与 `.blend`；本地 Blender 程序化建模 | `scripts/build_equipment_assets.py`，五种坦克、五种火箭炮、十三种科幻设施、三种原创未来单位，共 26 个模板；不是厂商精确模型 |
| 子午环阵地表 | `assets/meridian-regolith-v2.png`；内置 AI 图像生成工具制作的细颗粒俯视月壤纹理，旧 `v1` 保留 | 2026-10-04 更新；完整提示词见 `assets/asset-prompts.json`；道路、掩体、反应堆和基地由程序及三维模型叠加 |

地表、建筑、植被、兵工厂、月壤和徽章的 WebP 文件由同名 PNG 以 `cwebp -q 82` 转换，保留原图和透明通道，用于减少网页首战加载的数据量。
| 配乐 | `assets/audio/frontline-sequence.m4a`；程序编曲、合成的循环配乐《前线序列》 | `scripts/generate-audio.mjs`，约 74 秒，不使用官方游戏音乐 |
| 战场音效 | `src/sound-effects.js` 原创 Web Audio 程序合成，`src/battle-sound.js` 统一单机与联机事件 | 32 类枪炮、导弹、鱼雷、电子武器、命中及损毁短声；8 类合并移动循环；不含第三方武器录音，服从音效音量、静音、暂停和视野过滤 |
| 核威慑防空警报 | `src/nuclear-alarm.js` 原创程序合成的六秒循环机械升降调 | 不使用《红色警戒2》录音或采样；从公开核预警持续至威胁解除，走独立音效通道，服从音效音量、静音与暂停；单机、读档与联网按当前警报状态同步 |
| 中文应答 | `src/audio-data.js` 中 73 条原创台词，包含受袭、潜入／拆弹设施名称、网络与战略威慑预警 | 优先使用设备中文 Speech Synthesis，不分发系统语音录音 |
| 离线兜底播报 | `assets/audio/portable/*.wav` 与 `manifest.json` | `scripts/generate-portable-voices.mjs` 使用 eSpeak NG 1.52.0 合成原创台词；缺少中文音色或播报失败时使用。声音为机械合成，不分发 eSpeak NG 引擎、库、词典或第三方声音模型 |
| 内置女声 | `assets/audio/portable/female-*.wav`，73 条 | 普通话 `cmn+f3` 合成音色，与男声使用同一套原创台词，不是真人配音；无需系统安装女声 |
| 战略装备与威慑特效 | `src/strategic-models.js`、`src/deterrence-models.js`、`src/deterrence-fx.js` | 原创 Three.js 程序模型：独立发射架、反导车、反侦察站、直升机、F-22、任务母机、双开门发射井；有界烟尘和冲击环。不含真实武器精确结构、外部付费模型或官方游戏素材 |
| 常规人物与资源模型 | `src/personnel-models.js` | 原创 Three.js 程序建模：比例重制的突击兵、工程师、黑西装间谍及三类资源实体；按材质合批，双腿保留独立步态，不是现实装备精确复刻 |
| 程序化工艺材质与装备细化 | `src/model-craft.js`、`src/equipment-finishing.js` | 原创代码生成涂层、织物、橡胶的 128×128 颜色／法线／粗糙度贴图；中空曲面履带、分节履带板、轮轴、炮口、喷口与座舱框。保留 UV 并按材质合批，不依赖 AI 工具或外部模型下载 |
| 港口、设施细节与弹坑 | `src/community-visuals.js`、`src/realistic-fx.js` | 原创 Three.js 三维长码头与装卸设备；机场等设施的屋面、格栅、标线合批细节；不规则焦痕和低矮碎石。舰船海军灰材质与陆地迷彩分域，不使用其他游戏模型或贴图 |
| 海空运输模型 | `assets/models/logistics-library.glb` / `.blend` | `scripts/build_logistics_assets.py` 原创建模，登陆舰、轰炸机、运输机；为通用游戏模型，不冒充某现役型号的精密复刻 |
| 后勤与舰队模型 | `assets/models/convoy-library.glb` / `.blend` | `scripts/build_convoy_assets.py` 原创程序建模：后勤中心、补给运输机、集装箱船、052D 简化外形、重制航母，共五个模板；公开外形参考，不含现实参数与厂商网格 |
| 月表机器人模型 | `assets/models/robot-library.glb` / `.blend` | `scripts/build_robot_assets.py` 原创程序建模：月卫、天工、巡星三类机体；封闭机舱、电池背包、机械关节、工具／传感器和双腿步态，不是官方南天门 IP 模型或现实装备复刻 |
| 机器人展示图 | `docs/images/lunar-robot*.png` 与 `robot-*-model.png` | 前者为 `scripts/verify-robots-browser.js` 布置的桌面游戏验收场景；后者由 `scripts/render-robot-models.py` 渲染实际 `.blend` 源模型，不是游戏截图 |
| 游戏截图 | `docs/images/`；本项目浏览器运行截图 | 海军集中展示、密集编队及手机版截图来自渲染验证场景，不是预渲染宣传图 |
| 国庆公众号图文素材 | `docs/wechat-national-day-20261002/images/`；六张桌面实机截图、四张现有模型离线渲染、两张 AI 规划概念图 | 正文逐图标注类别；`生成记录.json` 保存内置图像生成工具模式与完整提示词，`scripts/render-article-models.py` 保留模型渲染流程；概念图不是已实现功能或现实装备精确复刻 |
| 补给运输公众号素材 | `docs/wechat-logistics-20261006/images/`；十张桌面游戏界面截图、三张新增源模型摄影棚渲染 | 功能截图安排验证场景但使用实际战局规则；模型图使用 `scripts/render-logistics-models.py`，不是概念图或游戏截图；文章开头感谢 CAI 试玩反馈 |
| 港口后勤公众号素材 | `docs/wechat-fleet-20261006/images/`；七张桌面功能验收截图、三张源模型摄影棚渲染 | 实机截图由 `scripts/verify-convoy-browser.js` 按实际规则布置；源模型图由 `scripts/render-convoy-models.py` 渲染并明确标注，不冒充实机画面 |

本仓库中由作者提供的代码、文档、模型、图片及程序合成配乐，均在作者可授予的权利范围内按根目录 MIT 许可提供。AI 生成图片的可保护性、独占性及第三方权利不作保证；商业使用者应独立核验素材与品牌使用风险。第三方依赖不因本项目许可证而改变其原有许可。

## 不纳入公开分发的录音

早期本地版本用 macOS `say` 生成过中文录音。Apple 的系统语音许可包含公开分享及再分发限制，因此这些录音被 `.gitignore` 排除，公开仓库和公开试玩包不包含它们。旧本地 ZIP 仍可能包含录音，不应作为开源版上传或转发。

参考：[Apple macOS 软件许可协议，第 2.F 节](https://www.apple.com/legal/sla/docs/macOSSequoia.pdf)。具体设备应核对适用版本及所用语音服务的条款。`generate-audio.mjs` 默认只重新生成配乐，`--personal-voices` 仅用于受许可约束的本地个人试验。

## 第三方

eSpeak NG 是生成声音的构建工具，不是随游戏分发的运行依赖。使用其内置普通话音色生成原创台词，不采用许可不明确的第三方神经声音模型。生成器许可与输出的区别参考 [eSpeak 官方许可说明](https://espeak.sourceforge.net/license.html)；将来替换音色或分发引擎前需重新核对许可。

Three.js、PathFinding.js、ws 使用 MIT 许可；heap.js 保留 PSF 许可文本；Lucide 使用 ISC 许可，部分继承自 Feather 的图标另有 MIT 声明。原始授权文本见 `THIRD-PARTY-NOTICES.txt`。开发工具及其他间接依赖的许可应同时查看其各自 npm 包；本文件不是对所有未来依赖的授权保证。

## 2026-10-12 官网候选素材

`public/official/assets/battle.jpg`、`lobby.jpg` 来自本项目 0.9.1 HTTPS 原生实机截图，`ocean.png` 来自本项目海战实机截图。`battle-6s.mp4` 复用已登记的 `docs/wechat-community-20261008/videos/实机交火-6秒.mp4`，长度六秒，单机真实交火，默认静音、由访客主动播放；未导入第三方音频。

`wechat-official.jpg` 是账号所有者授权后，在数字机器莱西奥官方公众号账号设置下载的关注二维码（430×430 JPEG），不是登录二维码。仅用于关注本账号，不附带后台登录地址或令牌。六域示意图由 CSS 绘制并明确标注规划示意，非实机截图。

## 2026-10-22 群岛官网素材

`public/official/assets/v130-islands.png` 复用本次“列岛守望”的实际登陆截图 `docs/2.0-islandwatch-20261022/03-unloaded.png`，不是概念图；官网原有图鉴与视频保留相应来源标注。上述截图拍摄早于本次开放资产接入。

## 2026-10-26 海陆空背景剪辑

`assets/videos/battle-montage-20261026.mp4`、对应 JPG 封面及 `public/official/assets/` 同名副本由本项目当前游戏引擎受控场景录制：陆军合成编队、远洋舰队交火和海空交战。场景揭开迷雾并集中部署编队，非真人完整对局录像。原始场景沿用本文及 THIRD-PARTY-ASSETS.txt 中模型、材质的授权与署名。剪辑静音、12秒、1280×720，1.1倍播放，未添加第三方影视或音乐；支持暂停、减少动态效果和静态封面回退。

灰谷入门的岩石使用 Kenney Nature Kit 2.1 的 `rock_largeA.stl`，CC0 1.0。原始文件位于 `assets/third-party/kenney-rock-largeA.stl`；`src/kenney-rock-geometry.js` 转换坐标并归一化，通过实例化与既有植被共同布景。来源和许可见 `THIRD-PARTY-ASSETS.txt`。

## 2.0.3 战斗配乐

`assets/audio/iron-tide.m4a`为本项目原创程序编曲《钢铁洪流》，132BPM，约58秒。生成器`scripts/generate-battle-music.mjs`；FLAC无损母版与PCM往返校验报告保存在构建目录。游戏分发使用128kbps AAC（有损），不宣称无损。旧《前线序列》仍保留源文件，不再打入新版游戏资源。

## 2.0.3 历史器乐编配（3.0已由下节配器替换）

曲调为皮埃尔·德盖特（Pierre De Geyter，1848–1932）1888 年作品，见 [IMSLP 早期曲谱](https://imslp.org/wiki/L%27Internationale_(De_Geyter,_Pierre)) 与 [ABC 旋律转录](https://abcnotation.com/tunePage?a=trillian.mit.edu%2F~jc%2Fmusic%2Fabc%2Fanthem%2FInternationale%2F0000)。游戏采用自主合成的 108 BPM 器乐编配，文件为 `assets/audio/internationale.m4a`，生成器为 `scripts/generate-internationale.mjs`。配器保留原曲署名，音轨不含歌词、演唱或第三方录音。AAC 用于随包分发，生成器可另存 FLAC。

## 3.0 交响风配器（2026-11-06）

首页《国际歌》使用上述原曲旋律，自行编配为 114 BPM 器乐版本。局内《钢铁洪流》（140 BPM）与《东风浩荡》（148 BPM）为本项目原创战斗曲，与同名的外部音乐录音无关。三曲均不含人声或歌词。

乐谱与生成器为 `scripts/internationale-score.mjs`、`scripts/generate-orchestral-music.mjs`，使用 macOS 系统 MIDI 乐器离线渲染铜管、弦乐、大提琴、定音鼓和军鼓，再归一化与淡入淡出。系统音色库本身不随项目分发。母版保存在构建目录的 FLAC，游戏分发使用约 160 kbps AAC 有损音频。

## 3.1 防空与印章更新（2026-11-09）

`src/air-defense-models.js` 是原创程序化模型：参考用户提供图片中的车载雷达、多轴底盘、圆筒／箱式发射架的通用结构，不使用图片像素、第三方网格、标志和排行榜数据。五阵营防空与反导保留游戏原有数值和关节接口。

`assets/official/official-emblem.svg` 是按用户印章方向重新绘制的矢量字形，单一「国」字，朱砂红印面、白色刻槽与沿外轮廓的白边，画布实际透明，不使用棋盘格背景。32、180像素PNG用于游戏与官网，保留历史文章图片作为版本记录。

三首音轨由上述离线生成器重新编配：《国际歌》116 BPM；原创《钢铁洪流》132 BPM；原创《东风浩荡》138 BPM。新增连续铜管乐句、低音齐奏、弦乐分层与军鼓滚奏，并减轻混响。不使用阅兵录像、商业军乐录音或歌词；原曲署名沿用上节。FLAC为无损母版，网页使用160kbps AAC有损分发，不称为无损压缩。


## 2026-11-10 开源战斗素材

新增 Sketlux / yd 的 CC0 潜艇、Kenney 的 CC0 火焰/烟雾/火星透明粒子；两首CC0社区配乐分别是 Spring Spring 的 War Theme 和 skrjablin 的 The Final Battle。来源、修改、尺寸和SHA256见 `assets/third-party/open-battle-20261110.json` 及 `THIRD-PARTY-ASSETS.txt`。新音乐归一化后采用128kbps AAC有损压缩、流式播放，不宣称无损或实录乐团。现有自有阵营模型及已授权模型仍保留，没有把全库统一替换为同一种外观。

共用模型库移除程序模型的重复几何、焊接顶点，再由Meshoptimizer压缩为 `battle-library-compact.glb`；Three.js自带MIT解码器载入。构建需要设置 `GP_GLTF_TOOLS` 指向装有 glTF Transform 与 meshoptimizer 的临时工具目录，不新增浏览器运行依赖。源版库保留用于重建和尺寸对比。

## 2026-11-11 三维写实重制

- `assets/third-party/polyhaven-terrain-20261111/`：Poly Haven的CC0草地与岩壁摄影材质，四个派生WebP共534,646字节；作者、许可证和修改、原始/派生摘要见同目录JSON。
- `src/terrain-materials.js`：四层共享数组与失败回退，颜色与打包表面共约2MiB基础显存，另有mipmap；道路掩码独立。
- `src/rock-landforms.js`：原创连续风化岩体取代陆地旧岩块；Kenney倒木几何继续保留，历史岩块文件及许可证不删除。
- `src/ocean-surface.js`：512像素、120ms节流的精细档平面反射；海浪与舰体同源。
- `src/volumetric-smoke.js` / `src/ballistic-trails.js`：固定容量烟团/尾烟，无新增外部录音或特效素材。

## 3.7.0 程序采样配乐与设施（2026-11-14）

新增原创乐谱《山海进行曲》，116 BPM、56小节、约115.86秒。`scripts/generate-sampled-orchestra.py`使用VSCO 2 Community Edition的24段CC0管弦乐采样，合成探索、交战两套同步配器。采样来源为Sam Gossner与Simon Dalzell录制、Elan Hickler/Soundemote整理；固定上游提交、作者、原始文件摘要及FLAC派生摘要见`assets/third-party/vsco2-selected/source.json`，同目录保留CC0全文。WAV转FLAC经逐样本PCM比较一致，采样库只供离线生成，不进入游戏运行包。

成品为`assets/audio/mountain-sea-calm.m4a`与`mountain-sea-battle.m4a`，约160kbps AAC有损分发；两曲解码帧数相同、无数字削波。音乐属于原创程序编曲与采样合成，不宣称真人乐团整曲实录。运行时以两条流式媒体交叉混合，暂停、音量、静音和语音避让仍走原总线。旧配乐与原许可保留，默认曲改为新配乐，用户明确选择的其他曲目不强制覆盖。

机场、桁架门式港机、停机引导线、坦克迷彩均为原创规则生成。新港机不依赖开放吊机网格；既有模型及其许可继续保留。Blender仅用于独立检查同一份程序几何，不是玩家运行依赖。

### 3.9.2 动力保障程序模型

`src/fuel-support-models.js` 为本项目原创几何规则：加油机复用原创高翼运输机结构，新增翼下供油吊舱、软管与识别涂装；补给舰由船体截面、油料罐、桥楼与补给桁架生成。无新增外部素材或采样，沿用项目许可证；生成后按材质合批并缓存复用。动态供油连接使用短时特效，不逐帧新建完整模型。

### 4.0 雪岭远征（2026-11-17）

`src/amphibious-model.js` 为原创程序几何：复用本项目舰体放样，生成贯通甲板、直升机识别标线、偏置舰岛、桅杆、有限自卫炮位与独立可动艉门。20格载荷为游戏规则，甲板不提供舰载机起降服务，不宣称复刻特定型号。几何按材质合批、模型缓存复用，无新增第三方模型或图片。`src/terrain-materials.js` 使用已有授权地表与原创噪声遮罩，联动湿地积水的颜色、粗糙度与法线，并与原天气时间参数一致。

《0 A.D.》的石墙、石桥与木桶网格由 Wildfire Games 创作，原件及衍生网格均按 CC BY-SA 3.0 分发。原文件、修改和许可链接见 `THIRD-PARTY-ASSETS.txt`。

### 5.0《山海进行曲》管弦变奏与环境声

5.0 沿用上文列出的 24 段 VSCO 2 Community Edition 管弦采样及 CC0 许可。原曲的四音动机由圆号、小提琴、大提琴和小号轮流主奏，四组乐句组成 96 小节，116 BPM，每轮约 3 分 19 秒。探索与交战版共享演奏时间，分别安排跳弓、铜管应答和鼓组。运行 `python3 scripts/generate-sampled-orchestra.py` 可生成两条约 144 kbps 的 AAC 音轨，采样、编码参数与成品校验摘要见 `assets/audio/mountain-sea-manifest.json` 和生成脚本。程序编曲使用乐器采样，无新增外部录音。

风、雨、岸边浪声和行进脚步由程序合成。风浪跟随镜头位置、海岸距离与雪岭天气过渡，随队镜头提高近景声占比。月面不播放这些自然环境声。

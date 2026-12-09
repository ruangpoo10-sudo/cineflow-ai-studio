import { Project } from "./types";
import { scenesToScreenplay } from "./cinemaUtils";

const monsoonScenes: Project["scenes"] = [
  {
    id: "sc-monsoon-1",
    sceneNumber: 1,
    slugline: "EXT. YAOWARAT ALLEYWAY - NIGHT",
    title: "ฝนสีอำพันกลางเยาวราช",
    action:
      "Heavy monsoon rain pours across narrow Chinatown shophouses. Warm amber lantern light bleeds across wet asphalt as a lone silhouette with a black umbrella walks away from camera into steam rising from a street noodle cart.",
    dialogue:
      "NARRATOR (V.O.)\nในเมืองที่ฝนไม่เคยหยุดตก ฟิล์มม้วนสุดท้ายมักจะซ่อนความทรงจำที่เราไม่กล้าตัดทิ้ง",
    soundCue: "Heavy tropical downpour, distant motorbike hum, subtle low cello drone",
    visualPrompt:
      "Wide anamorphic establishing shot of rain-soaked Bangkok Chinatown alley at night, warm tungsten lanterns reflecting on wet asphalt, mist, Kodak Vision3 500T grain",
    shotType: "Establishing",
    cameraMovement: "Slow Dolly In",
    lens: "24mm",
    lighting: "Practical amber neon & tungsten bounce off wet pavement",
    durationSec: 7,
    imageUrl: "/images/scenes/scene-01-rain-alley.jpg",
    paletteSeed: "amber",
    status: "locked",
  },
  {
    id: "sc-monsoon-2",
    sceneNumber: 2,
    slugline: "INT. ANALOG EDITING ROOM - NIGHT",
    title: "โต๊ะตัดต่อฟิล์ม 35 มม.",
    action:
      "MEI (28), a film archivist, leans over a vintage Steenbeck flatbed editor. A warm amber desk lamp catches dust motes and illuminates translucent 35mm film strips between her fingers. Rain streaks down the tall glass window behind her.",
    dialogue:
      "MEI\n(พึมพำกับตัวเอง)\nเฟรมที่ 412... หายไปไหนกันนะ พ่อเคยซ่อนฉากจบไว้ตรงนี้",
    soundCue: "Rhythmic 35mm Steenbeck motor whir, gentle rain against glass, ice clinking in glass",
    visualPrompt:
      "Medium close-up of Thai female film editor inspecting 35mm film strip at vintage Steenbeck editing desk, warm amber lamp, rain-streaked blue night window, shallow DOF",
    shotType: "Medium Close-Up",
    cameraMovement: "Static",
    lens: "50mm",
    lighting: "Warm tungsten desk lamp key against cool cyan rain-washed window",
    durationSec: 8,
    imageUrl: "/images/scenes/scene-02-editing-desk.jpg",
    paletteSeed: "amber",
    status: "approved",
  },
  {
    id: "sc-monsoon-3",
    sceneNumber: 3,
    slugline: "INT. ANALOG EDITING ROOM - CONTINUOUS",
    title: "รหัสเวลาบนแผ่นฟิล์ม",
    action:
      "Extreme close-up of Mei's loupe magnifying a single spliced frame: handwritten Thai numerals '02:14' scratched along the perforation edge next to a blurred rooftop skyline silhouette.",
    dialogue: "",
    soundCue: "Crisp splice-tape peel, soft analog projector click, faint vinyl crackle",
    visualPrompt:
      "Extreme close-up macro shot through a jeweler loupe onto backlit 35mm celluloid film strip showing tiny scratched timecode 02:14, warm tungsten backlight, shallow focus",
    shotType: "Extreme Close-Up",
    cameraMovement: "Slow Dolly In",
    lens: "85mm",
    lighting: "Backlit lightbox tungsten glow with deep shadow falloff",
    durationSec: 5,
    paletteSeed: "crimson",
    status: "approved",
  },
  {
    id: "sc-monsoon-4",
    sceneNumber: 4,
    slugline: "EXT. ELEVATED TRAIN PLATFORM - DUSK",
    title: "ชานชาลาสายหมอก",
    action:
      "Mei hurries down an almost empty elevated train platform carrying a weathered aluminum film canister under her arm. Sodium vapor lights flicker as the last midnight train slices through the rain behind her.",
    dialogue:
      "STATION ANNOUNCER (O.S.)\nขบวนสุดท้ายกำลังจะออกจากชานชาลา...",
    soundCue: "Train metallic screech, muffled PA announcement echo, rising minimalist piano",
    visualPrompt:
      "Tracking shot along misty elevated Bangkok train platform at night, woman carrying metal 35mm film canister, golden sodium vapor backlight, anamorphic lens flare",
    shotType: "Tracking Shot" as unknown as Project["scenes"][number]["shotType"],
    cameraMovement: "Tracking Shot",
    lens: "35mm",
    lighting: "High-contrast sodium vapor backlight & atmospheric haze",
    durationSec: 6,
    paletteSeed: "slate",
    status: "draft",
  },
  {
    id: "sc-monsoon-5",
    sceneNumber: 5,
    slugline: "EXT. OLD SHOPHOUSE ROOFTOP - NIGHT",
    title: "โรงหนังกลางแจ้งบนดาดฟ้า",
    action:
      "The rain softens to a warm mist. Mei threads the newly spliced reel onto a portable 35mm projector. A golden beam cuts through humid night air onto a weathered white canvas screen as neighbors gather on woven mats overlooking the glowing skyline.",
    dialogue:
      "MEI (V.O.)\nบางทีหนังที่ดีที่สุด ไม่ได้จบในห้องตัดต่อ แต่อยู่ในแววตาของคนที่รอชมมันอีกครั้ง",
    soundCue: "Projector shutter clatter blooming into warm nostalgic string swell, quiet crowd murmur",
    visualPrompt:
      "Wide cinematic shot of intimate outdoor rooftop film screening over rainy Asian skyline, golden projector beam slicing humid night air onto white canvas screen, warm bokeh",
    shotType: "Wide",
    cameraMovement: "Crane Up",
    lens: "24mm",
    lighting: "Volumetric projector light cone & warm tungsten string bulbs",
    durationSec: 9,
    imageUrl: "/images/scenes/scene-04-rooftop-cinema.jpg",
    paletteSeed: "amber",
    status: "locked",
  },
];

// Fix scene 4 shotType cleanly to valid ShotType
monsoonScenes[3].shotType = "Medium";

const commercialScenes: Project["scenes"] = [
  {
    id: "sc-kuro-1",
    sceneNumber: 1,
    slugline: "INT. ROASTERY LAB - DAWN",
    title: "Opening Steam & Beans",
    action:
      "Slow-motion macro shot of freshly roasted dark coffee beans tumbling into a matte black ceramic hopper while golden morning light pierces through rising steam.",
    dialogue:
      "VO\nCraft begins before the city wakes.",
    soundCue: "Crisp cascading roasted beans, subtle sub-bass swell",
    visualPrompt:
      "Macro commercial cinematography, roasted coffee beans falling in slow motion, shafts of warm dawn sunlight cutting through dark matte studio, 120fps look",
    shotType: "Extreme Close-Up",
    cameraMovement: "Slow Dolly In",
    lens: "85mm",
    lighting: "Hard warm sunbeam backlight with deep charcoal negative fill",
    durationSec: 5,
    paletteSeed: "amber",
    status: "approved",
  },
  {
    id: "sc-kuro-2",
    sceneNumber: 2,
    slugline: "INT. POUR-OVER BAR - MORNING",
    title: "The Spiral Pour",
    action:
      "Precision gooseneck kettle pours a thin glistening ribbon of water in a concentric circle over blooming coffee grounds inside a fluted glass dripper.",
    dialogue: "",
    soundCue: "Delicate hot water trickle, rhythmic ticking stopwatch fading out",
    visualPrompt:
      "Overhead medium close-up of artisan gooseneck kettle pouring water over blooming pour-over coffee, warm minimalist dark concrete counter, crisp specular highlights",
    shotType: "Close-Up",
    cameraMovement: "Pan Right",
    lens: "50mm",
    lighting: "Soft overhead diffused softbox with warm practical accent",
    durationSec: 6,
    paletteSeed: "monochrome",
    status: "approved",
  },
  {
    id: "sc-kuro-3",
    sceneNumber: 3,
    slugline: "INT. POUR-OVER BAR - MORNING",
    title: "Hero Packshot — Kuro Roast",
    action:
      "Amber espresso-grade pour-over settles into a heavy crystal tumbler beside the embossed matte-black Kuro Roast tin. Camera glides smoothly to frame the logo cleanly.",
    dialogue:
      "VO\nKuro Roast. Quiet precision in every cup.",
    soundCue: "Single resonant piano chord, warm room silence",
    visualPrompt:
      "Hero commercial product shot of amber coffee in crystal glass next to matte black coffee tin on dark slate table, refined golden rim light, minimal composition",
    shotType: "Medium",
    cameraMovement: "Dolly Out",
    lens: "50mm",
    lighting: "Sculpted tungsten rim light on crystal glass",
    durationSec: 5,
    paletteSeed: "emerald",
    status: "draft",
  },
];

const machine7Ep1Scenes: Project["scenes"] = [
  {
    id: "sc-m7-1",
    sceneNumber: 1,
    slugline: "EXT. LAUNDRY SHOPFRONT - NIGHT",
    title: "Hook: ค่าเช่า 3,000 กับป้ายห้ามใช้",
    action: "หน้าร้านซักผ้า 24 ชม. ใต้ตึกเก่าตอนกลางคืน ต้นยืนหน้าตายจ้องป้ายเตือนหน้าเครื่องที่ 7",
    dialogue:
      "ค่าเช่าร้านซักผ้าใจกลางเมืองเดือนละ 3,000 บาท... เจ้าของเก่า 9 คนย้ายหนีหมด เหลือแค่ป้ายติดเครื่องที่ 7 ว่าห้ามใช้หลังตีสอง",
    voicePrompt: "พูดภาษาไทยน้ำเสียงนิ่งเรียบ กวนๆ หน้าตาย ชวนสงสัย",
    soundCue: "เสียงเครื่องซักผ้าดังติ๊ดและลมกลางคืน",
    visualPrompt:
      "2D gloomy semi-realistic laundromat storefront at night, moody dark blue lighting, 9:16 vertical, no text",
    shotType: "Establishing",
    cameraMovement: "Slow Dolly In",
    lens: "24mm",
    lighting: "ไฟนีออนหม่นตัดเงามืดหน้าร้าน",
    durationSec: 10,
    imageUrl: "/motion-comic/backgrounds/bg_01_storefront_night.png",
    characterImageUrl: "/motion-comic/characters/ton/deadpan.png",
    characterPosition: "center",
    characterTransition: "pop",
    paletteSeed: "slate",
    status: "approved",
  },
  {
    id: "sc-m7-2",
    sceneNumber: 2,
    slugline: "INT. LAUNDRY INTERIOR - NIGHT",
    title: "Hook: นักบัญชีไม่กลัวผี",
    action: "ต้นถือเครื่องคิดเลขคำนวณค่าเช่าต่อเครื่อง ผีพี่เอกโผล่หลังเครื่องที่ 7",
    dialogue:
      "แต่ขอโทษนะ... ผมเป็นนักบัญชี ผีก็ผีเถอะ ถ้าไม่หยอดเหรียญแล้วมาซัก ค้างค่าซักผมคิดดอกเบี้ย!",
    voicePrompt: "น้ำเสียงจริงจังปนตลกร้าย เน้นคำตอนจบประโยค",
    soundCue: "เสียงกดเครื่องคิดเลข ติ๊ดๆ",
    visualPrompt:
      "2D moody laundromat interior with 7 washing machines in a row, machine 7 is old and rusty at the end, 9:16 vertical",
    shotType: "Medium",
    cameraMovement: "Dolly Out",
    lens: "35mm",
    lighting: "แสงนีออนซีดภายในร้าน",
    durationSec: 10,
    imageUrl: "/motion-comic/backgrounds/bg_02_interior_7machines.png",
    characterImageUrl: "/motion-comic/characters/ton/calculating.png",
    characterPosition: "left",
    characterTransition: "slide",
    paletteSeed: "amber",
    status: "approved",
  },
  {
    id: "sc-m7-3",
    sceneNumber: 3,
    slugline: "INT. COUNTER & CCTV - NIGHT",
    title: "ปูพื้น: เฮียชัยเจ้าของตึกมีพิรุธ",
    action: "เฮียชัยยิ้มหวานแต่สายตามีพิรุธ เตือนต้นเรื่องเครื่องที่ 7 ห้ามเปิดใช้หลังตีสอง",
    dialogue:
      "เฮียชัยเจ้าของตึกยิ้มหวานให้ผม บอกว่าไฟฟรี น้ำฟรี แค่ข้อเดียว... เครื่องที่ 7 ท้ายสุด ห้ามเปิดใช้หลังตีสองเด็ดขาด",
    voicePrompt: "น้ำเสียงเล่าเรื่องชวนระแวง เลียนแบบเสียงนุ่มมีเลศนัย",
    soundCue: "เสียงพัดลมเพดานหมุนช้าๆ",
    visualPrompt:
      "2D small laundromat counter with glowing CCTV monitor at night, dark moody atmosphere, 9:16 vertical",
    shotType: "Medium Close-Up",
    cameraMovement: "Slow Dolly In",
    lens: "50mm",
    lighting: "แสงจากจอ CCTV สะท้อนใบหน้า",
    durationSec: 12,
    imageUrl: "/motion-comic/backgrounds/bg_03_counter_cctv.png",
    characterImageUrl: "/motion-comic/characters/hiachai/suspicious.png",
    characterPosition: "right",
    characterTransition: "pop",
    paletteSeed: "amber",
    status: "approved",
  },
  {
    id: "sc-m7-4",
    sceneNumber: 4,
    slugline: "INT. MACHINE 7 CLOSEUP - 03:00 AM",
    title: "ตีสาม: ผีหลอก 3 ท่า",
    action: "ไฟกะพริบ พี่เอกโผล่หน้าซีด เอียงคอหัก 90 องศา แล้วคลานสี่ขาพุ่งเข้ามา",
    dialogue:
      "ตีสามตรง! ไฟเหนือเครื่องที่ 7 กะพริบถี่ๆ หน้าซีดขอบตาดำโผล่มาจ้อง แล้วเอียงคอหัก 90 องศาดังกร๊อบ ก่อนคลานสี่ขาพุ่งเข้ามาหาผม!",
    voicePrompt: "ตื่นเต้น ระทึกขวัญ เร่งจังหวะแล้วหยุดลุ้นตรงคำว่าดังกร๊อบ",
    soundCue: "เสียงไฟกะพริบและเสียงหักคอดังกร๊อบ",
    visualPrompt:
      "2D close-up of old rusty washing machine number 7 door in dark laundromat, eerie shadow, 9:16 vertical",
    shotType: "Close-Up",
    cameraMovement: "Handheld",
    lens: "50mm",
    lighting: "ไฟกะพริบสลับมืด",
    durationSec: 13,
    imageUrl: "/motion-comic/backgrounds/bg_04_machine7_closeup.png",
    characterImageUrl: "/motion-comic/characters/pek/head_tilt.png",
    characterPosition: "center",
    characterTransition: "pop",
    paletteSeed: "crimson",
    status: "approved",
  },
  {
    id: "sc-m7-5",
    sceneNumber: 5,
    slugline: "INT. LAUNDRY INTERIOR - 03:05 AM",
    title: "หักมุมตลกร้าย: เปิดบิลทวงหนี้ผี 480 บาท",
    action: "ต้นไม่วิ่งหนี แต่หยิบสมุดบัญชีเปิดบิลค่าซักน้ำร้อน ค่าอบ ค่าล้างโคลน 480 บาท",
    dialogue:
      "แทนที่จะวิ่งหนี ผมหยิบเครื่องคิดเลขขึ้นมาเปิดบิล! ค่าซักน้ำร้อน 60 ค่าอบ 80 ค่าล้างโคลน 200 ค่าล่วงเวลาตีสาม 140 รวม 480 บาทถ้วน ไม่มีจ่ายมาช่วยเฝ้าร้าน!",
    voicePrompt: "พูดฉะฉาน จังหวะตลกร้ายแบบนักบัญชีทวงหนี้จริงจัง",
    soundCue: "เสียงกดเครื่องคิดเลขรัวๆ",
    visualPrompt:
      "2D moody laundromat interior at 3am, flickering fluorescent light, 9:16 vertical",
    shotType: "Medium",
    cameraMovement: "Slow Dolly In",
    lens: "35mm",
    lighting: "แสงนีออนเย็นตัดเงา",
    durationSec: 14,
    imageUrl: "/motion-comic/backgrounds/bg_02_interior_7machines.png",
    characterImageUrl: "/motion-comic/characters/ton/talking.png",
    characterPosition: "left",
    characterTransition: "slide",
    paletteSeed: "slate",
    status: "approved",
  },
  {
    id: "sc-m7-6",
    sceneNumber: 6,
    slugline: "EXT. BACK PIT - NIGHT",
    title: "ปมปริศนา: เศษกระดาษ 'จบที่บ่อหลังตึก'",
    action: "ต้นพบเศษกระดาษเปียกในถังซักเขียนว่า 'จบที่บ่อหลังตึก' เชื่อมโยงไปบ่อพักน้ำหลังร้าน",
    dialogue:
      "แต่ระหว่างก้มเก็บเศษกระดาษเปียกในถัง ตัวอักษรจางๆ เขียนว่า... 'จบที่บ่อหลังตึก' หรือว่าเรื่องนี้ไม่ใช่แค่ผี?",
    voicePrompt: "กระซิบแผ่วเบา เสียงต่ำลึกลับ เนิบช้า ชวนขนลุก",
    soundCue: "เสียง Drone กดดันต่ำๆ",
    visualPrompt:
      "2D dark narrow back alley concrete pit behind old building at night, eerie mist, 9:16 vertical",
    shotType: "Wide",
    cameraMovement: "Slow Dolly In",
    lens: "24mm",
    lighting: "แสงจันทร์สลัวตัดบ่อปูนเก่า",
    durationSec: 12,
    imageUrl: "/motion-comic/backgrounds/bg_06_back_pit.png",
    characterImageUrl: "/motion-comic/characters/pek/sad.png",
    characterPosition: "right",
    characterTransition: "slide",
    paletteSeed: "emerald",
    status: "approved",
  },
  {
    id: "sc-m7-7",
    sceneNumber: 7,
    slugline: "EXT. CCTV ALLEY - 04:00 AM",
    title: "Cliffhanger: เฮียชัยแอบส่องหน้าร้านตีสี่",
    action: "ภาพจากกล้อง CCTV ตีสี่ตรง เฮียชัยยืนยิ้มจ้องหน้าร้านพร้อมคีมตัดสายไฟ",
    dialogue:
      "ตีสี่ตรง... ผมเปิดจอกล้องวงจรปิดหน้าร้าน แล้วก็ต้องขนลุก เฮียชัยยืนยิ้มจ้องเข้ามา... ในมือถือคีมตัดสายไฟ! กดติดตามตอนที่ 2 ไว้เลยครับ",
    voicePrompt: "น้ำเสียงตึงเครียด ขนลุก หยุดเว้นจังหวะก่อนเฉลยคีมตัดสายไฟ",
    soundCue: "เสียงซ่ากล้องวงจรปิดและเสียงระทึก",
    visualPrompt:
      "2D 4am CCTV night vision camera view of laundromat alley, eerie green tint, 9:16 vertical",
    shotType: "POV",
    cameraMovement: "Dolly Out",
    lens: "24mm",
    lighting: "โทนเขียวกล้องวงจรปิดตอนตีสี่",
    durationSec: 12,
    imageUrl: "/motion-comic/backgrounds/bg_07_cctv_alley_4am.png",
    characterImageUrl: "/motion-comic/characters/hiachai/peeking.png",
    characterPosition: "center",
    characterTransition: "pop",
    paletteSeed: "crimson",
    status: "approved",
  },
];

const machine7Ep1Base = {
  id: "proj-machine7-ep1",
  title: "เครื่องที่ 7 ห้ามใช้หลังตีสอง (EP 1)",
  subtitle: "Motion Comic 9:16 · 5 ตอนจบ",
  logline:
    "อดีตนักบัญชีสายงกเซ้งร้านซักผ้าค่าเช่า 3,000 เจอผีเครื่องที่ 7 ออกมาหลอกตีสาม แต่แทนที่จะหนี กลับเปิดบิลเก็บค่าซักผี 480 บาท!",
  genre: "Horror / Ghost Story",
  aspectRatio: "9:16" as const,
  fps: 30 as const,
  visualStyle: "Neo-Noir Tungsten" as const,
  motionComicMode: true,
  voiceStylePrompt:
    "เล่าเรื่องแนว Motion Comic ตลกร้ายปนสยองขวัญ จังหวะกระชับชวนลุ้นสไตล์ช่อง @naijong.mp4",
  scenes: machine7Ep1Scenes,
  createdAt: "2026-12-09T10:00:00.000Z",
  updatedAt: "2026-12-09T10:30:00.000Z",
};

const monsoonBase = {
  id: "proj-monsoon-amber",
  title: "Monsoon Amber",
  subtitle: "ฝนสีอำพัน — Short Film",
  logline:
    "นักอนุรักษ์ฟิล์มสาวออกตามหาเฟรมตอนจบที่หายไปของภาพยนตร์ 35 มม. ท่ามกลางคืนฝนตกในย่านเยาวราช เพื่อนำกลับมาฉายบนดาดฟ้าอีกครั้ง",
  genre: "Neo-Noir Drama",
  aspectRatio: "2.39:1" as const,
  fps: 24 as const,
  visualStyle: "Neo-Noir Tungsten" as const,
  scenes: monsoonScenes,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-07T04:00:00.000Z",
};

const kuroBase = {
  id: "proj-kuro-roast",
  title: "Kuro Roast — Quiet Precision",
  subtitle: "15s Brand Commercial",
  logline:
    "ภาพยนตร์โฆษณากาแฟดริปสไตล์มินิมอลที่ถ่ายทอดจังหวะอันสงบและความประณีตในยามเช้า",
  genre: "Brand Commercial",
  aspectRatio: "16:9" as const,
  fps: 30 as const,
  visualStyle: "Commercial Minimal" as const,
  scenes: commercialScenes,
  createdAt: "2026-12-04T08:30:00.000Z",
  updatedAt: "2026-12-06T16:20:00.000Z",
};

export const MACHINE7_MOTION_COMIC_PROJECT: Project = {
  ...machine7Ep1Base,
  scriptContent: scenesToScreenplay(machine7Ep1Base),
};

export const INITIAL_PROJECTS: Project[] = [
  {
    ...monsoonBase,
    scriptContent: scenesToScreenplay(monsoonBase),
  },
  {
    ...kuroBase,
    scriptContent: scenesToScreenplay(kuroBase),
  },
  MACHINE7_MOTION_COMIC_PROJECT,
];

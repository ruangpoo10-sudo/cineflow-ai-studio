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

export const INITIAL_PROJECTS: Project[] = [
  {
    ...monsoonBase,
    scriptContent: scenesToScreenplay(monsoonBase),
  },
  {
    ...kuroBase,
    scriptContent: scenesToScreenplay(kuroBase),
  },
];

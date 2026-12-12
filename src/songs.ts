import { makeSong, type Category, type Song } from "./melody";

/**
 * Public-domain melodies only.
 * Korea protects a work for the author's life plus 70 years, so anything
 * that might still be in copyright is left out: 신민요 with a named
 * composer, 윤석중's Korean Twinkle lyric, 학교종, hymnal translations,
 * and children's songs such as 산토끼 · 비행기 · 반달 · 고향의 봄.
 * Pitches follow the commonly sung tune. A few rhythms are the plain
 * syllabic form of that tune, not a particular copyrighted arrangement.
 */

export const CATEGORY_LABEL: Record<Category, string> = {
  folk: "민요",
  children: "동요",
  classic: "찬송·클래식",
};

export const BUILTIN_SONGS: Song[] = [
  makeSong({
    id: "gyeonggi-arirang",
    title: "경기 아리랑",
    category: "folk",
    bpm: 80,
    beatsPerBar: 3,
    tonic: 0,
    mode: "major",
    lead: `
      G4:아 G4:리 E4:랑 G4:아 G4:리 E4:랑 G4/2:아 E4/2:라 D4:리 C4*4:요
      G4:아 G4:리 E4:랑 G4:고 A4:개 G4:로 E4/2:넘 D4/2:어 C4:간 C4*4:다
      G4:나 G4:를 E4:버 G4:리 A4:고 G4:가 E4/2:시 D4/2:는 C4:님 C4*4:은
      G4:십 G4:리 E4:도 G4:못 A4:가 G4:서 E4/2:발 D4/2:병 C4:난 C4*4:다
    `,
  }),

  makeSong({
    id: "twinkle",
    title: "반짝반짝 작은 별",
    category: "children",
    bpm: 92,
    beatsPerBar: 4,
    tonic: 0,
    mode: "major",
    lead: `
      C4:Twin C4:kle G4:twin G4:kle A4:lit A4:tle G4*2:star
      F4:How F4:I E4:won E4:der D4:what D4:you C4*2:are
      G4:Up G4:a F4:bove F4:the E4:world E4:so D4*2:high
      G4:Like G4:a F4:dia F4:mond E4:in E4:the D4*2:sky
      C4:Twin C4:kle G4:twin G4:kle A4:lit A4:tle G4*2:star
      F4:How F4:I E4:won E4:der D4:what D4:you C4*2:are
    `,
  }),

  makeSong({
    id: "frere-jacques",
    title: "프레르 자크",
    category: "children",
    bpm: 96,
    beatsPerBar: 4,
    tonic: 0,
    mode: "major",
    lead: `
      C4:Frè D4:re E4:Jac C4:ques C4:Frè D4:re E4:Jac C4:ques
      E4:Dor F4:mez G4*2:vous E4:Dor F4:mez G4*2:vous
      G4/2:Son A4/2:nez G4/2:les F4/2:ma E4:ti C4:nes
      G4/2:Son A4/2:nez G4/2:les F4/2:ma E4:ti C4:nes
      C4:Din G3:din C4*2:don C4:Din G3:din C4*2:don
    `,
  }),

  makeSong({
    id: "mary",
    title: "메리의 어린 양",
    category: "children",
    bpm: 104,
    beatsPerBar: 4,
    tonic: 0,
    mode: "major",
    lead: `
      E4:Ma D4:ry C4:had D4:a E4:lit E4:tle E4*2:lamb
      D4:lit D4:tle D4*2:lamb E4:lit G4:tle G4*2:lamb
      E4:Ma D4:ry C4:had D4:a E4:lit E4:tle E4*2:lamb
      D4:its D4:fleece E4:was D4:white C4*4:snow
    `,
  }),

  makeSong({
    id: "london-bridge",
    title: "런던 다리",
    category: "children",
    bpm: 108,
    beatsPerBar: 4,
    tonic: 0,
    mode: "major",
    lead: `
      G4:Lon A4:don G4:Bridge F4:is E4:fall F4:ing G4*2:down
      D4:Fall E4:ing F4*2:down E4:fall F4:ing G4*2:down
      G4:Lon A4:don G4:Bridge F4:is E4:fall F4:ing G4*2:down
      D4:My G4:fair E4:la C4*2:dy
    `,
  }),

  makeSong({
    id: "row-your-boat",
    title: "노를 저어라",
    category: "children",
    bpm: 112,
    beatsPerBar: 3,
    tonic: 0,
    mode: "major",
    lead: `
      C4/2:Row C4/2:row C4/2:row D4/2:your E4:boat
      E4/2:Gent D4/2:ly E4/2:down F4/2:the G4:stream
      C5/2:Mer C5/2:ri C5/2:ly G4/2:mer G4/2:ri G4/2:ly
      E4/2:mer E4/2:ri E4/2:ly C4/2:mer C4/2:ri C4/2:ly
      G4/2:Life F4/2:is E4/2:but D4/2:a C4:dream
      C4/2:Row C4/2:row C4/2:row D4/2:your E4:boat
      E4/2:Gent D4/2:ly E4/2:down F4/2:the G4:stream
      C5/2:Mer C5/2:ri C5/2:ly G4/2:mer G4/2:ri G4/2:ly
      E4/2:mer E4/2:ri E4/2:ly C4/2:mer C4/2:ri C4/2:ly
      G4/2:Life F4/2:is E4/2:but D4/2:a C4*2:dream
    `,
  }),

  makeSong({
    id: "brahms-lullaby",
    title: "브람스 자장가",
    category: "children",
    bpm: 72,
    beatsPerBar: 3,
    tonic: 0,
    mode: "major",
    lead: `
      E4 E4 G4 | E4 E4 G4 | E4/2 G4/2 C5 B4 | A4 G4*2
      E4 E4 G4 | E4 E4*2 | A4/2 G4/2 F4 E4 | D4 C4*2
      C4 E4 G4 | F4 E4*2 | D4 F4 A4 | G4 F4*2
      C4 E4 G4 | E4 C4*2 | D4/2 C4/2 B3 D4 | C4*3
    `,
  }),

  makeSong({
    id: "au-clair",
    title: "달빛 노래",
    category: "children",
    bpm: 92,
    beatsPerBar: 4,
    tonic: 0,
    mode: "major",
    lead: `
      C4 C4 C4 D4 | E4*2 D4*2 | C4 E4 D4 D4 | C4*4
      C4 C4 C4 D4 | E4*2 D4*2 | C4 E4 D4 D4 | C4*4
      C4 C4 C4 D4 | E4*2 D4*2 | C4 E4 D4 D4 | C4*4
      C4 C4 C4 D4 | E4*2 D4*2 | C4 E4 D4 D4 | C4*4
    `,
  }),

  makeSong({
    id: "avignon",
    title: "아비뇽 다리",
    category: "children",
    bpm: 112,
    beatsPerBar: 4,
    tonic: 0,
    mode: "major",
    lead: `
      C4 C4 C4 D4 | E4 D4 C4*2 | D4 E4 F4 E4 | D4 C4*2
      B3 B3 B3 C4 | D4 C4 B3*2 | C4 C4 C4 D4 | E4 D4 C4*2
      C4 C4 C4 D4 | E4 D4 C4*2 | D4 E4 F4 E4 | D4 C4*2
      B3 B3 B3 C4 | D4 C4 B3*2 | C4 C4 C4 D4 | E4 D4 C4*4
    `,
  }),

  makeSong({
    id: "alouette",
    title: "알루에트",
    category: "children",
    bpm: 120,
    beatsPerBar: 4,
    tonic: 7,
    mode: "major",
    lead: `
      G4 G4 A4 B4 | G4 G4 A4 B4 | G4 G4 A4 B4 | A4 G4 F#4 G4
      G4 G4 A4 B4 | G4 G4 A4 B4 | G4 G4 A4 B4 | A4 G4 F#4 G4*2
    `,
  }),

  makeSong({
    id: "jingle-bells",
    title: "징글 벨",
    category: "children",
    bpm: 120,
    beatsPerBar: 4,
    tonic: 0,
    mode: "major",
    lead: `
      E4 E4 E4*2 | E4 E4 E4*2 | E4 G4 C5 D5 | E4*4
      F4 F4 F4 F4 | F4 E4 E4 E4/2 E4/2 | E4 D4 D4 E4 | D4*2 G4*2
      E4 E4 E4*2 | E4 E4 E4*2 | E4 G4 C5 D5 | E4*4
      F4 F4 F4 F4 | F4 E4 E4 E4/2 E4/2 | G4 G4 F4 D4 | C4*4
    `,
  }),

  makeSong({
    id: "all-through-the-night",
    title: "밤새도록",
    category: "children",
    bpm: 76,
    beatsPerBar: 4,
    tonic: 0,
    mode: "major",
    lead: `
      C4 E4 G4 G4 | A4 G4 E4 C4 | D4*4
      C4 E4 G4 G4 | A4 G4 E4 D4 | C4*4
      E4 E4 D4 E4 | F4 E4 D4 C4 | D4*4
      C4 E4 G4 G4 | A4 G4 E4 D4 | C4*4
    `,
  }),

  makeSong({
    id: "amazing-grace",
    title: "어메이징 그레이스",
    category: "classic",
    bpm: 76,
    beatsPerBar: 3,
    tonic: 7,
    mode: "major",
    lead: `
      r*2 D4 | G4 B4 D5 | D5*1.5 E5/2 D5 | B4 G4 B4 | A4*2 D4
      G4 B4 D5 | D5*1.5 E5/2 D5 | B4 A4 G4 | G4*2 D4
      G4 B4 D5 | D5*1.5 E5/2 D5 | B4 G4 B4 | A4*2 D4
      G4 B4 D5 | D5*1.5 E5/2 D5 | B4 A4 G4 | G4*3
    `,
  }),

  makeSong({
    id: "silent-night",
    title: "고요한 밤",
    category: "classic",
    bpm: 72,
    beatsPerBar: 3,
    tonic: 0,
    mode: "major",
    lead: `
      G4 A4 G4 | E4*3 | G4 A4 G4 | E4*3
      D5 D5 B4 | C5*3
      A4 A4 C5 | B4 A4 G4 | A4 G4 E4 | E4*3
      A4 A4 C5 | B4 A4 G4 | A4 G4 E4 | E4*3
      D5 D5 F5 | D5 B4 C5 | E5*3
      C5 G4 E4 | G4 F4 D4 | C4*3
    `,
  }),

  makeSong({
    id: "ode-to-joy",
    title: "환희의 송가",
    category: "classic",
    bpm: 104,
    beatsPerBar: 4,
    tonic: 0,
    mode: "major",
    lead: `
      E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4*1.5 D4/2 D4*2
      E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4*1.5 C4/2 C4*2
      D4 D4 E4 C4 | D4 E4/2 F4/2 E4 C4 | D4 E4/2 F4/2 E4 D4 | C4 D4 G3*2
      E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4*1.5 C4/2 C4*2
    `,
  }),

  makeSong({
    id: "joy-to-the-world",
    title: "기쁨의 노래",
    category: "classic",
    bpm: 100,
    beatsPerBar: 4,
    tonic: 2,
    mode: "major",
    lead: `
      D5/2 C#5/4 B4/4 A4/2 G4/2 | A4/4 B4/4 B4/2 B4/4 C#5/4 C#5/2
      C#5/4 D5/4 D5/2 D5/4 C#5/4 B4/4 A4/4 | G4*4
      G4/2 F#4/4 E4/4 D4*2 | D4/4 E4/4 E4/2 E4/4 F#4/4 F#4/2
      F#4/4 G4/4 G4/2 G4/4 F#4/4 E4/4 D4/4 | A3 D4*2 r
      D5/2 C#5/4 B4/4 A4/2 G4/2 | A4/4 B4/4 B4/2 B4/4 C#5/4 C#5/2
      C#5/4 D5/4 D5/2 D5/4 C#5/4 B4/4 A4/4 | G4*4
      G4/2 F#4/4 E4/4 D4*2 | D4/4 E4/4 E4/2 E4/4 F#4/4 F#4/2
      F#4/4 G4/4 G4/2 G4/4 F#4/4 E4/4 D4/4 | A3 D4*4
    `,
  }),

  makeSong({
    id: "simple-gifts",
    title: "단순한 선물",
    category: "classic",
    bpm: 104,
    beatsPerBar: 4,
    tonic: 0,
    mode: "major",
    lead: `
      E4/2 E4/2 E4/2 G4/2 A4/2 G4/2 E4
      A4/2 A4/2 A4/2 B4/2 C5/2 B4/2 A4/2 G4/2
      E4/2 E4/2 E4/2 G4/2 A4/2 G4/2 E4
      G4/2 E4/2 G4/2 E4/2 D4 C4
      C5/2 C5/2 C5/2 E5/2 D5/2 C5/2 A4
      A4/2 A4/2 A4/2 B4/2 C5/2 B4/2 A4/2 G4/2
      E4/2 E4/2 E4/2 G4/2 A4/2 G4/2 E4
      G4/2 E4/2 G4/2 E4/2 D4 C4
    `,
  }),

  makeSong({
    id: "greensleeves",
    title: "그린슬리브스",
    category: "classic",
    bpm: 120,
    beatsPerBar: 3,
    tonic: 9,
    mode: "minor",
    lead: `
      A4/2
      C5 D5/2 E5 C5/2 | D5 C5/2 B4 A4/2 | C5 D5/2 E5 C5/2 | B4*1.5 A4
      B4/2
      G4 A4/2 B4 G4/2 | A4 G4/2 F4 E4/2 | G4 A4/2 B4 G4/2 | E4*1.5 E4 B4/2
      G4 A4/2 B4 G4/2 | A4 G4/2 F4 E4/2 | A4 B4/2 C5 A4/2 | B4*1.5 A4
    `,
  }),

  makeSong({
    id: "first-noel",
    title: "첫번째 노엘",
    category: "classic",
    bpm: 92,
    beatsPerBar: 3,
    tonic: 2,
    mode: "major",
    lead: `
      F#4 E4 D4 | E4 F#4 G4 | A4 B4 C#5 | D5*3
      C#5 B4 A4 | B4*3
      F#4 E4 D4 | E4 F#4 G4 | A4 B4 C#5 | D5*3
      C#5 B4 A4 | G4 F#4 E4 | D4*3
      A4 A4 B4 | C#5*2 D5 | B4 C#5 D5 | D5*3
      A4 A4 B4 | C#5*2 D5 | C#5 B4 A4 | D4*3
    `,
  }),

  makeSong({
    id: "scarborough",
    title: "스카버러 페어",
    category: "classic",
    bpm: 84,
    beatsPerBar: 3,
    tonic: 2,
    mode: "minor",
    lead: `
      D4*2 A4 | A4 E5 F5 | E5*2 D5 | C5 A4 A4 | G4 F4 E4 | D4*3
      A4 B4 C5 | D5 E5 D5 | C5 A4*2 | A4*3
      D5*2 C5 | A4 G4 F4 | E4 D4*2 | D4*3
    `,
  }),

  makeSong({
    id: "early-one-morning",
    title: "이른 아침",
    category: "classic",
    bpm: 92,
    beatsPerBar: 4,
    tonic: 7,
    mode: "major",
    lead: `
      G4 G4 G4 E4 | G4 C5 B4 A4 | G4*4
      A4 A4 A4 G4 | F#4 E4 D4*2
      G4 G4 G4 E4 | G4 C5 B4 A4 | G4 F#4 E4 D4 | G4*4
      G4 G4 G4 E4 | G4 C5 B4 A4 | G4*4
      A4 A4 A4 G4 | F#4 E4 D4*2
      G4 G4 G4 E4 | G4 C5 B4 A4 | G4 F#4 E4 D4 | G4*4
    `,
  }),

  makeSong({
    id: "santa-lucia",
    title: "산타 루치아",
    category: "classic",
    bpm: 84,
    beatsPerBar: 3,
    tonic: 0,
    mode: "major",
    lead: `
      E4 G4 C5 | C5*2 G4 | A4 G4 F4 | G4*2 E4
      E4 G4 C5 | C5*2 A4 | G4 F4 E4 | D4*3
      G4 F4 E4 | D4 C4 D4 | E4 F4 G4 | A4*3
      G4 E4 C4 | D4 B3 C4 | C4*3
    `,
  }),

  makeSong({
    id: "lascia",
    title: "울게 하소서",
    category: "classic",
    bpm: 69,
    beatsPerBar: 3,
    tonic: 5,
    mode: "major",
    lead: `
      A4 C5*2 | Bb4 A4*2 | G4 F4*2 | E4 F4 G4 | A4*3
      C5 C5*2 | D5 C5*2 | Bb4 A4*2 | G4 A4 Bb4 | A4*3
      A4 C5*2 | Bb4 A4*2 | G4 F4*2 | E4 F4 G4 | A4*3
    `,
  }),

  makeSong({
    id: "saints",
    title: "성도들의 행진",
    category: "classic",
    bpm: 108,
    beatsPerBar: 4,
    tonic: 0,
    mode: "major",
    lead: `
      C4 E4 F4 G4 | G4 E4 C4 E4 | D4*4
      C4 E4 F4 G4 | G4 E4 C4 D4 | C4*4
      E4 G4 G4 E4 | C4 E4 G4 E4 | D4*4
      C4 E4 F4 G4 | G4 E4 C4 D4 | C4*4
    `,
  }),

  makeSong({
    id: "slane",
    title: "슬레인",
    category: "classic",
    bpm: 80,
    beatsPerBar: 3,
    tonic: 2,
    mode: "major",
    lead: `
      D4 F#4 A4 | A4 B4 A4 | F#4 D4 E4 | F#4*3
      D4 F#4 A4 | B4 A4 F#4 | E4 D4 B3 | D4*3
      A4 A4 B4 | D5 A4 F#4 | E4 D4 E4 | F#4*3
      D4 F#4 A4 | B4 A4 F#4 | E4 D4 E4 | D4*3
    `,
  }),
];

export function songById(id: string): Song | undefined {
  return BUILTIN_SONGS.find((song) => song.id === id);
}

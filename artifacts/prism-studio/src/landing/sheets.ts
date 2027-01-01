// The pages to print on /b-and-d, and what that page says, in English and in Korean (/b-and-d-ko).
// tools/sheets draws the pages and saves them in public/sheets, by these names.
export interface Sheet {
  file: string;
  /** What a parent calls it. */
  name: string;
  /** What is on it. */
  alt: string;
}
export type BedPage = "b-and-d" | "b-and-d-ko";

/** In the order a child gets them, after the one for the wall. */
export const B_AND_D: Sheet[] = [
  { file: "b-and-d-poster", name: "For the wall", alt: "A b and d poster. The word bed is a bed: b is its first post and d is its last, and Deb the cat is asleep in between." },
  { file: "trace-b-worksheet", name: "Trace b", alt: "A page to trace the letter b. First the bat, then the ball, in 20 numbered beads. Then b in bat, ball and bed." },
  { file: "find-b-worksheet", name: "Find b", alt: "A page full of beads with b and d. The b's are the way to bed for Deb." },
  { file: "trace-d-worksheet", name: "Trace d", alt: "A page to trace the letter d. First the drum, then the stick, in 20 numbered beads. Then d in dog, duck and dad." },
  { file: "b-or-d-worksheet", name: "b or d?", alt: "Is it b or d? Eight pictures and their words without the first letter: bus, dog, duck, bee, drum, ball, bat and door." },
  { file: "color-b-and-d-worksheet", name: "Color", alt: "A page to color by letter: b is red and d stays white, and then there is a cat in Nora's dream." },
];
export const PDF = "b-and-d-worksheets.pdf";

interface Words {
  lang: string;
  /** The same page in the other language, and what to press for it. */
  other: [page: BedPage, name: string];
  title: string;
  text: string;
  all: string;
  pdf: string;
  print: string;
  sheets: string;
  /** Of B_AND_D: what each page is called, and what is on it. */
  names: [name: string, alt: string][];
  help: string;
  tips: string[];
  hands: string;
  /** Why children do it, and the link to read more. */
  normal: string;
  why: string;
  from: string;
  end: string;
  endText?: string;
  play: string;
}

export const WORDS: Record<BedPage, Words> = {
  "b-and-d": {
    lang: "en",
    other: ["b-and-d-ko", "한국어"],
    title: "Six pages for b\u00a0and\u00a0d.",
    text: "Free to print, for a child who mixes them\u00a0up. Start with b. When b is easy, print\u00a0d.",
    all: "Print all six",
    pdf: "Open the PDF",
    print: "Print",
    sheets: "The six pages",
    names: B_AND_D.map(({ name, alt }) => [name, alt]),
    help: "What helps",
    tips: [
      "Leave d in the drawer until b is easy. One letter at a\u00a0time.",
      "Your child says the sound of the letter while they write\u00a0it.",
      "No poster around? Two fists, knuckles together, thumbs up. That is a bed, and it starts with\u00a0b.",
      "For a class, print as many as you\u00a0like.",
    ],
    hands: "Two fists with the knuckles together and the thumbs up. The left one is a b and the right one is a d, like the posts of a bed.",
    normal: "Most children flip some letters while they learn.",
    why: "Why they do it, and when to ask a\u00a0teacher",
    from: "From",
    end: "Does yours still mix them up? Ten minutes a night, and after three nights Nora tells you how\u00a0often.",
    play: "Play",
  },
  "b-and-d-ko": {
    lang: "ko",
    other: ["b-and-d", "English"],
    title: "b랑 d가 헷갈릴 때,\n여섯 장.",
    text: "무료로 인쇄해서 쓰세요. b부터 하고, b가 쉬워지면 d를 해\u00a0보세요.",
    all: "여섯 장 모두 인쇄",
    pdf: "PDF 열기",
    print: "인쇄",
    sheets: "인쇄할 종이 여섯 장",
    names: [
      ["벽에 붙이기", "b와 d 포스터. bed라는 글자가 침대예요. b가 첫 기둥, d가 끝 기둥이고, 그 사이에서 고양이 Deb이 자고 있어요."],
      ["b 따라 쓰기", "b를 따라 쓰는 종이. 방망이 먼저, 그다음 공이에요. 번호가 붙은 구슬이 20개 있고, 아래에는 bat, ball, bed의 b가 있어요."],
      ["b 찾기", "b와 d가 적힌 구슬이 가득한 종이. b만 따라가면 Deb의 침대가 나와요."],
      ["d 따라 쓰기", "d를 따라 쓰는 종이. 북 먼저, 그다음 북채예요. 번호가 붙은 구슬이 20개 있고, 아래에는 dog, duck, dad의 d가 있어요."],
      ["b일까, d일까?", "그림 여덟 개와 첫 글자가 빠진 낱말. bus, dog, duck, bee, drum, ball, bat, door예요."],
      ["색칠하기", "글자를 보고 칠하는 종이. b는 빨갛게 칠하고 d는 하얗게 두면 노라의 꿈속에 고양이가 나타나요."],
    ],
    help: "이렇게 해 보세요",
    tips: [
      "b가 쉬워질 때까지 d는 서랍에 넣어 두세요. 한 번에 한 글자만\u00a0해요.",
      "글자를 쓰면서 그 소리도 같이 내게 해\u00a0주세요.",
      "포스터가 없으면 두 주먹을 맞대고 엄지를 올려요. 그게 침대, bed예요. b로\u00a0시작하지요.",
      "교실이나 학원에서는 필요한 만큼 인쇄하셔도\u00a0돼요.",
    ],
    hands: "두 주먹을 맞대고 엄지를 올린 모습. 침대 기둥처럼 왼쪽은 b, 오른쪽은 d예요.",
    normal: "글자를 배울 때는 많은 아이들이 몇 글자를 뒤집어 써요.",
    why: "왜 그럴까요? (영어로 된\u00a0글)",
    from: "참고한 글",
    end: "아직도 헷갈리나요? 매일 밤 10분씩 사흘이면, 얼마나 자주 그러는지 노라가 알려\u00a0줘요.",
    endText: "4~8세 아이와 영어로 읽기, 쓰기, 수학을 해요.",
    play: "해 보기",
  },
};
export const bedPage = (path: string): BedPage => (path.includes("b-and-d-ko") ? "b-and-d-ko" : "b-and-d");

/** Where what they do comes from. Checked January 1, 2027. */
export const B_AND_D_FROM: [name: string, url: string][] = [
  ["Understood", "https://www.understood.org/articles/faqs-about-reversing-letters-writing-letters-backwards-and-dyslexia"],
  ["Old Dominion University", "http://ttac.odu.edu/Articles/reversing.html"],
  ["Lexia", "https://www.lexialearningresources.com/athome/core5/ll/phonics/LL_P_Reversible_Letters_b_d_p.pdf"],
];

// What the New Year card says (/2027, and /2027-ko in Korean), and the name that comes with it.
import { SITE } from "../pages.ts";

export type YearPage = "2027" | "2027-ko";

interface Words {
  lang: string;
  /** The same page in the other language, and what to press for it. */
  other: [page: YearPage, name: string];
  /** The year in Korea is that of the red sheep. */
  red?: boolean;
  title: string;
  text: string;
  /** When a name came with the link. The title starts with it. */
  sent: string;
  sentText: string;
  tell: string;
  wake: string;
  /** Once she knows */
  happyLines: string[];
  knows: string;
  from: (name: string) => string;
  name: string;
  yours: string;
  /** Between the names of two children */
  and: string;
  send: string;
  copied: string;
  picture: string;
  promise: string;
  /** Goes to someone together with the link */
  message: string;
  /** What she does on all the other days */
  end: string;
  endText: string;
  play: string;
}

export const WORDS: Record<YearPage, Words> = {
  "2027": {
    lang: "en",
    other: ["2027-ko", "한국어"],
    title: "It's the year of the sheep.",
    text: "Nobody has told her.",
    sent: " sent you a sheep.",
    sentText: "It's her year. Nobody has told her.",
    tell: "Tell her",
    wake: "Wake Nora",
    happyLines: ["Happy", "New Year!"],
    knows: "Now she knows.",
    from: (name) => `From ${name}, and from Nora.`,
    name: "From",
    yours: "your name",
    and: " and ",
    send: "Send it on",
    copied: "Copied",
    picture: "As a picture",
    promise: "The name stays in the link. We never see it.",
    message: "Happy New Year! I'm sending you a sheep.",
    end: "By tonight she's asleep again.",
    endText: "First she plays ten minutes of math, reading and writing with your child, ages 4 to 8.",
    play: "Play",
  },
  "2027-ko": {
    lang: "ko",
    other: ["2027", "English"],
    red: true,
    title: "2027년은 양의 해.",
    text: "정작 양은 아직 몰라요.",
    sent: "님이 양을 보냈어요.",
    sentText: "올해가 자기 해인 줄 몰라요.",
    tell: "알려 주기",
    wake: "노라 깨우기",
    happyLines: ["새해 복", "많이 받으세요!"],
    knows: "이제 노라도 알아요.",
    from: (name) => `${name}, 그리고 노라 드림`,
    name: "이름",
    yours: "보내는 사람",
    and: ", ",
    send: "보내기",
    copied: "복사했어요",
    picture: "그림으로 보내기",
    promise: "이름은 링크 안에만 있어요. 저희는 볼 수 없어요.",
    message: "새해 복 많이 받으세요! 양 한 마리 보내요.",
    // 놀아요, play with her, sounds like her name.
    end: "노라랑 놀아요.",
    endText: "매일 밤 10분, 4~8세 아이와 영어로 수학, 읽기, 쓰기를 해요. 그러고는 다시 잠들어요.",
    play: "해 보기",
  },
};

/** How far under its top a hill is, `x` from 0 to 1 across it, when it is `steep` lower at the sides. */
export const hillAt = (x: number, steep: number) => steep * (1 - 4 * x * (1 - x));

export const yearPage = (path: string): YearPage => (path.includes("2027-ko") ? "2027-ko" : "2027");

/**
 * The name behind the # of a link. Anybody can write a link, so only what is in names gets through, and not much of it.
 * The build puts this function itself into the page (Year.tsx), so it can't use anything from outside.
 */
export function nameIn(hash: string): string {
  try {
    return decodeURIComponent(hash.slice(1)).replace(/[^\p{L}\p{M}\p{N} .,'’&-]/gu, "").replace(/ +/g, " ").trim().slice(0, 28).trim();
  } catch {
    return "";
  }
}

/** The link to send. A browser never tells a server what is behind the #. */
export function yearLink(page: YearPage, name: string): string {
  const clean = nameIn(`#${encodeURIComponent(name)}`);
  return `${SITE}${page}/${clean && `#${encodeURIComponent(clean)}`}`;
}

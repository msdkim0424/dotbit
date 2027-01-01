// What each page is called in its tab, in a search result and in a shared link. The build writes this into the page's own
// index.html (tools/first), for everyone who reads a page without running it. "/" has its words in index.html itself.
export const SITE = "https://kids.fivestudy.com/";

export interface Head {
  title: string;
  description: string;
  /** The picture in a shared link, from public/, and what it shows. Without one it is the landing page's. */
  picture?: string;
  alt?: string;
  /** The page it is the same as, for a search engine. */
  like?: string;
  /** Its language, if that isn't English. */
  lang?: string;
}

/** /which again, for a parent who sends what they got. The picture says what this friend always does. */
const sent = (name: string, habit: string, picture: string, alt: string): Head => ({
  title: `We have a ${name}. Which one is yours?`,
  description: `${habit} Four questions about shoes, grapes, Grandma and bedtime, and you know which one you have.`,
  picture,
  alt,
  like: "which",
});

export const HEADS = {
  make: {
    title: "Make Nora out of beads: free fuse bead patterns to print",
    description: "Free patterns for 5 mm fuse beads like Hama Midi and Perler: Nora the sheep and her four friends, at full size for a board of 29 by 29 pegs. Paint her wool first.",
    picture: "share-make.jpg",
    alt: "Make Nora: a sheep as a pattern of beads on a square pegboard.",
  },
  chart: {
    title: "A bedtime learning chart to print: 25 nights with Nora",
    description: "A free chart for the fridge, for ages 4 to 8. After ten minutes of reading, writing or math, your child finds the next number and colors that bead. 25 beads make a lamb.",
    picture: "share-chart.jpg",
    alt: "Nora for your fridge: a sheep with a number in each of her 25 beads, to color one a night.",
  },
  color: {
    title: "Color by number to print: what is Nora dreaming about?",
    description: "Free color by number pages for ages 4 to 8, with numbers, adding, taking away, or b and d. Do the math, color the beads, and see what Nora dreams about.",
    picture: "share-color.jpg",
    alt: "Nora, a sheep made of beads, is asleep under a dream full of math problems. Half of the beads are colored in, and it is a frog.",
  },
  "b-and-d": {
    title: "b and d worksheets, free to print: trace, find and color",
    description: "Six free pages for a child who mixes up b and d: a poster of a bed, b and d to trace, a path of b's, b or d with pictures, and one to color. Also as a PDF.",
    picture: "share-b-and-d.jpg",
    alt: "The word bed is a bed. b is its first post, d is its last, and Deb the cat is asleep in between.",
  },
  "b-and-d-ko": {
    title: "알파벳 b d 워크시트: 무료로 인쇄하는 여섯 장",
    description: "b랑 d를 자꾸 헷갈리는 아이를 위한 무료 프린트 여섯 장. 침대 포스터, b와 d 따라 쓰기, b 찾기, 그림 보고 고르기, 색칠하기. PDF로도 받을 수 있어요.",
    picture: "share-b-and-d.jpg",
    alt: "bed라는 글자가 침대예요. b가 첫 기둥, d가 끝 기둥이고, 그 사이에서 고양이 Deb이 자고 있어요.",
    lang: "ko",
  },
  dream: {
    title: "What do sheep dream about?",
    description: "Scroll into Nora's dream, and into the dream in it, and the dream in that one. How far down can you get?",
    picture: "share-dream.jpg",
    alt: "Nora, a sheep made of beads, dreams of Hank, who dreams of Viv, who dreams of Deb, who dreams of Jeff, who dreams of Nora.",
  },
  "2027": {
    title: "Someone sent you a sheep.",
    description: "2027 is the year of the sheep, and nobody has told her. Will you?",
    picture: "share-2027.jpg",
    alt: "It's the year of the sheep. Nora, a sheep made of beads, is fast asleep with four friends on her back.",
  },
  "2027-ko": {
    title: "양 한 마리가 도착했어요.",
    description: "2027년은 양의 해. 정작 양은 아직 몰라요. 눌러서 알려 주세요.",
    picture: "share-2027-ko.jpg",
    alt: "2027년은 양의 해. 구슬로 만든 양 노라가 친구 넷을 등에 업고 자고 있어요.",
    lang: "ko",
  },
  which: {
    title: "Which one is yours? Four questions about your child",
    description: "Shoes, grapes, a card for Grandma, and one more story. Is your child a Hank, a Viv, a Deb or a Jeff?",
    picture: "share-which.jpg",
    alt: "Which one is yours? Hank, Viv, Deb and Jeff, four animals made of beads.",
  },
  deb: {
    title: "Your child mixes up b and d: what helps",
    description: "Most children write some letters backwards while they learn, and most stop by the end of second grade. Three things to try at home, and when to talk to the teacher.",
    picture: "share-deb.jpg",
    alt: "Deb, a coral cat made of beads, mixes up b and d.",
  },
  viv: {
    title: "Your child reads the first letter and guesses the word: what helps",
    description: "Frog starts like fish, so it must be fish. Many beginning readers do this. Three things to try at home, and when to talk to the teacher.",
    picture: "share-viv.jpg",
    alt: "Viv, a yellow bunny made of beads, sees the word frog and thinks of a fish.",
  },
  hank: {
    title: "Your child counts everything from one: what helps",
    description: "Five beads and three more, and your child starts again at one. How to get to five, six, seven, eight: three things to try at home.",
    picture: "share-hank.jpg",
    alt: "Hank, a blue dinosaur made of beads, counts eight beads from one.",
  },
  jeff: {
    title: "Your child guesses instead of counting: what helps",
    description: "Nine! There are six. Why children guess how many there are, and three things to try at home.",
    picture: "share-jeff.jpg",
    alt: "Jeff, a green animal with an antenna, says nine. There are six beads.",
  },
  "a-hank": sent("Hank", "Hank counts everything from one.", "share-hank.jpg", "Hank, a blue dinosaur made of beads, counts eight beads from one."),
  "a-viv": sent("Viv", "Viv reads the first letter and guesses.", "share-viv.jpg", "Viv, a yellow bunny made of beads, sees the word frog and thinks of a fish."),
  "a-deb": sent("Deb", "Deb mixes up b and d.", "share-deb.jpg", "Deb, a coral cat made of beads, mixes up b and d."),
  "a-jeff": sent("Jeff", "Jeff answers before he counts.", "share-jeff.jpg", "Jeff, a green animal with an antenna, says nine. There are six beads."),
  privacy: {
    title: "Privacy policy · FiveStudy Kids",
    description: "What FiveStudy Kids keeps about a child and a parent, where, and how to delete it. No ads, no trackers, and nothing is sold.",
  },
  terms: {
    title: "Terms of use · FiveStudy Kids",
    description: "The terms for using FiveStudy Kids, in plain words.",
  },
} satisfies Record<string, Head>;

const escaped = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
/** Each page is a folder on the host, which sends /make on to /make/. */
const addressOf = (name: string) => SITE + (name && `${name}/`);

/** index.html with the head of another page. Throws when index.html no longer has a line this one changes. */
export function pageOf(html: string, name: keyof typeof HEADS): string {
  const { title, description, picture, alt, like = name, lang = "en" }: Head = HEADS[name];
  const put = (find: RegExp, value: string) => {
    if (!find.test(html)) throw new Error(`index.html has no ${find}`);
    html = html.replace(find, (_, before: string, after: string) => before + escaped(value) + after);
  };
  html = html.replace(/\n *<script type="application\/ld\+json">.*<\/script>/, "");
  put(/(<html lang=")[^"]*(")/, lang);
  put(/(<title>)[^<]*(<\/title>)/, title);
  put(/(<meta name="description" content=")[^"]*(")/, description);
  put(/(<link rel="canonical" href=")[^"]*(")/, addressOf(like));
  // The same page in the other language, so a search engine shows everybody their own.
  const [en, ko] = name.endsWith("-ko") ? [name.slice(0, -3), name] : [name, `${name}-ko`];
  if (ko in HEADS) {
    html = html.replace(/\n *<link rel="canonical"[^>]*>/, (line) =>
      line + [["en", en], ["ko", ko]].map(([of, page]) => line.replace(/<.*/, `<link rel="alternate" hreflang="${of}" href="${addressOf(page)}" />`)).join(""));
  }
  put(/(<meta property="og:url" content=")[^"]*(")/, addressOf(name));
  for (const kind of ['property="og', 'name="twitter']) {
    put(new RegExp(`(<meta ${kind}:title" content=")[^"]*(")`), title);
    put(new RegExp(`(<meta ${kind}:description" content=")[^"]*(")`), description);
    if (!picture || !alt) continue;
    put(new RegExp(`(<meta ${kind}:image" content=")[^"]*(")`), SITE + picture);
    put(new RegExp(`(<meta ${kind}:image:alt" content=")[^"]*(")`), alt);
  }
  return html;
}

/** For search engines: the pages to read, without the app's own screens. */
export const sitemap = () =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
    ["", ...Object.entries<Head>(HEADS).flatMap(([name, { like }]) => (like ? [] : [name]))].map((name) => `  <url><loc>${addressOf(name)}</loc></url>`).join("\n")
  }\n</urlset>\n`;

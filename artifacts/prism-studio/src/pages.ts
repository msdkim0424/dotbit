// What each page is called in its tab, in a search result and in a shared link. The build writes this into the page's own
// index.html (vite.config.ts), for everyone who reads a page without running it. "/" has its words in index.html itself.
export const SITE = "https://kids.fivestudy.com/";

export interface Head {
  title: string;
  description: string;
  /** The picture in a shared link, from public/, and what it shows. Without one it is the landing page's. */
  picture?: string;
  alt?: string;
  /** The page it is the same as, for a search engine. */
  like?: string;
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
  dream: {
    title: "What do sheep dream about?",
    description: "Scroll into Nora's dream, and into the dream in it, and the dream in that one. How far down can you get?",
    picture: "share-dream.jpg",
    alt: "Nora, a sheep made of beads, dreams of Hank, who dreams of Viv, who dreams of Deb, who dreams of Jeff, who dreams of Nora.",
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

/** The app itself: they have the head of the landing page. */
export const SCREENS = ["play", "parent"];

export const escaped = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
/** Each page is a folder on the host, which sends /make on to /make/. */
const addressOf = (name: string) => SITE + (name && `${name}/`);

/**
 * index.html as another page: its own head, and `words` for whoever doesn't run it (landing/plain.ts).
 * Throws when index.html no longer has a line this one changes.
 */
export function pageOf(html: string, name: keyof typeof HEADS, words: string): string {
  const { title, description, picture, alt, like = name }: Head = HEADS[name];
  const put = (find: RegExp, value: string, as = escaped) => {
    if (!find.test(html)) throw new Error(`index.html has no ${find}`);
    html = html.replace(find, (_, before: string, after: string) => before + as(value) + after);
  };
  put(/(<title>)[^<]*(<\/title>)/, title);
  put(/(<meta name="description" content=")[^"]*(")/, description);
  put(/(<link rel="canonical" href=")[^"]*(")/, addressOf(like));
  put(/(<meta property="og:url" content=")[^"]*(")/, addressOf(name));
  for (const kind of ['property="og', 'name="twitter']) {
    put(new RegExp(`(<meta ${kind}:title" content=")[^"]*(")`), title);
    put(new RegExp(`(<meta ${kind}:description" content=")[^"]*(")`), description);
    if (!picture || !alt) continue;
    put(new RegExp(`(<meta ${kind}:image" content=")[^"]*(")`), SITE + picture);
    put(new RegExp(`(<meta ${kind}:image:alt" content=")[^"]*(")`), alt);
  }
  put(/(<noscript>)[^<]*(<\/noscript>)/, words, String);
  return html;
}

/** For search engines: the pages to read, without the app's own screens. */
export const sitemap = () =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
    ["", ...Object.entries<Head>(HEADS).flatMap(([name, { like }]) => (like ? [] : [name]))].map((name) => `  <url><loc>${addressOf(name)}</loc></url>`).join("\n")
  }\n</urlset>\n`;

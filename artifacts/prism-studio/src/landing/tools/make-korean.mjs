// Saves public/fonts/jua-korean.woff2: Jua (SIL Open Font License) with the letters of /2027-ko, of the titles on /b-and-d-ko, and the
// syllables of nearly every Korean name, because one goes into the title. Gabarito has no Korean.
// Run: node src/landing/tools/make-korean.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { WORDS } from "../sheets.ts";

const at = (path) => new URL(`../../../${path}`, import.meta.url);
const NAMES =
  "가각간갈감강갱건걸검겸경계고곤골공곽관광교구국군궁권귀규균근금기길김나낙난남내너네녀노누늘니다단달담당대덕도독돈동두둘드들디라란람랑래량러레려련령례로론롱루류륜률르름릉리린림마막만말망매맹명모목몽묘무묵문미민바박반방배백범법벽변별병보복본봄봉부분비빈빛사산삼상새샘서석선설섬섭성세셈소손솔송수숙순술숭슬승시식신실심아악안알암애앤야약양어억언얼엄업에엘여역연열염엽영예오옥온올옹와완왕외용우욱운울웅원월위유육윤율융은을음응의이익인일임입잎자작잔잠장재저적전정제조족종좌주죽준중즈지직진질집차찬창채처천철청체초촌총추춘출충취치칠침카타탁탄탐태택터테토통투트파판팔패편평포표풍프피필하학한할함합해핸행향허헌혁현협형혜호홍화환황회효후훈휘휴희히힘" +
  "엄마아빠할머니할아버지이모고모삼촌숙부누나언니오빠형동생네집가족선생님유치원반친구들외증조시댁";
const { title, all, pdf, help, end, play } = WORDS["b-and-d-ko"];
const said = [readFileSync(at("src/landing/card.ts"), "utf8"), title, all, pdf, help, end, play, NAMES].join("");
const letters = [...new Set(said.match(/[가-힣]/g))].sort().join("");
// Google sends the smallest file only to a browser that can read it.
const headers = { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36" };
const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Jua&text=${encodeURIComponent(letters)}`, { headers })).text();
const font = Buffer.from(await (await fetch(/url\(([^)]+)\) format\('woff2'\)/.exec(css)[1])).arrayBuffer());
writeFileSync(at("public/fonts/jua-korean.woff2"), font);
console.log(`${letters.length} letters, ${font.length} bytes`);

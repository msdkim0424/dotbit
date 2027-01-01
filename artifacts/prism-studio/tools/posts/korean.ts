// The two about reading, for parents in Korea who do English with their child at home. The advice is the same, and so are the pages
// it comes from. shoot.mjs gets the letters of Jua that are in this file.
import type { Words } from "./posts";

const end = { finds: ["3일이면", "알 수 있어요."], what: "매일 밤 10분. 4~8세 수학, 읽기, 쓰기. 영어로 해요." };

export const KOREAN: Partial<Record<"hank" | "viv" | "deb" | "jeff", Words>> = {
  deb: {
    asks: ["우리 아이도", "b랑 d를", "헷갈리나요?"],
    size: 170,
    helps: [
      ["한 번에 한 글자만", "b부터 시작하세요. b가 쉬워질 때까지 d는 그냥\u00a0두세요."],
      ["크게 써 보기", "모래 위에, 김 서린 창문에, 공중에요. 쓰면서 소리도 같이 내 보세요."],
      ["방망이 먼저, 그다음 공", "b는 선을 먼저 긋고, 둥근 부분은 그다음이에요. 방망이 먼저, 그다음 공."],
    ],
    more: ["다들 한 번씩 뒤집어 써요.", "글자를 배울 때는 대부분 그래요. 미국에서는 2학년이 끝날 무렵이면 거의 사라진다고 해요. 그것만으로 난독증이라고 하지는 않아요.", "출처: Understood"],
    ...end,
  },
  viv: {
    asks: ["우리 아이도", "첫 글자만 보고", "찍나요?"],
    size: 152,
    helps: [
      ["끝까지 읽기", "“맞아, fish처럼 시작하지. 이제 소리를 하나씩 내\u00a0볼까? f,\u00a0r,\u00a0o,\u00a0g.”"],
      ["그림은 마지막에", "읽는 동안에는 그림을 가려 두세요. 다 읽고 나서 그림으로 확인해요."],
      ["한 글자만 바꾸기", "mat을 쓰고 sat, sag, sap으로 바꿔 가면서 하나씩 읽어 보세요."],
    ],
    more: ["처음에는 많은 아이들이 그래요.", "아는 글자 몇 개만 읽고, 나머지는 짐작하는\u00a0거예요.", "출처: American Educator"],
    ...end,
  },
};

// The one place that maps an item to the screen that asks it.
// A new item kind gets its component here and nowhere else.
import type { Item } from "../engine";
import type { TaskProps } from "./shared";
import { MathTask } from "./MathTask";
import { LetterTask, ReadTask } from "./PickTasks";
import { SoundsTask } from "./SoundsTask";
import { WriteTask } from "./WriteTask";

export function TaskFor({ item, ...props }: TaskProps<Item>) {
  switch (item.kind) {
    case "count":
    case "add":
      return <MathTask item={item} {...props} />;
    case "sounds":
      return <SoundsTask item={item} {...props} />;
    case "letter":
      return <LetterTask item={item} {...props} />;
    case "read":
      return <ReadTask item={item} {...props} />;
    case "write":
      return <WriteTask item={item} {...props} />;
  }
}

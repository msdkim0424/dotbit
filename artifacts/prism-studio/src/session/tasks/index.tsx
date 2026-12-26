// The one place that maps an item to the screen that asks it.
// A new item kind gets its component here and nowhere else.
import type { Item } from "../engine";
import type { TaskProps } from "./shared";
import { MathTask } from "./MathTask";
import { LetterTask, ReadTask } from "./PickTasks";
import { SoundsTask } from "./SoundsTask";
import { WriteTask } from "./WriteTask";
import { BondTask, CompareTask, FlashTask, MakeTenTask, StepTask, TakeTask, TeenTask } from "./NumberTasks";
import { MatchTask, SightTask } from "./ListenTasks";
// Grade 1-2 math
import {
  Add20Task, Add2dTask, ClockTask, CoinsTask, Compare2dTask, DoubleTask, MissingTask, PlaceTask, ShapeTask, SkipTask,
  StoryTask, Take20Task, Take2dTask, TenMoreTask,
} from "./MathTasks2";

export function TaskFor({ item, ...props }: TaskProps<Item>) {
  switch (item.kind) {
    case "count":
    case "add":
      return <MathTask item={item} {...props} />;
    case "flash":
      return <FlashTask item={item} {...props} />;
    case "compare":
      return <CompareTask item={item} {...props} />;
    case "step":
      return <StepTask item={item} {...props} />;
    case "teen":
      return <TeenTask item={item} {...props} />;
    case "take":
      return <TakeTask item={item} {...props} />;
    case "bond":
      return <BondTask item={item} {...props} />;
    case "make-ten":
      return <MakeTenTask item={item} {...props} />;
    case "sounds":
      return <SoundsTask item={item} {...props} />;
    case "match":
      return <MatchTask item={item} {...props} />;
    case "letter":
      return <LetterTask item={item} {...props} />;
    case "read":
      return <ReadTask item={item} {...props} />;
    case "sight":
      return <SightTask item={item} {...props} />;
    case "write":
      return <WriteTask item={item} {...props} />;
    // Grade 1-2 math
    case "double":
      return <DoubleTask item={item} {...props} />;
    case "add-20":
      return <Add20Task item={item} {...props} />;
    case "take-20":
      return <Take20Task item={item} {...props} />;
    case "missing":
      return <MissingTask item={item} {...props} />;
    case "story":
      return <StoryTask item={item} {...props} />;
    case "place":
      return <PlaceTask item={item} {...props} />;
    case "compare-2d":
      return <Compare2dTask item={item} {...props} />;
    case "skip":
      return <SkipTask item={item} {...props} />;
    case "ten-more":
      return <TenMoreTask item={item} {...props} />;
    case "add-2d":
      return <Add2dTask item={item} {...props} />;
    case "take-2d":
      return <Take2dTask item={item} {...props} />;
    case "clock":
      return <ClockTask item={item} {...props} />;
    case "coins":
      return <CoinsTask item={item} {...props} />;
    case "shape":
      return <ShapeTask item={item} {...props} />;
  }
}

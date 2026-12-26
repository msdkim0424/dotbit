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
// Grade 1-2 reading
import { DecodeTask, FitTask, OrderTask, PhraseTask, QuestionTask, RhymeTask } from "./ReadTasks2";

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
    // Grade 1-2 reading
    case "decode":
      return <DecodeTask item={item} {...props} />;
    case "phrase":
      return <PhraseTask item={item} {...props} />;
    case "question":
      return <QuestionTask item={item} {...props} />;
    case "rhyme":
      return <RhymeTask item={item} {...props} />;
    case "fit":
      return <FitTask item={item} {...props} />;
    case "order":
      return <OrderTask item={item} {...props} />;
  }
}

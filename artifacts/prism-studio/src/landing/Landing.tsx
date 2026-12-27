// The page parents land on. Every claim here should be true of the app today.
import React, { useEffect } from "react";
import { ArrowRight, BookOpen, Moon, NotebookPen, Pencil, ShieldCheck, Sparkles, Sigma } from "lucide-react";
import { BuddyStage } from "../components/DotBitCreature";
import { DotPicture } from "../session/DotPicture";
import { CountDemo } from "./CountDemo";
import { FIVESTUDY_URL, href, SiteFooter, SiteHeader, useTitle } from "./site";

const EXAMPLE_NOTE = {
  headline: "Noor played for 9 minutes and tried 12 puzzles.",
  points: [
    { label: "Going well", text: "Started adding on from a number instead of counting everything from one. That's a big step." },
    { label: "Still tricky", text: "Noor sometimes misses one when counting a scattered group." },
    { label: "Try this tomorrow", text: "Scatter six coins and count them by sliding each one to the side." },
  ],
};

// Plain facts for a parent deciding in ten seconds. Each one has to stay true of the app.
const FACTS = [
  { title: "For ages 4 to 8.", text: "The buddy reads everything out loud, so your child doesn't need to read yet." },
  { title: "Ten minutes a night.", text: "The session ends by itself, so bedtime stays bedtime." },
  { title: "Math, reading and writing.", text: "From counting, letter sounds and tracing up to two-digit sums, short stories and spelling." },
  { title: "No ads, ever.", text: "And no trackers following your child around the internet." },
  { title: "No AI chat with your child.", text: "The buddy only says lines we wrote." },
  { title: "Works offline.", text: "After the first visit, tonight's ten minutes open without a connection." },
];

const STEPS = [
  {
    icon: Sparkles,
    title: "Your child picks a buddy",
    text: "Pip, Mochi, Bibo or Lumi. The buddy reads everything out loud, so your child doesn't need to read yet.",
  },
  {
    icon: Moon,
    title: "About ten minutes, then it stops",
    text: "A dozen short puzzles that take turns between numbers, sounds, reading and writing. The session ends by itself, so bedtime stays bedtime.",
  },
  {
    icon: NotebookPen,
    title: "You get a short note",
    text: "What went well, what's still tricky, and one small thing to try at home tomorrow. Share it with anyone who helps at bedtime.",
  },
];

const STRANDS = [
  {
    icon: Sigma,
    tone: "bg-sky-tint",
    title: "Numbers",
    text: "Counting to ten first. Later, adding and taking away two-digit numbers, telling the time, coins and shapes.",
  },
  {
    icon: BookOpen,
    tone: "bg-coral-tint",
    title: "Sounds and reading",
    text: "Hearing each sound in a word first. Later, reading words like sun and dog, then sentences and short stories.",
  },
  {
    icon: Pencil,
    tone: "bg-sun-tint",
    title: "Writing",
    text: "Tracing letters with a finger first, starting in the right place. Later, spelling words and building sentences.",
  },
];

function PlayButton({ children = "Try tonight free" }: { children?: React.ReactNode }) {
  return (
    <a href={href("play")} className="key key-brand h-16 px-8 text-[20px] rounded-[1.25rem]">
      {children} <ArrowRight className="w-6 h-6" strokeWidth={2.75} />
    </a>
  );
}

export default function Landing() {
  useTitle("FiveStudy Kids: ten minutes a night of math, reading and writing for ages 4 to 8");
  useEffect(() => {
    // Bibo's blue sits closest to FiveStudy's own; the session switches to the child's buddy.
    document.documentElement.dataset.buddy = "bibo";
  }, []);

  return (
    <div className="min-h-dvh">
      <SiteHeader />

      <main>
        {/* Hero */}
        <section className="max-w-[1120px] mx-auto px-5 sm:px-8 pt-8 sm:pt-12 pb-14 grid lg:grid-cols-[1.25fr_1fr] gap-10 lg:gap-12 items-center">
          <div className="flex flex-col gap-6">
            <p className="text-[16px] font-extrabold text-brand">From the makers of FiveStudy, for children 4 to 8</p>
            <h1 className="text-[36px] sm:text-[52px] lg:text-[50px] xl:text-[58px] font-black leading-[1.05] tracking-tight">
              Ten minutes a night with a buddy who notices how your child thinks.
            </h1>
            <p className="text-[19px] sm:text-[21px] font-bold text-ink-2 leading-relaxed max-w-[34rem]">
              FiveStudy Kids is a short nightly session of math, reading and writing. Your child plays with a
              pixel buddy. When it ends, you get a note about what clicked and what to try tomorrow.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <PlayButton />
              <a href={href("parent")} className="key key-white h-16 px-7 text-[19px] rounded-[1.25rem] max-sm:hidden">
                Parents sign in
              </a>
            </div>
            <p className="text-[15px] font-bold text-ink-3">
              No account needed to start. Works on iPad, phones and computers, and offline after the first visit.
            </p>
          </div>

          <div className="stage rounded-[2rem] overflow-hidden p-2 sm:p-3 shadow-[0_30px_60px_-30px_rgb(27_23_64/0.6)]">
            <BuddyStage
              cast={[{ species: "pip" }, { species: "mochi", mood: "celebrating" }, { species: "bibo" }, { species: "lumi", mood: "speaking" }]}
              cols={58}
              rows={14}
              label="The four buddies: Pip, Mochi, Bibo and Lumi"
            />
            <div className="grid grid-cols-3 gap-2 sm:gap-3 p-2 sm:p-3">
              {[
                { picture: "🐶", label: "dog" },
                { picture: "☀️", label: "sun" },
                { picture: "🐸", label: "frog" },
              ].map((p) => (
                <figure key={p.label} className="rounded-[1.25rem] bg-white/95 p-2 sm:p-3 flex flex-col items-center gap-1">
                  <DotPicture picture={p.picture} label={p.label} className="w-full max-w-[7.5rem] aspect-square" />
                  <figcaption className="text-[18px] sm:text-[22px] font-black tracking-wide">{p.label}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* The short version */}
        <section aria-labelledby="short" className="max-w-[1120px] mx-auto px-5 sm:px-8 pb-14 sm:pb-20">
          <h2 id="short" className="sr-only">The short version</h2>
          <ul className="card p-6 sm:p-9 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5">
            {FACTS.map((f) => (
              <li key={f.title} className="flex flex-col gap-1">
                <strong className="text-[19px] font-black leading-snug">{f.title}</strong>
                <span className="text-[16px] font-bold text-ink-2 leading-relaxed">{f.text}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Try one */}
        <section aria-labelledby="try" className="bg-white/60">
          <div className="max-w-[1120px] mx-auto px-5 sm:px-8 py-14 sm:py-20 grid lg:grid-cols-[1fr_1.1fr] gap-10 items-center">
            <div className="flex flex-col gap-5">
              <h2 id="try" className="text-[32px] sm:text-[42px] font-black leading-tight tracking-tight">
                It sees how, not just whether.
              </h2>
              <p className="text-[18px] sm:text-[20px] font-bold text-ink-2 leading-relaxed">
                Two children can both answer 7. One counted every dot from one. The other started at 5 and counted on.
                The buddy watches which dots get touched, and in what order, so it can tell those apart and choose the
                next puzzle for that child.
              </p>
              <p className="text-[18px] sm:text-[20px] font-bold text-ink-2 leading-relaxed">
                A missed puzzle comes back later that night with new numbers, and again the next day. Something only
                counts as learned once it's right again on a later day. Then it gets checked again after three days, a
                week, two weeks and a month.
              </p>
              <p className="text-[16px] font-extrabold text-ink">
                Try the puzzle. It runs on the same tutor your child plays with.
              </p>
            </div>
            <CountDemo />
          </div>
        </section>

        {/* How it works */}
        <section aria-labelledby="how" className="max-w-[1120px] mx-auto px-5 sm:px-8 py-14 sm:py-20">
          <h2 id="how" className="text-[32px] sm:text-[42px] font-black leading-tight tracking-tight">How a night goes</h2>
          <ol className="mt-8 grid md:grid-cols-3 gap-4 sm:gap-5">
            {STEPS.map((s, i) => (
              <li key={s.title} className="card p-6 sm:p-7 flex flex-col gap-3">
                <span className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-full bg-brand text-white flex items-center justify-center text-[20px] font-black">{i + 1}</span>
                  <s.icon className="w-6 h-6 text-ink-2" strokeWidth={2.5} aria-hidden="true" />
                </span>
                <h3 className="text-[22px] font-black leading-tight">{s.title}</h3>
                <p className="text-[17px] font-bold text-ink-2 leading-relaxed">{s.text}</p>
              </li>
            ))}
          </ol>

          <div className="mt-12 grid md:grid-cols-3 gap-4 sm:gap-5">
            {STRANDS.map((s) => (
              <div key={s.title} className={`rounded-[1.75rem] ${s.tone} p-6 sm:p-7 flex flex-col gap-2`}>
                <s.icon className="w-7 h-7" strokeWidth={2.5} aria-hidden="true" />
                <h3 className="text-[21px] font-black">{s.title}</h3>
                <p className="text-[17px] font-bold text-ink-2 leading-relaxed">{s.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* The note */}
        <section aria-labelledby="note" className="bg-white/60">
          <div className="max-w-[1120px] mx-auto px-5 sm:px-8 py-14 sm:py-20 grid lg:grid-cols-[1fr_1.1fr] gap-10 items-center">
            <div className="flex flex-col gap-5">
              <h2 id="note" className="text-[32px] sm:text-[42px] font-black leading-tight tracking-tight">
                What you read after bedtime
              </h2>
              <p className="text-[18px] sm:text-[20px] font-bold text-ink-2 leading-relaxed">
                Every note is written from what your child actually did that night: which mistakes came up more than
                once, what they fixed by themselves, and what they've started doing differently. The suggestions use
                things you already have at home, like spoons, coins and stairs.
              </p>
              <p className="text-[15px] font-bold text-ink-3">An example note. The name is made up.</p>
            </div>
            <article className="card p-6 sm:p-9 flex flex-col gap-6" aria-label="Example nightly note">
              <h3 className="text-[25px] sm:text-[30px] font-black leading-tight tracking-tight">{EXAMPLE_NOTE.headline}</h3>
              {EXAMPLE_NOTE.points.map((p) => (
                <section key={p.label}>
                  <h4 className="text-[16px] font-extrabold text-ink-2">{p.label}</h4>
                  <p className="mt-1 text-[19px] sm:text-[20px] font-bold leading-snug">{p.text}</p>
                </section>
              ))}
            </article>
          </div>
        </section>

        {/* Privacy */}
        <section aria-labelledby="privacy" className="max-w-[1120px] mx-auto px-5 sm:px-8 py-14 sm:py-20">
          <div className="brand-band rounded-[2rem] p-7 sm:p-12 grid md:grid-cols-[auto_1fr] gap-6 sm:gap-10 items-start">
            <ShieldCheck className="w-14 h-14 text-sun" strokeWidth={2.25} aria-hidden="true" />
            <div className="flex flex-col gap-5">
              <h2 id="privacy" className="text-[30px] sm:text-[38px] font-black leading-tight tracking-tight">
                Your child's nights stay yours
              </h2>
              <ul className="grid sm:grid-cols-2 gap-x-8 gap-y-4 text-[17px] sm:text-[18px] font-bold leading-relaxed text-white/90">
                <li><strong className="text-white">No account needed.</strong> Without one, your child's name and progress stay on this device and are never sent to us.</li>
                <li><strong className="text-white">Sign in only if you want to.</strong> A parent account keeps progress in step across your devices, and you can delete it any time.</li>
                <li><strong className="text-white">No ads, no trackers.</strong> Nothing is sold, and nothing follows your child around the internet.</li>
                <li><strong className="text-white">Nothing listens.</strong> FiveStudy Kids never turns on the microphone or camera. The buddy talks through recordings or your device's own voice.</li>
              </ul>
              <a href={href("privacy")} className="self-start inline-flex items-center min-h-12 text-[17px] font-extrabold text-white underline underline-offset-4">
                Read the privacy policy
              </a>
            </div>
          </div>
        </section>

        {/* The parent brand, for older brothers and sisters */}
        <section aria-labelledby="older" className="max-w-[1120px] mx-auto px-5 sm:px-8 pb-14 sm:pb-20">
          <div className="card p-6 sm:p-9 flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-7">
            <img src={`${import.meta.env.BASE_URL}fivestudy-mark.webp`} alt="" width={64} height={64} className="w-16 h-16 shrink-0" />
            <div className="flex flex-col gap-1.5 min-w-0">
              <h2 id="older" className="text-[24px] sm:text-[28px] font-black leading-tight tracking-tight">
                Older kids at home?
              </h2>
              <p className="text-[17px] font-bold text-ink-2 leading-relaxed">
                FiveStudy Kids comes from FiveStudy, a study app for high-school students preparing for AP and SAT
                exams. It's a separate app with its own account.
              </p>
            </div>
            <a href={FIVESTUDY_URL} className="key key-white h-14 px-6 text-[18px] rounded-[1.25rem] sm:ml-auto shrink-0 self-start sm:self-center">
              Visit fivestudy.com <ArrowRight className="w-5 h-5" strokeWidth={2.75} />
            </a>
          </div>
        </section>

        {/* Last call */}
        <section className="max-w-[1120px] mx-auto px-5 sm:px-8 pb-6 sm:pb-10 flex flex-col items-center text-center gap-6">
          <h2 className="text-[32px] sm:text-[44px] font-black leading-tight tracking-tight max-w-[40rem]">
            Start tonight. It takes about ten minutes.
          </h2>
          <PlayButton>Play tonight's ten minutes</PlayButton>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

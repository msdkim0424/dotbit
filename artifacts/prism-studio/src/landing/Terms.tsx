import React from "react";
import { CONTACT, LegalPage, OPERATOR, Part } from "./Legal";

export default function Terms() {
  return (
    <LegalPage
      title="Terms of use"
      intro="These terms are the agreement between you and FiveStudy Kids when you or your child use the app. We've kept them short."
    >
      <Part title="Who we are">
        <p>FiveStudy Kids is run by {OPERATOR}. When these terms say "we" or "FiveStudy Kids", they mean us.</p>
      </Part>

      <Part title="Who FiveStudy Kids is for">
        <p>
          FiveStudy Kids is for children about 4 to 8, used with a parent or guardian. Accounts are for adults only: by
          creating one, you confirm you're at least 18 and the parent or guardian of any child you add.
        </p>
      </Part>

      <Part title="What FiveStudy Kids is, and isn't">
        <p>
          FiveStudy Kids is a practice tool for numbers, sounds, reading and writing. The nightly notes describe what happened
          in one session. They are not a test, a diagnosis or a professional assessment. If you have concerns about
          your child's development or learning, talk to their teacher or a specialist.
        </p>
      </Part>

      <Part title="Price">
        <p>
          FiveStudy Kids is free to try. If we add paid plans, we'll show what's included and the price before you pay
          anything, and you can cancel whenever you like.
        </p>
      </Part>

      <Part title="Using FiveStudy Kids fairly">
        <ul>
          <li>Use it for your own family, not to resell or copy it.</li>
          <li>Don't try to get into other families' information or break the app.</li>
          <li>Keep your sign-in to yourself. You're responsible for what happens in your account.</li>
        </ul>
      </Part>

      <Part title="Your information">
        <p>
          Your family's information stays yours. How we handle it is in our privacy policy, which is part of these
          terms.
        </p>
      </Part>

      <Part title="The app itself">
        <p>
          The buddies, puzzles, words and code belong to FiveStudy Kids. We're always improving the app, so features may
          change. We try hard to keep it working, but we can't promise it will always be available or free of mistakes,
          and we provide it as it is.
        </p>
        <p>
          As far as the law allows, FiveStudy Kids isn't responsible for indirect losses from using the app, and our total
          responsibility to you is limited to what you paid us in the last 12 months.
        </p>
      </Part>

      <Part title="Ending">
        <p>
          You can stop using FiveStudy Kids and delete your account at any time. We may close an account that breaks these
          terms, and we'll tell you why.
        </p>
      </Part>

      <Part title="Changes and contact">
        <p>
          If we change these terms we'll update the date at the top and tell account holders about important changes
          before they apply. These terms are governed by the laws of the Republic of Korea. Questions: {CONTACT}.
        </p>
      </Part>
    </LegalPage>
  );
}

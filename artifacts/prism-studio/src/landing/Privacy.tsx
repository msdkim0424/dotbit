import React from "react";
import { CONTACT, LegalPage, OPERATOR, Part } from "./Legal";

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy policy"
      intro="FiveStudy Kids is made for young children, so we collect as little as we can, only through a parent, and only to run FiveStudy Kids. It is a separate app from FiveStudy for older students, with its own sign-in and its own data. Here is exactly what that means."
    >
      <Part title="Who we are">
        <p>FiveStudy Kids is run by {OPERATOR}. We are responsible for the information described here.</p>
      </Part>

      <Part title="The short version">
        <ul>
          <li>You can use FiveStudy Kids without an account. Then nothing about your child is sent to us.</li>
          <li>If a parent signs in, we keep the child's progress so it follows them to other devices.</li>
          <li>No ads. No third-party trackers or analytics. We never sell or rent anyone's information.</li>
          <li>
            The microphone stays off unless a parent turns on talking to Nora, the sheep. Then a child's voice is turned into
            words on the device itself, and it never reaches us. FiveStudy Kids never uses the camera.
          </li>
          <li>You can delete everything at any time.</li>
        </ul>
      </Part>

      <Part title="Without an account">
        <p>
          When your child plays without a parent account, FiveStudy Kids saves these things in your browser's own storage on
          that device: the first name or nickname you typed, the buddy they chose, which puzzles they've done and how
          they answered, which nights they played, the bead they picked each night, and the notes written for you after
          each session.
        </p>
        <p>
          This stays on the device. It is not sent to us. To remove it, delete your child's data on the parent page,
          or clear this site's data in your browser settings.
        </p>
      </Part>

      <Part title="With a parent account">
        <p>Only a parent or guardian can create an account. We store:</p>
        <ul>
          <li>The parent's email address, so you can sign in.</li>
          <li>For each child you add: the first name or nickname you choose, and their buddy.</li>
          <li>
            Their progress: puzzles tried, how they answered, which nights they played, the bead they picked each night,
            and their nightly notes.
          </li>
        </ul>
        <p>
          To keep you signed in, your browser holds two cookies: the sign-in, and one that says it is there. They are used for
          nothing else: no tracking, and no other site can read them. Signing out removes both.
        </p>
        <p>
          We use this only to run FiveStudy Kids for your family: to pick the next puzzle, keep devices in step, and show you
          the notes. We don't ask children for an email address, a photo, their location or any other contact
          details, and there is no way for children to talk to other people in FiveStudy Kids.
        </p>
      </Part>

      <Part title="Children's privacy">
        <p>
          FiveStudy Kids is meant for children under 13, used with a parent or guardian. Children can play without giving us
          anything. Information about a child reaches us only when a parent signs in and chooses to keep it in their
          account. As a parent you can review your child's information on the parent page, ask us to stop
          keeping it, or delete it, at any time.
        </p>
        <p>
          If you think a child gave us information without a parent, email us at {CONTACT} and we'll delete it.
        </p>
      </Part>

      <Part title="Talking to Nora">
        <p>
          This is off until a parent or legal guardian turns it on, on the parent page, for that one device. Then, once
          a night, after a sum your child gets right, Nora asks "How did you know?" and listens to the answer.
        </p>
        <ul>
          <li>The microphone is on only while the big microphone button is lit.</li>
          <li>
            A program on the device turns your child's voice into words. The sound and the words are dropped straight
            after. They are never saved, and never sent to us or to anyone else.
          </li>
          <li>
            What we keep is the kind of answer, such as "counted", and the sum it was about. It goes in your note, which
            is kept the same way as your other notes.
          </li>
          <li>We never use a child's voice to work out who they are, and never to train anything.</li>
          <li>Turn it off on the parent page at any time. That also removes the program from the device.</li>
        </ul>
      </Part>

      <Part title="Nora's voice">
        <p>
          Nora talks using short recordings that ship with FiveStudy Kids, or the voice built into your device. We
          made the recordings ahead of time from our own script, with a computer voice we designed. It isn't a copy of
          a real person, and no child's name, voice or answers were used to make it. We only use voices that work on the
          device itself, so what Nora says to your child isn't sent anywhere.
        </p>
      </Part>

      <Part title="Who else is involved">
        <p>We don't use advertising networks, social media plugins or third-party analytics. These companies help us run FiveStudy Kids, as they do FiveStudy:</p>
        <ul>
          <li><strong>Replit</strong>, our hosting provider, runs the app and our server. Like any website host, it sees basic request details such as IP addresses in its server logs.</li>
          <li><strong>Neon</strong>, the database Replit provides, stores parent accounts and synced progress.</li>
          <li><strong>Resend</strong> sends the sign-in emails, so it receives the parent's email address.</li>
        </ul>
        <p>They may use this information only to provide their service to us. Our fonts and pictures are served by FiveStudy Kids itself, not by outside services.</p>
      </Part>

      <Part title="Keeping it safe">
        <p>
          Everything travels over an encrypted connection. Each family's information can only be read when signed in
          as that family. If we ever learn of a breach affecting your information, we'll tell you.
        </p>
      </Part>

      <Part title="Deleting your information">
        <p>
          On the parent page you can delete a child's progress or your whole account. Deleting removes it from
          our database. You can also email {CONTACT} and we'll delete it for you and confirm when it's done.
        </p>
      </Part>

      <Part title="For families in Korea">
        <p>
          FiveStudy Kids follows Korea's Personal Information Protection Act. A child under 14 never gives us information
          directly: their information is kept in an account only when a parent or legal guardian signs in and chooses
          to keep it, and doing so is the guardian's consent. A guardian can see, correct, stop or delete it at any
          time on the parent page or by email. Talking to Nora needs the guardian's yes on each device, and what the
          child says never leaves it.
        </p>
        <p>
          We keep information only while your account exists. When you delete a child or your account, it is removed
          from our database straight away.
        </p>
        <p>
          Our service providers store information outside Korea. In Singapore: Replit (the app, our server and its
          logs) and Neon (the database: parent email, children's nicknames, progress and notes). In the United
          States: Resend (the parent's email address, to send sign-in emails). Information goes to them over an
          encrypted connection when the app syncs or an email is sent. Replit and Neon keep it until you delete it;
          Resend keeps its record of the emails it sent under its own terms.
        </p>
        <p>
          Person responsible for personal information (개인정보 보호책임자): Min Sang Kim, {CONTACT}.
        </p>
      </Part>

      <Part title="Changes and contact">
        <p>
          If we change this policy we'll update the date at the top, and if a change affects information we already
          hold, we'll ask parents before it applies. Questions: {CONTACT}.
        </p>
      </Part>
    </LegalPage>
  );
}

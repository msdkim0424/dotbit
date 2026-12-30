// Layout for the privacy policy and terms. Plain words first, and every sentence true of the app today.
import React from "react";
import { GROUND, useGround } from "../lib/ground";
import { SiteFooter, SiteHeader, useTitle } from "./site";
import "./legal.css";

export const CONTACT = "support@fivestudy.com";
export const UPDATED = "December 30, 2026";
// The same operator as FiveStudy (owner, December 26, 2026), copied from FiveStudy's
// privacyPolicyContent.ts, which takes it from the certificate of business registration.
export const OPERATOR =
  "FiveStudy (파이브스터디), a sole proprietorship represented by Min Sang Kim, business registration number 835-07-03644, 203, 25 Bongeunsa-ro 34-gil, Gangnam-gu, Seoul 06137, Republic of Korea";

export function LegalPage({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  useTitle(`${title} · FiveStudy Kids`);
  useGround(GROUND.white);
  return (
    <>
      <SiteHeader />
      <main className="legal">
        <h1>{title}</h1>
        <p>Last updated {UPDATED}</p>
        <p>{intro}</p>
        {children}
      </main>
      <SiteFooter />
    </>
  );
}

export const Part = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section>
    <h2>{title}</h2>
    {children}
  </section>
);

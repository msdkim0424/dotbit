// Layout for the privacy policy and terms. Plain words first, and every sentence true of the app today.
import React from "react";
import { SiteFooter, SiteHeader, useTitle } from "./site";

export const CONTACT = "support@fivestudy.com";
export const UPDATED = "December 27, 2026";
// The same operator as FiveStudy (owner, December 26, 2026), copied from FiveStudy's
// privacyPolicyContent.ts, which takes it from the certificate of business registration.
export const OPERATOR =
  "FiveStudy (파이브스터디), a sole proprietorship represented by Min Sang Kim, business registration number 835-07-03644, 203, 25 Bongeunsa-ro 34-gil, Gangnam-gu, Seoul 06137, Republic of Korea";

export function LegalPage({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  useTitle(`${title} · FiveStudy Kids`);
  React.useEffect(() => {
    document.documentElement.dataset.buddy = "bibo"; // same FiveStudy blue page as the landing
  }, []);
  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <main className="max-w-[760px] mx-auto px-5 sm:px-8 pt-10 sm:pt-14">
        <article className="card p-6 sm:p-10 legal">
          <h1 className="text-[34px] sm:text-[44px] font-black leading-tight tracking-tight">{title}</h1>
          <p className="mt-2 text-[15px] font-bold text-ink-3">Last updated {UPDATED}</p>
          <p className="mt-6 text-[19px] font-bold leading-relaxed">{intro}</p>
          <div className="mt-4 flex flex-col">{children}</div>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}

export function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-[23px] font-black leading-tight">{title}</h2>
      <div className="mt-2 flex flex-col gap-3 text-[17px] font-medium leading-relaxed text-ink [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5 [&_strong]:font-extrabold">
        {children}
      </div>
    </section>
  );
}

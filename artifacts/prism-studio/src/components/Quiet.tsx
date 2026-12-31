// While something is on its way: Nora, and what it is.
import React from "react";
import { LiveBuddy } from "../beads/LiveBuddy";
import { SiteHeader } from "../landing/site";
import { GROUND, useGround } from "../lib/ground";
import { Hill } from "./Hill";
import "./scene.css";

export function Quiet({ title, text }: { title: string; text?: string | null }) {
  useGround(GROUND.sun);
  return (
    <main className="scene">
      <SiteHeader>{null}</SiteHeader>
      <div className="scene-top">
        <h1 role="status">{title}</h1>
        {text && <p role="status">{text}</p>}
      </div>
      <div className="stand">
        <LiveBuddy who="nora" />
        <Hill />
      </div>
    </main>
  );
}

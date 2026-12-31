// On an iPhone or an iPad, only the person holding it can put something on the home screen. This says how.
import React, { useEffect, useRef } from "react";
import { Share, SquarePlus } from "lucide-react";

export function AddToHome({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} aria-labelledby="add-to-home" className="ask" onClose={onClose}>
      <h2 id="add-to-home">Put Nora on the home screen</h2>
      <ol>
        <li>
          <Share aria-hidden="true" />
          <span>Press Share in your browser.<small>It can be in the menu next to the address.</small></span>
        </li>
        <li>
          <SquarePlus aria-hidden="true" />
          <span>Press Add to Home Screen.<small>It can be under View More.</small></span>
        </li>
      </ol>
      <div><button type="button" className="key key-act" onClick={() => dialog.current?.close()}>Done</button></div>
    </dialog>
  );
}

"use client";

import { useEffect } from "react";
import { attach } from "./corner-script.js";

/** Wakes the corner it is in. It draws nothing: what the corner does is plain script, shared with the page outside the app. */
export default function Wake() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-sl-corner]");
    return root ? attach(root) : undefined;
  }, []);
  return null;
}

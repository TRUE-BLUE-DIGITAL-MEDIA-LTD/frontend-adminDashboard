import type { ReactNode } from "react";
import RotaTabs from "./RotaTabs";

type Props = {
  /** "full" uses the whole screen (grids and tables); "centered" keeps reading-width content in the middle. */
  width?: "full" | "centered";
  children: ReactNode;
};

/** Page frame shared by the rota pages: even gutters at every screen size, section tabs on top. */
export default function RotaShell({ width = "full", children }: Props) {
  return (
    <div
      className={`mx-auto flex w-full min-w-0 flex-col gap-4 px-3 pb-10 pt-4 text-fg sm:px-5 lg:px-8 ${
        width === "full" ? "max-w-[120rem]" : "max-w-5xl"
      }`}
    >
      <RotaTabs />
      {children}
    </div>
  );
}

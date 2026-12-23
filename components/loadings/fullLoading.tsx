import React from "react";
import SpinLoading from "./spinLoading";

function FullLoading() {
  return (
    <div className="z-30 flex px-4 gap-3 sm:gap-5 items-center justify-center bg-surface fixed inset-0">
      <SpinLoading />
      <span
        className="animate-gradient font-bold text-transparent text-3xl sm:text-6xl py-10 text-center font-Poppins
     bg-clip-text "
      >
        loading ....
      </span>
    </div>
  );
}

export default FullLoading;

import React, { Fragment, useState } from "react";
import { Combobox, Transition } from "../ui/combobox";
import { FaAngleDown, FaCheck } from "react-icons/fa6";
import type { Language } from "../../models";

export type QueryFilterLandingPages = {
  categoryId?: string;
  domainId?: string;
  language?: Language | string;
};

interface Searchbar {
  title: "Categories" | "Languages" | "Domains";
  items: {
    id: string;
    option: string;
  }[];
  setQueryFilterLandingPages: React.Dispatch<
    React.SetStateAction<QueryFilterLandingPages>
  >;
}
function Searchbar({ items, title, setQueryFilterLandingPages }: Searchbar) {
  const [selected, setSelected] = useState();
  const [query, setQuery] = useState("");

  const filterdSearchOptions =
    query === ""
      ? items
      : items.filter((list) =>
          list.option
            .toLowerCase()
            .replace(/\s+/g, "")
            .includes(query.toLowerCase().replace(/\s+/g, ""))
        );

  const handleOnChangeCombobox = (value: Searchbar["items"][0]) => {
    setQueryFilterLandingPages((prev) => {
      if (title === "Categories") {
        return {
          ...prev,
          categoryId: value.id,
        };
      } else if (title === "Domains") {
        return {
          ...prev,
          domainId: value.id,
        };
      } else if (title === "Languages") {
        return {
          ...prev,
          language: value.id,
        };
      } else {
        return {
          ...prev,
        };
      }
    });
  };
  return (
    <Combobox
      value={selected}
      onChange={(value: Searchbar["items"][0]) => handleOnChangeCombobox(value)}
    >
      <div className="relative mt-1 w-full min-w-0 font-Poppins sm:w-auto">
        <label className="text-sm text-cyan-800 dark:text-icon-color">{title}</label>
        <div className="relative">
          <Combobox.Input
            className="w-full border-none appearance-none bg-panel-raised rounded-lg overflow-hidden outline-icon-color h-10 py-2 pl-3 pr-10 text-sm leading-5 text-fg "
            displayValue={(list: { id: string; option: string }) => list.option}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Combobox.Button className="absolute inset-y-0 right-0 flex w-10 items-center justify-end pr-2">
            <FaAngleDown />
          </Combobox.Button>
        </div>
        <Transition
          as={Fragment}
          leave="transition ease-in duration-100"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
          afterLeave={() => setQuery("")}
        >
          <Combobox.Options className="absolute mt-1 z-50 max-h-60 w-full overflow-auto rounded-md bg-panel py-1 text-base shadow-lg ring-1 ring-line focus:outline-none sm:text-sm">
            {filterdSearchOptions.length === 0 && query !== "" ? (
              <div className="relative cursor-default select-none px-4 py-2 text-fg-muted">
                Nothing found.
              </div>
            ) : (
              filterdSearchOptions.map((list) => (
                <Combobox.Option
                  key={list.id}
                  className={({ active }) =>
                    `relative cursor-default select-none break-words py-2 pl-10 pr-4 max-sm:py-2.5 ${
                      active ? "bg-teal-600 text-white" : "text-fg"
                    }`
                  }
                  value={list}
                >
                  {({ selected, active }) => (
                    <>
                      <span
                        className={`block truncate ${
                          selected ? "font-medium" : "font-normal"
                        }`}
                      >
                        {list.option}
                      </span>
                      {selected ? (
                        <span
                          className={`absolute inset-y-0 left-0 flex items-center pl-3 ${
                            active ? "text-white" : "text-teal-600" // active row is bg-teal-600 — theme-audit-ignore
                          }`}
                        >
                          <FaCheck />
                        </span>
                      ) : null}
                    </>
                  )}
                </Combobox.Option>
              ))
            )}
          </Combobox.Options>
        </Transition>
      </div>
    </Combobox>
  );
}

export default Searchbar;

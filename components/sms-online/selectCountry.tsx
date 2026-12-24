import { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import Image from "next/image";
import React from "react";
import { Input, SearchField } from "react-aria-components";
import { FaRegCircle, FaRegCircleDot } from "react-icons/fa6";
import { IoSearchCircleSharp } from "react-icons/io5";
import { ResponseGetTraficSMSService } from "../../services/tools/sms";
import { countries } from "../../data/country";

type SelectCountryProps = {
  tariffs: UseInfiniteQueryResult<
    InfiniteData<ResponseGetTraficSMSService, unknown>,
    Error
  >;
  query: {
    country: number;
    service?: string | undefined;
    filterCountry?: string | undefined;
    filterService?: string | undefined;
  };
  setQuery: React.Dispatch<
    React.SetStateAction<{
      country: number;
      service?: string | undefined;
      filterCountry?: string | undefined;
      filterService?: string | undefined;
    }>
  >;
};
function SelectCountry({ tariffs, query, setQuery }: SelectCountryProps) {
  return (
    <section
      className="relative w-full max-w-[26.625rem] rounded-lg border border-line bg-panel p-3 drop-shadow-xl sm:p-5 lg:max-w-[22.625rem]"
    >
      {tariffs.isLoading && (
        <div
          className="absolute bottom-0 left-0 right-0 top-0 z-20 m-auto flex h-full
   w-full animate-pulse items-center justify-center rounded-lg bg-panel-raised"
        >
          <div className="h-14 w-14 animate-spin rounded-full border-8 border-line border-t-blue-600" />
        </div>
      )}
      <h2 className="text-lg font-semibold">Select Country</h2>
      <SearchField className="relative mb-2 flex w-full flex-col">
        <Input
          value={query.filterCountry}
          onChange={(e) => {
            setQuery((prev) => {
              return {
                ...prev,
                filterCountry: e.target.value,
              };
            });
          }}
          placeholder="Search Country"
          className="h-10 appearance-none rounded-md p-5 pl-10 outline-0  ring-1 ring-line-strong
       placeholder:text-sm lg:w-full"
        />
        <IoSearchCircleSharp className="text-super-main-color absolute bottom-0 left-2 top-0 m-auto text-3xl" />
      </SearchField>
      <ul className="flex h-96 w-full flex-col gap-2 overflow-auto">
        {tariffs.data &&
          Object.entries(
            tariffs.data.pages[tariffs.data.pages.length - 1].countries,
          ).map(([key, value]) => (
            <li
              onClick={() =>
                setQuery((prev) => {
                  return {
                    ...prev,
                    country: value.code,
                  };
                })
              }
              key={key}
              className={`grid cursor-pointer grid-cols-4 items-center justify-between  
           hover:bg-hover ${query.country === value.code ? "bg-panel-raised" : ""}`}
            >
              <div className="relative h-10 w-10 overflow-hidden">
                <Image
                  src={`/image/flags/1x1/${
                    countries.find((list) => list.country === value.name)
                      ?.code as string
                  }.svg`}
                  fill
                  alt="flag"
                  className="object-contain"
                />
              </div>
              <div className="col-span-2 flex items-center justify-start gap-2">
                <span>{value.name}</span>
                <span className="text-xs text-fg-muted">+{value.code}</span>
              </div>
              <div className="flex justify-end pr-5">
                {query.country === value.code ? (
                  <FaRegCircleDot className="text-fg" />
                ) : (
                  <FaRegCircle />
                )}
              </div>
            </li>
          ))}
      </ul>
    </section>
  );
}

export default SelectCountry;

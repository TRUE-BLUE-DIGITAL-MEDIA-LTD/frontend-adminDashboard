import React, { useState } from "react";
import {
  useCreateSMSPool,
  useGetCountrySMSPool,
  useGetServiceSMSPool,
  useGetStockSMSpool,
} from "../../react-query/sms-pool";
import { Country, ErrorMessages, Service } from "../../models";
import { Dropdown, DropdownChangeEvent, DropdownProps } from "../ui/dropdown";
import Image from "next/image";
import Swal from "../ui/swal";
import { UseQueryResult } from "@tanstack/react-query";
import { ResponseGetSmsPoolService } from "../../services/sms-pool";
import { poolList } from "../../data/sms-pool-list";

type Props = {
  activeNumbers: UseQueryResult<ResponseGetSmsPoolService, Error>;
};
function SelectService({ activeNumbers }: Props) {
  const country = useGetCountrySMSPool();
  const service = useGetServiceSMSPool();
  const [loading, setLoading] = useState<boolean>(false);
  const buy = useCreateSMSPool();
  const [selectedCountry, setSelectedCountry] = useState<Country | null>({
    ID: 1,
    cc: "1",
    name: "United States",
    region: "North America",
    short_name: "US",
  });
  const [selectService, setSelectService] = useState<Service | null>({
    ID: 926,
    name: "Tinder",
    favourite: 0,
  });
  const [selectPool, setSelectPool] = useState<{ ID: number; name: string }>({
    ID: 0,
    name: "Default",
  });

  const stock = useGetStockSMSpool({
    service: selectService?.ID.toString() as string,
    country: selectedCountry?.ID.toString() as string,
    pool: selectPool.ID.toString(),
  });

  const panelFooterTemplate = () => {
    return (
      <div className="px-3 py-2">
        {selectedCountry ? (
          <span>
            <b>{selectedCountry.name}</b> selected.
          </span>
        ) : (
          "No country selected."
        )}
      </div>
    );
  };
  const countryOptionTemplate = (option: Country) => {
    return (
      <div className="align-items-center flex gap-2">
        <div className="relative h-5 w-5 overflow-hidden">
          <Image
            src={`/image/flags/1x1/${option.short_name}.svg`}
            fill
            alt="flag"
            className="object-contain"
          />
        </div>
        <div>{option.name}</div>
      </div>
    );
  };

  const serviceOptionTemplate = (option: Service) => {
    return (
      <div className="align-items-center flex w-full gap-2">
        <div>{option.name}</div>
      </div>
    );
  };

  const selectedCountryTemplate = (option: Country, props: DropdownProps) => {
    if (option) {
      return (
        <div className="align-items-center flex gap-2">
          <div className="relative h-5 w-5 overflow-hidden">
            <Image
              src={`/image/flags/1x1/${option.short_name}.svg`}
              fill
              alt="flag"
              className="object-contain"
            />
          </div>
          <div>{option.name}</div>
        </div>
      );
    }

    return <span>{props.placeholder}</span>;
  };

  const handleBuySms = async () => {
    try {
      setLoading(true);
      await buy.mutateAsync({
        service: selectService?.ID.toString() as string,
        country: selectedCountry?.ID.toString() as string,
        pool: selectPool.ID.toString(),
      });
      await activeNumbers.refetch();
      Swal.fire({
        title: "Success",
        text: "Number has been successfully created.",
        icon: "success",
      });
      setLoading(false);
    } catch (error) {
      setLoading(false);
      console.log(error);
      let result = error as ErrorMessages;
      Swal.fire({
        title: result.error ? result.error : "Something went wrong!",
        text: result.message.toString(),
        footer: result.statusCode
          ? "Error code: " + result.statusCode?.toString()
          : "",
        icon: "error",
      });
    }
  };
  return (
    <div className="flex w-11/12 max-w-[26.625rem] flex-col gap-2 rounded-lg border bg-panel-raised p-4 font-Poppins sm:p-5">
      <Dropdown
        panelClassName="oxy-overlay-panel"
        value={selectedCountry}
        onChange={(e: DropdownChangeEvent) => setSelectedCountry(e.value)}
        options={country.data?.sort((a, b) => a.name.localeCompare(b.name))}
        loading={country.isLoading}
        optionLabel="name"
        placeholder="Select a Country"
        valueTemplate={selectedCountryTemplate}
        itemTemplate={countryOptionTemplate}
        className="w-full border"
        panelFooterTemplate={panelFooterTemplate}
      />

      <Dropdown
        panelClassName="oxy-overlay-panel"
        value={selectService}
        onChange={(e: DropdownChangeEvent) => setSelectService(e.value)}
        options={service.data}
        loading={service.isLoading}
        optionLabel="name"
        placeholder="Select a Service"
        className="w-full border"
        itemTemplate={serviceOptionTemplate}
      />

      <Dropdown
        panelClassName="oxy-overlay-panel"
        value={selectPool}
        onChange={(e: DropdownChangeEvent) => setSelectPool(e.value)}
        options={poolList}
        optionLabel="name"
        placeholder="Select a Pool"
        className="w-full border"
        itemTemplate={serviceOptionTemplate}
      />

      <div className="flex min-h-10 w-full items-center justify-center rounded-md border bg-panel px-3 py-2 text-center font-semibold text-fg-muted">
        {stock.isLoading && "Loading.."}
        {stock.isError && "-"}
        {stock.data && stock.data.success !== 1 && `${stock.data.message}`}
        {stock.data &&
          stock.data.success === 1 &&
          `${stock.data.amount.toLocaleString()} AMOUNT`}
      </div>
      <button
        onClick={handleBuySms}
        disabled={
          !!!selectService ||
          !!!selectedCountry ||
          loading ||
          stock.data?.success !== 1
        }
        className="border-md bg- h-10 w-full rounded-md bg-gradient-to-r
       from-neutral-300 to-stone-400 text-white transition hover:from-neutral-400 hover:to-stone-600 active:scale-105"
      >
        {loading ? "Loading.." : "BUY"}
      </button>
    </div>
  );
}

export default SelectService;

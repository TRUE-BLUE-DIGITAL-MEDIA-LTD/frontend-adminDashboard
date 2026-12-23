import { UseQueryResult } from "@tanstack/react-query";
import Image from "next/image";
import { Dropdown, DropdownChangeEvent } from "../ui/dropdown";
import { useState } from "react";
import Swal from "../ui/swal";
import { ErrorMessages, SmsBulkCountryItem, SmsBulkServiceItem } from "../../models";
import {
  useCreateSmsBulk,
  useGetSmsBulkCountryList,
  useGetSmsBulkServiceList,
} from "../../react-query";
import { ResponseGetSmsBulkService } from "../../services/sms-bulk";

type Props = { activeNumbers: UseQueryResult<ResponseGetSmsBulkService, Error> };

export function flagUrl(iso2: string) {
  return `https://flagicons.lipis.dev/flags/4x3/${iso2.toLowerCase()}.svg`;
}

function SelectService({ activeNumbers }: Props) {
  const [loading, setLoading] = useState(false);
  const [service, setService] = useState<SmsBulkServiceItem | null>(null);
  const [country, setCountry] = useState<SmsBulkCountryItem | null>(null);
  const buy = useCreateSmsBulk();
  const services = useGetSmsBulkServiceList();
  const countries = useGetSmsBulkCountryList({ service: service?.code ?? "" });

  const serviceTemplate = (option: SmsBulkServiceItem) => (
    <div className="flex w-full justify-between gap-2">
      <span>{option.name}</span>
      <span className="text-fg-muted">
        {option.code}
        {option.minPrice ? ` · from $${Number(option.minPrice).toFixed(2)}` : ""}
      </span>
    </div>
  );

  const countryTemplate = (option: SmsBulkCountryItem) => (
    <div className="flex w-full items-center justify-between gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <div className="relative h-5 w-5 overflow-hidden">
          <Image src={flagUrl(option.isoCode)} fill alt="flag" className="object-contain" />
        </div>
        <span>{option.name}</span>
        <span className="text-xs text-fg-subtle">
          {option.stock} in stock{option.speedTier ? ` · ${option.speedTier}` : ""}
        </span>
      </div>
      <span className="font-semibold">${Number(option.price).toFixed(2)}</span>
    </div>
  );

  const handleBuy = async () => {
    if (!service || !country) return;
    try {
      setLoading(true);
      await buy.mutateAsync({ service: service.code, country: country.isoCode });
      await activeNumbers.refetch();
      Swal.fire({ title: "Success", text: "Number has been reserved.", icon: "success" });
    } catch (error) {
      const result = error as ErrorMessages;
      Swal.fire({
        title: result.error ? result.error : "Something went wrong!",
        text: result.message?.toString(),
        footer: result.statusCode ? "Error code: " + result.statusCode : "",
        icon: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex w-11/12 max-w-[26.625rem] flex-col gap-2 rounded-lg border bg-panel-raised p-4 font-Poppins sm:p-5">
      <Dropdown
        panelClassName="oxy-overlay-panel"
        value={service}
        onChange={(e: DropdownChangeEvent) => {
          setService(e.value);
          setCountry(null);
        }}
        filter
        options={services.data ?? []}
        loading={services.isLoading}
        optionLabel="name"
        dataKey="code"
        placeholder="Select a Service"
        className="w-full border"
        itemTemplate={serviceTemplate}
      />
      <Dropdown
        panelClassName="oxy-overlay-panel"
        value={country}
        onChange={(e: DropdownChangeEvent) => setCountry(e.value)}
        filter
        disabled={!service}
        options={(countries.data ?? []).filter((c) => c.stock > 0)}
        loading={countries.isLoading}
        optionLabel="name"
        dataKey="isoCode"
        placeholder={service ? "Select a Country" : "Select a service first"}
        className="w-full border"
        itemTemplate={countryTemplate}
      />
      <div className="flex h-6 w-full items-center justify-end text-sm text-fg-muted">
        {country ? `Price: $${Number(country.price).toFixed(2)}` : ""}
      </div>
      <button
        onClick={handleBuy}
        disabled={!service || !country || loading}
        className="h-10 w-full rounded-md bg-gradient-to-r from-neutral-300 to-stone-400 text-white transition hover:from-neutral-400 hover:to-stone-600 active:scale-105 disabled:opacity-50"
      >
        {loading ? "Loading.." : "BUY"}
      </button>
    </div>
  );
}

export default SelectService;

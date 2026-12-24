import type { ChangeEvent, Dispatch, SetStateAction } from "react";
import { languages } from "../../../data/languages";
import type { Language } from "../../../models";
import type { GetLandingPageService } from "../../../services/admin/landingPage";
import { Autocomplete } from "../../ui/combobox";
import { MenuItem, TextField } from "../../ui/textField";
import LandingPageLocation from "../landingPageLocation";
import type { UpdateLandingPageData } from "./types";

type Props = {
  data: UpdateLandingPageData;
  setData: Dispatch<SetStateAction<UpdateLandingPageData>>;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  landingPage: Awaited<ReturnType<typeof GetLandingPageService>> | undefined;
};

export default function GeneralInformationSection({
  data,
  setData,
  onChange,
  landingPage,
}: Props) {
  return (
    <>
      <div className="flex w-full justify-start">
        <div className="mx-4 w-full border-b-2 pb-2 text-xl font-bold sm:mx-0 sm:ml-20 sm:text-2xl">
          General Information
        </div>
      </div>
      <div className="flex w-full flex-col items-center justify-center gap-5 py-5">
        <div className="grid w-full grid-cols-1 gap-5 px-4 md:w-10/12 md:grid-cols-2 md:px-0 2xl:grid-cols-3 [&>*]:min-w-0">
          <TextField
            onChange={onChange}
            name="name"
            label="name of your landing page"
            variant="outlined"
            required
            value={data.name}
          />
          <TextField
            required
            select
            name="primaryLanguage"
            label="Primary language"
            value={data.primaryLanguage}
            onChange={(e) => {
              const v = e.target.value as Language;
              setData((p) => ({
                ...p,
                primaryLanguage: v,
                supportedLanguages: Array.from(
                  new Set([...p.supportedLanguages, v]),
                ),
              }));
            }}
            helperText="Source language for AI translation"
          >
            {languages?.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.name}
              </MenuItem>
            ))}
          </TextField>

          <Autocomplete
            multiple
            options={languages.map((l) => l.value)}
            getOptionLabel={(v) =>
              languages.find((l) => l.value === v)?.name ?? v
            }
            value={data.supportedLanguages}
            onChange={(_, value) => {
              const next = value as Language[];
              if (!next.includes(data.primaryLanguage)) {
                next.push(data.primaryLanguage);
              }
              setData((p) => ({ ...p, supportedLanguages: next }));
            }}
            renderInput={(params) => (
              <TextField {...params} label="Supported languages" />
            )}
          />
          <LandingPageLocation
            domain={landingPage?.domain}
            route={landingPage?.route}
            routeWildcard={landingPage?.routeWildcard}
          />
        </div>
      </div>
    </>
  );
}

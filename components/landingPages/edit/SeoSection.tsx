import Image from "next/image";
import type { ChangeEvent, Dispatch, SetStateAction } from "react";
import { BiUpload } from "react-icons/bi";
import { languages } from "../../../data/languages";
import type { Language } from "../../../models";
import { Tab, Tabs } from "../../ui/tabs";
import { TextField } from "../../ui/textField";
import type { UpdateLandingPageData } from "./types";

type Props = {
  data: UpdateLandingPageData;
  setData: Dispatch<SetStateAction<UpdateLandingPageData>>;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  currentLanguage: Language;
  setCurrentLanguage: (language: Language) => void;
  icon: string | null | undefined;
  isLoadingUploadIcon: boolean;
  setIsLoadingUploadIcon: Dispatch<SetStateAction<boolean>>;
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
};

export default function SeoSection({
  data,
  setData,
  onChange,
  currentLanguage,
  setCurrentLanguage,
  icon,
  isLoadingUploadIcon,
  setIsLoadingUploadIcon,
  onFileChange,
}: Props) {
  return (
    <>
      <div className="flex w-full justify-start">
        <div className="mx-4 w-full border-b-2 pb-2 text-xl font-bold sm:mx-0 sm:ml-20 sm:text-2xl">
          SEO Information
        </div>
      </div>
      <div className="flex w-full items-center justify-center gap-5 py-5">
        <div className="grid w-full grid-cols-1 gap-5 px-4 md:w-10/12 md:grid-cols-2 md:px-0 2xl:grid-cols-3 [&>*]:min-w-0">
          <div className="md:col-span-2">
            <Tabs
              value={currentLanguage}
              onChange={(_, v) => setCurrentLanguage(v as Language)}
              variant="scrollable"
            >
              {data.supportedLanguages.map((lang) => (
                <Tab
                  key={lang}
                  value={lang}
                  label={languages.find((l) => l.value === lang)?.name ?? lang}
                />
              ))}
            </Tabs>
            {data.supportedLanguages.map((lang) => {
              const t = data.translations[lang] ?? {
                strings: {},
                title: "",
                description: "",
              };
              return currentLanguage === lang ? (
                <div
                  key={lang}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    paddingTop: 12,
                  }}
                >
                  <TextField
                    label="Title"
                    value={t.title}
                    onChange={(e) => {
                      setData((p) => ({
                        ...p,
                        translations: {
                          ...p.translations,
                          [lang]: { ...t, title: e.target.value },
                        },
                      }));
                    }}
                  />
                  <TextField
                    label="Description"
                    value={t.description}
                    onChange={(e) => {
                      setData((p) => ({
                        ...p,
                        translations: {
                          ...p.translations,
                          [lang]: { ...t, description: e.target.value },
                        },
                      }));
                    }}
                  />
                </div>
              ) : null;
            })}
          </div>
          <TextField
            onChange={onChange}
            name="imageLink"
            label="image link"
            variant="outlined"
            required
            value={data.imageLink}
          />
          <div className=" flex w-full gap-2">
            <div className="flex w-full  flex-col gap-1">
              <label
                htmlFor="dropzone-file"
                className="flex h-10 w-full cursor-pointer items-center justify-center
         gap-2 rounded-md bg-panel px-2 text-xl ring-2 ring-line-strong transition duration-100 hover:scale-105 "
              >
                <BiUpload />
                <input
                  id="dropzone-file"
                  onChange={onFileChange}
                  type="file"
                  accept="image/png, image/jpeg"
                  className="hidden"
                />
                <span className="text-sm">Upload Favicon</span>
              </label>
              <span className="text-xs ">
                The most common size is 16x16 pixels
              </span>
            </div>
            {icon ? (
              <div className="flex h-full w-20 items-center justify-center overflow-hidden rounded-lg ring-2 ring-line-strong">
                {isLoadingUploadIcon ? (
                  <div className="h-full w-full animate-pulse bg-blue-500"></div>
                ) : (
                  <div className="relative h-10 w-10  bg-transparent">
                    <Image
                      src={icon}
                      fill
                      onLoad={() => setIsLoadingUploadIcon(() => true)}
                      onLoadingComplete={() =>
                        setIsLoadingUploadIcon(() => false)
                      }
                      alt="icon"
                      className="object-contain"
                      sizes="(max-width: 768px) 100vw, 33vw"
                      quality={65}
                    />
                  </div>
                )}
              </div>
            ) : (
              <div
                className="flex h-full w-20 items-center justify-center
           overflow-hidden rounded-lg ring-2 ring-line-strong"
              >
                {isLoadingUploadIcon ? (
                  <div className="h-full w-full animate-pulse bg-blue-500"></div>
                ) : (
                  <div className="relative h-10 w-10  bg-transparent"></div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

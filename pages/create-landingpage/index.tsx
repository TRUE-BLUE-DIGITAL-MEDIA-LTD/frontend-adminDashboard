import { GetServerSideProps, GetServerSidePropsContext } from "next";
import { parseCookies } from "nookies";
import React, { useEffect, useRef, useState } from "react";
import { GetUser } from "../../services/admin/user";
import {
  ErrorMessages,
  Language,
  Message,
  Translations,
  UnlayerMethods,
  User,
} from "../../models";
import { useRouter } from "next/router";
import { useQuery } from "@tanstack/react-query";
import { useGetAllDomains } from "../../react-query/domain";
import {
  CreateLandingPageService,
  UploadURLSingtureFavorIconService,
} from "../../services/admin/landingPage";
import DashboardLayout from "../../layouts/dashboardLayout";
import { Alert, Snackbar } from "../../components/ui/snackbar";
import { Autocomplete } from "../../components/ui/combobox";
import { MenuItem, TextField } from "../../components/ui/textField";
import { Skeleton } from "../../components/ui/skeleton";
import FullLoading from "../../components/loadings/fullLoading";
import { languages } from "../../data/languages";
import { BiUpload } from "react-icons/bi";
import Image, { ImageLoaderProps } from "next/image";
import { GetAllCategories } from "../../services/admin/categories";
import { MdDomainVerification } from "react-icons/md";
import { OxyEditor, type OxyEditorRef } from "@/editor";
import Swal from "../../components/ui/swal";

interface CreateLandingPageData {
  name: string;
  title: string;
  description: string;
  backgroundImage: string;
  mainButton: string;
  directLink: string;
  domainId?: string;
  categoryId?: string;
  googleAnalyticsId?: string | null;
  language: Language;
  primaryLanguage: Language;
  supportedLanguages: Language[];
  translations: Translations;
  route?: string | undefined;
}

function Index({ user }: { user: User }) {
  // OxyEditorRef mirrors the legacy `{ editor }` shape so the existing
  // `emailEditorRef.current?.editor?.exportHtml(...)` access pattern still
  // works without renaming anything.
  const emailEditorRef = useRef<OxyEditorRef | null>(null);
  const router = useRouter();
  const [isLoadingUploadIcon, setIsLoadingUploadIcon] = useState(false);
  const [icon, setIcon] = useState<string | null>();
  const [isLoadingEditor, setIsLoadingEditor] = useState(true);

  const domains = useGetAllDomains();

  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: () => GetAllCategories(),
  });

  const [isLoading, setIsLoading] = useState(false);

  const [open, setOpen] = useState(false);
  const [landingPageData, setLandingPageData] = useState<CreateLandingPageData>(
    {
      name: "",
      title: "",
      description: "",
      backgroundImage: "",
      mainButton: "",
      directLink: "",
      domainId: "",
      categoryId: "",
      googleAnalyticsId: "",
      language: "en",
      primaryLanguage: "en",
      supportedLanguages: ["en"],
      translations: { en: { strings: {}, title: "", description: "" } },
      route: "",
    },
  );

  // OxyEditor populates `ref.current.editor` automatically via
  // useImperativeHandle, so we only need onReady to clear the loading
  // overlay and restore body scrolling. No manual ref assignment.

  const handleChangeLandingPageData = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const { name, value } = e.target;
    setLandingPageData((prev) => {
      return {
        ...prev,
        [name]: value,
      };
    });
  };

  const handleCrateLandingPage = async () => {
    setIsLoading(() => true);
    if (!emailEditorRef?.current?.editor) return null;
    emailEditorRef?.current?.editor.exportHtml(async (data) => {
      try {
        const createLandingPageData: CreateLandingPageData = {
          title: landingPageData.title,
          backgroundImage: landingPageData.backgroundImage,
          mainButton: landingPageData.mainButton,
          directLink: landingPageData.directLink,
          name: landingPageData.name,
          language: landingPageData.language,
          description: landingPageData.description,
          googleAnalyticsId: landingPageData?.googleAnalyticsId,
          primaryLanguage: landingPageData.primaryLanguage,
          supportedLanguages: landingPageData.supportedLanguages,
          translations: {
            ...landingPageData.translations,
            [landingPageData.primaryLanguage]: {
              ...(landingPageData.translations[landingPageData.primaryLanguage] ?? { strings: {} }),
              title: landingPageData.title,
              description: landingPageData.description,
            },
          },
        };
        if (landingPageData.domainId) {
          createLandingPageData.domainId = landingPageData.domainId;
        }
        if (landingPageData.categoryId) {
          createLandingPageData.categoryId = landingPageData.categoryId;
        }
        const { design, html, css } = data;
        // Bundle GrapesJS' CSS into the saved HTML — same self-contained
        // document shape Unlayer's exportHtml used to return, so the
        // backend stores a directly-servable page.
        const fullHtml = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${(landingPageData.title ?? "").replace(/</g, "&lt;")}</title>
<meta name="description" content="${(landingPageData.description ?? "")
          .replace(/"/g, "&quot;")
          .replace(/</g, "&lt;")}">
<style>${css ?? ""}</style>
</head>
<body>${html}</body>
</html>`;
        const json = JSON.stringify(design);
        await CreateLandingPageService({
          html: fullHtml,
          json: json,
          icon: icon,
          ...createLandingPageData,
        });
        Swal.fire({
          icon: "success",
          title: "Create Success",
        });
        setOpen(() => true);
        router.push("/");
        setIsLoading(() => false);
      } catch (error) {
        setIsLoading(() => false);
        let result = error as ErrorMessages;
        Swal.fire({
          title: result.error,
          text: result.message.toString(),
          footer: "Error Code :" + result.statusCode?.toString(),
          icon: "error",
        });
      }
    });
  };

  //handle icon image update
  const handleFileInputChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    try {
      setIsLoadingUploadIcon(() => true);
      const file = event.target.files?.[0];
      const formFiles = new FormData();
      formFiles.append("file", file as File);
      const res = await UploadURLSingtureFavorIconService({ formFiles });
      setOpen(() => true);
      setIcon(() => res.originalURL);
      setIsLoadingUploadIcon(() => false);
    } catch (err) {
      setIsLoadingUploadIcon(() => false);
      console.log(err);
    }
  };
  return (
    <DashboardLayout user={user}>
      {isLoadingEditor && <FullLoading />}
      <div className="flow-root min-h-screen w-full bg-surface text-fg">
        <div className="mt-5 flex w-full justify-start bg-surface">
          <div className="mx-4 w-full border-b-2 pb-2 pt-10 text-xl font-bold sm:mx-0 sm:ml-20 sm:pt-20 sm:text-2xl">
            Create Landing Page
          </div>
        </div>

        <OxyEditor
          ref={emailEditorRef}
          mode="page"
          onReady={() => {
            document.body.style.overflow = "auto";
            setIsLoadingEditor(false);
          }}
          height="40rem"
          isAdmin={user?.role !== "user"}
          showBlocksPanel
          showLayersPanel
          showPropertiesPanel
          showDeviceToolbar
          primaryLanguage={landingPageData.primaryLanguage}
          supportedLanguages={landingPageData.supportedLanguages}
          currentLanguage={landingPageData.primaryLanguage}
          translations={landingPageData.translations}
          onTranslationsChange={(next) =>
            setLandingPageData((p) => ({ ...p, translations: next }))
          }
        />

        <div className="flex w-full justify-start">
          <div className="mx-4 w-full border-b-2 pb-2 text-xl font-bold sm:mx-0 sm:ml-20 sm:text-2xl">
            General Information
          </div>
        </div>
        <div className="flex w-full flex-col items-center justify-center gap-5 py-5">
          <div className="grid w-full grid-cols-1 gap-5 px-4 md:w-10/12 md:grid-cols-2 md:px-0 2xl:grid-cols-3 [&>*]:min-w-0">
            <TextField
              onChange={handleChangeLandingPageData}
              name="name"
              label="name of your landing page"
              variant="outlined"
              required
              value={landingPageData.name}
            />
            <TextField
              required
              select
              name="primaryLanguage"
              label="Primary language"
              value={landingPageData.primaryLanguage}
              onChange={(e) => {
                const v = e.target.value as Language;
                setLandingPageData((p) => ({
                  ...p,
                  primaryLanguage: v,
                  language: v, // keep legacy field in sync
                  supportedLanguages: Array.from(new Set([...p.supportedLanguages, v])),
                }));
              }}
              helperText="Source language for AI translation"
            >
              {languages?.map((option) => (
                <MenuItem key={option.value} value={option.value}>{option.name}</MenuItem>
              ))}
            </TextField>

            <Autocomplete
              multiple
              options={languages.map((l) => l.value)}
              getOptionLabel={(v) => languages.find((l) => l.value === v)?.name ?? v}
              value={landingPageData.supportedLanguages}
              onChange={(_, value) => {
                const next = value as Language[];
                if (!next.includes(landingPageData.primaryLanguage)) {
                  next.push(landingPageData.primaryLanguage);
                }
                setLandingPageData((p) => ({ ...p, supportedLanguages: next }));
              }}
              renderInput={(params) => <TextField {...params} label="Supported languages" />}
            />
          </div>
        </div>
        <div className="flex w-full justify-start">
          <div className="mx-4 w-full border-b-2 pb-2 text-xl font-bold sm:mx-0 sm:ml-20 sm:text-2xl">
            SEO Information
          </div>
        </div>
        <div className="flex w-full flex-col flex-wrap items-center justify-center gap-5 py-5">
          <div className="grid w-full grid-cols-1 gap-5 px-4 md:w-10/12 md:grid-cols-2 md:px-0 2xl:grid-cols-3 [&>*]:min-w-0">
            <TextField
              onChange={handleChangeLandingPageData}
              name="title"
              label="title"
              variant="outlined"
              required
              value={landingPageData.title}
            />
            <TextField
              onChange={handleChangeLandingPageData}
              name="description"
              label="description"
              variant="outlined"
              required
              value={landingPageData.description}
            />
            <TextField
              onChange={handleChangeLandingPageData}
              name="backgroundImage"
              label="image link"
              variant="outlined"
              required
              value={landingPageData.backgroundImage}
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
                    onChange={handleFileInputChange}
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

              <div className="flex h-full w-20 items-center justify-center overflow-hidden rounded-lg ring-2 ring-line-strong">
                {isLoadingUploadIcon ? (
                  <div className="h-full w-full animate-pulse bg-blue-500"></div>
                ) : (
                  <div className="relative h-10 w-10  bg-transparent">
                    <Image
                      src={icon as string}
                      fill
                      alt="favicon upload"
                      onLoadStart={() => setIsLoadingUploadIcon(() => true)}
                      onLoad={() => setIsLoadingUploadIcon(() => false)}
                      className="object-contain"
                      sizes="(max-width: 768px) 100vw, 33vw"
                      quality={65}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="flex w-full justify-start">
          <div className="mx-4 w-full border-b-2 pb-2 text-xl font-bold sm:mx-0 sm:ml-20 sm:text-2xl">
            Affiliate Link
          </div>
        </div>
        <div className="flex w-full flex-col items-center justify-center gap-5 py-5">
          <div className="grid w-full grid-cols-1 gap-5 px-4 md:w-10/12 md:grid-cols-2 md:px-0 2xl:grid-cols-3 [&>*]:min-w-0">
            <TextField
              onChange={handleChangeLandingPageData}
              name="mainButton"
              label="main button"
              variant="outlined"
              required
              value={landingPageData.mainButton}
            />
            <TextField
              onChange={handleChangeLandingPageData}
              name="directLink"
              label="direct Link (Optional)"
              variant="outlined"
              value={landingPageData.directLink}
            />
          </div>
        </div>
        <div className="flex w-full justify-start">
          <div className="mx-4 w-full border-b-2 pb-2 text-xl font-bold sm:mx-0 sm:ml-20 sm:text-2xl">
            Domain Name (Optional)
          </div>
        </div>
        <div className="flex w-full flex-col items-center justify-center gap-5 py-5">
          <div className="grid w-full grid-cols-1 gap-5 px-4 md:w-10/12 md:grid-cols-2 md:px-0 2xl:grid-cols-3 [&>*]:min-w-0">
            {domains.isLoading ? (
              <div>
                <Skeleton height={70} />
                <span className="animate-pulse">Domain Is Loading ..</span>
              </div>
            ) : (
              <TextField
                required
                select
                name="domainId"
                label="Select"
                value={landingPageData.domainId ?? ""}
                onChange={handleChangeLandingPageData}
                helperText="Please select your domain name"
              >
                {domains?.data?.map((domain) => {
                  return (
                    <MenuItem key={domain.id} value={domain.id}>
                      <div className="flex w-full items-center justify-between gap-2">
                        <span>{domain.name}</span>
                        {domain?.landingPages?.length > 0 && (
                          <span className="flex items-center justify-center gap-1 rounded-sm bg-icon-color px-5 text-white">
                            own <MdDomainVerification />
                          </span>
                        )}
                      </div>
                    </MenuItem>
                  );
                })}
              </TextField>
            )}
            {categories.isLoading ? (
              <div>
                <Skeleton height={70} />
                <span className="animate-pulse">Domain Is Loading ..</span>
              </div>
            ) : (
              <TextField
                required
                select
                name="categoryId"
                label="Select"
                value={landingPageData.categoryId ?? ""}
                onChange={handleChangeLandingPageData}
                helperText="Please select your category here"
              >
                {categories?.data?.map((category) => {
                  return (
                    <MenuItem key={category.id} value={category.id}>
                      <div className="flex items-center justify-start gap-2">
                        <span>{category.title}</span>
                      </div>
                    </MenuItem>
                  );
                })}
              </TextField>
            )}
          </div>
        </div>
        <div className="flex w-full justify-center pb-10">
          {isLoading || isLoadingEditor ? (
            <div className="w-40 animate-pulse rounded-full bg-main-color py-2 text-center font-Poppins text-lg text-white">
              Loading ...
            </div>
          ) : (
            <button
              onClick={handleCrateLandingPage}
              className="w-40 rounded-full bg-main-color py-2 font-Poppins text-lg text-white transition duration-150 hover:scale-105 active:bg-blue-700"
            >
              Create
            </button>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

export default Index;

export const getServerSideProps: GetServerSideProps = async (
  context: GetServerSidePropsContext,
) => {
  try {
    const cookies = parseCookies(context);
    const accessToken = cookies.access_token;
    const user = await GetUser({ access_token: accessToken });
    if (user.TOTPenable === false) {
      return {
        redirect: {
          permanent: false,
          destination: "/auth/setup-totp",
        },
      };
    }
    return {
      props: {
        user,
      },
    };
  } catch (err) {
    return {
      redirect: {
        permanent: false,
        destination: "https://home.oxyclick.com",
      },
    };
  }
};

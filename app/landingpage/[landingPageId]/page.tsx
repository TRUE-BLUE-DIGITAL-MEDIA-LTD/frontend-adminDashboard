"use client";

import withAuth from "../../../components/auth/withAuth";
import { Alert, Snackbar } from "../../../components/ui/snackbar";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useRouter } from "next-nprogress-bar";
import React, { useEffect, useRef, useState } from "react";
import Swal from "../../../components/ui/swal";
import DashboardLayout from "../../../layouts/dashboardLayout";
import {
  Language,
  LandingPage,
  Message,
  Translations,
  User,
} from "../../../models";
import { useGetAllDomains } from "../../../react-query/domain";
import {
  GetLandingPageService,
  UpdateLandingPageService,
  UploadURLSingtureFavorIconService,
} from "../../../services/admin/landingPage";
import type { OxyEditorRef } from "@/editor";
import SpinLoading from "../../../components/loadings/spinLoading";
import LanderPublishStatus from "../../../components/domain/landerPublishStatus";
import { GetAllCategories } from "../../../services/admin/categories";
import EditorSection from "../../../components/landingPages/edit/EditorSection";
import GeneralInformationSection from "../../../components/landingPages/edit/GeneralInformationSection";
import OfferAndTargetSections from "../../../components/landingPages/edit/OfferAndTargetSections";
import SeoSection from "../../../components/landingPages/edit/SeoSection";
import type { UpdateLandingPageData } from "../../../components/landingPages/edit/types";
import {
  extractImportedTranslationState,
  parseDesignJson,
} from "../../../utils/importDesign";

function Index({ user }: { user: User }) {
  // Kept the variable name to minimize churn in the chat + save call
  // sites below. OxyEditorRef has the same `{ editor }` shape as
  // react-email-editor's EditorRef, so existing accessors keep working.
  const emailEditorRef = useRef<OxyEditorRef | null>(null);
  const router = useRouter();
  const [isLoadingUploadIcon, setIsLoadingUploadIcon] = useState(false);
  const [icon, setIcon] = useState<string | null>();
  const [blurEditor, setBlurEditor] = useState(true);
  const domains = useGetAllDomains();

  const categories = useQuery({
    queryKey: ["categories-list"],
    queryFn: () => GetAllCategories(),
  });

  const params = useParams<{ landingPageId: string }>();
  const landingPageId = decodeURIComponent(params?.landingPageId ?? "");

  const landingPage = useQuery({
    queryKey: ["landingpage", landingPageId],
    queryFn: () => GetLandingPageService({ landingPageId }),
  });

  // redirect to page 404 if landing page not found
  useEffect(() => {
    if (landingPage.error) router.push("/404");
  }, [landingPage.error, router]);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<Message>({
    status: "success",
    message: "",
  });
  const [open, setOpen] = useState(false);
  // Bumped after a successful Update so OxyEditor remounts with the freshly-
  // saved data — lets the user verify what landed in the DB without reloading
  // the whole page.
  const [editorReloadKey, setEditorReloadKey] = useState(0);
  const [publishWatchSince, setPublishWatchSince] = useState<number | null>(null);
  const [landingPageData, setLandingPageData] = useState<UpdateLandingPageData>(
    {
      name: "",
      title: "",
      description: "",
      imageLink: "",
      mainButton: "",
      directLink: "",
      domainId: "",
      categoryId: "",
      language: "en",
      googleAnalyticsId: "",
      secondOffer: "",
      backOffer: "",
      route: "",
      primaryLanguage: "en",
      supportedLanguages: ["en"],
      translations: { en: { strings: {}, title: "", description: "" } },
    },
  );
  const [currentLanguage, setCurrentLanguage] = useState<Language>("en");

  useEffect(() => {
    if (landingPage.data) {
      setLandingPageData(() => {
        return {
          name: landingPage.data.name,
          title: landingPage.data.title,
          description: landingPage.data.description,
          imageLink: landingPage.data.backgroundImage,
          mainButton: landingPage.data.mainButton,
          directLink: landingPage.data.directLink as string,
          domainId: landingPage?.data?.domain?.id as string,
          language: landingPage?.data?.language,
          categoryId: landingPage.data?.categoryId as string,
          googleAnalyticsId: landingPage?.data?.googleAnalyticsId as string,
          secondOffer: landingPage?.data?.secondOffer as string,
          backOffer: landingPage?.data?.backOffer as string,
          route: landingPage.data.route,
          primaryLanguage:
            landingPage.data.primaryLanguage ?? landingPage.data.language,
          supportedLanguages: landingPage.data.supportedLanguages ?? [
            landingPage.data.language,
          ],
          translations: landingPage.data.translations ?? {},
        };
      });
      setIcon(() => landingPage?.data?.icon);
      setCurrentLanguage(
        landingPage.data.primaryLanguage ?? landingPage.data.language,
      );
    }
  }, [landingPage.data]);

  // No onReady-driven loadDesign: the editor is rendered only after the
  // landingPage query resolves (see the JSX below), so `initialDesign`
  // is sufficient. Drops the old Unlayer onReady wiring entirely.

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

  const handleUpdateLandingPage = async (
    designData: any | undefined,
    htmlData: string | undefined,
  ) => {
    try {
      setIsLoading(() => true);
      const design = designData;
      const html = htmlData;

      const json = JSON.stringify(design);

      await UpdateLandingPageService({
        query: {
          id: landingPageId,
        },
        body: {
          title:
            landingPageData.translations[landingPageData.primaryLanguage]
              ?.title ?? landingPageData.title,
          description:
            landingPageData.translations[landingPageData.primaryLanguage]
              ?.description ?? landingPageData.description,
          language: landingPageData.primaryLanguage,
          domainId: landingPageData?.domainId,
          ...(blurEditor === false && { html }),
          ...(blurEditor === false && { json }),
          // The path is owned by the domain page's Routes section: never
          // send `route` from here, so saving cannot change or clear it.
          backgroundImage: landingPageData.imageLink,
          mainButton: landingPageData.mainButton,
          directLink:
            landingPageData.directLink === ""
              ? null
              : landingPageData.directLink,
          name: landingPageData.name,
          icon: icon,
          categoryId: landingPageData.categoryId,
          googleAnalyticsId: landingPageData?.googleAnalyticsId as string,
          secondOffer:
            landingPageData.secondOffer === ""
              ? null
              : landingPageData.secondOffer,
          backOffer:
            landingPageData.backOffer === "" ? null : landingPageData.backOffer,
          primaryLanguage: landingPageData.primaryLanguage,
          supportedLanguages: landingPageData.supportedLanguages,
          translations: landingPageData.translations,
        },
      });
      setPublishWatchSince(Date.now());
      setMessage(() => {
        return {
          status: "success",
          message: "update successfully",
        };
      });
      const domain = domains?.data?.filter(
        (list) => list.id === landingPageData.domainId,
      );

      Swal.fire({
        icon: "success",
        title: "success",
        text: "update successfully",
        footer: `<a target="_blank" href=${
          "https://" + domain?.[0]?.name
        }>click to open : ${domain?.[0]?.name}</a>`,
      });
      // Pull the freshly-saved row, then remount the editor against it so the
      // canvas reflects exactly what's now persisted (e.g. data-i18n keys
      // stamped by the i18n plugin land in `json` only after this save).
      await landingPage.refetch();
      setEditorReloadKey((k) => k + 1);
      setIsLoading(() => false);
      setOpen(() => true);
    } catch (err: any) {
      if (err.message === "Unauthorized") {
        location.reload();
      }
      setOpen(() => true);
      setIsLoading(() => false);
      setMessage(() => {
        return {
          status: "error",
          message: err.message?.toString()
            ? err.message?.toString()
            : "something went worng",
        };
      });
    }
  };

  // Copies another landing page's design + translated strings into local
  // state only — nothing persists until the user clicks update. SEO
  // title/description per language are kept from the current page. Thrown
  // errors are surfaced inline by ImportDesignDialog, which stays open.
  const handleImportDesign = async (source: LandingPage) => {
    const editor = emailEditorRef.current?.editor;
    if (!editor) {
      throw new Error("Editor is not ready — click SHOW first");
    }
    const design = parseDesignJson(source.json);
    editor.loadDesign(design);
    // The old design's undo stack is meaningless against the new canvas.
    editor.clearHistory();
    const imported = extractImportedTranslationState(
      source,
      landingPageData.translations,
    );
    setLandingPageData((prev) => ({ ...prev, ...imported }));
    setCurrentLanguage(imported.primaryLanguage);
    setMessage({
      status: "success",
      message: `Design imported from "${source.name}" — click update to save`,
    });
    setOpen(true);
  };

  const handleClose = (event: React.SyntheticEvent | Event, reason: string) => {
    if (reason === "clickaway") {
      return;
    }

    setOpen(false);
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
      setMessage(() => {
        return {
          status: "success",
          message: "Successfully Uploaded Image",
        };
      });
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
      <Snackbar open={open} autoHideDuration={6000} onClose={handleClose}>
        <Alert variant="filled" severity={message?.status}>
          {message?.message}
        </Alert>
      </Snackbar>
      <div className="flow-root min-h-screen w-full bg-surface text-fg">
        <div className="mt-20 flex w-full justify-start bg-surface">
          <div className="mx-4 w-full border-b-2 pb-2 pt-10 text-xl font-bold sm:mx-0 sm:ml-20 sm:pt-20 sm:text-2xl">
            <span className="text-cyan-800 dark:text-icon-color">U</span>pdate Landing Page
          </div>
        </div>
        <EditorSection
          user={user}
          landingPageId={landingPageId}
          landingPage={landingPage}
          editorRef={emailEditorRef}
          editorReloadKey={editorReloadKey}
          blurEditor={blurEditor}
          setBlurEditor={setBlurEditor}
          data={landingPageData}
          setData={setLandingPageData}
          currentLanguage={currentLanguage}
          setCurrentLanguage={setCurrentLanguage}
          onImport={handleImportDesign}
        />

        <GeneralInformationSection
          data={landingPageData}
          setData={setLandingPageData}
          onChange={handleChangeLandingPageData}
          landingPage={landingPage.data}
        />
        <SeoSection
          data={landingPageData}
          setData={setLandingPageData}
          onChange={handleChangeLandingPageData}
          currentLanguage={currentLanguage}
          setCurrentLanguage={setCurrentLanguage}
          icon={icon}
          isLoadingUploadIcon={isLoadingUploadIcon}
          setIsLoadingUploadIcon={setIsLoadingUploadIcon}
          onFileChange={handleFileInputChange}
        />
        <OfferAndTargetSections
          data={landingPageData}
          setData={setLandingPageData}
          onChange={handleChangeLandingPageData}
          domains={domains}
          categories={categories}
        />
        {landingPageData.domainId && (
          <div className="flex w-full justify-center pb-4">
            <LanderPublishStatus
              domainId={landingPageData.domainId}
              watchSince={publishWatchSince}
              onSettled={() => setPublishWatchSince(null)}
            />
          </div>
        )}
        <div className="flex w-full justify-center pb-10">
          <button
            disabled={isLoading}
            onClick={() => {
              if (emailEditorRef.current?.editor) {
                emailEditorRef.current?.editor?.exportHtml((data) => {
                  const { design, html, css } = data;
                  // Wrap GrapesJS' html + css into a single self-contained
                  // document — matches what Unlayer's exportHtml used to
                  // return, so the saved record is independently servable
                  // without the backend needing to know about the editor.
                  const fullHtml = `
                  <style>${css ?? ""}</style>
                  </head>
                  <body>${html}</body>
                  </html>`;
                  handleUpdateLandingPage(design, fullHtml);
                });
              } else {
                handleUpdateLandingPage(undefined, undefined);
              }
            }}
            className="flex w-40 items-center justify-center rounded-full bg-main-color py-2 font-Poppins text-lg text-white transition duration-150 hover:scale-105 active:bg-blue-700"
          >
            {isLoading ? <SpinLoading /> : "update"}
          </button>
        </div>
      </div>
    </DashboardLayout>
  );
}

export default withAuth(Index);

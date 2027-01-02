import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useState,
} from "react";
import { OxyEditor, type OxyEditorRef } from "@/editor";
import {
  TranslateAllDialog,
  type TranslateProgress,
} from "@/editor/react/TranslateAllDialog";
import type {
  LandingPage,
  Language,
  Translations,
  User,
} from "../../../models";
import {
  type GetLandingPageService,
  TranslateLandingPageService,
} from "../../../services/admin/landingPage";
import LandingPageChat from "../../landingPageChat/LandingPageChat";
import SpinLoading from "../../loadings/spinLoading";
import ImportDesignDialog from "../ImportDesignDialog";
import type { UpdateLandingPageData } from "./types";

type Props = {
  user: User;
  landingPageId: string;
  landingPage: {
    data: Awaited<ReturnType<typeof GetLandingPageService>> | undefined;
    refetch: () => Promise<unknown>;
  };
  editorRef: RefObject<OxyEditorRef | null>;
  editorReloadKey: number;
  blurEditor: boolean;
  setBlurEditor: Dispatch<SetStateAction<boolean>>;
  data: UpdateLandingPageData;
  setData: Dispatch<SetStateAction<UpdateLandingPageData>>;
  currentLanguage: Language;
  setCurrentLanguage: (language: Language) => void;
  onImport: (source: LandingPage) => Promise<void>;
};

/** The import button, the editor with its chat, and the translate and import dialogs. */
export default function EditorSection({
  user,
  landingPageId,
  landingPage,
  editorRef,
  editorReloadKey,
  blurEditor,
  setBlurEditor,
  data,
  setData,
  currentLanguage,
  setCurrentLanguage,
  onImport,
}: Props) {
  const [translateDialogOpen, setTranslateDialogOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [translateProgress, setTranslateProgress] = useState<
    Partial<Record<Language, TranslateProgress>>
  >({});

  return (
    <>
      <div className="ml-4 mt-4 flex gap-3 sm:ml-20">
        <button
          disabled={blurEditor || !landingPage.data}
          onClick={() => setImportDialogOpen(true)}
          title={
            blurEditor
              ? "Show the editor first"
              : "Copy a design from another landing page"
          }
          className="main-button disabled:cursor-not-allowed disabled:opacity-50"
        >
          Import design
        </button>
      </div>
      <main className="relative my-10   font-Poppins 2xl:w-full">
        <LandingPageChat
          landingPageId={landingPage.data?.id}
          editorRef={editorRef}
        >
          {blurEditor ? (
            <div
              className="z-10  flex h-full min-h-[40rem] w-full  items-center
            justify-center bg-surface text-xl font-semibold text-fg "
            >
              <button
                onClick={() => {
                  if (confirm("Show Editor?")) {
                    setBlurEditor(() => false);
                  }
                }}
                className="main-button"
              >
                SHOW
              </button>
            </div>
          ) : landingPage.data ? (
            <OxyEditor
              // Changing key forces React to unmount + remount the editor,
              // which re-runs the mount effect with the latest initialDesign
              // from the refetched lander. Bumped on every successful save.
              key={editorReloadKey}
              ref={editorRef}
              mode="page"
              // EditorInstance.loadDesign auto-detects Unlayer designs
              // (body.rows) vs GrapesJS project data (pages), so the
              // stringified JSON saved by the legacy editor loads
              // straight through. The multi-form custom tool is now a
              // built-in component type — no customJS shim needed.
              initialDesign={JSON.parse(landingPage.data.json)}
              height="40rem"
              style={{ width: "100%" }}
              isAdmin={user?.role !== "user"}
              showBlocksPanel
              showLayersPanel
              showPropertiesPanel
              showDeviceToolbar
              primaryLanguage={data.primaryLanguage}
              supportedLanguages={data.supportedLanguages}
              currentLanguage={currentLanguage}
              translations={data.translations}
              onTranslationsChange={(next) =>
                setData((p) => ({
                  ...p,
                  translations: next as Translations,
                }))
              }
              onCurrentLanguageChange={(lang) =>
                setCurrentLanguage(lang as Language)
              }
              onRequestTranslateAll={() => setTranslateDialogOpen(true)}
            />
          ) : (
            <div
              className="flex h-[40rem] w-4/5 items-center justify-center"
              aria-busy="true"
              aria-label="Loading editor"
            >
              <SpinLoading />
            </div>
          )}
        </LandingPageChat>
        <TranslateAllDialog
          open={translateDialogOpen}
          primary={data.primaryLanguage}
          supported={data.supportedLanguages}
          onClose={() => setTranslateDialogOpen(false)}
          progress={translateProgress}
          onTranslate={async ({ sourceLanguage, targetLanguages, scope }) => {
            setTranslateProgress({});
            let notSaved = false;
            // Pull the editor's live HTML so the backend translates against
            // the current canvas — picks up edits the user hasn't saved yet.
            // `exportHtml` is callback-based, so wrap it in a Promise.
            const currentHtml = await new Promise<string | undefined>(
              (resolve) => {
                const editor = editorRef.current?.editor;
                if (!editor) return resolve(undefined);
                editor.exportHtml(({ html }) => resolve(html));
              },
            );
            await TranslateLandingPageService({
              landingPageId: landingPageId,
              sourceLanguage: sourceLanguage as Language,
              targetLanguages: targetLanguages as Language[],
              scope,
              ...(currentHtml !== undefined ? { html: currentHtml } : {}),
              onEvent: (e) => {
                if (
                  e.type === "string" &&
                  e.key &&
                  typeof e.value === "string"
                ) {
                  setData((p) => {
                    const lang = e.lang as Language;
                    const existing = p.translations[lang] ?? {
                      strings: {},
                      title: "",
                      description: "",
                    };
                    const next = { ...existing };
                    if (e.key === "_seo_title") next.title = e.value!;
                    else if (e.key === "_seo_description")
                      next.description = e.value!;
                    else
                      next.strings = {
                        ...existing.strings,
                        [e.key!]: e.value!,
                      };
                    return {
                      ...p,
                      translations: { ...p.translations, [lang]: next },
                    };
                  });
                  setTranslateProgress((p) => ({
                    ...p,
                    [e.lang]: {
                      processed: (p[e.lang as Language]?.processed ?? 0) + 1,
                    },
                  }));
                } else if (e.type === "language-complete") {
                  setTranslateProgress((p) => ({
                    ...p,
                    [e.lang]: { processed: e.count ?? 0, done: true },
                  }));
                } else if (e.type === "language-error" && e.lang === "*") {
                  // Not one language: the server could not save the run.
                  notSaved = true;
                } else if (e.type === "language-error") {
                  setTranslateProgress((p) => ({
                    ...p,
                    [e.lang]: {
                      processed: p[e.lang as Language]?.processed ?? 0,
                      failed: e.message ?? "failed",
                    },
                  }));
                }
              },
            });
            // Before the refetch, which would replace the new strings with the
            // saved ones; here they can still be saved with the page.
            if (notSaved) {
              throw new Error(
                "Translated, but the translations could not be saved. Close this and click update to save them with the page.",
              );
            }
            await landingPage.refetch();
          }}
        />
        <ImportDesignDialog
          open={importDialogOpen}
          currentLandingPageId={landingPageId}
          onClose={() => setImportDialogOpen(false)}
          onImport={onImport}
        />
      </main>
    </>
  );
}

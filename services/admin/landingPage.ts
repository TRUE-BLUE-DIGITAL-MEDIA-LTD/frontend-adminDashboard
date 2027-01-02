import axios from "axios";
import { parseCookies } from "nookies";
import {
  Category,
  Domain,
  LandingPage,
  Language,
  Translations,
} from "../../models";

export interface InputCreateLandingPageService {
  title: string;
  domainId?: string | null;
  html: string;
  json: string;
  backgroundImage: string;
  language: Language;
  mainButton: string;
  categoryId?: string;
  directLink?: string;
  name: string;
  icon?: string | null;
  description: string;
  googleAnalyticsId?: string | null;
  route?: string;
  primaryLanguage?: Language;
  supportedLanguages?: Language[];
  translations?: Translations;
}
export async function CreateLandingPageService(
  input: InputCreateLandingPageService,
): Promise<LandingPage> {
  console.log(input);
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    if (input.directLink === "") delete input.directLink;
    const landingPage = await axios.post(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/landing-page/create`,
      {
        ...input,
      },
      {
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );

    return landingPage.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

interface InputUpdateLandingPageService {
  query: {
    id: string;
  };
  body: {
    title?: string;
    domainId?: string | null;
    html?: string;
    json?: string;
    backgroundImage?: string;
    language?: Language;
    mainButton?: string;
    name?: string;
    directLink?: string | null;
    categoryId?: string;
    icon?: string | null;
    description?: string;
    googleAnalyticsId?: string;
    secondOffer?: string | null;
    backOffer?: string | null;
    route?: string | null;
    primaryLanguage?: Language;
    supportedLanguages?: Language[];
    translations?: Translations;
  };
}
export async function UpdateLandingPageService(
  input: InputUpdateLandingPageService,
): Promise<LandingPage> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const landingPage = await axios.put(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/landing-page/update`,
      {
        ...input,
      },
      {
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );

    return landingPage.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

interface ResponseGetAllLandingPageService {
  landingPages: {
    id: string;
    createAt: string;
    updateAt: string;
    name: string;
    language: Language;
    domain?: Domain | null;
    category?: Category | null;
  }[];
  totalPages: number;
  currentPage: number;
}
interface InputGetAllLandingPageService {
  page: number;
  query?: {
    categoryId?: string;
    domainId?: string;
    language?: Language | string;
    searchField?: string;
    /** true: only landing pages that are not linked to any domain. */
    withoutDomain?: boolean;
  };
}
export async function GetAllLandingPageService(
  input: InputGetAllLandingPageService,
): Promise<ResponseGetAllLandingPageService> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const landingPage = await axios.post(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/landing-page/get-all`,
      input,
      {
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );

    return landingPage.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}
interface ResponseGetLandingPageService extends LandingPage {
  domain: Domain;
}

interface InputGetLandingPageService {
  landingPageId: string;
}
export async function GetLandingPageService({
  landingPageId,
}: InputGetLandingPageService): Promise<ResponseGetLandingPageService> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const landingPage = await axios.get(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/landing-page/get`,
      {
        params: {
          landingPageId,
        },
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );

    return landingPage.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

interface ResponseUploadURLSingtureFavorIconService {
  signURL: string;
  contentType: string;
  originalURL: string;
}
interface InputUploadURLSingtureFavorIconService {
  formFiles: FormData;
}
export async function UploadURLSingtureFavorIconService({
  formFiles,
}: InputUploadURLSingtureFavorIconService): Promise<ResponseUploadURLSingtureFavorIconService> {
  try {
    const heic2any = (await import("heic2any")).default;
    const filesOld: any = formFiles.get("file");
    let newFile: any = "";
    if (filesOld.type === "") {
      const blob: any = await heic2any({
        blob: filesOld,
        toType: "image/jpeg",
      });
      const convertFile = new File([blob], filesOld.name, {
        type: "image/jpeg",
      });
      newFile = {
        file: convertFile,
        fileName: convertFile.name,
        fileType: convertFile.type,
      };
    } else {
      newFile = {
        file: filesOld,
        fileName: filesOld.name,
        fileType: filesOld.type,
      };
    }

    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const response =
      await axios.post<ResponseUploadURLSingtureFavorIconService>(
        `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/landing-page/upload-signUrl`,
        { fileName: newFile.fileName, fileType: newFile.fileType },
        {
          headers: {
            Authorization: "Bearer " + access_token,
            "Content-Type": "application/json",
          },
        },
      );
    await fetch(response.data.signURL, {
      method: "PUT",
      headers: {
        "Content-Type": `${response.data.contentType}`,
      },
      body: newFile.file,
    }).catch((err) => {
      throw err.response.data;
    });

    return response.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

interface InputDuplicateLandingPageService {
  landingPageId: string;
}
export async function DuplicateLandingPageService(
  input: InputDuplicateLandingPageService,
): Promise<LandingPage> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const landingPage = await axios.post(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/landing-page/duplicate`,
      { ...input },
      {
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );

    return landingPage.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

interface ResponseDeleteLandingPageService {
  message: string;
}
interface InputDeleteLandingPageService {
  landingPageId: string;
}
export async function DeleteLandingPageService(
  input: InputDeleteLandingPageService,
): Promise<ResponseDeleteLandingPageService> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const landingPage = await axios.delete(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/landing-page/delete`,
      {
        params: {
          ...input,
        },
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );

    return landingPage.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

interface InputRemoveDomainNameFromLandingPageService {
  landingPageId: string;
}
export async function RemoveDomainNameFromLandingPageService(
  input: InputRemoveDomainNameFromLandingPageService,
): Promise<LandingPage> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const landingPage = await axios.put(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/landing-page/remove-domain`,
      {
        ...input,
      },
      {
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );

    return landingPage.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

interface RequestCreateNewDesignOnLandingPageByAiService {
  context: string;
  landingPageId: string;
  onStream?: (chunk: string) => void;
}
export async function CreateNewDesignOnLandingPageByAiService(
  input: RequestCreateNewDesignOnLandingPageByAiService,
): Promise<string> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;

    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/landing-page/ai`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + access_token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          context: input.context,
          landingPageId: input.landingPageId,
        }),
      },
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      throw errorData || new globalThis.Error("Failed to generate design");
    }

    if (!response.body) {
      throw new globalThis.Error("No response body");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let result = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      result += chunk;
      if (input.onStream) {
        input.onStream(chunk);
      }
    }

    return result;
  } catch (err: any) {
    console.log(err);
    throw err;
  }
}

export interface TranslationEvent {
  type: "string" | "language-complete" | "language-error";
  lang: string;
  key?: string;
  value?: string;
  count?: number;
  message?: string;
}

export interface TranslateLandingPageInput {
  landingPageId: string;
  sourceLanguage: Language;
  targetLanguages: Language[];
  scope: "overwrite" | "missing";
  onlyKeys?: string[];
  /**
   * The editor's current HTML. When supplied, the backend translates against
   * this instead of the saved DB copy — so unsaved canvas edits are picked up.
   */
  html?: string;
  onEvent?(event: TranslationEvent): void;
}

export async function TranslateLandingPageService(
  input: TranslateLandingPageInput,
): Promise<void> {
  const cookies = parseCookies();
  const access_token = cookies.access_token;

  const response = await fetch(
    `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/landing-page/translate`,
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + access_token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        landingPageId: input.landingPageId,
        sourceLanguage: input.sourceLanguage,
        targetLanguages: input.targetLanguages,
        scope: input.scope,
        ...(input.onlyKeys ? { onlyKeys: input.onlyKeys } : {}),
        ...(input.html !== undefined ? { html: input.html } : {}),
      }),
    },
  );
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new globalThis.Error(
      body?.message?.toString() || "Translate request failed",
    );
  }
  if (!response.body) throw new globalThis.Error("No response body");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      try {
        const evt = JSON.parse(line) as TranslationEvent;
        input.onEvent?.(evt);
      } catch {
        // ignore malformed lines
      }
    }
  }
}

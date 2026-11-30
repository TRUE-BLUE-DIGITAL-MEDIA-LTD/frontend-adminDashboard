import axios from "axios";
import { parseCookies } from "nookies";

const base = () => `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/site-content`;
const auth = () => {
  const access_token = parseCookies().access_token;
  return { headers: { Authorization: "Bearer " + access_token } };
};

export interface MarketingSite {
  key: string;
  label: string;
  url: string;
}

export interface SiteDeploy {
  state: string;
  createdAt: string;
  publishedAt: string | null;
  errorMessage: string | null;
}

export interface SiteContentResponse {
  site: MarketingSite;
  /** The site's fields with their starting text; fixes the shape of `content`. */
  defaults: Record<string, unknown>;
  content: Record<string, unknown>;
  updatedAt: string | null;
  updatedBy: string | null;
  deploy: SiteDeploy | null;
}

export interface SaveSiteContentResponse {
  content: Record<string, unknown>;
  updatedAt: string;
  updatedBy: string;
  /** False when the content was saved but the site rebuild could not be started. */
  buildTriggered: boolean;
}

async function call<T>(request: () => Promise<{ data: T }>): Promise<T> {
  try {
    return (await request()).data;
  } catch (err: any) {
    console.log(err);
    throw err.response?.data ?? err;
  }
}

export function ListSiteContentService(): Promise<MarketingSite[]> {
  return call(() => axios.get(base(), auth()));
}

export function GetSiteContentService(key: string): Promise<SiteContentResponse> {
  return call(() => axios.get(`${base()}/${key}`, auth()));
}

export function SaveSiteContentService(input: {
  key: string;
  content: Record<string, unknown>;
  baseUpdatedAt: string | null;
}): Promise<SaveSiteContentResponse> {
  return call(() =>
    axios.put(
      `${base()}/${input.key}`,
      { content: input.content, baseUpdatedAt: input.baseUpdatedAt },
      auth(),
    ),
  );
}

export function ListSiteContentVersionsService(
  key: string,
): Promise<{ versions: string[] }> {
  return call(() => axios.get(`${base()}/${key}/versions`, auth()));
}

export function RestoreSiteContentService(input: {
  key: string;
  version: string;
}): Promise<SaveSiteContentResponse> {
  return call(() =>
    axios.post(
      `${base()}/${input.key}/restore`,
      { version: input.version },
      auth(),
    ),
  );
}

export function GetSiteDeployService(
  key: string,
): Promise<{ deploy: SiteDeploy | null }> {
  return call(() => axios.get(`${base()}/${key}/deploy`, auth()));
}

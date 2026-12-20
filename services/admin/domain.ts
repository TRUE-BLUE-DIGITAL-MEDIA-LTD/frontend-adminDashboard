import axios from "axios";
import { parseCookies } from "nookies";
import {
  Domain,
  DomainListSort,
  LandingPage,
  Partner,
  ResponseGetDomainSpeed,
  ResponseLanderPublish,
  ResponseRunSpeedSweep,
  ResponsibilityOnPartner,
  SiteBuild,
  UnmatchedPathMode,
} from "../../models";
import { searchconsole_v1, siteVerification_v1, webmasters_v3 } from "googleapis";

export type DomainWithLandingPage = Domain & {
  landingPages: {
    id: string;
  }[];
};
export type ResponseGetAllDomains = DomainWithLandingPage[];
/**
 * Prefer `useGetAllDomains()` from `react-query/domain` in components so
 * every page shares one cached query.
 */
export async function GetAllDomains(): Promise<ResponseGetAllDomains> {
  try {
    const { access_token } = parseCookies();
    const domain = await axios.get<ResponseGetAllDomains>(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/get-all`,
      {
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );

    return domain.data;
  } catch (err: any) {
    console.log(err);
    // Network errors and timeouts have no `response`; rethrow something
    // react-query can still surface instead of a TypeError.
    throw err.response?.data ?? err;
  }
}

export interface ResponseGetAllDomainsByPage {
  domains: (Domain & {
    siteBuild?: SiteBuild | null;
    partner: Partner | null;
    partnerOnDomain: ResponsibilityOnPartner | null;
    landingPages: LandingPage[];
  })[];
  totalPages: number;
  totalNoPartnerDomain: number;
  currentPage: number;
  totalDomain: number;
}

export interface InputGetAllDomainsByPage {
  page: number;
  searchField?: string;
  partnerId?: string;
  filter?: "all" | "no-partner" | "no-landing-page";
  sort?: DomainListSort;
}

export async function GetAllDomainsByPage(
  input: InputGetAllDomainsByPage,
): Promise<ResponseGetAllDomainsByPage> {
  try {
    if (
      input.partnerId === "all" ||
      input.partnerId === "no-partner" ||
      input.partnerId === "no-landing-page"
    )
      delete input.partnerId;
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const domain = await axios.get(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/page/get-all`,
      {
        params: {
          ...input,
        },
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );

    return domain.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

export interface ResponseGetDomainService {
  domain: Domain;
  landingPages: {
    id: string;
    name: string;
    percent: number;
    /** Canonical path ("/promo"); null is the home route. */
    route?: string | null;
    routeWildcard?: boolean | null;
  }[];
  /** Also on `domain`; null/absent means "not_found". */
  unmatchedPathMode?: UnmatchedPathMode | null;
  sitemap: webmasters_v3.Schema$WmxSitemap;
  analytics: webmasters_v3.Schema$SearchAnalyticsQueryResponse;
}
interface InputGetDomainService {
  domainId: string;
}
export async function GetDomainService(
  input: InputGetDomainService,
): Promise<ResponseGetDomainService> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const domain = await axios.get(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/get`,
      {
        params: {
          ...input,
        },
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );

    return domain.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

type ResponseCreateDomainService = Domain;
interface InputCreateDomainService {
  domainName: string;
}
export async function CreateDomainService(
  input: InputCreateDomainService,
): Promise<ResponseCreateDomainService> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const domain = await axios.post(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/create`,
      {
        ...input,
      },
      {
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );

    return domain.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

type ResponseUpdateDomainService = Domain;
export interface InputUpdateDomainService {
  domainNameId: string;
  googleAnalyticsId?: string | null;
  note?: string;
  landingPages: {
    name?: string;
    id: string;
    percent: number;
    /** Canonical path ("/promo"); null is the home route. */
    route?: string | null;
    routeWildcard?: boolean;
  }[];
  unmatchedPathMode?: UnmatchedPathMode;
}
export async function UpdateDomainService(
  input: InputUpdateDomainService,
): Promise<ResponseUpdateDomainService> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const domain = await axios.put(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/update`,
      {
        ...input,
      },
      {
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );

    return domain.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

interface ResponseDeleteDomainNameService {
  message: string;
}
interface InputDeleteDomainNameService {
  domainNameId: string;
}
export async function DeleteDomainNameService(
  input: InputDeleteDomainNameService,
): Promise<ResponseDeleteDomainNameService> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const domain = await axios.delete(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/delete`,
      {
        params: {
          ...input,
        },
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );

    return domain.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

export type ResponseVerifyDomainOnGoogleService = Domain;
export interface InputVerifyDomainOnGoogleService {
  domainId: string;
}
export async function VerifyDomainOnGoogleService(
  input: InputVerifyDomainOnGoogleService,
): Promise<ResponseVerifyDomainOnGoogleService> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const domain = await axios.patch(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/${input.domainId}/verify-google`,
      {},
      {
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );
    return domain.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

export type ResponseResetGoogleVerificationService = Domain;
export interface InputResetGoogleVerificationService {
  domainId: string;
}
export async function ResetGoogleVerificationService(
  input: InputResetGoogleVerificationService,
): Promise<ResponseResetGoogleVerificationService> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const domain = await axios.delete(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/${input.domainId}/google-verification`,
      {
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );
    return domain.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

export type ResponseSummitSitemapDomainService = {
  verified: siteVerification_v1.Schema$SiteVerificationWebResourceResource;
  site: webmasters_v3.Schema$WmxSite;
  sitemap: webmasters_v3.Schema$WmxSitemap;
  domain: Domain;
};
export interface InputSummitSitemapDomainService {
  domainId: string;
}
export async function SummitSitemapDomainService(
  input: InputSummitSitemapDomainService,
): Promise<ResponseSummitSitemapDomainService> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const domain = await axios.patch(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/${input.domainId}/sitemap`,
      {},
      {
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );
    return domain.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

export type ResponseUpdateSeoScoreService = Domain;
export interface InputUpdateSeoScoreService {
  domainId: string;
}
export async function UpdateSeoScoreService(
  input: InputUpdateSeoScoreService,
): Promise<ResponseUpdateSeoScoreService> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const domain = await axios.patch(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/${input.domainId}/seo`,
      {},
      {
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );
    return domain.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

export type GscDimension = "date" | "query" | "page" | "country" | "device";

export interface SearchAnalyticsRow {
  keys: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface InputGetDomainSearchAnalyticsService {
  domainId: string;
  startDate: string;
  endDate: string;
  dimension: GscDimension;
}
export async function GetDomainSearchAnalyticsService(
  input: InputGetDomainSearchAnalyticsService,
): Promise<{ rows: SearchAnalyticsRow[] }> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const response = await axios.get(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/${input.domainId}/search-analytics`,
      {
        params: {
          startDate: input.startDate,
          endDate: input.endDate,
          dimension: input.dimension,
        },
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );
    return response.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

export interface InputGetDomainGscSitemapsService {
  domainId: string;
}
export async function GetDomainGscSitemapsService(
  input: InputGetDomainGscSitemapsService,
): Promise<{ sitemaps: webmasters_v3.Schema$WmxSitemap[] }> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const response = await axios.get(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/${input.domainId}/gsc-sitemaps`,
      {
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );
    return response.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

export interface InputInspectDomainUrlService {
  domainId: string;
  url: string;
}
export async function InspectDomainUrlService(
  input: InputInspectDomainUrlService,
): Promise<searchconsole_v1.Schema$UrlInspectionResult> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const response = await axios.post(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/${input.domainId}/url-inspection`,
      { url: input.url },
      {
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );
    return response.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

export interface InputDeleteGscSitemapService {
  domainId: string;
  feedpath: string;
}
export async function DeleteGscSitemapService(
  input: InputDeleteGscSitemapService,
): Promise<{ message: string }> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const response = await axios.delete(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/${input.domainId}/gsc-sitemaps`,
      {
        params: { feedpath: input.feedpath },
        headers: {
          Authorization: "Bearer " + access_token,
        },
      },
    );
    return response.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

export interface InputGetDomainSpeedService {
  domainId: string;
}
export async function GetDomainSpeedService(
  input: InputGetDomainSpeedService,
): Promise<ResponseGetDomainSpeed> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const response = await axios.get(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/${input.domainId}/speed`,
      { headers: { Authorization: "Bearer " + access_token } },
    );
    return response.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

/** Admin only: enqueue the full daily speed sweep (every domain, every region) now. */
export async function RunSpeedSweepService(): Promise<ResponseRunSpeedSweep> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const response = await axios.post(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/speed/sweep`,
      {},
      { headers: { Authorization: "Bearer " + access_token } },
    );
    return response.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

export interface InputLanderPublishService {
  domainId: string;
}
export async function GetLanderPublishService(
  input: InputLanderPublishService,
): Promise<ResponseLanderPublish> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const response = await axios.get(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/${input.domainId}/lander-publish`,
      { headers: { Authorization: "Bearer " + access_token } },
    );
    return response.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

export async function RequestLanderPublishService(
  input: InputLanderPublishService,
): Promise<{ queued: true }> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const response = await axios.post(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/${input.domainId}/lander-publish`,
      {},
      { headers: { Authorization: "Bearer " + access_token } },
    );
    return response.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

/** Admin only: republish every domain's landers (backfill / recovery). */
export async function RepublishAllLandersService(): Promise<{ enqueued: number }> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const response = await axios.post(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/lander-publish/all`,
      {},
      { headers: { Authorization: "Bearer " + access_token } },
    );
    return response.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

export interface InputProbeDomainSpeedService {
  domainId: string;
}
export async function ProbeDomainSpeedService(
  input: InputProbeDomainSpeedService,
): Promise<{ queued: number }> {
  try {
    const cookies = parseCookies();
    const access_token = cookies.access_token;
    const response = await axios.patch(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/admin/domain/${input.domainId}/speed`,
      {},
      { headers: { Authorization: "Bearer " + access_token } },
    );
    return response.data;
  } catch (err: any) {
    console.log(err);
    throw err.response.data;
  }
}

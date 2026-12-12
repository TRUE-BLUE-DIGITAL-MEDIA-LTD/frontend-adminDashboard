import axios from "axios";
import type { GetServerSideProps } from "next";
import { parseCookies } from "nookies";
import type { RotaMe, User } from "../../models";
import { GetUser } from "../../services/admin/user";
import { RotaNeed, rotaRedirectFor } from "./access";

export { rotaRedirectFor, staffLandingPath } from "./access";
export type { RotaNeed } from "./access";

const PUBLIC_SITE = "https://home.oxyclick.com";

/** 403/404 means "signed in but no rota access" (null); anything else is a real failure. */
async function fetchRotaMe(accessToken: string): Promise<RotaMe | null> {
  try {
    const res = await axios.get(`${process.env.NEXT_PUBLIC_SERVER_URL}/rota/me`, {
      headers: { Authorization: "Bearer " + accessToken },
    });
    return res.data;
  } catch (e) {
    if (axios.isAxiosError(e) && [403, 404].includes(e.response?.status ?? 0)) {
      return null;
    }
    throw e;
  }
}

export const getRotaServerSideProps =
  (need: RotaNeed): GetServerSideProps =>
  async (context) => {
    const accessToken = parseCookies(context).access_token;
    let user: User | null = null;
    try {
      user = accessToken ? await GetUser({ access_token: accessToken }) : null;
    } catch {
      user = null;
    }
    if (!user) {
      return {
        redirect: {
          permanent: false,
          destination:
            process.env.NODE_ENV === "development" ? "/auth/sign-in" : PUBLIC_SITE,
        },
      };
    }
    const me = await fetchRotaMe(accessToken);
    const redirect = rotaRedirectFor(user, me, need);
    if (redirect) return { redirect: { permanent: false, ...redirect } };
    return { props: { user, me } };
  };

import axios, { Method } from "axios";
import { parseCookies } from "nookies";

type RotaRequest = {
  method: Method;
  path: string;
  params?: object;
  data?: object;
  /** Public endpoints (invite accept) send no Authorization header. */
  auth?: boolean;
};

/** Shared axios call for the rota services. Throws the API error body (message: string | string[]). */
export async function rotaRequest<T>({
  method,
  path,
  params,
  data,
  auth = true,
}: RotaRequest): Promise<T> {
  try {
    const headers: Record<string, string> = {};
    if (auth) headers.Authorization = "Bearer " + parseCookies().access_token;
    const res = await axios({
      method,
      url: `${process.env.NEXT_PUBLIC_SERVER_URL}${path}`,
      params,
      data,
      responseType: "json",
      headers,
    });
    return res.data;
  } catch (err: any) {
    throw err?.response?.data ?? err;
  }
}

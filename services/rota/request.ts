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
    const status: number | undefined = err?.response?.status;
    if (status === undefined) throw err?.response?.data ?? err;
    const body = err.response.data;
    if (body && typeof body === "object" && !Array.isArray(body)) {
      throw { ...body, statusCode: body.statusCode ?? status };
    }
    // Gateway/HTML/string bodies must never surface as a message.
    throw { statusCode: status, message: "Something went wrong" };
  }
}

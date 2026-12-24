import type { Language, Translations } from "../../../models";

export interface UpdateLandingPageData {
  name: string;
  title: string;
  description: string;
  imageLink: string;
  mainButton: string;
  directLink: string;
  domainId: string;
  language: Language;
  categoryId: string;
  secondOffer: string;
  backOffer: string;
  googleAnalyticsId: string | null;
  route: string | undefined | null;
  primaryLanguage: Language;
  supportedLanguages: Language[];
  translations: Translations;
}

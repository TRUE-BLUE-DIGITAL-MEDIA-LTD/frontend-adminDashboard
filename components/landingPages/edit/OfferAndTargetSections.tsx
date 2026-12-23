import type { ChangeEvent, Dispatch, SetStateAction } from "react";
import { MdDomainVerification } from "react-icons/md";
import type { Category } from "../../../models";
import type { DomainWithLandingPage } from "../../../services/admin/domain";
import { Dropdown } from "../../ui/dropdown";
import { TextField } from "../../ui/textField";
import type { UpdateLandingPageData } from "./types";

type Props = {
  data: UpdateLandingPageData;
  setData: Dispatch<SetStateAction<UpdateLandingPageData>>;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  domains: { data: DomainWithLandingPage[] | undefined; isLoading: boolean };
  categories: { data: Category[] | undefined; isLoading: boolean };
};

/** The "Affiliate Link" and "Others" (domain and category) sections. */
export default function OfferAndTargetSections({
  data,
  setData,
  onChange,
  domains,
  categories,
}: Props) {
  return (
    <>
      <div className="flex w-full justify-start">
        <div className="mx-4 w-full border-b-2 pb-2 text-xl font-bold sm:mx-0 sm:ml-20 sm:text-2xl">
          Affiliate Link
        </div>
      </div>
      <div className="flex w-full flex-col flex-wrap items-center justify-center gap-5 py-5">
        <div className="grid w-full grid-cols-1 gap-5 px-4 md:w-10/12 md:grid-cols-2 md:px-0 2xl:grid-cols-3 [&>*]:min-w-0">
          <TextField
            onChange={onChange}
            name="mainButton"
            label="main button"
            variant="outlined"
            required
            value={data.mainButton}
          />
          <TextField
            onChange={onChange}
            name="directLink"
            label="direct Link (Optional)"
            variant="outlined"
            value={data.directLink}
          />
          <TextField
            onChange={onChange}
            name="secondOffer"
            label="Second Offer (Optional)"
            variant="outlined"
            value={data.secondOffer}
          />
          <TextField
            onChange={onChange}
            name="backOffer"
            label="Back Offer (Optional)"
            variant="outlined"
            value={data.backOffer}
          />
        </div>
      </div>
      <div className="flex w-full justify-start">
        <div className="mx-4 w-full border-b-2 pb-2 text-xl font-bold sm:mx-0 sm:ml-20 sm:text-2xl">
          Others
        </div>
      </div>
      <div className="flex w-full flex-col items-center justify-center gap-5 py-5">
        <div className="grid w-full grid-cols-1 gap-5 px-4 md:w-10/12 md:grid-cols-2 md:px-0 2xl:grid-cols-3 [&>*]:min-w-0">
          <div className="flex w-full flex-col ">
            <label>Select domain</label>
            <Dropdown
              filter
              placeholder="Select Domain"
              value={domains.data?.find((d) => d.id === data.domainId)}
              options={domains.data}
              onChange={(e) => {
                const value: DomainWithLandingPage = e.value;
                setData((prev) => {
                  return {
                    ...prev,
                    domainId: value.id,
                  };
                });
              }}
              itemTemplate={(domain: DomainWithLandingPage) => {
                return (
                  <div className="flex w-full items-center justify-between gap-2">
                    <span>{domain.name}</span>
                    {domain?.landingPages?.length > 0 && (
                      <span className="flex items-center justify-center gap-1 rounded-sm bg-icon-color px-5 text-white">
                        own <MdDomainVerification />
                      </span>
                    )}
                  </div>
                );
              }}
              optionLabel="name"
              loading={domains.isLoading}
              className="h-14 w-full bg-panel text-left text-base text-fg ring-1 ring-line-strong"
              panelClassName="oxy-overlay-panel"
            />
          </div>

          <div className="flex w-full flex-col ">
            <label>Select category</label>
            <Dropdown
              placeholder="Select category"
              value={categories.data?.find((d) => d.id === data.categoryId)}
              options={categories.data}
              onChange={(e) => {
                const value: Category = e.value;
                setData((prev) => {
                  return {
                    ...prev,
                    categoryId: value.id,
                  };
                });
              }}
              itemTemplate={(category: Category) => {
                return (
                  <div className="flex  items-center justify-start gap-2">
                    <span>{category.title}</span>
                  </div>
                );
              }}
              optionLabel="title"
              loading={categories.isLoading}
              className="h-14 w-full bg-panel text-left text-base text-fg ring-1 ring-line-strong"
              panelClassName="oxy-overlay-panel"
            />
          </div>
        </div>
      </div>
    </>
  );
}

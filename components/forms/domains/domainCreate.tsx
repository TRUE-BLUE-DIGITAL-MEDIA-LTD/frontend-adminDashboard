import React, { useState } from "react";
import { Domain } from "../../../models";
import { UseQueryResult } from "@tanstack/react-query";
import { useCreateDomain } from "../../../react-query/domain";
import { ResponseGetAllDomainsByPage } from "../../../services/admin/domain";
import Swal from "../../ui/swal";
import { TextField } from "../../ui/textField";
import SpinLoading from "../../loadings/spinLoading";
import { ModalOverlay } from "../../ui/modalOverlay";
interface DomainCreate {
  setTriggerCreateDomain: React.Dispatch<React.SetStateAction<boolean>>;
  domains: UseQueryResult<ResponseGetAllDomainsByPage, Error>;
}
function DomainCreate({ setTriggerCreateDomain, domains }: DomainCreate) {
  const [domainName, setDomainName] = useState<string>();
  const [isVaildDomain, setIsVildDomain] = useState(true);
  const domainPattern = /^(www\.)?[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  const [isLoading, setIsLoading] = useState(false);
  // Invalidates every `domains` query on success, including the shared
  // get-all list used by the landing page dropdowns.
  const createDomain = useCreateDomain();

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = event.target.value;
    setDomainName(inputValue);

    if (domainPattern.test(inputValue)) {
      setIsVildDomain(() => true);
      // Input is a valid domain with "www"
      console.log("Valid domain:", inputValue);
    } else {
      setIsVildDomain(() => false);
      // Input is not a valid domain with "www"
      console.log("Invalid domain:", inputValue);
    }
  };

  const handleCreateDomain = async () => {
    try {
      setIsLoading(() => true);
      await createDomain.mutateAsync({ domainName: domainName as string });
      Swal.fire("success", "create domain successfully", "success");
      domains.refetch();
      setIsLoading(() => false);
    } catch (err: any) {
      setIsLoading(() => false);
      console.log(err);
      Swal.fire("error!", err.message?.toString(), "error");
    }
  };
  const close = () => {
    setTriggerCreateDomain(() => false);
    document.body.style.overflow = "auto";
  };

  return (
    <ModalOverlay onClose={close} label="Create domain" closeOnEscape={!isLoading} className="z-50 flex items-center justify-center p-4 font-Poppins">
      <main className="flex h-max max-h-[90dvh] w-full max-w-sm flex-col items-center overflow-y-auto justify-start gap-5 rounded-lg bg-panel p-4">
        <h3 className="text-lg font-bold text-main-color">Fill Information</h3>
        <TextField
          onChange={handleChange}
          name="domainName"
          fullWidth
          color={isVaildDomain ? "success" : "warning"}
          helperText={isVaildDomain ? "" : "Invalid domain"}
          placeholder="www.example.com"
          label="domain name"
          id="fullWidth"
        />
        {isLoading ? (
          <SpinLoading />
        ) : isVaildDomain ? (
          <button
            onClick={handleCreateDomain}
            className="min-h-10 rounded-full bg-blue-500 px-5 py-1 text-lg font-normal text-white transition
     duration-150 hover:bg-blue-700 active:scale-110"
          >
            Create
          </button>
        ) : (
          <button className="rounded-full border border-line-strong min-h-10 bg-panel-raised px-5 py-1 text-lg font-normal text-fg">
            Create
          </button>
        )}
      </main>
      <footer
        onClick={close}
        className="fixed bottom-0 left-0 right-0 top-0 -z-10 m-auto  bg-scrim "
      ></footer>
    </ModalOverlay>
  );
}

export default DomainCreate;

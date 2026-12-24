import React, { useState } from "react";
import { SmsTextVerified as TypeSmsTextVerified, User } from "../../models";
import { useGetTextverifieds } from "../../react-query";
import { RiErrorWarningLine } from "react-icons/ri";
import ActiceNumber from "./ActiceNumber";
import SelectService from "./SelectService";
import SmsTextVerifiedHistory from "./SmsTextVerifiedHistory";
import PopupLayout from "../../layouts/PopupLayout";
import SelectNumber from "./SelectNumber";

type Props = {
  user: User;
};
function SmsTextVerified({ user }: Props) {
  const activeNumbers = useGetTextverifieds({ isComplete: "non-complete" });
  const [selectSmsTextVerified, setSelectSmsTextVerified] =
    useState<TypeSmsTextVerified | null>(null);
  return (
    <>
      {selectSmsTextVerified && (
        <PopupLayout label="Phone number details" onClose={() => setSelectSmsTextVerified(null)}>
          <SelectNumber textverified={selectSmsTextVerified} />
        </PopupLayout>
      )}
      <header className="mt-10 flex w-full flex-col items-center justify-center border-b px-4 pb-5 text-center">
        <h1 className="text-3xl font-semibold text-fg sm:text-4xl">
          Oxy Textverified
        </h1>
        <span className="text-sm text-fg-muted">
          We are the premier one stop shop for all your SMS, text, and voice
          verification needs. Exceptional service and competitive pricing sets
          us apart from the rest.
        </span>
        {(user.role === "admin" || user.role === "manager") && (
          <h1 className="mt-5 flex flex-wrap items-center justify-center gap-2 text-2xl sm:text-3xl">
            Balance :{" "}
            <div className="rounded-sm bg-gradient-to-r from-gray-600 to-gray-800 px-2 text-white">
              {activeNumbers.data?.balance.toLocaleString()}$
            </div>
          </h1>
        )}
      </header>
      <main className="mt-5 flex w-full flex-col items-center gap-5 pb-20">
        <section className="flex w-full flex-col items-start justify-start gap-5 px-4 sm:w-10/12 sm:px-0">
          <h1 className="text-lg font-semibold">My numbers</h1>
          {!activeNumbers.data ||
            (activeNumbers.data.data.length === 0 && (
              <div className="flex w-full max-w-96 flex-col items-center justify-center gap-5 rounded-md bg-panel p-5 text-center ring-1 ring-line-strong drop-shadow-xl">
                <RiErrorWarningLine className="text-5xl" />
                <h3 className="text-xl">No operations.</h3>
                <span className="text-sm">
                  Order a number and use it to register in the selected
                  app/website
                </span>
              </div>
            ))}
          <ul className="grid w-full grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {activeNumbers.data?.data.map((number, index) => {
              return (
                <ActiceNumber
                  onOpen={() => setSelectSmsTextVerified(number)}
                  key={number.id}
                  smsTextverified={number}
                  sms={number.sms}
                />
              );
            })}
          </ul>
        </section>
        <section className="flex w-full flex-col items-center gap-5">
          <SelectService activeNumbers={activeNumbers} />
        </section>

        <SmsTextVerifiedHistory />
      </main>
    </>
  );
}

export default SmsTextVerified;

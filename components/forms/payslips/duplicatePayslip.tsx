import { UseQueryResult } from "@tanstack/react-query";
import { Calendar } from "../../ui/calendar";
import { Nullable } from "../../ui/types";
import React, { useState } from "react";
import { Button, Form, Label, TextField } from "react-aria-components";
import {
  DuplicatePaySlipService,
  ResponseGetAllPayslipByMonthsService,
} from "../../../services/admin/payslip";
import { ErrorMessages } from "../../../models";
import Swal from "../../ui/swal";
import { ModalOverlay } from "../../ui/modalOverlay";
type DuplicatePayslipProps = {
  setTriggerDuplicatePayslip: React.Dispatch<React.SetStateAction<boolean>>;
  currentRecordDate: Date;
  payslips: UseQueryResult<ResponseGetAllPayslipByMonthsService, Error>;
};
function DuplicatePayslip({
  setTriggerDuplicatePayslip,
  currentRecordDate,
  payslips,
}: DuplicatePayslipProps) {
  const [targetRecord, setTargetRecord] = useState<Nullable<Date | null>>();

  const handleDulicatePayslip = async (e: React.FormEvent) => {
    try {
      e.preventDefault();
      if (!targetRecord) {
        throw new Error("Please select target date");
      }

      Swal.fire({
        title: "Loading...",
        text: "Please wait.",
        didOpen: () => {
          Swal.showLoading();
        },
      });
      await DuplicatePaySlipService({
        currentRecordDate: currentRecordDate.toISOString(),
        targetRecordDate: targetRecord.toISOString(),
      });
      await payslips.refetch();
      Swal.fire({
        title: "Success",
        text: "Payslip duplicated",
        icon: "success",
      });
    } catch (error) {
      console.log(error);
      let result = error as ErrorMessages;
      Swal.fire({
        title: result.error ? result.error : "เกิดข้อผิดพลาด",
        text: result.message.toString(),
        footer: result.statusCode
          ? "รหัสข้อผิดพลาด: " + result.statusCode?.toString()
          : "",
        icon: "error",
      });
    }
  };
  const close = () => setTriggerDuplicatePayslip(() => false);

  return (
    <ModalOverlay onClose={close} label="Duplicate payslip" className="z-50 flex items-center justify-center p-4">
      <Form
        onSubmit={handleDulicatePayslip}
        className="flex max-h-[90dvh] w-full max-w-sm flex-col overflow-y-auto items-center gap-5 rounded-lg bg-panel-raised p-5 ring-1 ring-line-strong"
      >
        <TextField className="flex flex-col items-start justify-center gap-2">
          <Label className="">
            Pick Target Date (เลือกเดืิอนที่จะทำการ copy)
          </Label>
          <Calendar
        panelClassName="oxy-overlay-panel"
            value={targetRecord}
            onChange={(e) => {
              if (!e.value) return;
              const year = e.value?.getFullYear();
              const month = e.value?.getMonth();
              const middleOfMonth = new Date(year, month, 15);
              setTargetRecord(middleOfMonth);
            }}
            className="w-full rounded-md border ring-1"
            view="month"
            dateFormat="mm/yy"
          />
        </TextField>

        <Button
          type="submit"
          className="rounded-lg bg-blue-400 px-10 py-2 font-bold text-black ring-line-strong transition duration-150
hover:bg-blue-500 active:scale-105 active:ring-2"
        >
          Create
        </Button>
      </Form>
      <footer
        onClick={close}
        className="fixed bottom-0 left-0 right-0 top-0 -z-10  bg-scrim backdrop-blur-sm "
      ></footer>
    </ModalOverlay>
  );
}

export default DuplicatePayslip;

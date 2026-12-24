"use client";

import { useEffect, useRef } from "react";
import { withLoader } from "../../../components/auth/withAuth";
import { checkUser } from "../../../utils/auth/guard";
import { GetAllPayslipByMonthsService } from "../../../services/admin/payslip";
import { Deduction, Payslip } from "../../../models";
import Image from "next/image";
import moment from "moment";
import { MdOutlineSummarize } from "react-icons/md";

const LOGO_WAIT_MS = 5000;

function Index({
  payslips,
  companySocialSecurity,
  consultingFee,
}: {
  payslips: (Payslip & { deductions: Deduction[] })[];
  companySocialSecurity: string;
  consultingFee: string;
}) {
  const sheet = useRef<HTMLDivElement>(null);
  const printed = useRef(false);
  const hasPayslips = payslips.length > 0;

  // Print once, after the rows are on screen and the logos have arrived.
  useEffect(() => {
    if (!hasPayslips) return;
    let active = true;
    const loading = Array.from(sheet.current?.querySelectorAll("img") ?? [])
      .filter((img) => !img.complete)
      .map(
        (img) =>
          new Promise((done) => {
            img.addEventListener("load", done, { once: true });
            img.addEventListener("error", done, { once: true });
          }),
      );
    // A logo that never answers must not block printing.
    const timeout = new Promise((done) => setTimeout(done, LOGO_WAIT_MS));
    Promise.race([Promise.all(loading), timeout]).then(() => {
      if (!active || printed.current) return;
      printed.current = true;
      window.print();
    });
    return () => {
      active = false;
    };
  }, [hasPayslips]);

  if (!hasPayslips) {
    return (
      <div className="theme-light-scope flex min-h-screen items-center justify-center bg-panel px-4 text-center font-Poppins text-fg">
        <p>Payslips not found for this month.</p>
      </div>
    );
  }

  return (
    // Paper document: always light, whatever the dashboard theme
    <div ref={sheet} className="theme-light-scope min-h-screen bg-panel text-fg">
      {payslips.map((payslip, index) => {
        return (
          <div
            className={`${index === 0 ? "break-after-avoid" : "print"} flex  flex-col items-center justify-start gap-5 p-5 font-Poppins`}
            key={payslip.id}
          >
            <div className="flex w-11/12 justify-between [@media_screen_and_(max-width:767px)]:flex-col [@media_screen_and_(max-width:767px)]:gap-3">
              <div className="flex w-max flex-col items-start justify-center gap-5">
                <h1 className="text-4xl font-bold">Payslip</h1>
              </div>
              <div className="flex w-max flex-col items-end gap-5 [@media_screen_and_(max-width:767px)]:w-full [@media_screen_and_(max-width:767px)]:items-start [@media_screen_and_(max-width:767px)]:[overflow-wrap:anywhere]">
                <div className="relative h-24 w-72 overflow-hidden [@media_screen_and_(max-width:767px)]:max-w-full">
                  <Image
                    fill
                    loading="eager"
                    alt="logo"
                    className="object-contain"
                    src={
                      payslip.logo
                        ? payslip.logo
                        : "https://storage.googleapis.com/storage-oxyclick/public/logoDTST.jpg"
                    }
                  />
                </div>
                {payslip.address ? (
                  <div
                    dangerouslySetInnerHTML={{
                      __html: payslip.address,
                    }}
                  />
                ) : (
                  <div className="flex w-max flex-col items-end">
                    <h1 className="text-sm font-bold">
                      บริษัท ดีทีเอสที จำกัด
                    </h1>
                    <h1 className="text-sm font-bold">Tax ID: 0445559000236</h1>
                    <h1 className="text-sm font-normal">
                      139/70 ถนนถีนานนท์ ตำบลตลาด
                    </h1>
                    <h1 className="text-sm font-normal">
                      อำเภอเมือง จังหวัดมหาสารคาม 44000
                    </h1>
                  </div>
                )}
              </div>
            </div>
            <ul className="mt-5 grid w-11/12 grid-cols-2 border-t-2 border-line py-5">
              <li>
                <h2 className="text-sm font-semibold">Employee name</h2>
                {payslip.engName && (
                  <h2 className="font-noraml text-sm">{payslip.engName}</h2>
                )}
                <h2 className="font-noraml text-sm">{payslip.name}</h2>
              </li>
              <li>
                <h2 className="text-sm font-semibold">Pay Period</h2>
                <h2 className="font-noraml text-sm">
                  {moment(payslip.recordDate)
                    .startOf("month")
                    .format("DD MMMM YYYY")}{" "}
                  -{" "}
                  {moment(payslip.recordDate)
                    .endOf("month")
                    .format("DD MMMM YYYY")}
                </h2>
              </li>
            </ul>
            <div className="contents [@media_screen_and_(max-width:767px)]:block [@media_screen_and_(max-width:767px)]:w-full [@media_screen_and_(max-width:767px)]:overflow-x-auto">
            <table className="w-11/12 table-auto border-collapse [@media_screen_and_(max-width:767px)]:w-full [@media_screen_and_(max-width:767px)]:min-w-[560px]">
              <thead>
                <tr className=" bg-panel-raised  ">
                  <th className="px-4 py-5">Payments</th>
                  <th className="px-4 py-5">Deductions</th>
                </tr>
              </thead>
              <tbody>
                <tr className="">
                  <td className=" flex h-full flex-col justify-center px-4 py-5 text-sm">
                    <h1 className="flex w-full justify-between">
                      <span className="font-bold">Basic Salary {"  "}</span>
                      {payslip.salary.toLocaleString()} THB
                    </h1>
                    <h1 className="flex w-full justify-between">
                      <span className="font-bold">
                        Commission /Allowance {"  "}
                      </span>
                      {payslip.bonus.toLocaleString()} THB
                    </h1>
                  </td>
                  <td className="px-4 py-5 text-sm">
                    <h1 className="flex w-full justify-between">
                      <span className="font-bold">Social Security {"  "}</span>
                      {payslip.socialSecurity.toLocaleString()} THB
                    </h1>
                    <h1 className="flex w-full justify-between">
                      <span className="font-bold">Tax {"  "}</span>
                      {payslip.tax.toLocaleString()} THB
                    </h1>
                    <div className="flex w-full justify-between">
                      <span className="font-bold">Other Deductions {"  "}</span>
                      <div>
                        {payslip.deductions.map((deduction, index) => {
                          return (
                            <div
                              className="flex w-full justify-end"
                              key={index}
                            >
                              {deduction.title} :{" "}
                              {deduction.value.toLocaleString()} THB
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </td>
                </tr>
                <tr className="border-2 border-line">
                  <td className="px-4 py-5 text-lg">
                    <h1 className="flex w-full justify-between">
                      <span className="font-bold">Total Payments {"  "}</span>
                      {(payslip.salary + payslip.bonus).toLocaleString()} THB
                    </h1>
                  </td>
                  <td className="px-4 py-5 text-lg">
                    <h1 className="flex w-full justify-between">
                      <span className="font-bold">Total Deductions {"  "}</span>
                      {(
                        payslip.deductions.reduce(
                          (previousValue, currentValue) => {
                            return previousValue + currentValue.value;
                          },
                          0,
                        ) +
                        payslip.socialSecurity +
                        payslip.tax
                      ).toLocaleString()}{" "}
                      THB
                    </h1>
                  </td>
                </tr>
                <tr className="border-2 border-line">
                  <td className="px-4 py-5 text-lg"></td>
                  <td className="px-4 py-5 text-lg">
                    <h1 className="flex w-full justify-between">
                      <span className="font-bold">Net Payment {"  "}</span>
                      {(
                        payslip.salary +
                        payslip.bonus -
                        (payslip.deductions.reduce(
                          (previousValue, currentValue) => {
                            return previousValue + currentValue.value;
                          },
                          0,
                        ) +
                          payslip.socialSecurity +
                          payslip.tax)
                      ).toLocaleString()}{" "}
                      THB
                    </h1>
                  </td>
                </tr>
              </tbody>
            </table>
            </div>
            <div className="mt-5 flex w-11/12 flex-col">
              <h2 className="text-lg font-semibold">Note</h2>
              <div className="line-clamp-3 max-h-40 w-full  break-words">
                {payslip.note}
              </div>
            </div>
          </div>
        );
      })}

      <div className="print flex w-full flex-col items-center gap-5 ">
        <div className="contents [@media_screen_and_(max-width:767px)]:block [@media_screen_and_(max-width:767px)]:w-full [@media_screen_and_(max-width:767px)]:overflow-x-auto">
        <table className="mt-5 w-96 table-auto border-collapse border-fg ">
          <thead>
            <tr className=" border-2 border-fg bg-panel-raised drop-shadow-md">
              <th className="border-2 border-fg px-2">No.</th>
              <th className="sticky left-0 border-2 border-fg bg-panel-raised px-2">
                Name / Description
              </th>
              <th className="border-2 border-fg px-2">Start Date</th>
              <th className="border-2 border-fg px-2">Salary (THB)</th>
              <th className="border-2 border-fg px-2">Social Security</th>
              <th className="border-2 border-fg px-2">
                Commission /Allowance
              </th>
              <th className="border-2 border-fg px-2">Tax</th>
              <th className="border-2 border-fg px-2">Deduction</th>
              <th className="border-2 border-fg px-2">Note</th>
            </tr>
          </thead>
          <tbody>
            {payslips?.map((payslip, index) => {
              return (
                <tr key={index} className="">
                  <td className="border-2  border-fg px-2 text-center font-semibold">
                    {index + 1}
                  </td>
                  <td className="border-2 border-fg  px-2 ">
                    {payslip.name}
                  </td>
                  <td className="border-2 border-fg px-2">
                    {moment(payslip.startDate).format("DD/MM/YYYY")}
                  </td>
                  <td className="border-2 border-fg px-2 font-bold text-green-600">
                    {payslip.salary.toLocaleString()}
                  </td>
                  <td className="border-2 border-fg px-2">
                    {payslip.socialSecurity.toLocaleString()}
                  </td>
                  <td className="border-2 border-fg px-2">
                    {payslip.bonus.toLocaleString()}
                  </td>
                  <td className="border-2 border-fg px-2">
                    {payslip.tax.toLocaleString()}
                  </td>
                  <td className="border-2 border-fg px-2">
                    {payslip.deductions.map((deduction, index) => {
                      return (
                        <div key={index}>
                          {deduction.title} : {deduction.value.toLocaleString()}
                        </div>
                      );
                    })}
                  </td>
                  <td className="max-w-96 break-words border-2 border-fg px-2">
                    {payslip.note}
                  </td>
                </tr>
              );
            })}
            <tr>
              <td className="border-2  border-fg px-2 text-center font-semibold">
                สรุป
              </td>
              <td className="border-2 border-fg px-2"></td>
              <td className="border-2 border-fg px-2"></td>
              <td className="border-2 border-fg px-2 font-bold text-green-600">
                {payslips
                  ?.reduce((acc, payslip) => {
                    return acc + payslip.salary;
                  }, 0)
                  .toLocaleString()}
              </td>
              <td className="border-2 border-fg px-2">
                {payslips
                  ?.reduce((acc, payslip) => {
                    return acc + payslip.socialSecurity;
                  }, 0)
                  .toLocaleString()}
              </td>
              <td className="border-2 border-fg px-2">
                {payslips
                  ?.reduce((acc, payslip) => {
                    return acc + payslip.bonus;
                  }, 0)
                  .toLocaleString()}
              </td>
              <td className="border-2 border-fg px-2">
                {payslips
                  ?.reduce((acc, payslip) => {
                    return acc + payslip.tax;
                  }, 0)
                  .toLocaleString()}
              </td>
              <td className="border-2 border-fg px-2">
                {payslips
                  ?.reduce((acc, payslip) => {
                    return (
                      acc +
                      payslip.deductions.reduce((acc, deduction) => {
                        return acc + deduction.value;
                      }, 0)
                    );
                  }, 0)
                  .toLocaleString()}
              </td>
              <td className="border-2 border-fg px-2"></td>
            </tr>
          </tbody>
        </table>
        </div>
      </div>
      <div className="print w-full rounded-lg bg-panel-raised p-5 ring-1 ring-line-strong">
        <h2 className="flex items-center justify-start gap-2 text-xl font-semibold text-fg">
          Summary <MdOutlineSummarize />{" "}
          {moment(payslips[0].recordDate).format("MMMM YYYY")}
        </h2>
        <ul className="mt-5 grid w-full grid-cols-1 gap-5">
          <li className="grid w-full grid-cols-2 [@media_screen_and_(max-width:767px)]:gap-3 [@media_screen_and_(max-width:767px)]:[&>span]:text-base">
            <span className="text-xl">รายการ</span>
            <span className="font-semibold">ยอดเงิน</span>
          </li>
          <li className="grid w-full grid-cols-2 [@media_screen_and_(max-width:767px)]:gap-3 [@media_screen_and_(max-width:767px)]:[&>span]:text-base">
            <span className="text-xl">ค่าประกันสังคมจากบริษัท</span>
            <span className="font-semibold">
              {Number(companySocialSecurity).toLocaleString()}
            </span>
          </li>
          <li className="grid w-full grid-cols-2 [@media_screen_and_(max-width:767px)]:gap-3 [@media_screen_and_(max-width:767px)]:[&>span]:text-base">
            <span className="text-xl">ประกันสังคมพนักงาน</span>
            <span className="font-semibold">
              {payslips
                ?.reduce((acc, payslip) => {
                  return acc + payslip.socialSecurity;
                }, 0)
                .toLocaleString()}
            </span>
          </li>
          <li className="grid w-full grid-cols-2 [@media_screen_and_(max-width:767px)]:gap-3 [@media_screen_and_(max-width:767px)]:[&>span]:text-base">
            <span className="text-xl">ค่าปรึกษาบัญชี</span>
            <span className="font-semibold">
              {Number(consultingFee).toLocaleString()}
            </span>
          </li>
          <li className="grid w-full grid-cols-2 [@media_screen_and_(max-width:767px)]:gap-3 [@media_screen_and_(max-width:767px)]:[&>span]:text-base">
            <span className="text-xl">Total Tax</span>
            <span className="font-semibold">
              {payslips
                ?.reduce((acc, payslip) => {
                  return acc + payslip.tax;
                }, 0)
                .toLocaleString()}
            </span>
          </li>
          <li className="grid w-full grid-cols-2 [@media_screen_and_(max-width:767px)]:gap-3 [@media_screen_and_(max-width:767px)]:[&>span]:text-base">
            <span className="text-xl">
              Total To Transfer - ยอดรวมที่ต้องโอน
            </span>
            <span className="text-xl font-semibold">
              {(
                Number(companySocialSecurity) +
                payslips?.reduce((acc, payslip) => {
                  return acc + payslip.socialSecurity;
                }, 0) +
                Number(consultingFee) +
                payslips?.reduce((acc, payslip) => {
                  return acc + payslip.tax;
                }, 0)
              ).toLocaleString()}
            </span>
          </li>
        </ul>
      </div>
    </div>
  );
}

export default withLoader(Index, async ({ token, pathname, params, searchParams }) => {
  const session = await checkUser(token, pathname);
  if ("redirect" in session) return session;
  return {
    props: {
      payslips: await GetAllPayslipByMonthsService({
        recordDate: decodeURIComponent(String(params.recordDate)),
      }),
      companySocialSecurity: searchParams.get("companySocialSecurity") ?? "",
      consultingFee: searchParams.get("consultingFee") ?? "",
    },
  };
});

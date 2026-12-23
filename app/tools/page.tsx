"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import PayslipGenerator from "../../components/payslip/payslipGenerator";
import SimCard from "../../components/simCard/simCard";
import SmsDaisy from "../../components/sms-daisy/SmsDaisy";
import SmsPinverify from "../../components/sms-pinverify/SmsPinverify";
import SmsVirtualsms from "../../components/sms-virtualsms/SmsVirtualsms";
import SmsBulk from "../../components/sms-bulk/SmsBulk";
import SmsPool from "../../components/sms-pool/SmsPool";
import SmsPvas from "../../components/sms-pva/SmsPvas";
import SmsTextVerified from "../../components/sms-textverified/SmsTextVerified";
import ParterReport from "../../components/everflow-reports/ParterReport";
import { OxyClickTools } from "../../data/menus";
import withAuth from "../../components/auth/withAuth";
import DashboardLayout from "../../layouts/dashboardLayout";
import { Partner, User } from "../../models";
import SmsReport from "../../components/sms-report/SmsReport";
import CloudPhone from "@/components/cloud-phone/CloudPhone";
import SmsBowers from "../../components/sms-bower/SmsBowers";
import SmsBerry from "../../components/sms-berry/SmsBerry";
import SmsGetatexts from "../../components/sms-getatext/SmsGetatexts";
import IntimateInfoContent from "@/components/IntimateInfoContents/IntimateInfoContent";

// Dynamically import your component with SSR turned off
const PartnerLeague = dynamic(
  () => import("../../components/partner-league/PartnerLeague"), // Adjust the path to your component
  { ssr: false },
);

function Index({ user }: { user: User & { partner: Partner | null } }) {
  const menu = useSearchParams()?.get("option") as OxyClickTools;

  return (
    <DashboardLayout user={user}>
      {menu === "partners-performance" && <ParterReport user={user} />}
      {menu === "payslip" && <PayslipGenerator />}
      {menu === "sms-etms" && <SimCard user={user} />}
      {menu === "sms-pva" && <SmsPvas user={user} />}
      {menu === "sms-pool" && <SmsPool user={user} />}
      {menu === "sms-textverified" && <SmsTextVerified user={user} />}
      {menu === "league-table" && <PartnerLeague user={user} />}
      {menu === "sms-pinverify" && <SmsPinverify user={user} />}
      {menu === "sms-virtualsms" && <SmsVirtualsms user={user} />}
      {menu === "sms-bulk" && <SmsBulk user={user} />}
      {menu === "sms-report" && <SmsReport />}
      {menu === "sms-berry" && <SmsBerry user={user} />}
      {menu === "cloud-phone" && <CloudPhone />}
      {menu === "sms-bower" && <SmsBowers user={user} />}
      {menu === "sms-getatext" && <SmsGetatexts user={user} />}
      {menu === "intimate-info-content" && <IntimateInfoContent user={user} />}
    </DashboardLayout>
  );
}

export default withAuth(Index);

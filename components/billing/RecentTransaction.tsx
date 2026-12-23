import { IconType } from "react-icons";
import { Transaction, TransactionStatus, TransactionType } from "../../models";
import { FaMinus, FaPlus } from "react-icons/fa6";
import { FaUndo } from "react-icons/fa";
import { formatCurrency, formatUSDCurrency } from "../../utils";
import { useGetTransacntionOxypoint } from "../../react-query";
import { FormEvent, useState } from "react";
import { Button } from "../ui/button";
import { Pagination } from "../ui/pagination";
import { TextField } from "../ui/textField";

const RecentTransaction: React.FC = () => {
  const [page, setPage] = useState(1);

  const getTransactionAppearance = (
    type: TransactionType,
  ): { Icon: IconType; colors: string } => {
    switch (type) {
      case TransactionType.TOPUP:
        return { Icon: FaPlus, colors: "bg-green-500/15 text-green-600" };
      case TransactionType.SPEND:
        return { Icon: FaMinus, colors: "bg-red-500/15 text-red-600" };
      case TransactionType.REFUND:
        return { Icon: FaUndo, colors: "bg-purple-500/15 text-purple-600" };
      default:
        return { Icon: FaPlus, colors: "bg-panel-raised text-fg-muted" };
    }
  };

  const getAmountPrefix = (type: TransactionType): string => {
    return type === TransactionType.SPEND ? "-" : "+";
  };

  const getAmountColor = (
    type: TransactionType,
    status: TransactionStatus,
  ): string => {
    if (status === TransactionStatus.FAILED) return "text-red-500";
    if (type === TransactionType.SPEND) return "text-red-600";
    return "text-green-600";
  };

  const transactions = useGetTransacntionOxypoint({
    page: page,
    limit: 10,
  });
  const [jumpToPageInput, setJumpToPageInput] = useState("");

  const totalPage = transactions.data?.totalPage ?? 1;
  // ✅ 2. Create the handler function for form submission
  const handleJumpToPage = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); // Prevents the browser from reloading the page
    const targetPage = parseInt(jumpToPageInput, 10);

    // Validate the input
    if (!isNaN(targetPage) && targetPage >= 1 && targetPage <= totalPage) {
      setPage(targetPage); // Set the new page
      setJumpToPageInput(""); // Clear the input field
    }
  };

  return (
    <div className="rounded-xl bg-panel p-4 shadow-md sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-semibold text-fg">
          Recent Transactions
        </h2>
      </div>
      <div className="space-y-3">
        {transactions.data?.data.map((tx) => {
          const { Icon, colors } = getTransactionAppearance(tx.type);
          const amountPrefix = getAmountPrefix(tx.type);
          const amountColor = getAmountColor(tx.type, tx.status);

          return (
            <div
              key={tx.id}
              className={`flex items-center justify-between gap-3 rounded-lg p-3 transition-colors duration-200 ${tx.status === TransactionStatus.FAILED ? "bg-red-500/10" : "bg-panel-raised hover:bg-hover"}`}
            >
              {/* Left side: Icon + Text */}
              <div className="flex min-w-0 items-center space-x-3 sm:space-x-4">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${colors}`}
                >
                  <Icon />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap gap-1">
                    <div
                      className={`flex w-max items-center justify-center rounded-xl px-2 text-xs font-semibold text-fg ${colors}`}
                    >
                      {tx.type}{" "}
                    </div>
                    <span className="min-w-0 text-sm font-semibold text-fg-muted [overflow-wrap:anywhere]">
                      {tx.detail}
                    </span>
                  </div>

                  <p className="font  text-sm text-fg-muted">
                    {new Date(tx.createAt).toLocaleString("en-US", {
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                      hour12: true,
                    })}
                  </p>
                </div>
              </div>
              {/* Right side: Amount + Fee */}
              <div className="shrink-0 text-right">
                <p className={`font-bold ${amountColor}`}>
                  {tx.status === TransactionStatus.FAILED
                    ? "Failed"
                    : `${amountPrefix}${formatUSDCurrency(tx.amount)}`}
                </p>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-5 flex w-full justify-center">
        <div className="mt-5 flex w-full flex-col items-center justify-center gap-4 md:flex-row">
          <Pagination
            onChange={(e, newPage) => setPage(newPage)}
            page={page}
            count={totalPage}
            color="primary"
            showFirstButton
            showLastButton
          />
          <form
            onSubmit={handleJumpToPage}
            className="flex items-center gap-2"
          >
            <TextField
              label="Page"
              type="number"
              size="small"
              variant="outlined"
              value={jumpToPageInput}
              onChange={(e) => setJumpToPageInput(e.target.value)}
              className="w-[100px]"
            />
            <Button type="submit" variant="contained">
              Go
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default RecentTransaction;

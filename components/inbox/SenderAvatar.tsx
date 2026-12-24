import { formatSender } from "./format";

const COLORS = [
  "bg-blue-600 text-white",
  "bg-teal-700 text-white",
  "bg-purple-600 text-white",
  "bg-amber-700 text-white",
  "bg-pink-700 text-white",
  "bg-lime-700 text-white",
];

interface SenderAvatarProps {
  fromName: string | null;
  fromAddress: string;
}

/** The sender's initial, always in the same color for the same address. */
export default function SenderAvatar({
  fromName,
  fromAddress,
}: SenderAvatarProps) {
  const sum = Array.from(fromAddress).reduce(
    (total, char) => total + char.charCodeAt(0),
    0,
  );
  const initial = Array.from(formatSender(fromName, fromAddress).trim())[0];
  return (
    <span
      aria-hidden
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold uppercase ${COLORS[sum % COLORS.length]}`}
    >
      {initial ?? "?"}
    </span>
  );
}

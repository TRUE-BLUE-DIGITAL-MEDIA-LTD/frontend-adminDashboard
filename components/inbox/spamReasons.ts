/** One reason code from the server in plain words, or null for a code this version does not know. */
function describe(
  code: string,
  senderDomain: string | undefined,
): string | null {
  switch (code) {
    case "dmarc_fail":
      return `${senderDomain ?? "The sender's domain"} asks mail servers to refuse mail like this, because it failed their sender check.`;
    case "listed_link_host":
      return "It links to a site that scammers often use.";
    case "recipient_in_link":
      return "Its links contain this mailbox's address in hidden form, so the sender can tell who clicked.";
    case "no_link_to_sender":
      return `None of its links go to ${senderDomain ?? "the sender's own site"}.`;
    case "no_message_id":
      return "It is missing an ID that normal mail programs add.";
    default:
      return null;
  }
}

export function describeSpamReasons(
  codes: string[] | undefined,
  fromAddress: string,
): string[] {
  const senderDomain = fromAddress.split("@")[1] || undefined;
  return (codes ?? [])
    .map((code) => describe(code, senderDomain))
    .filter((text): text is string => text !== null);
}

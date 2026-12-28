import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { InboundEmailDetail, InboxFolder } from "../models";
import {
  EnableMailService,
  GetInboundEmailService,
  ListInboundEmailsService,
  ListMailboxesService,
  MarkEmailReadService,
  SetEmailSpamService,
} from "../services/admin/inbox";

export const INBOX_PAGE_SIZE = 20;

export const keyInbox = {
  mailboxes: ["inbox-mailboxes"] as const,
  emails: (mailboxId: string, folder: InboxFolder, page: number) =>
    ["inbox-emails", mailboxId, folder, page] as const,
  email: (emailId: string) => ["inbox-email", emailId] as const,
};

export function useInboxMailboxes() {
  return useQuery({
    queryKey: keyInbox.mailboxes,
    queryFn: () => ListMailboxesService({}),
    staleTime: 30 * 1000, // an inbox must not use the app's 1-hour default
    refetchInterval: 60 * 1000,
  });
}

export function useInboxEmails(
  mailboxId: string | null,
  folder: InboxFolder,
  page: number,
) {
  return useQuery({
    queryKey: keyInbox.emails(mailboxId ?? "", folder, page),
    queryFn: () =>
      ListInboundEmailsService({
        mailboxId: mailboxId!,
        folder,
        page,
        limit: INBOX_PAGE_SIZE,
      }),
    enabled: !!mailboxId,
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000, // in step with the unread counts
  });
}

export function useInboxEmail(emailId: string | null) {
  return useQuery({
    queryKey: keyInbox.email(emailId ?? ""),
    queryFn: () => GetInboundEmailService(emailId!),
    enabled: !!emailId,
  });
}

export function useMarkEmailRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (emailId: string) => MarkEmailReadService(emailId),
    onSuccess() {
      queryClient.invalidateQueries({ queryKey: keyInbox.mailboxes });
      queryClient.invalidateQueries({ queryKey: ["inbox-emails"] });
    },
  });
}

export function useSetEmailSpam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { emailId: string; isSpam: boolean }) =>
      SetEmailSpamService(input),
    onSuccess(_data, { emailId, isSpam }) {
      // Written straight away: a stale copy would show spam with its images when reopened.
      queryClient.setQueryData<InboundEmailDetail>(
        keyInbox.email(emailId),
        (email?: InboundEmailDetail) => email && { ...email, isSpam },
      );
      queryClient.invalidateQueries({ queryKey: keyInbox.mailboxes });
      queryClient.invalidateQueries({ queryKey: ["inbox-emails"] });
    },
  });
}

export function useEnableMail() {
  return useMutation({
    mutationFn: (input: { domainId: string }) => EnableMailService(input),
  });
}

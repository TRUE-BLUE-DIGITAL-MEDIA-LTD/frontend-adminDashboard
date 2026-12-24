import { parseCookies, setCookie } from "nookies";
import {
  DeleteAccountService,
  ResetTotpAccountService,
  RestoreAccountService,
} from "../../../services/admin/account";
import { SignInAsAnoterUserService } from "../../../services/admin/user";
import Swal from "../../ui/swal";

type AccountAction = {
  userId: string;
  email: string;
  /** Reloads the account list after the change. */
  refetch: () => Promise<unknown>;
};

export const handleDeletAccount = async ({
  userId,
  email,
  refetch,
}: AccountAction) => {
  const replacedText = email.replace(/ /g, "_");
  let content = document.createElement("div");
  content.innerHTML =
    "<div>Please type this</div> <strong></strong> <div>to confirm suspending</div>";
  content.querySelector("strong")!.textContent = replacedText;
  const { value } = await Swal.fire({
    title: "Suspend Account",
    icon: "warning",
    input: "text",
    footer:
      "Please keep it mind if you suspend this account, it can not be reverted!",
    html: content,
    showCancelButton: true,
    inputValidator: (value) => {
      if (value !== replacedText) {
        return "Please Type Correctly";
      }
    },
  });
  if (value) {
    try {
      Swal.fire({
        title: "Trying To Suspend",
        html: "Loading....",
        allowEscapeKey: false,
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
        },
      });

      await DeleteAccountService({
        userId: userId,
      });
      await refetch();
      Swal.fire("Suspended!", "Successfully Suspended Account", "success");
    } catch (err: any) {
      console.log(err);
      Swal.fire("error!", err.message?.toString(), "error");
    }
  }
};

export const handleSignInAsAnotherUser = async ({ email }: { email: string }) => {
  try {
    Swal.fire({
      title: "Trying To Sign In",
      html: "Loading....",
      allowEscapeKey: false,
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      },
    });
    const cookies = parseCookies();
    const currentAccessToken = cookies.access_token;
    const user = await SignInAsAnoterUserService({ email });
    // Saved only after the switch worked, or a failure would show "Stop Impersonate".
    setCookie(null, "impersonate_access_token", currentAccessToken, {
      maxAge: 30 * 24 * 60 * 60, // Cookie expiration time in seconds (e.g., 30 days)
      path: "/", // Cookie path (can be adjusted based on your needs)
    });
    setCookie(null, "access_token", user.access_token, {
      maxAge: 30 * 24 * 60 * 60, // Cookie expiration time in seconds (e.g., 30 days)
      path: "/", // Cookie path (can be adjusted based on your needs)
    });
    window.location.reload();
    Swal.fire({
      title: "Success",
      html: `Successfully Signed In As ${user.user.name}`,
      icon: "success",
    });
  } catch (err: any) {
    console.log(err);
    Swal.fire("error!", err.message?.toString(), "error");
  }
};

export const handleResetTotp = async ({
  userId,
  email,
  refetch,
}: AccountAction) => {
  const { isConfirmed } = await Swal.fire({
    title: "Reset Authenticator",
    text: `Reset Google Authenticator for ${email}? Until they set it up again, their password alone is enough to sign in, so make sure the request really came from them.`,
    icon: "warning",
    showCancelButton: true,
    confirmButtonText: "Reset",
  });
  if (!isConfirmed) return;
  try {
    Swal.fire({
      title: "Trying To Reset",
      html: "Loading....",
      allowEscapeKey: false,
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      },
    });
    await ResetTotpAccountService({ userId });
    await refetch();
    Swal.fire(
      "Reset!",
      "The user will be asked to set up a new authenticator",
      "success",
    );
  } catch (err: any) {
    console.log(err);
    Swal.fire("error!", err.message?.toString(), "error");
  }
};

export const handleRestoreAccount = async ({
  userId,
  email,
  refetch,
}: AccountAction) => {
  const { isConfirmed } = await Swal.fire({
    title: "Restore Account",
    text: `Restore ${email}? The account will be able to sign in again.`,
    icon: "question",
    showCancelButton: true,
    confirmButtonText: "Restore",
  });
  if (!isConfirmed) return;
  try {
    Swal.fire({
      title: "Trying To Restore",
      html: "Loading....",
      allowEscapeKey: false,
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      },
    });
    await RestoreAccountService({ userId });
    await refetch();
    Swal.fire("Restored!", "Successfully Restored Account", "success");
  } catch (err: any) {
    console.log(err);
    Swal.fire("error!", err.message?.toString(), "error");
  }
};

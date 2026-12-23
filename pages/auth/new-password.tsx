import { GetServerSideProps, GetServerSidePropsContext } from "next";
import { parseCookies } from "nookies";
import React, { useState } from "react";
import { GetUser } from "../../services/admin/user";
import { Message, User } from "../../models";
import { useRouter } from "next/router";
import { NewPasswordService } from "../../services/auth/new-password";
import { Alert, Snackbar } from "../../components/ui/snackbar";
import { Avatar, Typography } from "../../components/ui/misc";
import { TextField } from "../../components/ui/textField";
import { LockOutlinedIcon } from "../../components/ui/icons";
import ThemeToggle from "../../components/common/ThemeToggle";
function NewPassword({ user }: { user: User }) {
  const router = useRouter();
  const [triggerRedirect, setTriggerRedirect] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [newPasswordData, setNewPasswordData] = useState<{ password: string }>({
    password: "",
  });
  const [message, setMessage] = useState<Message>({
    status: "success",
    message: "",
  });
  const [open, setOpen] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    try {
      setIsLoading(() => true);
      event.preventDefault();
      await NewPasswordService({
        userId: user.id,
        newPassword: newPasswordData.password as string,
      });
      setMessage(() => {
        return {
          status: "success",
          message: "Successfully Reset Password",
        };
      });
      setIsLoading(() => false);
      setOpen(() => true);

      setTriggerRedirect(() => true);
      router.push("/");
    } catch (err: any) {
      console.log(err);
      setOpen(() => true);
      setIsLoading(() => false);
      setMessage(() => {
        return {
          status: "error",
          message: err.message?.toString(),
        };
      });
    }
  };

  const handleClose = (event: React.SyntheticEvent | Event, reason: string) => {
    if (reason === "clickaway") {
      return;
    }

    setOpen(false);
  };
  return (
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-gradient-to-b from-second-color to-supper-main-color text-fg dark:from-panel dark:to-surface">
      <div className="fixed right-4 top-4 z-50">
        <ThemeToggle compact />
      </div>
      {triggerRedirect && (
        <div className="fixed inset-0 z-40 animate-pulse bg-blue-300/80 backdrop-blur-sm"></div>
      )}
      <Snackbar open={open} autoHideDuration={6000} onClose={handleClose}>
        <Alert variant="filled" severity={message?.status}>
          {message?.message}
        </Alert>
      </Snackbar>

      <div className="flex w-full flex-col items-center px-4 py-16 sm:w-8/12 justify-center gap-2">
        <Avatar className="m-2 bg-main-color text-white">
          <LockOutlinedIcon />
        </Avatar>
        <Typography component="h1" variant="h5">
          Enter New Password
        </Typography>
        <form className="flex w-full max-w-sm flex-col" onSubmit={handleSubmit}>
          <TextField
            margin="normal"
            required
            onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
              setNewPasswordData((prev) => {
                return {
                  ...prev,
                  password: event.target.value,
                };
              })
            }
            fullWidth
            name="password"
            label="Password"
            type="password"
            id="password"
            autoComplete="current-password"
          />
          {isLoading ? (
            <div
              className="animate-pulse rounded-lg bg-blue-500 px-20 py-2 text-center
         font-Poppins text-lg font-semibold text-white
      ring-blue-200 transition duration-150 hover:bg-blue-600 hover:ring-2 active:scale-110"
            >
              loading...
            </div>
          ) : (
            <button
              className="rounded-lg bg-blue-500 px-20 py-2
           font-Poppins text-lg font-semibold text-white
        ring-blue-200 transition duration-150 hover:bg-blue-600 hover:ring-2 active:scale-110"
            >
              enter
            </button>
          )}
        </form>
      </div>
    </div>
  );
}

export default NewPassword;

export const getServerSideProps: GetServerSideProps = async (
  context: GetServerSidePropsContext,
) => {
  try {
    const cookies = parseCookies(context);
    const accessToken = cookies.access_token;
    const user = await GetUser({ access_token: accessToken });
    return {
      props: {
        user,
      },
    };
  } catch (err) {
    console.log(err);
    return {
      redirect: {
        permanent: false,
        destination: "/auth/sign-in",
      },
    };
  }
};

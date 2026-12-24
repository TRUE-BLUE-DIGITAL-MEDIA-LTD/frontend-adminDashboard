import Image from 'next/image';
import React, { useState } from 'react';
import { useRouter } from 'next-nprogress-bar';
import SpinLoading from '../loadings/spinLoading';
import Swal from "../ui/swal";
import { ErrorMessages } from '../../models';
import { ValidatePasscodeTOTPService } from '../../services/auth/multi-auth';
import { setCookie } from 'nookies';

function TotpRequire({ email }: { email: string }) {
  const [code, setCode] = useState<string>('');
  const [trustDevice, setTrustDevice] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleValidatePasscode = async (event: React.FormEvent) => {
    try {
      event.preventDefault();
      setIsLoading(true);
      const validate = await ValidatePasscodeTOTPService({
        code,
        email,
        trustDevice,
      });
      setCookie(null, 'access_token', validate.access_token, {
        path: '/',
        maxAge: 30 * 24 * 60 * 60,
      });
      router.push('/');
      setIsLoading(false);
      Swal.fire({ title: 'Success', text: 'Login Success', icon: 'success' });
    } catch (error) {
      setIsLoading(false);
      console.log(error);
      const result = error as ErrorMessages;
      Swal.fire({
        title: result.error,
        text: result.message.toString(),
        footer: 'Error Code :' + result.statusCode?.toString(),
        icon: 'error',
      });
    }
  };

  return (
    <div className="flex h-min w-full max-w-sm flex-col items-center justify-start gap-2 rounded-2xl bg-panel p-5 font-Poppins drop-shadow-lg">
      <h1 className="text-center text-lg font-semibold">
        Two Factor Authentication Required
      </h1>
      <h2 className="flex items-center justify-center gap-1 text-cyan-800 dark:text-icon-color">
        using google authenticator{' '}
        <Image
          src={'/image/Google_Authenticator.png'}
          height={30}
          width={30}
          alt="logo"
        />
      </h2>

      <form
        onSubmit={handleValidatePasscode}
        className="flex w-full max-w-[15rem] flex-col gap-2"
      >
        <input
          type="text"
          onChange={(e) => setCode(e.target.value)}
          value={code}
          placeholder="Enter the 6 digit code"
          className="h-10 w-full rounded-md p-2 text-center ring-1 ring-line-strong focus:outline-none active:outline-none"
          maxLength={6}
          minLength={6}
          pattern="\d{6}"
          onInput={(e) => {
            const target = e.target as HTMLInputElement;
            target.value = target.value.replace(/[^0-9]/g, '');
          }}
        />

        <label className="flex min-h-10 items-center gap-2 text-sm text-fg">
          <input
            type="checkbox"
            checked={trustDevice}
            onChange={(e) => setTrustDevice(e.target.checked)}
          />
          Trust this device for 7 days
        </label>

        <button
          disabled={isLoading}
          className="flex h-10 w-full items-center justify-center rounded-md bg-panel-raised text-fg hover:bg-hover"
        >
          {isLoading ? <SpinLoading /> : 'Confirm'}
        </button>
      </form>
    </div>
  );
}

export default TotpRequire;

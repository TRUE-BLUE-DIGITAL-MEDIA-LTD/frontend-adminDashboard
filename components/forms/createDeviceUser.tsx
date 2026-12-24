import React, { useState } from "react";
import {
  Button,
  FieldError,
  Form,
  Input,
  Label,
  TextField,
} from "react-aria-components";
import Swal from "../ui/swal";
import { ErrorMessages } from "../../models";
import {
  CreateDeviceUserService,
  ResponseGetDeviceUsersService,
} from "../../services/simCard/deviceUser";
import { UseQueryResult } from "@tanstack/react-query";
import { ResponseGetSimCardByPageService } from "../../services/simCard/simCard";
import { Dropdown } from "../ui/dropdown";
import { countries } from "../../data/country";
import { ModalOverlay } from "../ui/modalOverlay";

type CreateDeviceUserProps = {
  setTrigger: (value: boolean) => void;
  simCards: UseQueryResult<ResponseGetSimCardByPageService, Error>;
  deviceUser: UseQueryResult<ResponseGetDeviceUsersService, Error>;
};
function CreateDeviceUser({
  setTrigger,
  simCards,
  deviceUser,
}: CreateDeviceUserProps) {
  const [createData, setCreateData] = useState<{
    portNumber?: string;
    url?: string;
    country?: {
      code: string;
      country: string;
      countryCode: string;
      flag: string;
    };
    username?: string;
    password?: string;
  }>();

  const handleCreateDeviceUser = async (
    e: React.FormEvent<HTMLFormElement>,
  ) => {
    try {
      e.preventDefault();
      if (
        !createData?.portNumber ||
        !createData?.url ||
        !createData?.country ||
        !createData?.username ||
        !createData?.password
      ) {
        throw new Error("All fields are required");
      }
      Swal.fire({
        title: "Creating Device User",
        text: "Please wait...",
        showConfirmButton: false,
        allowOutsideClick: false,
        willOpen: () => {
          Swal.showLoading();
        },
      });
      await CreateDeviceUserService({
        portNumber: createData?.portNumber,
        url: createData?.url,
        country: createData?.country.country,
        username: createData?.username,
        password: createData?.password,
      });
      await deviceUser.refetch();
      await simCards.refetch();
      setTrigger(false);

      Swal.fire({
        title: "Device User Created",
        text: "Device User has been created successfully",
        icon: "success",
      });
    } catch (error) {
      let result = error as ErrorMessages;
      Swal.fire({
        title: result.error,
        text: result.message.toString(),
        footer: "Error Code :" + result.statusCode?.toString(),
        icon: "error",
      });
    }
  };
  const close = () => setTrigger(false);

  return (
    <ModalOverlay onClose={close} label="Create Device User" className="z-50 flex items-center justify-center p-4 font-Poppins">
      <Form
        onSubmit={handleCreateDeviceUser}
        className="flex h-max max-h-[90dvh] w-full max-w-sm flex-col gap-5 overflow-y-auto rounded-lg border 
         border-line bg-panel  
        p-5 drop-shadow-xl"
      >
        <Label className="text-center text-2xl font-bold">
          Create Device User
        </Label>
        <TextField>
          <Label>Port Number</Label>
          <Input
            onWheelCapture={(e) => {
              e.currentTarget.blur();
            }}
            value={createData?.portNumber}
            onChange={(e) => {
              setCreateData({
                ...createData,
                portNumber: e.target.value,
              });
            }}
            required
            type="number"
            placeholder="Port Number"
            inputMode="numeric"
            className="h-10 w-full rounded-md border border-line px-3"
          />
          <FieldError className="text-xs text-red-700 dark:text-red-400" />
        </TextField>
        <TextField>
          <Label>Port URL</Label>
          <Input
            onWheelCapture={(e) => {
              e.currentTarget.blur();
            }}
            value={createData?.url}
            onChange={(e) => {
              setCreateData({
                ...createData,
                url: e.target.value,
              });
            }}
            required
            type="url"
            placeholder="Port Url"
            className="h-10 w-full rounded-md border border-line px-3"
          />
          <FieldError className="text-xs text-red-700 dark:text-red-400" />
        </TextField>
        <TextField>
          <Label>Port Username</Label>
          <Input
            onWheelCapture={(e) => {
              e.currentTarget.blur();
            }}
            value={createData?.username}
            onChange={(e) => {
              setCreateData({
                ...createData,
                username: e.target.value,
              });
            }}
            required
            type="text"
            placeholder="Port Username"
            className="h-10 w-full rounded-md border border-line px-3"
          />
          <FieldError className="text-xs text-red-700 dark:text-red-400" />
        </TextField>
        <TextField>
          <Label>Port Password</Label>
          <Input
            onWheelCapture={(e) => {
              e.currentTarget.blur();
            }}
            value={createData?.password}
            onChange={(e) => {
              setCreateData({
                ...createData,
                password: e.target.value,
              });
            }}
            required
            type="text"
            placeholder="Port Password"
            className="h-10 w-full rounded-md border border-line px-3"
          />
          <FieldError className="text-xs text-red-700 dark:text-red-400" />
        </TextField>
        <TextField>
          <Label>Select Country</Label>
          <Dropdown
        panelClassName="oxy-overlay-panel"
            value={createData?.country}
            onChange={(e) => {
              setCreateData((prev) => {
                return { ...prev, country: e.value };
              });
            }}
            options={countries}
            optionLabel="country"
            placeholder="Select a Country"
            className="md:w-14rem w-full"
          />
          <FieldError className="text-xs text-red-700 dark:text-red-400" />
        </TextField>
        <Button
          type="submit"
          className="min-h-10 shrink-0 rounded-md bg-green-300 p-2 text-green-950
         transition hover:bg-green-400 active:scale-105"
        >
          Create
        </Button>
      </Form>
      <footer
        onClick={close}
        className="fixed bottom-0 left-0 right-0 top-0 -z-10 m-auto 
        bg-scrim backdrop-blur-md "
      ></footer>
    </ModalOverlay>
  );
}

export default CreateDeviceUser;

import { UseQueryResult } from "@tanstack/react-query";
import React, { useState } from "react";
import {
  CreateAccountService,
  ResponseGetAllAccountByPageService,
} from "../../../services/admin/account";
import Swal from "../../ui/swal";
import { Button } from "../../ui/button";
import { MenuItem, TextField } from "../../ui/textField";
import { Visibility, VisibilityOff } from "../../ui/icons";
import { accountListsRole } from "../../../data/accoutListsRoles";
import { Role } from "../../../models";

interface CreateAccount {
  setTriggerCreateAccount: React.Dispatch<React.SetStateAction<boolean>>;
  accounts: UseQueryResult<ResponseGetAllAccountByPageService, Error>;
}

interface FormDataCreateUser {
  email: string;
  name: string;
  password: string;
  role: Role;
}
interface ErrorFormData {
  email?: string;
  name?: string;
  password?: string;
  role?: string;
}
function CreateAccount({ setTriggerCreateAccount, accounts }: CreateAccount) {
  const [formData, setFormData] = useState<FormDataCreateUser>({
    email: "",
    name: "",
    password: "",
    role: "manager",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<ErrorFormData>({});

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    // Basic validation
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const newErrors: ErrorFormData = {};
      if (!formData.email.trim()) {
        newErrors.email = "Email is required";
      }
      if (!formData.name.trim()) {
        newErrors.name = "Name is required";
      }
      if (!formData.password.trim()) {
        newErrors.password = "Password is required";
      }
      if (!formData.role) {
        newErrors.role = "Role is required";
      }
      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
      } else {
        Swal.fire({
          title: "Creating An Acount",
          html: "Loading....",
          allowEscapeKey: false,
          allowOutsideClick: false,
          didOpen: () => {
            Swal.showLoading();
          },
        });
        await CreateAccountService({
          email: formData.email,
          password: formData.password,
          name: formData.name,
          role: formData.role,
        });
        await accounts.refetch();
        Swal.fire("success", "Successfully Create Account", "success");
        // Reset form and close modal
        setFormData({
          email: "",
          name: "",
          password: "",
          role: "manager",
        });

        setErrors({});
        document.body.style.overflow = "auto";
        setTriggerCreateAccount(false);
      }
    } catch (err: any) {
      console.log(err);
      Swal.fire("error!", err.message?.toString(), "error");
    }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <form
        className="relative z-10 flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-line bg-panel text-fg shadow-2xl"
        onSubmit={handleSubmit}
      >
        <header className="flex shrink-0 items-center justify-between border-b border-line px-4 sm:px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-fg">Create account</h2>
            <p className="text-xs text-fg-subtle">Add a new Control Center user</p>
          </div>
          <button
            type="button"
            onClick={() => {
              document.body.style.overflow = "auto";
              setTriggerCreateAccount(false);
            }}
            className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-lg px-2 py-1 text-fg-muted hover:bg-hover hover:text-fg"
            aria-label="Close"
          >
            ✕
          </button>
        </header>
        <div className="flex flex-col gap-4 overflow-y-auto px-4 sm:px-6 py-5">
          <TextField
            name="email"
            type="email"
            placeholder="example@oxyclick.com"
            label="Email"
            fullWidth
            value={formData.email}
            onChange={handleChange}
            error={Boolean(errors.email)}
            helperText={errors.email}
            className="[&>div]:bg-surface/40"
          />
          <TextField
            type="text"
            placeholder="Mr.Example"
            name="name"
            label="Name"
            fullWidth
            value={formData.name}
            onChange={handleChange}
            error={Boolean(errors.name)}
            helperText={errors.name}
            className="[&>div]:bg-surface/40"
          />
          <TextField
            type={showPassword ? "text" : "password"}
            placeholder="Type initial password"
            name="password"
            label="Password"
            InputProps={{
              endAdornment: showPassword ? (
                <Button onClick={() => setShowPassword(() => false)} className="text-fg-muted">
                  <Visibility />
                </Button>
              ) : (
                <Button onClick={() => setShowPassword(() => true)} className="text-fg-muted">
                  <VisibilityOff />
                </Button>
              ),
            }}
            fullWidth
            value={formData.password}
            onChange={handleChange}
            error={Boolean(errors.password)}
            helperText={errors.password}
            className="[&>div]:bg-surface/40"
          />
          <TextField
            select
            label="Role"
            fullWidth
            name="role"
            value={formData.role}
            onChange={handleChange}
            error={Boolean(errors.role)}
            helperText={errors.role}
            className="[&>div]:bg-surface/40"
          >
            {accountListsRole.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
        </div>
        <div className="flex shrink-0 items-center justify-end gap-3 border-t border-line px-4 sm:px-6 py-4">
          <button
            type="button"
            onClick={() => {
              document.body.style.overflow = "auto";
              setTriggerCreateAccount(false);
            }}
            className="min-h-10 rounded-full px-4 py-2 text-sm font-medium text-fg-muted transition hover:bg-hover hover:text-fg"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="min-h-10 rounded-full bg-fg px-5 py-2 text-sm font-semibold text-surface transition hover:bg-main-color hover:text-white"
          >
            Create
          </button>
        </div>
      </form>
      <footer
        onClick={() => {
          document.body.style.overflow = "auto";
          setTriggerCreateAccount(false);
        }}
        className="fixed inset-0 -z-10 bg-scrim"
      ></footer>
    </div>
  );
}


export default CreateAccount;

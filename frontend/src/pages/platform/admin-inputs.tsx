import { Field } from "../../common/form-field";
import { readText } from "./office-fields";
import { Credentials } from "./platform-api";

export const AdminInputs: React.FC = () => (
  <>
    <Field label="Username" name="username" autoComplete="off" autoCapitalize="none" maxLength={100} />
    <Field
      label="Password"
      name="password"
      type="password"
      hint="8 characters or more"
      autoComplete="new-password"
      minLength={8}
    />
  </>
);

export function readCredentials(form: HTMLFormElement): Credentials {
  return { username: readText(form, "username"), password: readText(form, "password") };
}

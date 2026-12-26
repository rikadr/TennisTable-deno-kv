import { Theme } from "../../client/client-config/get-client-config";
import { Field, inputClass } from "../../common/form-field";
import { OfficeFields } from "./platform-api";

export const OfficeFieldInputs: React.FC<{ office?: OfficeFields; themes?: string[] }> = ({
  office,
  themes = Object.values(Theme),
}) => (
  <>
    <Field label="Name" name="name" defaultValue={office?.name} maxLength={100} />
    <Field
      label="Title"
      name="title"
      hint="The text in the browser tab"
      defaultValue={office?.title ?? "Tennis🏆💔Table"}
      maxLength={100}
    />
    <Field label="Icon" name="favicon" hint="One emoji" defaultValue={office?.favicon ?? "🏓"} maxLength={100} />
    <label className="flex flex-col gap-1">
      <span className="font-semibold">Theme</span>
      <select name="theme" defaultValue={office?.theme ?? Theme.DEFAULT} className={inputClass}>
        {themes.map((theme) => (
          <option key={theme}>{theme}</option>
        ))}
      </select>
    </label>
    <Field
      label="Games before a player gets a rank"
      name="gameLimitForRanked"
      type="number"
      min={0}
      max={1000}
      defaultValue={office?.gameLimitForRanked ?? 5}
    />
  </>
);

export function readText(form: HTMLFormElement, name: string): string {
  return String(new FormData(form).get(name) ?? "");
}

export function readOfficeFields(form: HTMLFormElement): OfficeFields {
  return {
    name: readText(form, "name"),
    title: readText(form, "title"),
    favicon: readText(form, "favicon"),
    theme: readText(form, "theme"),
    gameLimitForRanked: Number(readText(form, "gameLimitForRanked")),
  };
}

/** A save sends only these, so that it does not undo a change that another admin made after the page loaded. */
export function changedFields(before: OfficeFields, after: OfficeFields): Partial<OfficeFields> {
  const keys = Object.keys(after) as (keyof OfficeFields)[];
  return Object.fromEntries(keys.filter((key) => after[key] !== before[key]).map((key) => [key, after[key]]));
}

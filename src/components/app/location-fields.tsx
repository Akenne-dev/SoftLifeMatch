"use client";

import { Field, Input, NativeSelect } from "@/components/ui/primitives";
import { countryOptions, NIGERIAN_STATES } from "@/lib/constants";

/** A state list for Nigeria; free text for a town or city anywhere else. */
export function CityField({
  countryCode,
  value,
  onChange,
  anyLabel,
  hint,
  error,
}: {
  countryCode: string;
  value: string;
  onChange: (city: string) => void;
  /** Set for filters: the label of the "no preference" choice. */
  anyLabel?: string;
  hint?: string;
  error?: string;
}) {
  const nigeria = countryCode === "NG";
  // Keep a saved value that isn't in the list selectable instead of silently changing it.
  const extra = value && !NIGERIAN_STATES.some((s) => s === value) ? value : null;
  return (
    <Field label={nigeria ? "State" : "City or town"} hint={hint} error={error}>
      {(p) =>
        nigeria ? (
          <NativeSelect {...p} value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">{anyLabel ?? "Choose your state"}</option>
            {extra ? <option value={extra}>{extra}</option> : null}
            {NIGERIAN_STATES.map((s) => (
              <option key={s} value={s}>
                {s === "Abuja" ? "Abuja (FCT)" : s}
              </option>
            ))}
          </NativeSelect>
        ) : (
          <Input {...p} maxLength={80} autoComplete="address-level2" placeholder={anyLabel ?? "e.g. Accra, London, Toronto"} value={value} onChange={(e) => onChange(e.target.value)} />
        )
      }
    </Field>
  );
}

export function CountryField({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  return (
    <Field label="Country">
      {(p) => (
        <NativeSelect {...p} autoComplete="country" value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">Choose your country</option>
          {countryOptions().map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </NativeSelect>
      )}
    </Field>
  );
}

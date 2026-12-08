"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import { BRAZIL_STATES } from "@/lib/domain";
import { Field, Input, Select } from "@/components/ui/field";
import { cn } from "@/lib/cn";

const cityCache = new Map<string, string[]>();

/** Official municipality names from IBGE, so city strings match across users. */
async function fetchCities(state: string, signal: AbortSignal): Promise<string[]> {
  const cached = cityCache.get(state);
  if (cached) return cached;
  const response = await fetch(
    `https://servicodados.ibge.gov.br/api/v1/localidades/estados/${state}/municipios?orderBy=nome`,
    { signal },
  );
  if (!response.ok) throw new Error(`IBGE ${response.status}`);
  const data = (await response.json()) as { nome: string }[];
  const names = data.map((c) => c.nome);
  cityCache.set(state, names);
  return names;
}

function normalize(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export function CityPicker({
  defaultState,
  defaultCity,
  errors,
  onChange,
}: {
  defaultState?: string | null;
  defaultCity?: string | null;
  errors?: { state?: string; city?: string };
  onChange?: (value: { state: string; city: string }) => void;
}) {
  const listId = useId();
  const [state, setState] = useState(defaultState ?? "");
  const [query, setQuery] = useState(defaultCity ?? "");
  const [city, setCity] = useState(defaultCity ?? "");
  const [loaded, setLoaded] = useState<{ state: string; cities: string[] } | null>(null);
  const [failedState, setFailedState] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!state) return;
    const controller = new AbortController();
    fetchCities(state, controller.signal)
      .then((names) => setLoaded({ state, cities: names }))
      .catch((error: unknown) => {
        if ((error as Error).name !== "AbortError") setFailedState(state);
      });
    return () => controller.abort();
  }, [state]);

  // Derived from the last response, so a stale state never shows another UF's cities.
  const cities = useMemo(() => (loaded?.state === state ? loaded.cities : []), [loaded, state]);
  const status: "idle" | "loading" | "error" = !state
    ? "idle"
    : failedState === state
      ? "error"
      : loaded?.state === state
        ? "idle"
        : "loading";

  const matches = useMemo(() => {
    const term = normalize(query.trim());
    if (!term) return cities.slice(0, 8);
    return cities.filter((c) => normalize(c).includes(term)).slice(0, 8);
  }, [cities, query]);

  function pick(name: string) {
    setCity(name);
    setQuery(name);
    setOpen(false);
    onChange?.({ state, city: name });
  }

  return (
    <div className="grid grid-cols-[96px_1fr] gap-3">
      <Field label="Estado" htmlFor={`${listId}-state`} error={errors?.state}>
        <div className="relative">
          <Select
            id={`${listId}-state`}
            name="state"
            value={state}
            aria-invalid={Boolean(errors?.state)}
            onChange={(e) => {
              setState(e.target.value);
              setCity("");
              setQuery("");
              setFailedState(null);
              onChange?.({ state: e.target.value, city: "" });
            }}
            required
          >
            <option value="" disabled>
              UF
            </option>
            {BRAZIL_STATES.map((uf) => (
              <option key={uf} value={uf}>
                {uf}
              </option>
            ))}
          </Select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" />
        </div>
      </Field>

      <Field
        label="Cidade"
        htmlFor={`${listId}-city`}
        error={errors?.city ?? (status === "error" ? "Não foi possível carregar as cidades." : undefined)}
      >
        <div className="relative">
          <Input
            id={`${listId}-city`}
            role="combobox"
            aria-expanded={open}
            aria-controls={`${listId}-list`}
            aria-autocomplete="list"
            aria-invalid={Boolean(errors?.city)}
            autoComplete="off"
            placeholder={state ? "Busque sua cidade" : "Escolha o estado"}
            disabled={!state}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCity("");
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          />
          {status === "loading" ? (
            <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted" />
          ) : null}
          {/* Only a city picked from the official list is submitted. */}
          <input type="hidden" name="city" value={city} />

          {open && state && matches.length > 0 ? (
            <ul
              id={`${listId}-list`}
              role="listbox"
              className="absolute inset-x-0 top-full z-30 mt-2 max-h-64 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-card"
            >
              {matches.map((name) => (
                <li key={name} role="option" aria-selected={name === city}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(name)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm",
                      name === city ? "bg-brand-soft font-semibold text-brand" : "hover:bg-surface-2",
                    )}
                  >
                    {name}
                    {name === city ? <Check className="size-4" /> : null}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </Field>
    </div>
  );
}

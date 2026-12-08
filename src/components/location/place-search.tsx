"use client";

import { useEffect, useId, useState } from "react";
import { Loader2, MapPin, Route } from "lucide-react";
import type { PlaceSuggestion } from "@/lib/places";
import { Field, Input } from "@/components/ui/field";
import { cn } from "@/lib/cn";

const MIN_CHARS = 3;
const DEBOUNCE_MS = 350;

type SearchState =
  | { status: "idle"; places: PlaceSuggestion[] }
  | { status: "loading"; places: PlaceSuggestion[] }
  | { status: "error"; places: PlaceSuggestion[]; message: string };

/**
 * Court/square/street name field with OpenStreetMap suggestions. Picking one
 * hands the full place (address + coordinates) back to the form.
 */
export function PlaceSearch({
  value,
  onValueChange,
  onPick,
  city,
  state,
  error,
}: {
  value: string;
  onValueChange: (value: string) => void;
  onPick: (place: PlaceSuggestion) => void;
  city: string | null;
  state: string | null;
  error?: string;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState<string | null>(null);
  const [search, setSearch] = useState<SearchState>({ status: "idle", places: [] });
  const [active, setActive] = useState(-1);

  // Only text typed by the user triggers a search (not a picked suggestion).
  useEffect(() => {
    const q = term?.trim() ?? "";
    if (q.length < MIN_CHARS) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearch((s) => ({ status: "loading", places: s.places }));
      const params = new URLSearchParams({ q });
      if (city && state) {
        params.set("city", city);
        params.set("state", state);
      }
      try {
        const response = await fetch(`/api/places?${params}`, { signal: controller.signal });
        const body = (await response.json()) as { places?: PlaceSuggestion[]; error?: string };
        if (!response.ok) throw new Error(body.error ?? "Busca indisponível.");
        setSearch({ status: "idle", places: body.places ?? [] });
        setActive(-1);
      } catch (cause) {
        if ((cause as Error).name === "AbortError") return;
        setSearch({ status: "error", places: [], message: "Busca de endereços indisponível. Preencha manualmente." });
      }
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [term, city, state]);

  const tooShort = (term?.trim().length ?? 0) < MIN_CHARS;
  const places = tooShort ? [] : search.places;
  const showList = open && !tooShort && (places.length > 0 || search.status !== "loading");

  function pick(place: PlaceSuggestion) {
    setOpen(false);
    setTerm(null);
    onPick(place);
  }

  return (
    <Field
      label="Quadra / praça"
      htmlFor="location_name"
      error={error ?? (search.status === "error" && !tooShort ? search.message : undefined)}
      hint="Digite o nome da quadra, praça ou rua e escolha uma sugestão: endereço e rota são preenchidos sozinhos."
    >
      <div className="relative">
        <MapPin className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-brand" />
        <Input
          id="location_name"
          name="location_name"
          role="combobox"
          aria-expanded={showList}
          aria-controls={`${listId}-list`}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          aria-invalid={Boolean(error)}
          autoComplete="off"
          placeholder="Ex: Praça do Pôr do Sol"
          maxLength={80}
          className="pr-10 pl-10"
          value={value}
          required
          onChange={(e) => {
            onValueChange(e.target.value);
            setTerm(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (!showList || places.length === 0) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((i) => (i + 1) % places.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => (i <= 0 ? places.length - 1 : i - 1));
            } else if (e.key === "Enter" && active >= 0) {
              e.preventDefault();
              const place = places[active];
              if (place) pick(place);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
        />
        {search.status === "loading" && !tooShort ? (
          <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted" />
        ) : null}

        {showList ? (
          <ul
            id={`${listId}-list`}
            role="listbox"
            className="absolute inset-x-0 top-full z-30 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-card"
          >
            {places.length === 0 ? (
              <li className="px-3 py-2.5 text-sm text-muted">
                {search.status === "error" ? search.message : "Nada encontrado. Preencha o endereço abaixo."}
              </li>
            ) : (
              places.map((place, index) => (
                <li key={place.id} id={`${listId}-${index}`} role="option" aria-selected={index === active}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(place)}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left",
                      index === active ? "bg-surface-2" : "hover:bg-surface-2",
                    )}
                  >
                    {place.kind === "street" ? (
                      <Route className="mt-0.5 size-4 shrink-0 text-muted" />
                    ) : (
                      <MapPin className="mt-0.5 size-4 shrink-0 text-brand" />
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{place.name}</span>
                      <span className="block truncate text-xs text-muted">{place.address}</span>
                    </span>
                  </button>
                </li>
              ))
            )}
            <li className="px-3 pt-1.5 pb-1 text-[10px] text-muted">Dados © colaboradores do OpenStreetMap</li>
          </ul>
        ) : null}
      </div>
    </Field>
  );
}

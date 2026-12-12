"use client";

import { useActionState, useRef, useState } from "react";
import { Crosshair, Link2, Lock, MapPinned, Navigation, Repeat } from "lucide-react";
import { toast } from "sonner";
import { createEventAction, updateEventAction } from "@/app/actions/events";
import type { EventRow } from "@/lib/database.types";
import { MAX_REPEAT_WEEKS } from "@/lib/validation";
import { FORMAT_LABELS, FORMATS, SKILL_LABELS, SKILLS } from "@/lib/domain";
import { googleMapsUrl, parseCoordinates, wazeUrl, type Coordinates } from "@/lib/maps";
import type { PlaceSuggestion } from "@/lib/places";
import { formatDuration } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { CityPicker } from "@/components/location/city-picker";
import { PlaceSearch } from "@/components/location/place-search";
import { ChoiceGroup } from "@/components/forms/choice-group";
import { BannerUpload } from "@/components/forms/banner-upload";

const RULE_PRESETS = ["Ganha fica", "21 pontos", "Jogo de 10 min", "Trazer colete", "Falta é cobrada", "Sem enterrada no aro baixo"];
const DURATIONS = [60, 90, 120, 180, 240];

function todayLocal(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

/** Splits an ISO timestamp into the device's local "YYYY-MM-DD" and "HH:MM". */
function toLocalParts(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  const local = d.toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

/** Google Maps link pinned on exact coordinates (also parsed back by parseCoordinates). */
function pinnedLink(point: Coordinates): string {
  return googleMapsUrl({ address: "", ...point });
}

function toIso(date: string, time: string): string {
  if (!date || !time) return "";
  const parsed = new Date(`${date}T${time}`);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString();
}

/** Create a racha, or edit one when `initial` is given (city/state stay fixed). */
export function EventForm({
  userId,
  defaultCity,
  defaultState,
  initial,
}: {
  userId: string;
  defaultCity: string | null;
  defaultState: string | null;
  initial?: EventRow;
}) {
  const editing = initial !== undefined;
  const [state, action, pending] = useActionState(
    editing ? updateEventAction.bind(null, initial.id) : createEventAction,
    null,
  );
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  const initialParts = initial ? toLocalParts(initial.starts_at) : null;
  const [date, setDate] = useState(() => initialParts?.date ?? todayLocal());
  const [time, setTime] = useState(initialParts?.time ?? "19:00");
  const [rules, setRules] = useState(initial?.rules ?? "");
  const initialCoords =
    initial?.latitude != null && initial.longitude != null
      ? { latitude: initial.latitude, longitude: initial.longitude }
      : null;
  const [coords, setCoords] = useState<Coordinates | null>(initialCoords);
  const [mapsLink, setMapsLink] = useState(initialCoords ? pinnedLink(initialCoords) : "");
  const [geocoding, setGeocoding] = useState(false);
  // True while the address text was typed by hand and not yet located on the map.
  const addressEdited = useRef(false);
  const [locating, setLocating] = useState(false);
  const [locationName, setLocationName] = useState(initial?.location_name ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [area, setArea] = useState({ city: initial?.city ?? defaultCity, state: initial?.state ?? defaultState });

  function addRule(rule: string) {
    setRules((current) => (current.includes(rule) ? current : current ? `${current}\n• ${rule}` : `• ${rule}`));
  }

  function handleMapsLink(value: string) {
    setMapsLink(value);
    if (!value.trim()) return setCoords(null);
    const parsed = parseCoordinates(value);
    setCoords(parsed);
    if (!parsed && value.includes("goo.gl")) {
      toast.info("Links curtos não trazem as coordenadas. Abra o link e copie a URL completa, ou use sua localização.");
    }
  }

  /** Sets the route point and shows its link in the maps field. */
  function pinLocation(point: Coordinates) {
    setCoords(point);
    setMapsLink(pinnedLink(point));
  }

  function applyPlace(place: PlaceSuggestion) {
    setLocationName(place.name);
    setAddress(place.address);
    addressEdited.current = false;
    pinLocation({ latitude: place.latitude, longitude: place.longitude });
    if (place.city && area.city && place.city !== area.city) {
      toast.warning(`Esse local fica em ${place.city}. Confira a cidade do racha.`);
    }
  }

  /** Fills empty name/address fields from the street at the GPS point. */
  async function fillFromPoint(point: Coordinates) {
    try {
      const params = new URLSearchParams({ lat: String(point.latitude), lon: String(point.longitude) });
      const response = await fetch(`/api/places?${params}`);
      if (!response.ok) return;
      const { place } = (await response.json()) as { place: PlaceSuggestion | null };
      if (!place) return;
      setAddress((current) => {
        if (current) return current;
        addressEdited.current = false;
        return place.address;
      });
      if (place.kind === "place") setLocationName((current) => current || place.name);
    } catch {
      // Optional enrichment: the coordinates are already set.
    }
  }

  /** Locates a hand-typed address on the map so the route link is filled automatically. */
  async function locateAddress() {
    const query = address.trim();
    if (!addressEdited.current || query.length < 3) return;
    addressEdited.current = false;
    const params = new URLSearchParams({ q: query.slice(0, 120) });
    if (area.city && area.state) {
      params.set("city", area.city);
      params.set("state", area.state);
    }
    setGeocoding(true);
    try {
      const response = await fetch(`/api/places?${params}`);
      const body = (await response.json()) as { places?: PlaceSuggestion[] };
      const match = response.ok ? body.places?.[0] : undefined;
      if (match) {
        pinLocation({ latitude: match.latitude, longitude: match.longitude });
      } else {
        toast.info("Não achamos esse endereço no mapa. Cole o link da quadra ou use sua localização.");
      }
    } catch {
      toast.info("Não foi possível localizar o endereço agora. Cole o link da quadra ou use sua localização.");
    } finally {
      setGeocoding(false);
    }
  }

  function useCurrentLocation() {
    if (!("geolocation" in navigator)) return toast.error("Seu navegador não suporta localização.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const point = { latitude: Number(pos.coords.latitude.toFixed(6)), longitude: Number(pos.coords.longitude.toFixed(6)) };
        pinLocation(point);
        setLocating(false);
        toast.success("Localização da quadra capturada!");
        void fillFromPoint(point);
      },
      () => {
        setLocating(false);
        toast.error("Não foi possível pegar sua localização.");
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <form action={action} className="space-y-6" noValidate>
      <BannerUpload userId={userId} initialUrl={initial?.banner_url ?? null} consentError={errors?.banner_consent} />
      {editing ? <input type="hidden" name="current_banner_url" value={initial.banner_url ?? ""} /> : null}

      <Field label="Nome do racha" htmlFor="title" error={errors?.title}>
        <Input id="title" name="title" defaultValue={initial?.title} placeholder="Ex: Jogo dos Amigos" maxLength={60} aria-invalid={Boolean(errors?.title)} required />
      </Field>

      <ChoiceGroup
        name="game_format"
        label="Formato"
        columns={5}
        defaultValue={initial?.game_format ?? "5x5"}
        options={FORMATS.map((f) => ({ value: f, label: FORMAT_LABELS[f] }))}
      />

      <ChoiceGroup
        name="skill_level"
        label="Nível do racha"
        columns={2}
        defaultValue={initial?.skill_level ?? ""}
        options={[
          { value: "", label: "Aberto a todos" },
          ...SKILLS.map((s) => ({ value: s, label: SKILL_LABELS[s] })),
        ]}
      />

      <div className="grid grid-cols-2 gap-3">
        <Field label="Data" htmlFor="date" error={errors?.starts_at}>
          <Input id="date" type="date" value={date} min={todayLocal()} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <Field label="Início" htmlFor="time">
          <Input id="time" type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
        </Field>
      </div>
      <input type="hidden" name="starts_at" value={toIso(date, time)} />

      <div className="grid grid-cols-2 gap-3">
        <Field label="Duração" htmlFor="duration_minutes" error={errors?.duration_minutes}>
          <Select id="duration_minutes" name="duration_minutes" defaultValue={String(initial?.duration_minutes ?? 120)}>
            {[...new Set([...DURATIONS, initial?.duration_minutes ?? 120])].sort((a, b) => a - b).map((m) => (
              <option key={m} value={m}>
                {formatDuration(m)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Limite de vagas" htmlFor="max_players" error={errors?.max_players} hint="Opcional">
          <Input
            id="max_players"
            name="max_players"
            type="number"
            inputMode="numeric"
            min={2}
            max={100}
            defaultValue={initial?.max_players ?? undefined}
            placeholder="Sem limite"
          />
        </Field>
      </div>

      {!editing ? (
        <Field
          label="Repetir"
          htmlFor="repeat_weeks"
          error={errors?.repeat_weeks}
          hint="Racha fixo? Criamos um jogo por semana, no mesmo dia e horário."
        >
          <div className="relative">
            <Repeat className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-brand" />
            <Select id="repeat_weeks" name="repeat_weeks" defaultValue="1" className="pl-10">
              <option value="1">Só esse jogo</option>
              {Array.from({ length: MAX_REPEAT_WEEKS - 1 }, (_, i) => i + 2).map((weeks) => (
                <option key={weeks} value={weeks}>
                  Toda semana, por {weeks} semanas
                </option>
              ))}
            </Select>
          </div>
        </Field>
      ) : null}

      <Field label="Regras do jogo" htmlFor="rules" error={errors?.rules}>
        <div className="mb-2 flex flex-wrap gap-2">
          {RULE_PRESETS.map((rule) => (
            <button
              key={rule}
              type="button"
              onClick={() => addRule(rule)}
              className="rounded-full bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand active:scale-95"
            >
              + {rule}
            </button>
          ))}
        </div>
        <Textarea
          id="rules"
          name="rules"
          value={rules}
          onChange={(e) => setRules(e.target.value)}
          maxLength={1000}
          placeholder="Ex: 21 pontos, ganha fica, 3x3 ou 5x5, trazer colete"
        />
      </Field>

      <div className="space-y-4 rounded-4xl border border-line bg-surface p-4">
        <p className="flex items-center gap-2 font-bold">
          <MapPinned className="size-5 text-brand" /> Local
        </p>
        {editing ? (
          <p className="text-sm text-muted">
            {initial.city}, {initial.state} <span className="text-xs">(a cidade não muda depois de criado)</span>
          </p>
        ) : (
          <CityPicker
            defaultState={defaultState}
            defaultCity={defaultCity}
            errors={{ state: errors?.state, city: errors?.city }}
            onChange={setArea}
          />
        )}
        <PlaceSearch
          value={locationName}
          onValueChange={setLocationName}
          onPick={applyPlace}
          city={area.city}
          state={area.state}
          error={errors?.location_name}
        />
        <Field label="Endereço completo" htmlFor="address" error={errors?.address}>
          <Input
            id="address"
            name="address"
            value={address}
            onChange={(e) => {
              setAddress(e.target.value);
              addressEdited.current = true;
            }}
            onBlur={() => void locateAddress()}
            placeholder="Rua, número, bairro"
            maxLength={200}
            autoComplete="street-address"
            required
          />
        </Field>

        <Field
          label="Link do Google Maps ou Waze"
          htmlFor="maps_link"
          error={errors?.latitude}
          hint={
            geocoding
              ? "Localizando o endereço no mapa…"
              : coords
                ? undefined
                : "Preenchido sozinho ao escolher o local ou digitar o endereço. Se preferir, cole o link."
          }
        >
          <div className="relative">
            <Link2 className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted" />
            <Input
              id="maps_link"
              value={mapsLink}
              onChange={(e) => handleMapsLink(e.target.value)}
              placeholder="Cole o link aqui"
              inputMode="url"
              className="pl-10"
            />
          </div>
        </Field>
        {coords ? (
          <div className="flex items-center gap-2 rounded-2xl bg-brand-soft p-3 text-sm">
            <Navigation className="size-4 shrink-0 text-brand" />
            <span className="min-w-0 flex-1 font-medium">Rota pronta para o “Como chegar”</span>
            <a href={wazeUrl({ address, ...coords })} target="_blank" rel="noreferrer" className="font-semibold text-brand underline">
              Waze
            </a>
            <a href={googleMapsUrl({ address, ...coords })} target="_blank" rel="noreferrer" className="font-semibold text-brand underline">
              Maps
            </a>
          </div>
        ) : null}
        <Button type="button" variant="outline" size="sm" className="w-full" onClick={useCurrentLocation} loading={locating}>
          <Crosshair className="size-4" /> Estou na quadra: usar minha localização
        </Button>
        <input type="hidden" name="latitude" value={coords?.latitude ?? ""} />
        <input type="hidden" name="longitude" value={coords?.longitude ?? ""} />
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-3xl border border-line bg-surface p-4 text-sm">
        <input
          type="checkbox"
          name="visibility"
          value="private"
          defaultChecked={initial?.visibility === "private"}
          className="mt-0.5 size-5 shrink-0 accent-[var(--brand)]"
        />
        <span>
          <span className="flex items-center gap-1.5 font-semibold">
            <Lock className="size-4 text-brand" /> Racha privado
          </span>
          <span className="mt-0.5 block text-xs text-muted">
            Não aparece no feed nem no mapa da cidade. Só entra quem receber o link
            {editing ? "." : ": depois de publicar, é só compartilhar com a turma."}
          </span>
        </span>
      </label>

      {state && !state.ok ? (
        <p role="alert" className="rounded-2xl bg-red-500/10 p-3 text-sm font-medium text-red-500">
          {state.error}
        </p>
      ) : null}

      <Button type="submit" size="lg" className="w-full" loading={pending}>
        {editing ? "Salvar alterações" : "Publicar racha"}
      </Button>
      {editing ? (
        <p className="text-center text-xs text-muted">Se mudar o horário, os confirmados recebem um aviso.</p>
      ) : null}
    </form>
  );
}

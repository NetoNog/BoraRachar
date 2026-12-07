"use client";

import { useActionState, useState } from "react";
import { Crosshair, Link2, MapPinned } from "lucide-react";
import { toast } from "sonner";
import { createEventAction } from "@/app/actions/events";
import { FORMAT_LABELS, FORMATS } from "@/lib/domain";
import { parseCoordinates, type Coordinates } from "@/lib/maps";
import { formatDuration } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { CityPicker } from "@/components/location/city-picker";
import { ChoiceGroup } from "@/components/forms/choice-group";
import { BannerUpload } from "@/components/forms/banner-upload";

const RULE_PRESETS = ["Ganha fica", "21 pontos", "Jogo de 10 min", "Trazer colete", "Falta é cobrada", "Sem enterrada no aro baixo"];
const DURATIONS = [60, 90, 120, 180, 240];

function todayLocal(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

function toIso(date: string, time: string): string {
  if (!date || !time) return "";
  const parsed = new Date(`${date}T${time}`);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString();
}

export function EventForm({
  userId,
  defaultCity,
  defaultState,
}: {
  userId: string;
  defaultCity: string | null;
  defaultState: string | null;
}) {
  const [state, action, pending] = useActionState(createEventAction, null);
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  const [date, setDate] = useState(todayLocal);
  const [time, setTime] = useState("19:00");
  const [rules, setRules] = useState("");
  const [mapsLink, setMapsLink] = useState("");
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [locating, setLocating] = useState(false);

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

  function useCurrentLocation() {
    if (!("geolocation" in navigator)) return toast.error("Seu navegador não suporta localização.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ latitude: Number(pos.coords.latitude.toFixed(6)), longitude: Number(pos.coords.longitude.toFixed(6)) });
        setMapsLink("");
        setLocating(false);
        toast.success("Localização da quadra capturada!");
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
      <BannerUpload userId={userId} consentError={errors?.banner_consent} />

      <Field label="Nome do racha" htmlFor="title" error={errors?.title}>
        <Input id="title" name="title" placeholder="Ex: Jogo dos Amigos" maxLength={60} aria-invalid={Boolean(errors?.title)} required />
      </Field>

      <ChoiceGroup
        name="game_format"
        label="Formato"
        columns={5}
        defaultValue="5x5"
        options={FORMATS.map((f) => ({ value: f, label: FORMAT_LABELS[f] }))}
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
          <Select id="duration_minutes" name="duration_minutes" defaultValue="120">
            {DURATIONS.map((m) => (
              <option key={m} value={m}>
                {formatDuration(m)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Limite de vagas" htmlFor="max_players" error={errors?.max_players} hint="Opcional">
          <Input id="max_players" name="max_players" type="number" inputMode="numeric" min={2} max={100} placeholder="Sem limite" />
        </Field>
      </div>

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
        <CityPicker defaultState={defaultState} defaultCity={defaultCity} errors={{ state: errors?.state, city: errors?.city }} />
        <Field label="Quadra / praça" htmlFor="location_name" error={errors?.location_name}>
          <Input id="location_name" name="location_name" placeholder="Ex: Praça do Pôr do Sol" maxLength={80} required />
        </Field>
        <Field label="Endereço completo" htmlFor="address" error={errors?.address}>
          <Input id="address" name="address" placeholder="Rua, número, bairro" maxLength={200} autoComplete="street-address" required />
        </Field>

        <Field
          label="Link do Google Maps ou Waze"
          htmlFor="maps_link"
          error={errors?.latitude}
          hint={coords ? `📍 ${coords.latitude}, ${coords.longitude} — rota exata no GPS` : "Opcional: deixa o “Como chegar” cravado na quadra."}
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
        <Button type="button" variant="outline" size="sm" className="w-full" onClick={useCurrentLocation} loading={locating}>
          <Crosshair className="size-4" /> Estou na quadra: usar minha localização
        </Button>
        <input type="hidden" name="latitude" value={coords?.latitude ?? ""} />
        <input type="hidden" name="longitude" value={coords?.longitude ?? ""} />
      </div>

      {state && !state.ok ? (
        <p role="alert" className="rounded-2xl bg-red-500/10 p-3 text-sm font-medium text-red-500">
          {state.error}
        </p>
      ) : null}

      <Button type="submit" size="lg" className="w-full" loading={pending}>
        Publicar racha
      </Button>
    </form>
  );
}

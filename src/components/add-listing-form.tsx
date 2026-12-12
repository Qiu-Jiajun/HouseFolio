"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { tagLabel } from "@/lib/keytag/tag-numbers";
import { useToast } from "@/components/ui/toast";
import { buildSameCommunityCloneDraft } from "@/lib/intake/clone-listing";
import { quickDraftCopy } from "@/content/zh-cn";
import { QuickPasteIntakePanel } from "./quick-paste-intake-panel";
import { quickPasteIntakeCopy as copy, intakeTagToast } from "@/content/zh-cn";
import { cacheOrStartCommute, type IntakePreview } from "@/lib/lbs/auto-commute";
import type { ListingIntakeDraft, ResolvedPoiCandidate } from "@/types/listing-intake";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LocationMapPicker } from "@/components/location-map-picker";
import {
  formatSuggestionValue,
  LocationSuggestionInput,
  type LocationSelection,
} from "@/components/location-suggestion-input";
import { getRentalTermTags, localEditCopy, locationMapPickerCopy, uiCopy, zhCN } from "@/content/zh-cn";
import { calculateListingRealCost } from "@/lib/algorithm/cost";
import { useLocalEditor } from "./use-local-editor";
import { LocalEditConflict } from "./local-edit-conflict";
import { loadLocalListings, updateLocalListing, saveLocalListing } from "@/lib/local-store/listings";
import { listingRentalFieldValidators, type Listing, type ListingRentalFields, type ListingSourcePlatform } from "@/types/listing";

const hasAmapJsApiKey = Boolean(
  process.env.NEXT_PUBLIC_AMAP_JS_API_KEY?.trim(),
);

type SourcePlatformOption = {
  label: string;
  value: ListingSourcePlatform;
};

type SourcePlatformSelectItem =
  | SourcePlatformOption
  | {
      groupLabel: string;
      options: SourcePlatformOption[];
    };

const sourcePlatformSelectItems: SourcePlatformSelectItem[] = [
  { label: zhCN.addListingForm.sourcePlatformOptions.manual, value: "manual" },
  {
    groupLabel: zhCN.addListingForm.sourcePlatformOptionGroups.commonPlatforms,
    options: [
      {
        label: zhCN.addListingForm.sourcePlatformOptions.beike,
        value: "beike",
      },
      {
        label: zhCN.addListingForm.sourcePlatformOptions.lianjia,
        value: "lianjia",
      },
      { label: zhCN.addListingForm.sourcePlatformOptions["58"], value: "58" },
      {
        label: zhCN.addListingForm.sourcePlatformOptions.anjuke,
        value: "anjuke",
      },
      {
        label: zhCN.addListingForm.sourcePlatformOptions.woaiwojia,
        value: "woaiwojia",
      },
      {
        label: zhCN.addListingForm.sourcePlatformOptions.fangtianxia,
        value: "fangtianxia",
      },
    ],
  },
  {
    groupLabel:
      zhCN.addListingForm.sourcePlatformOptionGroups.longTermApartments,
    options: [
      {
        label: zhCN.addListingForm.sourcePlatformOptions.ziroom,
        value: "ziroom",
      },
      {
        label: zhCN.addListingForm.sourcePlatformOptions.xiangyu,
        value: "xiangyu",
      },
      { label: zhCN.addListingForm.sourcePlatformOptions.boyu, value: "boyu" },
      {
        label: zhCN.addListingForm.sourcePlatformOptions.guanyu,
        value: "guanyu",
      },
      {
        label: zhCN.addListingForm.sourcePlatformOptions.mofang,
        value: "mofang",
      },
      {
        label: zhCN.addListingForm.sourcePlatformOptions.baletu,
        value: "baletu",
      },
    ],
  },
  {
    groupLabel: zhCN.addListingForm.sourcePlatformOptionGroups.communitySublets,
    options: [
      {
        label: zhCN.addListingForm.sourcePlatformOptions.xiaohongshu,
        value: "xiaohongshu",
      },
      {
        label: zhCN.addListingForm.sourcePlatformOptions.douban,
        value: "douban",
      },
      {
        label: zhCN.addListingForm.sourcePlatformOptions.xianyu,
        value: "xianyu",
      },
      {
        label: zhCN.addListingForm.sourcePlatformOptions.wechat_moments,
        value: "wechat_moments",
      },
      {
        label: zhCN.addListingForm.sourcePlatformOptions.qq_group,
        value: "qq_group",
      },
      {
        label: zhCN.addListingForm.sourcePlatformOptions.alumni_forum,
        value: "alumni_forum",
      },
    ],
  },
  {
    groupLabel: zhCN.addListingForm.sourcePlatformOptionGroups.offlineReferrals,
    options: [
      {
        label: zhCN.addListingForm.sourcePlatformOptions.local_agency_store,
        value: "local_agency_store",
      },
      {
        label: zhCN.addListingForm.sourcePlatformOptions.landlord_direct,
        value: "landlord_direct",
      },
      {
        label: zhCN.addListingForm.sourcePlatformOptions.referral,
        value: "referral",
      },
      {
        label: zhCN.addListingForm.sourcePlatformOptions.community_notice,
        value: "community_notice",
      },
    ],
  },
  {
    groupLabel:
      zhCN.addListingForm.sourcePlatformOptionGroups.policyInstitutions,
    options: [
      {
        label: zhCN.addListingForm.sourcePlatformOptions.public_rental_platform,
        value: "public_rental_platform",
      },
      {
        label:
          zhCN.addListingForm.sourcePlatformOptions.talent_apartment_platform,
        value: "talent_apartment_platform",
      },
      {
        label:
          zhCN.addListingForm.sourcePlatformOptions.employer_school_housing,
        value: "employer_school_housing",
      },
    ],
  },
  { label: zhCN.addListingForm.sourcePlatformOptions.other, value: "other" },
];

type RentalField = keyof ListingRentalFields;
type FormField = "title" | "rent" | "area" | "layout" | "district" | "addressHint" | RentalField;

const termCopy = zhCN.rentalTerms;
const rentalFields = Object.keys(listingRentalFieldValidators) as RentalField[];

function pickRentalTerms(source: ListingRentalFields, keys = rentalFields): ListingRentalFields {
  return Object.fromEntries(keys.map(key => [key, source[key]]));
}

const customLayoutChoice = "custom";

type AddListingFormProps = {
  initial?: Listing;
  cloneFromId?: string;
  initialSharedText?: string;
  compact?: boolean;
  onSaved?: () => void;
  onCancel?: () => void;
};

export function AddListingForm(props: AddListingFormProps) {
  const [iteration,setIteration] = useState(0);
  const [notice,setNotice] = useState("");
  return <>
    {notice && <p role="status" className="mb-3 rounded-xl border p-3">{notice}</p>}
    <ListingFormFields key={iteration} {...props} cloneFromId={iteration ? undefined : props.cloneFromId} initialSharedText={iteration ? undefined : props.initialSharedText} focusOnMount={iteration>0}
      onContinue={message=>{setNotice(message);setIteration(i=>i+1);}} />
  </>;
}

function ListingFormFields({ initial, cloneFromId, initialSharedText, onSaved, onCancel, compact, focusOnMount, onContinue }: AddListingFormProps & {
  focusOnMount:boolean; onContinue:(message:string)=>void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<FormField, string>>
  >({});
  const [isSaving, setIsSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [rent, setRent] = useState("");
  const [area, setArea] = useState("");
  const [layoutChoice, setLayoutChoice] = useState("");
  const [customLayout, setCustomLayout] = useState("");
  const [district, setDistrict] = useState("");
  const [addressHint, setAddressHint] = useState("");
  const [addressTyped, setAddressTyped] = useState(false);
  const [pickedLocation, setPickedLocation] = useState<Listing["locationRef"]>();
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourcePlatform, setSourcePlatform] =
    useState<ListingSourcePlatform>("manual");
  const [error, setError] = useState("");
  const [isLocationMapPickerOpen, setIsLocationMapPickerOpen] = useState(false);
  const locationMapTriggerRef = useRef<HTMLButtonElement>(null);
  const customLayoutRef = useRef<HTMLInputElement>(null);
  const layout =
    layoutChoice === customLayoutChoice ? customLayout : layoutChoice;

  const [rentalType,setRentalType] = useState<NonNullable<Listing["rentalType"]>>("unknown");
  const [rentalTerms, setRentalTerms] = useState<ListingRentalFields>({});
  const termsDetailsRef = useRef<HTMLDetailsElement>(null);
  const termTags = getRentalTermTags(rentalTerms);
  const invalidTerms = rentalFields.filter(key =>
    rentalTerms[key] !== undefined && !listingRentalFieldValidators[key](rentalTerms[key])
  );
  const cost = invalidTerms.length === 0
    ? calculateListingRealCost({ ...rentalTerms, rent: Number(rent) })
    : undefined;
  const [parsePending,setParsePending] = useState(false);
  const dirtyFieldsRef = useRef(new Set<string>());
  const previewRef = useRef<IntakePreview | undefined>(undefined);
  const capturePreview = useCallback((value?:IntakePreview)=>{ previewRef.current = value; }, []);
  const applyLayout = useCallback((value:string)=>{
    const preset = zhCN.addListingForm.layoutChoices.groups.some(group => group.options.some(option=>option===value));
    setLayoutChoice(!value || preset ? value : customLayoutChoice);
    setCustomLayout(preset ? "" : value);
  },[]);
  const applyDraft = useCallback((draft:Partial<ListingIntakeDraft>, supplemental=false)=>{
    const accepts = (key:keyof ListingIntakeDraft)=> !dirtyFieldsRef.current.has(key) && (!supplemental || key in draft);
    if (accepts("title")) setTitle(draft.title ?? "");
    if (accepts("rent")) setRent(draft.rent?.toString() ?? "");
    if (accepts("area")) setArea(draft.area?.toString() ?? "");
    if (accepts("layout")) applyLayout(draft.layout ?? "");
    if (accepts("rentalType")) setRentalType(draft.rentalType ?? "unknown");
    const incomingTerms = pickRentalTerms(draft, rentalFields.filter(accepts));
    setRentalTerms(current => ({ ...current, ...incomingTerms }));
    if (accepts("sourceUrl")) setSourceUrl(draft.sourceUrl ?? "");
    if (accepts("sourcePlatform")) setSourcePlatform(draft.sourcePlatform ?? "manual");
    if (accepts("district")) setDistrict(draft.district ?? "");
    if (accepts("addressHint")) { setAddressTyped(false); setAddressHint(draft.addressHint ?? ""); setPickedLocation(undefined); }
  },[applyLayout]);
  const [cloneName,setCloneName] = useState("");
  useEffect(() => {
    if (initial || !cloneFromId) return;
    const source = loadLocalListings().find(l=>l.id === cloneFromId);
    if (!source) return;
    const timer = window.setTimeout(() => {
      applyDraft(buildSameCommunityCloneDraft(source), true);
      setPickedLocation(source.locationRef);
      setCloneName(source.addressHint || source.district);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initial, cloneFromId, applyDraft]);
  const applyPlace = useCallback((place:ResolvedPoiCandidate, manual = false)=>{
    if (!manual && (dirtyFieldsRef.current.has("addressHint") || dirtyFieldsRef.current.has("district"))) return false;
    if (manual) {
      dirtyFieldsRef.current.add("addressHint");
      dirtyFieldsRef.current.add("district");
    }
    setAddressTyped(false);
    setAddressHint(place.address || place.name);
    if (place.district) setDistrict(place.district);
    setPickedLocation(place.isMock ? undefined : place.locationRef);
    return true;
  },[]);
  const listingId = initial?.id;
  const stored = () => loadLocalListings().find(item => item.id === listingId);
  const version = () => JSON.stringify(stored() ?? null);
  function hydrate() {
    const latest = stored();
    if (!latest) return;
    setTitle(latest.title);
    setRent(latest.rent?.toString() ?? "");
    setArea(latest.area?.toString() ?? "");
    applyLayout(latest.layout);
    setRentalType(latest.rentalType ?? "unknown");
    setRentalTerms(pickRentalTerms(latest));
    setDistrict(latest.district);
    setAddressHint(latest.addressHint);
    setPickedLocation(undefined);
    setSourceUrl(latest.sourceUrl ?? "");
    setSourcePlatform(latest.sourcePlatform);
  }
  const editor = useLocalEditor(version, hydrate);
  const { reset } = editor;
  useEffect(() => {
    if (!listingId) return;
    const timer = window.setTimeout(() => { hydrate(); reset(version()); }, 0);
    return () => window.clearTimeout(timer);
    // Form state follows the opened record or a resolved external change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingId, reset]);
  function handleLocationSelect(suggestion: LocationSelection & { locationRef?: Listing["locationRef"] }) {
    editor.markDirty();
    dirtyFieldsRef.current.add("district");
    dirtyFieldsRef.current.add("addressHint");
    setPickedLocation(suggestion.locationRef);
    setAddressHint(formatSuggestionValue(suggestion));

    if (suggestion.district) {
      setDistrict(suggestion.district);
    }
  }

  function handleLocationMapPickerClose() {
    setIsLocationMapPickerOpen(false);
    window.requestAnimationFrame(() => {
      locationMapTriggerRef.current?.focus();
    });
  }

  function save(form: HTMLFormElement | null, force = false, continuous = false) {
    if (initial && !editor.canSave(force)) return;
    setError("");

    if (isSaving || parsePending) return;
    const errors: Partial<Record<FormField, string>> = {};
    let url: URL | undefined;
    if (sourceUrl.trim()) {
      try {
        url = new URL(sourceUrl.trim());
        if (!["http:", "https:"].includes(url.protocol)) throw new Error();
      } catch {
        setError(localEditCopy.invalidLink);
        form?.querySelector<HTMLInputElement>('[type="url"]')?.focus();
        return;
      }
    }
    if (!url && !title.trim()) errors.title = zhCN.addListingForm.errors.titleRequired;
    if (rent.trim() && !(Number.isFinite(+rent) && +rent > 0))
      errors.rent = zhCN.addListingForm.errors.validRentRequired;
    if (area.trim() && !(Number.isFinite(+area) && +area > 0))
      errors.area = zhCN.addListingForm.errors.validAreaRequired;
    for (const key of rentalFields) {
      const input = termsDetailsRef.current?.querySelector<HTMLInputElement>(`input[name="${key}"]`);
      if (!invalidTerms.includes(key) && !input?.validity.badInput) continue;
      if (key === "moveInDate") errors[key] = termCopy.invalidDate;
      else if (key === "floorInfo") errors[key] = termCopy.invalidFloor;
      else if (key === "leaseMonths") errors[key] = termCopy.invalidLease;
      else if (key === "freeRentDays") errors[key] = termCopy.invalidFree;
      else errors[key] = key === "agencyFeeMonths" ? termCopy.invalidAgencyFee : termCopy.invalidFee;
    }
    setFieldErrors(errors);
    const firstError = Object.keys(errors)[0] as FormField | undefined;
    if (firstError) {
      setError(uiCopy.formErrors);
      const inputId =
        firstError === "addressHint"
          ? "listing-address-hint"
          : firstError === "layout" && layoutChoice === customLayoutChoice
            ? "listing-layout-custom"
            : "listing-" + firstError;
      const input = (form ?? termsDetailsRef.current?.closest("form"))?.querySelector<HTMLElement>("#" + inputId);
      const details = input?.closest("details");
      if (details) details.open = true;
      input?.focus();
      return;
    }
    setIsSaving(true);

    const fields = {
      ...rentalTerms,
      floorInfo: rentalTerms.floorInfo?.trim() || undefined,
      title: title.trim() || url?.hostname || "",
      sourcePlatform, rentalType,
      sourceUrl: url?.href,
      rent: rent.trim() ? Number(rent) : undefined,
      area: area.trim() ? Number(area) : undefined,
      layout: layout.trim(),
      district: district.trim(),
      addressHint: addressHint.trim(),
      ...(pickedLocation && { locationRef: pickedLocation }),
    };

    try {
      if (initial) {
        updateLocalListing(initial.id, fields);
        editor.reset(version());
        setIsSaving(false);
        onSaved?.();
      } else {
        const id = "listing-" + crypto.randomUUID();
        const listing:Listing = { ...fields, id, status: "draft", createdAt: new Date().toISOString() };
        const saved = saveLocalListing(listing);
        if (saved?.tagNo !== undefined) toast(intakeTagToast(tagLabel(saved.tagNo)));
        const cached = cacheOrStartCommute(listing, previewRef.current);
        if (continuous || compact) onContinue(copy.saved+"「"+listing.title+"」 · "+(cached ? copy.cached : copy.background));
        else router.push("/portfolio/" + encodeURIComponent(id));
      }
    } catch {
      setError(uiCopy.saveError);
      setIsSaving(false);
    }
  }

  return [
    <form
      key="add-listing-form"
      noValidate
      onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); save(event.currentTarget); }}
      onChange={event=>{
        editor.markDirty();
        const el: EventTarget = event.target;
        if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement)) return;
        const field = el.id === "listing-address-hint" ? "addressHint" : el.name;
        if (field) dirtyFieldsRef.current.add(field);
      }}
      aria-busy={isSaving}
      onInput={(event) => {
        const input = event.target as HTMLInputElement;
        const field =
          input.id === "listing-address-hint"
            ? "addressHint"
            : (input.name as FormField);
        setFieldErrors((current) => ({ ...current, [field]: undefined }));
        setError("");
      }}
      className="hf-panel"
    >
      {cloneName && <p className="mb-3 hf-muted">{quickDraftCopy.cloned(cloneName)}</p>}
      {!initial && <QuickPasteIntakePanel initialSharedText={initialSharedText} compact={compact} focusOnMount={focusOnMount} onDraft={applyDraft} onPlace={applyPlace}
        onPreview={capturePreview} onPending={setParsePending} addressHint={addressHint} district={district} locationRef={pickedLocation}
        openMap={hasAmapJsApiKey ? ()=>setIsLocationMapPickerOpen(true) : undefined} />}
      {!compact && <div className="mb-6">
        <h2 className="text-2xl font-semibold text-white">
          {initial ? localEditCopy.edit : zhCN.addListingForm.title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-400">
          {zhCN.addListingForm.description}
        </p>
      </div>}

      {editor.conflict && <LocalEditConflict reload={editor.refresh} overwrite={() => save(null, true)} />}
      {error ? (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-900 bg-red-950 px-4 py-3 text-sm text-red-200"
        >
          {error}
        </div>
      ) : null}

      <details open={compact ? undefined : true}>
        {compact ? <summary className="cursor-pointer font-semibold">{copy.details}</summary> : <summary hidden />}
      <p className="hf-muted mb-5 text-sm">{localEditCopy.linkHint}</p>
      <div className="grid gap-5 md:grid-cols-2">
        <label className="block md:col-span-2">
          <span className="text-sm text-slate-300">
            {zhCN.addListingForm.fields.sourceUrl.label}
          </span>
          <input
            type="url"
            id="listing-source-url"
            name="sourceUrl"
            value={sourceUrl}
            onChange={(event) => setSourceUrl(event.target.value)}
            placeholder={zhCN.addListingForm.fields.sourceUrl.placeholder}
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-slate-400"
          />
        </label>
        <label className="block">
          <span className="text-sm text-slate-300">
            {zhCN.addListingForm.fields.title.label}{" "}
          </span>
          <input
            id="listing-title"
            name="title"
            aria-invalid={Boolean(fieldErrors.title)}
            aria-describedby={
              fieldErrors.title ? "listing-title-error" : undefined
            }
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={zhCN.addListingForm.fields.title.placeholder}
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-slate-400"
          />
          {fieldErrors.title ? (
            <p id="listing-title-error" className="hf-error mt-2">
              {fieldErrors.title}
            </p>
          ) : null}
        </label>

        <label className="block">
          <span className="text-sm text-slate-300">
            {zhCN.addListingForm.fields.sourcePlatform.label}{" "}
            <span className="hf-muted text-xs">({uiCopy.optional})</span>
          </span>
          <select
            name="sourcePlatform"
            value={sourcePlatform}
            onChange={(event) =>
              setSourcePlatform(event.target.value as ListingSourcePlatform)
            }
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-slate-400"
          >
            {sourcePlatformSelectItems.map((item) =>
              "options" in item ? (
                <optgroup key={item.groupLabel} label={item.groupLabel}>
                  {item.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </optgroup>
              ) : (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ),
            )}
          </select>
        </label>

        <label className="block">
          <span className="text-sm text-slate-300">
            {zhCN.addListingForm.fields.rent.label}{" "}
          </span>
          <input
            id="listing-rent"
            name="rent"
            aria-invalid={Boolean(fieldErrors.rent)}
            aria-describedby={
              fieldErrors.rent ? "listing-rent-error" : undefined
            }
            value={rent}
            onChange={(event) => setRent(event.target.value)}
            type="number"
            min="0"
            placeholder={zhCN.addListingForm.fields.rent.placeholder}
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-slate-400"
          />
          <span className="hf-muted mt-1 block text-xs">{uiCopy.rentUnit}</span>
          {fieldErrors.rent ? (
            <p id="listing-rent-error" className="hf-error mt-2">
              {fieldErrors.rent}
            </p>
          ) : null}
        </label>

        <label className="block">
          <span className="text-sm text-slate-300">
            {zhCN.addListingForm.fields.area.label}{" "}
          </span>
          <input
            id="listing-area"
            name="area"
            aria-invalid={Boolean(fieldErrors.area)}
            aria-describedby={
              fieldErrors.area ? "listing-area-error" : undefined
            }
            value={area}
            onChange={(event) => setArea(event.target.value)}
            type="number"
            min="0"
            placeholder={zhCN.addListingForm.fields.area.placeholder}
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-slate-400"
          />
          <span className="hf-muted mt-1 block text-xs">{uiCopy.areaUnit}</span>
          {fieldErrors.area ? (
            <p id="listing-area-error" className="hf-error mt-2">
              {fieldErrors.area}
            </p>
          ) : null}
        </label>

        <label className="block">
          <span className="text-sm">{copy.rental}</span>
          <select name="rentalType" value={rentalType} onChange={e=>setRentalType(e.target.value as typeof rentalType)}
            className="mt-2 w-full rounded-xl border bg-white px-4 py-3">
            {(["unknown","entire","shared"] as const).map(v=><option key={v} value={v}>{copy[v]}</option>)}
          </select>
        </label>
        <div className="block">
          <label htmlFor="listing-layout" className="text-sm text-slate-300">
            {zhCN.addListingForm.fields.layout.label}{" "}
          </label>
          <select
            id="listing-layout"
            name="layout"
            aria-invalid={
              Boolean(fieldErrors.layout) && layoutChoice !== customLayoutChoice
            }
            aria-describedby={
              fieldErrors.layout && layoutChoice !== customLayoutChoice
                ? "listing-layout-error"
                : undefined
            }
            value={layoutChoice}
            onChange={(event) => {
              const choice = event.target.value;
              setLayoutChoice(choice);
              setFieldErrors((current) => ({ ...current, layout: undefined }));
              setError("");
              if (choice === customLayoutChoice) {
                window.requestAnimationFrame(() =>
                  customLayoutRef.current?.focus(),
                );
              }
            }}
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-slate-400"
          >
            <option value="">{zhCN.addListingForm.layoutChoices.choose}</option>
            {zhCN.addListingForm.layoutChoices.groups.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.options.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </optgroup>
            ))}
            <option value={customLayoutChoice}>
              {zhCN.addListingForm.layoutChoices.custom}
            </option>
          </select>
          {layoutChoice === customLayoutChoice ? (
            <label
              htmlFor="listing-layout-custom"
              className="mt-3 block text-sm text-slate-300"
            >
              {zhCN.addListingForm.layoutChoices.customLabel}
              <input
                ref={customLayoutRef}
                id="listing-layout-custom"
                name="layout"
                aria-invalid={Boolean(fieldErrors.layout)}
                aria-describedby={
                  fieldErrors.layout ? "listing-layout-error" : undefined
                }
                value={customLayout}
                onChange={(event) => setCustomLayout(event.target.value)}
                placeholder={zhCN.addListingForm.fields.layout.placeholder}
                className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-slate-400"
              />
            </label>
          ) : null}
          {fieldErrors.layout ? (
            <p id="listing-layout-error" className="hf-error mt-2">
              {fieldErrors.layout}
            </p>
          ) : null}
        </div>

        <label className="block">
          <span className="text-sm text-slate-300">
            {zhCN.addListingForm.fields.district.label}{" "}
          </span>
          <input
            id="listing-district"
            name="district"
            aria-invalid={Boolean(fieldErrors.district)}
            aria-describedby={
              fieldErrors.district ? "listing-district-error" : undefined
            }
            value={district}
            onChange={(event) => {
              setDistrict(event.target.value);
              setPickedLocation(undefined);
            }}
            placeholder={zhCN.addListingForm.fields.district.placeholder}
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-slate-400"
          />
          {fieldErrors.district ? (
            <p id="listing-district-error" className="hf-error mt-2">
              {fieldErrors.district}
            </p>
          ) : null}
        </label>

        <div
          className="hf-field-group block md:col-span-2"
          role="group"
          aria-label={zhCN.addListingForm.fields.addressHint.label}
          data-invalid={Boolean(fieldErrors.addressHint)}
          aria-describedby={
            fieldErrors.addressHint ? "listing-address-error" : undefined
          }
        >
          <label
            htmlFor="listing-address-hint"
            className="text-sm text-slate-300"
          >
            {zhCN.addListingForm.fields.addressHint.label}{" "}
          </label>
          <LocationSuggestionInput
            id="listing-address-hint"
            suggest={addressTyped}
            value={addressHint}
            onValueChange={(value) => {
              setAddressTyped(true);
              setAddressHint(value);
              setPickedLocation(undefined);
            }}
            onSuggestionSelect={handleLocationSelect}
            placeholder={zhCN.addListingForm.fields.addressHint.placeholder}
          />
          {fieldErrors.addressHint ? (
            <p
              id="listing-address-error"
              role="alert"
              className="hf-error mt-2"
            >
              {fieldErrors.addressHint}
            </p>
          ) : null}
          {hasAmapJsApiKey && <p className="mt-2 text-sm hf-muted">{localEditCopy.mapHint}</p>}
          {hasAmapJsApiKey ? (
            <button
              ref={locationMapTriggerRef}
              type="button"
              onClick={() => setIsLocationMapPickerOpen(true)}
              className="mt-2 rounded-full border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
            >
              {locationMapPickerCopy.triggerLabel}
            </button>
          ) : null}
        </div>


      </div>

      </details>
      <details ref={termsDetailsRef} className="mt-5 rounded-xl border px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold">
          {termCopy.formTitle}
          {termTags.slice(0, 3).map((tag, index) => (
            <span key={index} className="ml-2 inline-block rounded-full border px-2 py-0.5 text-xs font-normal">{tag}</span>
          ))}
          {termTags.length > 3 && <span className="ml-2 text-xs font-normal">+{termTags.length - 3}</span>}
        </summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {rentalFields.map(key => {
            const options = key in termCopy.options ? termCopy.options[key as keyof typeof termCopy.options] : undefined;
            const id = "listing-" + key;
            const error = fieldErrors[key];
            const controlProps = {
              id, name: key, className: "hf-field mt-1 min-h-11", value: rentalTerms[key] ?? "",
              "aria-invalid": Boolean(error), "aria-describedby": error ? id + "-error" : undefined,
            };
            return (
              <label key={key} className="block text-sm">
                {termCopy.fields[key]}
                {options ? (
                  <select {...controlProps} onChange={event => {
                    setRentalTerms({ ...rentalTerms, [key]: event.target.value || undefined });
                  }}>
                    <option value="">{termCopy.unfilled}</option>
                    {Object.entries(options).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                ) : (
                  <input {...controlProps}
                    type={key === "floorInfo" ? "text" : key === "moveInDate" ? "date" : "number"}
                    {...(key === "floorInfo" ? { maxLength: 40, placeholder: termCopy.floorPlaceholder }
                      : key === "leaseMonths" ? { min: 1, max: 60, step: 1 }
                      : key === "freeRentDays" ? { min: 0, max: 90, step: 1 }
                      : key === "moveInDate" ? {} : { min: 0, max: key === "agencyFeeMonths" ? 6 : undefined, step: "any" })}
                    onChange={event => {
                      const input = event.currentTarget;
                      const value = input.value === "" ? undefined : input.type === "number" ? input.valueAsNumber : input.value;
                      setRentalTerms({ ...rentalTerms, [key]: value });
                    }}
                  />
                )}
                {error && <span id={id + "-error"} className="hf-error mt-1 block">{error}</span>}
              </label>
            );
          })}
        </div>
      </details>
      {cost && (
        <p role="status" className="mt-3 rounded-xl bg-[#f0f2e8] px-4 py-2 text-sm">
          {termCopy.realMonthlyApprox} <strong>¥{cost.effectiveMonthlyCost.toLocaleString("zh-CN")}</strong>
          {" · "}
          {cost.initialCashflow === undefined ? termCopy.amountUnknown
            : <>{termCopy.upfrontApprox} <strong>¥{cost.initialCashflow.toLocaleString("zh-CN")}</strong></>}
        </p>
      )}
      <div className="mt-8 flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={isSaving || parsePending}
          className="hf-button hf-button-primary"
        >
          {isSaving ? uiCopy.saving : initial ? termCopy.saveChanges : compact ? copy.next : copy.save}
        </button>

        {!initial && !compact && <button type="button" className="hf-button" disabled={isSaving || parsePending}
          onClick={e=>save(e.currentTarget.form,false,true)}>{copy.next}</button>}
        {compact ? null : onCancel ? (
          <button type="button" className="hf-button" onClick={onCancel}>
            {zhCN.addListingForm.actions.cancel}
          </button>
        ) : (
          <Link href="/portfolio" className="hf-button">
            {zhCN.addListingForm.actions.cancel}
          </Link>
        )}
      </div>
    </form>,

    hasAmapJsApiKey ? (
      <LocationMapPicker
        key="add-listing-map-picker"
        isOpen={isLocationMapPickerOpen}
        initialKeyword={addressHint}
        onSelect={handleLocationSelect}
        onClose={handleLocationMapPickerClose}
      />
    ) : null,
  ];
}

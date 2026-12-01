"use client";

import { FormEvent, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LocationMapPicker } from "@/components/location-map-picker";
import {
  formatSuggestionValue,
  LocationSuggestionInput,
  type LocationSelection,
} from "@/components/location-suggestion-input";
import { locationMapPickerCopy, uiCopy, zhCN } from "@/content/zh-cn";
import { saveLocalListing } from "@/lib/local-store/listings";
import type { Listing, ListingSourcePlatform } from "@/types/listing";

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

type FormField =
  "title" | "rent" | "area" | "layout" | "district" | "addressHint";

const customLayoutChoice = "custom";

export function AddListingForm() {
  const router = useRouter();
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
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourcePlatform, setSourcePlatform] =
    useState<ListingSourcePlatform>("manual");
  const [error, setError] = useState("");
  const [isLocationMapPickerOpen, setIsLocationMapPickerOpen] = useState(false);
  const locationMapTriggerRef = useRef<HTMLButtonElement>(null);
  const customLayoutRef = useRef<HTMLInputElement>(null);
  const layout =
    layoutChoice === customLayoutChoice ? customLayout : layoutChoice;

  function handleLocationSelect(suggestion: LocationSelection) {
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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (isSaving) return;
    const errors: Partial<Record<FormField, string>> = {};
    if (!title.trim()) errors.title = zhCN.addListingForm.errors.titleRequired;
    if (!rent.trim() || !Number.isFinite(Number(rent)) || Number(rent) <= 0)
      errors.rent = zhCN.addListingForm.errors.validRentRequired;
    if (!area.trim() || !Number.isFinite(Number(area)) || Number(area) <= 0)
      errors.area = zhCN.addListingForm.errors.validAreaRequired;
    if (!layout.trim())
      errors.layout = zhCN.addListingForm.errors.layoutRequired;
    if (!district.trim())
      errors.district = zhCN.addListingForm.errors.districtRequired;
    if (!addressHint.trim())
      errors.addressHint = zhCN.addListingForm.errors.addressHintRequired;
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
      event.currentTarget
        .querySelector<HTMLInputElement>("#" + inputId)
        ?.focus();
      return;
    }
    setIsSaving(true);

    const listing: Listing = {
      id: `listing-${Date.now()}`,
      title: title.trim(),
      sourcePlatform,
      sourceUrl: sourceUrl.trim() || undefined,
      rent: Number(rent),
      area: Number(area),
      layout: layout.trim(),
      district: district.trim(),
      addressHint: addressHint.trim(),
      status: "draft",
      createdAt: new Date().toISOString().slice(0, 10),
    };

    try {
      saveLocalListing(listing);
      router.push("/portfolio/" + encodeURIComponent(listing.id));
    } catch {
      setError(uiCopy.saveError);
      setIsSaving(false);
    }
  }

  return [
    <form
      key="add-listing-form"
      noValidate
      onSubmit={handleSubmit}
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
      <div className="mb-6">
        <h2 className="text-2xl font-semibold text-white">
          {zhCN.addListingForm.title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-400">
          {zhCN.addListingForm.description}
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-900 bg-red-950 px-4 py-3 text-sm text-red-200"
        >
          {error}
        </div>
      ) : null}

      <p className="hf-muted mb-5 text-sm">{uiCopy.formHint}</p>
      <div className="grid gap-5 md:grid-cols-2">
        <label className="block">
          <span className="text-sm text-slate-300">
            {zhCN.addListingForm.fields.title.label}{" "}
            <span className="hf-muted text-xs">({uiCopy.required})</span>
          </span>
          <input
            id="listing-title"
            name="title"
            required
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
            <span className="hf-muted text-xs">({uiCopy.required})</span>
          </span>
          <input
            id="listing-rent"
            name="rent"
            required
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
            <span className="hf-muted text-xs">({uiCopy.required})</span>
          </span>
          <input
            id="listing-area"
            name="area"
            required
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

        <div className="block">
          <label htmlFor="listing-layout" className="text-sm text-slate-300">
            {zhCN.addListingForm.fields.layout.label}{" "}
            <span className="hf-muted text-xs">({uiCopy.required})</span>
          </label>
          <select
            id="listing-layout"
            name="layout"
            required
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
                required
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
            <span className="hf-muted text-xs">({uiCopy.required})</span>
          </span>
          <input
            id="listing-district"
            name="district"
            required
            aria-invalid={Boolean(fieldErrors.district)}
            aria-describedby={
              fieldErrors.district ? "listing-district-error" : undefined
            }
            value={district}
            onChange={(event) => setDistrict(event.target.value)}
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
            <span className="hf-muted text-xs">({uiCopy.required})</span>
          </label>
          <LocationSuggestionInput
            id="listing-address-hint"
            value={addressHint}
            onValueChange={setAddressHint}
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

        <label className="block md:col-span-2">
          <span className="text-sm text-slate-300">
            {zhCN.addListingForm.fields.sourceUrl.label}{" "}
            <span className="hf-muted text-xs">({uiCopy.optional})</span>
          </span>
          <input
            value={sourceUrl}
            onChange={(event) => setSourceUrl(event.target.value)}
            placeholder={zhCN.addListingForm.fields.sourceUrl.placeholder}
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-slate-400"
          />
        </label>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={isSaving}
          className="hf-button hf-button-primary"
        >
          {isSaving ? uiCopy.saving : zhCN.addListingForm.actions.save}
        </button>

        <Link
          href="/portfolio"
          className="rounded-full border border-slate-700 px-5 py-3 text-sm font-medium text-slate-200 hover:bg-slate-800"
        >
          {zhCN.addListingForm.actions.cancel}
        </Link>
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

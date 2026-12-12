"use client";

import { useEffect, useRef, useState } from "react";
import { packCopy as copy, recipeCopy } from "@/content/zh-cn";
import { subscribeToListingChanges } from "@/lib/local-store/change-events";
import { getUserPreferences, saveUserPreferences, type UserDecisionPreferences } from "@/lib/local-store/user-preferences";
import { getCityPack } from "@/lib/packs/city-pack";
import {
  BUILTIN_RECIPES, buildPreferencesPatchFromRecipe, diffRecipeApplication, exportRecipeFromPreferences,
  parseDecisionRecipeJson, type DecisionRecipe,
} from "@/lib/packs/decision-recipe";

export function useRecipePreferences() {
  const [prefs, setPrefs] = useState<UserDecisionPreferences>({});
  useEffect(() => {
    const refresh = () => setPrefs(getUserPreferences());
    const initial = setTimeout(refresh, 0);
    const unsubscribe = subscribeToListingChanges(refresh);
    return () => { clearTimeout(initial); unsubscribe(); };
  }, []);
  return prefs;
}

export function CityPolicyReferenceCard({ cityCode, compact = false }: { cityCode?: string; compact?: boolean }) {
  const { name, policy } = getCityPack(cityCode);
  const season = policy.heatingSeason;
  return <section className="hf-city-pack" data-compact={compact} aria-label={name + copy.city}>
    <header>
      <h3><strong>{name}</strong> {copy.city}</h3>
      <span>{copy.checked} <time>{policy.lastVerifiedAt}</time></span>
    </header>
    <dl>
      {[
        [copy.fund, policy.housingFundHint],
        [copy.publicFund, policy.publicRentalFullFundHint],
        [season.centralHeating ? copy.central : copy.electric, season.monthsLabel + "。" + season.feeReference],
        [copy.registration, policy.registrationHint],
      ].map(([title, detail]) => <div key={title}><dt>{title}</dt><dd>{detail}</dd></div>)}
    </dl>
    <h4>{copy.local}</h4>
    <ul>{policy.pitfalls.map(tip => <li key={tip}>{tip}</li>)}</ul>
    <p className="hf-muted">{policy.sourceNote}</p>
  </section>;
}

export function SettingsRecipesPanel() {
  const prefs = useRecipePreferences();
  const [preview, setPreview] = useState<DecisionRecipe>();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const panel = useRef<HTMLDivElement>(null);
  const output = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const changes = preview ? diffRecipeApplication(prefs, preview) : [];
  const active = !!(prefs.activeRecipeId || prefs.activeRecipeName || prefs.focusInspectionIds?.length
    || prefs.focusSafetyIds?.length || prefs.customChecklistReminders?.length);

  function show(recipe?: DecisionRecipe, status = "", problem = "") {
    setMessage(status);
    setError(problem);
    setPreview(recipe);
    requestAnimationFrame(() => {
      const target = recipe ? panel.current : output.current;
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "start" });
    });
  }

  function apply() {
    if (!preview) return;
    const current = getUserPreferences();
    if (JSON.stringify(changes) !== JSON.stringify(diffRecipeApplication(current, preview))) {
      show(preview, copy.updated);
      return;
    }
    try {
      saveUserPreferences(buildPreferencesPatchFromRecipe(current, preview));
      show(undefined, copy.done);
    } catch { show(undefined, "", copy.saveError); }
  }

  function clearFocus() {
    try {
      saveUserPreferences({ activeRecipeName: undefined, activeRecipeId: undefined, focusInspectionIds: undefined,
        focusSafetyIds: undefined, customChecklistReminders: undefined });
      show(undefined, copy.cleared);
    } catch { show(undefined, "", copy.saveError); }
  }

  function download() {
    try {
      const recipe = exportRecipeFromPreferences(getUserPreferences());
      const blob = new Blob([JSON.stringify(recipe, null, 2)], { type: "application/json" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "my.housefolio-recipe.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      show(undefined, copy.downloaded);
    } catch { show(undefined, "", recipeCopy.private); }
  }

  async function readFile(input: File) {
    try {
      if (!/\.json$/i.test(input.name) || input.size > 100_000) throw new Error();
      show(parseDecisionRecipeJson(await input.text()));
    } catch (e) {
      show(undefined, "", e instanceof Error && e.message === recipeCopy.private ? recipeCopy.private : recipeCopy.invalid);
    }
  }

  return <section id="recipes" className="hf-panel hf-recipes" aria-labelledby="recipes-heading">
    <h2 id="recipes-heading" className="text-2xl font-semibold">{copy.recipes}</h2>
    <p className="hf-muted mt-2">{copy.intro}</p>
    <div className="hf-recipe-options">
      {BUILTIN_RECIPES.map(recipe => {
        const selected = recipe.id === prefs.activeRecipeId && recipe.name === prefs.activeRecipeName;
        return <article key={recipe.id} data-active={selected} data-recipe={recipe.id}>
          <div className="flex flex-wrap gap-2">
            {recipe.tags.map(tag => <span className="hf-recipe-tag" key={tag}>{tag}</span>)}
            {selected && <span className="hf-recipe-focus">{copy.active}</span>}
          </div>
          <h3>{recipe.name}</h3>
          <p>{recipe.summary}</p>
          <button className="hf-button" type="button" aria-label={copy.preview + recipe.name}
            aria-expanded={preview === recipe} onClick={() => show(recipe)}>{copy.preview}</button>
        </article>;
      })}
    </div>
    <div ref={output} tabIndex={-1} className="hf-recipe-output">
      {(active || (message && !preview) || error) && <div className="hf-recipe-notice">
        {prefs.activeRecipeName && <strong>{copy.active} · {prefs.activeRecipeName}</strong>}
        {active && <button className="hf-button" type="button" onClick={clearFocus}>{copy.clear}</button>}
        {message && !preview && <p role="status">{message}</p>}
        {error && <p role="alert">{error}</p>}
      </div>}
    </div>
    {preview && <div ref={panel} className="hf-recipe-preview" tabIndex={-1}>
      <h3>{copy.changes} · {preview.name}</h3>
      <p>{preview.summary}</p>
      <p className="hf-recipe-safe">{copy.reassurance}</p>
      {!!changes.length && <p className="hf-muted text-sm">{copy.reviewHint}</p>}
      {message && <p role="status">{message}</p>}
      {changes.length ? <table>
        <thead><tr><th scope="col">{copy.conditions}</th><th scope="col">{copy.before}</th><th scope="col">{copy.after}</th></tr></thead>
        <tbody>{changes.map(row => <tr key={row.field}>
          <th scope="row">{row.label}</th><td>{row.before}</td><td>{row.after}</td>
        </tr>)}</tbody>
      </table> : <p>{copy.same}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="hf-button hf-button-primary" disabled={!changes.length} onClick={apply}>{copy.apply}</button>
        <button type="button" className="hf-button" onClick={() => show()}>{copy.cancel}</button>
      </div>
    </div>}
    <div className="hf-recipe-share">
      <h3>{copy.share}</h3><p className="hf-muted">{copy.privacy}</p>
      <div className="flex flex-wrap gap-2 mt-3">
        <button className="hf-button" type="button" onClick={download}>{copy.export}</button>
        <button className="hf-button" type="button" onClick={() => file.current?.click()}>{copy.import}</button>
        <input type="file" hidden ref={file} accept=".json,application/json" aria-label={copy.import}
          onChange={event => {
            const input = event.target.files?.[0];
            event.target.value = "";
            if (input) void readFile(input);
          }} />
      </div>
    </div>
  </section>;
}

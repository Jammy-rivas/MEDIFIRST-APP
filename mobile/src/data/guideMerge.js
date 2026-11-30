// Joins the admin's saved copies with the 7 built-in guides in the app.
// Text and pictures come from the server copy when one exists. The app text is the fallback.
import { LOCAL_GUIDES, normalizeCategory } from './guideCatalog';

export const TAG_BUILTIN = 'builtin';
export const TAG_HIDDEN = 'hidden';

const OPTION_KEYS = ['adult', 'child', 'baby', 'complete', 'partial'];
const BUILTIN_CATEGORIES = new Set(LOCAL_GUIDES.map((g) => normalizeCategory(g.category)));

const isRemote = (v) => typeof v === 'string' && /^https?:\/\//.test(v);

export const hasTag = (g, tag) => (g?.tags || []).includes(tag);

// A copy that belongs to one of the 7 built-in guides, by tag or by category.
const isBuiltInCopy = (g) =>
  hasTag(g, TAG_BUILTIN) || BUILTIN_CATEGORIES.has(normalizeCategory(g?.category));

// The server copy for one built-in guide or one CPR/Choking option. Null when none exists.
export const copyFor = (src, list) =>
  (list || []).find(
    (g) =>
      normalizeCategory(g.category) === normalizeCategory(src.category) &&
      hasTag(g, TAG_BUILTIN) &&
      (src.variantKey
        ? hasTag(g, src.variantKey)
        : !OPTION_KEYS.some((k) => hasTag(g, k)))
  ) || null;

const mergeSource = (src, list) => {
  const copy = copyFor(src, list);
  if (!copy) return { ...src, hidden: false, custom: false };

  const copySteps = copy.steps || [];
  const steps = copySteps.length
    ? copySteps.map((cs, i) => ({
        stepNumber: i + 1,
        title: cs.title || src.steps?.[i]?.title || `Step ${i + 1}`,
        description: cs.description || src.steps?.[i]?.description || '',
        image: isRemote(cs.image) ? cs.image : null,
      }))
    : src.steps;

  return {
    ...src,
    title: copy.title || src.title,
    description: copy.description || src.description,
    severity: copy.severity || src.severity,
    steps,
    hidden: hasTag(copy, TAG_HIDDEN),
    custom: true,
  };
};

// Returns the 7 built-in guides merged with the server copies, plus any extra guides.
// Users never see hidden guides. The admin passes includeHidden to see and restore them.
export const mergeWithCatalog = (serverList = [], { includeHidden = false } = {}) => {
  const list = (serverList || []).filter(Boolean);
  const keep = (g) => includeHidden || !g.hidden;

  const builtIns = [];
  LOCAL_GUIDES.forEach((g) => {
    if (g.variants) {
      const variants = g.variants.map((v) => mergeSource(v, list)).filter(keep);
      if (variants.length) {
        builtIns.push({
          ...g,
          variants,
          hidden: variants.every((v) => v.hidden),
          custom: variants.some((v) => v.custom),
        });
      }
    } else {
      const merged = mergeSource(g, list);
      if (keep(merged)) builtIns.push(merged);
    }
  });

  // Extra guides only: anything that is not a built-in copy and not in a built-in category.
  const extras = list
    .filter((g) => !isBuiltInCopy(g))
    .filter((g) => includeHidden || !hasTag(g, TAG_HIDDEN))
    .map((g) => ({ ...g, hidden: hasTag(g, TAG_HIDDEN), custom: false }));

  return [...builtIns, ...extras];
};
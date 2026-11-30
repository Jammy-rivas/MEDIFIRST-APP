// Shared guide catalog for the guide list (user and guest) and the guide detail screen.
// The list shows 7 guides. CPR and Choking are groups that open a chooser.

export const normalizeCategory = (c = '') => {
  const v = String(c).toLowerCase().trim();
  if (v === 'seizure') return 'seizures';
  if (v === 'heat_stroke') return 'heatstroke';
  return v;
};

export const normTitle = (t = '') =>
  String(t).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Turns a picture value into something <Image> can show.
export const toImageSource = (img) => {
  if (!img) return null;
  if (typeof img === 'number') return img;
  if (typeof img === 'object' && img.uri) return img;
  if (typeof img === 'string' && /^(https?:|file:|\/)/.test(img)) return { uri: img };
  return null;
};

// ── CPR steps ────────────────────────────────────────────────────────────────
const CPR_ADULT_STEPS = [
  { stepNumber: 1, title: 'Check the danger', description: 'Look around before you approach. Make sure there is nothing that could hurt you, such as traffic, fire, or electricity.', image: require('../../assets/guides/cpr-adult/cpr1.jpg') },
  { stepNumber: 2, title: 'Check the victim\'s response', description: 'Tap the shoulder firmly and shout "Are you OK?". Look for normal breathing. No response and no normal breathing means you start CPR.', image: require('../../assets/guides/cpr-adult/cpr2.jpg') },
  { stepNumber: 3, title: 'Clear and open the airway', description: 'Call 911 or your local emergency number now. If you are alone, call first, then start CPR.', image: require('../../assets/guides/cpr-adult/cpr3.jpg') },
  { stepNumber: 4, title: 'if not breathing', description: 'If the victim is not breathing normally, lay them flat on their back on a firm, flat surface. Kneel beside the chest.', image: require('../../assets/guides/cpr-adult/cpr4.jpg') },
  { stepNumber: 5, title: 'Children (1-8yrs) and babies', description: 'Adult CPR is for ages 8 and older. For children and babies, use the Child or Baby option instead.', image: require('../../assets/guides/cpr-adult/cpr5.jpg') },
  { stepNumber: 6, title: 'Give 30 chest compressions', description: 'Place the heel of one hand in the center of the chest and the other hand on top. Push hard and fast, at least 2 inches deep, about 100 to 120 times a minute.', image: require('../../assets/guides/cpr-adult/cpr6.jpg') },
  { stepNumber: 7, title: 'Then give 2 rescue breaths', description: 'Tilt the head back, lift the chin, and pinch the nose. Breathe into the mouth for about 1 second each, and watch for the chest to rise.', image: require('../../assets/guides/cpr-adult/cpr7.jpg') },
  { stepNumber: 8, title: 'Apply AED', description: 'If an AED is available, turn it on and attach the pads to bare skin as the picture shows. Let it analyze before you press any button.', image: require('../../assets/guides/cpr-adult/cpr8.jpg') },
  { stepNumber: 9, title: 'Continue CPR', description: 'Keep going with 30 compressions to 2 breaths. If someone else is there, swap roles every 2 minutes.', image: require('../../assets/guides/cpr-adult/cpr9.jpg') },
  { stepNumber: 10, title: 'If breathing normally', description: 'If the victim starts breathing normally, stop compressions. Keep checking breathing and pulse until help arrives.', image: require('../../assets/guides/cpr-adult/cpr10.jpg') },
  { stepNumber: 11, title: 'if conscious', description: 'If the victim is awake and breathing normally, place them in the recovery position on their side to keep the airway open.', image: require('../../assets/guides/cpr-adult/cpr11.jpg') },
];

const CPR_CHILD_STEPS = [
  { stepNumber: 1, title: 'Check for danger', description: 'Make sure the area is safe for you and the child before you approach.', image: require('../../assets/guides/cpr-child/child1.jpg') },
  { stepNumber: 2, title: 'Check the victim\'s response', description: 'Tap the shoulder and call loudly. If the child does not respond and is not breathing normally, start CPR.', image: require('../../assets/guides/cpr-child/child2.jpg') },
  { stepNumber: 3, title: 'Clear and open the airway', description: 'Call emergency services now, or send someone to call while you start CPR.', image: require('../../assets/guides/cpr-child/child3.jpg') },
  { stepNumber: 4, title: 'If not breathing, begin CPR', description: 'Lay the child flat on their back on a firm surface.', image: require('../../assets/guides/cpr-child/child4.jpg') },
  { stepNumber: 5, title: 'Give 30 chest compressions', description: 'Push down about 2 inches using one or two hands, depending on the child\'s size. Keep a steady pace.', image: require('../../assets/guides/cpr-child/child5.jpg') },
  { stepNumber: 6, title: 'Then give 2 rescue breaths', description: 'Tilt the head back slightly, pinch the nose, and give 2 gentle breaths. Watch for the chest to rise.', image: require('../../assets/guides/cpr-child/child6.jpg') },
  { stepNumber: 7, title: 'Apply AED', description: 'If an AED is available, turn it on and follow the voice prompts. Use child pads if you have them.', image: require('../../assets/guides/cpr-child/child7.jpg') },
  { stepNumber: 8, title: 'Continue CPR', description: 'Keep repeating 30 compressions and 2 breaths until help arrives or the child starts breathing.', image: require('../../assets/guides/cpr-child/child8.jpg') },
  { stepNumber: 9, title: 'If breathing normally', description: 'When the child breathes normally, stop CPR and keep watching their breathing until help arrives.', image: require('../../assets/guides/cpr-child/child9.jpg') },
  { stepNumber: 10, title: 'If conscious', description: 'If the child is awake and breathing normally, place them in the recovery position.', image: require('../../assets/guides/cpr-child/child10.jpg') },
];

const CPR_BABY_STEPS = [
  { stepNumber: 1, title: 'Check for danger', description: 'Make sure the area is safe. Check for a response by tapping the foot or flicking the heel.', image: require('../../assets/guides/cpr-baby/baby1.jpg') },
  { stepNumber: 2, title: 'Check the victim\'s response', description: 'Call 911 immediately. If the baby does not respond and is not breathing normally, start CPR.', image: require('../../assets/guides/cpr-baby/baby2.jpg') },
  { stepNumber: 3, title: 'Clear and open the airway', description: 'Keep the head in a neutral position. Do not tilt it back too far, because a baby\'s airway is delicate.', image: require('../../assets/guides/cpr-baby/baby3.jpg') },
  { stepNumber: 4, title: 'If not breathing, begin CPR', description: 'Place two fingers in the center of the chest, just below the nipple line.', image: require('../../assets/guides/cpr-baby/baby4.jpg') },
  { stepNumber: 5, title: 'Give 30 chest compressions', description: 'Push down about 1.5 inches at a steady rate of 100 to 120 per minute.', image: require('../../assets/guides/cpr-baby/baby5.jpg') },
  { stepNumber: 6, title: 'Then give 2 rescue breaths', description: 'Cover the baby\'s mouth and nose with your mouth and give gentle breaths, just enough to see the chest rise.', image: require('../../assets/guides/cpr-baby/baby6.jpg') },
  { stepNumber: 7, title: 'Apply AED', description: 'If an AED is available, turn it on and follow the voice prompts. Use infant pads if you have them.', image: require('../../assets/guides/cpr-baby/baby7.jpg') },
  { stepNumber: 8, title: 'Continue CPR', description: 'Continue 30 compressions and 2 gentle breaths until help arrives or the baby starts breathing.', image: require('../../assets/guides/cpr-baby/baby8.jpg') },
  { stepNumber: 9, title: 'If breathing normally', description: 'When the baby breathes normally, stop CPR and keep watching their breathing until help arrives.', image: require('../../assets/guides/cpr-baby/baby9.jpg') },
  { stepNumber: 10, title: 'If conscious', description: 'If the baby is responsive and breathing normally, keep them warm and watch them until help arrives.', image: require('../../assets/guides/cpr-baby/baby10.jpg') },
];

// ── Choking steps ────────────────────────────────────────────────────────────
const CHOKING_COMPLETE_STEPS = [
  { stepNumber: 1, title: 'Give up to 5 back blows, checking the victim for improvement after each one', description: 'Lean the victim forward and give up to 5 sharp blows between the shoulder blades with the heel of your hand. Check after each blow whether the object has come out.', image: require('../../assets/guides/chokingcomplete/chokingc1.jpg') },
  { stepNumber: 2, title: 'Give up to 5 chest thrusts', description: 'If back blows do not clear the blockage, give up to 5 chest thrusts. Place your fist on the breastbone and push sharply inward and up. Check after each one.', image: require('../../assets/guides/chokingcomplete/chokingc2.jpg') },
  { stepNumber: 3, title: 'Begin CPR', description: 'If the victim becomes unresponsive and stops breathing, lower them to the ground and start CPR.', image: require('../../assets/guides/chokingcomplete/chokingc3.jpg') },
  { stepNumber: 4, title: 'Continue CPR', description: 'Keep going with CPR. Before each set of breaths, look in the mouth for a visible object you can remove. Do not do blind finger sweeps.', image: require('../../assets/guides/chokingcomplete/chokingc4.jpg') },
  { stepNumber: 5, title: 'Seek medical assistance', description: 'Get medical help even if the object comes out, because the victim may need checking afterward.', image: require('../../assets/guides/chokingcomplete/chokingc5.jpg') },
];

const CHOKING_PARTIAL_STEPS = [
  { stepNumber: 1, title: 'Reassure the victim. Encourage the victim to cough and breathe', description: 'Stay with the victim and keep them calm. Encourage them to cough forcefully and breathe. Do not interfere while they are coughing.', image: require('../../assets/guides/chokingpartially/chokingp1.jpg') },
  { stepNumber: 2, title: 'Monitor vital signs regularly', description: 'Check breathing, responsiveness, and skin color often. Watch for signs that the blockage is getting worse.', image: require('../../assets/guides/chokingpartially/chokingp2.jpg') },
  { stepNumber: 3, title: 'If unconscious, begin CPR', description: 'If the victim becomes unresponsive, lower them to the ground and start CPR.', image: require('../../assets/guides/chokingpartially/chokingp3.jpg') },
  { stepNumber: 4, title: 'No back blows if breathing', description: 'While the victim can still cough or breathe, do not give back blows. They can make the blockage worse.', image: require('../../assets/guides/chokingpartially/chokingp4.jpg') },
  { stepNumber: 5, title: 'Seek medical attention', description: 'Get medical help if coughing does not clear the blockage, or if the victim has trouble breathing or becomes very drowsy.', image: require('../../assets/guides/chokingpartially/chokingp5.jpg') },
];

// ── Single guides ────────────────────────────────────────────────────────────
const BURNS_STEPS = [
  { stepNumber: 1, title: 'Cool under running water', description: 'Hold the burn under cool, running water for at least 20 minutes. Do not use ice.', image: require('../../assets/guides/burns/burns1.jpg') },
  { stepNumber: 2, title: 'Remove hot/wet clothing', description: 'Gently remove hot or wet clothing from the burned area, unless it is stuck to the skin.', image: require('../../assets/guides/burns/burns2.jpg') },
  { stepNumber: 3, title: 'Remove watch, jewellery, rings or tight clothing', description: 'Take off watches, rings, and tight items near the burn before the area starts to swell.', image: require('../../assets/guides/burns/burns3.jpg') },
  { stepNumber: 4, title: 'If the victim is pale and feeling unwell', description: 'Watch for paleness, weakness, or confusion. If the victim feels unwell, get medical help straight away.', image: require('../../assets/guides/burns/burns4.jpg') },
  { stepNumber: 5, title: 'For large burns', description: 'A burn larger than the victim\'s palm needs urgent medical care. Call emergency services.', image: require('../../assets/guides/burns/burns5.jpg') },
  { stepNumber: 6, title: 'Apply dressing and light bandage', description: 'Cover the burn with a clean, non-fluffy dressing, then wrap it loosely with a light bandage.', image: require('../../assets/guides/burns/burns6.jpg') },
  { stepNumber: 7, title: 'Do not apply cream, ice or ointments', description: 'Do not put creams, ointments, butter, or ice on the burn. They can trap heat and cause more damage.', image: require('../../assets/guides/burns/burns7.jpg') },
];

const BLEEDING_STEPS = [
  { stepNumber: 1, title: 'Apply direct pressure quickly', description: 'Press firmly on the wound with a clean cloth or your hand to slow the bleeding.', image: require('../../assets/guides/bleeding/bleeding1.jpg') },
  { stepNumber: 2, title: 'Raise and restrict movement of the injured limb', description: 'Raise the injured limb above the heart if possible, and keep it still.', image: require('../../assets/guides/bleeding/bleeding2.jpg') },
  { stepNumber: 3, title: 'Bandage pad firmly in place', description: 'Hold the pad in place with a firm bandage. It should be snug, but not so tight that it cuts off circulation.', image: require('../../assets/guides/bleeding/bleeding3.jpg') },
  { stepNumber: 4, title: 'Do not remove or cut a foreign body', description: 'If something is stuck in the wound, leave it in place and press on the area around it.', image: require('../../assets/guides/bleeding/bleeding4.jpg') },
  { stepNumber: 5, title: 'Apply additional pad if leaking', description: 'If blood soaks through, add another pad on top. Do not remove the first one.', image: require('../../assets/guides/bleeding/bleeding5.jpg') },
  { stepNumber: 6, title: 'Reassure the victim', description: 'Keep the victim calm and talk to them. Keep them warm and lying down if possible.', image: require('../../assets/guides/bleeding/bleeding6.jpg') },
  { stepNumber: 7, title: 'Seek medical assistance', description: 'Call emergency services, especially if the bleeding does not stop or the wound is deep.', image: require('../../assets/guides/bleeding/bleeding7.jpg') },
];

const FRACTURES_STEPS = [
  { stepNumber: 1, title: 'Check for wounds', description: 'Look for open wounds or bone showing through the skin. If there is bleeding, control it without pressing on the broken bone.', image: require('../../assets/guides/fractures/fracture1.jpg') },
  { stepNumber: 2, title: 'Immobilise and support the injured limb', description: 'Keep the injured limb still and support it in the position you find it. Do not try to straighten it.', image: require('../../assets/guides/fractures/fracture2.jpg') },
  { stepNumber: 3, title: 'Make the victim comfortable', description: 'Help the victim lie still and stay warm, and reassure them while you wait for help.', image: require('../../assets/guides/fractures/fracture3.jpg') },
  { stepNumber: 4, title: 'Treat to reduce shock', description: 'Keep the victim warm and lying down. Watch for pale, cold, or clammy skin and confusion.', image: require('../../assets/guides/fractures/fracture4.jpg') },
  { stepNumber: 5, title: 'Monitor vital signs', description: 'Check breathing, pulse, and responsiveness regularly until help arrives.', image: require('../../assets/guides/fractures/fracture5.jpg') },
  { stepNumber: 6, title: 'Seek medical attention', description: 'Get medical help for a suspected fracture. It needs an X-ray and proper treatment.', image: require('../../assets/guides/fractures/fracture6.jpg') },
];

const SEIZURE_STEPS = [
  { stepNumber: 1, title: 'Protect the victim from injury', description: 'Move hard or sharp objects away from the person. Do not hold them down or put anything in their mouth.', image: require('../../assets/guides/seizure/seizure1.jpg') },
  { stepNumber: 2, title: 'Stay with the victim and loosen clothing', description: 'Stay with them until the seizure ends. Loosen tight clothing around the neck.', image: require('../../assets/guides/seizure/seizure2.jpg') },
  { stepNumber: 3, title: 'Child seizure or febrile convulsion', description: 'In a child with a fever, a seizure is often a febrile convulsion. Keep the child cool and watch them closely.', image: require('../../assets/guides/seizure/seizure3.jpg') },
  { stepNumber: 4, title: 'After the seizure, place in the recovery position', description: 'Once the seizure stops, roll the person onto their side in the recovery position to keep the airway clear.', image: require('../../assets/guides/seizure/seizure4.jpg') },
  { stepNumber: 5, title: 'Reassure the victim', description: 'As they wake up, they may be confused or tired. Speak calmly and explain what happened.', image: require('../../assets/guides/seizure/seizure5.jpg') },
  { stepNumber: 6, title: 'Monitor vital signs regularly', description: 'Check breathing and responsiveness regularly until the person is fully alert.', image: require('../../assets/guides/seizure/seizure6.jpg') },
  { stepNumber: 7, title: 'Seek medical advice', description: 'Get medical help if the seizure lasts more than 5 minutes, another one starts, or the person does not wake up.', image: require('../../assets/guides/seizure/seizure7.jpg') },
];

const STROKE_STEPS = [
  { stepNumber: 1, title: 'Assess the victim: F.A.S.T.', description: 'Check Face drooping, Arm weakness, Speech difficulty, and Time to call 911.', image: require('../../assets/guides/stroke/stroke1.jpg') },
  { stepNumber: 2, title: 'Assess level of consciousness', description: 'Check whether the person is awake, responds to you, and can answer simple questions.', image: require('../../assets/guides/stroke/stroke2.jpg') },
  { stepNumber: 3, title: 'Monitor vital signs regularly', description: 'Check breathing and pulse regularly, and note the time the symptoms started.', image: require('../../assets/guides/stroke/stroke3.jpg') },
  { stepNumber: 4, title: 'Seek medical assistance', description: 'Call 911 immediately. Do not wait to see whether the symptoms go away.', image: require('../../assets/guides/stroke/stroke4.jpg') },
];

// ── Variants (used inside the CPR and Choking choosers) ──────────────────────
const CPR_VARIANTS = [
  { _id: 'local_cpr_adult', title: 'CPR — Adult', variantLabel: 'Adult', ageNote: 'Ages 8 and older', description: 'Chest compressions and rescue breaths for ages 8 and older.', category: 'cpr', severity: 'critical', isOfflineAvailable: true, steps: CPR_ADULT_STEPS },
  { _id: 'local_cpr_child', title: 'CPR — Child', variantLabel: 'Child', ageNote: 'Ages 1 – 7', description: 'Chest compressions and rescue breaths for ages 1 to 7.', category: 'cpr', severity: 'critical', isOfflineAvailable: true, steps: CPR_CHILD_STEPS },
  { _id: 'local_cpr_baby', title: 'CPR — Baby / Infant', variantLabel: 'Baby / Infant', ageNote: 'Under 1 year old', description: 'Gentle compressions and breaths for infants under 1 year old.', category: 'cpr', severity: 'critical', isOfflineAvailable: true, steps: CPR_BABY_STEPS },
];

const CHOKING_VARIANTS = [
  { _id: 'local_choking_complete', title: 'Choking — Complete Obstruction', variantLabel: 'Complete Obstruction', ageNote: 'Cannot breathe, speak, or cough', description: 'Complete airway blockage. Act immediately with the Heimlich maneuver.', category: 'choking', severity: 'critical', isOfflineAvailable: true, steps: CHOKING_COMPLETE_STEPS },
  { _id: 'local_choking_partial', title: 'Choking — Partial Obstruction', variantLabel: 'Partial Obstruction', ageNote: 'Can still cough', description: 'Partial airway blockage. Encourage coughing and watch closely.', category: 'choking', severity: 'high', isOfflineAvailable: true, steps: CHOKING_PARTIAL_STEPS },
];

// The 7 guides shown in the list. CPR and Choking open a chooser.
export const LOCAL_GUIDES = [
  { _id: 'local_cpr', title: 'CPR (Cardiopulmonary Resuscitation)', description: 'CPR is a lifesaving technique used when breathing or heartbeat has stopped. Choose an age group.', category: 'cpr', severity: 'critical', isOfflineAvailable: true, variants: CPR_VARIANTS },
  { _id: 'local_choking', title: 'Choking — Heimlich Maneuver', description: 'Helps a person whose airway is blocked. Choose the type of blockage.', category: 'choking', severity: 'critical', isOfflineAvailable: true, variants: CHOKING_VARIANTS },
  { _id: 'local_burns', title: 'Burns — First Aid Treatment', description: 'Burns caused by heat, chemicals, electricity, or radiation.', category: 'burns', severity: 'high', isOfflineAvailable: true, steps: BURNS_STEPS },
  { _id: 'local_bleeding', title: 'Severe Bleeding & Wounds', description: 'Control severe external bleeding quickly.', category: 'bleeding', severity: 'critical', isOfflineAvailable: true, steps: BLEEDING_STEPS },
  { _id: 'local_fractures', title: 'Fractures - Bone Injury Care', description: 'Immobilize broken bones and joint sprains.', category: 'fractures', severity: 'high', isOfflineAvailable: true, steps: FRACTURES_STEPS },
  { _id: 'local_seizure', title: 'Seizures - Emergency Response', description: 'Keep someone safe during a seizure.', category: 'seizures', severity: 'critical', isOfflineAvailable: true, steps: SEIZURE_STEPS },
  { _id: 'local_stroke', title: 'Stroke Emergency Care', description: 'Recognize stroke symptoms quickly using FAST.', category: 'stroke', severity: 'critical', isOfflineAvailable: true, steps: STROKE_STEPS },
];

// Every built-in entry, including the CPR and Choking variants.
const ALL_BUILTIN = LOCAL_GUIDES.flatMap((g) => [g, ...(g.variants || [])]);

// Finds the built-in entry that matches a guide: by ID, by title, then by category.
export const findBuiltIn = (guide) => {
  if (!guide) return null;

  const byId = ALL_BUILTIN.find((g) => g._id === guide._id);
  if (byId) return byId;

  const t = normTitle(guide.title);
  const byTitle = ALL_BUILTIN.find((g) => normTitle(g.title) === t);
  if (byTitle) return byTitle;

  const cat = normalizeCategory(guide.category);
  return LOCAL_GUIDES.find((g) => normalizeCategory(g.category) === cat) || null;
};

// The 7 built-in categories use the catalog text.
// A picture uploaded in the admin for the same category replaces the catalog picture for the same step number.
const BUILTIN_CATEGORIES = new Set(LOCAL_GUIDES.map((g) => normalizeCategory(g.category)));

const isBuiltInCategory = (guide) => BUILTIN_CATEGORIES.has(normalizeCategory(guide?.category));

const isRemote = (uri) => /^https?:\/\//.test(String(uri || ''));

// Applies the admin pictures (the server guide in the same category) to the catalog steps, by step number.
const applyAdminPictures = (builtIn, serverList) => {
  const server = serverList.find(
    (g) => g && normalizeCategory(g.category) === normalizeCategory(builtIn.category)
  );
  if (!server || !Array.isArray(server.steps) || !builtIn.steps) return builtIn;

  const steps = builtIn.steps.map((st, i) => {
    const adminImage = server.steps[i]?.image;
    return isRemote(adminImage) ? { ...st, image: adminImage } : st;
  });
  return { ...builtIn, steps };
};

// Returns the 7 catalog guides (with admin pictures where uploaded), plus any server guide in another category.
export const mergeWithCatalog = (serverList = []) => {
  const list = Array.isArray(serverList) ? serverList.filter(Boolean) : [];
  const builtIns = LOCAL_GUIDES.map((g) => applyAdminPictures(g, list));
  const extras = list.filter((g) => !isBuiltInCategory(g));
  return [...builtIns, ...extras];
};

// Gives a guide its text and pictures.
// For the 7 categories, keeps the admin pictures already on the guide and fills any missing picture from the catalog.
export const withBundledImages = (guide) => {
  if (!guide) return guide;
  const builtIn = findBuiltIn(guide);
  if (!builtIn || !isBuiltInCategory(guide)) return guide;

  const source = guide.steps?.length ? guide.steps : builtIn.steps || [];
  const steps = source.map((st, i) => ({
    ...st,
    image: toImageSource(st.image) ? st.image : builtIn.steps?.[i]?.image ?? null,
  }));

  return {
    ...guide,
    _id: builtIn._id,
    title: builtIn.title,
    description: builtIn.description,
    severity: builtIn.severity,
    category: builtIn.category,
    steps: builtIn.steps ? steps : undefined,
    variants: builtIn.variants,
    isOfflineAvailable: true,
  };
};
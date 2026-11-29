// Text of the 7 built-in guides, used by the chatbot.
// Keep these titles, descriptions, and steps the same as mobile\src\data\guideCatalog.js.
const GUIDES = [
  {
    id: 'cpr',
    title: 'CPR (Cardiopulmonary Resuscitation)',
    severity: 'critical',
    keywords: ['cpr', 'cardiopulmonary', 'resuscitation', 'not breathing', 'no pulse', 'heart stopped', 'cardiac arrest'],
    description: 'CPR is a lifesaving technique used when breathing or heartbeat has stopped. Choose an age group.',
    variants: [
      {
        title: 'CPR — Adult',
        keywords: ['adult'],
        description: 'Chest compressions and rescue breaths for ages 8 and older.',
        steps: [
          ['Check the danger', 'Look around before you approach. Make sure there is nothing that could hurt you, such as traffic, fire, or electricity.'],
          ["Check the victim's response", 'Tap the shoulder firmly and shout "Are you OK?". Look for normal breathing. No response and no normal breathing means you start CPR.'],
          ['Clear and open the airway', 'Call 911 or your local emergency number now. If you are alone, call first, then start CPR.'],
          ['if not breathing', 'If the victim is not breathing normally, lay them flat on their back on a firm, flat surface. Kneel beside the chest.'],
          ['Children (1-8yrs) and babies', 'Adult CPR is for ages 8 and older. For children and babies, use the Child or Baby option instead.'],
          ['Give 30 chest compressions', 'Place the heel of one hand in the center of the chest and the other hand on top. Push hard and fast, at least 2 inches deep, about 100 to 120 times a minute.'],
          ['Then give 2 rescue breaths', 'Tilt the head back, lift the chin, and pinch the nose. Breathe into the mouth for about 1 second each, and watch for the chest to rise.'],
          ['Apply AED', 'If an AED is available, turn it on and attach the pads to bare skin as the picture shows. Let it analyze before you press any button.'],
          ['Continue CPR', 'Keep going with 30 compressions to 2 breaths. If someone else is there, swap roles every 2 minutes.'],
          ['If breathing normally', 'If the victim starts breathing normally, stop compressions. Keep checking breathing and pulse until help arrives.'],
          ['if conscious', 'If the victim is awake and breathing normally, place them in the recovery position on their side to keep the airway open.'],
        ],
      },
      {
        title: 'CPR — Child',
        keywords: ['child', 'children', 'kid'],
        description: 'Chest compressions and rescue breaths for ages 1 to 7.',
        steps: [
          ['Check for danger', 'Make sure the area is safe for you and the child before you approach.'],
          ["Check the victim's response", 'Tap the shoulder and call loudly. If the child does not respond and is not breathing normally, start CPR.'],
          ['Clear and open the airway', 'Call emergency services now, or send someone to call while you start CPR.'],
          ['If not breathing, begin CPR', 'Lay the child flat on their back on a firm surface.'],
          ['Give 30 chest compressions', "Push down about 2 inches using one or two hands, depending on the child's size. Keep a steady pace."],
          ['Then give 2 rescue breaths', 'Tilt the head back slightly, pinch the nose, and give 2 gentle breaths. Watch for the chest to rise.'],
          ['Apply AED', 'If an AED is available, turn it on and follow the voice prompts. Use child pads if you have them.'],
          ['Continue CPR', 'Keep repeating 30 compressions and 2 breaths until help arrives or the child starts breathing.'],
          ['If breathing normally', 'When the child breathes normally, stop CPR and keep watching their breathing until help arrives.'],
          ['If conscious', 'If the child is awake and breathing normally, place them in the recovery position.'],
        ],
      },
      {
        title: 'CPR — Baby / Infant',
        keywords: ['baby', 'infant', 'newborn'],
        description: 'Gentle compressions and breaths for infants under 1 year old.',
        steps: [
          ['Check for danger', 'Make sure the area is safe. Check for a response by tapping the foot or flicking the heel.'],
          ["Check the victim's response", 'Call 911 immediately. If the baby does not respond and is not breathing normally, start CPR.'],
          ['Clear and open the airway', "Keep the head in a neutral position. Do not tilt it back too far, because a baby's airway is delicate."],
          ['If not breathing, begin CPR', 'Place two fingers in the center of the chest, just below the nipple line.'],
          ['Give 30 chest compressions', 'Push down about 1.5 inches at a steady rate of 100 to 120 per minute.'],
          ['Then give 2 rescue breaths', "Cover the baby's mouth and nose with your mouth and give gentle breaths, just enough to see the chest rise."],
          ['Apply AED', 'If an AED is available, turn it on and follow the voice prompts. Use infant pads if you have them.'],
          ['Continue CPR', 'Continue 30 compressions and 2 gentle breaths until help arrives or the baby starts breathing.'],
          ['If breathing normally', 'When the baby breathes normally, stop CPR and keep watching their breathing until help arrives.'],
          ['If conscious', 'If the baby is responsive and breathing normally, keep them warm and watch them until help arrives.'],
        ],
      },
    ],
  },
  {
    id: 'choking',
    title: 'Choking — Heimlich Maneuver',
    severity: 'critical',
    keywords: ['choking', 'choke', 'chokes', 'heimlich', 'blocked airway', 'food stuck'],
    description: 'Helps a person whose airway is blocked. Choose the type of blockage.',
    variants: [
      {
        title: 'Choking — Complete Obstruction',
        keywords: ['complete', "can't breathe", 'cannot breathe', 'no sound', 'unconscious'],
        description: 'Complete airway blockage. Act immediately with the Heimlich maneuver.',
        steps: [
          ['Give up to 5 back blows, checking the victim for improvement after each one', 'Lean the victim forward and give up to 5 sharp blows between the shoulder blades with the heel of your hand. Check after each blow whether the object has come out.'],
          ['Give up to 5 chest thrusts', 'If back blows do not clear the blockage, give up to 5 chest thrusts. Place your fist on the breastbone and push sharply inward and up. Check after each one.'],
          ['Begin CPR', 'If the victim becomes unresponsive and stops breathing, lower them to the ground and start CPR.'],
          ['Continue CPR', 'Keep going with CPR. Before each set of breaths, look in the mouth for a visible object you can remove. Do not do blind finger sweeps.'],
          ['Seek medical assistance', 'Get medical help even if the object comes out, because the victim may need checking afterward.'],
        ],
      },
      {
        title: 'Choking — Partial Obstruction',
        keywords: ['partial', 'can still cough', 'coughing'],
        description: 'Partial airway blockage. Encourage coughing and watch closely.',
        steps: [
          ['Reassure the victim. Encourage the victim to cough and breathe', 'Stay with the victim and keep them calm. Encourage them to cough forcefully and breathe. Do not interfere while they are coughing.'],
          ['Monitor vital signs regularly', 'Check breathing, responsiveness, and skin color often. Watch for signs that the blockage is getting worse.'],
          ['If unconscious, begin CPR', 'If the victim becomes unresponsive, lower them to the ground and start CPR.'],
          ['No back blows if breathing', 'While the victim can still cough or breathe, do not give back blows. They can make the blockage worse.'],
          ['Seek medical attention', 'Get medical help if coughing does not clear the blockage, or if the victim has trouble breathing or becomes very drowsy.'],
        ],
      },
    ],
  },
  {
    id: 'burns',
    title: 'Burns — First Aid Treatment',
    severity: 'high',
    keywords: ['burn', 'burns', 'scald', 'scalded'],
    description: 'Burns caused by heat, chemicals, electricity, or radiation.',
    steps: [
      ['Cool under running water', 'Hold the burn under cool, running water for at least 20 minutes. Do not use ice.'],
      ['Remove hot/wet clothing', 'Gently remove hot or wet clothing from the burned area, unless it is stuck to the skin.'],
      ['Remove watch, jewellery, rings or tight clothing', 'Take off watches, rings, and tight items near the burn before the area starts to swell.'],
      ['If the victim is pale and feeling unwell', 'Watch for paleness, weakness, or confusion. If the victim feels unwell, get medical help straight away.'],
      ['For large burns', "A burn larger than the victim's palm needs urgent medical care. Call emergency services."],
      ['Apply dressing and light bandage', 'Cover the burn with a clean, non-fluffy dressing, then wrap it loosely with a light bandage.'],
      ['Do not apply cream, ice or ointments', 'Do not put creams, ointments, butter, or ice on the burn. They can trap heat and cause more damage.'],
    ],
  },
  {
    id: 'bleeding',
    title: 'Severe Bleeding & Wounds',
    severity: 'critical',
    keywords: ['bleeding', 'bleed', 'bleeds', 'severe bleeding', 'wound', 'cut'],
    description: 'Control severe external bleeding quickly.',
    steps: [
      ['Apply direct pressure quickly', 'Press firmly on the wound with a clean cloth or your hand to slow the bleeding.'],
      ['Raise and restrict movement of the injured limb', 'Raise the injured limb above the heart if possible, and keep it still.'],
      ['Bandage pad firmly in place', 'Hold the pad in place with a firm bandage. It should be snug, but not so tight that it cuts off circulation.'],
      ['Do not remove or cut a foreign body', 'If something is stuck in the wound, leave it in place and press on the area around it.'],
      ['Apply additional pad if leaking', 'If blood soaks through, add another pad on top. Do not remove the first one.'],
      ['Reassure the victim', 'Keep the victim calm and talk to them. Keep them warm and lying down if possible.'],
      ['Seek medical assistance', 'Call emergency services, especially if the bleeding does not stop or the wound is deep.'],
    ],
  },
  {
    id: 'fractures',
    title: 'Fractures & Sprains',
    severity: 'high',
    keywords: ['fracture', 'fractures', 'broken bone', 'broken arm', 'broken leg', 'sprain', 'sprained'],
    description: 'Immobilize broken bones and joint sprains.',
    steps: [
      ['Check for wounds', 'Look for open wounds or bone showing through the skin. If there is bleeding, control it without pressing on the broken bone.'],
      ['Immobilise and support the injured limb', 'Keep the injured limb still and support it in the position you find it. Do not try to straighten it.'],
      ['Make the victim comfortable', 'Help the victim lie still and stay warm, and reassure them while you wait for help.'],
      ['Treat to reduce shock', 'Keep the victim warm and lying down. Watch for pale, cold, or clammy skin and confusion.'],
      ['Monitor vital signs', 'Check breathing, pulse, and responsiveness regularly until help arrives.'],
      ['Seek medical attention', 'Get medical help for a suspected fracture. It needs an X-ray and proper treatment.'],
    ],
  },
  {
    id: 'seizure',
    title: 'Seizures & Epilepsy First Aid',
    severity: 'critical',
    keywords: ['seizure', 'seizures', 'convulsion', 'convulsions', 'epilepsy', 'epileptic', 'febrile'],
    description: 'Keep someone safe during a seizure.',
    steps: [
      ['Protect the victim from injury', 'Move hard or sharp objects away from the person. Do not hold them down or put anything in their mouth.'],
      ['Stay with the victim and loosen clothing', 'Stay with them until the seizure ends. Loosen tight clothing around the neck.'],
      ['Child seizure or febrile convulsion', 'In a child with a fever, a seizure is often a febrile convulsion. Keep the child cool and watch them closely.'],
      ['After the seizure, place in the recovery position', 'Once the seizure stops, roll the person onto their side in the recovery position to keep the airway clear.'],
      ['Reassure the victim', 'As they wake up, they may be confused or tired. Speak calmly and explain what happened.'],
      ['Monitor vital signs regularly', 'Check breathing and responsiveness regularly until the person is fully alert.'],
      ['Seek medical advice', 'Get medical help if the seizure lasts more than 5 minutes, another one starts, or the person does not wake up.'],
    ],
  },
  {
    id: 'stroke',
    title: 'Stroke (FAST Protocol)',
    severity: 'critical',
    keywords: ['stroke', 'face droop', 'slurred speech', 'arm weakness', 'numbness on one side'],
    description: 'Recognize stroke symptoms quickly using FAST.',
    steps: [
      ['Assess the victim: F.A.S.T.', 'Check Face drooping, Arm weakness, Speech difficulty, and Time to call 911.'],
      ['Assess level of consciousness', 'Check whether the person is awake, responds to you, and can answer simple questions.'],
      ['Monitor vital signs regularly', 'Check breathing and pulse regularly, and note the time the symptoms started.'],
      ['Seek medical assistance', 'Call 911 immediately. Do not wait to see whether the symptoms go away.'],
    ],
  },
];

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const hasWord = (text, words = []) =>
  words.some((w) => new RegExp(`\\b${escapeRegex(String(w).toLowerCase())}\\b`, 'i').test(text));

// Finds the guide a question is about. Returns { guide, variant } or null.
// A CPR or choking question picks the matching age group or blockage type, with a default if none is named.
const findGuideForQuestion = (question) => {
  const text = String(question || '').toLowerCase();
  if (!text.trim()) return null;

  const guide = GUIDES.find((g) => hasWord(text, g.keywords));
  if (!guide) return null;

  if (guide.variants) {
    const variant = guide.variants.find((v) => hasWord(text, v.keywords)) || guide.variants[0];
    return { guide, variant };
  }
  return { guide, variant: null };
};

// "What is CPR?", "what are seizures", "define stroke", "ano ang CPR", "unsa ang choking"
const isDefinitionQuestion = (question) =>
  /\b(what\s+is|what\s+are|what's|whats|define|definition|meaning\s+of|ano\s+ang|ano\s+ba\s+ang|unsa\s+ang)\b/i.test(
    String(question || '')
  );

// Builds the reply from the guide record only, so the wording matches the guide screen.
// "What is" questions get the guide's own description. Other questions get the steps.
const buildGuideAnswer = ({ guide, variant }, question) => {
  const lines = [];

  if (isDefinitionQuestion(question)) {
    lines.push(guide.title, '', guide.description, '');
    lines.push('Ask how to do it to see the steps from the guide.', '');
    lines.push(`Source: the "${guide.title}" guide in MediFirst.`);
    return lines.join('\n');
  }

  const shown = variant || guide;

  if (guide.severity === 'critical') {
    lines.push('Call 911 or your local emergency number now.', '');
  }

  lines.push(shown.title || guide.title, '');
  lines.push('Steps');

  shown.steps.forEach(([title, description], i) => {
    lines.push(`${i + 1}. ${title}`);
    if (description) lines.push(`   ${description}`);
  });

  lines.push('');
  lines.push(`Source: the "${guide.title}" guide in MediFirst.`);
  return lines.join('\n');
};

module.exports = { GUIDES, findGuideForQuestion, buildGuideAnswer };
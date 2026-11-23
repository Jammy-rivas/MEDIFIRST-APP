const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const FirstAidGuide = require('../models/FirstAidGuide');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/medifirst';

const guides = [
  {
    title: 'Burns — First Aid Treatment',
    category: 'burns',
    description: 'Burns are injuries caused by heat, chemicals, electricity, or radiation. Proper treatment prevents infection.',
    severity: 'high',
    steps: [
      { stepNumber: 1, title: 'Ensure Safety', description: 'Remove the person from the source of the burn. For chemical burns, remove contaminated clothing carefully.' },
      { stepNumber: 2, title: 'Cool the Burn', description: 'Apply a cool, moist towel over the burned area. Do not use ice or cold water — this can cause hypothermia.' },
      { stepNumber: 3, title: 'Remove Chemical Irritants', description: 'If caused by chemicals, run the area under cool water. Do not attempt home remedies on a chemical burn.' },
      { stepNumber: 4, title: 'Elevate the Burn', description: 'Elevate the burned area above heart level if possible. Cover with clean, non-fluffy material like plastic wrap.' },
      { stepNumber: 5, title: 'Watch for Shock', description: 'Watch for weak pulse, low blood pressure, clammy skin, disorientation. Get medical attention immediately.' }
    ],
    warnings: ['Never use butter, toothpaste, or ice on burns', 'Do not remove clothing stuck to the burn', 'Do not use fluffy cotton material to cover burns'],
    whenToCallEmergency: ['Burn is larger than 3 inches', 'Burn involves face, hands, feet, or genitals', 'Burn is deep, white, or charred (3rd degree)', 'Chemical or electrical burn'],
    tags: ['burns', 'fire', 'heat', 'scald'],
    isOfflineAvailable: true
  },
  {
    title: 'Choking — Heimlich Maneuver',
    category: 'choking',
    description: 'Choking occurs when a foreign object blocks the throat or windpipe. Quick action is critical.',
    severity: 'critical',
    steps: [
      { stepNumber: 1, title: 'Assess the situation', description: 'Determine if the person is truly choking and needs immediate help.' },
      { stepNumber: 2, title: 'Ask the person, "Are you choking?"', description: 'If they can speak, encourage them to cough. If they cannot speak, they are likely choking.' },
      { stepNumber: 3, title: 'Administer first-aid', description: 'If the person is choking, administer first-aid as appropriate.' },
      { stepNumber: 4, title: 'Give Back Blows', description: 'If the person is choking, give back blows as appropriate.' },
      { stepNumber: 5, title: 'Administer abdominal thrusts', description: 'If the person is choking, administer abdominal thrusts as appropriate.' },
      { stepNumber: 6, title: 'Modify the Heimlich maneuver', description: 'Adjust the Heimlich maneuver based on the person\'s size and condition.' },
      { stepNumber: 7, title: 'Make sure the object is completely gone', description: 'Ensure the object is completely dislodged before proceeding.' },
      { stepNumber: 8, title: 'Check to see if normal breathing has returned.', description: 'If the person is choking, check to see if normal breathing has returned.' },
      { stepNumber: 9, title: 'Administer help if the person falls unconscious', description: 'If the person falls unconscious, administer help as appropriate.' },
      { stepNumber: 10, title: 'Consult a physician', description: 'Consult a physician if the person continues to have difficulty breathing or if you have any concerns about their condition.' }
    ],
    warnings: ['Never do blind finger sweeps in the mouth', 'For pregnant women or obese individuals, use chest thrusts instead', 'Do not slap a choking person on the back while upright — bend them forward first'],
    whenToCallEmergency: ['Person cannot breathe, speak, or cough', 'Person loses consciousness', 'Object cannot be dislodged after several attempts'],
    tags: ['choking', 'airway', 'obstruction', 'heimlich'],
    isOfflineAvailable: true
  },
  {
    title: 'CPR (Cardiopulmonary Resuscitation)',
    category: 'cpr',
    description: 'CPR is a lifesaving technique useful in emergencies where someone\'s breathing or heartbeat has stopped.',
    severity: 'critical',
    steps: [
      { stepNumber: 1, title: 'Assess the scene and the person', description: 'Make sure the environment is safe before approaching the person. Gently tap the person\'s shoulder and ask loudly, "Are you okay?"' },
      { stepNumber: 2, title: 'Call 911 or your local emergency number immediately', description: 'If the person is unresponsive and not breathing or only gasping, immediately call for emergency help.' },
      { stepNumber: 3, title: 'Place the person on their back on a firm, flat surface', description: 'Ensure the person is lying flat on their back to allow effective chest compressions.' },
      { stepNumber: 4, title: 'Position your hands in the center of the chest', description: 'Place the heel of one hand in the center of the person\'s chest, and place your other hand on top, interlocking your fingers.' },
      { stepNumber: 5, title: 'Perform chest compressions hard and fast', description: 'Push hard and fast in the center of the chest at a rate of 100 to 120 compressions per minute, allowing the chest to fully recoil.' },
      { stepNumber: 6, title: 'Open the airway and give rescue breaths (if trained)', description: 'Tilt the head back slightly and lift the chin. Pinch the nose shut and give 2 gentle breaths, watching for chest rise.' },
      { stepNumber: 7, title: 'Continue CPR cycles until emergency help arrives', description: 'Continue cycles of 30 chest compressions followed by 2 rescue breaths, or perform continuous hands-only chest compressions.' }
    ],
    warnings: ['Do not stop CPR unless emergency services take over', 'Compressions may break ribs — this is normal and acceptable', 'Do not give rescue breaths if untrained — hands-only CPR is acceptable'],
    whenToCallEmergency: ['Person is unresponsive', 'Person is not breathing normally', 'Person has no pulse'],
    tags: ['cpr', 'cardiac arrest', 'resuscitation', 'emergency'],
    isOfflineAvailable: true
  },
  {
    title: 'Fractures — Bone Injury Care',
    category: 'fractures',
    description: 'A fracture is a broken bone. Proper immobilization prevents further injury until medical help arrives.',
    severity: 'high',
    steps: [
      { stepNumber: 1, title: 'Recognize the symptoms of a fracture', description: 'Look for signs like severe pain, swelling, deformity, inability to bear weight, or visible bone.' },
      { stepNumber: 2, title: 'Keep the person calm and still', description: 'Prevent unnecessary movement of the injured area.' },
      { stepNumber: 3, title: 'Assess the fracture', description: 'Determine if the fracture is open (bone visible through skin) or closed (skin intact).' },
      { stepNumber: 4, title: 'Stop any bleeding and immobilize the fracture', description: 'Apply direct pressure to stop bleeding and immobilize the area with a splint or sling.' },
      { stepNumber: 5, title: 'Head to the emergency room', description: 'Get the person to a hospital or call emergency services for further evaluation and treatment.' }
    ],
    warnings: ['Never try to straighten a broken bone', 'Do not move a person with suspected spinal injury', 'Open fractures are medical emergencies'],
    whenToCallEmergency: ['Suspected spinal, neck, or head injury', 'Bone is visible through skin', 'Limb is numb, cold, or bluish below fracture', 'Person is unconscious'],
    tags: ['fracture', 'broken bone', 'splint', 'injury'],
    isOfflineAvailable: true
  },
  {
    title: 'Heat Stroke — Emergency Response',
    category: 'heatstroke',
    description: 'Heat stroke is a serious condition that occurs when the body overheats and cannot cool itself properly.',
    severity: 'high',
    steps: [
      { stepNumber: 1, title: 'Stay in the shade', description: 'Move the person to a shaded area and help them rest.' },
      { stepNumber: 2, title: 'Find a cool indoor space', description: 'If outdoors or hot, move the person to a cooler indoor space.' },
      { stepNumber: 3, title: 'Cool down the person', description: 'Apply cool water, damp cloths, or ice packs to the neck, armpits, and groin.' },
      { stepNumber: 4, title: 'Call emergency services if needed', description: 'If the person is unconscious, confused, or has a high body temperature, call 911 immediately.' }
    ],
    warnings: ['Never put anything in the mouth of an unconscious person', 'Do not give water or food until fully conscious', 'Never leave the person alone during or right after a heat stroke'],
    whenToCallEmergency: ['Body temperature is over 104°F (40°C)', 'Person is unconscious or confused', 'Difficulty breathing', 'Person is pregnant or diabetic'],
    tags: ['heat stroke', 'hyperthermia', 'overheating'],
    isOfflineAvailable: true
  },
  {
    title: 'Poisoning — Emergency Care',
    category: 'poisoning',
    description: 'Poisoning is a medical emergency requiring immediate attention.',
    severity: 'critical',
    steps: [
      { stepNumber: 1, title: 'Getting Immediate Help', description: 'If you suspect poisoning, call 911 or Poison Control (1-800-222-1222) immediately.' },
      { stepNumber: 2, title: 'Get immediate help if intentional', description: 'If you suspect intentional poisoning, call 911 immediately and do not leave the person alone.' },
      { stepNumber: 3, title: 'Contact Poison Control if no symptoms', description: 'If the person is conscious and alert, contact Poison Control for guidance even if there are no symptoms.' },
      { stepNumber: 4, title: 'Provide information to medical professionals', description: 'Tell them what substance was ingested, inhaled, or absorbed, and when it happened.' },
      { stepNumber: 5, title: 'Accompany the person to medical care', description: 'Stay with the person until they receive medical care and provide any necessary information to medical staff.' }
    ],
    warnings: ['Never induce vomiting unless told to by Poison Control', 'Do not give anything to eat or drink', 'Do not leave the person alone'],
    whenToCallEmergency: ['Person is unconscious or unresponsive', 'Person is having seizures', 'Severe difficulty breathing', 'Unknown substance was ingested'],
    tags: ['poisoning', 'overdose', 'toxic'],
    isOfflineAvailable: true
  },
  {
    title: 'Seizure — Emergency Response',
    category: 'seizures',
    description: 'A seizure is a sudden electrical disturbance in the brain. Knowing how to respond safely can prevent injury.',
    severity: 'high',
    steps: [
      { stepNumber: 1, title: 'Protect the Person from Harm', description: 'Protect the person from injury during the seizure. Remove nearby hard or sharp objects.' },
      { stepNumber: 2, title: 'Cushion the Head', description: 'Place a folded towel, jacket, or pillow under the person\'s head to protect it.' },
      { stepNumber: 3, title: 'Stay clear and do not restrain', description: 'Do not hold the person down or place anything in their mouth.' },
      { stepNumber: 4, title: 'Time the Seizure', description: 'Note when the seizure starts and ends. More than 5 minutes is a medical emergency.' },
      { stepNumber: 5, title: 'Call Emergency Services if needed', description: 'If the seizure lasts more than 5 minutes or the person is injured, call 911 immediately.' }
    ],
    warnings: ['Never put anything in the mouth of a person having a seizure', 'Do not give water or food until fully conscious', 'Never leave the person alone during or right after a seizure'],
    whenToCallEmergency: ['Seizure lasts more than 5 minutes', 'Person does not regain consciousness', 'Person is injured during the seizure', 'It is a first seizure', 'Person is pregnant or diabetic'],
    tags: ['seizure', 'epilepsy', 'convulsion'],
    isOfflineAvailable: true
  },
  {
    title: 'Severe Bleeding — Wound Care',
    category: 'bleeding',
    description: 'Uncontrolled bleeding can be life-threatening. Acting quickly to control blood loss is essential.',
    severity: 'critical',
    steps: [
      { stepNumber: 1, title: 'Rinse the Cut with Water', description: 'Running water will both clean the wound and help stop the bleeding. Run cool water over the cut to constrict blood vessels.' },
      { stepNumber: 2, title: 'Apply Pressure', description: 'After cleaning, apply pressure with a clean cloth or gauze. Hold for several minutes without removing.' },
      { stepNumber: 3, title: 'Elevate the Injury', description: 'If possible, elevate the bleeding limb above the heart to slow blood flow.' },
      { stepNumber: 4, title: 'Apply Pressure Bandage', description: 'Wrap with a firm bandage. Do not remove original dressing if soaked — add more on top.' },
      { stepNumber: 5, title: 'Monitor for Shock', description: 'Watch for pale, cold skin, rapid pulse, and confusion.' }
    ],
    warnings: ['Do not remove objects embedded in wounds', 'Do not remove a tourniquet once applied', 'Watch for signs of shock: pale skin, rapid breathing, confusion'],
    whenToCallEmergency: ['Bleeding does not stop after 10 minutes of pressure', 'Blood is spurting from the wound', 'Person shows signs of shock', 'Wound is deep or has embedded object'],
    tags: ['bleeding', 'wound', 'hemorrhage', 'first aid'],
    isOfflineAvailable: true
  },
  {
    title: 'Stroke — Emergency Care',
    category: 'stroke',
    description: 'A stroke occurs when blood flow to part of the brain is interrupted or reduced.',
    severity: 'critical',
    steps: [
      { stepNumber: 1, title: 'Recognize stroke symptoms', description: 'Common stroke symptoms include sudden numbness, weakness, confusion, difficulty speaking, vision problems, and severe headache.' },
      { stepNumber: 2, title: 'Do the F.A.S.T test', description: 'Face drooping, A: Arm weakness, S: Speech difficulty, T: Time to call 911.' },
      { stepNumber: 3, title: 'Call 911 immediately', description: 'Every minute matters. Do not wait to see if symptoms improve.' },
      { stepNumber: 4, title: 'Keep the person calm and still', description: 'Have them lie down with head slightly elevated. Do not give food or drink.' },
      { stepNumber: 5, title: 'Note the time of symptom onset', description: 'Record exactly when the symptoms began to assist hospital doctors with treatment.' }
    ],
    warnings: ['Do not give aspirin or blood thinners unless directed by a doctor', 'Do not give food or drink to an unconscious or confused person', 'Do not delay seeking medical attention'],
    whenToCallEmergency: ['Person shows signs of stroke (F.A.S.T symptoms)', 'Person is unconscious or unresponsive', 'Person has severe headache with no known cause', 'Person has sudden vision changes or difficulty speaking'],
    tags: ['stroke', 'brain', 'fast', 'emergency'],
    isOfflineAvailable: true
  }
];

async function seedDatabase() {
  try {
    console.log('🔌 Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    await FirstAidGuide.deleteMany({});
    console.log('🗑️  Cleared existing guides');

    await FirstAidGuide.insertMany(guides);
    console.log(`✅ Seeded ${guides.length} first aid guides successfully!`);
    console.log('\n📋 Guides added:');
    guides.forEach(g => console.log(`   ✓ ${g.title}`));
    console.log('\n🎉 Database ready!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding failed:', error.message);
    process.exit(1);
  }
}

seedDatabase();

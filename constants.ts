export const SYMPTOMS = {
  physical: [
    'Feeling okay',
    'Body tiredness',
    'Lower back ache',
    'Sore muscles',
    'Constipation',
    'Swollen legs',
    'Stitch pain',
    'Weakness',
    'Pain when peeing',
    'Breast redness or heat',
    'Blurred vision',
    'Severe leg pain',
    'Heavy bleeding',
    'High fever',
    'Shortness of breath'
  ],
  emotional: [
    'Okay',
    'Mood swings',
    'Feeling weepy',
    'Overwhelmed',
    'Worried about baby',
    'Feeling lonely',
    'Lack of sleep',
    'Sadness'
  ],
  lactation: [
    'Comfortable',
    'Not enough milk',
    'Sore nipples',
    'Hard or Heavy breasts',
    'Baby having trouble latching',
    'Pain during feeding',
    'Leaking too much'
  ]
};

export const RECOVERY_STAGES = {
  WINDOW: { 
    label: 'Initial Recovery', 
    range: '0-6 weeks', 
    description: 'Focus on physical healing, rest, and establishing a basic routine with your baby.' 
  },
  STRENGTHEN: { 
    label: 'Gradual Strengthening', 
    range: '7-12 weeks', 
    description: 'Starting to rebuild stamina and transitioning back to light daily activities.' 
  },
  RESTORE: { 
    label: 'Consistent Restoration', 
    range: '3-6 months', 
    description: 'Replenishing nutritional reserves and stabilizing energy levels for long-term health.' 
  },
  THRIVE: { 
    label: 'Ongoing Wellness', 
    range: '6-12 months', 
    description: 'Maintaining physical and mental health while managing life with an older infant.' 
  }
};

export const DIETARY_OPTIONS = [
  'Gluten Free',
  'No Dairy',
  'Vegan',
  'North Indian',
  'South Indian',
  'No preference'
];

export const STORAGE_KEY = 'saanvi_recovery_v1';
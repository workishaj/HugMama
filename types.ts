
export interface UserState {
  name: string;
  email?: string;
  birthDate: string;
  deliveryType: 'Vaginal' | 'C-section';
  optedIntoFood: boolean;
  preferences: string[];
}

export interface SymptomCheck {
  physical: string[];
  emotional: string[];
  lactation: string[];
  custom?: string;
}

export interface Meal {
  category: 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';
  name: string;
  why: string;
  ingredients: string[]; 
  instructions: string[]; 
}

export interface Escalation {
  isRedFlag: boolean;
  severity: 'low' | 'medium' | 'high';
  message: string;
  action: string;
}

export interface DailyRecoveryPlan {
  validation: string;
  focus: string;
  actions: string[];
  ignore: string;
  meals: Meal[];
  escalation?: Escalation;
  // Added secretWisdom property to DailyRecoveryPlan to match the model response schema and fix the TypeScript error in the service's catch block.
  secretWisdom: string;
}

export type AppView = 'ONBOARDING' | 'CHECKIN' | 'VALIDATION' | 'PLAN' | 'SETTINGS';

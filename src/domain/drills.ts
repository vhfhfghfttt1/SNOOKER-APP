import { DrillRecommendation } from './types';

export const HEBREW_DRILLS: Record<string, DrillRecommendation> = {
  alignment_deviation: {
    id: 'alignment_fix',
    title: 'תרגיל יישור קו',
    description: 'שמור קו ישר למשך 10 שניות ללא סטייה. התמקד בנקודה קבועה על השולחן.',
    targetFlags: ['alignment_deviation', 'poor_linearity'],
    duration: 300, // 5 minutes
    difficulty: 'easy',
  },
  excessive_twist: {
    id: 'wrist_stability',
    title: 'יציבות פרק היד',
    description: 'בצע תנועות איטיות עם פרק יד קפוא. התמקד בתנועה מהכתף והמרפק בלבד.',
    targetFlags: ['excessive_twist', 'unstable_stroke'],
    duration: 600, // 10 minutes
    difficulty: 'medium',
  },
  short_follow_through: {
    id: 'follow_through_extension',
    title: 'הארכת Follow-through',
    description: 'המשך את התנועה 20 ס"מ נוספים אחרי נקודת המגע. ספור עד 3 לפני עצירה.',
    targetFlags: ['short_follow_through', 'weak_power'],
    duration: 450, // 7.5 minutes
    difficulty: 'easy',
  },
  poor_linearity: {
    id: 'straight_line_practice',
    title: 'תרגיל קו ישר',
    description: 'השתמש במדריך או קו על השולחן. בצע 20 תנועות איטיות על הקו.',
    targetFlags: ['poor_linearity', 'alignment_deviation'],
    duration: 900, // 15 minutes
    difficulty: 'medium',
  },
  unstable_stroke: {
    id: 'stability_training',
    title: 'אימון יציבות',
    description: 'תנועות איטיות עם עצירות של 2 שניות בנקודות מפתח. התמקד בשליטה מלאה.',
    targetFlags: ['unstable_stroke', 'tremor_high'],
    duration: 720, // 12 minutes
    difficulty: 'hard',
  },
  grip_pressure: {
    id: 'grip_relaxation',
    title: 'רגיעת אחיזה',
    description: 'החזק את המקל כמו ביצה - חזק מספיק שלא תיפול, רך מספיק שלא תישבר.',
    targetFlags: ['grip_pressure_high', 'tremor_high'],
    duration: 360, // 6 minutes
    difficulty: 'easy',
  },
  timing_issues: {
    id: 'rhythm_practice',
    title: 'תרגיל קצב',
    description: 'ספור 1-2-3 לכל מכה: 1=הכנה, 2=מכה, 3=follow-through. שמור על קצב קבוע.',
    targetFlags: ['timing_off', 'rushed_stroke'],
    duration: 540, // 9 minutes
    difficulty: 'medium',
  },
};

export function getDrillForFlags(flags: string[]): DrillRecommendation | null {
  // Find the most relevant drill based on flags
  for (const flag of flags) {
    const drill = Object.values(HEBREW_DRILLS).find(d => 
      d.targetFlags.includes(flag)
    );
    if (drill) return drill;
  }
  return null;
}

export function getAllDrills(): DrillRecommendation[] {
  return Object.values(HEBREW_DRILLS);
}
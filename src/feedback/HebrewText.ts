export class HebrewTextGenerator {
  private static readonly FEEDBACK_TEMPLATES = {
    // Alignment deviation feedback
    alignment_deviation: [
      'המקל סטה ב-{deg}° {direction} — החזר ל{opposite} והחזק קו ל-3 שניות',
      'סטייה {direction} של {deg}° — התמקד בנקודה קבועה על השולחן',
      'קו המכה לא ישר — תקן {direction} ב-{deg}°',
    ],
    
    // Wrist twist (θ_twist > 7°)
    excessive_twist: [
      'סיבוב מפרק היד מוגזם — שמור אחיזה ישרה',
      'פיתול יתר של {deg}° — קפא את פרק היד',
      'יד מסתובבת יותר מדי — התמקד בתנועה מהמרפק',
    ],
    
    // Short follow-through (< 120ms)
    short_follow_through: [
      'שחרור מוקדם מדי — המשך את היד עד הסוף',
      'Follow-through קצר ב-{ms}ms — ספור עד 3 אחרי המכה',
      'עצור את התנועה מוקדם — המשך 20 ס"מ נוספים',
    ],
    
    // Weak power
    weak_power: [
      'מכה חלשה — הגבר את העוצמה בהדרגה',
      'חסר כוח — התמקד בהאצה חלקה',
      'עוצמה נמוכה — בנה מהירות בהדרגה',
    ],
    
    // Unstable stroke
    unstable_stroke: [
      'תנועה לא יציבה — הירגע ונשום',
      'רעד במכה — שמור על שליטה מלאה',
      'חוסר יציבות — התמקד בתנועה איטית ומבוקרת',
    ],
    
    // Poor linearity
    poor_linearity: [
      'תנועה לא ישרה — התמקד בקו',
      'מסלול מעוקל — השתמש במדריך',
      'קו לא ישר — בצע תנועות איטיות על הקו',
    ],
    
    // High grip pressure
    grip_pressure_high: [
      'אחיזה חזקה מדי — רגע את האחיזה',
      'לחץ יתר על המקל — החזק כמו ביצה',
      'אחיזה מתוחה — נשום ורפה את הידיים',
    ],
    
    // Success messages (score ≥ 85)
    excellent_stroke: [
      'מכה מצוינת! פרפקט!',
      'טכניקה מושלמת — המשך כך!',
      'מכה ברמה גבוהה — כל הכבוד!',
    ],
    
    // Good stroke (score ≥ 70)
    good_stroke: [
      'מכה טובה! המשך כך',
      'שיפור נראה — כיוון נכון',
      'טכניקה משתפרת — מצוין',
    ],
    
    // Spin detection feedback
    topspin_detected: [
      'טופ-ספין יציב, מצוין!',
      'ספין עליון נקי — שמור על הטכניקה',
      'טופ-ספין מושלם — המשך כך',
    ],
    
    backspin_detected: [
      'באק-ספין נקי — שמור על הקו',
      'ספין אחורי יציב — טכניקה טובה',
      'באק-ספין מדויק — מצוין',
    ],
    
    side_spin_detected: [
      'ספין צדדי {direction} — בדוק יישור',
      'ספין {direction} — האם זה מכוון?',
      'סיבוב צדדי {direction} — שמור על מרכז',
    ],
  };

  static generateFeedback(
    flags: string[], 
    score: number, 
    spinType: string,
    features?: any
  ): string {
    // Priority order for error feedback
    const priorityFlags = [
      'alignment_deviation',
      'poor_linearity', 
      'excessive_twist',
      'short_follow_through',
      'unstable_stroke',
      'weak_power',
      'grip_pressure_high',
    ];
    
    // Excellent performance (≥85)
    if (score >= 85) {
      return this.getRandomTemplate('excellent_stroke');
    }
    
    // Good performance (≥70)
    if (score >= 70) {
      return this.getRandomTemplate('good_stroke');
    }
    
    // Spin feedback for decent scores
    if (spinType !== 'none' && score > 60) {
      const spinKey = `${spinType}_detected`;
      if (this.FEEDBACK_TEMPLATES[spinKey as keyof typeof this.FEEDBACK_TEMPLATES]) {
        return this.getRandomTemplate(spinKey);
      }
    }
    
    // Error flags by priority
    for (const flag of priorityFlags) {
      if (flags.includes(flag)) {
        return this.generateFlagFeedback(flag, features);
      }
    }
    
    // Default encouragement
    return 'המשך להתאמן — אתה משתפר!';
  }

  private static generateFlagFeedback(flag: string, features?: any): string {
    const templates = this.FEEDBACK_TEMPLATES[flag as keyof typeof this.FEEDBACK_TEMPLATES];
    if (!templates) return 'המשך להתאמן';
    
    let template = this.getRandomTemplate(flag);
    
    // Replace {placeholders} with actual measured values
    if (features) {
      template = this.replacePlaceholders(template, flag, features);
    }
    
    return template;
  }

  private static getRandomTemplate(key: string): string {
    const templates = this.FEEDBACK_TEMPLATES[key as keyof typeof this.FEEDBACK_TEMPLATES];
    if (!templates || templates.length === 0) return 'המשך להתאמן';
    
    const randomIndex = Math.floor(Math.random() * templates.length);
    return templates[randomIndex];
  }

  private static replacePlaceholders(template: string, flag: string, features: any): string {
    // Replace template variables with measured values
    let result = template;
    
    switch (flag) {
      case 'alignment_deviation':
        const deviation = features.cueAlignmentDeviation || 0;
        const direction = deviation > 0 ? 'שמאלה' : 'ימינה';
        const opposite = deviation > 0 ? 'ימין' : 'שמאל';
        result = result.replace('{deg}', Math.abs(deviation).toFixed(1));
        result = result.replace('{direction}', direction);
        result = result.replace('{opposite}', opposite);
        break;
        
      case 'excessive_twist':
        const twist = features.wristTwist || 0;
        result = result.replace('{deg}', twist.toFixed(1));
        break;
        
      case 'short_follow_through':
        const duration = features.followThroughDuration || 0;
        const missing = Math.max(0, 120 - duration); // Missing from 120ms minimum
        result = result.replace('{ms}', missing.toFixed(0));
        break;
        
      case 'side_spin_detected':
        result = result.replace('{direction}', 'ימני'); // Default direction
        break;
    }
    
    return result;
  }

  static generateDrillSuggestion(flags: string[]): string {
    // Map flags to specific Hebrew drill suggestions
    const drillSuggestions = {
      alignment_deviation: 'תרגיל יישור: שמור קו ישר למשך 10 שניות',
      excessive_twist: 'תרגיל יציבות: תנועות איטיות עם פרק יד קפוא',
      short_follow_through: 'תרגיל המשכיות: ספור עד 3 אחרי כל מכה',
      poor_linearity: 'תרגיל קו: השתמש במדריך על השולחן',
      unstable_stroke: 'תרגיל שליטה: תנועות איטיות עם עצירות',
      weak_power: 'תרגיל כוח: בנה מהירות בהדרגה',
      grip_pressure_high: 'תרגיל אחיזה: החזק כמו ביצה',
    };
    
    for (const flag of flags) {
      const suggestion = drillSuggestions[flag as keyof typeof drillSuggestions];
      if (suggestion) return suggestion;
    }
    
    return 'המשך להתאמן בקביעות — השיפור יבוא';
  }

  static formatScoreMessage(score: number): string {
    // Format score with Hebrew descriptions
    if (score >= 90) return `ציון מושלם: ${score}`;
    if (score >= 80) return `ציון מעולה: ${score}`;
    if (score >= 70) return `ציון טוב: ${score}`;
    if (score >= 60) return `ציון סביר: ${score}`;
    if (score >= 50) return `ציון נמוך: ${score}`;
    return `ציון חלש: ${score}`;
  }

  static formatImprovementMessage(improvement: number): string {
    // Format improvement percentage in Hebrew
    if (improvement > 10) return `שיפור מעולה: +${improvement.toFixed(1)}%`;
    if (improvement > 5) return `שיפור טוב: +${improvement.toFixed(1)}%`;
    if (improvement > 0) return `שיפור קל: +${improvement.toFixed(1)}%`;
    if (improvement > -5) return `יציבות: ${improvement.toFixed(1)}%`;
    return `ירידה: ${improvement.toFixed(1)}%`;
  }
}
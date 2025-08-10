import { BiomechanicalMetrics } from '../processing/BiomechanicalAnalyzer';
import { TTSService } from './TTS';
import { HapticsService } from './Haptics';

export class RealtimeFeedback {
  private ttsService: TTSService;
  private hapticsService: HapticsService;
  private lastFeedbackTime = 0;
  private feedbackCooldown = 3000; // 3 שניות בין הודעות
  private lastWarnings: Set<string> = new Set();

  constructor() {
    this.ttsService = new TTSService();
    this.hapticsService = new HapticsService();
  }

  processMetrics(metrics: BiomechanicalMetrics): void {
    const now = Date.now();
    const warnings = this.analyzeMetrics(metrics);
    
    // בדיקה אם יש אזהרות חדשות
    const newWarnings = warnings.filter(w => !this.lastWarnings.has(w));
    
    if (newWarnings.length > 0 && now - this.lastFeedbackTime > this.feedbackCooldown) {
      this.provideFeedback(newWarnings[0], metrics);
      this.lastFeedbackTime = now;
    }
    
    this.lastWarnings = new Set(warnings);
  }

  private analyzeMetrics(metrics: BiomechanicalMetrics): string[] {
    const warnings: string[] = [];

    // בדיקת זוית זרוע
    if (metrics.forearmAngle < 70) {
      warnings.push('low_angle');
    } else if (metrics.forearmAngle > 110) {
      warnings.push('high_angle');
    }

    // בדיקת יציבות
    if (metrics.stabilityIndex < 40) {
      warnings.push('low_stability');
    }

    // בדיקת רעד
    if (metrics.tremor > 60) {
      warnings.push('high_tremor');
    }

    // בדיקת יציבות עמידה
    if (metrics.postureStability < 50) {
      warnings.push('poor_posture');
    }

    return warnings;
  }

  private async provideFeedback(warning: string, metrics: BiomechanicalMetrics): Promise<void> {
    const messages = {
      'low_angle': `זוית זרוע נמוכה - ${metrics.forearmAngle.toFixed(0)} מעלות. הרם את המרפק`,
      'high_angle': `זוית זרוע גבוהה - ${metrics.forearmAngle.toFixed(0)} מעלות. הנמך את המרפק`,
      'low_stability': `יציבות נמוכה - ${metrics.stabilityIndex.toFixed(0)} אחוז. נסה להירגע`,
      'high_tremor': 'רעד גבוה זוהה. נשום עמוק והירגע',
      'poor_posture': 'עמידה לא יציבה. בדוק את המיקום',
    };

    const message = messages[warning as keyof typeof messages];
    if (message) {
      // פידבק קולי
      await this.ttsService.speak(message, 'medium');
      
      // פידבק מישוש
      const hapticPattern = this.getHapticPattern(warning);
      await this.hapticsService.trigger(hapticPattern);
    }
  }

  private getHapticPattern(warning: string): 'single' | 'double' | 'triple' | 'warning' {
    switch (warning) {
      case 'low_angle':
      case 'high_angle':
        return 'double';
      case 'low_stability':
      case 'poor_posture':
        return 'triple';
      case 'high_tremor':
        return 'warning';
      default:
        return 'single';
    }
  }

  // פידבק חיובי לביצועים טובים
  async providePositiveFeedback(metrics: BiomechanicalMetrics): Promise<void> {
    const now = Date.now();
    
    if (now - this.lastFeedbackTime < this.feedbackCooldown * 2) return;

    if (metrics.stabilityIndex > 85 && 
        metrics.forearmAngle >= 80 && 
        metrics.forearmAngle <= 100) {
      
      await this.ttsService.speak('מצוין! יציבות וזוית מושלמות', 'low');
      await this.hapticsService.trigger('success');
      this.lastFeedbackTime = now;
    }
  }

  // הגדרת רגישות פידבק
  setSensitivity(level: 'low' | 'medium' | 'high'): void {
    const cooldowns = {
      'low': 5000,    // 5 שניות
      'medium': 3000, // 3 שניות  
      'high': 1500,   // 1.5 שניות
    };
    
    this.feedbackCooldown = cooldowns[level];
  }

  // הפעלה/כיבוי של סוגי פידבק
  setFeedbackEnabled(tts: boolean, haptics: boolean): void {
    this.ttsService.setEnabled(tts);
    this.hapticsService.setEnabled(haptics);
  }

  // איפוס מצב
  reset(): void {
    this.lastFeedbackTime = 0;
    this.lastWarnings.clear();
  }
}
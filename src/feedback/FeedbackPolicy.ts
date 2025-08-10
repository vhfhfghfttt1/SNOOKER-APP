import { FeedbackData, StrokeData } from '../domain/types';
import { HebrewTextGenerator } from './HebrewText';
import { TTSService } from './TTS';
import { HapticsService } from './Haptics';

export class FeedbackPolicy {
  private ttsService: TTSService;
  private hapticsService: HapticsService;
  private lastFeedbackTime = 0;
  private feedbackHistory: FeedbackData[] = [];
  private readonly maxHistorySize = 10;

  constructor() {
    this.ttsService = new TTSService();
    this.hapticsService = new HapticsService();
  }

  async provideFeedback(strokeData: StrokeData): Promise<void> {
    const feedback = this.generateFeedback(strokeData);
    
    // Check cooldown: max 1 message per 1.5-2 seconds
    if (!this.shouldProvideFeedback(feedback)) {
      return;
    }
    
    // Add to feedback history
    this.feedbackHistory.push(feedback);
    if (this.feedbackHistory.length > this.maxHistorySize) {
      this.feedbackHistory.shift();
    }
    
    this.lastFeedbackTime = Date.now();
    
    // Multi-modal feedback: TTS + Haptics
    await Promise.all([
      this.ttsService.speak(feedback.message, feedback.priority),
      this.hapticsService.triggerForScore(strokeData.overallScore),
    ]);
  }

  private generateFeedback(strokeData: StrokeData): FeedbackData {
    const { overallScore, flags, spinType, features } = strokeData;
    
    // Generate contextual Hebrew message
    const message = HebrewTextGenerator.generateFeedback(
      flags, 
      overallScore, 
      spinType, 
      features
    );
    
    // Determine feedback type, priority, and haptic pattern
    let type: 'success' | 'warning' | 'error' = 'success';
    let priority: 'low' | 'medium' | 'high' = 'medium';
    let haptic: 'light' | 'medium' | 'heavy' = 'medium';
    
    if (overallScore >= 85) {
      type = 'success';
      priority = 'medium';
      haptic = 'light';
    } else if (overallScore >= 70) {
      type = 'success';
      priority = 'low';
      haptic = 'light';
    } else if (overallScore >= 50) {
      type = 'warning';
      priority = 'medium';
      haptic = 'medium';
    } else {
      type = 'error';
      priority = 'high';
      haptic = 'heavy';
    }
    
    // High priority for critical alignment issues
    if (flags.includes('alignment_deviation') || flags.includes('poor_linearity')) {
      priority = 'high';
    }
    
    // Add drill suggestion for poor performance
    let drill: string | undefined;
    if (flags.length > 0 && overallScore < 60) {
      drill = HebrewTextGenerator.generateDrillSuggestion(flags);
    }
    
    return {
      message,
      type,
      haptic,
      priority,
      drill,
    };
  }

  private shouldProvideFeedback(feedback: FeedbackData): boolean {
    const now = Date.now();
    
    // High priority: minimum 1 second cooldown
    if (feedback.priority === 'high') {
      return now - this.lastFeedbackTime >= 1000;
    }
    
    // Normal cooldown: 1.5 seconds
    if (now - this.lastFeedbackTime < 1500) {
      return false;
    }
    
    // Avoid repetitive messages
    const recentMessages = this.feedbackHistory
      .slice(-3)
      .map(f => f.message);
    
    if (recentMessages.includes(feedback.message)) {
      return false;
    }
    
    return true;
  }

  async provideSessionSummary(
    totalStrokes: number, 
    averageScore: number, 
    improvement: number,
    topFlags: string[]
  ): Promise<void> {
    let summaryMessage = `סיום סשן: ${totalStrokes} מכות, ציון ממוצע ${averageScore.toFixed(1)}`;
    
    if (improvement > 5) {
      summaryMessage += `. שיפור מעולה של ${improvement.toFixed(1)} אחוז`;
    } else if (improvement > 0) {
      summaryMessage += `. שיפור קל של ${improvement.toFixed(1)} אחוז`;
    }
    
    if (topFlags.length > 0) {
      const flagDescriptions = {
        alignment_deviation: 'יישור',
        excessive_twist: 'יציבות פרק',
        short_follow_through: 'המשכיות',
        poor_linearity: 'קו ישר',
        unstable_stroke: 'יציבות כללית',
      };
      
      const mainIssue = flagDescriptions[topFlags[0] as keyof typeof flagDescriptions];
      if (mainIssue) {
        summaryMessage += `. התמקד ב${mainIssue} בסשן הבא`;
      }
    }
    
    await this.ttsService.speak(summaryMessage, 'high');
  }

  async provideCalibrationFeedback(success: boolean, heading?: number): Promise<void> {
    if (success) {
      const message = heading 
        ? `כיול הושלם בהצלחה. קו בסיס נקבע ל-${heading.toFixed(1)} מעלות`
        : 'כיול הושלם בהצלחה';
      await this.ttsService.speak(message, 'high');
      await this.hapticsService.trigger('success');
    } else {
      await this.ttsService.speak('כיול נכשל - נסה שוב', 'high');
      await this.hapticsService.trigger('error');
    }
  }

  async provideConnectionFeedback(connected: boolean, deviceName?: string): Promise<void> {
    if (connected) {
      const message = deviceName 
        ? `מחובר ל-${deviceName} בהצלחה`
        : 'חיבור BLE הושלם בהצלחה';
      await this.ttsService.speak(message, 'high');
      await this.hapticsService.trigger('success');
    } else {
      await this.ttsService.speak('חיבור BLE נותק', 'high');
      await this.hapticsService.trigger('warning');
    }
  }

  updateSettings(settings: {
    ttsEnabled: boolean;
    ttsVolume: number;
    hapticsEnabled: boolean;
    hapticsIntensity: 'light' | 'medium' | 'heavy';
    language: 'he' | 'en';
  }): void {
    this.ttsService.setEnabled(settings.ttsEnabled);
    this.ttsService.setVolume(settings.ttsVolume);
    this.ttsService.setLanguage(settings.language);
    
    this.hapticsService.setEnabled(settings.hapticsEnabled);
    this.hapticsService.setIntensity(settings.hapticsIntensity);
  }

  getFeedbackHistory(): FeedbackData[] {
    return [...this.feedbackHistory];
  }

  clearHistory(): void {
    this.feedbackHistory = [];
  }
}
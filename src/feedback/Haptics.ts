import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

export type HapticIntensity = 'light' | 'medium' | 'heavy';
export type HapticPattern = 'single' | 'double' | 'triple' | 'pulse' | 'success' | 'warning' | 'error';

export class HapticsService {
  private isEnabled = true;
  private intensity: HapticIntensity = 'medium';
  private lastHapticTime = 0;
  private readonly cooldownMs = 100;

  setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
  }

  setIntensity(intensity: HapticIntensity): void {
    this.intensity = intensity;
  }

  async trigger(pattern: HapticPattern = 'single'): Promise<void> {
    if (!this.isEnabled || Platform.OS === 'web') return;
    
    const now = Date.now();
    if (now - this.lastHapticTime < this.cooldownMs) return;
    
    this.lastHapticTime = now;
    
    try {
      await this.executePattern(pattern);
    } catch (error) {
      console.warn('Haptics error:', error);
    }
  }

  private async executePattern(pattern: HapticPattern): Promise<void> {
    const impactStyle = this.getImpactStyle();
    
    switch (pattern) {
      case 'single':
        await Haptics.impactAsync(impactStyle);
        break;
        
      case 'double':
        await Haptics.impactAsync(impactStyle);
        await this.delay(100);
        await Haptics.impactAsync(impactStyle);
        break;
        
      case 'triple':
        for (let i = 0; i < 3; i++) {
          await Haptics.impactAsync(impactStyle);
          if (i < 2) await this.delay(80);
        }
        break;
        
      case 'pulse':
        for (let i = 0; i < 5; i++) {
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          await this.delay(50);
        }
        break;
        
      case 'success':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
        
      case 'warning':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        break;
        
      case 'error':
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        break;
    }
  }

  private getImpactStyle(): Haptics.ImpactFeedbackStyle {
    switch (this.intensity) {
      case 'light':
        return Haptics.ImpactFeedbackStyle.Light;
      case 'heavy':
        return Haptics.ImpactFeedbackStyle.Heavy;
      default:
        return Haptics.ImpactFeedbackStyle.Medium;
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async triggerForScore(score: number): Promise<void> {
    if (score >= 85) {
      await this.trigger('success');
    } else if (score >= 70) {
      await this.trigger('single');
    } else if (score >= 50) {
      await this.trigger('warning');
    } else {
      await this.trigger('error');
    }
  }

  async triggerForFlags(flags: string[]): Promise<void> {
    if (flags.length === 0) {
      await this.trigger('success');
    } else if (flags.length === 1) {
      await this.trigger('single');
    } else if (flags.length === 2) {
      await this.trigger('double');
    } else {
      await this.trigger('triple');
    }
  }

  async triggerCustomPattern(delays: number[]): Promise<void> {
    if (!this.isEnabled || Platform.OS === 'web') return;
    
    const impactStyle = this.getImpactStyle();
    
    for (let i = 0; i < delays.length; i++) {
      await Haptics.impactAsync(impactStyle);
      if (i < delays.length - 1) {
        await this.delay(delays[i]);
      }
    }
  }

  static isAvailable(): boolean {
    return Platform.OS !== 'web';
  }

  async testHaptics(): Promise<void> {
    if (!this.isEnabled) return;
    
    // Test sequence: light -> medium -> heavy
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await this.delay(300);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await this.delay(300);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  }
}
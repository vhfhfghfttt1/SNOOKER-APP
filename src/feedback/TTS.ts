import * as Speech from 'expo-speech';
import { FEEDBACK_CONFIG } from '../domain/constants';

export class TTSService {
  private isEnabled = true;
  private volume = 0.8;
  private language = 'he-IL';
  private feedbackQueue: string[] = [];
  private isPlaying = false;
  private lastFeedbackTime = 0;

  setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
    if (!enabled) {
      this.stopAll();
    }
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
  }

  setLanguage(language: 'he' | 'en'): void {
    this.language = language === 'he' ? 'he-IL' : 'en-US';
  }

  async speak(message: string, priority: 'low' | 'medium' | 'high' = 'medium'): Promise<void> {
    if (!this.isEnabled || !message.trim()) return;
    
    const now = Date.now();
    if (now - this.lastFeedbackTime < FEEDBACK_CONFIG.COOLDOWN_MS) {
      // Add to queue if high priority
      if (priority === 'high' && this.feedbackQueue.length < FEEDBACK_CONFIG.MAX_QUEUE_SIZE) {
        this.feedbackQueue.unshift(message);
      }
      return;
    }
    
    this.lastFeedbackTime = now;
    
    try {
      // Stop current speech if high priority
      if (priority === 'high' && this.isPlaying) {
        await this.stopAll();
      }
      
      await this.speakMessage(message);
      
      // Process queue
      this.processQueue();
      
    } catch (error) {
      console.warn('TTS Error:', error);
    }
  }

  private async speakMessage(message: string): Promise<void> {
    this.isPlaying = true;
    
    // Get available voices
    const voices = await Speech.getAvailableVoicesAsync();
    const hebrewVoice = voices.find(voice => 
      voice.language.startsWith('he') || 
      voice.language.includes('Hebrew') ||
      voice.language.includes('עברית')
    );
    
    const options: Speech.SpeechOptions = {
      language: this.language,
      pitch: FEEDBACK_CONFIG.TTS_PITCH,
      rate: FEEDBACK_CONFIG.TTS_RATE,
      volume: this.volume,
      voice: hebrewVoice?.identifier,
      onStart: () => {
        this.isPlaying = true;
      },
      onDone: () => {
        this.isPlaying = false;
        this.processQueue();
      },
      onStopped: () => {
        this.isPlaying = false;
      },
      onError: (error) => {
        console.warn('TTS playback error:', error);
        this.isPlaying = false;
        this.processQueue();
      },
    };
    
    await Speech.speak(message, options);
  }

  private processQueue(): void {
    if (this.isPlaying || this.feedbackQueue.length === 0) return;
    
    const nextMessage = this.feedbackQueue.shift();
    if (nextMessage) {
      setTimeout(() => {
        this.speakMessage(nextMessage);
      }, 500); // Small delay between messages
    }
  }

  async stopAll(): Promise<void> {
    try {
      await Speech.stop();
      this.isPlaying = false;
      this.feedbackQueue = [];
    } catch (error) {
      console.warn('Error stopping TTS:', error);
    }
  }

  isSpeaking(): boolean {
    return this.isPlaying;
  }

  getQueueLength(): number {
    return this.feedbackQueue.length;
  }

  clearQueue(): void {
    this.feedbackQueue = [];
  }

  async testVoice(): Promise<void> {
    await this.speak('בדיקת מערכת קולית - מאמן סנוקר מוכן לעבודה', 'high');
  }

  static async getAvailableHebrewVoices(): Promise<Speech.Voice[]> {
    try {
      const voices = await Speech.getAvailableVoicesAsync();
      return voices.filter(voice => 
        voice.language.startsWith('he') || 
        voice.language.includes('Hebrew') ||
        voice.language.includes('עברית')
      );
    } catch (error) {
      console.warn('Error getting voices:', error);
      return [];
    }
  }

  static formatNumberForSpeech(num: number): string {
    // Format numbers for better Hebrew pronunciation
    if (num === 0) return 'אפס';
    if (num === 1) return 'אחד';
    if (num === 2) return 'שניים';
    if (num === 3) return 'שלושה';
    if (num === 4) return 'ארבעה';
    if (num === 5) return 'חמישה';
    if (num === 6) return 'שישה';
    if (num === 7) return 'שבעה';
    if (num === 8) return 'שמונה';
    if (num === 9) return 'תשעה';
    if (num === 10) return 'עשרה';
    
    // For larger numbers, use standard formatting
    return num.toString();
  }
}
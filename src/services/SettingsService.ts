import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppSettings } from '../domain/types';

const SETTINGS_KEY = 'snooker_settings';

export class SettingsService {
  static async getSettings(): Promise<AppSettings> {
    try {
      const stored = await AsyncStorage.getItem(SETTINGS_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
      
      // Return default settings
      return {
        ttsEnabled: true,
        ttsVolume: 0.8,
        ttsLanguage: 'he',
        hapticsEnabled: true,
        hapticsIntensity: 'medium',
        feedbackFrequency: 1.5,
        sampleRate: 75,
        sensitivity: 0.7,
        bleMode: false,
        keepScreenOn: true,
        exportFormat: 'csv',
      };
    } catch (error) {
      console.error('Error loading settings:', error);
      throw new Error('נכשל בטעינת הגדרות');
    }
  }

  static async saveSetting<K extends keyof AppSettings>(
    key: K, 
    value: AppSettings[K]
  ): Promise<void> {
    try {
      const currentSettings = await this.getSettings();
      const updatedSettings = { ...currentSettings, [key]: value };
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(updatedSettings));
    } catch (error) {
      console.error('Error saving setting:', error);
      throw new Error('נכשל בשמירת הגדרה');
    }
  }

  static async resetSettings(): Promise<void> {
    try {
      await AsyncStorage.removeItem(SETTINGS_KEY);
    } catch (error) {
      console.error('Error resetting settings:', error);
      throw new Error('נכשל באיפוס הגדרות');
    }
  }
}
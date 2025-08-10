import { CalibrationData, BiomechanicalProfile } from '../domain/types';
import AsyncStorage from '@react-native-async-storage/async-storage';

const CALIBRATION_KEY = 'snooker_calibration_data';

export class CalibrationService {
  static async getCalibrationData(): Promise<CalibrationData> {
    try {
      const stored = await AsyncStorage.getItem(CALIBRATION_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
      
      // Return default calibration data
      return {
        baselineHeading: 0,
        deviceOrientation: 'portrait',
        lastCalibration: null,
        biomechanicalProfile: {
          height: 175,
          armLength: 65,
          dominantHand: 'right',
          experienceLevel: 'intermediate',
        },
      };
    } catch (error) {
      console.error('Error loading calibration data:', error);
      throw new Error('נכשל בטעינת נתוני כיול');
    }
  }

  static async performCalibration(currentHeading: number): Promise<{ baselineHeading: number }> {
    try {
      const existingData = await this.getCalibrationData();
      
      const calibrationData: CalibrationData = {
        ...existingData,
        baselineHeading: currentHeading,
        lastCalibration: Date.now(),
      };
      
      await AsyncStorage.setItem(CALIBRATION_KEY, JSON.stringify(calibrationData));
      
      return { baselineHeading: currentHeading };
    } catch (error) {
      console.error('Error performing calibration:', error);
      throw new Error('נכשל בביצוע כיול');
    }
  }

  static async resetCalibration(): Promise<void> {
    try {
      await AsyncStorage.removeItem(CALIBRATION_KEY);
    } catch (error) {
      console.error('Error resetting calibration:', error);
      throw new Error('נכשל באיפוס כיול');
    }
  }

  static async updateBiomechanicalProfile(profile: BiomechanicalProfile): Promise<void> {
    try {
      const existingData = await this.getCalibrationData();
      
      const updatedData: CalibrationData = {
        ...existingData,
        biomechanicalProfile: profile,
      };
      
      await AsyncStorage.setItem(CALIBRATION_KEY, JSON.stringify(updatedData));
    } catch (error) {
      console.error('Error updating biomechanical profile:', error);
      throw new Error('נכשל בעדכון פרופיל ביומכני');
    }
  }

  static async isCalibrated(): Promise<boolean> {
    try {
      const data = await this.getCalibrationData();
      return data.lastCalibration !== null;
    } catch (error) {
      return false;
    }
  }

  static async getCalibrationAge(): Promise<number | null> {
    try {
      const data = await this.getCalibrationData();
      if (data.lastCalibration) {
        return Date.now() - data.lastCalibration;
      }
      return null;
    } catch (error) {
      return null;
    }
  }
}
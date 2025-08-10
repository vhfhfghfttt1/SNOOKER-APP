import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Volume2, Vibrate, Bluetooth, Database, User, Download } from 'lucide-react-native';
import Slider from '@react-native-community/slider';

import { SettingsService } from '../services/SettingsService';
import { TTSService } from '../feedback/TTS';
import { HapticsService } from '../feedback/Haptics';
import { DataExporter } from '../storage/export';
import { AppSettings } from '../domain/types';
import { theme, createStyles } from '../theme/theme';

export default function SettingsScreen() {
  const [settings, setSettings] = useState<AppSettings>({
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
  });

  const ttsService = new TTSService();
  const hapticsService = new HapticsService();
  const dataExporter = new DataExporter();

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const savedSettings = await SettingsService.getSettings();
      setSettings(savedSettings);
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  const updateSetting = async <K extends keyof AppSettings>(
    key: K, 
    value: AppSettings[K]
  ) => {
    try {
      const newSettings = { ...settings, [key]: value };
      setSettings(newSettings);
      await SettingsService.saveSetting(key, value);
    } catch (error) {
      console.error('Error saving setting:', error);
    }
  };

  const testTTS = async () => {
    ttsService.setEnabled(settings.ttsEnabled);
    ttsService.setVolume(settings.ttsVolume);
    ttsService.setLanguage(settings.ttsLanguage);
    await ttsService.testVoice();
  };

  const testHaptics = async () => {
    hapticsService.setEnabled(settings.hapticsEnabled);
    hapticsService.setIntensity(settings.hapticsIntensity);
    await hapticsService.testHaptics();
  };

  const exportAllData = async () => {
    try {
      const success = await dataExporter.exportSessions(settings.exportFormat);
      if (success) {
        Alert.alert('הצלחה', 'הנתונים יוצאו בהצלחה');
      } else {
        Alert.alert('שגיאה', 'נכשל בייצוא הנתונים');
      }
    } catch (error) {
      Alert.alert('שגיאה', 'נכשל בייצוא הנתונים');
    }
  };

  const resetAllSettings = () => {
    Alert.alert(
      'איפוס הגדרות',
      'האם אתה בטוח שברצונך לאפס את כל ההגדרות?',
      [
        { text: 'ביטול', style: 'cancel' },
        {
          text: 'איפוס',
          style: 'destructive',
          onPress: async () => {
            await SettingsService.resetSettings();
            await loadSettings();
          },
        },
      ]
    );
  };

  const SettingRow = ({ 
    icon: Icon, 
    title, 
    subtitle, 
    children 
  }: { 
    icon: any, 
    title: string, 
    subtitle?: string, 
    children: React.ReactNode 
  }) => (
    <View style={styles.settingRow}>
      <View style={styles.settingIcon}>
        <Icon size={24} color={theme.colors.primary} strokeWidth={2} />
      </View>
      <View style={styles.settingContent}>
        <Text style={styles.settingTitle}>{title}</Text>
        {subtitle && <Text style={styles.settingSubtitle}>{subtitle}</Text>}
      </View>
      <View style={styles.settingControl}>
        {children}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={theme.colors.gradients.settings}
        style={createStyles.header('settings')}>
        <Text style={styles.title}>הגדרות</Text>
        <Text style={styles.subtitle}>התאמה אישית של המערכת</Text>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Audio Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>הגדרות שמע</Text>
          
          <SettingRow
            icon={Volume2}
            title="פידבק קולי"
            subtitle="הפעלת הודעות קוליות בזמן אמת">
            <Switch
              value={settings.ttsEnabled}
              onValueChange={(value) => updateSetting('ttsEnabled', value)}
              trackColor={{ false: '#E2E8F0', true: theme.colors.primary }}
              thumbColor={settings.ttsEnabled ? '#FFFFFF' : '#94A3B8'}
            />
          </SettingRow>

          {settings.ttsEnabled && (
            <>
              <View style={styles.sliderContainer}>
                <Text style={styles.sliderLabel}>
                  עוצמת קול: {Math.round(settings.ttsVolume * 100)}%
                
                </Text>
                <Slider
                  style={styles.slider}
                  minimumValue={0}
                  maximumValue={1}
                  value={settings.ttsVolume}
                  onValueChange={(value) => updateSetting('ttsVolume', value)}
                  minimumTrackTintColor={theme.colors.primary}
                  maximumTrackTintColor="#E2E8F0"
                  thumbStyle={{ backgroundColor: theme.colors.primary }}
                />
              </View>
              
              <TouchableOpacity style={styles.testButton} onPress={testTTS}>
                <Text style={styles.testButtonText}>בדוק קול</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Haptics Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>הגדרות רטט</Text>
          
          <SettingRow
            icon={Vibrate}
            title="פידבק מישוש"
            subtitle="רטט למשוב מיידי">
            <Switch
              value={settings.hapticsEnabled}
              onValueChange={(value) => updateSetting('hapticsEnabled', value)}
              trackColor={{ false: '#E2E8F0', true: theme.colors.primary }}
              thumbColor={settings.hapticsEnabled ? '#FFFFFF' : '#94A3B8'}
            />
          </SettingRow>

          {settings.hapticsEnabled && (
            <>
              <View style={styles.intensityContainer}>
                <Text style={styles.sliderLabel}>עוצמת רטט</Text>
                <View style={styles.intensityButtons}>
                  {(['light', 'medium', 'heavy'] as const).map((intensity) => (
                    <TouchableOpacity
                      key={intensity}
                      style={[
                        styles.intensityButton,
                        settings.hapticsIntensity === intensity && styles.intensityButtonActive,
                      ]}
                      onPress={() => updateSetting('hapticsIntensity', intensity)}>
                      <Text
                        style={[
                          styles.intensityButtonText,
                          settings.hapticsIntensity === intensity && styles.intensityButtonTextActive,
                        ]}>
                        {intensity === 'light' ? 'קל' : intensity === 'medium' ? 'בינוני' : 'חזק'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              
              <TouchableOpacity style={styles.testButton} onPress={testHaptics}>
                <Text style={styles.testButtonText}>בדוק רטט</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Performance Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>הגדרות ביצועים</Text>
          
          <View style={styles.sliderContainer}>
            <Text style={styles.sliderLabel}>תדירות דגימה: {settings.sampleRate}Hz</Text>
            <View style={styles.rateButtons}>
              {([50, 75, 100] as const).map((rate) => (
                <TouchableOpacity
                  key={rate}
                  style={[
                    styles.rateButton,
                    settings.sampleRate === rate && styles.rateButtonActive,
                  ]}
                  onPress={() => updateSetting('sampleRate', rate)}>
                  <Text
                    style={[
                      styles.rateButtonText,
                      settings.sampleRate === rate && styles.rateButtonTextActive,
                    ]}>
                    {rate}Hz
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.sliderContainer}>
            <Text style={styles.sliderLabel}>
              רגישות זיהוי: {Math.round(settings.sensitivity * 100)}%
            </Text>
            <Slider
              style={styles.slider}
              minimumValue={0.3}
              maximumValue={1.0}
              step={0.1}
              value={settings.sensitivity}
              onValueChange={(value) => updateSetting('sensitivity', value)}
              minimumTrackTintColor={theme.colors.warning}
              maximumTrackTintColor="#E2E8F0"
            />
          </View>
        </View>

        {/* Data Management */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>ניהול נתונים</Text>
          
          <SettingRow
            icon={Download}
            title="פורמט ייצוא"
            subtitle="בחר פורמט לייצוא נתונים">
            <View style={styles.exportFormatButtons}>
              {(['csv', 'json', 'both'] as const).map((format) => (
                <TouchableOpacity
                  key={format}
                  style={[
                    styles.formatButton,
                    settings.exportFormat === format && styles.formatButtonActive,
                  ]}
                  onPress={() => updateSetting('exportFormat', format)}>
                  <Text
                    style={[
                      styles.formatButtonText,
                      settings.exportFormat === format && styles.formatButtonTextActive,
                    ]}>
                    {format.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </SettingRow>
          
          <TouchableOpacity style={styles.exportAllButton} onPress={exportAllData}>
            <Database size={20} color="#FFFFFF" strokeWidth={2} />
            <Text style={styles.exportAllButtonText}>ייצא את כל הנתונים</Text>
          </TouchableOpacity>
        </View>

        {/* Advanced Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>הגדרות מתקדמות</Text>
          
          <SettingRow
            icon={Bluetooth}
            title="מצב BLE"
            subtitle="חיבור לשעון Wear OS (דורש Dev Build)">
            <Switch
              value={settings.bleMode}
              onValueChange={(value) => updateSetting('bleMode', value)}
              trackColor={{ false: '#E2E8F0', true: theme.colors.primary }}
              thumbColor={settings.bleMode ? '#FFFFFF' : '#94A3B8'}
            />
          </SettingRow>

          <TouchableOpacity style={styles.resetButton} onPress={resetAllSettings}>
            <Text style={styles.resetButtonText}>איפוס כל ההגדרות</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  title: {
    ...createStyles.text('xxxl', 'bold', '#FFFFFF'),
    textAlign: 'center',
    marginBottom: 4,
  },
  subtitle: {
    ...createStyles.text('md', 'regular', '#E2E8F0'),
    textAlign: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: theme.spacing.lg,
  },
  section: {
    marginTop: theme.spacing.xl,
  },
  sectionTitle: {
    ...createStyles.text('lg', 'bold'),
    marginBottom: theme.spacing.md,
  },
  settingRow: {
    backgroundColor: '#FFFFFF',
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
    ...theme.shadows.sm,
  },
  settingIcon: {
    marginLeft: theme.spacing.md,
  },
  settingContent: {
    flex: 1,
    marginRight: theme.spacing.md,
  },
  settingTitle: {
    ...createStyles.text('md', 'semibold'),
  },
  settingSubtitle: {
    ...createStyles.text('sm', 'regular', theme.colors.textSecondary),
    marginTop: 2,
  },
  settingControl: {
    alignItems: 'center',
  },
  sliderContainer: {
    ...createStyles.card('sm'),
    marginBottom: theme.spacing.sm,
  },
  sliderLabel: {
    ...createStyles.text('md', 'semibold'),
    marginBottom: theme.spacing.md,
  },
  slider: {
    width: '100%',
    height: 40,
  },
  intensityContainer: {
    ...createStyles.card('sm'),
    marginBottom: theme.spacing.sm,
  },
  intensityButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: theme.spacing.md,
  },
  intensityButton: {
    flex: 1,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.sm,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 4,
    alignItems: 'center',
  },
  intensityButtonActive: {
    backgroundColor: theme.colors.primary,
  },
  intensityButtonText: {
    ...createStyles.text('sm', 'semibold', '#64748B'),
  },
  intensityButtonTextActive: {
    color: '#FFFFFF',
  },
  rateButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: theme.spacing.md,
  },
  rateButton: {
    flex: 1,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.sm,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 4,
    alignItems: 'center',
  },
  rateButtonActive: {
    backgroundColor: theme.colors.secondary,
  },
  rateButtonText: {
    ...createStyles.text('sm', 'semibold', '#64748B'),
  },
  rateButtonTextActive: {
    color: '#FFFFFF',
  },
  exportFormatButtons: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  formatButton: {
    paddingVertical: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.borderRadius.sm,
    backgroundColor: '#F1F5F9',
    minWidth: 50,
    alignItems: 'center',
  },
  formatButtonActive: {
    backgroundColor: theme.colors.primary,
  },
  formatButtonText: {
    ...createStyles.text('xs', 'semibold', '#64748B'),
  },
  formatButtonTextActive: {
    color: '#FFFFFF',
  },
  testButton: {
    backgroundColor: theme.colors.secondary,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.sm,
    alignItems: 'center',
    marginTop: theme.spacing.sm,
  },
  testButtonText: {
    ...createStyles.text('sm', 'semibold', '#FFFFFF'),
  },
  exportAllButton: {
    ...createStyles.button('primary'),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: theme.spacing.md,
  },
  exportAllButtonText: {
    ...createStyles.text('md', 'semibold', '#FFFFFF'),
    marginRight: theme.spacing.sm,
  },
  resetButton: {
    backgroundColor: '#FEF2F2',
    borderWidth: 2,
    borderColor: '#FECACA',
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
    marginTop: theme.spacing.lg,
  },
  resetButtonText: {
    ...createStyles.text('md', 'semibold', theme.colors.error),
  },
});
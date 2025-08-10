import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Target, RotateCcw, CircleCheck as CheckCircle, CircleAlert as AlertCircle, Compass } from 'lucide-react-native';

import { CalibrationService } from '../services/CalibrationService';
import { usePhoneSensors } from '../sensors/usePhoneSensors';
import { CalibrationData } from '../domain/types';
import { theme, createStyles } from '../theme/theme';
import { TimeUtils } from '../utils/time';

export default function CalibrationScreen() {
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [calibrationStep, setCalibrationStep] = useState(0);
  const [calibrationData, setCalibrationData] = useState<CalibrationData>({
    baselineHeading: 0,
    deviceOrientation: 'portrait',
    lastCalibration: null,
    biomechanicalProfile: {
      height: 175,
      armLength: 65,
      dominantHand: 'right',
      experienceLevel: 'intermediate',
    },
  });
  const [currentHeading, setCurrentHeading] = useState(0);
  const [headingStability, setHeadingStability] = useState(0);

  const phoneSensors = usePhoneSensors();
  const compassAnimation = new Animated.Value(0);

  const calibrationSteps = [
    {
      title: 'הכנה לכיול',
      description: 'החזק את הטלפון במצב אנכי, פונה לכיוון השולחן',
      icon: Target,
      instruction: 'ודא שהטלפון יציב ואנכי',
    },
    {
      title: 'מיקום המקל',
      description: 'החזק את המקל במצב אישור, מקביל לשולחן',
      icon: Target,
      instruction: 'המקל צריך להיות ישר ויציב',
    },
    {
      title: 'קביעת קו בסיס',
      description: 'כוון את המקל ישר לכיוון הכדור הלבן',
      icon: CheckCircle,
      instruction: 'לחץ "כייל" כאשר המקל מכוון בדיוק',
    },
  ];

  useEffect(() => {
    loadCalibrationData();
    startHeadingUpdates();
    
    return () => {
      phoneSensors.stop();
    };
  }, []);

  useEffect(() => {
    if (phoneSensors.sensorData) {
      updateHeading(phoneSensors.sensorData);
    }
  }, [phoneSensors.sensorData]);

  const loadCalibrationData = async () => {
    try {
      const data = await CalibrationService.getCalibrationData();
      setCalibrationData(data);
    } catch (error) {
      console.error('Error loading calibration data:', error);
    }
  };

  const startHeadingUpdates = async () => {
    try {
      await phoneSensors.start(50); // Lower rate for calibration
    } catch (error) {
      console.error('Error starting sensors for calibration:', error);
    }
  };

  const updateHeading = (sensorData: any) => {
    // Calculate heading from magnetometer
    const heading = Math.atan2(sensorData.magnetometer.y, sensorData.magnetometer.x) * (180 / Math.PI);
    const normalizedHeading = (heading + 360) % 360;
    
    setCurrentHeading(normalizedHeading);
    
    // Calculate stability (how much the heading is changing)
    const headingChange = Math.abs(normalizedHeading - currentHeading);
    const stability = Math.max(0, 100 - headingChange * 10);
    setHeadingStability(stability);
    
    // Animate compass
    Animated.timing(compassAnimation, {
      toValue: normalizedHeading,
      duration: 100,
      useNativeDriver: true,
    }).start();
  };

  const startCalibration = () => {
    setIsCalibrating(true);
    setCalibrationStep(0);
  };

  const nextStep = () => {
    if (calibrationStep < calibrationSteps.length - 1) {
      setCalibrationStep(calibrationStep + 1);
    }
  };

  const performCalibration = async () => {
    try {
      setIsCalibrating(true);
      
      // Check heading stability
      if (headingStability < 80) {
        Alert.alert(
          'כיול נכשל',
          'המכשיר לא יציב מספיק. החזק יציב למשך 3 שניות ונסה שוב.',
          [{ text: 'אישור' }]
        );
        return;
      }
      
      // Perform calibration
      const result = await CalibrationService.performCalibration(currentHeading);
      
      const newCalibrationData = {
        ...calibrationData,
        baselineHeading: result.baselineHeading,
        lastCalibration: Date.now(),
      };
      
      setCalibrationData(newCalibrationData);
      setIsCalibrating(false);
      setCalibrationStep(0);
      
      Alert.alert(
        'כיול הושלם בהצלחה',
        `קו הבסיס נקבע ל-${result.baselineHeading.toFixed(1)}°\n\nהמערכת מוכנה לאימון מדויק.`,
        [{ text: 'מעולה', style: 'default' }]
      );
      
    } catch (error) {
      setIsCalibrating(false);
      Alert.alert(
        'שגיאה בכיול',
        'נכשל בביצוע הכיול. בדוק שהחיישנים פועלים ונסה שוב.',
        [{ text: 'נסה שוב' }]
      );
    }
  };

  const resetCalibration = () => {
    Alert.alert(
      'איפוס כיול',
      'האם אתה בטוח שברצונך לאפס את הכיול? יהיה צורך לבצע כיול מחדש.',
      [
        { text: 'ביטול', style: 'cancel' },
        {
          text: 'איפוס',
          style: 'destructive',
          onPress: async () => {
            await CalibrationService.resetCalibration();
            setCalibrationData({
              baselineHeading: 0,
              deviceOrientation: 'portrait',
              lastCalibration: null,
              biomechanicalProfile: calibrationData.biomechanicalProfile,
            });
          },
        },
      ]
    );
  };

  const isCalibrated = calibrationData.lastCalibration !== null;

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={theme.colors.gradients.calibration}
        style={createStyles.header('calibration')}>
        <Text style={styles.title}>כיול מערכת</Text>
        <Text style={styles.subtitle}>הגדרת קו בסיס לאנליזה מדויקת</Text>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Calibration Status */}
        <View style={styles.statusContainer}>
          <View style={[styles.statusCard, isCalibrated && styles.statusCardCalibrated]}>
            {isCalibrated ? (
              <CheckCircle size={32} color={theme.colors.success} strokeWidth={2.5} />
            ) : (
              <AlertCircle size={32} color={theme.colors.error} strokeWidth={2.5} />
            )}
            <Text style={[styles.statusText, isCalibrated && styles.statusTextCalibrated]}>
              {isCalibrated ? 'המערכת מכוילת' : 'נדרש כיול'}
            </Text>
            {isCalibrated && (
              <Text style={styles.lastCalibration}>
                כיול אחרון: {TimeUtils.formatRelativeTime(calibrationData.lastCalibration!)}
              </Text>
            )}
          </View>
        </View>

        {/* Compass Display */}
        <View style={styles.compassContainer}>
          <Text style={styles.compassLabel}>כיוון נוכחי</Text>
          
          <View style={styles.compassWrapper}>
            <Animated.View
              style={[
                styles.compass,
                {
                  transform: [{
                    rotate: compassAnimation.interpolate({
                      inputRange: [0, 360],
                      outputRange: ['0deg', '360deg'],
                    })
                  }]
                }
              ]}>
              <Compass size={48} color={theme.colors.primary} strokeWidth={2} />
            </Animated.View>
          </View>
          
          <Text style={styles.headingValue}>{currentHeading.toFixed(1)}°</Text>
          
          {isCalibrated && (
            <Text style={styles.baselineValue}>
              קו בסיס: {calibrationData.baselineHeading.toFixed(1)}°
            </Text>
          )}
          
          <View style={styles.stabilityIndicator}>
            <Text style={styles.stabilityLabel}>יציבות:</Text>
            <View style={styles.stabilityBar}>
              <View 
                style={[
                  styles.stabilityFill,
                  { 
                    width: `${headingStability}%`,
                    backgroundColor: headingStability > 80 ? theme.colors.success : 
                                   headingStability > 60 ? theme.colors.warning : 
                                   theme.colors.error,
                  }
                ]} 
              />
            </View>
            <Text style={styles.stabilityValue}>{headingStability.toFixed(0)}%</Text>
          </View>
        </View>

        {/* Calibration Steps */}
        {isCalibrating && (
          <View style={styles.calibrationContainer}>
            <Text style={styles.sectionTitle}>שלבי כיול</Text>
            {calibrationSteps.map((step, index) => {
              const StepIcon = step.icon;
              const isCurrentStep = index === calibrationStep;
              const isCompleted = index < calibrationStep;

              return (
                <View
                  key={index}
                  style={[
                    styles.stepCard,
                    isCurrentStep && styles.stepCardActive,
                    isCompleted && styles.stepCardCompleted,
                  ]}>
                  <StepIcon
                    size={24}
                    color={
                      isCompleted ? theme.colors.success : 
                      isCurrentStep ? theme.colors.primary : 
                      '#94A3B8'
                    }
                    strokeWidth={2.5}
                  />
                  <View style={styles.stepContent}>
                    <Text style={[styles.stepTitle, isCurrentStep && styles.stepTitleActive]}>
                      {step.title}
                    </Text>
                    <Text style={styles.stepDescription}>{step.description}</Text>
                    <Text style={styles.stepInstruction}>{step.instruction}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.actionsContainer}>
          {!isCalibrating ? (
            <TouchableOpacity style={styles.calibrateButton} onPress={startCalibration}>
              <Target size={24} color="#FFFFFF" strokeWidth={2.5} />
              <Text style={styles.calibrateButtonText}>
                {isCalibrated ? 'כייל מחדש' : 'התחל כיול'}
              </Text>
            </TouchableOpacity>
          ) : calibrationStep === calibrationSteps.length - 1 ? (
            <TouchableOpacity 
              style={[
                styles.performButton,
                headingStability < 80 && styles.performButtonDisabled
              ]} 
              onPress={performCalibration}
              disabled={headingStability < 80}>
              <CheckCircle size={24} color="#FFFFFF" strokeWidth={2.5} />
              <Text style={styles.performButtonText}>
                {headingStability >= 80 ? 'בצע כיול' : 'המתן ליציבות'}
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.nextButton} onPress={nextStep}>
              <Text style={styles.nextButtonText}>הבא</Text>
            </TouchableOpacity>
          )}

          {isCalibrated && !isCalibrating && (
            <TouchableOpacity style={styles.resetButton} onPress={resetCalibration}>
              <RotateCcw size={20} color={theme.colors.error} strokeWidth={2} />
              <Text style={styles.resetButtonText}>איפוס כיול</Text>
            </TouchableOpacity>
          )}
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
  statusContainer: {
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.xl,
  },
  statusCard: {
    ...createStyles.card('lg'),
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FEE2E2',
  },
  statusCardCalibrated: {
    borderColor: '#D1FAE5',
  },
  statusText: {
    ...createStyles.text('lg', 'bold', theme.colors.error),
    marginTop: theme.spacing.sm,
  },
  statusTextCalibrated: {
    color: theme.colors.success,
  },
  lastCalibration: {
    ...createStyles.text('sm', 'regular', theme.colors.textSecondary),
    marginTop: theme.spacing.xs,
  },
  compassContainer: {
    ...createStyles.card('lg'),
    alignItems: 'center',
    marginBottom: theme.spacing.xl,
  },
  compassLabel: {
    ...createStyles.text('md', 'semibold', theme.colors.textSecondary),
    marginBottom: theme.spacing.md,
  },
  compassWrapper: {
    width: 100,
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.md,
  },
  compass: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  headingValue: {
    ...createStyles.text('display', 'bold', theme.colors.text),
    marginBottom: theme.spacing.sm,
  },
  baselineValue: {
    ...createStyles.text('md', 'semibold', theme.colors.primary),
    marginBottom: theme.spacing.md,
  },
  stabilityIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    gap: theme.spacing.sm,
  },
  stabilityLabel: {
    ...createStyles.text('sm', 'semibold', theme.colors.textSecondary),
  },
  stabilityBar: {
    flex: 1,
    height: 8,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  stabilityFill: {
    height: '100%',
    borderRadius: 4,
  },
  stabilityValue: {
    ...createStyles.text('sm', 'semibold', theme.colors.text),
    minWidth: 40,
  },
  calibrationContainer: {
    marginBottom: theme.spacing.xl,
  },
  sectionTitle: {
    ...createStyles.text('lg', 'bold'),
    marginBottom: theme.spacing.md,
  },
  stepCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.lg,
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.md,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  stepCardActive: {
    borderColor: theme.colors.primary,
    backgroundColor: '#FAF5FF',
  },
  stepCardCompleted: {
    borderColor: theme.colors.success,
    backgroundColor: '#F0FDF4',
  },
  stepContent: {
    flex: 1,
    marginRight: theme.spacing.md,
  },
  stepTitle: {
    ...createStyles.text('md', 'bold'),
    marginBottom: theme.spacing.xs,
  },
  stepTitleActive: {
    color: theme.colors.primary,
  },
  stepDescription: {
    ...createStyles.text('sm', 'regular', theme.colors.textSecondary),
    marginBottom: theme.spacing.xs,
  },
  stepInstruction: {
    ...createStyles.text('xs', 'regular', theme.colors.primary),
    fontStyle: 'italic',
  },
  actionsContainer: {
    alignItems: 'center',
    marginBottom: theme.spacing.xxl,
  },
  calibrateButton: {
    ...createStyles.button('primary'),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 200,
    ...theme.shadows.lg,
  },
  calibrateButtonText: {
    ...createStyles.text('lg', 'bold', '#FFFFFF'),
    marginRight: theme.spacing.sm,
  },
  performButton: {
    backgroundColor: theme.colors.success,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.lg,
    paddingHorizontal: theme.spacing.xl,
    borderRadius: theme.borderRadius.lg,
    minWidth: 200,
    ...theme.shadows.lg,
  },
  performButtonDisabled: {
    backgroundColor: '#94A3B8',
  },
  performButtonText: {
    ...createStyles.text('lg', 'bold', '#FFFFFF'),
    marginRight: theme.spacing.sm,
  },
  nextButton: {
    backgroundColor: theme.colors.secondary,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.borderRadius.md,
    minWidth: 120,
  },
  nextButtonText: {
    ...createStyles.text('md', 'semibold', '#FFFFFF'),
    textAlign: 'center',
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.borderRadius.md,
    backgroundColor: '#FEF2F2',
    borderWidth: 2,
    borderColor: '#FECACA',
    marginTop: theme.spacing.lg,
  },
  resetButtonText: {
    ...createStyles.text('md', 'semibold', theme.colors.error),
    marginRight: theme.spacing.sm,
  },
});
import React, { useState } from 'react';
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { Bluetooth, BluetoothConnected } from 'lucide-react-native';
import { useTheme } from '../hooks/useTheme';

interface BleConnectionButtonProps {
  connected: boolean;
  connecting: boolean;
  onConnect: () => Promise<void>;
  onDisconnect: () => Promise<void>;
  deviceName?: string;
}

export function BleConnectionButton({ 
  connected, 
  connecting, 
  onConnect, 
  onDisconnect,
  deviceName 
}: BleConnectionButtonProps) {
  const theme = useTheme();
  const [isProcessing, setIsProcessing] = useState(false);

  const handlePress = async () => {
    if (isProcessing) return;
    
    setIsProcessing(true);
    try {
      if (connected) {
        await onDisconnect();
      } else {
        await onConnect();
      }
    } catch (error) {
      Alert.alert(
        'שגיאת חיבור',
        connected ? 'נכשל בניתוק מהשעון' : 'נכשל בחיבור לשעון'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const getButtonText = () => {
    if (connecting || isProcessing) return 'מתחבר...';
    if (connected) return deviceName ? `נתק מ-${deviceName}` : 'נתק שעון';
    return 'חבר שעון';
  };

  const getButtonColor = () => {
    if (connected) return theme.colors.success;
    return theme.colors.primary;
  };

  const styles = StyleSheet.create({
    button: {
      backgroundColor: getButtonColor(),
      borderRadius: theme.radii.md,
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      elevation: theme.elevation.card,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      minHeight: 48,
      opacity: (connecting || isProcessing) ? 0.7 : 1,
    },
    text: {
      ...theme.typography.body,
      fontFamily: theme.fontFamily.primary,
      color: theme.colors.onPrimary,
      fontWeight: '700',
      marginLeft: theme.spacing.sm,
      textAlign: 'center',
    },
  });

  return (
    <TouchableOpacity
      style={styles.button}
      onPress={handlePress}
      disabled={connecting || isProcessing}
      activeOpacity={0.8}
    >
      {(connecting || isProcessing) ? (
        <ActivityIndicator size="small" color={theme.colors.onPrimary} />
      ) : connected ? (
        <BluetoothConnected size={20} color={theme.colors.onPrimary} strokeWidth={2} />
      ) : (
        <Bluetooth size={20} color={theme.colors.onPrimary} strokeWidth={2} />
      )}
      <Text style={styles.text}>{getButtonText()}</Text>
    </TouchableOpacity>
  );
}
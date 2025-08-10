import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Bluetooth, Smartphone, Wifi, WifiOff } from 'lucide-react-native';
import { theme, createStyles } from '../theme/theme';

interface ConnectionStatusProps {
  mode: 'phone' | 'ble';
  connectionStatus: {
    connected: boolean;
    deviceName: string;
    signalStrength: number;
  };
  onConnect: () => void;
  sampleRate: number;
}

export function ConnectionStatus({ 
  mode, 
  connectionStatus, 
  onConnect, 
  sampleRate 
}: ConnectionStatusProps) {
  const getStatusColor = () => {
    if (mode === 'phone') return theme.colors.success;
    return connectionStatus.connected ? theme.colors.success : theme.colors.error;
  };

  const getStatusText = () => {
    if (mode === 'phone') {
      return `חיישני טלפון פעילים - ${sampleRate}Hz`;
    }
    
    if (connectionStatus.connected) {
      return `מחובר ל-${connectionStatus.deviceName || 'שעון'} - ${sampleRate}Hz`;
    }
    
    return 'לא מחובר לשעון';
  };

  const getStatusIcon = () => {
    if (mode === 'phone') {
      return <Smartphone size={20} color={getStatusColor()} strokeWidth={2} />;
    }
    
    if (connectionStatus.connected) {
      return <Wifi size={20} color={getStatusColor()} strokeWidth={2} />;
    }
    
    return <WifiOff size={20} color={getStatusColor()} strokeWidth={2} />;
  };

  return (
    <View style={styles.container}>
      <View style={styles.statusRow}>
        {getStatusIcon()}
        <Text style={[styles.statusText, { color: getStatusColor() }]}>
          {getStatusText()}
        </Text>
      </View>
      
      {mode === 'ble' && !connectionStatus.connected && (
        <TouchableOpacity style={styles.connectButton} onPress={onConnect}>
          <Bluetooth size={16} color="#FFFFFF" strokeWidth={2} />
          <Text style={styles.connectButtonText}>התחבר לשעון</Text>
        </TouchableOpacity>
      )}
      
      {mode === 'ble' && connectionStatus.connected && (
        <View style={styles.signalStrength}>
          <Text style={styles.signalLabel}>עוצמת אות:</Text>
          <View style={styles.signalBars}>
            {[1, 2, 3, 4].map(bar => (
              <View
                key={bar}
                style={[
                  styles.signalBar,
                  {
                    backgroundColor: bar <= connectionStatus.signalStrength 
                      ? theme.colors.success 
                      : '#E2E8F0',
                    height: bar * 3 + 6,
                  }
                ]}
              />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...createStyles.card('sm'),
    marginBottom: theme.spacing.lg,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  statusText: {
    ...createStyles.text('md', 'semibold'),
    marginRight: theme.spacing.sm,
    flex: 1,
  },
  connectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.sm,
    marginTop: theme.spacing.sm,
  },
  connectButtonText: {
    ...createStyles.text('sm', 'semibold', '#FFFFFF'),
    marginRight: theme.spacing.xs,
  },
  signalStrength: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  signalLabel: {
    ...createStyles.text('sm', 'regular', theme.colors.textSecondary),
  },
  signalBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
  },
  signalBar: {
    width: 4,
    borderRadius: 2,
  },
});
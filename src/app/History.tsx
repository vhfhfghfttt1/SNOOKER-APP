import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { TrendingUp, Zap, Target, Activity } from 'lucide-react-native';

// Import new design system components
import { AppHeader } from '../components/AppHeader';
import { SegmentedTabs } from '../components/SegmentedTabs';
import { ChartCard } from '../components/ChartCard';
import { SessionListItem } from '../components/SessionListItem';
import { EmptyState } from '../components/EmptyState';
import { ExportButton } from '../components/ExportButton';
import { useTheme } from '../hooks/useTheme';

// Existing imports
import { DatabaseManager } from '../storage/db';
import { DataExporter } from '../storage/export';
import { TrendsAnalyzer } from '../processing/Trends';
import { Session, StrokeData, TrendData } from '../domain/types';
import { TimeUtils } from '../utils/time';

export default function HistoryScreen() {
  const theme = useTheme();
  
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selectedPeriodIndex, setSelectedPeriodIndex] = useState(0); // week
  const [trendData, setTrendData] = useState<TrendData[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const periods: ('week' | 'month' | 'all')[] = ['week', 'month', 'all'];
  const periodLabels = ['שבוע', 'חודש', 'הכל'];
  const selectedPeriod = periods[selectedPeriodIndex];

  const database = DatabaseManager.getInstance();
  const dataExporter = new DataExporter();
  const trendsAnalyzer = new TrendsAnalyzer();

  useEffect(() => {
    loadHistoryData();
  }, [selectedPeriodIndex]);

  const loadHistoryData = async () => {
    try {
      setIsRefreshing(true);
      
      // Load sessions
      const sessionsData = await database.getSessions(selectedPeriod, 50);
      setSessions(sessionsData);
      
      // Load stroke data for trends
      const timeRange = TimeUtils.createTimeRanges(
        selectedPeriod === 'week' ? 'week' : 
        selectedPeriod === 'month' ? 'month' : 'year'
      );
      
      const strokes = await database.getStrokesByDateRange(timeRange.start, timeRange.end);
      const trends = trendsAnalyzer.calculateTrends(strokes, selectedPeriod === 'week' ? 7 : 30);
      setTrendData(trends);
      
    } catch (error) {
      console.error('Error loading history:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const exportData = async () => {
    try {
      setIsExporting(true);
      const success = await dataExporter.exportSessions('csv');
      
      if (success) {
        // Success handled by ExportButton
      } else {
        Alert.alert('שגיאה', 'שגיאה במסד – נסה להתחיל אימון מחדש');
      }
    } catch (error) {
      Alert.alert('שגיאה', 'שגיאה במסד – נסה להתחיל אימון מחדש');
    } finally {
      setIsExporting(false);
    }
  };

  const formatSessionDuration = (session: Session): string => {
    if (!session.endTime) return 'פעיל';
    return TimeUtils.formatDurationHebrew(session.endTime - session.startTime);
  };

  const getSessionTrend = (session: Session, index: number): 'up' | 'down' | 'neutral' => {
    if (index === 0 || sessions.length < 2) return 'neutral';
    const prevSession = sessions[index - 1];
    if (session.averageScore > prevSession.averageScore + 2) return 'up';
    if (session.averageScore < prevSession.averageScore - 2) return 'down';
    return 'neutral';
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.surface,
    },
    content: {
      flex: 1,
      paddingHorizontal: theme.spacing.lg,
    },
    periodSelector: {
      marginTop: theme.spacing.lg,
      marginBottom: theme.spacing.lg,
    },
    exportButtonContainer: {
      marginBottom: theme.spacing.lg,
    },
    chartsContainer: {
      marginBottom: theme.spacing.lg,
    },
  });

  return (
    <View style={styles.container}>
      <AppHeader title="היסטוריה" />

      <ScrollView 
        style={styles.content} 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={loadHistoryData} />
        }>
        
        {/* Period Selection */}
        <View style={styles.periodSelector}>
          <SegmentedTabs
            options={periodLabels}
            selectedIndex={selectedPeriodIndex}
            onSelect={setSelectedPeriodIndex}
          />
        </View>

        {/* Export Button */}
        <View style={styles.exportButtonContainer}>
          <ExportButton 
            onPress={exportData}
            loading={isExporting}
          />
        </View>

        {/* Charts */}
        {trendData.length > 1 && (
          <View style={styles.chartsContainer}>
            <ChartCard
              title="מגמת ציונים"
              data={trendData.map(t => t.averageScore)}
              labels={trendData.map(t => t.date)}
              color={theme.colors.primary}
            />
          </View>
        )}

        {/* Sessions List */}
          {sessions.length === 0 ? (
            <EmptyState type="no_sessions" />
          ) : (
            sessions.map((session, index) => (
              <SessionListItem
                key={session.id}
                date={TimeUtils.formatDate(session.startTime)}
                duration={Math.round(TimeUtils.calculateSessionDuration(session.startTime, session.endTime) / (1000 * 60)).toString()}
                score={session.averageScore}
                strokes={session.totalStrokes}
                trend={getSessionTrend(session, index)}
                onPress={() => {/* Navigate to session details */}}
              />
            ))
          )}
      </ScrollView>
    </View>
  );
}
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Session, StrokeData } from '../domain/types';
import { DatabaseManager } from './db';

export class DataExporter {
  private db: DatabaseManager;

  constructor() {
    this.db = DatabaseManager.getInstance();
  }

  async exportSessions(format: 'csv' | 'json' | 'both' = 'csv'): Promise<boolean> {
    try {
      const data = await this.db.exportData();
      
      if (format === 'csv' || format === 'both') {
        await this.exportSessionsCSV(data.sessions);
      }
      
      if (format === 'json' || format === 'both') {
        await this.exportSessionsJSON(data);
      }
      
      return true;
    } catch (error) {
      console.error('Export failed:', error);
      return false;
    }
  }

  private async exportSessionsCSV(sessions: Session[]): Promise<void> {
    const csvHeader = 'תאריך,שעת התחלה,משך (דקות),מכות,ציון ממוצע,ציון הטוב ביותר,מצב,הערות\n';
    
    const csvRows = sessions.map(session => {
      const startDate = new Date(session.startTime);
      const date = startDate.toLocaleDateString('he-IL');
      const time = startDate.toLocaleTimeString('he-IL', { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
      
      const duration = session.endTime 
        ? Math.round((session.endTime - session.startTime) / (1000 * 60))
        : 0;
      
      const mode = session.mode === 'ble' ? 'שעון' : 'טלפון';
      
      return [
        date,
        time,
        duration.toString(),
        session.totalStrokes.toString(),
        session.averageScore.toFixed(2),
        session.bestScore.toFixed(2),
        mode,
        `"${session.notes.replace(/"/g, '""')}"`, // Escape quotes
      ].join(',');
    }).join('\n');
    
    const csvContent = csvHeader + csvRows;
    const fileName = `snooker_sessions_${this.getDateString()}.csv`;
    const fileUri = FileSystem.documentDirectory + fileName;
    
    await FileSystem.writeAsStringAsync(fileUri, csvContent, {
      encoding: FileSystem.EncodingType.UTF8,
    });
    
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(fileUri, {
        mimeType: 'text/csv',
        dialogTitle: 'ייצוא נתוני סשנים',
      });
    }
  }

  private async exportSessionsJSON(data: any): Promise<void> {
    const fileName = `snooker_complete_data_${this.getDateString()}.json`;
    const fileUri = FileSystem.documentDirectory + fileName;
    
    await FileSystem.writeAsStringAsync(fileUri, JSON.stringify(data, null, 2));
    
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(fileUri, {
        mimeType: 'application/json',
        dialogTitle: 'ייצוא נתונים מלא',
      });
    }
  }

  async exportDetailedSession(sessionId: number): Promise<boolean> {
    try {
      const strokes = await this.db.getSessionStrokes(sessionId);
      const sessionStats = await this.db.getSessionStatistics(sessionId);
      
      const detailedData = {
        sessionId,
        exportDate: new Date().toISOString(),
        statistics: sessionStats,
        strokes: strokes.map(stroke => ({
          timestamp: new Date(stroke.timestamp).toISOString(),
          score: stroke.overallScore,
          spinType: stroke.spinType,
          flags: stroke.flags,
          features: {
            'עוצמת שיא': stroke.features.peakAcceleration.toFixed(2),
            'משך Follow-through (ms)': stroke.features.followThroughDuration.toFixed(0),
            'ליניאריות (%)': stroke.features.cueActionLinearity.toFixed(1),
            'סיבוב פרק (°)': stroke.features.wristTwist.toFixed(1),
            'סטיית יישור (°)': stroke.features.cueAlignmentDeviation.toFixed(1),
            'לחץ אחיזה': stroke.features.gripPressureProxy.toFixed(1),
            'Jerk RMS': stroke.features.jerkRMS.toFixed(2),
            'אינדקס יציבות (%)': stroke.features.stabilityIndex.toFixed(1),
          },
        })),
      };
      
      const fileName = `snooker_session_${sessionId}_${this.getDateString()}.json`;
      const fileUri = FileSystem.documentDirectory + fileName;
      
      await FileSystem.writeAsStringAsync(fileUri, JSON.stringify(detailedData, null, 2));
      
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'application/json',
          dialogTitle: `ייצוא סשן ${sessionId}`,
        });
      }
      
      return true;
    } catch (error) {
      console.error('Detailed export failed:', error);
      return false;
    }
  }

  async exportStrokesCSV(strokes: StrokeData[]): Promise<boolean> {
    try {
      const csvHeader = 'זמן,ציון,ספין,עוצמה,Follow-through,ליניאריות,סיבוב פרק,סטיית יישור,יציבות,דגלים\n';
      
      const csvRows = strokes.map(stroke => {
        const time = new Date(stroke.timestamp).toLocaleString('he-IL');
        const flags = stroke.flags.join(';');
        
        return [
          `"${time}"`,
          stroke.overallScore.toFixed(1),
          stroke.spinType,
          stroke.features.peakAcceleration.toFixed(2),
          stroke.features.followThroughDuration.toFixed(0),
          stroke.features.cueActionLinearity.toFixed(1),
          stroke.features.wristTwist.toFixed(1),
          stroke.features.cueAlignmentDeviation.toFixed(1),
          stroke.features.stabilityIndex.toFixed(1),
          `"${flags}"`,
        ].join(',');
      }).join('\n');
      
      const csvContent = csvHeader + csvRows;
      const fileName = `snooker_strokes_${this.getDateString()}.csv`;
      const fileUri = FileSystem.documentDirectory + fileName;
      
      await FileSystem.writeAsStringAsync(fileUri, csvContent, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/csv',
          dialogTitle: 'ייצוא נתוני מכות',
        });
      }
      
      return true;
    } catch (error) {
      console.error('Strokes CSV export failed:', error);
      return false;
    }
  }

  private getDateString(): string {
    return new Date().toISOString().split('T')[0];
  }

  async getExportableFiles(): Promise<string[]> {
    try {
      const directory = FileSystem.documentDirectory;
      if (!directory) return [];
      
      const files = await FileSystem.readDirectoryAsync(directory);
      return files.filter(file => 
        file.endsWith('.csv') || 
        file.endsWith('.json')
      );
    } catch (error) {
      console.error('Error reading export directory:', error);
      return [];
    }
  }

  async deleteExportFile(fileName: string): Promise<boolean> {
    try {
      const fileUri = FileSystem.documentDirectory + fileName;
      await FileSystem.deleteAsync(fileUri);
      return true;
    } catch (error) {
      console.error('Error deleting export file:', error);
      return false;
    }
  }
}
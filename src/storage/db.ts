import * as SQLite from 'expo-sqlite';
import { Session, StrokeData, StrokeFeatures } from '../domain/types';

export class DatabaseManager {
  private static instance: DatabaseManager;
  private db: SQLite.SQLiteDatabase | null = null;

  static getInstance(): DatabaseManager {
    if (!DatabaseManager.instance) {
      DatabaseManager.instance = new DatabaseManager();
    }
    return DatabaseManager.instance;
  }

  async initialize(): Promise<void> {
    if (this.db) return;
    
    this.db = await SQLite.openDatabaseAsync('snooker_coach.db');
    
    await this.db.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      
      CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        start_time INTEGER NOT NULL,
        end_time INTEGER,
        total_strokes INTEGER DEFAULT 0,
        average_score REAL DEFAULT 0,
        best_score REAL DEFAULT 0,
        notes TEXT DEFAULT '',
        mode TEXT DEFAULT 'phone',
        created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
      );
      
      CREATE TABLE IF NOT EXISTS strokes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id INTEGER NOT NULL,
        timestamp INTEGER NOT NULL,
        overall_score REAL NOT NULL,
        spin_type TEXT NOT NULL,
        flags TEXT NOT NULL,
        
        -- Features
        peak_acceleration REAL NOT NULL,
        follow_through_duration REAL NOT NULL,
        cue_action_linearity REAL NOT NULL,
        wrist_twist REAL NOT NULL,
        cue_alignment_deviation REAL NOT NULL,
        grip_pressure_proxy REAL NOT NULL,
        jerk_rms REAL NOT NULL,
        stability_index REAL NOT NULL,
        
        -- Metadata
        confidence REAL DEFAULT 0,
        raw_data TEXT, -- JSON of raw sensor data (optional)
        
        FOREIGN KEY (session_id) REFERENCES sessions (id) ON DELETE CASCADE
      );
      
      CREATE TABLE IF NOT EXISTS calibration_data (
        id INTEGER PRIMARY KEY,
        baseline_heading REAL NOT NULL,
        device_orientation TEXT NOT NULL,
        biomechanical_profile TEXT NOT NULL, -- JSON
        last_calibration INTEGER NOT NULL,
        created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
      );
      
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
      );
      
      -- Indexes for performance
      CREATE INDEX IF NOT EXISTS idx_sessions_start_time ON sessions(start_time);
      CREATE INDEX IF NOT EXISTS idx_strokes_session_id ON strokes(session_id);
      CREATE INDEX IF NOT EXISTS idx_strokes_timestamp ON strokes(timestamp);
      CREATE INDEX IF NOT EXISTS idx_strokes_score ON strokes(overall_score);
    `);
  }

  async saveSession(session: Omit<Session, 'id'>): Promise<number> {
    if (!this.db) throw new Error('Database not initialized');
    
    const result = await this.db.runAsync(
      `INSERT INTO sessions (start_time, end_time, total_strokes, average_score, best_score, notes, mode) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        session.startTime,
        session.endTime,
        session.totalStrokes,
        session.averageScore,
        session.bestScore,
        session.notes,
        session.mode || 'phone',
      ]
    );
    
    return result.lastInsertRowId;
  }

  async updateSession(sessionId: number, updates: Partial<Session>): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');
    
    const setClause = Object.keys(updates)
      .filter(key => key !== 'id')
      .map(key => `${this.camelToSnake(key)} = ?`)
      .join(', ');
    
    const values = Object.entries(updates)
      .filter(([key]) => key !== 'id')
      .map(([_, value]) => value);
    
    await this.db.runAsync(
      `UPDATE sessions SET ${setClause} WHERE id = ?`,
      [...values, sessionId]
    );
  }

  async saveStroke(stroke: Omit<StrokeData, 'id'>): Promise<number> {
    if (!this.db) throw new Error('Database not initialized');
    
    const result = await this.db.runAsync(
      `INSERT INTO strokes (
        session_id, timestamp, overall_score, spin_type, flags,
        peak_acceleration, follow_through_duration, cue_action_linearity,
        wrist_twist, cue_alignment_deviation, grip_pressure_proxy,
        jerk_rms, stability_index, raw_data
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        stroke.sessionId,
        stroke.timestamp,
        stroke.overallScore,
        stroke.spinType,
        JSON.stringify(stroke.flags),
        stroke.features.peakAcceleration,
        stroke.features.followThroughDuration,
        stroke.features.cueActionLinearity,
        stroke.features.wristTwist,
        stroke.features.cueAlignmentDeviation,
        stroke.features.gripPressureProxy,
        stroke.features.jerkRMS,
        stroke.features.stabilityIndex,
        stroke.rawSensorData ? JSON.stringify(stroke.rawSensorData) : null,
      ]
    );
    
    return result.lastInsertRowId;
  }

  async getSessions(
    period: 'week' | 'month' | 'all' = 'all',
    limit?: number
  ): Promise<Session[]> {
    if (!this.db) throw new Error('Database not initialized');
    
    let whereClause = '';
    const params: any[] = [];
    
    if (period !== 'all') {
      const now = Date.now();
      const periodMs = period === 'week' ? 7 * 24 * 60 * 60 * 1000 : 30 * 24 * 60 * 60 * 1000;
      whereClause = 'WHERE start_time > ?';
      params.push(now - periodMs);
    }
    
    let limitClause = '';
    if (limit) {
      limitClause = `LIMIT ${limit}`;
    }
    
    const sessions = await this.db.getAllAsync(
      `SELECT * FROM sessions ${whereClause} ORDER BY start_time DESC ${limitClause}`,
      params
    ) as any[];
    
    return sessions.map(this.mapSessionFromDb);
  }

  async getSessionStrokes(sessionId: number): Promise<StrokeData[]> {
    if (!this.db) throw new Error('Database not initialized');
    
    const strokes = await this.db.getAllAsync(
      'SELECT * FROM strokes WHERE session_id = ? ORDER BY timestamp',
      [sessionId]
    ) as any[];
    
    return strokes.map(this.mapStrokeFromDb);
  }

  async getStrokesByDateRange(startDate: number, endDate: number): Promise<StrokeData[]> {
    if (!this.db) throw new Error('Database not initialized');
    
    const strokes = await this.db.getAllAsync(
      `SELECT s.*, sess.mode FROM strokes s 
       JOIN sessions sess ON s.session_id = sess.id 
       WHERE s.timestamp BETWEEN ? AND ? 
       ORDER BY s.timestamp`,
      [startDate, endDate]
    ) as any[];
    
    return strokes.map(this.mapStrokeFromDb);
  }

  async getRecentStrokes(count: number = 20): Promise<StrokeData[]> {
    if (!this.db) throw new Error('Database not initialized');
    
    const strokes = await this.db.getAllAsync(
      'SELECT * FROM strokes ORDER BY timestamp DESC LIMIT ?',
      [count]
    ) as any[];
    
    return strokes.map(this.mapStrokeFromDb);
  }

  async getSessionStatistics(sessionId: number): Promise<{
    totalStrokes: number;
    averageScore: number;
    bestScore: number;
    worstScore: number;
    improvementTrend: number;
    commonFlags: string[];
  }> {
    if (!this.db) throw new Error('Database not initialized');
    
    const stats = await this.db.getFirstAsync(
      `SELECT 
        COUNT(*) as total_strokes,
        AVG(overall_score) as average_score,
        MAX(overall_score) as best_score,
        MIN(overall_score) as worst_score
       FROM strokes WHERE session_id = ?`,
      [sessionId]
    ) as any;
    
    const strokes = await this.getSessionStrokes(sessionId);
    
    // Calculate improvement trend
    const scores = strokes.map(s => s.overallScore);
    const improvementTrend = this.calculateTrend(scores);
    
    // Find common flags
    const allFlags = strokes.flatMap(s => s.flags);
    const flagCounts = this.countFlags(allFlags);
    const commonFlags = Object.entries(flagCounts)
      .filter(([_, count]) => count >= Math.ceil(strokes.length * 0.3))
      .map(([flag, _]) => flag);
    
    return {
      totalStrokes: stats.total_strokes || 0,
      averageScore: stats.average_score || 0,
      bestScore: stats.best_score || 0,
      worstScore: stats.worst_score || 0,
      improvementTrend,
      commonFlags,
    };
  }

  private calculateTrend(scores: number[]): number {
    if (scores.length < 3) return 0;
    
    // Simple linear regression
    const n = scores.length;
    const x = Array.from({ length: n }, (_, i) => i);
    const y = scores;
    
    const sumX = x.reduce((sum, val) => sum + val, 0);
    const sumY = y.reduce((sum, val) => sum + val, 0);
    const sumXY = x.reduce((sum, val, i) => sum + val * y[i], 0);
    const sumXX = x.reduce((sum, val) => sum + val * val, 0);
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    
    return slope;
  }

  private countFlags(flags: string[]): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const flag of flags) {
      counts[flag] = (counts[flag] || 0) + 1;
    }
    return counts;
  }

  private mapSessionFromDb(row: any): Session {
    return {
      id: row.id,
      startTime: row.start_time,
      endTime: row.end_time,
      totalStrokes: row.total_strokes,
      averageScore: row.average_score,
      bestScore: row.best_score,
      notes: row.notes,
      mode: row.mode as 'phone' | 'ble',
    };
  }

  private mapStrokeFromDb(row: any): StrokeData {
    const features: StrokeFeatures = {
      peakAcceleration: row.peak_acceleration,
      followThroughDuration: row.follow_through_duration,
      cueActionLinearity: row.cue_action_linearity,
      wristTwist: row.wrist_twist,
      cueAlignmentDeviation: row.cue_alignment_deviation,
      gripPressureProxy: row.grip_pressure_proxy,
      jerkRMS: row.jerk_rms,
      stabilityIndex: row.stability_index,
    };
    
    return {
      id: row.id,
      sessionId: row.session_id,
      timestamp: row.timestamp,
      features,
      overallScore: row.overall_score,
      spinType: row.spin_type,
      flags: JSON.parse(row.flags || '[]'),
      rawSensorData: row.raw_data ? JSON.parse(row.raw_data) : undefined,
    };
  }

  private camelToSnake(str: string): string {
    return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
  }

  async clearAllData(): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');
    
    await this.db.execAsync(`
      DELETE FROM strokes;
      DELETE FROM sessions;
      DELETE FROM calibration_data;
      VACUUM;
    `);
  }

  async exportData(): Promise<{
    sessions: Session[];
    strokes: StrokeData[];
    metadata: any;
  }> {
    const sessions = await this.getSessions('all');
    const strokes = await this.getStrokesByDateRange(0, Date.now());
    
    return {
      sessions,
      strokes,
      metadata: {
        exportDate: new Date().toISOString(),
        totalSessions: sessions.length,
        totalStrokes: strokes.length,
        version: '1.0.0',
      },
    };
  }
}
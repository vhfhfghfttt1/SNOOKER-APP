import { StrokeData, TrendData } from '../domain/types';

export class TrendsAnalyzer {
  calculateTrends(strokes: StrokeData[], windowDays: number = 7): TrendData[] {
    if (strokes.length === 0) return [];
    
    // Group strokes by day
    const strokesByDay = this.groupStrokesByDay(strokes);
    
    // Calculate daily statistics
    const dailyStats = Object.entries(strokesByDay).map(([date, dayStrokes]) => {
      const scores = dayStrokes.map(s => s.overallScore);
      const averageScore = scores.reduce((sum, score) => sum + score, 0) / scores.length;
      const consistency = this.calculateConsistency(scores);
      
      return {
        date,
        averageScore,
        totalStrokes: dayStrokes.length,
        consistency,
        improvement: 0, // Will be calculated below
      };
    });
    
    // Calculate improvement trends
    return this.calculateImprovementTrends(dailyStats, windowDays);
  }

  private groupStrokesByDay(strokes: StrokeData[]): Record<string, StrokeData[]> {
    const groups: Record<string, StrokeData[]> = {};
    
    for (const stroke of strokes) {
      const date = new Date(stroke.timestamp).toISOString().split('T')[0];
      if (!groups[date]) {
        groups[date] = [];
      }
      groups[date].push(stroke);
    }
    
    return groups;
  }

  private calculateConsistency(scores: number[]): number {
    if (scores.length < 2) return 100;
    
    const mean = scores.reduce((sum, score) => sum + score, 0) / scores.length;
    const variance = scores.reduce((sum, score) => sum + (score - mean) ** 2, 0) / scores.length;
    const stdDev = Math.sqrt(variance);
    
    // Convert coefficient of variation to consistency percentage
    const cv = stdDev / (mean + 0.1);
    return Math.max(0, 100 - cv * 100);
  }

  private calculateImprovementTrends(dailyStats: TrendData[], windowDays: number): TrendData[] {
    const result = [...dailyStats];
    
    for (let i = 0; i < result.length; i++) {
      const windowStart = Math.max(0, i - windowDays + 1);
      const windowData = result.slice(windowStart, i + 1);
      
      if (windowData.length >= 2) {
        // Linear regression for improvement trend
        const improvement = this.calculateLinearTrend(
          windowData.map((d, idx) => ({ x: idx, y: d.averageScore }))
        );
        
        result[i].improvement = improvement;
      }
    }
    
    return result;
  }

  private calculateLinearTrend(points: { x: number; y: number }[]): number {
    if (points.length < 2) return 0;
    
    const n = points.length;
    const sumX = points.reduce((sum, p) => sum + p.x, 0);
    const sumY = points.reduce((sum, p) => sum + p.y, 0);
    const sumXY = points.reduce((sum, p) => sum + p.x * p.y, 0);
    const sumXX = points.reduce((sum, p) => sum + p.x * p.x, 0);
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    
    // Convert slope to percentage improvement per day
    return slope * 100 / (sumY / n);
  }

  calculateRollingStatistics(
    strokes: StrokeData[], 
    windowSize: number = 10
  ): {
    rollingMean: number[];
    rollingMedian: number[];
    rollingStd: number[];
  } {
    const scores = strokes.map(s => s.overallScore);
    const rollingMean: number[] = [];
    const rollingMedian: number[] = [];
    const rollingStd: number[] = [];
    
    for (let i = 0; i < scores.length; i++) {
      const windowStart = Math.max(0, i - windowSize + 1);
      const window = scores.slice(windowStart, i + 1);
      
      // Mean
      const mean = window.reduce((sum, score) => sum + score, 0) / window.length;
      rollingMean.push(mean);
      
      // Median
      const sorted = [...window].sort((a, b) => a - b);
      const median = sorted.length % 2 === 0
        ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
        : sorted[Math.floor(sorted.length / 2)];
      rollingMedian.push(median);
      
      // Standard deviation
      const variance = window.reduce((sum, score) => sum + (score - mean) ** 2, 0) / window.length;
      rollingStd.push(Math.sqrt(variance));
    }
    
    return { rollingMean, rollingMedian, rollingStd };
  }

  identifyWeaknesses(recentStrokes: StrokeData[]): string[] {
    if (recentStrokes.length < 5) return [];
    
    const weaknesses: string[] = [];
    
    // Analyze feature patterns
    const features = recentStrokes.map(s => s.features);
    
    // Check for consistent issues
    const consistentFlags = this.findConsistentFlags(recentStrokes);
    
    // Power analysis
    const avgPower = features.reduce((sum, f) => sum + f.peakAcceleration, 0) / features.length;
    if (avgPower < this.customThresholds.minPeakAcceleration * 1.2) {
      weaknesses.push('power_consistency');
    }
    
    // Stability analysis
    const avgStability = features.reduce((sum, f) => sum + f.stabilityIndex, 0) / features.length;
    if (avgStability < this.customThresholds.minStabilityIndex * 1.1) {
      weaknesses.push('stability_issues');
    }
    
    // Alignment analysis
    const avgAlignment = features.reduce((sum, f) => sum + f.cueAlignmentDeviation, 0) / features.length;
    if (avgAlignment > this.customThresholds.maxAlignmentDeviation * 0.8) {
      weaknesses.push('alignment_consistency');
    }
    
    return [...weaknesses, ...consistentFlags];
  }

  private findConsistentFlags(strokes: StrokeData[]): string[] {
    const flagCounts: Record<string, number> = {};
    
    for (const stroke of strokes) {
      for (const flag of stroke.flags) {
        flagCounts[flag] = (flagCounts[flag] || 0) + 1;
      }
    }
    
    // Return flags that appear in >50% of recent strokes
    const threshold = Math.ceil(strokes.length * 0.5);
    return Object.entries(flagCounts)
      .filter(([_, count]) => count >= threshold)
      .map(([flag, _]) => flag);
  }

  calculateProgressMetrics(strokes: StrokeData[]): {
    overallProgress: number;
    consistencyProgress: number;
    technicalProgress: number;
    confidenceLevel: number;
  } {
    if (strokes.length < 10) {
      return {
        overallProgress: 0,
        consistencyProgress: 0,
        technicalProgress: 0,
        confidenceLevel: 0,
      };
    }
    
    const scores = strokes.map(s => s.overallScore);
    const recent = scores.slice(-10);
    const earlier = scores.slice(-20, -10);
    
    // Overall progress
    const recentAvg = recent.reduce((sum, s) => sum + s, 0) / recent.length;
    const earlierAvg = earlier.length > 0 
      ? earlier.reduce((sum, s) => sum + s, 0) / earlier.length 
      : recentAvg;
    
    const overallProgress = ((recentAvg - earlierAvg) / earlierAvg) * 100;
    
    // Consistency progress
    const recentConsistency = this.calculateConsistency(recent);
    const earlierConsistency = earlier.length > 0 ? this.calculateConsistency(earlier) : recentConsistency;
    const consistencyProgress = recentConsistency - earlierConsistency;
    
    // Technical progress (based on flag reduction)
    const recentFlags = strokes.slice(-10).reduce((sum, s) => sum + s.flags.length, 0);
    const earlierFlags = strokes.slice(-20, -10).reduce((sum, s) => sum + s.flags.length, 0);
    const technicalProgress = earlierFlags > 0 ? ((earlierFlags - recentFlags) / earlierFlags) * 100 : 0;
    
    // Confidence level based on data quality
    const confidenceLevel = Math.min(100, (strokes.length / 50) * 100);
    
    return {
      overallProgress: Math.max(-50, Math.min(50, overallProgress)),
      consistencyProgress: Math.max(-50, Math.min(50, consistencyProgress)),
      technicalProgress: Math.max(-50, Math.min(50, technicalProgress)),
      confidenceLevel,
    };
  }
}
export class TimeUtils {
  static formatDuration(milliseconds: number): string {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}:${(minutes % 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
    } else if (minutes > 0) {
      return `${minutes}:${(seconds % 60).toString().padStart(2, '0')}`;
    } else {
      return `0:${seconds.toString().padStart(2, '0')}`;
    }
  }

  static formatDurationHebrew(milliseconds: number): string {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      const remainingMinutes = minutes % 60;
      return `${hours} שעות${remainingMinutes > 0 ? ` ו-${remainingMinutes} דקות` : ''}`;
    } else if (minutes > 0) {
      const remainingSeconds = seconds % 60;
      return `${minutes} דקות${remainingSeconds > 0 ? ` ו-${remainingSeconds} שניות` : ''}`;
    } else {
      return `${seconds} שניות`;
    }
  }

  static formatTime(timestamp: number): string {
    return new Date(timestamp).toLocaleTimeString('he-IL', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }

  static formatDate(timestamp: number): string {
    return new Date(timestamp).toLocaleDateString('he-IL', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  static formatDateTime(timestamp: number): string {
    return new Date(timestamp).toLocaleString('he-IL', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  static formatRelativeTime(timestamp: number): string {
    const now = Date.now();
    const diff = now - timestamp;
    
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (days > 0) {
      return `לפני ${days} ${days === 1 ? 'יום' : 'ימים'}`;
    } else if (hours > 0) {
      return `לפני ${hours} ${hours === 1 ? 'שעה' : 'שעות'}`;
    } else if (minutes > 0) {
      return `לפני ${minutes} ${minutes === 1 ? 'דקה' : 'דקות'}`;
    } else {
      return 'עכשיו';
    }
  }

  static getStartOfDay(timestamp: number): number {
    const date = new Date(timestamp);
    date.setHours(0, 0, 0, 0);
    return date.getTime();
  }

  static getEndOfDay(timestamp: number): number {
    const date = new Date(timestamp);
    date.setHours(23, 59, 59, 999);
    return date.getTime();
  }

  static getStartOfWeek(timestamp: number): number {
    const date = new Date(timestamp);
    const day = date.getDay();
    const diff = date.getDate() - day + (day === 0 ? -6 : 1); // Monday as first day
    const monday = new Date(date.setDate(diff));
    monday.setHours(0, 0, 0, 0);
    return monday.getTime();
  }

  static getStartOfMonth(timestamp: number): number {
    const date = new Date(timestamp);
    date.setDate(1);
    date.setHours(0, 0, 0, 0);
    return date.getTime();
  }

  static getDaysBetween(start: number, end: number): number {
    return Math.floor((end - start) / (24 * 60 * 60 * 1000));
  }

  static isToday(timestamp: number): boolean {
    const today = this.getStartOfDay(Date.now());
    const targetDay = this.getStartOfDay(timestamp);
    return today === targetDay;
  }

  static isThisWeek(timestamp: number): boolean {
    const weekStart = this.getStartOfWeek(Date.now());
    return timestamp >= weekStart;
  }

  static isThisMonth(timestamp: number): boolean {
    const monthStart = this.getStartOfMonth(Date.now());
    return timestamp >= monthStart;
  }

  static createTimeRanges(period: 'day' | 'week' | 'month' | 'year'): {
    start: number;
    end: number;
  } {
    const now = Date.now();
    const end = now;
    
    let start: number;
    
    switch (period) {
      case 'day':
        start = this.getStartOfDay(now);
        break;
      case 'week':
        start = this.getStartOfWeek(now);
        break;
      case 'month':
        start = this.getStartOfMonth(now);
        break;
      case 'year':
        const yearStart = new Date(new Date().getFullYear(), 0, 1);
        start = yearStart.getTime();
        break;
      default:
        start = now - 24 * 60 * 60 * 1000; // Default to last 24 hours
    }
    
    return { start, end };
  }

  static generateTimeLabels(
    startTime: number, 
    endTime: number, 
    intervals: number
  ): string[] {
    const labels: string[] = [];
    const step = (endTime - startTime) / (intervals - 1);
    
    for (let i = 0; i < intervals; i++) {
      const timestamp = startTime + i * step;
      labels.push(this.formatTime(timestamp));
    }
    
    return labels;
  }

  static calculateSessionDuration(startTime: number, endTime?: number): number {
    const end = endTime || Date.now();
    return Math.max(0, end - startTime);
  }

  static getTimeZoneOffset(): number {
    return new Date().getTimezoneOffset() * 60 * 1000;
  }

  static synchronizeTimestamp(localTimestamp: number, serverOffset: number): number {
    return localTimestamp + serverOffset;
  }
}
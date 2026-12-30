export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LOG_LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

export interface LoggerOptions {
  level?: LogLevel;
  enabled?: boolean;
}

export interface Logger {
  debug(message: string, context?: unknown): void;
  info(message: string, context?: unknown): void;
  warn(message: string, context?: unknown): void;
  error(message: string, context?: unknown): void;
  setLevel(level: LogLevel): void;
  getLevel(): LogLevel;
  setEnabled(enabled: boolean): void;
}

export function createLogger(namespace: string, options?: LoggerOptions): Logger {
  let currentLevel: LogLevel = options?.level ?? 'info';
  let isEnabled = options?.enabled ?? true;
  const prefix = `[${namespace}]`;

  const shouldLog = (level: LogLevel): boolean =>
    isEnabled && LOG_LEVEL_PRIORITY[level] >= LOG_LEVEL_PRIORITY[currentLevel];

  return {
    debug(message: string, context?: unknown): void {
      if (!shouldLog('debug')) return;
      if (context !== undefined) {
        console.debug(prefix, message, context);
      } else {
        console.debug(prefix, message);
      }
    },
    info(message: string, context?: unknown): void {
      if (!shouldLog('info')) return;
      if (context !== undefined) {
        console.info(prefix, message, context);
      } else {
        console.info(prefix, message);
      }
    },
    warn(message: string, context?: unknown): void {
      if (!shouldLog('warn')) return;
      if (context !== undefined) {
        console.warn(prefix, message, context);
      } else {
        console.warn(prefix, message);
      }
    },
    error(message: string, context?: unknown): void {
      if (!shouldLog('error')) return;
      if (context !== undefined) {
        console.error(prefix, message, context);
      } else {
        console.error(prefix, message);
      }
    },
    setLevel(level: LogLevel): void {
      currentLevel = level;
    },
    getLevel(): LogLevel {
      return currentLevel;
    },
    setEnabled(enabled: boolean): void {
      isEnabled = enabled;
    },
  };
}

export const logger: Logger = createLogger('SolaraBay');

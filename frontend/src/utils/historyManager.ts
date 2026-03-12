// History Manager - Time Machine functionality for DialFix
// Using expo-file-system legacy API for SDK 54 compatibility
import * as FileSystem from 'expo-file-system';

export interface ContactModification {
  contactId: string;
  contactName: string;
  oldNumber: string;
  newNumber: string;
}

export interface Session {
  id: string;
  date: string;
  country: string;
  countryCode: string;
  modificationsCount: number;
  modifications: ContactModification[];
}

const BACKUP_DIRECTORY = FileSystem.documentDirectory + 'dialfix_backups/';

// Ensure backup directory exists
export async function ensureBackupDirectory(): Promise<void> {
  try {
    const dirInfo = await FileSystem.getInfoAsync(BACKUP_DIRECTORY);
    if (!dirInfo.exists) {
      // Use the legacy API explicitly
      await (FileSystem as any).makeDirectoryAsync(BACKUP_DIRECTORY, { intermediates: true });
      console.log('[DialFix] Backup directory created');
    }
  } catch (error: any) {
    console.log('[DialFix] Creating backup directory on error...');
    try {
      await (FileSystem as any).makeDirectoryAsync(BACKUP_DIRECTORY, { intermediates: true });
    } catch (e) {
      console.error('[DialFix] Failed to create directory:', e);
    }
  }
}

// Generate unique session ID
export function generateSessionId(): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);
  return `session_${timestamp}_${random}`;
}

// Save a transformation session
export async function saveSession(session: Session): Promise<string> {
  await ensureBackupDirectory();
  const filename = `${session.id}.json`;
  const filepath = BACKUP_DIRECTORY + filename;
  
  await FileSystem.writeAsStringAsync(filepath, JSON.stringify(session, null, 2));
  console.log('[DialFix] Session saved:', filepath);
  return filepath;
}

// Load all sessions from backup directory
export async function loadAllSessions(): Promise<Session[]> {
  try {
    await ensureBackupDirectory();
    const files = await FileSystem.readDirectoryAsync(BACKUP_DIRECTORY);
    const sessions: Session[] = [];
    
    for (const file of files) {
      if (file.endsWith('.json')) {
        try {
          const content = await FileSystem.readAsStringAsync(BACKUP_DIRECTORY + file);
          const session = JSON.parse(content) as Session;
          sessions.push(session);
        } catch (e) {
          console.warn('[DialFix] Failed to parse session file:', file, e);
        }
      }
    }
    
    // Sort by date, most recent first
    sessions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    console.log(`[DialFix] Loaded ${sessions.length} sessions`);
    return sessions;
  } catch (error) {
    console.error('[DialFix] Error loading sessions:', error);
    return [];
  }
}

// Load a specific session by ID
export async function loadSession(sessionId: string): Promise<Session | null> {
  try {
    const filepath = BACKUP_DIRECTORY + `${sessionId}.json`;
    const info = await FileSystem.getInfoAsync(filepath);
    
    if (!info.exists) {
      return null;
    }
    
    const content = await FileSystem.readAsStringAsync(filepath);
    return JSON.parse(content) as Session;
  } catch (error) {
    console.error('[DialFix] Error loading session:', sessionId, error);
    return null;
  }
}

// Delete a session
export async function deleteSession(sessionId: string): Promise<boolean> {
  try {
    const filepath = BACKUP_DIRECTORY + `${sessionId}.json`;
    const info = await FileSystem.getInfoAsync(filepath);
    
    if (info.exists) {
      await FileSystem.deleteAsync(filepath);
    }
    return true;
  } catch (error) {
    console.error('[DialFix] Error deleting session:', sessionId, error);
    return false;
  }
}

// Delete all sessions
export async function clearAllSessions(): Promise<boolean> {
  try {
    const info = await FileSystem.getInfoAsync(BACKUP_DIRECTORY);
    if (info.exists) {
      await FileSystem.deleteAsync(BACKUP_DIRECTORY, { idempotent: true });
      await ensureBackupDirectory();
    }
    return true;
  } catch (error) {
    console.error('[DialFix] Error clearing sessions:', error);
    return false;
  }
}

// Format date for display based on locale
export function formatSessionDate(dateString: string, locale: string = 'fr'): string {
  const date = new Date(dateString);
  const localeMap: { [key: string]: string } = {
    fr: 'fr-FR',
    en: 'en-US',
    es: 'es-ES',
    ar: 'ar-SA',
    pt: 'pt-BR',
  };
  
  return date.toLocaleDateString(localeMap[locale] || 'fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// Batch Processor - iOS-safe contact update processor
import * as Contacts from 'expo-contacts';
import { ContactModification, Session, generateSessionId, saveSession } from './historyManager';
import { CountryData } from './dialEngine';

export interface BatchProgress {
  total: number;
  processed: number;
  successful: number;
  failed: number;
  currentContact?: string;
  isComplete: boolean;
  errorMessage?: string;
}

export interface ProcessableContact {
  id: string;
  name: string;
  phoneNumberId?: string;
  originalNumber: string;
  newNumber: string;
  selected: boolean;
}

const BATCH_SIZE = 10;
const BATCH_DELAY_MS = 150;

// Sleep utility
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Process contacts in batches with progress callback
export async function processContactsInBatches(
  contacts: ProcessableContact[],
  country: CountryData,
  onProgress: (progress: BatchProgress) => void
): Promise<Session> {
  const selectedContacts = contacts.filter(c => c.selected);
  const total = selectedContacts.length;
  const modifications: ContactModification[] = [];
  let successful = 0;
  let failed = 0;
  let lastError = '';
  
  console.log(`[DialFix] Starting transformation for ${total} contacts`);
  
  // Initial progress
  onProgress({
    total,
    processed: 0,
    successful: 0,
    failed: 0,
    isComplete: false
  });
  
  // Process in batches
  for (let i = 0; i < selectedContacts.length; i += BATCH_SIZE) {
    const batch = selectedContacts.slice(i, i + BATCH_SIZE);
    
    for (const contact of batch) {
      try {
        console.log(`[DialFix] Processing: ${contact.name} (ID: ${contact.id})`);
        console.log(`[DialFix] Original: ${contact.originalNumber} -> New: ${contact.newNumber}`);
        
        // Update progress with current contact
        onProgress({
          total,
          processed: successful + failed,
          successful,
          failed,
          currentContact: contact.name,
          isComplete: false
        });
        
        // Fetch the FULL contact with ALL fields we need
        const fullContact = await Contacts.getContactByIdAsync(contact.id);
        
        if (!fullContact) {
          console.log(`[DialFix] ERROR: Contact not found: ${contact.id}`);
          lastError = `Contact ${contact.name} not found`;
          failed++;
          continue;
        }
        
        console.log(`[DialFix] Contact found, phoneNumbers count: ${fullContact.phoneNumbers?.length || 0}`);
        
        if (!fullContact.phoneNumbers || fullContact.phoneNumbers.length === 0) {
          console.log(`[DialFix] ERROR: No phone numbers in contact`);
          lastError = `No phone numbers in ${contact.name}`;
          failed++;
          continue;
        }
        
        // Create updated phone numbers array - keep all numbers but modify the matching one
        let numberFound = false;
        const updatedPhoneNumbers: Contacts.PhoneNumber[] = fullContact.phoneNumbers.map(phone => {
          // Clean both numbers for comparison
          const cleanPhone = (phone.number || '').replace(/[\s\-\(\)\.]/g, '');
          const cleanOriginal = contact.originalNumber.replace(/[\s\-\(\)\.]/g, '');
          
          console.log(`[DialFix] Comparing: "${cleanPhone}" vs "${cleanOriginal}"`);
          
          // Match either exact or cleaned version
          if (phone.number === contact.originalNumber || cleanPhone === cleanOriginal) {
            console.log(`[DialFix] MATCH FOUND! Updating to: ${contact.newNumber}`);
            numberFound = true;
            return {
              ...phone,
              number: contact.newNumber
            };
          }
          return phone;
        });
        
        if (!numberFound) {
          console.log(`[DialFix] ERROR: Number not found in contact's phone list`);
          console.log(`[DialFix] Available numbers:`, fullContact.phoneNumbers.map(p => p.number));
          lastError = `Number ${contact.originalNumber} not found in ${contact.name}`;
          failed++;
          continue;
        }
        
        // Update the contact with the new phone numbers
        // IMPORTANT: We pass the full contact object with updated phoneNumbers
        const updatePayload = {
          id: fullContact.id,
          phoneNumbers: updatedPhoneNumbers
        };
        
        console.log(`[DialFix] Updating contact with payload:`, JSON.stringify(updatePayload, null, 2));
        
        try {
          const result = await Contacts.updateContactAsync(updatePayload as any);
          console.log(`[DialFix] Update SUCCESS! Result:`, result);
          
          // Record successful modification
          modifications.push({
            contactId: contact.id,
            contactName: contact.name,
            oldNumber: contact.originalNumber,
            newNumber: contact.newNumber
          });
          
          successful++;
        } catch (updateError: any) {
          console.log(`[DialFix] Update FAILED:`, updateError.message);
          lastError = updateError.message || 'Update failed';
          failed++;
        }
        
      } catch (error: any) {
        console.error('[DialFix] Error processing contact:', error);
        lastError = error.message || 'Unknown error';
        failed++;
      }
    }
    
    // Heartbeat pause between batches (iOS safety)
    if (i + BATCH_SIZE < selectedContacts.length) {
      await sleep(BATCH_DELAY_MS);
    }
  }
  
  console.log(`[DialFix] Transformation complete: ${successful} successful, ${failed} failed`);
  
  // Create session
  const session: Session = {
    id: generateSessionId(),
    date: new Date().toISOString(),
    country: country.name,
    countryCode: country.code,
    modificationsCount: modifications.length,
    modifications
  };
  
  // Save session to history
  if (modifications.length > 0) {
    try {
      await saveSession(session);
      console.log('[DialFix] Session saved successfully');
    } catch (e: any) {
      console.error('[DialFix] Failed to save session:', e.message);
    }
  }
  
  // Final progress
  onProgress({
    total,
    processed: total,
    successful,
    failed,
    isComplete: true,
    errorMessage: failed > 0 ? lastError : undefined
  });
  
  return session;
}

// Restore contacts from a session
export async function restoreFromSession(
  session: Session,
  onProgress: (progress: BatchProgress) => void
): Promise<{ successful: number; failed: number }> {
  const total = session.modifications.length;
  let successful = 0;
  let failed = 0;
  let lastError = '';
  
  console.log(`[DialFix] Starting restoration for ${total} contacts`);
  
  onProgress({
    total,
    processed: 0,
    successful: 0,
    failed: 0,
    isComplete: false
  });
  
  for (let i = 0; i < session.modifications.length; i += BATCH_SIZE) {
    const batch = session.modifications.slice(i, i + BATCH_SIZE);
    
    for (const mod of batch) {
      try {
        onProgress({
          total,
          processed: successful + failed,
          successful,
          failed,
          currentContact: mod.contactName,
          isComplete: false
        });
        
        const fullContact = await Contacts.getContactByIdAsync(mod.contactId);
        
        if (!fullContact || !fullContact.phoneNumbers) {
          lastError = `Contact ${mod.contactName} not found`;
          failed++;
          continue;
        }
        
        let numberFound = false;
        const updatedPhoneNumbers = fullContact.phoneNumbers.map(phone => {
          const cleanPhone = (phone.number || '').replace(/[\s\-\(\)\.]/g, '');
          const cleanNew = mod.newNumber.replace(/[\s\-\(\)\.]/g, '');
          
          if (phone.number === mod.newNumber || cleanPhone === cleanNew) {
            numberFound = true;
            return { ...phone, number: mod.oldNumber };
          }
          return phone;
        });
        
        if (!numberFound) {
          lastError = `Number not found in ${mod.contactName}`;
          failed++;
          continue;
        }
        
        await Contacts.updateContactAsync({
          id: fullContact.id,
          phoneNumbers: updatedPhoneNumbers
        } as any);
        
        successful++;
      } catch (error: any) {
        console.error('[DialFix] Restore error:', error);
        lastError = error.message || 'Unknown error';
        failed++;
      }
    }
    
    if (i + BATCH_SIZE < session.modifications.length) {
      await sleep(BATCH_DELAY_MS);
    }
  }
  
  onProgress({
    total,
    processed: total,
    successful,
    failed,
    isComplete: true,
    errorMessage: failed > 0 ? lastError : undefined
  });
  
  return { successful, failed };
}

// Manual backup function - saves current state without modifying contacts
export async function createManualBackup(
  contacts: ProcessableContact[],
  country: CountryData
): Promise<Session> {
  const session: Session = {
    id: generateSessionId(),
    date: new Date().toISOString(),
    country: country.name,
    countryCode: country.code,
    modificationsCount: contacts.length,
    modifications: contacts.map(c => ({
      contactId: c.id,
      contactName: c.name,
      oldNumber: c.originalNumber,
      newNumber: c.newNumber
    }))
  };
  
  await saveSession(session);
  console.log('[DialFix] Manual backup created');
  return session;
}

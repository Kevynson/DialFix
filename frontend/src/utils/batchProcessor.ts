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
        // Update progress with current contact
        onProgress({
          total,
          processed: successful + failed,
          successful,
          failed,
          currentContact: contact.name,
          isComplete: false
        });
        
        // Fetch the full contact to update
        const fullContact = await Contacts.getContactByIdAsync(contact.id);
        
        if (fullContact && fullContact.phoneNumbers) {
          // Find and update the specific phone number
          const updatedPhoneNumbers = fullContact.phoneNumbers.map(phone => {
            if (phone.number === contact.originalNumber || 
                phone.number?.replace(/[^\d+]/g, '') === contact.originalNumber.replace(/[^\d+]/g, '')) {
              return { ...phone, number: contact.newNumber };
            }
            return phone;
          });
          
          // Update the contact
          await Contacts.updateContactAsync({
            ...fullContact,
            phoneNumbers: updatedPhoneNumbers
          });
          
          // Record successful modification
          modifications.push({
            contactId: contact.id,
            contactName: contact.name,
            oldNumber: contact.originalNumber,
            newNumber: contact.newNumber
          });
          
          successful++;
        } else {
          failed++;
        }
      } catch (error) {
        console.error('Failed to update contact:', contact.name, error);
        failed++;
      }
    }
    
    // Heartbeat pause between batches (iOS safety)
    if (i + BATCH_SIZE < selectedContacts.length) {
      await sleep(BATCH_DELAY_MS);
    }
  }
  
  // Create and save session
  const session: Session = {
    id: generateSessionId(),
    date: new Date().toISOString(),
    country: country.name,
    countryCode: country.code,
    modificationsCount: modifications.length,
    modifications
  };
  
  await saveSession(session);
  
  // Final progress
  onProgress({
    total,
    processed: total,
    successful,
    failed,
    isComplete: true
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
        
        if (fullContact && fullContact.phoneNumbers) {
          // Reverse the transformation: newNumber -> oldNumber
          const updatedPhoneNumbers = fullContact.phoneNumbers.map(phone => {
            if (phone.number === mod.newNumber ||
                phone.number?.replace(/[^\d+]/g, '') === mod.newNumber.replace(/[^\d+]/g, '')) {
              return { ...phone, number: mod.oldNumber };
            }
            return phone;
          });
          
          await Contacts.updateContactAsync({
            ...fullContact,
            phoneNumbers: updatedPhoneNumbers
          });
          
          successful++;
        } else {
          failed++;
        }
      } catch (error) {
        console.error('Failed to restore contact:', mod.contactName, error);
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
    isComplete: true
  });
  
  return { successful, failed };
}

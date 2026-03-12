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
  
  console.log(`Starting transformation for ${total} contacts`);
  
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
        console.log(`Processing contact: ${contact.name} (${contact.id})`);
        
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
        const fullContact = await Contacts.getContactByIdAsync(contact.id, [
          Contacts.Fields.ID,
          Contacts.Fields.Name,
          Contacts.Fields.PhoneNumbers,
        ]);
        
        console.log(`Full contact fetched:`, fullContact ? 'yes' : 'no');
        
        if (fullContact && fullContact.phoneNumbers && fullContact.phoneNumbers.length > 0) {
          // Find and update the specific phone number
          let numberFound = false;
          const updatedPhoneNumbers = fullContact.phoneNumbers.map(phone => {
            const cleanedPhone = (phone.number || '').replace(/[^\d+]/g, '');
            const cleanedOriginal = contact.originalNumber.replace(/[^\d+]/g, '');
            
            console.log(`Comparing: "${cleanedPhone}" vs "${cleanedOriginal}"`);
            
            if (cleanedPhone === cleanedOriginal || phone.number === contact.originalNumber) {
              console.log(`Match found! Updating to: ${contact.newNumber}`);
              numberFound = true;
              return { 
                ...phone, 
                number: contact.newNumber 
              };
            }
            return phone;
          });
          
          if (numberFound) {
            // Create update object with required id
            const updateData: Contacts.Contact = {
              id: fullContact.id,
              [Contacts.Fields.PhoneNumbers]: updatedPhoneNumbers,
            };
            
            console.log(`Updating contact with data:`, JSON.stringify(updateData));
            
            // Update the contact
            const result = await Contacts.updateContactAsync(updateData);
            console.log(`Update result:`, result);
            
            // Record successful modification
            modifications.push({
              contactId: contact.id,
              contactName: contact.name,
              oldNumber: contact.originalNumber,
              newNumber: contact.newNumber
            });
            
            successful++;
            console.log(`Successfully updated: ${contact.name}`);
          } else {
            console.log(`Number not found in contact: ${contact.originalNumber}`);
            lastError = `Number ${contact.originalNumber} not found in ${contact.name}`;
            failed++;
          }
        } else {
          console.log(`Contact not found or has no phone numbers: ${contact.id}`);
          lastError = `Contact ${contact.name} not found or has no numbers`;
          failed++;
        }
      } catch (error: any) {
        console.error('Failed to update contact:', contact.name, error);
        lastError = error.message || 'Unknown error';
        failed++;
      }
    }
    
    // Heartbeat pause between batches (iOS safety)
    if (i + BATCH_SIZE < selectedContacts.length) {
      await sleep(BATCH_DELAY_MS);
    }
  }
  
  console.log(`Transformation complete: ${successful} successful, ${failed} failed`);
  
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
      console.log('Session saved successfully');
    } catch (e) {
      console.error('Failed to save session:', e);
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
  
  console.log(`Starting restoration for ${total} contacts`);
  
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
        
        const fullContact = await Contacts.getContactByIdAsync(mod.contactId, [
          Contacts.Fields.ID,
          Contacts.Fields.PhoneNumbers,
        ]);
        
        if (fullContact && fullContact.phoneNumbers) {
          let numberFound = false;
          const updatedPhoneNumbers = fullContact.phoneNumbers.map(phone => {
            const cleanedPhone = (phone.number || '').replace(/[^\d+]/g, '');
            const cleanedNew = mod.newNumber.replace(/[^\d+]/g, '');
            
            if (cleanedPhone === cleanedNew || phone.number === mod.newNumber) {
              numberFound = true;
              return { ...phone, number: mod.oldNumber };
            }
            return phone;
          });
          
          if (numberFound) {
            await Contacts.updateContactAsync({
              id: fullContact.id,
              [Contacts.Fields.PhoneNumbers]: updatedPhoneNumbers,
            });
            successful++;
          } else {
            failed++;
          }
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
  return session;
}

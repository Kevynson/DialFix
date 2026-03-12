import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Platform,
  StatusBar,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as Contacts from 'expo-contacts';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import ContactCard from '../src/components/ContactCard';
import ProgressModal from '../src/components/ProgressModal';
import { 
  CountryData, 
  COUNTRIES, 
  transformToInternational, 
  isEligibleForTransformation,
  isInternationalNumber,
} from '../src/utils/dialEngine';
import { 
  ProcessableContact, 
  processContactsInBatches, 
  createManualBackup,
  BatchProgress 
} from '../src/utils/batchProcessor';

interface InternationalContact {
  id: string;
  name: string;
  number: string;
}

export default function TransformScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { countryCode } = useLocalSearchParams<{ countryCode: string }>();
  
  const [country, setCountry] = useState<CountryData | null>(null);
  const [eligibleContacts, setEligibleContacts] = useState<ProcessableContact[]>([]);
  const [internationalContacts, setInternationalContacts] = useState<InternationalContact[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<BatchProgress | null>(null);
  const [showInternational, setShowInternational] = useState(true); // Show by default

  useEffect(() => {
    const foundCountry = COUNTRIES.find(c => c.code === countryCode);
    if (foundCountry) {
      setCountry(foundCountry);
      loadContacts(foundCountry);
    } else {
      Alert.alert(t('common.error'), 'Country not found');
      router.back();
    }
  }, [countryCode]);

  const loadContacts = async (selectedCountry: CountryData) => {
    try {
      setIsLoading(true);
      
      console.log('Loading contacts...');
      
      const { data } = await Contacts.getContactsAsync({
        fields: [
          Contacts.Fields.ID,
          Contacts.Fields.Name,
          Contacts.Fields.PhoneNumbers,
        ],
      });

      console.log(`Loaded ${data.length} contacts`);

      const processable: ProcessableContact[] = [];
      const international: InternationalContact[] = [];

      for (const contact of data) {
        if (contact.phoneNumbers && contact.phoneNumbers.length > 0) {
          for (const phone of contact.phoneNumbers) {
            if (phone.number) {
              const cleanNumber = phone.number.replace(/[^\d+]/g, '');
              
              // Check if already international
              if (isInternationalNumber(cleanNumber)) {
                international.push({
                  id: contact.id || '',
                  name: contact.name || 'Sans nom',
                  number: phone.number,
                });
              } else if (isEligibleForTransformation(cleanNumber)) {
                const newNumber = transformToInternational(cleanNumber, selectedCountry);
                
                // Only add if transformation actually changes the number
                if (newNumber !== cleanNumber) {
                  processable.push({
                    id: contact.id || '',
                    name: contact.name || 'Sans nom',
                    phoneNumberId: phone.id,
                    originalNumber: phone.number,
                    newNumber,
                    selected: true, // Selected by default
                  });
                }
              }
            }
          }
        }
      }

      console.log(`Found ${processable.length} eligible, ${international.length} international`);

      setEligibleContacts(processable);
      setInternationalContacts(international);
    } catch (error) {
      console.error('Error loading contacts:', error);
      Alert.alert(t('common.error'), 'Unable to load contacts: ' + (error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle individual contact selection
  const toggleContact = useCallback((index: number) => {
    setEligibleContacts(prev => {
      const newContacts = [...prev];
      newContacts[index] = {
        ...newContacts[index],
        selected: !newContacts[index].selected
      };
      return newContacts;
    });
  }, []);

  // Check if all are selected
  const allSelected = eligibleContacts.length > 0 && eligibleContacts.every(c => c.selected);
  const selectedCount = eligibleContacts.filter(c => c.selected).length;

  // Toggle all contacts
  const toggleAll = useCallback(() => {
    const newValue = !allSelected;
    setEligibleContacts(prev => prev.map(c => ({ ...c, selected: newValue })));
  }, [allSelected]);

  // Manual backup
  const handleManualBackup = async () => {
    if (!country || eligibleContacts.length === 0) {
      Alert.alert(t('common.error'), 'No contacts to backup');
      return;
    }

    try {
      const session = await createManualBackup(eligibleContacts, country);
      Alert.alert(
        'Backup Created',
        `${session.modificationsCount} contacts saved to history.\nYou can restore them later from the History screen.`,
        [{ text: t('common.ok') }]
      );
    } catch (error) {
      console.error('Backup error:', error);
      Alert.alert(t('common.error'), 'Failed to create backup: ' + (error as Error).message);
    }
  };

  const handleTransform = async () => {
    if (selectedCount === 0) {
      Alert.alert(t('common.noSelection'), t('common.selectAtLeastOne'));
      return;
    }

    Alert.alert(
      t('transform.confirmTitle'),
      t('transform.confirmMessage', { count: selectedCount, dialCode: country?.dialCode }),
      [
        { text: t('transform.cancel'), style: 'cancel' },
        {
          text: t('transform.confirm'),
          style: 'default',
          onPress: executeTransformation,
        },
      ]
    );
  };

  const executeTransformation = async () => {
    if (!country) return;

    setIsProcessing(true);
    setProgress(null);

    try {
      console.log('Starting transformation...');
      
      const session = await processContactsInBatches(
        eligibleContacts,
        country,
        (p) => {
          console.log('Progress:', p);
          setProgress(p);
        }
      );

      console.log('Transformation finished:', session);

      // Wait a moment to show completion
      await new Promise(resolve => setTimeout(resolve, 1500));

      setIsProcessing(false);
      
      if (session.modificationsCount > 0) {
        Alert.alert(
          t('transform.successTitle'),
          t('transform.successMessage', { count: session.modificationsCount }),
          [
            {
              text: t('common.ok'),
              onPress: () => router.replace('/'),
            },
          ]
        );
      } else {
        const errorMsg = progress?.errorMessage || 'Unknown error';
        Alert.alert(
          t('common.error'),
          `No contacts were modified.\n\nError: ${errorMsg}\n\nPlease check that DialFix has write access to your contacts.`,
          [{ text: t('common.ok') }]
        );
      }
    } catch (error) {
      console.error('Transformation error:', error);
      setIsProcessing(false);
      Alert.alert(t('common.error'), 'Transformation failed: ' + (error as Error).message);
    }
  };

  // Render contact card with proper key and toggle
  const renderContactCard = useCallback((contact: ProcessableContact, index: number) => (
    <ContactCard 
      key={`contact-${contact.id}-${index}`}
      contact={contact} 
      onToggle={() => toggleContact(index)} 
    />
  ), [toggleContact]);

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4CAF50" />
          <Text style={styles.loadingText}>{t('transform.analyzing')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerTitle}>
          <Text style={styles.title}>{t('transform.title')}</Text>
          {country && (
            <Text style={styles.countryBadge}>
              {country.flag} {country.dialCode}
            </Text>
          )}
        </View>
        {/* Manual backup button */}
        <TouchableOpacity onPress={handleManualBackup} style={styles.backupButton}>
          <Ionicons name="save-outline" size={24} color="#4CAF50" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {/* Eligible Contacts Section */}
        {eligibleContacts.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <Ionicons name="swap-horizontal" size={20} color="#4CAF50" />
                <Text style={styles.sectionTitle}>{t('transform.eligibleSection')}</Text>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{eligibleContacts.length}</Text>
                </View>
              </View>
              
              <View style={styles.summaryRow}>
                <Text style={styles.summaryText}>
                  <Text style={styles.summaryCount}>{selectedCount}</Text> {t('transform.selected')} {eligibleContacts.length}
                </Text>
                <TouchableOpacity style={styles.selectAllButton} onPress={toggleAll}>
                  <Ionicons 
                    name={allSelected ? 'checkbox' : 'square-outline'} 
                    size={22} 
                    color="#4CAF50" 
                  />
                  <Text style={styles.selectAllText}>
                    {allSelected ? t('transform.deselectAll') : t('transform.selectAll')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Individual contact cards */}
            {eligibleContacts.map((contact, index) => renderContactCard(contact, index))}
          </>
        )}

        {/* International Contacts Section - Visible by default */}
        {internationalContacts.length > 0 && (
          <>
            <TouchableOpacity 
              style={styles.sectionHeaderCollapsible}
              onPress={() => setShowInternational(!showInternational)}
            >
              <View style={styles.sectionTitleRow}>
                <Ionicons name="checkmark-circle" size={20} color="#888" />
                <Text style={styles.sectionTitleGray}>{t('transform.internationalSection')}</Text>
                <View style={styles.badgeGray}>
                  <Text style={styles.badgeTextGray}>{internationalContacts.length}</Text>
                </View>
              </View>
              <Ionicons 
                name={showInternational ? 'chevron-up' : 'chevron-down'} 
                size={20} 
                color="#666" 
              />
            </TouchableOpacity>

            {showInternational && internationalContacts.map((contact, index) => (
              <View key={`intl-${contact.id}-${index}`} style={styles.internationalCard}>
                <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
                <View style={styles.internationalContent}>
                  <Text style={styles.internationalName} numberOfLines={1}>{contact.name}</Text>
                  <Text style={styles.internationalNumber}>{contact.number}</Text>
                </View>
              </View>
            ))}
          </>
        )}

        {/* Empty State */}
        {eligibleContacts.length === 0 && internationalContacts.length === 0 && (
          <View style={styles.emptyContainer}>
            <Ionicons name="checkmark-circle" size={64} color="#4CAF50" />
            <Text style={styles.emptyTitle}>{t('transform.allDone')}</Text>
            <Text style={styles.emptyText}>{t('transform.noEligible')}</Text>
          </View>
        )}

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Action Button */}
      {eligibleContacts.length > 0 && (
        <View style={styles.actionContainer}>
          <TouchableOpacity
            style={[styles.transformButton, selectedCount === 0 && styles.buttonDisabled]}
            onPress={handleTransform}
            disabled={selectedCount === 0}
          >
            <Ionicons name="checkmark-done" size={24} color="#fff" />
            <Text style={styles.transformButtonText}>
              {t('transform.transformButton')} ({selectedCount})
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <ProgressModal 
        visible={isProcessing} 
        progress={progress}
        title={t('progress.transforming')}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0c0c0c',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#888',
    marginTop: 12,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
  },
  backButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  countryBadge: {
    fontSize: 14,
    color: '#4CAF50',
    marginTop: 2,
  },
  backupButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContainer: {
    flex: 1,
  },
  sectionHeader: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#1a1a1a',
    marginTop: 8,
    marginHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
    marginBottom: 8,
  },
  sectionHeaderCollapsible: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#1a1a1a',
    marginTop: 16,
    marginHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
    marginBottom: 8,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4CAF50',
    marginLeft: 8,
  },
  sectionTitleGray: {
    fontSize: 16,
    fontWeight: '600',
    color: '#888',
    marginLeft: 8,
  },
  badge: {
    backgroundColor: 'rgba(76, 175, 80, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 10,
  },
  badgeText: {
    color: '#4CAF50',
    fontSize: 13,
    fontWeight: '600',
  },
  badgeGray: {
    backgroundColor: 'rgba(136, 136, 136, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 10,
  },
  badgeTextGray: {
    color: '#888',
    fontSize: 13,
    fontWeight: '600',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  summaryText: {
    fontSize: 14,
    color: '#888',
  },
  summaryCount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#4CAF50',
  },
  selectAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  selectAllText: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  internationalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    padding: 14,
    marginVertical: 4,
    marginHorizontal: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  internationalContent: {
    flex: 1,
    marginLeft: 12,
  },
  internationalName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
  internationalNumber: {
    fontSize: 14,
    color: '#4CAF50',
    marginTop: 2,
    fontFamily: 'monospace',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
    marginTop: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginTop: 20,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#888',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 20,
  },
  actionContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    backgroundColor: '#0c0c0c',
    borderTopWidth: 1,
    borderTopColor: '#222',
  },
  transformButton: {
    flexDirection: 'row',
    backgroundColor: '#4CAF50',
    paddingVertical: 18,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    backgroundColor: '#333',
  },
  transformButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
    marginLeft: 10,
  },
});

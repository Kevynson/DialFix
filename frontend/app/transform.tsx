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
  cleanPhoneNumber,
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
  const [showInternational, setShowInternational] = useState(true);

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
      
      const { data } = await Contacts.getContactsAsync({
        fields: [
          Contacts.Fields.ID,
          Contacts.Fields.Name,
          Contacts.Fields.PhoneNumbers,
        ],
      });

      console.log(`[DialFix] Loaded ${data.length} contacts from device`);

      const processable: ProcessableContact[] = [];
      const international: InternationalContact[] = [];

      for (const contact of data) {
        if (contact.phoneNumbers && contact.phoneNumbers.length > 0) {
          for (const phone of contact.phoneNumbers) {
            if (phone.number && phone.number.trim() !== '') {
              const rawNumber = phone.number;
              const cleanedNumber = cleanPhoneNumber(rawNumber);
              
              console.log(`[DialFix] Checking: "${rawNumber}" -> cleaned: "${cleanedNumber}"`);
              
              // Check if already international (starts with + or 00)
              const isIntl = cleanedNumber.startsWith('+') || cleanedNumber.startsWith('00');
              
              if (isIntl) {
                console.log(`[DialFix] -> International contact: ${contact.name}`);
                international.push({
                  id: contact.id || '',
                  name: contact.name || 'Sans nom',
                  number: rawNumber,
                });
              } else if (cleanedNumber.length > 5) {
                // Local number eligible for transformation
                const newNumber = transformToInternational(cleanedNumber, selectedCountry);
                
                if (newNumber !== cleanedNumber) {
                  console.log(`[DialFix] -> Eligible: ${rawNumber} -> ${newNumber}`);
                  processable.push({
                    id: contact.id || '',
                    name: contact.name || 'Sans nom',
                    phoneNumberId: phone.id,
                    originalNumber: rawNumber,
                    newNumber,
                    selected: true,
                  });
                }
              }
            }
          }
        }
      }

      console.log(`[DialFix] Results: ${processable.length} eligible, ${international.length} international`);

      setEligibleContacts(processable);
      setInternationalContacts(international);
    } catch (error: any) {
      console.error('[DialFix] Error loading contacts:', error);
      Alert.alert(t('common.error'), 'Unable to load contacts: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle individual contact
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

  const allSelected = eligibleContacts.length > 0 && eligibleContacts.every(c => c.selected);
  const selectedCount = eligibleContacts.filter(c => c.selected).length;

  const toggleAll = useCallback(() => {
    const newValue = !allSelected;
    setEligibleContacts(prev => prev.map(c => ({ ...c, selected: newValue })));
  }, [allSelected]);

  // Manual backup with better UX
  const handleManualBackup = async () => {
    if (!country) {
      Alert.alert(t('common.error'), 'No country selected');
      return;
    }
    
    if (eligibleContacts.length === 0) {
      Alert.alert(t('common.error'), 'No contacts to backup');
      return;
    }

    const selectedForBackup = eligibleContacts.filter(c => c.selected);
    if (selectedForBackup.length === 0) {
      Alert.alert(t('common.noSelection'), t('common.selectAtLeastOne'));
      return;
    }

    Alert.alert(
      t('common.backupCreated'),
      `Sauvegarder ${selectedForBackup.length} contact(s) ?`,
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: 'Sauvegarder',
          onPress: async () => {
            try {
              const session = await createManualBackup(selectedForBackup, country);
              Alert.alert(
                t('common.backupCreated'),
                t('common.backupMessage', { count: session.modificationsCount })
              );
            } catch (error: any) {
              Alert.alert(t('common.error'), error.message);
            }
          },
        },
      ]
    );
  };

  const handleTransform = async () => {
    if (selectedCount === 0) {
      Alert.alert(t('common.noSelection'), t('common.selectAtLeastOne'));
      return;
    }

    Alert.alert(
      t('transform.confirmTitle'),
      t('transform.confirmMessage', { count: selectedCount, dialCode: country?.dialCode }) + 
      '\n\n⚠️ ' + t('transform.expoGoWarning'),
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
      const session = await processContactsInBatches(
        eligibleContacts,
        country,
        (p) => setProgress(p)
      );

      await new Promise(resolve => setTimeout(resolve, 1500));
      setIsProcessing(false);
      
      if (session.modificationsCount > 0) {
        Alert.alert(
          t('transform.successTitle'),
          t('transform.successMessage', { count: session.modificationsCount }),
          [{ text: t('common.ok'), onPress: () => router.replace('/') }]
        );
      } else {
        const lastProgress = progress;
        Alert.alert(
          t('common.error'),
          lastProgress?.errorMessage || t('transform.expoGoWarning'),
          [{ text: t('common.ok') }]
        );
      }
    } catch (error: any) {
      setIsProcessing(false);
      Alert.alert(t('common.error'), error.message);
    }
  };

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
        <TouchableOpacity onPress={() => router.back()} style={styles.headerButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerTitle}>
          <Text style={styles.title}>{t('transform.title')}</Text>
          {country && (
            <Text style={styles.countryBadge}>{country.flag} {country.dialCode}</Text>
          )}
        </View>
        <View style={{ width: 48 }} />
      </View>

      <ScrollView style={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        {/* Global Summary - Always visible for user confidence */}
        <View style={styles.globalSummary}>
          <View style={styles.summaryIcon}>
            <Ionicons name="shield-checkmark" size={28} color="#4CAF50" />
          </View>
          <View style={styles.summaryContent}>
            <Text style={styles.summaryTitle}>{t('transform.totalContacts')}</Text>
            <Text style={styles.summarySubtitle}>
              {eligibleContacts.length + internationalContacts.length} {t('transform.contactsDetected')}
            </Text>
          </View>
          <View style={styles.summaryStats}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{eligibleContacts.length}</Text>
              <Text style={styles.statLabel}>{t('transform.toTransform')}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumberGreen}>{internationalContacts.length}</Text>
              <Text style={styles.statLabel}>{t('transform.alreadyOk')}</Text>
            </View>
          </View>
        </View>

        {/* Eligible Contacts Section - Always shown */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <Ionicons name="swap-horizontal" size={20} color="#FF9800" />
            <Text style={styles.sectionTitleOrange}>{t('transform.eligibleSection')}</Text>
            <View style={styles.badgeOrange}>
              <Text style={styles.badgeTextOrange}>{eligibleContacts.length}</Text>
            </View>
          </View>
          
          {eligibleContacts.length > 0 ? (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryText}>
                <Text style={styles.summaryCount}>{selectedCount}</Text> {t('transform.selected')} {eligibleContacts.length}
              </Text>
              <TouchableOpacity style={styles.selectAllButton} onPress={toggleAll}>
                <Ionicons 
                  name={allSelected ? 'checkbox' : 'square-outline'} 
                  size={22} 
                  color="#FF9800" 
                />
                <Text style={styles.selectAllTextOrange}>
                  {allSelected ? t('transform.deselectAll') : t('transform.selectAll')}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.emptySection}>
              <Ionicons name="checkmark-done-circle" size={24} color="#4CAF50" />
              <Text style={styles.emptySectionText}>{t('transform.allContactsOk')}</Text>
            </View>
          )}
        </View>

        {eligibleContacts.map((contact, index) => (
          <ContactCard 
            key={`contact-${contact.id}-${index}`}
            contact={contact} 
            onToggle={() => toggleContact(index)} 
          />
        ))}
        
        {/* Backup button - More visible and explicit */}
        {eligibleContacts.length > 0 && selectedCount > 0 && (
          <TouchableOpacity style={styles.backupButton} onPress={handleManualBackup}>
            <View style={styles.backupIconContainer}>
              <Ionicons name="time" size={24} color="#fff" />
            </View>
            <View style={styles.backupTextContainer}>
              <Text style={styles.backupButtonTitle}>{t('transform.saveBackup')}</Text>
              <Text style={styles.backupButtonSubtitle}>
                {t('transform.saveBackupDesc', { count: selectedCount })}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color="#fff" />
          </TouchableOpacity>
        )}

        {/* International Contacts Section - ALWAYS VISIBLE */}
        <TouchableOpacity 
          style={styles.sectionHeaderCollapsible}
          onPress={() => setShowInternational(!showInternational)}
          activeOpacity={0.7}
        >
          <View style={styles.sectionTitleRow}>
            <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
            <Text style={styles.sectionTitleGreen}>{t('transform.internationalSection')}</Text>
            <View style={styles.badgeGreen}>
              <Text style={styles.badgeTextGreen}>{internationalContacts.length}</Text>
            </View>
          </View>
          <Ionicons 
            name={showInternational ? 'chevron-up' : 'chevron-down'} 
            size={20} 
            color="#4CAF50" 
          />
        </TouchableOpacity>

        {internationalContacts.length === 0 ? (
          <View style={styles.emptyInternationalSection}>
            <Ionicons name="information-circle-outline" size={20} color="#888" />
            <Text style={styles.emptyInternationalText}>{t('transform.noInternationalContacts')}</Text>
          </View>
        ) : (
          showInternational && internationalContacts.map((contact, index) => (
            <View key={`intl-${contact.id}-${index}`} style={styles.internationalCard}>
              <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
              <View style={styles.internationalContent}>
                <Text style={styles.internationalName} numberOfLines={1}>{contact.name}</Text>
                <Text style={styles.internationalNumber}>{contact.number}</Text>
              </View>
            </View>
          ))
        )}

        {/* Empty State - Only when NO contacts at all */}
        {eligibleContacts.length === 0 && internationalContacts.length === 0 && (
          <View style={styles.emptyContainer}>
            <Ionicons name="alert-circle-outline" size={64} color="#ff9800" />
            <Text style={styles.emptyTitle}>{t('transform.noContactsFound')}</Text>
            <Text style={styles.emptyText}>{t('transform.checkPermissions')}</Text>
          </View>
        )}

        <View style={{ height: 140 }} />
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
    paddingHorizontal: 8,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
  },
  headerButton: {
    width: 48,
    height: 48,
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
  scrollContainer: {
    flex: 1,
  },
  // Global Summary - for user confidence
  globalSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a2a1a',
    marginTop: 16,
    marginHorizontal: 16,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  summaryIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(76, 175, 80, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  summaryContent: {
    flex: 1,
    marginLeft: 12,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  summarySubtitle: {
    fontSize: 13,
    color: '#4CAF50',
    marginTop: 2,
  },
  summaryStats: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statItem: {
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FF9800',
  },
  statNumberGreen: {
    fontSize: 20,
    fontWeight: '700',
    color: '#4CAF50',
  },
  statLabel: {
    fontSize: 10,
    color: '#888',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#333',
  },
  // Section headers
  sectionHeader: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#1a1a1a',
    marginTop: 16,
    marginHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FF9800',
    marginBottom: 8,
  },
  sectionHeaderCollapsible: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#1a2a1a',
    marginTop: 16,
    marginHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#4CAF50',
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
  sectionTitleOrange: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FF9800',
    marginLeft: 8,
  },
  sectionTitleGreen: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4CAF50',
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
  badgeOrange: {
    backgroundColor: 'rgba(255, 152, 0, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 10,
  },
  badgeTextOrange: {
    color: '#FF9800',
    fontSize: 13,
    fontWeight: '600',
  },
  badgeGreen: {
    backgroundColor: 'rgba(76, 175, 80, 0.3)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 10,
  },
  badgeTextGreen: {
    color: '#4CAF50',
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
    color: '#FF9800',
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
  selectAllTextOrange: {
    color: '#FF9800',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  emptySection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  emptySectionText: {
    fontSize: 14,
    color: '#4CAF50',
    marginLeft: 8,
  },
  emptyInternationalSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    padding: 16,
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    marginBottom: 8,
  },
  emptyInternationalText: {
    fontSize: 14,
    color: '#888',
    marginLeft: 8,
  },
  // New backup button design
  backupButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a3a5a',
    marginHorizontal: 16,
    marginTop: 16,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2196F3',
  },
  backupIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2196F3',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backupTextContainer: {
    flex: 1,
    marginLeft: 12,
  },
  backupButtonTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  backupButtonSubtitle: {
    color: '#2196F3',
    fontSize: 13,
    marginTop: 2,
  },
  backupButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    marginLeft: 8,
  },
  internationalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a2a1a',
    borderRadius: 10,
    padding: 14,
    marginVertical: 4,
    marginHorizontal: 16,
    borderWidth: 1,
    borderColor: '#2a4a2a',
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

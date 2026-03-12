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
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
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
  getCountryName 
} from '../src/utils/dialEngine';
import { ProcessableContact, processContactsInBatches, BatchProgress } from '../src/utils/batchProcessor';

export default function TransformScreen() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const { countryCode } = useLocalSearchParams<{ countryCode: string }>();
  
  const [country, setCountry] = useState<CountryData | null>(null);
  const [contacts, setContacts] = useState<ProcessableContact[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [allSelected, setAllSelected] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<BatchProgress | null>(null);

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
        fields: [Contacts.Fields.PhoneNumbers, Contacts.Fields.Name],
      });

      const processableContacts: ProcessableContact[] = [];

      for (const contact of data) {
        if (contact.phoneNumbers && contact.phoneNumbers.length > 0) {
          for (const phone of contact.phoneNumbers) {
            if (phone.number && isEligibleForTransformation(phone.number)) {
              const newNumber = transformToInternational(phone.number, selectedCountry);
              
              // Only add if transformation actually changes the number
              const cleanOld = phone.number.replace(/[^\d+]/g, '');
              const cleanNew = newNumber.replace(/[^\d+]/g, '');
              
              if (cleanNew !== cleanOld) {
                processableContacts.push({
                  id: contact.id || '',
                  name: contact.name || 'Sans nom',
                  phoneNumberId: phone.id,
                  originalNumber: phone.number,
                  newNumber,
                  selected: true,
                });
              }
            }
          }
        }
      }

      setContacts(processableContacts);
      setAllSelected(true);
    } catch (error) {
      console.error('Error loading contacts:', error);
      Alert.alert(t('common.error'), 'Unable to load contacts');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleContact = (index: number) => {
    const updated = [...contacts];
    updated[index].selected = !updated[index].selected;
    setContacts(updated);
    setAllSelected(updated.every(c => c.selected));
  };

  const toggleAll = () => {
    const newValue = !allSelected;
    setContacts(contacts.map(c => ({ ...c, selected: newValue })));
    setAllSelected(newValue);
  };

  const selectedCount = contacts.filter(c => c.selected).length;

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
      const session = await processContactsInBatches(
        contacts,
        country,
        (p) => setProgress(p)
      );

      // Wait a moment to show completion
      await new Promise(resolve => setTimeout(resolve, 1500));

      setIsProcessing(false);
      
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
    } catch (error) {
      console.error('Transformation error:', error);
      setIsProcessing(false);
      Alert.alert(t('common.error'), 'An error occurred during transformation.');
    }
  };

  const renderContact = useCallback(({ item, index }: { item: ProcessableContact; index: number }) => (
    <ContactCard contact={item} onToggle={() => toggleContact(index)} />
  ), [contacts]);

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
        <View style={{ width: 40 }} />
      </View>

      {/* Summary */}
      <View style={styles.summary}>
        <View style={styles.summaryLeft}>
          <Text style={styles.summaryCount}>{selectedCount}</Text>
          <Text style={styles.summaryLabel}>{t('transform.selected')} {contacts.length}</Text>
        </View>
        <TouchableOpacity style={styles.selectAllButton} onPress={toggleAll}>
          <Ionicons 
            name={allSelected ? 'checkbox' : 'square-outline'} 
            size={24} 
            color="#4CAF50" 
          />
          <Text style={styles.selectAllText}>
            {allSelected ? t('transform.deselectAll') : t('transform.selectAll')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Contact List */}
      {contacts.length > 0 ? (
        <View style={styles.listContainer}>
          <FlashList
            data={contacts}
            renderItem={renderContact}
            estimatedItemSize={100}
            keyExtractor={(item, index) => `${item.id}-${item.originalNumber}-${index}`}
          />
        </View>
      ) : (
        <View style={styles.emptyContainer}>
          <Ionicons name="checkmark-circle" size={64} color="#4CAF50" />
          <Text style={styles.emptyTitle}>{t('transform.allDone')}</Text>
          <Text style={styles.emptyText}>{t('transform.noEligible')}</Text>
        </View>
      )}

      {/* Action Button */}
      {contacts.length > 0 && (
        <View style={styles.actionContainer}>
          <TouchableOpacity
            style={[styles.transformButton, selectedCount === 0 && styles.buttonDisabled]}
            onPress={handleTransform}
            disabled={selectedCount === 0}
          >
            <Ionicons name="swap-horizontal" size={24} color="#fff" />
            <Text style={styles.transformButtonText}>
              {t('transform.transformButton', { count: selectedCount })}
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
    width: 40,
    height: 40,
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
  summary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#1a1a1a',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  summaryLeft: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  summaryCount: {
    fontSize: 28,
    fontWeight: '700',
    color: '#4CAF50',
    marginRight: 8,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#888',
  },
  selectAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
  },
  selectAllText: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  listContainer: {
    flex: 1,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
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

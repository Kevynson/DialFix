import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  Platform,
  StatusBar,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Contacts from 'expo-contacts';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import CountrySelector from '../src/components/CountrySelector';
import { CountryData, COUNTRIES } from '../src/utils/dialEngine';

const SELECTED_COUNTRY_KEY = 'dialfix_selected_country';

export default function HomeScreen() {
  const router = useRouter();
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCountry, setSelectedCountry] = useState<CountryData | null>(null);
  const [countrySelectorVisible, setCountrySelectorVisible] = useState(false);
  const [contactsCount, setContactsCount] = useState<number>(0);

  useEffect(() => {
    initializeApp();
  }, []);

  const initializeApp = async () => {
    try {
      // Load saved country preference
      const savedCountryCode = await AsyncStorage.getItem(SELECTED_COUNTRY_KEY);
      if (savedCountryCode) {
        const country = COUNTRIES.find(c => c.code === savedCountryCode);
        if (country) setSelectedCountry(country);
      } else {
        // Default to France
        setSelectedCountry(COUNTRIES.find(c => c.code === 'FR') || null);
      }

      // Check permissions
      const { status } = await Contacts.getPermissionsAsync();
      setHasPermission(status === 'granted');
      
      if (status === 'granted') {
        await loadContactsCount();
      }
    } catch (error) {
      console.error('Error initializing:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadContactsCount = async () => {
    try {
      const { data } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.PhoneNumbers],
      });
      setContactsCount(data.length);
    } catch (error) {
      console.error('Error loading contacts:', error);
    }
  };

  const requestPermission = async () => {
    try {
      const { status } = await Contacts.requestPermissionsAsync();
      setHasPermission(status === 'granted');
      
      if (status === 'granted') {
        await loadContactsCount();
      } else {
        Alert.alert(
          'Permission requise',
          'DialFix nécessite l\'accès à vos contacts pour fonctionner. Veuillez autoriser l\'accès dans les paramètres.',
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      console.error('Error requesting permission:', error);
      Alert.alert('Erreur', 'Impossible de demander les permissions.');
    }
  };

  const handleCountrySelect = async (country: CountryData) => {
    setSelectedCountry(country);
    await AsyncStorage.setItem(SELECTED_COUNTRY_KEY, country.code);
  };

  const handleStartTransform = () => {
    if (!hasPermission) {
      requestPermission();
      return;
    }
    
    if (!selectedCountry) {
      Alert.alert('Pays requis', 'Veuillez sélectionner un pays de destination.');
      return;
    }

    router.push({
      pathname: '/transform',
      params: { countryCode: selectedCountry.code }
    });
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4CAF50" />
          <Text style={styles.loadingText}>Chargement...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Ionicons name="globe-outline" size={48} color="#4CAF50" />
          </View>
          <Text style={styles.title}>DialFix</Text>
          <Text style={styles.subtitle}>Internationalisez vos contacts en un clic</Text>
        </View>

        {/* Permission Status */}
        {hasPermission === false && (
          <TouchableOpacity style={styles.permissionBanner} onPress={requestPermission}>
            <Ionicons name="lock-closed" size={24} color="#ff9800" />
            <Text style={styles.permissionText}>Appuyez pour autoriser l'accès aux contacts</Text>
          </TouchableOpacity>
        )}

        {/* Country Selector */}
        <TouchableOpacity
          style={styles.countrySelector}
          onPress={() => setCountrySelectorVisible(true)}
        >
          <View style={styles.countrySelectorLeft}>
            <Text style={styles.countrySelectorLabel}>Pays de destination</Text>
            {selectedCountry ? (
              <View style={styles.selectedCountry}>
                <Text style={styles.countryFlag}>{selectedCountry.flag}</Text>
                <Text style={styles.countryName}>{selectedCountry.name}</Text>
                <Text style={styles.countryDialCode}>{selectedCountry.dialCode}</Text>
              </View>
            ) : (
              <Text style={styles.noCountryText}>Sélectionner un pays</Text>
            )}
          </View>
          <Ionicons name="chevron-forward" size={24} color="#888" />
        </TouchableOpacity>

        {/* Stats */}
        {hasPermission && (
          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <Ionicons name="people" size={32} color="#4CAF50" />
              <Text style={styles.statValue}>{contactsCount}</Text>
              <Text style={styles.statLabel}>Contacts</Text>
            </View>
          </View>
        )}

        {/* Info Card */}
        <View style={styles.infoCard}>
          <Ionicons name="shield-checkmark" size={24} color="#4CAF50" />
          <View style={styles.infoContent}>
            <Text style={styles.infoTitle}>100% Sécurisé</Text>
            <Text style={styles.infoText}>Vos données restent sur votre appareil. Aucune information n'est envoyée à un serveur externe.</Text>
          </View>
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.primaryButton, !hasPermission && styles.buttonDisabled]}
            onPress={handleStartTransform}
          >
            <Ionicons name="swap-horizontal" size={24} color="#fff" />
            <Text style={styles.primaryButtonText}>
              {hasPermission ? 'Transformer les contacts' : 'Autoriser l\'accès'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => router.push('/history')}
          >
            <Ionicons name="time" size={22} color="#4CAF50" />
            <Text style={styles.secondaryButtonText}>Historique</Text>
          </TouchableOpacity>
        </View>
      </View>

      <CountrySelector
        visible={countrySelectorVisible}
        selectedCountry={selectedCountry}
        onSelect={handleCountrySelect}
        onClose={() => setCountrySelectorVisible(false)}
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
  content: {
    flex: 1,
    padding: 20,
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
    alignItems: 'center',
    marginBottom: 32,
    marginTop: 20,
  },
  logoContainer: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(76, 175, 80, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 36,
    fontWeight: '800',
    color: '#fff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#888',
    textAlign: 'center',
  },
  permissionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 152, 0, 0.15)',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#ff9800',
  },
  permissionText: {
    color: '#ff9800',
    marginLeft: 12,
    fontSize: 14,
    flex: 1,
  },
  countrySelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#333',
  },
  countrySelectorLeft: {
    flex: 1,
  },
  countrySelectorLabel: {
    fontSize: 12,
    color: '#888',
    marginBottom: 6,
  },
  selectedCountry: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  countryFlag: {
    fontSize: 24,
    marginRight: 10,
  },
  countryName: {
    fontSize: 17,
    fontWeight: '600',
    color: '#fff',
    marginRight: 8,
  },
  countryDialCode: {
    fontSize: 15,
    color: '#4CAF50',
  },
  noCountryText: {
    fontSize: 16,
    color: '#666',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 20,
  },
  statCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    minWidth: 120,
    borderWidth: 1,
    borderColor: '#333',
  },
  statValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#fff',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 14,
    color: '#888',
    marginTop: 4,
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: 'rgba(76, 175, 80, 0.1)',
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: 'rgba(76, 175, 80, 0.3)',
  },
  infoContent: {
    flex: 1,
    marginLeft: 12,
  },
  infoTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#4CAF50',
    marginBottom: 4,
  },
  infoText: {
    fontSize: 13,
    color: '#888',
    lineHeight: 18,
  },
  actions: {
    marginTop: 'auto',
  },
  primaryButton: {
    flexDirection: 'row',
    backgroundColor: '#4CAF50',
    paddingVertical: 18,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  buttonDisabled: {
    backgroundColor: '#ff9800',
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
    marginLeft: 10,
  },
  secondaryButton: {
    flexDirection: 'row',
    backgroundColor: 'transparent',
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  secondaryButtonText: {
    color: '#4CAF50',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
});

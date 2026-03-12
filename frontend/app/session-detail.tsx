import React, { useState, useEffect } from 'react';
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
  FlatList,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Session, loadSession, formatSessionDate, ContactModification } from '../src/utils/historyManager';
import { restoreFromSession, BatchProgress } from '../src/utils/batchProcessor';
import { COUNTRIES } from '../src/utils/dialEngine';
import ProgressModal from '../src/components/ProgressModal';

export default function SessionDetailScreen() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRestoring, setIsRestoring] = useState(false);
  const [progress, setProgress] = useState<BatchProgress | null>(null);

  useEffect(() => {
    if (sessionId) {
      loadSessionData();
    }
  }, [sessionId]);

  const loadSessionData = async () => {
    try {
      setIsLoading(true);
      const data = await loadSession(sessionId!);
      if (data) {
        setSession(data);
      } else {
        Alert.alert(t('common.error'), 'Session not found');
        router.back();
      }
    } catch (error) {
      console.error('Error loading session:', error);
      Alert.alert(t('common.error'), 'Unable to load session');
    } finally {
      setIsLoading(false);
    }
  };

  const getCountryFlag = (countryCode: string): string => {
    const country = COUNTRIES.find(c => c.code === countryCode);
    return country?.flag || '🌐';
  };

  const handleRestore = () => {
    if (!session) return;

    Alert.alert(
      t('session.restoreTitle'),
      t('session.restoreMessage', { count: session.modificationsCount }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('session.restore'),
          style: 'default',
          onPress: executeRestore,
        },
      ]
    );
  };

  const executeRestore = async () => {
    if (!session) return;

    setIsRestoring(true);
    setProgress(null);

    try {
      const result = await restoreFromSession(session, (p) => setProgress(p));

      // Wait a moment to show completion
      await new Promise(resolve => setTimeout(resolve, 1500));

      setIsRestoring(false);

      let message = t('session.successMessage', { successful: result.successful });
      if (result.failed > 0) {
        message += '\n' + t('session.failedMessage', { failed: result.failed });
      }

      Alert.alert(
        t('session.successTitle'),
        message,
        [
          {
            text: t('common.ok'),
            onPress: () => router.replace('/'),
          },
        ]
      );
    } catch (error) {
      console.error('Restore error:', error);
      setIsRestoring(false);
      Alert.alert(t('common.error'), 'An error occurred during restoration.');
    }
  };

  const renderModification = ({ item }: { item: ContactModification }) => (
    <View style={styles.modCard}>
      <Text style={styles.modContactName} numberOfLines={1}>{item.contactName}</Text>
      <View style={styles.modNumbers}>
        <View style={styles.modNumberRow}>
          <Text style={styles.modLabel}>{t('contact.local')}:</Text>
          <Text style={styles.modOldNumber}>{item.oldNumber}</Text>
        </View>
        <Ionicons name="arrow-forward" size={14} color="#4CAF50" style={styles.modArrow} />
        <View style={styles.modNumberRow}>
          <Text style={styles.modLabel}>{t('contact.international')}:</Text>
          <Text style={styles.modNewNumber}>{item.newNumber}</Text>
        </View>
      </View>
    </View>
  );

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4CAF50" />
          <Text style={styles.loadingText}>{t('common.loading')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!session) {
    return null;
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.title}>{t('session.title')}</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Session Info */}
      <View style={styles.sessionInfo}>
        <View style={styles.sessionHeader}>
          <Text style={styles.sessionFlag}>{getCountryFlag(session.countryCode)}</Text>
          <View>
            <Text style={styles.sessionCountry}>{session.country}</Text>
            <Text style={styles.sessionDate}>{formatSessionDate(session.date, i18n.language)}</Text>
          </View>
        </View>
        
        <View style={styles.sessionStats}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{session.modificationsCount}</Text>
            <Text style={styles.statLabel}>{t('session.modifications')}</Text>
          </View>
        </View>
      </View>

      {/* Modifications List */}
      <Text style={styles.sectionTitle}>{t('session.modifiedNumbers')}</Text>
      <FlatList
        data={session.modifications}
        renderItem={renderModification}
        keyExtractor={(item, index) => `${item.contactId}-${index}`}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />

      {/* Restore Button */}
      <View style={styles.actionContainer}>
        <TouchableOpacity style={styles.restoreButton} onPress={handleRestore}>
          <Ionicons name="refresh" size={24} color="#fff" />
          <Text style={styles.restoreButtonText}>{t('session.restoreButton')}</Text>
        </TouchableOpacity>
      </View>

      <ProgressModal
        visible={isRestoring}
        progress={progress}
        title={t('progress.restoring')}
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
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  sessionInfo: {
    backgroundColor: '#1a1a1a',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  sessionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  sessionFlag: {
    fontSize: 36,
    marginRight: 14,
  },
  sessionCountry: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  sessionDate: {
    fontSize: 14,
    color: '#888',
    marginTop: 2,
  },
  sessionStats: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#4CAF50',
  },
  statLabel: {
    fontSize: 13,
    color: '#888',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  modCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#333',
  },
  modContactName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
  },
  modNumbers: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  modNumberRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  modLabel: {
    fontSize: 11,
    color: '#666',
    marginRight: 4,
  },
  modOldNumber: {
    fontSize: 13,
    color: '#ff6b6b',
    fontFamily: 'monospace',
  },
  modArrow: {
    marginHorizontal: 8,
  },
  modNewNumber: {
    fontSize: 13,
    color: '#4CAF50',
    fontFamily: 'monospace',
  },
  actionContainer: {
    padding: 16,
    backgroundColor: '#0c0c0c',
    borderTopWidth: 1,
    borderTopColor: '#222',
  },
  restoreButton: {
    flexDirection: 'row',
    backgroundColor: '#ff9800',
    paddingVertical: 18,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restoreButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
    marginLeft: 10,
  },
});

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { BatchProgress } from '../utils/batchProcessor';

interface ProgressModalProps {
  visible: boolean;
  progress: BatchProgress | null;
  title?: string;
}

export default function ProgressModal({ visible, progress, title }: ProgressModalProps) {
  const { t } = useTranslation();
  const percentage = progress ? Math.round((progress.processed / progress.total) * 100) : 0;
  const displayTitle = title || t('progress.transforming');
  
  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <Text style={styles.title}>{displayTitle}</Text>
          
          {progress && (
            <>
              <View style={styles.progressBarContainer}>
                <View style={[styles.progressBar, { width: `${percentage}%` }]} />
              </View>
              
              <Text style={styles.percentage}>{percentage}%</Text>
              
              <View style={styles.statsContainer}>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{progress.processed}/{progress.total}</Text>
                  <Text style={styles.statLabel}>{t('progress.processed')}</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={[styles.statValue, { color: '#4CAF50' }]}>{progress.successful}</Text>
                  <Text style={styles.statLabel}>{t('progress.successful')}</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={[styles.statValue, { color: '#ff6b6b' }]}>{progress.failed}</Text>
                  <Text style={styles.statLabel}>{t('progress.failed')}</Text>
                </View>
              </View>
              
              {progress.currentContact && !progress.isComplete && (
                <Text style={styles.currentContact} numberOfLines={1}>
                  {progress.currentContact}
                </Text>
              )}
              
              {!progress.isComplete && (
                <ActivityIndicator size="large" color="#4CAF50" style={styles.loader} />
              )}
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  container: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 20,
  },
  progressBarContainer: {
    width: '100%',
    height: 8,
    backgroundColor: '#333',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#4CAF50',
    borderRadius: 4,
  },
  percentage: {
    fontSize: 28,
    fontWeight: '700',
    color: '#4CAF50',
    marginTop: 12,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },
  statLabel: {
    fontSize: 12,
    color: '#888',
    marginTop: 4,
  },
  currentContact: {
    fontSize: 14,
    color: '#888',
    marginTop: 16,
    fontStyle: 'italic',
  },
  loader: {
    marginTop: 20,
  },
});

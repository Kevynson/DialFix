import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { ProcessableContact } from '../utils/batchProcessor';

interface ContactCardProps {
  contact: ProcessableContact;
  onToggle: () => void;
}

export default function ContactCard({ contact, onToggle }: ContactCardProps) {
  const { t } = useTranslation();
  
  return (
    <TouchableOpacity 
      style={[styles.card, contact.selected && styles.cardSelected]}
      onPress={onToggle}
      activeOpacity={0.6}
    >
      <TouchableOpacity 
        style={styles.checkbox}
        onPress={onToggle}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        {contact.selected ? (
          <View style={styles.checkboxChecked}>
            <Ionicons name="checkmark" size={16} color="#fff" />
          </View>
        ) : (
          <View style={styles.checkboxUnchecked} />
        )}
      </TouchableOpacity>
      
      <View style={styles.content}>
        <Text style={styles.name} numberOfLines={1}>{contact.name}</Text>
        
        <View style={styles.numbersContainer}>
          <View style={styles.numberRow}>
            <Text style={styles.label}>{t('contact.before')}:</Text>
            <Text style={styles.oldNumber}>{contact.originalNumber}</Text>
          </View>
          
          <View style={styles.arrowContainer}>
            <Ionicons name="arrow-forward" size={16} color="#4CAF50" />
          </View>
          
          <View style={styles.numberRow}>
            <Text style={styles.label}>{t('contact.after')}:</Text>
            <Text style={styles.newNumber}>{contact.newNumber}</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    marginVertical: 6,
    marginHorizontal: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#333',
  },
  cardSelected: {
    borderColor: '#4CAF50',
    backgroundColor: '#1a2a1a',
  },
  checkbox: {
    marginRight: 14,
    padding: 4,
  },
  checkboxUnchecked: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#666',
    backgroundColor: 'transparent',
  },
  checkboxChecked: {
    width: 26,
    height: 26,
    borderRadius: 6,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  name: {
    fontSize: 17,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
  },
  numbersContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  label: {
    fontSize: 12,
    color: '#888',
    marginRight: 4,
  },
  oldNumber: {
    fontSize: 14,
    color: '#ff6b6b',
    fontFamily: 'monospace',
  },
  arrowContainer: {
    marginHorizontal: 8,
  },
  newNumber: {
    fontSize: 14,
    color: '#4CAF50',
    fontFamily: 'monospace',
  },
});

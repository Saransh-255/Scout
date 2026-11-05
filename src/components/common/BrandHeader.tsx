import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

type BrandHeaderProps = {
  step?: string;
  showAppName?: boolean;
};

export function BrandHeader({ step, showAppName = false }: BrandHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.logoRow}>
        <View style={styles.logoMark}>
          <Text style={styles.logoLetter}>S</Text>
        </View>
        {showAppName ? <Text style={styles.appName}>Scout</Text> : null}
      </View>
      {step ? <Text style={styles.stepText}>{step}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoMark: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#2563eb',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoLetter: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '700',
  },
  appName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#0f172a',
    letterSpacing: -0.5,
  },
  stepText: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});


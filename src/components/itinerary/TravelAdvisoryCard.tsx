import React, { useState } from 'react';
import {
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { TravelAdvisory } from '@/types/itinerary';

type TravelAdvisoryCardProps = {
  advisory?: TravelAdvisory | null;
  compact?: boolean;
};

export function TravelAdvisoryCard({ advisory, compact = false }: TravelAdvisoryCardProps) {
  const [isExpanded, setIsExpanded] = useState(!compact);

  if (!advisory) return null;

  const level = Number(advisory.advisoryLevel) || 1;

  // Level-specific styles and color scheme
  const theme = (() => {
    switch (level) {
      case 4:
        return {
          cardBg: '#fef2f2',
          borderColor: '#fca5a5',
          bannerBg: '#fee2e2',
          pillBg: '#dc2626',
          pillText: '#ffffff',
          titleColor: '#991b1b',
          textColor: '#7f1d1d',
          accentColor: '#b91c1c',
          icon: '🛑',
          levelLabel: 'LEVEL 4 • DO NOT TRAVEL',
        };
      case 3:
        return {
          cardBg: '#fff7ed',
          borderColor: '#fdba74',
          bannerBg: '#ffedd5',
          pillBg: '#ea580c',
          pillText: '#ffffff',
          titleColor: '#9a3412',
          textColor: '#7c2d12',
          accentColor: '#c2410c',
          icon: '⚠️',
          levelLabel: 'LEVEL 3 • RECONSIDER TRAVEL',
        };
      case 2:
        return {
          cardBg: '#fffbeb',
          borderColor: '#fcd34d',
          bannerBg: '#fef3c7',
          pillBg: '#d97706',
          pillText: '#ffffff',
          titleColor: '#92400e',
          textColor: '#78350f',
          accentColor: '#b45309',
          icon: '⚡',
          levelLabel: 'LEVEL 2 • INCREASED CAUTION',
        };
      case 1:
      default:
        return {
          cardBg: '#f0fdf4',
          borderColor: '#86efac',
          bannerBg: '#dcfce7',
          pillBg: '#16a34a',
          pillText: '#ffffff',
          titleColor: '#166534',
          textColor: '#14532d',
          accentColor: '#15803d',
          icon: '🛡️',
          levelLabel: 'LEVEL 1 • NORMAL PRECAUTIONS',
        };
    }
  })();

  const handleOpenAdvisoryUrl = async () => {
    if (!advisory.advisoryUrl) return;
    try {
      const supported = await Linking.canOpenURL(advisory.advisoryUrl);
      if (supported) {
        await Linking.openURL(advisory.advisoryUrl);
      }
    } catch (err) {
      console.warn('Could not open advisory URL:', err);
    }
  };

  const hasAreas = Array.isArray(advisory.alertAreas) && advisory.alertAreas.length > 0;
  const hasPrecautions =
    Array.isArray(advisory.keyPrecautions) && advisory.keyPrecautions.length > 0;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.cardBg,
          borderColor: theme.borderColor,
        },
      ]}
    >
      {/* Top Header Row with Official Badge */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerIcon}>{theme.icon}</Text>
          <View>
            <View style={styles.titleBadgeRow}>
              <Text style={[styles.headerTitle, { color: theme.titleColor }]}>
                Official Travel Advisory
              </Text>
              {advisory.rank && (
                <View style={styles.rankPill}>
                  <Text style={styles.rankPillText}>#{advisory.rank} Global</Text>
                </View>
              )}
            </View>
            <Text style={[styles.countryText, { color: theme.textColor }]}>
              {advisory.country}
            </Text>
          </View>
        </View>

        {/* Level Indicator Pill */}
        <View style={[styles.levelPill, { backgroundColor: theme.pillBg }]}>
          <Text style={[styles.levelPillText, { color: theme.pillText }]}>
            {theme.levelLabel}
          </Text>
        </View>
      </View>

      {/* Description Banner */}
      <View style={[styles.descriptionBanner, { backgroundColor: theme.bannerBg }]}>
        <Text style={[styles.descriptionText, { color: theme.accentColor }]}>
          {advisory.levelDescription}
        </Text>
      </View>

      {/* Summary Narrative */}
      {advisory.summary ? (
        <Text style={[styles.summaryText, { color: theme.textColor }]}>
          {advisory.summary}
        </Text>
      ) : null}

      {/* Expandable Details Section */}
      {(hasAreas || hasPrecautions) && (
        <TouchableOpacity
          style={styles.toggleRow}
          onPress={() => setIsExpanded(!isExpanded)}
          activeOpacity={0.7}
        >
          <Text style={[styles.toggleText, { color: theme.accentColor }]}>
            {isExpanded ? 'Hide safety details ▴' : 'View safety details & precautions ▾'}
          </Text>
        </TouchableOpacity>
      )}

      {isExpanded && (
        <View style={styles.expandedContent}>
          {/* Specific Alert / High-Risk Areas */}
          {hasAreas && (
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: theme.titleColor }]}>
                ⚠️ Areas of Elevated Caution:
              </Text>
              {advisory.alertAreas!.map((area, idx) => (
                <View key={idx} style={styles.bulletRow}>
                  <Text style={[styles.bulletDot, { color: theme.accentColor }]}>•</Text>
                  <Text style={[styles.bulletText, { color: theme.textColor }]}>{area}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Key Traveler Precautions */}
          {hasPrecautions && (
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: theme.titleColor }]}>
                🔒 Recommended Traveler Precautions:
              </Text>
              {advisory.keyPrecautions!.map((precaution, idx) => (
                <View key={idx} style={styles.bulletRow}>
                  <Text style={[styles.bulletDot, { color: theme.accentColor }]}>✓</Text>
                  <Text style={[styles.bulletText, { color: theme.textColor }]}>
                    {precaution}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      {/* Official Government Advisory URL CTA */}
      {advisory.advisoryUrl ? (
        <TouchableOpacity
          style={[styles.linkBtn, { borderColor: theme.borderColor }]}
          onPress={handleOpenAdvisoryUrl}
          activeOpacity={0.8}
        >
          <Text style={[styles.linkBtnText, { color: theme.accentColor }]}>
            Read Official State Dept Advisory ↗
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  headerIcon: {
    fontSize: 26,
    marginRight: 10,
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  headerTitle: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  rankPill: {
    backgroundColor: 'rgba(0,0,0,0.06)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  rankPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  countryText: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 2,
  },
  levelPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  levelPillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  descriptionBanner: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    marginBottom: 10,
  },
  descriptionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  summaryText: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
    marginBottom: 10,
  },
  toggleRow: {
    paddingVertical: 6,
    marginBottom: 4,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  expandedContent: {
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.06)',
  },
  sectionBlock: {
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 5,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 4,
    paddingLeft: 4,
  },
  bulletDot: {
    fontSize: 12,
    fontWeight: '800',
    marginRight: 6,
    marginTop: 1,
  },
  bulletText: {
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
    fontWeight: '500',
  },
  linkBtn: {
    marginTop: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
});


import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Markdown from 'react-native-markdown-display';
import { useAuth } from '@/context';
import { analyzeImageWithGemini } from '@/services/gemini';
import { botMarkdownStyles } from '@/components/chat/markdownStyles';
import { ActiveTripContext } from '@/types/chat';

type ScoutLensModalProps = {
  visible: boolean;
  onClose: () => void;
  tripContext: ActiveTripContext | null;
  onSendToChat?: (photoUri: string, userQuery: string, aiAnalysis: string) => void;
};

const QUICK_INQUIRIES = [
  { label: '🏛️ Identify Landmark', prompt: 'Identify this landmark, temple, or historic site. Explain its cultural background, history, and key features to notice.' },
  { label: '🍽️ Food & Menu', prompt: 'Analyze this dish or menu. What are the ingredients, flavors, ordering etiquette, and dietary notes?' },
  { label: '🈳 Translate Sign', prompt: 'Translate all visible text, signs, tickets, or instructions in this image into English and explain what they mean for a traveler.' },
  { label: '💡 Local Customs & Tips', prompt: 'What local customs, etiquette rules, photo guidelines, or practical tips should I know about what is pictured here?' },
];

export function ScoutLensModal({
  visible,
  onClose,
  tripContext,
  onSendToChat,
}: ScoutLensModalProps) {
  const { apiKey } = useAuth();

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>('image/jpeg');
  const [userQuery, setUserQuery] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resetState = () => {
    setImageUri(null);
    setImageBase64(null);
    setUserQuery('');
    setAnalysisResult(null);
    setError(null);
    setIsAnalyzing(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handlePickFromCamera = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Camera Permission Required',
          'Scout needs camera access so you can snap photos of landmarks, menus, and signs.'
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setImageUri(asset.uri);
        setImageBase64(asset.base64 || null);
        setImageMimeType(asset.mimeType || 'image/jpeg');
        setAnalysisResult(null);
        setError(null);
      }
    } catch (err: any) {
      console.error('Camera capture error:', err);
      Alert.alert('Camera Error', err.message || 'Could not open camera.');
    }
  };

  const handlePickFromLibrary = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Photo Library Access Required',
          'Scout needs library access so you can select photos to analyze.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setImageUri(asset.uri);
        setImageBase64(asset.base64 || null);
        setImageMimeType(asset.mimeType || 'image/jpeg');
        setAnalysisResult(null);
        setError(null);
      }
    } catch (err: any) {
      console.error('Photo picker error:', err);
      Alert.alert('Picker Error', err.message || 'Could not select photo.');
    }
  };

  const handleAnalyze = async (overridePrompt?: string) => {
    if (!imageBase64) {
      Alert.alert('No Photo', 'Please take or choose a picture first.');
      return;
    }

    const queryToRun = overridePrompt !== undefined ? overridePrompt : userQuery;
    setIsAnalyzing(true);
    setError(null);

    try {
      const result = await analyzeImageWithGemini(
        apiKey || undefined,
        imageBase64,
        imageMimeType,
        queryToRun,
        tripContext
      );
      setAnalysisResult(result);
    } catch (err: any) {
      console.error('Gemini vision analysis failed:', err);
      setError(err.message || 'Failed to process image with Gemini.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleContinueInChat = () => {
    if (!imageUri || !analysisResult) return;
    const finalQuery = userQuery.trim() || 'Scout Lens photo analysis';
    onSendToChat?.(imageUri, finalQuery, analysisResult);
    handleClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View style={styles.modalContainer}>
        {/* Header Bar */}
        <View style={styles.headerBar}>
          <View style={styles.headerTitleGroup}>
            <Text style={styles.headerIcon}>📷</Text>
            <View>
              <Text style={styles.headerTitle}>Scout Lens</Text>
              <Text style={styles.headerSubtitle}>Gemini Multimodal Travel Vision</Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={handleClose}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.closeBtnText}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Active Trip Context Pill */}
          {tripContext?.destination ? (
            <View style={styles.contextCard}>
              <View style={styles.contextHeader}>
                <Text style={styles.contextIcon}>📍</Text>
                <Text style={styles.contextDestination}>{tripContext.destination}</Text>
                {tripContext.activeDayNumber && (
                  <View style={styles.dayPill}>
                    <Text style={styles.dayPillText}>Day {tripContext.activeDayNumber}</Text>
                  </View>
                )}
              </View>
              {tripContext.todayActivities && tripContext.todayActivities.length > 0 && (
                <Text style={styles.contextSubtext} numberOfLines={1}>
                  Today: {tripContext.todayActivities.map((a) => (typeof a === 'string' ? a : a.title)).join(' • ')}
                </Text>
              )}
            </View>
          ) : null}

          {/* Photo Capture / Preview Box */}
          {!imageUri ? (
            <View style={styles.emptyCaptureBox}>
              <Text style={styles.emptyCaptureIcon}>📸</Text>
              <Text style={styles.emptyCaptureTitle}>Snap Any Sight, Menu, or Sign</Text>
              <Text style={styles.emptyCaptureDesc}>
                Take a picture of anything around you. Gemini will analyze it with your active trip
                itinerary context in mind.
              </Text>

              <View style={styles.captureActionRow}>
                <TouchableOpacity style={styles.primaryCaptureBtn} onPress={handlePickFromCamera}>
                  <Text style={styles.primaryCaptureBtnText}>📷 Take Photo</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.secondaryCaptureBtn} onPress={handlePickFromLibrary}>
                  <Text style={styles.secondaryCaptureBtnText}>🖼️ Choose Photo</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.previewContainer}>
              <Image source={{ uri: imageUri }} style={styles.previewImage} resizeMode="cover" />

              <View style={styles.previewActions}>
                <TouchableOpacity style={styles.retakeBtn} onPress={handlePickFromCamera}>
                  <Text style={styles.retakeBtnText}>📷 Retake</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.retakeBtn} onPress={handlePickFromLibrary}>
                  <Text style={styles.retakeBtnText}>🖼️ Gallery</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Inquiry Options (when an image is selected) */}
          {imageUri && (
            <View style={styles.inquirySection}>
              <Text style={styles.sectionLabel}>Quick Questions for Scout:</Text>
              <View style={styles.chipsContainer}>
                {QUICK_INQUIRIES.map((chip, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={styles.chipBtn}
                    onPress={() => {
                      setUserQuery(chip.prompt);
                      handleAnalyze(chip.prompt);
                    }}
                    disabled={isAnalyzing}
                  >
                    <Text style={styles.chipBtnText}>{chip.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.customQueryRow}>
                <TextInput
                  style={styles.customQueryInput}
                  placeholder="Ask a specific question about this photo..."
                  placeholderTextColor="#94a3b8"
                  value={userQuery}
                  onChangeText={setUserQuery}
                  editable={!isAnalyzing}
                  onSubmitEditing={() => handleAnalyze()}
                />
              </View>

              <TouchableOpacity
                style={[styles.analyzeSubmitBtn, isAnalyzing && styles.analyzeSubmitBtnDisabled]}
                onPress={() => handleAnalyze()}
                disabled={isAnalyzing}
              >
                {isAnalyzing ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator size="small" color="#ffffff" />
                    <Text style={styles.analyzeSubmitBtnText}>Gemini is Analyzing Photo...</Text>
                  </View>
                ) : (
                  <Text style={styles.analyzeSubmitBtnText}>✨ Analyze with Gemini</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* Error Message */}
          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>⚠️ {error}</Text>
            </View>
          ) : null}

          {/* AI Analysis Result */}
          {analysisResult ? (
            <View style={styles.resultCard}>
              <View style={styles.resultHeader}>
                <Text style={styles.resultHeaderIcon}>🧭</Text>
                <Text style={styles.resultHeaderTitle}>Scout's Travel Insights</Text>
              </View>

              <Markdown style={botMarkdownStyles}>{analysisResult}</Markdown>

              <TouchableOpacity style={styles.continueChatBtn} onPress={handleContinueInChat}>
                <Text style={styles.continueChatBtnText}>💬 Continue Question in Chat ➔</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 20 : 16,
    paddingBottom: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIcon: {
    fontSize: 24,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '700',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  contextCard: {
    backgroundColor: '#eff6ff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  contextHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  contextIcon: {
    fontSize: 14,
  },
  contextDestination: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1d4ed8',
    flex: 1,
  },
  dayPill: {
    backgroundColor: '#dbeafe',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  dayPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1e40af',
  },
  contextSubtext: {
    fontSize: 12,
    color: '#3b82f6',
    marginTop: 4,
    fontWeight: '500',
  },
  emptyCaptureBox: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderStyle: 'dashed',
    marginBottom: 16,
  },
  emptyCaptureIcon: {
    fontSize: 48,
    marginBottom: 10,
  },
  emptyCaptureTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptyCaptureDesc: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 18,
    paddingHorizontal: 12,
  },
  captureActionRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  primaryCaptureBtn: {
    flex: 1,
    backgroundColor: '#2563eb',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryCaptureBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryCaptureBtn: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  secondaryCaptureBtnText: {
    color: '#334155',
    fontSize: 14,
    fontWeight: '700',
  },
  previewContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    marginBottom: 16,
  },
  previewImage: {
    width: '100%',
    height: 240,
    backgroundColor: '#0f172a',
  },
  previewActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 10,
    backgroundColor: '#ffffff',
  },
  retakeBtn: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  retakeBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  inquirySection: {
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 8,
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  chipBtn: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  chipBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  customQueryRow: {
    marginBottom: 10,
  },
  customQueryInput: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
  },
  analyzeSubmitBtn: {
    backgroundColor: '#2563eb',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#2563eb',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  analyzeSubmitBtnDisabled: {
    backgroundColor: '#93c5fd',
  },
  analyzeSubmitBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorBox: {
    backgroundColor: '#fee2e2',
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#fca5a5',
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 13,
    fontWeight: '500',
  },
  resultCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    marginBottom: 16,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  resultHeaderIcon: {
    fontSize: 18,
  },
  resultHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  continueChatBtn: {
    backgroundColor: '#eff6ff',
    borderWidth: 1.5,
    borderColor: '#3b82f6',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  continueChatBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1d4ed8',
  },
});
